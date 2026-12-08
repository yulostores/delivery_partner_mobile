import { View } from "react-native";
import Animated from "react-native-reanimated";
import { Check } from "lucide-react-native";

import { cn } from "@/lib/utils";
import { enter, usePulse } from "@/motion";
import { palette } from "@/theme/tokens";
import Text from "@/components/ui/Text";

// Vertical status timeline (prototype `.tl`): a 24 px dot per step joined by a 2 px rail.
//   done → green dot with a white tick (pops in), green rail
//   now  → amber-tint dot with a pulsing amber centre, amber sub-label
//   todo → white dot, grey title
// Each step also says its state in words for screen readers.
//
//   <Timeline steps={[{ title, detail, state: "done" | "now" | "todo" }, …]} />

function Dot({ state }) {
  const pulse = usePulse({ active: state === "now" });
  if (state === "done") {
    return (
      <Animated.View entering={enter.pop()} className="size-6 items-center justify-center rounded-full bg-success">
        <Check size={14} color={palette.white} strokeWidth={2.6} />
      </Animated.View>
    );
  }
  if (state === "now") {
    return (
      <View className="size-6 items-center justify-center rounded-full bg-warning-tint">
        <Animated.View className="size-2.5 rounded-full bg-warning" style={pulse} />
      </View>
    );
  }
  return <View className="size-6 rounded-full border-[1.5px] border-border-strong bg-card" />;
}

const STATE_WORD = { done: "done", now: "in progress", todo: "not started" };

export default function Timeline({ steps }) {
  return (
    <View>
      {steps.map((step, i) => {
        const last = i === steps.length - 1;
        return (
          <View
            key={step.title}
            className="flex-row gap-[14px]"
            accessible
            accessibilityLabel={`${step.title}, ${STATE_WORD[step.state]}${step.detail ? `. ${step.detail}` : ""}`}
          >
            <View className="items-center">
              <Dot state={step.state} />
              {!last && (
                <View className={cn("h-[30px] w-0.5", step.state === "done" ? "bg-success" : "bg-border")} />
              )}
            </View>
            <View className="flex-1 gap-0.5 pt-0.5">
              <Text
                className={cn("font-jakarta-semibold text-label", step.state === "todo" ? "text-ink-2" : "text-foreground")}
              >
                {step.title}
              </Text>
              {step.detail ? (
                <Text
                  className={cn(
                    "font-jakarta-medium text-caption",
                    step.state === "now" ? "text-warning-strong" : "text-ink-2",
                  )}
                >
                  {step.detail}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
