import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import * as api from "../../Services/apiService";
import { logout } from "../../Session/firebase";
import "./TopBar.css";

export function TopBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [hello, setHello] = useState<string>("");

  useEffect(() => {
    let mounted = true;
    const fetchEcho = async () => {
      try {
        const data = await api.echo();
        if (mounted && data) {
          setHello(String(data));
        }
      } catch (error) {
        console.log("Echo error", error);
      }
    };
    fetchEcho();
    return () => {
      mounted = false;
    };
  }, []);

  if (location.pathname.toLowerCase() === "/login") {
    return null;
  }

  const pathname = location.pathname.toLowerCase();
  const isHome = pathname === "/" || pathname === "/home";
  const isAccounts = pathname === "/accountlist" || pathname === "/accountedit";
  const isHistory = pathname === "/transfershistorytable";
  const isAddTransfer = pathname === "/transferedit";

  const handleLogout = () => {
    logout();
    console.log("Logged out");
    navigate("/Login");
  };

  return (
    <header className="pt-topbar">
      <div className="pt-topbar__inner">
        <div className="pt-topbar__left">
          <Link to="/Home" className="pt-topbar__brand">
            <span className="pt-topbar__logo" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M7 16V4m0 0L3 8m4-4l4 4" />
                <path d="M17 8v12m0 0l4-4m-4 4l-4-4" />
              </svg>
            </span>
            <span>PT Transfers</span>
          </Link>

          <span className="pt-topbar__greeting" title="API status">
            <span
              className={`pt-topbar__status-dot ${hello ? "pt-topbar__status-dot--online" : ""}`}
              aria-hidden="true"
            />
            {hello || "Connecting..."}
          </span>
        </div>

        <nav className="pt-topbar__nav" aria-label="Main navigation">
          <Link to="/Home" className={`pt-btn pt-btn--nav ${isHome ? "is-active" : ""}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M3 9h18" />
              <path d="M9 21V9" />
            </svg>
            Transfers
          </Link>

          <Link to="/AccountList" className={`pt-btn pt-btn--nav ${isAccounts ? "is-active" : ""}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <line x1="2" y1="10" x2="22" y2="10" />
            </svg>
            Accounts
          </Link>

          <Link to="/TransfersHistoryTable" className={`pt-btn pt-btn--nav ${isHistory ? "is-active" : ""}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <polyline points="12 7 12 12 15 15" />
            </svg>
            History
          </Link>
        </nav>

        <div className="pt-topbar__actions">
          <Link to="/TransferEdit" className={`pt-btn pt-btn--primary ${isAddTransfer ? "is-active" : ""}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Add Transfer
          </Link>

          <button type="button" className="pt-btn pt-btn--logout" onClick={handleLogout}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
