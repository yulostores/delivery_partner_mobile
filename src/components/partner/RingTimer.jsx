import { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedProps, useSharedValue, withTiming, Easing, ReduceMotion } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";

import Text from "@/components/ui/Text";
import { cn } from "@/lib/utils";
import { useReducedMotion } from "@/motion";
import { palette } from "@/theme/tokens";

// Offer countdown ring (prototype `.ring`; rules §4.5). 64 px, 5 px stroke, track in the border
// colour. The arc sweeps down one second at a time (linear, 1 s per step, as the prototype's
// stroke-dashoffset transition) and turns red with the number at 5 s or less (spec "Urgent").
// Under reduced motion the arc jumps each second instead of sweeping.
//
//   <RingTimer seconds={secondsLeft} total={22} />

const SIZE = 64;
const STROKE = 5;
const R = 28;
const CIRC = 2 * Math.PI * R; // 175.9, as in the prototype

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export default function RingTimer({ seconds, total, urgentAt = 5, className }) {
  const reduced = useReducedMotion();
  const fraction = total > 0 ? Math.max(0, Math.min(1, seconds / total)) : 0;
  const progress = useSharedValue(fraction);

  useEffect(() => {
    progress.value = withTiming(fraction, {
      duration: reduced ? 0 : 1000,
      easing: Easing.linear,
      reduceMotion: ReduceMotion.Never,
    });
  }, [fraction, reduced, progress]);

  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: CIRC * (1 - progress.value) }));

  const urgent = seconds <= urgentAt;
  const color = urgent ? palette.red : palette.orange;

  return (
    <View
      className={cn("items-center justify-center", className)}
      style={{ width: SIZE, height: SIZE }}
      accessible
      accessibilityRole="timer"
      accessibilityLabel={`${seconds} seconds left to respond`}
    >
      {/* Rotated so the arc starts at 12 o'clock. */}
      <View style={{ position: "absolute", width: SIZE, height: SIZE, transform: [{ rotate: "-90deg" }] }}>
      <Svg width={SIZE} height={SIZE}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={palette.line} strokeWidth={STROKE} fill="none" />
        <AnimatedCircle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          stroke={color}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${CIRC} ${CIRC}`}
          fill="none"
          animatedProps={animatedProps}
        />
      </Svg>
      </View>
      <Text className={cn("font-jakarta-extrabold text-[15px]", urgent ? "text-destructive" : "text-foreground")}>
        {seconds}s
      </Text>
    </View>
  );
}
