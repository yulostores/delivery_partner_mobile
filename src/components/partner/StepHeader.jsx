import { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { animateTo } from "@/motion";
import Text from "@/components/ui/Text";

// Onboarding step header (Figma A4 stepper): "Step 2 of 4" in bold orange with the step name on
// the right, then one 4 px bar per step. The bar for the current step fills in as the screen opens.

function Bar({ state }) {
  // state: "done" (full), "current" (fills on mount), "todo" (empty)
  const fill = useSharedValue(state === "done" ? 1 : 0);
  useEffect(() => {
    if (state === "current") fill.value = animateTo(1, "meter");
    else fill.value = state === "done" ? 1 : 0;
  }, [state, fill]);
  const style = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  return (
    <View className="h-1 flex-1 overflow-hidden rounded-full bg-border">
      <Animated.View className="h-full rounded-full bg-primary" style={style} />
    </View>
  );
}

export default function StepHeader({ step, total, label }) {
  return (
    <View
      className="gap-[10px]"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${step} of ${total}: ${label}`}
    >
      <View className="flex-row justify-between">
        <Text className="font-jakarta-bold text-caption tracking-[0.48px] text-primary-pressed">
          Step {step} of {total}
        </Text>
        <Text className="font-jakarta-medium text-caption text-faint">{label}</Text>
      </View>
      <View className="flex-row gap-1.5">
        {Array.from({ length: total }).map((_, i) => (
          <Bar key={i} state={i + 1 < step ? "done" : i + 1 === step ? "current" : "todo"} />
        ))}
      </View>
    </View>
  );
}
