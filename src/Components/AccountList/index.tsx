import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import * as api from "../../Services/apiService";
import Account from "../../Objects/Account";
import { ACCOUNT_TYPES } from "../../Objects/AccountTypes";
import "./AccountList.css";

type SortKey = "accountId" | "name" | "pillow" | "type";
type SortDir = "asc" | "desc";

function formatPillow(value: number | null): string {
  if (value == null) return "—";
  return Number(value).toLocaleString("pl-PL", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function AccountList() {
  const [accountList, setAccountList] = useState<Account[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>("");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [savingTypeId, setSavingTypeId] = useState<number | null>(null);
  const [savedTypeId, setSavedTypeId] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;
    const fetchData = async () => {
      try {
        const data = await api.getAccounts();
        if (mounted) {
          setAccountList(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.error("Failed to fetch accounts:", err);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };
    fetchData();
    return () => {
      mounted = false;
    };
  }, []);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const handleCopyNumber = async (accountId: number | null, accountNumber: string | null) => {
    if (!accountNumber || accountId == null) return;
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopiedId(accountId);
      setTimeout(() => {
        setCopiedId((prev) => (prev === accountId ? null : prev));
      }, 1600);
    } catch (err) {
      console.warn("Clipboard copy failed:", err);
    }
  };

  const handleTypeChange = async (account: Account, nextType: string) => {
    if (account.accountId == null) return;
    const prevType = account.type;
    const updated: Account = { ...account, type: nextType || null };
    setAccountList((prev) =>
      prev.map((a) => (a.accountId === account.accountId ? updated : a))
    );
    setSavingTypeId(account.accountId);
    try {
      await api.addAccount(updated);
      setSavedTypeId(account.accountId);
      setTimeout(() => {
        setSavedTypeId((prev) => (prev === account.accountId ? null : prev));
      }, 1400);
    } catch (err) {
      console.error("Failed to update account type:", err);
      setAccountList((prev) =>
        prev.map((a) => (a.accountId === account.accountId ? { ...a, type: prevType } : a))
      );
    } finally {
      setSavingTypeId((prev) => (prev === account.accountId ? null : prev));
    }
  };

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? accountList.filter((acc) => {
          const name = (acc.name || "").toLowerCase();
          const type = (acc.type || "").toLowerCase();
          const num = (acc.number || "").toLowerCase();
          const id = acc.accountId != null ? String(acc.accountId) : "";
          return name.includes(q) || type.includes(q) || num.includes(q) || id.includes(q);
        })
      : accountList;

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "accountId":
          cmp = (a.accountId ?? 0) - (b.accountId ?? 0);
          break;
        case "pillow":
          cmp = Number(a.pillow ?? 0) - Number(b.pillow ?? 0);
          break;
        case "type":
          cmp = (a.type || "").localeCompare(b.type || "", "pl", { sensitivity: "base" });
          break;
        case "name":
        default:
          cmp = (a.name || "").localeCompare(b.name || "", "pl", { sensitivity: "base" });
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [accountList, search, sortKey, sortDir]);

  const totalPillow = useMemo(
    () => filteredAndSorted.reduce((sum, acc) => sum + Number(acc.pillow ?? 0), 0),
    [filteredAndSorted]
  );

  const renderSortArrow = (key: SortKey) => {
    const isActive = sortKey === key;
    const symbol = isActive ? (sortDir === "asc" ? "▲" : "▼") : "⇅";
    return (
      <span className={`pt-accounts-sort-arrow ${isActive ? "is-active" : ""}`} aria-hidden="true">
        {symbol}
      </span>
    );
  };

  return (
    <section className="pt-accounts-page" aria-label="Accounts">
      <div className="pt-accounts-header">
        <div className="pt-accounts-header__left">
          <h2 className="pt-accounts-header__title">Accounts</h2>
          <span className="pt-accounts-header__count">
            {filteredAndSorted.length}
            {search.trim() ? ` / ${accountList.length}` : ""}
          </span>
        </div>

        <div className="pt-accounts-header__right">
          <div className="pt-accounts-search">
            <svg
              className="pt-accounts-search__icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              className="pt-accounts-search__input"
              placeholder="Search name, type, number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search accounts"
            />
            {search && (
              <button
                type="button"
                className="pt-accounts-search__clear"
                onClick={() => setSearch("")}
                title="Clear search"
                aria-label="Clear search"
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </div>

          <Link to="/AccountEdit" className="pt-btn pt-btn--primary">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Add New Account
          </Link>
        </div>
      </div>

      <div className="pt-accounts-card">
        {loading ? (
          <div className="pt-accounts-state">Loading accounts...</div>
        ) : filteredAndSorted.length === 0 ? (
          <div className="pt-accounts-state">
            {search.trim() ? "No accounts match your search." : "No accounts found."}
          </div>
        ) : (
          <div className="pt-accounts-table-wrap">
            <table className="pt-accounts-table">
              <thead>
                <tr>
                  <th
                    className="is-sortable"
                    style={{ width: "84px" }}
                    onClick={() => handleSort("accountId")}
                  >
                    <span className="pt-accounts-sort-label">
                      ID {renderSortArrow("accountId")}
                    </span>
                  </th>
                  <th className="is-sortable" onClick={() => handleSort("name")}>
                    <span className="pt-accounts-sort-label">
                      Name {renderSortArrow("name")}
                    </span>
                  </th>
                  <th
                    className="is-sortable is-right"
                    style={{ width: "140px" }}
                    onClick={() => handleSort("pillow")}
                  >
                    <span className="pt-accounts-sort-label">
                      Pillow {renderSortArrow("pillow")}
                    </span>
                  </th>
                  <th
                    className="is-sortable"
                    style={{ width: "150px" }}
                    onClick={() => handleSort("type")}
                  >
                    <span className="pt-accounts-sort-label">
                      Type {renderSortArrow("type")}
                    </span>
                  </th>
                  <th>Number</th>
                  <th className="is-right" style={{ width: "110px" }}>
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredAndSorted.map((x) => {
                  const pillowNum = x.pillow != null ? Number(x.pillow) : null;
                  const isZeroPillow = pillowNum === 0;
                  const isCopied = copiedId === x.accountId;

                  return (
                    <tr key={x.accountId}>
                      <td>
                        <span className="pt-accounts-id">#{x.accountId}</span>
                      </td>
                      <td>
                        <span className="pt-accounts-name">{x.name || "—"}</span>
                      </td>
                      <td className="is-right">
                        <span
                          className={`pt-accounts-pillow ${
                            isZeroPillow ? "pt-accounts-pillow--zero" : ""
                          }`}
                        >
                          {formatPillow(pillowNum)}
                        </span>
                      </td>
                      <td>
                        <div className="pt-accounts-type-cell">
                          <select
                            className={`pt-accounts-type-select ${
                              x.type
                                ? `pt-accounts-type-select--${x.type.toLowerCase()}`
                                : ""
                            }`}
                            value={x.type || ""}
                            disabled={savingTypeId === x.accountId}
                            onChange={(e) => handleTypeChange(x, e.target.value)}
                            aria-label={`Account type for ${x.name || x.accountId}`}
                          >
                            <option value="">— None —</option>
                            {ACCOUNT_TYPES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                            {x.type && !ACCOUNT_TYPES.includes(x.type as any) && (
                              <option value={x.type}>{x.type}</option>
                            )}
                          </select>
                          {savedTypeId === x.accountId && (
                            <span className="pt-accounts-type-saved" aria-live="polite">
                              ✓
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        {x.number ? (
                          <div className="pt-accounts-number-cell">
                            <span className="pt-accounts-number">{x.number}</span>
                            <button
                              type="button"
                              className={`pt-accounts-copy-btn ${isCopied ? "is-copied" : ""}`}
                              onClick={() => handleCopyNumber(x.accountId, x.number)}
                              title={isCopied ? "Copied!" : "Copy account number"}
                              aria-label={isCopied ? "Copied" : "Copy account number"}
                            >
                              {isCopied ? (
                                <svg
                                  width="13"
                                  height="13"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2.4"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  aria-hidden="true"
                                >
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                              ) : (
                                <svg
                                  width="13"
                                  height="13"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  aria-hidden="true"
                                >
                                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                                </svg>
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="pt-accounts-muted">—</span>
                        )}
                      </td>
                      <td className="is-right">
                        <Link
                          className="pt-accounts-edit-btn"
                          to={{
                            pathname: "/AccountEdit",
                            search: "?accountId=" + x.accountId,
                          }}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                          Edit
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2}>Total ({filteredAndSorted.length} accounts)</td>
                  <td className="is-right">{formatPillow(totalPillow)}</td>
                  <td colSpan={3} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
