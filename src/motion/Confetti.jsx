import { useEffect, useMemo } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

import { palette } from "@/theme/tokens";
import { EASE } from "./tokens";
import { useReducedMotion } from "./reducedMotion";

// Confetti burst (prototype `confetti()`): 34 small pieces fall from above the top edge, turning
// two full circles, each over 1.5–2.5 s after a random delay of up to 0.5 s. Not drawn at all
// under reduced motion. Never takes touches.
//
//   {approved && <Confetti />}          // plays once on mount
//   <Confetti key={burstId} />          // change the key to play again

const COLORS = [palette.orange, palette.green, palette.amber, palette.blue, palette.orangeSoft];
const COUNT = 34;
const never = ReduceMotion.Never;

function Piece({ left, color, delay, duration, tilt, fall }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withTiming(1, { duration, easing: EASE.fall, reduceMotion: never }), never);
  }, [p, delay, duration]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: p.value * fall }, { rotate: `${tilt + p.value * 720}deg` }],
  }));
  return (
    <Animated.View
      style={[{ position: "absolute", top: -20, left, width: 9, height: 13, borderRadius: 3, backgroundColor: color }, style]}
    />
  );
}

export default function Confetti() {
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const pieces = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => ({
        left: Math.random() * width,
        color: COLORS[i % COLORS.length],
        delay: Math.random() * 500,
        duration: 1500 + Math.random() * 1000,
        tilt: Math.random() * 90,
      })),
    [width],
  );

  if (reduced) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden", zIndex: 60 }]}>
      {pieces.map((piece, i) => (
        <Piece key={i} {...piece} fall={height + 40} />
      ))}
    </View>
  );
}
