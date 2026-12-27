
import {
  createChatMessage as saveChatMessage,
  getChatMessages,
  checkChatRateLimit
} from "../services/chatService.js";

import { moderateChatMessage } from "../services/chatModerationService.js";
import { recordModerationResult } from "../services/moderationAnalyticsService.js";
import { broadcastChatMessage } from "../websocket/matchHub.js";

export async function getMessages(req, res, next) {
  try {
    const { id: matchId } = req.params;
    const limit = req.query.limit || 50;

    const messages = await getChatMessages(matchId, limit);

    return res.status(200).json({
      success: true,
      count: messages.length,
      messages
    });
  } catch (error) {
    next(error);
  }
}

export async function createChatMessage(req, res, next) {
  try {
    const { id: matchId } = req.params;
    const { text } = req.body;

    if (typeof text !== "string" || !text.trim()) {
      return res.status(400).json({
        success: false,
        error: "Message cannot be empty."
      });
    }

    if (text.trim().length > 500) {
      return res.status(400).json({
        success: false,
        error: "Message cannot exceed 500 characters."
      });
    }

    // Enforce the per-user rate limit before running AI moderation.
    try {
      checkChatRateLimit(req.user.id);
    } catch (rateLimitError) {
      if (rateLimitError.status === 429) {
        res.set(
          "Retry-After",
          String(rateLimitError.retryAfter || 10)
        );
      }

      throw rateLimitError;
    }

    const moderationStartedAt = Date.now();

    const moderation = await moderateChatMessage(text.trim());

    const durationMs = Date.now() - moderationStartedAt;

    // Analytics must never prevent chat from working.
    try {
      await recordModerationResult({
        category: moderation.category,
        allowed: moderation.allowed,
        durationMs
      });
    } catch (analyticsError) {
      console.error(
        "Failed to record moderation analytics:",
        analyticsError.message
      );
    }

    // Keep moderation-service failures distinct from abusive messages.
    if (moderation.unavailable) {
      return res.status(503).json({
        success: false,
        error: moderation.reason,
        category: moderation.category
      });
    }

    if (!moderation.allowed) {
      return res.status(422).json({
        success: false,
        error: moderation.reason,
        category: moderation.category
      });
    }

    const message = await saveChatMessage({
      matchId,
      userId: req.user.id,
      text: text.trim()
    });

    broadcastChatMessage(message);

    return res.status(201).json({
      success: true,
      message,
      moderation: {
        category: moderation.category
      }
    });
  } catch (error) {
    next(error);
  }
}
