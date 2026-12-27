
import express from "express";
import cors from "cors";
import helmet from "helmet";

import authRoutes from "./routes/authRoutes.js";
import predictionRoutes from "./routes/predictionRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";

import { prisma } from "./config/database.js";

import {
  getCurrentScore,
  getPlayers,
  getScorecard,
  getAllBalls
} from "./services/ballService.js";

import { generateMatchAnalysis } from "./services/matchAnalysisService.js";

const app = express();

// ==========================================
// CORS CONFIGURATION
// ==========================================

const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5174",
  "http://localhost:4173",
  "http://127.0.0.1:4173"
];

// Also support an additional CLIENT_URL from server/.env
const configuredOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const permittedOrigins = [
  ...new Set([...allowedOrigins, ...configuredOrigins])
];

// ==========================================
// MIDDLEWARE
// ==========================================

app.use(helmet());

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without an Origin header (e.g. local scripts).
      if (!origin || permittedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  })
);

app.use(express.json({ limit: "1mb" }));

// ==========================================
// API ROUTES
// ==========================================

app.use("/api/auth", authRoutes);
app.use("/api/matches", predictionRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/matches", aiRoutes);

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "Krikbuzz Live API"
  });
});

// ==========================================
// CURRENT MATCH SCORE
// ==========================================

app.get("/api/matches/:matchId/score", (req, res) => {
  try {
    if (req.params.matchId !== "demo") {
      return res.status(404).json({
        error: "Match not found"
      });
    }

    return res.status(200).json({
      success: true,
      score: getCurrentScore()
    });
  } catch (error) {
    console.error("Score API error:", error);

    return res.status(500).json({
      error: "Unable to retrieve match score"
    });
  }
});

// ==========================================
// PLAYERS
// ==========================================

app.get("/api/matches/:matchId/players", async (req, res) => {
  try {
    const players = await getPlayers(req.params.matchId);

    return res.status(200).json({
      success: true,
      count: players.length,
      players
    });
  } catch (error) {
    console.error("Players API error:", error);

    return res.status(500).json({
      error: "Unable to retrieve players"
    });
  }
});

// ==========================================
// SCORECARD
// ==========================================

app.get("/api/matches/:matchId/scorecard", async (req, res) => {
  try {
    const innings = Number(req.query.innings || 1);

    if (req.params.matchId !== "demo") {
      return res.status(404).json({
        error: "Match not found"
      });
    }

    if (![1, 2].includes(innings)) {
      return res.status(400).json({
        error: "Innings must be 1 or 2"
      });
    }

    const scorecard = await getScorecard(
      req.params.matchId,
      innings
    );

    return res.status(200).json({
      success: true,
      scorecard
    });
  } catch (error) {
    console.error("Scorecard API error:", error);

    return res.status(500).json({
      error: "Unable to retrieve scorecard"
    });
  }
});

// ==========================================
// BALL HISTORY
// ==========================================

app.get("/api/matches/:matchId/balls", async (req, res) => {
  try {
    const balls = await getAllBalls(req.params.matchId);

    return res.status(200).json({
      success: true,
      count: balls.length,
      balls
    });
  } catch (error) {
    console.error("Ball history API error:", error);

    return res.status(500).json({
      error: "Unable to retrieve ball history"
    });
  }
});

// ==========================================
// RETRIEVE SAVED AI ANALYSIS
// ==========================================

app.get("/api/matches/:matchId/analysis", async (req, res) => {
  try {
    const { matchId } = req.params;
    const innings = Number(req.query.innings || 1);

    if (matchId !== "demo") {
      return res.status(404).json({
        success: false,
        error: "Match not found"
      });
    }

    if (![1, 2].includes(innings)) {
      return res.status(400).json({
        success: false,
        error: "Innings must be 1 or 2"
      });
    }

    const analysis = await prisma.matchAnalysis.findUnique({
      where: {
        matchId_innings: {
          matchId,
          innings
        }
      }
    });

    return res.status(200).json({
      success: true,
      innings,
      analysis
    });
  } catch (error) {
    console.error("Saved analysis retrieval failed:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to retrieve saved match analysis"
    });
  }
});

// ==========================================
// GENERATE AI ANALYSIS
// ==========================================

app.post("/api/matches/:matchId/analysis", async (req, res) => {
  try {
    const { matchId } = req.params;
    const innings = Number(req.body?.innings || 1);

    if (matchId !== "demo") {
      return res.status(404).json({
        error: "Match not found"
      });
    }

    if (![1, 2].includes(innings)) {
      return res.status(400).json({
        error: "Innings must be 1 or 2"
      });
    }

    // Reuse previously saved analysis when available.
    const savedAnalysis = await prisma.matchAnalysis.findUnique({
      where: {
        matchId_innings: {
          matchId,
          innings
        }
      }
    });

    if (savedAnalysis) {
      return res.status(200).json({
        success: true,
        innings,
        analysis: savedAnalysis,
        cached: true
      });
    }

    const [scorecard, allBalls] = await Promise.all([
      getScorecard(matchId, innings),
      getAllBalls(matchId)
    ]);

    const currentScore = getCurrentScore();

    if (currentScore.matchId !== matchId) {
      return res.status(404).json({
        error: "Match state not found"
      });
    }

    const recentBalls = allBalls
      .filter((ball) => Number(ball.innings) === innings)
      .slice(-12);

    const analysis = await generateMatchAnalysis(
      scorecard,
      recentBalls,
      currentScore
    );

    return res.status(200).json({
      success: true,
      innings,
      analysis,
      cached: false
    });
  } catch (error) {
    console.error("Match analysis API error:", error);

    return res.status(500).json({
      error: "Unable to generate match analysis"
    });
  }
});

// ==========================================
// UNKNOWN API ROUTE
// ==========================================

app.use("/api", (_req, res) => {
  res.status(404).json({
    error: "API endpoint not found"
  });
});

// ==========================================
// GENERAL ERROR HANDLER
// ==========================================

app.use((error, _req, res, _next) => {
  console.error("Express error:", error);

  res.status(error.status || 500).json({
    error: error.message || "Internal server error"
  });
});

export default app;
