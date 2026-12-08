import { useEffect, useRef, useState } from "react";
import { Switch, View } from "react-native";
import Animated, { LinearTransition, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { Check, UserPlus, Zap } from "lucide-react-native";

import Card from "@/components/ui/Card";
import SmallButton from "@/components/ui/SmallButton";
import Text from "@/components/ui/Text";
import { toast } from "@/components/ui/Toast";
import Avatar from "@/components/partner/Avatar";
import TwoTapConfirm from "@/components/partner/TwoTapConfirm";
import { useCrewActions } from "@/api/crew";
import { cn } from "@/lib/utils";
import { animateTo, EASE, enter, exit, MOTION, PressableScale, useBump } from "@/motion";
import { palette } from "@/theme/tokens";

// Friends (prototype `friendsPane()`; spec Flow 5). Friends see each other's daily order count,
// never earnings or location. Rows are sorted by today's orders; tapping one expands its week and
// last order with "Send a cheer" (once a day) and a two-tap "Remove". Counts refresh every 30 s
// (src/api/crew.js) and bump when they go up, without moving the scroll position.
//
// Left out of the prototype: friend's area (the server never shares location) and the day streak
// (not tracked).

const statusText = (f) => {
  if (!f.sharesStats) return "Keeps their count private";
  return f.status === "online" ? "Online now" : "Offline";
};

const timeOf = (iso) =>
  iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "—";

const firstName = (name) => String(name ?? "").split(" ")[0];

// Server refusals ("You've already cheered them today") come back as the error's message.
const fail = (err) => toast(err?.message ?? "Something went wrong — try again");

/** The thin orange bar under a name: today's orders as a share of the busiest. */
export function Meter({ ratio, dark }) {
  const w = useSharedValue(0);
  useEffect(() => {
    w.value = animateTo(Math.max(0, Math.min(1, ratio)), "meter");
  }, [ratio, w]);
  const style = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View className={cn("mt-1.5 h-[5px] overflow-hidden rounded-full", dark ? "bg-white/20" : "bg-border")}>
      <Animated.View className="h-full rounded-full bg-primary" style={style} />
    </View>
  );
}

function Count({ value }) {
  const hidden = value == null;
  const [style, bump] = useBump({ scale: 1.35, duration: MOTION.bump.duration, easing: EASE.check });
  const prev = useRef(value);
  useEffect(() => {
    if (value > prev.current) bump();
    prev.current = value;
  }, [value, bump]);
  return (
    <View className="items-end">
      <Animated.Text style={style} className="font-jakarta-extrabold text-title text-foreground">
        {hidden ? "—" : value}
      </Animated.Text>
      <Text className="font-jakarta-medium text-caption text-ink-2">{hidden ? "hidden" : "orders"}</Text>
    </View>
  );
}

function MiniStat({ value, label }) {
  return (
    <View className="flex-1 gap-0.5 rounded-tile bg-background px-3 py-2">
      <Text className="font-jakarta-bold text-label text-foreground">{value}</Text>
      <Text className="font-jakarta-medium text-caption text-ink-2">{label}</Text>
    </View>
  );
}

function FriendRow({ friend, max, open, onToggle, actions }) {
  const cheered = friend.cheeredToday;
  return (
    <Animated.View
      layout={LinearTransition.duration(MOTION.accordion.duration)}
      exiting={exit.fade()}
      className={cn("mb-[10px] overflow-hidden rounded-card border border-border bg-card")}
    >
      <PressableScale
        kind="card"
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${friend.name}, ${statusText(friend)}${friend.today != null ? `, ${friend.today} orders today` : ""}`}
        className="flex-row items-center gap-3 px-[14px] py-3"
      >
        <Avatar initials={friend.initials} color={friend.color} status={friend.status} />
        <View className="flex-1">
          <Text className="font-jakarta-semibold text-label text-foreground">{friend.name}</Text>
          <Text className="font-jakarta-medium text-caption text-ink-2">{statusText(friend)}</Text>
          <Meter ratio={(friend.today ?? 0) / max} />
        </View>
        <Count value={friend.today} />
      </PressableScale>

      {open ? (
        <Animated.View entering={enter.rise({ distance: 8 })} className="gap-[10px] px-[14px] pb-[14px]">
          <View className="flex-row gap-2">
            <MiniStat value={friend.week ?? "—"} label="This week" />
            <MiniStat value={timeOf(friend.lastDeliveredAt)} label="Last order" />
          </View>
          <View className="flex-row gap-2">
            <SmallButton
              variant="success"
              disabled={cheered}
              icon={
                cheered ? (
                  <Check size={16} color={palette.greenStrong} strokeWidth={2.4} />
                ) : (
                  <Zap size={16} color={palette.greenStrong} strokeWidth={2} />
                )
              }
              onPress={() =>
                actions.cheer(friend.id).then(() => toast(`Cheer sent to ${firstName(friend.name)}`), fail)
              }
            >
              {cheered ? "Cheer sent" : "Send a cheer"}
            </SmallButton>
            <TwoTapConfirm
              label="Remove"
              armedLabel="Tap again to remove"
              onConfirm={() =>
                actions.remove(friend.id).then(() => toast(`Removed ${firstName(friend.name)} from friends`), fail)
              }
            />
          </View>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

export default function FriendsPane({ crew, me, onAdd }) {
  const actions = useCrewActions();
  const [openId, setOpenId] = useState(null);
  const friends = [...crew.friends].sort((a, b) => (b.today ?? -1) - (a.today ?? -1));
  const max = Math.max(1, me.today, ...friends.map((f) => f.today ?? 0));
  const request = crew.request;

  if (crew.error && !crew.me) {
    return (
      <PressableScale kind="small" onPress={() => crew.refetch()} accessibilityRole="button" className="min-h-11 justify-center">
        <Text className="font-jakarta-semibold text-label text-destructive">Couldn’t load your crew — tap to retry</Text>
      </PressableScale>
    );
  }
  if (crew.loading) return <Text className="py-4 text-label text-ink-2">Loading your crew…</Text>;
  const todayLabel = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" });

  return (
    <View>
      {request ? (
        <Animated.View key={request.requestId} exiting={exit.fade()}>
          <Card className="mb-3 gap-[10px] border-primary-soft">
            <View className="flex-row items-center gap-3">
              <Avatar initials={request.initials} color={request.color} />
              <View className="flex-1">
                <Text className="font-jakarta-semibold text-label text-foreground">{request.name} wants to add you</Text>
                <Text className="font-jakarta-medium text-caption text-ink-2">
                  {crew.incomingCount > 1 ? `${crew.incomingCount} requests waiting` : "Friend request"}
                </Text>
              </View>
            </View>
            <View className="flex-row gap-2">
              <SmallButton
                variant="primary"
                className="flex-1"
                disabled={actions.pending}
                onPress={() =>
                  actions
                    .accept(request.requestId)
                    .then(() => toast(`You and ${firstName(request.name)} are now friends`), fail)
                }
              >
                Accept
              </SmallButton>
              <SmallButton className="flex-1" disabled={actions.pending} onPress={() => actions.decline(request.requestId).catch(fail)}>
                Not now
              </SmallButton>
            </View>
          </Card>
        </Animated.View>
      ) : null}

      <View className="mb-[10px] mt-1 flex-row items-center justify-between">
        <Text className="font-jakarta-semibold text-label text-foreground">Today · {todayLabel}</Text>
        <Text className="font-jakarta-medium text-caption text-ink-2">
          {friends.length} {friends.length === 1 ? "friend" : "friends"}
        </Text>
      </View>

      {/* You */}
      <View
        className="mb-[10px] flex-row items-center gap-3 rounded-card border border-primary bg-primary-tint px-[14px] py-3"
        accessible
        accessibilityLabel={`You, ${me.today} orders today. ${crew.share ? "Shared with friends" : "Hidden from friends"}`}
      >
        <Avatar initials={me.initials} status={me.online ? "online" : undefined} />
        <View className="flex-1">
          <Text className="font-jakarta-semibold text-label text-foreground">You</Text>
          <Text className="font-jakarta-medium text-caption text-ink-2">
            {crew.share ? "Your count is shared with friends" : "Hidden — friends can't see your count"}
          </Text>
          <Meter ratio={me.today / max} />
        </View>
        <Count value={me.today} />
      </View>

      {friends.map((f) => (
        <FriendRow
          key={f.id}
          friend={f}
          max={max}
          open={openId === f.id}
          actions={actions}
          onToggle={() => setOpenId((id) => (id === f.id ? null : f.id))}
        />
      ))}

      <PressableScale
        kind="card"
        onPress={onAdd}
        accessibilityRole="button"
        accessibilityLabel="Add a friend"
        className="min-h-[52px] flex-row items-center justify-center gap-2 rounded-card border-[1.5px] border-dashed border-primary-border"
      >
        <UserPlus size={20} color={palette.orangePressed} strokeWidth={1.8} />
        <Text className="font-jakarta-bold text-label text-primary-pressed">Add a friend</Text>
      </PressableScale>

      <Card className="mt-4 flex-row items-center gap-3 px-[14px] py-3">
        <View className="flex-1">
          <Text className="font-jakarta-semibold text-label text-foreground">Share my daily count</Text>
          <Text className="font-jakarta-medium text-caption text-ink-2">
            Friends and Top 10 see your order count only — never earnings or location.
          </Text>
        </View>
        <Switch
          value={crew.share}
          disabled={actions.pending}
          onValueChange={(on) =>
            actions
              .setShare(on)
              .then(() => toast(on ? "Friends can see your count again" : "Your count is now hidden from friends and Top 10"), fail)
          }
          trackColor={{ true: palette.orange, false: palette.line2 }}
          thumbColor={palette.white}
          accessibilityLabel="Share my daily count"
        />
      </Card>
    </View>
  );
}
