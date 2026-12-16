import { ScrollView, View } from "react-native";

import Card from "@/components/ui/Card";
import Screen from "@/components/ui/Screen";
import Text from "@/components/ui/Text";
import AppBar from "@/components/partner/AppBar";
import { PARTNER_TERMS, PARTNER_TERMS_TITLE } from "@/content/partnerTerms";

// The Delivery Partner Terms and Conditions (src/content/partnerTerms.js). Opened from the phone
// screen ("By continuing you agree to our Terms & Conditions") before sign-in, and from Profile,
// so it is registered on the root stack and needs no session.

export default function TermsConditions() {
  return (
    <Screen edges={["top", "bottom"]}>
      <AppBar title={PARTNER_TERMS_TITLE} onBack />
      <ScrollView contentContainerClassName="gap-4 px-6 pb-8 pt-2" showsVerticalScrollIndicator={false}>
        <Text className="font-jakarta-medium text-label text-ink-2">
          Please read these terms carefully. They apply between Yulo and you as a Delivery Partner.
        </Text>
        {PARTNER_TERMS.map((section) => (
          <Card key={section.title} className="gap-3">
            <Text accessibilityRole="header" className="font-jakarta-bold text-heading text-foreground">
              {section.title}
            </Text>
            {section.clauses.map(([number, text]) => (
              <View key={number} className="flex-row gap-2">
                <Text className="w-8 font-jakarta-bold text-label text-foreground">{number}</Text>
                <Text className="flex-1 font-jakarta-medium text-label text-ink-2">{text}</Text>
              </View>
            ))}
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}
