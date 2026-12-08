import { useEffect, useState } from "react";
import { View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { Power } from "lucide-react-native";

import Text from "@/components/ui/Text";
import { animateTo, motion, useReducedMotion, useShimmer } from "@/motion";
import { palette } from "@/theme/tokens";

// Swipe-to-go-online switch (prototype `.toggle`; spec Flow 2).
//
//   <OnlineToggle online={isOnline} busy={toggling} onChange={(next) => …} />
//
// - 64 px pill: ink with a sheen sweeping across while offline, green once online.
// - Drag the knob past 60% of the track to go online, back under 40% to go offline; a tap
//   anywhere on the track flips it too. A drag that stops short springs back.
// - The knob only stays where the rider left it while `busy`: once the request settles it
//   snaps to whatever `online` says, so a refused toggle (not verified, mid-trip) springs back.
// - `online === null` (status not loaded yet) shows the switch disabled.
// - Screen readers get a switch with its checked state; double-tap flips it.

const KNOB = 52;
const INSET = 6;
const AnimatedView = Animated.View;

export default function OnlineToggle({ online, busy = false, onChange }) {
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const maxX = Math.max(0, width - KNOB - INSET * 2);
  const disabled = online === null || busy;
  const on = online === true;

  const x = useSharedValue(0); // knob offset, 0 … maxX
  const max = useSharedValue(0);
  const start = useSharedValue(0);

  // Snap to the real state whenever it (or the track width) changes and nothing is in flight.
  useEffect(() => {
    max.value = maxX;
    if (busy) return;
    x.value = animateTo(on ? maxX : 0, "knob");
  }, [on, busy, maxX, x, max]);

  const request = (next) => {
    if (!disabled) onChange?.(next);
  };

  // Gesture callbacks run on the UI thread, where animateTo (plain JS) crashes the app
  // ("Tried to synchronously call a Remote Function"). The timing config is a plain object, built
  // here on the JS side and captured by the worklet.
  const knobTiming = motion("knob");

  const pan = Gesture.Pan()
    .enabled(!disabled && maxX > 0)
    .activeOffsetX([-6, 6])
    .onBegin(() => {
      start.value = x.value;
    })
    .onUpdate((e) => {
      x.value = Math.max(0, Math.min(max.value, start.value + e.translationX));
    })
    .onEnd(() => {
      const wasOn = start.value > max.value / 2;
      if (!wasOn && x.value > max.value * 0.6) scheduleOnRN(request, true);
      else if (wasOn && x.value < max.value * 0.4) scheduleOnRN(request, false);
      else x.value = withTiming(wasOn ? max.value : 0, knobTiming);
    });

  const tap = Gesture.Tap()
    .enabled(!disabled)
    .onEnd(() => {
      scheduleOnRN(request, !on);
    });

  const knobStyle = useAnimatedStyle(() => {
    const p = max.value > 0 ? x.value / max.value : 0;
    return {
      transform: [{ translateX: x.value }],
      backgroundColor: interpolateColor(p, [0, 1], [palette.orange, palette.white]),
    };
  });

  const trackStyle = useAnimatedStyle(() => {
    const p = max.value > 0 ? x.value / max.value : 0;
    return { backgroundColor: interpolateColor(p, [0, 1], [palette.ink, palette.green]) };
  });

  const shimmer = useShimmer({ active: !on && !busy && width > 0, width });

  const label =
    online === null
      ? "Checking status…"
      : busy
        ? on
          ? "Going offline…"
          : "Going online…"
        : on
          ? "You're online · finding orders"
          : "Swipe to go online";

  return (
    <GestureDetector gesture={Gesture.Race(pan, tap)}>
      <AnimatedView
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="switch"
        accessibilityLabel="Online status"
        accessibilityHint={on ? "Double-tap to go offline" : "Double-tap to go online"}
        accessibilityState={{ checked: on, disabled, busy }}
        accessibilityActions={[{ name: "activate" }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === "activate") request(!on);
        }}
        className="h-16 w-full overflow-hidden rounded-full"
        style={[trackStyle, { opacity: online === null ? 0.6 : 1 }]}
      >
        {!on && !reduced && (
          <AnimatedView
            pointerEvents="none"
            className="absolute bottom-0 top-0"
            style={[{ left: width * 0.3, width: width * 0.4, backgroundColor: palette.onBrandRing }, shimmer]}
          />
        )}

        <View
          pointerEvents="none"
          className="absolute inset-0 items-center justify-center"
          style={on ? { paddingRight: KNOB } : { paddingLeft: KNOB }}
        >
          <Text className="font-jakarta-bold text-body text-white" numberOfLines={1}>
            {label}
          </Text>
        </View>

        <AnimatedView
          pointerEvents="none"
          className="absolute items-center justify-center rounded-full"
          style={[{ top: INSET, left: INSET, width: KNOB, height: KNOB }, knobStyle]}
        >
          <Power size={22} strokeWidth={2.2} color={on ? palette.green : palette.white} />
        </AnimatedView>
      </AnimatedView>
    </GestureDetector>
  );
}
