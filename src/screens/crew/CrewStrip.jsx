import { useMemo } from "react";
import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Trophy } from "lucide-react-native";

import Text from "@/components/ui/Text";
import Avatar from "@/components/partner/Avatar";
import { CREW_AVAILABLE, useCrew, useLeaderboard } from "@/api/crew";
import { PressableScale } from "@/motion";
import { palette } from "@/theme/tokens";
import useMyCounts from "./useMyCounts";

// Home's crew strip (prototype `.crewstrip` / `crewStrip()`): up to three friend avatars, who leads
// today, how many friends are online, and the rider's rank today. Opens Crew on Friends.
// Live data (src/api/crew.js). Hidden until the rider has at least one friend or a request.

function Strip() {
  const navigation = useNavigation();
  const crew = useCrew();
  const mine = useMyCounts();
  const me = crew.me ? { ...mine, today: crew.me.today } : mine;
  const board = useLeaderboard("today");
  const sorted = useMemo(() => [...crew.friends].sort((a, b) => (b.today ?? -1) - (a.today ?? -1)), [crew.friends]);
  const rank = board.me.rank;
  if (!crew.friends.length && !crew.request) return null;
  const top = sorted[0];
  const title =
    top && top.today > me.today
      ? `${top.name.split(" ")[0]} leads your friends with ${top.today}`
      : `You lead your friends with ${me.today}`;
  const online = crew.friends.filter((f) => f.status === "online").length;
  const sub = crew.request
    ? `${crew.request.name} wants to add you`
    : `${online} friend${online === 1 ? "" : "s"} online · ${rank ? `today you're #${rank}` : "no orders yet today"}`;

  return (
    <PressableScale
      kind="card"
      onPress={() => navigation.navigate("Crew", { tab: "friends" })}
      accessibilityRole="button"
      accessibilityLabel={`Friends and Top 10. ${title}. ${sub}`}
      className="flex-row items-center gap-3 rounded-card bg-background px-3 py-[10px]"
    >
      <View className="flex-row">
        {sorted.slice(0, 3).map((f, i) => (
          <View key={f.id} className="rounded-full border-2 border-card" style={{ marginLeft: i ? -10 : 0 }}>
            <Avatar initials={f.initials} color={f.color} size={32} />
          </View>
        ))}
      </View>
      <View className="min-w-0 flex-1">
        <Text className="font-jakarta-semibold text-label text-foreground" numberOfLines={1}>
          {title}
        </Text>
        <Text className="font-jakarta-medium text-caption text-ink-2" numberOfLines={1}>
          {sub}
        </Text>
      </View>
      <View className="flex-row items-center gap-1 rounded-full bg-warning-tint px-[10px] py-[5px]">
        <Trophy size={14} color={palette.amberStrong} strokeWidth={2} />
        <Text className="font-jakarta-bold text-caption text-warning-strong">{rank ? `#${rank}` : "—"}</Text>
      </View>
    </PressableScale>
  );
}

export default function CrewStrip() {
  return CREW_AVAILABLE ? <Strip /> : null;
}
