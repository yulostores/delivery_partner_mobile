import { useRef, useState } from "react";
import { ScrollView, View } from "react-native";

import Card from "@/components/ui/Card";
import Screen from "@/components/ui/Screen";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import Text from "@/components/ui/Text";
import AppBar from "@/components/partner/AppBar";
import { PARTNER_TERMS, PARTNER_TERMS_TITLE } from "@/content/partnerTerms";
import {
  PARTNER_TERMS_HI,
  PARTNER_TERMS_HI_INTRO,
  PARTNER_TERMS_HI_SECTIONS,
  PARTNER_TERMS_HI_TITLE,
} from "@/content/partnerTerms.hi";
import { cn } from "@/lib/utils";

// The Delivery Partner Terms and Conditions in English or Hindi (src/content/partnerTerms.js and
// partnerTerms.hi.js). Opened from the phone screen ("By continuing you agree to our Terms &
// Conditions") before sign-in, and from Profile, so it is registered on the root stack and needs
// no session. Only this page is bilingual; the rest of the app is English.

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिंदी" },
];

const ENGLISH_INTRO = "Please read these terms carefully. They apply between Yulo and you as a Delivery Partner.";

export default function TermsConditions() {
  const [language, setLanguage] = useState("en");
  const scrollRef = useRef(null);
  const hindi = language === "hi";
  // Vowel signs sit above and below the line in Devanagari, so Hindi gets taller lines.
  const body = cn("font-jakarta-medium text-label text-ink-2", hindi && "leading-[24px]");

  function changeLanguage(next) {
    setLanguage(next);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <AppBar title={hindi ? PARTNER_TERMS_HI_TITLE : PARTNER_TERMS_TITLE} onBack />
      <View className="px-6 pb-3 pt-2">
        <SegmentedTabs
          options={LANGUAGES}
          value={language}
          onChange={changeLanguage}
          accessibilityLabel="Language, भाषा"
        />
      </View>
      <ScrollView ref={scrollRef} contentContainerClassName="gap-4 px-6 pb-8 pt-1" showsVerticalScrollIndicator={false}>
        <Text className={body}>{hindi ? PARTNER_TERMS_HI_INTRO : ENGLISH_INTRO}</Text>
        {PARTNER_TERMS.map((section, i) => (
          <Card key={section.title} className="gap-3">
            <Text
              accessibilityRole="header"
              className={cn("font-jakarta-bold text-heading text-foreground", hindi && "leading-[30px]")}
            >
              {hindi ? PARTNER_TERMS_HI_SECTIONS[i + 1] : section.title}
            </Text>
            {section.clauses.map(([number, text]) => (
              <View key={number} className="flex-row gap-2">
                <Text className={cn("w-8 font-jakarta-bold text-label text-foreground", hindi && "leading-[24px]")}>
                  {number}
                </Text>
                <Text className={cn("flex-1", body)}>{hindi ? PARTNER_TERMS_HI[number] : text}</Text>
              </View>
            ))}
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}
