import { useEffect, useRef, useState } from "react";
import { Share, View } from "react-native";
import { Check, Search, Share2 } from "lucide-react-native";

import Input from "@/components/ui/Input";
import Sheet from "@/components/ui/Sheet";
import SmallButton from "@/components/ui/SmallButton";
import Text from "@/components/ui/Text";
import { toast } from "@/components/ui/Toast";
import Avatar from "@/components/partner/Avatar";
import { isSearchable, searchRider, useCrew, useCrewActions } from "@/api/crew";
import { palette } from "@/theme/tokens";

// "Add a friend" sheet (prototype `#addSheet`; spec Flow 5): Empty → Typing → Found → Sent.
// Search is by a full 10-digit phone number or a 7-character crew code (the server never lists
// riders by partial match). The friend accepts in their own app; if they had already asked this
// rider, adding them accepts it at once. Below, the rider's own crew code with a Share button
// (no clipboard package; the share sheet has Copy).

export default function AddFriendSheet({ open, onClose }) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState(null);
  const [searching, setSearching] = useState(false);
  const [sent, setSent] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const seq = useRef(0);
  const crew = useCrew();
  const actions = useCrewActions();
  const code = crew.me?.code ?? "…";

  useEffect(() => {
    if (!open) {
      setQuery("");
      setFound(null);
      setSent(false);
      setSearchError(null);
    }
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    setSent(false);
    setSearchError(null);
    if (!isSearchable(q)) {
      seq.current += 1;
      setFound(null);
      setSearching(false);
      return undefined;
    }
    const mine = ++seq.current;
    setSearching(true);
    const id = setTimeout(async () => {
      try {
        const r = await searchRider(q);
        if (mine !== seq.current) return;
        setFound(r ?? false); // false = searched, nobody found
      } catch (err) {
        if (mine !== seq.current) return;
        setFound(null);
        setSearchError(err?.message ?? "Couldn’t search right now");
      } finally {
        if (mine === seq.current) setSearching(false);
      }
    }, 350);
    return () => clearTimeout(id);
  }, [query]);

  async function add() {
    if (!found || found.relation) return;
    try {
      const r = await actions.sendRequest(found.id);
      if (r?.status === "accepted") {
        toast(`You and ${found.name.split(" ")[0]} are now friends`);
        onClose();
      } else {
        setSent(true);
      }
    } catch (err) {
      toast(err?.message ?? "Couldn’t send the request — try again");
    }
  }

  const RELATION = {
    friend: "Already your friend",
    sent: "Request already sent",
    received: "Sent you a request — accept it in Friends",
    self: "That’s you",
  };

  return (
    <Sheet open={open} onClose={onClose} accessibilityLabel="Add a friend">
      <Text accessibilityRole="header" className="font-jakarta-bold text-title text-foreground">
        Add a friend
      </Text>
      <Text className="mb-[14px] mt-1 text-label text-ink-2">
        They'll see how many orders you deliver each day — never your earnings or location.
      </Text>

      <Input
        value={query}
        onChangeText={setQuery}
        placeholder="Phone number or crew code"
        icon={Search}
        autoFocus={open}
        autoCapitalize="characters"
        accessibilityLabel="Phone number or crew code"
      />

      <View className="mt-3 min-h-[56px] justify-center">
        {found ? (
          <View className="flex-row items-center gap-3">
            <Avatar initials={found.initials} color={found.color} />
            <View className="flex-1">
              <Text className="font-jakarta-semibold text-label text-foreground">{found.name}</Text>
              <Text className="font-jakarta-medium text-caption text-ink-2">
                {RELATION[found.relation] ?? (sent ? "They’ll see it next time they open Crew" : "Yulo rider")}
              </Text>
            </View>
            {found.relation ? null : sent ? (
              <SmallButton variant="success" disabled icon={<Check size={16} color={palette.greenStrong} strokeWidth={2.4} />}>
                Request sent
              </SmallButton>
            ) : (
              <SmallButton variant="primary" disabled={actions.pending} onPress={add}>
                Add
              </SmallButton>
            )}
          </View>
        ) : (
          <Text className="font-jakarta-medium text-caption text-ink-2">
            {searching
              ? "Searching…"
              : searchError
                ? searchError
                : found === false
                  ? "No Yulo rider with that number or code"
                  : query.trim().length
                    ? "Type the full 10-digit number or 7-character code"
                    : "Search by phone number or crew code"}
          </Text>
        )}
      </View>

      <View className="mb-[10px] mt-4 flex-row items-center gap-[10px]">
        <View className="h-px flex-1 bg-border" />
        <Text className="font-jakarta-medium text-caption text-ink-2">or share your crew code</Text>
        <View className="h-px flex-1 bg-border" />
      </View>
      <View className="flex-row items-center justify-between rounded-input bg-background px-[14px] py-3">
        <Text className="font-jakarta-bold text-heading tracking-[2px] text-foreground">{code}</Text>
        <SmallButton
          icon={<Share2 size={16} color={palette.ink} strokeWidth={1.8} />}
          disabled={!crew.me?.code}
          onPress={() => Share.share({ message: `Add me to your Yulo crew — my code is ${code}` }).catch(() => {})}
          accessibilityLabel={`Share crew code ${code}`}
        >
          Share
        </SmallButton>
      </View>
    </Sheet>
  );
}
