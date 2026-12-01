import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShoppingBag, Sparkles } from 'lucide-react';
import { useApp } from '../state';
import { Card, SectionHeader, ExplainButton, SegBadge } from '../components/ui';
import { useWidth } from '../components/useSize';
import { CFExplainer } from '../explainers';
import { useModels, pickDemoCustomer } from '../useRecs';
import { byCustomerId } from '../lib/util';

export default function CFView() {
  const { segmented, history, result } = useApp();
  const models = useModels();
  const options = useMemo(() => [...segmented].sort(byCustomerId), [segmented]);
  const [id, setId] = useState(() => pickDemoCustomer(options, history));
  const [explain, setExplain] = useState(false);
  const [why, setWhy] = useState<number | null>(null);
  const c = segmented.find((x) => x.id === id) ?? options[0];
  const recs = c ? models.cf(c.id, 5) : [];
  const owned = Object.entries(history[c?.id ?? ''] ?? {}).sort((a, b) => b[1] - a[1]);
  const maxScore = Math.max(0.01, ...recs.map((r) => r.score));

  return (
    <div className="space-y-5">
      <SectionHeader title="Collaborative filtering · customers like you"
        subtitle="Products bought by the same customers are “similar”. For each shopper we recommend products similar to what they already buy, but haven’t bought yet."
        actions={<ExplainButton onClick={() => setExplain(true)} />} />

      <div className="grid gap-5 xl:grid-cols-[1fr_1.15fr]">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-semibold">Recommendations for</h3>
            <select className="input !w-72" value={c?.id} onChange={(e) => { setId(e.target.value); setWhy(null); }}>
              {options.map((x) => <option key={x.id} value={x.id}>{x.id}{x.name ? ` · ${x.name}` : ''} ({x.frequency} orders)</option>)}
            </select>
          </div>
          {c && (
            <>
              <div className="mt-3 flex items-center gap-2"><SegBadge seg={c.segment} /><span className="muted text-sm">RFM {c.code}</span></div>
              <div className="label mb-2 mt-4 flex items-center gap-1.5"><ShoppingBag size={13} /> Already buys</div>
              <div className="flex flex-wrap gap-1.5">
                {owned.map(([p, n]) => <span key={p} className="chip" style={{ border: '1px solid var(--border)' }}>{models.names[Number(p)]} <span className="muted">×{n}</span></span>)}
              </div>
              <div className="label mb-2 mt-5 flex items-center gap-1.5"><Sparkles size={13} /> Recommended (not bought yet)</div>
              <div className="space-y-2">
                <AnimatePresence mode="popLayout">
                  {recs.map((r, i) => (
                    <motion.button layout key={`${c.id}-${r.product}`} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ delay: i * 0.06 }}
                      onClick={() => setWhy(why === r.product ? null : r.product)} className="w-full rounded-xl px-3.5 py-2.5 text-left" style={{ border: `1px solid ${why === r.product ? 'var(--accent)' : 'var(--border)'}` }}>
                      <div className="flex items-center justify-between">
                        <span className="font-medium"><span className="muted mr-2 tabular-nums">{i + 1}</span>{models.names[r.product]}</span>
                        <span className="tabular-nums text-sm" style={{ color: 'var(--accent)' }}>{r.score.toFixed(2)}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 rounded-full" style={{ background: 'var(--border)' }}>
                        <motion.div className="h-full rounded-full" style={{ background: 'var(--accent)' }} initial={{ width: 0 }} animate={{ width: `${(r.score / maxScore) * 100}%` }} transition={{ duration: 0.6, delay: i * 0.06 }} />
                      </div>
                      <div className="muted mt-1 text-xs">{r.reason}</div>
                      <AnimatePresence>{why === r.product && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="mt-2 overflow-hidden text-xs">{r.detail}</motion.div>}</AnimatePresence>
                    </motion.button>
                  ))}
                </AnimatePresence>
                {!recs.length && <div className="muted text-sm">This customer already buys every product with a positive similarity.</div>}
              </div>
              <p className="muted mt-3 text-xs">Click a recommendation to see why. Score = average similarity to the customer’s products, weighted by how often they buy each one.</p>
            </>
          )}
        </Card>
        <Card>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-semibold">Product similarity</h3>
            <span className="muted text-xs">20 most-bought products · darker = bought by the same customers</span>
          </div>
          <Heatmap sim={result!.sim} names={models.names} buyers={result!.products.map((p) => p.buyers)} highlight={recs.map((r) => r.product)} owned={owned.map(([p]) => Number(p))} />
        </Card>
      </div>
      <CFExplainer open={explain} onClose={() => setExplain(false)} />
    </div>
  );
}

function Heatmap({ sim, names, buyers, highlight, owned }: { sim: Float32Array; names: string[]; buyers: number[]; highlight: number[]; owned: number[] }) {
  const [wrap, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<[number, number] | null>(null);
  const P = names.length;
  const top = useMemo(() => buyers.map((b, i) => [i, b] as const).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([i]) => i), [buyers]);
  const label = 110;
  const n = top.length;
  const cell = Math.max(12, Math.min(26, (width - label - 10) / n));
  const H = label + cell * n;
  // stretch colours between the lowest and highest similarity shown, so differences are visible
  let maxOff = 0, minOff = 1;
  for (const i of top) for (const j of top) if (i !== j) { maxOff = Math.max(maxOff, sim[i * P + j]); minOff = Math.min(minOff, sim[i * P + j]); }
  return (
    <div ref={wrap} className="relative overflow-x-auto">
      <svg width={label + cell * n + 10} height={H} role="img" aria-label="Item similarity heatmap">
        {top.map((j, c) => (
          <text key={`c${j}`} transform={`translate(${label + c * cell + cell / 2},${label - 6}) rotate(-55)`} fontSize={10.5} fill={highlight.includes(j) ? 'var(--accent)' : 'var(--muted)'} fontWeight={highlight.includes(j) ? 700 : 400}>{names[j]}</text>
        ))}
        {top.map((i, r) => (
          <g key={`r${i}`}>
            <text x={label - 6} y={label + r * cell + cell / 2 + 4} textAnchor="end" fontSize={10.5} fill={owned.includes(i) ? 'var(--text)' : 'var(--muted)'} fontWeight={owned.includes(i) ? 600 : 400}>{names[i]}</text>
            {top.map((j, c) => {
              const v = sim[i * P + j];
              const diag = i === j;
              const t = diag ? 0 : Math.max(0, Math.min(1, (v - minOff) / (maxOff - minOff || 1)));
              const hl = hover && hover[0] === r && hover[1] === c;
              return (
                <motion.rect key={j} x={label + c * cell + 1} y={label + r * cell + 1} width={cell - 2} height={cell - 2} rx={3}
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: (r + c) * 0.01 }}
                  fill={diag ? 'var(--border)' : `color-mix(in srgb, var(--accent) ${Math.round(6 + t * t * 90)}%, transparent)`}
                  stroke={hl ? 'var(--text)' : 'none'} strokeOpacity={0.5}
                  onMouseEnter={() => setHover([r, c])} onMouseLeave={() => setHover(null)} />
              );
            })}
          </g>
        ))}
      </svg>
      {hover && (
        <div className="pointer-events-none absolute right-2 top-2 rounded-lg px-3 py-1.5 text-xs shadow" style={{ background: 'var(--card-solid)', border: '1px solid var(--border)' }}>
          {names[top[hover[0]]]} ↔ {names[top[hover[1]]]}: <b>{sim[top[hover[0]] * P + top[hover[1]]].toFixed(2)}</b>
        </div>
      )}
      <p className="muted mt-2 text-xs">Bold rows = products this customer buys. Blue column names = products recommended to them. Hover a cell for the exact similarity.</p>
    </div>
  );
}
