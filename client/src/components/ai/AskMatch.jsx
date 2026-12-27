
import { useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function AskMatch() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleAsk(event) {
    event.preventDefault();

    if (!question.trim() || loading) return;

    setLoading(true);
    setError("");
    setAnswer("");

    try {
      const response = await fetch(
        `${API_URL}/api/matches/demo/ask`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            question: question.trim()
          })
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to answer your question."
        );
      }

      setAnswer(result.answer);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section style={{
      padding: "24px",
      background: "#101e30",
      borderRadius: "12px",
      border: "1px solid #263b50"
    }}>
      <span style={{
        color: "#34d399",
        fontSize: "10px",
        fontWeight: "800",
        letterSpacing: "1.5px"
      }}>
        POWERED BY LOCAL AI
      </span>

      <h3 style={{ margin: "10px 0 6px" }}>
        Ask the Match
      </h3>

      <p style={{
        color: "#94a3b8",
        fontSize: "13px",
        marginBottom: "20px"
      }}>
        Have a question about the match? Ask our AI cricket assistant.
      </p>

      <form onSubmit={handleAsk}>
        <textarea
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="e.g. Who is the highest scorer in this innings?"
          maxLength={500}
          rows={3}
          style={{
            width: "100%",
            padding: "14px",
            resize: "vertical",
            background: "#0b1523",
            color: "#edf3f8",
            border: "1px solid #34465a",
            borderRadius: "8px",
            font: "inherit",
            fontSize: "13px",
            outline: "none"
          }}
        />

        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginTop: "12px"
        }}>
          <span style={{ color: "#718096", fontSize: "11px" }}>
            {question.length}/500
          </span>

          <button
            type="submit"
            disabled={loading || !question.trim()}
            style={{
              background: "#34d399",
              color: "#07150f",
              border: "none",
              borderRadius: "7px",
              padding: "11px 20px",
              fontWeight: "800",
              cursor: loading ? "wait" : "pointer",
              opacity: loading || !question.trim() ? 0.6 : 1
            }}
          >
            {loading ? "Thinking..." : "Ask AI →"}
          </button>
        </div>
      </form>

      {error && (
        <div style={{
          marginTop: "18px",
          color: "#ff8995",
          fontSize: "13px"
        }}>
          {error}
        </div>
      )}

      {loading && (
        <p style={{ color: "#94a3b8", fontSize: "13px", marginTop: "18px" }}>
          Analysing the match data...
        </p>
      )}

      {answer && (
        <div style={{
          marginTop: "20px",
          padding: "17px",
          background: "#142b2b",
          border: "1px solid #285047",
          borderRadius: "9px"
        }}>
          <span style={{
            color: "#34d399",
            fontSize: "10px",
            fontWeight: "800",
            letterSpacing: "1px"
          }}>
            KRiKBUZZ AI RESPONSE
          </span>

          <p style={{
            color: "#e2e8f0",
            fontSize: "14px",
            lineHeight: 1.7,
            marginBottom: 0,
            whiteSpace: "pre-wrap"
          }}>
            {answer}
          </p>
        </div>
      )}
    </section>
  );
}
