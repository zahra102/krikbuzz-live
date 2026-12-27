
import { useEffect, useRef } from "react";

export function useMatchSocket(
  matchId = "demo",
  since = 0,
  onBall,
  onReset
) {
  const ref = useRef(null);

  useEffect(() => {
    const url =
      `${import.meta.env.VITE_WS_URL || "ws://localhost:5000/ws"}` +
      `?matchId=${encodeURIComponent(matchId)}&since=${since}`;

    const ws = new WebSocket(url);

    ref.current = ws;

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        if (data.type === "ball") {
          onBall?.(data);
        }

        if (data.type === "match_reset") {
          onReset?.(data);
        }
      } catch (error) {
        console.error("WebSocket message error:", error);
      }
    };

    ws.onerror = (error) => {
      console.error("Match WebSocket error:", error);
    };

    return () => {
      ws.close();
    };
  }, [matchId, since, onBall, onReset]);

  return ref;
}
