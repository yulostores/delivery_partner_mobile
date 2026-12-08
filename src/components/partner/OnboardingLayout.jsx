import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { cn } from "@/lib/utils";
import Screen from "@/components/ui/Screen";
import Text from "@/components/ui/Text";
import BackButton from "./BackButton";

// Page layout shared by the onboarding form screens (prototype `.back` + `.fs` + `.cta`):
// a 40 px back button top-left, content in a scroll view with 24 px sides and 14 px gaps, and the
// main button pinned 24 px from the sides at the bottom, kept above the keyboard.
//
//   <OnboardingLayout onBack={…} footer={<Button …>Continue</Button>}>
//     <StepHeader … />
//     …fields…
//   </OnboardingLayout>
//
// bottom: a full-width panel flush with the screen's bottom edge (e.g. the OTP keypad); it
// handles the bottom safe area itself.
// onBack: true (default) = go back one screen, a function = custom, false = no back button.

export default function OnboardingLayout({ onBack = true, footer, bottom, children, contentClassName, scroll = true }) {
  const Body = scroll ? ScrollView : View;
  const bodyProps = scroll
    ? {
        className: "flex-1",
        contentContainerClassName: cn("gap-[14px] px-6 pb-6 pt-3", contentClassName),
        keyboardShouldPersistTaps: "handled",
        showsVerticalScrollIndicator: false,
      }
    : { className: cn("flex-1 gap-[14px] px-6 pb-6 pt-3", contentClassName) };

  return (
    <Screen edges={bottom ? ["top"] : ["top", "bottom"]}>
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View className="h-14 justify-center px-6">
          {onBack ? <BackButton onPress={typeof onBack === "function" ? onBack : undefined} /> : null}
        </View>
        <Body {...bodyProps}>{children}</Body>
        {footer ? <View className="gap-3 px-6 pb-4 pt-3">{footer}</View> : null}
        {bottom}
      </KeyboardAvoidingView>
    </Screen>
  );
}

// Page title + subtitle (prototype `.h1` + `.mt`).
export function PageTitle({ title, subtitle }) {
  return (
    <View className="gap-1.5 pt-1.5">
      <Text accessibilityRole="header" className="font-jakarta-extrabold text-display text-foreground">
        {title}
      </Text>
      {subtitle ? <Text className="text-label text-ink-2">{subtitle}</Text> : null}
    </View>
  );
}
