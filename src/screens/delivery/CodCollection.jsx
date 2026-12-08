import { useEffect, useState } from "react";
import { View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";

import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Text from "@/components/ui/Text";
import { FormMessage } from "@/components/ui/Field";
import CheckRow from "@/components/partner/CheckRow";
import OtpInput from "@/components/partner/OtpInput";
import PhotoProofCard from "@/components/partner/PhotoProofCard";
import ProofCamera from "@/components/partner/ProofCamera";
import TripFormScreen from "@/components/partner/TripFormScreen";
import client from "@/api/client";
import { setProof, useProof } from "@/api/photoProof";
import { formatCurrency } from "@/lib/format";
import { isOrderGone, leaveGoneOrder } from "@/lib/orderGone";
import { deliveryCodeError } from "@/lib/deliveryCode";
import { goToTab } from "@/navigation/tabs";

// The server's limit on a reported collection (deliverSchema in
// server/controllers/partner/order.controller.js): at most ₹1,00,000, to the paisa.
const MAX_COD_COLLECTED = 100000;

// The amount to report, or why it can't be. Rounded to the paisa (the server rejects more
// decimals) and never above the server's cap.
function codCollectedFor(codAmount) {
  const amount = Math.round(Number(codAmount) * 100) / 100;
  if (codAmount == null || !Number.isFinite(amount) || amount < 0) {
    return { error: "This order has no cash amount to collect — contact support." };
  }
  if (amount > MAX_COD_COLLECTED) {
    return { error: "This order is above the ₹1,00,000 cash limit — contact support before delivering." };
  }
  return { amount };
}

// "Collect payment" for a cash order (prototype `#s-collect`, cash path). The dark card shows
// what to collect; the rider ticks that the cash is in hand, enters the customer's 4-digit
// delivery code, and adds (or skips) the photo at the door. The button reads
// "Confirm ₹… collected" and calls POST /partner/orders/:id/deliver { codCollected, otp }.
//
// No UPI option: the backend can't generate a QR for an order or confirm a UPI payment to it, and
// the prototype's UPI confirms itself (rules §1.3).
export default function CodCollection() {
  const navigation = useNavigation();
  const { params } = useRoute();
  const queryClient = useQueryClient();
  const order = params?.order;
  const [cashReceived, setCashReceived] = useState(false);
  // The customer's delivery code — required to close a cash order as much as a prepaid one.
  const [otp, setOtp] = useState("");
  const [errorKey, setErrorKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const proof = useProof(order?.orderId, "drop");

  useEffect(() => {
    if (!order) goToTab("HomeOffline");
  }, [order, navigation]);

  if (!order) return null;

  const amountText = order.codAmount != null ? formatCurrency(order.codAmount) : "—";
  const ready = cashReceived && otp.length === 4 && Boolean(proof);

  let help = null;
  if (!cashReceived) help = `Collect ${amountText} in cash, then tick the box`;
  else if (otp.length !== 4) help = "Enter the customer's 4-digit delivery code";
  else if (!proof) help = "Take a delivery photo to finish";

  async function handleConfirmDelivery() {
    if (!ready || submitting) return;
    const { amount, error: amountError } = codCollectedFor(order.codAmount);
    if (amountError) {
      setError(amountError);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      // The backend deliberately doesn't hard-validate the collected amount against
      // order.codAmount (see deliverOrder's codDiscrepancy comment), so this always reports the
      // known order amount rather than a separately-typed figure the rider could get wrong.
      await client.post(`/partner/orders/${order.orderId}/deliver`, { codCollected: amount, otp });
      // Home's earnings / cash-in-hand queries would otherwise keep their pre-delivery snapshot.
      queryClient.invalidateQueries({ queryKey: ["partner", "earnings"] });
      navigation.navigate("DeliveryPaymentReceived", { order });
    } catch (err) {
      if (isOrderGone(err)) leaveGoneOrder(err.code);
      else {
        setOtp("");
        setErrorKey((k) => k + 1);
        setError(deliveryCodeError(err));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <TripFormScreen
        title="Collect payment"
        subtitle={order.customerName ?? undefined}
        step={2}
        cod
        help={help}
        helpAction={cashReceived && otp.length === 4 && !proof ? () => setCameraOpen(true) : undefined}
        footer={
          <Button disabled={!ready} loading={submitting} onPress={handleConfirmDelivery}>
            {`Confirm ${amountText} collected`}
          </Button>
        }
      >
        <View className="gap-1.5 rounded-hero bg-foreground p-5">
          <Text className="font-jakarta-bold text-caption uppercase tracking-[0.72px] text-white">Cash on delivery</Text>
          <Text className="font-jakarta-extrabold text-money leading-[48px] tracking-[-0.8px] text-white" numberOfLines={1} adjustsFontSizeToFit>
            {amountText}
          </Text>
          <Text className="font-jakarta-semibold text-label text-primary-light">
            Food, fees and tip included. Collect the exact amount if you can.
          </Text>
        </View>

        <Card className="py-2">
          <CheckRow checked={cashReceived} onPress={() => setCashReceived((v) => !v)} label={`I've collected ${amountText} in cash`} />
        </Card>

        <Card className="gap-3">
          <Text className="font-jakarta-bold text-label text-foreground">Customer's delivery code</Text>
          <Text className="font-jakarta-medium text-caption text-ink-2">
            Ask the customer for the 4-digit code shown in their Yulo app.
          </Text>
          <OtpInput
            length={4}
            value={otp}
            onChange={(v) => {
              setOtp(v);
              if (error) setError(null);
            }}
            boxHeight={56}
            boxWidth={null}
            errorKey={errorKey}
            accessibilityLabel="Customer's delivery code"
          />
        </Card>

        <Text className="font-jakarta-semibold text-label text-ink-2">Proof of delivery</Text>
        <PhotoProofCard kind="drop" value={proof} onPress={() => setCameraOpen(true)} />

        {error && <FormMessage>{error}</FormMessage>}
      </TripFormScreen>

      <ProofCamera
        kind="drop"
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onResult={(value) => setProof(order.orderId, "drop", value)}
      />
    </>
  );
}
