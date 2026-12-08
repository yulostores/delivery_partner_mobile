import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Delete } from "lucide-react-native";

import Text from "@/components/ui/Text";
import { PressableScale } from "@/motion";
import { palette, shadows } from "@/theme/tokens";

// Drawn number pad (prototype `.pad`): a pale-orange panel pinned to the bottom of the screen with
// 24 px top corners, 3 columns of white 52 px keys (20/600 digits, Figma A3) and a ghost delete key.
// Keys press to .94 (no scale under reduced motion). `onKey` gets "0"–"9" or "back".

const ROWS = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  [null, "0", "back"],
];

export default function Keypad({ onKey, disabled = false }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="gap-2 rounded-t-[24px] bg-primary-wash px-4 pt-4"
      style={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}
    >
      {ROWS.map((row, r) => (
        <View key={r} className="flex-row gap-[7px]">
          {row.map((k, c) =>
            k === null ? (
              <View key={c} className="h-[52px] flex-1" />
            ) : k === "back" ? (
              <PressableScale
                key={c}
                kind="key"
                disabled={disabled}
                onPress={() => onKey("back")}
                accessibilityRole="button"
                accessibilityLabel="Delete"
                className="h-[52px] flex-1 items-center justify-center rounded-tile"
              >
                <Delete size={24} color={palette.ink} strokeWidth={1.8} />
              </PressableScale>
            ) : (
              <PressableScale
                key={c}
                kind="key"
                disabled={disabled}
                onPress={() => onKey(k)}
                accessibilityRole="button"
                accessibilityLabel={k}
                className="h-[52px] flex-1 items-center justify-center rounded-tile bg-card"
                style={shadows.key}
              >
                <Text className="font-jakarta-semibold text-[20px] leading-[26px] tracking-[-0.2px] text-foreground">{k}</Text>
              </PressableScale>
            ),
          )}
        </View>
      ))}
    </View>
  );
}
