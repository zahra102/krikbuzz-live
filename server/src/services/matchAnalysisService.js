
const OLLAMA_URL = "http://127.0.0.1:11434/api/chat";
const AI_MODEL = "llama3.2:3b";

function generateHighlights({
  topBatters,
  bestBowlers,
  recentSummary,
  scorecard
}) {
  const highlights = [];

  // Highlight 1: Leading batter.
  const leadingBatter = topBatters[0];

  if (leadingBatter) {
    highlights.push(
      `${leadingBatter.name} leads the batting performance with ${leadingBatter.runs} runs from ${leadingBatter.balls} balls.`
    );
  } else {
    highlights.push(
      "No batting performance has been recorded in this innings yet."
    );
  }

  // Highlight 2: Leading bowler.
  const leadingBowler = [...bestBowlers].sort((a, b) => {
    if (b.wickets !== a.wickets) {
      return b.wickets - a.wickets;
    }

    return a.runsConceded - b.runsConceded;
  })[0];

  if (leadingBowler) {
    highlights.push(
      `${leadingBowler.name} leads the bowling figures with ${leadingBowler.wickets} wickets and ${leadingBowler.runsConceded} runs conceded.`
    );
  } else {
    highlights.push(
      "No bowling figures have been recorded in this innings yet."
    );
  }

  // Highlight 3: Recent delivery performance.
  const team = scorecard.battingTeam;

  if (recentSummary.deliveries > 0) {
    highlights.push(
      `${team} scored ${recentSummary.runs} runs in the final ${recentSummary.deliveries} deliveries, including ${recentSummary.boundaries} boundaries and ${recentSummary.wickets} wickets.`
    );
  } else {
    highlights.push(
      "No recent delivery data is available for this innings."
    );
  }

  return highlights;
}

export async function generateMatchAnalysis(
  scorecard,
  recentBalls = [],
  matchContext = {}
) {
  const startedAt = Date.now();

  // Batting performance.
  const topBatters = (scorecard.batting || [])
    .filter((player) => player.balls > 0)
    .sort((a, b) => b.runs - a.runs)
    .slice(0, 3)
    .map((player) => ({
      name: player.player.name,
      runs: player.runs,
      balls: player.balls,
      fours: player.fours,
      sixes: player.sixes,
      strikeRate: player.strikeRate
    }));

  // Bowling performance.
  const bestBowlers = (scorecard.bowling || [])
    .filter((player) => player.legalBalls > 0)
    .sort((a, b) => a.economy - b.economy)
    .slice(0, 3)
    .map((player) => ({
      name: player.player.name,
      wickets: player.wickets,
      overs: player.overs,
      economy: player.economy,
      runsConceded: player.runsConceded
    }));

  // Latest six deliveries from the selected innings.
  const recent = recentBalls.slice(-6);

  const recentSummary = {
    deliveries: recent.length,
    runs: recent.reduce(
      (total, ball) =>
        total +
        (ball.batterRuns ?? ball.runs ?? 0) +
        (ball.extras || 0),
      0
    ),
    wickets: recent.filter((ball) => ball.isWicket).length,
    boundaries: recent.filter((ball) => {
      const runs = ball.batterRuns ?? ball.runs ?? 0;
      return runs === 4 || runs === 6;
    }).length,
    dotBalls: recent.filter((ball) => {
      const runs = ball.batterRuns ?? ball.runs ?? 0;
      return runs === 0 && (ball.extras || 0) === 0;
    }).length,
    legalBalls: recent.filter((ball) => ball.isLegal !== false).length
  };

  const isMatchComplete =
    matchContext.status === "MATCH_COMPLETE";

  // Match data supplied to Ollama.
  const matchData = {
    matchStatus: matchContext.status || "UNKNOWN",
    result: matchContext.result || null,
    firstInningsRuns: matchContext.firstInningsRuns ?? null,
    innings: scorecard.innings,
    battingTeam: scorecard.battingTeam,
    score: `${scorecard.totalRuns}/${scorecard.totalWickets}`,
    overs: scorecard.overs,
    runRate: scorecard.runRate,
    wicketsRemaining: 10 - scorecard.totalWickets,
    topBatters,
    bestBowlers,
    recentSummary
  };

  try {
    const response = await fetch(OLLAMA_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: AI_MODEL,
        stream: false,
        keep_alive: "30m",
        format: "json",
        messages: [
          {
            role: "system",
            content: `
You are an expert cricket match analyst.

Return ONLY valid JSON with exactly these four string fields:
{
  "matchSituation": "...",
  "battingAnalysis": "...",
  "bowlingAnalysis": "...",
  "momentum": "..."
}

Rules:

1. matchSituation:
Explain the supplied score, wickets remaining and run rate.
If MATCH_COMPLETE, describe the match as completed.

2. battingAnalysis:
Compare supplied batters using runs, balls and strike rates.

3. bowlingAnalysis:
Compare supplied bowlers using wickets, overs and economy.

4. momentum:
Use ONLY recentSummary.
Describe recent runs, wickets, boundaries and dot balls.
Use the supplied batting team name.
If complete, describe deliveries as historical events.

STRICT RULES:
- Use only supplied statistics.
- Never invent players, statistics, partnerships or events.
- Do not assume who is currently batting.
- Do not predict the winner.
- Do not claim momentum is increasing without evidence.
- Each field must contain one concise sentence.
- All four fields are mandatory.
- Return valid JSON only, without Markdown.
            `.trim()
          },
          {
            role: "user",
            content: JSON.stringify(matchData)
          }
        ],
        options: {
          temperature: 0.1,
          num_ctx: 2048,
          num_predict: 400
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Ollama returned HTTP ${response.status}`);
    }

    const result = await response.json();
    const rawContent = result.message?.content || "";

    if (!rawContent.trim()) {
      throw new Error("Ollama returned an empty response.");
    }

    let analysis;

    try {
      analysis = JSON.parse(rawContent);
    } catch {
      console.error("Invalid or incomplete Ollama JSON:", rawContent);
      console.error("Ollama finish reason:", result.done_reason);

      throw new Error(
        "AI returned incomplete analysis. Please retry."
      );
    }

    const requiredFields = [
      "matchSituation",
      "battingAnalysis",
      "bowlingAnalysis",
      "momentum"
    ];

    for (const field of requiredFields) {
      if (
        typeof analysis[field] !== "string" ||
        !analysis[field].trim()
      ) {
        throw new Error(`Invalid AI analysis field: ${field}`);
      }
    }

    // Use the authoritative backend result for completed matches.
    if (isMatchComplete && matchContext.result?.summary) {
      analysis.matchSituation =
        `Match completed. ${matchContext.result.summary}. ` +
        `${scorecard.battingTeam} finished on ` +
        `${scorecard.totalRuns}/${scorecard.totalWickets} ` +
        `in ${scorecard.overs} overs.`;
    }

    // Generate momentum directly from backend statistics.
    const team = scorecard.battingTeam;

    analysis.momentum =
      `${team} scored ${recentSummary.runs} runs in its last ` +
      `${recentSummary.deliveries} deliveries, with ` +
      `${recentSummary.wickets} wickets lost, ` +
      `${recentSummary.boundaries} boundaries and ` +
      `${recentSummary.dotBalls} dot balls.`;

    // Generate exactly three highlights from verified statistics.
    analysis.highlights = generateHighlights({
      topBatters,
      bestBowlers,
      recentSummary,
      scorecard
    });

    console.log(
      `AI match analysis generated in ${Date.now() - startedAt}ms`
    );

    return analysis;

  } catch (error) {
    console.error("Match analysis failed:", error.message);
    throw error;
  }
}
