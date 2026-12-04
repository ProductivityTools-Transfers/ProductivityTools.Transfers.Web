import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthContext";
import statusService, { StatusState, StatusType } from "../Services/statusService";
import * as apiService from "../Services/apiService";
import {
  API_ENVIRONMENTS,
  DEFAULT_API_ENVIRONMENT_ID,
  getCurrentApiEnvironment,
  storeApiEnvironment,
} from "../Services/apiEnvironments";
import "./SessionBar.css";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatDateTime(date: Date | string | null): string {
  if (!date) return "pending...";
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "pending...";
  return `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())} ${pad2(
    d.getHours()
  )}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

function formatTime(date: Date | string): string {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "--:--:--";
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

export default function SessionBar() {
  const { user, tokenRefreshTime, refreshToken } = useAuth() as {
    user: { email?: string | null } | null;
    tokenRefreshTime: Date | null;
    refreshToken: () => Promise<string | null>;
  };

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusState, setStatusState] = useState<StatusState>(() => statusService.getState());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [serverName, setServerName] = useState<string | null>(null);
  const popoverWrapRef = useRef<HTMLDivElement | null>(null);

  const apiEnvironment = getCurrentApiEnvironment();
  const isNonDefaultEnvironment = apiEnvironment.id !== DEFAULT_API_ENVIRONMENT_ID;

  useEffect(() => {
    return statusService.subscribe((state) => {
      setStatusState(state);
    });
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!user || !isOnline) {
      return;
    }
    let cancelled = false;
    apiService.getDebugServerName().then((name) => {
      if (!cancelled) {
        setServerName(name);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user, isOnline, apiEnvironment.id]);

  useEffect(() => {
    if (!popoverOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (popoverWrapRef.current && !popoverWrapRef.current.contains(event.target as Node)) {
        setPopoverOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPopoverOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [popoverOpen]);

  if (!user) {
    return null;
  }

  const handleEnvironmentChange = (nextId: string) => {
    if (!nextId || nextId === apiEnvironment.id) {
      return;
    }
    const stored = storeApiEnvironment(nextId);
    if (!stored) {
      return;
    }
    window.location.reload();
  };

  const handleRefresh = async () => {
    try {
      setIsRefreshing(true);
      statusService.info("Forced token refresh requested");
      await refreshToken();
      statusService.success("Token refreshed successfully");
    } catch (err) {
      console.error("Failed to refresh token", err);
      statusService.error("Token refresh failed");
    } finally {
      setIsRefreshing(false);
    }
  };

  const renderStatusIcon = (type?: StatusType) => {
    switch (type) {
      case "pending":
        return <span className="pt-sessionbar__spinner" aria-hidden="true" />;
      case "success":
        return (
          <svg
            className="pt-sessionbar__icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#777"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        );
      case "error":
        return (
          <svg
            className="pt-sessionbar__icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#d32f2f"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        );
      case "warn":
        return (
          <svg
            className="pt-sessionbar__icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#ed6c02"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        );
      case "info":
        return (
          <svg
            className="pt-sessionbar__icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#777"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
        );
      default:
        return <span className="pt-sessionbar__dot pt-sessionbar__dot--idle" aria-hidden="true" />;
    }
  };

  const current = statusState.current;
  const history = statusState.history;

  const renderStatusText = () => {
    if (!current) {
      return "Ready";
    }
    const timeStr = formatTime(current.timestamp);
    const durStr = current.durationMs != null ? ` (${current.durationMs}ms)` : "";
    return `[${timeStr}] ${current.message}${durStr}`;
  };

  const statusColorClass = current
    ? `pt-sessionbar__status--${current.type}`
    : "pt-sessionbar__status--idle";

  return (
    <div
      className={`pt-sessionbar ${isNonDefaultEnvironment ? "pt-sessionbar--non-default" : ""}`}
    >
      {/* Left: Environment Selector + SQL Server + User Session */}
      <div className="pt-sessionbar__group">
        <label
          htmlFor="sessionbar-env-select"
          className="pt-sessionbar__env-label"
          title={
            serverName
              ? `API: ${apiEnvironment.apiUrl} • SQL Server: ${serverName}`
              : `API: ${apiEnvironment.apiUrl}`
          }
        >
          <span>Środowisko:</span>
          <select
            id="sessionbar-env-select"
            aria-label="Środowisko API"
            value={apiEnvironment.id}
            onChange={(e) => handleEnvironmentChange(e.target.value)}
            className={`pt-sessionbar__env-select ${
              isNonDefaultEnvironment ? "pt-sessionbar__env-select--non-default" : ""
            }`}
          >
            {API_ENVIRONMENTS.map((env) => (
              <option key={env.id} value={env.id} title={env.apiUrl}>
                {env.name}
              </option>
            ))}
          </select>
        </label>

        {serverName && (
          <span
            className="pt-sessionbar__server-badge"
            title={`Połączony SQL Server: ${serverName} (${apiEnvironment.apiUrl})`}
          >
            {serverName}
          </span>
        )}

        <span className="pt-sessionbar__divider" aria-hidden="true" />

        <span
          className={`pt-sessionbar__dot ${!isOnline ? "pt-sessionbar__dot--offline" : ""}`}
          title={isOnline ? "Online" : "Offline"}
          aria-hidden="true"
        />

        <span className="pt-sessionbar__text">
          Session: <strong>{user.email}</strong>
        </span>
      </div>

      {/* Right: Live Status / Debug Log + Token Refresh */}
      <div className="pt-sessionbar__group">
        <div className="pt-sessionbar__popover-wrap" ref={popoverWrapRef}>
          <button
            type="button"
            className={`pt-sessionbar__status-trigger ${statusColorClass}`}
            onClick={() => setPopoverOpen((open) => !open)}
            title="Click to view debug history"
          >
            {renderStatusIcon(current?.type)}
            <span className="pt-sessionbar__status-text">{renderStatusText()}</span>
          </button>

          {popoverOpen && (
            <div className="pt-sessionbar__popover" role="dialog" aria-label="Debug Activity Log">
              <div className="pt-sessionbar__popover-header">
                <div className="pt-sessionbar__popover-title-row">
                  <span className="pt-sessionbar__popover-title">Debug Activity Log</span>
                  <span className="pt-sessionbar__popover-count">
                    ({history.length} {history.length === 1 ? "entry" : "entries"})
                  </span>
                </div>
                <div className="pt-sessionbar__popover-actions">
                  {history.length > 0 && (
                    <button
                      type="button"
                      className="pt-sessionbar__popover-icon-btn"
                      onClick={() => statusService.clearHistory()}
                      title="Clear log"
                      aria-label="Clear log"
                    >
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                        <path d="M10 11v6" />
                        <path d="M14 11v6" />
                        <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                      </svg>
                    </button>
                  )}
                  <button
                    type="button"
                    className="pt-sessionbar__popover-icon-btn"
                    onClick={() => setPopoverOpen(false)}
                    title="Close"
                    aria-label="Close"
                  >
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="pt-sessionbar__popover-body">
                {history.length === 0 ? (
                  <div className="pt-sessionbar__popover-empty">No activity recorded yet</div>
                ) : (
                  history.map((entry) => (
                    <div key={entry.id} className="pt-sessionbar__log-item">
                      <div className="pt-sessionbar__log-left">
                        {renderStatusIcon(entry.type)}
                        <span className="pt-sessionbar__log-time">
                          {formatTime(entry.timestamp)}
                        </span>
                        <span
                          className={`pt-sessionbar__log-msg ${
                            entry.type === "error" ? "pt-sessionbar__log-msg--error" : ""
                          }`}
                        >
                          {entry.message}
                        </span>
                      </div>
                      {entry.durationMs != null && (
                        <span className="pt-sessionbar__log-dur">{entry.durationMs}ms</span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <span className="pt-sessionbar__divider" aria-hidden="true" />

        <span className="pt-sessionbar__text">
          Token refreshed: <strong>{formatDateTime(tokenRefreshTime)}</strong>
        </span>

        <button
          type="button"
          className="pt-sessionbar__refresh-btn"
          onClick={handleRefresh}
          disabled={isRefreshing}
          title="Force token refresh"
          aria-label="Force token refresh"
        >
          <svg
            className={`pt-sessionbar__icon ${isRefreshing ? "pt-sessionbar__spin" : ""}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="23 4 23 10 17 10" />
            <polyline points="1 20 1 14 7 14" />
            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
          </svg>
        </button>
      </div>
    </div>
  );
}
