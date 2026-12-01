// Animated explainers. Each one is a short, presenter-friendly story with Back/Next controls.
import { motion, AnimatePresence } from 'framer-motion';
import ExplainPlayer from './components/ExplainPlayer';
import type { SegmentedCustomer, Txn } from './lib/types';
import { SEGMENTS } from './lib/rfm';
import { dayToLabel, inr } from './lib/util';
import { ScorePill, SegBadge } from './components/ui';

const spring = { type: 'spring' as const, stiffness: 260, damping: 26 };

/* ---------------------------------------------------------------- Data -> RFM */

export function RFMExplainer({ open, onClose, customer, txns, all, analysisDay }: {
  open: boolean; onClose: () => void; customer: SegmentedCustomer | undefined; txns: Txn[]; all: SegmentedCustomer[]; analysisDay: number;
}) {
  if (!customer) return null;
  const inv = new Map<string, { day: number; value: number; items: number }>();
  for (const t of txns) {
    if (t.customer_id !== customer.id) continue;
    const v = inv.get(t.invoice_id) ?? { day: t.day, value: 0, items: 0 };
    v.value += t.quantity * t.unit_price; v.items++;
    inv.set(t.invoice_id, v);
  }
  const invoices = [...inv.entries()].sort((a, b) => b[1].day - a[1].day);
  const shown = invoices.slice(0, 7);
  const steps = [
    { title: 'Start with raw purchase rows', text: <>This is {customer.name ?? customer.id}'s purchase history: {invoices.length} orders. Each row is one invoice with its date and value.</> },
    { title: 'Recency: how long since the last purchase?', text: <>The latest order was on {dayToLabel(customer.lastDay)}. Counting to the analysis date ({dayToLabel(analysisDay)}) gives <b>R = {customer.recency} days</b>. Fewer days is better.</> },
    { title: 'Frequency: how many orders?', text: <>We count distinct invoices: <b>F = {customer.frequency} orders</b>.</> },
    { title: 'Monetary: how much spent in total?', text: <>We add up every order: <b>M = {inr(customer.monetary)}</b>.</> },
    { title: 'Turn each number into a 1–5 score', text: <>All customers are ranked and split into five equal groups. Top 20% gets 5, bottom 20% gets 1. For recency the order is flipped, so the most recent buyers get 5.</> },
    { title: 'Code and segment', text: <>The three scores form the RFM code <b>{customer.code}</b>. On the 2x2 matrix this customer lands in <b>{SEGMENTS[customer.segment].name}</b>: {SEGMENTS[customer.segment].blurb.toLowerCase()}</> },
  ];
  const rank = (key: 'recency' | 'frequency' | 'monetary') => {
    const vals = all.map((c) => c[key]).sort((a, b) => a - b);
    const pos = vals.findIndex((v) => v >= customer[key]);
    const p = pos / Math.max(1, vals.length - 1);
    return key === 'recency' ? 1 - p : p;
  };
  return (
    <ExplainPlayer open={open} onClose={onClose} title="How raw data becomes RFM" steps={steps} visual={(s) => (
      <div className="grid h-full grid-cols-1 gap-4 p-5 md:grid-cols-[1.2fr_1fr]">
        <div>
          <div className="label mb-2">Orders (latest first)</div>
          <div className="space-y-1.5">
            {shown.map(([id, v], i) => {
              const hl = (s === 1 && i === 0) || s === 2 || s === 3;
              return (
                <motion.div key={id} layout initial={{ opacity: 0, x: -20 }} animate={{ opacity: s >= 4 ? 0.35 : 1, x: 0, scale: hl ? 1.02 : 1 }} transition={{ ...spring, delay: open && s === 0 ? i * 0.07 : 0 }}
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-sm"
                  style={{ background: 'var(--card-solid)', border: `1px solid ${hl ? 'var(--accent)' : 'var(--border)'}` }}>
                  <span className="tabular-nums" style={{ fontWeight: s === 1 && i === 0 ? 600 : 400 }}>{dayToLabel(v.day)}</span>
                  <span className="muted text-xs">{id} · {v.items} items</span>
                  <span className="tabular-nums" style={{ color: s === 3 ? 'var(--accent)' : undefined, fontWeight: s === 3 ? 600 : 400 }}>{inr(v.value)}</span>
                  {s === 2 && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="ml-2 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold text-white" style={{ background: 'var(--accent)' }}>{invoices.length - i}</motion.span>}
                </motion.div>
              );
            })}
            {invoices.length > shown.length && <div className="muted pl-3 text-xs">+ {invoices.length - shown.length} older orders</div>}
          </div>
        </div>
        <div className="flex flex-col justify-center gap-3">
          {([
            ['R', 'Recency', `${customer.recency} days`, customer.r, 1, 'recency'],
            ['F', 'Frequency', `${customer.frequency} orders`, customer.f, 2, 'frequency'],
            ['M', 'Monetary', inr(customer.monetary), customer.m, 3, 'monetary'],
          ] as const).map(([k, label, value, score, appear, key]) => (
            <AnimatePresence key={k}>
              {s >= appear && (
                <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={spring} className="rounded-xl px-4 py-3" style={{ background: 'var(--card-solid)', border: '1px solid var(--border)' }}>
                  <div className="flex items-center justify-between">
                    <span className="text-sm"><b className="text-lg" style={{ color: 'var(--accent)' }}>{k}</b> <span className="muted">{label}</span></span>
                    <span className="flex items-center gap-2 text-lg font-semibold tabular-nums">{value}{s >= 4 && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring}><ScorePill v={score} /></motion.span>}</span>
                  </div>
                  {s >= 4 && (
                    <div className="relative mt-2 h-2 rounded-full" style={{ background: 'linear-gradient(90deg,#ef4444,#f97316,#eab308,#22c55e,#10b981)', opacity: 0.85 }}>
                      <motion.span initial={{ left: '0%' }} animate={{ left: `${rank(key) * 100}%` }} transition={{ ...spring, delay: 0.2 }} className="absolute -top-1 h-4 w-1.5 -translate-x-1/2 rounded-full" style={{ background: 'var(--text)' }} />
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          ))}
          <AnimatePresence>
            {s >= 5 && (
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={spring} className="flex items-center justify-between rounded-xl px-4 py-3" style={{ background: SEGMENTS[customer.segment].tint, border: `1px solid ${SEGMENTS[customer.segment].color}` }}>
                <span className="text-sm">RFM code <b className="text-xl tabular-nums tracking-widest">{customer.code}</b></span>
                <SegBadge seg={customer.segment} size="md" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    )} />
  );
}

/* ---------------------------------------------------------------- Apriori */

const TOY = [
  ['Bread', 'Milk', 'Butter'],
  ['Bread', 'Milk'],
  ['Bread', 'Milk', 'Eggs'],
  ['Tea', 'Biscuits'],
  ['Tea', 'Eggs'],
  ['Bread', 'Butter'],
];

export function AprioriExplainer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const steps = [
    { title: 'Each invoice is a basket', text: 'Here are 6 small baskets. Apriori looks for products that keep showing up together.' },
    { title: 'How often does Bread appear?', text: <>Bread is in 4 of 6 baskets. <b>Support(Bread) = 4/6 = 67%</b>.</> },
    { title: 'Support: Bread and Milk together', text: <>Bread and Milk appear together in 3 of 6 baskets. <b>Support = 3/6 = 50%</b>. Apriori only keeps sets above the minimum support, so rare combinations are dropped early.</> },
    { title: 'Confidence: if Bread, how often Milk?', text: <>Of the 4 baskets with Bread, 3 also have Milk. <b>Confidence = 3/4 = 75%</b>.</> },
    { title: 'Lift: better than chance?', text: <>Milk alone is in 3 of 6 baskets (50%). With Bread it jumps to 75%. <b>Lift = 75% ÷ 50% = 1.5</b>: Milk is 1.5× more likely when Bread is in the basket. Lift above 1 means a real link.</> },
    { title: 'The rule becomes a recommendation', text: <>Rule <b>Bread → Milk</b>. When a shopper puts Bread in the cart, the "Did you forget?" widget suggests Milk.</> },
  ];
  const isHL = (b: string[], s: number) => {
    if (s === 1 || s === 3) return b.includes('Bread');
    if (s === 2) return b.includes('Bread') && b.includes('Milk');
    if (s === 4) return b.includes('Milk');
    return false;
  };
  const metric = [null, ['Support(Bread)', '4 / 6', '67%'], ['Support(Bread, Milk)', '3 / 6', '50%'], ['Confidence(Bread → Milk)', '3 / 4', '75%'], ['Lift(Bread → Milk)', '75% ÷ 50%', '1.5×'], ['Rule', 'Bread → Milk', 'recommend']] as const;
  return (
    <ExplainPlayer open={open} onClose={onClose} title="How Apriori finds products bought together" steps={steps} visual={(s) => (
      <div className="grid gap-4 p-5 md:grid-cols-[1.4fr_1fr]">
        <div className="grid grid-cols-2 gap-2.5">
          {TOY.map((b, i) => {
            const hl = isHL(b, s);
            return (
              <motion.div key={i} initial={{ opacity: 0, y: 12 }} animate={{ opacity: s > 0 && !hl ? 0.35 : 1, y: 0, scale: hl ? 1.03 : 1 }} transition={{ ...spring, delay: s === 0 ? i * 0.08 : 0 }}
                className="rounded-xl p-2.5" style={{ background: 'var(--card-solid)', border: `1.5px solid ${hl ? 'var(--accent)' : 'var(--border)'}` }}>
                <div className="muted mb-1.5 text-[11px]">Basket {i + 1}</div>
                <div className="flex flex-wrap gap-1">
                  {b.map((p) => {
                    const key = (s === 1 || s === 3) ? p === 'Bread' || (s === 3 && p === 'Milk' && b.includes('Bread')) : s === 2 ? p === 'Bread' || p === 'Milk' : s === 4 ? p === 'Milk' : s === 5 ? p === 'Bread' || p === 'Milk' : false;
                    return <span key={p} className="chip" style={key ? { background: 'var(--accent)', color: 'white' } : { background: 'color-mix(in srgb, var(--muted) 14%, transparent)' }}>{p}</span>;
                  })}
                </div>
              </motion.div>
            );
          })}
        </div>
        <div className="flex flex-col justify-center">
          <AnimatePresence mode="wait">
            {metric[s] ? (
              <motion.div key={s} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={spring} className="rounded-2xl p-5 text-center" style={{ background: 'var(--card-solid)', border: '1px solid var(--border)' }}>
                <div className="label">{metric[s]![0]}</div>
                <div className="muted mt-3 text-lg tabular-nums">{metric[s]![1]}</div>
                <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring, delay: 0.25 }} className="mt-1 text-4xl font-bold tabular-nums" style={{ color: 'var(--accent)' }}>{metric[s]![2]}</motion.div>
                {s === 5 && <div className="mt-3 text-sm">🛒 Bread in cart → suggest <b>Milk</b></div>}
              </motion.div>
            ) : (
              <motion.div key="intro" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="muted text-center text-sm">6 baskets · 6 products</motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    )} />
  );
}

/* ---------------------------------------------------------------- Collaborative filtering */

const CF_PRODUCTS = ['Pasta', 'Pasta Sauce', 'Cheese', 'Shampoo'];
const CF_GRID: [string, number[]][] = [
  ['Aarav', [1, 1, 1, 0]],
  ['Meera', [1, 1, 0, 0]],
  ['Kabir', [1, 1, 0, 1]],
  ['Diya', [1, 0, 1, 0]],
  ['Rohan', [0, 0, 0, 1]],
];
const CF_SIMS = [['Pasta Sauce', 0.87], ['Cheese', 0.71], ['Shampoo', 0.35]] as const;

export function CFExplainer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const steps = [
    { title: 'Who bought what', text: 'Each row is a customer, each column a product. A filled cell means the customer bought it. No basket timing is needed, only customer history.' },
    { title: 'Compare two product columns', text: <>Pasta and Pasta Sauce are bought by mostly the <b>same people</b> (3 shared buyers). Cosine similarity measures this overlap from 0 (no overlap) to 1 (identical buyers): here <b>0.87</b>.</> },
    { title: 'Do it for every pair', text: 'Repeating this for every pair gives a similarity table. Pasta is close to Pasta Sauce (0.87) and Cheese (0.71), and far from Shampoo (0.35).' },
    { title: 'Recommend for a new shopper', text: <>Riya has bought only Pasta. We rank the products she has <b>not</b> bought by their similarity to Pasta. Top pick: <b>Pasta Sauce</b>, "because you buy Pasta". With more history, scores from all her products are added up.</> },
  ];
  return (
    <ExplainPlayer open={open} onClose={onClose} title="How collaborative filtering recommends" steps={steps} visual={(s) => (
      <div className="grid gap-5 p-5 md:grid-cols-[1.3fr_1fr]">
        <table className="w-full table-fixed border-separate" style={{ borderSpacing: 6 }}>
          <colgroup><col style={{ width: 96 }} />{CF_PRODUCTS.map((p) => <col key={p} />)}</colgroup>
          <thead>
            <tr><th />{CF_PRODUCTS.map((p, j) => <th key={p} className="text-xs font-semibold" style={{ color: s >= 1 && s <= 2 && (j === 0 || j === (s === 1 ? 1 : -1)) ? 'var(--accent)' : 'var(--muted)' }}>{p}</th>)}</tr>
          </thead>
          <tbody>
            {[...CF_GRID, ...(s >= 3 ? [['Riya (new)', [1, -1, -1, -1]] as [string, number[]]] : [])].map(([name, row], i) => (
              <motion.tr key={name} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ ...spring, delay: s === 0 ? i * 0.07 : 0 }}>
                <td className="pr-2 text-right text-sm" style={{ fontWeight: name.startsWith('Riya') ? 600 : 400 }}>{name}</td>
                {row.map((v, j) => {
                  const colHL = s === 1 && (j === 0 || j === 1);
                  const shared = s === 1 && row[0] === 1 && row[1] === 1;
                  const fill = v === 1 ? (shared ? 'var(--accent)' : colHL ? 'color-mix(in srgb, var(--accent) 55%, transparent)' : 'color-mix(in srgb, var(--accent) 35%, transparent)') : 'transparent';
                  return (
                    <td key={j}>
                      <motion.div animate={{ scale: shared && v === 1 ? 1.08 : 1 }} className="mx-auto flex h-9 w-full items-center justify-center rounded-lg text-xs font-semibold"
                        style={{ background: fill, border: '1px solid var(--border)', color: v === 1 ? 'white' : 'var(--muted)' }}>
                        {v === 1 ? '✓' : v === -1 ? '?' : ''}
                      </motion.div>
                    </td>
                  );
                })}
              </motion.tr>
            ))}
          </tbody>
        </table>
        <div className="flex flex-col justify-center gap-2.5">
          {s >= 1 && <div className="label">{s >= 3 ? 'Ranked for Riya (bought Pasta)' : 'Similarity to Pasta'}</div>}
          {CF_SIMS.map(([p, v], i) => (
            (s >= 2 || (s === 1 && i === 0)) && (
              <motion.div key={p} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ ...spring, delay: i * 0.12 }}
                className="rounded-xl px-3 py-2" style={{ background: 'var(--card-solid)', border: `1.5px solid ${s >= 3 && i === 0 ? '#10b981' : 'var(--border)'}` }}>
                <div className="flex justify-between text-sm"><span>{s >= 3 && i === 0 ? '⭐ ' : ''}{p}</span><b className="tabular-nums">{v.toFixed(2)}</b></div>
                <div className="mt-1.5 h-1.5 rounded-full" style={{ background: 'var(--border)' }}>
                  <motion.div initial={{ width: 0 }} animate={{ width: `${v * 100}%` }} transition={{ duration: 0.8, delay: 0.15 + i * 0.12 }} className="h-full rounded-full" style={{ background: s >= 3 && i === 0 ? '#10b981' : 'var(--accent)' }} />
                </div>
              </motion.div>
            )
          ))}
        </div>
      </div>
    )} />
  );
}

/* ---------------------------------------------------------------- Store */

export function StoreExplainer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const steps = [
    { title: 'Pick a shopper', text: 'The badge shows their RFM segment, and the offer from that segment\'s action card.' },
    { title: '"Recommended for you" uses collaborative filtering', text: 'The top row is built from this shopper\'s whole history: products that similar customers buy.' },
    { title: '"Did you forget?" uses Apriori', text: 'Every item added to the cart fires the matching rules. The top 3 missing items appear with their rule and lift.' },
    { title: 'Checkout updates RFM live', text: 'The order is added to the data. Recency, frequency and spend update, and if the shopper changes segment the move is logged and shown on the Manager matrix.' },
  ];
  const items = ['Bread', 'Butter'];
  return (
    <ExplainPlayer open={open} onClose={onClose} title="How the live store uses the models" steps={steps} visual={(s) => (
      <div className="grid gap-4 p-6 md:grid-cols-3">
        <motion.div animate={{ opacity: s === 0 || s === 3 ? 1 : 0.45 }} className="rounded-2xl p-4" style={{ background: 'var(--card-solid)', border: '1px solid var(--border)' }}>
          <div className="label mb-2">Shopper</div>
          <div className="font-semibold">Meera Iyer · C014</div>
          <div className="mt-2"><SegBadge seg={s >= 3 ? 'champions' : 'atrisk'} size="md" /></div>
          {s >= 3 && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="muted mt-2 text-xs">Moved At Risk → Champions after checkout</motion.div>}
        </motion.div>
        <motion.div animate={{ opacity: s === 1 ? 1 : 0.45 }} className="rounded-2xl p-4" style={{ background: 'var(--card-solid)', border: '1px solid var(--border)' }}>
          <div className="label mb-2">Recommended for you</div>
          {['Pasta Sauce', 'Cheese', 'Oats'].map((p, i) => (
            <motion.div key={p} initial={{ opacity: 0, y: 6 }} animate={{ opacity: s >= 1 ? 1 : 0.3, y: 0 }} transition={{ delay: i * 0.1 }} className="mb-1.5 rounded-lg px-3 py-1.5 text-sm" style={{ border: '1px solid var(--border)' }}>{p}</motion.div>
          ))}
        </motion.div>
        <motion.div animate={{ opacity: s >= 2 ? 1 : 0.45 }} className="rounded-2xl p-4" style={{ background: 'var(--card-solid)', border: '1px solid var(--border)' }}>
          <div className="label mb-2">Cart</div>
          {items.map((p) => <div key={p} className="mb-1.5 rounded-lg px-3 py-1.5 text-sm" style={{ border: '1px solid var(--border)' }}>{p}</div>)}
          <div className="label mb-2 mt-3">Did you forget?</div>
          <AnimatePresence>
            {s >= 2 && (
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="rounded-lg px-3 py-1.5 text-sm" style={{ border: '1.5px solid var(--accent)' }}>
                Milk <span className="muted text-xs">· rule Bread + Butter → Milk</span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    )} />
  );
}

/* ---------------------------------------------------------------- Live traffic */

const LIVE_ORDERS = [
  { id: 'C014', items: 'Bread, Milk' },
  { id: 'C052', items: 'Rice (5kg), Toor Dal' },
  { id: 'C003', items: 'Pasta, Pasta Sauce' },
  { id: 'C071', items: 'Chips, Soft Drink' },
];

export function LiveExplainer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const steps = [
    { title: 'The store is open: orders keep arriving', text: <>Real shops never stop selling, so data never stops growing. Big Data calls this <b>velocity</b>. This switch imitates it: a few new orders arrive every second while you watch.</> },
    { title: 'The orders are simulated, but realistic', text: <>We have no real live feed, so each order is generated from our own data: an existing customer (frequent buyers come back more often) re-buys products they usually buy, and the basket grows along Apriori rules such as Bread → Milk. About 1 in 12 orders is from a brand-new customer.</> },
    { title: 'Each order updates RFM straight away', text: <>The customer's <b>Recency</b> resets to 1 day, <b>Frequency</b> goes up by one order and <b>Monetary</b> goes up by the order value. Their scores are recalculated on the spot.</> },
    { title: 'Customers move between segments', text: <>If the new numbers cross the median lines, the customer changes box, e.g. an At Risk customer who comes back becomes a Champion. The dot moves on the RFM Matrix and the move is logged.</> },
    { title: 'Recommenders retrain every 30 seconds', text: <>Apriori rules and product similarities are recalculated on the bigger data, so recommendations stay fresh. The top bar shows orders, revenue per minute and the segment mix as it shifts.</> },
  ];
  const quad = (s: number) => (s >= 3 ? { x: 168, y: 32 } : { x: 40, y: 32 });
  return (
    <ExplainPlayer open={open} onClose={onClose} title="What “Live traffic” does" steps={steps} stepMs={6000} visual={(s) => (
      <div className="grid h-full gap-5 p-6 md:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col justify-center gap-2">
          <div className="label">Incoming orders</div>
          {LIVE_ORDERS.map((o, i) => (
            <motion.div key={o.id} initial={{ opacity: 0, x: -40 }} animate={{ opacity: s >= 2 && i > 0 ? 0.35 : 1, x: 0 }} transition={{ ...spring, delay: s === 0 ? i * 0.35 : 0 }}
              className="flex items-center justify-between rounded-xl px-3 py-2 text-sm" style={{ background: 'var(--card-solid)', border: `1.5px solid ${s >= 1 && i === 0 ? 'var(--accent)' : 'var(--border)'}` }}>
              <span><b>{o.id}</b> <span className="muted">bought</span> {o.items}</span>
              {s === 1 && i === 0 && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="chip" style={{ background: 'color-mix(in srgb, var(--accent) 14%, transparent)', color: 'var(--accent)' }}>usual items + rule</motion.span>}
            </motion.div>
          ))}
          {s === 0 && (
            <motion.div className="muted mt-1 flex items-center gap-2 text-xs" animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 1.6 }}>
              <span className="h-2 w-2 rounded-full bg-rose-500" /> new orders every second…
            </motion.div>
          )}
        </div>
        <div className="flex flex-col justify-center gap-3">
          <AnimatePresence mode="wait">
            {s <= 2 ? (
              <motion.div key="rfm" initial={{ opacity: 0, y: 10 }} animate={{ opacity: s >= 2 ? 1 : 0.35, y: 0 }} exit={{ opacity: 0 }} className="rounded-2xl p-4" style={{ background: 'var(--card-solid)', border: '1px solid var(--border)' }}>
                <div className="label mb-2">C014 · RFM</div>
                {([['Recency', '140 days', '1 day'], ['Frequency', '7 orders', '8 orders'], ['Monetary', '₹4,620', '₹4,697']] as const).map(([k, a, b]) => (
                  <div key={k} className="flex items-center justify-between py-1 text-sm">
                    <span className="muted">{k}</span>
                    <span className="tabular-nums">
                      <span style={{ textDecoration: s >= 2 ? 'line-through' : 'none', opacity: s >= 2 ? 0.5 : 1 }}>{a}</span>
                      {s >= 2 && <motion.b initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="ml-2" style={{ color: 'var(--accent)' }}>{b}</motion.b>}
                    </span>
                  </div>
                ))}
              </motion.div>
            ) : s === 3 ? (
              <motion.div key="quad" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <svg viewBox="0 0 240 150" className="w-full" role="img" aria-label="Customer moving from At Risk to Champions">
                  <rect x="0" y="0" width="120" height="75" fill={SEGMENTS.atrisk.tint} /><rect x="120" y="0" width="120" height="75" fill={SEGMENTS.champions.tint} />
                  <rect x="0" y="75" width="120" height="75" fill={SEGMENTS.lost.tint} /><rect x="120" y="75" width="120" height="75" fill={SEGMENTS.newp.tint} />
                  <text x="8" y="16" fontSize="10" fill={SEGMENTS.atrisk.color} fontWeight="600">At Risk</text>
                  <text x="232" y="16" fontSize="10" fill={SEGMENTS.champions.color} fontWeight="600" textAnchor="end">Champions</text>
                  <text x="8" y="142" fontSize="10" fill={SEGMENTS.lost.color} fontWeight="600">Lost</text>
                  <text x="232" y="142" fontSize="10" fill={SEGMENTS.newp.color} fontWeight="600" textAnchor="end">New</text>
                  <motion.circle r="8" initial={{ cx: 40, cy: 40, fill: SEGMENTS.atrisk.color }} animate={{ cx: quad(s).x + 30, cy: quad(s).y + 10, fill: SEGMENTS.champions.color }} transition={{ duration: 1.2, delay: 0.4, ease: 'easeInOut' }} />
                  <text x="120" y="88" fontSize="9" fill="var(--muted)" textAnchor="middle">C014 comes back → moves box</text>
                </svg>
              </motion.div>
            ) : (
              <motion.div key="kpi" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-2">
                {[['Orders this session', '128'], ['Revenue / min', '₹9,380'], ['Models retrained', 'every 30 s']].map(([k, v], i) => (
                  <motion.div key={k} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.15 }} className="flex justify-between rounded-xl px-4 py-2.5 text-sm" style={{ background: 'var(--card-solid)', border: '1px solid var(--border)' }}>
                    <span className="muted">{k}</span><b className="tabular-nums">{v}</b>
                  </motion.div>
                ))}
                <div className="flex h-2 overflow-hidden rounded-full">
                  {(['champions', 'atrisk', 'newp', 'lost'] as const).map((k, i) => <motion.span key={k} className="h-full" style={{ background: SEGMENTS[k].color }} initial={{ width: '25%' }} animate={{ width: ['38%', '14%', '22%', '26%'][i] }} transition={{ duration: 1.5 }} />)}
                </div>
                <div className="muted text-xs">Segment mix shifting as orders arrive (illustration)</div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    )} />
  );
}
