import "./global.css";

import { GestureHandlerRootView } from "react-native-gesture-handler";
import { NavigationContainer } from "@react-navigation/native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useState } from "react";
import { View } from "react-native";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";

import { PartnerAuthProvider } from "@/context/PartnerAuthContext";
import RootNavigator from "@/navigation/RootNavigator";
import { linking } from "@/navigation/linking";
import { navigationRef } from "@/navigation/navigationRef";
import AppErrorBoundary from "@/components/AppErrorBoundary";
import { ToastHost } from "@/components/ui/Toast";
import Splash from "@/components/partner/Splash";
import { configureNotifications } from "@/lib/pushNotifications";

// Notification channels, the foreground handler and the tap listener — before anything can arrive.
configureNotifications();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 60_000 },
  },
});

export default function App() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  // Plays once per launch, over the navigator (see Splash.jsx).
  const [splashDone, setSplashDone] = useState(false);

  // Orange while the fonts load, so the splash follows on without a white flash.
  if (!fontsLoaded) {
    return <View className="flex-1 bg-primary" />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <PartnerAuthProvider>
            <AppErrorBoundary>
              <NavigationContainer ref={navigationRef} linking={linking}>
                <RootNavigator />
              </NavigationContainer>
              {/* Above every screen; sheets mount their own host above themselves (Toast.jsx). */}
              <ToastHost />
              {!splashDone && <Splash onDone={() => setSplashDone(true)} />}
            </AppErrorBoundary>
          </PartnerAuthProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
