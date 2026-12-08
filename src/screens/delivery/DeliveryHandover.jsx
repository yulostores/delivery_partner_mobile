import { useEffect, useRef, useState } from "react";
import { useIsFocused, useNavigation, useRoute } from "@react-navigation/native";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Text from "@/components/ui/Text";
import { FormMessage } from "@/components/ui/Field";
import OtpInput from "@/components/partner/OtpInput";
import PhotoProofCard from "@/components/partner/PhotoProofCard";
import ProofCamera from "@/components/partner/ProofCamera";
import TripFormScreen from "@/components/partner/TripFormScreen";
import client from "@/api/client";
import { setProof, useProof } from "@/api/photoProof";
import { isOrderGone, leaveGoneOrder } from "@/lib/orderGone";
import { deliveryCodeError } from "@/lib/deliveryCode";
import { goToTab } from "@/navigation/tabs";

// The doorstep handover for a prepaid order (prototype `#s-collect`, with nothing to collect).
// The customer's app shows a 4-digit delivery code while the food is on its way, and the order is
// marked delivered only when the rider enters it (POST /partner/orders/:id/deliver { otp }).
// "Complete delivery" also waits for the door photo to be added or skipped (on the phone only,
// src/api/photoProof.js). After too many wrong codes the server locks the order to Yulo support.
export default function DeliveryHandover() {
  const navigation = useNavigation();
  const { params } = useRoute();
  const queryClient = useQueryClient();
  const order = params?.order;

  const [otp, setOtp] = useState("");
  const [errorKey, setErrorKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [locked, setLocked] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const proof = useProof(order?.orderId, "drop");
  // Set once this rider delivered it themselves — the summary screen opens on top of this one,
  // and this screen must not then read the (now finished) order as "closed by support".
  const deliveredRef = useRef(false);
  const isFocused = useIsFocused();

  useEffect(() => {
    if (!order) goToTab("HomeOffline");
  }, [order, navigation]);

  // Yulo support can close this delivery for the rider (customer unreachable, or the rider locked
  // out after wrong codes — PATCH /admin/orders/:id/mark-delivered). Nothing is pushed to the rider
  // when that happens, so while this screen is open it checks whether the order is still theirs and
  // goes back to Home once it isn't.
  const { data: current } = useQuery({
    queryKey: ["partner", "orders", "current", "handover", order?.orderId],
    queryFn: () => client.get("/partner/orders/current"),
    enabled: Boolean(order) && isFocused && !submitting,
    refetchInterval: locked ? 5000 : 15000,
  });
  useEffect(() => {
    if (!order || !current || deliveredRef.current || !isFocused) return;
    const stillMine = current.kind === "assigned" && String(current.order?.orderId) === String(order.orderId);
    if (!stillMine) {
      queryClient.invalidateQueries({ queryKey: ["partner", "earnings"] });
      goToTab("HomeOffline", { notice: "Support closed this delivery — no further action needed.", noticeAt: Date.now() });
    }
  }, [current, order, queryClient, isFocused]);

  if (!order) return null;

  const ready = otp.length === 4 && Boolean(proof) && !locked;

  let help = null;
  if (locked) help = null;
  else if (otp.length !== 4) help = "Enter the customer's 4-digit delivery code";
  else if (!proof) help = "Take a delivery photo to finish";

  async function handleConfirm() {
    if (!ready || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await client.post(`/partner/orders/${order.orderId}/deliver`, { otp });
      deliveredRef.current = true;
      // Home's earnings queries would otherwise keep their pre-delivery snapshot.
      queryClient.invalidateQueries({ queryKey: ["partner", "earnings"] });
      navigation.navigate("DeliverySummary", { order });
    } catch (err) {
      if (isOrderGone(err)) {
        leaveGoneOrder(err.code);
        return;
      }
      if (err.code === "DELIVERY_OTP_LOCKED") setLocked(true);
      setOtp("");
      setErrorKey((k) => k + 1);
      setError(deliveryCodeError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <TripFormScreen
        title="Hand over the order"
        subtitle={[order.customerName, order.customerHouseNumber].filter(Boolean).join(" · ") || undefined}
        step={2}
        help={help}
        helpAction={!locked && otp.length === 4 && !proof ? () => setCameraOpen(true) : undefined}
        footer={
          locked ? (
            <Button onPress={() => navigation.navigate("ProfileHelpSupport")}>Contact support</Button>
          ) : (
            <Button disabled={!ready} loading={submitting} onPress={handleConfirm}>
              Complete delivery
            </Button>
          )
        }
      >
        <Card className="gap-3">
          <Text className="font-jakarta-bold text-label text-foreground">Customer's delivery code</Text>
          <Text className="font-jakarta-medium text-caption text-ink-2">
            Hand over the food, then ask the customer for the 4-digit code shown in their Yulo app.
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
            editable={!locked}
            accessibilityLabel="Customer's delivery code"
          />
        </Card>

        <Text className="font-jakarta-semibold text-label text-ink-2">Proof of delivery</Text>
        <PhotoProofCard kind="drop" value={proof} onPress={() => setCameraOpen(true)} />

        {error && <FormMessage>{error}</FormMessage>}

        <Text className="font-jakarta-medium text-caption text-ink-2">
          Customer not answering or can't find the code? Call support from Profile → Help & support —
          they can close the delivery for you.
        </Text>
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
