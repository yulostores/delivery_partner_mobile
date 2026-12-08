import { ReduceMotion, withDelay, withTiming } from "react-native-reanimated";

import { MOTION } from "./tokens";
import { isReducedMotion } from "./reducedMotion";

// Timing configs from the named motions in ./tokens.
//
// Every config sets reduceMotion: Never. Reanimated's default would jump straight to the end
// value when the system setting is on, but the spec wants a short fade instead, so the decision
// is made here, in one place: motion(name) returns the 150 ms "reduced" timing when needed.
// Animations that move things (slide, scale, overshoot) should also skip the movement and
// animate opacity only when reduced; see entering.js for that pattern.

/** Timing config for a named motion, e.g. motion("sheet"). */
export function motion(name, { reduced = isReducedMotion() } = {}) {
  const spec = reduced ? MOTION.reduced : MOTION[name];
  if (__DEV__ && !spec) throw new Error(`Unknown motion "${name}"`);
  return { duration: spec.duration, easing: spec.easing, reduceMotion: ReduceMotion.Never };
}

/** withTiming with a named motion: sv.value = animateTo(1, "sheet"). */
export function animateTo(toValue, name, callback, options) {
  return withTiming(toValue, motion(name, options), callback);
}

/** animateTo after a delay. The delay is dropped under reduced motion. */
export function animateToAfter(delay, toValue, name, callback, options) {
  const reduced = options?.reduced ?? isReducedMotion();
  const anim = withTiming(toValue, motion(name, { reduced }), callback);
  return reduced || !delay ? anim : withDelay(delay, anim, ReduceMotion.Never);
}

/** Instant change, for setting a start value inside a sequence. */
export function jumpTo(toValue) {
  return withTiming(toValue, { duration: 0, reduceMotion: ReduceMotion.Never });
}
