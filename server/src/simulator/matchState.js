const INITIAL_STATE = {
  matchId: "demo",
  status: "LIVE",
  innings: 1,
  seq: 0,
  legalBalls: 0,
  currentOver: 0,
  ballInOver: 0,
  runs: 0,
  wickets: 0,
  extras: 0,
  runRate: 0,
  maxOvers: 20,
  maxWickets: 10,
  firstInningsRuns: null,
  result: null,
  lastBall: null,
  startedAt: new Date(),
  updatedAt: new Date()
};

export const matchState = { ...INITIAL_STATE };

export function getMatchState() {
  return {
    ...matchState,
    lastBall: matchState.lastBall
      ? { ...matchState.lastBall }
      : null,
    result: matchState.result
      ? { ...matchState.result }
      : null
  };
}

export function calculateRunRate() {
  if (matchState.legalBalls === 0) return 0;

  return Number(
    (matchState.runs / (matchState.legalBalls / 6)).toFixed(2)
  );
}

function completeMatch() {
  const firstRuns = matchState.firstInningsRuns;
  const secondRuns = matchState.runs;

  if (firstRuns === null || firstRuns === undefined) return;

  matchState.status = "MATCH_COMPLETE";

  if (secondRuns > firstRuns) {
    const wicketsRemaining =
      matchState.maxWickets - matchState.wickets;

    matchState.result = {
      winner: "Australia",
      loser: "India",
      type: "WICKETS",
      margin: wicketsRemaining,
      summary: `Australia won by ${wicketsRemaining} wicket${
        wicketsRemaining === 1 ? "" : "s"
      }`
    };
  } else if (secondRuns === firstRuns) {
    matchState.result = {
      winner: null,
      loser: null,
      type: "TIE",
      margin: 0,
      summary: "Match tied"
    };
  } else {
    const margin = firstRuns - secondRuns;

    matchState.result = {
      winner: "India",
      loser: "Australia",
      type: "RUNS",
      margin,
      summary: `India won by ${margin} run${
        margin === 1 ? "" : "s"
      }`
    };
  }
}

export function applyBallToState(ball) {
  if (!ball || typeof ball !== "object") {
    throw new Error("Invalid ball data");
  }

  const {
    runs = 0,
    extras = 0,
    isWicket = false,
    isLegal = true
  } = ball;

  if (
    !Number.isInteger(runs) ||
    !Number.isInteger(extras) ||
    runs < 0 ||
    extras < 0
  ) {
    throw new Error("Runs and extras must be non-negative integers");
  }

  if (matchState.status !== "LIVE") {
    throw new Error("Cannot add a ball to a match that is not live");
  }

  if (
    matchState.legalBalls >= matchState.maxOvers * 6 ||
    matchState.wickets >= matchState.maxWickets
  ) {
    throw new Error("Innings has already ended");
  }

  const over = Math.floor(matchState.legalBalls / 6);
  const ballNumber = (matchState.legalBalls % 6) + 1;

  matchState.seq = ball.seq ?? matchState.seq + 1;
  matchState.runs += runs + extras;
  matchState.extras += extras;

  if (isWicket) {
    matchState.wickets += 1;
  }

  if (isLegal) {
    matchState.legalBalls += 1;
  }

  matchState.currentOver = Math.floor(matchState.legalBalls / 6);
  matchState.ballInOver = matchState.legalBalls % 6;
  matchState.runRate = calculateRunRate();

  matchState.lastBall = {
    ...ball,
    matchId: matchState.matchId,
    innings: matchState.innings,
    seq: matchState.seq,
    over,
    ball: ballNumber,
    runs,
    extras,
    isWicket,
    isLegal,
    createdAt: ball.createdAt || new Date()
  };

  matchState.updatedAt = new Date();

  const inningsEnded =
    matchState.legalBalls >= matchState.maxOvers * 6 ||
    matchState.wickets >= matchState.maxWickets;

  if (
    matchState.innings === 2 &&
    matchState.firstInningsRuns !== null &&
    matchState.runs > matchState.firstInningsRuns
  ) {
    completeMatch();
  } else if (inningsEnded) {
    if (matchState.innings === 2) {
      completeMatch();
    } else {
      matchState.status = "INNINGS_COMPLETE";
    }
  }

  return getMatchState();
}

export function startNewInnings() {
  const existingSequence = matchState.seq;

  if (matchState.innings === 1) {
    matchState.firstInningsRuns = matchState.runs;
  }

  Object.assign(matchState, {
    innings: matchState.innings + 1,
    status: "LIVE",
    seq: existingSequence,
    legalBalls: 0,
    currentOver: 0,
    ballInOver: 0,
    runs: 0,
    wickets: 0,
    extras: 0,
    runRate: 0,
    result: null,
    lastBall: null,
    startedAt: new Date(),
    updatedAt: new Date()
  });

  return getMatchState();
}

export function resetMatchState() {
  const existingSequence = matchState.seq;

  Object.assign(matchState, {
    ...INITIAL_STATE,
    seq: existingSequence,
    startedAt: new Date(),
    updatedAt: new Date()
  });

  return getMatchState();
}

export function restoreMatchState(balls) {
  if (!Array.isArray(balls) || balls.length === 0) {
    return getMatchState();
  }

  const latestBall = balls[balls.length - 1];

  const latestInnings = Math.max(
    ...balls.map((ball) => ball.innings)
  );

  const firstInningsBalls = balls.filter(
    (ball) => ball.innings === 1
  );

  const firstInningsRuns = firstInningsBalls.reduce(
    (total, ball) => total + ball.runs + ball.extras,
    0
  );

  const inningsBalls = balls.filter(
    (ball) => ball.innings === latestInnings
  );

  const legalBalls = inningsBalls.filter(
    (ball) => ball.isLegal
  ).length;

  const runs = inningsBalls.reduce(
    (total, ball) => total + ball.runs + ball.extras,
    0
  );

  const wickets = inningsBalls.filter(
    (ball) => ball.isWicket
  ).length;

  const extras = inningsBalls.reduce(
    (total, ball) => total + ball.extras,
    0
  );

  const inningsEnded =
    legalBalls >= matchState.maxOvers * 6 ||
    wickets >= matchState.maxWickets;

  const targetReached =
    latestInnings === 2 && runs > firstInningsRuns;

  Object.assign(matchState, {
    matchId: latestBall.matchId,
    innings: latestInnings,
    seq: Math.max(...balls.map((ball) => ball.seq)),
    legalBalls,
    currentOver: Math.floor(legalBalls / 6),
    ballInOver: legalBalls % 6,
    runs,
    wickets,
    extras,
    firstInningsRuns:
      latestInnings >= 2 ? firstInningsRuns : null,
    runRate:
      legalBalls > 0
        ? Number((runs / (legalBalls / 6)).toFixed(2))
        : 0,
    status:
      latestInnings === 2 && (targetReached || inningsEnded)
        ? "MATCH_COMPLETE"
        : inningsEnded
          ? "INNINGS_COMPLETE"
          : "LIVE",
    result: null,
    lastBall: latestBall,
    updatedAt: latestBall.createdAt || new Date()
  });

  if (matchState.status === "MATCH_COMPLETE") {
    completeMatch();
  }

  return getMatchState();
}