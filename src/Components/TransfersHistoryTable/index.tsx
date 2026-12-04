import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Chart } from "react-google-charts";
import Account from "../../Objects/Account";
import TransferHistory from "../../Objects/TransferHistory";
import * as api from "../../Services/apiService";
import "./TransfersHistoryTable.css";

type ChartMode = "overview" | "total" | "byTag" | "compare";
type ScopeMode = "type:Cost" | "type:Income" | "type:Savings" | "type:Proxy" | "leaf" | "root" | string;
type DiffKind = "added" | "increased" | "decreased" | "removed";
type InspectorTab = "diff" | "contents";

interface NormalizedRecord {
  id: number;
  dateKey: string;
  source: string;
  target: string;
  pairKey: string;
  value: number;
  valueComment: string | null;
  targetTag: string | null;
  sourceType: string | null;
  targetType: string | null;
}

interface TransferRow {
  pairKey: string;
  source: string;
  target: string;
  targetTag: string | null;
  valuesByDate: Record<string, { value: number; comment: string | null }>;
  firstValue: number | null;
  latestValue: number | null;
  delta: number | null;
  deltaPct: number | null;
}

interface DiffItem {
  pairKey: string;
  source: string;
  target: string;
  targetTag: string | null;
  fromValue: number;
  toValue: number;
  delta: number;
  deltaPct: number | null;
  kind: DiffKind;
}

interface JumpSummary {
  fromDate: string;
  toDate: string;
  delta: number;
  deltaPct: number | null;
}

const CHART_COLORS = [
  "#4B4894",
  "#5E6AD2",
  "#2F80ED",
  "#0EA5E9",
  "#14B8A6",
  "#10B981",
  "#F59E0B",
  "#EF6C57",
  "#8B5CF6",
  "#EC4899",
  "#6366F1",
  "#64748B",
];

function formatAmount(value: number): string {
  return value.toLocaleString("pl-PL", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDelta(delta: number | null, pct: number | null): string {
  if (delta == null) return "—";
  const sign = delta > 0 ? "+" : "";
  const pctText = pct != null && Number.isFinite(pct) ? ` (${sign}${pct.toFixed(1)}%)` : "";
  return `${sign}${formatAmount(delta)}${pctText}`;
}

export function TransfersHistoryTable() {
  const [rawHistory, setRawHistory] = useState<TransferHistory[]>([]);
  const [accountTypeMap, setAccountTypeMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [snapshotting, setSnapshotting] = useState<boolean>(false);
  const [chartMode, setChartMode] = useState<ChartMode>("total");
  const [scopeMode, setScopeMode] = useState<ScopeMode>("type:Cost");
  const [scopeInitialized, setScopeInitialized] = useState<boolean>(false);
  const [search, setSearch] = useState<string>("");
  const [selectedPairs, setSelectedPairs] = useState<string[]>([]);
  const [selectionInitialized, setSelectionInitialized] = useState<boolean>(false);
  const [diffFromDate, setDiffFromDate] = useState<string>("");
  const [diffToDate, setDiffToDate] = useState<string>("");
  const [diffInitialized, setDiffInitialized] = useState<boolean>(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("diff");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const [historyData, accountsData] = await Promise.all([
        api.getTransfersHistory(),
        api.getAccounts().catch(() => [] as Account[]),
      ]);
      setRawHistory(Array.isArray(historyData) ? historyData : []);
      if (Array.isArray(accountsData)) {
        const map: Record<string, string> = {};
        accountsData.forEach((acc: Account) => {
          if (acc.name && acc.type) {
            map[acc.name] = acc.type.trim();
          }
        });
        setAccountTypeMap(map);
      }
    } catch (err) {
      console.error("Failed to fetch transfer history:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const generateSnapshot = async () => {
    try {
      setSnapshotting(true);
      await api.addTransferHistorySnapshot();
      await loadHistory();
    } finally {
      setSnapshotting(false);
    }
  };

  // Normalize and chronologically sort all records
  const { records, sortedDates, sourceNames, recordsByDate } = useMemo(() => {
    const normalized: NormalizedRecord[] = [];
    const dateSet = new Set<string>();
    const sourceSet = new Set<string>();
    const byDate: Record<string, NormalizedRecord[]> = {};

    rawHistory.forEach((item, idx) => {
      if (!item.date || !item.source || !item.target) return;
      const dateKey = String(item.date).slice(0, 10);
      const numericValue = Number(item.value ?? 0);
      if (Number.isNaN(numericValue)) return;

      const rec: NormalizedRecord = {
        id: item.transferHistoryId ?? idx,
        dateKey,
        source: item.source,
        target: item.target,
        pairKey: `${item.source}|||${item.target}`,
        value: numericValue,
        valueComment: item.valueComment || null,
        targetTag: item.targetTag ? item.targetTag.trim() || null : null,
        sourceType: (item.sourceType && item.sourceType.trim()) || accountTypeMap[item.source] || null,
        targetType: (item.targetType && item.targetType.trim()) || accountTypeMap[item.target] || null,
      };
      normalized.push(rec);
      dateSet.add(dateKey);
      sourceSet.add(item.source);
      if (!byDate[dateKey]) byDate[dateKey] = [];
      byDate[dateKey].push(rec);
    });

    const dates = Array.from(dateSet).sort((a, b) => a.localeCompare(b));
    const sources = Array.from(sourceSet).sort((a, b) => a.localeCompare(b, "pl"));

    return {
      records: normalized,
      sortedDates: dates,
      sourceNames: sources,
      recordsByDate: byDate,
    };
  }, [rawHistory, accountTypeMap]);

  const hasCostType = useMemo(
    () => records.some((r) => r.targetType?.toLowerCase() === "cost"),
    [records]
  );

  // If no accounts are classified as Cost yet, fall back cleanly to leaf auto-detection
  useEffect(() => {
    if (!scopeInitialized && records.length > 0) {
      if (!hasCostType) {
        setScopeMode("leaf");
      } else {
        setScopeMode("type:Cost");
      }
      setScopeInitialized(true);
    }
  }, [scopeInitialized, records.length, hasCostType]);

  // Filter records of a given snapshot date according to selected scope (avoiding double counting)
  const getScopedRecordsForDate = useCallback(
    (dateKey: string): NormalizedRecord[] => {
      const dayRecords = recordsByDate[dateKey] || [];
      if (scopeMode === "type:Cost") {
        return dayRecords.filter((r) => r.targetType?.toLowerCase() === "cost");
      }
      if (scopeMode === "type:Income") {
        return dayRecords.filter((r) => r.sourceType?.toLowerCase() === "income");
      }
      if (scopeMode === "type:Savings") {
        return dayRecords.filter((r) => r.targetType?.toLowerCase() === "savings");
      }
      if (scopeMode === "type:Proxy") {
        return dayRecords.filter((r) => r.targetType?.toLowerCase() === "proxy");
      }
      if (scopeMode.startsWith("source:")) {
        const src = scopeMode.slice("source:".length);
        return dayRecords.filter((r) => r.source === src);
      }

      const daySources = new Set(dayRecords.map((r) => r.source));
      const dayTargets = new Set(dayRecords.map((r) => r.target));

      if (scopeMode === "root") {
        const rootRecords = dayRecords.filter((r) => !dayTargets.has(r.source));
        return rootRecords.length > 0 ? rootRecords : dayRecords;
      }

      // 'leaf' (auto-detected final expenses — targets that do not forward money further)
      const leafRecords = dayRecords.filter((r) => !daySources.has(r.target));
      return leafRecords.length > 0 ? leafRecords : dayRecords;
    },
    [recordsByDate, scopeMode]
  );

  // Build matrix rows (one row per Source -> Target)
  const allRows: TransferRow[] = useMemo(() => {
    const map = new Map<string, TransferRow>();

    records.forEach((r) => {
      let row = map.get(r.pairKey);
      if (!row) {
        row = {
          pairKey: r.pairKey,
          source: r.source,
          target: r.target,
          targetTag: r.targetTag,
          valuesByDate: {},
          firstValue: null,
          latestValue: null,
          delta: null,
          deltaPct: null,
        };
        map.set(r.pairKey, row);
      }
      if (r.targetTag) {
        row.targetTag = r.targetTag;
      }
      const existing = row.valuesByDate[r.dateKey];
      row.valuesByDate[r.dateKey] = {
        value: (existing?.value ?? 0) + r.value,
        comment: r.valueComment || existing?.comment || null,
      };
    });

    const list = Array.from(map.values()).map((row) => {
      const presentDates = sortedDates.filter((d) => row.valuesByDate[d] != null);
      const firstValue = presentDates.length > 0 ? row.valuesByDate[presentDates[0]].value : null;
      const latestValue =
        presentDates.length > 0
          ? row.valuesByDate[presentDates[presentDates.length - 1]].value
          : null;
      const delta =
        firstValue != null && latestValue != null && presentDates.length >= 2
          ? Number((latestValue - firstValue).toFixed(2))
          : null;
      const deltaPct =
        delta != null && firstValue != null && firstValue > 0
          ? (delta / firstValue) * 100
          : null;

      return { ...row, firstValue, latestValue, delta, deltaPct };
    });

    list.sort((a, b) => (b.latestValue ?? 0) - (a.latestValue ?? 0));
    return list;
  }, [records, sortedDates]);

  // Initialize top-5 comparison selection once data loads
  useEffect(() => {
    if (!selectionInitialized && allRows.length > 0) {
      setSelectedPairs(allRows.slice(0, 5).map((r) => r.pairKey));
      setSelectionInitialized(true);
    }
  }, [allRows, selectionInitialized]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allRows;
    return allRows.filter(
      (r) =>
        r.source.toLowerCase().includes(q) ||
        r.target.toLowerCase().includes(q) ||
        (r.targetTag || "").toLowerCase().includes(q)
    );
  }, [allRows, search]);

  // Total costs series + summary deltas + biggest jumps
  const {
    totalChartData,
    latestTotal,
    prevDelta,
    prevDeltaPct,
    fullDelta,
    fullDeltaPct,
    topJumps,
  } = useMemo(() => {
    const rows: any[] = [["Date", "Total Cost"]];
    const totals: number[] = [];

    sortedDates.forEach((d) => {
      const scoped = getScopedRecordsForDate(d);
      const sum = Number(scoped.reduce((acc, r) => acc + r.value, 0).toFixed(2));
      totals.push(sum);
      rows.push([d, { v: sum, f: formatAmount(sum) }]);
    });

    const jumps: JumpSummary[] = [];
    for (let i = 1; i < sortedDates.length; i++) {
      const prevVal = totals[i - 1];
      const nextVal = totals[i];
      const delta = Number((nextVal - prevVal).toFixed(2));
      if (Math.abs(delta) >= 0.01) {
        jumps.push({
          fromDate: sortedDates[i - 1],
          toDate: sortedDates[i],
          delta,
          deltaPct: prevVal > 0 ? (delta / prevVal) * 100 : null,
        });
      }
    }
    jumps.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

    const latest = totals.length > 0 ? totals[totals.length - 1] : null;
    const prev = totals.length >= 2 ? totals[totals.length - 2] : null;
    const first = totals.length >= 2 ? totals[0] : null;

    const pDelta = latest != null && prev != null ? Number((latest - prev).toFixed(2)) : null;
    const pPct = pDelta != null && prev != null && prev > 0 ? (pDelta / prev) * 100 : null;
    const fDelta = latest != null && first != null ? Number((latest - first).toFixed(2)) : null;
    const fPct = fDelta != null && first != null && first > 0 ? (fDelta / first) * 100 : null;

    return {
      totalChartData: rows,
      latestTotal: latest,
      prevDelta: pDelta,
      prevDeltaPct: pPct,
      fullDelta: fDelta,
      fullDeltaPct: fPct,
      topJumps: jumps.slice(0, 5),
    };
  }, [sortedDates, getScopedRecordsForDate]);

  // Initialize diff dates to the largest jump (or latest two dates)
  useEffect(() => {
    if (!diffInitialized && sortedDates.length >= 2) {
      if (topJumps.length > 0) {
        setDiffFromDate(topJumps[0].fromDate);
        setDiffToDate(topJumps[0].toDate);
      } else {
        setDiffFromDate(sortedDates[sortedDates.length - 2]);
        setDiffToDate(sortedDates[sortedDates.length - 1]);
      }
      setDiffInitialized(true);
    }
  }, [diffInitialized, sortedDates, topJumps]);

  // Snapshot Diff between diffFromDate and diffToDate under current scope
  const diffSummary = useMemo(() => {
    if (!diffFromDate || !diffToDate) {
      return null;
    }

    const aggregateByPair = (dateKey: string) => {
      const map = new Map<
        string,
        { source: string; target: string; targetTag: string | null; value: number }
      >();
      getScopedRecordsForDate(dateKey).forEach((r) => {
        const existing = map.get(r.pairKey);
        if (existing) {
          existing.value += r.value;
          if (r.targetTag && !existing.targetTag) existing.targetTag = r.targetTag;
        } else {
          map.set(r.pairKey, {
            source: r.source,
            target: r.target,
            targetTag: r.targetTag,
            value: r.value,
          });
        }
      });
      return map;
    };

    const fromMap = aggregateByPair(diffFromDate);
    const toMap = aggregateByPair(diffToDate);
    const allKeys = new Set<string>([...Array.from(fromMap.keys()), ...Array.from(toMap.keys())]);

    const items: DiffItem[] = [];
    let fromTotal = 0;
    let toTotal = 0;
    let addedSum = 0;
    let increasedSum = 0;
    let decreasedSum = 0;
    let removedSum = 0;

    allKeys.forEach((key) => {
      const a = fromMap.get(key);
      const b = toMap.get(key);
      const fromValue = Number((a?.value ?? 0).toFixed(2));
      const toValue = Number((b?.value ?? 0).toFixed(2));
      fromTotal += fromValue;
      toTotal += toValue;

      const delta = Number((toValue - fromValue).toFixed(2));
      if (Math.abs(delta) < 0.01) return;

      let kind: DiffKind;
      if (fromValue === 0 && toValue > 0) {
        kind = "added";
        addedSum += delta;
      } else if (fromValue > 0 && toValue === 0) {
        kind = "removed";
        removedSum += delta;
      } else if (delta > 0) {
        kind = "increased";
        increasedSum += delta;
      } else {
        kind = "decreased";
        decreasedSum += delta;
      }

      items.push({
        pairKey: key,
        source: b?.source || a?.source || "",
        target: b?.target || a?.target || "",
        targetTag: b?.targetTag || a?.targetTag || null,
        fromValue,
        toValue,
        delta,
        deltaPct: fromValue > 0 ? (delta / fromValue) * 100 : null,
        kind,
      });
    });

    items.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    const maxAbsDelta = items.length > 0 ? Math.abs(items[0].delta) : 1;
    const netDelta = Number((toTotal - fromTotal).toFixed(2));
    const netDeltaPct = fromTotal > 0 ? (netDelta / fromTotal) * 100 : null;

    return {
      items,
      maxAbsDelta,
      fromTotal: Number(fromTotal.toFixed(2)),
      toTotal: Number(toTotal.toFixed(2)),
      addedSum: Number(addedSum.toFixed(2)),
      increasedSum: Number(increasedSum.toFixed(2)),
      decreasedSum: Number(decreasedSum.toFixed(2)),
      removedSum: Number(removedSum.toFixed(2)),
      netDelta,
      netDeltaPct,
    };
  }, [diffFromDate, diffToDate, getScopedRecordsForDate]);

  // All transfers inside the selected snapshot point (diffToDate) under current scope
  const snapshotContents = useMemo(() => {
    const activeDate = diffToDate || sortedDates[sortedDates.length - 1];
    if (!activeDate) return { date: "", items: [], total: 0 };

    const scoped = getScopedRecordsForDate(activeDate);
    const items = [...scoped].sort((a, b) => b.value - a.value);
    const total = Number(items.reduce((sum, r) => sum + r.value, 0).toFixed(2));
    return { date: activeDate, items, total };
  }, [diffToDate, sortedDates, getScopedRecordsForDate]);

  // Overview 3-series chart: Income vs Costs vs Savings
  const overviewChartData = useMemo(() => {
    if (sortedDates.length === 0) return [];
    const rows: any[] = [["Date", "Income", "Costs", "Savings"]];
    sortedDates.forEach((d) => {
      const dayRecords = recordsByDate[d] || [];
      const income = Number(
        dayRecords
          .filter((r) => r.sourceType?.toLowerCase() === "income")
          .reduce((s, r) => s + r.value, 0)
          .toFixed(2)
      );
      const costs = Number(
        dayRecords
          .filter((r) => r.targetType?.toLowerCase() === "cost")
          .reduce((s, r) => s + r.value, 0)
          .toFixed(2)
      );
      const savings = Number(
        dayRecords
          .filter((r) => r.targetType?.toLowerCase() === "savings")
          .reduce((s, r) => s + r.value, 0)
          .toFixed(2)
      );
      rows.push([
        d,
        { v: income, f: formatAmount(income) },
        { v: costs, f: formatAmount(costs) },
        { v: savings, f: formatAmount(savings) },
      ]);
    });
    return rows;
  }, [sortedDates, recordsByDate]);

  // By-Tag stacked chart data
  const byTagChartData = useMemo(() => {
    const tagTotals: Record<string, number> = {};
    const perDateTag: Record<string, Record<string, number>> = {};

    sortedDates.forEach((d) => {
      const scoped = getScopedRecordsForDate(d);
      perDateTag[d] = {};
      scoped.forEach((r) => {
        const tag = r.targetTag || "Untagged";
        perDateTag[d][tag] = (perDateTag[d][tag] || 0) + r.value;
        tagTotals[tag] = (tagTotals[tag] || 0) + r.value;
      });
    });

    const tags = Object.keys(tagTotals).sort((a, b) => tagTotals[b] - tagTotals[a]);
    if (tags.length === 0) return [];

    const rows: any[] = [["Date", ...tags]];
    sortedDates.forEach((d) => {
      const row: any[] = [d];
      tags.forEach((tag) => {
        const val = Number((perDateTag[d][tag] || 0).toFixed(2));
        row.push({ v: val, f: formatAmount(val) });
      });
      rows.push(row);
    });
    return rows;
  }, [sortedDates, getScopedRecordsForDate]);

  // Compare-transfers multi-line chart data
  const compareChartData = useMemo(() => {
    const activeRows = allRows.filter((r) => selectedPairs.includes(r.pairKey));
    if (activeRows.length === 0 || sortedDates.length === 0) return [];

    const headers = ["Date", ...activeRows.map((r) => `${r.source} → ${r.target}`)];
    const rows: any[] = [headers];

    sortedDates.forEach((d) => {
      const row: any[] = [d];
      activeRows.forEach((tr) => {
        const cell = tr.valuesByDate[d];
        if (cell != null) {
          const val = Number(cell.value.toFixed(2));
          row.push({ v: val, f: formatAmount(val) });
        } else {
          row.push(null);
        }
      });
      rows.push(row);
    });
    return rows;
  }, [allRows, selectedPairs, sortedDates]);

  const chartEvents = useMemo(
    () => [
      {
        eventName: "select" as const,
        callback: ({ chartWrapper }: any) => {
          const chart = chartWrapper?.getChart();
          if (!chart) return;
          const selection = chart.getSelection();
          if (!selection || selection.length === 0) return;
          const rowIdx = selection[0].row;
          if (rowIdx == null || sortedDates.length < 2) return;
          if (rowIdx > 0 && rowIdx < sortedDates.length) {
            setDiffFromDate(sortedDates[rowIdx - 1]);
            setDiffToDate(sortedDates[rowIdx]);
          } else if (rowIdx === 0) {
            setDiffFromDate(sortedDates[0]);
            setDiffToDate(sortedDates[0]);
            setInspectorTab("contents");
          }
        },
      },
    ],
    [sortedDates]
  );

  const togglePair = (pairKey: string) => {
    setSelectedPairs((prev) =>
      prev.includes(pairKey) ? prev.filter((k) => k !== pairKey) : [...prev, pairKey]
    );
  };

  const renderDeltaBadge = (delta: number | null, pct: number | null) => {
    if (delta == null) return <span className="pt-history-muted">—</span>;
    const cls =
      delta > 0
        ? "pt-history-delta--up"
        : delta < 0
        ? "pt-history-delta--down"
        : "pt-history-delta--flat";
    return <span className={`pt-history-delta ${cls}`}>{formatDelta(delta, pct)}</span>;
  };

  const renderKindBadge = (kind: DiffKind) => {
    const labelMap: Record<DiffKind, string> = {
      added: "NEW",
      increased: "UP",
      decreased: "DOWN",
      removed: "REMOVED",
    };
    return <span className={`pt-diff-kind pt-diff-kind--${kind}`}>{labelMap[kind]}</span>;
  };

  const singleDate = sortedDates.length <= 1;

  const baseChartOptions = {
    backgroundColor: "transparent",
    colors: CHART_COLORS,
    chartArea: { left: 72, right: 24, top: 24, bottom: 56, width: "85%", height: "72%" },
    legend: {
      position: "bottom" as const,
      textStyle: { color: "#4a4d68", fontSize: 12 },
    },
    hAxis: {
      textStyle: { color: "#525670", fontSize: 11.5 },
      gridlines: { color: "#f0f1f7" },
    },
    vAxis: {
      minValue: 0,
      textStyle: { color: "#525670", fontSize: 11.5 },
      gridlines: { color: "#eef0f6" },
    },
    tooltip: {
      textStyle: { fontSize: 12.5, color: "#1f2238" },
    },
  };

  return (
    <section className="pt-history-page" aria-label="Transfers History">
      {/* Page Header */}
      <div className="pt-history-header">
        <div className="pt-history-header__left">
          <h2 className="pt-history-header__title">Transfers History</h2>
          <span className="pt-history-badge">
            {sortedDates.length} {sortedDates.length === 1 ? "snapshot" : "snapshots"}
          </span>
        </div>

        <button
          type="button"
          className="pt-btn pt-btn--primary"
          onClick={generateSnapshot}
          disabled={snapshotting}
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
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
          {snapshotting ? "Generating..." : "Generate Snapshot"}
        </button>
      </div>

      {/* Classification hint if no accounts are marked as Cost yet */}
      {!loading && records.length > 0 && !hasCostType && (
        <div className="pt-history-hint">
          <span>
            Tip: Classify your accounts as <strong>Income</strong>, <strong>Proxy</strong>,{" "}
            <strong>Cost</strong>, or <strong>Savings</strong> to exclude proxy transfers and
            savings from cost charts.
          </span>
          <Link to="/AccountList">Classify Accounts →</Link>
        </div>
      )}

      {/* Cost Changes Chart Card */}
      <div className="pt-history-card">
        <div className="pt-history-card__header">
          <div>
            <h3 className="pt-history-card__title">Cost Changes Over Time</h3>
            <p className="pt-history-card__subtitle">
              Click any point on the chart to inspect what changed compared to the previous snapshot
            </p>
          </div>

          <div className="pt-history-controls">
            <div className="pt-history-segmented" role="tablist" aria-label="Chart mode">
              <button
                type="button"
                role="tab"
                aria-selected={chartMode === "overview"}
                className={`pt-history-seg-btn ${chartMode === "overview" ? "is-active" : ""}`}
                onClick={() => setChartMode("overview")}
              >
                Income vs Costs
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={chartMode === "total"}
                className={`pt-history-seg-btn ${chartMode === "total" ? "is-active" : ""}`}
                onClick={() => setChartMode("total")}
              >
                Total
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={chartMode === "byTag"}
                className={`pt-history-seg-btn ${chartMode === "byTag" ? "is-active" : ""}`}
                onClick={() => setChartMode("byTag")}
              >
                By Tag
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={chartMode === "compare"}
                className={`pt-history-seg-btn ${chartMode === "compare" ? "is-active" : ""}`}
                onClick={() => setChartMode("compare")}
              >
                Compare ({selectedPairs.length})
              </button>
            </div>

            {chartMode !== "compare" && chartMode !== "overview" && (
              <select
                className="pt-history-select"
                value={scopeMode}
                onChange={(e) => setScopeMode(e.target.value)}
                aria-label="Cost scope"
              >
                <optgroup label="By Account Type">
                  <option value="type:Cost">Costs (Target = Cost)</option>
                  <option value="type:Income">Incomes (Source = Income)</option>
                  <option value="type:Savings">Savings (Target = Savings)</option>
                  <option value="type:Proxy">Proxy (Target = Proxy)</option>
                </optgroup>
                <optgroup label="Automatic">
                  <option value="leaf">Final costs (Leaf auto)</option>
                  <option value="root">Root outflows (auto)</option>
                </optgroup>
                <optgroup label="By Source Account">
                  {sourceNames.map((src) => (
                    <option key={src} value={`source:${src}`}>
                      Source: {src}
                    </option>
                  ))}
                </optgroup>
              </select>
            )}
          </div>
        </div>

        {sortedDates.length > 0 && chartMode !== "compare" && chartMode !== "overview" && (
          <div className="pt-history-stats-bar">
            <span className="pt-history-stat">
              Latest ({sortedDates[sortedDates.length - 1]}):{" "}
              <strong>{latestTotal != null ? formatAmount(latestTotal) : "—"}</strong>
            </span>
            {prevDelta != null && (
              <span className="pt-history-stat">
                vs prev: {renderDeltaBadge(prevDelta, prevDeltaPct)}
              </span>
            )}
            {fullDelta != null && sortedDates.length > 2 && (
              <span className="pt-history-stat">
                vs {sortedDates[0]}: {renderDeltaBadge(fullDelta, fullDeltaPct)}
              </span>
            )}
          </div>
        )}

        <div className="pt-history-chart-body">
          {loading ? (
            <div className="pt-history-state">Loading history...</div>
          ) : sortedDates.length === 0 ? (
            <div className="pt-history-state">
              No history snapshots yet. Click <strong>Generate Snapshot</strong> to record today's
              costs.
            </div>
          ) : chartMode === "overview" ? (
            <Chart
              chartType={singleDate ? "ColumnChart" : "LineChart"}
              width="100%"
              height="350px"
              data={overviewChartData}
              chartEvents={chartEvents}
              options={{
                ...baseChartOptions,
                colors: ["#16a34a", "#dc2626", "#4B4894"],
                lineWidth: 3,
                pointSize: 5,
                curveType: "function",
              }}
            />
          ) : chartMode === "total" ? (
            <Chart
              chartType={singleDate ? "ColumnChart" : "AreaChart"}
              width="100%"
              height="340px"
              data={totalChartData}
              chartEvents={chartEvents}
              options={{
                ...baseChartOptions,
                legend: { position: "none" },
                areaOpacity: 0.16,
                lineWidth: 3,
                pointSize: 6,
                curveType: "function",
              }}
            />
          ) : chartMode === "byTag" ? (
            byTagChartData.length <= 1 ? (
              <div className="pt-history-state">No tagged cost data available for this scope.</div>
            ) : (
              <Chart
                chartType={singleDate ? "ColumnChart" : "AreaChart"}
                width="100%"
                height="360px"
                data={byTagChartData}
                chartEvents={chartEvents}
                options={{
                  ...baseChartOptions,
                  isStacked: true,
                  areaOpacity: 0.55,
                  lineWidth: 2,
                  pointSize: 4,
                }}
              />
            )
          ) : compareChartData.length <= 1 ? (
            <div className="pt-history-state">
              Select one or more transfers in the table below to compare their cost changes over
              time.
            </div>
          ) : (
            <Chart
              chartType={singleDate ? "ColumnChart" : "LineChart"}
              width="100%"
              height="360px"
              data={compareChartData}
              chartEvents={chartEvents}
              options={{
                ...baseChartOptions,
                lineWidth: 2.5,
                pointSize: 5,
                interpolateNulls: true,
              }}
            />
          )}
        </div>
      </div>

      {/* Snapshot Inspector: What Changed (Diff) + All Items in Selected Point */}
      {!loading && sortedDates.length >= 1 && (
        <div className="pt-history-card">
          <div className="pt-history-card__header">
            <div>
              <h3 className="pt-history-card__title">
                {inspectorTab === "diff"
                  ? "What Changed"
                  : `Snapshot Contents (${snapshotContents.date})`}
              </h3>
              <p className="pt-history-card__subtitle">
                {inspectorTab === "diff"
                  ? "Breakdown of added, removed, and changed transfers between two snapshots"
                  : "All transfers included in the selected chart point for the active scope"}
              </p>
            </div>

            <div className="pt-history-controls">
              <div className="pt-history-segmented" role="tablist" aria-label="Inspector view">
                <button
                  type="button"
                  role="tab"
                  aria-selected={inspectorTab === "diff"}
                  className={`pt-history-seg-btn ${inspectorTab === "diff" ? "is-active" : ""}`}
                  onClick={() => setInspectorTab("diff")}
                >
                  Changes ({diffSummary?.items.length ?? 0})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={inspectorTab === "contents"}
                  className={`pt-history-seg-btn ${inspectorTab === "contents" ? "is-active" : ""}`}
                  onClick={() => setInspectorTab("contents")}
                >
                  In {snapshotContents.date} ({snapshotContents.items.length})
                </button>
              </div>

              <div className="pt-diff-date-picker">
                {inspectorTab === "diff" && (
                  <>
                    <select
                      className="pt-history-select"
                      value={diffFromDate}
                      onChange={(e) => setDiffFromDate(e.target.value)}
                      aria-label="Compare from date"
                    >
                      {sortedDates.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <span className="pt-diff-date-arrow" aria-hidden="true">
                      →
                    </span>
                  </>
                )}
                <select
                  className="pt-history-select"
                  value={diffToDate || snapshotContents.date}
                  onChange={(e) => setDiffToDate(e.target.value)}
                  aria-label="Selected snapshot date"
                >
                  {sortedDates.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {topJumps.length > 0 && (
            <div className="pt-diff-jumps">
              <span className="pt-diff-jumps__label">Biggest jumps:</span>
              {topJumps.map((jump) => {
                const isActive =
                  diffFromDate === jump.fromDate && diffToDate === jump.toDate;
                const sign = jump.delta > 0 ? "+" : "";
                return (
                  <button
                    key={`${jump.fromDate}-${jump.toDate}`}
                    type="button"
                    className={`pt-diff-jump-pill ${isActive ? "is-active" : ""}`}
                    onClick={() => {
                      setDiffFromDate(jump.fromDate);
                      setDiffToDate(jump.toDate);
                    }}
                    title={`Compare ${jump.fromDate} → ${jump.toDate}`}
                  >
                    <span>{jump.toDate}</span>
                    <span
                      className={`pt-diff-jump-pill__val ${
                        jump.delta > 0
                          ? "pt-diff-jump-pill__val--up"
                          : "pt-diff-jump-pill__val--down"
                      }`}
                    >
                      {sign}
                      {formatAmount(jump.delta)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {inspectorTab === "contents" ? (
            <>
              <div className="pt-diff-bridge">
                <span className="pt-diff-bridge__chip">
                  Date: <strong>{snapshotContents.date}</strong>
                </span>
                <span className="pt-diff-bridge__chip">
                  Transfers: <strong>{snapshotContents.items.length}</strong>
                </span>
                <span className="pt-diff-bridge__chip">
                  Total: <strong>{formatAmount(snapshotContents.total)}</strong>
                </span>
              </div>

              {snapshotContents.items.length === 0 ? (
                <div className="pt-history-state">
                  No transfers recorded for {snapshotContents.date} in the selected scope.
                </div>
              ) : (
                <div className="pt-history-table-wrap">
                  <table className="pt-history-table">
                    <thead>
                      <tr>
                        <th>Transfer</th>
                        <th>Tag</th>
                        <th>Comment</th>
                        <th className="is-right">Value</th>
                        <th className="is-right" style={{ width: "84px" }}>
                          Share
                        </th>
                        <th className="pt-diff-bar-cell">Weight</th>
                      </tr>
                    </thead>
                    <tbody>
                      {snapshotContents.items.map((item) => {
                        const sharePct =
                          snapshotContents.total > 0
                            ? (item.value / snapshotContents.total) * 100
                            : 0;
                        return (
                          <tr key={`${item.id}-${item.pairKey}`}>
                            <td>
                              <span className="pt-history-pair">
                                <span className="pt-history-source">{item.source}</span>
                                <span className="pt-history-arrow">→</span>
                                <span className="pt-history-target">{item.target}</span>
                              </span>
                            </td>
                            <td>
                              {item.targetTag ? (
                                <span className="pt-history-tag">{item.targetTag}</span>
                              ) : (
                                <span className="pt-history-muted">—</span>
                              )}
                            </td>
                            <td>
                              {item.valueComment ? (
                                <span>{item.valueComment}</span>
                              ) : (
                                <span className="pt-history-muted">—</span>
                              )}
                            </td>
                            <td className="is-right">
                              <strong>{formatAmount(item.value)}</strong>
                            </td>
                            <td className="is-right">{sharePct.toFixed(1)}%</td>
                            <td className="pt-diff-bar-cell">
                              <div className="pt-diff-bar-track">
                                <div
                                  className="pt-diff-bar-fill pt-diff-bar-fill--share"
                                  style={{ width: `${Math.max(4, Math.round(sharePct))}%` }}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : diffSummary ? (
            <>
              <div className="pt-diff-bridge">
                <span className="pt-diff-bridge__chip">
                  {diffFromDate}: <strong>{formatAmount(diffSummary.fromTotal)}</strong>
                </span>
                {diffSummary.addedSum !== 0 && (
                  <span className="pt-diff-bridge__chip pt-diff-bridge__chip--new">
                    New: <strong>+{formatAmount(diffSummary.addedSum)}</strong>
                  </span>
                )}
                {diffSummary.increasedSum !== 0 && (
                  <span className="pt-diff-bridge__chip pt-diff-bridge__chip--up">
                    Increases: <strong>+{formatAmount(diffSummary.increasedSum)}</strong>
                  </span>
                )}
                {diffSummary.decreasedSum !== 0 && (
                  <span className="pt-diff-bridge__chip pt-diff-bridge__chip--down">
                    Decreases: <strong>{formatAmount(diffSummary.decreasedSum)}</strong>
                  </span>
                )}
                {diffSummary.removedSum !== 0 && (
                  <span className="pt-diff-bridge__chip pt-diff-bridge__chip--removed">
                    Removed: <strong>{formatAmount(diffSummary.removedSum)}</strong>
                  </span>
                )}
                <span className="pt-diff-bridge__chip">
                  {diffToDate}: <strong>{formatAmount(diffSummary.toTotal)}</strong>
                </span>
                {renderDeltaBadge(diffSummary.netDelta, diffSummary.netDeltaPct)}
              </div>

              {diffSummary.items.length === 0 ? (
                <div className="pt-history-state">
                  No changes between {diffFromDate} and {diffToDate} in the selected scope.
                </div>
              ) : (
                <div className="pt-history-table-wrap">
                  <table className="pt-history-table">
                    <thead>
                      <tr>
                        <th style={{ width: "92px" }}>Type</th>
                        <th>Transfer</th>
                        <th>Tag</th>
                        <th className="is-right">{diffFromDate}</th>
                        <th className="is-right">{diffToDate}</th>
                        <th className="is-right">Change (Δ)</th>
                        <th className="pt-diff-bar-cell">Impact</th>
                      </tr>
                    </thead>
                    <tbody>
                      {diffSummary.items.map((item) => {
                        const widthPct = Math.max(
                          6,
                          Math.round((Math.abs(item.delta) / diffSummary.maxAbsDelta) * 100)
                        );
                        return (
                          <tr key={item.pairKey}>
                            <td>{renderKindBadge(item.kind)}</td>
                            <td>
                              <span className="pt-history-pair">
                                <span className="pt-history-source">{item.source}</span>
                                <span className="pt-history-arrow">→</span>
                                <span className="pt-history-target">{item.target}</span>
                              </span>
                            </td>
                            <td>
                              {item.targetTag ? (
                                <span className="pt-history-tag">{item.targetTag}</span>
                              ) : (
                                <span className="pt-history-muted">—</span>
                              )}
                            </td>
                            <td className="is-right">
                              {item.fromValue > 0 ? (
                                formatAmount(item.fromValue)
                              ) : (
                                <span className="pt-history-muted">—</span>
                              )}
                            </td>
                            <td className="is-right">
                              {item.toValue > 0 ? (
                                formatAmount(item.toValue)
                              ) : (
                                <span className="pt-history-muted">—</span>
                              )}
                            </td>
                            <td className="is-right">
                              {renderDeltaBadge(item.delta, item.deltaPct)}
                            </td>
                            <td className="pt-diff-bar-cell">
                              <div className="pt-diff-bar-track">
                                <div
                                  className={`pt-diff-bar-fill ${
                                    item.delta > 0
                                      ? "pt-diff-bar-fill--up"
                                      : "pt-diff-bar-fill--down"
                                  }`}
                                  style={{ width: `${widthPct}%` }}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : null}
        </div>
      )}

      {/* History Matrix Table Card */}
      <div className="pt-history-card">
        <div className="pt-history-card__header">
          <div>
            <h3 className="pt-history-card__title">Snapshot Breakdown</h3>
            <p className="pt-history-card__subtitle">
              Check rows to compare them on the chart above
            </p>
          </div>

          <div className="pt-history-table-controls">
            <input
              type="text"
              className="pt-history-search"
              placeholder="Filter source, target, tag..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Filter transfer history"
            />
            <button
              type="button"
              className="pt-history-mini-btn"
              onClick={() => {
                setSelectedPairs(allRows.slice(0, 5).map((r) => r.pairKey));
                setChartMode("compare");
              }}
            >
              Top 5
            </button>
            <button
              type="button"
              className="pt-history-mini-btn"
              onClick={() => setSelectedPairs([])}
            >
              Clear
            </button>
          </div>
        </div>

        {loading ? (
          <div className="pt-history-state">Loading snapshots...</div>
        ) : filteredRows.length === 0 ? (
          <div className="pt-history-state">No matching transfer history entries.</div>
        ) : (
          <div className="pt-history-table-wrap">
            <table className="pt-history-table">
              <thead>
                <tr>
                  <th className="is-sticky-check" style={{ width: "36px" }} title="Compare on chart">
                    ★
                  </th>
                  <th className="is-sticky-transfer">Transfer</th>
                  <th>Tag</th>
                  {sortedDates.map((d) => (
                    <th key={d} className="is-right">
                      {d}
                    </th>
                  ))}
                  <th className="is-right">Change (Δ)</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => {
                  const isSelected = selectedPairs.includes(row.pairKey);
                  return (
                    <tr
                      key={row.pairKey}
                      className={isSelected ? "is-selected" : ""}
                    >
                      <td className="is-sticky-check">
                        <input
                          type="checkbox"
                          className="pt-transfer-checkbox"
                          checked={isSelected}
                          onChange={() => {
                            togglePair(row.pairKey);
                            setChartMode("compare");
                          }}
                          aria-label={`Compare ${row.source} to ${row.target}`}
                        />
                      </td>
                      <td className="is-sticky-transfer">
                        <span className="pt-history-pair">
                          <span className="pt-history-source">{row.source}</span>
                          <span className="pt-history-arrow">→</span>
                          <span className="pt-history-target">{row.target}</span>
                        </span>
                      </td>
                      <td>
                        {row.targetTag ? (
                          <span className="pt-history-tag">{row.targetTag}</span>
                        ) : (
                          <span className="pt-history-muted">—</span>
                        )}
                      </td>
                      {sortedDates.map((d) => {
                        const cell = row.valuesByDate[d];
                        return (
                          <td
                            key={d}
                            className="is-right"
                            title={cell?.comment || undefined}
                          >
                            {cell != null ? (
                              formatAmount(cell.value)
                            ) : (
                              <span className="pt-history-muted">—</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="is-right">{renderDeltaBadge(row.delta, row.deltaPct)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
