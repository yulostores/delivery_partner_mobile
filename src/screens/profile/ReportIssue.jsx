import { useState } from "react";
import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import Animated from "react-native-reanimated";
import { Check } from "lucide-react-native";

import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Screen from "@/components/ui/Screen";
import { KeyboardAware, KeyboardScrollView } from "@/components/ui/KeyboardScroll";
import Text from "@/components/ui/Text";
import { Field, FormMessage } from "@/components/ui/Field";
import AppBar from "@/components/partner/AppBar";
import client from "@/api/client";
import { enter } from "@/motion";
import { palette } from "@/theme/tokens";

// Report an issue: subject + description, sent as a support ticket
// (POST /partner/support/tickets). Then a short confirmation with "Done".
export default function ReportIssue() {
  const navigation = useNavigation();
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const ready = subject.trim() && description.trim();

  async function handleSubmit() {
    if (!ready || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await client.post("/partner/support/tickets", { subject: subject.trim(), description: description.trim() });
      setSubmitted(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <Screen edges={["top", "bottom"]}>
        <AppBar title="Report an issue" onBack />
        <View className="flex-1 items-center justify-center gap-5 px-6">
          <Animated.View entering={enter.pop({ strong: true })} className="size-20 items-center justify-center rounded-full bg-success">
            <Check size={38} color={palette.white} strokeWidth={2.4} />
          </Animated.View>
          <Animated.View entering={enter.rise({ delay: 200 })} className="items-center gap-1.5">
            <Text accessibilityRole="header" className="text-center font-jakarta-bold text-title text-foreground">
              Issue reported
            </Text>
            <Text className="text-center text-label text-ink-2">Our support team will get back to you soon.</Text>
          </Animated.View>
        </View>
        <View className="px-6 pb-4">
          <Button onPress={() => navigation.goBack()}>Done</Button>
        </View>
      </Screen>
    );
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <AppBar title="Report an issue" onBack />
      <KeyboardAware>
        <KeyboardScrollView contentContainerClassName="gap-4 px-6 pb-6 pt-2" showsVerticalScrollIndicator={false}>
          <Field label="Subject">
            <Input value={subject} onChangeText={setSubject} placeholder="Briefly describe the issue" maxLength={120} />
          </Field>
          <Field label="Description">
            <Input
              value={description}
              onChangeText={setDescription}
              placeholder="What happened? Include any order IDs or screens involved."
              multiline
              numberOfLines={5}
              className="h-32 items-start py-3"
              style={{ textAlignVertical: "top" }}
            />
          </Field>
          {error && <FormMessage>{error}</FormMessage>}
        </KeyboardScrollView>
        <View className="px-6 pb-4 pt-2">
          <Button disabled={!ready} loading={submitting} onPress={handleSubmit}>
            Submit
          </Button>
        </View>
      </KeyboardAware>
    </Screen>
  );
}
