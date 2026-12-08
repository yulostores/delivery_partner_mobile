import { FlatList, RefreshControl, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import Animated from "react-native-reanimated";
import { Bell, Megaphone, Package, ShieldCheck, Users, Wallet } from "lucide-react-native";

import IconTile from "@/components/ui/IconTile";
import Screen from "@/components/ui/Screen";
import SmallButton from "@/components/ui/SmallButton";
import Text from "@/components/ui/Text";
import { toast } from "@/components/ui/Toast";
import AppBar from "@/components/partner/AppBar";
import { useInbox, useMarkRead, useUnreadCount } from "@/api/notifications";
import { cn } from "@/lib/utils";
import { enter, PressableScale } from "@/motion";
import { goToTab } from "@/navigation/tabs";
import { palette } from "@/theme/tokens";

// Notifications inbox (opened from the Home bell, or by tapping a push). Everything the server
// stored for this rider, newest first (GET /partner/notifications): cancelled orders,
// verification and fleet decisions, payouts, crew requests and cheers, messages from Yulo.
// Unread rows are tinted with a dot; tapping one marks it read and opens where it belongs.

const LOOK = {
  orders: { icon: Package, tone: "primary" },
  payments: { icon: Wallet, tone: "success" },
  account: { icon: ShieldCheck, tone: "info" },
  crew: { icon: Users, tone: "warning" },
  announcements: { icon: Megaphone, tone: "primary" },
};

function ago(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.round(ms / 60000);
  if (m < 1) return "Just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

// Where a tap goes. Order and announcement messages have nowhere further to go.
function destination(n, navigation) {
  if (n.category === "crew") return () => navigation.navigate("Crew", { tab: "friends" });
  if (n.category === "payments") return () => goToTab("Earnings");
  if (n.type?.startsWith?.("verification_")) return () => navigation.navigate("ProfileDocuments");
  if (n.type?.startsWith?.("fleet_change")) return () => goToTab("Profile");
  if (n.category === "orders") return () => goToTab("OrdersTab");
  return null;
}

function Row({ n, onPress }) {
  const look = LOOK[n.category] ?? { icon: Bell, tone: "muted" };
  const unread = !n.readAt;
  return (
    <PressableScale
      kind="option"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${unread ? "Unread. " : ""}${n.title}. ${n.body ?? ""} ${ago(n.createdAt)}`}
      className={cn("flex-row gap-3 border-b border-border px-6 py-[14px]", unread ? "bg-primary-tint" : "bg-card")}
    >
      {/* An orange tile on the orange unread tint disappears; give it a white tile there. */}
      <IconTile
        icon={look.icon}
        tone={look.tone}
        size={40}
        className={unread && look.tone === "primary" ? "bg-card" : undefined}
      />
      <View className="flex-1 gap-0.5">
        <View className="flex-row items-start gap-2">
          <Text className={cn("flex-1 text-label text-foreground", unread ? "font-jakarta-bold" : "font-jakarta-semibold")}>
            {n.title}
          </Text>
          {unread ? <View className="mt-1.5 size-2 rounded-full bg-primary" /> : null}
        </View>
        {n.body ? <Text className="text-label text-ink-2">{n.body}</Text> : null}
        <Text className="mt-0.5 font-jakarta-medium text-caption text-ink-2">{ago(n.createdAt)}</Text>
      </View>
    </PressableScale>
  );
}

export default function Inbox() {
  const navigation = useNavigation();
  const { items, loading, error, refreshing, refetch, loadMore, hasMore } = useInbox();
  const unread = useUnreadCount();
  const markRead = useMarkRead();

  function open(n) {
    if (!n.readAt) markRead([n._id]).catch(() => {});
    destination(n, navigation)?.();
  }

  async function readAll() {
    try {
      await markRead([]);
      toast("All caught up");
    } catch (err) {
      toast(err?.message ?? "Couldn’t mark them read — try again");
    }
  }

  return (
    <Screen edges={["top"]}>
      <View className="flex-row items-center pr-6">
        <AppBar title="Notifications" onBack className="flex-1" />
        {unread > 0 ? (
          <SmallButton onPress={readAll} accessibilityLabel={`Mark all ${unread} as read`}>
            Mark all read
          </SmallButton>
        ) : null}
      </View>

      {loading ? (
        <Text className="px-6 py-4 text-label text-ink-2">Loading…</Text>
      ) : error && !items.length ? (
        <PressableScale kind="small" onPress={() => refetch()} accessibilityRole="button" className="min-h-11 justify-center px-6">
          <Text className="font-jakarta-semibold text-label text-destructive">Couldn’t load notifications — tap to retry</Text>
        </PressableScale>
      ) : !items.length ? (
        <Animated.View entering={enter.rise({ distance: 8 })} className="flex-1 items-center justify-center gap-2 px-10">
          <IconTile icon={Bell} tone="muted" size={56} iconSize={26} />
          <Text className="mt-2 text-center font-jakarta-bold text-body text-foreground">No notifications yet</Text>
          <Text className="text-center text-label text-ink-2">
            Order updates, payouts and messages from Yulo will show up here.
          </Text>
        </Animated.View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(n) => n._id}
          renderItem={({ item }) => <Row n={item} onPress={() => open(item)} />}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refetch} colors={[palette.orange]} />}
          ListFooterComponent={
            hasMore ? <Text className="py-4 text-center text-caption text-ink-2">Loading more…</Text> : <View className="h-6" />
          }
          className="border-t border-border"
        />
      )}
    </Screen>
  );
}
