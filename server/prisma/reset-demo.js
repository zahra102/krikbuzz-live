
import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const result = await prisma.$transaction(async (tx) => {
    // Delete predictions from the previous demo match cycle.
    const predictions = await tx.prediction.deleteMany({
      where: {
        matchId: "demo"
      }
    });

    // Delete old deliveries.
    // Related BallInsight records are deleted automatically
    // because of the cascade relation in the Prisma schema.
    const balls = await tx.ball.deleteMany({
      where: {
        matchId: "demo"
      }
    });

    // Make the demo match live again.
    await tx.match.update({
      where: {
        id: "demo"
      },
      data: {
        status: "LIVE"
      }
    });

    return {
      deletedBalls: balls.count,
      deletedPredictions: predictions.count
    };
  });

  console.log("Demo match reset successfully!");
  console.log(`Deleted ${result.deletedBalls} old deliveries.`);
  console.log(`Deleted ${result.deletedPredictions} old predictions.`);
  console.log("All 22 demo players have been preserved.");
  console.log("Users and fan chat have been preserved.");
}

main()
  .catch((error) => {
    console.error("Demo reset failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
