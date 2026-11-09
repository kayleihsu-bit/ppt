import React from 'react';
import { SlideChart as ChartData, ThemeConfig } from '../types/presentation';
import { getResolved, chartColors, rgba } from '../data/themes';

/** Real chart (bar / line / pie / donut) drawn from the slide's data, in the theme's colours. */
export const SlideChart: React.FC<{ chart: ChartData; theme: ThemeConfig; large?: boolean }> = ({ chart, theme, large = false }) => {
  const t = getResolved(theme);
  const n = Math.min(chart.labels.length, chart.values.length);
  const labels = chart.labels.slice(0, n);
  const values = chart.values.slice(0, n);
  const colors = chartColors(t.accent, t.textColor, t.bg, n);
  const fmt = (v: number) => {
    const abs = Math.abs(v);
    const s = abs >= 1e9 ? `${+(v / 1e9).toFixed(1)}B` : abs >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : abs >= 1e4 ? `${+(v / 1e3).toFixed(1)}K` : `${+v.toFixed(1)}`;
    const unit = chart.unit || '';
    return unit === '%' ? `${s}%` : unit.startsWith('$') ? `$${s}${unit.slice(1) ? ` ${unit.slice(1).trim()}` : ''}` : s;
  };

  const W = 400;
  const H = 210;
  const pad = { l: 12, r: 12, t: 22, b: 34 };
  const max = Math.max(...values, 0) || 1;
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - (v - min) / span);
  const step = (W - pad.l - pad.r) / n;

  let body: React.ReactNode;
  if (chart.type === 'pie' || chart.type === 'donut') {
    const total = values.reduce((a, b) => a + Math.max(0, b), 0) || 1;
    const cx = 105,
      cy = H / 2,
      r = 82,
      inner = chart.type === 'donut' ? 48 : 0;
    let angle = -Math.PI / 2;
    const arcs = values.map((v, i) => {
      const a0 = angle;
      const a1 = angle + (Math.max(0, v) / total) * Math.PI * 2;
      angle = a1;
      const large = a1 - a0 > Math.PI ? 1 : 0;
      const p = (a: number, rr: number) => `${cx + rr * Math.cos(a)} ${cy + rr * Math.sin(a)}`;
      const d =
        n === 1 || a1 - a0 >= Math.PI * 2 - 1e-6
          ? `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`
          : inner
            ? `M ${p(a0, r)} A ${r} ${r} 0 ${large} 1 ${p(a1, r)} L ${p(a1, inner)} A ${inner} ${inner} 0 ${large} 0 ${p(a0, inner)} Z`
            : `M ${cx} ${cy} L ${p(a0, r)} A ${r} ${r} 0 ${large} 1 ${p(a1, r)} Z`;
      return <path key={i} d={d} fill={colors[i]} stroke={t.bg} strokeWidth={2} />;
    });
    body = (
      <>
        {arcs}
        {inner > 0 && (
          <text x={cx} y={cy + 5} textAnchor="middle" fontSize={15} fontWeight={700} fill={t.textColor}>
            {fmt(total)}
          </text>
        )}
        {labels.map((l, i) => (
          <g key={i} transform={`translate(215, ${28 + i * (150 / Math.max(n, 4))})`}>
            <rect width={11} height={11} rx={2} fill={colors[i]} />
            <text x={17} y={10} fontSize={11} fill={t.textColor}>
              {l.length > 20 ? `${l.slice(0, 19)}…` : l}
              <tspan fill={t.muted}> {fmt(values[i])}</tspan>
            </text>
          </g>
        ))}
      </>
    );
  } else if (chart.type === 'line') {
    const pts = values.map((v, i) => [pad.l + step * i + step / 2, y(v)] as const);
    const path = pts.map(([x, yy], i) => `${i ? 'L' : 'M'} ${x} ${yy}`).join(' ');
    const area = `${path} L ${pts[pts.length - 1][0]} ${y(min)} L ${pts[0][0]} ${y(min)} Z`;
    body = (
      <>
        <path d={area} fill={rgba(t.accent, 0.15)} />
        <path d={path} fill="none" stroke={t.accent} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
        {pts.map(([x, yy], i) => (
          <g key={i}>
            <circle cx={x} cy={yy} r={4.5} fill={t.bg} stroke={t.accent} strokeWidth={2.5} />
            <text x={x} y={yy - 10} textAnchor="middle" fontSize={10.5} fontWeight={600} fill={t.textColor}>
              {fmt(values[i])}
            </text>
            <text x={x} y={H - 14} textAnchor="middle" fontSize={10} fill={t.muted}>
              {labels[i].length > 12 ? `${labels[i].slice(0, 11)}…` : labels[i]}
            </text>
          </g>
        ))}
      </>
    );
  } else {
    const bw = Math.min(46, step * 0.62);
    body = (
      <>
        <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke={rgba(t.textColor, 0.25)} />
        {values.map((v, i) => {
          const x = pad.l + step * i + (step - bw) / 2;
          const top = Math.min(y(v), y(0));
          const h = Math.max(2, Math.abs(y(v) - y(0)));
          return (
            <g key={i}>
              <rect x={x} y={top} width={bw} height={h} rx={4} fill={i === values.indexOf(max) ? t.accent : colors[1]} />
              <text x={x + bw / 2} y={top - 6} textAnchor="middle" fontSize={10.5} fontWeight={600} fill={t.textColor}>
                {fmt(v)}
              </text>
              <text x={x + bw / 2} y={H - 14} textAnchor="middle" fontSize={10} fill={t.muted}>
                {labels[i].length > 12 ? `${labels[i].slice(0, 11)}…` : labels[i]}
              </text>
            </g>
          );
        })}
      </>
    );
  }

  return (
    <div className="vd-keep w-full h-full flex flex-col rounded-2xl p-3" style={{ background: t.surface, color: t.textColor, border: `1px solid ${t.cardBorder}` }}>
      <div className={`font-semibold leading-tight ${large ? 'text-base' : 'text-xs'}`} style={{ fontFamily: t.headingFont }}>
        {chart.title}
        {chart.unit && chart.unit !== '%' && !chart.unit.startsWith('$') ? <span style={{ color: t.muted, fontWeight: 400 }}> ({chart.unit})</span> : null}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full flex-1 min-h-0" preserveAspectRatio="xMidYMid meet" style={{ fontFamily: t.bodyFont }}>
        {body}
      </svg>
      {(chart.source || chart.illustrative) && (
        <div className="text-[9px] leading-tight truncate" style={{ color: t.muted }}>
          {chart.illustrative ? 'Illustrative estimate' : 'Source'}
          {chart.source ? `: ${chart.source}` : ''}
        </div>
      )}
    </div>
  );
};

/** Small Iconify icon in the theme accent colour. */
export const BulletIcon: React.FC<{ icon?: string; color: string; size?: number; className?: string }> = ({ icon, color, size = 18, className = '' }) => {
  if (!icon || !icon.includes(':')) return null;
  const [prefix, name] = icon.split(':');
  return (
    <img
      src={`https://api.iconify.design/${prefix}/${name}.svg?color=${encodeURIComponent(color)}`}
      alt=""
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
      loading="lazy"
    />
  );
};
