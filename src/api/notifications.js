// The rider's notification inbox (yulo_backend GET /partner/notifications, services/
// partnerInbox.service.js): cancelled orders, verification decisions, payouts, fleet changes, crew
// requests and cheers, and messages from Yulo. One unread count drives the Home bell's dot and
// its screen-reader label, so they can never disagree.

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import client from "@/api/client";

const COUNT_KEY = ["partner", "notifications", "unread"];
const LIST_KEY = ["partner", "notifications", "list"];
const COUNT_REFRESH_MS = 60_000;

// Kept so a push handler outside React (src/lib/pushNotifications.js) can refresh the inbox.
let _queryClient = null;

/** Unread count for the bell. Refreshes every minute and whenever the inbox changes. */
export function useUnreadCount() {
  _queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: COUNT_KEY,
    queryFn: () => client.get("/partner/notifications/unread-count"),
    refetchInterval: COUNT_REFRESH_MS,
  });
  return Number(data?.unreadCount) || 0;
}

/** The inbox, newest first, 20 at a time: { items, loading, error, refetch, loadMore, hasMore }. */
export function useInbox() {
  const q = useInfiniteQuery({
    queryKey: LIST_KEY,
    initialPageParam: null,
    queryFn: ({ pageParam }) =>
      client.get(`/partner/notifications?limit=20${pageParam ? `&before=${encodeURIComponent(pageParam)}` : ""}`),
    getNextPageParam: (last) => last?.nextCursor ?? undefined,
  });
  return {
    items: q.data?.pages.flatMap((p) => p.notifications) ?? [],
    loading: q.isLoading,
    error: q.isError,
    refreshing: q.isRefetching && !q.isFetchingNextPage,
    refetch: q.refetch,
    loadMore: () => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage(),
    hasMore: Boolean(q.hasNextPage),
  };
}

/** markRead(ids) — no ids marks everything read. */
export function useMarkRead() {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: (ids) => client.post("/partner/notifications/read", ids?.length ? { ids } : {}),
    onSuccess: ({ unreadCount }) => {
      qc.setQueryData(COUNT_KEY, { unreadCount });
      qc.invalidateQueries({ queryKey: LIST_KEY });
    },
  });
  return m.mutateAsync;
}

/** A push arrived while the app was open: refresh the bell and the list (and Crew, for crew news). */
export function refreshInbox() {
  _queryClient?.invalidateQueries({ queryKey: ["partner", "notifications"] });
  _queryClient?.invalidateQueries({ queryKey: ["partner", "crew"] });
}
