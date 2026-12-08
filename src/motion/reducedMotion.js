import { useSyncExternalStore } from "react";
import { AccessibilityInfo } from "react-native";

// The system "reduce motion" setting, kept live. Reanimated's own useReducedMotion() reads it
// once at startup only, so a rider who turns it on while the app is open would still get full
// motion. This store follows the change.
//
// Spec: with reduced motion, slides and springs become a 150 ms fade, numbers appear at their
// final value without counting up, and pulses, ring sweeps and loops stop.

let reduced = false;
const listeners = new Set();

function set(value) {
  const next = Boolean(value);
  if (next === reduced) return;
  reduced = next;
  listeners.forEach((listener) => listener());
}

AccessibilityInfo.isReduceMotionEnabled?.()
  .then(set)
  .catch(() => {});
AccessibilityInfo.addEventListener?.("reduceMotionChanged", set);

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Current value, for code outside React (e.g. building an entering animation). */
export function isReducedMotion() {
  return reduced;
}

/** Re-renders when the setting changes. */
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, isReducedMotion, isReducedMotion);
}
