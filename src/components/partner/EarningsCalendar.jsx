import { useEffect, useRef } from "react";
import { View } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";

import { cn } from "@/lib/utils";
import { PressableScale } from "@/motion";
import Sheet from "@/components/ui/Sheet";
import SmallButton from "@/components/ui/SmallButton";
import Text from "@/components/ui/Text";
import { monthLabel, sameDay, startOfDay } from "@/lib/earningsView";
import { palette } from "@/theme/tokens";

// "See earnings for" sheet (prototype `#calSheet`; spec "Date picker"). Quick picks (Today,
// Yesterday, This week, This month — the one in view is filled), then one month's grid starting
// on Monday. Each day shows what it earned in green, or "—". Today has an orange ring, the
// picked day is filled orange, future days are
// disabled. Tapping a day shows it and closes the sheet 180 ms later.
//
// The arrows move between months, back to the rider's first delivery (client, 2026-12-20). The
// button under the grid opens the whole month.

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const PICK_CLOSE_MS = 180;
const GRID_HEIGHT = 6 * 52; // six weeks, so the arrows stay put between months

const rupees = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function Quick({ label, on, disabled, onPress }) {
  return (
    <PressableScale kind="small"
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: on, disabled }}
      accessibilityLabel={label}
      className={cn(
        "h-11 flex-1 items-center justify-center rounded-full border",
        on ? "border-primary bg-primary" : "border-border bg-card",
        disabled && "opacity-40",
      )}
    >
      <Text className={cn("font-jakarta-semibold text-caption", on ? "text-white" : "text-foreground")} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

function Arrow({ icon: Icon, label, disabled, onPress }) {
  return (
    <PressableScale
      kind="round"
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={label}
      className={cn("size-11 items-center justify-center rounded-full bg-secondary", disabled && "opacity-40")}
    >
      <Icon size={20} color={palette.ink} strokeWidth={1.8} />
    </PressableScale>
  );
}

// `days` is the shown month's, from dayBars(); `status` is "loading" | "error" | "ready".
export default function EarningsCalendar({
  open,
  onClose,
  month,
  days,
  status,
  onRetry,
  canPrev,
  canNext,
  onMonth,
  onSeeMonth,
  view,
  selected,
  onQuick,
  onPickDay,
  now = new Date(),
}) {
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const lead = (month.getDay() + 6) % 7; // blanks before the 1st (Monday start)
  const yesterday = startOfDay(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  const yesterdayOn = view === "day" && selected && sameDay(selected, yesterday);

  function pick(date) {
    onPickDay(date);
    clearTimeout(timer.current);
    timer.current = setTimeout(onClose, PICK_CLOSE_MS);
  }

  return (
    <Sheet open={open} onClose={onClose} accessibilityLabel="See earnings for">
      <Text accessibilityRole="header" className="font-jakarta-bold text-title text-foreground">
        See earnings for
      </Text>

      <View className="mb-[14px] mt-3 flex-row gap-1.5">
        <Quick label="Today" on={view === "today"} onPress={() => onQuick("today")} />
        <Quick
          label="Yesterday"
          on={yesterdayOn}
          onPress={() => pick(yesterday)}
        />
        <Quick label="This week" on={view === "weekly"} onPress={() => onQuick("weekly")} />
        <Quick label="This month" on={view === "monthly"} onPress={() => onQuick("monthly")} />
      </View>

      <View className="mb-2 flex-row items-center justify-between gap-2">
        <Arrow icon={ChevronLeft} label="Previous month" disabled={!canPrev} onPress={() => onMonth(-1)} />
        <Text accessibilityLiveRegion="polite" className="flex-1 text-center font-jakarta-bold text-label text-foreground">
          {monthLabel(month)}
        </Text>
        <Arrow icon={ChevronRight} label="Next month" disabled={!canNext} onPress={() => onMonth(1)} />
      </View>

      <View className="flex-row pb-1">
        {WEEKDAYS.map((w, i) => (
          <Text key={i} className="flex-1 text-center font-jakarta-semibold text-caption text-ink-2">
            {w}
          </Text>
        ))}
      </View>

      <View className="flex-row flex-wrap content-start" style={{ minHeight: GRID_HEIGHT }}>
        {Array.from({ length: lead }).map((_, i) => (
          <View key={`b${i}`} style={{ width: `${100 / 7}%` }} />
        ))}
        {days.map((d) => {
          const disabled = d.future;
          const isSel = view === "day" && selected && sameDay(selected, d.date);
          const total = d.future || status !== "ready" ? "" : d.value > 0 ? rupees(d.value) : "—";
          return (
            <View key={d.key} style={{ width: `${100 / 7}%` }} className="p-0.5">
              <PressableScale kind="small"
                onPress={disabled ? undefined : () => pick(d.date)}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityState={{ selected: !!isSel, disabled }}
                accessibilityLabel={`${d.name}${d.future || status !== "ready" ? "" : `, ${d.value > 0 ? rupees(d.value) : "no earnings"}`}`}
                className={cn(
                  "h-12 items-center justify-center rounded-tile",
                  isSel ? "bg-primary" : d.now ? "border-[1.5px] border-primary" : "",
                )}
              >
                <Text
                  className={cn(
                    "font-jakarta-bold text-[15px] leading-[17px]",
                    isSel ? "text-white" : disabled ? "text-border-strong" : "text-foreground",
                  )}
                >
                  {d.date.getDate()}
                </Text>
                {total ? (
                  <Text
                    className={cn(
                      "font-jakarta-semibold text-[10.5px] leading-[12px]",
                      isSel ? "text-white" : d.value > 0 ? "text-success-strong" : "text-ink-2",
                    )}
                    numberOfLines={1}
                  >
                    {total}
                  </Text>
                ) : null}
              </PressableScale>
            </View>
          );
        })}
      </View>

      {status === "error" ? (
        <PressableScale kind="small" onPress={onRetry} accessibilityRole="button" className="mt-1 min-h-11 justify-center">
          <Text className="text-center font-jakarta-semibold text-caption text-destructive">Couldn’t load this month. Tap to retry.</Text>
        </PressableScale>
      ) : (
        <Text className="mt-[10px] text-center font-jakarta-medium text-caption text-ink-2">
          {status === "loading" ? "Loading this month…" : "Tap a day to see what you earned"}
        </Text>
      )}
      <SmallButton className="mt-3" onPress={onSeeMonth}>
        {`See all of ${monthLabel(month)}`}
      </SmallButton>
    </Sheet>
  );
}
