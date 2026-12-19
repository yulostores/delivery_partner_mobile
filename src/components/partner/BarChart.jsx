import { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { cn } from "@/lib/utils";
import { animateToAfter, PressableScale } from "@/motion";
import Text from "@/components/ui/Text";
import { formatCurrency } from "@/lib/format";

// Earnings bar chart (prototype `.chart`), 120 px tall. Rules from the spec, same in every view:
//   - the solid orange bar is the best one (named in the green chip above the chart); the rest
//     are light orange
//   - "now" (the current slot, or today) has a bold orange label
//   - future slots and days are short grey stubs
//   - with `onPressBar`, a past bar that earned something can be tapped (week / month → that day)
// Bars grow from 0 over 700 ms on the bars curve, a little staggered. More than 12 bars is the
// dense month layout: thinner gaps, and only every fifth label.
//
//   <BarChart bars={bars} highlight={best?.key} onPressBar={(b) => openDay(b.date)} />

const HEIGHT = 96; // tallest bar; labels sit below
const DENSE_LABEL = 24;

function Bar({ bar, max, highlight, dense, index, onPress, showLabel }) {
  const stub = bar.future || !bar.value;
  const target = stub ? 4 : Math.max(6, Math.round((bar.value / max) * HEIGHT));
  const h = useSharedValue(0);
  useEffect(() => {
    h.value = animateToAfter(index * 25, target, "bars");
  }, [target, index, h]);
  const style = useAnimatedStyle(() => ({ height: h.value }));

  const tappable = onPress && !bar.future && bar.value > 0;
  const label = `${bar.name}: ${bar.future ? "not yet" : formatCurrency(bar.value)}`;
  const body = (
    <>
      <Animated.View
        className={cn(
          "w-full",
          dense ? "rounded-[3px]" : "max-w-[30px] rounded-lg",
          stub ? "bg-border" : bar.key === highlight ? "bg-primary" : "bg-primary-soft",
        )}
        style={style}
      />
      <Text
        className={cn(
          "min-h-[18px] text-caption",
          bar.now ? "font-jakarta-extrabold text-primary-pressed" : "text-ink-2",
        )}
        // Dense bars are narrower than a two-digit day, so the label may overhang its bar.
        style={dense ? { width: DENSE_LABEL, maxWidth: DENSE_LABEL, textAlign: "center" } : undefined}
        numberOfLines={1}
      >
        {showLabel || bar.now ? bar.label : " "}
      </Text>
    </>
  );

  if (tappable) {
    return (
      <PressableScale kind="small"
        onPress={() => onPress(bar)}
        accessibilityRole="button"
        accessibilityLabel={`${label}. Open this day`}
        className="h-full flex-1 items-center justify-end gap-1.5"
      >
        {body}
      </PressableScale>
    );
  }
  return (
    <View className="h-full flex-1 items-center justify-end gap-1.5" accessible accessibilityLabel={label}>
      {body}
    </View>
  );
}

export default function BarChart({ bars, highlight, onPressBar }) {
  const dense = bars.length > 12;
  const nowIndex = bars.findIndex((b) => b.now);
  const max = Math.max(1, ...bars.filter((b) => !b.future).map((b) => b.value));
  return (
    <View className={cn("h-[120px] flex-row items-end justify-between", dense ? "gap-[3px]" : "gap-[10px]")}>
      {bars.map((bar, i) => (
        <Bar
          key={bar.key}
          bar={bar}
          max={max}
          highlight={highlight}
          dense={dense}
          index={i}
          onPress={onPressBar}
          // Near today, only today's own label, so the two don't overlap.
          showLabel={!dense || ((i === 0 || (i + 1) % 5 === 0) && (nowIndex < 0 || Math.abs(i - nowIndex) > 2))}
        />
      ))}
    </View>
  );
}
