import { isValidElement, useState } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { PressableScale, useLoadingDot } from "@/motion";
import { shadows } from "@/theme/tokens";
import Text from "./Text";

// Button (prototype `.btn`; rules §2): 54 tall, radius 16, 16/700 label.
//
//   <Button onPress={…}>Continue</Button>
//   <Button variant="secondary">Skip</Button>
//   <Button loading={mutation.isPending}>Verify</Button>
//
// Variants: default (orange, orange shadow), secondary (white, orange border), neutral (grey),
// destructive (red), success (green), ghost (text only). `disabled` overrides the variant with
// the grey disabled look. `loading` shows three bouncing dots and ignores taps.
// Pressing scales to .97 and darkens, as in the prototype.
//
// Shadows are style objects (tokens.shadows), not shadow-* classes: NativeWind remounts a
// component whose shadow classes change between renders, which used to crash the app.

const containerVariants = cva("flex-row items-center justify-center gap-2 rounded-card", {
  variants: {
    variant: {
      default: "bg-primary",
      secondary: "border-[1.5px] border-primary-border bg-card",
      neutral: "bg-secondary",
      ghost: "bg-transparent",
      destructive: "bg-destructive",
      success: "bg-success",
      disabled: "bg-border",
    },
    size: {
      default: "h-[54px] px-6",
      lg: "h-[54px] px-6",
      // Inline / secondary actions; still a 44 px tap target.
      sm: "h-11 px-5",
    },
  },
  defaultVariants: { variant: "default", size: "default" },
});

const pressedBg = {
  default: "bg-primary-pressed",
  secondary: "bg-primary-tint",
  neutral: "bg-border",
  ghost: "bg-secondary",
};

const textVariants = cva("text-center font-jakarta-bold", {
  variants: {
    variant: {
      default: "text-white",
      secondary: "text-primary-pressed",
      neutral: "text-foreground",
      ghost: "text-foreground",
      destructive: "text-white",
      success: "text-white",
      disabled: "text-faint",
    },
    size: {
      default: "text-body",
      lg: "text-body",
      sm: "text-label",
    },
  },
  defaultVariants: { variant: "default", size: "default" },
});

const shadowFor = { default: shadows.button, success: shadows.buttonGreen };

// Matches the text colour of each variant (the prototype's dots use currentColor).
const dotClass = {
  default: "bg-white",
  destructive: "bg-white",
  success: "bg-white",
  secondary: "bg-primary-pressed",
  neutral: "bg-foreground",
  ghost: "bg-foreground",
  disabled: "bg-faint",
};

function Dot({ delay, className }) {
  const style = useLoadingDot({ delay });
  return <Animated.View className={cn("size-2 rounded-full", className)} style={style} />;
}

export default function Button({
  children,
  variant = "default",
  size = "default",
  disabled,
  loading = false,
  className,
  textClassName,
  style,
  onPress,
  accessibilityLabel,
  ...props
}) {
  const [pressed, setPressed] = useState(false);
  const effectiveVariant = disabled && variant !== "disabled" ? "disabled" : variant;
  const inactive = disabled || loading;
  const isPressedLook = (pressed || loading) && !disabled;

  const shadow = isPressedLook && effectiveVariant === "default" ? shadows.pressed : shadowFor[effectiveVariant];
  const label = typeof children === "string" ? children : undefined;

  return (
    <PressableScale
      kind="button"
      onPress={inactive ? undefined : onPress}
      disabled={inactive}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled, busy: loading }}
      className={cn(
        containerVariants({ variant: effectiveVariant, size }),
        isPressedLook && pressedBg[effectiveVariant],
        className,
      )}
      style={[shadow, style]}
      {...props}
    >
      {/* collapsable={false}: at opacity 1 Android would otherwise drop this wrapper and recreate it at
          opacity 0, moving the label between parents each time `loading` flips. Doing that while a
          new screen mounts crashed the app to a blank screen (seen on device 2026-12-19). */}
      <View
        collapsable={false}
        className="flex-row items-center justify-center gap-2"
        style={{ opacity: loading ? 0 : 1 }}
      >
        {isValidElement(children) ? (
          children
        ) : (
          // Plain strings AND interpolated JSX (`Continue {n}` arrives as an array): RN throws on
          // a bare text node inside a View, so anything that isn't an element is wrapped here.
          <Text className={cn(textVariants({ variant: effectiveVariant, size }), textClassName)}>
            {children}
          </Text>
        )}
      </View>
      {loading && (
        <View className="absolute inset-0 flex-row items-center justify-center gap-1.5" pointerEvents="none">
          {[0, 120, 240].map((delay) => (
            <Dot key={delay} delay={delay} className={dotClass[effectiveVariant]} />
          ))}
        </View>
      )}
    </PressableScale>
  );
}
