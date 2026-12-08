import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Store } from "lucide-react-native";

import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import IconTile from "@/components/ui/IconTile";
import Screen from "@/components/ui/Screen";
import Text from "@/components/ui/Text";
import { FormMessage } from "@/components/ui/Field";
import BackButton from "@/components/partner/BackButton";
import CheckRow from "@/components/partner/CheckRow";
import { formatCurrency } from "@/lib/format";
import client from "@/api/client";
import { CountUp } from "@/motion";

// "Deposit cash" (prototype `#s-deposit`; spec Flow 4). The dark card shows cash in hand (the
// same cached query Home, Delivered and Earnings read), then how to deposit, then the CTA.
//
// The prototype offers "Pay via UPI" with a sheet that confirms itself after 2.6 s, and a hub
// with directions. Neither exists on the server: POST /partner/deposits only records a deposit,
// and records it as confirmed at once (no UPI collection, no hub list, no deadline or limit).
// Faking a UPI approval is a prototype shortcut the rules forbid, so the one real method is
// shown: hand the cash to Yulo store staff, tick that it's done, and record it. That always
// deposits the full current balance, as before.
export default function CashDeposit() {
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const [handedOver, setHandedOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const { data: cashInHandData, isError: cashError, refetch } = useQuery({
    queryKey: ["partner", "earnings", "cash-in-hand"],
    queryFn: () => client.get("/partner/earnings/cash-in-hand"),
  });
  const cashInHand = cashInHandData?.cashInHand;
  const amountText = cashInHand != null ? formatCurrency(cashInHand) : "…";
  const nothingDue = cashInHand != null && cashInHand <= 0;

  async function handleDeposit() {
    if (!cashInHand || !handedOver || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const { deposit, cashInHand: cashInHandAfter } = await client.post("/partner/deposits", { amount: cashInHand });
      // Cash in hand drops everywhere at once (spec): every screen reads this one query.
      queryClient.invalidateQueries({ queryKey: ["partner", "earnings"] });
      navigation.navigate("EarningsDepositConfirmed", { deposit, cashInHandAfter });
    } catch (err) {
      if (err.code === "AMOUNT_EXCEEDS_CASH_IN_HAND") {
        // The balance changed under us (another device, support): show the real one and re-ask.
        setHandedOver(false);
        refetch();
      }
      setError(err.message || "Couldn't record the deposit. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <View className="h-14 flex-row items-center px-6">
        <BackButton />
      </View>
      <ScrollView className="flex-1" contentContainerClassName="gap-[14px] px-6 pb-6 pt-1" showsVerticalScrollIndicator={false}>
        <View className="mb-1.5 gap-1">
          <Text accessibilityRole="header" className="font-jakarta-extrabold text-display text-foreground">
            Deposit cash
          </Text>
          <Text className="text-label text-ink-2">Hand over the cash you collected on cash-on-delivery orders.</Text>
        </View>

        <View className="gap-2 rounded-hero bg-foreground p-5">
          <Text className="font-jakarta-bold text-caption uppercase tracking-[0.72px] text-white">Cash in hand</Text>
          {cashInHand != null ? (
            <CountUp
              value={cashInHand}
              format={formatCurrency}
              memoryKey="cash-in-hand"
              className="font-jakarta-extrabold text-money leading-[48px] tracking-[-0.8px] text-white"
              numberOfLines={1}
              adjustsFontSizeToFit
            />
          ) : (
            <Text className="font-jakarta-extrabold text-money leading-[48px] tracking-[-0.8px] text-white/60">{cashError ? "—" : "…"}</Text>
          )}
          {nothingDue ? <Text className="font-jakarta-semibold text-label text-primary-light">No cash due · all settled</Text> : null}
        </View>

        {cashError ? <FormMessage onPress={() => refetch()}>Couldn't load your cash in hand — tap to retry</FormMessage> : null}

        {!nothingDue && (
          <>
            <Text className="font-jakarta-semibold text-label text-ink-2">How to deposit</Text>
            <Card className="gap-3">
              <View className="flex-row items-center gap-3">
                <IconTile icon={Store} tone="primary" />
                <View className="flex-1 gap-0.5">
                  <Text className="font-jakarta-bold text-label text-foreground">At a Yulo store</Text>
                  <Text className="font-jakarta-medium text-caption text-ink-2">
                    Hand the full amount to the store staff, then record it here.
                  </Text>
                </View>
              </View>
              <View className="h-px bg-border" />
              <CheckRow
                checked={handedOver}
                onPress={() => setHandedOver((v) => !v)}
                disabled={cashInHand == null}
                label={`I've handed ${amountText} to the store`}
              />
            </Card>
          </>
        )}

        {error && <FormMessage>{error}</FormMessage>}
      </ScrollView>

      <View className="gap-2 px-6 pb-4 pt-2">
        {nothingDue ? (
          <Button variant="neutral" onPress={() => navigation.goBack()}>
            Back
          </Button>
        ) : (
          <>
            {!handedOver && cashInHand != null ? (
              <Text className="text-center font-jakarta-medium text-caption text-ink-2">Tick the box once the cash is handed over</Text>
            ) : null}
            <Button disabled={!cashInHand || !handedOver} loading={submitting} onPress={handleDeposit}>
              {`Record ${amountText} deposit`}
            </Button>
          </>
        )}
      </View>
    </Screen>
  );
}
