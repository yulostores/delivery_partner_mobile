import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import Animated from "react-native-reanimated";
import { Check, Clock, X } from "lucide-react-native";

import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Screen from "@/components/ui/Screen";
import Text from "@/components/ui/Text";
import AppBar from "@/components/partner/AppBar";
import Timeline from "@/components/partner/Timeline";
import client from "@/api/client";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import { enter } from "@/motion";
import { goToTab } from "@/navigation/tabs";
import { palette } from "@/theme/tokens";

const FLEET_LABEL = { veg: "Veg-only fleet", standard: "Standard fleet" };
const STATUS_LABEL = { pending: "Under review", approved: "Approved", rejected: "Not approved" };

// Fleet change request status: the latest request from GET /partner/fleet-change-requests (the
// first row is the current one), shown on the same timeline as the onboarding review.
export default function RequestSubmitted() {
  const [showDetails, setShowDetails] = useState(false);
  const { data } = useQuery({
    queryKey: ["partner", "fleet-change-requests"],
    queryFn: () => client.get("/partner/fleet-change-requests"),
  });
  const request = data?.rows?.[0];
  const hours = data?.expectedResponseHours;
  const status = request?.status ?? "pending";
  const decided = status === "approved" || status === "rejected";

  const steps = [
    { title: "Submitted", detail: request ? formatDateTime(request.createdAt) : "", state: "done" },
    {
      title: "Under review",
      detail: decided ? "Done" : hours != null ? `Ops responds within ${hours} hours` : "Ops is reviewing it",
      state: decided ? "done" : "now",
    },
    { title: "Decision", detail: decided ? STATUS_LABEL[status] : "We'll notify you", state: decided ? "done" : "todo" },
  ];

  const badge =
    status === "approved"
      ? { Icon: Check, bg: "bg-success-tint", color: palette.green, title: "Fleet change approved" }
      : status === "rejected"
        ? { Icon: X, bg: "bg-destructive-tint", color: palette.red, title: "Fleet change not approved" }
        : { Icon: Clock, bg: "bg-warning-tint", color: palette.amberStrong, title: "Change request submitted" };

  const rows = request
    ? [
        ["Current fleet", FLEET_LABEL[request.currentFleetType]],
        ["Requesting", FLEET_LABEL[request.requestedFleetType]],
        ["Reason", request.reason],
        request.notes && ["Notes", request.notes],
        ["Status", STATUS_LABEL[request.status] ?? request.status],
      ].filter(Boolean)
    : [];

  return (
    <Screen edges={["top", "bottom"]}>
      <AppBar title="Request status" onBack={() => goToTab("Profile")} />
      <ScrollView contentContainerClassName="gap-5 px-6 pb-6 pt-4" showsVerticalScrollIndicator={false}>
        <Animated.View entering={enter.pop()} className={cn("size-20 items-center justify-center self-center rounded-panel", badge.bg)}>
          <badge.Icon size={38} color={badge.color} strokeWidth={1.8} />
        </Animated.View>
        <Animated.View entering={enter.rise({ delay: 150 })} className="items-center gap-1.5">
          <Text accessibilityRole="header" className="text-center font-jakarta-bold text-title text-foreground">
            {badge.title}
          </Text>
          {!decided ? (
            <Text className="text-center text-label text-ink-2">
              Our ops team is reviewing your request{hours != null ? ` and will get back to you within ${hours} hours` : ""}.
            </Text>
          ) : null}
        </Animated.View>

        <Card>
          <Timeline steps={steps} />
        </Card>

        {showDetails && request ? (
          <Animated.View entering={enter.rise({ distance: 8 })}>
            <Card className="gap-[10px]">
              {rows.map(([label, value]) => (
                <View key={label} className="flex-row items-start justify-between gap-3">
                  <Text className="text-label text-ink-2">{label}</Text>
                  <Text className="flex-1 text-right font-jakarta-semibold text-label text-foreground">{value}</Text>
                </View>
              ))}
            </Card>
          </Animated.View>
        ) : null}
      </ScrollView>

      <View className="gap-[10px] px-6 pb-4 pt-2">
        <Button onPress={() => goToTab("Profile")}>Back to profile</Button>
        <Button variant="secondary" disabled={!request} onPress={() => setShowDetails((v) => !v)}>
          {showDetails ? "Hide request details" : "View request details"}
        </Button>
      </View>
    </Screen>
  );
}
