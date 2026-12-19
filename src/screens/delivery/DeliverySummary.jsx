import { useEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import Animated from "react-native-reanimated";
import { StatusBar } from "expo-status-bar";
import { Banknote, Check, ChevronRight, Zap } from "lucide-react-native";

import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Text from "@/components/ui/Text";
import client from "@/api/client";
import { getProof } from "@/api/photoProof";
import { timeLabel } from "@/components/partner/PhotoProofCard";
import { formatCurrency } from "@/lib/format";
import { usePartnerConfig } from "@/lib/partnerConfig";
import useScreenTimers from "@/lib/useScreenTimers";
import { Confetti, CountUp, enter, PressableScale } from "@/motion";
import { goToTab } from "@/navigation/tabs";
import useNoBack from "@/navigation/useNoBack";
import { palette, shadows } from "@/theme/tokens";

// The trip's earning: the server's own total (GET …/summary — base + distance pay + incentive +
// surge + tip − penalty). An older backend without `total` falls back to the same sum of its parts.
const part = (n) => (Number.isFinite(Number(n)) ? Number(n) : 0);
const tripEarningOf = (p) => {
  if (!p) return null;
  if (Number.isFinite(Number(p.total))) return Number(p.total);
  return Math.round((part(p.basePay) + part(p.distancePay) + part(p.distanceIncentive) + part(p.surge) + part(p.tip) - part(p.penalty)) * 100) / 100;
};

function Row({ label, value, accent }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text className="flex-1 text-label text-ink-2">{label}</Text>
      <Text className={accent ? "font-jakarta-semibold text-label text-success-strong" : "font-jakarta-semibold text-label text-foreground"}>
        {value}
      </Text>
    </View>
  );
}

// "Order delivered!" (prototype `#s-delivered`; spec Flow 3 "Delivered"). One screen for both
// payment paths: the prepaid handover opens it as DeliverySummary, cash collection as
// DeliveryPaymentReceived (PaymentReceived.jsx re-exports this). Green hero with the tick popping
// in, confetti, the payout counting up from ₹0 with its real breakdown, cash in hand (cash
// orders, or any cash still held) linking to the deposit, then "Find next order".
//
// The deliver call already ran on the previous screen, so the frozen earnings breakdown this
// reads already exists. History is cleared on entry and back does nothing (rules §4.1).
export default function DeliverySummary() {
  const navigation = useNavigation();
  useNoBack();
  const insets = useSafeAreaInsets();
  const timers = useScreenTimers();
  const { params } = useRoute();
  const order = params?.order;
  const isCod = order?.payment === "cod";
  const [burst, setBurst] = useState(false);
  const deliveredAt = useRef(Date.now()).current;

  useEffect(() => {
    if (!order) goToTab("HomeOffline");
  }, [order, navigation]);

  useEffect(() => {
    timers.later(() => setBurst(true), 200);
  }, [timers]);

  const { data: summary, isError: summaryError, refetch: refetchSummary } = useQuery({
    queryKey: ["partner", "orders", order?.orderId, "summary"],
    queryFn: () => client.get(`/partner/orders/${order.orderId}/summary`),
    enabled: !!order,
  });

  // The real ledger figure (cashLedger.service.js, compute-on-read), already including this
  // delivery's codCollected — never order.codAmount added on by hand.
  // Same switch as Home and Earnings: cash in hand only shows while cash on delivery is on (or for
  // a cash order itself), so the three screens never disagree about it.
  const { codEnabled } = usePartnerConfig();
  const { data: cashInHandData } = useQuery({
    queryKey: ["partner", "earnings", "cash-in-hand"],
    queryFn: () => client.get("/partner/earnings/cash-in-hand"),
    enabled: !!order && (codEnabled || isCod),
  });

  if (!order) return null;

  const payout = summary?.payout;
  const total = tripEarningOf(payout);
  const totalKm = summary?.totalKm;
  const surge = part(payout?.surge);
  const cashInHand = codEnabled || isCod ? Number(cashInHandData?.cashInHand) : NaN;
  const proof = getProof(order.orderId, "drop");

  const note = [
    isCod ? `${order.codAmount != null ? formatCurrency(order.codAmount) : "Cash"} collected in cash` : "Prepaid order",
    proof && !proof.skip ? "photo added" : null,
    timeLabel(deliveredAt),
  ]
    .filter(Boolean)
    .join(" · ");

  const rows = payout
    ? [
        { label: "Base pay", value: formatCurrency(part(payout.basePay)) },
        {
          label: `Distance pay${totalKm != null ? ` · ${totalKm} km` : ""}`,
          value: formatCurrency(part(payout.distancePay)),
        },
        part(payout.distanceIncentive) > 0 && {
          label: "Distance incentive",
          value: formatCurrency(part(payout.distanceIncentive)),
          accent: true,
        },
        surge > 0 && { label: "Peak surge", value: formatCurrency(surge) },
        part(payout.tip) > 0 && { label: "Tip (100% yours)", value: formatCurrency(part(payout.tip)), accent: true },
        part(payout.penalty) > 0 && { label: "Penalty", value: `−${formatCurrency(part(payout.penalty))}` },
      ].filter(Boolean)
    : [];

  return (
    <View className="flex-1 bg-background">
      <StatusBar style="light" />
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        {/* Green hero */}
        <View
          className="items-center overflow-hidden rounded-b-[32px] bg-success px-6"
          style={{ paddingTop: insets.top + 32, paddingBottom: 98 }}
        >
          <View className="absolute size-[260px] rounded-full bg-onbrand-ring" style={{ right: -120, top: -80 }} />
          <View className="absolute size-[220px] rounded-full bg-onbrand-ring" style={{ left: -90, bottom: -110 }} />
          <Animated.View entering={enter.pop({ strong: true })} className="size-[84px] items-center justify-center rounded-full bg-white">
            <Check size={42} color={palette.green} strokeWidth={2.4} />
          </Animated.View>
          <Animated.View entering={enter.rise({ delay: 200 })} className="mt-[18px] items-center">
            <Text accessibilityRole="header" className="font-jakarta-extrabold text-display text-white">
              Order delivered!
            </Text>
            <Text className="mt-1 text-center text-label text-white">{note}</Text>
          </Animated.View>
        </View>

        {/* Payout card */}
        <Animated.View
          entering={enter.rise({ delay: 350 })}
          className="mx-6 -mt-[70px] gap-3 rounded-card border border-border bg-card p-5"
          style={shadows.card}
        >
          <View className="flex-row items-start justify-between">
            <View className="flex-1">
              <Text className="font-jakarta-semibold text-caption text-ink-2">You earned</Text>
              {total != null ? (
                <CountUp
                  value={total}
                  format={formatCurrency}
                  className="font-jakarta-extrabold text-[36px] leading-[43px] tracking-[-0.72px] text-foreground"
                />
              ) : (
                <Text className="font-jakarta-extrabold text-[36px] leading-[43px] tracking-[-0.72px] text-faint">
                  {summaryError ? "—" : "…"}
                </Text>
              )}
            </View>
            {surge > 0 && (
              <Badge variant="primary" textClassName="font-jakarta-bold" icon={<Zap size={14} color={palette.orangePressed} strokeWidth={1.8} />}>
                {`+${formatCurrency(surge)} surge`}
              </Badge>
            )}
          </View>
          <View className="h-px bg-border" />
          {payout ? (
            rows.map((r) => <Row key={r.label} {...r} />)
          ) : summaryError ? (
            <PressableScale kind="small" onPress={() => refetchSummary()} accessibilityRole="button" className="min-h-11 justify-center">
              <Text className="font-jakarta-semibold text-label text-destructive">Couldn’t load the payout — tap to retry</Text>
            </PressableScale>
          ) : (
            <Text className="text-label text-ink-2">Loading payout…</Text>
          )}
        </Animated.View>

        {/* Cash in hand → deposit */}
        {Number.isFinite(cashInHand) && cashInHand > 0 && (
          <Animated.View entering={enter.rise({ delay: 500 })} className="mx-6 mt-4">
            <PressableScale
              kind="card"
              onPress={() => navigation.navigate("EarningsCashDeposit")}
              accessibilityRole="button"
              accessibilityLabel={`Cash in hand: ${formatCurrency(cashInHand)}. Deposit cash`}
              className="flex-row items-center gap-3 rounded-card bg-warning-tint p-[14px]"
            >
              <View className="size-10 items-center justify-center rounded-tile bg-card">
                <Banknote size={20} color={palette.amberStrong} strokeWidth={1.8} />
              </View>
              <View className="flex-1">
                <Text className="font-jakarta-bold text-label text-warning-strong">
                  Cash in hand: {formatCurrency(cashInHand)}
                </Text>
                <Text className="font-jakarta-medium text-caption text-warning-strong">Tap to deposit it</Text>
              </View>
              <ChevronRight size={18} color={palette.amberStrong} strokeWidth={1.8} />
            </PressableScale>
          </Animated.View>
        )}
      </ScrollView>

      <Animated.View entering={enter.rise({ delay: 600 })} className="gap-1 px-6 pt-2" style={{ paddingBottom: insets.bottom + 12 }}>
        <Button onPress={() => goToTab("HomeOffline")}>Find next order</Button>
        <Button variant="ghost" textClassName="text-primary-pressed" onPress={() => goToTab("Earnings")}>
          View earnings
        </Button>
      </Animated.View>

      {burst && <Confetti />}
    </View>
  );
}
