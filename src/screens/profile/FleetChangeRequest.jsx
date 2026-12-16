import { useState } from "react";
import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Clock, Leaf, Truck } from "lucide-react-native";

import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Input from "@/components/ui/Input";
import Screen from "@/components/ui/Screen";
import { KeyboardAware, KeyboardScrollView } from "@/components/ui/KeyboardScroll";
import Text from "@/components/ui/Text";
import { FormMessage } from "@/components/ui/Field";
import AppBar from "@/components/partner/AppBar";
import OptionCard from "@/components/partner/OptionCard";
import client from "@/api/client";
import { palette } from "@/theme/tokens";

// Reasons for the direction being asked for. Must match the server's FLEET_CHANGE_REASONS
// (fleetChangeRequest.controller.js).
const REASONS = {
  standard: [
    "Not enough orders on veg fleet",
    "Moving to a different zone",
    "Equipment issue (bag problem)",
    "Personal reason",
  ],
  veg: [
    "I want to deliver veg-only orders",
    "I have a certified veg bag",
    "Moving to a different zone",
    "Personal reason",
  ],
};

function FleetChip({ type }) {
  if (!type) return <Badge variant="muted">—</Badge>;
  const veg = type === "veg";
  return (
    <Badge
      variant={veg ? "success" : "muted"}
      icon={veg ? <Leaf size={14} color={palette.greenStrong} strokeWidth={2} /> : <Truck size={14} color={palette.ink2} strokeWidth={2} />}
    >
      {veg ? "Veg-only fleet" : "Standard fleet"}
    </Badge>
  );
}

export default function FleetChangeRequest() {
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  // Nothing pre-selected: the rider says why.
  const [selectedReason, setSelectedReason] = useState(null);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const { data: profile } = useQuery({ queryKey: ["partner", "profile"], queryFn: () => client.get("/partner/profile") });
  const currentFleetType = profile?.partner?.fleetType;
  // Only two fleet types exist, so "the other one" is unambiguous.
  const requestedFleetType = currentFleetType === "veg" ? "standard" : "veg";

  // Also the real source for expectedResponseHours before any request exists.
  const { data: history, isError: historyError, refetch: refetchHistory } = useQuery({
    queryKey: ["partner", "fleet-change-requests"],
    queryFn: () => client.get("/partner/fleet-change-requests"),
  });
  const expectedResponseHours = history?.expectedResponseHours;

  async function handleSubmit() {
    if (submitting || !selectedReason) return;
    setSubmitting(true);
    setError(null);
    try {
      await client.post("/partner/fleet-change-requests", {
        requestedFleetType,
        reason: selectedReason,
        notes: notes.trim() || undefined,
      });
      // RequestSubmitted.jsx reads this same query key.
      queryClient.invalidateQueries({ queryKey: ["partner", "fleet-change-requests"] });
      navigation.navigate("ProfileFleetChangeSubmitted");
    } catch (err) {
      if (err.code === "ALREADY_PENDING") {
        // Same next step: show the existing pending request's real status.
        queryClient.invalidateQueries({ queryKey: ["partner", "fleet-change-requests"] });
        navigation.navigate("ProfileFleetChangeSubmitted");
      } else {
        // Covers "already on the requested fleet" — the server's message reads naturally.
        setError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <AppBar title="Change fleet" onBack />
      <KeyboardAware>
        <KeyboardScrollView contentContainerClassName="gap-4 px-6 pb-6 pt-2" showsVerticalScrollIndicator={false}>
          <Card className="flex-row items-center justify-between gap-2">
            <View className="gap-1.5">
              <Text className="font-jakarta-medium text-caption text-ink-2">Current</Text>
              <FleetChip type={currentFleetType} />
            </View>
            <ArrowRight size={20} color={palette.ink3} strokeWidth={1.8} />
            <View className="items-end gap-1.5">
              <Text className="font-jakarta-medium text-caption text-ink-2">Requesting</Text>
              <FleetChip type={currentFleetType ? requestedFleetType : null} />
            </View>
          </Card>

          <Text className="font-jakarta-semibold text-label text-ink-2">Why do you want to change?</Text>
          <View className="gap-2" accessibilityRole="radiogroup">
            {REASONS[requestedFleetType].map((reason) => (
              <OptionCard key={reason} title={reason} selected={reason === selectedReason} onPress={() => setSelectedReason(reason)} />
            ))}
          </View>

          <Input placeholder="Additional notes (optional)…" value={notes} onChangeText={setNotes} maxLength={300} />

          {historyError ? (
            <FormMessage onPress={() => refetchHistory()}>Couldn't load the response time — tap to retry</FormMessage>
          ) : expectedResponseHours != null ? (
            <View className="flex-row items-center gap-2 rounded-tile bg-success-tint px-3 py-[10px]">
              <Clock size={16} color={palette.greenStrong} strokeWidth={1.8} />
              <Text className="flex-1 font-jakarta-semibold text-caption text-success-strong">
                Ops responds within {expectedResponseHours} hours
              </Text>
            </View>
          ) : null}

          {error && <FormMessage>{error}</FormMessage>}
        </KeyboardScrollView>

        <View className="px-6 pb-4 pt-2">
          <Button disabled={!currentFleetType || !selectedReason} loading={submitting} onPress={handleSubmit}>
            Submit request
          </Button>
        </View>
      </KeyboardAware>
    </Screen>
  );
}
