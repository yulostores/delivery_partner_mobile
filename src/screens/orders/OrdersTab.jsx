import { useCallback, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import Animated from "react-native-reanimated";
import { Banknote, ChevronRight, MapPin, Package, Store, XCircle } from "lucide-react-native";

import Badge from "@/components/ui/Badge";
import IconTile from "@/components/ui/IconTile";
import Screen from "@/components/ui/Screen";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import Sheet from "@/components/ui/Sheet";
import Text from "@/components/ui/Text";
import client from "@/api/client";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { enter, PressableScale } from "@/motion";
import { palette, shadows } from "@/theme/tokens";

// The bottom-nav "Orders" tab. On top, what is live for the rider — an offer waiting for an
// answer, or the delivery in progress — as a card they tap to open. (It used to jump straight to
// that screen on every focus, which made the Orders button look dead and trapped Back.)
//
// Below, past orders (GET /partner/orders/history): every delivery, plus orders cancelled while
// the rider held them, newest first, 20 at a time. Tapping one opens its items, timeline and
// what it paid. Past orders show the drop AREA only — the customer's name, phone and address
// belonged to the trip.

const FILTERS = [
  { value: "all", label: "All" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

const when = (iso) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })
    : "—";

const dayKey = (iso) => new Date(iso).toDateString();
const dayLabel = (iso) => {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86400e3);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
};

function CurrentOrderCard({ current, onPress }) {
  const { kind, order } = current;
  const label =
    kind === "offer"
      ? "New delivery request"
      : order.assignmentStatus === "picked_up"
        ? "On the way to the customer"
        : "Pick up from the restaurant";
  return (
    <Animated.View entering={enter.rise({ distance: 8 })} className="px-6 pb-4">
      <PressableScale
        kind="card"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${order.restaurantName ?? "your order"}`}
        className="flex-row items-center gap-3 rounded-card border border-primary bg-primary-tint p-4"
        style={shadows.card}
      >
        <IconTile icon={Package} tone="solid" />
        <View className="flex-1 gap-0.5">
          <Text className="font-jakarta-bold text-caption uppercase tracking-[0.48px] text-primary-pressed">{label}</Text>
          <Text className="font-jakarta-bold text-body text-foreground" numberOfLines={1}>
            {order.restaurantName ?? "Your order"}
          </Text>
          <Text className="font-jakarta-medium text-caption text-ink-2">
            {kind === "offer" ? "Tap to accept or skip" : "Tap to continue the delivery"}
          </Text>
        </View>
        <ChevronRight size={18} color={palette.orangePressed} strokeWidth={1.8} />
      </PressableScale>
    </Animated.View>
  );
}

function HistoryRow({ o, onPress }) {
  const cancelled = o.outcome === "cancelled";
  return (
    <PressableScale
      kind="option"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${o.restaurant?.name ?? "Order"}, ${cancelled ? "cancelled" : `delivered, earned ${formatCurrency(o.earnings?.total ?? 0)}`}, ${when(o.deliveredAt ?? o.cancelledAt ?? o.placedAt)}`}
      className="flex-row items-center gap-3 border-b border-border bg-card px-4 py-3"
    >
      <IconTile icon={cancelled ? XCircle : Store} tone={cancelled ? "muted" : "primary"} size={36} />
      <View className="flex-1 gap-0.5">
        <Text className="font-jakarta-semibold text-label text-foreground" numberOfLines={1}>
          {o.restaurant?.name ?? "Order"} <Text className="font-jakarta-medium text-caption text-ink-2">#{o.shortId}</Text>
        </Text>
        <Text className="font-jakarta-medium text-caption text-ink-2" numberOfLines={1}>
          {[new Date(o.deliveredAt ?? o.cancelledAt ?? o.placedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }), o.dropArea, o.distanceKm != null ? `${o.distanceKm} km` : null]
            .filter(Boolean)
            .join(" · ")}
        </Text>
      </View>
      <View className="items-end gap-1">
        {cancelled ? (
          <Badge variant="muted">Cancelled</Badge>
        ) : (
          <Text className="font-jakarta-bold text-label text-foreground">{formatCurrency(o.earnings?.total ?? 0)}</Text>
        )}
        {!cancelled && o.payment === "cod" ? (
          <Text className="font-jakarta-medium text-caption text-warning-strong">Cash</Text>
        ) : null}
      </View>
    </PressableScale>
  );
}

function Line({ label, value, strong }) {
  return (
    <View className="flex-row justify-between gap-3">
      <Text className={cn("flex-1 text-label", strong ? "font-jakarta-bold text-foreground" : "text-ink-2")}>{label}</Text>
      <Text className={cn("text-label text-foreground", strong ? "font-jakarta-bold" : "font-jakarta-semibold")}>{value}</Text>
    </View>
  );
}

function OrderSheet({ orderId, onClose }) {
  const { data, isError, refetch } = useQuery({
    queryKey: ["partner", "orders", "history", orderId],
    queryFn: () => client.get(`/partner/orders/history/${orderId}`),
    enabled: Boolean(orderId),
  });
  const o = data?.order;
  const e = o?.earnings;
  return (
    <Sheet open={Boolean(orderId)} onClose={onClose} accessibilityLabel="Order details">
      {!o ? (
        isError ? (
          <PressableScale kind="small" onPress={() => refetch()} accessibilityRole="button" className="min-h-11 justify-center">
            <Text className="font-jakarta-semibold text-label text-destructive">Couldn’t load this order — tap to retry</Text>
          </PressableScale>
        ) : (
          <Text className="py-6 text-label text-ink-2">Loading…</Text>
        )
      ) : (
        <View className="gap-4">
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1">
              <Text accessibilityRole="header" className="font-jakarta-bold text-[20px] leading-[26px] tracking-[-0.2px] text-foreground">
                {o.restaurant?.name ?? "Order"}
              </Text>
              <Text className="font-jakarta-medium text-caption text-ink-2">Order #{o.shortId}</Text>
            </View>
            <Badge variant={o.outcome === "cancelled" ? "muted" : "success"}>
              {o.outcome === "cancelled" ? "Cancelled" : "Delivered"}
            </Badge>
          </View>

          <View className="gap-2 rounded-tile bg-background p-3">
            <View className="flex-row items-center gap-2">
              <Store size={16} color={palette.ink2} strokeWidth={1.8} />
              <Text className="flex-1 text-label text-foreground">{o.restaurant?.name ?? "Restaurant"}</Text>
            </View>
            <View className="flex-row items-center gap-2">
              <MapPin size={16} color={palette.ink2} strokeWidth={1.8} />
              <Text className="flex-1 text-label text-foreground">{o.dropArea ?? "Drop area not recorded"}</Text>
            </View>
          </View>

          <View className="gap-1.5">
            <Text className="font-jakarta-bold text-caption uppercase tracking-[0.48px] text-ink-2">Items</Text>
            {o.items.map((i, k) => (
              <Line key={`${i.name}-${k}`} label={i.name} value={`× ${i.qty}`} />
            ))}
          </View>

          <View className="gap-1.5">
            <Text className="font-jakarta-bold text-caption uppercase tracking-[0.48px] text-ink-2">Timeline</Text>
            <Line label="Accepted" value={when(o.timeline.acceptedAt)} />
            {o.timeline.pickedUpAt ? <Line label="Picked up" value={when(o.timeline.pickedUpAt)} /> : null}
            {o.outcome === "cancelled" ? (
              <Line label="Cancelled" value={when(o.timeline.cancelledAt)} />
            ) : (
              <Line label="Delivered" value={when(o.timeline.deliveredAt)} />
            )}
            {o.cancellationReason ? <Text className="text-caption text-ink-2">Reason: {o.cancellationReason}</Text> : null}
          </View>

          {e ? (
            <View className="gap-1.5">
              <Text className="font-jakarta-bold text-caption uppercase tracking-[0.48px] text-ink-2">You earned</Text>
              <Line label="Base pay" value={formatCurrency(e.basePay)} />
              <Line label={`Distance pay${o.distanceKm != null ? ` · ${o.distanceKm} km` : ""}`} value={formatCurrency(e.distancePay)} />
              {e.distanceIncentive > 0 ? <Line label="Distance incentive" value={formatCurrency(e.distanceIncentive)} /> : null}
              {e.surgePay > 0 ? <Line label="Peak surge" value={formatCurrency(e.surgePay)} /> : null}
              {e.tip > 0 ? <Line label="Tip (100% yours)" value={formatCurrency(e.tip)} /> : null}
              {e.penalty > 0 ? <Line label="Penalty" value={`−${formatCurrency(e.penalty)}`} /> : null}
              <View className="my-1 h-px bg-border" />
              <Line label="Total" value={formatCurrency(e.total)} strong />
            </View>
          ) : null}

          {o.payment === "cod" && o.codCollected != null ? (
            <View className="flex-row items-center gap-2 rounded-tile bg-warning-tint p-3">
              <Banknote size={18} color={palette.amberStrong} strokeWidth={1.8} />
              <Text className="flex-1 font-jakarta-semibold text-label text-warning-strong">
                {formatCurrency(o.codCollected)} collected in cash
              </Text>
            </View>
          ) : null}
        </View>
      )}
    </Sheet>
  );
}

export default function OrdersTab() {
  const navigation = useNavigation();
  const [current, setCurrent] = useState(null); // { kind: "offer" | "assigned", order }
  const [filter, setFilter] = useState("all");
  const [openId, setOpenId] = useState(null);

  // Re-checks every time the tab is focused (not just on first mount) — a partner bouncing
  // between tabs while an offer lands should see it the next time they tap back in.
  const checkCurrent = useCallback((signal) => {
    client
      .get("/partner/orders/current")
      .then(({ kind, order }) => {
        if (signal.cancelled) return;
        setCurrent((kind === "offer" || kind === "assigned") && order ? { kind, order } : null);
      })
      .catch(() => {});
  }, []);

  const history = useInfiniteQuery({
    queryKey: ["partner", "orders", "history", filter],
    initialPageParam: null,
    queryFn: ({ pageParam }) =>
      client.get(
        `/partner/orders/history?limit=20${filter === "all" ? "" : `&outcome=${filter}`}${pageParam ? `&before=${encodeURIComponent(pageParam)}` : ""}`,
      ),
    getNextPageParam: (last) => last?.nextCursor ?? undefined,
  });
  const orders = history.data?.pages.flatMap((p) => p.orders) ?? [];

  useFocusEffect(
    useCallback(() => {
      const signal = { cancelled: false };
      checkCurrent(signal);
      history.refetch();
      return () => {
        signal.cancelled = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [checkCurrent]),
  );

  function openCurrent() {
    if (!current) return;
    const { kind, order } = current;
    if (kind === "offer") {
      navigation.navigate("OrdersIncoming", order);
    } else {
      // After pickup the rider belongs on the customer-facing leg, not back on pickup.
      navigation.navigate(order.assignmentStatus === "picked_up" ? "DeliveryNavigate" : "DeliveryPickup", { order });
    }
  }

  // Day headers between rows.
  const rows = [];
  orders.forEach((o, i) => {
    const at = o.deliveredAt ?? o.cancelledAt ?? o.placedAt;
    if (i === 0 || dayKey(at) !== dayKey(orders[i - 1].deliveredAt ?? orders[i - 1].cancelledAt ?? orders[i - 1].placedAt)) {
      rows.push({ header: dayLabel(at), key: `h-${dayKey(at)}` });
    }
    rows.push({ o, key: String(o.orderId) });
  });

  const header = (
    <View>
      <View className="h-14 justify-center px-6">
        <Text accessibilityRole="header" className="font-jakarta-extrabold text-display text-foreground">
          Orders
        </Text>
      </View>
      {current ? <CurrentOrderCard current={current} onPress={openCurrent} /> : null}
      <View className="gap-3 px-6 pb-3 pt-2">
        <Text className="font-jakarta-bold text-heading text-foreground">Past orders</Text>
        <SegmentedTabs options={FILTERS} value={filter} onChange={setFilter} accessibilityLabel="Filter past orders" />
      </View>
    </View>
  );

  const empty = history.isLoading ? (
    <Text className="px-6 py-4 text-label text-ink-2">Loading your orders…</Text>
  ) : history.isError ? (
    <PressableScale kind="small" onPress={() => history.refetch()} accessibilityRole="button" className="min-h-11 justify-center px-6">
      <Text className="font-jakarta-semibold text-label text-destructive">Couldn’t load your orders — tap to retry</Text>
    </PressableScale>
  ) : (
    <View className="items-center gap-2 px-10 pt-10">
      <IconTile icon={Package} tone="muted" size={56} iconSize={26} />
      <Text className="mt-2 text-center font-jakarta-bold text-body text-foreground">
        {filter === "cancelled" ? "No cancelled orders" : "No past orders yet"}
      </Text>
      <Text className="text-center text-label text-ink-2">
        {current ? "Finish this delivery and it shows up here." : "While you’re online, new delivery requests appear on Home."}
      </Text>
    </View>
  );

  return (
    <Screen edges={["top"]}>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        renderItem={({ item }) =>
          item.header ? (
            <Text className="bg-background px-6 pb-1.5 pt-4 font-jakarta-bold text-caption uppercase tracking-[0.48px] text-ink-2">
              {item.header}
            </Text>
          ) : (
            <View className="px-6">
              <HistoryRow o={item.o} onPress={() => setOpenId(String(item.o.orderId))} />
            </View>
          )
        }
        onEndReached={() => history.hasNextPage && !history.isFetchingNextPage && history.fetchNextPage()}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={history.isRefetching && !history.isFetchingNextPage}
            onRefresh={() => {
              checkCurrent({ cancelled: false });
              history.refetch();
            }}
            colors={[palette.orange]}
          />
        }
        ListFooterComponent={history.isFetchingNextPage ? <Text className="py-4 text-center text-caption text-ink-2">Loading more…</Text> : <View className="h-6" />}
        showsVerticalScrollIndicator={false}
      />
      <OrderSheet orderId={openId} onClose={() => setOpenId(null)} />
    </Screen>
  );
}
