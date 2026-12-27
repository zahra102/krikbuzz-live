
import { prisma } from "../config/database.js";

// Existing cumulative analytics — preserved.
export async function getModerationAnalytics() {
  const stats = await prisma.moderationStat.findMany({
    orderBy: { category: "asc" }
  });

  const totals = stats.reduce(
    (result, item) => {
      result.totalReviewed += item.reviewed;
      result.approved += item.approved;
      result.rejected += item.rejected;
      result.totalDurationMs += Number(item.totalDurationMs);
      return result;
    },
    {
      totalReviewed: 0,
      approved: 0,
      rejected: 0,
      totalDurationMs: 0
    }
  );

  return {
    totalReviewed: totals.totalReviewed,
    approved: totals.approved,
    rejected: totals.rejected,
    averageResponseTimeMs:
      totals.totalReviewed > 0
        ? Math.round(
            totals.totalDurationMs / totals.totalReviewed
          )
        : 0,
    byCategory: stats.map((item) => ({
      category: item.category,
      reviewed: item.reviewed,
      approved: item.approved,
      rejected: item.rejected,
      averageResponseTimeMs:
        item.reviewed > 0
          ? Math.round(
              Number(item.totalDurationMs) / item.reviewed
            )
          : 0
    }))
  };
}

// New historical analytics — last seven calendar days.
export async function getModerationInsights() {
  const now = new Date();

  const startDate = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - 6
    )
  );

  const events = await prisma.moderationEvent.findMany({
    where: {
      createdAt: {
        gte: startDate
      }
    },
    orderBy: {
      createdAt: "asc"
    }
  });

  // Prepare seven daily buckets, including days with zero activity.
  const dailyMap = new Map();

  for (let i = 0; i < 7; i++) {
    const date = new Date(startDate);
    date.setUTCDate(date.getUTCDate() + i);

    const dateKey = date.toISOString().slice(0, 10);

    dailyMap.set(dateKey, {
      date: dateKey,
      reviewed: 0,
      approved: 0,
      rejected: 0
    });
  }

  const categoryMap = new Map();

  let totalDurationMs = 0;
  let approved = 0;
  let rejected = 0;

  for (const event of events) {
    const dateKey = event.createdAt.toISOString().slice(0, 10);
    const daily = dailyMap.get(dateKey);

    if (daily) {
      daily.reviewed += 1;

      if (event.allowed) {
        daily.approved += 1;
      } else {
        daily.rejected += 1;
      }
    }

    if (!categoryMap.has(event.category)) {
      categoryMap.set(event.category, {
        category: event.category,
        reviewed: 0,
        approved: 0,
        rejected: 0
      });
    }

    const category = categoryMap.get(event.category);

    category.reviewed += 1;

    if (event.allowed) {
      category.approved += 1;
      approved += 1;
    } else {
      category.rejected += 1;
      rejected += 1;
    }

    totalDurationMs += event.durationMs;
  }

  return {
    period: "last_7_days",
    totalReviewed: events.length,
    approved,
    rejected,
    approvalRate:
      events.length > 0
        ? Number(((approved / events.length) * 100).toFixed(1))
        : 0,
    rejectionRate:
      events.length > 0
        ? Number(((rejected / events.length) * 100).toFixed(1))
        : 0,
    averageResponseTimeMs:
      events.length > 0
        ? Math.round(totalDurationMs / events.length)
        : 0,
    dailyTrend: Array.from(dailyMap.values()),
    byCategory: Array.from(categoryMap.values()).sort(
      (a, b) => b.reviewed - a.reviewed
    )
  };
}
