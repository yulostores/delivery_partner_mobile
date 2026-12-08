import { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { Trophy } from "lucide-react-native";

import Badge from "@/components/ui/Badge";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import Text from "@/components/ui/Text";
import Avatar from "@/components/partner/Avatar";
import { BOARD_AREA, PRIZES_LIVE, prizeFor } from "@/api/crew";
import { cn } from "@/lib/utils";
import { animateToAfter, PressableScale } from "@/motion";
import { palette } from "@/theme/tokens";

// Top 10 (prototype `topPane()`; spec Flow 5): Today / This week, the weekly prize line, a podium
// for ranks 1–3 (blocks grow in on the bars curve), then ranks 4–10 with their prizes, and the
// safe-riding footnote. The rider's own pinned rank bar lives in Crew.jsx, outside the scroll.

const PODIUM = [
  { place: 1, height: 92, color: palette.medalSilver }, // left: #2
  { place: 0, height: 124, color: palette.medalGold }, //  middle: #1
  { place: 2, height: 72, color: palette.medalBronze }, // right: #3
];

// The rider's own avatar is orange everywhere else (Home, Profile, Friends); keep it so here.
const avatarColor = (r) => (r.me ? palette.orange : (r.color ?? palette.orange));

function Block({ height, color, rank, value, delay }) {
  const h = useSharedValue(0);
  useEffect(() => {
    h.value = animateToAfter(delay, height, "bars");
  }, [h, height, delay]);
  const style = useAnimatedStyle(() => ({ height: h.value }));
  return (
    <Animated.View className="w-full items-center overflow-hidden rounded-t-input pt-2" style={[{ backgroundColor: color }, style]}>
      <Text className="font-jakarta-extrabold text-heading text-white">#{rank}</Text>
      <Text className="font-jakarta-semibold text-caption text-white/90">{value} orders</Text>
    </Animated.View>
  );
}

export default function TopTenPane({ board, period, onPeriod }) {
  const top3 = board.all.slice(0, 3);
  const rest = board.all.slice(3, 10);

  return (
    <View>
      <View className="mb-3 mt-1 flex-row items-center gap-3">
        <SegmentedTabs
          className="flex-1"
          options={[
            { value: "today", label: "Today" },
            { value: "week", label: "This week" },
          ]}
          value={period}
          onChange={onPeriod}
          accessibilityLabel="Leaderboard period"
        />
        <Text className="font-jakarta-medium text-caption text-ink-2">{BOARD_AREA}</Text>
      </View>

      {PRIZES_LIVE ? (
      <View className="mb-2 flex-row items-center gap-[10px] rounded-card bg-rewards px-[14px] py-3">
        <Trophy size={20} color={palette.white} strokeWidth={1.8} />
        <Text className="flex-1 font-jakarta-semibold text-caption text-white">
          Weekly prizes from Yulo Stores: #1 ₹500 · #2 ₹300 · #3 ₹200 · #4–10 a ₹50 coupon
        </Text>
      </View>
      ) : null}

      {board.error && !board.all.length ? (
        <PressableScale kind="small" onPress={() => board.refetch()} accessibilityRole="button" className="min-h-11 justify-center">
          <Text className="font-jakarta-semibold text-label text-destructive">Couldn’t load the board — tap to retry</Text>
        </PressableScale>
      ) : !board.loading && !board.all.length ? (
        <Text className="py-4 text-label text-ink-2">
          No deliveries {period === "week" ? "this week" : "today"} yet — the first order puts you on the board.
        </Text>
      ) : null}

      <View className="mt-1.5 flex-row items-end gap-[10px]">
        {PODIUM.map(({ place, height, color }, j) => {
          const r = top3[place];
          if (!r) return <View key={place} className="flex-1" />;
          return (
            <View
              key={r.id}
              className="min-w-0 flex-1 items-center gap-1.5"
              accessible
              accessibilityLabel={`Rank ${r.rank}, ${r.me ? "you" : r.name}, ${r.value} orders${prizeFor(r.rank) ? `, ${prizeFor(r.rank)}` : ""}`}
            >
              <Avatar initials={r.initials} color={avatarColor(r)} size={48} />
              <Text className="max-w-full font-jakarta-bold text-caption text-foreground" numberOfLines={1}>
                {r.me ? "You" : r.name}
              </Text>
              {PRIZES_LIVE ? (
                <Badge variant="warning" textClassName="font-jakarta-bold">
                  {prizeFor(r.rank)}
                </Badge>
              ) : null}
              <Block height={height} color={color} rank={r.rank} value={r.value} delay={j * 80} />
            </View>
          );
        })}
      </View>

      {rest.length ? (
        <View className="rounded-b-card border border-t-0 border-border bg-card px-[14px] py-1.5">
          {rest.map((r, i) => (
            <View
              key={r.id}
              accessible
              accessibilityLabel={`Rank ${r.rank}, ${r.me ? "you" : r.name}${r.friend ? ", friend" : ""}, ${r.value} orders${prizeFor(r.rank) ? `, ${prizeFor(r.rank)}` : ""}`}
              className={cn(
                "flex-row items-center gap-3 py-[10px]",
                i < rest.length - 1 && !r.me && "border-b border-border",
                r.me && "-mx-[10px] rounded-tile bg-primary-tint px-[10px]",
              )}
            >
              <Text className="w-[26px] font-jakarta-extrabold text-body text-ink-2">{r.rank}</Text>
              <Avatar initials={r.initials} color={avatarColor(r)} size={36} />
              <View className="flex-1">
                <View className="flex-row items-center gap-1.5">
                  <Text className="font-jakarta-semibold text-label text-foreground" numberOfLines={1}>
                    {r.me ? "You" : r.name}
                  </Text>
                  {r.friend ? <Badge variant="info">Friend</Badge> : null}
                </View>
                <Text className="font-jakarta-medium text-caption text-ink-2">{r.value} orders</Text>
              </View>
              {PRIZES_LIVE ? (
                <Badge className="self-center" variant="success" textClassName="font-jakarta-bold">
                  {prizeFor(r.rank)}
                </Badge>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}

      <Text className="mx-0.5 mt-3 font-jakarta-medium text-caption leading-[18px] text-ink-2">
        Ranks count completed orders only. Lateness from restaurant waits never costs points, and any unsafe-riding alert
        removes you from the board for the week — speed never helps here.
      </Text>
    </View>
  );
}
