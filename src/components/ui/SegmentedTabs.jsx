import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { cn } from "@/lib/utils";
import { animateTo, jumpTo } from "@/motion";
import { shadows } from "@/theme/tokens";
import Text from "./Text";

// Segmented control (prototype `.seg`): 46 tall, radius 14, grey track, white thumb that springs
// to the chosen segment (400 ms, slight overshoot). Selected label is 700 and dark.
//
//   <SegmentedTabs options={[{ value: "male", label: "Male" }, …]} value={g} onChange={setG} />
//
// Works as a radio group for screen readers.

export default function SegmentedTabs({ options, value, onChange, className, accessibilityLabel }) {
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const segment = width > 0 ? (width - 8) / options.length : 0;
  const x = useSharedValue(0);
  const [placed, setPlaced] = useState(false);

  useEffect(() => {
    if (!segment) return;
    // First placement jumps; later changes spring.
    x.value = placed ? animateTo(index * segment, "segment") : jumpTo(index * segment);
    if (!placed) setPlaced(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, segment]);

  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      className={cn("h-[46px] w-full flex-row rounded-input bg-border p-1", className)}
    >
      {segment > 0 && (
        <Animated.View
          pointerEvents="none"
          className="absolute left-1 top-1 h-[38px] rounded-[11px] bg-card"
          style={[{ width: segment }, shadows.thumb, thumbStyle]}
        />
      )}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            className="flex-1 items-center justify-center"
          >
            <Text
              numberOfLines={1}
              className={cn(
                "text-label",
                selected ? "font-jakarta-bold text-foreground" : "font-jakarta-semibold text-ink-2",
              )}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
