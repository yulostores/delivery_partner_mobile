import { useEffect, useRef, useState } from "react";
import { ScrollView, Switch, View } from "react-native";
import { Package, Settings, Target, Volume2, Wallet } from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import IconTile from "@/components/ui/IconTile";
import Screen from "@/components/ui/Screen";
import Text from "@/components/ui/Text";
import { FormMessage } from "@/components/ui/Field";
import AppBar from "@/components/partner/AppBar";
import client from "@/api/client";
import { cn } from "@/lib/utils";
import { palette } from "@/theme/tokens";

// Notification settings: the five preferences the server stores (PATCH /partner/notifications).
const TOGGLES = [
  { key: "orders", label: "New order alerts", Icon: Package },
  { key: "payments", label: "Payment & earnings updates", Icon: Wallet },
  { key: "promotions", label: "Promotions & offers", Icon: Target },
  { key: "appUpdates", label: "App updates", Icon: Settings },
  { key: "soundVibration", label: "Sound & vibration", Icon: Volume2 },
];

const DEFAULTS = { orders: true, payments: true, promotions: true, appUpdates: true, soundVibration: true };

export default function Notifications() {
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const [prefs, setPrefs] = useState(DEFAULTS);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const { data } = useQuery({ queryKey: ["partner", "profile"], queryFn: () => client.get("/partner/profile") });

  // Filled from the profile once — a refetch mid-edit used to flip the rider's toggles back.
  const seededRef = useRef(false);
  useEffect(() => {
    if (data?.partner?.notificationPreferences && !seededRef.current) {
      seededRef.current = true;
      setPrefs({ ...DEFAULTS, ...data.partner.notificationPreferences });
    }
  }, [data]);

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      await client.patch("/partner/notifications", prefs);
      queryClient.invalidateQueries({ queryKey: ["partner", "profile"] });
      navigation.goBack();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <AppBar title="Notification settings" onBack />
      <ScrollView contentContainerClassName="gap-4 px-6 pb-6 pt-2" showsVerticalScrollIndicator={false}>
        <Card className="p-0">
          {TOGGLES.map(({ key, label, Icon }, i) => (
            <View key={key} className={cn("min-h-[56px] flex-row items-center gap-3 px-4 py-2", i > 0 && "border-t border-border")}>
              <IconTile icon={Icon} tone="muted" size={32} iconSize={18} />
              <Text className="flex-1 font-jakarta-semibold text-label text-foreground">{label}</Text>
              <Switch
                value={prefs[key]}
                onValueChange={() => setPrefs((prev) => ({ ...prev, [key]: !prev[key] }))}
                trackColor={{ true: palette.orange, false: palette.line2 }}
                // Android otherwise paints the knob its own accent blue on the orange track.
                thumbColor={palette.white}
                accessibilityLabel={label}
              />
            </View>
          ))}
        </Card>
        {error && <FormMessage>{error}</FormMessage>}
      </ScrollView>
      <View className="px-6 pb-4 pt-2">
        <Button loading={saving} onPress={handleSave}>
          Save preferences
        </Button>
      </View>
    </Screen>
  );
}
