
import { prisma } from "../config/database.js";
import { matchState } from "../simulator/matchState.js";

const BUCKETS = ["0-5", "6-10", "11+"];

function getActualBucket(runs) {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

function calculatePoints(predictedBucket, actualRuns) {
  const actualBucket = getActualBucket(actualRuns);
  const predictedIndex = BUCKETS.indexOf(predictedBucket);
  const actualIndex = BUCKETS.indexOf(actualBucket);

  if (predictedIndex === actualIndex) return 10;
  if (Math.abs(predictedIndex - actualIndex) === 1) return 3;
  return 0;
}

function validatePrediction({ userId, matchId, innings, over, bucket }) {
  if (!userId) throw new Error("Authenticated user is required.");
  if (!matchId || typeof matchId !== "string") {
    throw new Error("A valid match ID is required.");
  }

  const inningsNumber = Number(innings);
  const overNumber = Number(over);

  if (![1, 2].includes(inningsNumber)) {
    throw new Error("Innings must be 1 or 2.");
  }

  if (!Number.isInteger(overNumber) || overNumber < 0 || overNumber >= 20) {
    throw new Error("Over must be between 0 and 19.");
  }

  if (!BUCKETS.includes(bucket)) {
    throw new Error("Bucket must be 0-5, 6-10 or 11+.");
  }

  return {
    userId,
    matchId,
    innings: inningsNumber,
    over: overNumber,
    bucket
  };
}

// CREATE PREDICTION
export async function createPrediction(data) {
  const prediction = validatePrediction(data);

  const match = await prisma.match.findUnique({
    where: { id: prediction.matchId },
    select: { id: true, status: true }
  });

  if (!match) throw new Error("Match not found.");
  if (match.status !== "LIVE") {
    throw new Error("Predictions are closed for this match.");
  }

  if (matchState.matchId !== prediction.matchId) {
    throw new Error("Live match state is unavailable.");
  }

  if (matchState.status !== "LIVE") {
    throw new Error("Predictions are currently closed.");
  }

  if (prediction.innings !== matchState.innings) {
    throw new Error("Prediction innings does not match the live innings.");
  }

  const upcomingOver = Math.floor(matchState.legalBalls / 6);

  if (prediction.over !== upcomingOver) {
    throw new Error("You can only predict the upcoming over.");
  }

  const existingDelivery = await prisma.ball.findFirst({
    where: {
      matchId: prediction.matchId,
      innings: prediction.innings,
      over: prediction.over
    },
    select: { id: true }
  });

  if (existingDelivery) {
    throw new Error("Predictions are locked because this over has started.");
  }

  try {
    return await prisma.prediction.create({
      data: prediction,
      select: {
        id: true,
        userId: true,
        matchId: true,
        innings: true,
        over: true,
        bucket: true,
        points: true,
        createdAt: true
      }
    });
  } catch (error) {
    if (error.code === "P2002") {
      throw new Error("You have already submitted a prediction for this over.");
    }
    throw error;
  }
}

// GET CURRENT USER'S PREDICTION STATUS
export async function getUserPredictionStatus({
  userId,
  matchId,
  innings,
  over
}) {
  if (!userId) throw new Error("Authenticated user is required.");
  if (!matchId || typeof matchId !== "string") {
    throw new Error("A valid match ID is required.");
  }

  const inningsNumber = Number(innings);
  const overNumber = Number(over);

  if (![1, 2].includes(inningsNumber)) {
    throw new Error("Innings must be 1 or 2.");
  }

  if (!Number.isInteger(overNumber) || overNumber < 0 || overNumber >= 20) {
    throw new Error("Over must be between 0 and 19.");
  }

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true, status: true }
  });

  if (!match) throw new Error("Match not found.");

  const prediction = await prisma.prediction.findUnique({
    where: {
      userId_matchId_innings_over: {
        userId,
        matchId,
        innings: inningsNumber,
        over: overNumber
      }
    },
    select: {
      id: true,
      innings: true,
      over: true,
      bucket: true,
      points: true,
      createdAt: true
    }
  });

  const existingDelivery = await prisma.ball.findFirst({
    where: {
      matchId,
      innings: inningsNumber,
      over: overNumber
    },
    select: { id: true }
  });

  const liveStateMatches = matchState.matchId === matchId;
  const isCurrentInnings = liveStateMatches &&
    matchState.innings === inningsNumber;

  const isUpcomingOver = isCurrentInnings &&
    Math.floor(matchState.legalBalls / 6) === overNumber;

  const matchIsLive = match.status === "LIVE" &&
    liveStateMatches &&
    matchState.status === "LIVE";

  const locked = Boolean(
    existingDelivery ||
    !matchIsLive ||
    !isCurrentInnings ||
    !isUpcomingOver
  );

  return {
    prediction,
    hasPredicted: Boolean(prediction),
    locked
  };
}

// SCORE A COMPLETED OVER
export async function scoreCompletedOver({ matchId, innings, over }) {
  if (!matchId || ![1, 2].includes(Number(innings))) {
    throw new Error("Invalid match or innings.");
  }

  if (!Number.isInteger(Number(over)) || Number(over) < 0) {
    throw new Error("Invalid over number.");
  }

  const inningsNumber = Number(innings);
  const overNumber = Number(over);

  const completedBalls = await prisma.ball.findMany({
    where: { matchId, innings: inningsNumber, over: overNumber },
    orderBy: { seq: "asc" },
    select: {
      runs: true,
      batterRuns: true,
      extras: true,
      isLegal: true
    }
  });

  const legalDeliveries = completedBalls.filter(ball => ball.isLegal).length;

  if (legalDeliveries < 6) {
    return { scored: false, reason: "Over is not complete." };
  }

  const actualRuns = completedBalls.reduce(
    (total, ball) => total + (ball.batterRuns ?? ball.runs ?? 0) + ball.extras,
    0
  );

  const predictions = await prisma.prediction.findMany({
    where: { matchId, innings: inningsNumber, over: overNumber },
    select: { id: true, bucket: true }
  });

  if (predictions.length === 0) {
    return {
      scored: true,
      matchId,
      innings: inningsNumber,
      over: overNumber,
      actualRuns,
      predictionsScored: 0
    };
  }

  const results = await prisma.$transaction(
    predictions.map(prediction =>
      prisma.prediction.update({
        where: { id: prediction.id },
        data: { points: calculatePoints(prediction.bucket, actualRuns) }
      })
    )
  );

  return {
    scored: true,
    matchId,
    innings: inningsNumber,
    over: overNumber,
    actualRuns,
    actualBucket: getActualBucket(actualRuns),
    predictionsScored: results.length
  };
}

// LEADERBOARD
export async function getLeaderboard(matchId) {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true }
  });

  if (!match) throw new Error("Match not found.");

  const totals = await prisma.prediction.groupBy({
    by: ["userId"],
    where: { matchId },
    _sum: { points: true },
    orderBy: { _sum: { points: "desc" } }
  });

  if (totals.length === 0) return [];

  const users = await prisma.user.findMany({
    where: { id: { in: totals.map(entry => entry.userId) } },
    select: { id: true, name: true }
  });

  const userMap = new Map(users.map(user => [user.id, user.name]));

  return totals.map((entry, index) => ({
    rank: index + 1,
    userId: entry.userId,
    name: userMap.get(entry.userId) || "Unknown user",
    points: entry._sum.points || 0
  }));
}

export const predictionService = {
  createPrediction,
  getUserPredictionStatus,
  scoreCompletedOver,
  getLeaderboard
};
