// The Android launch screen: plain brand orange, the same as the app's own splash that follows it
// (src/components/partner/Splash.jsx). Without this, Expo's template shows its placeholder logo
// there. Android 12 and later also put the app icon in the middle.
const { AndroidConfig, withAndroidColors, withAndroidStyles } = require("expo/config-plugins");

const { assignColorValue } = AndroidConfig.Colors;
const { assignStylesValue } = AndroidConfig.Styles;

const ORANGE = "#FF5F00"; // palette.orange in src/theme/tokens.js
const COLOR = "splashscreen_background";
const parent = { name: "Theme.App.SplashScreen", parent: "AppTheme" };

module.exports = function withLaunchScreen(config) {
  config = withAndroidColors(config, (cfg) => {
    cfg.modResults = assignColorValue(cfg.modResults, { name: COLOR, value: ORANGE });
    return cfg;
  });
  return withAndroidStyles(config, (cfg) => {
    for (const [name, targetApi] of [["android:windowBackground"], ["android:windowSplashScreenBackground", "31"]]) {
      cfg.modResults = assignStylesValue(cfg.modResults, { add: true, parent, name, value: `@color/${COLOR}`, targetApi });
    }
    // The app's own window, seen until the first screen draws. Left alone it follows the phone's
    // theme, so a phone in dark mode flashes dark grey between the launch screen and the splash.
    cfg.modResults = assignStylesValue(cfg.modResults, {
      add: true,
      parent: { name: "AppTheme" },
      name: "android:windowBackground",
      value: `@color/${COLOR}`,
    });
    return cfg;
  });
};
