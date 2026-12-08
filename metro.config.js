const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

// inlineRem 16: NativeWind defaults to 14 on native, which rendered every rem-based class
// (h-16, px-6, gap-3…) at 87.5% of its web / prototype / Figma size on phones.
module.exports = withNativeWind(config, { input: "./global.css", inlineRem: 16 });
