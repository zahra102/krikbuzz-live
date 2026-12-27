import {
  checkOllamaHealth
} from "../services/chatModerationService.js";

export async function getOllamaHealth(req, res, next) {
  try {
    const health = await checkOllamaHealth();

    return res.status(200).json({
      success: true,
      health,
      checkedAt: new Date().toISOString()
    });
  } catch (error) {
    next(error);
  }
}