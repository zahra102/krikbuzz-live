
import {
  askMatchQuestion
} from "../services/askMatchService.js";

export async function askMatch(req, res, next) {
  try {
    const { question } = req.body || {};
    const matchId = req.params.id;

    const result = await askMatchQuestion({
      matchId,
      question
    });

    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    console.error("Ask Match API error:", error);

    if (
      error.message === "Match not found." ||
      error.message === "Match state not found."
    ) {
      return res.status(404).json({
        success: false,
        error: error.message
      });
    }

    if (
      error.message === "Please enter a question." ||
      error.message === "Question cannot exceed 500 characters."
    ) {
      return res.status(400).json({
        success: false,
        error: error.message
      });
    }

    return res.status(503).json({
      success: false,
      error: "Unable to answer your question right now."
    });
  }
}
