import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { AccessibilityInfo, Platform, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, Info } from "lucide-react-native";

import { animateTo, jumpTo, useReducedMotion } from "@/motion";
import { palette, shadows } from "@/theme/tokens";
import Text from "./Text";

// Toast (prototype `.toast`; rules §4.3).
//
//   import { toast } from "@/components/ui/Toast";
//   toast("Aadhaar uploaded");
//   toast("No active orders. Go online to get one.", "warn");
//
// - One at a time: a new toast replaces the one on screen and restarts its 2.6 s.
// - Drops in from the top (prototype curve, 450 ms), leaves in 200 ms. Reduced motion: 150 ms fade.
// - Announced to screen readers (live region on Android, announcement on iOS).
// - Never takes touches: whatever is under it stays tappable.
//
// `toast()` works from anywhere, including socket handlers outside React. A <ToastHost /> is
// mounted once in App.js; Sheet mounts another inside its Modal so a toast shown while a sheet is
// open isn't hidden behind it. Only the most recently mounted host draws the toast.

const VISIBLE_MS = 2600;

let current = null; // { id, message, kind }
let seq = 0;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

/** Shows a toast. kind: "ok" (green tick) or "warn" (amber info). */
export function toast(message, kind = "ok") {
  current = { id: ++seq, message: String(message), kind };
  emit();
}

/** Hides the toast now (the camera does this when it opens). */
export function hideToast() {
  if (!current) return;
  current = null;
  emit();
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const getCurrent = () => current;

// Hosts in mount order; only the last one renders.
let hosts = [];
const hostListeners = new Set();
function useIsTopHost(id) {
  useEffect(() => {
    hosts = [...hosts, id];
    hostListeners.forEach((l) => l());
    return () => {
      hosts = hosts.filter((h) => h !== id);
      hostListeners.forEach((l) => l());
    };
  }, [id]);
  return useSyncExternalStore(
    (l) => {
      hostListeners.add(l);
      return () => hostListeners.delete(l);
    },
    () => hosts[hosts.length - 1] === id,
  );
}

export function ToastHost() {
  const id = useId();
  const isTop = useIsTopHost(id);
  const item = useSyncExternalStore(subscribe, getCurrent, getCurrent);
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();

  // What's drawn lags `item` so the toast can animate out with its text still showing.
  const [shown, setShown] = useState(null);
  const [height, setHeight] = useState(64);
  const progress = useSharedValue(0); // 0 = hidden above the screen, 1 = in place
  const hideTimer = useRef(null);

  useEffect(() => {
    clearTimeout(hideTimer.current);
    if (!item) {
      progress.value = animateTo(0, "toastOut");
      return undefined;
    }
    setShown(item);
    // A toast replacing one already on screen just swaps its text; a fresh one drops in.
    if (progress.value < 0.5) {
      progress.value = jumpTo(0);
      progress.value = animateTo(1, "toast");
    }
    if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(item.message);
    hideTimer.current = setTimeout(() => {
      if (current?.id === item.id) hideToast();
    }, VISIBLE_MS);
    return () => clearTimeout(hideTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item]);

  const style = useAnimatedStyle(() => {
    if (reduced) return { opacity: Math.min(1, progress.value), transform: [] };
    // Prototype: translateY(calc(-100% - 80px)) when hidden.
    return { opacity: 1, transform: [{ translateY: (1 - progress.value) * -(height + 80) }] };
  });

  if (!isTop || !shown) return null;

  const warn = shown.kind === "warn";
  const Icon = warn ? Info : Check;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 90 }]}>
      <Animated.View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        className="absolute left-6 right-6 flex-row items-center gap-[10px] rounded-card bg-foreground px-[14px] py-3"
        style={[shadows.toast, { top: insets.top + 8 }, style]}
      >
        <View
          className={warn ? "bg-warning" : "bg-success"}
          style={{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" }}
        >
          <Icon size={16} color={palette.white} strokeWidth={2.4} />
        </View>
        <Text className="flex-1 font-jakarta-semibold text-label text-white">{shown.message}</Text>
      </Animated.View>
    </View>
  );
}
