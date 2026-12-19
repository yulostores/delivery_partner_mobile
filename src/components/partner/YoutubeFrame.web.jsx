import { useEffect, useRef } from "react";

import { playerHtml, playerMessage } from "@/lib/youtubePlayer";

// Browser version of YoutubeFrame: the same player page in an iframe.
export default function YoutubeFrame({ youtubeId, title, autoplay, onMessage }) {
  const frame = useRef(null);
  const handler = useRef(onMessage);
  useEffect(() => {
    handler.current = onMessage;
  });
  useEffect(() => {
    const listen = (e) => {
      if (e.source === frame.current?.contentWindow) handler.current(playerMessage(e.data));
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);

  return (
    <iframe
      ref={frame}
      title={title}
      srcDoc={playerHtml(youtubeId, { autoplay, origin: window.location.origin })}
      allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
      allowFullScreen
      style={{ border: 0, width: "100%", height: "100%" }}
    />
  );
}
