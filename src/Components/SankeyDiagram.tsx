import React, { useMemo, useState } from "react";
import TransferGroup from "../Objects/TransferGroup";
import "./SankeyDiagram.css";

interface SankeyDiagramProps {
  transferList: TransferGroup[];
  checkedMap?: Record<number, boolean>;
}

interface SankeyLink {
  id: string;
  from: string;
  to: string;
  value: number;
}

interface LayoutNode {
  name: string;
  col: number;
  inSum: number;
  outSum: number;
  total: number;
  color: string;
  x: number;
  y: number;
  h: number;
  outCursor: number;
  inCursor: number;
}

interface LayoutRibbon {
  id: string;
  from: string;
  to: string;
  value: number;
  pctOfSource: number;
  fromColor: string;
  toColor: string;
  path: string;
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
  const [hoveredLinkId, setHoveredLinkId] = useState<string | null>(null);
  const [hoveredNodeName, setHoveredNodeName] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    title: string;
    value: string;
    sub?: string;
  } | null>(null);

  const layout = useMemo(() => {
    const linkTotals = new Map<string, number>();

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

        const key = `${sourceName}|||${targetName}`;
        linkTotals.set(key, (linkTotals.get(key) || 0) + transfer.value);
      });
    });

    const links: SankeyLink[] = [];
    const nodeMap = new Map<string, LayoutNode>();

    linkTotals.forEach((rawVal, key) => {
      const value = Number(rawVal.toFixed(2));
      if (value <= 0) return;
      const [from, to] = key.split("|||");
      links.push({ id: key, from, to, value });

      if (!nodeMap.has(from)) {
        nodeMap.set(from, {
          name: from,
          col: 0,
          inSum: 0,
          outSum: 0,
          total: 0,
          color: "",
          x: 0,
          y: 0,
          h: 0,
          outCursor: 0,
          inCursor: 0,
        });
      }
      if (!nodeMap.has(to)) {
        nodeMap.set(to, {
          name: to,
          col: 0,
          inSum: 0,
          outSum: 0,
          total: 0,
          color: "",
          x: 0,
          y: 0,
          h: 0,
          outCursor: 0,
          inCursor: 0,
        });
      }
      nodeMap.get(from)!.outSum += value;
      nodeMap.get(to)!.inSum += value;
    });

    if (links.length === 0) {
      return {
        nodes: [] as LayoutNode[],
        ribbons: [] as LayoutRibbon[],
        width: 960,
        height: 300,
        flowCount: 0,
        accountCount: 0,
        totalFlow: 0,
        maxCol: 0,
      };
    }

    // Assign each node to its left-aligned topological depth (prevents long skip-column overlaps)
    const maxPasses = nodeMap.size + 1;
    for (let pass = 0; pass < maxPasses; pass++) {
      let changed = false;
      links.forEach((l) => {
        const fromNode = nodeMap.get(l.from)!;
        const toNode = nodeMap.get(l.to)!;
        if (toNode.col <= fromNode.col) {
          toNode.col = Math.min(fromNode.col + 1, maxPasses);
          changed = true;
        }
      });
      if (!changed) break;
    }

    const maxCol = Math.max(...Array.from(nodeMap.values()).map((n) => n.col), 1);
    const cols: LayoutNode[][] = Array.from({ length: maxCol + 1 }, () => []);

    Array.from(nodeMap.values()).forEach((n) => {
      n.total = Math.max(n.inSum, n.outSum);
      cols[n.col].push(n);
    });

    // Sort Column 0 by descending total; subsequent columns by parent order then descending value
    // so outgoing ribbons never cross or overlap.
    cols[0].sort((a, b) => b.total - a.total);

    const parentOrder = new Map<string, number>();
    cols[0].forEach((n, i) => parentOrder.set(n.name, i));

    for (let c = 1; c <= maxCol; c++) {
      cols[c].sort((a, b) => {
        const aParents = links
          .filter((l) => l.to === a.name)
          .map((l) => parentOrder.get(l.from) ?? 999);
        const bParents = links
          .filter((l) => l.to === b.name)
          .map((l) => parentOrder.get(l.from) ?? 999);
        const aAvg = aParents.length
          ? aParents.reduce((s, v) => s + v, 0) / aParents.length
          : 999;
        const bAvg = bParents.length
          ? bParents.reduce((s, v) => s + v, 0) / bParents.length
          : 999;
        if (Math.abs(aAvg - bAvg) > 0.001) return aAvg - bAvg;
        return b.total - a.total;
      });
      cols[c].forEach((n, i) => parentOrder.set(n.name, i));
    }

    // Assign harmonious colors in column-major order
    let colorIdx = 0;
    cols.forEach((colNodes) => {
      colNodes.forEach((n) => {
        n.color = SANKEY_COLORS[colorIdx % SANKEY_COLORS.length];
        colorIdx += 1;
      });
    });

    // Geometry constants
    const width = 980;
    const nodeWidth = 14;
    const padLeft = 160;
    const padRight = 190;
    const padTop = 24;
    const padBottom = 24;
    const nodeGap = 18;
    const minNodeH = 14;

    const maxNodesInCol = Math.max(...cols.map((c) => c.length), 1);
    const height = Math.min(760, Math.max(320, maxNodesInCol * 46 + padTop + padBottom));
    const usableH = height - padTop - padBottom;

    // Compute a single global px-per-unit scale so every ribbon keeps uniform thickness
    let pxPerUnit = Infinity;
    cols.forEach((colNodes) => {
      if (colNodes.length === 0) return;
      const totalVal = colNodes.reduce((s, n) => s + n.total, 0);
      const availForBars = Math.max(40, usableH - nodeGap * (colNodes.length - 1));
      if (totalVal > 0) {
        pxPerUnit = Math.min(pxPerUnit, availForBars / totalVal);
      }
    });
    if (!Number.isFinite(pxPerUnit)) pxPerUnit = 1;

    const colSpacing =
      maxCol > 0 ? (width - padLeft - padRight - nodeWidth) / maxCol : 0;

    cols.forEach((colNodes, cIdx) => {
      const colX = padLeft + cIdx * colSpacing;
      const colHeights = colNodes.map((n) => Math.max(minNodeH, n.total * pxPerUnit));
      const totalColH =
        colHeights.reduce((s, h) => s + h, 0) + nodeGap * Math.max(0, colNodes.length - 1);

      // Center column vertically within usable height
      let y = padTop + Math.max(0, (usableH - totalColH) / 2);

      colNodes.forEach((n, i) => {
        n.x = colX;
        n.y = y;
        n.h = colHeights[i];
        n.outCursor = 0;
        n.inCursor = 0;
        y += n.h + nodeGap;
      });
    });

    // Order links by target vertical position so outgoing ribbons stack cleanly without crossing
    const orderedLinks = [...links].sort((a, b) => {
      const na = nodeMap.get(a.from)!;
      const nb = nodeMap.get(b.from)!;
      if (na.y !== nb.y) return na.y - nb.y;
      const ta = nodeMap.get(a.to)!;
      const tb = nodeMap.get(b.to)!;
      return ta.y - tb.y;
    });

    const ribbons: LayoutRibbon[] = orderedLinks.map((l) => {
      const src = nodeMap.get(l.from)!;
      const dst = nodeMap.get(l.to)!;

      const hSrc = src.total > 0 ? (l.value / src.total) * src.h : 2;
      const hDst = dst.total > 0 ? (l.value / dst.total) * dst.h : 2;

      const y0Top = src.y + src.outCursor;
      const y0Bot = y0Top + hSrc;
      src.outCursor += hSrc;

      const y1Top = dst.y + dst.inCursor;
      const y1Bot = y1Top + hDst;
      dst.inCursor += hDst;

      const x0 = src.x + nodeWidth;
      const x1 = dst.x;
      const cx = x0 + (x1 - x0) * 0.5;

      const path = [
        `M ${x0} ${y0Top}`,
        `C ${cx} ${y0Top}, ${cx} ${y1Top}, ${x1} ${y1Top}`,
        `L ${x1} ${y1Bot}`,
        `C ${cx} ${y1Bot}, ${cx} ${y0Bot}, ${x0} ${y0Bot}`,
        "Z",
      ].join(" ");

      return {
        id: l.id,
        from: l.from,
        to: l.to,
        value: l.value,
        pctOfSource: src.outSum > 0 ? (l.value / src.outSum) * 100 : 0,
        fromColor: src.color,
        toColor: dst.color,
        path,
      };
    });

    const totalFlow = links.reduce((s, l) => s + l.value, 0);

    return {
      nodes: Array.from(nodeMap.values()),
      ribbons,
      width,
      height,
      flowCount: links.length,
      accountCount: nodeMap.size,
      totalFlow,
      maxCol,
    };
  }, [transferList, checkedMap]);

  const handleMouseMove = (
    e: React.MouseEvent<SVGElement>,
    title: string,
    value: string,
    sub?: string
  ) => {
    const container = e.currentTarget.closest(".pt-sankey-chart-wrap");
    if (!container) return;
    const rect = container.getBoundingClientRect();
    setTooltip({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      title,
      value,
      sub,
    });
  };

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

          {layout.flowCount > 0 && (
            <div className="pt-sankey-card__stats">
              <span className="pt-sankey-stat">
                Accounts: <strong>{layout.accountCount}</strong>
              </span>
              <span className="pt-sankey-stat">
                Flows: <strong>{layout.flowCount}</strong>
              </span>
              <span className="pt-sankey-stat">
                Total: <strong>{formatAmount(layout.totalFlow)}</strong>
              </span>
            </div>
          )}
        </div>

        <div className="pt-sankey-card__body">
          {layout.flowCount === 0 ? (
            <div className="pt-sankey-empty">No transfer data available for Sankey diagram.</div>
          ) : (
            <div className="pt-sankey-chart-wrap">
              <svg
                viewBox={`0 0 ${layout.width} ${layout.height}`}
                className="pt-sankey-svg"
                role="img"
                aria-label="Transfers Sankey Flow Diagram"
              >
                <defs>
                  {layout.ribbons.map((r, idx) => (
                    <linearGradient
                      key={r.id}
                      id={`pt-sankey-grad-${idx}`}
                      x1="0%"
                      y1="0%"
                      x2="100%"
                      y2="0%"
                    >
                      <stop offset="0%" stopColor={r.fromColor} />
                      <stop offset="100%" stopColor={r.toColor} />
                    </linearGradient>
                  ))}
                </defs>

                {/* Ribbons */}
                <g>
                  {layout.ribbons.map((r, idx) => {
                    const isFocused =
                      hoveredLinkId === r.id ||
                      (hoveredNodeName != null &&
                        (r.from === hoveredNodeName || r.to === hoveredNodeName));
                    const isDimmed =
                      (hoveredLinkId != null || hoveredNodeName != null) && !isFocused;

                    return (
                      <path
                        key={r.id}
                        d={r.path}
                        fill={`url(#pt-sankey-grad-${idx})`}
                        className="pt-sankey-ribbon"
                        style={{
                          opacity: isFocused ? 0.72 : isDimmed ? 0.12 : 0.4,
                        }}
                        onMouseEnter={(e) => {
                          setHoveredLinkId(r.id);
                          handleMouseMove(
                            e,
                            `${r.from} → ${r.to}`,
                            formatAmount(r.value),
                            `${r.pctOfSource.toFixed(1)}% of ${r.from}`
                          );
                        }}
                        onMouseMove={(e) =>
                          handleMouseMove(
                            e,
                            `${r.from} → ${r.to}`,
                            formatAmount(r.value),
                            `${r.pctOfSource.toFixed(1)}% of ${r.from}`
                          )
                        }
                        onMouseLeave={() => {
                          setHoveredLinkId(null);
                          setTooltip(null);
                        }}
                      />
                    );
                  })}
                </g>

                {/* Nodes & Labels */}
                <g>
                  {layout.nodes.map((n) => {
                    const isLeftCol = n.col === 0;
                    const labelX = isLeftCol ? n.x - 10 : n.x + 14 + 10;
                    const anchor = isLeftCol ? "end" : "start";
                    const isHighlighted = hoveredNodeName === n.name;

                    return (
                      <g
                        key={n.name}
                        className="pt-sankey-node"
                        onMouseEnter={(e) => {
                          setHoveredNodeName(n.name);
                          handleMouseMove(e, n.name, formatAmount(n.total));
                        }}
                        onMouseMove={(e) =>
                          handleMouseMove(e, n.name, formatAmount(n.total))
                        }
                        onMouseLeave={() => {
                          setHoveredNodeName(null);
                          setTooltip(null);
                        }}
                      >
                        <rect
                          x={n.x}
                          y={n.y}
                          width={14}
                          height={n.h}
                          rx={3}
                          fill={n.color}
                          style={{
                            filter: isHighlighted ? "brightness(1.1)" : "none",
                          }}
                        />
                        <text
                          x={labelX}
                          y={n.y + n.h / 2 + 4}
                          textAnchor={anchor}
                          className="pt-sankey-label"
                        >
                          {n.name}
                        </text>
                      </g>
                    );
                  })}
                </g>
              </svg>

              {tooltip && (
                <div
                  className="pt-sankey-tooltip"
                  style={{
                    left: `${tooltip.x}px`,
                    top: `${tooltip.y}px`,
                  }}
                >
                  <div className="pt-sankey-tooltip__title">{tooltip.title}</div>
                  <div className="pt-sankey-tooltip__value">{tooltip.value}</div>
                  {tooltip.sub && (
                    <div className="pt-sankey-tooltip__sub">{tooltip.sub}</div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
