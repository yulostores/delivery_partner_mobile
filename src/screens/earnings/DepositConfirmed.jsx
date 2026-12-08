import { useEffect, useState } from "react";
import { View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import Animated from "react-native-reanimated";
import { Check } from "lucide-react-native";

import Button from "@/components/ui/Button";
import Screen from "@/components/ui/Screen";
import Text from "@/components/ui/Text";
import { formatCurrency, formatDateTime } from "@/lib/format";
import useScreenTimers from "@/lib/useScreenTimers";
import { Confetti, enter } from "@/motion";
import { goToTab } from "@/navigation/tabs";
import useNoBack from "@/navigation/useNoBack";
import { palette, shadows } from "@/theme/tokens";

// "Deposit successful" (prototype `#s-depdone`): the badge pops in, confetti, a receipt, and
// "Back to earnings". History is cleared and back does nothing (rules §4.1). Every row is the
// server's own deposit record; no deposit point was sent (CashDeposit.jsx has no picker), so the
// method reads "Yulo store" rather than a store name the server never received.
export default function DepositConfirmed() {
  const navigation = useNavigation();
  useNoBack();
  const timers = useScreenTimers();
  const { params } = useRoute();
  const deposit = params?.deposit;
  const cashInHandAfter = Number(params?.cashInHandAfter ?? 0);
  const [burst, setBurst] = useState(false);

  useEffect(() => {
    if (!deposit) goToTab("HomeOffline");
  }, [deposit, navigation]);

  useEffect(() => {
    timers.later(() => setBurst(true), 200);
  }, [timers]);

  if (!deposit) return null;

  const rows = [
    { label: "Amount", value: formatCurrency(deposit.amount) },
    { label: "Deposited at", value: "Yulo store" },
    { label: "Time", value: formatDateTime(deposit.createdAt) },
    { label: "Cash in hand now", value: formatCurrency(cashInHandAfter), strong: true },
  ];

  return (
    <Screen edges={["top", "bottom"]}>
      {/* Figma D4: badge 76 below the status bar; 32 → title, 6 → body, 34 → receipt. */}
      <View className="flex-1 px-6 pt-[76px]">
        <Animated.View
          entering={enter.pop({ strong: true })}
          className="size-32 items-center justify-center self-center rounded-full bg-success-tint"
        >
          <View className="size-[88px] items-center justify-center rounded-full bg-success">
            <Check size={44} color={palette.white} strokeWidth={2.4} />
          </View>
        </Animated.View>

        <Animated.View entering={enter.rise({ delay: 200 })} className="mt-8 items-center">
          <Text accessibilityRole="header" className="text-center font-jakarta-extrabold text-display text-foreground">
            Deposit successful
          </Text>
          <Text className="mx-5 mt-1.5 text-center text-label text-ink-2">
            {`${formatCurrency(deposit.amount)} recorded as deposited.`}
            {cashInHandAfter > 0 ? ` ${formatCurrency(cashInHandAfter)} still in hand.` : " You're all settled."}
          </Text>
        </Animated.View>

        <Animated.View
          entering={enter.rise({ delay: 350 })}
          className="mt-[34px] gap-3 rounded-card border border-border bg-card p-5"
          style={shadows.card}
        >
          {rows.map((r) => (
            <View key={r.label} className="flex-row items-center justify-between gap-3">
              <Text className="text-label text-ink-2">{r.label}</Text>
              <Text className={r.strong ? "font-jakarta-bold text-label text-success-strong" : "font-jakarta-semibold text-label text-foreground"}>
                {r.value}
              </Text>
            </View>
          ))}
        </Animated.View>
      </View>

      <Animated.View entering={enter.rise({ delay: 500 })} className="px-6 pb-4">
        <Button onPress={() => goToTab("Earnings")}>Back to earnings</Button>
      </Animated.View>

      {burst && <Confetti />}
    </Screen>
  );
}
