import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import Screen from "@/components/ui/Screen";
import Text from "@/components/ui/Text";
import { PressableScale } from "@/motion";
import BackButton from "./BackButton";
import TripSteps from "./TripSteps";

// Frame for the trip's form screens, "At the restaurant" and "Collect payment" (prototype
// `#s-restaurant`, `#s-collect` with `.fs` + `.cta`): back button, h1 + meta line, trip steps,
// then the body in a scroll view, and the CTA pinned at the bottom with a one-line hint above
// it that says what is still missing. The hint can be a link (`helpAction`), which the spec
// uses to open the camera straight from "Take a delivery photo to finish".

export default function TripFormScreen({ title, subtitle, step, cod, help, helpAction, footer, children }) {
  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View className="h-14 flex-row items-center px-6">
          <BackButton />
        </View>
        <ScrollView
          className="flex-1"
          contentContainerClassName="gap-[14px] px-6 pb-6 pt-1"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="mb-1.5 gap-1">
            <Text accessibilityRole="header" className="font-jakarta-extrabold text-display text-foreground">
              {title}
            </Text>
            {subtitle ? <Text className="text-label text-ink-2">{subtitle}</Text> : null}
          </View>
          <TripSteps current={step} cod={cod} />
          {children}
        </ScrollView>

        <View className="gap-2 px-6 pb-4 pt-2">
          {help ? (
            helpAction ? (
              <PressableScale
                kind="small"
                onPress={helpAction}
                accessibilityRole="button"
                accessibilityLabel={help}
                className="min-h-11 items-center justify-center self-center px-2"
              >
                <Text className="font-jakarta-bold text-label text-primary-pressed underline">{help}</Text>
              </PressableScale>
            ) : (
              <Text className="min-h-5 text-center font-jakarta-medium text-caption text-ink-2" accessibilityLiveRegion="polite">
                {help}
              </Text>
            )
          ) : null}
          {footer}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
