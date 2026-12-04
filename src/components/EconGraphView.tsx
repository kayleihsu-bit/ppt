// Draws an economics diagram (from utils/econGraphs) as SVG.
import React from 'react';
import { econGeometry, curveLabelSpots, GRAPH, gx, gy, roleColor, toneFill, centroid, type EconGraph, type EconColors, type Pt } from '../utils/econGraphs';

export type { EconColors };
const { W, H, L, T, PW, PH } = GRAPH;

const path = (pts: Pt[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${gx(p[0]).toFixed(1)},${gy(p[1]).toFixed(1)}`).join(' ');

export const EconGraphView: React.FC<{ graph: EconGraph; colors: EconColors; className?: string }> = ({ graph, colors, className }) => {
  const g = econGeometry(graph);
  const spots = curveLabelSpots(g);
  const id = React.useId().replace(/:/g, '');
  const font = colors.font || 'Inter, system-ui, sans-serif';
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} style={{ width: '100%', height: '100%', fontFamily: font }} role="img" aria-label={`${graph.type} graph`}>
      <defs>
        <marker id={`ah${id}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill={colors.ink} />
        </marker>
      </defs>

      {/* shaded areas */}
      {g.areas.map((a, i) => {
        const c = centroid(a.pts);
        return (
          <g key={`a${i}`}>
            <path d={`${path(a.pts)} Z`} fill={toneFill(a.tone, colors)} fillOpacity={0.22} />
            <text x={gx(c[0])} y={gy(c[1]) + 4} textAnchor="middle" fontSize={13} fontWeight={700} fill={colors.ink}>
              {a.label}
            </text>
          </g>
        );
      })}

      {/* axes */}
      <path d={`M${L},${T - 6} L${L},${T + PH} L${L + PW + 6},${T + PH}`} fill="none" stroke={colors.ink} strokeWidth={2} />
      <text x={L + PW} y={T + PH + 40} textAnchor="end" fontSize={15} fill={colors.ink} fontWeight={600}>
        {g.xLabel}
      </text>
      <text transform={`translate(${L - 44},${T}) rotate(-90)`} textAnchor="end" fontSize={15} fill={colors.ink} fontWeight={600}>
        {g.yLabel}
      </text>

      {/* guides + ticks */}
      {g.points.map((p, i) => {
        const X = gx(p.at[0]),
          Y = gy(p.at[1]);
        return (
          <g key={`g${i}`}>
            {p.guides && (
              <path d={`M${L},${Y} L${X},${Y} L${X},${T + PH}`} fill="none" stroke={colors.muted} strokeWidth={1.3} strokeDasharray="5 5" />
            )}
            {p.xTick && (
              <text x={X} y={T + PH + 18} textAnchor="middle" fontSize={13} fill={colors.ink}>
                {p.xTick}
              </text>
            )}
            {p.yTick && (
              <text x={L - 8} y={Y + 4} textAnchor="end" fontSize={13} fill={colors.ink}>
                {p.yTick}
              </text>
            )}
          </g>
        );
      })}

      {/* curves */}
      {g.curves.map((c, i) => {
        const { x, y, right } = spots[i];
        const X = gx(x),
          Y = gy(y);
        const col = roleColor(c.role, colors);
        return (
          <g key={`c${i}`}>
            <path d={path(c.pts)} fill="none" stroke={col} strokeWidth={3.2} strokeDasharray={c.dashed ? '9 6' : undefined} strokeLinecap="round" strokeLinejoin="round" />
            <text x={X} y={Y + 5} textAnchor={right ? 'end' : 'start'} fontSize={14} fontWeight={700} fill={col}>
              {c.label}
            </text>
          </g>
        );
      })}

      {/* brackets (shortage / surplus) */}
      {g.brackets.map((b, i) => {
        const Y = gy(b.y);
        return (
          <g key={`b${i}`} stroke={colors.ink} strokeWidth={1.6}>
            <path d={`M${gx(b.x1)},${Y - 6} L${gx(b.x1)},${Y + 6} M${gx(b.x1)},${Y} L${gx(b.x2)},${Y} M${gx(b.x2)},${Y - 6} L${gx(b.x2)},${Y + 6}`} fill="none" />
            <text x={(gx(b.x1) + gx(b.x2)) / 2} y={Y + 20} textAnchor="middle" fontSize={14} fontWeight={700} fill="#DC2626" stroke="none">
              {b.label}
            </text>
          </g>
        );
      })}

      {/* shift arrows */}
      {g.arrows.map((a, i) => (
        <path key={`r${i}`} d={`M${gx(a.from[0])},${gy(a.from[1])} L${gx(a.to[0])},${gy(a.to[1])}`} stroke={colors.ink} strokeWidth={2} markerEnd={`url(#ah${id})`} />
      ))}

      {/* points */}
      {g.points.map((p, i) => (
        <g key={`p${i}`}>
          <circle cx={gx(p.at[0])} cy={gy(p.at[1])} r={5.5} fill={colors.ink} />
          {p.label && (
            <text x={gx(p.at[0]) + (p.labelLeft ? -9 : 9)} y={gy(p.at[1]) - 9} textAnchor={p.labelLeft ? 'end' : 'start'} fontSize={13} fontWeight={700} fill={colors.ink}>
              {p.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
};

/** Text notes that go under the graph (kept off the plot so nothing overlaps). */
export const econNotes = (graph: EconGraph) => econGeometry(graph).notes.map((n) => n.text);
