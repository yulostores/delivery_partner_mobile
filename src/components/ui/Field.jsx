import { View } from "react-native";
import { CircleCheck, Info } from "lucide-react-native";

import { cn } from "@/lib/utils";
import { palette } from "@/theme/tokens";
import Text from "./Text";

// Form field (prototype `.field`): a 12/600 grey label above its control, 6 px apart.
//
//   <Field label="Full name"><Input … /></Field>

export function Field({ label, hint, children, className }) {
  return (
    <View className={cn("gap-1.5", className)}>
      {label ? <Text className="font-jakarta-semibold text-caption text-ink-2">{label}</Text> : null}
      {children}
      {hint ? <Text className="font-jakarta-medium text-caption text-ink-2">{hint}</Text> : null}
    </View>
  );
}

// A one-line message under a form or control, with an icon so it never relies on colour alone.
//   <FormMessage>That code is wrong. 2 tries left.</FormMessage>
//   <FormMessage tone="success">Number verified</FormMessage>
const TONES = {
  error: { icon: Info, color: palette.redStrong, text: "text-destructive-strong" },
  success: { icon: CircleCheck, color: palette.greenStrong, text: "text-success-strong" },
  info: { icon: Info, color: palette.ink2, text: "text-ink-2" },
};

export function FormMessage({ tone = "error", children, className, onPress }) {
  const t = TONES[tone] ?? TONES.error;
  const Icon = t.icon;
  return (
    <View
      className={cn("flex-row items-center gap-1.5", className)}
      accessibilityRole={tone === "error" ? "alert" : undefined}
      accessibilityLiveRegion="polite"
    >
      <Icon size={16} color={t.color} strokeWidth={1.8} />
      <Text className={cn("flex-1 font-jakarta-semibold text-label", t.text)} onPress={onPress}>
        {children}
      </Text>
    </View>
  );
}

export default Field;
