import { useEffect, useRef, useState } from "react";

import SmallButton from "@/components/ui/SmallButton";

// A destructive small button that needs two taps within 3 s (spec QA fix #19, "Remove friend"):
// the first tap turns it red and reads "Tap again to remove"; a second tap within 3 s confirms,
// otherwise it resets.
//
//   <TwoTapConfirm label="Remove" armedLabel="Tap again to remove" onConfirm={() => remove(id)} />

const WINDOW_MS = 3000;

export default function TwoTapConfirm({ label, armedLabel, onConfirm, className }) {
  const [armed, setArmed] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  function press() {
    if (armed) {
      clearTimeout(timer.current);
      setArmed(false);
      onConfirm();
      return;
    }
    setArmed(true);
    timer.current = setTimeout(() => setArmed(false), WINDOW_MS);
  }

  return (
    <SmallButton
      variant={armed ? "warn" : "neutral"}
      onPress={press}
      className={className}
      accessibilityLabel={armed ? `${armedLabel}. Tap to confirm` : label}
    >
      {armed ? armedLabel : label}
    </SmallButton>
  );
}
