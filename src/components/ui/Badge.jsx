import { View } from "react-native";
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils";
import Text from "./Text";

// Chip / badge (prototype `.chip` + `.c-*`; rules §2): a pill with a tinted background and dark
// text of the same hue, 12/600.
//
//   <Badge variant="success" icon={<Check size={14} color={palette.greenStrong} />}>Verified</Badge>
//
// Status is never colour alone (rules §6): the label always says it, and an icon can back it up.
// Variants: primary (orange), success, info, warning, destructive, muted. `default` is kept as an
// alias of primary for older call sites.

const chipVariants = cva("flex-row items-center self-start gap-[5px] rounded-full px-[10px] py-[5px]", {
  variants: {
    variant: {
      primary: "bg-primary-tint",
      default: "bg-primary-tint",
      success: "bg-success-tint",
      info: "bg-info-tint",
      warning: "bg-warning-tint",
      destructive: "bg-destructive-tint",
      muted: "bg-secondary",
    },
  },
  defaultVariants: { variant: "muted" },
});

const textVariants = cva("font-jakarta-semibold text-caption", {
  variants: {
    variant: {
      primary: "text-primary-pressed",
      default: "text-primary-pressed",
      success: "text-success-strong",
      info: "text-info-strong",
      warning: "text-warning-strong",
      destructive: "text-destructive-strong",
      muted: "text-ink-2",
    },
  },
  defaultVariants: { variant: "muted" },
});

export default function Badge({ variant, icon, className, textClassName, children, ...props }) {
  return (
    <View className={cn(chipVariants({ variant }), className)} {...props}>
      {icon}
      <Text className={cn(textVariants({ variant }), textClassName)} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}

// The rules call this primitive "Chip"; same component.
export { Badge as Chip };
