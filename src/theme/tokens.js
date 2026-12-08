// Design tokens: the one source of truth for colour, shape and type.
//
// tailwind.config.js reads this file, so NativeWind classes (bg-primary, rounded-card,
// text-title, …) and JS-side values (reanimated colour interpolation, SVG fills, shadows) can
// never drift apart. Values come from the Rider prototype (QA v3); the prototype's CSS variable
// name is noted next to each one. Never put a hex value in a screen: add a token here instead.
//
// CommonJS on purpose: tailwind.config.js `require`s it, and Metro imports it fine too.

const palette = {
  orange: "#FF5F00", //       --o   brand
  orangePressed: "#D9480F", // --o7  pressed button, orange text on light backgrounds
  orangeBorder: "#F0592A", //  --o4  secondary-button border, dashed borders
  orangeSoft: "#F7C9B8", //    --o2  chart bars that aren't highlighted
  orangeTint: "#FDEEE6", //    --o5  selected option, tinted chips
  orangeLight: "#F2A459", //         Figma primary-300: orange text on the dark amount card
  orangeWash: "#FDF6F3", //          OTP keypad background

  ink: "#1A1A1A", //   --k   main text, dark cards, scrim, toast
  ink2: "#666666", //  --k2  secondary text
  ink3: "#999999", //  --k3  tertiary text, inactive tabs

  bg: "#FAFAF8", //    --bg  screen background
  white: "#FFFFFF", // --c   cards, sheets
  line: "#E8E2D9", //  --ln  borders, dividers, disabled button
  line2: "#D7D7D7", // --ln2 strong borders, sheet handle, radio
  neutral: "#F5F5F5", // --nb neutral buttons, round icon buttons

  green: "#22A853", //      --g
  greenTint: "#E8F8ED", //  --g1
  greenStrong: "#17803D", // --g7
  amber: "#F59E0B", //      --y
  amberTint: "#FFF8E1", //  --y1
  amberStrong: "#B45309", // --y7
  red: "#E53E3E", //        --r
  redTint: "#FCE8E8", //    --r1
  redStrong: "#B91C1C", //  --r7
  blue: "#3B73D4", //       --b
  blueTint: "#E8F0FE", //   --b1
  blueStrong: "#1E4E8C", // --b7

  teal: "#0E7C7B", //       Yulo rewards card
  tealTint: "#E6F4F3", //   coupon stub
  tealStrong: "#0B5E5D", // coupon text, copy button
  tealDash: "#7DC4C3", //   coupon dashed border

  // White over the orange hero / splash
  onBrandRing: "rgba(255,255,255,0.08)", //  decorative circles
  onBrandChip: "rgba(255,255,255,0.18)", //  perk chips
  onBrandMuted: "rgba(255,255,255,0.85)", // secondary text

  medalGold: "#E9A800", //   Top 10 podium #1
  medalSilver: "#9AA5B1", // Top 10 podium #2
  medalBronze: "#C27A45", // Top 10 podium #3
  medalText: "#FFB27A", //   "N more for top 10" on the dark rank bar

  camera: "#0E0D0C", //     full-screen camera background
  photo: "#2A2420", //      photo thumbnail / viewfinder placeholder
};

// Avatar backgrounds for other riders (Crew): decorative, one per person, never a status.
const avatarColors = ["#7C3AED", "#1E4E8C", "#17803D", "#B45309", "#BE185D", "#0E7C7B", "#D9480F", "#3B73D4"];

// Semantic names used as Tailwind colours. The names that existed before the redesign
// (primary, muted, success, …) are kept so current screens keep working.
const colors = {
  background: palette.bg,
  foreground: palette.ink,
  card: { DEFAULT: palette.white, foreground: palette.ink },
  border: { DEFAULT: palette.line, strong: palette.line2 },
  "border-strong": palette.line2, // older class name, same value as border-strong

  primary: {
    DEFAULT: palette.orange,
    pressed: palette.orangePressed,
    hover: palette.orangeBorder, // older name for --o4
    border: palette.orangeBorder,
    soft: palette.orangeSoft,
    light: palette.orangeLight,
    tint: palette.orangeTint,
    wash: palette.orangeWash,
    foreground: palette.white,
  },
  secondary: { DEFAULT: palette.neutral, foreground: palette.ink },
  muted: { DEFAULT: palette.neutral, foreground: palette.ink2 },
  faint: palette.ink3,
  ink: { DEFAULT: palette.ink, 2: palette.ink2, 3: palette.ink3 },

  success: { DEFAULT: palette.green, tint: palette.greenTint, strong: palette.greenStrong, foreground: palette.white },
  warning: { DEFAULT: palette.amber, tint: palette.amberTint, strong: palette.amberStrong, foreground: palette.ink },
  destructive: { DEFAULT: palette.red, tint: palette.redTint, strong: palette.redStrong, foreground: palette.white },
  info: { DEFAULT: palette.blue, tint: palette.blueTint, strong: palette.blueStrong, foreground: palette.white },
  rewards: { DEFAULT: palette.teal, tint: palette.tealTint, strong: palette.tealStrong, dash: palette.tealDash },

  onbrand: { ring: palette.onBrandRing, chip: palette.onBrandChip, muted: palette.onBrandMuted },

  camera: palette.camera,
  photo: palette.photo,
};

// Corner radii (px). Used as rounded-tile, rounded-card, …
const radii = {
  chip: 8, //    small code / stamp labels
  tile: 12, //   40×40 icon tiles, keypad keys
  input: 14, //  inputs, OTP and code boxes, stat boxes
  card: 16, //   cards, buttons, options
  hero: 20, //   header card, dark banner, dark money card
  panel: 24, //  earnings hero, Yulo rewards card
  sheet: 28, //  bottom sheets (top corners), home sheet
};

// Type scale: [size, { lineHeight, letterSpacing }]. Pick the weight with the font-jakarta-*
// classes; the font is a set of static files, so fontWeight does nothing (see ui/Text.jsx).
const fontSize = {
  money: ["40px", { lineHeight: "44px", letterSpacing: "-1.6px" }], //   .big   (800)
  display: ["32px", { lineHeight: "40px", letterSpacing: "-0.48px" }], // .h1    (800)
  title: ["22px", { lineHeight: "26px" }], //                            .h2    (700)
  heading: ["18px", { lineHeight: "22px" }], //                          .h3    (700)
  body: ["16px", { lineHeight: "22px" }], //                             inputs, buttons
  label: ["14px", { lineHeight: "20px" }], //                            .lb (600) / .mt (400)
  caption: ["12px", { lineHeight: "16px" }], //                          .mc (500), chips (600)
};

// Font family per weight, for places that can't use a class (SVG text, animated text).
const fonts = {
  regular: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semibold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
  extrabold: "PlusJakartaSans_800ExtraBold",
};

// Shadows as React Native style objects (boxShadow needs the New Architecture, which this
// app runs). Spread into `style`: <View style={shadows.card} />.
const shadows = {
  card: { boxShadow: "0px 1px 2px rgba(26,26,26,0.04), 0px 2px 8px rgba(26,26,26,0.06)" },
  button: { boxShadow: "0px 8px 20px rgba(255,95,0,0.28)" },
  buttonGreen: { boxShadow: "0px 8px 20px rgba(34,168,83,0.30)" },
  pressed: { boxShadow: "0px 2px 8px rgba(26,26,26,0.08)" },
  header: { boxShadow: "0px 6px 20px rgba(26,26,26,0.08)" },
  sheet: { boxShadow: "0px -6px 28px rgba(26,26,26,0.12)" },
  floating: { boxShadow: "0px 4px 12px rgba(26,26,26,0.12)" },
  toast: { boxShadow: "0px 8px 24px rgba(0,0,0,0.20)" },
  logo: { boxShadow: "0px 12px 32px rgba(122,46,10,0.25)" },
  focus: { boxShadow: "0px 0px 0px 4px rgba(255,95,0,0.12)" }, // focused input ring
  thumb: { boxShadow: "0px 2px 6px rgba(26,26,26,0.10)" }, //    segmented-control thumb
  key: { boxShadow: "0px 1px 0px rgba(0,0,0,0.06)" }, //          keypad keys
};

// Fixed sizes from the prototype (px).
const sizes = {
  screenPadding: 24,
  headerInset: 16,
  button: 54,
  input: 52,
  tile: 40,
  menuTile: 32,
  roundButton: 42,
  backButton: 40,
  minTap: 44,
  tabBar: 86,
  sheetHandle: { width: 36, height: 4 },
};

// Opacity of the black scrim behind sheets (spec: 40%).
const scrimOpacity = 0.4;

module.exports = { palette, avatarColors, colors, radii, fontSize, fonts, shadows, sizes, scrimOpacity };
