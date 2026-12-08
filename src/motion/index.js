// Motion system for the rider app. Timings and curves come from the Rider prototype (QA v3)
// and the handoff spec; see docs/UI-REDESIGN-RULES.md §3.
//
//   import { animateTo, enter, usePulse, CountUp, PressableScale } from "@/motion";

import "./interop";

export { EASE, MOTION, LOOP, SPRING, DISTANCE, PRESS_SCALE } from "./tokens";
export { isReducedMotion, useReducedMotion } from "./reducedMotion";
export { motion, animateTo, animateToAfter, jumpTo } from "./animate";
export { enter, exit } from "./entering";
export {
  usePulse,
  useBlink,
  useLoadingDot,
  useShimmer,
  useHandheld,
  useSpin,
  useDing,
  useShake,
  useSwing,
  useBump,
} from "./loops";
export { stackTransition, fadeTransition, tabTransition } from "./navigation";
export { default as CountUp } from "./CountUp";
export { default as PressableScale } from "./PressableScale";
export { default as Confetti } from "./Confetti";
