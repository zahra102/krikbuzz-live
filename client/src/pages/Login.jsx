
import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";

export default function Login({ onSwitchToSignup }) {
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(
        err.response?.data?.error ||
        err.response?.data?.message ||
        "Login failed. Please check your details and try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main style={styles.page}>
      <section style={styles.card}>
        <div style={styles.logo}>🏏</div>

        <p style={styles.brand}>KRIKBUZZ LIVE</p>
        <h1 style={styles.heading}>Welcome back!</h1>
        <p style={styles.subtitle}>
          Sign in to follow the game and join the conversation.
        </p>

        <form onSubmit={handleSubmit} style={styles.form}>
          <label style={styles.label}>Email address</label>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
            style={styles.input}
          />

          <label style={styles.label}>Password</label>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter your password"
            autoComplete="current-password"
            required
            style={styles.input}
          />

          {error && <p style={styles.error}>{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            style={styles.button}
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p style={styles.footer}>
          Don't have an account?{" "}
          <button
            type="button"
            onClick={onSwitchToSignup}
            style={styles.link}
          >
            Create one
          </button>
        </p>
      </section>
    </main>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px",
    background: "#080d18",
    color: "#ffffff",
    fontFamily: "Arial, sans-serif"
  },
  card: {
    width: "100%",
    maxWidth: "420px",
    padding: "36px",
    border: "1px solid #263247",
    borderRadius: "18px",
    background: "#111a2a",
    boxShadow: "0 20px 60px rgba(0,0,0,0.3)"
  },
  logo: {
    fontSize: "38px",
    marginBottom: "12px"
  },
  brand: {
    color: "#48d597",
    fontSize: "12px",
    fontWeight: "bold",
    letterSpacing: "2px"
  },
  heading: {
    fontSize: "29px",
    margin: "12px 0 8px"
  },
  subtitle: {
    color: "#9aa8bd",
    fontSize: "14px",
    lineHeight: 1.6,
    marginBottom: "28px"
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "12px"
  },
  label: {
    color: "#dce5f2",
    fontSize: "13px",
    fontWeight: "bold"
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "14px",
    border: "1px solid #34435b",
    borderRadius: "9px",
    background: "#0b1321",
    color: "#ffffff",
    fontSize: "14px",
    outline: "none",
    marginBottom: "8px"
  },
  button: {
    padding: "14px",
    border: "none",
    borderRadius: "9px",
    background: "#35cf91",
    color: "#07130e",
    fontSize: "15px",
    fontWeight: "bold",
    cursor: "pointer",
    marginTop: "8px"
  },
  error: {
    color: "#ff8585",
    fontSize: "13px",
    lineHeight: 1.5
  },
  footer: {
    color: "#9aa8bd",
    fontSize: "13px",
    textAlign: "center",
    marginTop: "25px"
  },
  link: {
    border: "none",
    background: "none",
    color: "#48d597",
    fontWeight: "bold",
    cursor: "pointer",
    fontSize: "13px"
  }
};
