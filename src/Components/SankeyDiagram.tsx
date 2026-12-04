import React, { useMemo } from "react";
import { Chart } from "react-google-charts";
import TransferGroup from "../Objects/TransferGroup";
import "./SankeyDiagram.css";

interface SankeyDiagramProps {
  transferList: TransferGroup[];
  checkedMap?: Record<number, boolean>;
}

const SANKEY_COLORS = [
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

export const SankeyDiagram: React.FC<SankeyDiagramProps> = ({ transferList, checkedMap }) => {
  const { data, flowCount, accountCount, totalFlow, chartHeight } = useMemo(() => {
    const links: Record<string, number> = {};
    const sources = new Set<string>();
    const targets = new Set<string>();
    const allNodes = new Set<string>();

    transferList.forEach((group) => {
      group.group.forEach((transfer) => {
        if (
          checkedMap &&
          transfer.transferId != null &&
          checkedMap[transfer.transferId] === false
        ) {
          return;
        }
        const sourceName = transfer.source?.name || `Account ${transfer.sourceId}`;
        const targetName = transfer.target?.name || `Account ${transfer.targetId}`;

        if (!sourceName || !targetName || sourceName === targetName) return;

        const key = `${sourceName}|${targetName}`;
        links[key] = (links[key] || 0) + transfer.value;
      });
    });

    const rows: any[] = [["From", "To", "Value"]];
    let sum = 0;

    Object.entries(links).forEach(([key, rawValue]) => {
      const value = Number(rawValue.toFixed(2));
      if (value > 0) {
        const [from, to] = key.split("|");
        sources.add(from);
        targets.add(to);
        allNodes.add(from);
        allNodes.add(to);
        sum += value;
        rows.push([from, to, { v: value, f: formatAmount(value) }]);
      }
    });

    const flows = rows.length - 1;
    const maxSideNodes = Math.max(sources.size, targets.size, 1);
    const computedHeight = Math.min(720, Math.max(320, maxSideNodes * 46 + 80));

    return {
      data: rows,
      flowCount: flows,
      accountCount: allNodes.size,
      totalFlow: sum,
      chartHeight: computedHeight,
    };
  }, [transferList, checkedMap]);

  const options = useMemo(
    () => ({
      backgroundColor: "transparent",
      tooltip: {
        textStyle: {
          fontName: "'Segoe UI', 'Roboto', sans-serif",
          fontSize: 13,
          color: "#1f2238",
        },
      },
      sankey: {
        iterations: 128,
        link: {
          colorMode: "gradient",
          fillOpacity: 0.38,
        },
        node: {
          colors: SANKEY_COLORS,
          interactivity: true,
          width: 12,
          nodePadding: 24,
          labelPadding: 10,
          label: {
            fontName: "'Segoe UI', 'Roboto', sans-serif",
            fontSize: 13,
            color: "#1f2238",
            bold: false,
          },
        },
      },
    }),
    []
  );

  return (
    <section className="pt-sankey-section" aria-label="Transfers Flow">
      <div className="pt-sankey-card">
        <div className="pt-sankey-card__header">
          <div className="pt-sankey-card__title-group">
            <span className="pt-sankey-card__icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 6h6c3 0 3 12 6 12h6" />
                <path d="M3 18h6c3 0 3-12 6-12h6" />
              </svg>
            </span>
            <div>
              <h3 className="pt-sankey-card__title">Transfers Flow</h3>
              <p className="pt-sankey-card__subtitle">
                Flow of transfers across currently expanded levels
              </p>
            </div>
          </div>

          {flowCount > 0 && (
            <div className="pt-sankey-card__stats">
              <span className="pt-sankey-stat">
                Accounts: <strong>{accountCount}</strong>
              </span>
              <span className="pt-sankey-stat">
                Flows: <strong>{flowCount}</strong>
              </span>
              <span className="pt-sankey-stat">
                Total: <strong>{formatAmount(totalFlow)}</strong>
              </span>
            </div>
          )}
        </div>

        <div className="pt-sankey-card__body">
          {flowCount === 0 ? (
            <div className="pt-sankey-empty">No transfer data available for Sankey diagram.</div>
          ) : (
            <div className="pt-sankey-chart-wrap">
              <Chart
                chartType="Sankey"
                width="100%"
                height={`${chartHeight}px`}
                data={data}
                options={options}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
