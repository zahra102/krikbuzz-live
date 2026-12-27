
import { prisma } from "../config/database.js";

export async function recordModerationResult({
  category,
  allowed,
  durationMs
}) {
  const safeCategory =
    typeof category === "string" && category.trim()
      ? category.trim()
      : "unavailable";

  const safeAllowed = allowed === true;

  const safeDuration = Math.max(
    0,
    Math.round(Number(durationMs) || 0)
  );

  const duration = BigInt(safeDuration);

  // Save cumulative statistics and individual event together.
  await prisma.$transaction([
    prisma.moderationStat.upsert({
      where: {
        category: safeCategory
      },
      create: {
        category: safeCategory,
        reviewed: 1,
        approved: safeAllowed ? 1 : 0,
        rejected: safeAllowed ? 0 : 1,
        totalDurationMs: duration
      },
      update: {
        reviewed: {
          increment: 1
        },
        approved: {
          increment: safeAllowed ? 1 : 0
        },
        rejected: {
          increment: safeAllowed ? 0 : 1
        },
        totalDurationMs: {
          increment: duration
        }
      }
    }),

    prisma.moderationEvent.create({
      data: {
        category: safeCategory,
        allowed: safeAllowed,
        durationMs: safeDuration
      }
    })
  ]);
}
