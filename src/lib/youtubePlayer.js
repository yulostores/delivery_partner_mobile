// The page the training video player loads: YouTube's own player, full size, reporting
// "ready" / "ended" / "error", and "fullscreen" / "inline", to the app. Shared by the native player
// (WebView) and the web one.

// YouTube refuses to play (error 153) without a referring page, so the WebView's page is given one:
// the app's package name as an address, as YouTube asks apps to do.
export const PLAYER_ORIGIN = "https://com.yulostores.delivery";

export const isYoutubeId = (id) => /^[\w-]{11}$/.test(id ?? "");
export const youtubeUrl = (id) => `https://www.youtube.com/watch?v=${id}`;
export const youtubeThumbnail = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

/** `id` must already have passed isYoutubeId: it goes into the page's script. */
export const playerHtml = (id, { autoplay = false, origin = PLAYER_ORIGIN } = {}) => `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}#p,iframe{position:absolute;inset:0;width:100%;height:100%;border:0}</style>
</head>
<body>
<div id="p"></div>
<script>
function send(type) {
  var message = JSON.stringify({ yuloPlayer: type });
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(message);
  else window.parent.postMessage(message, "*");
}
document.addEventListener("fullscreenchange", function () {
  send(document.fullscreenElement ? "fullscreen" : "inline");
});
function onYouTubeIframeAPIReady() {
  new YT.Player("p", {
    videoId: ${JSON.stringify(id)},
    playerVars: { playsinline: 1, rel: 0, autoplay: ${autoplay ? 1 : 0}, origin: ${JSON.stringify(origin)} },
    events: {
      onReady: function () { send("ready"); },
      onStateChange: function (e) { if (e.data === 0) send("ended"); },
      onError: function () { send("error"); }
    }
  });
}
</script>
<script src="https://www.youtube.com/iframe_api" onerror="send('error')"></script>
</body>
</html>`;

/** "ready" | "ended" | "error" | "fullscreen" | "inline", or null for a message that isn't the player's. */
export const playerMessage = (data) => {
  try {
    return JSON.parse(data)?.yuloPlayer ?? null;
  } catch {
    return null;
  }
};
