
import {
  getModerationAnalytics,
  getModerationInsights
} from "../services/moderationAnalyticsQueryService.js";

export async function getModerationAnalyticsController(req, res, next) {
  try {
    const analytics = await getModerationAnalytics();

    return res.status(200).json({
      success: true,
      analytics
    });
  } catch (error) {
    next(error);
  }
}

export async function getModerationInsightsController(req, res, next) {
  try {
    const insights = await getModerationInsights();

    return res.status(200).json({
      success: true,
      insights
    });
  } catch (error) {
    next(error);
  }
}
