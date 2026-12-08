import { useEffect, useState } from "react";
import { View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Leaf, ShieldCheck } from "lucide-react-native";

import Badge from "@/components/ui/Badge";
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
import { isOrderGone, leaveGoneOrder } from "@/lib/orderGone";
import { goToTab } from "@/navigation/tabs";
import { palette } from "@/theme/tokens";

// Matches server/controllers/partner/order.controller.js's packagingChecklist fields exactly
// (sealIntact, tempBagUsed). tempBagUsed means a certified insulated bag was used.
const CHECKLIST_ITEMS = [
  { key: "sealIntact", label: "Sealed veg packaging verified" },
  { key: "tempBagUsed", label: "Used certified insulated bag" },
];

// "At the restaurant" (prototype `#s-restaurant`; spec Flow 3). Reached from the pickup map.
// "Confirm pickup" unlocks only when, in this order: every item is ticked, the veg packaging
// checklist is done (veg-fleet riders only — the backend requires it then, per
// req.partner.fleetType), the 4-digit pickup code is in, and the sealed-bag photo is added or
// skipped. The line above the button says what's next.
//
// The item ticks and the photo are on the phone only. The real call is unchanged:
// POST /partner/orders/:id/verify-pickup { otp, packagingChecklist? } — the photo is never sent
// and never waits on a network (src/api/photoProof.js).
export default function VegCheckpoint() {
  const navigation = useNavigation();
  const { params } = useRoute();
  const order = params?.order;
  const isVeg = order?.fleetType === "veg";
  const items = order?.items ?? [];

  const [ticked, setTicked] = useState(() => items.map(() => false));
  const [checklist, setChecklist] = useState({ sealIntact: false, tempBagUsed: false });
  const [otp, setOtp] = useState("");
  const [errorKey, setErrorKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const proof = useProof(order?.orderId, "pick");

  useEffect(() => {
    if (!order) goToTab("HomeOffline");
  }, [order, navigation]);

  if (!order) return null;

  const left = ticked.filter((t) => !t).length;
  const checklistPending = isVeg && !Object.values(checklist).every(Boolean);
  const codePending = otp.length !== 4;
  const photoPending = !proof;
  const ready = left === 0 && !checklistPending && !codePending && !photoPending;

  let help = null;
  if (left > 0) help = `Tick ${left} more item${left === 1 ? "" : "s"} to continue`;
  else if (checklistPending) help = "Complete the veg packaging checklist";
  else if (codePending) help = "Enter the 4-digit pickup code";
  else if (photoPending) help = "Take a photo of the sealed bag to continue";
  // The photo is the last thing missing: the hint becomes a link that opens the camera.
  const helpOpensCamera = left === 0 && !checklistPending && !codePending && photoPending;

  async function handleConfirm() {
    if (!ready || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await client.post(`/partner/orders/${order.orderId}/verify-pickup`, {
        otp,
        // Only sent for veg-fleet riders — the backend only requires it then.
        ...(isVeg ? { packagingChecklist: checklist } : {}),
      });
      navigation.navigate("DeliveryNavigate", { order });
    } catch (err) {
      if (isOrderGone(err)) {
        leaveGoneOrder(err.code);
      } else if (err.code === "INVALID_OTP") {
        setOtp("");
        setErrorKey((k) => k + 1);
        setError("Incorrect pickup code — check with the staff and try again.");
      } else if (err.code === "CHECKLIST_INCOMPLETE") {
        setError("Complete the veg packaging checklist before confirming pickup.");
      } else {
        setError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <TripFormScreen
        title="At the restaurant"
        subtitle={order.restaurantName ?? undefined}
        step={0}
        cod={order.payment === "cod"}
        help={help}
        helpAction={helpOpensCamera ? () => setCameraOpen(true) : undefined}
        footer={
          <Button disabled={!ready} loading={submitting} onPress={handleConfirm}>
            Confirm pickup
          </Button>
        }
      >
        {items.length > 0 && (
          <Card className="gap-3">
            <View className="flex-row items-center justify-between">
              <Text className="font-jakarta-bold text-label text-foreground">
                Check items · {items.length - left}/{items.length}
              </Text>
              {isVeg && (
                <Badge variant="success" icon={<Leaf size={14} color={palette.greenStrong} strokeWidth={1.8} />}>
                  Veg
                </Badge>
              )}
            </View>
            {items.map((item, i) => (
              <CheckRow
                key={`${i}:${item.name}`}
                checked={ticked[i]}
                lead={`${item.qty} ×`}
                label={item.name}
                onPress={() => setTicked((prev) => prev.map((v, j) => (j === i ? !v : v)))}
              />
            ))}
          </Card>
        )}

        {isVeg && (
          <Card className="gap-[10px] border-success bg-success-tint">
            <View className="flex-row items-center gap-2">
              <Leaf size={18} color={palette.greenStrong} strokeWidth={1.8} />
              <Text className="font-jakarta-bold text-label text-success-strong">Veg packaging checklist</Text>
            </View>
            {CHECKLIST_ITEMS.map(({ key, label }) => (
              <CheckRow
                key={key}
                checked={checklist[key]}
                label={label}
                onPress={() => setChecklist((prev) => ({ ...prev, [key]: !prev[key] }))}
              />
            ))}
          </Card>
        )}

        <Card className="gap-3">
          <Text className="font-jakarta-bold text-label text-foreground">Enter pickup code</Text>
          <Text className="font-jakarta-medium text-caption text-ink-2">
            Ask the restaurant staff for the 4-digit pickup code.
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
            accessibilityLabel="Pickup code"
          />
        </Card>

        {/* Figma C2's seal reminder. Veg orders already tick "Sealed veg packaging verified" above. */}
        {!isVeg && (
          <View className="flex-row items-center gap-2 rounded-tile bg-warning-tint px-3 py-[10px]">
            <ShieldCheck size={18} color={palette.amberStrong} strokeWidth={1.8} />
            <Text className="flex-1 font-jakarta-semibold text-caption text-warning-strong">
              Check the seal is intact before you leave
            </Text>
          </View>
        )}

        <PhotoProofCard kind="pick" value={proof} onPress={() => setCameraOpen(true)} />

        {error && <FormMessage>{error}</FormMessage>}
      </TripFormScreen>

      <ProofCamera
        kind="pick"
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onResult={(value) => setProof(order.orderId, "pick", value)}
      />
    </>
  );
}
