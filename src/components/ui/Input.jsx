import { forwardRef, useRef, useState } from "react";
import { Platform, TextInput, View } from "react-native";

import { cn } from "@/lib/utils";
import { palette, shadows } from "@/theme/tokens";
import { useKeyboardScroll } from "./KeyboardScroll";

// Text input (prototype `.inp`; rules §2): 52 tall, radius 14, white, 1 px border. Focus turns the
// border orange with a 4 px orange ring; `invalid` turns it red.
//
//   <Input icon={User} value={name} onChangeText={setName} />
//   <Input left={<Text>+91</Text>} keyboardType="number-pad" … />
//
// `className` styles the box (height, radius, padding); `style` and every other prop go to the
// TextInput inside. `icon` is a lucide component drawn at 20 px in the tertiary grey.

const webNoOutline = Platform.OS === "web" ? { outlineStyle: "none" } : null;

const Input = forwardRef(function Input(
  { className, inputClassName, style, icon: Icon, left, right, invalid = false, editable = true, onFocus, onBlur, ...props },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const boxRef = useRef(null);
  // Inside a <KeyboardScrollView>, the field scrolls itself above the keyboard when focused.
  const keyboardScroll = useKeyboardScroll();

  return (
    <View
      ref={boxRef}
      className={cn(
        "h-[52px] w-full flex-row items-center gap-[10px] rounded-input border bg-card px-4",
        invalid ? "border-destructive" : focused ? "border-primary" : "border-border",
        !editable && "bg-secondary",
        className,
      )}
      style={focused && !invalid ? shadows.focus : null}
    >
      {Icon && <Icon size={20} color={palette.ink3} strokeWidth={1.8} />}
      {left}
      <TextInput
        ref={ref}
        editable={editable}
        placeholderTextColor={palette.ink3}
        className={cn(
          "h-full flex-1 font-jakarta-medium text-body",
          editable ? "text-foreground" : "text-ink-2",
          inputClassName,
        )}
        style={[webNoOutline, style]}
        onFocus={(e) => {
          setFocused(true);
          keyboardScroll?.onFocus(boxRef.current);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          keyboardScroll?.onBlur(boxRef.current);
          onBlur?.(e);
        }}
        {...props}
      />
      {right}
    </View>
  );
});

export default Input;
