import { View } from "react-native";

import { cn } from "@/lib/utils";
import Text from "@/components/ui/Text";
import { palette } from "@/theme/tokens";

// Round initials avatar (prototype `.av-sm`), with an optional status dot: green online, amber
// on a break. The dot is decorative; the row beside it always says the status in words.

export default function Avatar({ initials, color = palette.orange, size = 40, status }) {
  return (
    <View
      className="items-center justify-center rounded-full"
      style={{ width: size, height: size, backgroundColor: color }}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <Text className="font-jakarta-bold text-white" style={{ fontSize: size >= 48 ? 15 : 13 }}>
        {initials}
      </Text>
      {status === "online" || status === "break" ? (
        <View
          className={cn(
            "absolute -bottom-px -right-px size-3 rounded-full border-2 border-white",
            status === "online" ? "bg-success" : "bg-warning",
          )}
        />
      ) : null}
    </View>
  );
}
