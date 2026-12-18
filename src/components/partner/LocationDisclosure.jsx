import { View } from "react-native";
import { BellRing, MapPin, Power } from "lucide-react-native";

import Button from "@/components/ui/Button";
import Sheet from "@/components/ui/Sheet";
import Text from "@/components/ui/Text";
import { palette } from "@/theme/tokens";

// Prominent disclosure for location (Google Play "Permissions and APIs that Access Sensitive
// Information" policy). It must appear BEFORE Android's own location prompts, in the app's own
// UI, and say what is collected, why, and that it continues when the app is closed or not in use.
// Home opens it when the rider goes online (or taps the "Turn on location" banner) and location
// isn't already allowed all the time; the system prompts only follow a tap on "Continue".
// Keep this wording in step with docs/background-location.md and the Play Console declaration.

function Point({ icon: Icon, children }) {
  return (
    <View className="mt-3 flex-row items-start">
      <View className="mr-3 size-8 items-center justify-center rounded-full bg-primary-tint">
        <Icon size={16} color={palette.orange} strokeWidth={2} />
      </View>
      <Text className="flex-1 text-label text-ink-2">{children}</Text>
    </View>
  );
}

export default function LocationDisclosure({ open, onContinue, onDecline, onClosed }) {
  return (
    <Sheet open={open} onClose={onDecline} onClosed={onClosed} accessibilityLabel="Location use while you're online">
      <View className="items-center">
        <View className="size-16 items-center justify-center rounded-full bg-primary-tint">
          <MapPin size={28} color={palette.orange} strokeWidth={1.8} />
        </View>
        <Text className="mb-1.5 mt-4 text-center font-jakarta-bold text-[20px] leading-[26px] tracking-[-0.2px] text-foreground">
          Location use while you're online
        </Text>
        <Text className="text-center text-label text-ink-2">
          Yulo Delivery Partner collects your location to show customers where their order is on a
          live map and to send you nearby orders,{" "}
          <Text className="font-jakarta-bold text-label text-foreground">
            even when the app is closed or not in use
          </Text>
          , while you are online.
        </Text>
      </View>

      <View className="mb-5 mt-2">
        <Point icon={Power}>Only while you're online. It stops as soon as you go offline or log out.</Point>
        <Point icon={BellRing}>A "You're online" notification stays on screen the whole time it's on.</Point>
        <Point icon={MapPin}>
          On the next screens, choose "While using the app", then "Allow all the time" so customers can
          follow you with your phone in your pocket.
        </Point>
      </View>

      <Button onPress={onContinue}>Continue</Button>
      <Button variant="neutral" className="mt-4" onPress={onDecline}>
        No thanks
      </Button>
    </Sheet>
  );
}
