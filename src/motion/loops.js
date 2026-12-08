import { useCallback, useEffect } from "react";
import {
  cancelAnimation,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { EASE, LOOP, MOTION } from "./tokens";
import { useReducedMotion } from "./reducedMotion";

// Looping and one-shot effects from the prototype's keyframes, as hooks returning an animated
// style. Loops stop under reduced motion (spec). One-shots (shake, swing, bump) are skipped
// under reduced motion; the state change they decorate must also show in text or an icon.

const never = ReduceMotion.Never;
const t = (toValue, duration, easing = EASE.ease) => withTiming(toValue, { duration, easing, reduceMotion: never });

// Runs `start(progress)` while active and not reduced; resets progress to 0 otherwise.
function useLoopValue(active, start, deps) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  const running = active && !reduced;
  useEffect(() => {
    if (running) start(progress);
    else {
      cancelAnimation(progress);
      progress.value = 0;
    }
    return () => cancelAnimation(progress);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, ...deps]);
  return progress;
}

/**
 * Pulse: grows to `scale` and fades to `minOpacity` at mid-cycle, then back (keyframe `pulse`).
 * Timeline "now" dot: usePulse(). Online pill dot: usePulse({ period: LOOP.onlinePulse }).
 */
export function usePulse({ active = true, period = LOOP.pulse, scale = 1.5, minOpacity = 0.5 } = {}) {
  const p = useLoopValue(active, (sv) => {
    sv.value = withRepeat(t(1, period / 2), -1, true, undefined, never);
  }, [period]);
  return useAnimatedStyle(() => ({
    opacity: 1 - (1 - minOpacity) * p.value,
    transform: [{ scale: 1 + (scale - 1) * p.value }],
  }));
}

/** Text cursor blink: on for half the period, off for half, no fade (keyframe `blink`). */
export function useBlink({ active = true, period = LOOP.blink } = {}) {
  const p = useLoopValue(active, (sv) => {
    sv.value = withRepeat(
      withSequence(withDelay(period / 2, t(1, 0), never), withDelay(period / 2, t(0, 0), never)),
      -1,
      false,
      undefined,
      never,
    );
  }, [period]);
  return useAnimatedStyle(() => ({ opacity: 1 - p.value }));
}

/**
 * Loading dot for buttons: rises 4 px and brightens at mid-cycle (keyframe `dot`).
 * Render three with delay 0, 120 and 240.
 */
export function useLoadingDot({ active = true, delay = 0 } = {}) {
  const p = useLoopValue(active, (sv) => {
    sv.value = withDelay(delay, withRepeat(t(1, LOOP.dots / 2, EASE.inOut), -1, true, undefined, never), never);
  }, [delay]);
  return useAnimatedStyle(() => ({
    opacity: 0.3 + 0.7 * p.value,
    transform: [{ translateY: -4 * p.value }],
  }));
}

/**
 * Sheen sweeping across the offline toggle (keyframe `shim`). Give it the width it sweeps over;
 * the returned style moves a highlight band from right to left.
 */
export function useShimmer({ active = true, width = 300 } = {}) {
  const p = useLoopValue(active, (sv) => {
    sv.value = withRepeat(t(1, LOOP.shimmer, EASE.linear), -1, false, undefined, never);
  }, []);
  return useAnimatedStyle(() => ({ transform: [{ translateX: width * (1 - 2 * p.value) }] }));
}

/** Slow handheld sway of the camera viewfinder (keyframe `handheld`). */
export function useHandheld({ active = true } = {}) {
  // Keyframe stops at 0%, 30%, 65% and 100% of the cycle; p walks 0 → 1 → 2 → 3 through them.
  const p = useLoopValue(active, (sv) => {
    const d = LOOP.handheld;
    sv.value = withRepeat(
      withSequence(t(0, 0), t(1, d * 0.3, EASE.inOut), t(2, d * 0.35, EASE.inOut), t(3, d * 0.35, EASE.inOut)),
      -1,
      false,
      undefined,
      never,
    );
  }, []);
  return useAnimatedStyle(() => {
    const stops = [0, 1, 2, 3];
    return {
      transform: [
        { translateX: interpolate(p.value, stops, [0, 3, -2, 0]) },
        { translateY: interpolate(p.value, stops, [0, -2, 3, 0]) },
        { rotate: `${interpolate(p.value, stops, [0, 0.4, -0.3, 0])}deg` },
      ],
    };
  });
}

/** Steady rotation (keyframe `spin`), e.g. a clock icon or spinner. */
export function useSpin({ active = true, period = LOOP.spin } = {}) {
  const p = useLoopValue(active, (sv) => {
    sv.value = withRepeat(t(1, period, EASE.linear), -1, false, undefined, never);
  }, [period]);
  return useAnimatedStyle(() => ({ transform: [{ rotate: `${p.value * 360}deg` }] }));
}

/** "New" chip wiggle, plays `times` then stops (keyframe `ding`). */
export function useDing({ active = true, times = 2 } = {}) {
  const p = useLoopValue(active, (sv) => {
    const d = LOOP.ding / 10;
    sv.value = withRepeat(
      withSequence(t(-6, d, EASE.inOut), t(6, d, EASE.inOut), t(-3, d, EASE.inOut), t(0, d, EASE.inOut), withDelay(d * 6, t(0, 0), never)),
      times,
      false,
      undefined,
      never,
    );
  }, [times]);
  return useAnimatedStyle(() => ({ transform: [{ rotate: `${p.value}deg` }] }));
}

// ---- One-shots: return [style, play] ----

/** Error shake, 5 px each way over 350 ms (keyframe `shake`). */
export function useShake() {
  const reduced = useReducedMotion();
  const x = useSharedValue(0);
  const play = useCallback(() => {
    if (reduced) return;
    const d = MOTION.shake.duration;
    x.value = withSequence(t(-5, d * 0.25), t(5, d * 0.5), t(0, d * 0.25));
  }, [reduced, x]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return [style, play];
}

/** Bell swing, 700 ms, pivoting near the top (keyframe `bellring`). */
export function useSwing() {
  const reduced = useReducedMotion();
  const r = useSharedValue(0);
  const play = useCallback(() => {
    if (reduced) return;
    const d = MOTION.bellSwing.duration / 5;
    r.value = withSequence(t(14, d, EASE.inOut), t(-12, d, EASE.inOut), t(8, d, EASE.inOut), t(-4, d, EASE.inOut), t(0, d, EASE.inOut));
  }, [reduced, r]);
  const style = useAnimatedStyle(() => ({
    transformOrigin: "50% 10%",
    transform: [{ rotate: `${r.value}deg` }],
  }));
  return [style, play];
}

/**
 * Quick scale bump. Defaults to the OTP digit "tap" (1.12 over 250 ms); for the Crew count
 * bump use useBump({ scale: 1.35, duration: MOTION.bump.duration, easing: EASE.check }).
 */
export function useBump({ scale = 1.12, duration = MOTION.digitTap.duration, easing = EASE.ease } = {}) {
  const reduced = useReducedMotion();
  const s = useSharedValue(1);
  const play = useCallback(() => {
    if (reduced) return;
    s.value = withSequence(t(scale, duration * 0.45, easing), t(1, duration * 0.55, easing));
  }, [reduced, s, scale, duration, easing]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return [style, play];
}
