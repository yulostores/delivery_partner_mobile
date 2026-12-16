import { View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Camera, Check, CreditCard, FileText, IdCard, ShieldCheck } from "lucide-react-native";

import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { FormMessage } from "@/components/ui/Field";
import Text from "@/components/ui/Text";
import DocumentRow from "@/components/partner/DocumentRow";
import OnboardingLayout, { PageTitle } from "@/components/partner/OnboardingLayout";
import ProgressBar from "@/components/partner/ProgressBar";
import StepHeader from "@/components/partner/StepHeader";
import { useOnboarding } from "@/context/OnboardingContext";
import { deadlineLine } from "@/lib/documentDeadline";
import { DOCUMENT_TYPES } from "@/mocks/fixtures";
import { palette } from "@/theme/tokens";

// Prototype "docs": a progress card ("3 of 5 added" + chip + green meter) above one card listing
// every document with its status. Tapping a row opens the camera for it.

const DOC_LOOK = {
  aadhar_card: { icon: IdCard, hint: "Photo of the front side" },
  driving_license: { icon: CreditCard, hint: "Photo of the front side" },
  vehicle_rc: { icon: FileText, hint: "Registration certificate" },
  insurance_document: { icon: ShieldCheck, hint: "Policy page with your name" },
  profile_photo: { icon: Camera, hint: "Live photo, face clearly visible" },
};

export default function DocumentUploadHub() {
  const navigation = useNavigation();
  const { params } = useRoute();
  // Also the re-upload screen from Profile > Documents ("Request changes"). From there, Done
  // returns to Profile instead of pushing on into the vehicle step.
  const fromProfile = params?.fromProfile === true;
  const {
    documents,
    documentReview,
    uploadedCount,
    totalDocuments,
    isDocumentRequired,
    verificationStatus,
    onboardingStatusError,
    refreshOnboardingStatus,
  } = useOnboarding();

  // totalDocuments is never 0 in practice, but an admin could make every document optional.
  const allUploaded = uploadedCount >= totalDocuments;
  const left = totalDocuments - uploadedCount;

  // Each document's own review: verified, rejected (with the reason), or waiting for a check —
  // "Uploaded" while the rider is still filling in onboarding, "Under review" after that.
  function statusFor(type) {
    if (documents[type] !== "uploaded") return "pending";
    const review = documentReview[type]?.status;
    if (review === "verified" || review === "rejected") return review;
    return verificationStatus === "pending_documents" ? "uploaded" : "review";
  }

  // Explicit destination, not goBack(): this screen can carry leftover history from an earlier
  // onboarding pass in the same session, and goBack() would follow that instead of Profile.
  const toProfile = () => navigation.navigate("ProfileDocuments");

  return (
    <OnboardingLayout
      onBack={fromProfile ? toProfile : true}
      contentClassName="gap-4"
      footer={
        <Button disabled={!fromProfile && !allUploaded} onPress={fromProfile ? toProfile : () => navigation.navigate("OnboardingVehicleDetails")}>
          {fromProfile ? "Done" : "Continue"}
        </Button>
      }
    >
      {!fromProfile && <StepHeader step={2} total={4} label="Documents" />}
      <PageTitle
        title={fromProfile ? "Documents" : "Upload documents"}
        subtitle="Clear photos get approved faster. Verification takes up to 24 hours."
      />

      {onboardingStatusError && (
        <FormMessage onPress={() => refreshOnboardingStatus()}>
          Couldn&rsquo;t refresh document status. Tap to retry.
        </FormMessage>
      )}

      <Card className="gap-[10px]">
        <View className="flex-row items-center justify-between">
          <Text className="font-jakarta-semibold text-label text-foreground">
            {allUploaded
              ? totalDocuments === 1
                ? "Required document added"
                : `All ${totalDocuments} required documents added`
              : `${uploadedCount} of ${totalDocuments} required added`}
          </Text>
          <Badge
            className="self-center"
            variant={allUploaded ? "success" : "warning"}
            icon={allUploaded ? <Check size={14} color={palette.greenStrong} strokeWidth={2.4} /> : null}
          >{allUploaded ? "Ready" : `${left} left`}</Badge>
        </View>
        <ProgressBar
          tone="success"
          value={totalDocuments ? (uploadedCount / totalDocuments) * 100 : 100}
          accessibilityLabel="Documents added"
        />
      </Card>

      <Card className="overflow-hidden p-0">
        {DOCUMENT_TYPES.map(({ type, label }, i) => (
          <DocumentRow
            key={type}
            label={label}
            hint={isDocumentRequired(type) ? DOC_LOOK[type]?.hint : `Optional · ${DOC_LOOK[type]?.hint ?? ""}`}
            icon={DOC_LOOK[type]?.icon ?? FileText}
            selfie={type === "profile_photo"}
            status={statusFor(type)}
            reason={[documentReview[type]?.rejectionReason, deadlineLine(documentReview[type]?.reuploadBy)].filter(Boolean).join(". ")}
            last={i === DOCUMENT_TYPES.length - 1}
            onPress={() =>
              navigation.navigate(type === "profile_photo" ? "SelfieCapture" : "OnboardingDocumentCapture", {
                docType: type,
              })
            }
          />
        ))}
      </Card>
    </OnboardingLayout>
  );
}
