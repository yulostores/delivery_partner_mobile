import { ScrollView, View } from "react-native";
import Animated from "react-native-reanimated";
import { useNavigation, useIsFocused } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import { Check, Clock, FileText, Landmark, Leaf, Package, Play, XCircle } from "lucide-react-native";

import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { FormMessage } from "@/components/ui/Field";
import IconTile from "@/components/ui/IconTile";
import Screen from "@/components/ui/Screen";
import Text from "@/components/ui/Text";
import Timeline from "@/components/partner/Timeline";
import client from "@/api/client";
import { ONBOARDING_STATUS_KEY } from "@/context/OnboardingContext";
import { Confetti, enter, useSpin } from "@/motion";
import { goToTab } from "@/navigation/tabs";
import useNoBack from "@/navigation/useNoBack";
import { palette } from "@/theme/tokens";

// Prototype "review" and "approved", driven by the real verification status (polled every 20 s
// while open). Under review: spinning clock + timeline. Approved: green badge pops in, confetti,
// then what's set up for the rider and the way on to training.

const COPY = {
  pending_documents: {
    title: "Finish your documents",
    body: "Upload every required document to send your application for review.",
  },
  under_review: {
    title: "We’re reviewing your\ndocuments",
    body: "This usually takes under 24 hours. We’ll let you know the moment you’re approved.",
  },
  rejected: {
    title: "Application not approved",
    body: "Your application was rejected. Contact support for more details.",
  },
  resubmission_required: {
    title: "Some documents need fixing",
    body: "Check the notes below, then upload the documents again.",
  },
};

function timelineFor(status) {
  const submitted = status !== "pending_documents";
  const blocked = status === "rejected" || status === "resubmission_required";
  return [
    {
      title: "Application submitted",
      state: submitted ? "done" : "now",
      detail: submitted ? "Done" : "Waiting for your documents",
    },
    {
      title: "Document review",
      state: status === "under_review" || blocked ? "now" : "todo",
      detail:
        status === "under_review" ? "In progress · usually under 24 hours" : blocked ? "Needs your attention" : "Up next",
    },
    { title: "Account approved", state: "todo", detail: "Then a short training, and you can start" },
  ];
}

// Ring + white disc + icon (prototype review header).
function StatusMark({ status }) {
  const spin = useSpin({ active: status === "under_review" });
  const bad = status === "rejected" || status === "resubmission_required";
  const Icon = bad ? XCircle : status === "pending_documents" ? FileText : Clock;
  return (
    <View
      className={bad ? "size-[120px] items-center justify-center rounded-full bg-destructive-tint" : "size-[120px] items-center justify-center rounded-full bg-warning-tint"}
    >
      <View className="size-20 items-center justify-center rounded-full bg-card">
        <Animated.View style={status === "under_review" ? spin : null}>
          <Icon size={40} color={bad ? palette.red : palette.amber} strokeWidth={1.8} />
        </Animated.View>
      </View>
    </View>
  );
}

function Approved({ onContinue }) {
  // Same query key as the onboarding forms, so this is usually already cached.
  const { data: profile } = useQuery({
    queryKey: ["partner", "profile"],
    queryFn: () => client.get("/partner/profile"),
  });
  const partner = profile?.partner;
  const first = partner?.fullName?.trim().split(/\s+/)[0];
  const bank = partner?.bankDetails;
  const last4 = bank?.accountNumber ? String(bank.accountNumber).slice(-4) : null;
  const veg = partner?.fleetType === "veg";

  const rows = [
    partner?.fleetType && {
      icon: veg ? Leaf : Package,
      tone: veg ? "success" : "muted",
      title: veg ? "Veg-only fleet" : "All orders",
      detail: veg ? "Veg orders, in your veg bag" : "Veg and non-veg deliveries",
    },
    last4 && {
      icon: Landmark,
      tone: "primary",
      title: "Payouts set up",
      detail: `To ${bank.bankName ? `${bank.bankName} ` : "account "}••${last4}`,
    },
    { icon: Play, tone: "info", title: "Short training next", detail: "A few quick videos before your first order" },
  ].filter(Boolean);

  return (
    <>
      <View className="flex-1">
        {/* Figma A8: no header; badge 86 below the status bar, 32 to the title, 36 to the card. */}
        <ScrollView contentContainerClassName="items-center gap-8 px-6 pb-6 pt-[86px]" showsVerticalScrollIndicator={false}>
          <Animated.View
            entering={enter.pop({ strong: true })}
            className="size-32 items-center justify-center rounded-full bg-success-tint"
            accessibilityLabel="Approved"
          >
            <View className="size-[88px] items-center justify-center rounded-full bg-success">
              <Check size={44} color={palette.white} strokeWidth={2.4} />
            </View>
          </Animated.View>

          <Animated.View entering={enter.rise({ delay: 250 })} className="mb-1 items-center gap-2.5">
            <Text accessibilityRole="header" className="text-center font-jakarta-extrabold text-display text-foreground">
              {first ? `You’re all set, ${first}!` : "You’re all set!"}
            </Text>
            <Text className="px-4 text-center text-label text-ink-2">
              Your account is approved. Finish a short training to start delivering.
            </Text>
          </Animated.View>

          <Animated.View entering={enter.rise({ delay: 400 })} className="w-full">
            <Card className="p-0">
              {rows.map((row) => (
                <View key={row.title} className="flex-row items-center gap-3 px-4 py-[14px]">
                  <IconTile icon={row.icon} tone={row.tone} />
                  <View className="flex-1 gap-0.5">
                    <Text className="font-jakarta-semibold text-label text-foreground">{row.title}</Text>
                    <Text className="font-jakarta-medium text-caption text-ink-2">{row.detail}</Text>
                  </View>
                </View>
              ))}
            </Card>
          </Animated.View>
        </ScrollView>
      </View>
      <Animated.View entering={enter.rise({ delay: 550 })} className="px-6 pb-4 pt-3">
        <Button onPress={onContinue}>Continue to training</Button>
      </Animated.View>
      <Confetti />
    </>
  );
}

export default function VerificationStatus() {
  const navigation = useNavigation();
  useNoBack(); // no stepping back out of this screen (rules §4.1)
  const isFocused = useIsFocused();

  const { data, isError, refetch } = useQuery({
    queryKey: ONBOARDING_STATUS_KEY,
    queryFn: () => client.get("/partner/onboarding/status"),
    refetchInterval: isFocused ? 20000 : false,
  });

  const header = (
    <View className="h-14 items-center justify-center">
      <Text accessibilityRole="header" className="font-jakarta-semibold text-heading text-foreground">
        Application status
      </Text>
    </View>
  );

  // A failed fetch must not fall back to "pending documents": the rider may already be approved.
  if (isError && !data) {
    return (
      <Screen edges={["top", "bottom"]}>
        {header}
        <View className="flex-1 items-center justify-center px-6">
          <FormMessage onPress={() => refetch()}>Couldn&rsquo;t load your status. Tap to retry.</FormMessage>
        </View>
      </Screen>
    );
  }

  const status = data?.verificationStatus ?? "pending_documents";

  // TrainingModule works out the current module from GET /partner/training/status itself.
  const toTraining = () => navigation.navigate("OnboardingTraining");

  if (status === "approved") {
    return (
      <Screen edges={["top", "bottom"]}>
        <Approved onContinue={toTraining} />
      </Screen>
    );
  }

  const copy = COPY[status] ?? COPY.pending_documents;
  const notes = (status === "rejected" || status === "resubmission_required") && data?.verificationNotes;
  const toDocuments = () => navigation.navigate("OnboardingDocuments");
  const toSupport = () => navigation.navigate("ProfileHelpSupport");

  let actions;
  if (status === "pending_documents") {
    actions = <Button onPress={toDocuments}>Upload documents</Button>;
  } else if (status === "resubmission_required") {
    actions = (
      <>
        <Button onPress={toDocuments}>Fix documents</Button>
        <Button variant="secondary" onPress={toSupport}>Contact support</Button>
      </>
    );
  } else if (status === "rejected") {
    actions = <Button onPress={toSupport}>Contact support</Button>;
  } else {
    actions = (
      <>
        <Button variant="secondary" onPress={toSupport}>Contact support</Button>
        <Button variant="ghost" size="sm" onPress={toDocuments}>View uploaded documents</Button>
      </>
    );
  }

  return (
    <Screen edges={["top", "bottom"]}>
      {header}
      <ScrollView className="flex-1" contentContainerClassName="items-center gap-6 px-6 pb-6 pt-[18px]" showsVerticalScrollIndicator={false}>
        <StatusMark status={status} />

        {/* Figma A7: 6 px title → body, 30 px body → timeline. */}
        <View className="mb-1.5 items-center gap-1.5">
          <Text className="text-center font-jakarta-bold text-[24px] leading-[31px] tracking-[-0.24px] text-foreground">{copy.title}</Text>
          <Text className="px-4 text-center text-label text-ink-2">{copy.body}</Text>
        </View>

        {notes ? (
          <View className="w-full gap-1.5 rounded-card bg-destructive-tint p-4">
            <Text className="font-jakarta-bold text-label text-destructive-strong">Notes from the review</Text>
            <Text className="text-label text-destructive-strong">{notes}</Text>
          </View>
        ) : null}

        <Card className="w-full p-5">
          <Timeline steps={timelineFor(status)} />
        </Card>
      </ScrollView>

      <View className="gap-2 px-6 pb-4 pt-3">
        {actions}
        {/* Home works before approval too (no orders yet), so a rider waiting on review isn't stuck here. */}
        <Button variant="ghost" size="sm" onPress={() => goToTab("HomeOffline")}>
          Go to home
        </Button>
      </View>
    </Screen>
  );
}
