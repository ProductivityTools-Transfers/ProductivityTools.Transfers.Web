import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import * as api from "../../Services/apiService";
import { TransfersTable } from "../TransfersTable";
import Transfer from "../../Objects/Transfer";
import TransferGroup from "../../Objects/TransferGroup";
import { useAuth } from "../../Session/AuthContext";
import { SankeyDiagram } from "../SankeyDiagram";
import "./Home.css";

function TableLoader({ label, rows = 5 }: { label: string; rows?: number }) {
  return (
    <div className="pt-table-loader-card" role="status" aria-live="polite">
      <div className="pt-table-loader-card__header">
        <span className="pt-spinner" aria-hidden="true" />
        <span>{label}</span>
      </div>
      <div className="pt-table-loader-card__bar" aria-hidden="true" />
      <div className="pt-table-loader-card__rows" aria-hidden="true">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="pt-table-loader-row">
            <span className="pt-skeleton" />
            <span className="pt-skeleton" />
            <span className="pt-skeleton" />
            <span className="pt-skeleton" />
            <span className="pt-skeleton" />
            <span className="pt-skeleton" />
            <span className="pt-skeleton" />
            <span className="pt-skeleton" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function Home() {
  const navigate = useNavigate();
  const [transferList, setTransferList] = useState<TransferGroup[]>([]);
  const [checkedMap, setCheckedMap] = useState<Record<number, boolean>>({});
  const [isLoadingRoot, setIsLoadingRoot] = useState<boolean>(true);
  const [loadingChildId, setLoadingChildId] = useState<number | null>(null);
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate("/Login");
      return;
    }

    let cancelled = false;
    const fetchData = async () => {
      setIsLoadingRoot(true);
      try {
        const data2 = await api.getTransfers(null);
        if (!cancelled && data2 && data2.length > 0) {
          const tg = {} as TransferGroup;
          tg.sourceId = data2[0].sourceId;
          tg.group = data2;
          setTransferList([tg]);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingRoot(false);
        }
      }
    };

    fetchData();
    return () => {
      cancelled = true;
    };
  }, [user, loading, navigate]);

  const expandedSourceIds = useMemo(
    () => new Set<number | null>(transferList.map((g) => g.sourceId)),
    [transferList]
  );

  const collectDescendants = (
    list: TransferGroup[],
    sourceId: number | null,
    toRemove: Set<number | null>
  ) => {
    list.forEach((table) => {
      if (table.sourceId === sourceId) {
        table.group.forEach((transfer) => {
          if (transfer.targetId != null && !toRemove.has(transfer.targetId)) {
            toRemove.add(transfer.targetId);
            collectDescendants(list, transfer.targetId, toRemove);
          }
        });
      }
    });
  };

  const closeLevel = (sourceId: number | null) => {
    setTransferList((current) => {
      const toRemove = new Set<number | null>([sourceId]);
      collectDescendants(current, sourceId, toRemove);
      return current.filter((item) => !toRemove.has(item.sourceId));
    });
  };

  const clearChilds = (sourceId: number | null) => {
    setTransferList((current) => {
      const toRemove = new Set<number | null>();
      collectDescendants(current, sourceId, toRemove);
      return current.filter((item) => !toRemove.has(item.sourceId));
    });
  };

  const drillDown = async (targetId: number | null) => {
    if (targetId == null) return;
    if (expandedSourceIds.has(targetId)) {
      closeLevel(targetId);
      return;
    }
    setLoadingChildId(targetId);
    try {
      const data2 = await api.getTransfers(targetId);
      if (!data2 || data2.length === 0) return;
      const tg = {} as TransferGroup;
      tg.group = data2;
      tg.sourceId = targetId;
      setTransferList((current) => {
        if (current.some((item) => item.sourceId === targetId)) {
          return current;
        }
        return [...current, tg];
      });
    } finally {
      setLoadingChildId(null);
    }
  };

  const handleToggleCheckbox = (transferId: number | null) => {
    if (transferId == null) return;
    setCheckedMap((prev) => ({
      ...prev,
      [transferId]: !(prev[transferId] ?? true),
    }));
  };

  const handleToggleAll = (transfers: Transfer[] | undefined, nextState: boolean) => {
    if (!transfers) return;
    setCheckedMap((prev) => {
      const next = { ...prev };
      transfers.forEach((x) => {
        if (x.transferId != null) {
          next[x.transferId] = nextState;
        }
      });
      return next;
    });
  };

  const handleDeleted = (transferId: number) => {
    setTransferList((current) =>
      current
        .map((group) => ({
          ...group,
          group: group.group.filter((t) => t.transferId !== transferId),
        }))
        .filter((group, idx) => idx === 0 || group.group.length > 0)
    );
  };

  if (loading) {
    return (
      <div className="pt-home-page">
        <TableLoader label="Checking session..." rows={4} />
      </div>
    );
  }

  return (
    <div className="App">
      <div className="pt-home-page">
        <div className="pt-home-levels">
          {isLoadingRoot ? (
            <TableLoader label="Loading transfers..." rows={5} />
          ) : (
            transferList.map((x, idx) => (
              <TransfersTable
                key={x.sourceId ?? `root-${idx}`}
                levelIndex={idx}
                sourceId={x.sourceId}
                transferList={x.group}
                checkedMap={checkedMap}
                expandedSourceIds={expandedSourceIds}
                onToggleCheckbox={handleToggleCheckbox}
                onToggleAll={handleToggleAll}
                drillDown={drillDown}
                clearChilds={clearChilds}
                onCloseLevel={closeLevel}
                onDeleted={handleDeleted}
              />
            ))
          )}

          {loadingChildId != null && (
            <TableLoader label="Loading child transfers..." rows={3} />
          )}
        </div>
      </div>

      {!isLoadingRoot && (
        <SankeyDiagram transferList={transferList} checkedMap={checkedMap} />
      )}
    </div>
  );
}
