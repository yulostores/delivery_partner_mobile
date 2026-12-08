import { View } from "react-native";

import { cn } from "@/lib/utils";
import Text from "@/components/ui/Text";

// Trip progress (prototype `.tsteps`): three equal segments, each a 4 px bar over a label.
// Done and current bars are orange; the current label is bold orange, done labels get a tick.
// The third step is "Collect" for a cash order and "Hand over" for a prepaid one.
//
//   <TripSteps current={1} cod={order.payment === "cod"} />

export default function TripSteps({ current, cod = false }) {
  const steps = ["Pickup", "Deliver", cod ? "Collect" : "Hand over"];
  return (
    <View
      className="flex-row gap-2"
      accessible
      accessibilityLabel={`Step ${current + 1} of 3: ${steps[current]}`}
    >
      {steps.map((label, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <View key={label} className="flex-1 gap-1.5">
            <View className={cn("h-1 rounded-full", done || now ? "bg-primary" : "bg-border")} />
            <Text
              className={cn(
                "text-caption",
                now ? "font-jakarta-bold text-primary-pressed" : "font-jakarta-medium text-ink-2",
              )}
            >
              {done ? `✓ ${label}` : label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
