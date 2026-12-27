
import {
  getCurrentScore,
  getScorecard,
  getAllBalls
} from "./ballService.js";



function normalise(value) {
  return String(value || "").toLowerCase().trim();
}

function getTopBatters(scorecard) {
  return (scorecard.batting || [])
    .filter((player) => player.balls > 0)
    .sort((a, b) => b.runs - a.runs);
}

function getTopBowlers(scorecard) {
  return (scorecard.bowling || [])
    .filter((player) => player.legalBalls > 0)
    .sort((a, b) => {
      if (b.wickets !== a.wickets) {
        return b.wickets - a.wickets;
      }

      return a.runsConceded - b.runsConceded;
    });
}

function answerFactualQuestion(question, context) {
  const q = normalise(question);
  const {
    currentScore,
    scorecard,
    topBatters,
    topBowlers
  } = context;

  if (
    /\b(top scorer|highest scorer|most runs|leading scorer|best batter|highest run scorer)\b/.test(q)
  ) {
    const player = topBatters[0];

    if (!player) {
      return "There are no recorded batting figures available yet.";
    }

    return `${player.player.name} is the leading scorer with ${player.runs} runs from ${player.balls} balls, at a strike rate of ${player.strikeRate}.`;
  }

  if (
    /\b(most wickets|top bowler|best bowler|leading wicket taker|highest wickets)\b/.test(q)
  ) {
    const player = topBowlers[0];

    if (!player) {
      return "There are no recorded bowling figures available yet.";
    }

    return `${player.player.name} has taken ${player.wickets} wickets, conceding ${player.runsConceded} runs in ${player.overs} overs.`;
  }

  if (
    /\b(current score|score now|what is the score|how many runs|scorecard)\b/.test(q)
  ) {
    return `${scorecard.battingTeam} are ${scorecard.totalRuns}/${scorecard.totalWickets} after ${scorecard.overs} overs.`;
  }

  if (
    /\b(run rate|scoring rate|runs per over)\b/.test(q)
  ) {
    return `The current run rate is ${scorecard.runRate} runs per over.`;
  }

  if (
    /\b(overs|how many overs|overs bowled)\b/.test(q)
  ) {
    return `${scorecard.overs} overs have been completed in this innings.`;
  }

  if (
    /\b(who won|winner|match result|who is winning|result of the match)\b/.test(q)
  ) {
    if (currentScore.status !== "MATCH_COMPLETE") {
      return "The match has not been completed yet, so there is no official winner.";
    }

    if (currentScore.result?.summary) {
      return currentScore.result.summary;
    }

    if (typeof currentScore.result === "string") {
      return currentScore.result;
    }

    return "The match is complete, but an official result is not available in the stored match data.";
  }

  if (
    /\b(first innings|first innings score)\b/.test(q)
  ) {
    if (currentScore.firstInningsRuns == null) {
      return "The first innings score is not available yet.";
    }

    return `The first innings total was ${currentScore.firstInningsRuns} runs.`;
  }

  return null;
}

function isCricketRelated(question) {
  const q = normalise(question);

  const cricketTerms = [
    "cricket", "match", "innings", "batter", "batsman",
    "bowler", "bowling", "batting", "wicket", "run",
    "over", "ball", "delivery", "boundary", "six",
    "four", "score", "scorecard", "strike rate",
    "economy", "run rate", "powerplay", "partnership",
    "maiden", "wide", "no ball", "lbw", "caught",
    "stumped", "run out", "dismissal", "fielding",
    "dot ball", "pressure", "momentum", "chase",
    "target", "required rate", "required run rate"
  ];

  return cricketTerms.some((term) => {
    return new RegExp(
      `(^|\\W)${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\W|$)`,
      "i"
    ).test(q);
  });
}

export async function askMatchQuestion({
  matchId = "demo",
  question
}) {
  if (matchId !== "demo") {
    throw new Error("Match not found.");
  }

  if (typeof question !== "string" || !question.trim()) {
    throw new Error("Please enter a question.");
  }

  const cleanQuestion = question.trim();

  if (cleanQuestion.length > 500) {
    throw new Error("Question cannot exceed 500 characters.");
  }

  const currentScore = getCurrentScore();

  if (currentScore.matchId !== matchId) {
    throw new Error("Match state not found.");
  }

  const innings = currentScore.innings;

  const [scorecard, allBalls] = await Promise.all([
    getScorecard(matchId, innings),
    getAllBalls(matchId)
  ]);

  const recentBalls = allBalls
    .filter((ball) => ball.innings === innings)
    .slice(-12)
    .map((ball) => ({
      batter: ball.striker?.name || "Unknown",
      bowler: ball.bowler?.name || "Unknown",
      batterRuns: ball.batterRuns ?? ball.runs ?? 0,
      extras: ball.extras || 0,
      wicket: ball.isWicket,
      legal: ball.isLegal
    }));

  const topBatters = getTopBatters(scorecard);
  const topBowlers = getTopBowlers(scorecard);

  const context = {
    currentScore,
    scorecard,
    topBatters,
    topBowlers
  };

  // Answer known statistical questions directly from backend data.
  const factualAnswer = answerFactualQuestion(
    cleanQuestion,
    context
  );

  if (factualAnswer) {
    return {
      answer: factualAnswer,
      matchId,
      innings,
      generatedAt: new Date().toISOString()
    };
  }

  // Do not send unrelated questions to the cricket assistant.
  if (!isCricketRelated(cleanQuestion)) {
    return {
      answer: "I can help with questions about this cricket match, its players, scorecard, bowling, batting and match situation. Please ask me something related to the match.",
      matchId,
      innings,
      generatedAt: new Date().toISOString()
    };
  }

  const matchContext = {
    matchStatus: currentScore.status,
    innings,
    battingTeam: scorecard.battingTeam,
    score: `${scorecard.totalRuns}/${scorecard.totalWickets}`,
    overs: scorecard.overs,
    runRate: scorecard.runRate,
    firstInningsRuns: currentScore.firstInningsRuns,
    result: currentScore.result,
    topBatters: topBatters.slice(0, 5).map((player) => ({
      name: player.player.name,
      runs: player.runs,
      balls: player.balls,
      strikeRate: player.strikeRate
    })),
    topBowlers: topBowlers.slice(0, 5).map((player) => ({
      name: player.player.name,
      wickets: player.wickets,
      overs: player.overs,
      runsConceded: player.runsConceded,
      economy: player.economy
    })),
    recentBalls
  };

  // Generate answers locally using verified match statistics.
  const q = normalise(cleanQuestion);

  const recentRuns = recentBalls.reduce(
    (total, ball) => total + ball.batterRuns + ball.extras,
    0
  );

  const recentWickets = recentBalls.filter(
    (ball) => ball.wicket
  ).length;

  const recentBoundaries = recentBalls.filter(
    (ball) => ball.batterRuns === 4 || ball.batterRuns === 6
  ).length;

  let answer = null;

  if (/\b(last|recent)\s*(balls|deliveries|12 balls)\b/.test(q)) {
    answer = recentBalls.length
      ? `In the last ${recentBalls.length} recorded deliveries, ${scorecard.battingTeam} scored ${recentRuns} runs, lost ${recentWickets} wickets and hit ${recentBoundaries} boundaries.`
      : "No recent delivery information is available yet.";
  }

  if (!answer && /\b(wickets fallen|wickets lost|how many wickets)\b/.test(q)) {
    answer = `${scorecard.totalWickets} wickets have fallen. ${scorecard.battingTeam} are ${scorecard.totalRuns}/${scorecard.totalWickets}.`;
  }

  if (!answer && /\b(boundaries|fours and sixes|number of fours|number of sixes)\b/.test(q)) {
    const fours = scorecard.batting.reduce(
      (total, player) => total + player.fours, 0
    );
    const sixes = scorecard.batting.reduce(
      (total, player) => total + player.sixes, 0
    );

    answer = `The batting side has scored ${fours} fours and ${sixes} sixes in this innings.`;
  }

  if (!answer && /\b(batting|batting performance|how is the batting)\b/.test(q)) {
    const leaders = topBatters.slice(0, 3);

    answer = leaders.length
      ? `The leading batters are ${leaders.map((p) => `${p.player.name} with ${p.runs} runs from ${p.balls} balls`).join("; ")}.`
      : "No batting figures are available yet.";
  }

  if (!answer && /\b(bowling|bowling performance|how is the bowling)\b/.test(q)) {
    const leaders = topBowlers.slice(0, 3);

    answer = leaders.length
      ? `The leading bowling figures are ${leaders.map((p) => `${p.player.name} with ${p.wickets} wickets and ${p.runsConceded} runs conceded`).join("; ")}.`
      : "No bowling figures are available yet.";
  }

  if (!answer && /\b(run rate|scoring rate|runs per over)\b/.test(q)) {
    answer = `The current run rate is ${scorecard.runRate} runs per over.`;
  }

  if (!answer && /\b(overs|how many overs|overs bowled)\b/.test(q)) {
    answer = `${scorecard.overs} overs have been completed in this innings.`;
  }

  if (!answer && /\b(first innings|first innings score)\b/.test(q)) {
    answer = currentScore.firstInningsRuns == null
      ? "The first innings score is not available yet."
      : `The first innings total was ${currentScore.firstInningsRuns} runs.`;
  }

  if (!answer && /\b(who won|winner|match result|who is winning|result of the match)\b/.test(q)) {
    answer = currentScore.status !== "MATCH_COMPLETE"
      ? "The match has not been completed yet, so there is no official winner."
      : currentScore.result?.summary || "The match is complete, but an official result is not available.";
  }

  if (!answer) {
    answer = `I can provide verified match statistics. Currently, ${scorecard.battingTeam} are ${scorecard.totalRuns}/${scorecard.totalWickets} after ${scorecard.overs} overs, with a run rate of ${scorecard.runRate}. Some detailed analysis is unavailable without an AI provider.`;
  }

  return {
    answer,
    matchId,
    innings,
    generatedAt: new Date().toISOString()
  };
}
