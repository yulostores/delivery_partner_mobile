import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, View } from "react-native";

import Button from "@/components/ui/Button";
import Text from "@/components/ui/Text";
import YoutubeFrame from "@/components/partner/YoutubeFrame";
import { isYoutubeId, youtubeUrl } from "@/lib/youtubePlayer";
import { palette } from "@/theme/tokens";

// A YouTube video played inside the app, 16:9. If it can't play here (no connection, removed, or
// its owner turned embedding off) it says so and offers YouTube itself. Give it a `key` per video.

const GIVE_UP_MS = 15000;

export default function YoutubePlayer({ youtubeId, title, autoplay, onEnded }) {
  const valid = isYoutubeId(youtubeId);
  const [state, setState] = useState(valid ? "loading" : "error"); // loading | ready | error
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (state !== "loading") return undefined;
    const timer = setTimeout(() => setState("error"), GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, [state]);

  function handleMessage(type) {
    if (type === "ready" || type === "error") setState(type);
    if (type === "ended") onEnded?.();
  }

  return (
    <View className="aspect-video w-full bg-foreground">
      {state === "error" ? (
        <View className="flex-1 items-center justify-center gap-3 px-6" accessibilityLiveRegion="polite">
          <Text className="text-center font-jakarta-semibold text-label text-white">This video can&rsquo;t play here right now.</Text>
          <View className="flex-row gap-2">
            {valid ? (
              <>
                <Button
                  size="sm"
                  variant="neutral"
                  onPress={() => {
                    setAttempt((n) => n + 1);
                    setState("loading");
                  }}
                >
                  Try again
                </Button>
                <Button size="sm" variant="neutral" onPress={() => Linking.openURL(youtubeUrl(youtubeId)).catch(() => {})}>
                  Open in YouTube
                </Button>
              </>
            ) : null}
          </View>
        </View>
      ) : (
        <>
          <YoutubeFrame key={attempt} youtubeId={youtubeId} title={title} autoplay={autoplay} onMessage={handleMessage} />
          {state === "loading" ? (
            <View className="absolute inset-0 items-center justify-center bg-foreground" pointerEvents="none">
              <ActivityIndicator color={palette.white} accessibilityLabel="Loading video" />
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}
