function createInsight(ball, ballData) {
  const {
    batter,
    bowler,
    batterRuns,
    extras,
    totalRuns,
    isWicket,
    dismissalType,
    extraType,
    currentScore,
    overs
  } = ballData;

  if (isWicket) {
    return `${batter} has been dismissed by ${bowler}${dismissalType ? ` (${dismissalType.toLowerCase().replace(/_/g, " ")})` : ""}. The batting side is now ${currentScore} after ${overs} overs.`;
  }

  if (batterRuns === 6) {
    return `${batter} hits a six off ${bowler}, adding six runs to the total. The score moves to ${currentScore}.`;
  }

  if (batterRuns === 4) {
    return `${batter} finds the boundary against ${bowler} for four runs. The score is now ${currentScore}.`;
  }

  if (extraType === "wide") {
    return `${bowler} concedes ${extras} wide run(s). The batting side receives an extra without a legal delivery.`;
  }

  if (extraType === "no-ball") {
    return `${bowler} concedes a no-ball, adding ${extras} extra run(s) to the total.`;
  }

  if (totalRuns === 0) {
    return `${bowler} keeps ${batter} scoreless on this delivery, with no runs added.`;
  }

  if (extras > 0) {
    return `${totalRuns} run(s) are added against ${bowler}, including ${extras} extra(s). The score is now ${currentScore}.`;
  }

  return `${batter} takes ${batterRuns} run(s) against ${bowler}. The total moves to ${currentScore}.`;
}

export async function generateBallInsight(ball, score) {
  const batter = ball.striker?.name || "The batter";
  const bowler = ball.bowler?.name || "The bowler";

  const batterRuns = ball.batterRuns ?? ball.runs ?? 0;
  const extras = ball.extras || 0;
  const totalRuns = batterRuns + extras;

  const ballData = {
    delivery: ball.seq,
    innings: ball.innings,
    over: ball.over,
    ball: ball.ball,
    batter,
    bowler,
    batterRuns,
    extras,
    totalRuns,
    extraType: ball.extraType,
    isWicket: ball.isWicket,
    dismissalType: ball.dismissalType,
    currentScore: `${score.runs}/${score.wickets}`,
    overs: score.overs,
    runRate: score.runRate
  };

  try {
    return {
      ballSeq: ball.seq,
      innings: ball.innings,
      insight: createInsight(ball, ballData),
      generatedAt: new Date().toISOString()
    };
  } catch (error) {
    console.error(
      `Ball insight generation failed for delivery ${ball.seq}:`,
      error.message
    );

    return null;
  }
}
