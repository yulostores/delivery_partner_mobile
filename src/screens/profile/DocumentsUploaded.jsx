import { ScrollView, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronRight, Clock, FileText, Landmark, X } from "lucide-react-native";

import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import IconTile from "@/components/ui/IconTile";
import Screen from "@/components/ui/Screen";
import Text from "@/components/ui/Text";
import AppBar from "@/components/partner/AppBar";
import client from "@/api/client";
import { cn } from "@/lib/utils";
import { DOCUMENT_TYPES } from "@/mocks/fixtures";
import { deadlineLine } from "@/lib/documentDeadline";
import { requiredDocumentSet } from "@/lib/documentRequirements";
import { goToTab } from "@/navigation/tabs";
import { palette } from "@/theme/tokens";

// Each KYC document with where its review stands (the admin's verified / rejected, or still
// pending), then bank details, which open their own edit form. Document changes go through
// "Request changes", which re-opens the onboarding upload hub in edit mode.
const REVIEW = {
  verified: { variant: "success", label: "Verified", tone: "success", Icon: Check },
  pending: { variant: "warning", label: "Under review", tone: "warning", Icon: Clock },
  rejected: { variant: "destructive", label: "Rejected", tone: "destructive", Icon: X },
  missing: { variant: "muted", label: "Not uploaded", tone: "muted", Icon: null },
  optional: { variant: "muted", label: "Optional", tone: "muted", Icon: null },
};
const chipColor = { success: palette.greenStrong, warning: palette.amberStrong, destructive: palette.redStrong };

export default function DocumentsUploaded() {
  const navigation = useNavigation();
  const { data } = useQuery({ queryKey: ["partner", "profile"], queryFn: () => client.get("/partner/profile") });
  const documents = data?.partner?.documents ?? [];
  const docOf = (type) => documents.find((d) => d.type === type);
  const statusOf = (type) => docOf(type)?.status ?? "missing";
  // This rider's required documents (default Aadhaar + selfie, or the admin's choice).
  const required = requiredDocumentSet(data?.requiredDocuments);
  const bankAdded = Boolean(data?.partner?.bankDetails?.accountNumber);

  // Passing `state` (not `screen`/`params`) starts the nested Onboarding stack clean at that one
  // screen, so leftover onboarding history from earlier in the session can't be jumped into.
  const openOnboarding = (name) =>
    navigation.navigate("Onboarding", { state: { routes: [{ name, params: { fromProfile: true } }] } });

  return (
    <Screen edges={["top", "bottom"]}>
      {/* Explicit target, not goBack(): the profile/documents deep link (linking.js) can open this
          with nothing beneath it. */}
      <AppBar title="Documents" onBack={() => goToTab("Profile")} />

      <ScrollView contentContainerClassName="gap-4 px-6 pb-6 pt-2" showsVerticalScrollIndicator={false}>
        <Card className="p-0">
          {DOCUMENT_TYPES.map((doc, i) => {
            const missingOptional = !required.has(doc.type) && statusOf(doc.type) === "missing";
            const look = missingOptional ? REVIEW.optional : REVIEW[statusOf(doc.type)] ?? REVIEW.pending;
            // The admin's reason, under a rejected document.
            const rejected = statusOf(doc.type) === "rejected";
            const reason = rejected
              ? [docOf(doc.type)?.rejectionReason, deadlineLine(docOf(doc.type)?.reuploadBy)].filter(Boolean).join(". ")
              : null;
            return (
              <View
                key={doc.type}
                accessible
                accessibilityLabel={`${doc.label}: ${look.label}${reason ? `. Reason: ${reason}` : ""}`}
                className={cn("min-h-[60px] flex-row items-center gap-3 px-4 py-2", i > 0 && "border-t border-border")}
              >
                <IconTile icon={FileText} tone={look.tone} size={36} />
                <View className="flex-1 gap-0.5">
                  <Text className="font-jakarta-semibold text-label text-foreground">{doc.label}</Text>
                  {reason ? <Text className="font-jakarta-medium text-caption text-destructive-strong">{reason}</Text> : null}
                </View>
                <Badge className="self-center"
                  variant={look.variant}
                  icon={look.Icon ? <look.Icon size={14} color={chipColor[look.tone]} strokeWidth={2.4} /> : undefined}
                >
                  {look.label}
                </Badge>
              </View>
            );
          })}
        </Card>

        <Card
          onPress={() => openOnboarding("OnboardingBankDetails")}
          accessibilityLabel={`Bank details, ${bankAdded ? "added" : "not added"}. Edit`}
          className="flex-row items-center gap-3 px-4 py-3"
        >
          <IconTile icon={Landmark} tone={bankAdded ? "success" : "muted"} size={36} />
          <Text className="flex-1 font-jakarta-semibold text-label text-foreground">Bank details</Text>
          <Badge className="self-center" variant={bankAdded ? "success" : "muted"}>{bankAdded ? "Added" : "Not added"}</Badge>
          <ChevronRight size={20} color={palette.ink3} strokeWidth={1.8} />
        </Card>

        <Button onPress={() => openOnboarding("OnboardingDocuments")}>Request changes</Button>
      </ScrollView>
    </Screen>
  );
}
