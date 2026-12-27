import { getBallsSince } from "../services/ballService.js";

export async function getReplayBalls(matchId, since = 0) {
  if (typeof matchId !== "string" || !matchId.trim()) {
    throw new Error("Invalid match ID");
  }

  const sequence = Number(since);

  if (!Number.isSafeInteger(sequence) || sequence < 0) {
    throw new Error("Invalid sequence number");
  }

  const balls = await getBallsSince(matchId, sequence);

  return balls;
}