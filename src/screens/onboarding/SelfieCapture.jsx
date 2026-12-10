import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";

import { toast } from "@/components/ui/Toast";
import CaptureScreen from "@/components/partner/CaptureScreen";
import PhotoCapture from "@/components/partner/PhotoCapture";
import { useOnboarding } from "@/context/OnboardingContext";
import { PHOTO_QUALITY, uploadDocumentAsset, uploadedMessage } from "@/screens/onboarding/DocumentCapture";

// Figma "22 – Selfie Capture" only calls for a single guideline row (vs. the
// three shown on "21 – Document Capture") — see node 464:1547.
const GUIDELINES = ["Good lighting, avoid glare and shadows"];

export default function SelfieCapture() {
  const navigation = useNavigation();
  const { refreshOnboardingStatus } = useOnboarding();

  async function upload(asset) {
    const result = await uploadDocumentAsset("profile_photo", asset);
    refreshOnboardingStatus();
    toast(uploadedMessage("Selfie", result));
    navigation.goBack();
  }

  return (
    <CaptureScreen title="Your selfie">
      <PhotoCapture
        facing="front"
        frame={<View className="size-[220px] rounded-full border-2 border-dashed border-primary-border" />}
        hint="Align your face within the frame"
        guidelines={GUIDELINES}
        quality={PHOTO_QUALITY}
        subject="selfie"
        onUpload={upload}
      />
    </CaptureScreen>
  );
}
