import { cn } from "@/lib/utils";
import { PressableScale } from "@/motion";
import Text from "./Text";

// Small button (prototype `.sbtn`): 40 tall, radius 12, 14/700, presses to .95. Variants:
// primary (orange), neutral (grey), success (green tint), warn (red tint — "Tap again to remove").
// The 40 px height gets hitSlop to reach a 44 px tap target.
//
//   <SmallButton variant="success" icon={<Zap … />} onPress={cheer}>Send a cheer</SmallButton>

const BG = { primary: "bg-primary", neutral: "bg-secondary", success: "bg-success-tint", warn: "bg-destructive-tint" };
const FG = { primary: "text-white", neutral: "text-foreground", success: "text-success-strong", warn: "text-destructive-strong" };

export default function SmallButton({ variant = "neutral", icon, children, onPress, disabled, className, accessibilityLabel }) {
  return (
    <PressableScale
      kind="small"
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityLabel={accessibilityLabel ?? (typeof children === "string" ? children : undefined)}
      className={cn("h-10 flex-row items-center justify-center gap-1.5 rounded-tile px-[14px]", BG[variant], disabled && "opacity-60", className)}
    >
      {icon}
      <Text className={cn("font-jakarta-bold text-label", FG[variant])} numberOfLines={1}>
        {children}
      </Text>
    </PressableScale>
  );
}
