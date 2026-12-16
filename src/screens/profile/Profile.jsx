import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import Animated from "react-native-reanimated";
import {
  Bell,
  Bike,
  Check,
  ChevronRight,
  FileText,
  HelpCircle,
  Landmark,
  Leaf,
  LogOut,
  ScrollText,
  Shield,
  Star,
  Truck,
  User,
  Users,
} from "lucide-react-native";

import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import IconTile from "@/components/ui/IconTile";
import Screen from "@/components/ui/Screen";
import Sheet from "@/components/ui/Sheet";
import Text from "@/components/ui/Text";
import { toast } from "@/components/ui/Toast";
import { usePartnerAuth } from "@/context/PartnerAuthContext";
import client from "@/api/client";
import { TRAINING_STATUS_KEY } from "@/context/OnboardingContext";
import { CREW_AVAILABLE, PRIZES_LIVE } from "@/api/crew";
import { cn } from "@/lib/utils";
import { enter, PressableScale } from "@/motion";
import { navigationRef } from "@/navigation/navigationRef";
import { palette } from "@/theme/tokens";

// Profile (prototype `#s-profile` + `#logoutSheet`; spec Flow 6). Header card (avatar, name,
// phone, rating and fleet chips, three stats), then two menu cards, then the log-out sheet.
//
// Every figure is the rider's own record from GET /partner/profile. The prototype's on-time %
// and rider ID don't exist on the server, so the stats are deliveries, rating and time with
// Yulo. Kept from before: fleet change request and veg fleet training. Crew (sample data) shows
// only in dev builds (CREW_AVAILABLE). Not shown until it exists: general safety training.

const initialsOf = (name) =>
  (name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?";

// "+91 98765 43210"
const formatPhone = (p) => {
  const d = String(p ?? "").replace(/\D/g, "");
  const local = d.length > 10 ? d.slice(-10) : d;
  return local.length === 10 ? `+91 ${local.slice(0, 5)} ${local.slice(5)}` : p ?? "";
};

function tenure(joinedOn) {
  if (!joinedOn) return "—";
  const months = Math.floor((Date.now() - new Date(joinedOn).getTime()) / (30.44 * 24 * 60 * 60 * 1000));
  if (months < 1) return "New";
  if (months < 12) return `${months} mo`;
  const years = Math.floor(months / 12);
  return `${years} yr`;
}

// One word for all documents: every one verified, any rejected, or still being checked.
function documentsChip(documents) {
  if (!documents?.length) return null;
  if (documents.some((d) => d.status === "rejected")) return { variant: "destructive", label: "Action needed" };
  if (documents.every((d) => d.status === "verified")) return { variant: "success", label: "Verified", check: true };
  return { variant: "info", label: "In review" };
}

function payoutTarget(bank) {
  if (bank?.accountNumber) {
    const last4 = String(bank.accountNumber).slice(-4);
    return `${bank.bankName ? `${bank.bankName} ` : ""}••${last4}`;
  }
  if (bank?.upiId) return bank.upiId;
  return null;
}

function Stat({ value, label }) {
  return (
    <View className="flex-1 rounded-tile bg-background px-3 py-2">
      <Text className="font-jakarta-extrabold text-heading leading-[25px] text-foreground" numberOfLines={1}>
        {value}
      </Text>
      <Text className="font-jakarta-medium text-caption text-ink-2">{label}</Text>
    </View>
  );
}

function MenuRow({ icon, label, chip, onPress, danger, last }) {
  return (
    <PressableScale
      kind="option"
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={chip ? `${label}, ${chip.label}` : label}
      className={cn("flex-row items-center gap-3 bg-card px-4 py-[10px]", !last && "border-b border-border")}
    >
      <IconTile icon={icon} tone={danger ? "destructive" : "muted"} size={34} iconSize={18} />
      <Text className={cn("flex-1 font-jakarta-semibold text-label", danger ? "text-destructive" : "text-foreground")}>
        {label}
      </Text>
      {chip ? (
        <Badge className="self-center"
          variant={chip.variant}
          icon={chip.check ? <Check size={14} color={palette.greenStrong} strokeWidth={2.4} /> : undefined}
        >
          {chip.label}
        </Badge>
      ) : null}
      {onPress && !danger ? <ChevronRight size={18} color={palette.ink3} strokeWidth={1.8} /> : null}
    </PressableScale>
  );
}

function Menu({ rows }) {
  return (
    <Card className="overflow-hidden p-0">
      {rows.map((r, i) => (
        <MenuRow key={r.label} {...r} last={i === rows.length - 1} />
      ))}
    </Card>
  );
}

export default function Profile() {
  const navigation = useNavigation();
  const { logout } = usePartnerAuth();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const { data } = useQuery({ queryKey: ["partner", "profile"], queryFn: () => client.get("/partner/profile") });
  const partner = data?.partner;
  // Training done: the row says so and stays put — opening the training screen with nothing left
  // to watch bounced the rider to Home without a word.
  const { data: training } = useQuery({
    queryKey: TRAINING_STATUS_KEY,
    queryFn: () => client.get("/partner/training/status"),
    enabled: partner?.verificationStatus === "approved",
  });
  const trainingDone = Boolean(training) && !training.moduleId;
  const isVeg = partner?.fleetType === "veg";
  const rating = Number(partner?.rating);
  const docs = documentsChip(partner?.documents);
  const payTo = payoutTarget(partner?.bankDetails);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    // Goes off duty, drops the push token and the session (PartnerAuthContext.logout).
    await logout();
    setLogoutOpen(false);
    // The root stack, not this tab navigator — Onboarding lives at the root.
    navigationRef.reset({ index: 0, routes: [{ name: "Onboarding" }] });
    toast("You've been logged out");
  }

  const accountRows = [
    { icon: User, label: "Personal details", onPress: () => navigation.navigate("ProfilePersonalDetails") },
    { icon: Bike, label: "Vehicle details", onPress: () => navigation.navigate("ProfileVehicleDetails") },
    {
      icon: FileText,
      label: "Documents",
      chip: docs,
      onPress: () => navigation.navigate("ProfileDocuments"),
    },
    {
      icon: Landmark,
      label: "Bank & payouts",
      chip: payTo ? { variant: "muted", label: payTo } : { variant: "warning", label: "Not added" },
      // The same real bank form the Documents screen opens, in edit mode. `state` starts the
      // nested Onboarding stack clean at that one screen.
      onPress: () =>
        navigation.navigate("Onboarding", {
          state: { routes: [{ name: "OnboardingBankDetails", params: { fromProfile: true } }] },
        }),
    },
  ];

  const moreRows = [
    {
      icon: isVeg ? Leaf : Truck,
      label: "Fleet type & change request",
      chip: partner ? { variant: isVeg ? "success" : "muted", label: isVeg ? "Veg-only" : "Standard" } : null,
      onPress: () => navigation.navigate("ProfileFleetChange"),
    },
    {
      icon: Shield,
      label: "Veg fleet training",
      chip: trainingDone ? { variant: "success", label: "Completed", check: true } : null,
      onPress: trainingDone ? undefined : () => navigation.navigate("Onboarding", { screen: "OnboardingTraining" }),
    },
    ...(CREW_AVAILABLE ? [{ icon: Users, label: PRIZES_LIVE ? "Friends, Top 10 & Yulo rewards" : "Friends & Top 10", onPress: () => navigation.navigate("Crew") }] : []),
    { icon: HelpCircle, label: "Help & support", onPress: () => navigation.navigate("ProfileHelpSupport") },
    { icon: Bell, label: "Notification settings", onPress: () => navigation.navigate("ProfileNotifications") },
    { icon: ScrollText, label: "Terms & conditions", onPress: () => navigation.navigate("Terms") },
    { icon: LogOut, label: "Log out", danger: true, onPress: () => setLogoutOpen(true) },
  ];

  return (
    <Screen edges={["top"]}>
      <ScrollView className="flex-1" contentContainerClassName="gap-3 px-6 pb-6 pt-2" showsVerticalScrollIndicator={false}>
        <Animated.View entering={enter.rise({ distance: 8 })}>
          <Card className="gap-[14px] p-[18px]">
            <View className="flex-row items-center gap-[14px]">
              <View className="size-[60px] items-center justify-center rounded-full bg-primary">
                <Text className="font-jakarta-extrabold text-heading text-white">{initialsOf(partner?.fullName)}</Text>
              </View>
              <View className="flex-1 gap-[3px]">
                <Text accessibilityRole="header" className="font-jakarta-bold text-[20px] leading-[26px] tracking-[-0.2px] text-foreground" numberOfLines={1}>
                  {partner?.fullName ?? "—"}
                </Text>
                <Text className="font-jakarta-medium text-caption text-ink-2">{formatPhone(partner?.phone)}</Text>
              </View>
            </View>
            <View className="flex-row flex-wrap gap-1.5">
              <Badge
                variant="warning"
                textClassName="font-jakarta-bold"
                icon={<Star size={14} color={palette.amberStrong} strokeWidth={1.8} />}
              >
                {rating > 0 ? `${rating.toFixed(1)} rating` : "No ratings yet"}
              </Badge>
              {partner ? (
                <Badge
                  variant={isVeg ? "success" : "muted"}
                  icon={
                    isVeg ? (
                      <Leaf size={14} color={palette.greenStrong} strokeWidth={1.8} />
                    ) : (
                      <Truck size={14} color={palette.ink2} strokeWidth={1.8} />
                    )
                  }
                >
                  {isVeg ? "Veg-only fleet" : "Standard fleet"}
                </Badge>
              ) : null}
            </View>
            <View className="flex-row gap-2">
              <Stat value={String(partner?.totalDeliveries ?? 0)} label="Deliveries" />
              <Stat value={rating > 0 ? rating.toFixed(1) : "—"} label="Rating" />
              <Stat value={tenure(partner?.joinedOn ?? partner?.createdAt)} label="With Yulo" />
            </View>
          </Card>
        </Animated.View>

        <Animated.View entering={enter.rise({ distance: 8, delay: 80 })}>
          <Menu rows={accountRows} />
        </Animated.View>
        <Animated.View entering={enter.rise({ distance: 8, delay: 160 })}>
          <Menu rows={moreRows} />
        </Animated.View>
      </ScrollView>

      <Sheet open={logoutOpen} onClose={() => !loggingOut && setLogoutOpen(false)} accessibilityLabel="Log out of Yulo?">
        {/* Figma E2: icon, text, and both buttons all 16 apart. */}
        <View className="items-center">
          <View className="size-16 items-center justify-center rounded-full bg-destructive-tint">
            <LogOut size={28} color={palette.red} strokeWidth={1.8} />
          </View>
          <Text className="mb-1.5 mt-4 text-center font-jakarta-bold text-[20px] leading-[26px] tracking-[-0.2px] text-foreground">Log out of Yulo?</Text>
          <Text className="mb-4 text-center text-label text-ink-2">
            You'll go offline and stop receiving orders. Your earnings and documents stay safe.
          </Text>
        </View>
        <Button variant="destructive" loading={loggingOut} onPress={handleLogout}>
          Log out
        </Button>
        <Button variant="neutral" className="mt-4" disabled={loggingOut} onPress={() => setLogoutOpen(false)}>
          Cancel
        </Button>
      </Sheet>
    </Screen>
  );
}
