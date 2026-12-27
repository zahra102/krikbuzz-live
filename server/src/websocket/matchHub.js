
const matchClients = new Map();

const aiCommentaryHistory = new Map();
const aiBallInsightHistory = new Map();

// Track match resets so replaying WebSocket clients can detect them.
const matchCycles = new Map();

// ==========================================
// MATCH CYCLE
// ==========================================

export function getMatchCycle(matchId) {
  return matchCycles.get(matchId) || 0;
}

// ==========================================
// CLIENT REGISTRATION
// ==========================================

export function registerClient(matchId, socket) {
  if (!matchClients.has(matchId)) {
    matchClients.set(matchId, new Set());
  }

  matchClients.get(matchId).add(socket);

  return socket;
}

export function unregisterClient(matchId, socket) {
  const clients = matchClients.get(matchId);

  if (!clients) return;

  clients.delete(socket);

  if (clients.size === 0) {
    matchClients.delete(matchId);
  }
}

// ==========================================
// COMMON BROADCAST
// ==========================================

function broadcastToMatch(matchId, message) {
  const clients = matchClients.get(matchId);

  if (!clients) return;

  for (const client of clients) {
    if (client.readyState !== 1) continue;

    try {
      client.send(JSON.stringify(message));
    } catch (error) {
      console.error("Could not send WebSocket message:", error.message);
    }
  }
}

// ==========================================
// LIVE BALL BROADCAST
// ==========================================

export function broadcastBall(ball, score) {
  const clients = matchClients.get(ball.matchId);

  if (!clients) return;

  const message = {
    type: "ball",
    ...ball,
    score
  };

  for (const client of clients) {
    if (client.readyState !== 1) continue;

    if (client.isReplaying) {
      client.pendingBalls.push(message);
      continue;
    }

    try {
      client.send(JSON.stringify(message));
    } catch (error) {
      console.error("Could not send ball:", error.message);
    }
  }
}

// ==========================================
// AI COMMENTARY
// ==========================================

export function broadcastAICommentary(ball, commentary) {
  const matchId = ball.matchId;

  const message = {
    type: "ai_commentary",
    seq: ball.seq,
    innings: ball.innings,
    over: ball.over,
    ball: ball.ball,
    commentary,
    createdAt: new Date().toISOString()
  };

  if (!aiCommentaryHistory.has(matchId)) {
    aiCommentaryHistory.set(matchId, new Map());
  }

  aiCommentaryHistory.get(matchId).set(ball.seq, message);

  const clients = matchClients.get(matchId);

  if (!clients) return;

  for (const client of clients) {
    if (client.readyState !== 1) continue;

    if (client.isReplaying) {
      client.pendingAICommentary.push(message);
      continue;
    }

    try {
      client.send(JSON.stringify(message));
    } catch (error) {
      console.error("Could not send AI commentary:", error.message);
    }
  }
}

// ==========================================
// AI BALL INSIGHTS
// ==========================================

export function broadcastBallInsight(ball, insightData) {
  const matchId = ball.matchId;

  const message = {
    type: "ball_ai_insight",
    ballId: ball.id,
    seq: ball.seq,
    innings: ball.innings,
    over: ball.over,
    ball: ball.ball,
    insight: insightData.insight,
    generatedAt: insightData.generatedAt
  };

  if (!aiBallInsightHistory.has(matchId)) {
    aiBallInsightHistory.set(matchId, new Map());
  }

  aiBallInsightHistory.get(matchId).set(ball.seq, message);

  const clients = matchClients.get(matchId);

  if (!clients) return;

  for (const client of clients) {
    if (client.readyState !== 1) continue;

    if (client.isReplaying) {
      client.pendingAIBallInsights.push(message);
      continue;
    }

    try {
      client.send(JSON.stringify(message));
    } catch (error) {
      console.error("Could not send AI ball insight:", error.message);
    }
  }
}

// ==========================================
// FAN CHAT
// ==========================================

export function broadcastChatMessage(message) {
  const payload = {
    type: "chat_message",
    message: {
      id: message.id,
      matchId: message.matchId,
      text: message.text,
      createdAt: message.createdAt,
      user: {
        id: message.user.id,
        name: message.user.name
      }
    }
  };

  broadcastToMatch(message.matchId, payload);
}

// ==========================================
// PREDICTION SCORE BROADCAST
// ==========================================

export function broadcastPredictionScored({
  matchId,
  innings,
  over,
  actualRuns,
  predictionsScored
}) {
  broadcastToMatch(matchId, {
    type: "prediction_scored",
    matchId,
    innings,
    over,
    actualRuns,
    predictionsScored,
    createdAt: new Date().toISOString()
  });
}

// ==========================================
// AI MATCH ANALYSIS BROADCAST
// ==========================================

export function broadcastMatchAnalysis(matchId, analysis) {
  if (!matchId || !analysis) return;

  broadcastToMatch(matchId, {
    type: "match_analysis",
    matchId,
    innings: analysis.innings,
    matchSituation: analysis.matchSituation,
    battingAnalysis: analysis.battingAnalysis,
    bowlingAnalysis: analysis.bowlingAnalysis,
    momentum: analysis.momentum,
    highlights: analysis.highlights,
    createdAt: analysis.createdAt || new Date().toISOString()
  });
}

// ==========================================
// AI HISTORY FOR RECONNECTING CLIENTS
// ==========================================

export function getAICommentaryHistory(matchId, since = 0) {
  const history = aiCommentaryHistory.get(matchId);

  if (!history) return [];

  return [...history.values()]
    .filter((message) => message.seq > since)
    .sort((a, b) => a.seq - b.seq);
}

export function getAIBallInsightHistory(matchId, since = 0) {
  const history = aiBallInsightHistory.get(matchId);

  if (!history) return [];

  return [...history.values()]
    .filter((message) => message.seq > since)
    .sort((a, b) => a.seq - b.seq);
}

// ==========================================
// CONNECTED FAN COUNT
// ==========================================

export function getConnectedFans(matchId) {
  return matchClients.get(matchId)?.size || 0;
}

// ==========================================
// MATCH RESET
// ==========================================

export function broadcastMatchReset(matchId) {
  // Increment cycle before notifying connected clients.
  matchCycles.set(matchId, getMatchCycle(matchId) + 1);

  aiCommentaryHistory.delete(matchId);
  aiBallInsightHistory.delete(matchId);

  broadcastToMatch(matchId, {
    type: "match_reset",
    matchId,
    message: "A new demo match is starting!"
  });
}
