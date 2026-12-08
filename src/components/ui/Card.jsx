import { View } from "react-native";

import { cn } from "@/lib/utils";
import { PressableScale } from "@/motion";
import { shadows } from "@/theme/tokens";

// Card (prototype `.card`; rules §2): white, radius 16, 1 px border, soft double shadow, padding 16.
//
//   <Card className="gap-2">…</Card>
//   <Card onPress={open} accessibilityLabel="Open current order">…</Card>   // presses to .98
//
// `flat` drops the shadow (cards inside a card, list groups on a sheet).

export default function Card({ className, style, flat = false, onPress, ...props }) {
  const classes = cn("rounded-card border border-border bg-card p-4", className);
  const styles = [flat ? null : shadows.card, style];

  if (onPress) {
    return (
      <PressableScale
        kind="card"
        accessibilityRole="button"
        onPress={onPress}
        className={classes}
        style={styles}
        {...props}
      />
    );
  }
  return <View className={classes} style={styles} {...props} />;
}
