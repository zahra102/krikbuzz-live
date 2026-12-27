
import { useState } from "react";

import { useAuth } from "../../context/AuthContext.jsx";
import Login from "../../pages/Login.jsx";
import Signup from "../../pages/Signup.jsx";
import App from "../../App.jsx";
import AdminDashboard from "../../pages/AdminDashboard.jsx";

export default function AuthGate() {
  const { user, loading, logout } = useAuth();

  const [showSignup, setShowSignup] = useState(false);
  const [showAdminDashboard, setShowAdminDashboard] = useState(false);

  if (loading) {
    return (
      <main style={styles.loadingPage}>
        <div style={styles.loadingIcon}>🏏</div>
        <p>Preparing your match centre...</p>
      </main>
    );
  }

  if (!user) {
    return showSignup ? (
      <Signup onSwitchToLogin={() => setShowSignup(false)} />
    ) : (
      <Login onSwitchToSignup={() => setShowSignup(true)} />
    );
  }

  return (
    <div>
      <header style={styles.header}>
        <span style={styles.brand}>🏏 KRIKBUZZ LIVE</span>

        <div style={styles.profile}>
          {user.role === "ADMIN" && (
            <button
              type="button"
              onClick={() => setShowAdminDashboard((current) => !current)}
              style={{
                ...styles.adminButton,
                ...(showAdminDashboard ? styles.adminButtonActive : {})
              }}
            >
              {showAdminDashboard
                ? "Match Centre"
                : "Admin Dashboard"}
            </button>
          )}

          <span style={styles.name}>
            {user.name}
          </span>

          <button
            type="button"
            onClick={logout}
            style={styles.logout}
          >
            Sign out
          </button>
        </div>
      </header>

      {showAdminDashboard && user.role === "ADMIN" ? (
        <AdminDashboard
          onBack={() => setShowAdminDashboard(false)}
        />
      ) : (
        <App />
      )}
    </div>
  );
}

const styles = {
  loadingPage: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    background: "#080d18",
    color: "#ffffff",
    fontFamily: "Arial, sans-serif"
  },

  loadingIcon: {
    fontSize: "42px",
    marginBottom: "12px"
  },

  header: {
    minHeight: "54px",
    padding: "10px 24px",
    boxSizing: "border-box",
    background: "#111a2a",
    borderBottom: "1px solid #263247",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "16px",
    color: "#ffffff",
    fontFamily: "Arial, sans-serif"
  },

  brand: {
    color: "#48d597",
    fontSize: "13px",
    fontWeight: "bold",
    letterSpacing: "1px"
  },

  profile: {
    display: "flex",
    alignItems: "center",
    gap: "16px"
  },

  name: {
    color: "#dce5f2",
    fontSize: "13px"
  },

  adminButton: {
    padding: "8px 13px",
    border: "1px solid #48d597",
    borderRadius: "7px",
    background: "rgba(72, 213, 151, 0.1)",
    color: "#48d597",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: "bold"
  },

  adminButtonActive: {
    background: "#48d597",
    color: "#08121b"
  },

  logout: {
    padding: "8px 13px",
    border: "1px solid #34435b",
    borderRadius: "7px",
    background: "#0b1321",
    color: "#ffffff",
    cursor: "pointer",
    fontSize: "12px"
  }
};
