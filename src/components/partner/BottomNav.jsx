import { Pressable, View } from "react-native";
import { Home, Package, User, Wallet } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { cn } from "@/lib/utils";
import Text from "@/components/ui/Text";
import { goToTab } from "@/navigation/tabs";
import { palette } from "@/theme/tokens";

// Routes to OrdersTab, not OrdersIncoming directly — OrdersIncoming needs a real order payload as
// params (pushed by the order_offer socket event or OrdersTab's own current-order check) and
// only ever renders once it has one. OrdersTab shows what's live, or the "nothing pending" state.
const ITEMS = [
  { route: "HomeOffline", label: "Home", icon: Home },
  { route: "OrdersTab", label: "Orders", icon: Package },
  { route: "Earnings", label: "Earn", icon: Wallet },
  { route: "Profile", label: "Profile", icon: User },
];

/**
 * The bottom bar, in two places:
 *  - As the tab navigator's own bar (RootNavigator's MainTabs passes `state` and `navigation`):
 *    a tap is a tab switch, and the bar pads itself above the phone's navigation bar.
 *  - On a few stack screens shown over the tabs (an offer, a delivery summary…), rendered with no
 *    props: a tap closes that screen and opens the tab (goToTab). Those screens already sit inside
 *    a bottom safe area, so no extra padding here.
 *
 * Why tabs: the four destinations used to be screens in the root stack, so every tap was a native
 * push (or a move of an existing screen to the top), and Home reset the whole stack 400ms after it
 * appeared. Taps landing mid-transition were dropped, and after a few quick switches the native
 * stack could be left mid-transition with touches blocked until the app was restarted.
 */
export default function BottomNav({ state, navigation }) {
  const insets = useSafeAreaInsets();
  const inTabBar = Boolean(state && navigation);
  const activeRoute = inTabBar ? state.routes[state.index]?.name : null;

  function open(route) {
    // Orders is a plain tab: it shows any live offer or trip on top and past orders below. (It
    // used to only resume the live order or toast "No active orders", which left past orders
    // unreachable once the client asked for order history on this tab.)
    if (!inTabBar) {
      goToTab(route);
      return;
    }
    const target = state.routes.find((r) => r.name === route);
    const event = navigation.emit({ type: "tabPress", target: target?.key, canPreventDefault: true });
    if (activeRoute !== route && !event.defaultPrevented) navigation.navigate(route);
  }

  // Figma Bottom Nav: 60 px of tabs (8 px side padding) above the home indicator. Each tab: a
  // 28×3 orange bar (shown only on the active tab), 24 px icon, 12 px label; 6 top / 4 bottom, 4 apart.
  return (
    <View
      className="w-full flex-row border-t border-border bg-card px-2"
      style={{ height: 60 + (inTabBar ? insets.bottom : 0), paddingBottom: inTabBar ? insets.bottom : 0 }}
    >
      {ITEMS.map(({ route, label, icon: Icon }) => {
        const isActive = activeRoute === route;
        const color = isActive ? palette.orange : palette.ink3;
        return (
          <Pressable
            key={route}
            onPress={() => open(route)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={label}
            hitSlop={4}
            className="flex-1 items-center gap-1 pb-1 pt-1.5"
          >
            <View className={cn("h-[3px] w-7 rounded-[2px] bg-primary", !isActive && "opacity-0")} />
            <Icon size={24} color={color} strokeWidth={1.8} />
            <Text
              className={cn("text-caption", isActive ? "font-jakarta-bold" : "font-jakarta-medium")}
              style={{ color }}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
