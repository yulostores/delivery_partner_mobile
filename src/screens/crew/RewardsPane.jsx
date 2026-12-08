import { Share, View } from "react-native";
import { Bike, Gift, Share2, Trophy } from "lucide-react-native";

import Card from "@/components/ui/Card";
import Text from "@/components/ui/Text";
import { Meter } from "./FriendsPane";
import { cn } from "@/lib/utils";
import { CountUp, PressableScale } from "@/motion";
import { palette } from "@/theme/tokens";

// Yulo rewards (prototype `rewardsPane()`; spec Flow 5): what the rider earned from Yulo Stores
// this month (teal hero), the next bonus as a progress card, bonus rows saying what each was for,
// and discount coupons with their codes. All sample data (src/api/crew.js).
//
// No clipboard package is installed (rules §1.6: no new dependencies without asking), so a code
// opens the system share sheet, which has its own Copy.

const ICONS = { trophy: Trophy, bike: Bike, gift: Gift };

function shareCode(code) {
  Share.share({ message: code }).catch(() => {});
}

function Coupon({ c, used }) {
  return (
    <View className={cn("mb-[10px] flex-row overflow-hidden rounded-card border-[1.5px] border-dashed border-rewards-dash bg-card", used && "opacity-50")}>
      <View className="w-[88px] items-center justify-center border-r-[1.5px] border-dashed border-rewards-dash bg-rewards-tint p-2">
        <Text className="text-center font-jakarta-extrabold text-heading text-rewards-strong">{c.big}</Text>
        <Text className="font-jakarta-bold text-[11px] text-rewards-strong">{c.small}</Text>
      </View>
      <View className="flex-1 gap-1.5 px-[14px] py-3">
        <Text className="font-jakarta-semibold text-label text-foreground">{c.title}</Text>
        {used ? (
          <Text className="font-jakarta-medium text-caption text-ink-2">{c.detail}</Text>
        ) : (
          <>
            {c.code ? (
              <View className="flex-row items-center gap-2">
                <Text className="rounded-chip bg-background px-2 py-1 font-jakarta-bold text-caption tracking-wider text-foreground">
                  {c.code}
                </Text>
                <PressableScale
                  kind="small"
                  onPress={() => shareCode(c.code)}
                  accessibilityRole="button"
                  accessibilityLabel={`Share code ${c.code}`}
                  hitSlop={8}
                  className="flex-row items-center gap-1 p-1.5"
                >
                  <Share2 size={14} color={palette.tealStrong} strokeWidth={2} />
                  <Text className="font-jakarta-bold text-caption text-rewards-strong">Share</Text>
                </PressableScale>
              </View>
            ) : null}
            <Text className="font-jakarta-medium text-caption text-ink-2">{c.valid}</Text>
          </>
        )}
      </View>
    </View>
  );
}

export default function RewardsPane({ data }) {
  return (
    <View>
      <View className="overflow-hidden rounded-panel bg-rewards p-5">
        <View className="absolute size-[180px] rounded-full bg-onbrand-ring" style={{ right: -50, top: -60 }} />
        <Text className="font-jakarta-semibold text-caption text-white/80">Earned from Yulo Stores · {data.month}</Text>
        <CountUp value={data.total} format={(n) => `₹${Math.round(n).toLocaleString("en-IN")}`} className="font-jakarta-extrabold text-money text-white" />
        <View className="mt-1.5 flex-row flex-wrap gap-2">
          {data.chips.map((c) => (
            <View key={c} className="rounded-full bg-onbrand-chip px-[10px] py-[5px]">
              <Text className="font-jakarta-bold text-caption text-white">{c}</Text>
            </View>
          ))}
        </View>
      </View>

      <Card className="mt-3 gap-[10px]">
        <View className="flex-row items-center gap-3">
          <View className="size-10 items-center justify-center rounded-tile bg-rewards-tint">
            <Gift size={20} color={palette.tealStrong} strokeWidth={1.8} />
          </View>
          <View className="flex-1">
            <Text className="font-jakarta-semibold text-label text-foreground">{data.next.title}</Text>
            <Text className="font-jakarta-medium text-caption text-ink-2">{data.next.detail}</Text>
          </View>
          <Text className="font-jakarta-bold text-label text-rewards-strong">
            {data.next.done}/{data.next.of}
          </Text>
        </View>
        <Meter ratio={data.next.done / data.next.of} />
      </Card>

      <View className="mb-2 mt-[18px] flex-row items-center justify-between">
        <Text className="font-jakarta-semibold text-label text-foreground">Bonus money</Text>
        <Text className="font-jakarta-medium text-caption text-ink-2">Added to your weekly payout</Text>
      </View>
      <Card className="px-[14px] py-1">
        {data.bonuses.map((b, i) => {
          const Icon = ICONS[b.icon] ?? Gift;
          return (
            <View key={b.id} className={cn("flex-row items-center gap-3 py-[10px]", i > 0 && "border-t border-border")}>
              <View className="size-9 items-center justify-center rounded-[10px] bg-rewards-tint">
                <Icon size={16} color={palette.tealStrong} strokeWidth={1.8} />
              </View>
              <View className="flex-1">
                <Text className="font-jakarta-semibold text-label text-foreground">{b.title}</Text>
                <Text className="font-jakarta-medium text-caption text-ink-2">{b.when}</Text>
              </View>
              <Text className="font-jakarta-bold text-label text-success-strong">{b.amount}</Text>
            </View>
          );
        })}
      </Card>

      <View className="mb-2 mt-[18px] flex-row items-center justify-between">
        <Text className="font-jakarta-semibold text-label text-foreground">Discount coupons</Text>
        <Text className="font-jakarta-medium text-caption text-ink-2">Use at any Yulo Store</Text>
      </View>
      {data.coupons.map((c) => (
        <Coupon key={c.id} c={c} />
      ))}
      {data.used.map((c) => (
        <Coupon key={c.id} c={c} used />
      ))}
    </View>
  );
}
