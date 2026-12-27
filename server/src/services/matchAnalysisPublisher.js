
import { prisma } from "../config/database.js";

import {
  getCurrentScore,
  getScorecard,
  getAllBalls
} from "./ballService.js";

import { generateMatchAnalysis } from "./matchAnalysisService.js";

import {
  broadcastMatchAnalysis,
  getMatchCycle
} from "../websocket/matchHub.js";

// Prevent duplicate generation for the same innings and match cycle.
const activeAnalyses = new Map();

export async function publishMatchAnalysis({
  matchId = "demo",
  innings
} = {}) {
  if (!matchId || ![1, 2].includes(Number(innings))) {
    console.error("Invalid match ID or innings number.");
    return null;
  }

  const inningsNumber = Number(innings);
  const startingCycle = getMatchCycle(matchId);
  const analysisKey = `${matchId}:${inningsNumber}:${startingCycle}`;

  if (activeAnalyses.has(analysisKey)) {
    console.log(
      `Analysis already running for innings ${inningsNumber}.`
    );

    return activeAnalyses.get(analysisKey);
  }

  const analysisPromise = (async () => {
    try {
      // Capture the current match state.
      const currentScore = getCurrentScore();

      // Retrieve the completed innings data.
      const [scorecard, allBalls] = await Promise.all([
        getScorecard(matchId, inningsNumber),
        getAllBalls(matchId)
      ]);

      // Stop if the match has reset while data was loading.
      if (getMatchCycle(matchId) !== startingCycle) {
        console.log(
          `Discarded stale analysis for innings ${inningsNumber}.`
        );
        return null;
      }

      const inningsBalls = allBalls.filter(
        (ball) => ball.innings === inningsNumber
      );

      if (inningsBalls.length === 0) {
        throw new Error("No deliveries found for this innings.");
      }

      const matchContext = {
        status: currentScore.status,
        result: currentScore.result,
        firstInningsRuns: currentScore.firstInningsRuns
      };

      // Generate analysis using actual stored match data.
      const analysis = await generateMatchAnalysis(
        scorecard,
        inningsBalls,
        matchContext
      );

      // Never save or broadcast analysis from an older match cycle.
      if (getMatchCycle(matchId) !== startingCycle) {
        console.log(
          `Discarded stale AI match analysis for innings ${inningsNumber}.`
        );
        return null;
      }

      if (
        !Array.isArray(analysis?.highlights) ||
        analysis.highlights.length !== 3
      ) {
        throw new Error(
          "Analysis must contain exactly three highlights."
        );
      }

      // Save the latest analysis for this match and innings.
      // This replaces the previous cycle's analysis.
      const savedAnalysis = await prisma.matchAnalysis.upsert({
        where: {
          matchId_innings: {
            matchId,
            innings: inningsNumber
          }
        },

        create: {
          matchId,
          innings: inningsNumber,
          matchSituation: analysis.matchSituation,
          battingAnalysis: analysis.battingAnalysis,
          bowlingAnalysis: analysis.bowlingAnalysis,
          momentum: analysis.momentum,
          highlights: analysis.highlights
        },

        update: {
          matchSituation: analysis.matchSituation,
          battingAnalysis: analysis.battingAnalysis,
          bowlingAnalysis: analysis.bowlingAnalysis,
          momentum: analysis.momentum,
          highlights: analysis.highlights
        }
      });

      // A reset may have occurred during the database operation.
      if (getMatchCycle(matchId) !== startingCycle) {
        console.log(
          `Analysis saved but not broadcast because the match reset.`
        );
        return null;
      }

      console.log(
        `AI match analysis successfully saved for innings ${inningsNumber}.`
      );

      broadcastMatchAnalysis(matchId, savedAnalysis);

      console.log(
        `AI match analysis broadcast for innings ${inningsNumber}.`
      );

      return savedAnalysis;

    } catch (error) {
      console.error(
        `Match analysis failed for innings ${inningsNumber}:`,
        error.message
      );

      return null;
    }
  })();

  activeAnalyses.set(analysisKey, analysisPromise);

  try {
    return await analysisPromise;
  } finally {
    activeAnalyses.delete(analysisKey);
  }
}
