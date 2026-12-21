import { useEffect, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { StatusBar } from "expo-status-bar";
import { Heart } from "lucide-react-native";

import Text from "@/components/ui/Text";
import LogoMark from "@/components/partner/LogoMark";
import { usePartnerAuth } from "@/context/PartnerAuthContext";
import { animateTo, animateToAfter, enter, useReducedMotion } from "@/motion";
import { palette, shadows } from "@/theme/tokens";

// Launch splash (prototype `#s-splash`; spec Flow 1 "Splash: logo animates in, moves on by
// itself after 2.3 s, with a fade. No tap needed").
//
// An overlay above the navigator rather than a route, so the session restore runs underneath it
// and the first screen (Phone, or Home for a returning rider) is already there when it fades.
// Three rings grow out from behind the logo, the logo pops in, the name and tagline rise.
//
// Held for 2.3 s (spec) — and never before the session restore has finished. A signed-in rider
// reopening the app gets a shorter hold (1.4 s, enough for the logo pop): the spec's timing is
// for the first-run flow, and a rider between orders shouldn't wait 2.3 s on every launch.
// Reduced motion: no rings, pop or rise; everything fades in (150 ms) and the hold is 1 s.

const HOLD_MS = 2300;
const HOLD_SIGNED_IN_MS = 1400;
const HOLD_REDUCED_MS = 1000;

// The prototype's three rings (620 / 440 / 280 px), the biggest starting last.
const RINGS = [
  { size: 620, delay: 250 },
  { size: 440, delay: 150 },
  { size: 280, delay: 50 },
];

function Ring({ size, delay, cy }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = animateToAfter(delay, 1, "splashRing");
  }, [delay, p]);
  const style = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ scale: 0.4 + 0.6 * p.value }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      className="absolute self-center rounded-full bg-onbrand-ring"
      style={[{ width: size, height: size, top: cy - size / 2 }, style]}
    />
  );
}

export default function Splash({ onDone }) {
  const reduced = useReducedMotion();
  const { hydrated, isAuthenticated } = usePartnerAuth();
  const { height } = useWindowDimensions();
  const [startedAt] = useState(() => Date.now());
  const [leaving, setLeaving] = useState(false);
  const opacity = useSharedValue(1);

  // The prototype centres the logo 380 px down an 844 px screen.
  const cy = Math.round(height * 0.45);

  // The hold is decided once the session restore is done (only then is it known whether the
  // rider is signed in), counted from launch.
  useEffect(() => {
    if (!hydrated) return;
    const hold = reduced ? HOLD_REDUCED_MS : isAuthenticated ? HOLD_SIGNED_IN_MS : HOLD_MS;
    const id = setTimeout(() => setLeaving(true), Math.max(0, hold - (Date.now() - startedAt)));
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  useEffect(() => {
    if (!leaving) return;
    opacity.value = animateTo(0, "fade", (finished) => {
      "worklet";
      if (finished) scheduleOnRN(onDone);
    });
  }, [leaving, opacity, onDone]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, fadeStyle]}
      className="overflow-hidden bg-primary"
      accessible
      accessibilityLabel="Yulo Delivery Partner"
    >
      <StatusBar style="light" />
      {!reduced && RINGS.map((r) => <Ring key={r.size} size={r.size} delay={r.delay} cy={cy} />)}

      <Animated.View
        entering={enter.pop()}
        className="absolute size-24 items-center justify-center self-center rounded-[28px] bg-white"
        style={[{ top: cy - 48 }, shadows.logo]}
      >
        <LogoMark width={72} />
      </Animated.View>

      <Animated.View entering={enter.rise({ delay: 350 })} className="absolute left-0 right-0 items-center" style={{ top: cy + 72 }}>
        <Text className="font-jakarta-extrabold text-[36px] leading-[44px] tracking-[-1.08px] text-white">Yulo</Text>
        <Text className="font-jakarta-medium text-body text-onbrand-muted">Delivery Partner</Text>
      </Animated.View>

      <Animated.View entering={enter.rise({ delay: 600 })} className="absolute bottom-[40px] left-0 right-0 items-center px-6">
        <Text className="text-center text-label text-onbrand-muted">Deliver more. Earn more. On your schedule.</Text>
        <View className="my-2.5 h-px w-8 bg-white/35" />
        <View className="flex-row items-center">
          <Text className="font-jakarta-medium text-caption text-onbrand-muted">Made with love </Text>
          <Heart size={12} color={palette.white} fill={palette.white} />
          <Text className="font-jakarta-medium text-caption text-onbrand-muted"> in </Text>
          <Text className="font-jakarta-bold text-caption text-white">Hazaribag</Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
}
