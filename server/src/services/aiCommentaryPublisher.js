
import { generateCommentary } from "./commentaryService.js";
import { broadcastAICommentary } from "../websocket/matchHub.js";

let commentaryQueue = Promise.resolve();
let queuedDeliveries = 0;

function createFallbackCommentary(ball) {
  const batter = ball.striker?.name || "The batter";
  const bowler = ball.bowler?.name || "The bowler";
  const batterRuns = ball.batterRuns ?? ball.runs ?? 0;
  const extras = ball.extras || 0;
  const totalRuns = batterRuns + extras;

  if (ball.isWicket) {
    return `WICKET! ${batter} is dismissed by ${bowler}.`;
  }

  if (batterRuns === 6) {
    return `SIX! ${batter} adds six runs against ${bowler}.`;
  }

  if (batterRuns === 4) {
    return `FOUR! ${batter} scores a boundary against ${bowler}.`;
  }

  if (totalRuns === 0) {
    return `${bowler} keeps ${batter} scoreless on this delivery.`;
  }

  return `${batter} and ${bowler}: ${totalRuns} run(s) from this delivery.`;
}

async function processDelivery(ball, score) {
  const startedAt = Date.now();

  try {
    const commentary = await generateCommentary(ball, score);

    const finalCommentary =
      commentary || createFallbackCommentary(ball);

    broadcastAICommentary(ball, finalCommentary);

    console.log(
      `🏏 Commentary delivered for ball ${ball.seq} in ${Date.now() - startedAt}ms` +
      (commentary ? "" : " (fallback)")
    );
  } catch (error) {
    console.error(
      `Commentary failed for ball ${ball.seq}:`,
      error.message
    );

    broadcastAICommentary(ball, createFallbackCommentary(ball));
  }
}

export function publishAICommentary(ball, score) {
  queuedDeliveries += 1;

  commentaryQueue = commentaryQueue
    .then(() => processDelivery(ball, score))
    .catch((error) => {
      console.error("Commentary queue error:", error.message);
    })
    .finally(() => {
      queuedDeliveries -= 1;
    });

  console.log(
    `📥 Commentary queued for ball ${ball.seq}. Pending: ${queuedDeliveries}`
  );
}
