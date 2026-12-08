import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useNavigation, useIsFocused } from "@react-navigation/native";
import { Check, Play } from "lucide-react-native";

import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { FormMessage } from "@/components/ui/Field";
import Screen from "@/components/ui/Screen";
import Text from "@/components/ui/Text";
import ProgressBar from "@/components/partner/ProgressBar";
import { PressableScale } from "@/motion";
import { palette } from "@/theme/tokens";
import { useOnboarding } from "@/context/OnboardingContext";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import client from "@/api/client";
import { goToTab } from "@/navigation/tabs";

const CHECKLIST = [
  "Inspect bag seal before every pickup",
  "No other items in bag",
  "Spill protocol & reporting",
  "Wrong item handover flow",
];

// No real quiz UI exists anywhere on this screen (CHECKLIST above is a watch-percentage
// indicator, not a quiz) — matches server/services/training.service.js's MAX_QUIZ_SCORE. Always
// reporting the max score is an honest placeholder (nothing was actually graded), unlike the old
// TrainingComplete.jsx's fabricated "9 / 10" that implied a real quiz had happened.
const PLACEHOLDER_QUIZ_SCORE = 10;

export default function TrainingModule() {
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const { training, trainingError, refreshTrainingStatus } = useOnboarding();
  const [isPlaying, setIsPlaying] = useState(false);
  const [localWatchedSeconds, setLocalWatchedSeconds] = useState(0);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState(null);
  const intervalRef = useRef(null);
  const tickCountRef = useRef(0);
  // Tracks which moduleId local state was last seeded for — re-seed happens when this DIFFERS
  // from training.moduleId, not on every render where `training` merely changes reference.
  const seededForModuleIdRef = useRef(null);

  // Not reachable unapproved (server 403s — see assertApprovedForTraining) or once training is
  // already fully complete (moduleId null then, nothing left to show here). Gated on isFocused:
  // React Navigation's web target keeps this screen mounted (hidden) rather than unmounting it
  // after navigating to TrainingComplete, so its effects keep reacting to prop changes in the
  // background — without this gate, invalidating the training-status query after completing the
  // LAST module (moduleId becomes null) fires this redirect on the now-backgrounded instance and
  // stomps the navigate to TrainingComplete that just happened. Confirmed live.
  useEffect(() => {
    if (!isFocused) return;
    if (trainingError || (training && !training.moduleId)) {
      goToTab("HomeOffline");
    }
  }, [trainingError, training, navigation, isFocused]);

  // Seeds local playback state from the real server value once per distinct module — this is
  // what makes progress actually resume from where the server last saw it after an app restart
  // mid-module (instead of always restarting at 0), AND what resets local state correctly when
  // moving to the next module (React Navigation's default navigate() reuses this same screen
  // instance rather than remounting it, since "OnboardingTraining" is already in the stack).
  // Deliberately keyed on moduleId rather than re-seeding on every render where `training`
  // changes: `isPlaying` flips back to false the instant playback naturally finishes too (see the
  // isDone effect below), and re-seeding at that exact moment from the still-stale
  // pre-playback watchedSeconds would snap the just-completed progress straight back down to 0
  // for the SAME module — confirmed live, this was a real bug before keying on moduleId.
  useEffect(() => {
    if (training && training.moduleId !== seededForModuleIdRef.current) {
      setLocalWatchedSeconds(training.watchedSeconds);
      seededForModuleIdRef.current = training.moduleId;
    }
  }, [training]);

  const durationSeconds = training?.durationSeconds ?? 0;
  const isDone = durationSeconds > 0 && localWatchedSeconds >= durationSeconds;

  // Periodic real progress sync — every 3rd tick (~45 simulated seconds at the playback interval
  // below) or the tick that finishes the module, not every single 150ms tick. The backend clamps
  // this to be monotonic and capped at the real duration, so there's no need to duplicate that
  // logic here — just report what's been watched.
  useEffect(() => {
    if (!isPlaying || !training) return;
    if (tickCountRef.current % 3 === 0 || isDone) {
      client
        .patch("/partner/training/progress", {
          moduleId: training.moduleId,
          watchedSeconds: localWatchedSeconds,
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localWatchedSeconds]);

  // Stopping the interval and flipping local `isPlaying` state belongs here, not inside the
  // setLocalWatchedSeconds updater above — updater functions must stay pure since React can
  // invoke them outside the normal render/commit cycle.
  useEffect(() => {
    if (isDone && intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
      setIsPlaying(false);
    }
  }, [isDone]);

  useEffect(() => () => clearInterval(intervalRef.current), []);

  if (!training || !training.moduleId) return null;

  const { moduleId, moduleLabel, moduleIndex, totalModules } = training;
  const pct = (localWatchedSeconds / durationSeconds) * 100;

  function handlePlay() {
    if (isPlaying || isDone) return;
    setIsPlaying(true);
    tickCountRef.current = 0;
    // Simulated playback — fast-forwarded so the flow can be walked through
    // without waiting out a real several-minute video.
    intervalRef.current = setInterval(() => {
      tickCountRef.current += 1;
      setLocalWatchedSeconds((prev) => Math.min(prev + 15, durationSeconds));
    }, 150);
  }

  async function handleCompleteModule() {
    if (!isDone || completing) return;
    setCompleting(true);
    setError(null);
    try {
      // The periodic progress sync above is fire-and-forget (never awaited), so the final tick's
      // PATCH could still be in flight — or not yet even sent — the instant this button becomes
      // enabled. Explicitly flushing the real final value here first guarantees the server has
      // recorded a full watch before /complete checks for one, rather than racing it. Confirmed
      // live: without this, /complete could 400 with MODULE_NOT_WATCHED despite the UI already
      // showing full progress.
      await client.patch("/partner/training/progress", { moduleId, watchedSeconds: localWatchedSeconds });
      const status = await client.post(`/partner/training/${moduleId}/complete`, {
        quizScore: PLACEHOLDER_QUIZ_SCORE,
      });
      // Navigate away BEFORE invalidating — completing the LAST module makes the refetched
      // training.moduleId null, which (while this screen is still mounted) immediately trips its
      // own "training already complete, redirect home" guard effect above, racing the intended
      // navigate to TrainingComplete and sometimes winning it. Confirmed live: invalidating first
      // could land the partner back on Home instead of the completion screen after the 3rd
      // module. Reusing the same screen instance for the next module (Step 8's own design) still
      // gets fresh data because TrainingComplete's own "Continue" re-navigates here afterward,
      // triggering a fresh render against whatever the cache holds by then.
      navigation.navigate("OnboardingTrainingComplete", {
        completedModuleLabel: moduleLabel,
        completedModuleIndex: moduleIndex,
        totalModules,
        watchedSeconds: localWatchedSeconds,
        lastQuizScore: status.lastQuizScore,
        certificateStatus: status.certificateStatus,
      });
      refreshTrainingStatus();
    } catch (err) {
      setError(err.message);
    } finally {
      setCompleting(false);
    }
  }

  return (
    <Screen edges={["top", "bottom"]} className="bg-foreground" statusBarStyle="light">
      <View className="h-14 justify-center px-6">
        <Text accessibilityRole="header" numberOfLines={1} className="font-jakarta-semibold text-label text-white">
          {moduleLabel} · Module {moduleIndex} of {totalModules}
        </Text>
      </View>

      <View className="h-[220px] w-full items-center justify-center bg-foreground">
        <PressableScale
          kind="round"
          onPress={handlePlay}
          disabled={isPlaying || isDone}
          accessibilityRole="button"
          accessibilityLabel={isDone ? "Video watched" : isPlaying ? "Playing" : "Play training video"}
          className="size-16 items-center justify-center rounded-full bg-card"
        >
          {isDone ? (
            <Check size={28} color={palette.green} strokeWidth={2.4} />
          ) : (
            <Play size={24} color={palette.orange} fill={palette.orange} style={{ marginLeft: 3 }} />
          )}
        </PressableScale>
      </View>

      <View className="w-full flex-1 rounded-t-panel bg-background pt-5">
        <View className="gap-2 px-6">
          <ProgressBar value={pct} size="sm" accessibilityLabel="Video progress" />
          <View className="w-full flex-row justify-between">
            <Text className="font-jakarta-medium text-caption text-ink-2">{formatDuration(localWatchedSeconds)}</Text>
            <Text className="font-jakarta-medium text-caption text-ink-2">{formatDuration(durationSeconds)}</Text>
          </View>
        </View>

        <View className="flex-1 justify-between gap-4 px-6 pb-4 pt-5">
          <Card className="gap-[14px]">
            <Text className="font-jakarta-bold text-heading text-foreground">Veg order handling &amp; bag hygiene</Text>
            {CHECKLIST.map((label, i) => {
              const done = pct >= (i + 1) * 25;
              return (
                <View key={label} className="flex-row items-center gap-[10px]" accessible accessibilityLabel={`${label}${done ? ", covered" : ""}`}>
                  <View
                    className={cn(
                      "size-5 items-center justify-center rounded-full",
                      done ? "bg-success" : "border-[1.5px] border-border-strong bg-card",
                    )}
                  >
                    {done && <Check size={12} color={palette.white} strokeWidth={2.6} />}
                  </View>
                  <Text className={cn("flex-1 text-label", done ? "text-foreground" : "text-ink-2")}>{label}</Text>
                </View>
              );
            })}
          </Card>

          <View className="gap-3">
            {error ? <FormMessage>{error}</FormMessage> : null}
            <Button disabled={!isDone} loading={completing} onPress={handleCompleteModule}>
              {isDone ? "Continue to results" : "Watch the video to continue"}
            </Button>
          </View>
        </View>
      </View>
    </Screen>
  );
}
