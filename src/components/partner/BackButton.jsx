import { ArrowLeft } from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";

import { cn } from "@/lib/utils";
import { PressableScale } from "@/motion";
import { palette } from "@/theme/tokens";

// Back button (prototype `.back`): 40 px white circle with a 1 px border, presses to .92.
// Goes back one screen unless `onPress` is given.

export default function BackButton({ className, onPress, accessibilityLabel = "Go back" }) {
  const navigation = useNavigation();
  return (
    <PressableScale
      kind="back"
      onPress={onPress ?? (() => navigation.goBack())}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={4}
      className={cn("size-10 items-center justify-center rounded-full border border-border bg-card", className)}
    >
      <ArrowLeft size={20} color={palette.ink} strokeWidth={1.8} />
    </PressableScale>
  );
}
