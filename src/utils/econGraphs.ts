// Economics diagrams (supply & demand, cost curves, market structures…) as plain geometry.
// The same geometry is drawn as SVG in the app and as editable shapes in the PowerPoint export.
// Coordinates: x and y run 0–100, origin bottom-left (like a textbook graph).

export type EconGraphType =
  | 'supply-demand'
  | 'surplus'
  | 'demand-shift'
  | 'supply-shift'
  | 'price-ceiling'
  | 'price-floor'
  | 'tax'
  | 'elasticity'
  | 'cost-curves'
  | 'perfect-competition'
  | 'monopoly'
  | 'externality'
  | 'ppf';

export interface EconGraph {
  type: EconGraphType;
  /** For shift graphs: which way the curve moves */
  shift?: 'increase' | 'decrease';
  /** What's being traded, e.g. "Big Macs" — used for the axis labels */
  item?: string;
  xLabel?: string;
  yLabel?: string;
  /** One line under the graph explaining what it shows */
  caption?: string;
}

export const ECON_GRAPH_TYPES: { id: EconGraphType; label: string; hint: string }[] = [
  { id: 'supply-demand', label: 'Supply & demand', hint: 'Market equilibrium' },
  { id: 'surplus', label: 'Consumer & producer surplus', hint: 'Welfare at equilibrium' },
  { id: 'demand-shift', label: 'Demand shift', hint: 'Demand increases or decreases' },
  { id: 'supply-shift', label: 'Supply shift', hint: 'Supply increases or decreases' },
  { id: 'price-ceiling', label: 'Price ceiling', hint: 'Shortage' },
  { id: 'price-floor', label: 'Price floor', hint: 'Surplus (e.g. minimum wage)' },
  { id: 'tax', label: 'Tax', hint: 'Tax wedge, revenue, deadweight loss' },
  { id: 'elasticity', label: 'Elastic vs inelastic demand', hint: 'Price elasticity' },
  { id: 'cost-curves', label: 'Cost curves', hint: 'MC, ATC, AVC (short run)' },
  { id: 'perfect-competition', label: 'Perfect competition (firm)', hint: 'P = MR = MC, profit' },
  { id: 'monopoly', label: 'Monopoly', hint: 'MR = MC, profit, deadweight loss' },
  { id: 'externality', label: 'Negative externality', hint: 'MSC vs MPC, deadweight loss' },
  { id: 'ppf', label: 'Production possibilities', hint: 'Efficient, inefficient, unattainable' },
];

export type Pt = [number, number];
export type Role = 'demand' | 'supply' | 'cost' | 'alt' | 'line';

export interface Geometry {
  curves: { pts: Pt[]; label: string; role: Role; dashed?: boolean; labelAt?: 'end' | 'start' }[];
  areas: { pts: Pt[]; label: string; tone: 'gain' | 'loss' | 'neutral' | 'alt' }[];
  points: { at: Pt; label?: string; xTick?: string; yTick?: string; guides?: boolean; labelLeft?: boolean }[];
  arrows: { from: Pt; to: Pt }[];
  brackets: { x1: number; x2: number; y: number; label: string }[];
  notes: { at: Pt; text: string }[];
  xLabel: string;
  yLabel: string;
}

// ---- helpers: straight lines y = a + b·x
type Line = { a: number; b: number };
const L = (a: number, b: number): Line => ({ a, b });
const at = (l: Line, x: number) => l.a + l.b * x;
const meet = (l1: Line, l2: Line): Pt => {
  const x = (l2.a - l1.a) / (l1.b - l2.b);
  return [x, at(l1, x)];
};
/** Points of a line, clipped to the 0–100 box. */
function seg(l: Line, x0 = 0, x1 = 100): Pt[] {
  const pts: Pt[] = [];
  for (const x of [x0, x1]) pts.push([x, at(l, x)]);
  // clip ends that leave the box
  const clip = (p: Pt, q: Pt): Pt => {
    let [x, y] = p;
    if (y > 98) x = (98 - l.a) / l.b;
    if (y < 2) x = (2 - l.a) / l.b;
    x = Math.min(100, Math.max(0, x));
    return [x, at(l, x)];
  };
  return [clip(pts[0], pts[1]), clip(pts[1], pts[0])];
}
function sample(f: (x: number) => number, x0: number, x1: number, n = 40): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const y = f(x);
    if (y >= 0 && y <= 100) out.push([x, y]);
  }
  return out;
}
/** Solve f(x) = 0 on [lo, hi] by bisection (f must change sign). */
function solve(f: (x: number) => number, lo: number, hi: number): number {
  let a = lo,
    b = hi;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (Math.sign(f(m)) === Math.sign(f(a))) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

// Standard market: D: P = 90 − 0.8Q, S: P = 10 + 0.8Q → equilibrium (50, 50)
const D = L(90, -0.8);
const S = L(10, 0.8);

// Short-run cost curves from TC = F + aq − bq² + cq³ (q in tens of units), scaled into the box
const F = 12,
  A = 10,
  B = 2.4,
  C = 0.2;
const sy = (v: number) => 5 + 5.5 * v;
const avc = (x: number) => sy(A - B * (x / 10) + C * (x / 10) ** 2);
const atc = (x: number) => avc(x) + 5.5 * (F / (x / 10));
const mc = (x: number) => sy(A - 2 * B * (x / 10) + 3 * C * (x / 10) ** 2);

export function econGeometry(g: EconGraph): Geometry {
  const item = (g.item || '').trim();
  const out: Geometry = {
    curves: [],
    areas: [],
    points: [],
    arrows: [],
    brackets: [],
    notes: [],
    xLabel: g.xLabel || (item ? `Quantity of ${item}` : 'Quantity'),
    yLabel: g.yLabel || (item ? `Price of ${item}` : 'Price'),
  };
  const up = g.shift !== 'decrease';
  const E = (p: Pt, label: string, xt: string, yt: string) => out.points.push({ at: p, label, xTick: xt, yTick: yt, guides: true });

  switch (g.type) {
    case 'supply-demand':
    case 'surplus': {
      out.curves.push({ pts: seg(D), label: 'D', role: 'demand' }, { pts: seg(S), label: 'S', role: 'supply' });
      const e = meet(D, S);
      if (g.type === 'surplus') {
        out.areas.push({ pts: [[0, e[1]], [0, at(D, 0)], e], label: 'Consumer surplus', tone: 'gain' });
        out.areas.push({ pts: [[0, at(S, 0)], [0, e[1]], e], label: 'Producer surplus', tone: 'alt' });
      }
      E(e, 'E', 'Q*', 'P*');
      break;
    }
    case 'demand-shift': {
      const D2 = L(D.a + (up ? 16 : -16), D.b);
      out.curves.push({ pts: seg(S), label: 'S', role: 'supply' }, { pts: seg(D), label: 'D₁', role: 'demand' }, { pts: seg(D2), label: 'D₂', role: 'demand', dashed: true });
      const e1 = meet(D, S),
        e2 = meet(D2, S);
      E(e1, 'E₁', 'Q₁', 'P₁');
      E(e2, 'E₂', 'Q₂', 'P₂');
      out.arrows.push({ from: [22, at(D, 22)], to: [up ? 42 : 2, at(D, 22)] });
      out.notes.push({ at: [up ? 70 : 8, 92], text: up ? 'Demand increases → P and Q rise' : 'Demand decreases → P and Q fall' });
      break;
    }
    case 'supply-shift': {
      const S2 = L(S.a + (up ? -16 : 16), S.b);
      out.curves.push({ pts: seg(D), label: 'D', role: 'demand' }, { pts: seg(S), label: 'S₁', role: 'supply' }, { pts: seg(S2), label: 'S₂', role: 'supply', dashed: true });
      const e1 = meet(D, S),
        e2 = meet(D, S2);
      E(e1, 'E₁', 'Q₁', 'P₁');
      E(e2, 'E₂', 'Q₂', 'P₂');
      out.arrows.push({ from: [78, at(S, 78)], to: [up ? 98 : 58, at(S, 78)] });
      out.notes.push({ at: [8, 92], text: up ? 'Supply increases → P falls, Q rises' : 'Supply decreases → P rises, Q falls' });
      break;
    }
    case 'price-ceiling':
    case 'price-floor': {
      const ceil = g.type === 'price-ceiling';
      const p = ceil ? 35 : 65;
      out.curves.push({ pts: seg(D), label: 'D', role: 'demand' }, { pts: seg(S), label: 'S', role: 'supply' });
      out.curves.push({ pts: [[0, p], [100, p]], label: ceil ? 'Price ceiling' : 'Price floor', role: 'line' });
      const qd = (p - D.a) / D.b,
        qs = (p - S.a) / S.b;
      out.points.push({ at: meet(D, S), label: 'E' });
      out.points.push({ at: [Math.min(qd, qs), p], xTick: ceil ? 'Qs' : 'Qd', guides: true });
      out.points.push({ at: [Math.max(qd, qs), p], xTick: ceil ? 'Qd' : 'Qs', guides: true });
      out.brackets.push({ x1: Math.min(qd, qs), x2: Math.max(qd, qs), y: ceil ? p - 8 : p + 8, label: ceil ? 'Shortage' : 'Surplus' });
      break;
    }
    case 'tax': {
      const St = L(S.a + 16, S.b);
      out.curves.push({ pts: seg(D), label: 'D', role: 'demand' }, { pts: seg(S), label: 'S', role: 'supply' }, { pts: seg(St), label: 'S + tax', role: 'supply', dashed: true });
      const e = meet(D, S),
        et = meet(D, St);
      const ps = at(S, et[0]);
      out.areas.push({ pts: [[0, ps], [0, et[1]], et, [et[0], ps]], label: 'Tax revenue', tone: 'neutral' });
      out.areas.push({ pts: [[et[0], et[1]], [et[0], ps], e], label: 'DWL', tone: 'loss' });
      out.points.push({ at: e, label: 'E', xTick: 'Q*', guides: false });
      E(et, '', 'Qt', 'Pb');
      out.points.push({ at: [et[0], ps], yTick: 'Ps', guides: true });
      out.notes.push({ at: [62, 92], text: 'Buyers pay Pb, sellers get Ps' });
      break;
    }
    case 'elasticity': {
      const el = L(50 + 0.35 * 50, -0.35),
        inel = L(50 + 2.5 * 50, -2.5);
      out.curves.push({ pts: seg(el, 0, 100), label: 'Elastic D', role: 'demand' }, { pts: seg(inel, 0, 100), label: 'Inelastic D', role: 'alt' });
      out.points.push({ at: [50, 50], label: 'A', guides: true, xTick: 'Q₁', yTick: 'P₁' });
      out.notes.push({ at: [56, 92], text: 'Same price rise: elastic Q falls a lot, inelastic Q barely moves' });
      break;
    }
    case 'cost-curves':
    case 'perfect-competition': {
      out.curves.push({ pts: sample(mc, 12, 94), label: 'MC', role: 'cost' });
      out.curves.push({ pts: sample(atc, 18, 96), label: 'ATC', role: 'supply' });
      out.curves.push({ pts: sample(avc, 10, 96), label: 'AVC', role: 'alt' });
      out.xLabel = g.xLabel || (item ? `Output of ${item}` : 'Output (Q)');
      out.yLabel = g.yLabel || 'Cost / Price ($)';
      if (g.type === 'cost-curves') {
        const qAtc = solve((x) => mc(x) - atc(x), 40, 95);
        const qAvc = solve((x) => mc(x) - avc(x), 30, 95);
        out.points.push({ at: [qAtc, atc(qAtc)], label: 'min ATC' }, { at: [qAvc, avc(qAvc)], label: 'min AVC' });
        out.notes.push({ at: [8, 94], text: 'MC cuts AVC and ATC at their lowest points' });
      } else {
        const p = 43.5;
        const q = solve((x) => mc(x) - p, 45, 98);
        out.curves.push({ pts: [[0, p], [100, p]], label: 'P = MR = D', role: 'demand' });
        out.areas.push({ pts: [[0, atc(q)], [0, p], [q, p], [q, atc(q)]], label: 'Profit', tone: 'gain' });
        E([q, p], '', 'Q*', 'P');
        out.points.push({ at: [q, atc(q)], yTick: 'ATC', guides: true });
        out.notes.push({ at: [8, 94], text: 'Firm produces where P = MC' });
      }
      break;
    }
    case 'monopoly': {
      const Dm = L(90, -0.8),
        MR = L(90, -1.6),
        MC = L(-10, 0.9);
      const atcM = (x: number) => 35 + 0.02 * (x - 50) ** 2;
      const [q] = meet(MR, MC);
      const p = at(Dm, q);
      out.curves.push({ pts: seg(Dm), label: 'D', role: 'demand' }, { pts: seg(MR, 0, 56), label: 'MR', role: 'alt' }, { pts: seg(MC, 14, 100), label: 'MC', role: 'cost' });
      out.curves.push({ pts: sample(atcM, 6, 94), label: 'ATC', role: 'supply' });
      out.areas.push({ pts: [[0, atcM(q)], [0, p], [q, p], [q, atcM(q)]], label: 'Profit', tone: 'gain' });
      const comp = meet(Dm, MC);
      out.areas.push({ pts: [[q, p], [q, at(MC, q)], comp], label: 'DWL', tone: 'loss' });
      E([q, p], 'M', 'Qm', 'Pm');
      out.points.push({ at: [q, at(MC, q)], label: 'MR = MC', labelLeft: true });
      out.notes.push({ at: [56, 94], text: 'Monopoly: less output, higher price than competition' });
      break;
    }
    case 'externality': {
      const MSC = L(S.a + 16, S.b);
      out.curves.push({ pts: seg(D), label: 'D = MSB', role: 'demand' }, { pts: seg(S), label: 'S = MPC', role: 'supply' }, { pts: seg(MSC), label: 'MSC', role: 'cost', dashed: true });
      const m = meet(D, S),
        o = meet(D, MSC);
      out.areas.push({ pts: [o, m, [m[0], at(MSC, m[0])]], label: 'DWL', tone: 'loss' });
      E(m, 'Market', 'Qm', 'Pm');
      out.points.push({ at: o, label: 'Efficient', xTick: 'Q*', yTick: 'P*', guides: true, labelLeft: true });
      out.notes.push({ at: [8, 94], text: 'The market overproduces: Qm > Q*' });
      break;
    }
    case 'ppf': {
      const pts: Pt[] = [];
      for (let i = 0; i <= 40; i++) {
        const t = (Math.PI / 2) * (i / 40);
        pts.push([85 * Math.cos(t), 85 * Math.sin(t)]);
      }
      out.curves.push({ pts, label: 'PPF', role: 'demand' });
      out.points.push({ at: [85 * Math.cos(0.8), 85 * Math.sin(0.8)], label: 'A (efficient)' });
      out.points.push({ at: [35, 30], label: 'B (inefficient)' });
      out.points.push({ at: [78, 72], label: 'C (unattainable)' });
      out.xLabel = g.xLabel || (item ? item : 'Good X');
      out.yLabel = g.yLabel || 'Good Y';
      break;
    }
  }
  return out;
}

/** Where each curve's label goes (in 0–100 units), nudged apart so labels never sit on top of each other. */
export function curveLabelSpots(g: Geometry): { x: number; y: number; right: boolean }[] {
  const spots = g.curves.map((c) => {
    const [x, y] = c.pts[c.pts.length - 1];
    const right = x > 88;
    return { x: right ? x - 1 : x + 1.5, y: right ? y + 3 : y, right };
  });
  const order = spots.map((_, i) => i).sort((a, b) => spots[b].y - spots[a].y);
  for (let k = 1; k < order.length; k++) {
    for (let j = 0; j < k; j++) {
      const a = spots[order[j]],
        b = spots[order[k]];
      if (Math.abs(a.x - b.x) < 14 && Math.abs(a.y - b.y) < 5.5) b.y = a.y - 5.5;
    }
  }
  return spots;
}

export const isEconGraphType = (t: any): t is EconGraphType => ECON_GRAPH_TYPES.some((x) => x.id === t);

/** Clean up a graph the AI wrote (or return null if it isn't one). */
export function normaliseEconGraph(g: any): EconGraph | null {
  if (!g || !isEconGraphType(g.type)) return null;
  const str = (v: any, n: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : undefined);
  return {
    type: g.type,
    ...(g.shift === 'decrease' || g.shift === 'increase' ? { shift: g.shift } : {}),
    ...(str(g.item, 40) ? { item: str(g.item, 40) } : {}),
    ...(str(g.xLabel, 40) ? { xLabel: str(g.xLabel, 40) } : {}),
    ...(str(g.yLabel, 40) ? { yLabel: str(g.yLabel, 40) } : {}),
    ...(str(g.caption, 160) ? { caption: str(g.caption, 160) } : {}),
  };
}

/** When the AI forgets the graph details, pick one from the slide's words. */
export function guessEconGraph(text: string, topic = ''): EconGraph {
  const t = `${text} ${topic}`.toLowerCase();
  const pick: [RegExp, EconGraph][] = [
    [/monopol|market power|price maker/, { type: 'monopoly' }],
    [/perfect(ly)? competi|price taker/, { type: 'perfect-competition' }],
    [/marginal cost|average (total |variable )?cost|cost curve|short[- ]run cost|economies of scale/, { type: 'cost-curves' }],
    [/externalit|pollution|social cost/, { type: 'externality' }],
    [/ceiling|rent control|price cap/, { type: 'price-ceiling' }],
    [/floor|minimum wage/, { type: 'price-floor' }],
    [/\btax|excise|tariff/, { type: 'tax' }],
    [/elastic/, { type: 'elasticity' }],
    [/surplus|welfare/, { type: 'surplus' }],
    [/production possibilit|ppf|opportunity cost|trade-?off/, { type: 'ppf' }],
    [/supply (fall|drop|decreas|shock|shortage)|cost(s)? (rise|increase)|input prices? (rise|increase)/, { type: 'supply-shift', shift: 'decrease' }],
    [/supply (rise|grow|increas)|new technology|cheaper inputs/, { type: 'supply-shift', shift: 'increase' }],
    [/demand (fall|drop|decreas)/, { type: 'demand-shift', shift: 'decrease' }],
    [/demand (rise|grow|increas|surge)|popular|trend/, { type: 'demand-shift', shift: 'increase' }],
  ];
  return (pick.find(([re]) => re.test(t)) || [null, { type: 'supply-demand' as EconGraphType }])[1];
}

// ---- drawing helpers shared by the SVG view and the PowerPoint export
export interface EconColors {
  ink: string;
  muted: string;
  accent: string;
  font?: string;
}
/** Drawing box (SVG units): the graph is 600 × 420 with the plot area inside it. */
export const GRAPH = { W: 600, H: 420, L: 74, T: 24, PW: 496, PH: 330 };
export const gx = (x: number) => GRAPH.L + (x / 100) * GRAPH.PW;
export const gy = (y: number) => GRAPH.T + GRAPH.PH - (y / 100) * GRAPH.PH;
/** Fixed, readable colours for curve roles (the theme accent is used for demand). */
export function roleColor(role: Role, c: EconColors) {
  return role === 'demand' ? c.accent : role === 'supply' ? '#2563EB' : role === 'cost' ? '#DC2626' : role === 'alt' ? '#7C3AED' : c.ink;
}
export function toneFill(tone: string, c: EconColors) {
  return tone === 'gain' ? c.accent : tone === 'alt' ? '#2563EB' : tone === 'loss' ? '#DC2626' : '#D97706';
}
export const centroid = (pts: Pt[]): Pt => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
/** Use the theme accent for curves unless it's too pale to read on white. */
export function graphAccent(accent: string) {
  const h = (accent || '#DA291C').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.68 ? '#B45309' : `#${h}`;
}
