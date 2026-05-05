/* eslint-disable no-unused-vars */
import { useState, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useUser } from "./useUser";
import Login from "./pages/Login";
import Register from "./pages/Register";
import "./App.css";

const API = "/api";

function QRModal({ url, onClose }) {
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}&bgcolor=0d0d0d&color=c4b5fd&margin=12`;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card glass-card"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="modal-close" onClick={onClose} title="Close">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        <p className="result-label" style={{ marginBottom: "1.2rem" }}>
          QR Code
        </p>
        <div className="qr-wrapper">
          <img src={qrSrc} alt="QR Code" className="qr-img" />
        </div>
        <p className="qr-url">{url}</p>
        <a
          href={qrSrc}
          download="dropurl-qr.png"
          className="submit-btn"
          style={{
            display: "inline-flex",
            marginTop: "1.2rem",
            textDecoration: "none",
            justifyContent: "center",
          }}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          <span>Download QR</span>
        </a>
      </div>
    </div>
  );
}

function Home() {
  const { user, logout } = useUser();
  const [url, setUrl] = useState("");
  const [customAlias, setCustomAlias] = useState("");
  const [showAlias, setShowAlias] = useState(false);
  const [showExpiry, setShowExpiry] = useState(false);
  const [expiresAt, setExpiresAt] = useState("");
  const [shortUrl, setShortUrl] = useState("");
  const [shortCode, setShortCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [clickCount, setClickCount] = useState(null);
  const [myLinks, setMyLinks] = useState([]);

  useEffect(() => {
    const fetchMyLinks = async () => {
      if (!user || !user.id) return;
      try {
        const response = await fetch(`${API}/urls/user/${user.id}`);
        if (response.ok) {
          const data = await response.json();
          setMyLinks(data);
        }
      } catch (err) {
        console.error("Failed to fetch user links", err);
      }
    };
    fetchMyLinks();
  }, [user]);

  const handleDelete = async (shortCode) => {
    if (!window.confirm("Delete this link? This cannot be undone.")) return;
    try {
      const res = await fetch(`${API}/urls/${shortCode}`, { method: "DELETE" });
      if (res.ok) {
        setMyLinks((prev) => prev.filter((l) => l.shortCode !== shortCode));
      } else {
        alert("Failed to delete link.");
      }
    } catch (err) {
      console.error("Delete failed", err);
      alert("Failed to delete link.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setShortUrl("");
    setShortCode("");
    setCopied(false);
    setClickCount(null);

    if (!url.trim()) {
      setError("Please enter a URL");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API}/shorten`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          customAlias: customAlias.trim() || undefined,
          userId: user?.id,
          expiresAt: expiresAt ? new Date(expiresAt).toISOString().slice(0, 19) : undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to shorten URL");
      }

      setShortUrl(window.location.origin + data.shortUrl);
      setShortCode(data.shortCode);
      setUrl("");
      setCustomAlias("");
      setShowAlias(false);
      setExpiresAt("");
      setShowExpiry(false);

      // Refresh the Dashboard list
      if (user?.id) {
        const fetchMyLinks = async () => {
          try {
            const resp = await fetch(`${API}/urls/user/${user.id}`);
            if (resp.ok) {
              const linksData = await resp.json();
              setMyLinks(linksData);
            }
          } catch (e) {
            console.error("Failed to refetch user links", e);
          }
        };
        fetchMyLinks();
      }
    } catch (err) {
      setError(
        err.message ||
          "Failed to shorten URL. Make sure the backend is running.",
      );
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(shortUrl);
    } else {
      const textArea = document.createElement("textarea");
      textArea.value = shortUrl;
      textArea.style.position = "fixed";
      textArea.style.left = "-999999px";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        document.execCommand("copy");
      } catch (err) {
        console.error("Fallback copy failed", err);
      }
      document.body.removeChild(textArea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="wrapper">
      <button onClick={logout} className="logout-btn logout-fixed">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
        Logout
      </button>

      <div className="glass-card">
        <div className="logo">
          <h1>DropURL</h1>
        </div>
        <p className="subtitle">
          Transform lengthy links into sleek, shareable URLs
        </p>

        <form onSubmit={handleSubmit} className="form">
          <div className="input-wrapper">
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Paste your long URL here..."
              className="url-input"
            />
            <button type="submit" disabled={loading} className="submit-btn">
              {loading ? (
                <span className="loader"></span>
              ) : (
                <>
                  <span>Shorten</span>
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
          </div>

          {/* Custom alias + Expiry toggles */}
          <div className="alias-toggle-row">
            <button
              type="button"
              className="alias-toggle-btn"
              onClick={() => { setShowAlias((v) => !v); setCustomAlias(""); }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
              </svg>
              {showAlias ? "Remove custom alias" : "Set custom alias"}
            </button>
            <button
              type="button"
              className="alias-toggle-btn"
              onClick={() => { setShowExpiry((v) => !v); setExpiresAt(""); }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              {showExpiry ? "Remove expiry" : "Set expiry"}
            </button>
          </div>

          {showAlias && (
            <div className="alias-wrapper glass-inner" style={{ marginTop: "0.75rem" }}>
              <span className="alias-prefix">.../api/</span>
              <input
                type="text"
                value={customAlias}
                onChange={(e) => setCustomAlias(e.target.value)}
                placeholder="my-link"
                className="alias-input"
                maxLength={20}
              />
            </div>
          )}

          {showExpiry && (
            <div className="alias-wrapper glass-inner" style={{ marginTop: "0.75rem" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="2" style={{ flexShrink: 0 }}>
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <input
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="alias-input expiry-input"
                min={new Date().toISOString().slice(0, 16)}
              />
            </div>
          )}
        </form>

        {error && <p className="error">{error}</p>}

        {shortUrl && (
          <div className="result glass-inner">
            <p className="result-label">Your shortened URL is ready!</p>
            <div className="short-url-container">
              <a
                href={shortUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="short-url"
              >
                {shortUrl}
              </a>
              <div className="result-actions">
                <button onClick={copyToClipboard} className="copy-btn">
                  {copied ? (
                    <>
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      Copied!
                    </>
                  ) : (
                    <>
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <rect
                          x="9"
                          y="9"
                          width="13"
                          height="13"
                          rx="2"
                          ry="2"
                        />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </svg>
                      Copy
                    </>
                  )}
                </button>
                <button
                  onClick={() => setShowQR(true)}
                  className="copy-btn qr-btn"
                  title="Show QR Code"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <rect x="3" y="3" width="7" height="7" />
                    <rect x="14" y="3" width="7" height="7" />
                    <rect x="3" y="14" width="7" height="7" />
                    <path d="M14 14h3v3h-3zM17 17h3v3h-3zM14 20h3" />
                  </svg>
                  QR Code
                </button>
              </div>
            </div>

            {/* Click count display */}
            <div className="stats-row">
              <span className="stats-item">
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />
                  <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z" />
                </svg>
                {clickCount === null ? "—" : clickCount} clicks
                {clickCount === null && <span className="live-dot"></span>}
              </span>
              <span className="stats-item stats-live">
                <span className="live-dot"></span>
                Live tracking
              </span>
            </div>
          </div>
        )}
      </div>

      {myLinks.length > 0 && (
        <div className="glass-card" style={{ marginTop: "2rem", maxWidth: "860px", width: "100%" }}>
          <h2 className="result-label" style={{ marginBottom: "1rem" }}>
            My Links Dashboard
          </h2>
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                minWidth: "600px",
                borderCollapse: "collapse",
                textAlign: "left",
                tableLayout: "fixed",
              }}
            >
              <thead>
                <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                  <th style={{ padding: "0.75rem", color: "rgba(255,255,255,0.6)", fontWeight: "500", width: "34%" }}>
                    Original URL
                  </th>
                  <th style={{ padding: "0.75rem", color: "rgba(255,255,255,0.6)", fontWeight: "500", width: "30%" }}>
                    Short URL
                  </th>
                  <th style={{ padding: "0.75rem", color: "rgba(255,255,255,0.6)", fontWeight: "500", width: "8%", textAlign: "center" }}>
                    Clicks
                  </th>
                  <th style={{ padding: "0.75rem", color: "rgba(255,255,255,0.6)", fontWeight: "500", width: "28%" }}>
                    Expires
                  </th>
                  <th style={{ padding: "0.75rem", color: "rgba(255,255,255,0.6)", fontWeight: "500", width: "6%", textAlign: "center" }}>
                    
                  </th>
                </tr>
              </thead>
              <tbody>
                {myLinks.map((link) => (
                  <tr
                    key={link.shortCode}
                    style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}
                  >
                    <td style={{ padding: "0.75rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      <a
                        href={link.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: "inherit", textDecoration: "none" }}
                      >
                        {link.originalUrl}
                      </a>
                    </td>
                    <td style={{ padding: "0.75rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      <a
                        href={window.location.origin + link.shortUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: "#c4b5fd", textDecoration: "none" }}
                      >
                        {window.location.host + link.shortUrl}
                      </a>
                    </td>
                    <td style={{ padding: "0.75rem", textAlign: "center", whiteSpace: "nowrap" }}>{link.clickCount}</td>
                    <td style={{ padding: "0.75rem" }}>
                      {link.expiresAt ? (
                        <span className={link.expired ? "expiry-badge expired" : "expiry-badge"}>
                          {link.expired ? "Expired" : (
                            <>
                              {new Date(link.expiresAt).toLocaleDateString()}<br />
                              <span style={{ opacity: 0.7 }}>{new Date(link.expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                            </>
                          )}
                        </span>
                      ) : (
                        <span style={{ color: "rgba(255,255,255,0.25)", fontSize: "0.8rem" }}>Never</span>
                      )}
                    </td>
                    <td style={{ padding: "0.75rem", textAlign: "center" }}>
                      <button
                        onClick={() => handleDelete(link.shortCode)}
                        title="Delete link"
                        style={{
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                          color: "rgba(255,100,100,0.6)",
                          padding: "4px",
                          borderRadius: "6px",
                          transition: "color 0.2s, background 0.2s",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.color = "rgba(255,80,80,1)";
                          e.currentTarget.style.background = "rgba(255,80,80,0.12)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.color = "rgba(255,100,100,0.6)";
                          e.currentTarget.style.background = "none";
                        }}
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                          <path d="M10 11v6M14 11v6" />
                          <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="footer">Made with ❤️ for shorter links</p>

      {showQR && <QRModal url={shortUrl} onClose={() => setShowQR(false)} />}
    </div>
  );
}

function App() {
  const { user } = useUser();

  return (
    <Routes>
      <Route
        path="/"
        element={user ? <Home /> : <Navigate to="/login" replace />}
      />
      <Route
        path="/login"
        element={!user ? <Login /> : <Navigate to="/" replace />}
      />
      <Route
        path="/register"
        element={!user ? <Register /> : <Navigate to="/" replace />}
      />
    </Routes>
  );
}

export default App;
