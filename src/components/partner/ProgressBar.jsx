import { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { cn } from "@/lib/utils";
import { animateTo } from "@/motion";

// Progress meter (prototype `.meter`): 6 px track in the border colour, fill eases to its new
// width over 600 ms. `tone`: primary (orange) or success (green, the documents meter).

const FILL = { primary: "bg-primary", success: "bg-success" };
// Figma A6: the green meter sits on a green-tint track.
const TRACK = { primary: "bg-border", success: "bg-success-tint" };

export default function ProgressBar({ value, size = "md", tone = "primary", className, accessibilityLabel }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const width = useSharedValue(pct);

  useEffect(() => {
    width.value = animateTo(pct, "meter");
  }, [pct, width]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${width.value}%` }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
      className={cn("w-full overflow-hidden rounded-full", TRACK[tone] ?? TRACK.primary, size === "sm" ? "h-1" : "h-1.5", className)}
    >
      <Animated.View className={cn("h-full rounded-full", FILL[tone] ?? FILL.primary)} style={fillStyle} />
    </View>
  );
}
