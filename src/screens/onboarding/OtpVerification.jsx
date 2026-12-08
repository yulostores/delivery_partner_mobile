import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Clock } from "lucide-react-native";

import Button from "@/components/ui/Button";
import Text from "@/components/ui/Text";
import { FormMessage } from "@/components/ui/Field";
import { toast } from "@/components/ui/Toast";
import OnboardingLayout, { PageTitle } from "@/components/partner/OnboardingLayout";
import Keypad from "@/components/partner/Keypad";
import OtpInput from "@/components/partner/OtpInput";
import { usePartnerAuth } from "@/context/PartnerAuthContext";
import useScreenTimers from "@/lib/useScreenTimers";
import { goToTab } from "@/navigation/tabs";
import { palette } from "@/theme/tokens";

// Prototype "otp": six code boxes, verifies as soon as the sixth digit is in. A wrong code shakes
// the boxes and clears them; the right one turns them green, then moves on after 750 ms.
// The prototype's drawn keypad sits at the bottom; the hidden code input keeps focus without the
// system keyboard, so SMS autofill still works.

const RESEND_SECONDS = 28;
const formatTimer = (s) => `00:${String(s).padStart(2, "0")}`;
const formatPhone = (p) => (p && p.length === 10 ? `${p.slice(0, 5)} ${p.slice(5)}` : p ?? "");

export default function OtpVerification() {
  const navigation = useNavigation();
  const timers = useScreenTimers();
  const { pendingPhone, verifyOtp, requestOtp, devOtp } = usePartnerAuth();
  const [otp, setOtp] = useState("");
  const [error, setError] = useState(null);
  const [errorCount, setErrorCount] = useState(0);
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const triedCode = useRef(null);

  useEffect(() => {
    if (secondsLeft <= 0 || verified) return undefined;
    const id = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [secondsLeft, verified]);

  // Verify as soon as all six digits are in (once per code, so a failed code isn't resent).
  useEffect(() => {
    if (otp.length === 6 && triedCode.current !== otp) handleVerify();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otp]);

  async function handleVerify() {
    if (otp.length !== 6 || verifying || verified) return;
    triedCode.current = otp;
    setVerifying(true);
    setError(null);
    try {
      const partner = await verifyOtp(otp);
      setVerified(true);
      timers.later(() => routeAfterLogin(partner), 750);
    } catch (err) {
      setError(err.message);
      setErrorCount((n) => n + 1);
      setOtp("");
      triedCode.current = null;
    } finally {
      setVerifying(false);
    }
  }

  // Routed on the real partner record: an approved partner logging back in goes Home, one who
  // has started onboarding sees their status, and a brand-new one starts at personal details.
  function routeAfterLogin(partner) {
    if (partner.verificationStatus === "approved") {
      goToTab("HomeOffline");
      const first = partner.fullName?.trim().split(/\s+/)[0];
      toast(first ? `Welcome back, ${first}` : "Welcome back");
    } else if (partner.fullName) {
      navigation.navigate("OnboardingStatus");
    } else {
      // Replaces this screen, so Back from personal details returns to the number, not the code.
      navigation.replace("OnboardingPersonalInfo");
    }
  }

  async function handleResend() {
    if (secondsLeft > 0) return;
    setError(null);
    try {
      await requestOtp(pendingPhone);
      toast(`New code sent to +91 ${formatPhone(pendingPhone)}`);
      setSecondsLeft(RESEND_SECONDS);
    } catch (err) {
      setError(err.message);
    }
  }

  function onKey(k) {
    if (verified || verifying) return;
    if (error) setError(null);
    setOtp((v) => (k === "back" ? v.slice(0, -1) : (v + k).slice(0, 6)));
  }

  let message;
  if (verified) message = <FormMessage tone="success">Number verified</FormMessage>;
  else if (error) message = <FormMessage>{error}</FormMessage>;
  else if (secondsLeft > 0) {
    message = (
      <View className="flex-row items-center gap-1.5" accessibilityLiveRegion="none">
        <Clock size={16} color={palette.ink2} strokeWidth={1.8} />
        <Text className="text-label text-ink-2">
          Didn&rsquo;t get it? Resend in <Text className="font-jakarta-bold text-label">{formatTimer(secondsLeft)}</Text>
        </Text>
      </View>
    );
  }
  const resend =
    !verified && secondsLeft <= 0 ? (
      <Pressable onPress={handleResend} accessibilityRole="button" hitSlop={10} className="self-start">
        <Text className="font-jakarta-bold text-label text-primary-pressed">Resend code</Text>
      </Pressable>
    ) : null;

  return (
    <OnboardingLayout scroll={false} contentClassName="gap-0" bottom={<Keypad onKey={onKey} disabled={verified} />}>
      <PageTitle title="Verify your number" />
      <Text className="mt-1.5 text-label text-ink-2">
        Code sent to +91 {formatPhone(pendingPhone)}
        {"  "}
        <Text
          className="font-jakarta-bold text-label text-primary-pressed"
          onPress={() => navigation.goBack()}
          accessibilityRole="link"
        >
          Edit
        </Text>
      </Text>

      <OtpInput
        className="mt-7"
        value={otp}
        onChange={(v) => {
          if (error) setError(null);
          setOtp(v);
        }}
        autoFocus
        systemKeyboard={false}
        status={verified ? "success" : error ? "error" : undefined}
        errorKey={errorCount}
        accessibilityLabel="6-digit code"
      />

      <View className="mt-6 gap-3">
        {message}
        {resend}
      </View>

      {/* DEV-ONLY: there is no SMS provider yet (server/services/otp.service.js), so the backend
          returns the code outside production and it can be tapped in here. Never shown against a
          production backend. */}
      {devOtp && !verified ? (
        <Pressable onPress={() => setOtp(devOtp)} accessibilityRole="button" className="mt-3 self-start">
          <Text className="font-jakarta-medium text-caption text-ink-2">Dev OTP: {devOtp} (tap to fill)</Text>
        </Pressable>
      ) : null}

      <Button
        className="mt-9"
        variant={verified ? "success" : "default"}
        disabled={otp.length !== 6 && !verified}
        loading={verifying}
        onPress={handleVerify}
      >
        {verified ? "Verified" : "Verify & continue"}
      </Button>
    </OnboardingLayout>
  );
}
