import { useEffect, useState, useRef } from "react";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AtSign, Building2, Hash, Landmark, MapPin, User } from "lucide-react-native";

import Button from "@/components/ui/Button";
import Field, { FormMessage } from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import Text from "@/components/ui/Text";
import { toast } from "@/components/ui/Toast";
import OnboardingLayout, { PageTitle } from "@/components/partner/OnboardingLayout";
import StepHeader from "@/components/partner/StepHeader";
import client from "@/api/client";
import { ACCOUNT_TYPES } from "@/mocks/fixtures";
import { useOnboarding } from "@/context/OnboardingContext";

const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI_RE = /^[\w.-]{2,}@[a-zA-Z]{2,}$/;

// The message to show, or null when the form can be sent. Payouts go to these details, so a typo
// here means a failed or misdirected payment.
function validateBank({ accountHolderName, accountNumber, ifsc, upiId }) {
  if (accountHolderName.trim().length < 2) return "Enter the account holder's name.";
  if (!/^\d{9,18}$/.test(accountNumber.replace(/\s/g, ""))) return "Account number must be 9 to 18 digits.";
  if (!IFSC_RE.test(ifsc.trim().toUpperCase())) return "Enter a valid IFSC code (e.g. SBIN0001234).";
  if (upiId.trim() && !UPI_RE.test(upiId.trim())) return "Enter a valid UPI ID (e.g. name@bank), or leave it blank.";
  return null;
}

export default function BankPaymentDetails() {
  const navigation = useNavigation();
  const { params } = useRoute();
  // Reused as a post-approval edit form from Profile > Documents Uploaded's "Bank details" row —
  // see PersonalInformation.jsx's identical fromProfile handling for why.
  const fromProfile = params?.fromProfile === true;
  const { refreshOnboardingStatus } = useOnboarding();
  const queryClient = useQueryClient();
  const { data: profile, isError: profileError, refetch: refetchProfile } = useQuery({
    queryKey: ["partner", "profile"],
    queryFn: () => client.get("/partner/profile"),
  });
  const bankDetails = profile?.partner?.bankDetails;

  const [bankName, setBankName] = useState("");
  const [accountHolderName, setAccountHolderName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountType, setAccountType] = useState(ACCOUNT_TYPES[0].value);
  const [ifsc, setIfsc] = useState("");
  const [branchName, setBranchName] = useState("");
  const [upiId, setUpiId] = useState("");
  // No `paymentPreference` field — the backend's bankDetails schema doesn't have one (nor any
  // upiId-as-primary-method concept beyond upiId already being a plain field above). Inventing
  // one here would just be silently discarded on submit.
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // Filled from the profile once — re-filling on every refetch overwrote what the rider had typed.
  const seededRef = useRef(false);
  useEffect(() => {
    if (!bankDetails || seededRef.current) return;
    seededRef.current = true;
    setBankName(bankDetails.bankName ?? "");
    setAccountHolderName(bankDetails.accountHolderName ?? "");
    setAccountNumber(bankDetails.accountNumber ?? "");
    setAccountType(bankDetails.accountType ?? ACCOUNT_TYPES[0].value);
    setIfsc(bankDetails.ifscCode ?? "");
    setBranchName(bankDetails.branchName ?? "");
    setUpiId(bankDetails.upiId ?? "");
  }, [bankDetails]);

  async function handleSubmit() {
    // See PersonalInformation.jsx's identical guard — a failed hydrate would leave every field
    // blank while the partner's real saved bank details are untouched server-side; submitting
    // anyway would overwrite them with empty strings before submit-for-review even runs.
    if (profileError) return;
    const validationError = validateBank({ accountHolderName, accountNumber, ifsc, upiId });
    if (validationError) {
      setError(validationError);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await client.patch("/partner/onboarding/bank", {
        bankDetails: {
          bankName,
          accountHolderName: accountHolderName.trim(),
          accountNumber: accountNumber.replace(/\s/g, ""),
          accountType,
          ifscCode: ifsc.trim().toUpperCase(),
          branchName,
          upiId: upiId.trim() || undefined,
        },
      });

      if (fromProfile) {
        // Standalone edit, same as PersonalInformation.jsx/VehicleDetailsForm.jsx's fromProfile
        // handling — a re-review resubmit here would incorrectly bounce an already-approved
        // partner into OnboardingStatus's under-review screen.
        queryClient.invalidateQueries({ queryKey: ["partner", "profile"] });
        toast("Changes saved");
        navigation.goBack();
        return;
      }

      // Submit-for-review happens here, not on DocumentUploadHub.jsx — the actual onboarding
      // stack order is Personal -> Documents -> Vehicle -> Bank, so bank details (the last field
      // the backend's completeness check requires) aren't set until this screen. Calling submit
      // right after Documents would always 400 with INCOMPLETE_ONBOARDING.
      try {
        await client.post("/partner/onboarding/submit");
      } catch (submitErr) {
        // Already under review / already approved just means there's nothing left to submit —
        // treat as success and move on rather than blocking the partner here.
        if (submitErr.code !== "ALREADY_UNDER_REVIEW" && submitErr.code !== "ALREADY_APPROVED") {
          throw submitErr;
        }
      }

      // Without this, VerificationStatus.jsx's first render would show the pre-submit cached
      // status (App.js's QueryClient sets a 60s default staleTime, so a fresh mount otherwise
      // serves stale "pending_documents" data for up to a minute instead of the just-submitted
      // "under_review" state) — confirmed live before adding this.
      refreshOnboardingStatus();
      navigation.navigate("OnboardingStatus");
    } catch (err) {
      if (err.code === "INCOMPLETE_ONBOARDING") {
        const missing = err.details?.missing ?? [];
        setError(
          missing.length > 0
            ? `Please complete: ${missing.join(", ")}`
            : "Please complete all onboarding steps before submitting.",
        );
      } else {
        setError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <OnboardingLayout
      footer={
        <>
          {error ? <FormMessage>{error}</FormMessage> : null}
          <Button disabled={profileError} loading={submitting} onPress={handleSubmit}>
            {fromProfile ? "Save changes" : "Submit for verification"}
          </Button>
        </>
      }
    >
      {!fromProfile && <StepHeader step={4} total={4} label="Payouts" />}
      <PageTitle
        title={fromProfile ? "Bank details" : "Where should we pay you?"}
        subtitle="Your earnings are paid out to this bank account."
      />

      {profileError && (
        <FormMessage onPress={() => refetchProfile()}>
          Couldn&rsquo;t load your current details. Tap to retry before editing.
        </FormMessage>
      )}

      <Field label="Account holder name">
        <Input icon={User} value={accountHolderName} onChangeText={setAccountHolderName} autoComplete="name" />
      </Field>

      <Field label="Bank name">
        <Input icon={Landmark} value={bankName} onChangeText={setBankName} />
      </Field>

      <Field label="Account number">
        <Input icon={Hash} value={accountNumber} onChangeText={setAccountNumber} keyboardType="number-pad" maxLength={20} />
      </Field>

      <Field label="Account type">
        <SegmentedTabs options={ACCOUNT_TYPES} value={accountType} onChange={setAccountType} accessibilityLabel="Account type" />
      </Field>

      <Field label="IFSC code">
        <Input icon={Building2} value={ifsc} onChangeText={setIfsc} autoCapitalize="characters" maxLength={11} placeholder="SBIN0001234" />
      </Field>

      <Field label="Branch name">
        <Input icon={MapPin} value={branchName} onChangeText={setBranchName} />
      </Field>

      <Field label="UPI ID (optional)">
        <Input icon={AtSign} value={upiId} onChangeText={setUpiId} autoCapitalize="none" placeholder="name@bank" />
      </Field>

      {!fromProfile && (
        <Text className="font-jakarta-medium text-caption text-ink-2">
          Submitting sends your application for review. You can still update details later from Profile.
        </Text>
      )}
    </OnboardingLayout>
  );
}
