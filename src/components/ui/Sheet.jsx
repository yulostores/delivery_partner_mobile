import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { cn } from "@/lib/utils";
import { animateTo, DISTANCE, SPRING, useReducedMotion } from "@/motion";
import { colors, scrimOpacity, shadows, sizes } from "@/theme/tokens";
import { ToastHost } from "./Toast";

// Bottom sheet (prototype `.sheet` + `.scrim`; rules §4.2).
//
//   <Sheet open={open} onClose={() => setOpen(false)} accessibilityLabel="Log out">
//     …content…
//   </Sheet>
//
// - Slides up over 500 ms on the sheet curve (about 4% overshoot); the scrim fades to 40% black.
// - Closes on a scrim tap, a drag down past 90 px (or a quick flick), or the hardware back
//   button. Hardware back closes the sheet before anything else, because the Modal takes it.
// - `locked` (the order offer): no handle, and scrim, drag and back do nothing; the sheet's own
//   buttons are the only way out. Pass `onBack` to handle hardware back yourself anyway.
// - Under reduced motion the slide becomes a 150 ms fade.
// - `onClosed` runs once the close animation has finished and the sheet is gone. Anything that
//   opens a system dialog (e.g. a permission prompt) must wait for it: Android cancels a
//   permission request made while the sheet's Modal is still on screen.
//
// It renders in a Modal so it sits above the tab bar and everything else on screen, and so the
// toast shown while it is open appears above it (it hosts its own ToastHost; see Toast.jsx).

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function Sheet({
  open,
  onClose,
  onClosed,
  locked = false,
  onBack,
  children,
  className,
  style,
  accessibilityLabel,
}) {
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  // Mounted while open and while the close animation runs.
  const [mounted, setMounted] = useState(open);
  const onClosedRef = useRef(onClosed);
  onClosedRef.current = onClosed;
  const finishClose = () => {
    setMounted(false);
    onClosedRef.current?.();
  };
  const progress = useSharedValue(0); // 0 = off screen, 1 = open
  const dragY = useSharedValue(0);
  const sheetHeight = useSharedValue(windowHeight);

  useEffect(() => {
    if (open) {
      setMounted(true);
      dragY.value = 0;
      progress.value = animateTo(1, "sheet");
    } else if (mounted) {
      progress.value = animateTo(0, "sheet", (finished) => {
        "worklet";
        if (finished) scheduleOnRN(finishClose);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const canDismiss = !locked && typeof onClose === "function";
  const close = () => {
    if (canDismiss) onClose();
  };

  const pan = Gesture.Pan()
    .enabled(canDismiss)
    .activeOffsetY(8)
    .failOffsetX([-24, 24])
    .onUpdate((e) => {
      // Follows the finger downwards; a little resistance when pulled up past the top.
      dragY.value = e.translationY > 0 ? e.translationY : e.translationY / 6;
    })
    .onEnd((e) => {
      if (e.translationY > DISTANCE.sheetDismiss || e.velocityY > 1200) {
        scheduleOnRN(onClose);
      } else {
        dragY.value = withSpring(0, { ...SPRING.sheet, velocity: e.velocityY });
      }
    });

  const sheetStyle = useAnimatedStyle(() => {
    if (reduced) return { opacity: progress.value, transform: [{ translateY: dragY.value }] };
    // 105% so the shadow is off screen too, as in the prototype.
    const hidden = sheetHeight.value * 1.05;
    return { transform: [{ translateY: dragY.value + (1 - progress.value) * hidden }] };
  });

  // The scrim follows the sheet but never overshoots, and fades as the sheet is dragged down.
  const scrimStyle = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, progress.value));
    const dragFade = 1 - Math.min(1, Math.max(0, dragY.value) / Math.max(1, sheetHeight.value));
    return { opacity: scrimOpacity * p * dragFade };
  });

  if (!mounted) return null;

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => {
        if (onBack) onBack();
        else close();
      }}
    >
      <GestureHandlerRootView style={StyleSheet.absoluteFill}>
        <AnimatedPressable
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.foreground }, scrimStyle]}
          onPress={close}
          disabled={!canDismiss}
          accessibilityRole="button"
          accessibilityLabel="Close"
          // A locked sheet's scrim isn't a control at all.
          accessible={canDismiss}
          importantForAccessibility={canDismiss ? "auto" : "no-hide-descendants"}
        />

        <KeyboardAvoidingView
          behavior="padding"
          style={styles.bottom}
          pointerEvents="box-none"
        >
          <GestureDetector gesture={pan}>
            <Animated.View
              accessibilityViewIsModal
              accessibilityLabel={accessibilityLabel}
              onLayout={(e) => {
                sheetHeight.value = e.nativeEvent.layout.height;
              }}
              className={cn("rounded-t-sheet bg-card px-6 pt-[14px]", className)}
              style={[
                shadows.sheet,
                { paddingBottom: Math.max(34, insets.bottom + 20), maxHeight: windowHeight - insets.top - 24 },
                style,
                sheetStyle,
              ]}
            >
              {!locked && (
                <View
                  className="mb-4 self-center rounded-full bg-border-strong"
                  style={{ width: sizes.sheetHandle.width, height: sizes.sheetHandle.height }}
                />
              )}
              {children}
            </Animated.View>
          </GestureDetector>
        </KeyboardAvoidingView>

        <ToastHost />
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bottom: { flex: 1, justifyContent: "flex-end" },
});
