import { View } from "react-native";

import { cn } from "@/lib/utils";
import Card from "@/components/ui/Card";
import Text from "@/components/ui/Text";

// Read-only details in one card (profile Personal / Vehicle details): each row a caption label
// over its value, divided by hairlines. Empty values read "—".
//
//   <InfoList rows={[{ label: "Full name", value: partner.fullName }, …]} />

export default function InfoList({ rows }) {
  return (
    <Card className="py-1">
      {rows.map((r, i) => (
        <View key={r.label} className={cn("gap-0.5 py-3", i > 0 && "border-t border-border")}>
          <Text className="font-jakarta-medium text-caption text-ink-2">{r.label}</Text>
          <Text className="font-jakarta-semibold text-body text-foreground">{r.value || "—"}</Text>
        </View>
      ))}
    </Card>
  );
}
