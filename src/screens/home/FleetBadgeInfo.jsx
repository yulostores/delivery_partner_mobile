import { useState } from "react";
import { View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Ban, BadgeCheck, Bike, Clock, Package, Repeat, Wallet } from "lucide-react-native";

import Button from "@/components/ui/Button";
import IconTile from "@/components/ui/IconTile";
import Sheet from "@/components/ui/Sheet";
import Text from "@/components/ui/Text";
import useScreenTimers from "@/lib/useScreenTimers";
import { isReducedMotion, MOTION } from "@/motion";

const VEG_FEATURES = [
  { icon: Package, tone: "success", label: "Dedicated bag — never used for non-veg orders" },
  { icon: BadgeCheck, tone: "success", label: "Veg handling certification complete" },
  { icon: Ban, tone: "muted", label: "Non-veg order offers will never appear" },
  { icon: Clock, tone: "primary", label: "Idle-time pay while you wait online" },
  { icon: Repeat, tone: "info", label: "Request a fleet change via your profile" },
];
const STANDARD_FEATURES = [
  { icon: Package, tone: "primary", label: "All order types — veg, non-veg, and packaged goods" },
  { icon: Bike, tone: "info", label: "Widest pool of nearby orders to pick from" },
  { icon: Wallet, tone: "success", label: "Standard per-delivery payout rate" },
  { icon: Repeat, tone: "info", label: "Request a fleet change via your profile" },
];

// Opened from Home's fleet chip. A transparentModal route (see RootNavigator.jsx) holding the
// shared bottom sheet: closing it (scrim, drag, back, "Got it") slides the sheet away first, then
// pops the route.
export default function FleetBadgeInfo() {
  const navigation = useNavigation();
  const { params } = useRoute();
  const timers = useScreenTimers();
  const [open, setOpen] = useState(true);
  const isVegFleet = params?.fleetType === "veg";
  const features = isVegFleet ? VEG_FEATURES : STANDARD_FEATURES;

  function close() {
    if (!open) return;
    setOpen(false);
    timers.later(
      () => navigation.canGoBack() && navigation.goBack(),
      isReducedMotion() ? MOTION.reduced.duration : MOTION.sheet.duration,
    );
  }

  return (
    <View className="flex-1">
      <Sheet open={open} onClose={close} accessibilityLabel="Your fleet">
        <View className="gap-1">
          <Text className="font-jakarta-bold text-title text-foreground">
            You&rsquo;re on the {isVegFleet ? "Veg-only" : "Standard"} fleet
          </Text>
          <Text className="text-label text-ink-2">What this means for your orders</Text>
        </View>

        <View className="my-6 gap-[14px]">
          {features.map((f) => (
            <View key={f.label} className="flex-row items-center gap-3">
              <IconTile icon={f.icon} tone={f.tone} />
              <Text className="flex-1 text-label text-foreground">{f.label}</Text>
            </View>
          ))}
        </View>

        <Button onPress={close}>Got it</Button>
      </Sheet>
    </View>
  );
}
