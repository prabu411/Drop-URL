import { useState } from "react";
import { Link } from "react-router-dom";
import { useUser } from "../useUser";
import "../auth.css";

const API = "/api";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useUser();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password.trim()) {
      setError("Please fill in all fields");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");
      login({ id: data.id, name: data.name, email: data.email });
    } catch (err) {
      setError(err.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="wrapper">
      <div className="glass-card">
        <div className="logo">
          <h1>DropURL</h1>
        </div>
        <p className="subtitle">Sign in to your account</p>

        <form onSubmit={handleSubmit} className="form">
          <div className="auth-field">
            <div className="input-wrapper">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="url-input"
                autoComplete="email"
              />
            </div>
          </div>

          <div className="auth-field">
            <div className="input-wrapper">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="url-input"
                autoComplete="current-password"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="submit-btn auth-submit"
          >
            {loading ? (
              <span className="loader"></span>
            ) : (
              <>
                <span>Sign In</span>
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </>
            )}
          </button>
        </form>

        {error && <p className="error">{error}</p>}

        <p className="auth-switch">
          Don't have an account?{" "}
          <Link to="/register" className="auth-link">
            Sign up
          </Link>
        </p>
      </div>

      <p className="footer">Made with ❤️ for shorter links</p>
    </div>
  );
}

export default Login;
