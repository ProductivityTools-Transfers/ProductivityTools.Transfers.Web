import React from "react";
import * as api from "../../Services/apiService";
import Transfer from "../../Objects/Transfer";
import { Link } from "react-router-dom";
import { confirmAlert } from "react-confirm-alert";
import "react-confirm-alert/src/react-confirm-alert.css";
import "./TransfersTable.css";

function formatAmount(value: number): string {
  return value.toLocaleString("pl-PL", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function TransfersTable({
  levelIndex,
  sourceId,
  transferList,
  checkedMap,
  expandedSourceIds,
  onToggleCheckbox,
  onToggleAll,
  drillDown,
  clearChilds,
  onCloseLevel,
  onDeleted,
}: {
  levelIndex: number;
  sourceId: number | null;
  transferList: Transfer[] | undefined;
  checkedMap: Record<number, boolean>;
  expandedSourceIds: Set<number | null>;
  onToggleCheckbox: (transferId: number | null) => void;
  onToggleAll: (transfers: Transfer[] | undefined, nextState: boolean) => void;
  drillDown: (arg: number | null) => void;
  clearChilds: (arg: number | null) => void;
  onCloseLevel?: (arg: number | null) => void;
  onDeleted?: (transferId: number) => void;
}) {
  const isChecked = (transfer: Transfer) => {
    if (transfer.transferId == null) return true;
    return checkedMap[transfer.transferId] ?? true;
  };

  const allChecked =
    transferList != null &&
    transferList.length > 0 &&
    transferList.every((x) => isChecked(x));

  const checkedSum = (transferList || [])
    .filter((x) => isChecked(x))
    .reduce((acc: number, obj: Transfer) => acc + obj.value, 0);

  const levelTitle =
    transferList && transferList.length > 0 && transferList[0].source?.name
      ? transferList[0].source.name
      : sourceId == null
      ? "Root Transfers"
      : `Account #${sourceId}`;

  const transferDelete = (transferId: number) => {
    confirmAlert({
      title: "Delete transfer",
      message: "Are you sure you want to delete this transfer?",
      buttons: [
        {
          label: "Yes",
          onClick: async () => {
            await api.transferDelete(transferId);
            if (onDeleted) {
              onDeleted(transferId);
            }
          },
        },
        {
          label: "No",
          onClick: () => {},
        },
      ],
    });
  };

  const getPillow = (transfer: Transfer) => {
    if (transfer.target !== undefined && transfer.target !== null && transfer.target.pillow !== undefined && transfer.target.pillow !== null) {
      return (
        <span className="pt-transfer-pillow" title="Pillow">
          ({transfer.target.pillow})
        </span>
      );
    }
    return null;
  };

  return (
    <div className="pt-level-card">
      <div className="pt-level-card__header">
        <div className="pt-level-card__header-left">
          <span className="pt-level-badge">Level {levelIndex + 1}</span>
          <span className="pt-level-title">{levelTitle}</span>
          <span className="pt-level-count">({transferList?.length ?? 0})</span>
        </div>

        <div className="pt-level-card__header-right">
          <span className="pt-level-sum">
            Selected: <strong>{formatAmount(checkedSum)}</strong>
          </span>

          {levelIndex > 0 && onCloseLevel ? (
            <button
              type="button"
              className="pt-level-clear-btn"
              onClick={() => onCloseLevel(sourceId)}
            >
              Close ✕
            </button>
          ) : (
            expandedSourceIds.size > 1 && (
              <button
                type="button"
                className="pt-level-clear-btn"
                onClick={() => clearChilds(sourceId)}
              >
                Clear childs
              </button>
            )
          )}
        </div>
      </div>

      <div className="pt-level-table-wrap">
        <table className="pw pt-transfers-table">
          <thead>
            <tr>
              <th style={{ width: "36px" }}>
                <input
                  type="checkbox"
                  className="pt-transfer-checkbox"
                  checked={allChecked}
                  onChange={() => onToggleAll(transferList, !allChecked)}
                  aria-label="Toggle all transfers in level"
                />
              </th>
              <th style={{ width: "58px" }}>ID</th>
              <th style={{ minWidth: "200px" }}>Source</th>
              <th style={{ minWidth: "240px" }}>Target</th>
              <th>TargetTag</th>
              <th className="is-right" style={{ width: "112px" }}>
                Value
              </th>
              <th className="is-center" style={{ width: "56px" }}>
                Day
              </th>
              <th style={{ width: "112px" }}>Action</th>
              <th className="is-center" style={{ width: "88px" }}>
                Children
              </th>
            </tr>
          </thead>
          <tbody>
            {transferList?.map((x) => {
              const checked = isChecked(x);
              const isExpanded = x.targetId != null && expandedSourceIds.has(x.targetId);
              const hasChildren = (x.childTransfers ?? 0) > 0;

              return (
                <tr key={x.transferId} className={checked ? "" : "is-unchecked"}>
                  <td>
                    <input
                      type="checkbox"
                      className="pt-transfer-checkbox"
                      checked={checked}
                      onChange={() => onToggleCheckbox(x.transferId)}
                      aria-label={`Select transfer ${x.transferId}`}
                    />
                  </td>
                  <td>
                    <span className="pt-transfer-id">#{x.transferId}</span>
                  </td>
                  <td className="pt-transfer-nowrap">
                    {x.source?.name}
                    {x.sourceId != null && (
                      <span className="pt-transfer-source-id">#{x.sourceId}</span>
                    )}
                  </td>
                  <td className="pt-transfer-nowrap">
                    <span className="pt-transfer-target">{x.target?.name}</span>
                    {getPillow(x)}
                  </td>
                  <td>
                    {x.targetTag ? (
                      <span className="pt-transfer-tag">{x.targetTag}</span>
                    ) : (
                      ""
                    )}
                  </td>
                  <td className="is-right">
                    <span className="pt-transfer-value">
                      {x.valueComment && (
                        <span className="pt-transfer-info" title={x.valueComment}>
                          i
                        </span>
                      )}
                      {formatAmount(x.value)}
                    </span>
                  </td>
                  <td className="is-center">{x.transferDay}</td>
                  <td>
                    <div className="pt-transfer-actions">
                      <Link
                        className="pt-transfer-btn pt-transfer-btn--edit"
                        to={{
                          pathname: "/TransferEdit",
                          search: "?transferId=" + x.transferId,
                        }}
                      >
                        Edit
                      </Link>
                      <button
                        type="button"
                        className="pt-transfer-btn pt-transfer-btn--delete"
                        onClick={() => transferDelete(x?.transferId ?? 0)}
                      >
                        Del
                      </button>
                    </div>
                  </td>
                  <td className="is-center">
                    {hasChildren ? (
                      <button
                        type="button"
                        className={`pt-transfer-children-btn ${isExpanded ? "is-expanded" : ""}`}
                        onClick={() => drillDown(x.targetId)}
                        title={isExpanded ? "Hide child transfers" : "Show child transfers"}
                      >
                        <span>{x.childTransfers}</span>
                        <span aria-hidden="true">{isExpanded ? "▾" : "▸"}</span>
                      </button>
                    ) : (
                      <span className="pt-transfer-children-zero">0</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={5}>Selected sum ({levelTitle})</td>
              <td className="is-right">{formatAmount(checkedSum)}</td>
              <td colSpan={3} />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
