import { useEffect, useState, useRef } from "react";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CreditCard, IdCard, Mail, Phone, PhoneCall, User } from "lucide-react-native";

import Button from "@/components/ui/Button";
import DatePickerField, { toDateOnlyString } from "@/components/ui/DatePickerField";
import Field, { FormMessage } from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import Text from "@/components/ui/Text";
import { toast } from "@/components/ui/Toast";
import OnboardingLayout, { PageTitle } from "@/components/partner/OnboardingLayout";
import StepHeader from "@/components/partner/StepHeader";
import client from "@/api/client";
import { usePartnerAuth } from "@/context/PartnerAuthContext";

const GENDERS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

// The message to show, or null when the form can be sent.
function validatePersonal({ fullName, email, emergencyPhone, aadharNumber, panNumber }) {
  if (fullName.trim().length < 2) return "Enter your full name.";
  if (email.trim() && !EMAIL_RE.test(email.trim())) return "Enter a valid email address, or leave it blank.";
  if (emergencyPhone.trim() && !/^\d{10}$/.test(emergencyPhone.trim())) return "Emergency contact must be a 10-digit mobile number.";
  if (aadharNumber.trim() && !/^\d{12}$/.test(aadharNumber.replace(/\s/g, ""))) return "Aadhaar number must be 12 digits.";
  if (panNumber.trim() && !PAN_RE.test(panNumber.trim().toUpperCase())) return "Enter a valid PAN (e.g. ABCDE1234F).";
  return null;
}

export default function PersonalInformation() {
  const navigation = useNavigation();
  const { params } = useRoute();
  // Reused as a post-approval edit form from Profile > Personal Details' "Request changes" —
  // backend Step 11's KYC-re-review design assumes editing here after approval, not just during
  // onboarding. When reached that way, return to Profile instead of advancing the onboarding
  // stack forward.
  const fromProfile = params?.fromProfile === true;
  const { user } = usePartnerAuth();
  const queryClient = useQueryClient();
  // Real, already-submitted data if any exists (a partner resuming onboarding after leaving
  // mid-flow) — hydrated below once it loads, rather than starting from a stranger's mock name.
  const { data: profile, isError: profileError, refetch: refetchProfile } = useQuery({
    queryKey: ["partner", "profile"],
    queryFn: () => client.get("/partner/profile"),
  });
  const partner = profile?.partner;

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [dob, setDob] = useState(null);
  const [gender, setGender] = useState("male");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [aadharNumber, setAadharNumber] = useState("");
  const [panNumber, setPanNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const today = new Date();
  const hundredYearsAgo = new Date(today.getFullYear() - 100, today.getMonth(), today.getDate());
  // Riders need a driving licence: 18 or older (the server refuses later dates too). Also where
  // the calendar opens, instead of on this month.
  const eighteenYearsAgo = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());

  // Filled from the profile once. Re-filling on every refetch (another screen mounting, a cache
  // invalidation) overwrote whatever the rider had typed so far.
  const seededRef = useRef(false);
  useEffect(() => {
    if (!partner || seededRef.current) return;
    seededRef.current = true;
    setFullName(partner.fullName ?? "");
    setEmail(partner.email ?? "");
    setDob(partner.dateOfBirth ? new Date(partner.dateOfBirth) : null);
    setGender(partner.gender ?? "male");
    setEmergencyPhone(partner.emergencyPhone ?? "");
    setAadharNumber(partner.aadharNumber ?? "");
    setPanNumber(partner.panNumber ?? "");
  }, [partner]);

  async function handleSubmit() {
    // If the hydrate fetch above failed, `partner` (and every field seeded from it) would be
    // blank while the partner's REAL saved data is untouched server-side — submitting anyway
    // would silently overwrite it with empty strings. Block rather than risk that.
    if (profileError) return;
    const validationError = validatePersonal({ fullName, email, emergencyPhone, aadharNumber, panNumber });
    if (validationError) {
      setError(validationError);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      // Blank optional fields are left out rather than sent as "": the server validates a sent
      // email as an email, so an empty one was refused and the rider couldn't get past this step.
      await client.patch("/partner/onboarding/personal", {
        fullName: fullName.trim(),
        email: email.trim() || undefined,
        dateOfBirth: toDateOnlyString(dob),
        gender,
        emergencyPhone: emergencyPhone.trim() || undefined,
        aadharNumber: aadharNumber.replace(/\s/g, "") || undefined,
        panNumber: panNumber.trim().toUpperCase() || undefined,
      });
      // Without this, Profile's PersonalDetails/Profile screens (which read this same query key)
      // would keep showing the pre-edit values for up to staleTime (60s) after returning —
      // confirmed live: the PATCH itself succeeds, but the UI doesn't reflect it.
      queryClient.invalidateQueries({ queryKey: ["partner", "profile"] });
      if (fromProfile) {
        toast("Changes saved");
        navigation.goBack();
      } else {
        navigation.navigate("OnboardingDocuments");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <OnboardingLayout
      onBack={navigation.canGoBack()}
      contentClassName="gap-4"
      footer={
        <>
          {error ? <FormMessage>{error}</FormMessage> : null}
          <Button disabled={profileError} loading={submitting} onPress={handleSubmit}>
            {fromProfile ? "Save changes" : "Continue"}
          </Button>
        </>
      }
    >
      {/* The step header only belongs to the onboarding run; from Profile this is a standalone edit. */}
      {!fromProfile && <StepHeader step={1} total={4} label="About you" />}
      <PageTitle
        title={fromProfile ? "Personal details" : "Tell us about you"}
        subtitle="Use the name on your Aadhaar so verification is quick."
      />

      {profileError && (
        <FormMessage onPress={() => refetchProfile()}>
          Couldn&rsquo;t load your current details. Tap to retry before editing.
        </FormMessage>
      )}

      <Field label="Full name">
        <Input icon={User} value={fullName} onChangeText={setFullName} autoComplete="name" textContentType="name" />
      </Field>

      <Field label="Date of birth">
        <DatePickerField
          value={dob}
          onChange={setDob}
          placeholder="Select date of birth"
          maximumDate={eighteenYearsAgo}
          minimumDate={hundredYearsAgo}
        />
      </Field>

      <Field label="Gender">
        <SegmentedTabs options={GENDERS} value={gender} onChange={setGender} accessibilityLabel="Gender" />
      </Field>

      <Field label="Email (optional)">
        <Input
          icon={Mail}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
      </Field>

      {/* Read-only: the OTP-verified login number. The personal-details endpoint doesn't change it. */}
      <Field label="Mobile number">
        <Input
          icon={Phone}
          value={user?.phone ? `+91 ${user.phone.length === 10 ? `${user.phone.slice(0, 5)} ${user.phone.slice(5)}` : user.phone}` : "—"}
          editable={false}
        />
      </Field>

      <Field label="Emergency contact (optional)">
        <Input
          icon={PhoneCall}
          value={emergencyPhone}
          onChangeText={setEmergencyPhone}
          keyboardType="phone-pad"
          maxLength={10}
          placeholder="10-digit mobile number"
        />
      </Field>

      <Field label="Aadhaar number">
        <Input icon={IdCard} value={aadharNumber} onChangeText={setAadharNumber} keyboardType="number-pad" maxLength={14} />
      </Field>

      <Field label="PAN number">
        <Input icon={CreditCard} value={panNumber} onChangeText={setPanNumber} autoCapitalize="characters" maxLength={10} />
      </Field>

      <Text className="font-jakarta-medium text-caption text-ink-2">
        Your Aadhaar &amp; PAN are used only for identity verification and background checks.
      </Text>
    </OnboardingLayout>
  );
}
