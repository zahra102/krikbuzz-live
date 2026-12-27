
import { useCallback, useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function Leaderboard() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLeaderboard = useCallback(async () => {
    try {
      const response = await fetch(
        `${API_URL}/api/matches/demo/leaderboard`
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load leaderboard.");
      }

      setEntries(result.entries || []);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load leaderboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLeaderboard();

    const interval = setInterval(loadLeaderboard, 10000);

    const handlePredictionSubmitted = () => {
      loadLeaderboard();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        loadLeaderboard();
      }
    };

    window.addEventListener(
      "krikbuzz:prediction-submitted",
      handlePredictionSubmitted
    );

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      clearInterval(interval);

      window.removeEventListener(
        "krikbuzz:prediction-submitted",
        handlePredictionSubmitted
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, [loadLeaderboard]);

  return (
    <section className="section-card leaderboard-card">
      <div className="section-heading">
        <div>
          <span className="eyebrow">COMPETE WITH FANS</span>
          <h3>Leaderboard</h3>
        </div>
        <span className="feed-icon">🏆</span>
      </div>

      {loading ? (
        <p className="stats-empty">Loading leaderboard...</p>
      ) : error ? (
        <p className="analysis-error" role="alert">
          {error}
        </p>
      ) : entries.length === 0 ? (
        <p className="stats-empty">
          No points yet. Submit a prediction to get started!
        </p>
      ) : (
        <div className="leaderboard-list">
          {entries.map((entry) => (
            <div className="leaderboard-item" key={entry.userId}>
              <span className="leaderboard-rank">
                {entry.rank}
              </span>

              <strong>{entry.name}</strong>

              <span className="leaderboard-points">
                {entry.points} pts
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
