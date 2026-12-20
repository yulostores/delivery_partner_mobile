import { useState } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Clock, Shield, Wallet } from "lucide-react-native";

import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Screen from "@/components/ui/Screen";
import { KeyboardAware, KeyboardScrollView } from "@/components/ui/KeyboardScroll";
import Text from "@/components/ui/Text";
import LogoMark from "@/components/partner/LogoMark";
import { FormMessage } from "@/components/ui/Field";
import { usePartnerAuth } from "@/context/PartnerAuthContext";
import { enter } from "@/motion";
import { palette } from "@/theme/tokens";

// Prototype "phone": orange hero with the pitch and perk chips, then the number field.
// The number is checked as it's typed (10 digits, starting 6–9) before "Get OTP" unlocks.

const PERKS = [
  { icon: Wallet, label: "Weekly payouts" },
  { icon: Clock, label: "Flexible hours" },
];

const formatPhone = (digits) => (digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits);

export default function PhoneEntry() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { requestOtp } = usePartnerAuth();
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const badStart = phone.length > 0 && !/^[6-9]/.test(phone);
  const isValid = phone.length === 10 && !badStart;

  // requestOtp hits a real endpoint (rate limiting, network failure, … are real outcomes); an
  // unhandled rejection would leave the button spinning forever.
  async function handleSubmit() {
    if (!isValid || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await requestOtp(phone);
      navigation.navigate("OnboardingOtp");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen edges={["bottom"]} statusBarStyle="light">
      <KeyboardAware>
        <KeyboardScrollView contentContainerClassName="pb-6" bounces={false}>
          {/* Hero */}
          <View
            className="overflow-hidden rounded-b-[32px] bg-primary px-6 pb-8"
            // Figma A2: the hero is 372 tall on a 44 pt status bar.
            style={{ paddingTop: insets.top + 20, minHeight: 372 - 44 + insets.top }}
          >
            <View className="absolute -top-[90px] left-[190px] size-[340px] rounded-full bg-onbrand-ring" />
            <View className="absolute -left-20 top-[250px] size-[200px] rounded-full bg-onbrand-ring" />

            <View className="flex-row items-center gap-[10px]">
              <View className="size-9 items-center justify-center rounded-[11px] bg-card">
                <LogoMark width={28} />
              </View>
              <Text className="font-jakarta-bold text-label text-white">Yulo Delivery</Text>
            </View>

            <Animated.View entering={enter.rise({ delay: 80 })} className="mt-[26px] gap-3">
              <Text accessibilityRole="header" className="font-jakarta-extrabold text-display text-white">
                Earn on your{"\n"}own schedule
              </Text>
              <Text className="text-label text-white">Deliver more. Earn more. On your schedule.</Text>
            </Animated.View>

            <Animated.View entering={enter.rise({ delay: 200 })} className="mt-5 flex-row flex-wrap gap-2">
              {PERKS.map(({ icon: Icon, label }) => (
                <View key={label} className="flex-row items-center gap-[5px] rounded-full bg-onbrand-chip px-[10px] py-[5px]">
                  <Icon size={14} color={palette.white} strokeWidth={1.8} />
                  <Text className="font-jakarta-semibold text-caption text-white">{label}</Text>
                </View>
              ))}
            </Animated.View>
          </View>

          {/* Number */}
          <View className="gap-5 px-6 pt-8">
            <View className="gap-1.5">
              <Text accessibilityRole="header" className="font-jakarta-semibold text-heading text-foreground">
                Enter your mobile number
              </Text>
              <Text className="text-label text-ink-2">We&rsquo;ll send a 6-digit code to verify it&rsquo;s you.</Text>
            </View>

            <Input
              className="h-[58px] gap-3 rounded-card"
              inputClassName="font-jakarta-semibold tracking-[0.48px]"
              invalid={badStart}
              left={
                <>
                  <View className="flex-row items-center gap-1.5">
                    <Text className="font-jakarta-medium text-body" accessibilityElementsHidden importantForAccessibility="no">
                      🇮🇳
                    </Text>
                    <Text className="font-jakarta-semibold text-body text-foreground">+91</Text>
                  </View>
                  <View className="h-[26px] w-px bg-border" />
                </>
              }
              value={formatPhone(phone)}
              onChangeText={(t) => {
                setError(null);
                setPhone(t.replace(/\D/g, "").slice(0, 10));
              }}
              keyboardType="number-pad"
              textContentType="telephoneNumber"
              autoComplete="tel"
              maxLength={11}
              placeholder="98765 43210"
              accessibilityLabel="Mobile number"
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
            />

            {badStart ? (
              <FormMessage>Indian mobile numbers start with 6, 7, 8 or 9</FormMessage>
            ) : error ? (
              <FormMessage>{error}</FormMessage>
            ) : (
              <View className="flex-row items-center gap-1.5">
                <Shield size={16} color={palette.green} strokeWidth={1.8} />
                <Text className="font-jakarta-medium text-caption text-ink-2">
                  Your number stays private with customers
                </Text>
              </View>
            )}
          </View>
        </KeyboardScrollView>

        <View className="gap-4 px-6 pb-4 pt-3">
          <Button disabled={!isValid} loading={submitting} onPress={handleSubmit}>
            Get OTP
          </Button>
          <Text className="text-center font-jakarta-medium text-caption text-ink-2">
            By continuing you agree to our{" "}
            <Text
              className="font-jakarta-bold text-caption text-primary-pressed underline"
              accessibilityRole="link"
              onPress={() => navigation.navigate("Terms")}
            >
              Terms &amp; Conditions
            </Text>
          </Text>
        </View>
      </KeyboardAware>
    </Screen>
  );
}
