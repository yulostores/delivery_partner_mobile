import { useState } from "react";
import { Linking, ScrollView, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import Animated from "react-native-reanimated";
import { Banknote, Bell, Bike, Bug, FileText, Search, Shield, Wallet } from "lucide-react-native";

import Button from "@/components/ui/Button";
import IconTile from "@/components/ui/IconTile";
import Input from "@/components/ui/Input";
import Screen from "@/components/ui/Screen";
import Text from "@/components/ui/Text";
import { FormMessage } from "@/components/ui/Field";
import BackButton from "@/components/partner/BackButton";
import HoldToConfirm from "@/components/partner/HoldToConfirm";
import client from "@/api/client";
import { usePartnerConfig } from "@/lib/partnerConfig";
import { enter, PressableScale } from "@/motion";
import { goToTab } from "@/navigation/tabs";

// Help & support (prototype `#s-help`; spec Flow 6). Search, Emergency SOS, topics, and the two
// ways to reach Yulo pinned at the bottom.
//
// - SOS: there is no SOS endpoint on the server, so nothing can "alert our safety team" as the
//   prototype says. Hold → 3 s countdown → the dialer opens with 112, India's emergency number.
//   The rider still taps Call in the dialer; Android doesn't let an app place the call itself
//   without an extra permission.
// - Topics: there are no help articles on the server, so each topic opens the screen where the
//   rider can actually deal with it, instead of a "(demo)" toast. Search filters them live.
// - Call / Email: Yulo's numbers from the public app config (GET /api/app/config → about), the
//   same values the customer app shows. No chat integration exists, so no "Chat with us".

const EMERGENCY_NUMBER = "112";

function useSupportContact() {
  const { data } = useQuery({
    queryKey: ["app", "config"],
    queryFn: () => client.get("/app/config"),
    staleTime: 60 * 60_000,
  });
  const about = data?.config?.about;
  return { phone: about?.supportPhone ?? null, email: about?.supportEmail ?? null };
}

export default function SupportHelp() {
  const navigation = useNavigation();
  const { phone, email } = useSupportContact();
  const { codEnabled } = usePartnerConfig();
  const [query, setQuery] = useState("");
  const [error, setError] = useState(null);

  function open(url, fallback) {
    setError(null);
    Linking.openURL(url).catch(() => setError(fallback));
  }

  const topics = [
    { key: "payouts", icon: Wallet, title: "Payouts", sub: "Weekly pay, deductions", go: () => goToTab("Earnings") },
    { key: "orders", icon: Bug, title: "Orders", sub: "Report a problem", go: () => navigation.navigate("ProfileReportIssue") },
    { key: "docs", icon: FileText, title: "Documents", sub: "Status, re-upload", go: () => navigation.navigate("ProfileDocuments") },
    { key: "vehicle", icon: Bike, title: "Vehicle", sub: "Details, insurance", go: () => navigation.navigate("ProfileVehicleDetails") },
    codEnabled && {
      key: "cash",
      icon: Banknote,
      title: "Cash deposit",
      sub: "Cash in hand",
      go: () => navigation.navigate("EarningsCashDeposit"),
    },
    { key: "fleet", icon: Shield, title: "Fleet", sub: "Veg or standard", go: () => navigation.navigate("ProfileFleetChange") },
    { key: "notif", icon: Bell, title: "Notifications", sub: "What we send you", go: () => navigation.navigate("ProfileNotifications") },
  ].filter(Boolean);

  const q = query.trim().toLowerCase();
  const shown = q ? topics.filter((t) => `${t.title} ${t.sub}`.toLowerCase().includes(q)) : topics;

  return (
    <Screen edges={["top", "bottom"]}>
      <View className="h-14 flex-row items-center px-6">
        <BackButton />
      </View>
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-[14px] px-6 pb-6 pt-1"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text accessibilityRole="header" className="font-jakarta-extrabold text-display text-foreground">
          Help & support
        </Text>

        <Input
          value={query}
          onChangeText={setQuery}
          placeholder="Search payouts, orders, documents…"
          icon={Search}
          className="h-[50px] px-[14px]"
          inputClassName="font-jakarta"
          accessibilityLabel="Search help"
          returnKeyType="search"
        />

        <HoldToConfirm
          title="Emergency SOS"
          idleText={`Press and hold to call ${EMERGENCY_NUMBER}`}
          countText={(n) => `Calling ${EMERGENCY_NUMBER} in ${n}… tap to cancel`}
          doneText={`Opening the dialer with ${EMERGENCY_NUMBER}`}
          onConfirm={() =>
            open(`tel:${EMERGENCY_NUMBER}`, `Couldn’t open the dialer — call ${EMERGENCY_NUMBER} now`)
          }
        />

        <Text className="font-jakarta-semibold text-label text-ink-2">Browse topics</Text>
        <View className="flex-row flex-wrap justify-between gap-y-[10px]">
          {shown.map((t, i) => (
            <Animated.View key={t.key} entering={enter.tab({ delay: i * 30 })} style={{ width: "48.5%" }}>
              <PressableScale
                kind="button"
                onPress={t.go}
                accessibilityRole="button"
                accessibilityLabel={`${t.title}: ${t.sub}`}
                className="gap-[10px] rounded-card border border-border bg-card p-[14px]"
              >
                <IconTile icon={t.icon} tone="primary" size={36} />
                <View className="gap-0.5">
                  <Text className="font-jakarta-bold text-label text-foreground">{t.title}</Text>
                  <Text className="font-jakarta-medium text-caption text-ink-2" numberOfLines={1}>
                    {t.sub}
                  </Text>
                </View>
              </PressableScale>
            </Animated.View>
          ))}
          {!shown.length && (
            <Text className="w-full text-label text-ink-2">No topics match. Try “cash” or “payouts”.</Text>
          )}
        </View>

        {error && <FormMessage>{error}</FormMessage>}
      </ScrollView>

      {(phone || email) && (
        <View className="gap-[10px] px-6 pb-4 pt-2">
          {phone ? (
            <Button
              variant={email ? "secondary" : "default"}
              onPress={() => open(`tel:${phone.replace(/[^\d+]/g, "")}`, `Couldn’t open the dialer — call ${phone}`)}
            >
              {`Call ${phone}`}
            </Button>
          ) : null}
          {email ? (
            <Button onPress={() => open(`mailto:${email}`, `Couldn’t open your email app — write to ${email}`)}>
              Email us
            </Button>
          ) : null}
        </View>
      )}
    </Screen>
  );
}
