
import { prisma } from "../config/database.js";

const MAX_MESSAGE_LENGTH = 500;
const HISTORY_LIMIT = 50;

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 10_000;

// In-memory sliding-window rate limiter, tracked per user.
const userMessageTimestamps = new Map();

export function checkChatRateLimit(userId) {
  if (!userId) {
    const error = new Error("Authentication required.");
    error.status = 401;
    throw error;
  }

  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;

  const recentMessages = (
    userMessageTimestamps.get(userId) || []
  ).filter((timestamp) => timestamp > cutoff);

  if (recentMessages.length >= RATE_LIMIT_MAX) {
    const retryAfterMs =
      recentMessages[0] + RATE_LIMIT_WINDOW_MS - now;

    const error = new Error(
      "You can send only 5 messages every 10 seconds. Please try again shortly."
    );

    error.status = 429;
    error.retryAfter = Math.max(1, Math.ceil(retryAfterMs / 1000));
    throw error;
  }

  recentMessages.push(now);
  userMessageTimestamps.set(userId, recentMessages);

  // Periodically remove inactive users to prevent unbounded growth.
  if (userMessageTimestamps.size > 1000) {
    for (const [id, timestamps] of userMessageTimestamps.entries()) {
      const active = timestamps.filter(
        (timestamp) => timestamp > cutoff
      );

      if (active.length === 0) {
        userMessageTimestamps.delete(id);
      } else {
        userMessageTimestamps.set(id, active);
      }
    }
  }
}

export async function getChatMessages(matchId, limit = HISTORY_LIMIT) {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true }
  });

  if (!match) {
    const error = new Error("Match not found.");
    error.status = 404;
    throw error;
  }

  const messages = await prisma.chatMessage.findMany({
    where: { matchId },
    orderBy: { createdAt: "desc" },
    take: Math.min(
      Math.max(Number(limit) || HISTORY_LIMIT, 1),
      HISTORY_LIMIT
    ),
    include: {
      user: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });

  return messages.reverse();
}

export async function createChatMessage({ matchId, userId, text }) {
  if (typeof text !== "string" || !text.trim()) {
    const error = new Error("Message cannot be empty.");
    error.status = 400;
    throw error;
  }

  const cleanText = text.trim();

  if (cleanText.length > MAX_MESSAGE_LENGTH) {
    const error = new Error(
      `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`
    );
    error.status = 400;
    throw error;
  }

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true }
  });

  if (!match) {
    const error = new Error("Match not found.");
    error.status = 404;
    throw error;
  }

  return prisma.chatMessage.create({
    data: {
      matchId,
      userId,
      text: cleanText
    },
    include: {
      user: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });
}
