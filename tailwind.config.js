const { colors, radii, fontSize } = require("./src/theme/tokens");

const px = (map) => Object.fromEntries(Object.entries(map).map(([k, v]) => [k, `${v}px`]));

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.js", "./src/**/*.{js,jsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      // All colours, radii and type sizes come from src/theme/tokens.js, so classes and
      // JS-side animation values share one source. Edit tokens.js, not this file.
      colors,
      borderRadius: px(radii),
      fontSize,
      // Static per-weight Google Font files (not a variable font), so weight
      // is selected via fontFamily, not the fontWeight CSS property — see
      // src/components/ui/Text.jsx for how these get applied by default.
      fontFamily: {
        jakarta: ["PlusJakartaSans_400Regular"],
        "jakarta-medium": ["PlusJakartaSans_500Medium"],
        "jakarta-semibold": ["PlusJakartaSans_600SemiBold"],
        "jakarta-bold": ["PlusJakartaSans_700Bold"],
        "jakarta-extrabold": ["PlusJakartaSans_800ExtraBold"],
      },
    },
  },
  plugins: [],
};
