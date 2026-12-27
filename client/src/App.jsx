
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PredictionPanel from "./components/predictions/PredictionPanel";
import Leaderboard from "./components/predictions/Leaderboard";
import ChatPanel from "./components/chat/ChatPanel";
import AskMatch from "./components/ai/AskMatch";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:5000/ws";
const MATCH_ID = "demo";

const initialScore = {
  runs: 0,
  wickets: 0,
  overs: "0.0",
  runRate: 0,
  innings: 1,
  seq: 0,
  status: "CONNECTING",
  result: null
};

function formatOver(ball) {
  return `${ball.over}.${ball.ball}`;
}

function ballLabel(ball) {
  if (ball.isWicket) return "W";
  if (ball.extraType === "wide") return "Wd";
  if (ball.extraType === "no-ball") return "Nb";
  if ((ball.batterRuns ?? ball.runs) === 4) return "4";
  if ((ball.batterRuns ?? ball.runs) === 6) return "6";
  return String((ball.batterRuns ?? ball.runs ?? 0) + (ball.extras || 0));
}

function ballClass(ball) {
  if (ball.isWicket) return "ball-wicket";
  if ((ball.batterRuns ?? ball.runs) === 6) return "ball-six";
  if ((ball.batterRuns ?? ball.runs) === 4) return "ball-four";
  return "ball-normal";
}

async function apiRequest(path) {
  const response = await fetch(`${API_URL}${path}`);
  if (!response.ok) throw new Error(`API request failed: ${response.status}`);
  return response.json();
}

function App() {
  const lastReceivedSeqRef = useRef(0);
  const [score, setScore] = useState(initialScore);
  const [deliveries, setDeliveries] = useState([]);
  const [aiCommentary, setAiCommentary] = useState({});
  const [aiBallInsights, setAiBallInsights] = useState({});
  const [connection, setConnection] = useState("Connecting");
  const [activeTab, setActiveTab] = useState("Commentary");
  const [liveChatMessages, setLiveChatMessages] = useState([]);

  const [selectedInnings, setSelectedInnings] = useState(1);
  const [scorecard, setScorecard] = useState(null);
  const [scorecardLoading, setScorecardLoading] = useState(false);
  const [scorecardError, setScorecardError] = useState("");
  const [analysis, setAnalysis] = useState(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState("");
  const [analysisMeta, setAnalysisMeta] = useState(null);

  // Keep the WebSocket listener current without reconnecting when tabs change.
  const latestViewRef = useRef({
    activeTab,
    selectedInnings,
    scoreInnings: score.innings
  });

  latestViewRef.current = {
    activeTab,
    selectedInnings,
    scoreInnings: score.innings
  };

  const generateAnalysis = useCallback(async () => {
    const innings = score.innings || 1;
    setAnalysisLoading(true);
    setAnalysisError("");

    try {
      const response = await fetch(`${API_URL}/api/matches/${MATCH_ID}/analysis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ innings })
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || `Analysis request failed: ${response.status}`);
      }
      setAnalysis(result.analysis);
      setAnalysisMeta({
        innings: result.innings,
        generatedAt: new Date().toLocaleTimeString(),
        score: score.runs + "/" + score.wickets,
        overs: score.overs
      });
    } catch (error) {
      console.error("Match analysis failed:", error);
      setAnalysisError(error.message || "Unable to generate match analysis.");
    } finally {
      setAnalysisLoading(false);
    }
  }, [score]);

  function renderMatchAnalysis() {
    return (
      <div className="analyst-panel">
        <div className="analyst-intro">
          <div>
            <span className="eyebrow">LIVE MATCH DATA INSIGHTS</span>
            <h3>Match Analyst</h3>
            <p>On-demand insights based on the match scorecard and recent deliveries.</p>
          </div>
          <button className="analyse-button" onClick={generateAnalysis} disabled={analysisLoading}>
            {analysisLoading ? "Analysing..." : analysis ? "Refresh analysis" : "Generate analysis"}
          </button>
        </div>

        {analysisError && <div className="analysis-error">{analysisError}</div>}
        {analysisLoading && (
          <div className="analysis-loading">
            <div className="analysis-spinner" />
            <strong>Analysing the innings...</strong>
            <span>This runs separately from live ball-by-ball commentary.</span>
          </div>
        )}

        {analysis && !analysisLoading && (
          <>
            {analysisMeta && (
              <div className="analysis-meta">
                <span>Generated for innings {analysisMeta.innings}</span>
                <span>Score at request: {analysisMeta.score} ({analysisMeta.overs} ov)</span>
                <span>{analysisMeta.generatedAt}</span>
              </div>
            )}
            <div className="analysis-grid">
              <article className="analysis-card analysis-featured">
                <span className="analysis-number">01</span>
                <div><span className="eyebrow">MATCH SITUATION</span><p>{analysis.matchSituation}</p></div>
              </article>
              <article className="analysis-card">
                <span className="analysis-number">02</span>
                <div><span className="eyebrow">BATTING ANALYSIS</span><p>{analysis.battingAnalysis}</p></div>
              </article>
              <article className="analysis-card">
                <span className="analysis-number">03</span>
                <div><span className="eyebrow">BOWLING ANALYSIS</span><p>{analysis.bowlingAnalysis}</p></div>
              </article>
              <article className="analysis-card">
                <span className="analysis-number">04</span>
                <div><span className="eyebrow">MOMENTUM</span><p>{analysis.momentum}</p></div>
              </article>
            </div>
            <p className="analysis-disclaimer">Automatically generated observations from verified match statistics. Refresh as the innings progresses.</p>
            {Array.isArray(analysis.highlights) && analysis.highlights.length > 0 && (
              <section className="analysis-highlights">
                <div className="stats-section-heading">
                  <div>
                    <span className="eyebrow">KEY MOMENTS</span>
                    <h4>Three innings highlights</h4>
                  </div>
                  <span>Statistical match summary</span>
                </div>

                <div className="highlights-list">
                  {analysis.highlights.map((highlight, index) => (
                    <article className="highlight-item" key={index}>
                      <span className="highlight-number">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <p>{highlight}</p>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {!analysis && !analysisLoading && !analysisError && (
          <div className="analysis-empty">
            <div className="analysis-empty-icon">✦</div>
            <strong>Your match analysis is ready when you are.</strong>
            <p>Select Generate analysis to review the latest scorecard and delivery statistics.</p>
          </div>
        )}
      </div>
    );
  }

  const loadScorecard = useCallback(async (innings, showLoading = true) => {
    if (showLoading) setScorecardLoading(true);
    setScorecardError("");

    try {
      const result = await apiRequest(
        `/api/matches/${MATCH_ID}/scorecard?innings=${innings}`
      );
      setScorecard(result.scorecard);
    } catch (error) {
      console.error("Scorecard loading failed:", error);
      setScorecardError("Unable to load scorecard. Please try again.");
    } finally {
      if (showLoading) setScorecardLoading(false);
    }
  }, []);

  useEffect(() => {
    // Load current score.
    apiRequest(`/api/matches/${MATCH_ID}/score`)
      .then((result) => setScore(result.score))
      .catch((error) => {
        console.error("Score loading failed:", error);
      });

    // Load ball history.
    apiRequest(`/api/matches/${MATCH_ID}/balls`)
      .then((result) => setDeliveries(result.balls || []))
      .catch((error) => {
        console.error("Ball history loading failed:", error);
      });

    // Retrieve saved analysis for both innings.
    async function loadSavedAnalysis() {
      try {
        const [firstInnings, secondInnings] = await Promise.all([
          apiRequest(`/api/matches/${MATCH_ID}/analysis?innings=1`),
          apiRequest(`/api/matches/${MATCH_ID}/analysis?innings=2`)
        ]);

        // Prefer the latest completed innings with saved analysis.
        const savedAnalysis =
          secondInnings.analysis || firstInnings.analysis;

        if (savedAnalysis) {
          setAnalysis(savedAnalysis);

          setAnalysisMeta({
            innings: savedAnalysis.innings,
            generatedAt: new Date(
              savedAnalysis.createdAt
            ).toLocaleTimeString(),
            score: "Completed innings",
            overs: "Final"
          });
        }
      } catch (error) {
        console.error("Saved AI analysis loading failed:", error);
      }
    }

    loadSavedAnalysis();
  }, []);

  useEffect(() => {
    if (activeTab === "Scorecard") {
      loadScorecard(selectedInnings);
    } else if (activeTab === "Stats") {
      loadScorecard(score.innings || 1);
    }
  }, [activeTab, selectedInnings, score.innings, loadScorecard]);

  useEffect(() => {
    let socket;
    let reconnectTimer;
    let stopped = false;

    function connect() {
      if (stopped) return;

      socket = new WebSocket(`${WS_URL}?matchId=${MATCH_ID}&since=${lastReceivedSeqRef.current}`);

      socket.onopen = () => setConnection("Connected");

      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);

          if (message.type === "connected") {
            setConnection("Live");

            // Restore saved AI analysis after reconnecting.
            (async () => {
              try {
                const [firstInnings, secondInnings] = await Promise.all([
                  apiRequest(`/api/matches/${MATCH_ID}/analysis?innings=1`),
                  apiRequest(`/api/matches/${MATCH_ID}/analysis?innings=2`)
                ]);

                const savedAnalysis =
                  secondInnings.analysis || firstInnings.analysis;

                if (savedAnalysis) {
                  setAnalysis(savedAnalysis);

                  setAnalysisMeta({
                    innings: savedAnalysis.innings,
                    generatedAt: new Date(
                      savedAnalysis.createdAt
                    ).toLocaleTimeString(),
                    score: "Completed innings",
                    overs: "Final"
                  });

                  setAnalysisError("");
                }
              } catch (error) {
                console.error("Reconnect analysis loading failed:", error);
              }
            })();

            return;
          }
          if (message.type === "match_reset") {
            console.log("New demo match started.");
            lastReceivedSeqRef.current = 0;

            setScore({
              ...initialScore,
              status: "LIVE"
            });

            setDeliveries([]);
            setAiCommentary({});
            setAiBallInsights({});
            setScorecard(null);
            setScorecardError("");
            setAnalysis(null);
            setAnalysisMeta(null);
            setAnalysisError("");
            setSelectedInnings(1);

            return;
          }

          if (message.type === "error") {
            console.error("WebSocket:", message.message);
            return;
          }

          // Fan chat messages arrive over this same match WebSocket.
          if (message.type === "chat_message") {
            if (message.message) {
              setLiveChatMessages((previous) => {
                if (previous.some((item) => item.id === message.message.id)) {
                  return previous;
                }
                return [...previous, message.message].slice(-50);
              });
            }
            return;
          }

          // AI commentary arrives separately from the ball event.
          if (message.type === "ai_commentary") {
            if (typeof message.commentary === "string" && message.commentary.trim()) {
              setAiCommentary((previous) => ({
                ...previous,
                [message.seq]: message.commentary.trim()
              }));
            }
            return;
          }
          // AI-generated analysis for an individual delivery.
          if (message.type === "ball_ai_insight") {
            if (typeof message.insight === "string" && message.insight.trim()) {
              setAiBallInsights((previous) => ({
                ...previous,
                [message.seq]: message.insight.trim()
              }));
            }
            return;
          }

          // Receive completed-innings AI match analysis.
          if (message.type === "match_analysis") {
            setAnalysis({
              matchSituation: message.matchSituation,
              battingAnalysis: message.battingAnalysis,
              bowlingAnalysis: message.bowlingAnalysis,
              momentum: message.momentum,
              highlights: message.highlights || []
            });

            setAnalysisMeta({
              innings: message.innings,
              generatedAt: message.createdAt
                ? new Date(message.createdAt).toLocaleTimeString()
                : new Date().toLocaleTimeString(),
              score: "Completed innings",
              overs: "Final"
            });

            setAnalysisError("");
            setAnalysisLoading(false);

            console.log(
              `Received AI analysis for innings ${message.innings}`
            );

            return;
          }
          if (message.type === "prediction_scored") {
            window.dispatchEvent(
              new CustomEvent("krikbuzz:prediction-submitted")
            );
            return;
          }

          if (message.type !== "ball") return;
          lastReceivedSeqRef.current = Math.max(lastReceivedSeqRef.current, Number(message.seq) || 0);

          setDeliveries((previous) => {
            if (previous.some((item) => item.seq === message.seq)) {
              return previous;
            }

            return [...previous, message].sort((a, b) => a.seq - b.seq);
          });

          if (message.score) {
            setScore({
              ...message.score,
              status: message.score.status || "LIVE"
            });
          }

          const currentView = latestViewRef.current;

          if (currentView.activeTab === "Scorecard") {
            loadScorecard(currentView.selectedInnings, false);
          } else if (currentView.activeTab === "Stats") {
            loadScorecard(
              message.score?.innings || currentView.scoreInnings || 1,
              false
            );
          }
        } catch (error) {
          console.error("Could not read match update:", error);
        }
      };

      socket.onclose = () => {
        setConnection("Reconnecting");
        if (!stopped) reconnectTimer = setTimeout(connect, 3000);
      };

      socket.onerror = () => setConnection("Connection issue");
    }

    connect();

    return () => {
      stopped = true;
      clearTimeout(reconnectTimer);
      if (socket) socket.close();
    };
  }, []);

  const recentDeliveries = useMemo(
    () => [...deliveries].reverse().slice(0, 12),
    [deliveries]
  );

  const currentOverBalls = useMemo(() => {
    const currentInnings = deliveries.filter(
      (ball) => ball.innings === score.innings
    );

    if (!currentInnings.length) return [];

    const latest = currentInnings[currentInnings.length - 1];

    return currentInnings
      .filter((ball) => ball.over === latest.over)
      .slice(-6);
  }, [deliveries, score.innings]);

  const lastBall = deliveries[deliveries.length - 1];

  const statsData = useMemo(() => {
    const inningsBalls = deliveries
      .filter((ball) => Number(ball.innings) === Number(score.innings))
      .sort((a, b) => Number(a.seq || 0) - Number(b.seq || 0));

    const overMap = new Map();

    inningsBalls.forEach((ball) => {
      const overNumber = Number(ball.over ?? 0);
      if (!overMap.has(overNumber)) {
        overMap.set(overNumber, {
          over: overNumber,
          runs: 0,
          wickets: 0,
          deliveries: 0
        });
      }

      const over = overMap.get(overNumber);
      const batterRuns = Number(ball.batterRuns ?? ball.runs ?? 0);
      const extras = Number(ball.extras || 0);

      over.runs += batterRuns + extras;
      over.wickets += ball.isWicket ? 1 : 0;
      over.deliveries += 1;
    });

    const overs = Array.from(overMap.values()).sort((a, b) => a.over - b.over);
    const maxOverRuns = Math.max(1, ...overs.map((item) => item.runs));
    const recent = inningsBalls.slice(-6);

    return {
      overs,
      maxOverRuns,
      recentRuns: recent.reduce(
        (total, ball) =>
          total + Number(ball.batterRuns ?? ball.runs ?? 0) + Number(ball.extras || 0),
        0
      ),
      recentWickets: recent.filter((ball) => ball.isWicket).length,
      recentBoundaries: recent.filter((ball) => {
        const runs = Number(ball.batterRuns ?? ball.runs ?? 0);
        return runs === 4 || runs === 6;
      }).length,
      recentDeliveryCount: recent.length,
      recentLegalBalls: recent.filter((ball) => ball.extraType !== "wide" && ball.extraType !== "no-ball").length
    };
  }, [deliveries, score.innings]);

  function renderStats() {
    const batting = scorecard?.batting || [];
    const bowling = scorecard?.bowling || [];
    const activeBatters = batting
      .filter((player) => Number(player.balls) > 0)
      .sort((a, b) => Number(b.runs) - Number(a.runs));
    const activeBowlers = bowling
      .filter((player) => Number(player.legalBalls) > 0)
      .sort((a, b) => Number(b.wickets) - Number(a.wickets));

    const maxBattingRuns = Math.max(1, ...activeBatters.map((player) => Number(player.runs) || 0));

    if (scorecardLoading && !scorecard) {
      return <div className="placeholder-panel">Loading match statistics...</div>;
    }

    return (
      <div className="stats-content">
        {scorecardError && (
          <p className="refresh-note">Player statistics could not be refreshed. Showing the last available data.</p>
        )}

        <div className="stats-grid">
          <div><span>Total runs</span><strong>{scorecard?.totalRuns ?? score.runs}</strong></div>
          <div><span>Wickets</span><strong>{scorecard?.totalWickets ?? score.wickets}</strong></div>
          <div><span>Run rate</span><strong>{Number(scorecard?.runRate ?? score.runRate ?? 0).toFixed(2)}</strong></div>
          <div><span>Overs</span><strong>{scorecard?.overs ?? score.overs}</strong></div>
        </div>

        <section className="stats-section">
          <div className="stats-section-heading">
            <div><span className="eyebrow">SCORING BREAKDOWN</span><h4>Runs per over</h4></div>
            <span>{statsData.overs.length} overs with deliveries</span>
          </div>
          {statsData.overs.length ? (
            <div className="over-chart">
              {statsData.overs.map((item) => (
                <div className="over-chart-item" key={item.over}>
                  <strong>{item.runs}</strong>
                  <div className="over-chart-track">
                    <div
                      className="over-chart-bar"
                      style={{ height: `${Math.max(5, (item.runs / statsData.maxOverRuns) * 100)}%` }}
                    />
                  </div>
                  <span>Over {item.over + 1}</span>
                  {item.wickets > 0 && <small>{item.wickets} W</small>}
                </div>
              ))}
            </div>
          ) : (
            <p className="stats-empty">Over-by-over data will appear as deliveries arrive.</p>
          )}
        </section>

        <section className="stats-section">
          <div className="stats-section-heading">
            <div><span className="eyebrow">PLAYER PERFORMANCE</span><h4>Batting contribution</h4></div>
            <span>{activeBatters.length} batters</span>
          </div>
          {activeBatters.length ? (
            <div className="performance-list">
              {activeBatters.map((player) => (
                <div className="performance-item" key={player.player?.id ?? player.player?.name}>
                  <div className="performance-info">
                    <strong>{player.player?.name || "Unknown batter"}</strong>
                    <span>{player.runs} runs · {player.balls} balls · SR {Number(player.strikeRate || 0).toFixed(2)}</span>
                  </div>
                  <div className="performance-track">
                    <div className="performance-bar batting-bar" style={{ width: `${(Number(player.runs || 0) / maxBattingRuns) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="stats-empty">Batting figures will appear when players face deliveries.</p>
          )}
        </section>

        <section className="stats-section">
          <div className="stats-section-heading">
            <div><span className="eyebrow">PLAYER PERFORMANCE</span><h4>Bowling performance</h4></div>
            <span>{activeBowlers.length} bowlers</span>
          </div>
          {activeBowlers.length ? (
            <div className="table-scroll">
              <table className="scorecard-table stats-bowling-table">
                <thead><tr><th>Bowler</th><th>Overs</th><th>Runs</th><th>Wickets</th><th>Economy</th></tr></thead>
                <tbody>
                  {activeBowlers.map((player) => (
                    <tr key={player.player?.id ?? player.player?.name}>
                      <td><strong>{player.player?.name || "Unknown bowler"}</strong></td>
                      <td>{player.overs}</td>
                      <td className="number-cell">{player.runsConceded}</td>
                      <td>{player.wickets}</td>
                      <td>{Number(player.economy || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="stats-empty">Bowling figures will appear when an over is bowled.</p>
          )}
        </section>

        <section className="stats-section recent-stats">
          <div className="stats-section-heading">
            <div><span className="eyebrow">LATEST DELIVERY EVENTS</span><h4>Recent scoring pattern</h4></div>
            <span>Last {statsData.recentDeliveryCount} events · {statsData.recentLegalBalls} legal</span>
          </div>
          <div className="recent-stats-grid">
            <div><span>Runs scored</span><strong>{statsData.recentRuns}</strong></div>
            <div><span>Boundaries</span><strong>{statsData.recentBoundaries}</strong></div>
            <div><span>Wickets</span><strong>{statsData.recentWickets}</strong></div>
          </div>
        </section>
      </div>
    );
  }

  function renderScorecard() {
    if (scorecardLoading && !scorecard) {
      return <div className="placeholder-panel">Loading scorecard...</div>;
    }

    if (scorecardError && !scorecard) {
      return (
        <div className="placeholder-panel">
          <p>{scorecardError}</p>
          <button className="retry-button" onClick={() => loadScorecard(selectedInnings)}>
            Retry
          </button>
        </div>
      );
    }

    if (!scorecard) {
      return <div className="placeholder-panel">Scorecard not available.</div>;
    }

    return (
      <div className="scorecard-content">
        <div className="innings-selector">
          <button
            className={selectedInnings === 1 ? "innings-button selected" : "innings-button"}
            onClick={() => setSelectedInnings(1)}
          >
            1st Innings Â· India
          </button>
          <button
            className={selectedInnings === 2 ? "innings-button selected" : "innings-button"}
            onClick={() => setSelectedInnings(2)}
          >
            2nd Innings Â· Australia
          </button>
        </div>

        <div className="innings-total">
          <div>
            <span className="eyebrow">{scorecard.battingTeam} INNINGS</span>
            <div className="innings-score">
              {scorecard.totalRuns}/{scorecard.totalWickets}
            </div>
            <span className="innings-total-subtitle">
              {scorecard.overs} overs Â· Run rate {Number(scorecard.runRate).toFixed(2)}
            </span>
          </div>
          <div className="innings-total-icon">ðŸ</div>
        </div>

        <div className="scorecard-section-title">
          <h4>Batting</h4>
          <span>{scorecard.batting.length} players</span>
        </div>

        <div className="table-scroll">
          <table className="scorecard-table">
            <thead>
              <tr>
                <th>Batter</th>
                <th>R</th>
                <th>B</th>
                <th>4s</th>
                <th>6s</th>
                <th>SR</th>
              </tr>
            </thead>
            <tbody>
              {scorecard.batting.map((batter) => (
                <tr key={batter.player.id}>
                  <td>
                    <strong>{batter.player.name}</strong>
                    <span className="player-dismissal">
                      {batter.dismissed
                        ? batter.dismissalDescription || "Out"
                        : batter.balls === 0 && batter.runs === 0
                          ? "Did not bat"
                          : "Not out"}
                    </span>
                  </td>
                  <td className="number-cell">{batter.runs}</td>
                  <td>{batter.balls}</td>
                  <td>{batter.fours}</td>
                  <td>{batter.sixes}</td>
                  <td>{Number(batter.strikeRate).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="extras-panel">
          <div className="scorecard-section-title">
            <h4>Extras</h4>
            <strong>{scorecard.extras.total}</strong>
          </div>
          <div className="extras-grid">
            <div><span>Wides</span><strong>{scorecard.extras.wides}</strong></div>
            <div><span>No-balls</span><strong>{scorecard.extras.noBalls}</strong></div>
            <div><span>Byes</span><strong>{scorecard.extras.byes}</strong></div>
            <div><span>Leg-byes</span><strong>{scorecard.extras.legByes}</strong></div>
            {scorecard.extras.other > 0 && (
              <div><span>Other</span><strong>{scorecard.extras.other}</strong></div>
            )}
          </div>
          <div className="total-line">
            <span>Total</span>
            <strong>{scorecard.totalRuns}/{scorecard.totalWickets}</strong>
            <span>({scorecard.overs} overs)</span>
          </div>
        </div>

        <div className="scorecard-section-title bowling-title">
          <h4>Bowling</h4>
          <span>{scorecard.bowling.length} bowlers</span>
        </div>

        <div className="table-scroll">
          <table className="scorecard-table bowling-table">
            <thead>
              <tr>
                <th>Bowler</th>
                <th>O</th>
                <th>R</th>
                <th>W</th>
                <th>Econ</th>
              </tr>
            </thead>
            <tbody>
              {scorecard.bowling.length ? scorecard.bowling.map((bowler) => (
                <tr key={bowler.player.id}>
                  <td><strong>{bowler.player.name}</strong></td>
                  <td>{bowler.overs}</td>
                  <td className="number-cell">{bowler.runsConceded}</td>
                  <td>{bowler.wickets}</td>
                  <td>{Number(bowler.economy).toFixed(2)}</td>
                </tr>
              )) : (
                <tr><td colSpan="5" className="empty-table">No bowling records yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="fall-of-wickets">
          <div className="scorecard-section-title">
            <h4>Fall of wickets</h4>
            <span>{scorecard.fallOfWickets.length} wickets</span>
          </div>

          {scorecard.fallOfWickets.length ? (
            <div className="wicket-list">
              {scorecard.fallOfWickets.map((wicket) => (
                <div className="wicket-item" key={wicket.wicket}>
                  <div className="wicket-number">{wicket.wicket}</div>
                  <div className="wicket-player">
                    <strong>{wicket.player}</strong>
                    <span>{wicket.dismissalType?.replaceAll("_", " ") || "OUT"}</span>
                  </div>
                  <div className="wicket-score">
                    <strong>{wicket.score}</strong>
                    <span>{wicket.over} ov</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="no-wickets">No wickets have fallen.</p>
          )}
        </div>

        {scorecardError && (
          <p className="refresh-note">Live refresh temporarily unavailable. Showing the last loaded scorecard.</p>
        )}
      </div>
    );
  }

  return (
    <div className="app-shell">
      <style>{styles}</style>

      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">K</div>
          <span>KRiK<span className="brand-green">BUZZ</span></span>
          <span className="brand-live">LIVE</span>
        </div>



        <div className="top-actions">
          <span className={`connection ${connection === "Live" ? "online" : ""}`}>
            <span className="connection-dot" />
            {connection}
          </span>
          <button className="profile-button">JD</button>
        </div>
      </header>

      <main className="page-content">
        <div className="breadcrumb">
          <span>Home</span><span>/</span>
          <span>Live Matches</span><span>/</span>
          <strong>Demo Match</strong>
        </div>

        <section className="match-heading">
          <div>
            <div className="match-kicker">
              <span className="live-pill"><span /> LIVE</span>
              <span>KRiKBUZZ DEMO SERIES</span>
            </div>
            <h1>International T20</h1>
            <p className="match-subtitle">Demo Stadium Â· T20 Match Â· Match Centre</p>
          </div>
          <button className="follow-button">â˜† Follow Match</button>
        </section>

        <section className="score-hero">
          <div className="score-hero-top">
            <div>
              <span className="innings-label">
                {score.innings === 1 ? "1ST INNINGS" : "2ND INNINGS"}
              </span>
              <h2>IND <span>vs</span> AUS</h2>
            </div>
            <div className="hero-live">
              <span className="pulse-dot" />
              {score.status === "MATCH_COMPLETE" ? "MATCH COMPLETE" : score.status === "INNINGS_COMPLETE" ? "INNINGS COMPLETE" : "MATCH IN PROGRESS"}
            </div>
          </div>

          <div className="score-main">
            <div className="batting-team">
              <div className="team-flag india">IND</div>
              <div>
                <strong>India</strong>
                <span>{score.innings === 1 ? "Batting" : "First innings"}</span>
              </div>
            </div>

            <div className="score-number">
              <div>{score.runs}<span className="score-slash">/</span>{score.wickets}</div>
              <span className="overs-text">OVERS {score.overs}</span>
            </div>

            <div className="opponent-team">
              <div className="team-flag australia">AUS</div>
              <div>
                <strong>Australia</strong>
                <span>{score.innings === 2 ? "Batting" : "Bowling"}</span>
              </div>
            </div>
          </div>

          {score.status === "MATCH_COMPLETE" && score.result && (
            <div className="match-result-banner">
              <div className="match-result-icon">🏆</div>
              <div>
                <span className="match-result-label">FINAL RESULT</span>
                <strong>{score.result.summary || `${score.result.winner || "Match winner"} won the match`}</strong>
              </div>
            </div>
          )}

          <div className="score-divider" />

          <div className="score-stats">
            <div className="score-stat">
              <span>RUN RATE</span>
              <strong>{Number(score.runRate || 0).toFixed(2)}</strong>
            </div>
            <div className="score-stat">
              <span>WICKETS</span>
              <strong>{score.wickets} <small>/ 10</small></strong>
            </div>
            <div className="score-stat">
              <span>DELIVERIES</span>
              <strong>{score.seq}</strong>
            </div>
            <div className="score-stat">
              <span>LAST BALL</span>
              <strong>{lastBall ? ballLabel(lastBall) : "â€”"}</strong>
            </div>
          </div>
        </section>

        <div className="content-grid">
          <section className="main-column">
            <div className="section-card over-card">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">BALL BY BALL</span>
                  <h3>Current Over</h3>
                </div>
                <span className="live-text">â— LIVE UPDATES</span>
              </div>

              <div className="over-balls">
                {currentOverBalls.length ? currentOverBalls.map((ball) => (
                  <div className="over-ball-wrap" key={ball.seq}>
                    <div className={`over-ball ${ballClass(ball)}`}>{ballLabel(ball)}</div>
                    <span>{formatOver(ball)}</span>
                  </div>
                )) : <p className="empty-state">Waiting for the first delivery...</p>}
              </div>

              <div className="over-footer">
                <span>Updates automatically as the match progresses</span>
                <span className="sync-indicator">â†» Auto sync</span>
              </div>
            </div>

            <div className="section-card commentary-card">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">FOLLOW EVERY DELIVERY</span>
                  <h3>Match Centre</h3>
                </div>
                <span className="commentary-count">{deliveries.length} deliveries</span>
              </div>

              <div className="tabs">
                {["Commentary", "Scorecard", "Stats", "AI Analyst", "Ask the Match", "Fan Chat"].map((tab) => (
                  <button
                    key={tab}
                    className={activeTab === tab ? "tab active-tab" : "tab"}
                    onClick={() => setActiveTab(tab)}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {activeTab === "Commentary" && (
                <div className="commentary-list">
                  {recentDeliveries.length ? recentDeliveries.map((ball) => (
                    <div className="commentary-item" key={ball.seq}>
                      <div className="commentary-over">{formatOver(ball)}</div>
                      <div className="commentary-body">
                        <div className="commentary-title">
                          <span className={`result-tag ${ballClass(ball)}`}>{ballLabel(ball)}</span>
                          <strong>
                            {ball.isWicket ? "WICKET!" :
                              (ball.batterRuns ?? ball.runs) === 6 ? "SIX!" :
                              (ball.batterRuns ?? ball.runs) === 4 ? "FOUR!" :
                              `${(ball.batterRuns ?? ball.runs) + ball.extras} run(s)`}
                          </strong>
                        </div>
                        <p>
                          {ball.striker?.name || "Batter"} vs {ball.bowler?.name || "Bowler"}.
                          {" "}
                          {ball.isWicket
                            ? `${ball.dismissedPlayer?.name || "A batter"} is dismissed.`
                            : ball.extraType
                              ? `Extra delivery: ${ball.extraType}.`
                              : (ball.batterRuns ?? ball.runs) === 6
                                ? "That's a maximum! Brilliant hitting."
                                : (ball.batterRuns ?? ball.runs) === 4
                                  ? "Finds the boundary for four runs."
                                  : (ball.batterRuns ?? ball.runs) === 0
                                    ? "Dot ball. No runs off the bat."
                                    : `The batters collect ${ball.batterRuns ?? ball.runs} run(s).`}
                        </p>
                        {aiCommentary[ball.seq] && (
                          <div className="ai-commentary">
                            <span className="ai-commentary-label">AI COMMENTARY</span>
                            <p>{aiCommentary[ball.seq]}</p>
                          </div>
                        )}

                        {aiBallInsights[ball.seq] && (
                          <div className="ai-commentary">
                            <span className="ai-commentary-label">AI BALL ANALYSIS</span>
                            <p>{aiBallInsights[ball.seq]}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )) : (
                    <div className="empty-commentary">
                      <div className="empty-icon">ðŸ</div>
                      <strong>Waiting for the action</strong>
                      <p>Ball-by-ball commentary will appear here.</p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === "Scorecard" && renderScorecard()}

              {activeTab === "AI Analyst" && renderMatchAnalysis()}
              {activeTab === "Ask the Match" && <AskMatch />}

              {activeTab === "Stats" && renderStats()}

              {activeTab === "Fan Chat" && (
                <ChatPanel liveMessages={liveChatMessages} />
              )}
            </div>
          </section>

          <aside className="side-column">
            <div className="section-card match-info">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">MATCH DETAILS</span>
                  <h3>Match Information</h3>
                </div>
                <span className="info-icon">â“˜</span>
              </div>
              <div className="info-row"><span>Format</span><strong>20 Overs</strong></div>
              <div className="info-row"><span>Match ID</span><strong>DEMO-001</strong></div>
              <div className="info-row"><span>Innings</span><strong>{score.innings}</strong></div>
              <div className="info-row"><span>Match status</span><strong className="status-green">{score.status}</strong></div>
            </div>

            <div className="section-card live-feed-card">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">REAL-TIME CONNECTION</span>
                  <h3>Live Feed</h3>
                </div>
                <span className="feed-icon">â†—</span>
              </div>
              <div className="feed-status">
                <div className={`feed-indicator ${connection === "Live" ? "feed-online" : ""}`} />
                <div>
                  <strong>{connection}</strong>
                  <span>WebSocket connection</span>
                </div>
              </div>
              <div className="feed-url">{WS_URL}</div>
              <p className="feed-note">
                Your browser receives match updates directly from the Krikbuzz backend.
              </p>
            </div>

            <div className="section-card quick-stats">
              <span className="eyebrow">MATCH SNAPSHOT</span>
              <h3>At a glance</h3>
              <div className="quick-stat-row"><span>Runs scored</span><strong>{score.runs}</strong></div>
              <div className="quick-stat-row"><span>Wickets lost</span><strong>{score.wickets}</strong></div>
              <div className="quick-stat-row"><span>Deliveries received</span><strong>{score.seq}</strong></div>
            </div>

            <PredictionPanel score={score} />
            <Leaderboard />
          </aside>
        </div>

        <footer className="footer">
          <div className="footer-brand">KRiK<span>BUZZ</span> LIVE</div>
          <p>Every ball. Every moment. Every match.</p>
          <span>DEMO MATCH CENTRE</span>
        </footer>
      </main>
    </div>
  );
}

const styles = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@400;500;600;700&display=swap');

* { box-sizing: border-box; }
body { margin: 0; background: #080f1c; color: #edf3f8; font-family: 'DM Sans', sans-serif; }
button { font: inherit; }
.app-shell { min-height: 100vh; background: #080f1c; }
.topbar { height: 72px; padding: 0 5.5%; display: flex; align-items: center; justify-content: space-between; background: #0c1727; border-bottom: 1px solid #1c2b3d; position: sticky; top: 0; z-index: 10; }
.brand { display: flex; align-items: center; gap: 10px; font-family: 'Space Grotesk', sans-serif; font-weight: 800; font-size: 19px; letter-spacing: -.8px; }
.brand-mark { width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; color: #07150f; background: #34d399; font-size: 22px; font-weight: 800; }
.brand-green, .footer-brand span { color: #34d399; }
.brand-live { font-size: 9px; letter-spacing: 1px; color: #34d399; border: 1px solid #237b5a; padding: 3px 5px; border-radius: 4px; }
.main-nav { display: flex; gap: 32px; height: 100%; align-items: center; }
.main-nav a { color: #8999ad; font-size: 13px; font-weight: 600; text-decoration: none; cursor: pointer; height: 100%; display: flex; align-items: center; }
.main-nav .nav-active { color: #e8f4ee; border-bottom: 2px solid #34d399; }
.top-actions { display: flex; align-items: center; gap: 18px; }
.connection { font-size: 11px; color: #a1adbc; display: flex; gap: 7px; align-items: center; }
.connection-dot { width: 7px; height: 7px; border-radius: 50%; background: #e8a34a; }
.connection.online .connection-dot { background: #34d399; box-shadow: 0 0 10px #34d399; }
.profile-button { width: 34px; height: 34px; border-radius: 50%; background: #26384c; border: 1px solid #3a5068; color: #dce8f3; font-weight: 700; font-size: 11px; }
.page-content { width: min(1180px, 90%); margin: auto; }
.breadcrumb { display: flex; gap: 10px; padding: 25px 0 28px; color: #62748a; font-size: 11px; }
.breadcrumb strong { color: #b8c6d5; font-weight: 500; }
.match-heading { display: flex; justify-content: space-between; align-items: end; margin-bottom: 22px; }
.match-kicker { display: flex; align-items: center; gap: 12px; color: #8292a6; font-size: 10px; letter-spacing: 1.3px; font-weight: 700; }
.live-pill { display: inline-flex; align-items: center; gap: 6px; background: #351b25; color: #ff7280; padding: 5px 9px; border-radius: 5px; letter-spacing: .8px; }
.live-pill span, .hero-live .pulse-dot { width: 6px; height: 6px; background: #ff6677; border-radius: 50%; box-shadow: 0 0 9px #ff6677; }
.match-heading h1 { font-family: 'Space Grotesk', sans-serif; font-size: 28px; letter-spacing: -.8px; margin: 12px 0 5px; }
.match-subtitle { margin: 0; color: #8292a6; font-size: 12px; }
.follow-button { border: 1px solid #34465a; background: #111e30; color: #c7d4e2; padding: 10px 15px; border-radius: 7px; font-size: 11px; cursor: pointer; }
.score-hero { background: linear-gradient(115deg, #122b32 0%, #102432 45%, #142239 100%); border: 1px solid #285047; border-radius: 13px; padding: 25px 30px 20px; box-shadow: 0 15px 45px #00000018; }
.score-hero-top { display: flex; justify-content: space-between; align-items: start; }
.innings-label, .eyebrow { color: #7e9b9c; font-size: 9px; letter-spacing: 1.5px; font-weight: 800; }
.score-hero h2 { margin: 7px 0 0; font: 700 20px 'Space Grotesk', sans-serif; letter-spacing: 1px; }
.score-hero h2 span { color: #6d8592; font-size: 12px; font-weight: 500; padding: 0 5px; }
.hero-live { display: flex; align-items: center; gap: 8px; color: #67dfae; font-size: 9px; font-weight: 800; letter-spacing: 1px; padding-top: 5px; }
.score-main { display: grid; grid-template-columns: 1fr 1.3fr 1fr; align-items: center; padding: 25px 0 22px; }
.batting-team, .opponent-team { display: flex; align-items: center; gap: 12px; }
.opponent-team { justify-content: end; text-align: right; }
.team-flag { width: 43px; height: 43px; display: grid; place-items: center; border-radius: 12px; font: 800 11px 'Space Grotesk'; }
.india { background: #163b48; color: #8de5ce; border: 1px solid #2a6570; }
.australia { background: #403b20; color: #f5d878; border: 1px solid #71642c; }
.batting-team strong, .opponent-team strong { display: block; font-size: 12px; }
.batting-team span, .opponent-team span { display: block; color: #8ca1ae; font-size: 10px; margin-top: 4px; }
.score-number { text-align: center; }
.score-number div { font: 700 55px 'Space Grotesk', sans-serif; letter-spacing: -2px; line-height: 1; }
.score-slash { color: #698b8c; padding: 0 4px; font-size: 36px; }
.overs-text { display: block; color: #92aaa9; font-size: 10px; letter-spacing: 1.4px; margin-top: 9px; font-weight: 700; }
.match-result-banner { display: flex; align-items: center; gap: 13px; margin: 2px 0 18px; padding: 13px 16px; border: 1px solid #3b936e; border-radius: 8px; background: linear-gradient(100deg, #123d31, #173044); }
.match-result-icon { width: 37px; height: 37px; display: grid; place-items: center; flex: 0 0 auto; border-radius: 10px; background: #1c5944; font-size: 19px; }
.match-result-label { display: block; color: #77dcb0; font-size: 8px; letter-spacing: 1.4px; font-weight: 800; margin-bottom: 4px; }
.match-result-banner strong { display: block; color: #effff7; font: 600 15px 'Space Grotesk', sans-serif; }
.match-result-margin { display: block; margin-top: 4px; color: #a7cdbb; font-size: 10px; }
.score-divider { height: 1px; background: #ffffff16; }
.score-stats { display: grid; grid-template-columns: repeat(4, 1fr); padding-top: 17px; }
.score-stat { display: flex; flex-direction: column; gap: 6px; border-right: 1px solid #ffffff15; padding-left: 22px; }
.score-stat:first-child { padding-left: 0; }
.score-stat:last-child { border: 0; }
.score-stat span { font-size: 9px; letter-spacing: 1.2px; color: #86a2a6; font-weight: 700; }
.score-stat strong { font: 600 17px 'Space Grotesk'; color: #e7f3ee; }
.score-stat small { color: #789092; font-size: 11px; }
.content-grid { display: grid; grid-template-columns: minmax(0, 1.75fr) minmax(260px, .85fr); gap: 20px; margin-top: 22px; align-items: start; }
.main-column, .side-column { display: grid; gap: 20px; }
.section-card { background: #101c2c; border: 1px solid #203146; border-radius: 11px; padding: 21px; }
.section-heading { display: flex; justify-content: space-between; align-items: center; }
.section-heading h3 { font: 600 16px 'Space Grotesk'; margin: 6px 0 0; letter-spacing: -.3px; }
.live-text { color: #49d69e; font-size: 9px; font-weight: 800; letter-spacing: .8px; }
.over-balls { display: flex; gap: 18px; align-items: center; min-height: 90px; flex-wrap: wrap; }
.over-ball-wrap { display: flex; flex-direction: column; align-items: center; gap: 7px; color: #72849a; font-size: 9px; }
.over-ball { width: 37px; height: 37px; border-radius: 50%; display: grid; place-items: center; font-weight: 800; font-size: 12px; }
.ball-normal { background: #1c2b3d; border: 1px solid #35465a; color: #c8d5e2; }
.ball-four { background: #173b55; border: 1px solid #2878a9; color: #7acbff; }
.ball-six { background: #164b3c; border: 1px solid #2e9b70; color: #75edb8; }
.ball-wicket { background: #4b202c; border: 1px solid #a53d56; color: #ff8598; }
.over-footer { border-top: 1px solid #203146; padding-top: 13px; display: flex; justify-content: space-between; color: #72849a; font-size: 10px; }
.sync-indicator { color: #43c994; }
.empty-state { color: #8191a4; font-size: 12px; }
.commentary-card { padding-bottom: 8px; }
.commentary-count { color: #8191a4; font-size: 10px; }
.tabs { display: flex; gap: 22px; border-bottom: 1px solid #243449; margin-top: 18px; }
.tab { border: 0; background: transparent; color: #8191a4; padding: 0 0 12px; font-size: 11px; cursor: pointer; }
.active-tab { color: #57d9a6; border-bottom: 2px solid #36d49a; font-weight: 700; }
.commentary-item { display: grid; grid-template-columns: 48px 1fr; gap: 13px; padding: 16px 0; border-bottom: 1px solid #1e2d40; }
.commentary-over { color: #71849a; font: 600 11px 'Space Grotesk'; padding-top: 4px; }
.commentary-title { display: flex; gap: 9px; align-items: center; font-size: 11px; }
.result-tag { min-width: 24px; padding: 4px 6px; text-align: center; border-radius: 4px; font-size: 10px; font-weight: 800; }
.commentary-body p { color: #9aa9b9; font-size: 11px; line-height: 1.6; margin: 8px 0 0; }
.ai-commentary { margin-top: 11px; padding: 10px 12px; border: 1px solid #245442; border-left: 3px solid #34d399; border-radius: 7px; background: #10271f; }
.ai-commentary-label { color: #58dda7; font-size: 8px; font-weight: 800; letter-spacing: 1.1px; }
.ai-commentary p { color: #c0dfd0; font-size: 11px; line-height: 1.6; margin: 5px 0 0; }
.empty-commentary, .placeholder-panel { padding: 35px 10px; text-align: center; color: #8b9bad; }
.empty-icon { font-size: 28px; margin-bottom: 10px; }
.empty-commentary strong, .placeholder-panel strong { display: block; color: #d8e3ed; font-size: 12px; }
.empty-commentary p, .placeholder-panel p { font-size: 11px; }
.stats-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 18px 0; }
.stats-grid div { background: #152438; border: 1px solid #263a50; padding: 14px; border-radius: 7px; }
.stats-grid span { display: block; color: #8394a8; font-size: 10px; }
.stats-grid strong { display: block; margin-top: 8px; font: 600 20px 'Space Grotesk'; }

.stats-content { padding-top: 4px; }
.stats-section { margin-top: 20px; padding: 17px; background: #0d1929; border: 1px solid #24384b; border-radius: 9px; }
.stats-section-heading { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 18px; }
.stats-section-heading h4 { margin: 6px 0 0; font: 600 15px 'Space Grotesk'; }
.stats-section-heading > span { color: #8193a8; font-size: 10px; text-align: right; }
.over-chart { min-height: 175px; display: flex; align-items: end; gap: 13px; overflow-x: auto; padding: 12px 2px 0; }
.over-chart-item { min-width: 42px; height: 155px; display: flex; flex-direction: column; align-items: center; justify-content: end; gap: 7px; }
.over-chart-item > strong { color: #dce9f2; font-size: 11px; }
.over-chart-track { height: 105px; width: 25px; display: flex; align-items: end; background: #192b3d; border-radius: 5px 5px 2px 2px; overflow: hidden; }
.over-chart-bar { width: 100%; min-height: 4px; background: linear-gradient(180deg, #58e5b1, #188c6a); border-radius: 5px 5px 2px 2px; transition: height .3s ease; }
.over-chart-item > span { color: #8fa1b5; font-size: 9px; }
.over-chart-item > small { color: #ff91a3; font-size: 9px; }
.performance-list { display: grid; gap: 17px; }
.performance-info { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 7px; }
.performance-info strong { color: #e0eaf2; font-size: 11px; }
.performance-info span { color: #8496aa; font-size: 10px; text-align: right; }
.performance-track { height: 7px; border-radius: 8px; background: #1c2d40; overflow: hidden; }
.performance-bar { height: 100%; border-radius: 8px; }
.batting-bar { background: linear-gradient(90deg, #168b68, #55e0aa); }
.stats-bowling-table { min-width: 400px; }
.stats-empty { color: #8294a8; font-size: 11px; }
.recent-stats-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.recent-stats-grid > div { padding: 13px; background: #142438; border: 1px solid #263a50; border-radius: 7px; }
.recent-stats-grid span { display: block; color: #8799ad; font-size: 10px; }
.recent-stats-grid strong { display: block; margin-top: 8px; color: #68dfae; font: 600 21px 'Space Grotesk'; }


.innings-selector { display: flex; gap: 9px; margin: 18px 0; flex-wrap: wrap; }
.innings-button { border: 1px solid #2b3c51; background: #142337; color: #9aabbd; padding: 9px 12px; border-radius: 6px; cursor: pointer; font-size: 10px; }
.innings-button.selected { background: #123c32; border-color: #2e936c; color: #69e0ae; font-weight: 700; }
.innings-total { display: flex; justify-content: space-between; align-items: center; padding: 18px; background: linear-gradient(115deg, #12372f, #142b3c); border: 1px solid #285b4c; border-radius: 9px; margin-bottom: 22px; }
.innings-score { font: 700 30px 'Space Grotesk'; color: #e7fff3; margin: 5px 0; }
.innings-total-subtitle { color: #9bb8ae; font-size: 10px; }
.innings-total-icon { font-size: 29px; opacity: .8; }
.scorecard-section-title { display: flex; align-items: center; justify-content: space-between; margin: 18px 0 10px; }
.scorecard-section-title h4 { margin: 0; font: 600 14px 'Space Grotesk'; }
.scorecard-section-title span { color: #8091a5; font-size: 10px; }
.table-scroll { width: 100%; overflow-x: auto; }
.scorecard-table { width: 100%; border-collapse: collapse; min-width: 440px; text-align: right; font-size: 10px; }
.scorecard-table th { padding: 11px 8px; color: #8193a8; background: #142337; font-size: 9px; font-weight: 600; }
.scorecard-table th:first-child, .scorecard-table td:first-child { text-align: left; }
.scorecard-table td { padding: 12px 8px; border-bottom: 1px solid #213146; color: #bdcbd9; }
.scorecard-table td strong { color: #e3edf5; display: block; font-size: 10px; }
.scorecard-table td .player-dismissal { display: block; margin-top: 4px; color: #7f91a5; font-size: 9px; text-transform: capitalize; }
.scorecard-table .number-cell { color: #65dcaa; font-weight: 800; }
.scorecard-table .empty-table { text-align: center; padding: 24px; color: #8191a4; }
.bowling-title { margin-top: 26px; }
.extras-panel { margin-top: 22px; padding: 15px; border: 1px solid #24384b; border-radius: 8px; background: #0d1929; }
.extras-panel .scorecard-section-title { margin-top: 0; }
.extras-panel .scorecard-section-title strong { color: #68dfae; font: 700 17px 'Space Grotesk'; }
.extras-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 9px; }
.extras-grid div { padding: 10px; background: #142337; border-radius: 6px; }
.extras-grid span { display: block; color: #8193a8; font-size: 9px; }
.extras-grid strong { display: block; color: #dce8f2; margin-top: 5px; font-size: 13px; }
.total-line { display: flex; align-items: center; gap: 9px; border-top: 1px solid #26394c; padding-top: 12px; margin-top: 13px; font-size: 10px; color: #9aabbd; }
.total-line strong { color: #6be2af; font-size: 14px; margin-left: auto; }
.fall-of-wickets { margin-top: 25px; }
.wicket-list { border-top: 1px solid #243449; }
.wicket-item { display: flex; align-items: center; gap: 12px; padding: 12px 4px; border-bottom: 1px solid #1e2d40; }
.wicket-number { width: 25px; height: 25px; border-radius: 50%; background: #4b202c; border: 1px solid #a53d56; color: #ff9baa; display: grid; place-items: center; font-size: 10px; font-weight: 800; }
.wicket-player { flex: 1; }
.wicket-player strong, .wicket-player span, .wicket-score strong, .wicket-score span { display: block; }
.wicket-player strong { font-size: 10px; color: #dce7f0; }
.wicket-player span { font-size: 9px; color: #8394a8; margin-top: 4px; }
.wicket-score { text-align: right; }
.wicket-score strong { color: #6be2af; font: 600 12px 'Space Grotesk'; }
.wicket-score span { color: #8394a8; font-size: 9px; margin-top: 4px; }
.no-wickets, .refresh-note { color: #8394a8; font-size: 10px; padding: 12px 0; }
.retry-button { background: #164b3c; border: 1px solid #2e9b70; color: #75edb8; padding: 8px 14px; border-radius: 6px; cursor: pointer; font-size: 11px; }

.info-icon, .feed-icon { color: #72869c; font-size: 17px; }
.info-row { display: flex; justify-content: space-between; padding: 14px 0; border-bottom: 1px solid #1e2d40; font-size: 11px; }
.info-row:last-child { border: 0; padding-bottom: 0; }
.info-row span { color: #8191a4; }
.info-row strong { color: #d5e0eb; font-size: 10px; }
.status-green { color: #4dd8a0 !important; }
.feed-status { display: flex; align-items: center; gap: 11px; margin: 22px 0 15px; }
.feed-indicator { width: 9px; height: 9px; background: #d7a34f; border-radius: 50%; }
.feed-online { background: #39d69b; box-shadow: 0 0 12px #39d69b; }
.feed-status strong { display: block; font-size: 12px; }
.feed-status span { display: block; color: #8191a4; font-size: 10px; margin-top: 4px; }
.feed-url { color: #68cda4; background: #0b1725; border: 1px solid #23394a; padding: 10px; border-radius: 6px; font: 10px monospace; overflow-wrap: anywhere; }
.feed-note { color: #8191a4; font-size: 10px; line-height: 1.6; margin: 13px 0 0; }
.quick-stat-row { display: flex; justify-content: space-between; border-bottom: 1px solid #1e2d40; padding: 12px 0; font-size: 10px; }
.quick-stat-row span { color: #8292a6; }
.quick-stat-row strong { color: #dce7f0; font: 600 12px 'Space Grotesk'; }
.quick-stats h3 { font: 600 16px 'Space Grotesk'; margin: 7px 0; }
.footer { border-top: 1px solid #1d2b3d; margin-top: 35px; padding: 22px 0 30px; display: flex; align-items: center; justify-content: space-between; }
.footer-brand { font: 800 13px 'Space Grotesk'; letter-spacing: -.4px; }
.footer p { color: #65778c; font-size: 10px; }
.footer > span { color: #65778c; font-size: 9px; letter-spacing: 1px; }


.analyst-panel { padding: 20px 0 16px; }
.analyst-intro { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 17px; border: 1px solid #285047; border-radius: 9px; background: linear-gradient(115deg, #12372f, #142b3c); }
.analyst-intro h3 { margin: 7px 0 5px; font: 600 19px 'Space Grotesk'; }
.analyst-intro p { margin: 0; color: #9bb8ae; font-size: 11px; line-height: 1.6; }
.analyse-button { flex-shrink: 0; border: 1px solid #2e936c; background: #164b3c; color: #8af0c2; padding: 11px 14px; border-radius: 7px; cursor: pointer; font-size: 10px; font-weight: 800; }
.analyse-button:disabled { opacity: .6; cursor: wait; }
.analysis-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 16px; }
.analysis-card { display: flex; gap: 12px; min-height: 145px; padding: 17px; border: 1px solid #263a50; border-radius: 8px; background: #142337; }
.analysis-featured { background: #10271f; border-color: #245442; }
.analysis-number { color: #4cbd91; font: 700 12px 'Space Grotesk'; }
.analysis-card p { margin: 9px 0 0; color: #c1ceda; font-size: 11px; line-height: 1.75; }
.analysis-meta { display: flex; flex-wrap: wrap; gap: 8px 16px; margin: 14px 2px; color: #7f93a8; font-size: 9px; }
.analysis-disclaimer { color: #71849a; font-size: 9px; line-height: 1.6; margin-top: 14px; }
.analysis-empty, .analysis-loading { min-height: 210px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 9px; color: #8799ad; }
.analysis-empty-icon { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 12px; background: #173b32; color: #6be2af; font-size: 23px; }
.analysis-empty strong, .analysis-loading strong { color: #dce7f0; font-size: 12px; }
.analysis-empty p, .analysis-loading span { max-width: 360px; margin: 0; font-size: 10px; line-height: 1.6; }
.analysis-error { margin-top: 14px; padding: 11px 13px; border: 1px solid #75404b; border-radius: 7px; background: #351b25; color: #ff9baa; font-size: 10px; }
.analysis-spinner { width: 25px; height: 25px; border: 2px solid #29483e; border-top-color: #53d9a3; border-radius: 50%; animation: analyst-spin .8s linear infinite; }
@keyframes analyst-spin { to { transform: rotate(360deg); } }

@media (max-width: 760px) {
  .topbar { height: 62px; padding: 0 5%; }
  .main-nav { display: none; }
  .brand { font-size: 16px; }
  .page-content { width: 92%; }
  .breadcrumb { padding: 18px 0; }
  .match-heading { align-items: start; gap: 12px; }
  .match-heading h1 { font-size: 23px; }
  .follow-button { padding: 8px 10px; white-space: nowrap; font-size: 9px; }
  .score-hero { padding: 19px 16px; }
  .score-main { grid-template-columns: 1fr 1.3fr 1fr; gap: 5px; }
  .team-flag { width: 34px; height: 34px; font-size: 9px; }
  .batting-team, .opponent-team { gap: 6px; }
  .batting-team strong, .opponent-team strong { font-size: 10px; }
  .score-number div { font-size: 39px; }
  .score-slash { font-size: 26px; }
  .score-stat { padding-left: 10px; }
  .score-stat span { font-size: 8px; }
  .score-stat strong { font-size: 14px; }
  .content-grid { grid-template-columns: 1fr; }
  .analysis-grid { grid-template-columns: 1fr; }
  .performance-info { flex-direction: column; gap: 4px; }
  .performance-info span { text-align: left; }
  .recent-stats-grid { gap: 6px; }
  .recent-stats-grid > div { padding: 10px; }

  .analyst-intro { align-items: flex-start; flex-direction: column; }
  .side-column { grid-template-columns: 1fr; }
  .section-card { padding: 16px; }
  .over-balls { gap: 12px; }
  .over-ball { width: 33px; height: 33px; }
  .extras-grid { grid-template-columns: repeat(2, 1fr); }
  .footer { flex-wrap: wrap; gap: 7px; }
  .footer p { width: 100%; order: 3; }
}
@media (max-width: 390px) {
  .connection { font-size: 9px; }
  .top-actions { gap: 9px; }
  .score-number div { font-size: 34px; }
  .team-flag { width: 29px; height: 29px; }
  .over-balls { gap: 8px; }
}

/* ===== Krikbuzz Live visual refresh ===== */
body {
  background:
    radial-gradient(ellipse at 50% -18%, rgba(25, 105, 83, .20), transparent 38%),
    #070d18;
  color: #eef5f7;
}
.app-shell {
  background:
    radial-gradient(ellipse at 88% 8%, rgba(22, 91, 103, .10), transparent 30%),
    #070d18;
}
.topbar {
  height: 76px;
  padding: 0 max(4vw, calc((100vw - 1440px) / 2));
  background: rgba(10, 19, 32, .92);
  border-bottom: 1px solid rgba(116, 153, 174, .16);
  backdrop-filter: blur(16px);
}
.brand { font-size: 21px; letter-spacing: -.9px; }
.brand-mark {
  width: 40px; height: 40px; border-radius: 12px;
  box-shadow: 0 0 26px rgba(52, 211, 153, .20);
}
.brand-live { padding: 4px 7px; border-radius: 5px; }
.top-actions { gap: 15px; }
.profile-button { transition: .2s ease; }
.profile-button:hover { border-color: #34d399; transform: translateY(-1px); }
.page-content { width: min(1360px, calc(100% - 64px)); }
.breadcrumb { padding: 30px 0 24px; font-size: 12px; }
.match-heading { margin-bottom: 26px; }
.match-heading h1 {
  font-size: clamp(30px, 3vw, 40px);
  letter-spacing: -1.4px;
  margin: 13px 0 7px;
}
.match-kicker { font-size: 10px; letter-spacing: 1.7px; }
.match-subtitle { font-size: 13px; }
.follow-button {
  padding: 11px 17px; border-radius: 9px;
  background: linear-gradient(135deg, #142a3b, #102033);
  border-color: #3b5b70; transition: .2s ease;
}
.follow-button:hover { border-color: #45d6a1; color: #83f0c2; transform: translateY(-2px); }
.score-hero {
  position: relative; overflow: hidden;
  background:
    radial-gradient(ellipse at 50% 0%, rgba(49, 184, 137, .17), transparent 55%),
    linear-gradient(115deg, #102d32 0%, #102536 52%, #15243c 100%);
  border: 1px solid rgba(75, 174, 142, .42);
  border-radius: 18px;
  padding: 30px 36px 25px;
  box-shadow: 0 22px 65px rgba(0, 0, 0, .24), inset 0 1px 0 rgba(255,255,255,.04);
}
.score-hero::after {
  content: ""; position: absolute; width: 280px; height: 280px;
  right: -100px; top: -170px; border-radius: 50%;
  border: 1px solid rgba(112, 226, 184, .12);
  box-shadow: 0 0 0 28px rgba(112,226,184,.025), 0 0 0 58px rgba(112,226,184,.02);
  pointer-events: none;
}
.score-hero-top, .score-main, .score-stats { position: relative; z-index: 1; }
.innings-label, .eyebrow { font-size: 10px; letter-spacing: 1.7px; }
.score-hero h2 { font-size: 23px; }
.hero-live { font-size: 10px; }
.score-main { padding: 34px 0 30px; }
.team-flag { width: 54px; height: 54px; border-radius: 15px; font-size: 13px; }
.batting-team, .opponent-team { gap: 14px; }
.batting-team strong, .opponent-team strong { font-size: 14px; }
.batting-team span, .opponent-team span { font-size: 11px; }
.score-number div { font-size: clamp(58px, 6vw, 72px); letter-spacing: -3px; }
.score-slash { font-size: 43px; }
.overs-text { font-size: 11px; }
.score-divider { background: rgba(255,255,255,.12); }
.score-stats { padding-top: 21px; }
.score-stat { padding-left: 26px; gap: 8px; }
.score-stat span { font-size: 10px; }
.score-stat strong { font-size: 20px; }
.content-grid {
  grid-template-columns: minmax(0, 1.8fr) minmax(300px, .9fr);
  gap: 24px; margin-top: 26px;
}
.main-column, .side-column { gap: 22px; }
.section-card {
  background: linear-gradient(145deg, rgba(18, 32, 50, .98), rgba(12, 24, 39, .98));
  border: 1px solid rgba(101, 133, 157, .22);
  border-radius: 15px;
  padding: 25px;
  box-shadow: 0 14px 36px rgba(0,0,0,.14), inset 0 1px 0 rgba(255,255,255,.025);
  transition: border-color .2s ease, transform .2s ease;
}
.section-card:hover { border-color: rgba(74, 178, 143, .35); }
.section-heading h3 { font-size: 18px; }
.live-text { font-size: 10px; }
.over-balls { min-height: 105px; gap: 20px; }
.over-ball { width: 43px; height: 43px; font-size: 13px; box-shadow: 0 5px 14px rgba(0,0,0,.18); }
.over-footer { font-size: 11px; padding-top: 15px; }
.tabs {
  gap: 7px; border: 0; margin: 22px 0 8px; padding: 5px;
  border-radius: 10px; background: rgba(5, 14, 25, .58);
  overflow-x: auto; scrollbar-width: thin;
}
.tab {
  flex: 0 0 auto; border: 1px solid transparent; border-radius: 7px;
  padding: 10px 13px; font-size: 12px; transition: .2s ease;
}
.tab:hover { color: #d5eee4; background: rgba(65, 111, 104, .16); }
.active-tab {
  color: #83f0c2; border: 1px solid rgba(57, 190, 140, .26);
  background: linear-gradient(135deg, rgba(24, 103, 75, .42), rgba(17, 58, 57, .38));
  box-shadow: inset 0 0 14px rgba(52,211,153,.05);
}
.commentary-item {
  grid-template-columns: 52px 1fr; gap: 16px;
  padding: 19px 0; border-bottom: 1px solid rgba(107, 139, 161, .14);
}
.commentary-over { font-size: 12px; }
.commentary-title { font-size: 13px; }
.result-tag { min-width: 29px; padding: 5px 7px; border-radius: 6px; }
.commentary-body p { font-size: 12px; line-height: 1.75; color: #b1c0ce; }
.ai-commentary {
  margin-top: 12px; padding: 13px 15px; border-radius: 9px;
  background: linear-gradient(110deg, rgba(15, 57, 43, .75), rgba(15, 40, 42, .65));
  border-color: rgba(59, 175, 128, .35);
}
.ai-commentary-label { font-size: 9px; letter-spacing: 1.3px; }
.ai-commentary p { font-size: 12px; }
.info-row { padding: 16px 0; font-size: 12px; }
.info-row strong { font-size: 11px; }
.feed-status { margin: 23px 0 17px; }
.feed-url { padding: 12px; border-radius: 8px; }
.quick-stat-row { padding: 14px 0; font-size: 11px; }
.quick-stat-row strong { font-size: 14px; }
.stats-grid div, .recent-stats-grid > div, .stats-section {
  border-radius: 10px; background: rgba(7, 18, 31, .55);
}
.stats-grid div { padding: 17px; }
.stats-grid span, .recent-stats-grid span { font-size: 11px; }
.stats-grid strong { font-size: 23px; }
.stats-section { padding: 20px; }
.innings-button { padding: 10px 14px; border-radius: 8px; font-size: 11px; }
.innings-total { border-radius: 12px; padding: 22px; }
.scorecard-table th { padding: 13px 10px; }
.scorecard-table td { padding: 14px 10px; }
.analyst-panel { padding-top: 22px; }
.analyst-intro {
  padding: 22px; border-radius: 12px;
  background: radial-gradient(circle at 100% 0%, rgba(51, 190, 143, .15), transparent 45%), linear-gradient(115deg, #12372f, #142b3c);
}
.analyst-intro h3 { font-size: 22px; }
.analyst-intro p { font-size: 12px; }
.analyse-button { padding: 12px 17px; border-radius: 9px; font-size: 11px; transition: .2s ease; }
.analyse-button:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 8px 22px rgba(34, 180, 127, .15); }
.analysis-card { border-radius: 11px; padding: 20px; background: linear-gradient(145deg, #172a40, #112033); }
.analysis-card p { font-size: 12px; }
.analysis-featured { background: linear-gradient(145deg, #10362c, #102a2b); }
.footer { margin-top: 48px; padding: 25px 0 35px; }
.footer-brand { font-size: 15px; }
.footer p { font-size: 11px; }
button:focus-visible, a:focus-visible {
  outline: 2px solid #66e5b3; outline-offset: 3px;
}
@media (max-width: 900px) {
  .page-content { width: min(100% - 36px, 760px); }
  .content-grid { grid-template-columns: 1fr; }
  .side-column { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 600px) {
  .topbar { height: 64px; padding: 0 18px; }
  .brand { font-size: 17px; }
  .brand-mark { width: 35px; height: 35px; }
  .page-content { width: calc(100% - 28px); }
  .breadcrumb { padding: 19px 0 17px; font-size: 10px; }
  .match-heading { align-items: flex-start; flex-direction: column; }
  .match-heading h1 { font-size: 28px; }
  .score-hero { padding: 21px 17px 18px; border-radius: 14px; }
  .score-main { padding: 27px 0 24px; }
  .team-flag { width: 37px; height: 37px; border-radius: 11px; font-size: 10px; }
  .batting-team, .opponent-team { gap: 7px; }
  .batting-team strong, .opponent-team strong { font-size: 10px; }
  .batting-team span, .opponent-team span { font-size: 9px; }
  .score-number div { font-size: 39px; }
  .score-slash { font-size: 26px; }
  .score-stat { padding-left: 9px; }
  .score-stat span { font-size: 7px; letter-spacing: .7px; }
  .score-stat strong { font-size: 14px; }
  .section-card { padding: 17px; border-radius: 12px; }
  .tabs { gap: 4px; margin-top: 17px; }
  .tab { padding: 9px 10px; font-size: 10px; }
  .side-column { grid-template-columns: 1fr; }
  .commentary-item { grid-template-columns: 37px 1fr; gap: 9px; }
  .analyst-intro { padding: 17px; }
  .footer { margin-top: 30px; }
}



/* ===== KRiKBUZZ LIVE: full-width broadcast dashboard ===== */
:root { color-scheme: dark; }
html, body, #root { width: 100%; min-height: 100%; margin: 0; }
body { overflow-x: hidden; background: #070c16; }
.app-shell {
  width: 100%;
  min-height: 100vh;
  background:
    radial-gradient(ellipse at 12% 8%, rgba(22, 119, 98, .13), transparent 30%),
    radial-gradient(ellipse at 92% 18%, rgba(39, 91, 154, .12), transparent 28%),
    #070c16;
}
.topbar {
  width: 100%;
  height: 78px;
  padding: 0 clamp(24px, 5vw, 88px);
  background: rgba(8, 16, 29, .94);
  border-bottom: 1px solid rgba(122, 157, 184, .18);
}
.brand { font-size: 22px; gap: 12px; }
.brand-mark { width: 43px; height: 43px; border-radius: 13px; font-size: 25px; }
.page-content {
  width: min(1640px, calc(100% - 96px));
  max-width: 1640px;
  margin: 0 auto;
  padding-bottom: 26px;
}
.breadcrumb { padding: 30px 0 22px; font-size: 12px; }
.match-heading { margin-bottom: 28px; }
.match-heading h1 { font-size: clamp(34px, 3vw, 46px); line-height: 1.08; }
.match-subtitle { font-size: 14px; }
.match-kicker { font-size: 11px; }
.follow-button { padding: 13px 19px; font-size: 12px; }
.score-hero {
  min-height: 270px;
  padding: 34px clamp(28px, 4vw, 58px) 28px;
  border-radius: 22px;
  background:
    radial-gradient(ellipse at 50% 0%, rgba(68, 215, 166, .22), transparent 58%),
    radial-gradient(ellipse at 0% 100%, rgba(31, 117, 133, .20), transparent 40%),
    linear-gradient(112deg, #102d35 0%, #102538 52%, #18243e 100%);
  border: 1px solid rgba(81, 195, 157, .42);
  box-shadow: 0 28px 80px rgba(0,0,0,.30), inset 0 1px 0 rgba(255,255,255,.06);
}
.score-hero h2 { font-size: 26px; }
.score-main { padding: 38px 0 34px; }
.team-flag { width: 62px; height: 62px; border-radius: 18px; font-size: 15px; }
.batting-team, .opponent-team { gap: 17px; }
.batting-team strong, .opponent-team strong { font-size: 16px; }
.batting-team span, .opponent-team span { font-size: 12px; }
.score-number div { font-size: clamp(68px, 6vw, 88px); }
.score-slash { font-size: 52px; }
.overs-text { font-size: 12px; }
.score-stats { padding-top: 24px; }
.score-stat { padding-left: 32px; gap: 9px; }
.score-stat span { font-size: 11px; }
.score-stat strong { font-size: 23px; }
.content-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.9fr) minmax(340px, .86fr);
  gap: 28px;
  margin-top: 30px;
  align-items: start;
}
.main-column, .side-column { gap: 24px; min-width: 0; }
.section-card {
  padding: 28px;
  border-radius: 18px;
  background: linear-gradient(145deg, rgba(17, 31, 49, .98), rgba(10, 21, 36, .98));
  border: 1px solid rgba(113, 151, 177, .22);
  box-shadow: 0 18px 44px rgba(0,0,0,.19), inset 0 1px 0 rgba(255,255,255,.035);
}
.section-heading h3 { font-size: 20px; }
.eyebrow { font-size: 10px; letter-spacing: 1.8px; }
.over-balls { min-height: 125px; gap: 23px; }
.over-ball { width: 48px; height: 48px; font-size: 15px; }
.over-ball-wrap { font-size: 11px; }
.over-footer { font-size: 12px; padding-top: 18px; }
.commentary-card { padding-bottom: 14px; }
.tabs {
  gap: 8px;
  margin: 24px 0 12px;
  padding: 6px;
  border: 1px solid rgba(125, 157, 182, .13);
  border-radius: 12px;
  background: rgba(4, 12, 23, .72);
}
.tab { padding: 12px 16px; border-radius: 8px; font-size: 13px; }
.commentary-item {
  grid-template-columns: 62px minmax(0, 1fr);
  gap: 18px;
  padding: 22px 4px;
}
.commentary-over { font-size: 13px; }
.commentary-title { font-size: 14px; }
.result-tag { min-width: 32px; padding: 6px 8px; font-size: 11px; }
.commentary-body p { font-size: 13px; line-height: 1.75; }
.ai-commentary { padding: 15px 17px; border-radius: 11px; }
.ai-commentary-label { font-size: 10px; }
.ai-commentary p { font-size: 13px; }
.side-column .section-card { padding: 24px; }
.side-column .section-heading h3 { font-size: 18px; }
.info-row { padding: 18px 0; font-size: 13px; }
.info-row strong { font-size: 12px; }
.feed-status { margin: 25px 0 18px; }
.feed-url { font-size: 12px; overflow-wrap: anywhere; }
.feed-note { font-size: 12px; line-height: 1.7; }
.quick-stat-row { padding: 16px 0; font-size: 12px; }
.quick-stat-row strong { font-size: 16px; }
.prediction-panel, .leaderboard-list {
  margin-top: 0;
  padding: 25px;
  border-radius: 18px;
  background: linear-gradient(145deg, #14283a, #101d30);
  border: 1px solid rgba(113, 151, 177, .22);
  box-shadow: 0 18px 44px rgba(0,0,0,.18);
}
.prediction-panel h3, .leaderboard-list h3 { font-size: 20px; }
.prediction-description { font-size: 13px; }
.prediction-option { min-height: 48px; font-size: 13px; }
.prediction-submit { min-height: 48px; font-size: 14px; }
.leaderboard-item { padding: 15px 12px; }
.footer { margin-top: 42px; padding: 30px 0 42px; border-top: 1px solid rgba(122,157,184,.14); }
.footer-brand { font-size: 17px; }
.footer p { font-size: 12px; }
button { transition: transform .18s ease, border-color .18s ease, background .18s ease; }
button:hover:not(:disabled) { transform: translateY(-1px); }
button:disabled { cursor: not-allowed; opacity: .55; }
@media (min-width: 1700px) {
  .page-content { width: min(1720px, calc(100% - 120px)); }
  .content-grid { grid-template-columns: minmax(0, 2fr) minmax(370px, .82fr); gap: 32px; }
}
@media (max-width: 1100px) {
  .page-content { width: calc(100% - 56px); }
  .content-grid { grid-template-columns: minmax(0, 1.45fr) minmax(290px, .9fr); gap: 18px; }
  .section-card { padding: 21px; }
  .side-column .section-card, .prediction-panel, .leaderboard-list { padding: 20px; }
}
@media (max-width: 820px) {
  .page-content { width: calc(100% - 36px); }
  .content-grid { grid-template-columns: 1fr; }
  .side-column { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .score-hero { padding: 25px 24px; }
}
@media (max-width: 600px) {
  .topbar { height: 66px; padding: 0 16px; }
  .brand { font-size: 17px; }
  .brand-mark { width: 35px; height: 35px; font-size: 21px; }
  .page-content { width: calc(100% - 28px); }
  .breadcrumb { padding: 20px 0 16px; }
  .match-heading h1 { font-size: 29px; }
  .score-hero { padding: 20px 16px; border-radius: 15px; }
  .score-main { padding: 26px 0 22px; }
  .team-flag { width: 36px; height: 36px; border-radius: 10px; font-size: 10px; }
  .batting-team, .opponent-team { gap: 7px; }
  .batting-team strong, .opponent-team strong { font-size: 10px; }
  .batting-team span, .opponent-team span { font-size: 9px; }
  .score-number div { font-size: 38px; }
  .score-slash { font-size: 25px; }
  .score-stat { padding-left: 8px; }
  .score-stat span { font-size: 7px; }
  .score-stat strong { font-size: 13px; }
  .section-card, .side-column .section-card { padding: 17px; border-radius: 13px; }
  .side-column { grid-template-columns: 1fr; }
  .tabs { overflow-x: auto; }
  .tab { padding: 9px 11px; font-size: 10px; }
  .commentary-item { grid-template-columns: 38px minmax(0,1fr); gap: 9px; }
}
`;

export default App;


