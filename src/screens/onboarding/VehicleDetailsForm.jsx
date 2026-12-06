import { useEffect, useState, useRef } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import Button from "@/components/ui/Button";
import DatePickerField, { toDateOnlyString } from "@/components/ui/DatePickerField";
import Input from "@/components/ui/Input";
import Screen from "@/components/ui/Screen";
import Text from "@/components/ui/Text";
import AppBar from "@/components/partner/AppBar";
import { cn } from "@/lib/utils";
import client from "@/api/client";
import { VEHICLE_TYPES } from "@/mocks/fixtures";

function Field({ label, children }) {
  return (
    <View className="gap-1.5">
      <Text className="text-xs font-jakarta-medium text-muted-foreground">{label}</Text>
      {children}
    </View>
  );
}

function SegmentedControl({ options, value, onChange }) {
  return (
    <View className="h-11 w-full flex-row gap-1 rounded-full bg-[#f5f5f5] p-1">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            className={cn(
              "h-9 flex-1 items-center justify-center rounded-full",
              selected && "bg-primary",
            )}
          >
            <Text
              className={cn(
                "text-xs",
                selected
                  ? "font-jakarta-semibold text-white"
                  : "font-jakarta-medium text-muted-foreground",
              )}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Veg / Non-veg fleet, asked once at onboarding. Veg riders carry a dedicated bag and get the orders
// where a customer asked for a veg-only rider; Non-veg ('standard' on the server) deliver everything.
const FLEET_OPTIONS = [
  { value: "veg", label: "Veg", hint: "Veg-Only Fleet — veg orders, carried in a dedicated veg bag" },
  { value: "standard", label: "Non-veg", hint: "Standard Fleet — all orders, veg and non-veg" },
];

function FleetChoice({ value, onChange }) {
  return (
    <View className="flex-row gap-3">
      {FLEET_OPTIONS.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            className={cn(
              "flex-1 gap-1 rounded-2xl border p-3",
              selected ? "border-2 border-primary bg-primary-tint" : "border-border bg-white",
            )}
          >
            <View className="flex-row items-center gap-2">
              <View
                className={cn(
                  "h-4 w-4 items-center justify-center rounded-full border-2",
                  selected ? "border-primary" : "border-muted-foreground",
                )}
              >
                {selected && <View className="h-2 w-2 rounded-full bg-primary" />}
              </View>
              <Text className="font-jakarta-semibold text-sm">{option.label}</Text>
            </View>
            <Text className="text-xs text-muted-foreground">{option.hint}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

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

  return (
    <Screen>
      <AppBar title="Vehicle details" />

      <ScrollView className="w-full px-6 pt-4" contentContainerClassName="gap-4 pb-6">
        {/* See PersonalInformation.jsx's identical fix — fromProfile is a standalone edit that
            goes straight back to Profile on save, not step 4 of anything. */}
        {!fromProfile && (
          <View className="gap-2">
            <Text className="font-jakarta-semibold text-[13px] text-muted-foreground">
              Step 3 of 4 · Vehicle details
            </Text>
            <View className="h-1.5 w-full overflow-hidden rounded-full bg-border">
              <View className="h-full rounded-full bg-primary" style={{ width: "75%" }} />
            </View>
          </View>
        )}

        {askFleet && (
          <Field label="Which orders will you deliver?">
            <FleetChoice value={fleetType} onChange={setFleetType} />
          </Field>
        )}

        <Field label="Vehicle type">
          <SegmentedControl options={VEHICLE_TYPES} value={type} onChange={setType} />
        </Field>

        <Field label="Vehicle model">
          <Input value={model} onChangeText={setModel} className="rounded-2xl" />
        </Field>

        <Field label="Vehicle registration number">
          <Input
            value={number}
            onChangeText={setNumber}
            autoCapitalize="characters"
            className="rounded-2xl"
          />
        </Field>

        <Field label="RC number">
          <Input
            value={rcNumber}
            onChangeText={setRcNumber}
            autoCapitalize="characters"
            className="rounded-2xl"
          />
        </Field>

        <Field label="Insurance provider">
          <Input value={insuranceProvider} onChangeText={setInsuranceProvider} className="rounded-2xl" />
        </Field>

        <Field label="Insurance policy number">
          <Input
            value={insuranceNumber}
            onChangeText={setInsuranceNumber}
            autoCapitalize="characters"
            className="rounded-2xl"
          />
        </Field>

        <Field label="Insurance validity">
          <DatePickerField
            value={insuranceValidTill}
            onChange={setInsuranceValidTill}
            placeholder="Select insurance validity date"
            minimumDate={tenYearsAgo}
            maximumDate={twentyYearsAhead}
          />
        </Field>

        {profileError && (
          <Text className="text-center text-sm text-destructive" onPress={() => refetchProfile()}>
            Couldn&rsquo;t load your current details — tap to retry before editing
          </Text>
        )}

        <View className="w-full pt-2">
          <Button disabled={submitting || profileError} onPress={handleSubmit}>
            {submitting ? "Saving…" : "Continue"}
          </Button>
        </View>

        {error && <Text className="text-center text-sm text-destructive">{error}</Text>}

        <Text className="text-center text-xs text-muted-foreground">
          Make sure your RC and insurance are valid — we&rsquo;ll verify these against your uploaded
          documents.
        </Text>
      </ScrollView>
    </Screen>
  );
}
