
import {
  createContext,
  useContext,
  useEffect,
  useState
} from "react";

import api from "../services/api.js";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(
    () => localStorage.getItem("krikbuzz_token")
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const response = await api.get("/api/auth/me");

        if (active) {
          setUser(response.data.user);
        }
      } catch (error) {
        localStorage.removeItem("krikbuzz_token");

        if (active) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      active = false;
    };
  }, [token]);

  async function login(email, password) {
    const response = await api.post("/api/auth/login", {
      email,
      password
    });

    const { user, token } = response.data;

    localStorage.setItem("krikbuzz_token", token);
    setToken(token);
    setUser(user);

    return user;
  }

  async function signup(name, email, password) {
    const response = await api.post("/api/auth/signup", {
      name,
      email,
      password
    });

    const { user, token } = response.data;

    localStorage.setItem("krikbuzz_token", token);
    setToken(token);
    setUser(user);

    return user;
  }

  function logout() {
    localStorage.removeItem("krikbuzz_token");
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        signup,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
