import { useEffect, useRef } from "react";
import { Image, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence } from "react-native-reanimated";
import { Camera, Check, Info } from "lucide-react-native";

import { cn } from "@/lib/utils";
import { animateTo, jumpTo, PressableScale, useReducedMotion } from "@/motion";
import IconTile from "@/components/ui/IconTile";
import Text from "@/components/ui/Text";
import { palette, shadows } from "@/theme/tokens";

// Photo proof card (prototype `.phc`; spec "Photo capture"). Three states:
//   - missing: dashed orange border, camera tile, "Take photo" button
//   - done:    thumbnail with a green tick, "Bag photo added · 9:12 PM", "Retake"
//   - skipped: amber info tile, "Photo skipped" + the reason, "Try again"
// Pops (scale .96 → 1) whenever its state changes. Tapping anywhere opens the camera.

export const PROOF = {
  pick: {
    title: "Sealed bag photo",
    missing: "Check the seal, then snap the bag",
    done: "Bag photo added",
    tip: "Fit the whole bag and the seal inside the frame",
    review: "Is the seal clearly visible?",
    reasons: ["Camera isn't working", "Restaurant didn't allow photos"],
    toast: "Bag photo added",
  },
  drop: {
    title: "Photo at the door",
    missing: "After handover, snap the bag at the door",
    done: "Delivery photo added",
    tip: "Show the bag at the door. Keep people out of the shot",
    review: "Are the bag and door number visible?",
    reasons: ["Customer didn't want a photo", "Camera isn't working"],
    toast: "Delivery photo added",
  },
};

export const timeLabel = (ms) =>
  new Date(ms).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });

export default function PhotoProofCard({ kind, value, onPress }) {
  const cfg = PROOF[kind];
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!reduced) scale.value = withSequence(jumpTo(0.96), animateTo(1, "photoPop"));
  }, [value, reduced, scale]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const skipped = value?.skip;
  const done = value && !skipped;

  let title;
  let sub;
  let action;
  let label;
  if (!value) {
    title = cfg.title;
    sub = cfg.missing;
    action = "Take photo";
    label = `${cfg.title}, needed. Take photo`;
  } else if (skipped) {
    title = "Photo skipped";
    sub = value.skip;
    action = "Try again";
    label = `Photo skipped: ${value.skip}. Try again`;
  } else {
    title = cfg.done;
    sub = `${timeLabel(value.takenAt)} · ${value.coords ? "location saved" : "saved on this phone"}`;
    action = "Retake";
    label = `${cfg.done}. Retake`;
  }

  return (
    <Animated.View style={popStyle}>
      <PressableScale
        kind="card"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        className={cn(
          "flex-row items-center gap-3 rounded-card border bg-card px-[14px] py-3",
          value ? "border-border" : "border-dashed border-primary-border",
        )}
        style={shadows.card}
      >
        {done ? (
          <View className="size-[52px] overflow-hidden rounded-tile bg-photo">
            <Image source={{ uri: value.uri }} className="size-full" resizeMode="cover" />
            <View className="absolute bottom-[3px] right-[3px] size-[18px] items-center justify-center rounded-full border-2 border-white bg-success">
              <Check size={10} color={palette.white} strokeWidth={3} />
            </View>
          </View>
        ) : (
          <IconTile icon={skipped ? Info : Camera} tone={skipped ? "warning" : "primary"} />
        )}
        <View className="flex-1 gap-0.5">
          <Text className="font-jakarta-semibold text-label text-foreground">{title}</Text>
          <Text className="font-jakarta-medium text-caption text-ink-2" numberOfLines={2}>
            {sub}
          </Text>
        </View>
        <View className={cn("h-[38px] justify-center rounded-tile", value ? "px-1.5" : "bg-primary px-3")}>
          <Text className={cn("font-jakarta-bold text-label", value ? "text-primary-pressed" : "text-white")}>
            {action}
          </Text>
        </View>
      </PressableScale>
    </Animated.View>
  );
}
