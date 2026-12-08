import { useCallback, useEffect } from "react";
import { BackHandler } from "react-native";
import { CommonActions, useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";

import { MAIN } from "@/navigation/tabs";

// For screens the rider must not step back out of (rules §4.1; prototype NOBACK): review,
// approved, pickup, drop, delivered, deposit-done.
//
//   useNoBack();
//
// On entry the screens below it in its stack are dropped (the tabs, "Main", stay, so goToTab()
// still has somewhere to land). While it is focused, the hardware back button and the iOS swipe
// do nothing. The screen's own buttons (Done, Contact support, …) are the way forward.

export default function useNoBack() {
  const navigation = useNavigation();
  const route = useRoute();

  useEffect(() => {
    navigation.setOptions({ gestureEnabled: false });

    const state = navigation.getState();
    if (!state?.routes) return;
    const keep = state.routes.filter((r) => r.name === MAIN || r.key === route.key);
    if (keep.length === state.routes.length) return;
    // Keys are kept, so this screen isn't remounted; only the routes beneath it go.
    navigation.dispatch({
      ...CommonActions.reset({ ...state, routes: keep, index: keep.length - 1 }),
      target: state.key,
    });
  }, [navigation, route.key]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => true);
      return () => sub.remove();
    }, []),
  );
}
