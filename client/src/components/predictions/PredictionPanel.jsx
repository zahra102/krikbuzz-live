
import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const BUCKETS = ["0-5", "6-10", "11+"];

function getLegalBalls(score) {
  if (
    score?.legalBalls !== undefined &&
    score?.legalBalls !== null &&
    Number.isFinite(Number(score.legalBalls))
  ) {
    return Math.max(0, Number(score.legalBalls));
  }

  const overs = String(score?.overs ?? "0.0");
  const [completedOvers, ballsInOver] = overs.split(".");

  const completed = Number(completedOvers);
  const balls = Number(ballsInOver ?? 0);

  if (
    !Number.isFinite(completed) ||
    !Number.isFinite(balls) ||
    balls < 0 ||
    balls > 5
  ) {
    return 0;
  }

  return Math.max(0, completed * 6 + balls);
}

export default function PredictionPanel({ score }) {
  const [predictedBucket, setPredictedBucket] = useState("6-10");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [serverLocked, setServerLocked] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);

  const innings = Number(score?.innings || 1);
  const legalBalls = getLegalBalls(score);
  const over = Math.floor(legalBalls / 6);
  const ballsInOver = legalBalls % 6;

  const matchComplete =
    score?.status === "MATCH_COMPLETE" ||
    score?.status === "INNINGS_COMPLETE";

  const overStarted =
    ballsInOver > 0 ||
    Number(score?.ballInOver || 0) > 0;

  const locked =
    matchComplete ||
    overStarted ||
    submitted ||
    serverLocked ||
    checkingStatus;

  // Retrieve the user's prediction status whenever the innings or over changes.
  useEffect(() => {
    const controller = new AbortController();

    async function loadPredictionStatus() {
      setCheckingStatus(true);
      setSubmitted(false);
      setServerLocked(false);
      setMessage("");

      const token = localStorage.getItem("krikbuzz_token");

      if (!token) {
        setCheckingStatus(false);
        return;
      }

      try {
        const response = await fetch(
          `${API_URL}/api/matches/demo/predictions/me?innings=${innings}&over=${over}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`
            },
            signal: controller.signal
          }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.error || "Could not retrieve prediction status."
          );
        }

        setSubmitted(Boolean(result.hasPredicted));
        setServerLocked(Boolean(result.locked));

        if (result.hasPredicted) {
          setMessage("You have already submitted a prediction for this over.");
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          setMessage(error.message || "Could not retrieve prediction status.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setCheckingStatus(false);
        }
      }
    }

    loadPredictionStatus();

    return () => controller.abort();
  }, [innings, over]);

  async function submitPrediction() {
    const token = localStorage.getItem("krikbuzz_token");

    if (!token) {
      setMessage("Please log in to submit a prediction.");
      return;
    }

    if (checkingStatus) {
      setMessage("Please wait while we check your prediction status.");
      return;
    }

    if (matchComplete) {
      setMessage("Predictions are closed for this innings.");
      return;
    }

    if (overStarted || serverLocked) {
      setMessage("This over has already started. Predictions are locked.");
      return;
    }

    if (submitted) {
      setMessage("You have already submitted a prediction for this over.");
      return;
    }

    setSubmitting(true);
    setMessage("");

    try {
      const response = await fetch(
        `${API_URL}/api/matches/demo/predictions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            innings,
            over,
            bucket: predictedBucket
          })
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Prediction submission failed."
        );
      }

      setSubmitted(true);
      setMessage("Prediction submitted successfully! Good luck!");

      window.dispatchEvent(
        new Event("krikbuzz:prediction-submitted")
      );
    } catch (error) {
      setMessage(error.message || "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="section-card prediction-panel">
      <div className="section-heading">
        <div>
          <span className="eyebrow">MAKE YOUR CALL</span>
          <h3>Predict the Over</h3>
        </div>

        <span className="prediction-points">UP TO 10 PTS</span>
      </div>

      <p className="prediction-description">
        How many total runs will be scored in the upcoming over?
      </p>

      <div className="prediction-over-info">
        <span>Innings {innings}</span>
        <strong>Over {over + 1}</strong>
      </div>

      <label className="prediction-label">
        Choose your predicted runs
      </label>

      <div className="prediction-options">
        {BUCKETS.map((bucket) => (
          <button
            type="button"
            key={bucket}
            className={
              predictedBucket === bucket
                ? "prediction-option selected"
                : "prediction-option"
            }
            onClick={() => {
              setPredictedBucket(bucket);
              setMessage("");
            }}
            disabled={locked || submitting}
          >
            {bucket}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="prediction-submit"
        onClick={submitPrediction}
        disabled={locked || submitting}
      >
        {checkingStatus
          ? "Checking prediction..."
          : submitting
            ? "Submitting..."
            : submitted
              ? "Prediction submitted"
              : matchComplete
                ? "Predictions closed"
                : overStarted || serverLocked
                  ? "Over already started"
                  : "Submit prediction"}
      </button>

      {checkingStatus && (
        <p className="prediction-message" role="status">
          Checking your prediction status...
        </p>
      )}

      {matchComplete && (
        <p className="prediction-message">
          Predictions are closed for this innings.
        </p>
      )}

      {(overStarted || serverLocked) && !matchComplete && !submitted && (
        <p className="prediction-message">
          This over has started or is no longer available for predictions.
        </p>
      )}

      {message && (
        <p className="prediction-message" role="status">
          {message}
        </p>
      )}

      <p className="prediction-rules">
        Correct bucket: 10 points · Adjacent bucket: 3 points ·
        Otherwise: 0 points
      </p>
    </section>
  );
}
