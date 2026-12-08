import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";

import { cn } from "@/lib/utils";
import Text from "@/components/ui/Text";
import BackButton from "./BackButton";

// Screen header for the Profile sub-screens (prototype `.back` + title): the round back button
// and an 18/700 title on one 56 px row. `onBack`: `true` goes back one screen, a function does
// whatever it says, absent hides the button.

export default function AppBar({ title, className, onBack }) {
  const navigation = useNavigation();
  const handleBack = onBack === true ? () => navigation.goBack() : onBack;

  return (
    <View className={cn("h-14 w-full flex-row items-center gap-3 px-6", className)}>
      {handleBack ? <BackButton onPress={handleBack} /> : null}
      <Text accessibilityRole="header" className="flex-1 font-jakarta-bold text-heading text-foreground" numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}
