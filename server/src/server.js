import "dotenv/config";
import { createServer } from "node:http";
import { WebSocketServer } from "ws";

import app from "./app.js";
import { startBallSimulator } from "./simulator/ballSimulator.js";

import { prisma } from "./config/database.js";

import {
  initializeBallState
} from "./services/ballService.js";

import {
  getReplayBalls
} from "./websocket/replayService.js";

import {
  registerClient,
  unregisterClient,
  getAICommentaryHistory,
  getMatchCycle
} from "./websocket/matchHub.js";

const PORT = Number(process.env.PORT || 5000);

const server = createServer(app);

const wss = new WebSocketServer({
  server,
  path: "/ws"
});

// ==========================================
// SEND WEBSOCKET MESSAGE
// ==========================================

function sendMessage(socket, message) {
  if (socket.readyState === 1) {
    socket.send(JSON.stringify(message));
  }
}

// ==========================================
// LOAD SAVED AI BALL INSIGHTS
// ==========================================

async function getSavedBallInsights(matchId, since) {
  const savedInsights = await prisma.ballInsight.findMany({
    where: {
      ball: {
        matchId,
        seq: { gt: since }
      }
    },
    include: {
      ball: {
        select: {
          id: true,
          matchId: true,
          seq: true,
          innings: true,
          over: true,
          ball: true
        }
      }
    }
  });

  return savedInsights.map((item) => ({
    type: "ball_ai_insight",
    ballId: item.ball.id,
    seq: item.ball.seq,
    innings: item.ball.innings,
    over: item.ball.over,
    ball: item.ball.ball,
    insight: item.insight,
    generatedAt: item.generatedAt.toISOString()
  }));
}

// ==========================================
// WEBSOCKET CONNECTION
// ==========================================

wss.on("connection", async (socket, request) => {
  const url = new URL(
    request.url,
    `http://${request.headers.host || "localhost"}`
  );

  const matchId = url.searchParams.get("matchId") || "demo";
  const since = Number(url.searchParams.get("since") || 0);

  if (!Number.isSafeInteger(since) || since < 0) {
    sendMessage(socket, {
      type: "error",
      message: "Invalid sequence number."
    });

    socket.close(1008, "Invalid sequence number");
    return;
  }

  // Record the current match cycle.
  const connectionCycle = getMatchCycle(matchId);

  socket.matchCycle = connectionCycle;
  socket.isReplaying = true;

  socket.pendingBalls = [];
  socket.pendingAICommentary = [];
  socket.pendingAIBallInsights = [];

  registerClient(matchId, socket);

  try {
    // ======================================
    // REPLAY PREVIOUS DELIVERIES
    // ======================================

    const previousBalls = await getReplayBalls(matchId, since);

    // Stop replay if the match has reset.
    if (connectionCycle !== getMatchCycle(matchId)) {
      socket.isReplaying = false;
      return;
    }

    let lastSentSequence = since;

    for (const ball of previousBalls) {
      sendMessage(socket, {
        type: "ball",
        ...ball
      });

      lastSentSequence = Math.max(
        lastSentSequence,
        ball.seq
      );
    }

    // ======================================
    // SEND DELIVERIES GENERATED DURING REPLAY
    // ======================================

    while (socket.pendingBalls.length > 0) {
      if (connectionCycle !== getMatchCycle(matchId)) {
        socket.isReplaying = false;
        return;
      }

      const pending = socket.pendingBalls
        .splice(0)
        .sort((a, b) => a.seq - b.seq);

      for (const message of pending) {
        if (message.seq > lastSentSequence) {
          sendMessage(socket, message);
          lastSentSequence = message.seq;
        }
      }
    }

    // ======================================
    // REPLAY AI COMMENTARY
    // ======================================

    const commentaryBySequence = new Map();

    for (const message of getAICommentaryHistory(matchId, since)) {
      commentaryBySequence.set(message.seq, message);
    }

    for (const message of socket.pendingAICommentary) {
      commentaryBySequence.set(message.seq, message);
    }

    const previousCommentary = [
      ...commentaryBySequence.values()
    ].sort((a, b) => a.seq - b.seq);

    for (const message of previousCommentary) {
      sendMessage(socket, message);
    }

    // ======================================
    // REPLAY SAVED AI BALL INSIGHTS
    // ======================================

    const savedInsights = await getSavedBallInsights(
      matchId,
      since
    );

    // Stop if the match reset during replay.
    if (connectionCycle !== getMatchCycle(matchId)) {
      socket.isReplaying = false;
      return;
    }

    const insightBySequence = new Map();

    for (const message of savedInsights) {
      insightBySequence.set(message.seq, message);
    }

    // Include insights generated during replay.
    for (const message of socket.pendingAIBallInsights) {
      insightBySequence.set(message.seq, message);
    }

    const previousInsights = [
      ...insightBySequence.values()
    ].sort((a, b) => a.seq - b.seq);

    for (const message of previousInsights) {
      sendMessage(socket, message);
    }

    // ======================================
    // ======================================
    // COMPLETE REPLAY WITHOUT DROPPING UPDATES
    // ======================================

    if (connectionCycle !== getMatchCycle(matchId)) {
      socket.isReplaying = false;
      return;
    }

    // Drain balls that arrived during the database request.
    const finalPendingBalls = socket.pendingBalls
      .splice(0)
      .sort((a, b) => a.seq - b.seq);

    for (const message of finalPendingBalls) {
      if (message.seq > lastSentSequence) {
        sendMessage(socket, message);
        lastSentSequence = message.seq;
      }
    }

    // Drain commentary that arrived during the database request.
    const finalPendingCommentary = socket.pendingAICommentary.splice(0);

    for (const message of finalPendingCommentary) {
      if (!commentaryBySequence.has(message.seq)) {
        sendMessage(socket, message);
        commentaryBySequence.set(message.seq, message);
      }
    }

    // Drain any remaining AI insights.
    const finalPendingInsights = socket.pendingAIBallInsights.splice(0);

    for (const message of finalPendingInsights) {
      if (!insightBySequence.has(message.seq)) {
        sendMessage(socket, message);
        insightBySequence.set(message.seq, message);
      }
    }

    // No await occurs between the final drain and this change.
    socket.isReplaying = false;

    sendMessage(socket, {
      type: "connected",
      matchId,
      since: lastSentSequence,
      message: "Connected to Krikbuzz Live."
    });

    console.log(`WebSocket client connected: ${matchId}`);

    console.log(
      `Replayed ${previousCommentary.length} AI commentary messages.`
    );

    console.log(
      `Replayed ${previousInsights.length} saved AI ball insights.`
    );

  } catch (error) {
    console.error(
      "WebSocket connection error:",
      error.message
    );

    sendMessage(socket, {
      type: "error",
      message: "Unable to load match updates."
    });

    socket.close(1011, "Unable to load match updates");
  }

  // ======================================
  // CLIENT DISCONNECTION
  // ======================================

  socket.on("close", () => {
    unregisterClient(matchId, socket);

    console.log(
      `WebSocket client disconnected: ${matchId}`
    );
  });

  socket.on("error", (error) => {
    console.error(
      "WebSocket error:",
      error.message
    );

    unregisterClient(matchId, socket);
  });
});

// ==========================================
// START SERVER
// ==========================================

async function startServer() {
  try {
    await initializeBallState();

    server.listen(PORT, () => {
      console.log(
        `Krikbuzz Live server running on port ${PORT}`
      );

      console.log(
        `WebSocket endpoint: ws://localhost:${PORT}/ws`
      );

      startBallSimulator();
    });

  } catch (error) {
    console.error(
      "Failed to initialize Krikbuzz Live:",
      error
    );

    process.exit(1);
  }
}

startServer();