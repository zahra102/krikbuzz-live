
import { prisma } from "../config/database.js";

import {
  matchState,
  applyBallToState,
  restoreMatchState
} from "../simulator/matchState.js";

import {
  broadcastBall,
  broadcastPredictionScored
} from "../websocket/matchHub.js";

import { publishAICommentary } from "./aiCommentaryPublisher.js";
import { publishBallInsight } from "./ballInsightPublisher.js";
import { scoreCompletedOver } from "./predictionService.js";

// ==========================================
// VALIDATION
// ==========================================

function validateBall(data) {
  if (!data || typeof data !== "object") {
    throw new Error("Invalid delivery data");
  }

  const {
    runs = 0,
    extras = 0,
    batterRuns = runs,
    isWicket = false,
    isLegal = true
  } = data;

  for (const [name, value] of [
    ["runs", runs],
    ["extras", extras],
    ["batterRuns", batterRuns]
  ]) {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`${name} must be a non-negative integer`);
    }
  }

  if (typeof isWicket !== "boolean" || typeof isLegal !== "boolean") {
    throw new Error("Wicket and legal-delivery values must be booleans");
  }

  if (runs !== batterRuns) {
    throw new Error("Runs must equal batterRuns");
  }

  if (!isLegal && extras === 0) {
    throw new Error("Illegal deliveries must contain extras");
  }
}

// ==========================================
// INITIALIZE BALL STATE
// ==========================================

export async function initializeBallState() {
  const balls = await prisma.ball.findMany({
    where: { matchId: matchState.matchId },
    orderBy: { seq: "asc" }
  });

  if (balls.length > 0) {
    restoreMatchState(balls);

    console.log(
      `Restored match: ${matchState.runs}/${matchState.wickets} in innings ${matchState.innings}`
    );

    console.log(`Continuing from delivery sequence ${matchState.seq}`);

    if (matchState.status === "MATCH_COMPLETE") {
      console.log(`🏆 ${matchState.result?.summary || "Match completed."}`);
    }
  } else {
    console.log("No previous deliveries found. Starting a fresh match.");
  }

  return matchState;
}

// ==========================================
// SAVE BALL
// ==========================================

export async function saveBall(data) {
  validateBall(data);

  if (matchState.status !== "LIVE") {
    throw new Error("Match is not currently live");
  }

  const {
    runs = 0,
    extras = 0,
    batterRuns = runs,
    isWicket = false,
    isLegal = true,
    extraType = null,
    dismissalType = null,
    strikerId = null,
    nonStrikerId = null,
    bowlerId = null,
    dismissedPlayerId = null
  } = data;

  const seq = matchState.seq + 1;
  const over = Math.floor(matchState.legalBalls / 6);
  const ball = (matchState.legalBalls % 6) + 1;

  const savedBall = await prisma.ball.create({
    data: {
      matchId: matchState.matchId,
      seq,
      innings: matchState.innings,
      over,
      ball,
      runs: batterRuns,
      batterRuns,
      extras,
      extraType,
      isWicket,
      isLegal,
      dismissalType,
      strikerId,
      nonStrikerId,
      bowlerId,
      dismissedPlayerId
    },
    include: {
      striker: true,
      nonStriker: true,
      bowler: true,
      dismissedPlayer: true
    }
  });

  // Update live match state.
  applyBallToState(savedBall);

  const score = getCurrentScore();

  // Broadcast the delivery to connected fans.
  try {
    broadcastBall(savedBall, score);
  } catch (error) {
    console.error("WebSocket broadcast failed:", error.message);
  }

  // AI commentary runs independently of live scoring.
  publishAICommentary(savedBall, score);

  // AI ball insight runs independently of live scoring.
  publishBallInsight(savedBall, score);

  // ==========================================
  // AUTOMATIC PREDICTION SCORING
  // ==========================================

  // A completed over contains six legal deliveries.
  // Wides and no-balls do not count towards the six deliveries.

  if (
    savedBall.isLegal &&
    matchState.legalBalls > 0 &&
    matchState.legalBalls % 6 === 0
  ) {
    scoreCompletedOver({
      matchId: savedBall.matchId,
      innings: savedBall.innings,
      over: savedBall.over
    })
      .then((result) => {
        if (result?.scored) {
          broadcastPredictionScored({
            matchId: savedBall.matchId,
            innings: savedBall.innings,
            over: savedBall.over,
            actualRuns: result.actualRuns,
            predictionsScored: result.predictionsScored
          });
        }
      })
      .catch((error) => {
        console.error(
          "Prediction scoring failed:",
          error.message
        );
      });
  }

  return {
    ball: savedBall,
    score
  };
}

// ==========================================
// GET BALLS SINCE SEQUENCE
// ==========================================

export async function getBallsSince(matchId, since = 0) {
  const sequence = Number(since);

  if (!Number.isSafeInteger(sequence) || sequence < 0) {
    throw new Error("Invalid sequence number");
  }

  return prisma.ball.findMany({
    where: {
      matchId,
      seq: { gt: sequence }
    },
    include: {
      striker: true,
      nonStriker: true,
      bowler: true,
      dismissedPlayer: true
    },
    orderBy: { seq: "asc" }
  });
}

// ==========================================
// GET ALL BALLS
// ==========================================

export async function getAllBalls(matchId) {
  return prisma.ball.findMany({
    where: { matchId },
    include: {
      striker: true,
      nonStriker: true,
      bowler: true,
      dismissedPlayer: true
    },
    orderBy: { seq: "asc" }
  });
}

// ==========================================
// GET PLAYERS
// ==========================================

export async function getPlayers(matchId) {
  return prisma.player.findMany({
    where: { matchId },
    orderBy: [
      { team: "asc" },
      { battingOrder: "asc" }
    ]
  });
}

// ==========================================
// SCORECARD HELPERS
// ==========================================

function getDismissalDescription(type) {
  const descriptions = {
    BOWLED: "b Bowled",
    CAUGHT: "c Caught",
    LBW: "lbw",
    RUN_OUT: "run out",
    STUMPED: "st",
    HIT_WICKET: "hit wicket",
    RETIRED_HURT: "retired hurt",
    OTHER: "out"
  };

  return descriptions[type] || "Not out";
}

function createEmptyBatter(player) {
  return {
    player,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    dismissed: false,
    dismissalType: null,
    dismissalDescription: "Not out"
  };
}

function createEmptyBowler(player) {
  return {
    player,
    legalBalls: 0,
    runsConceded: 0,
    wickets: 0,
    maidens: 0
  };
}

// ==========================================
// GET SCORECARD
// ==========================================

export async function getScorecard(matchId, innings) {
  if (![1, 2].includes(Number(innings))) {
    throw new Error("Innings must be either 1 or 2");
  }

  const inningsNumber = Number(innings);

  const battingTeam = inningsNumber === 1 ? "India" : "Australia";

  const [players, balls] = await Promise.all([
    prisma.player.findMany({
      where: {
        matchId,
        team: battingTeam
      },
      orderBy: { battingOrder: "asc" }
    }),

    prisma.ball.findMany({
      where: {
        matchId,
        innings: inningsNumber
      },
      include: {
        striker: true,
        bowler: true,
        dismissedPlayer: true
      },
      orderBy: { seq: "asc" }
    })
  ]);

  const batters = new Map();
  const bowlers = new Map();

  for (const player of players) {
    batters.set(player.id, createEmptyBatter(player));
  }

  const extras = {
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0,
    other: 0,
    total: 0
  };

  let totalRuns = 0;
  let totalWickets = 0;
  let legalBalls = 0;

  const fallOfWickets = [];

  for (const ball of balls) {
    const batterRuns = ball.batterRuns ?? ball.runs ?? 0;
    const extraRuns = ball.extras || 0;

    totalRuns += batterRuns + extraRuns;

    if (ball.extraType === "wide") {
      extras.wides += extraRuns;
    } else if (ball.extraType === "no-ball") {
      extras.noBalls += extraRuns;
    } else if (ball.extraType === "bye") {
      extras.byes += extraRuns;
    } else if (ball.extraType === "leg-bye") {
      extras.legByes += extraRuns;
    } else if (extraRuns > 0) {
      extras.other += extraRuns;
    }

    extras.total += extraRuns;

    if (ball.isLegal) {
      legalBalls += 1;
    }

    if (ball.striker) {
      const id = ball.striker.id;

      if (!batters.has(id)) {
        batters.set(id, createEmptyBatter(ball.striker));
      }

      const batter = batters.get(id);

      if (ball.extraType !== "wide") {
        batter.balls += 1;
      }

      batter.runs += batterRuns;

      if (batterRuns === 4) batter.fours += 1;
      if (batterRuns === 6) batter.sixes += 1;
    }

    if (ball.isWicket && ball.dismissedPlayerId) {
      const dismissedId = ball.dismissedPlayerId;

      let dismissedBatter = batters.get(dismissedId);

      if (!dismissedBatter && ball.dismissedPlayer) {
        dismissedBatter = createEmptyBatter(ball.dismissedPlayer);
        batters.set(dismissedId, dismissedBatter);
      }

      if (dismissedBatter) {
        dismissedBatter.dismissed = true;
        dismissedBatter.dismissalType = ball.dismissalType;
        dismissedBatter.dismissalDescription =
          getDismissalDescription(ball.dismissalType);
      }

      totalWickets += 1;

      fallOfWickets.push({
        wicket: totalWickets,
        score: totalRuns,
        over: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
        player: ball.dismissedPlayer?.name || "Unknown batter",
        dismissalType: ball.dismissalType
      });
    }

    if (ball.bowler) {
      const id = ball.bowler.id;

      if (!bowlers.has(id)) {
        bowlers.set(id, createEmptyBowler(ball.bowler));
      }

      const bowler = bowlers.get(id);

      if (ball.isLegal) {
        bowler.legalBalls += 1;
      }

      const bowlerRuns =
        batterRuns +
        (
          ball.extraType === "bye" ||
          ball.extraType === "leg-bye"
            ? 0
            : extraRuns
        );

      bowler.runsConceded += bowlerRuns;

      const bowlerCreditedDismissals = [
        "BOWLED",
        "CAUGHT",
        "LBW",
        "STUMPED",
        "HIT_WICKET"
      ];

      if (
        ball.isWicket &&
        bowlerCreditedDismissals.includes(ball.dismissalType)
      ) {
        bowler.wickets += 1;
      }
    }
  }

  const batting = [...batters.values()]
    .sort((a, b) => a.player.battingOrder - b.player.battingOrder)
    .map((batter) => ({
      ...batter,
      strikeRate: batter.balls
        ? Number(((batter.runs / batter.balls) * 100).toFixed(2))
        : 0
    }));

  const bowling = [...bowlers.values()].map((bowler) => {
    const overs =
      `${Math.floor(bowler.legalBalls / 6)}.${bowler.legalBalls % 6}`;

    const economy = bowler.legalBalls
      ? Number(
          (bowler.runsConceded / (bowler.legalBalls / 6)).toFixed(2)
        )
      : 0;

    return {
      ...bowler,
      overs,
      economy
    };
  });

  return {
    innings: inningsNumber,
    battingTeam,
    totalRuns,
    totalWickets,
    legalBalls,
    overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
    runRate: legalBalls
      ? Number((totalRuns / (legalBalls / 6)).toFixed(2))
      : 0,
    extras,
    fallOfWickets,
    batting,
    bowling
  };
}

// ==========================================
// GET CURRENT SCORE
// ==========================================

export function getCurrentScore() {
  return {
    matchId: matchState.matchId,
    innings: matchState.innings,
    seq: matchState.seq,
    runs: matchState.runs,
    wickets: matchState.wickets,
    legalBalls: matchState.legalBalls,
    overs: `${Math.floor(matchState.legalBalls / 6)}.${matchState.legalBalls % 6}`,
    runRate: matchState.runRate,
    status: matchState.status,
    firstInningsRuns: matchState.firstInningsRuns,
    result: matchState.result
  };
}

// ==========================================
// SERVICE EXPORT
// ==========================================

export const ballService = {
  initializeBallState,
  saveBall,
  getBallsSince,
  getAllBalls,
  getPlayers,
  getScorecard,
  getCurrentScore
};
