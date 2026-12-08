import { useEffect } from "react";
import { ScrollView, View } from "react-native";
import Animated from "react-native-reanimated";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Check } from "lucide-react-native";

import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Screen from "@/components/ui/Screen";
import Text from "@/components/ui/Text";
import BottomNav from "@/components/partner/BottomNav";
import { Confetti, enter } from "@/motion";
import { palette } from "@/theme/tokens";
import { formatDuration } from "@/lib/format";
import { goToTab } from "@/navigation/tabs";
import useNoBack from "@/navigation/useNoBack";

// Matches server/services/training.service.js's MAX_QUIZ_SCORE.
const MAX_QUIZ_SCORE = 10;

export default function TrainingComplete() {
  const navigation = useNavigation();
  useNoBack(); // no stepping back out of this screen (rules §4.1)
  const { params } = useRoute();

  useEffect(() => {
    if (!params) goToTab("HomeOffline");
  }, [params, navigation]);

  if (!params) return null;

  const {
    completedModuleLabel,
    completedModuleIndex,
    totalModules,
    watchedSeconds,
    lastQuizScore,
    certificateStatus,
  } = params;
  const hasNextModule = completedModuleIndex < totalModules;

  // Real per-module content switching is handled by TrainingModule.jsx re-fetching
  // GET /partner/training/status itself (the server already advanced currentModuleId when this
  // module's /complete call succeeded) — this screen doesn't need to know which module is next,
  // just whether one exists.
  function handleContinue() {
    if (hasNextModule) {
      navigation.navigate("OnboardingTraining");
    } else {
      goToTab("HomeOffline");
    }
  }

  const certificateIssued = certificateStatus === "issued";
  const rows = [
    { label: "Quiz score", value: `${lastQuizScore} / ${MAX_QUIZ_SCORE}` },
    { label: "Watch time", value: formatDuration(watchedSeconds) },
    { label: "Next up", value: hasNextModule ? `Module ${completedModuleIndex + 1}` : "You\u2019re done" },
  ];

  return (
    <Screen edges={["top", "bottom"]}>
      <ScrollView className="flex-1" contentContainerClassName="items-center gap-6 px-6 pb-6 pt-10" showsVerticalScrollIndicator={false}>
        <Animated.View entering={enter.pop({ strong: true })} className="size-32 items-center justify-center rounded-full bg-success-tint">
          <View className="size-[88px] items-center justify-center rounded-full bg-success">
            <Check size={44} color={palette.white} strokeWidth={2.4} />
          </View>
        </Animated.View>

        <Animated.View entering={enter.rise({ delay: 250 })} className="items-center gap-2">
          <Text accessibilityRole="header" className="text-center font-jakarta-extrabold text-display text-foreground">
            {hasNextModule ? "Module complete!" : "Training complete!"}
          </Text>
          <Text className="text-center text-label text-ink-2">
            {completedModuleLabel} · Module {completedModuleIndex} of {totalModules}
          </Text>
        </Animated.View>

        <Animated.View entering={enter.rise({ delay: 400 })} className="w-full">
          <Card className="gap-[14px]">
            <View className="flex-row items-center justify-between">
              <Text className="font-jakarta-bold text-label text-foreground">Your progress</Text>
              <Badge className="self-center" variant="success" icon={<Check size={14} color={palette.greenStrong} strokeWidth={2.4} />}>
                Passed
              </Badge>
            </View>
            {rows.map((row) => (
              <View key={row.label} className="flex-row items-center justify-between">
                <Text className="text-label text-ink-2">{row.label}</Text>
                <Text className="font-jakarta-semibold text-label text-foreground">{row.value}</Text>
              </View>
            ))}
            <View className="flex-row items-center justify-between">
              <Text className="text-label text-ink-2">Certificate</Text>
              <Badge className="self-center" variant={certificateIssued ? "success" : "muted"}>{certificateIssued ? "Issued" : "Pending"}</Badge>
            </View>
            <View className="h-px w-full bg-border" />
            <View className="flex-row items-center justify-between">
              <Text className="font-jakarta-bold text-body text-foreground">Overall</Text>
              <Text className="font-jakarta-extrabold text-title text-primary-pressed">
                {completedModuleIndex} / {totalModules}
              </Text>
            </View>
          </Card>
        </Animated.View>
      </ScrollView>

      <Animated.View entering={enter.rise({ delay: 550 })} className="px-6 pb-4 pt-3">
        <Button onPress={handleContinue}>
          {hasNextModule ? `Continue to module ${completedModuleIndex + 1}` : "Start delivering"}
        </Button>
      </Animated.View>

      <BottomNav />
      {!hasNextModule && <Confetti />}
    </Screen>
  );
}
