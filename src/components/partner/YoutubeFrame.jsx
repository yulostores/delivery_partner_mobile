import { useEffect } from "react";
import { Linking } from "react-native";
import * as ScreenOrientation from "expo-screen-orientation";
import { WebView } from "react-native-webview";

import { PLAYER_ORIGIN, playerHtml, playerMessage } from "@/lib/youtubePlayer";
import { palette } from "@/theme/tokens";

// The player page in a WebView. YoutubeFrame.web.jsx is the browser version.

// Only the player itself loads in here; "Watch on YouTube", the channel and so on open outside.
function keepInside({ url, isTopFrame }) {
  if (isTopFrame === false || url.startsWith("about:") || url.startsWith(PLAYER_ORIGIN)) return true;
  if (/^https:\/\/www\.youtube(-nocookie)?\.com\/embed\//.test(url)) return true;
  if (/^https?:/.test(url)) Linking.openURL(url).catch(() => {});
  return false;
}

// Full screen turns the phone sideways, whatever its auto-rotate setting; the rest of the app is
// upright only (app.json `orientation`).
const turn = (sideways) =>
  ScreenOrientation.lockAsync(
    sideways ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP,
  ).catch(() => {});

export default function YoutubeFrame({ youtubeId, title, autoplay, onMessage }) {
  // Also upright again if the player goes away while in full screen.
  useEffect(() => () => void turn(false), []);

  function handleMessage(type) {
    if (type === "fullscreen" || type === "inline") turn(type === "fullscreen");
    else onMessage(type);
  }

  return (
    <WebView
      source={{ html: playerHtml(youtubeId, { autoplay }), baseUrl: PLAYER_ORIGIN }}
      originWhitelist={["*"]}
      onMessage={(e) => handleMessage(playerMessage(e.nativeEvent.data))}
      onError={() => onMessage("error")}
      // Android ends a WebView's process when memory is short; without this the app closes too.
      onRenderProcessGone={() => onMessage("error")}
      onShouldStartLoadWithRequest={keepInside}
      mediaPlaybackRequiresUserAction={false}
      allowsInlineMediaPlayback
      allowsFullscreenVideo
      setSupportMultipleWindows={false}
      scrollEnabled={false}
      accessibilityLabel={title}
      // Just under 1: at full opacity Android can crash when the screen animates out.
      style={{ flex: 1, backgroundColor: palette.ink, opacity: 0.99 }}
    />
  );
}
