import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, Platform, Pressable, StyleSheet, View } from "react-native";
import { useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import { StatusBar } from "expo-status-bar";
import * as Location from "expo-location";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AlertTriangle, Bell, ChevronRight, FileWarning, Leaf, LocateFixed, MapPinOff, Package, ShieldCheck, Truck, Wallet, X } from "lucide-react-native";

import Badge from "@/components/ui/Badge";
import IconTile from "@/components/ui/IconTile";
import Text from "@/components/ui/Text";
import { toast } from "@/components/ui/Toast";
import DeliveryMap from "@/components/delivery/DeliveryMap";
import LocationDisclosure from "@/components/partner/LocationDisclosure";
import OnlineToggle from "@/components/partner/OnlineToggle";
import CrewStrip from "@/screens/crew/CrewStrip";
import client from "@/api/client";
import { useUnreadCount } from "@/api/notifications";
import { feeAmountLabel, feeDue, startFeeCheckout, useSecurityFee } from "@/api/securityFee";
import { documentsToReplace, formatDeadline } from "@/lib/documentDeadline";
import { connectPartnerSocket, disconnectPartnerSocket } from "@/lib/partnerSocket";
import { startLocationPings, stopLocationPings } from "@/lib/locationPings";
import { onAccountChange, registerPushToken } from "@/lib/pushNotifications";
import { openOrder, resumeCurrentOrder } from "@/lib/currentOrder";
import { usePartnerConfig } from "@/lib/partnerConfig";
import { formatClock, formatCurrency } from "@/lib/format";
import { clearDutyStart, getOrStartDuty } from "@/lib/dutyClock";
import { cn } from "@/lib/utils";
import { animateTo, CountUp, enter, LOOP, PressableScale, usePulse, useSwing } from "@/motion";
import { palette, shadows } from "@/theme/tokens";

// Home (prototype `#s-home`; spec Flow 2 "Home states").
//
// Layout: the live map fills the screen; a header card (greeting, fleet chip, bell), the duty
// pill and any banner float over it; a fixed panel at the bottom holds today's stats and the
// swipe-to-go-online toggle. Offers are not drawn here: they arrive over the socket and open the
// OrdersIncoming sheet on top of this screen (IncomingOrder.jsx).
//
// The crew strip (screens/crew/CrewStrip) renders only while Crew is available (dev, sample data).
//
// Left out of the prototype on purpose:
// - Heat zones / surge chips: the backend has no demand data, and made-up zones would send
//   riders to areas with no orders. Online shows a radar on the rider's own dot instead.
// - The bonus/incentive card: no incentive programme behind it on the backend.
// - The live map while offline: it would track the rider's GPS while off duty. Offline shows a
//   plain backdrop and the dimmed look instead.

const greetingFor = (hour) => (hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");

// 'busy' (mid-delivery) counts as on-duty for display purposes even though the toggle can't
// flip it off directly (the backend 409s — see handleToggleOnline).
const ON_DUTY_STATUSES = new Set(["active", "busy"]);

const initialsOf = (name) =>
  (name ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "Y";

const hoursMinutes = (seconds) => {
  const m = Math.floor(seconds / 60);
  // Prototype / Figma format: always hours and minutes ("0h 0m", "2h 54m").
  return `${Math.floor(m / 60)}h ${m % 60}m`;
};

const todayLabel = () =>
  new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

// ---- Pieces ----------------------------------------------------------------------------------

/** Round bell with the unread dot (spec "Notification bell"); opens the inbox. */
function BellButton() {
  const navigation = useNavigation();
  const unread = useUnreadCount();
  const [swingStyle, swing] = useSwing();
  const dot = useSharedValue(unread > 0 ? 1 : 0);
  const prev = useRef(unread);

  useEffect(() => {
    // Pops in with a spring when something arrives (and the bell swings once); scales out on read.
    dot.value = animateTo(unread > 0 ? 1 : 0, unread > 0 ? "dotIn" : "dotOut");
    if (unread > prev.current) swing();
    prev.current = unread;
  }, [unread, dot, swing]);

  const dotStyle = useAnimatedStyle(() => ({ transform: [{ scale: dot.value }] }));

  const open = () => navigation.navigate("Inbox");

  return (
    <PressableScale
      kind="round"
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={unread ? `Notifications, ${unread} unread` : "Notifications, none unread"}
      className="size-[42px] items-center justify-center rounded-full bg-secondary"
    >
      <Animated.View style={swingStyle}>
        <Bell size={20} color={palette.ink} strokeWidth={1.8} />
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        className="absolute right-[9px] top-2 size-[10px] rounded-full border-2 border-secondary bg-destructive"
        style={dotStyle}
      />
    </PressableScale>
  );
}

/** "You're offline" / "Online · 12:04" pill under the header. */
function DutyPill({ online, seconds }) {
  const pulse = usePulse({ active: online, period: LOOP.onlinePulse });
  return (
    <View
      className={cn(
        "flex-row items-center gap-2 self-center rounded-full px-[14px] py-2",
        online ? "bg-card" : "bg-foreground",
      )}
      style={shadows.floating}
      accessibilityLiveRegion="none"
    >
      <Animated.View className={cn("size-2 rounded-full", online ? "bg-success" : "bg-faint")} style={pulse} />
      <Text className={cn("font-jakarta-bold text-label", online ? "text-foreground" : "text-white")}>
        {online ? `Online · ${formatClock(seconds)}` : "You're offline"}
      </Text>
    </View>
  );
}

/** Orange "Order in progress · Resume" bar (QA fix #7). */
function TripBar({ order, onPress }) {
  const pickedUp = order?.assignmentStatus === "picked_up";
  const subtitle = pickedUp
    ? `${order?.customerName ?? "Customer"} · head to drop`
    : `${order?.restaurantName ?? "Restaurant"} · head to pickup`;
  return (
    <Animated.View entering={enter.rise({ distance: 8 })}>
      <PressableScale
        kind="card"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Order in progress, ${subtitle}. Resume`}
        className="flex-row items-center gap-3 rounded-[18px] bg-primary px-[14px] py-3"
        style={shadows.button}
      >
        <View className="size-10 items-center justify-center rounded-tile bg-onbrand-chip">
          <Package size={20} color={palette.white} strokeWidth={1.8} />
        </View>
        <View className="flex-1">
          <Text className="font-jakarta-semibold text-label text-white">Order in progress</Text>
          <Text className="font-jakarta-medium text-caption text-onbrand-muted" numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
        <Text className="font-jakarta-semibold text-label text-white">Resume</Text>
      </PressableScale>
    </Animated.View>
  );
}

/** A tappable card over the map: why the rider was sent back here, or the way back to onboarding. */
function Banner({ tone, icon, title, body, onPress, dismissLabel, actionLabel }) {
  return (
    <Animated.View entering={enter.rise({ distance: 8 })}>
      <PressableScale
        kind="card"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${body ?? ""} ${actionLabel ?? dismissLabel ?? ""}`}
        className="flex-row items-center gap-3 rounded-card border border-border bg-card px-[14px] py-3"
        style={shadows.header}
      >
        <IconTile icon={icon} tone={tone} size={36} />
        <View className="flex-1 gap-0.5">
          <Text className="font-jakarta-semibold text-label text-foreground">{title}</Text>
          {body ? <Text className="text-caption text-ink-2">{body}</Text> : null}
        </View>
        {dismissLabel ? (
          <X size={18} color={palette.ink2} />
        ) : (
          <ChevronRight size={18} color={palette.ink2} />
        )}
      </PressableScale>
    </Animated.View>
  );
}

function Stat({ label, children }) {
  return (
    <View className="flex-1 gap-0.5 rounded-input bg-background px-3 py-[10px]">
      {children}
      <Text className="font-jakarta-medium text-caption text-ink-2">{label}</Text>
    </View>
  );
}

const statValue = "font-jakarta-extrabold text-heading text-foreground";

// ---- Screen ----------------------------------------------------------------------------------

export default function Home() {
  const navigation = useNavigation();
  const { params } = useRoute();
  const insets = useSafeAreaInsets();
  const { codEnabled } = usePartnerConfig();
  // Why the rider was sent back here — e.g. "Order cancelled — no need to deliver"
  // (lib/orderGone.js). Re-shown for each new noticeAt; dismissed by tapping it.
  const [notice, setNotice] = useState(null);
  // Online on the server but no location permission on this phone (a fresh install, or the rider
  // turned it off): nothing would ever ask, since only the "Go online" tap prompts, so the
  // dispatcher would never see this rider. Checked on every duty-status read, shown as a banner.
  const [locationOff, setLocationOff] = useState(false);
  // Prominent disclosure (see LocationDisclosure.jsx): Android's location prompts only follow a
  // "Continue" on it. The ref holds what to run for each answer.
  const [disclosureOpen, setDisclosureOpen] = useState(false);
  const disclosureAnswer = useRef(null);
  const disclosureChoice = useRef(null);
  useEffect(() => {
    if (params?.notice) setNotice(params.notice);
  }, [params?.notice, params?.noticeAt]);

  // null = not hydrated yet from the backend's real duty status; deliberately not defaulting to
  // false/offline, since a partner who force-quit the app while online should reopen it and see
  // themselves still online.
  const [isOnline, setIsOnline] = useState(null);
  const [hydrateError, setHydrateError] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [dutySeconds, setDutySeconds] = useState(0);
  const [recenterKey, setRecenterKey] = useState(0);
  const intervalRef = useRef(null);
  // Counted from a stored start time rather than by adding a second per tick: JS timers freeze
  // while the app is in the background, so a tick counter fell behind on every phone lock and
  // restarted from zero whenever the app was reopened.
  const startClock = useCallback(async () => {
    const startedAt = await getOrStartDuty();
    const tick = () => setDutySeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    clearInterval(intervalRef.current);
    tick();
    intervalRef.current = setInterval(tick, 1000);
  }, []);

  const stopClock = useCallback(() => {
    clearInterval(intervalRef.current);
    intervalRef.current = null;
    setDutySeconds(0);
    clearDutyStart();
  }, []);

  // The backend's duty status is the truth; this screen mirrors it. Read on mount AND on every
  // return to the foreground — reading it only on mount left the switch showing whatever it
  // showed before the app was backgrounded (or killed and relaunched), which looked like the app
  // going online and offline by itself.
  const fetchDutyStatus = useCallback(async () => {
    setHydrateError(false);
    try {
      const { status } = await client.get("/partner/duty/status");
      const online = ON_DUTY_STATUSES.has(status);
      setIsOnline(online);
      if (online) {
        startClock();
        // The backend's live:active_partners presence set depends on an actual live socket
        // connection, not just this status field — a partner can be 'active' in the DB while
        // completely unreachable if the app was killed and relaunched. Reconnect here so a
        // partner who force-quit while online is actually rejoined, not just shown as online.
        connectPartnerSocket();
        resumeCurrentOrder();
        // Checks only — never prompts here (see locationPings.js start()).
        startLocationPings();
        registerPushToken();
        Location.getForegroundPermissionsAsync()
          .then(({ status }) => setLocationOff(status !== "granted"))
          .catch(() => {});
      } else {
        stopClock();
        disconnectPartnerSocket();
        stopLocationPings();
        setLocationOff(false);
      }
    } catch {
      // Couldn't reach the server: keep showing what we last knew rather than flipping to
      // "offline" — the rider hasn't changed anything, and the backend still has them on duty.
      setHydrateError(true);
    }
  }, [startClock, stopClock]);

  useEffect(() => {
    fetchDutyStatus();
    return () => clearInterval(intervalRef.current);
  }, [fetchDutyStatus]);

  const { data: profileData, refetch: refetchProfile } = useQuery({
    queryKey: ["partner", "profile"],
    queryFn: () => client.get("/partner/profile"),
  });
  // The ₹1,000 food safety fee: unpaid riders can't go online. Re-read on focus, on return from
  // the browser checkout (foreground) and when a "fee received" push arrives.
  const approved = profileData?.partner?.verificationStatus === "approved";
  const { data: fee, refetch: refetchFee } = useSecurityFee({ enabled: approved });
  const [payingFee, setPayingFee] = useState(false);

  // An accepted order still in flight drives the trip bar and blocks going offline (QA fixes
  // #7 and #8). Same endpoint the Orders tab and resumeCurrentOrder() read.
  const { data: currentData, refetch: refetchCurrent } = useQuery({
    queryKey: ["partner", "orders", "current"],
    queryFn: () => client.get("/partner/orders/current"),
  });
  const activeTrip = currentData?.kind === "assigned" ? currentData.order : null;

  // Home stays mounted under the tabs, so the cached profile would otherwise keep showing the
  // pre-approval state (and the "Check your verification status" prompt) after an approval.
  useFocusEffect(
    useCallback(() => {
      refetchProfile();
      refetchCurrent();
      if (approved) refetchFee();
    }, [refetchProfile, refetchCurrent, refetchFee, approved]),
  );

  // App backgrounding doesn't unmount this screen (no fresh mount-effect fires), so on return to
  // the foreground: re-read the duty status, and if on duty rejoin the socket the OS may have
  // dropped and open any offer that arrived meanwhile (fetchDutyStatus does all of that).
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        fetchDutyStatus();
        refetchProfile();
        refetchCurrent();
        if (approved) refetchFee();
      }
    });
    return () => subscription.remove();
  }, [fetchDutyStatus, refetchProfile, refetchCurrent, refetchFee, approved]);

  // A document rejected (or another account decision) while the app is open: the server may have
  // taken the rider offline, so re-read the duty status and profile now.
  useEffect(
    () =>
      onAccountChange(() => {
        fetchDutyStatus();
        refetchProfile();
        refetchFee();
      }),
    [fetchDutyStatus, refetchProfile, refetchFee],
  );

  async function handleToggleOnline(nextOnline) {
    if (isOnline === null || toggling || nextOnline === isOnline) return;
    // Spec: tapping the toggle during a trip does nothing else.
    if (!nextOnline && activeTrip) {
      toast("Finish your current order before going offline", "warn");
      return;
    }
    setToggling(true);
    try {
      await client.post("/partner/duty/toggle", { online: nextOnline });
      setIsOnline(nextOnline);
      if (nextOnline) {
        startClock();
        connectPartnerSocket();
        // The rider just tapped "Go online": the one moment to ask for location and
        // notification permission.
        // One after the other: Android shows one permission prompt at a time.
        withLocationDisclosure(
          () => startLocationPings({ ask: true }).finally(() => registerPushToken({ ask: true })),
          () => {
            // Declined: no prompts. Tracking still starts if location was allowed before.
            startLocationPings();
            registerPushToken({ ask: true });
            Location.getForegroundPermissionsAsync()
              .then(({ status }) => setLocationOff(status !== "granted"))
              .catch(() => {});
          },
        );
        toast("You're online. Orders will come to you.");
      } else {
        stopClock();
        disconnectPartnerSocket();
        stopLocationPings();
        toast("You're offline. Take a break!", "warn");
      }
    } catch (err) {
      // Deliberately not flipping isOnline before the request succeeds — the UI must reflect
      // the backend's actual state, not an optimistic guess that might get rejected. The knob
      // springs back on its own once `toggling` clears.
      if (err.code === "SECURITY_FEE_UNPAID") {
        toast(`Pay the ${feeAmountLabel(fee)} food safety fee to go online.`, "warn");
        refetchFee();
      } else if (err.code === "NOT_VERIFIED") {
        toast(
          pausedForDocuments ? "Upload your rejected document to go online again." : "Complete verification before going online.",
          "warn",
        );
      } else if (err.code === "PARTNER_BUSY") {
        toast("Finish your current order before going offline", "warn");
        refetchCurrent();
      } else {
        toast(err.message || "Couldn't change your status. Try again.", "warn");
      }
    } finally {
      setToggling(false);
    }
  }

  const online = isOnline === true;
  const mapDim = useSharedValue(0.55);
  useEffect(() => {
    mapDim.value = animateTo(online ? 0 : 0.55, "mapDim");
  }, [online, mapDim]);
  const dimStyle = useAnimatedStyle(() => ({ opacity: mapDim.value }));

  // Same query keys Earnings.jsx/CashDeposit.jsx/PaymentReceived.jsx already use — shares their
  // cache rather than fetching separately. Read offline too: today's earnings and the cash still
  // to deposit don't stop being true when the rider goes off duty (it used to read ₹0.00 · 0 orders
  // the moment they went offline, right after a day's deliveries).
  const {
    data: earningsData,
    isError: earningsError,
    refetch: refetchEarnings,
  } = useQuery({
    queryKey: ["partner", "earnings", "today"],
    queryFn: () => client.get("/partner/earnings?period=today"),
  });
  // Cash in hand only exists for cash-on-delivery orders — not fetched or shown while COD is off.
  const { data: cashInHandData, refetch: refetchCashInHand } = useQuery({
    queryKey: ["partner", "earnings", "cash-in-hand"],
    queryFn: () => client.get("/partner/earnings/cash-in-hand"),
    enabled: codEnabled,
  });
  // Back on Home after a delivery ("Find next order", tabs), today's totals must include it. The
  // trip screens' invalidation didn't reliably reach this screen once the delivered screen reset
  // history (seen on device: ₹180 / 6 orders after the 7th delivery), so re-read on every focus.
  useFocusEffect(
    useCallback(() => {
      refetchEarnings();
      if (codEnabled) refetchCashInHand();
    }, [refetchEarnings, refetchCashInHand, codEnabled]),
  );
  const fleetType = profileData?.partner?.fleetType;
  const isVegFleet = fleetType === "veg";
  // Sourced from this same profile fetch, not usePartnerAuth()'s `user` — that's only ever set
  // once at login (verifyOtp()) and never refreshed, so it still held the pre-onboarding blank
  // name for the rest of the session even after PersonalInformation.jsx saved the real name.
  const fullName = profileData?.partner?.fullName;
  const firstName = fullName?.split(" ")[0];
  // Not approved yet: the app opens on Home for any signed-in partner (RootNavigator can't tell
  // from the profile cached at sign-in), and "Go online" only answers "Complete verification".
  // This is the way back into onboarding — the first step for a partner who hasn't sent their
  // details yet, otherwise the status screen (under review / rejected / approved → training).
  const verificationStatus = profileData?.partner?.verificationStatus;
  // Taken offline for a missed re-upload deadline: the way back is uploading the document, not
  // the onboarding status screen.
  const pausedForDocuments = Boolean(profileData?.partner?.pausedForDocuments);
  const needsOnboarding =
    !online && Boolean(verificationStatus) && verificationStatus !== "approved" && !pausedForDocuments;
  const toReplace = documentsToReplace(profileData?.partner?.documents);
  const showFee = approved && feeDue(fee);

  async function payFee() {
    if (payingFee) return;
    setPayingFee(true);
    try {
      await startFeeCheckout();
    } catch (err) {
      if (err.code === "ALREADY_PAID") refetchFee();
      else toast(err.message || "Couldn’t open the payment page. Try again.", "warn");
    } finally {
      setPayingFee(false);
    }
  }
  // Opens the disclosure only when location isn't already allowed all the time (on web there is
  // no background access, so the browser's own permission is the whole story).
  async function withLocationDisclosure(onContinue, onDecline) {
    let allowed = false;
    try {
      const fg = await Location.getForegroundPermissionsAsync();
      allowed =
        fg.status === "granted" &&
        (Platform.OS === "web" || (await Location.getBackgroundPermissionsAsync()).status === "granted");
    } catch {
      // Unknown: show the disclosure, the prompts sort out the rest.
    }
    if (allowed) {
      onContinue();
      return;
    }
    disclosureAnswer.current = { onContinue, onDecline };
    setDisclosureOpen(true);
  }
  // The answer runs from the sheet's onClosed: Android cancels a permission request made while
  // the sheet's Modal is still on screen, without ever showing it.
  function answerDisclosure(accepted) {
    disclosureChoice.current = accepted;
    setDisclosureOpen(false);
  }
  function disclosureClosed() {
    const answer = disclosureAnswer.current;
    const accepted = disclosureChoice.current;
    disclosureAnswer.current = null;
    disclosureChoice.current = null;
    if (!answer) return;
    // One more frame or two for the Modal's window to detach.
    setTimeout(accepted ? answer.onContinue : answer.onDecline, 150);
  }

  // The banner's tap: the same prompts as "Go online". Once Android stops showing the prompt
  // (denied twice), the app's settings page is the only way left.
  function turnOnLocation() {
    withLocationDisclosure(askForLocation, () => {});
  }
  async function askForLocation() {
    try {
      const fg = await Location.requestForegroundPermissionsAsync();
      if (fg.status === "granted") {
        setLocationOff(false);
        startLocationPings({ ask: true });
      } else if (!fg.canAskAgain) {
        Linking.openSettings();
      }
    } catch {
      toast("Couldn’t turn on location. Try again from your phone’s settings.", "warn");
    }
  }

  const resumeOnboarding = () =>
    navigation.navigate("Onboarding", {
      screen: fullName ? "OnboardingStatus" : "OnboardingPersonalInfo",
    });

  return (
    <View className="flex-1 bg-background">
      <StatusBar style="dark" />

      {/* Map layer */}
      {/* Prototype `.map` + `.dim`: the map is always there; offline it sits under a 55% wash of
          the screen background, which fades out (600 ms) when the rider goes online. The radar
          only runs while online and waiting. */}
      <View style={StyleSheet.absoluteFill}>
        <DeliveryMap radar={online && !activeTrip} recenterKey={recenterKey} />
        <Animated.View pointerEvents="none" className="bg-background" style={[StyleSheet.absoluteFill, dimStyle]} />
      </View>

      {/* Over the map: header, duty pill, banners */}
      <View className="gap-3 px-4" style={{ paddingTop: insets.top + 8 }} pointerEvents="box-none">
        <View className="flex-row items-center gap-3 rounded-hero bg-card px-3 py-[10px]" style={shadows.header}>
          <View className="size-[42px] items-center justify-center rounded-full bg-primary">
            <Text className="font-jakarta-bold text-label text-white">{initialsOf(fullName)}</Text>
          </View>
          <View className="flex-1 gap-1">
            <Text className="font-jakarta-bold text-label text-foreground" numberOfLines={1}>
              {greetingFor(new Date().getHours())}
              {firstName ? `, ${firstName}` : ""}
            </Text>
            {fleetType ? (
              <Pressable
                onPress={() => navigation.navigate("FleetBadgeInfo", { fleetType })}
                accessibilityRole="button"
                accessibilityLabel={`${isVegFleet ? "Veg-only" : "Standard"} fleet. What this means`}
                hitSlop={8}
                className="self-start"
              >
                <Badge
                  variant={isVegFleet ? "success" : "muted"}
                  icon={
                    isVegFleet ? (
                      <Leaf size={14} color={palette.greenStrong} strokeWidth={1.8} />
                    ) : (
                      <Truck size={14} color={palette.ink2} strokeWidth={1.8} />
                    )
                  }
                >
                  {isVegFleet ? "Veg-only fleet" : "Standard fleet"}
                </Badge>
              </Pressable>
            ) : null}
          </View>
          <BellButton />
        </View>

        {/* Figma B1: the pill sits 18 below the header card. */}
        <View className="mt-1.5">
          <DutyPill online={online} seconds={dutySeconds} />
        </View>

        {activeTrip && <TripBar order={activeTrip} onPress={() => openOrder("assigned", activeTrip)} />}
        {notice && (
          <Banner
            tone="warning"
            icon={AlertTriangle}
            title={notice}
            body="Tap to dismiss"
            dismissLabel="Dismiss"
            onPress={() => setNotice(null)}
          />
        )}
        {online && locationOff && (
          <Banner
            tone="warning"
            icon={MapPinOff}
            title="Turn on location to get orders"
            body="Orders go to riders near the restaurant. Tap to allow location."
            actionLabel="Turn on"
            onPress={turnOnLocation}
          />
        )}
        {pausedForDocuments && (
          <Banner
            tone="destructive"
            icon={FileWarning}
            title="You’re offline until you upload your documents"
            body={`Upload a new ${toReplace.map((d) => d.label).join(", ") || "document"} and you can go online again.`}
            actionLabel="Upload"
            onPress={() => navigation.navigate("ProfileDocuments")}
          />
        )}
        {!pausedForDocuments && approved && toReplace.length > 0 && (
          <Banner
            tone="warning"
            icon={FileWarning}
            title={`${toReplace[0].label} rejected`}
            body={`Upload a new one by ${formatDeadline(toReplace[0].reuploadBy)} to keep taking orders.`}
            actionLabel="Upload"
            onPress={() => navigation.navigate("ProfileDocuments")}
          />
        )}
        {showFee && (
          <Banner
            tone="primary"
            icon={Wallet}
            title={`Pay the ${feeAmountLabel(fee)} food safety fee`}
            body={payingFee ? "Opening the payment page…" : "You can go online once it’s paid. Tap to pay online."}
            actionLabel="Pay"
            onPress={payFee}
          />
        )}
        {needsOnboarding && (
          <Banner
            tone="primary"
            icon={ShieldCheck}
            title={fullName ? "Check your verification status" : "Finish your registration"}
            body="You can go online once your details are verified."
            actionLabel="Continue"
            onPress={resumeOnboarding}
          />
        )}
      </View>

      {/* Bottom panel */}
      <View className="absolute bottom-0 left-0 right-0 gap-4 rounded-t-sheet bg-card px-6 pb-[18px] pt-[14px]" style={shadows.sheet}>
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

        <View className="flex-row items-center justify-between">
          <Text className="font-jakarta-semibold text-heading text-foreground">Today</Text>
          <Text className="font-jakarta-medium text-caption text-ink-2">{todayLabel()}</Text>
        </View>

        <View className="flex-row gap-[10px]">
          <Stat label="Earned">
            <CountUp
              value={Number(earningsData?.totalEarned) || 0}
              memoryKey="home.earned"
              format={formatCurrency}
              className={statValue}
              numberOfLines={1}
              adjustsFontSizeToFit
            />
          </Stat>
          <Stat label={earningsData?.orders === 1 ? "Order" : "Orders"}>
            <CountUp value={earningsData?.orders ?? 0} memoryKey="home.orders" className={statValue} />
          </Stat>
          {codEnabled ? (
            <Stat label="Cash in hand">
              <CountUp
                value={Number(cashInHandData?.cashInHand) || 0}
                memoryKey="home.cash"
                format={formatCurrency}
                className={statValue}
                numberOfLines={1}
                adjustsFontSizeToFit
              />
            </Stat>
          ) : (
            <Stat label="Online">
              <Text className={statValue}>{hoursMinutes(dutySeconds)}</Text>
            </Stat>
          )}
        </View>

        {earningsError && (
          <Pressable onPress={() => refetchEarnings()} accessibilityRole="button">
            <Text className="text-caption text-destructive">
              Couldn&rsquo;t load today&rsquo;s earnings. Tap to retry.
            </Text>
          </Pressable>
        )}
        {hydrateError && (
          <Pressable onPress={fetchDutyStatus} accessibilityRole="button">
            <Text className="text-caption text-destructive">
              {isOnline === null
                ? "Couldn’t load your duty status. Tap to retry."
                : "Couldn’t refresh your duty status. Tap to retry."}
            </Text>
          </Pressable>
        )}

        <CrewStrip />

        <OnlineToggle online={isOnline} busy={toggling} onChange={handleToggleOnline} />
      </View>

      <LocationDisclosure
        open={disclosureOpen}
        onContinue={() => answerDisclosure(true)}
        onDecline={() => answerDisclosure(false)}
        onClosed={disclosureClosed}
      />
    </View>
  );
}
