
import {
  createPrediction as savePrediction,
  getUserPredictionStatus as fetchUserPredictionStatus,
  getLeaderboard as fetchLeaderboard
} from "../services/predictionService.js";

export async function createPrediction(req, res, next) {
  try {
    const prediction = await savePrediction({
      userId: req.user.id,
      matchId: req.params.id,
      innings: req.body?.innings,
      over: req.body?.over,
      bucket: req.body?.bucket
    });

    return res.status(201).json({
      success: true,
      message: "Prediction submitted successfully.",
      prediction
    });
  } catch (error) {
    if (error.code === "P2002" || error.message.includes("already submitted")) {
      return res.status(409).json({ error: error.message });
    }

    if (error.message === "Match not found.") {
      return res.status(404).json({ error: error.message });
    }

    if (
      error.message.includes("required") ||
      error.message.includes("valid") ||
      error.message.includes("must") ||
      error.message.includes("only predict") ||
      error.message.includes("closed") ||
      error.message.includes("locked") ||
      error.message.includes("does not match") ||
      error.message.includes("unavailable")
    ) {
      return res.status(400).json({ error: error.message });
    }

    return next(error);
  }
}

export async function getMyPrediction(req, res, next) {
  try {
    const status = await fetchUserPredictionStatus({
      userId: req.user.id,
      matchId: req.params.id,
      innings: req.query.innings,
      over: req.query.over
    });

    return res.status(200).json({
      success: true,
      ...status
    });
  } catch (error) {
    if (error.message === "Match not found.") {
      return res.status(404).json({ error: error.message });
    }

    if (
      error.message.includes("required") ||
      error.message.includes("valid") ||
      error.message.includes("must")
    ) {
      return res.status(400).json({ error: error.message });
    }

    return next(error);
  }
}

export async function getLeaderboard(req, res, next) {
  try {
    const entries = await fetchLeaderboard(req.params.id);

    return res.status(200).json({
      success: true,
      count: entries.length,
      entries
    });
  } catch (error) {
    if (error.message === "Match not found.") {
      return res.status(404).json({ error: error.message });
    }

    return next(error);
  }
}
