import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { AlertTriangle } from "lucide-react-native";

import { cn } from "@/lib/utils";
import Text from "@/components/ui/Text";
import { toast } from "@/components/ui/Toast";
import { MOTION, useReducedMotion } from "@/motion";
import { palette } from "@/theme/tokens";

// Emergency SOS button (prototype `#sos`; spec "SOS", QA fixes #17 and #18).
//   1. Press and hold for 1.2 s: a red fill sweeps across. Letting go early cancels.
//   2. A 3-second countdown: "Calling 112 in 3… tap to cancel". A tap cancels ("SOS cancelled").
//   3. At 0, `onConfirm()` runs and the button reads `doneText` for 6 s, then resets.
// Leaving the screen at any point resets it (QA fix #18). Under reduced motion the fill doesn't
// sweep, but the 1.2 s hold still counts, so an accidental brush never fires it.

const COUNT_FROM = 3;
const DONE_RESET_MS = 6000;
const never = ReduceMotion.Never;

export default function HoldToConfirm({ title, idleText, countText, doneText, onConfirm }) {
  const reduced = useReducedMotion();
  const [stage, setStage] = useState("idle"); // idle | hold | count | done
  const [count, setCount] = useState(COUNT_FROM);
  const fill = useSharedValue(0);
  const timers = useRef([]);

  const clearTimers = () => {
    timers.current.forEach((id) => {
      clearTimeout(id);
      clearInterval(id);
    });
    timers.current = [];
  };

  const reset = useCallback(() => {
    clearTimers();
    cancelAnimation(fill);
    fill.value = 0;
    setStage("idle");
    setCount(COUNT_FROM);
  }, [fill]);

  // Leaving the screen (or unmounting) resets everything — never a countdown left running.
  useFocusEffect(useCallback(() => reset, [reset]));
  useEffect(() => reset, [reset]);

  function startCountdown() {
    fill.value = 0;
    setStage("count");
    setCount(COUNT_FROM);
    let n = COUNT_FROM;
    const id = setInterval(() => {
      n -= 1;
      if (n > 0) {
        setCount(n);
        return;
      }
      clearInterval(id);
      setStage("done");
      onConfirm();
      timers.current.push(setTimeout(reset, DONE_RESET_MS));
    }, 1000);
    timers.current.push(id);
  }

  function onPressIn() {
    if (stage === "count") {
      reset();
      toast("SOS cancelled", "warn");
      return;
    }
    if (stage !== "idle") return;
    setStage("hold");
    if (!reduced) {
      fill.value = withTiming(1, { duration: MOTION.sosHold.duration, easing: Easing.linear, reduceMotion: never });
    }
    timers.current.push(setTimeout(startCountdown, MOTION.sosHold.duration));
  }

  function onPressOut() {
    if (stage === "hold") reset();
  }

  const fillStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.value }] }));
  const counting = stage === "count";
  const sub =
    stage === "hold" ? "Keep holding…" : counting ? countText(count) : stage === "done" ? doneText : idleText;

  return (
    <Pressable
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${sub}`}
      accessibilityHint={stage === "idle" ? "Press and hold" : undefined}
      accessibilityLiveRegion="assertive"
      className={cn(
        "flex-row items-center gap-3 overflow-hidden rounded-card p-[14px]",
        counting ? "bg-destructive" : "bg-destructive-tint",
      )}
    >
      <Animated.View
        pointerEvents="none"
        className="absolute inset-0 bg-destructive/20"
        style={[{ transformOrigin: "left" }, fillStyle]}
      />
      <View className={cn("size-10 items-center justify-center rounded-tile", counting ? "bg-card" : "bg-destructive")}>
        <AlertTriangle size={20} color={counting ? palette.red : palette.white} strokeWidth={1.8} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className={cn("font-jakarta-bold text-label", counting ? "text-white" : "text-destructive-strong")}>{title}</Text>
        <Text className={cn("font-jakarta-medium text-caption", counting ? "text-white" : "text-destructive-strong")}>{sub}</Text>
      </View>
    </Pressable>
  );
}
