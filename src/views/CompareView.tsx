import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Trophy, Flame, Link2, Users, FlaskConical } from 'lucide-react';
import { useApp } from '../state';
import { Card, SectionHeader, SegBadge, Tip } from '../components/ui';
import { useModels, pickDemoCustomer } from '../useRecs';
import type { EvalRow } from '../lib/types';
import { pct, num } from '../lib/util';

const METHODS = [
  { key: 'Popularity', icon: Flame, color: '#94a3b8', how: 'Most-bought products overall. The baseline any method should beat.' },
  { key: 'Apriori', icon: Link2, color: '#f59e0b', how: 'Rules from baskets: “if A, then B”.' },
  { key: 'Collaborative filtering', icon: Users, color: '#3b6ef5', how: 'Products bought by customers with similar histories.' },
] as const;

export default function CompareView() {
  const { segmented, result, history } = useApp();
  const models = useModels();
  const options = useMemo(() => [...segmented].sort((a, b) => b.frequency - a.frequency), [segmented]);
  const [id, setId] = useState(() => pickDemoCustomer(options, history));
  const c = segmented.find((x) => x.id === id) ?? options[0];
  const lists = c ? [models.popular(c.id, 5), models.apriori(c.id, 5), models.cf(c.id, 5)] : [[], [], []];
  const counts = new Map<number, number>();
  lists.forEach((l) => l.forEach((r) => counts.set(r.product, (counts.get(r.product) ?? 0) + 1)));
  const ev = result!.evaluation;

  return (
    <div className="space-y-5">
      <SectionHeader title="Compare recommenders" subtitle="Same customer, three methods side by side, plus an honest test of which one predicts real purchases best." />
      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold">Customer</span>
          <select className="input !w-72" value={c?.id} onChange={(e) => setId(e.target.value)}>
            {options.map((x) => <option key={x.id} value={x.id}>{x.id}{x.name ? ` · ${x.name}` : ''}</option>)}
          </select>
          {c && <SegBadge seg={c.segment} />}
          <span className="muted ml-auto flex items-center gap-1.5 text-xs"><span className="inline-block h-3 w-3 rounded" style={{ background: 'color-mix(in srgb, #10b981 25%, transparent)', border: '1px solid #10b981' }} /> picked by 2+ methods</span>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {METHODS.map((m, mi) => (
            <div key={m.key} className="rounded-2xl p-4" style={{ border: '1px solid var(--border)' }}>
              <div className="flex items-center gap-2 font-semibold"><m.icon size={16} style={{ color: m.color }} /> {m.key}</div>
              <div className="muted mb-3 mt-0.5 text-xs">{m.how}</div>
              <div className="space-y-1.5">
                {lists[mi].map((r, i) => {
                  const shared = (counts.get(r.product) ?? 0) > 1;
                  return (
                    <motion.div key={`${c?.id}-${r.product}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: mi * 0.1 + i * 0.05 }}
                      className="rounded-lg px-3 py-2" style={shared ? { background: 'color-mix(in srgb, #10b981 12%, transparent)', border: '1px solid #10b981' } : { border: '1px solid var(--border)' }}>
                      <div className="text-sm font-medium"><span className="muted mr-1.5 tabular-nums">{i + 1}</span>{models.names[r.product]}</div>
                      <div className="muted truncate text-xs" title={r.reason}>{r.reason}</div>
                    </motion.div>
                  );
                })}
                {!lists[mi].length && <div className="muted text-sm">No rule fires for this customer’s history.</div>}
              </div>
            </div>
          ))}
        </div>
      </Card>
      <Evaluation ev={ev} />
    </div>
  );
}

function Evaluation({ ev }: { ev: EvalRow[] }) {
  if (!ev.length) return null;
  const best = [...ev].sort((a, b) => b.hitRate - a.hitRate)[0];
  const base = ev.find((e) => e.method === 'Popularity')!;
  const metrics: { key: keyof EvalRow; label: string; tip: string }[] = [
    { key: 'hitRate', label: 'Hit rate @5', tip: 'Share of customers where at least 1 of the 5 picks was actually bought in their next order.' },
    { key: 'precision', label: 'Precision @5', tip: 'Of the 5 picks, the share that were actually bought.' },
    { key: 'recall', label: 'Recall @5', tip: 'Of the new products actually bought, the share we predicted.' },
    { key: 'coverage', label: 'Coverage', tip: 'Share of the catalogue that the method ever recommends. Higher = less repetitive.' },
  ];
  const maxOf = (k: keyof EvalRow) => Math.max(0.0001, ...ev.map((e) => e[k] as number));
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 font-semibold"><FlaskConical size={18} style={{ color: 'var(--accent)' }} /> Offline test</h3>
          <p className="muted mt-1 max-w-3xl text-sm">For every customer we hide their <b>last order</b>, train on everything before it, recommend 5 products they had not bought before, then check what they actually bought. Tested on {num(ev[0].customersTested)} customers who bought something new in their last order.</p>
        </div>
        <div className="rounded-xl px-4 py-2.5 text-sm" style={{ background: 'color-mix(in srgb, #10b981 12%, transparent)', border: '1px solid #10b981' }}>
          <div className="flex items-center gap-1.5 font-semibold text-emerald-600"><Trophy size={15} /> {best.method} wins</div>
          <div className="muted text-xs">Hit rate {pct(best.hitRate)} vs {pct(base.hitRate)} for the popularity baseline</div>
        </div>
      </div>
      <div className="mt-5 overflow-x-auto">
        <table className="tbl w-full">
          <thead><tr><th>Method</th>{metrics.map((m) => <th key={m.key}><Tip text={m.tip}>{m.label}</Tip></th>)}</tr></thead>
          <tbody>
            {ev.map((e) => {
              const meta = METHODS.find((m) => m.key === e.method)!;
              return (
                <tr key={e.method}>
                  <td className="font-medium"><span className="flex items-center gap-2"><meta.icon size={15} style={{ color: meta.color }} /> {e.method}</span></td>
                  {metrics.map((m) => {
                    const v = e[m.key] as number;
                    const top = v === maxOf(m.key);
                    return (
                      <td key={m.key} className="w-1/5">
                        <div className="flex items-center gap-2">
                          <div className="h-2 flex-1 rounded-full" style={{ background: 'var(--border)' }}>
                            <motion.div className="h-full rounded-full" style={{ background: meta.color }} initial={{ width: 0 }} animate={{ width: `${(v / maxOf(m.key)) * 100}%` }} transition={{ duration: 0.8 }} />
                          </div>
                          <span className={`w-12 text-right tabular-nums ${top ? 'font-semibold' : ''}`}>{pct(v, 1)}</span>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="muted mt-3 text-xs">Where Apriori or collaborative filtering return fewer than 5 picks, the gaps are filled with popular products so every method is judged on 5. Results change with the data and the Apriori settings.</p>
    </Card>
  );
}
