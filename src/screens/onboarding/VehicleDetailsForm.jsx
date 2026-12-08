import { useEffect, useState, useRef } from "react";
import { View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bike, Building2, FileText, Hash, Leaf, Package, ShieldCheck, Zap } from "lucide-react-native";

import Button from "@/components/ui/Button";
import DatePickerField, { toDateOnlyString } from "@/components/ui/DatePickerField";
import Field, { FormMessage } from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import Text from "@/components/ui/Text";
import { toast } from "@/components/ui/Toast";
import OnboardingLayout, { PageTitle } from "@/components/partner/OnboardingLayout";
import OptionCard from "@/components/partner/OptionCard";
import StepHeader from "@/components/partner/StepHeader";
import client from "@/api/client";
import { VEHICLE_TYPES } from "@/mocks/fixtures";

// How each vehicle type is shown (values and labels come from VEHICLE_TYPES).
const VEHICLE_LOOK = {
  "2_wheeler": { icon: Bike, subtitle: "Petrol" },
  ev_2_wheeler: { icon: Zap, subtitle: "Electric" },
  non_rto_2_wheeler: { icon: Bike, subtitle: "Low-speed, no RC" }, // prototype: bike icon on the 3rd card
};

// Veg / Non-veg fleet, asked once at onboarding. Veg riders carry a dedicated bag and get the orders
// where a customer asked for a veg-only rider; Non-veg ('standard' on the server) deliver everything.
const FLEET_OPTIONS = [
  { value: "veg", icon: Leaf, tone: "success", title: "Veg-only fleet", subtitle: "Veg orders only, carried in a dedicated veg bag" },
  { value: "standard", icon: Package, tone: "muted", title: "All orders", subtitle: "Veg and non-veg deliveries" },
];

// The minimum the review needs: what the vehicle is and its registration. A non-RTO EV (low-speed
// scooter) has no registration, so for it only the model is asked for. The server refuses a
// submission without these too (onboarding.controller.js submitForReview).
function validateVehicle({ type, model, number }) {
  if (model.trim().length < 2) return "Enter your vehicle model.";
  if (type !== "non_rto_2_wheeler" && number.replace(/[\s-]/g, "").length < 6) {
    return "Enter your vehicle registration number.";
  }
  return null;
}

export default function VehicleDetailsForm() {
  const navigation = useNavigation();
  const { params } = useRoute();
  // Reused as a post-approval edit form from Profile > Vehicle Details' "Request changes" — see
  // PersonalInformation.jsx's identical fromProfile handling for why.
  const fromProfile = params?.fromProfile === true;
  const queryClient = useQueryClient();
  const { data: profile, isError: profileError, refetch: refetchProfile } = useQuery({
    queryKey: ["partner", "profile"],
    queryFn: () => client.get("/partner/profile"),
  });
  const vehicle = profile?.partner?.vehicle;
  // The fleet is only asked during onboarding; after approval it changes through a fleet change
  // request (Profile), so the post-approval edit form doesn't show it.
  const askFleet = !fromProfile && profile?.partner?.verificationStatus !== "approved";

  const [type, setType] = useState(VEHICLE_TYPES[0].value);
  const [model, setModel] = useState("");
  // Named `number` (not `registrationNumber`) to match server/models/DeliveryPartner.js's
  // vehicle.number field exactly.
  const [number, setNumber] = useState("");
  const [rcNumber, setRcNumber] = useState("");
  const [insuranceProvider, setInsuranceProvider] = useState("");
  // Named `insuranceNumber` (not `insurancePolicyNumber`) to match the backend field.
  const [insuranceNumber, setInsuranceNumber] = useState("");
  const [insuranceValidTill, setInsuranceValidTill] = useState(null);
  // null until the rider picks one — there is no default, they must choose.
  const [fleetType, setFleetType] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // Bounds for the insurance-validity picker — generous on both sides (some records predate this
  // picker and may already show an expired policy; others may be freshly renewed for years out),
  // but still finite so the calendar can't be driven into the same "January 112233" kind of
  // nonsense DatePickerField.jsx guards against for out-of-range values.
  const today = new Date();
  const tenYearsAgo = new Date(today.getFullYear() - 10, today.getMonth(), today.getDate());
  const twentyYearsAhead = new Date(today.getFullYear() + 20, today.getMonth(), today.getDate());

  // Filled from the profile once — re-filling on every refetch overwrote what the rider had typed.
  const seededRef = useRef(false);
  useEffect(() => {
    if (!profile?.partner || seededRef.current) return;
    seededRef.current = true;
    // A choice made earlier (coming back to this step) is shown again; never one nobody made.
    if (profile.partner.fleetTypeChosenAt) setFleetType(profile.partner.fleetType ?? null);
    if (!vehicle) return;
    setType(vehicle.type ?? VEHICLE_TYPES[0].value);
    setModel(vehicle.model ?? "");
    setNumber(vehicle.number ?? "");
    setRcNumber(vehicle.rcNumber ?? "");
    setInsuranceProvider(vehicle.insuranceProvider ?? "");
    setInsuranceNumber(vehicle.insuranceNumber ?? "");
    setInsuranceValidTill(vehicle.insuranceValidTill ? new Date(vehicle.insuranceValidTill) : null);
  }, [profile, vehicle]);

  async function handleSubmit() {
    // See PersonalInformation.jsx's identical guard — a failed hydrate would leave every field
    // blank while the partner's real saved vehicle data is untouched server-side; submitting
    // anyway would overwrite it with empty strings.
    if (profileError) return;
    const validationError =
      askFleet && !fleetType ? "Choose Veg or Non-veg." : validateVehicle({ type, model, number });
    if (validationError) {
      setError(validationError);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await client.patch("/partner/onboarding/vehicle", {
        vehicle: {
          model,
          number,
          type,
          rcNumber,
          insuranceProvider,
          insuranceNumber,
          insuranceValidTill: toDateOnlyString(insuranceValidTill),
        },
        ...(askFleet ? { fleetType } : {}),
      });
      // See PersonalInformation.jsx's identical fix — without this, Profile's VehicleDetails
      // screen (same query key) would keep showing pre-edit values for up to staleTime.
      queryClient.invalidateQueries({ queryKey: ["partner", "profile"] });
      if (fromProfile) {
        toast("Changes saved");
        navigation.goBack();
      } else {
        navigation.navigate("OnboardingBankDetails");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const noRegistration = type === "non_rto_2_wheeler";

  return (
    <OnboardingLayout
      footer={
        <>
          {error ? <FormMessage>{error}</FormMessage> : null}
          <Button disabled={profileError} loading={submitting} onPress={handleSubmit}>
            {fromProfile ? "Save changes" : "Continue"}
          </Button>
        </>
      }
    >
      {!fromProfile && <StepHeader step={3} total={4} label="Your vehicle" />}
      <PageTitle
        title={fromProfile ? "Vehicle details" : "How will you deliver?"}
        subtitle={fromProfile ? undefined : "You can change this later from Profile."}
      />

      {profileError && (
        <FormMessage onPress={() => refetchProfile()}>
          Couldn&rsquo;t load your current details. Tap to retry before editing.
        </FormMessage>
      )}

      <View className="flex-row items-stretch gap-[10px]" accessibilityRole="radiogroup" accessibilityLabel="Vehicle type">
        {VEHICLE_TYPES.map((option) => (
          <OptionCard
            key={option.value}
            layout="tile"
            selected={type === option.value}
            onPress={() => setType(option.value)}
            icon={VEHICLE_LOOK[option.value]?.icon ?? Bike}
            title={option.label}
            subtitle={VEHICLE_LOOK[option.value]?.subtitle}
          />
        ))}
      </View>

      {askFleet && (
        <Field label="Fleet preference">
          <View className="gap-2" accessibilityRole="radiogroup" accessibilityLabel="Fleet preference">
            {FLEET_OPTIONS.map((option) => (
              <OptionCard
                key={option.value}
                selected={fleetType === option.value}
                onPress={() => setFleetType(option.value)}
                icon={option.icon}
                tone={option.tone}
                title={option.title}
                subtitle={option.subtitle}
              />
            ))}
          </View>
        </Field>
      )}

      <Field label="Vehicle model">
        <Input icon={Bike} value={model} onChangeText={setModel} placeholder="e.g. Honda Activa 6G" />
      </Field>

      <Field label={noRegistration ? "Registration number (if any)" : "Registration number"}>
        <Input icon={Hash} value={number} onChangeText={setNumber} autoCapitalize="characters" placeholder="KA 01 AB 1234" />
      </Field>

      <Field label="RC number">
        <Input icon={FileText} value={rcNumber} onChangeText={setRcNumber} autoCapitalize="characters" />
      </Field>

      <Field label="Insurance provider">
        <Input icon={Building2} value={insuranceProvider} onChangeText={setInsuranceProvider} />
      </Field>

      <Field label="Insurance policy number">
        <Input icon={ShieldCheck} value={insuranceNumber} onChangeText={setInsuranceNumber} autoCapitalize="characters" />
      </Field>

      <Field label="Insurance valid till">
        <DatePickerField
          value={insuranceValidTill}
          onChange={setInsuranceValidTill}
          placeholder="Select insurance validity date"
          minimumDate={tenYearsAgo}
          maximumDate={twentyYearsAhead}
        />
      </Field>

      <Text className="font-jakarta-medium text-caption text-ink-2">
        Make sure your RC and insurance are valid: we&rsquo;ll check these against your uploaded documents.
      </Text>
    </OnboardingLayout>
  );
}
