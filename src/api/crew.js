// Crew: friends and Top 10 (prototype `#s-crew`; spec Flow 5), on the real yulo_backend endpoints
// (GET/POST /partner/crew…, services/crew.service.js). "Yulo rewards" is still UI-only by the
// client's decision (2026-12-07): its figures are sample data, and RewardsPane says so.
//
// Server rules the screens rely on: friends are shown as "First L.", never a phone or full name;
// a rider who hides their stats has `today`/`week` null; one cheer per friend per day; the board
// ranks delivered orders only and ties share a rank.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import client from "@/api/client";
import { avatarColors } from "@/theme/tokens";

export const CREW_AVAILABLE = true;
export const CREW_IS_SAMPLE = false; // friends and Top 10 are live; RewardsPane labels its own sample data
export const REWARDS_ARE_SAMPLE = true;
// Prizes (Top 10 prize line + per-rank prizes, and the Yulo rewards tab) stay hidden until Yulo
// confirms who pays them (Ayush). Flip to true to show them again.
export const PRIZES_LIVE = false;
export const BOARD_AREA = "All riders"; // no delivery zones on the server yet: one board for everyone

const CREW_KEY = ["partner", "crew"];
const boardKey = (period) => ["partner", "crew", "leaderboard", period];
const REFRESH_MS = 30_000; // friends' counts refresh while Crew or the Home strip is on screen

// Same rider, same colour, on every screen.
export const colorFor = (id) => {
  const s = String(id ?? "");
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return avatarColors[h % avatarColors.length];
};

const withColor = (r) => (r ? { ...r, color: colorFor(r.id) } : r);

/**
 * Friends, the waiting requests and the share setting:
 * { loading, error, me: { code, today, week, shareStats }, friends, request, outgoing, share, refetch }.
 * `request` is the oldest request sent to the rider (the screen shows one at a time).
 */
export function useCrew() {
  const q = useQuery({
    queryKey: CREW_KEY,
    queryFn: () => client.get("/partner/crew"),
    refetchInterval: REFRESH_MS,
  });
  const d = q.data;
  return {
    loading: q.isLoading,
    error: q.isError,
    refetch: q.refetch,
    me: d?.me ?? null,
    friends: (d?.friends ?? []).map(withColor),
    request: withColor((d?.incoming ?? []).at(-1) ?? null),
    incomingCount: d?.incoming?.length ?? 0,
    outgoing: (d?.outgoing ?? []).map(withColor),
    share: d?.me?.shareStats ?? true,
  };
}

/** The Top 10 for "today" or "week": { loading, error, rows, me: { rank|null, value } }. */
export function useLeaderboard(period) {
  const q = useQuery({
    queryKey: boardKey(period),
    queryFn: () => client.get(`/partner/crew/leaderboard?period=${period}`),
    refetchInterval: REFRESH_MS,
  });
  return {
    loading: q.isLoading,
    error: q.isError,
    refetch: q.refetch,
    all: (q.data?.rows ?? []).map(withColor),
    me: q.data?.me ?? { rank: null, value: 0 },
  };
}

/** Every Crew action, each refreshing the crew (and board) when it lands. Calls reject with the server's message. */
export function useCrewActions() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: CREW_KEY });
  const m = useMutation({ mutationFn: ({ run }) => run(), onSettled: refresh });
  const run = (fn) => m.mutateAsync({ run: fn });
  return {
    pending: m.isPending,
    accept: (requestId) => run(() => client.post(`/partner/crew/requests/${requestId}/accept`)),
    decline: (requestId) => run(() => client.delete(`/partner/crew/requests/${requestId}`)),
    remove: (friendId) => run(() => client.delete(`/partner/crew/friends/${friendId}`)),
    cheer: (friendId) => run(() => client.post(`/partner/crew/friends/${friendId}/cheer`)),
    setShare: (on) => run(() => client.patch("/partner/crew/settings", { shareStats: on })),
    /** { status: "sent" | "accepted", requestId } */
    sendRequest: (partnerId) => run(() => client.post("/partner/crew/requests", { partnerId })),
  };
}

/**
 * Finds a rider by 10-digit phone or crew code. Resolves { id, name, initials, color, relation }
 * (relation: null | "friend" | "sent" | "received" | "self"), or null when nobody matches.
 */
export async function searchRider(query) {
  const { rider } = await client.get(`/partner/crew/search?q=${encodeURIComponent(query.trim())}`);
  return withColor(rider);
}

/** Can this text be searched yet? A crew code is 7 characters; a phone has 10 digits. */
export const isSearchable = (q) => {
  const t = q.trim();
  return t.replace(/\D/g, "").length >= 10 || /^[A-Za-z0-9]{7}$/.test(t);
};

/** Prize for a rank on the weekly board (UI-only — Yulo hasn't confirmed who pays it). */
export const prizeFor = (rank) =>
  !PRIZES_LIVE ? "" : rank === 1 ? "₹500 bonus" : rank === 2 ? "₹300 bonus" : rank === 3 ? "₹200 bonus" : rank && rank <= 10 ? "₹50 coupon" : "";

/** Yulo Stores rewards for this month — SAMPLE DATA (client: UI only for now). */
export function rewards() {
  return {
    month: new Date().toLocaleDateString("en-IN", { month: "long" }),
    total: 750,
    chips: ["₹700 credited", "₹50 on Monday", "3 coupons ready"],
    next: { title: "Next Yulo bonus: +₹150", detail: "5 more pickups from Yulo Stores this week", done: 15, of: 20 },
    bonuses: [
      { id: "b1", icon: "trophy", title: "Weekly Top 10 · #6", when: "Last week · credited Monday", amount: "+₹50" },
      { id: "b2", icon: "bike", title: "Yulo pickup streak · 20 pickups", when: "Two weeks ago · credited", amount: "+₹200" },
      { id: "b3", icon: "gift", title: "Festive week bonus", when: "Earlier this month · credited", amount: "+₹500" },
    ],
    coupons: [
      { id: "c1", big: "₹100", small: "OFF", title: "On bills of ₹499+ at any Yulo Store", code: "YULO100", valid: "Valid till month end" },
      { id: "c2", big: "15%", small: "OFF", title: "Fresh fruits & vegetables", code: "YULOFRESH15", valid: "Valid for 2 weeks" },
      { id: "c3", big: "FREE", small: "DRINK", title: "1 L water + glucose at the Yulo counter", code: null, valid: "Show at the counter" },
    ],
    used: [{ id: "u1", big: "₹50", small: "OFF", title: "Weekly Top 10 coupon", detail: "Used earlier this month at a Yulo Store" }],
  };
}
