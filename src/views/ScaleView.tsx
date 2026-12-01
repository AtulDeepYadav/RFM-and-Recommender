import { useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Loader2, Server, Cpu } from 'lucide-react';
import { useApp } from '../state';
import { Card, SectionHeader } from '../components/ui';
import { workerApi, type ScaleResult } from '../lib/workerClient';
import { num } from '../lib/util';

const SIZES = [1000, 10000, 100000];
const STAGES = ['Cleaning', 'RFM', 'Index baskets', 'Apriori', 'Collaborative filtering'];
const COLORS = ['#94a3b8', '#10b981', '#06b6d4', '#f59e0b', '#3b6ef5'];

export default function ScaleView() {
  const { settings } = useApp();
  const [results, setResults] = useState<Record<number, ScaleResult>>({});
  const [running, setRunning] = useState<number | null>(null);
  const [stage, setStage] = useState('');

  const run = async (sizes: number[]) => {
    for (const s of sizes) {
      setRunning(s); setStage('Starting');
      const r = await workerApi.scale(s, settings, setStage);
      setResults((prev) => ({ ...prev, [s]: r }));
    }
    setRunning(null); setStage('');
  };

  const totals = SIZES.map((s) => (results[s] ? STAGES.reduce((a, k) => a + (results[s].timings[k] ?? 0), 0) : 0));
  const maxTotal = Math.max(1, ...totals);
  const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;

  return (
    <div className="space-y-5">
      <SectionHeader title="Scale test · volume"
        subtitle="Generate bigger datasets and run the full pipeline (clean → RFM → Apriori → collaborative filtering) on each, in a background thread. This shows how the work grows with data size."
        actions={<button className="btn-primary" disabled={running !== null} onClick={() => run(SIZES)}>{running ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />} Run all sizes</button>} />

      <div className="grid gap-4 md:grid-cols-3">
        {SIZES.map((s, i) => {
          const r = results[s];
          return (
            <Card key={s}>
              <div className="flex items-center justify-between">
                <div><div className="label">Dataset</div><div className="text-2xl font-semibold tabular-nums">{num(s)} rows</div></div>
                <button className="btn-ghost" disabled={running !== null} onClick={() => run([s])}>
                  {running === s ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />} Run
                </button>
              </div>
              {running === s && <div className="mt-3 text-sm" style={{ color: 'var(--accent)' }}>{stage}…</div>}
              {r && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div><span className="muted">Customers</span><div className="font-semibold tabular-nums">{num(r.customers)}</div></div>
                  <div><span className="muted">Orders</span><div className="font-semibold tabular-nums">{num(r.invoices)}</div></div>
                  <div><span className="muted">Total time</span><div className="font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>{num(totals[i])} ms</div></div>
                  <div><span className="muted">Speed</span><div className="font-semibold tabular-nums">{num(r.rows / Math.max(0.001, totals[i] / 1000))} rows/s</div></div>
                </motion.div>
              )}
            </Card>
          );
        })}
      </div>

      <Card>
        <h3 className="font-semibold">Time per stage</h3>
        <p className="muted mb-4 text-sm">Each bar is one dataset; colours show where the time goes.</p>
        <div className="space-y-4">
          {SIZES.map((s, i) => (
            <div key={s} className="grid grid-cols-[110px_1fr_90px] items-center gap-3">
              <span className="text-sm font-medium tabular-nums">{num(s)} rows</span>
              <div className="flex h-7 overflow-hidden rounded-lg" style={{ background: 'var(--border)' }}>
                {results[s] && STAGES.map((k, j) => (
                  <motion.div key={k} title={`${k}: ${num(results[s].timings[k] ?? 0)} ms`} className="h-full" style={{ background: COLORS[j] }}
                    initial={{ width: 0 }} animate={{ width: `${((results[s].timings[k] ?? 0) / maxTotal) * 100}%` }} transition={{ duration: 0.8, delay: j * 0.08 }} />
                ))}
              </div>
              <span className="muted text-right text-sm tabular-nums">{results[s] ? `${num(totals[i])} ms` : '—'}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-4 text-xs">{STAGES.map((k, j) => <span key={k} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded" style={{ background: COLORS[j] }} />{k}</span>)}</div>
        {mem && <p className="muted mt-3 text-xs">Browser memory in use: {num(mem.usedJSHeapSize / 1048576)} MB</p>}
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h3 className="flex items-center gap-2 font-semibold"><Cpu size={17} style={{ color: 'var(--accent)' }} /> What makes it fast here</h3>
          <ul className="muted mt-2 list-disc space-y-1 pl-5 text-sm">
            <li>Work runs in a <b>Web Worker</b>, a separate thread, so the page never freezes.</li>
            <li>Apriori drops rare products first, so it only counts combinations that can qualify.</li>
            <li>Collaborative filtering only compares products bought by the same customer, not every possible pair of customers.</li>
          </ul>
        </Card>
        <Card>
          <h3 className="flex items-center gap-2 font-semibold"><Server size={17} style={{ color: 'var(--accent)' }} /> Next step for millions of rows</h3>
          <ul className="muted mt-2 list-disc space-y-1 pl-5 text-sm">
            <li>Move cleaning and RFM to <b>DuckDB</b> or <b>Spark</b> SQL: RFM is one GROUP BY per customer.</li>
            <li>Use <b>FP-Growth</b> (Spark MLlib) in place of Apriori for very large basket sets.</li>
            <li>Swap item-based filtering for <b>ALS</b> matrix factorisation (Spark MLlib) when the catalogue reaches thousands of products.</li>
            <li>Serve only the results (segments, rules, top recommendations) to this same web app.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
