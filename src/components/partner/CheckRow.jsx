import { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { Check } from "lucide-react-native";

import { cn } from "@/lib/utils";
import { animateTo, PressableScale } from "@/motion";
import Text from "@/components/ui/Text";
import { palette } from "@/theme/tokens";

// Tick row (prototype `.ck`): a 24 px box that fills orange with a springing tick, then the label
// is struck through. Used for the pickup item check, the veg packaging checklist and "cash
// collected". `lead` is an optional bold prefix ("2 ×").

export default function CheckRow({ checked, onPress, label, lead, disabled }) {
  const tick = useSharedValue(checked ? 1 : 0);
  useEffect(() => {
    tick.value = animateTo(checked ? 1 : 0, "check");
  }, [checked, tick]);
  const tickStyle = useAnimatedStyle(() => ({ transform: [{ scale: tick.value }] }));

  return (
    <PressableScale
      kind="option"
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!checked, disabled: !!disabled }}
      accessibilityLabel={lead ? `${lead} ${label}` : label}
      // Figma C2: 24 px rows, 12 apart; hitSlop keeps the tap area at 44.
      hitSlop={{ top: 10, bottom: 10 }}
      className="flex-row items-center gap-3"
    >
      <View
        className={cn(
          "size-6 items-center justify-center rounded-[7px] border-[1.5px]",
          checked ? "border-primary bg-primary" : "border-border-strong bg-card",
        )}
      >
        <Animated.View style={tickStyle}>
          <Check size={14} color={palette.white} strokeWidth={2.6} />
        </Animated.View>
      </View>
      {/* Fixed-width quantity column, so item names line up whatever the digit widths. */}
      {lead ? <Text className="min-w-[20px] font-jakarta-semibold text-label text-ink-2">{lead}</Text> : null}
      <Text
        className={cn("flex-1 font-jakarta-medium text-body", checked ? "text-ink-2 line-through" : "text-foreground")}
      >
        {label}
      </Text>
    </PressableScale>
  );
}
