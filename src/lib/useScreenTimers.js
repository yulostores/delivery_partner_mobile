import { useCallback, useEffect, useMemo, useRef } from "react";
import { useFocusEffect } from "@react-navigation/native";

// Timers owned by a screen (rules §4.4; prototype `later` / `every` / `clearT`).
//
//   const timers = useScreenTimers();
//   timers.later(() => setStep("done"), 650);
//   const id = timers.every(tick, 1000);  …  timers.clear(id);
//
// Every timeout and interval started through it is cleared when the screen loses focus (another
// screen pushed on top, a tab switch) and when it unmounts, so nothing fires on a screen the
// rider has left. Pass { clearOnBlur: false } for a screen whose timer must keep running under a
// transparent modal (the offer countdown under the skip-reason sheet, for example).

export default function useScreenTimers({ clearOnBlur = true } = {}) {
  const ids = useRef(new Set());

  const clearAll = useCallback(() => {
    ids.current.forEach((id) => {
      clearTimeout(id);
      clearInterval(id);
    });
    ids.current.clear();
  }, []);

  useFocusEffect(
    useCallback(() => (clearOnBlur ? clearAll : undefined), [clearOnBlur, clearAll]),
  );
  useEffect(() => clearAll, [clearAll]);

  return useMemo(
    () => ({
      later(fn, ms) {
        const id = setTimeout(() => {
          ids.current.delete(id);
          fn();
        }, ms);
        ids.current.add(id);
        return id;
      },
      every(fn, ms) {
        const id = setInterval(fn, ms);
        ids.current.add(id);
        return id;
      },
      clear(id) {
        clearTimeout(id);
        clearInterval(id);
        ids.current.delete(id);
      },
      clearAll,
    }),
    [clearAll],
  );
}
