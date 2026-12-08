import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react-native";

import { cn } from "@/lib/utils";
import { palette } from "@/theme/tokens";
import Sheet from "./Sheet";
import Text from "./Text";

// Custom-built rather than @react-native-community/datetimepicker: that module has no web
// platform support at all (iOS/Android/Windows only per its own docs), and this app ships a real
// web build (package.json's `web`/`build:web` scripts via react-native-web) — a native-only picker
// would leave the DOB field broken there. This one is plain View/Pressable/Text, so it renders
// identically everywhere the rest of the app's custom controls (SegmentedControl, etc.) do.

const MONTH_LABELS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

const pad = (n) => String(n).padStart(2, "0");

// Local-calendar-date formatting, deliberately not toISOString(): that converts to UTC, which
// shifts the date backward by a day for any local midnight east of UTC (this app's primary
// timezone, IST, included) — e.g. a picked "1 Jan" would round-trip as "31 Dec".
export function toDateOnlyString(date) {
  if (!date) return undefined;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatDisplay(date) {
  return `${pad(date.getDate())} ${MONTH_LABELS[date.getMonth()].slice(0, 3)} ${date.getFullYear()}`;
}

function isSameDay(a, b) {
  return !!a && !!b
    && a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate();
}

function stripTime(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// 6 rows x 7 cols, `null` for the leading/trailing blanks outside the month.
function buildMonthGrid(year, month) {
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Array(firstWeekday).fill(null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export default function DatePickerField({
  value,
  onChange,
  placeholder = "Select date",
  minimumDate,
  maximumDate,
  className,
}) {
  const today = new Date();

  function isDisabled(date) {
    if (minimumDate && date < stripTime(minimumDate)) return true;
    if (maximumDate && date > stripTime(maximumDate)) return true;
    return false;
  }

  // A `value` outside [minimumDate, maximumDate] — e.g. legacy bad data saved before this picker
  // existed — must never seed which month/year the calendar opens on: that's how "January 112233"
  // happened, with the header stuck on a nonsense year the picker's own year list doesn't even
  // include. Treat it as if nothing were selected instead.
  const validValue = value && !isDisabled(stripTime(value)) ? value : null;

  // With nothing chosen yet, open on today — pulled into the allowed range. Opening on
  // maximumDate suited a date of birth (latest allowed = 18 years ago) but put an insurance
  // expiry, allowed up to 20 years ahead, on a calendar two decades out.
  const startView = () => {
    if (validValue) return validValue;
    if (maximumDate && today > maximumDate) return maximumDate;
    if (minimumDate && today < minimumDate) return minimumDate;
    return today;
  };

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState("days"); // "days" | "years"
  const [viewYear, setViewYear] = useState(() => startView().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => startView().getMonth());

  function openPicker() {
    const base = startView();
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    setMode("days");
    setOpen(true);
  }

  function changeMonth(delta) {
    let month = viewMonth + delta;
    let year = viewYear;
    if (month < 0) {
      month = 11;
      year -= 1;
    } else if (month > 11) {
      month = 0;
      year += 1;
    }
    setViewMonth(month);
    setViewYear(year);
  }

  function selectDay(day) {
    if (!day) return;
    const picked = new Date(viewYear, viewMonth, day);
    if (isDisabled(picked)) return;
    onChange(picked);
    setOpen(false);
  }

  const minYear = minimumDate ? minimumDate.getFullYear() : today.getFullYear() - 100;
  const maxYear = maximumDate ? maximumDate.getFullYear() : today.getFullYear();
  const years = [];
  for (let year = maxYear; year >= minYear; year--) years.push(year);

  const cells = buildMonthGrid(viewYear, viewMonth);

  return (
    <>
      {/* Looks like an Input (prototype `.inp`): calendar icon, value, chevron. */}
      <Pressable
        onPress={openPicker}
        accessibilityRole="button"
        accessibilityLabel={validValue ? `${placeholder}: ${formatDisplay(validValue)}` : placeholder}
        className={cn(
          "h-[52px] w-full flex-row items-center gap-[10px] rounded-input border border-border bg-card px-4",
          open && "border-primary",
          className,
        )}
      >
        <Calendar size={20} color={palette.ink3} strokeWidth={1.8} />
        <Text
          className={cn("flex-1 font-jakarta-medium text-body", validValue ? "text-foreground" : "text-faint")}
          numberOfLines={1}
        >
          {validValue ? formatDisplay(validValue) : placeholder}
        </Text>
        <ChevronDown size={20} color={palette.ink3} strokeWidth={1.8} />
      </Pressable>

      <Sheet open={open} onClose={() => setOpen(false)} accessibilityLabel={placeholder}>
        <View className="gap-4">
          {mode === "days" ? (
            <>
              <View className="flex-row items-center justify-between">
                <Pressable
                  onPress={() => changeMonth(-1)}
                  accessibilityRole="button"
                  accessibilityLabel="Previous month"
                  className="size-11 items-center justify-center rounded-full bg-secondary"
                >
                  <ChevronLeft size={20} color={palette.ink} strokeWidth={1.8} />
                </Pressable>
                <Pressable
                  onPress={() => setMode("years")}
                  accessibilityRole="button"
                  accessibilityHint="Choose a year"
                  className="flex-row items-center gap-1 rounded-full px-3 py-2"
                >
                  <Text className="font-jakarta-bold text-heading text-foreground">
                    {MONTH_LABELS[viewMonth]} {viewYear}
                  </Text>
                  <ChevronDown size={16} color={palette.ink2} strokeWidth={1.8} />
                </Pressable>
                <Pressable
                  onPress={() => changeMonth(1)}
                  accessibilityRole="button"
                  accessibilityLabel="Next month"
                  className="size-11 items-center justify-center rounded-full bg-secondary"
                >
                  <ChevronRight size={20} color={palette.ink} strokeWidth={1.8} />
                </Pressable>
              </View>

              <View className="flex-row">
                {WEEKDAY_LABELS.map((label, i) => (
                  <View key={i} className="w-[14.28%] items-center">
                    <Text className="font-jakarta-semibold text-caption text-ink-2">{label}</Text>
                  </View>
                ))}
              </View>

              <View className="flex-row flex-wrap">
                {cells.map((day, i) => {
                  const cellDate = day ? new Date(viewYear, viewMonth, day) : null;
                  const selected = isSameDay(cellDate, validValue);
                  const disabled = !cellDate || isDisabled(cellDate);
                  return (
                    <View key={i} className="w-[14.28%] items-center py-0.5">
                      {day && (
                        <Pressable
                          onPress={() => selectDay(day)}
                          disabled={disabled}
                          accessibilityRole="button"
                          accessibilityState={{ selected, disabled }}
                          accessibilityLabel={`${day} ${MONTH_LABELS[viewMonth]} ${viewYear}`}
                          className={cn("size-11 items-center justify-center rounded-tile", selected && "bg-primary")}
                        >
                          <Text
                            className={cn(
                              "text-label",
                              selected
                                ? "font-jakarta-bold text-white"
                                : disabled
                                  ? "text-border-strong"
                                  : "font-jakarta-medium text-foreground",
                            )}
                          >
                            {day}
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  );
                })}
              </View>
            </>
          ) : (
            <>
              <Text className="text-center font-jakarta-bold text-heading text-foreground">Select year</Text>
              <ScrollView className="max-h-[300px]" contentContainerClassName="gap-1">
                {years.map((year) => {
                  const selected = year === viewYear;
                  return (
                    <Pressable
                      key={year}
                      onPress={() => {
                        setViewYear(year);
                        setMode("days");
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      className={cn("h-11 items-center justify-center rounded-tile", selected && "bg-primary-tint")}
                    >
                      <Text
                        className={cn(
                          "text-body",
                          selected ? "font-jakarta-bold text-primary-pressed" : "font-jakarta-medium text-foreground",
                        )}
                      >
                        {year}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          )}
        </View>
      </Sheet>
    </>
  );
}
