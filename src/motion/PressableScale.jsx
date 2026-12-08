import { Platform, Pressable } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { cssInterop } from "nativewind";

import { animateTo } from "./animate";
import { PRESS_SCALE } from "./tokens";
import { useReducedMotion } from "./reducedMotion";

// A Pressable that shrinks slightly while held, as every button in the prototype does
// (.btn:active scale .97, .round .9, .back .92, …). Takes className like any NativeWind view.
//
//   <PressableScale kind="round" className="h-[42px] w-[42px] …" onPress={…}>…</PressableScale>
//
// `kind` picks the scale from PRESS_SCALE; pass `scale` to override. No scaling under reduced
// motion or while disabled.

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
// className is registered on AnimatedPressable only on web (as in ./interop). On Android the
// registration dropped every class (buttons lost their background, seen on device 2026-12-07);
// unregistered, reanimated forwards className to Pressable, which NativeWind already handles.
if (Platform.OS === "web") cssInterop(AnimatedPressable, { className: "style" });

export default function PressableScale({
  kind = "button",
  scale,
  disabled,
  style,
  onPressIn,
  onPressOut,
  ...props
}) {
  const reduced = useReducedMotion();
  const s = useSharedValue(1);
  const to = scale ?? PRESS_SCALE[kind] ?? PRESS_SCALE.button;

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));

  return (
    <AnimatedPressable
      {...props}
      disabled={disabled}
      style={[style, animatedStyle]}
      onPressIn={(e) => {
        if (!reduced && !disabled) s.value = animateTo(to, "press", undefined, { reduced: false });
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.value = animateTo(1, "press", undefined, { reduced: false });
        onPressOut?.(e);
      }}
    />
  );
}
