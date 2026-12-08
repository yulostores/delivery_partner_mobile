import { useEffect, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated from "react-native-reanimated";
import { StatusBar } from "expo-status-bar";
import { Banknote, Clock, ExternalLink, Info, Leaf, LocateFixed, Navigation, Package, Phone, Store, Wallet } from "lucide-react-native";

import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import IconTile from "@/components/ui/IconTile";
import Text from "@/components/ui/Text";
import { FormMessage } from "@/components/ui/Field";
import DeliveryMap from "@/components/delivery/DeliveryMap";
import TripSteps from "@/components/partner/TripSteps";
import { formatCurrency } from "@/lib/format";
import { distanceKm, formatDistance } from "@/lib/geo";
import { isOrderGone, leaveGoneOrder } from "@/lib/orderGone";
import { enter, PressableScale } from "@/motion";
import { goToTab } from "@/navigation/tabs";
import useNoBack from "@/navigation/useNoBack";
import { palette, shadows } from "@/theme/tokens";

// Turn-by-turn directions in Google Maps (the app on Android, the website elsewhere). Goes by the
// coordinates when the order has them ([lng, lat], as on the map above) — more exact than an
// address, which Maps has to search for — and by the address text otherwise.
// dir_action=navigate starts navigation straight away; two-wheeler is Maps' bike-and-scooter mode.
export function googleMapsDirectionsUrl(destination, address) {
  const target =
    Array.isArray(destination) && destination.length === 2
      ? `${destination[1]},${destination[0]}`
      : address;
  if (!target) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(target)}&travelmode=two-wheeler&dir_action=navigate`;
}

// Within this many km of the pin the banner says "You're here".
const ARRIVED_KM = 0.05;

const initialsOf = (name) =>
  (name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?";

// The pickup map and the drop map (prototype `#s-pickup` / `#s-drop`): the live map full screen,
// a dark direction banner on top, and the trip sheet at the bottom with the trip steps, who to
// meet, ETA chips and the "Reached …" button.
//
// The prototype's banner reads out turns ("Turn right onto 100 Feet Road") from a scripted route.
// The app has no turn-by-turn data, so the banner shows the live straight-line distance to the
// pin (from the map's own GPS watch) and opens Google Maps for directions when tapped. Before the
// first fix, or without the native map (web, Expo Go), it falls back to the order's km.
//
// `stage` picks pickup vs drop-off fields off the order; `onArrive` decides where the CTA goes
// (awaited, with its own busy/error state). "Reached …" works at any distance (spec).
export default function NavigationScreen({ stage, mapLabel, onArrive, arriveLabel }) {
  const navigation = useNavigation();
  useNoBack(); // no stepping back out of this screen (rules §4.1)
  const insets = useSafeAreaInsets();
  const { params } = useRoute();
  const order = params?.order;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [me, setMe] = useState(null);
  const [recenterKey, setRecenterKey] = useState(0);
  const [sheetHeight, setSheetHeight] = useState(320);

  // Reached with no real order (e.g. a stale/direct navigation) — bail to Home rather than crash.
  useEffect(() => {
    if (!order) goToTab("HomeOffline");
  }, [order, navigation]);

  if (!order) return null;

  const isPickup = stage === "pickup";
  const isCod = order.payment === "cod";
  const isVegOrder = Boolean(order.dedicatedBagRequired || order.vegFleetOptIn);
  const name = isPickup ? order.restaurantName : order.customerName;
  const address = isPickup ? order.restaurantAddress : order.customerAddress;
  const etaMin = isPickup ? order.pickupEtaMin : order.customerEtaMin;
  const orderKm = isPickup ? order.pickupKm : order.dropKm;
  // The flat number and the landmark, called out rather than left mid-line in the address
  // string — they are what actually gets a rider to a door. Drop leg only; null on orders placed
  // before addresses were stored in parts, in which case `address` still contains them.
  const houseNumber = isPickup ? null : order.customerHouseNumber;
  const landmark = isPickup ? null : order.customerLandmark;
  const note = isPickup ? null : order.deliveryInstructions?.trim();
  const destination = isPickup ? order.restaurantLocation : order.dropoffLocation;
  // The offer payload carries the customer's number but no restaurant number, so the call button
  // only appears on the drop-off leg.
  const phone = isPickup ? null : order.customerPhone;
  const mapsUrl = googleMapsDirectionsUrl(destination, address);

  const liveKm = distanceKm(me, destination);
  const arrived = liveKm != null && liveKm <= ARRIVED_KM;
  const distanceText = arrived
    ? "You're here"
    : liveKm != null
      ? formatDistance(liveKm)
      : orderKm != null
        ? `${orderKm} km`
        : "Directions";
  const bannerSub = mapsUrl
    ? liveKm != null
      ? "Straight line · tap for directions in Google Maps"
      : "Tap for directions in Google Maps"
    : address ?? "";
  const itemCount = (order.items ?? []).reduce((n, i) => n + (Number(i.qty) || 0), 0);

  function handleCall() {
    Linking.openURL(`tel:${String(phone).replace(/[^\d+]/g, "")}`).catch(() =>
      setError(`Couldn’t open the dialer — call ${phone}`),
    );
  }

  function handleOpenMaps() {
    if (!mapsUrl) return;
    Linking.openURL(mapsUrl).catch(() => setError("Couldn’t open Google Maps on this phone."));
  }

  async function handleArrive() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await onArrive(navigation, order);
    } catch (err) {
      // Cancelled or reassigned on the way: the delivery call is refused — leave the flow.
      if (isOrderGone(err)) leaveGoneOrder(err.code);
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="flex-1 bg-background">
      <StatusBar style="dark" />

      <View
        style={StyleSheet.absoluteFill}
        accessible
        accessibilityLabel={`${mapLabel} · ${distanceText}`}
      >
        <DeliveryMap destination={destination} destinationKind={isPickup ? "restaurant" : "customer"} recenterKey={recenterKey} bottomInset={sheetHeight} onLocation={setMe} />
      </View>

      {/* Direction banner */}
      <Animated.View entering={enter.rise({ distance: 8 })} className="absolute left-4 right-4" style={{ top: insets.top + 8 }}>
        <PressableScale
          kind="card"
          onPress={mapsUrl ? handleOpenMaps : undefined}
          disabled={!mapsUrl}
          accessibilityRole="button"
          accessibilityLabel={`${distanceText} to ${name ?? (isPickup ? "the restaurant" : "the customer")}. ${mapsUrl ? "Open directions in Google Maps" : ""}`}
          className="flex-row items-center gap-[14px] rounded-hero bg-foreground p-[14px]"
          style={shadows.toast}
        >
          <View className="size-12 items-center justify-center rounded-input bg-primary">
            <Navigation size={24} color={palette.white} strokeWidth={1.8} />
          </View>
          <View className="flex-1 gap-0.5">
            <Text className="font-jakarta-extrabold text-[20px] leading-[26px] tracking-[-0.2px] text-white">{distanceText}</Text>
            {bannerSub ? (
              <Text className="text-label text-white" numberOfLines={1}>
                {bannerSub}
              </Text>
            ) : null}
          </View>
          {mapsUrl ? <ExternalLink size={18} color={palette.white} strokeWidth={1.8} /> : null}
        </PressableScale>
      </Animated.View>

      {/* Trip sheet */}
      <View
        className="absolute bottom-0 left-0 right-0 gap-4 rounded-t-sheet bg-card px-6 pt-[14px]"
        style={[shadows.sheet, { paddingBottom: Math.max(40, insets.bottom + 16) }]}
        onLayout={(e) => setSheetHeight(Math.round(e.nativeEvent.layout.height))}
      >
        <PressableScale
          kind="round"
          onPress={() => setRecenterKey((k) => k + 1)}
          accessibilityRole="button"
          accessibilityLabel="Centre the map on my location"
          className="absolute right-4 top-[-60px] size-11 items-center justify-center rounded-full bg-card"
          style={shadows.floating}
        >
          <LocateFixed size={20} color={palette.ink} strokeWidth={1.8} />
        </PressableScale>
        <View className="h-1 w-9 self-center rounded-full bg-border-strong" />

        <TripSteps current={isPickup ? 0 : 1} cod={isCod} />

        <View className="flex-row items-center gap-3">
          {isPickup ? (
            <IconTile icon={Store} tone="primary" size={48} iconSize={22} />
          ) : (
            <View className="size-12 items-center justify-center rounded-input bg-info-tint">
              <Text className="font-jakarta-bold text-label text-info-strong">{initialsOf(name)}</Text>
            </View>
          )}
          <View className="flex-1 gap-0.5">
            <Text className="font-jakarta-semibold text-heading text-foreground" numberOfLines={1}>
              {name ?? (isPickup ? "Restaurant" : "Customer")}
            </Text>
            {houseNumber ? <Text className="font-jakarta-semibold text-label text-foreground">{houseNumber}</Text> : null}
            {address ? (
              <Text className="font-jakarta-medium text-caption text-ink-2" numberOfLines={2}>
                {address}
              </Text>
            ) : null}
            {landmark ? <Text className="font-jakarta-medium text-caption text-ink-2">Landmark: {landmark}</Text> : null}
          </View>
          {phone ? (
            <PressableScale
              kind="round"
              onPress={handleCall}
              accessibilityRole="button"
              accessibilityLabel={`Call ${name ?? "customer"}`}
              className="size-11 items-center justify-center rounded-full bg-secondary"
            >
              <Phone size={20} color={palette.ink} strokeWidth={1.8} />
            </PressableScale>
          ) : null}
        </View>

        {note ? (
          <View className="flex-row gap-2 rounded-tile bg-background px-3 py-[10px]">
            <Info size={16} color={palette.ink2} strokeWidth={1.8} style={{ marginTop: 2 }} />
            <Text className="flex-1 font-jakarta-medium text-caption text-ink-2">“{note}”</Text>
          </View>
        ) : null}

        <View className="flex-row flex-wrap gap-2">
          <Badge variant="warning" icon={<Clock size={14} color={palette.amberStrong} strokeWidth={1.8} />}>
            {arrived ? "You're here" : etaMin != null ? `ETA ${etaMin} min` : "ETA —"}
          </Badge>
          {isPickup ? (
            <>
              {itemCount > 0 && (
                <Badge
                  variant={isVegOrder ? "success" : "muted"}
                  icon={
                    isVegOrder ? (
                      <Leaf size={14} color={palette.greenStrong} strokeWidth={1.8} />
                    ) : (
                      <Package size={14} color={palette.ink2} strokeWidth={1.8} />
                    )
                  }
                >
                  {`${itemCount} item${itemCount === 1 ? "" : "s"}${isVegOrder ? " · Veg" : ""}`}
                </Badge>
              )}
            </>
          ) : (
            <Badge
              variant={isCod ? "primary" : "muted"}
              icon={
                isCod ? (
                  <Banknote size={14} color={palette.orangePressed} strokeWidth={1.8} />
                ) : (
                  <Wallet size={14} color={palette.ink2} strokeWidth={1.8} />
                )
              }
            >
              {isCod ? `Cash ${order.codAmount != null ? formatCurrency(order.codAmount) : ""}`.trim() : "Prepaid"}
            </Badge>
          )}
        </View>

        {error && <FormMessage>{error}</FormMessage>}

        <Button loading={busy} onPress={handleArrive}>
          {arriveLabel?.(order) ?? (isPickup ? "Reached restaurant" : "Reached customer")}
        </Button>
      </View>
    </View>
  );
}
