import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Minus, ShoppingCart, Sparkles, Lightbulb, Search, X, CheckCircle2, Croissant, Milk, Cookie, Wheat, Apple, Sparkle, Package, ArrowRightLeft, Trash2 } from 'lucide-react';
import { useApp } from '../state';
import { Card, SectionHeader, SegBadge, ExplainButton } from '../components/ui';
import { useModels } from '../useRecs';
import { StoreExplainer } from '../explainers';
import { SEGMENTS } from '../lib/rfm';
import { nextInvoiceId } from '../lib/traffic';
import type { SegKey, Txn } from '../lib/types';
import { inr } from '../lib/util';

const CAT_ICON: Record<string, typeof Milk> = { Bakery: Croissant, Dairy: Milk, 'Snacks & beverages': Cookie, 'Snacks & Beverages': Cookie, Staples: Wheat, 'Fruits & vegetables': Apple, 'Fruits & Vegetables': Apple, 'Personal care': Sparkle, 'Personal Care': Sparkle };
const CAT_HUE = ['#f59e0b', '#3b82f6', '#ec4899', '#a16207', '#10b981', '#8b5cf6', '#06b6d4', '#ef4444'];
const NEW_ID = '__new__';

export default function StoreView() {
  const { segmented, segmentById, result, addOrder, moves } = useApp();
  const models = useModels();
  const products = result!.products;
  const cats = useMemo(() => [...new Set(products.map((p) => p.category))], [products]);
  const options = useMemo(() => [...segmented].sort((a, b) => a.id.localeCompare(b.id)), [segmented]);
  const [shopper, setShopper] = useState(() => segmented.find((c) => c.segment === 'atrisk')?.id ?? options[0]?.id ?? NEW_ID);
  const [newCount, setNewCount] = useState(1);
  const [cart, setCart] = useState<Map<number, number>>(new Map());
  const [cat, setCat] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [why, setWhy] = useState(false);
  const [explain, setExplain] = useState(false);
  const [toast, setToast] = useState<{ id: string; value: number; before: SegKey | null; after?: SegKey } | null>(null);
  const [justAdded, setJustAdded] = useState<number | null>(null);

  const newId = `NEW-S${String(newCount).padStart(2, '0')}`;
  const cid = shopper === NEW_ID ? newId : shopper;
  const cust = segmentById.get(cid);
  const cartSet = useMemo(() => new Set(cart.keys()), [cart]);
  const forYou = models.cf(cid, 5, cartSet);
  const forgot = models.cart(cartSet, 3);
  const total = [...cart.entries()].reduce((a, [p, n]) => a + products[p].price * n, 0);

  const add = (p: number) => {
    setCart((c) => new Map(c).set(p, (c.get(p) ?? 0) + 1));
    setJustAdded(p);
    setTimeout(() => setJustAdded((x) => (x === p ? null : x)), 700);
  };
  const dec = (p: number) => setCart((c) => {
    const n = new Map(c);
    const v = (n.get(p) ?? 0) - 1;
    if (v <= 0) n.delete(p); else n.set(p, v);
    return n;
  });

  const checkout = () => {
    if (!cart.size) return;
    const invoice = nextInvoiceId();
    const lines: Txn[] = [...cart.entries()].map(([p, n]) => ({
      customer_id: cid, customer_name: cust?.name ?? 'New shopper', city: cust?.city, invoice_id: invoice,
      day: result!.analysisDay - 1, product: products[p].name, category: products[p].category, quantity: n, unit_price: products[p].price,
    }));
    setToast({ id: cid, value: total, before: cust?.segment ?? null });
    addOrder(lines, 'store');
    setCart(new Map());
    if (shopper === NEW_ID) { setShopper(cid); setNewCount((n) => n + 1); }
  };
  // resolve the toast once the new RFM values are in
  useEffect(() => {
    if (toast && !toast.after) {
      const now = segmentById.get(toast.id);
      if (now) setToast((t) => (t ? { ...t, after: now.segment } : t));
    }
  }, [segmentById, toast]);
  useEffect(() => { if (toast?.after) { const t = setTimeout(() => setToast(null), 5000); return () => clearTimeout(t); } }, [toast?.after]);

  const visible = products.map((p, i) => ({ ...p, i })).filter((p) => (!cat || p.category === cat) && (!q || p.name.toLowerCase().includes(q.toLowerCase())));
  const Icon = (category: string) => CAT_ICON[category] ?? Package;
  const hue = (category: string) => CAT_HUE[cats.indexOf(category) % CAT_HUE.length];

  return (
    <div className="space-y-5">
      <SectionHeader title="Live Store Simulator" subtitle="Shop as any customer. “Recommended for you” uses collaborative filtering on their history; “Did you forget?” uses Apriori on the cart. Checkout updates RFM live."
        actions={<ExplainButton onClick={() => setExplain(true)} />} />
      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <Card>
            <div className="mb-3 flex items-center gap-2"><Sparkles size={17} style={{ color: 'var(--accent)' }} /><h3 className="font-semibold">Recommended for you</h3><span className="muted text-xs">· collaborative filtering</span></div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
              <AnimatePresence mode="popLayout">
                {forYou.map((r, i) => {
                  const p = products[r.product];
                  const I = Icon(p.category);
                  return (
                    <motion.div layout key={`${cid}-${r.product}`} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ delay: i * 0.05 }}
                      className="flex flex-col rounded-xl p-3" style={{ border: '1px solid var(--border)', background: 'var(--card-solid)' }}>
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ background: `${hue(p.category)}22`, color: hue(p.category) }}><I size={18} /></div>
                      <div className="mt-2 text-sm font-medium leading-tight">{p.name}</div>
                      <div className="muted mt-0.5 line-clamp-2 text-[11px] leading-snug">{r.reason}</div>
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <span className="text-sm tabular-nums">{inr(p.price)}</span>
                        <button className="btn-primary !px-2 !py-1" aria-label={`Add ${p.name}`} onClick={() => add(r.product)}><Plus size={14} /></button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </Card>
          <Card>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <div className="relative w-56">
                <Search size={15} className="muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input className="input !pl-9" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
              <button className="chip" onClick={() => setCat(null)} style={!cat ? { background: 'var(--accent)', color: 'white' } : { border: '1px solid var(--border)' }}>All</button>
              {cats.map((c) => <button key={c} className="chip" onClick={() => setCat(c)} style={cat === c ? { background: hue(c), color: 'white' } : { border: '1px solid var(--border)' }}>{c}</button>)}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {visible.map((p) => {
                const I = Icon(p.category);
                const inCart = cart.get(p.i) ?? 0;
                return (
                  <motion.div key={p.name} layout whileHover={{ y: -2 }} className="flex items-center gap-3 rounded-xl p-3" style={{ border: `1px solid ${inCart ? 'var(--accent)' : 'var(--border)'}`, background: 'var(--card-solid)' }}>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" style={{ background: `${hue(p.category)}22`, color: hue(p.category) }}><I size={18} /></div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{p.name}</div>
                      <div className="muted text-xs tabular-nums">{inr(p.price)}</div>
                    </div>
                    <button className="btn-ghost !px-2 !py-1" aria-label={`Add ${p.name}`} onClick={() => add(p.i)}>
                      {inCart ? <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>{inCart}</span> : <Plus size={14} />}
                    </button>
                  </motion.div>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <Card>
            <div className="label mb-1.5">Shopping as</div>
            <select className="input" value={shopper} onChange={(e) => { setShopper(e.target.value); setCart(new Map()); }}>
              <option value={NEW_ID}>＋ New customer (no history)</option>
              {options.map((c) => <option key={c.id} value={c.id}>{c.id}{c.name ? ` · ${c.name}` : ''} — {SEGMENTS[c.segment].short}</option>)}
            </select>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {cust ? <><SegBadge seg={cust.segment} size="md" /><span className="muted text-sm">RFM {cust.code} · {cust.recency}d · {cust.frequency} orders</span></> : <span className="chip" style={{ border: '1px solid var(--border)' }}>New customer · no history yet</span>}
            </div>
            {cust && (
              <div className="mt-3 rounded-xl p-3 text-xs leading-relaxed" style={{ background: SEGMENTS[cust.segment].tint }}>
                <b style={{ color: SEGMENTS[cust.segment].color }}>Offer for this segment:</b> {SEGMENTS[cust.segment].action}
              </div>
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-semibold"><ShoppingCart size={17} /> Cart</h3>
              {cart.size > 0 && <button className="muted flex items-center gap-1 text-xs" onClick={() => setCart(new Map())}><Trash2 size={13} /> Clear</button>}
            </div>
            <div className="mt-3 space-y-1.5">
              <AnimatePresence initial={false}>
                {[...cart.entries()].map(([p, n]) => (
                  <motion.div key={p} layout initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0, scale: justAdded === p ? [1, 1.04, 1] : 1 }} exit={{ opacity: 0, x: -20 }}
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-sm" style={{ border: '1px solid var(--border)' }}>
                    <span className="font-medium">{products[p].name}</span>
                    <span className="flex items-center gap-2">
                      <button aria-label="Remove one" onClick={() => dec(p)} className="muted"><Minus size={14} /></button>
                      <span className="w-4 text-center tabular-nums">{n}</span>
                      <button aria-label="Add one" onClick={() => add(p)} className="muted"><Plus size={14} /></button>
                      <span className="w-16 text-right tabular-nums">{inr(products[p].price * n)}</span>
                    </span>
                  </motion.div>
                ))}
              </AnimatePresence>
              {!cart.size && <div className="muted rounded-lg border border-dashed px-3 py-6 text-center text-sm" style={{ borderColor: 'var(--border)' }}>Add products to see “Did you forget?” suggestions.</div>}
            </div>

            <div className="mt-4 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-semibold"><Lightbulb size={16} className="text-amber-500" /> Did you forget?</span>
              <label className="muted flex items-center gap-1.5 text-xs"><input type="checkbox" checked={why} onChange={(e) => setWhy(e.target.checked)} className="accent-[var(--accent)]" /> Why this?</label>
            </div>
            <div className="mt-2 space-y-1.5">
              <AnimatePresence mode="popLayout">
                {forgot.map((r) => (
                  <motion.div layout key={r.product} initial={{ opacity: 0, y: -8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}
                    className="rounded-lg px-3 py-2" style={{ border: '1.5px solid color-mix(in srgb, var(--accent) 55%, transparent)', background: 'color-mix(in srgb, var(--accent) 6%, transparent)' }}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{products[r.product].name} <span className="muted text-xs tabular-nums">{inr(products[r.product].price)}</span></span>
                      <button className="btn-primary !px-2 !py-1 text-xs" onClick={() => add(r.product)}><Plus size={13} /> Add</button>
                    </div>
                    <div className="muted mt-0.5 text-xs">{r.reason}</div>
                    <AnimatePresence>{why && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="mt-1 overflow-hidden text-xs">{r.detail}</motion.div>}</AnimatePresence>
                  </motion.div>
                ))}
              </AnimatePresence>
              {cart.size > 0 && !forgot.length && <div className="muted text-xs">No rule fires for this cart yet. Try adding Bread, Pasta or Chips.</div>}
            </div>

            <div className="mt-4 flex items-center justify-between border-t pt-3" style={{ borderColor: 'var(--border)' }}>
              <span className="muted text-sm">Total</span><span className="text-lg font-semibold tabular-nums">{inr(total)}</span>
            </div>
            <button className="btn-primary mt-3 w-full !py-2.5" disabled={!cart.size} onClick={checkout}><CheckCircle2 size={16} /> Checkout</button>
          </Card>

          {moves.length > 0 && (
            <Card>
              <h3 className="mb-2 flex items-center gap-2 font-semibold"><ArrowRightLeft size={16} /> Segment moves</h3>
              <div className="max-h-48 space-y-1 overflow-y-auto text-xs">
                {moves.slice(0, 20).map((m) => (
                  <div key={`${m.id}-${m.at}`} className="flex items-center justify-between gap-2">
                    <span><b>{m.id}</b> <span className="muted">{m.source === 'store' ? 'checkout' : 'live'}</span></span>
                    <span>{m.from ? <span style={{ color: SEGMENTS[m.from].color }}>{SEGMENTS[m.from].short}</span> : <span className="muted">new</span>} → <b style={{ color: SEGMENTS[m.to].color }}>{SEGMENTS[m.to].short}</b></span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>

      <AnimatePresence>
        {toast?.after && (
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30 }} className="fixed bottom-6 left-1/2 z-50 w-[min(440px,92vw)] -translate-x-1/2 rounded-2xl p-4 shadow-2xl" style={{ background: 'var(--card-solid)', border: '1px solid var(--border)' }}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 font-semibold text-emerald-600"><CheckCircle2 size={16} /> Order placed · {inr(toast.value)}</div>
                <div className="mt-1 text-sm">
                  {toast.before === toast.after ? <>{toast.id} stays in <b style={{ color: SEGMENTS[toast.after].color }}>{SEGMENTS[toast.after].name}</b>. RFM values updated.</>
                    : <>{toast.id} moved {toast.before ? <b style={{ color: SEGMENTS[toast.before].color }}>{SEGMENTS[toast.before].name}</b> : 'in as a new customer'} → <b style={{ color: SEGMENTS[toast.after].color }}>{SEGMENTS[toast.after].name}</b></>}
                </div>
                <div className="muted mt-1 text-xs">Open Manager → RFM Matrix to see the dot in its new place.</div>
              </div>
              <button className="muted" onClick={() => setToast(null)} aria-label="Dismiss"><X size={15} /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <StoreExplainer open={explain} onClose={() => setExplain(false)} />
    </div>
  );
}
