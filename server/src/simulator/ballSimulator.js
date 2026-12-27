
import { prisma } from "../config/database.js";
import { saveBall } from "../services/ballService.js";
import { scoreCompletedOver } from "../services/predictionService.js";
import { publishMatchAnalysis } from "../services/matchAnalysisPublisher.js";
import { broadcastMatchReset } from "../websocket/matchHub.js";

import {
  matchState,
  startNewInnings,
  resetMatchState
} from "./matchState.js";

const BALL_INTERVAL = 3000;
const MATCH_RESET_DELAY = 8000;

let simulatorTimer = null;
let isGenerating = false;

let indiaPlayers = [];
let australiaPlayers = [];

let striker = null;
let nonStriker = null;
let dismissedPlayerIds = new Set();

function getBattingPlayers() {
  return matchState.innings === 1
    ? indiaPlayers
    : australiaPlayers;
}

function getBowlingPlayers() {
  return matchState.innings === 1
    ? australiaPlayers
    : indiaPlayers;
}

function selectNextBatter() {
  return getBattingPlayers().find(
    (player) =>
      !dismissedPlayerIds.has(player.id) &&
      player.id !== striker?.id &&
      player.id !== nonStriker?.id
  ) || null;
}

function generateDelivery() {
  const outcomes = [
    { batterRuns: 0, extras: 0, isWicket: false, isLegal: true, weight: 25 },
    { batterRuns: 1, extras: 0, isWicket: false, isLegal: true, weight: 30 },
    { batterRuns: 2, extras: 0, isWicket: false, isLegal: true, weight: 12 },
    { batterRuns: 3, extras: 0, isWicket: false, isLegal: true, weight: 2 },
    { batterRuns: 4, extras: 0, isWicket: false, isLegal: true, weight: 15 },
    { batterRuns: 6, extras: 0, isWicket: false, isLegal: true, weight: 8 },
    { batterRuns: 0, extras: 0, isWicket: true, isLegal: true, weight: 5 },
    { batterRuns: 0, extras: 1, isWicket: false, isLegal: false, extraType: "wide", weight: 2 },
    { batterRuns: 0, extras: 1, isWicket: false, isLegal: false, extraType: "no-ball", weight: 1 }
  ];

  const totalWeight = outcomes.reduce(
    (total, outcome) => total + outcome.weight,
    0
  );

  let random = Math.random() * totalWeight;

  for (const outcome of outcomes) {
    random -= outcome.weight;

    if (random <= 0) {
      const { weight, ...delivery } = outcome;
      return delivery;
    }
  }

  return {
    batterRuns: 0,
    extras: 0,
    isWicket: false,
    isLegal: true
  };
}

function restorePlayerPositions(previousBalls) {
  dismissedPlayerIds = new Set(
    previousBalls
      .filter((ball) => ball.isWicket && ball.dismissedPlayerId)
      .map((ball) => ball.dismissedPlayerId)
  );

  const latest = previousBalls[previousBalls.length - 1];

  if (latest?.strikerId && latest?.nonStrikerId) {
    striker = getBattingPlayers().find(
      (player) => player.id === latest.strikerId
    ) || null;

    nonStriker = getBattingPlayers().find(
      (player) => player.id === latest.nonStrikerId
    ) || null;
  }

  if (!striker || !nonStriker) {
    const available = getBattingPlayers().filter(
      (player) => !dismissedPlayerIds.has(player.id)
    );

    striker = available[0] || null;
    nonStriker = available[1] || null;
  }

  if (latest) {
    const legalBallsInOver = previousBalls.filter(
      (ball) =>
        ball.innings === matchState.innings &&
        ball.over === latest.over &&
        ball.isLegal
    ).length;

    const completedOver =
      latest.isLegal && legalBallsInOver === 6;

    if (completedOver) {
      [striker, nonStriker] = [nonStriker, striker];
    } else {
      const runsForRotation =
        latest.batterRuns +
        (["bye", "leg-bye"].includes(latest.extraType)
          ? latest.extras
          : 0);

      if (runsForRotation % 2 === 1) {
        [striker, nonStriker] = [nonStriker, striker];
      }
    }

    if (latest.isWicket && latest.dismissedPlayerId === striker?.id) {
      dismissedPlayerIds.add(striker.id);
      striker = selectNextBatter();
    }
  }
}

async function loadPlayers() {
  const players = await prisma.player.findMany({
    where: {
      matchId: matchState.matchId,
      isActive: true
    },
    orderBy: {
      battingOrder: "asc"
    }
  });

  indiaPlayers = players.filter(
    (player) => player.team === "India"
  );

  australiaPlayers = players.filter(
    (player) => player.team === "Australia"
  );

  if (indiaPlayers.length < 2 || australiaPlayers.length < 2) {
    throw new Error(
      "Not enough demo players found. Please run the database seed command."
    );
  }

  const previousBalls = await prisma.ball.findMany({
    where: {
      matchId: matchState.matchId,
      innings: matchState.innings
    },
    orderBy: {
      seq: "asc"
    }
  });

  restorePlayerPositions(previousBalls);

  console.log(
    `Players loaded: India ${indiaPlayers.length}, Australia ${australiaPlayers.length}`
  );
}

function getCurrentBowler() {
  const bowlers = getBowlingPlayers().filter(
    (player) =>
      player.role === "BOWLER" ||
      player.role === "ALL_ROUNDER"
  );

  if (!bowlers.length) {
    return getBowlingPlayers()[0];
  }

  return bowlers[matchState.currentOver % bowlers.length];
}

function prepareNextInnings() {
  console.log(`Innings ${matchState.innings} completed.`);

  if (matchState.innings >= 2) {
    return false;
  }

  startNewInnings();

  striker = null;
  nonStriker = null;
  dismissedPlayerIds = new Set();

  const available = getBattingPlayers();

  striker = available[0];
  nonStriker = available[1];

  console.log("Starting innings 2: Australia batting.");

  return true;
}

async function resetDemoMatch() {
  console.log("🏁 Match completed!");
  console.log(
    `🏆 ${matchState.result?.summary || "Demo match completed."}`
  );

  console.log(
    `Next match cycle starts in ${MATCH_RESET_DELAY / 1000} seconds...`
  );

  // Give final commentary, prediction scoring and analysis time to finish.
  await new Promise((resolve) =>
    setTimeout(resolve, MATCH_RESET_DELAY)
  );

  await prisma.$transaction(async (tx) => {
    // Clear old predictions.
    await tx.prediction.deleteMany({
        where: {
        matchId: "demo"
        }
    });

    // Clear previous innings AI analysis.
    await tx.matchAnalysis.deleteMany({
        where: {
        matchId: "demo"
        }
    });

    // Clear previous match deliveries.
    await tx.ball.deleteMany({
        where: {
        matchId: "demo"
        }
    });

    await tx.ball.deleteMany({
      where: {
        matchId: "demo"
      }
    });

    await tx.match.update({
      where: {
        id: "demo"
      },
      data: {
        status: "LIVE"
      }
    });
  });

  // Reset the in-memory score and sequence.
  resetMatchState();
  matchState.seq = 0;

  // Reset batter positions for the new first innings.
  striker = null;
  nonStriker = null;
  dismissedPlayerIds = new Set();

  await loadPlayers();

  // Notify all connected viewers that a new match has started.
  broadcastMatchReset(matchState.matchId);

  console.log("🔄 Demo match has been reset!");
  console.log("🇮🇳 India will bat first again.");
  console.log("🏏 Continuous simulation resumed.");
}

async function generateBall() {
  if (isGenerating || matchState.status === "MATCH_COMPLETE") {
    return;
  }

  isGenerating = true;

  try {
    // Generate the completed innings analysis before changing innings.
    if (matchState.status === "INNINGS_COMPLETE") {
      const completedInnings = matchState.innings;
      const completedMatchId = matchState.matchId;

      publishMatchAnalysis({
        matchId: completedMatchId,
        innings: completedInnings
      });

      const canContinue = prepareNextInnings();

      if (!canContinue) return;
    }

    if (!striker || !nonStriker) {
      throw new Error("Unable to identify the two active batters.");
    }

    const bowler = getCurrentBowler();

    if (!bowler) {
      throw new Error("Unable to identify the current bowler.");
    }

    const delivery = generateDelivery();
    const dismissedPlayer = delivery.isWicket ? striker : null;

    const result = await saveBall({
      runs: delivery.batterRuns,
      batterRuns: delivery.batterRuns,
      extras: delivery.extras,
      extraType: delivery.extraType || null,
      isWicket: delivery.isWicket,
      isLegal: delivery.isLegal,
      dismissalType: delivery.isWicket ? "BOWLED" : null,
      strikerId: striker.id,
      nonStrikerId: nonStriker.id,
      bowlerId: bowler.id,
      dismissedPlayerId: dismissedPlayer?.id || null
    });

    const previousStriker = striker;

    const runsForRotation =
      delivery.batterRuns +
      (["bye", "leg-bye"].includes(delivery.extraType)
        ? delivery.extras
        : 0);

    if (runsForRotation % 2 === 1) {
      [striker, nonStriker] = [nonStriker, striker];
    }

    if (delivery.isWicket) {
      dismissedPlayerIds.add(previousStriker.id);
      striker = selectNextBatter();
    }

    if (
      delivery.isLegal &&
      result.score.overs.endsWith(".0") &&
      result.score.legalBalls > 0
    ) {
      [striker, nonStriker] = [nonStriker, striker];
    }

    console.log(
      `Ball ${result.ball.seq}: ${previousStriker.name} vs ${bowler.name} | ` +
      `${delivery.batterRuns + delivery.extras} run(s) | ` +
      `Score: ${result.score.runs}/${result.score.wickets} | ` +
      `Overs: ${result.score.overs}`
    );

    // Prediction scoring remains asynchronous.
    if (
      delivery.isLegal &&
      result.score.overs.endsWith(".0") &&
      result.score.legalBalls > 0
    ) {
      const completedInnings = result.ball.innings;
      const completedOver = result.ball.over;

      scoreCompletedOver({
        matchId: result.ball.matchId,
        innings: completedInnings,
        over: completedOver
      })
        .then((scoringResult) => {
          if (scoringResult.scored) {
            console.log(
              `🏏 Predictions scored: innings ${completedInnings}, ` +
              `over ${completedOver}, actual runs ${scoringResult.actualRuns}, ` +
              `${scoringResult.predictionsScored} prediction(s).`
            );
          }
        })
        .catch((error) => {
          console.error(
            "Prediction scoring error:",
            error.message
          );
        });
    }

    // Generate the second-innings analysis before resetting the match.
    if (result.score.status === "MATCH_COMPLETE") {
      publishMatchAnalysis({
        matchId: result.ball.matchId,
        innings: result.ball.innings
      });

      await resetDemoMatch();
      return;
    }

  } catch (error) {
    console.error("Ball simulator error:", error.message);
  } finally {
    isGenerating = false;
  }
}

export async function startBallSimulator() {
  if (simulatorTimer) {
    console.log("Ball simulator is already running.");
    return;
  }

  try {
    await loadPlayers();

    // If the server starts with an already completed match,
    // reset it so the demo can continue.
    if (
      matchState.status === "MATCH_COMPLETE" ||
      (
        matchState.status === "INNINGS_COMPLETE" &&
        matchState.innings >= 2
      )
    ) {
      await resetDemoMatch();
    }

    console.log("🏏 Krikbuzz continuous player-aware simulator started!");

    if (striker && nonStriker) {
      console.log(
        `Opening batters: ${striker.name} and ${nonStriker.name}`
      );
    }

    console.log("⏱️ New delivery approximately every 3 seconds.");

    await generateBall();

    simulatorTimer = setInterval(() => {
      generateBall();
    }, BALL_INTERVAL);

  } catch (error) {
    console.error("Could not start ball simulator:", error.message);
  }
}

export function stopBallSimulator() {
  if (simulatorTimer) {
    clearInterval(simulatorTimer);
    simulatorTimer = null;
  }

  console.log("Krikbuzz ball simulator stopped.");
}
