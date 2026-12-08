import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated from "react-native-reanimated";
import { FlaskConical, UserPlus } from "lucide-react-native";

import Screen from "@/components/ui/Screen";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import SmallButton from "@/components/ui/SmallButton";
import Text from "@/components/ui/Text";
import Avatar from "@/components/partner/Avatar";
import BackButton from "@/components/partner/BackButton";
import { CREW_AVAILABLE, PRIZES_LIVE, REWARDS_ARE_SAMPLE, rewards, useCrew, useLeaderboard } from "@/api/crew";
import { enter } from "@/motion";
import { goToTab } from "@/navigation/tabs";
import { palette, shadows } from "@/theme/tokens";
import AddFriendSheet from "./AddFriendSheet";
import FriendsPane, { Meter } from "./FriendsPane";
import RewardsPane from "./RewardsPane";
import TopTenPane from "./TopTenPane";
import useMyCounts from "./useMyCounts";

// Crew (prototype `#s-crew`; spec Flow 5): Friends, Top 10 and Yulo rewards in segmented tabs,
// an "Add" button for the add-friend sheet, and — on Top 10, when the rider is outside it — a
// dark bar pinned to the bottom with their rank and how many more orders the top 10 needs.
//
// Friends and Top 10 are live (src/api/crew.js → /partner/crew). Yulo rewards is still sample
// data by the client's decision, so that tab carries a banner saying so.

const TABS = PRIZES_LIVE ? ["friends", "top", "rewards"] : ["friends", "top"];

export default function Crew() {
  const { params } = useRoute();
  const insets = useSafeAreaInsets();
  const crew = useCrew();
  const mine = useMyCounts();
  // The server's counts, so "You" agrees with the board; earnings counts until Crew has loaded.
  const me = crew.me ? { ...mine, today: crew.me.today, week: crew.me.week } : mine;
  const [tab, setTab] = useState(TABS.includes(params?.tab) ? params.tab : "friends");
  const [boardPeriod, setBoardPeriod] = useState("week");
  const [adding, setAdding] = useState(false);
  const dir = useRef(1);

  // Release builds never get here (no entry points), but a deep link could try.
  useEffect(() => {
    if (!CREW_AVAILABLE) goToTab("Profile");
  }, []);

  const board = useLeaderboard(boardPeriod);
  const rewardsData = useMemo(() => rewards(), []);

  function selectTab(next) {
    dir.current = TABS.indexOf(next) >= TABS.indexOf(tab) ? 1 : -1;
    setTab(next);
  }

  if (!CREW_AVAILABLE) return null;

  // Pinned bar when the rider is outside the top 10, or not on the board at all yet.
  const showMeBar = tab === "top" && !board.loading && (board.me.rank == null || board.me.rank > 10);
  const tenth = board.all[9]?.value ?? 0;
  const need = Math.max(1, tenth - board.me.value + 1);
  const rankLabel = board.me.rank ? `#${board.me.rank}` : "not ranked yet";

  return (
    <Screen edges={["top"]}>
      <View className="h-14 flex-row items-center px-6">
        <BackButton />
      </View>
      <View className="flex-row items-center justify-between px-6">
        <Text accessibilityRole="header" className="font-jakarta-extrabold text-display text-foreground">
          Crew
        </Text>
        <SmallButton variant="primary" icon={<UserPlus size={18} color={palette.white} strokeWidth={1.8} />} onPress={() => setAdding(true)}>
          Add
        </SmallButton>
      </View>

      {tab === "rewards" && REWARDS_ARE_SAMPLE ? (
        <View className="mx-6 mt-3 flex-row items-center gap-2 rounded-tile bg-info-tint px-3 py-2">
          <FlaskConical size={16} color={palette.blueStrong} strokeWidth={1.8} />
          <Text className="flex-1 font-jakarta-semibold text-caption text-info-strong">
            Sample rewards — Yulo hasn't switched these on yet. Friends and Top 10 are live.
          </Text>
        </View>
      ) : null}

      <View className="px-6 pt-3">
        <SegmentedTabs
          options={[
            { value: "friends", label: "Friends" },
            { value: "top", label: "Top 10" },
            ...(PRIZES_LIVE ? [{ value: "rewards", label: "Yulo rewards" }] : []),
          ]}
          value={tab}
          onChange={selectTab}
          accessibilityLabel="Crew sections"
        />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-6 pt-3"
        contentContainerStyle={{ paddingBottom: showMeBar ? 140 : insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View key={tab} entering={enter.pane({ dx: 24 * dir.current })}>
          {tab === "friends" ? (
            <FriendsPane crew={crew} me={me} onAdd={() => setAdding(true)} />
          ) : tab === "top" ? (
            <TopTenPane board={board} period={boardPeriod} onPeriod={setBoardPeriod} />
          ) : (
            <RewardsPane data={rewardsData} />
          )}
        </Animated.View>
      </ScrollView>

      {showMeBar ? (
        <Animated.View
          entering={enter.rise({ distance: 12 })}
          className="absolute left-4 right-4 gap-2 rounded-[18px] bg-foreground px-[14px] py-3"
          style={[shadows.toast, { bottom: insets.bottom + 20 }]}
          accessible
          accessibilityLabel={`You are ${rankLabel}, ${board.me.value} orders. ${need} more for top 10`}
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-[10px]">
              <Avatar initials={me.initials} size={34} />
              <View>
                <Text className="font-jakarta-semibold text-label text-white">You · {rankLabel}</Text>
                <Text className="font-jakarta-medium text-caption text-white/75">
                  {board.me.value} orders {boardPeriod === "week" ? "this week" : "today"}
                </Text>
              </View>
            </View>
            <Text className="text-right font-jakarta-bold text-caption" style={{ color: palette.medalText }}>
              {need} more for{"\n"}top 10
            </Text>
          </View>
          <Meter ratio={tenth ? board.me.value / tenth : 0} dark />
        </Animated.View>
      ) : null}

      <AddFriendSheet open={adding} onClose={() => setAdding(false)} />
    </Screen>
  );
}
