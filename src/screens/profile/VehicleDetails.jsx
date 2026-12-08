import { ScrollView } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";

import Button from "@/components/ui/Button";
import Screen from "@/components/ui/Screen";
import Text from "@/components/ui/Text";
import AppBar from "@/components/partner/AppBar";
import InfoList from "@/components/partner/InfoList";
import { formatDate } from "@/lib/format";
import client from "@/api/client";
import { VEHICLE_TYPES } from "@/mocks/fixtures";

// Vehicle details, read-only, from GET /partner/profile. "Request changes" opens the onboarding
// vehicle form in edit mode (fromProfile returns here).
export default function VehicleDetails() {
  const navigation = useNavigation();
  const { data } = useQuery({ queryKey: ["partner", "profile"], queryFn: () => client.get("/partner/profile") });
  const vehicle = data?.partner?.vehicle;

  return (
    <Screen edges={["top", "bottom"]}>
      <AppBar title="Vehicle details" onBack />
      <ScrollView contentContainerClassName="gap-4 px-6 pb-6 pt-2" showsVerticalScrollIndicator={false}>
        <InfoList
          rows={[
            { label: "Vehicle type", value: VEHICLE_TYPES.find((t) => t.value === vehicle?.type)?.label },
            { label: "Vehicle model", value: vehicle?.model },
            { label: "Registration number", value: vehicle?.number },
            { label: "RC number", value: vehicle?.rcNumber },
            { label: "Insurance provider", value: vehicle?.insuranceProvider },
            { label: "Insurance policy number", value: vehicle?.insuranceNumber },
            { label: "Insurance valid till", value: vehicle?.insuranceValidTill ? formatDate(vehicle.insuranceValidTill) : null },
          ]}
        />

        <Button
          onPress={() =>
            navigation.navigate("Onboarding", { screen: "OnboardingVehicleDetails", params: { fromProfile: true } })
          }
        >
          Request changes
        </Button>

        <Text className="text-center font-jakarta-medium text-caption text-ink-2">
          Make sure your RC and insurance are valid — we'll verify these against your uploaded documents.
        </Text>
      </ScrollView>
    </Screen>
  );
}
