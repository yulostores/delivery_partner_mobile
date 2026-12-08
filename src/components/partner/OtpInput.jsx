import { useEffect, useRef } from "react";
import { Pressable, TextInput, View } from "react-native";
import Animated from "react-native-reanimated";

import { cn } from "@/lib/utils";
import { useBlink, useBump, useShake } from "@/motion";
import Text from "@/components/ui/Text";

// Code boxes (prototype `.otp`), driven by one hidden TextInput that holds the keyboard focus, so
// the system number pad and SMS one-time-code autofill keep working.
//
// - Filled box: stronger border and a quick pop as the digit lands.
// - Current box: 2 px orange border, orange tint, blinking cursor.
// - status="success": every box turns green. status="error": the row shakes each time
//   `errorKey` changes (pass a counter you bump on every failed attempt).
//
// systemKeyboard={false}: the screen draws its own keypad (partner/Keypad). The hidden input still
// takes focus, without opening the system keyboard, so SMS autofill can still fill the code.
//
// Box width: 6-digit codes share the row equally; 4-digit codes (pickup / doorstep) use 58 px.

function Box({ digit, current, filled, status, height, width, muted }) {
  const [popStyle, pop] = useBump();
  const cursorStyle = useBlink({ active: current && status !== "success" });
  const wasFilled = useRef(filled);

  useEffect(() => {
    if (filled && !wasFilled.current) pop();
    wasFilled.current = filled;
  }, [filled, pop]);

  const success = status === "success";
  return (
    <Animated.View
      style={[{ height }, width ? { width } : { flex: 1 }, popStyle]}
      className={cn(
        "items-center justify-center rounded-input",
        success
          ? "border border-success bg-success-tint"
          : current
            ? "border-2 border-primary bg-primary-tint"
            : muted
              ? "border border-border bg-background" // Figma C2: 4-digit trip codes sit on the page colour
              : filled
                ? "border border-border-strong bg-card"
                : "border border-border bg-card",
      )}
    >
      {filled ? (
        <Text className={cn("font-jakarta-bold text-[20px] leading-[26px] tracking-[-0.2px]", success ? "text-success-strong" : "text-foreground")}>
          {digit}
        </Text>
      ) : current && !success ? (
        <Animated.View className="h-6 w-0.5 bg-primary" style={cursorStyle} />
      ) : null}
    </Animated.View>
  );
}

export default function OtpInput({
  length = 6,
  value,
  onChange,
  className,
  boxHeight = 58,
  boxWidth = length <= 4 ? 58 : undefined,
  status,
  errorKey,
  autoFocus = false,
  editable = true,
  accessibilityLabel = "OTP code",
  systemKeyboard = true,
}) {
  const inputRef = useRef(null);
  const digits = value.split("");
  const [shakeStyle, shake] = useShake();

  useEffect(() => {
    if (errorKey) shake();
  }, [errorKey, shake]);

  return (
    <Pressable
      onPress={() => inputRef.current?.focus()}
      accessibilityRole="none"
      className={cn("w-full", className)}
    >
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, "").slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        autoFocus={autoFocus}
        showSoftInputOnFocus={systemKeyboard}
        editable={editable && status !== "success"}
        maxLength={length}
        caretHidden
        style={{ position: "absolute", opacity: 0, height: 1, width: 1 }}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={`${length} digits`}
      />
      <Animated.View
        className="flex-row gap-[10px]"
        style={shakeStyle}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {Array.from({ length }).map((_, i) => (
          <Box
            key={i}
            digit={digits[i]}
            filled={i < digits.length}
            current={i === digits.length}
            status={status}
            height={boxHeight}
            width={boxWidth}
            muted={length <= 4}
          />
        ))}
      </Animated.View>
    </Pressable>
  );
}
