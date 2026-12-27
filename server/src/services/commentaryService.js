
const OLLAMA_URL = "http://127.0.0.1:11434/api/chat";
const AI_MODEL = "llama3.2:3b";

function generateFactualCommentary(ball) {
  const batter = ball.striker?.name || "The batter";
  const bowler = ball.bowler?.name || "The bowler";

  const batterRuns = ball.batterRuns ?? ball.runs ?? 0;
  const extras = ball.extras || 0;
  const totalRuns = batterRuns + extras;

  if (ball.isWicket) {
    const dismissal = ball.dismissalType || "dismissed";

    return `WICKET! ${batter} is ${dismissal.toLowerCase()} off ${bowler}.`;
  }

  if (ball.extraType === "wide") {
    return `Wide! ${bowler} concedes an extra run.`;
  }

  if (ball.extraType === "no-ball") {
    return `No-ball! ${bowler} concedes an extra run.`;
  }

  if (totalRuns === 6) {
    return `SIX! ${batter} scores six runs off ${bowler}. What a maximum!`;
  }

  if (totalRuns === 4) {
    return `FOUR! ${batter} scores a boundary against ${bowler}.`;
  }

  if (totalRuns === 0) {
    return `Dot ball! ${bowler} keeps ${batter} scoreless.`;
  }

  if (totalRuns === 1) {
    return `${batter} takes a single off ${bowler}.`;
  }

  return `${batter} collects ${totalRuns} runs off ${bowler}.`;
}

export async function generateCommentary(ball, score) {
  const factualCommentary = generateFactualCommentary(ball);

  // The actual delivery outcome is generated from verified simulator data.
  // Never allow AI to replace it with invented events.
  return factualCommentary;
}

export const commentaryService = {
  generateCommentary
};
