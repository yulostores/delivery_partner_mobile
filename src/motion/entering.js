import { Platform } from "react-native";
import {
  FadeIn,
  FadeInDown,
  FadeInRight,
  FadeOut,
  ReduceMotion,
  SlideInDown,
  SlideOutDown,
  ZoomIn,
} from "react-native-reanimated";

import { DISTANCE, MOTION } from "./tokens";
import { isReducedMotion } from "./reducedMotion";

// Entering / exiting presets for Animated.View's `entering` and `exiting` props:
//
//   <Animated.View entering={enter.rise({ delay: 120 })}>…</Animated.View>
//
// Call them during render, not at module level, so each one reads the current reduced-motion
// setting and gets its own builder. Under reduced motion every preset becomes the spec's 150 ms
// fade, with no movement and no delay stagger.
//
// Built on reanimated's predefined animations, NOT on Keyframe: on web, reanimated 4.7 writes a
// Keyframe's transforms without units (`translateY(18)`, invalid CSS) and drops custom curves,
// and the animated view ended up taking no space at all (seen on the phone-entry hero, Dec 2026).
// The predefined ones work on web and native. On native they also get the exact start offset
// (withInitialValues) and curve; on web they use reanimated's defaults (25 px, its own easing).

const never = ReduceMotion.Never;
const native = Platform.OS !== "web";

function reducedFade() {
  return FadeIn.duration(MOTION.reduced.duration).reduceMotion(never);
}

// Applies duration, curve (native only), delay, and an exact start state (native only).
function tune(builder, { duration, easing }, delay, initial) {
  let b = builder.duration(duration).reduceMotion(never);
  if (native) {
    b = b.easing(easing);
    if (initial) b = b.withInitialValues(initial);
  }
  return delay ? b.delay(delay) : b;
}

export const enter = {
  /** Fade (splash → phone, approved → home, trip step changes). */
  fade({ delay = 0 } = {}) {
    if (isReducedMotion()) return reducedFade();
    return tune(FadeIn, MOTION.fade, delay);
  },

  /** Rise 18 px and fade in (splash text, success screens). */
  rise({ delay = 0, distance = DISTANCE.rise, duration = MOTION.rise.duration } = {}) {
    if (isReducedMotion()) return reducedFade();
    return tune(FadeInDown, { duration, easing: MOTION.rise.easing }, delay, {
      opacity: 0,
      transform: [{ translateY: distance }],
    });
  },

  /** Tab or segmented-tab swap: 8 px rise plus fade, 220 ms. */
  tab({ delay = 0 } = {}) {
    if (isReducedMotion()) return reducedFade();
    return tune(FadeInDown, MOTION.tab, delay, { opacity: 0, transform: [{ translateY: DISTANCE.tabRise }] });
  },

  /** Earnings pane: slide in sideways from `dx` (positive = from the right) and fade. */
  pane({ dx = DISTANCE.pane, delay = 0 } = {}) {
    if (isReducedMotion()) return reducedFade();
    return tune(FadeInRight, MOTION.pane, delay, { opacity: 0, transform: [{ translateX: dx }] });
  },

  /** Scale up with overshoot (logo, success badge, pop-in icons). */
  pop({ delay = 0, strong = false } = {}) {
    if (isReducedMotion()) return reducedFade();
    return tune(ZoomIn, strong ? MOTION.badgePop : MOTION.logoPop, delay, {
      opacity: 0,
      transform: [{ scale: 0.3 }],
    });
  },

  /** Slide up from below the screen edge (camera, full-screen overlays). */
  slideUp({ delay = 0 } = {}) {
    if (isReducedMotion()) return reducedFade();
    return tune(SlideInDown, MOTION.camera, delay);
  },
};

export const exit = {
  fade() {
    return FadeOut.duration(isReducedMotion() ? MOTION.reduced.duration : MOTION.toastOut.duration).reduceMotion(
      never,
    );
  },

  slideDown() {
    if (isReducedMotion()) return FadeOut.duration(MOTION.reduced.duration).reduceMotion(never);
    return tune(SlideOutDown, MOTION.camera, 0);
  },
};
