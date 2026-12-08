import { ScrollView, View } from "react-native";

import Screen from "@/components/ui/Screen";
import Text from "@/components/ui/Text";
import BackButton from "./BackButton";

// Frame for the document and selfie capture screens: back button and title on one row, then the
// capture body in a scroll view so the buttons stay reachable on short phones.

export default function CaptureScreen({ title, children }) {
  return (
    <Screen edges={["top", "bottom"]}>
      <View className="h-14 flex-row items-center gap-3 px-6">
        <BackButton />
        <Text accessibilityRole="header" numberOfLines={1} className="flex-1 font-jakarta-bold text-heading text-foreground">
          {title}
        </Text>
      </View>
      <ScrollView className="flex-1" contentContainerClassName="pb-6" showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
    </Screen>
  );
}
