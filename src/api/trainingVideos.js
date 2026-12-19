import client from "@/api/client";

// The training videos an admin has added (YouTube links), with which ones this rider has watched.
// Watching them is never required to go online (client, 2026-12-20).

export const trainingVideosQuery = {
  queryKey: ["partner", "training", "videos"],
  queryFn: () => client.get("/partner/training/videos").then((d) => d.videos),
};

export const markVideoWatched = (id) => client.post(`/partner/training/videos/${id}/watched`).then((d) => d.videos);
