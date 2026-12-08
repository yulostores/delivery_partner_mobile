import { View } from "react-native";

import { cn } from "@/lib/utils";
import { palette } from "@/theme/tokens";

// Icon tile (prototype `.tile` + `.t-*`; rules §2): a square with rounded corners and a centred
// icon, tinted by tone. 40 px / radius 12 by default; size 36 → radius 10, size 32 → radius 10.
//
//   <IconTile icon={Leaf} tone="success" />

const TONES = {
  primary: { bg: "bg-primary-tint", color: palette.orange },
  success: { bg: "bg-success-tint", color: palette.green },
  info: { bg: "bg-info-tint", color: palette.blue },
  warning: { bg: "bg-warning-tint", color: palette.amberStrong },
  destructive: { bg: "bg-destructive-tint", color: palette.red },
  muted: { bg: "bg-secondary", color: palette.ink2 },
  // Filled orange: the prototype's selected vehicle option.
  solid: { bg: "bg-primary", color: palette.white },
};

export default function IconTile({ icon: Icon, tone = "primary", size = 40, iconSize, className }) {
  const t = TONES[tone] ?? TONES.primary;
  const radius = size >= 40 ? 12 : 10;
  return (
    <View
      className={cn("items-center justify-center", t.bg, className)}
      style={{ width: size, height: size, borderRadius: radius }}
    >
      {Icon ? <Icon size={iconSize ?? (size >= 36 ? 20 : 16)} color={t.color} strokeWidth={1.8} /> : null}
    </View>
  );
}
