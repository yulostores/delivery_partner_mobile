import { useEffect, useRef, useState } from "react";
import { Easing } from "react-native";

import Text from "@/components/ui/Text";
import { MOTION } from "./tokens";
import { useReducedMotion } from "./reducedMotion";

// Counts a number up to `value` over 700 ms (spec: money and order counters).
//
// It always starts from the value already shown, never from 0 again (QA fix #22). Pass
// `memoryKey` to remember that value across unmounts, so Home counts on from where it was when
// the rider comes back to it; without a key the first mount counts up from 0.
// A value that goes DOWN (cash in hand after a deposit) is shown at once, not counted down.
// Under reduced motion the final value is shown straight away.
//
//   <CountUp value={todayEarnings} memoryKey="home.earned" format={formatRupees}
//            className="font-jakarta-extrabold text-heading" />

const shown = new Map(); // memoryKey → last value shown

const easeOut = Easing.bezier(0, 0, 0.58, 1);
const defaultFormat = (n) => String(Math.round(n));

export default function CountUp({
  value,
  format = defaultFormat,
  memoryKey,
  duration = MOTION.countUp.duration,
  ...textProps
}) {
  const reduced = useReducedMotion();
  const target = Number(value) || 0;
  const start = memoryKey && shown.has(memoryKey) ? shown.get(memoryKey) : 0;
  const [display, setDisplay] = useState(reduced || target < start ? target : start);
  const current = useRef(display);

  useEffect(() => {
    const from = current.current;
    const finish = () => {
      current.current = target;
      if (memoryKey) shown.set(memoryKey, target);
      setDisplay(target);
    };
    if (reduced || target <= from) {
      finish();
      return undefined;
    }

    let frame;
    const began = Date.now();
    const step = () => {
      const t = Math.min(1, (Date.now() - began) / duration);
      const next = from + (target - from) * easeOut(t);
      current.current = next;
      if (memoryKey) shown.set(memoryKey, next);
      setDisplay(next);
      if (t < 1) frame = requestAnimationFrame(step);
      else finish();
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, reduced, duration, memoryKey]);

  // Screen readers get the real value, not a number mid-count.
  return (
    <Text accessibilityLabel={format(target)} {...textProps}>
      {format(display)}
    </Text>
  );
}
