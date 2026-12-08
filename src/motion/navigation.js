import { Easing } from "react-native";

import { DISTANCE, MOTION } from "./tokens";

// Screen transitions for React Navigation.
//
// The app uses the NATIVE stack, so push/back are the platform's own slide-from-right
// (old screen shifts left and dims on iOS; Android's equivalent). `animationDuration` only
// applies on iOS; Android keeps its system duration (about 350 ms, close to the spec's 380).
// An exact copy of the prototype's push (30% shift + dim, custom curve) would need the JS
// stack (@react-navigation/stack), a new dependency: not added without asking.

/** Default for every stack screen: push / back. */
export function stackTransition(reduced) {
  return reduced
    ? { animation: "fade", animationDuration: MOTION.reduced.duration }
    : { animation: "slide_from_right", animationDuration: MOTION.push.duration };
}

/** Fade, for splash → phone, approved → home and trip step changes. */
export function fadeTransition(reduced) {
  return {
    animation: "fade",
    animationDuration: reduced ? MOTION.reduced.duration : MOTION.fade.duration,
  };
}

/** Bottom tabs: 8 px rise plus fade over 220 ms (spec "Tab"); plain fade when reduced. */
export function tabTransition(reduced) {
  const duration = reduced ? MOTION.reduced.duration : MOTION.tab.duration;
  return {
    animation: "fade",
    transitionSpec: {
      animation: "timing",
      config: { duration, easing: Easing.bezier(0, 0, 0.58, 1) },
    },
    sceneStyleInterpolator: ({ current }) => ({
      sceneStyle: {
        opacity: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 1, 0] }),
        transform: reduced
          ? []
          : [
              {
                translateY: current.progress.interpolate({
                  inputRange: [-1, 0, 1],
                  outputRange: [DISTANCE.tabRise, 0, DISTANCE.tabRise],
                }),
              },
            ],
      },
    }),
  };
}
