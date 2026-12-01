import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowDown, ArrowUp, Download, Search, X, Users, Sparkles, Link2 } from 'lucide-react';
import { useApp } from '../state';
import { Card, SectionHeader, SegBadge, ScorePill, Tip } from '../components/ui';
import { SEGMENTS, SEG_ORDER } from '../lib/rfm';
import type { SegmentedCustomer } from '../lib/types';
import { dayToISO, dayToLabel, downloadCSV, inr, num, pct } from '../lib/util';
import { useModels } from '../useRecs';

type SortKey = 'id' | 'lastDay' | 'recency' | 'frequency' | 'monetary' | 'aov' | 'code';
const PAGE = 25;

export function exportCustomers(list: SegmentedCustomer[], filename: string) {
  downloadCSV(filename, [
    ['customer_id', 'customer_name', 'city', 'last_purchase', 'recency_days', 'frequency_orders', 'monetary_inr', 'avg_order_value_inr', 'r_score', 'f_score', 'm_score', 'rfm_code', 'segment', 'value_tier'],
    ...list.map((c) => [c.id, c.name ?? '', c.city ?? '', dayToISO(c.lastDay), c.recency, c.frequency, c.monetary.toFixed(2), c.aov.toFixed(2), c.r, c.f, c.m, c.code, SEGMENTS[c.segment].name, c.highValue ? 'High value' : 'Standard']),
  ]);
}

export default function TableView() {
  const { segmented, tableFilter, setTableFilter, selectedCustomer, setSelectedCustomer } = useApp();
  const [q, setQ] = useState('');
  const [tier, setTier] = useState<'all' | 'high' | 'std'>('all');
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'id', dir: 1 });
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [q, tier, tableFilter, sort]);

  const summary = useMemo(() => {
    const revenue = segmented.reduce((a, c) => a + c.monetary, 0) || 1;
    return SEG_ORDER.map((k) => {
      const l = segmented.filter((c) => c.segment === k);
      const n = l.length || 1;
      return {
        key: k, count: l.length,
        r: l.reduce((a, c) => a + c.recency, 0) / n,
        f: l.reduce((a, c) => a + c.frequency, 0) / n,
        m: l.reduce((a, c) => a + c.monetary, 0) / n,
        rev: l.reduce((a, c) => a + c.monetary, 0) / revenue,
      };
    });
  }, [segmented]);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return segmented
      .filter((c) => !tableFilter || c.segment === tableFilter)
      .filter((c) => tier === 'all' || (tier === 'high' ? c.highValue : !c.highValue))
      .filter((c) => !s || c.id.toLowerCase().includes(s) || (c.name ?? '').toLowerCase().includes(s) || (c.city ?? '').toLowerCase().includes(s))
      .sort((a, b) => {
        const va = a[sort.key], vb = b[sort.key];
        return (typeof va === 'string' ? va.localeCompare(vb as string, undefined, { numeric: true, sensitivity: 'base' }) : (va as number) - (vb as number)) * sort.dir;
      });
  }, [segmented, tableFilter, tier, q, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice(page * PAGE, page * PAGE + PAGE);

  const Th = ({ k, children, tip }: { k: SortKey; children: string; tip?: string }) => (
    <th>
      <button className="inline-flex items-center gap-1 uppercase" onClick={() => setSort({ key: k, dir: sort.key === k ? (-sort.dir as 1 | -1) : k === 'id' ? 1 : -1 })}>
        {tip ? <Tip text={tip}>{children}</Tip> : children}
        {sort.key === k && (sort.dir === 1 ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
      </button>
    </th>
  );

  return (
    <div className="space-y-5">
      <SectionHeader title="RFM Table" subtitle="Every customer with their RFM values, scores and segment. Sort, search, filter, and export a target list for a campaign."
        actions={<button className="btn-primary" onClick={() => exportCustomers(rows, `rfm_${tableFilter ?? 'all'}_customers.csv`)}><Download size={15} /> Export {num(rows.length)} rows</button>} />

      <Card pad={false} className="overflow-x-auto">
        <table className="tbl w-full">
          <thead><tr><th>Segment</th><th className="text-right">Customers</th><th className="text-right">Avg recency</th><th className="text-right">Avg orders</th><th className="text-right">Avg spend</th><th>Revenue share</th></tr></thead>
          <tbody>
            {summary.map((s) => (
              <tr key={s.key} className="cursor-pointer" onClick={() => setTableFilter(tableFilter === s.key ? null : s.key)}
                style={tableFilter === s.key ? { background: SEGMENTS[s.key].tint } : undefined}>
                <td><SegBadge seg={s.key} /></td>
                <td className="text-right tabular-nums">{num(s.count)}</td>
                <td className="text-right tabular-nums">{num(s.r)} days</td>
                <td className="text-right tabular-nums">{num(s.f, 1)}</td>
                <td className="text-right tabular-nums">{inr(s.m)}</td>
                <td className="w-56">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 flex-1 rounded-full" style={{ background: 'var(--border)' }}><motion.div className="h-full rounded-full" style={{ background: SEGMENTS[s.key].color }} initial={{ width: 0 }} animate={{ width: `${s.rev * 100}%` }} /></div>
                    <span className="w-10 text-right tabular-nums text-xs">{pct(s.rev)}</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card pad={false}>
        <div className="flex flex-wrap items-center gap-2 p-4">
          <div className="relative w-64">
            <Search size={15} className="muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input className="input !pl-9" placeholder="Search ID, name or city" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button className="chip" onClick={() => setTableFilter(null)} style={!tableFilter ? { background: 'var(--accent)', color: 'white' } : { border: '1px solid var(--border)' }}>All</button>
            {SEG_ORDER.map((k) => (
              <button key={k} className="chip" onClick={() => setTableFilter(k)} style={tableFilter === k ? { background: SEGMENTS[k].color, color: 'white' } : { border: '1px solid var(--border)', color: SEGMENTS[k].color }}>{SEGMENTS[k].name}</button>
            ))}
          </div>
          <select className="input !w-44" value={tier} onChange={(e) => setTier(e.target.value as typeof tier)}>
            <option value="all">All value tiers</option><option value="high">High value (M 4–5)</option><option value="std">Standard</option>
          </select>
          <span className="muted ml-auto text-sm">{num(rows.length)} customers</span>
        </div>
        <div className="overflow-x-auto">
          <table className="tbl w-full">
            <thead>
              <tr>
                <Th k="id">Customer</Th>
                <Th k="lastDay">Last purchase</Th>
                <Th k="recency" tip="Days since the last purchase. Lower is better.">Recency</Th>
                <Th k="frequency" tip="Number of separate orders.">Frequency</Th>
                <Th k="monetary" tip="Total amount spent.">Monetary</Th>
                <Th k="aov" tip="Average order value = Monetary ÷ Frequency.">Avg order</Th>
                <th>R · F · M</th>
                <Th k="code" tip="The three scores joined, e.g. 545.">Code</Th>
                <th>Segment</th>
                <th>Value</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id} className="cursor-pointer" onClick={() => setSelectedCustomer(c.id)} style={selectedCustomer === c.id ? { background: 'color-mix(in srgb, var(--accent) 10%, transparent)' } : undefined}>
                  <td><div className="font-medium">{c.id}</div>{c.name && <div className="muted text-xs">{c.name}</div>}</td>
                  <td className="tabular-nums">{dayToLabel(c.lastDay)}</td>
                  <td className="tabular-nums">{c.recency} days</td>
                  <td className="tabular-nums">{c.frequency}</td>
                  <td className="tabular-nums">{inr(c.monetary)}</td>
                  <td className="tabular-nums">{inr(c.aov)}</td>
                  <td><div className="flex gap-1"><ScorePill v={c.r} /><ScorePill v={c.f} /><ScorePill v={c.m} /></div></td>
                  <td className="font-mono font-semibold tracking-widest">{c.code}</td>
                  <td><SegBadge seg={c.segment} /></td>
                  <td>{c.highValue ? <span className="chip bg-violet-500/10 text-violet-500">High</span> : <span className="muted text-xs">Standard</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between p-4 text-sm">
          <span className="muted">Page {page + 1} of {pages}</span>
          <div className="flex gap-2">
            <button className="btn-ghost !py-1.5" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
            <button className="btn-ghost !py-1.5" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      </Card>
      <CustomerDrawer />
    </div>
  );
}

export function CustomerDrawer() {
  const { selectedCustomer, setSelectedCustomer, segmentById, txns, result } = useApp();
  const models = useModels();
  const c = selectedCustomer ? segmentById.get(selectedCustomer) : undefined;
  const detail = useMemo(() => {
    if (!c) return null;
    const inv = new Map<string, { day: number; value: number }>();
    const prod = new Map<string, number>();
    for (const t of txns) {
      if (t.customer_id !== c.id) continue;
      const v = inv.get(t.invoice_id) ?? { day: t.day, value: 0 };
      v.value += t.quantity * t.unit_price; inv.set(t.invoice_id, v);
      prod.set(t.product, (prod.get(t.product) ?? 0) + t.quantity);
    }
    return { orders: [...inv.values()].sort((a, b) => a.day - b.day), top: [...prod.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6) };
  }, [c, txns]);

  return (
    <AnimatePresence>
      {c && detail && result && (
        <>
          <motion.div className="fixed inset-0 z-40 bg-slate-900/20" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedCustomer(null)} />
          <motion.aside className="fixed bottom-0 right-0 top-0 z-50 w-full max-w-md overflow-y-auto p-6 shadow-2xl" style={{ background: 'var(--card-solid)', borderLeft: '1px solid var(--border)' }}
            initial={{ x: 480 }} animate={{ x: 0 }} exit={{ x: 480 }} transition={{ type: 'spring', stiffness: 320, damping: 34 }}>
            <div className="flex items-start justify-between">
              <div>
                <div className="label">Customer</div>
                <h3 className="text-xl font-semibold">{c.id}</h3>
                <div className="muted text-sm">{c.name}{c.city ? ` · ${c.city}` : ''}</div>
              </div>
              <button className="btn-ghost !px-2" onClick={() => setSelectedCustomer(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="mt-3 flex items-center gap-2"><SegBadge seg={c.segment} size="md" /><span className="font-mono font-semibold tracking-widest">{c.code}</span></div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[['Recency', `${c.recency} days`], ['Frequency', `${c.frequency} orders`], ['Monetary', inr(c.monetary)]].map(([k, v]) => (
                <div key={k} className="rounded-xl p-2.5" style={{ border: '1px solid var(--border)' }}><div className="label">{k}</div><div className="mt-0.5 text-sm font-semibold">{v}</div></div>
              ))}
            </div>

            <div className="label mb-2 mt-5">Order timeline</div>
            <Timeline orders={detail.orders} first={result.health.firstDay} last={result.analysisDay} />

            <div className="label mb-2 mt-5">Top products</div>
            <div className="flex flex-wrap gap-1.5">{detail.top.map(([p, q]) => <span key={p} className="chip" style={{ border: '1px solid var(--border)' }}>{p} <span className="muted">×{q}</span></span>)}</div>

            <div className="label mb-2 mt-5 flex items-center gap-1.5"><Users size={13} /> Collaborative filtering</div>
            <RecList recs={models.cf(c.id, 4)} names={models.names} />
            <div className="label mb-2 mt-4 flex items-center gap-1.5"><Link2 size={13} /> Apriori (from purchase history)</div>
            <RecList recs={models.apriori(c.id, 4)} names={models.names} empty="No rule fires for this history." />
            <div className="mt-5 rounded-xl p-3 text-sm" style={{ background: SEGMENTS[c.segment].tint }}>
              <div className="flex items-center gap-1.5 font-medium" style={{ color: SEGMENTS[c.segment].color }}><Sparkles size={14} /> Suggested action</div>
              <div className="mt-1">{SEGMENTS[c.segment].action}</div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function Timeline({ orders, first, last }: { orders: { day: number; value: number }[]; first: number; last: number }) {
  const W = 380, H = 70;
  const span = Math.max(1, last - first);
  const maxV = Math.max(...orders.map((o) => o.value), 1);
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Orders over time">
      <line x1={0} x2={W} y1={H - 14} y2={H - 14} stroke="var(--border)" />
      {orders.map((o, i) => {
        const x = ((o.day - first) / span) * (W - 10) + 5;
        const h = 6 + (o.value / maxV) * (H - 26);
        return <motion.rect key={i} x={x - 2} width={4} rx={2} initial={{ y: H - 14, height: 0 }} animate={{ y: H - 14 - h, height: h }} transition={{ delay: i * 0.02 }} fill="var(--accent)" opacity={0.8} />;
      })}
      <text x={0} y={H - 1} fontSize={10} fill="var(--muted)">{dayToLabel(first)}</text>
      <text x={W} y={H - 1} fontSize={10} fill="var(--muted)" textAnchor="end">{dayToLabel(last)}</text>
    </svg>
  );
}

export function RecList({ recs, names, empty = 'No recommendations.' }: { recs: { product: number; reason: string }[]; names: string[]; empty?: string }) {
  if (!recs.length) return <div className="muted text-sm">{empty}</div>;
  return (
    <div className="space-y-1.5">
      {recs.map((r, i) => (
        <motion.div key={r.product} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} className="rounded-lg px-3 py-2" style={{ border: '1px solid var(--border)' }}>
          <div className="text-sm font-medium">{names[r.product]}</div>
          <div className="muted text-xs">{r.reason}</div>
        </motion.div>
      ))}
    </div>
  );
}
