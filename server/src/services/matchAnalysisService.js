
function generateHighlights({ topBatters, bestBowlers, recentSummary, scorecard }) {
  const leadingBatter = topBatters[0];

  const batterHighlight = leadingBatter
    ? `${leadingBatter.name} leads the batting with ${leadingBatter.runs} runs from ${leadingBatter.balls} balls.`
    : "No batting performance has been recorded yet.";

  const leadingBowler = [...bestBowlers].sort(
    (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
  )[0];

  const bowlerHighlight = leadingBowler
    ? `${leadingBowler.name} leads the bowling with ${leadingBowler.wickets} wickets and ${leadingBowler.runsConceded} runs conceded.`
    : "No bowling figures have been recorded yet.";

  const recentHighlight = recentSummary.deliveries
    ? `${scorecard.battingTeam} scored ${recentSummary.runs} runs in the last ${recentSummary.deliveries} deliveries, including ${recentSummary.boundaries} boundaries and ${recentSummary.wickets} wickets.`
    : "No recent delivery data is available.";

  return [batterHighlight, bowlerHighlight, recentHighlight];
}

export async function generateMatchAnalysis(scorecard, recentBalls = [], matchContext = {}) {
  const topBatters = (scorecard.batting || [])
    .filter((p) => p.balls > 0)
    .sort((a, b) => b.runs - a.runs || b.strikeRate - a.strikeRate)
    .slice(0, 3)
    .map((p) => ({
      name: p.player.name,
      runs: p.runs,
      balls: p.balls,
      strikeRate: p.strikeRate
    }));

  const bestBowlers = (scorecard.bowling || [])
    .filter((p) => p.legalBalls > 0)
    .sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)
    .slice(0, 3)
    .map((p) => ({
      name: p.player.name,
      wickets: p.wickets,
      overs: p.overs,
      economy: p.economy,
      runsConceded: p.runsConceded
    }));

  const recent = recentBalls.slice(-6);

  const recentSummary = {
    deliveries: recent.length,
    runs: recent.reduce(
      (sum, b) => sum + (b.batterRuns ?? b.runs ?? 0) + (b.extras || 0), 0
    ),
    wickets: recent.filter((b) => b.isWicket).length,
    boundaries: recent.filter((b) => [4, 6].includes(b.batterRuns ?? b.runs)).length,
    dotBalls: recent.filter(
      (b) => (b.batterRuns ?? b.runs ?? 0) === 0 && (b.extras || 0) === 0
    ).length
  };

  const team = scorecard.battingTeam;
  const completed = matchContext.status === "MATCH_COMPLETE";

  const matchSituation = completed
    ? `Match completed. ${matchContext.result?.summary || `${team} finished on ${scorecard.totalRuns}/${scorecard.totalWickets} in ${scorecard.overs} overs`}.`
    : `${team} are ${scorecard.totalRuns}/${scorecard.totalWickets} after ${scorecard.overs} overs, with ${Math.max(0, 10 - scorecard.totalWickets)} wickets remaining and a run rate of ${Number(scorecard.runRate || 0).toFixed(2)} runs per over.`;

  let battingAnalysis = "No batter has faced a delivery in this innings yet.";

  if (topBatters.length) {
    const leader = topBatters[0];
    battingAnalysis = `${leader.name} leads the batting with ${leader.runs} runs from ${leader.balls} balls at a strike rate of ${leader.strikeRate}.`;

    if (topBatters.length > 1) {
      const next = topBatters[1];
      battingAnalysis += ` ${next.name} follows with ${next.runs} runs from ${next.balls} balls.`;
    }
  }

  let bowlingAnalysis = "No bowling figures are available yet.";

  if (bestBowlers.length) {
    const leader = bestBowlers[0];
    bowlingAnalysis = `${leader.name} has the leading figures with ${leader.wickets} wickets for ${leader.runsConceded} runs in ${leader.overs} overs, at an economy of ${leader.economy}.`;
  }

  const momentum = recentSummary.deliveries
    ? `${team} scored ${recentSummary.runs} runs in the last ${recentSummary.deliveries} deliveries, with ${recentSummary.wickets} wickets, ${recentSummary.boundaries} boundaries and ${recentSummary.dotBalls} dot balls.`
    : "There is not enough recent delivery data to describe the innings yet.";

  return {
    matchSituation,
    battingAnalysis,
    bowlingAnalysis,
    momentum,
    highlights: generateHighlights({
      topBatters,
      bestBowlers,
      recentSummary,
      scorecard
    }),
    analysisType: "statistical"
  };
}
