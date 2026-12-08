import { Platform } from "react-native";
import Animated from "react-native-reanimated";
import { cssInterop } from "nativewind";

// Lets reanimated's Animated.View / Animated.Text take NativeWind `className` on WEB, where the
// classes are otherwise dropped. On Android, registering them does the opposite: every class on
// an Animated.View disappeared (OTP boxes, meters, sheets; seen on device 2026-12-07), while
// unregistered ones get their classes through reanimated → View. So: web only.
// Imported once from ./index, so anything using "@/motion" can rely on it.
if (Platform.OS === "web") {
  cssInterop(Animated.View, { className: "style" });
  cssInterop(Animated.Text, { className: "style" });
}
