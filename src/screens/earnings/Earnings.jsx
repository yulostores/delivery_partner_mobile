import { useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Animated from "react-native-reanimated";
import { Directions, Gesture, GestureDetector } from "react-native-gesture-handler";
import { Banknote, CalendarDays, ChevronRight, Landmark, TrendingUp } from "lucide-react-native";

import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import Screen from "@/components/ui/Screen";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import Text from "@/components/ui/Text";
import BarChart from "@/components/partner/BarChart";
import EarningsCalendar from "@/components/partner/EarningsCalendar";
import client from "@/api/client";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/format";
import { usePartnerConfig } from "@/lib/partnerConfig";
import {
  bestBar,
  coveredFrom,
  dayBars,
  dayLabel,
  deliveriesOn,
  monthLabel,
  sameDay,
  shortDate,
  slotBars,
  totalsOf,
} from "@/lib/earningsView";
import { CountUp, enter, PressableScale } from "@/motion";
import { palette, shadows } from "@/theme/tokens";

// Earnings (prototype `#s-earnings`; spec Flow 4 "Earnings views"). Today / This week / This
// month in segmented tabs (or swipe the hero), or a single day picked from the calendar sheet.
// Every view has the same parts in the same order: orange hero (amount, chips, cash strip),
// a chart, the breakdown with its payout line, then the deliveries that make it up.
//
// Every figure is the server's (GET /partner/earnings — the sum of each delivery's breakdown,
// frozen when the rider accepted it). Period totals come straight from it. The charts and a
// picked day are grouped here from the same delivery lines (src/lib/earningsView.js), because
// the server has no per-day or per-hour endpoint.
//
// Left out from the prototype, because nothing on the server backs them: time online, daily /
// weekend / monthly goals and milestones, the bank name on the payout line, veg idle pay (the
// server always returns 0 — its row shows only if that ever changes).

const TABS = ["today", "weekly", "monthly"];
const money = (n) => formatCurrency(Number(n) || 0);

function Row({ label, value, total, negative }) {
  return (
    <View className={cn("flex-row items-center justify-between gap-3", total && "mt-0.5 border-t border-border pt-[9px]")}>
      <Text className={cn("flex-1 text-label", total ? "font-jakarta-bold text-foreground" : "text-ink-2")}>{label}</Text>
      <Text className={cn("text-label", total ? "font-jakarta-bold text-foreground" : "font-jakarta-semibold text-foreground")}>
        {negative ? `−${money(value)}` : money(value)}
      </Text>
    </View>
  );
}

const deliveryTime = (at) =>
  at
    ? new Date(at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })
    : "";

// One delivery's line: what it paid, as the server froze it.
function DeliveryLine({ d }) {
  const parts = [
    `Base ${money(d.basePay)}`,
    Number(d.distancePay) > 0 && `Distance ${money(d.distancePay)}`,
    Number(d.surgePay) > 0 && `Surge ${money(d.surgePay)}`,
    Number(d.tip) > 0 && `Tip ${money(d.tip)}`,
    Number(d.penalty) > 0 && `Penalty −${money(d.penalty)}`,
  ].filter(Boolean);
  const meta = [deliveryTime(d.deliveredAt), d.distanceKm != null ? `${d.distanceKm} km` : null].filter(Boolean).join(" · ");
  return (
    <View className="flex-row items-start justify-between gap-3 py-[10px]">
      <View className="flex-1 gap-0.5">
        <Text className="font-jakarta-semibold text-label text-foreground">{d.restaurantName ?? "Delivery"}</Text>
        {meta ? <Text className="font-jakarta-medium text-caption text-ink-2">{meta}</Text> : null}
        <Text className="font-jakarta-medium text-caption text-ink-2">{parts.join(" · ")}</Text>
      </View>
      <Text className="font-jakarta-bold text-label text-foreground">{money(d.total)}</Text>
    </View>
  );
}

// Yulo pays riders weekly. "Paid on <date> · Ref <reference>" once the admin records the
// transfer, "Payout pending" after the week ends, "In progress" while it runs.
function payoutStatus(p) {
  if (!p) return null;
  if (p.status === "paid") {
    return `Paid on ${shortDate(p.paidAt)}${p.paymentReference ? ` · Ref ${p.paymentReference}` : ""}`;
  }
  return p.weekEnded ? "Payout pending" : "Paid with this week's payout";
}
const payoutFor = (payouts, date) =>
  (payouts ?? []).find((p) => new Date(p.periodStart) <= date && date <= new Date(p.periodEnd)) ?? null;

function WeeklyPayouts({ payouts }) {
  const rows = (payouts ?? []).filter((p) => p.deliveriesCount > 0 || Number(p.netPayable) > 0 || p.status === "paid");
  if (!rows.length) return null;
  return (
    <Card className="gap-0 py-3">
      <Text className="pb-1 font-jakarta-bold text-label text-foreground">Weekly payouts</Text>
      {rows.map((p, i) => {
        const paid = p.status === "paid";
        return (
          <View key={String(p._id)} className={cn("flex-row items-start justify-between gap-3 py-[10px]", i > 0 && "border-t border-border")}>
            <View className="flex-1 gap-0.5">
              <Text className="font-jakarta-semibold text-label text-foreground">
                {shortDate(p.periodStart)} – {shortDate(p.periodEnd)}
              </Text>
              <Text className="font-jakarta-medium text-caption text-ink-2">
                {p.deliveriesCount} {p.deliveriesCount === 1 ? "delivery" : "deliveries"}
                {Number(p.tips) > 0 ? ` · tips ${money(p.tips)}` : ""}
              </Text>
              <Text className={cn("font-jakarta-semibold text-caption", paid ? "text-success-strong" : "text-ink-2")}>
                {paid ? "✓ " : ""}
                {payoutStatus(p)}
              </Text>
            </View>
            <Text className="font-jakarta-bold text-label text-foreground">{money(p.netPayable)}</Text>
          </View>
        );
      })}
    </Card>
  );
}

export default function Earnings() {
  const navigation = useNavigation();
  const { params } = useRoute();
  const [period, setPeriod] = useState(TABS.includes(params?.period) ? params.period : "today");
  // A picked day: { date, from } — `from` is which period's lines hold it (a week can start in
  // last month, so a day tapped on the week chart may not be in this month's lines).
  const [picked, setPicked] = useState(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const paneDir = useRef(1);
  const now = new Date();

  // From the live profile, not the sign-in snapshot — an approved fleet change wouldn't show there.
  const { data: profileData } = useQuery({ queryKey: ["partner", "profile"], queryFn: () => client.get("/partner/profile") });
  const isVeg = profileData?.partner?.fleetType === "veg";
  const { codEnabled } = usePartnerConfig();

  const { data, isError, refetch } = useQuery({
    queryKey: ["partner", "earnings", period],
    queryFn: () => client.get(`/partner/earnings?period=${period}`),
    // Keeps the last period on screen while the next one loads.
    placeholderData: keepPreviousData,
  });
  // This month's lines: the calendar's day totals and any picked day.
  const { data: monthData } = useQuery({
    queryKey: ["partner", "earnings", "monthly"],
    queryFn: () => client.get("/partner/earnings?period=monthly"),
  });
  const { data: weekData } = useQuery({
    queryKey: ["partner", "earnings", "weekly"],
    queryFn: () => client.get("/partner/earnings?period=weekly"),
    enabled: picked?.from === "weekly",
  });
  // Cash in hand is a separate endpoint on purpose (cashLedger.service.js), not derived from the
  // period above. Only exists while cash on delivery is switched on.
  const { data: cashInHandData } = useQuery({
    queryKey: ["partner", "earnings", "cash-in-hand"],
    queryFn: () => client.get("/partner/earnings/cash-in-hand"),
    enabled: codEnabled,
  });
  const cashInHand = Number(cashInHandData?.cashInHand);
  const { data: payoutsData } = useQuery({
    queryKey: ["partner", "earnings", "payouts"],
    queryFn: () => client.get("/partner/earnings/payouts"),
  });
  const payouts = payoutsData?.payouts;

  const calendarDays = useMemo(() => dayBars(monthData?.period, monthData?.deliveries), [monthData]);

  function selectTab(next) {
    paneDir.current = TABS.indexOf(next) >= TABS.indexOf(period) ? 1 : -1;
    setPicked(null);
    setPeriod(next);
  }
  function openDay(date, from = "monthly") {
    paneDir.current = 1;
    setPicked({ date, from });
  }
  const backToToday = () => selectTab("today");

  const tabIndex = picked ? 0 : TABS.indexOf(period);
  const swipe = Gesture.Race(
    Gesture.Fling()
      .direction(Directions.LEFT)
      .runOnJS(true)
      .onEnd(() => tabIndex < TABS.length - 1 && selectTab(TABS[tabIndex + 1])),
    Gesture.Fling()
      .direction(Directions.RIGHT)
      .runOnJS(true)
      .onEnd(() => (picked ? backToToday() : tabIndex > 0 && selectTab(TABS[tabIndex - 1]))),
  );

  const header = (
    <View className="h-16 flex-row items-center justify-between px-6">
      <Text accessibilityRole="header" className="font-jakarta-extrabold text-display text-foreground">
        Earnings
      </Text>
      <PressableScale
        kind="round"
        onPress={() => setCalendarOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={picked ? `Pick a day. Showing ${dayLabel(picked.date)}` : "Pick a day"}
        className={cn("size-11 items-center justify-center rounded-full border", picked ? "border-primary bg-primary" : "border-border bg-card")}
      >
        <CalendarDays size={20} color={picked ? palette.white : palette.ink} strokeWidth={1.8} />
      </PressableScale>
    </View>
  );

  if (isError) {
    return (
      <Screen edges={["top"]}>
        {header}
        <View className="flex-1 items-center justify-center px-6">
          <PressableScale kind="small" onPress={() => refetch()} accessibilityRole="button" className="min-h-11 justify-center">
            <Text className="text-center font-jakarta-semibold text-label text-destructive">Couldn’t load earnings — tap to retry</Text>
          </PressableScale>
        </View>
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen edges={["top"]}>
        {header}
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center text-label text-ink-2">Loading earnings…</Text>
        </View>
      </Screen>
    );
  }

  // ---- The view in front of the rider ----
  let view;
  if (picked) {
    const source = picked.from === "weekly" ? weekData : monthData;
    const lines = deliveriesOn(source?.deliveries, picked.date);
    const totals = totalsOf(lines);
    view = {
      key: `day:${picked.date.toDateString()}`,
      heroLabel: dayLabel(picked.date),
      totals,
      lines,
      bars: slotBars(source?.deliveries, picked.date, now),
      chartTitle: "By time of day",
      best: "Busiest",
      payoutDate: picked.date,
      empty: "No deliveries on this day.",
      partial: false,
    };
  } else {
    const lines = data.deliveries ?? [];
    const isToday = period === "today";
    view = {
      key: period,
      heroLabel: isToday
        ? `Today · ${dayLabel(now)}`
        : period === "weekly"
          ? `This week · ${shortDate(data.period?.start)} – ${shortDate(data.period?.end)}`
          : `${monthLabel(data.period?.start ?? now)} · so far`,
      totals: data,
      lines,
      bars: isToday ? slotBars(lines, now, now) : dayBars(data.period, lines, now),
      chartTitle: isToday ? "By time of day" : "By day",
      best: isToday ? "Busiest" : "Best",
      payoutDate: period === "monthly" ? null : now,
      empty: `No deliveries ${data.label ?? "in this period"}.`,
      partial: Boolean(coveredFrom(lines)),
      byDay: !isToday,
    };
  }
  const t = view.totals;
  const orders = Number(t.orders) || 0;
  const best = bestBar(view.bars);
  const payoutLine = view.payoutDate ? payoutStatus(payoutFor(payouts, view.payoutDate)) : null;

  const rows = [
    { label: "Base pay", value: t.basePay },
    { label: "Distance pay", value: t.distancePay },
    (Number(t.peakSurge) > 0 || Number(t.incentiveBonus) > 0) && {
      label: "Surge & incentives",
      value: (Number(t.peakSurge) || 0) + (Number(t.incentiveBonus) || 0),
    },
    { label: "Tips", value: t.tips },
    isVeg && Number(t.idlePay) > 0 && { label: "Veg fleet idle pay", value: t.idlePay },
    Number(t.penalties) > 0 && { label: "Penalties", value: t.penalties, negative: true },
  ].filter(Boolean);

  const tabOptions = [
    { value: "today", label: picked ? shortDate(picked.date) : "Today" },
    { value: "weekly", label: "This week" },
    { value: "monthly", label: "This month" },
  ];

  return (
    <Screen edges={["top"]}>
      {header}
      <ScrollView className="flex-1" contentContainerClassName="gap-4 px-6 pb-6 pt-2.5" showsVerticalScrollIndicator={false}>
        <SegmentedTabs
          options={tabOptions}
          value={picked ? "today" : period}
          onChange={selectTab}
          accessibilityLabel="Earnings period"
        />

        {/* Hero */}
        <GestureDetector gesture={swipe}>
          <View className="overflow-hidden rounded-panel bg-primary p-5" style={shadows.button}>
            <View className="absolute size-[200px] rounded-full bg-onbrand-ring" style={{ right: -60, top: -70 }} />
            <View className="flex-row items-center justify-between gap-2">
              <Text className="flex-1 text-label text-white">{view.heroLabel}</Text>
              {picked ? (
                <PressableScale
                  kind="small"
                  onPress={backToToday}
                  accessibilityRole="button"
                  accessibilityLabel="Back to today"
                  hitSlop={8}
                  className="rounded-full bg-white/20 px-[10px] py-[5px]"
                >
                  <Text className="font-jakarta-bold text-caption text-white">Back to today</Text>
                </PressableScale>
              ) : null}
            </View>
            <CountUp
              value={Number(t.totalEarned) || 0}
              format={formatCurrency}
              memoryKey="earnings.hero"
              className="mt-1.5 font-jakarta-extrabold text-money leading-[48px] tracking-[-0.8px] text-white"
              numberOfLines={1}
              adjustsFontSizeToFit
            />
            <View className="mb-1.5 mt-3 flex-row flex-wrap gap-2">
              {orders > 0 ? (
                <>
                  <Badge className="bg-onbrand-chip" textClassName="font-jakarta-bold text-white">
                    {`${orders} ${orders === 1 ? "order" : "orders"}`}
                  </Badge>
                  <Badge className="bg-onbrand-chip" textClassName="font-jakarta-bold text-white">
                    {`${money((Number(t.totalEarned) || 0) / orders)} / order`}
                  </Badge>
                </>
              ) : (
                <Badge className="bg-onbrand-chip" textClassName="font-jakarta-bold text-white">
                  No deliveries yet
                </Badge>
              )}
            </View>

            {/* Cash strip: the same in every view, since cash doesn't depend on the period. */}
            {codEnabled && Number.isFinite(cashInHand) ? (
              cashInHand > 0 ? (
                <PressableScale
                  kind="card"
                  onPress={() => navigation.navigate("EarningsCashDeposit")}
                  accessibilityRole="button"
                  accessibilityLabel={`Cash in hand ${money(cashInHand)}. Deposit`}
                  className="mt-1.5 flex-row items-center gap-[10px] rounded-input bg-card px-3 py-[10px]"
                >
                  <Banknote size={18} color={palette.amberStrong} strokeWidth={1.8} />
                  <Text className="flex-1 font-jakarta-semibold text-label text-foreground">Cash in hand {money(cashInHand)}</Text>
                  <Text className="font-jakarta-bold text-label text-primary-pressed">Deposit</Text>
                  <ChevronRight size={16} color={palette.orangePressed} strokeWidth={1.8} />
                </PressableScale>
              ) : (
                <View className="mt-1.5 flex-row items-center gap-[10px] rounded-input bg-card px-3 py-[10px]">
                  <Banknote size={18} color={palette.greenStrong} strokeWidth={1.8} />
                  <Text className="flex-1 font-jakarta-semibold text-label text-foreground">No cash due · all settled</Text>
                </View>
              )
            ) : null}
          </View>
        </GestureDetector>

        {/* The view's pane: slides in sideways on every switch */}
        <Animated.View key={view.key} entering={enter.pane({ dx: 20 * paneDir.current })} className="mt-1.5 gap-3">
          <Card className="gap-3">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="font-jakarta-bold text-label text-foreground">{view.chartTitle}</Text>
              {best ? (
                <Badge className="self-center" variant="success" icon={<TrendingUp size={14} color={palette.greenStrong} strokeWidth={1.8} />}>
                  {`${view.best} ${best.name}`}
                </Badge>
              ) : null}
            </View>
            <BarChart
              bars={view.bars}
              highlight={best?.key}
              onPressBar={view.byDay ? (bar) => openDay(bar.date, period) : undefined}
            />
            {view.partial ? (
              <Text className="font-jakarta-medium text-caption text-ink-2">
                Only your latest 100 deliveries are shown; earlier days are greyed out.
              </Text>
            ) : view.byDay ? (
              <Text className="font-jakarta-medium text-caption text-ink-2">Tap a day to see it.</Text>
            ) : null}
          </Card>

          <Card className="gap-[7px] px-4 py-[14px]">
            <Text className="font-jakarta-bold text-label text-foreground">Breakdown</Text>
            {rows.map((r) => (
              <Row key={r.label} {...r} />
            ))}
            <Row label="Total" value={t.totalEarned} total />
            {payoutLine ? (
              <View className="mt-1 flex-row items-center gap-2">
                <Landmark size={16} color={palette.ink2} strokeWidth={1.8} />
                <Text className="flex-1 font-jakarta-medium text-caption text-ink-2">{payoutLine}</Text>
              </View>
            ) : null}
          </Card>

          <Card className="gap-0 py-3">
            <Text className="pb-1 font-jakarta-bold text-label text-foreground">Deliveries</Text>
            {view.lines.length ? (
              view.lines.map((d, i) => (
                <View key={String(d.orderId)} className={i > 0 ? "border-t border-border" : undefined}>
                  <DeliveryLine d={d} />
                </View>
              ))
            ) : (
              <Text className="py-2 text-label text-ink-2">{view.empty}</Text>
            )}
          </Card>
        </Animated.View>

        <WeeklyPayouts payouts={payouts} />
      </ScrollView>

      <EarningsCalendar
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        days={calendarDays}
        view={picked ? "day" : period}
        selected={picked?.date ?? null}
        now={now}
        onQuick={(q) => {
          selectTab(q);
          setCalendarOpen(false);
        }}
        onPickDay={(date) => (sameDay(date, now) ? selectTab("today") : openDay(date, "monthly"))}
      />
    </Screen>
  );
}
