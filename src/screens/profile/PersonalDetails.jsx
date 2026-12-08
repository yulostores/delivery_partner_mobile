import { ScrollView } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";

import Button from "@/components/ui/Button";
import Screen from "@/components/ui/Screen";
import Text from "@/components/ui/Text";
import AppBar from "@/components/partner/AppBar";
import InfoList from "@/components/partner/InfoList";
import { formatDate, maskAadhaar } from "@/lib/format";
import client from "@/api/client";
import { usePartnerAuth } from "@/context/PartnerAuthContext";

const GENDER = { male: "Male", female: "Female", other: "Other" };

// Personal details, read-only, from GET /partner/profile. "Request changes" opens the same real
// onboarding form (edit mode, spec Flow 1); fromProfile makes it return here when saved.
export default function PersonalDetails() {
  const navigation = useNavigation();
  const { user } = usePartnerAuth();
  const { data } = useQuery({ queryKey: ["partner", "profile"], queryFn: () => client.get("/partner/profile") });
  const partner = data?.partner;

  return (
    <Screen edges={["top", "bottom"]}>
      <AppBar title="Personal details" onBack />
      <ScrollView contentContainerClassName="gap-4 px-6 pb-6 pt-2" showsVerticalScrollIndicator={false}>
        <InfoList
          rows={[
            { label: "Full name", value: partner?.fullName },
            { label: "Email", value: partner?.email },
            { label: "Mobile number", value: user?.phone ? `+91 ${user.phone}` : null },
            { label: "Emergency contact", value: partner?.emergencyPhone },
            { label: "Date of birth", value: formatDate(partner?.dateOfBirth) },
            { label: "Gender", value: GENDER[partner?.gender] },
            { label: "Aadhaar number", value: maskAadhaar(partner?.aadharNumber) },
            { label: "PAN number", value: partner?.panNumber },
          ]}
        />

        <Button
          onPress={() =>
            navigation.navigate("Onboarding", { screen: "OnboardingPersonalInfo", params: { fromProfile: true } })
          }
        >
          Request changes
        </Button>

        <Text className="text-center font-jakarta-medium text-caption text-ink-2">
          Your Aadhaar & PAN are used only for identity verification and background checks.
        </Text>
      </ScrollView>
    </Screen>
  );
}
