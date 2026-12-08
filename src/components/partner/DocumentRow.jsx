import { View } from "react-native";
import { Camera, Check, ChevronRight, Upload } from "lucide-react-native";

import { cn } from "@/lib/utils";
import { PressableScale } from "@/motion";
import { palette } from "@/theme/tokens";
import Badge from "@/components/ui/Badge";
import IconTile from "@/components/ui/IconTile";
import Text from "@/components/ui/Text";

// One row of the documents list (prototype `.doc`): orange icon tile, name + hint, status chip.
// status: "verified" | "uploaded" | "next" | "pending". Rows sit inside one Card with dividers.
// Figma A6: an 18 px chevron follows the chip.

export default function DocumentRow({ label, hint, icon, status, selfie = false, onPress, last = false }) {
  let chip;
  if (status === "verified") {
    chip = (
      <Badge className="self-center" variant="success" icon={<Check size={14} color={palette.greenStrong} strokeWidth={2.4} />}>
        Verified
      </Badge>
    );
  } else if (status === "uploaded") {
    chip = <Badge className="self-center" variant="info">Uploaded</Badge>;
  } else {
    const Icon = selfie ? Camera : Upload;
    chip = (
      <Badge className="self-center" variant="primary" icon={<Icon size={14} color={palette.orangePressed} strokeWidth={2} />}>
        {selfie ? "Take selfie" : "Upload"}
      </Badge>
    );
  }

  return (
    <PressableScale
      kind="card"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${status === "verified" ? "verified" : status === "uploaded" ? "uploaded" : "not uploaded yet"}`}
      accessibilityHint={status === "uploaded" || status === "verified" ? "Opens the camera to replace it" : "Opens the camera"}
      className={cn("w-full flex-row items-center gap-3 px-4 py-[14px]", !last && "border-b border-border")}
    >
      <IconTile icon={icon} tone="primary" />
      <View className="flex-1 gap-0.5">
        <Text className="font-jakarta-semibold text-label text-foreground">{label}</Text>
        {hint ? <Text className="font-jakarta-medium text-caption text-ink-2">{hint}</Text> : null}
      </View>
      {chip}
      <ChevronRight size={18} color={palette.ink3} strokeWidth={1.8} />
    </PressableScale>
  );
}
