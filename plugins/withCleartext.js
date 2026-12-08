// Allows plain-HTTP requests in release builds, but only when the build sets YULO_ALLOW_HTTP=1
// (the "local-backend" EAS profile, which talks to a backend on http://localhost:3000 through
// `adb reverse`). Every other build is left alone, so production stays HTTPS-only.
const { withAndroidManifest } = require("expo/config-plugins");

module.exports = function withCleartext(config) {
  if (process.env.YULO_ALLOW_HTTP !== "1") return config;
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (app) app.$["android:usesCleartextTraffic"] = "true";
    return cfg;
  });
};
