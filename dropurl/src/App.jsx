import { useState, useEffect } from 'react'
import './App.css'

const API = 'http://localhost:8080'

function QRModal({ url, onClose }) {
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}&bgcolor=0d0d0d&color=c4b5fd&margin=12`

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card glass-card" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} title="Close">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        <p className="result-label" style={{ marginBottom: '1.2rem' }}>QR Code</p>
        <div className="qr-wrapper">
          <img src={qrSrc} alt="QR Code" className="qr-img" />
        </div>
        <p className="qr-url">{url}</p>
        <a
          href={qrSrc}
          download="dropurl-qr.png"
          className="submit-btn"
          style={{ display: 'inline-flex', marginTop: '1.2rem', textDecoration: 'none', justifyContent: 'center' }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          <span>Download QR</span>
        </a>
      </div>
    </div>
  )
}

function HistoryItem({ item, onCopy }) {
  const [copied, setCopied] = useState(false)
  const [stats, setStats] = useState(null)

  const doCopy = () => {
    navigator.clipboard.writeText(item.shortUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
    onCopy && onCopy()
  }

  const loadStats = async () => {
    if (stats !== null) return
    try {
      const res = await fetch(`${API}/stats/${item.shortCode}`)
      if (res.ok) setStats(await res.json())
    } catch { }
  }

  const displayUrl = item.originalUrl.length > 48
    ? item.originalUrl.slice(0, 45) + '…'
    : item.originalUrl

  return (
    <div className="history-item glass-inner" onMouseEnter={loadStats}>
      <div className="history-item-top">
        <a href={item.shortUrl} target="_blank" rel="noopener noreferrer" className="history-short">
          {item.shortUrl.replace('http://localhost:8080/', '')}
        </a>
        <div className="history-actions">
          {stats !== null && (
            <span className="click-badge" title="Total clicks">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z" />
              </svg>
              {stats.clickCount}
            </span>
          )}
          <button onClick={doCopy} className="copy-btn history-copy">
            {copied ? (
              <>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Copied!
              </>
            ) : (
              <>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
                Copy
              </>
            )}
          </button>
        </div>
      </div>
      <p className="history-original" title={item.originalUrl}>{displayUrl}</p>
    </div>
  )
}

function App() {
  const [url, setUrl] = useState('')
  const [customAlias, setCustomAlias] = useState('')
  const [showAlias, setShowAlias] = useState(false)
  const [shortUrl, setShortUrl] = useState('')
  const [shortCode, setShortCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [showQR, setShowQR] = useState(false)
  const [history, setHistory] = useState([])
  const [showHistory, setShowHistory] = useState(false)
  const [clickCount, setClickCount] = useState(null)

  // Load recent URLs on mount
  useEffect(() => {
    fetch(`${API}/urls/recent`)
      .then(r => r.ok ? r.json() : [])
      .then(data => setHistory(data))
      .catch(() => { })
  }, [])

  // Fetch click stats for latest result
  useEffect(() => {
    if (!shortCode) return
    setClickCount(null)
    const poll = setInterval(async () => {
      try {
        const res = await fetch(`${API}/stats/${shortCode}`)
        if (res.ok) {
          const data = await res.json()
          setClickCount(data.clickCount)
        }
      } catch { }
    }, 3000)
    return () => clearInterval(poll)
  }, [shortCode])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setShortUrl('')
    setShortCode('')
    setCopied(false)
    setClickCount(null)

    if (!url.trim()) {
      setError('Please enter a URL')
      return
    }

    setLoading(true)

    try {
      const response = await fetch(`${API}/shorten`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          customAlias: customAlias.trim() || undefined,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to shorten URL')
      }

      setShortUrl(data.shortUrl)
      setShortCode(data.shortCode)
      setUrl('')
      setCustomAlias('')
      setShowAlias(false)

      // Prepend to history
      setHistory(prev => [
        {
          shortCode: data.shortCode,
          shortUrl: data.shortUrl,
          originalUrl: url.trim(),
          clickCount: 0,
        },
        ...prev.slice(0, 9),
      ])
    } catch (err) {
      setError(err.message || 'Failed to shorten URL. Make sure the backend is running.')
    } finally {
      setLoading(false)
    }
  }

  const copyToClipboard = () => {
    navigator.clipboard.writeText(shortUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const clearHistory = async () => {
    try {
      await fetch(`${API}/urls`, { method: 'DELETE' })
    } catch { }
    setHistory([])
    setShowHistory(false)
  }

  return (
    <div className="wrapper">
      <div className="glass-card">
        <div className="logo">
          <h1>DropURL</h1>
        </div>
        <p className="subtitle">Transform lengthy links into sleek, shareable URLs</p>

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
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M5 12h14M12 5l7 7-7 7" />
                  </svg>
                </>
              )}
            </button>
          </div>

          {/* Custom alias toggle */}
          <div className="alias-toggle-row">
            <button
              type="button"
              className="alias-toggle-btn"
              onClick={() => { setShowAlias(v => !v); setCustomAlias('') }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
              </svg>
              {showAlias ? 'Remove custom alias' : 'Set custom alias'}
            </button>
          </div>

          {showAlias && (
            <div className="alias-wrapper glass-inner" style={{ marginTop: '0.75rem' }}>
              <span className="alias-prefix">localhost:8080/</span>
              <input
                type="text"
                value={customAlias}
                onChange={e => setCustomAlias(e.target.value)}
                placeholder="my-link"
                className="alias-input"
                maxLength={20}
              />
            </div>
          )}
        </form>

        {error && <p className="error">{error}</p>}

        {shortUrl && (
          <div className="result glass-inner">
            <p className="result-label">Your shortened URL is ready!</p>
            <div className="short-url-container">
              <a href={shortUrl} target="_blank" rel="noopener noreferrer" className="short-url">
                {shortUrl}
              </a>
              <div className="result-actions">
                <button onClick={copyToClipboard} className="copy-btn">
                  {copied ? (
                    <>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      Copied!
                    </>
                  ) : (
                    <>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </svg>
                      Copy
                    </>
                  )}
                </button>
                <button onClick={() => setShowQR(true)} className="copy-btn qr-btn" title="Show QR Code">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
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
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />
                  <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z" />
                </svg>
                {clickCount === null ? '—' : clickCount} clicks
                {clickCount === null && <span className="live-dot"></span>}
              </span>
              <span className="stats-item stats-live">
                <span className="live-dot"></span>
                Live tracking
              </span>
            </div>
          </div>
        )}

        {/* History section */}
        {history.length > 0 && (
          <div className="history-section">
            <button
              className="history-toggle"
              onClick={() => setShowHistory(v => !v)}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
              </svg>
              Recent URLs
              <span className="history-count">{history.length}</span>
              <button
                className="clear-history-btn"
                title="Clear all history"
                onClick={e => { e.stopPropagation(); clearHistory() }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6M14 11v6" />
                  <path d="M9 6V4h6v2" />
                </svg>
                Clear
              </button>
              <svg
                width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                style={{ transform: showHistory ? 'rotate(180deg)' : 'none', transition: 'transform 0.3s ease' }}
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            {showHistory && (
              <div className="history-list">
                {history.map((item, i) => (
                  <HistoryItem key={item.shortCode + i} item={item} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <p className="footer">Made with ❤️ for shorter links</p>

      {showQR && <QRModal url={shortUrl} onClose={() => setShowQR(false)} />}
    </div>
  )
}

export default App
