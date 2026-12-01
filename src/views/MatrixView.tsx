import { useMemo, useState } from 'react';
import * as d3 from 'd3';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, ChevronLeft, ChevronRight, X, ArrowUpRight } from 'lucide-react';
import { useApp } from '../state';
import { Card, SectionHeader, ExplainButton, Slider, SegBadge } from '../components/ui';
import { useWidth, jitter } from '../components/useSize';
import { SEGMENTS, SEG_ORDER } from '../lib/rfm';
import type { SegKey, SegmentedCustomer } from '../lib/types';
import { CustomerDrawer } from './TableView';
import { inr, num, pct } from '../lib/util';

type Axes = 'RF' | 'FM' | 'RM';
const AXES: { key: Axes; label: string }[] = [
  { key: 'RF', label: 'Recency × Frequency' },
  { key: 'FM', label: 'Frequency × Monetary' },
  { key: 'RM', label: 'Recency × Monetary' },
];

const EXPLAIN = [
  { title: 'Each dot is one customer', text: 'All customers start in one pile. Watch them spread out by how they buy.' },
  { title: 'Left → right: how recently they bought', text: 'Dots move right the more recently the customer bought. Far left means it has been a long time.' },
  { title: 'Bottom → top: how often they buy', text: 'Dots move up with the number of orders. Top means frequent buyers.' },
  { title: 'Two median lines make four groups', text: 'The vertical line splits recent from not recent, the horizontal line frequent from rare. Each box is a segment with its own colour.' },
  { title: 'Dot size shows spend', text: 'Bigger dots spend more (Monetary). Now you can see where most customers sit, and where the money is.' },
];

export default function MatrixView() {
  const { segmented, cuts, setCuts, resetCuts, setTab, setTableFilter } = useApp();
  const [axes, setAxes] = useState<Axes>('RF');
  const [hoverSeg, setHoverSeg] = useState<SegKey | null>(null);
  const [explain, setExplain] = useState<number | null>(null);
  const phase = explain ?? 5;

  const stats = useMemo(() => {
    const total = segmented.length || 1;
    const revenue = segmented.reduce((a, c) => a + c.monetary, 0) || 1;
    return SEG_ORDER.map((k) => {
      const list = segmented.filter((c) => c.segment === k);
      const rev = list.reduce((a, c) => a + c.monetary, 0);
      return { key: k, count: list.length, share: list.length / total, revShare: rev / revenue };
    });
  }, [segmented]);
  const biggest = [...stats].sort((a, b) => b.count - a.count)[0];
  const ties = stats.filter((s) => s.count === biggest.count);
  const richest = [...stats].sort((a, b) => b.revShare - a.revShare)[0];
  const maxRec = Math.max(1, ...segmented.map((c) => c.recency));
  const maxF = Math.max(2, ...segmented.map((c) => c.frequency));

  const openTable = (k: SegKey) => { setTableFilter(k); setTab('table'); };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="RFM Matrix"
        subtitle="Where do our customers sit? Each dot is a customer, placed by how recently and how often they buy. Click a box to see those customers in the table."
        actions={<>
          <div className="flex rounded-xl p-0.5" style={{ border: '1px solid var(--border)', background: 'var(--card)' }}>
            {AXES.map((a) => (
              <button key={a.key} onClick={() => setAxes(a.key)} className="rounded-[10px] px-3 py-1.5 text-xs font-medium transition"
                style={axes === a.key ? { background: 'var(--accent)', color: 'white' } : { color: 'var(--muted)' }}>{a.label}</button>
            ))}
          </div>
          <ExplainButton onClick={() => { setAxes('RF'); setExplain(0); }} />
        </>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => {
          const seg = SEGMENTS[s.key];
          const isBig = s.count === biggest.count;
          return (
            <motion.button key={s.key} layout onMouseEnter={() => setHoverSeg(s.key)} onMouseLeave={() => setHoverSeg(null)} onClick={() => openTable(s.key)}
              whileHover={{ y: -2 }} className="card relative overflow-hidden px-4 py-3 text-left"
              style={{ borderColor: isBig ? seg.color : undefined, boxShadow: isBig ? `0 0 0 1px ${seg.color}` : undefined }}>
              <span className="absolute inset-y-0 left-0 w-1" style={{ background: seg.color }} />
              <div className="flex items-center justify-between"><SegBadge seg={s.key} />{isBig && <span className="chip text-[10px]" style={{ background: seg.tint, color: seg.color }}>Largest</span>}</div>
              <div className="mt-2 flex items-baseline gap-2"><span className="text-2xl font-semibold tabular-nums">{num(s.count)}</span><span className="muted text-sm">customers · {pct(s.share)}</span></div>
              <div className="mt-2 h-1.5 rounded-full" style={{ background: 'var(--border)' }}>
                <motion.div className="h-full rounded-full" style={{ background: seg.color }} initial={{ width: 0 }} animate={{ width: `${s.revShare * 100}%` }} transition={{ duration: 0.8 }} />
              </div>
              <div className="muted mt-1 text-xs">{pct(s.revShare)} of revenue</div>
            </motion.button>
          );
        })}
      </div>

      <div className="card flex flex-wrap items-center gap-x-6 gap-y-1 px-5 py-3 text-sm">
        <span>📍 {ties.length > 1
          ? <>Largest groups: {ties.map((t, i) => <span key={t.key}>{i ? ' and ' : ''}<b style={{ color: SEGMENTS[t.key].color }}>{SEGMENTS[t.key].name}</b></span>)} ({pct(biggest.share)} each).</>
          : <>Most customers are <b style={{ color: SEGMENTS[biggest.key].color }}>{SEGMENTS[biggest.key].name}</b> ({pct(biggest.share)}).</>}</span>
        <span>💰 <b style={{ color: SEGMENTS[richest.key].color }}>{SEGMENTS[richest.key].name}</b> bring {pct(richest.revShare)} of revenue from {pct(richest.share)} of customers.</span>
      </div>

        <AnimatePresence>
          {explain !== null && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
              className="rounded-2xl p-4 shadow-lg" style={{ background: 'var(--card-solid)', border: '1.5px solid var(--accent)' }}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="label">Explain · step {explain + 1} of {EXPLAIN.length}</div>
                  <div className="mt-0.5 font-semibold">{EXPLAIN[explain].title}</div>
                  <div className="muted mt-1 text-sm">{EXPLAIN[explain].text}</div>
                </div>
                <button className="muted" onClick={() => setExplain(null)} aria-label="Close explanation"><X size={16} /></button>
              </div>
              <div className="mt-3 flex justify-end gap-2">
                <button className="btn-ghost" disabled={explain === 0} onClick={() => setExplain(explain - 1)}><ChevronLeft size={15} /> Back</button>
                <button className="btn-primary" onClick={() => setExplain(explain < EXPLAIN.length - 1 ? explain + 1 : null)}>{explain < EXPLAIN.length - 1 ? <>Next <ChevronRight size={15} /></> : 'Done'}</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      <Card className="relative">
        <Chart axes={axes} data={segmented} phase={phase} hoverSeg={hoverSeg} maxRec={maxRec} maxF={maxF} stats={stats} onQuadrant={openTable} />
      </Card>

      <Card>
        <div className="grid gap-6 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <Slider label="Recent if last purchase within" value={cuts.recencyCut} min={1} max={maxRec} step={1} onChange={(v) => setCuts({ ...cuts, recencyCut: v })} format={(v) => `${v} days`}
            tip="Default is the median customer's recency. Move it to make 'recent' stricter or looser." />
          <Slider label="Frequent if orders at least" value={cuts.frequencyCut} min={1} max={maxF} step={1} onChange={(v) => setCuts({ ...cuts, frequencyCut: v })} format={(v) => `${v} orders`}
            tip="Default is the median customer's number of orders." />
          <button className="btn-ghost" onClick={resetCuts}><RotateCcw size={15} /> Reset to median</button>
        </div>
      </Card>
      <CustomerDrawer />
    </div>
  );
}

function Chart({ axes, data, phase, hoverSeg, maxRec, maxF, stats, onQuadrant }: {
  axes: Axes; data: SegmentedCustomer[]; phase: number; hoverSeg: SegKey | null; maxRec: number; maxF: number;
  stats: { key: SegKey; count: number; share: number; revShare: number }[]; onQuadrant: (k: SegKey) => void;
}) {
  const { cuts, theme, selectedCustomer, setSelectedCustomer } = useApp();
  const [wrap, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<SegmentedCustomer | null>(null);
  const H = 520;
  const m = { t: 24, r: 24, b: 52, l: 64 };
  const iw = width - m.l - m.r, ih = H - m.t - m.b;
  const maxM = Math.max(1, ...data.map((c) => c.monetary));

  // limit dots for very large uploads (keeps animation smooth); quadrant stats still use everyone
  const dots = useMemo(() => (data.length > 1500 ? data.filter((_, i) => i % Math.ceil(data.length / 1500) === 0) : data), [data]);

  const xRec = d3.scaleLinear().domain([maxRec * 1.03, 0]).range([0, iw]);
  const xF = d3.scaleLinear().domain([0, maxF + 1]).range([0, iw]);
  const yF = d3.scaleLinear().domain([0, maxF + 1]).range([ih, 0]);
  const yM = d3.scaleSqrt().domain([0, maxM * 1.05]).range([ih, 0]);
  const rScale = d3.scaleSqrt().domain([0, maxM]).range([3, 15]);

  const xOf = (c: SegmentedCustomer) => axes === 'FM' ? xF(c.frequency + jitter(c.id, 1) * 0.6) : xRec(Math.max(0, c.recency + jitter(c.id, 2) * 1.5));
  const yOf = (c: SegmentedCustomer) => axes === 'RF' ? yF(Math.max(0.2, c.frequency + jitter(c.id, 3) * 0.6)) : yM(c.monetary);
  const xLabel = axes === 'FM' ? 'Frequency (orders) →' : '← Days since last purchase (Recency) — more recent →';
  const yLabel = axes === 'RF' ? 'Frequency (orders)' : 'Monetary (₹ spent)';
  const xTicks = axes === 'FM' ? xF.ticks(8) : xRec.ticks(8);
  const yTicks = axes === 'RF' ? yF.ticks(8) : yM.ticks(6);
  const fmtY = (v: number) => axes === 'RF' ? String(v) : v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`;

  const cutX = axes === 'FM' ? xF(cuts.frequencyCut - 0.5) : xRec(cuts.recencyCut + 0.5);
  const cutY = axes === 'RF' ? yF(cuts.frequencyCut - 0.5) : null;
  const showQuad = axes === 'RF' && phase >= 3;
  const grey = theme === 'dark' ? '#64748b' : '#94a3b8';
  const quads: { key: SegKey; x: number; y: number; w: number; h: number; ax: 'start' | 'end'; ay: 'top' | 'bottom' }[] = cutY === null ? [] : [
    { key: 'champions', x: cutX, y: 0, w: iw - cutX, h: cutY, ax: 'end', ay: 'top' },
    { key: 'atrisk', x: 0, y: 0, w: cutX, h: cutY, ax: 'start', ay: 'top' },
    { key: 'newp', x: cutX, y: cutY, w: iw - cutX, h: ih - cutY, ax: 'end', ay: 'bottom' },
    { key: 'lost', x: 0, y: cutY, w: cutX, h: ih - cutY, ax: 'start', ay: 'bottom' },
  ];

  return (
    <div ref={wrap} className="relative">
      <svg width={width} height={H} role="img" aria-label="RFM matrix: customers by recency and frequency">
        <g transform={`translate(${m.l},${m.t})`}>
          {/* quadrants */}
          {quads.map((q) => {
            const seg = SEGMENTS[q.key];
            const dim = hoverSeg && hoverSeg !== q.key;
            return (
              <g key={q.key} onClick={() => onQuadrant(q.key)} style={{ cursor: 'pointer' }}>
                <motion.rect initial={{ opacity: 0 }} animate={{ opacity: showQuad ? (dim ? 0.25 : 1) : 0, x: q.x, y: q.y, width: Math.max(0, q.w), height: Math.max(0, q.h) }} transition={{ duration: 0.5 }} fill={seg.tint} />
              </g>
            );
          })}
          {/* grid + axes */}
          <motion.g animate={{ opacity: phase >= 1 ? 1 : 0 }}>
            {xTicks.map((t) => (
              <g key={`x${t}`}>
                <line x1={axes === 'FM' ? xF(t) : xRec(t)} x2={axes === 'FM' ? xF(t) : xRec(t)} y1={0} y2={ih} stroke="var(--grid)" />
                <text x={axes === 'FM' ? xF(t) : xRec(t)} y={ih + 18} textAnchor="middle" fontSize={11} fill="var(--muted)">{t}</text>
              </g>
            ))}
            <text x={iw / 2} y={ih + 42} textAnchor="middle" fontSize={12} fill="var(--muted)">{xLabel}</text>
          </motion.g>
          <motion.g animate={{ opacity: phase >= 2 ? 1 : 0 }}>
            {yTicks.map((t) => (
              <g key={`y${t}`}>
                <line x1={0} x2={iw} y1={axes === 'RF' ? yF(t) : yM(t)} y2={axes === 'RF' ? yF(t) : yM(t)} stroke="var(--grid)" />
                <text x={-10} y={(axes === 'RF' ? yF(t) : yM(t)) + 4} textAnchor="end" fontSize={11} fill="var(--muted)">{fmtY(t)}</text>
              </g>
            ))}
            <text transform={`translate(${-48},${ih / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fill="var(--muted)">{yLabel}</text>
          </motion.g>
          {/* cut lines */}
          {phase >= 3 && (
            <g pointerEvents="none">
              <motion.line initial={{ y2: 0 }} animate={{ x1: cutX, x2: cutX, y1: 0, y2: ih }} transition={{ duration: 0.6 }} stroke="var(--text)" strokeOpacity={0.45} strokeDasharray="5 5" />
              {cutY !== null && <motion.line initial={{ x2: 0 }} animate={{ x1: 0, x2: iw, y1: cutY, y2: cutY }} transition={{ duration: 0.6, delay: 0.15 }} stroke="var(--text)" strokeOpacity={0.45} strokeDasharray="5 5" />}
            </g>
          )}
          {/* dots */}
          {dots.map((c) => {
            const seg = SEGMENTS[c.segment];
            const cx = phase >= 1 ? xOf(c) : iw / 2 + jitter(c.id, 5) * 40;
            const cy = phase >= 2 ? yOf(c) : ih / 2 + jitter(c.id, 6) * 40;
            const r = phase >= 4 ? rScale(c.monetary) : 4.5;
            const dim = (hoverSeg && hoverSeg !== c.segment) || (hover && hover.id !== c.id);
            const sel = selectedCustomer === c.id;
            return (
              <motion.circle key={c.id} initial={false}
                animate={{ cx, cy, r, fill: phase >= 3 ? seg.color : grey, opacity: dim ? 0.18 : 0.82 }}
                transition={{ type: 'spring', stiffness: 90, damping: 16, mass: 0.8 }}
                stroke={sel ? 'var(--text)' : 'white'} strokeWidth={sel ? 2 : 0.8} strokeOpacity={theme === 'dark' && !sel ? 0.25 : 0.9}
                onMouseEnter={() => setHover(c)} onMouseLeave={() => setHover(null)} onClick={() => setSelectedCustomer(c.id)} style={{ cursor: 'pointer' }} />
            );
          })}
          {/* quadrant labels on top of dots, with a halo so they stay readable */}
          {showQuad && quads.map((q) => {
            const seg = SEGMENTS[q.key];
            const st = stats.find((s) => s.key === q.key)!;
            const tx = q.ax === 'end' ? q.x + q.w - 12 : q.x + 12;
            return (
              <motion.g key={`lab-${q.key}`} pointerEvents="none" initial={{ opacity: 0 }} animate={{ opacity: phase >= 4 ? 1 : 0 }} transition={{ delay: 0.3 }}
                stroke="var(--card-solid)" strokeWidth={4} strokeLinejoin="round" style={{ paintOrder: 'stroke' }}>
                <text x={tx} y={q.ay === 'top' ? q.y + 22 : q.y + q.h - 30} textAnchor={q.ax} fontSize={14} fontWeight={600} fill={seg.color}>{seg.name}</text>
                <text x={tx} y={q.ay === 'top' ? q.y + 40 : q.y + q.h - 12} textAnchor={q.ax} fontSize={11.5} fill="var(--muted)">{st.count} customers · {pct(st.share)} · {pct(st.revShare)} of revenue</text>
              </motion.g>
            );
          })}
        </g>
      </svg>
      {hover && phase >= 2 && (
        <div className="pointer-events-none absolute z-20 w-56 rounded-xl px-3 py-2 text-xs shadow-xl"
          style={{ left: Math.min(width - 230, m.l + xOf(hover) + 14), top: Math.max(0, m.t + yOf(hover) - 20), background: 'var(--card-solid)', border: '1px solid var(--border)' }}>
          <div className="flex items-center justify-between"><b>{hover.id}</b><SegBadge seg={hover.segment} /></div>
          {hover.name && <div className="muted">{hover.name}{hover.city ? ` · ${hover.city}` : ''}</div>}
          <div className="mt-1.5 grid grid-cols-3 gap-1 text-center">
            <div><div className="muted">R</div><b>{hover.recency}d</b></div>
            <div><div className="muted">F</div><b>{hover.frequency}</b></div>
            <div><div className="muted">M</div><b>{inr(hover.monetary)}</b></div>
          </div>
          <div className="muted mt-1">RFM code <b style={{ color: 'var(--text)' }}>{hover.code}</b>{hover.highValue ? ' · High value' : ''}</div>
        </div>
      )}
      {axes !== 'RF' && (
        <div className="muted mt-1 flex items-center gap-1 text-xs"><ArrowUpRight size={13} /> Colours still show the Recency × Frequency segment. Dot size = spend.</div>
      )}
    </div>
  );
}
