import { useEffect, useRef, useState } from "react";
import { Image, Linking, Modal, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Location from "expo-location";
import { ChevronRight, MapPin, X } from "lucide-react-native";

import Button from "@/components/ui/Button";
import Text from "@/components/ui/Text";
import { toast } from "@/components/ui/Toast";
import { animateTo, jumpTo, PressableScale, useReducedMotion } from "@/motion";
import { palette } from "@/theme/tokens";
import { PROOF, timeLabel } from "./PhotoProofCard";

// Full-screen proof camera (prototype `#cam`; spec "Photo capture"). Slides up over the screen in
// 420 ms (a 150 ms fade under reduced motion). Three modes:
//   - shoot:  live viewfinder with corner guides, an autofocus box, the time/place stamp, a tip
//             and the shutter. "Can't take a photo?" goes to the reasons.
//   - review: white flash (320 ms), then the frozen frame with a question; Retake / Use photo.
//   - cant:   the step's reasons. Picking one saves the skip. With camera permission denied the
//             camera opens straight here, with a link to Settings (spec, for engineering).
// Back closes it without saving. Native camera only: no gallery, an old photo proves nothing.
//
// The stamp is drawn over the viewfinder, not burnt into the image: nothing uploads the photo
// yet (src/api/photoProof.js), so there is no server copy for it to protect.
//
//   <ProofCamera kind="pick" open={open} onClose={…} onResult={(value) => setProof(id, "pick", value)} />

function Corner({ style }) {
  return <View pointerEvents="none" className="absolute size-7 border-white" style={style} />;
}

function FocusBox({ reduced }) {
  const s = useSharedValue(reduced ? 1 : 1.35);
  const o = useSharedValue(reduced ? 0.9 : 0);
  useEffect(() => {
    if (reduced) return;
    s.value = animateTo(1, "rise");
    o.value = withSequence(animateTo(1, "fade"), animateTo(0.55, "fade"));
  }, [reduced, s, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ scale: s.value }] }));
  return (
    <Animated.View
      pointerEvents="none"
      className="absolute size-[76px] self-center rounded-tile border-[1.5px] border-warning"
      style={[{ top: "42%" }, style]}
    />
  );
}

export default function ProofCamera({ kind, open, onClose, onResult }) {
  const cfg = PROOF[kind];
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [permission, requestPermission] = useCameraPermissions();

  const [mounted, setMounted] = useState(open);
  const [mode, setMode] = useState("shoot"); // shoot | review | cant
  const [shot, setShot] = useState(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [coords, setCoords] = useState(null);
  const cameraRef = useRef(null);

  const progress = useSharedValue(0);
  const flash = useSharedValue(0);

  // Open / close: slide (or fade) in and out; unmount once the close animation ends.
  useEffect(() => {
    if (open) {
      setMounted(true);
      setMode("shoot");
      setShot(null);
      setReady(false);
      setNow(Date.now());
      progress.value = animateTo(1, "camera");
    } else if (mounted) {
      progress.value = animateTo(0, "camera", (finished) => {
        "worklet";
        if (finished) scheduleOnRN(setMounted, false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Permission: ask once; a refusal opens the reasons list instead of a dead viewfinder.
  useEffect(() => {
    if (!open || !permission) return;
    if (permission.status === "undetermined") requestPermission();
    else if (!permission.granted) setMode("cant");
  }, [open, permission, requestPermission]);

  // The place half of the stamp: the last known fix, if location is already allowed (it is for
  // anyone on duty). Never prompts here.
  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    (async () => {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== "granted") return;
      const pos = await Location.getLastKnownPositionAsync();
      if (!cancelled && pos) setCoords([pos.coords.longitude, pos.coords.latitude]);
    })().catch(() => {});
    const id = setInterval(() => setNow(Date.now()), 20000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [open]);

  const sheetStyle = useAnimatedStyle(() =>
    reduced
      ? { opacity: progress.value }
      : { transform: [{ translateY: (1 - progress.value) * height }] },
  );
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));

  if (!mounted) return null;

  const granted = permission?.granted === true;
  const blocked = permission && !permission.granted && !permission.canAskAgain;

  async function takePhoto() {
    if (!cameraRef.current || !ready || busy) return;
    setBusy(true);
    try {
      const pic = await cameraRef.current.takePictureAsync({ quality: 0.6 });
      if (!reduced) flash.value = withSequence(jumpTo(1), animateTo(0, "flash"));
      setShot({ uri: pic.uri, takenAt: Date.now(), coords });
      setMode("review");
    } catch {
      toast("Couldn't take the photo. Try again.", "warn");
    } finally {
      setBusy(false);
    }
  }

  function keepPhoto() {
    onResult(shot);
    onClose();
    toast(cfg.toast);
  }

  function skipWith(reason) {
    onResult({ skip: reason, at: Date.now() });
    onClose();
    toast("Noted — support may ask about this order", "warn");
  }

  const stamp = `${timeLabel(shot?.takenAt ?? now)} · ${coords ? "location saved" : "locating…"}`;
  const tip = mode === "review" ? cfg.review : cfg.tip;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View className="flex-1 bg-camera" style={sheetStyle} accessibilityViewIsModal>
        {/* Top bar */}
        <View className="flex-row items-center gap-3 px-4" style={{ paddingTop: insets.top + 8 }}>
          <PressableScale
            kind="round"
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close camera"
            className="size-11 items-center justify-center rounded-full bg-white/15"
          >
            <X size={20} color={palette.white} strokeWidth={1.8} />
          </PressableScale>
          <Text accessibilityRole="header" className="flex-1 font-jakarta-bold text-heading text-white">
            {cfg.title}
          </Text>
        </View>

        {mode === "cant" ? (
          <View className="flex-1 justify-center gap-3 px-6">
            <Text className="font-jakarta-bold text-title text-white">Can't take a photo?</Text>
            <Text className="mb-2 text-label text-white/75">
              {blocked
                ? "Camera access is off for Yulo. Turn it on in Settings, or pick a reason to continue without a photo."
                : !granted
                  ? "Camera access wasn't allowed. Pick a reason to continue without a photo."
                  : "Pick a reason. Support may ask about this order."}
            </Text>
            {cfg.reasons.map((r) => (
              <PressableScale
                key={r}
                kind="option"
                onPress={() => skipWith(r)}
                accessibilityRole="button"
                accessibilityLabel={r}
                className="min-h-[54px] flex-row items-center justify-between rounded-card bg-white/10 px-4"
              >
                <Text className="font-jakarta-semibold text-body text-white">{r}</Text>
                <ChevronRight size={18} color={palette.white} />
              </PressableScale>
            ))}
            {blocked ? (
              <Button variant="secondary" className="mt-2" onPress={() => Linking.openSettings()}>
                Open Settings
              </Button>
            ) : granted ? (
              <Button variant="ghost" className="mt-2" textClassName="text-white" onPress={() => setMode("shoot")}>
                Back to camera
              </Button>
            ) : (
              <Button variant="ghost" className="mt-2" textClassName="text-white" onPress={requestPermission}>
                Allow camera
              </Button>
            )}
          </View>
        ) : (
          <>
            {/* Viewfinder */}
            <View className="mx-4 mt-3 flex-1 overflow-hidden rounded-hero bg-photo">
              {mode === "review" && shot ? (
                <Image source={{ uri: shot.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              ) : granted ? (
                <CameraView
                  ref={cameraRef}
                  facing="back"
                  style={StyleSheet.absoluteFill}
                  onCameraReady={() => setReady(true)}
                  onMountError={() => setMode("cant")}
                />
              ) : null}

              {mode === "shoot" && (
                <>
                  <Corner style={{ top: 18, left: 18, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 10 }} />
                  <Corner style={{ top: 18, right: 18, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 10 }} />
                  <Corner style={{ bottom: 18, left: 18, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 10 }} />
                  <Corner style={{ bottom: 18, right: 18, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 10 }} />
                  <FocusBox reduced={reduced} />
                </>
              )}

              <View className="absolute bottom-4 left-4 flex-row items-center gap-1.5 rounded-chip bg-black/55 px-2 py-1">
                <MapPin size={12} color={palette.white} strokeWidth={2} />
                <Text className="font-jakarta-semibold text-caption text-white">{stamp}</Text>
              </View>

              <Animated.View pointerEvents="none" className="bg-white" style={[StyleSheet.absoluteFill, flashStyle]} />
            </View>

            <Text className="mt-4 px-6 text-center font-jakarta-semibold text-label text-white" accessibilityLiveRegion="polite">
              {tip}
            </Text>

            {/* Controls */}
            <View className="px-6 pt-4" style={{ paddingBottom: insets.bottom + 20 }}>
              {mode === "review" ? (
                <View className="flex-row gap-[10px]">
                  <Button variant="neutral" className="flex-1" onPress={() => setMode("shoot")}>
                    Retake
                  </Button>
                  <Button className="flex-1" onPress={keepPhoto}>
                    Use photo
                  </Button>
                </View>
              ) : (
                <View className="items-center gap-3">
                  <PressableScale
                    kind="round"
                    onPress={takePhoto}
                    disabled={!ready || busy}
                    accessibilityRole="button"
                    accessibilityLabel="Take photo"
                    accessibilityState={{ disabled: !ready || busy }}
                    className="size-[72px] items-center justify-center rounded-full border-4 border-white/40"
                  >
                    <View className="size-[56px] rounded-full bg-white" style={{ opacity: ready ? 1 : 0.5 }} />
                  </PressableScale>
                  <PressableScale
                    kind="small"
                    onPress={() => setMode("cant")}
                    accessibilityRole="button"
                    accessibilityLabel="Can't take a photo?"
                    className="min-h-11 justify-center px-3"
                  >
                    <Text className="font-jakarta-semibold text-label text-white/80 underline">Can't take a photo?</Text>
                  </PressableScale>
                </View>
              )}
            </View>
          </>
        )}
      </Animated.View>
    </Modal>
  );
}
