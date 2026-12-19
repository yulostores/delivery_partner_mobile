import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import Animated from "react-native-reanimated";
import {
  Banknote,
  Clock,
  Coffee,
  Layers,
  Leaf,
  MapPin,
  MessageSquare,
  Navigation,
  Wallet,
  Zap,
} from "lucide-react-native";

import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Sheet from "@/components/ui/Sheet";
import Text from "@/components/ui/Text";
import { toast } from "@/components/ui/Toast";
import DeliveryMap from "@/components/delivery/DeliveryMap";
import OptionCard from "@/components/partner/OptionCard";
import RingTimer from "@/components/partner/RingTimer";
import client from "@/api/client";
import { resetProofsFor } from "@/api/photoProof";
import { formatCurrency } from "@/lib/format";
import { isOrderGone, leaveGoneOrder } from "@/lib/orderGone";
import useScreenTimers from "@/lib/useScreenTimers";
import { cn } from "@/lib/utils";
import { SKIP_REASONS } from "@/mocks/fixtures";
import { getCurrentRoute } from "@/navigation/navigationRef";
import { closeOffer, goToTab, leaveOffer } from "@/navigation/tabs";
import { isReducedMotion, MOTION, useDing } from "@/motion";
import { palette } from "@/theme/tokens";

// Order offer (prototype `#orderSheet` + `#reasonSheet`; spec Flow 2 "Order offer states").
//
// Opened by the order_offer socket event, a notification tap, or a resume (currentOrder.js), on
// top of whatever the rider was looking at. It shows the trip on the live map under a locked
// sheet: no handle, and scrim, drag and back do nothing (QA fix #10); Accept, Skip, or let it
// expire. Skip swaps in the reason sheet, which can be dismissed back to the offer.
//
// Leaving: Accept → the pickup screen; a skip or expiry closes the offer and says so in a toast
// (this replaced the separate "Order skipped" screen, as in the spec). The 22 s is the server's:
// the countdown runs to a fixed deadline, not from when this screen opened.

// The backend's reason enum (order.controller.js rejectSchema), not the prototype's list:
// "Payout is too low" and "Vehicle issue" would be refused. "Other" needs a note.
const REASON_ICONS = {
  "Restaurant too far": MapPin,
  "Drop location too far": Navigation,
  "Too many active orders": Layers,
  "Taking a break": Coffee,
  Other: MessageSquare,
};

const SKIPPED_TOAST = "Order skipped · finding you a better one";

// pickupKm/totalKm are null whenever the partner has no fresh location ping on file (see
// buildOfferPayload). Never show "null km".
const km = (value) => (value == null ? null : `${value} km`);

function Stop({ caption, title, subtitle, last }) {
  return (
    <View className="flex-row gap-[14px]">
      <View className="items-center pt-1">
        <View className={cn("size-3 rounded-full border-[3px]", last ? "border-foreground" : "border-primary")} />
        {!last && <View className="my-1 w-0.5 flex-1 rounded-full bg-border" style={{ minHeight: 28 }} />}
      </View>
      <View className={cn("flex-1 gap-0.5", !last && "pb-3")}>
        <Text className="font-jakarta-bold text-caption uppercase tracking-[0.48px] text-ink-2">{caption}</Text>
        {title ? (
          <Text className="font-jakarta-semibold text-label text-foreground" numberOfLines={1}>
            {title}
          </Text>
        ) : null}
        {subtitle ? (
          <Text className="font-jakarta-medium text-caption text-ink-2" numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export default function IncomingOrder() {
  const navigation = useNavigation();
  const { params } = useRoute();
  const timers = useScreenTimers();
  // `params` IS the real order object (orderId, restaurantName, fleetType, ... — the exact shape
  // server/services/deliveryAssignment.service.js's buildOfferPayload produces). Reached with no
  // order at all shouldn't happen, but bail to Home rather than crash if it ever is.
  const order = params?.orderId ? params : null;

  // Counted down to a fixed deadline, not from when this screen opened: an offer that reached
  // the app late (it was in the background, or reopened from a notification) used to restart a
  // full countdown on an offer the server had already expired — the rider tapped Accept on a
  // dead offer. The server's offerExpiresAt caps it; countdownSeconds (what was left when the
  // payload was built) guards against a phone clock running slow.
  const deadlineRef = useRef(null);
  if (deadlineRef.current == null && order) {
    const byCountdown = Date.now() + (order.countdownSeconds ?? 0) * 1000;
    const byServer = order.offerExpiresAt ? Date.parse(order.offerExpiresAt) : NaN;
    deadlineRef.current = Number.isFinite(byServer) ? Math.min(byCountdown, byServer) : byCountdown;
  }
  const remaining = () => Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000));
  const [secondsLeft, setSecondsLeft] = useState(() => (order ? remaining() : 0));
  // The ring's full circle: the offer window as the server sent it, or what was left on arrival.
  const totalRef = useRef(Math.max(order?.countdownSeconds ?? 0, secondsLeft, 1));

  // "offer" | "reason" | null (both sheets closing on the way out)
  const [stage, setStage] = useState("offer");
  const [accepting, setAccepting] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState(null);
  const finishedRef = useRef(false);

  const [reason, setReason] = useState(null);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reasonError, setReasonError] = useState(null);

  const dingStyle = useDing({ active: stage === "offer" && !accepted });

  useEffect(() => {
    if (!order) goToTab("HomeOffline");
  }, [order]);

  // Closes both sheets, lets them slide away, then drops the offer and shows the toast.
  function leaveWithToast(message, kind = "ok") {
    finishedRef.current = true;
    setStage(null);
    timers.later(() => {
      closeOffer(navigation);
      toast(message, kind);
    }, isReducedMotion() ? MOTION.reduced.duration : MOTION.sheet.duration);
  }

  // Countdown reaching 0 — the backend's own periodic sweep (server/socket.js's
  // sweepExpiredOffers) already expires and reassigns this offer server-side within ~5s
  // regardless of what the client does, so there's nothing to tell it here.
  function handleTimeout() {
    if (finishedRef.current) return;
    // Only moves the rider on if they are still looking at this offer.
    const current = getCurrentRoute();
    const onThisOffer =
      current?.name === "OrdersIncoming" && String(current.params?.orderId) === String(order.orderId);
    if (!onThisOffer) {
      finishedRef.current = true;
      return;
    }
    // QA fix #11: running out while choosing a reason counts as a skip, not a miss.
    if (stage === "reason") leaveWithToast(SKIPPED_TOAST);
    else leaveWithToast("Order passed to another rider", "warn");
  }

  useEffect(() => {
    if (!order || finishedRef.current || accepted) return undefined;
    if (secondsLeft <= 0) {
      handleTimeout();
      return undefined;
    }
    // Re-read from the deadline each tick, so time spent with the app paused still counts.
    const id = setTimeout(() => setSecondsLeft(remaining()), 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, order, accepted]);

  async function handleAccept() {
    if (finishedRef.current || accepting || accepted) return; // double taps are ignored
    setAccepting(true);
    setError(null);
    try {
      await client.post(`/partner/orders/${order.orderId}/accept`);
      finishedRef.current = true;
      resetProofsFor(order.orderId); // spec: photos reset when a new order is accepted
      setAccepted(true);
      setAccepting(false);
      // Spec: the button shows it took, then Pickup pushes (650 ms; near-instant when reduced).
      timers.later(
        () => leaveOffer(navigation, "DeliveryPickup", { order }),
        isReducedMotion() ? 50 : MOTION.offerFill.duration,
      );
    } catch (err) {
      setAccepting(false);
      if (err.code === "OFFER_EXPIRED" || err.code === "NOT_YOUR_OFFER") {
        // Too late — say so, rather than leaving the rider wondering why Accept did nothing.
        leaveWithToast("Too late — this order went to another rider", "warn");
      } else if (isOrderGone(err)) {
        // Cancelled (or reassigned) while the offer was on screen.
        finishedRef.current = true;
        leaveGoneOrder(err.code);
      } else {
        setError(err.message || "Couldn't accept this order. Try again.");
      }
    }
  }

  function openReasons() {
    if (finishedRef.current || accepting) return;
    setReasonError(null);
    setStage("reason");
  }

  // The real reject call. The countdown keeps running underneath, as before.
  async function submitSkip() {
    if (!reason || submitting || finishedRef.current) return;
    const trimmed = notes.trim();
    if (reason === "Other" && !trimmed) return;
    setSubmitting(true);
    setReasonError(null);
    try {
      await client.post(`/partner/orders/${order.orderId}/reject`, {
        reason,
        notes: reason === "Other" ? trimmed : undefined,
      });
      leaveWithToast(SKIPPED_TOAST);
    } catch (err) {
      if (err.code === "OFFER_EXPIRED" || err.code === "NOT_YOUR_OFFER") {
        leaveWithToast(SKIPPED_TOAST);
      } else if (isOrderGone(err)) {
        finishedRef.current = true;
        leaveGoneOrder(err.code);
      } else {
        setReasonError(err.message || "Couldn't skip this order. Try again.");
        setSubmitting(false);
      }
    }
  }

  if (!order) return null;

  // From the ORDER, not the rider: `fleetType` is the rider's own fleet (the server sets it from the
  // partner being offered), so it called every standard-fleet offer "Non-veg" — an all-veg order
  // included. What the rider needs to know is whether this order needs the certified veg bag.
  const isVegOrder = Boolean(order.dedicatedBagRequired || order.vegFleetOptIn);

  const etaMin =
    order.pickupEtaMin != null && order.customerEtaMin != null
      ? order.pickupEtaMin + order.customerEtaMin
      : order.customerEtaMin;
  const isCod = order.payment === "cod";

  return (
    <View className="flex-1 bg-background">
      {/* The trip on the live map: rider, restaurant and customer, kept clear of the sheet. */}
      <View style={StyleSheet.absoluteFill}>
        <DeliveryMap
          pickup={order.restaurantLocation ?? undefined}
          destination={order.dropoffLocation ?? undefined}
          bottomInset={420}
        />
      </View>

      <Sheet open={stage === "offer"} locked onBack={() => {}} accessibilityLabel="New order request" className="pt-[22px]">
        <View className="flex-row items-start justify-between">
          <View className="flex-1 gap-1.5">
            <Animated.View style={[{ alignSelf: "flex-start" }, dingStyle]}>
              <Badge
                variant="primary"
                textClassName="font-jakarta-bold"
                icon={<Zap size={14} color={palette.orangePressed} strokeWidth={1.8} />}
              >
                New order request
              </Badge>
            </Animated.View>
            <Text className="font-jakarta-extrabold text-[36px] leading-[43px] tracking-[-0.72px] text-foreground">
              {order.fare != null ? formatCurrency(order.fare) : "—"}
            </Text>
            {/* fare is the server's figure for this delivery — base + distance pay +
                distance incentive + the customer's tip, the same breakdown frozen onto the order on Accept. */}
            <Text className="font-jakarta-medium text-caption text-ink-2">Your earning · tip included</Text>
            {Number(order.distanceIncentive) > 0 ? (
              <Text className="font-jakarta-semibold text-caption text-success-strong">
                {`Includes ${formatCurrency(Number(order.distanceIncentive))} distance incentive`}
              </Text>
            ) : null}
          </View>
          <RingTimer seconds={secondsLeft} total={totalRef.current} />
        </View>

        {isVegOrder && (
          <View className="mt-4 flex-row items-center gap-2 rounded-tile bg-success-tint px-3 py-[10px]">
            <Leaf size={18} color={palette.greenStrong} strokeWidth={1.8} />
            <Text className="flex-1 font-jakarta-semibold text-label text-success-strong">
              Veg-only order · use your certified bag
            </Text>
          </View>
        )}

        <View className="mt-4">
          <Stop
            caption={["Pickup", km(order.pickupKm)].filter(Boolean).join(" · ")}
            title={order.restaurantName}
            subtitle={order.restaurantAddress}
          />
          <Stop
            caption={["Drop", km(order.dropKm)].filter(Boolean).join(" · ")}
            subtitle={order.customerAddress || "Customer drop-off"}
            last
          />
        </View>

        <View className="my-4 flex-row flex-wrap gap-2">
          {etaMin != null && (
            <Badge variant="muted" icon={<Clock size={14} color={palette.ink2} strokeWidth={1.8} />}>
              {`~${etaMin} min`}
            </Badge>
          )}
          {order.totalKm != null && (
            <Badge variant="muted" icon={<Navigation size={14} color={palette.ink2} strokeWidth={1.8} />}>
              {`${order.totalKm} km total`}
            </Badge>
          )}
          {/* codAmount is everything the customer owes (food, fees, GST and tip). */}
          <Badge
            variant={isCod ? "warning" : "muted"}
            icon={
              isCod ? (
                <Banknote size={14} color={palette.amberStrong} strokeWidth={1.8} />
              ) : (
                <Wallet size={14} color={palette.ink2} strokeWidth={1.8} />
              )
            }
          >
            {isCod ? `Collect cash ${order.codAmount != null ? formatCurrency(order.codAmount) : ""}`.trim() : "Prepaid"}
          </Badge>
        </View>

        {error && <Text className="mb-3 text-center text-label text-destructive">{error}</Text>}

        <View className="flex-row gap-[10px]">
          <Button
            variant="secondary"
            className="w-[110px] px-0"
            disabled={accepting}
            style={accepted ? { opacity: 0.35 } : undefined}
            onPress={accepted ? undefined : openReasons}
          >
            Skip
          </Button>
          <Button
            className="flex-1"
            variant={accepted ? "success" : "default"}
            loading={accepting}
            onPress={handleAccept}
            accessibilityLabel={accepted ? "Order accepted" : "Accept order"}
          >
            {accepted ? "Accepted ✓" : "Accept order"}
          </Button>
        </View>
      </Sheet>

      <Sheet
        open={stage === "reason"}
        onClose={() => !submitting && setStage("offer")}
        accessibilityLabel="Why are you skipping?"
      >
        <Text className="font-jakarta-bold text-[20px] leading-[26px] tracking-[-0.2px] text-foreground">Why are you skipping?</Text>
        <Text className="mb-[14px] mt-1 text-label text-ink-2">
          {`Skipping won't affect your rating. It helps us send you better orders. ${secondsLeft}s left.`}
        </Text>

        <View className="gap-2" accessibilityRole="radiogroup">
          {SKIP_REASONS.map((r) => (
            <OptionCard
              key={r}
              title={r}
              icon={REASON_ICONS[r]}
              plainIcon
              selected={reason === r}
              onPress={() => !submitting && setReason(r)}
            />
          ))}
        </View>

        {reason === "Other" && (
          <Input
            value={notes}
            onChangeText={setNotes}
            placeholder="Tell us more…"
            className="mt-3"
            autoFocus
            maxLength={200}
          />
        )}

        {reasonError && <Text className="mt-3 text-center text-label text-destructive">{reasonError}</Text>}

        <Button
          className="mt-[14px]"
          disabled={!reason || (reason === "Other" && !notes.trim())}
          loading={submitting}
          onPress={submitSkip}
        >
          Skip this order
        </Button>
      </Sheet>
    </View>
  );
}
