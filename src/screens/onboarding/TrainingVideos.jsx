import { useState } from "react";
import { ActivityIndicator, Image, ScrollView, View } from "react-native";
import { useIsFocused, useRoute } from "@react-navigation/native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Play } from "lucide-react-native";

import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { FormMessage } from "@/components/ui/Field";
import Screen from "@/components/ui/Screen";
import Text from "@/components/ui/Text";
import AppBar from "@/components/partner/AppBar";
import ProgressBar from "@/components/partner/ProgressBar";
import YoutubePlayer from "@/components/partner/YoutubePlayer";
import { markVideoWatched, trainingVideosQuery } from "@/api/trainingVideos";
import { cn } from "@/lib/utils";
import { youtubeThumbnail } from "@/lib/youtubePlayer";
import { PressableScale } from "@/motion";
import { goToTab } from "@/navigation/tabs";
import { palette } from "@/theme/tokens";

// Training videos: the YouTube videos set in the super admin, played here. Opened after approval
// (with a button on to Home, always enabled) and from Profile (`fromProfile`, with a back button).
// A video counts as watched when it plays to the end.

function VideoRow({ video, playing, last, onPress }) {
  return (
    <PressableScale
      kind="option"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: playing }}
      accessibilityLabel={`${video.title}, ${video.watched ? "watched" : "not watched"}`}
      className={cn("flex-row items-center gap-3 p-3", playing ? "bg-primary-tint" : "bg-card", !last && "border-b border-border")}
    >
      <View className="h-[54px] w-24 items-center justify-center overflow-hidden rounded-chip bg-border">
        <Image source={{ uri: youtubeThumbnail(video.youtubeId) }} className="absolute inset-0 h-full w-full" resizeMode="cover" />
        <View className="size-7 items-center justify-center rounded-full bg-card">
          <Play size={13} color={palette.orange} fill={palette.orange} style={{ marginLeft: 2 }} />
        </View>
      </View>
      <View className="flex-1 gap-1">
        <Text className="font-jakarta-semibold text-label text-foreground" numberOfLines={2}>
          {video.title}
        </Text>
        {video.watched ? (
          <View className="flex-row items-center gap-1">
            <Check size={14} color={palette.greenStrong} strokeWidth={2.4} />
            <Text className="font-jakarta-medium text-caption text-success-strong">Watched</Text>
          </View>
        ) : (
          <Text className="font-jakarta-medium text-caption text-ink-2">{playing ? "Selected" : "Not watched yet"}</Text>
        )}
      </View>
    </PressableScale>
  );
}

function Centered({ children }) {
  return <View className="flex-1 items-center justify-center gap-2 px-6">{children}</View>;
}

export default function TrainingVideos() {
  const fromProfile = Boolean(useRoute().params?.fromProfile);
  const isFocused = useIsFocused();
  const queryClient = useQueryClient();
  const { data: videos, isError, refetch } = useQuery(trainingVideosQuery);
  // `tapped`: the rider picked it, so it starts by itself.
  const [selected, setSelected] = useState({ id: null, tapped: false });
  const { mutate: markWatched } = useMutation({
    mutationFn: markVideoWatched,
    retry: 2,
    onSuccess: (list) => queryClient.setQueryData(trainingVideosQuery.queryKey, list),
  });

  // Start on the first unwatched video, then stay there: finishing it must not swap the player.
  if (videos?.length && !videos.some((v) => v.id === selected.id)) {
    setSelected({ id: (videos.find((v) => !v.watched) ?? videos[0]).id, tapped: false });
  }
  const current = videos?.find((v) => v.id === selected.id);
  const watchedCount = videos?.filter((v) => v.watched).length ?? 0;

  let body;
  if (current) {
    body = (
      <>
        {/* Not while another screen is on top: the sound would carry on. */}
        {isFocused ? (
          <YoutubePlayer
            key={current.id + current.youtubeId}
            youtubeId={current.youtubeId}
            title={current.title}
            autoplay={selected.tapped}
            onEnded={() => !current.watched && markWatched(current.id)}
          />
        ) : (
          <View className="aspect-video w-full bg-foreground" />
        )}
        <ScrollView className="flex-1" contentContainerClassName="gap-4 px-6 pb-6 pt-4" showsVerticalScrollIndicator={false}>
          <View className="gap-1">
            <Text accessibilityRole="header" className="font-jakarta-bold text-heading text-foreground">
              {current.title}
            </Text>
            {current.description ? <Text className="text-label text-ink-2">{current.description}</Text> : null}
          </View>
          <View className="gap-2">
            <Text className="font-jakarta-medium text-caption text-ink-2">
              {watchedCount} of {videos.length} watched
            </Text>
            <ProgressBar value={(watchedCount / videos.length) * 100} tone="success" accessibilityLabel="Videos watched" />
          </View>
          <Card className="overflow-hidden p-0">
            {videos.map((v, i) => (
              <VideoRow
                key={v.id}
                video={v}
                playing={v.id === current.id}
                last={i === videos.length - 1}
                onPress={() => v.id !== current.id && setSelected({ id: v.id, tapped: true })}
              />
            ))}
          </Card>
        </ScrollView>
      </>
    );
  } else if (videos) {
    body = (
      <Centered>
        <Text className="text-center font-jakarta-bold text-heading text-foreground">Training videos are coming soon</Text>
        <Text className="text-center text-label text-ink-2">You can start delivering now and watch them later from Profile.</Text>
      </Centered>
    );
  } else if (isError) {
    body = (
      <Centered>
        <FormMessage onPress={() => refetch()}>Couldn&rsquo;t load the training videos. Tap to retry.</FormMessage>
      </Centered>
    );
  } else {
    body = (
      <Centered>
        <ActivityIndicator color={palette.orange} accessibilityLabel="Loading training videos" />
      </Centered>
    );
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <AppBar title="Training videos" onBack={fromProfile} />
      <View className="flex-1">{body}</View>
      {fromProfile ? null : (
        <View className="px-6 pb-4 pt-3">
          <Button onPress={() => goToTab("HomeOffline")}>Start delivering</Button>
        </View>
      )}
    </Screen>
  );
}
