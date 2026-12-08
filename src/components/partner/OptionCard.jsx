import { View } from "react-native";

import { cn } from "@/lib/utils";
import { PressableScale } from "@/motion";
import IconTile from "@/components/ui/IconTile";
import Text from "@/components/ui/Text";
import { palette } from "@/theme/tokens";

// Selectable option (prototype `.opt`): white card with a 1 px border that turns orange-tinted
// when selected, presses to .98. Two layouts:
//   - "row"  (`.optl`): tile · title + subtitle · radio. Fleet preference.
//   - "tile" (`.opt.col`): tile on top, title, subtitle; laid out in a row of equal cards.
//     Vehicle type. The tile turns solid orange when selected.

function Radio({ selected }) {
  // Prototype: a 20 px ring that becomes a 6 px orange border when selected.
  return (
    <View
      className={cn("size-5 rounded-full bg-card", selected ? "border-[6px] border-primary" : "border-[1.5px] border-border-strong")}
    />
  );
}

function Icon({ icon: I }) {
  return <I size={20} color={palette.ink2} strokeWidth={1.8} />;
}

export default function OptionCard({
  selected,
  onPress,
  icon,
  tone = "muted",
  title,
  subtitle,
  layout = "row",
  plainIcon = false, // Figma B4 skip reasons: a bare 20 px grey icon, no tile, 12 px vertical padding
  className,
}) {
  const tile = layout === "tile";
  return (
    <PressableScale
      kind="option"
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      className={cn(
        // Figma A5: selected = 1.5 px orange border; row cards are radius 14 with 10 px vertical padding.
        selected ? "border-[1.5px] border-primary bg-primary-tint" : "border border-border bg-card",
        tile
          ? "flex-1 gap-2 rounded-card p-3"
          : cn("w-full flex-row items-center gap-3 rounded-input px-[14px]", plainIcon ? "py-3" : "py-[10px]"),
        className,
      )}
    >
      {icon && plainIcon ? (
        <Icon icon={icon} />
      ) : icon ? (
        <IconTile icon={icon} size={36} iconSize={tile ? 20 : 18} tone={tile && selected ? "solid" : tone} />
      ) : null}
      <View className={tile ? "gap-2" : "flex-1 gap-0.5"}>
        <Text className="font-jakarta-semibold text-label text-foreground" numberOfLines={tile ? 2 : undefined}>
          {title}
        </Text>
        {subtitle ? (
          <Text className="font-jakarta-medium text-caption text-ink-2" numberOfLines={tile ? 2 : undefined}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {!tile && <Radio selected={selected} />}
    </PressableScale>
  );
}
