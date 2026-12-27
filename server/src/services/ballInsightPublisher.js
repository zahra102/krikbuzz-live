
import { prisma } from "../config/database.js";
import { generateBallInsight } from "./ballInsightService.js";
import {
  broadcastBallInsight,
  getMatchCycle
} from "../websocket/matchHub.js";

export function publishBallInsight(ball, score) {
  // Capture the match cycle when generation begins.
  const startingCycle = getMatchCycle(ball.matchId);

  // Generate asynchronously so the scoreboard never waits for Ollama.
  generateBallInsight(ball, score)
    .then(async (result) => {
      if (!result?.insight) return;

      // Ignore insights generated for a previous match cycle.
      if (getMatchCycle(ball.matchId) !== startingCycle) {
        console.log(
          `Discarded stale AI insight for delivery ${ball.seq}`
        );
        return;
      }

      // Confirm that the original delivery still exists.
      const existingBall = await prisma.ball.findUnique({
        where: {
          id: ball.id
        },
        select: {
          id: true
        }
      });

      if (!existingBall) {
        console.log(
          `Skipped AI insight because delivery ${ball.seq} no longer exists.`
        );
        return;
      }

      // Check again in case the match reset during the database lookup.
      if (getMatchCycle(ball.matchId) !== startingCycle) {
        console.log(
          `Discarded stale AI insight for delivery ${ball.seq}`
        );
        return;
      }

      try {
        const savedInsight = await prisma.ballInsight.upsert({
          where: {
            ballId: ball.id
          },
          create: {
            ballId: ball.id,
            insight: result.insight
          },
          update: {
            insight: result.insight,
            generatedAt: new Date()
          }
        });

        // Do not broadcast an insight from an older match cycle.
        if (getMatchCycle(ball.matchId) !== startingCycle) {
          return;
        }

        broadcastBallInsight(ball, {
          insight: savedInsight.insight,
          generatedAt: savedInsight.generatedAt
        });

        console.log(
          `AI ball insight saved for delivery ${ball.seq}`
        );

      } catch (error) {
        // A reset can delete the delivery between lookup and upsert.
        if (
          error.code === "P2003" ||
          error.code === "P2025"
        ) {
          console.log(
            `Skipped stale AI insight for delivery ${ball.seq}`
          );
          return;
        }

        throw error;
      }
    })
    .catch((error) => {
      console.error(
        `AI ball insight publisher failed for delivery ${ball.seq}:`,
        error.message
      );
    });
}
