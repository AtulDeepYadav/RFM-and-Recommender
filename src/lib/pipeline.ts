// The full analytics pipeline: clean -> RFM -> Apriori -> collaborative filtering -> evaluation.
// Pure functions: runs in the Web Worker, and can be called directly too.
import type { AprioriSettings, EvalRow, PipelineResult, ProductInfo, Txn, HealthReport } from './types';
import { computeRFM } from './rfm';
import { runApriori, aprioriRecommend } from './apriori';
import { itemSimilarity, cfRecommend, popularRecommend } from './cf';
import { median } from './util';

export const DEFAULT_SETTINGS: AprioriSettings = { minSupport: 0.02, minConfidence: 0.3, minLift: 1.2, maxLen: 3 };

export interface Indexed {
  products: ProductInfo[];
  index: Map<string, number>;
  baskets: number[][];
  basketCustomer: string[];
  basketDay: number[];
  history: Record<string, Record<number, number>>;
}

/** Build product list, per-invoice baskets and per-customer purchase counts. */
export function indexTxns(txns: Txn[], productOrder?: ProductInfo[]): Indexed {
  const index = new Map<string, number>();
  const cats: string[] = [];
  const prices: number[][] = [];
  if (productOrder) productOrder.forEach((p, i) => { index.set(p.name, i); cats[i] = p.category; prices[i] = []; });
  const inv = new Map<string, { set: Set<number>; cid: string; day: number }>();
  for (const t of txns) {
    let p = index.get(t.product);
    if (p === undefined) { p = index.size; index.set(t.product, p); cats[p] = t.category; prices[p] = []; }
    prices[p].push(t.unit_price);
    let b = inv.get(t.invoice_id);
    if (!b) { b = { set: new Set(), cid: t.customer_id, day: t.day }; inv.set(t.invoice_id, b); }
    b.set.add(p);
  }
  const P = index.size;
  const baskets: number[][] = [], basketCustomer: string[] = [], basketDay: number[] = [];
  const history: Record<string, Record<number, number>> = {};
  const buyers = Array.from({ length: P }, () => new Set<string>());
  const basketCount = new Int32Array(P);
  for (const b of inv.values()) {
    const arr = [...b.set].sort((x, y) => x - y);
    baskets.push(arr); basketCustomer.push(b.cid); basketDay.push(b.day);
    const h = (history[b.cid] ??= {});
    for (const p of arr) { h[p] = (h[p] ?? 0) + 1; buyers[p].add(b.cid); basketCount[p]++; }
  }
  const names = [...index.keys()];
  const products: ProductInfo[] = names.map((name, i) => ({
    name, category: cats[i] || 'Other',
    price: Math.round(median(prices[i].length ? prices[i] : [productOrder?.[i]?.price ?? 0])),
    buyers: buyers[i].size, baskets: basketCount[i],
  }));
  return { products, index, baskets, basketCustomer, basketDay, history };
}

/**
 * Offline test: hold out each customer's last invoice, train on the rest,
 * recommend 5 products the customer had not bought before, and check against what they actually bought.
 */
export function evaluate(ix: Indexed, settings: AprioriSettings, k = 5): EvalRow[] {
  const P = ix.products.length;
  const names = ix.products.map((p) => p.name);
  // last basket per customer
  const lastIdx = new Map<string, number>();
  ix.baskets.forEach((_, i) => {
    const c = ix.basketCustomer[i];
    const prev = lastIdx.get(c);
    if (prev === undefined || ix.basketDay[i] >= ix.basketDay[prev]) lastIdx.set(c, i);
  });
  const testSet = new Set(lastIdx.values());
  const trainBaskets: number[][] = [];
  const trainHistory: Record<string, Record<number, number>> = {};
  const popularity = new Array(P).fill(0);
  const buyerSeen: Set<string>[] = Array.from({ length: P }, () => new Set());
  ix.baskets.forEach((b, i) => {
    if (testSet.has(i)) return;
    trainBaskets.push(b);
    const c = ix.basketCustomer[i];
    const h = (trainHistory[c] ??= {});
    for (const p of b) { h[p] = (h[p] ?? 0) + 1; if (!buyerSeen[p].has(c)) { buyerSeen[p].add(c); popularity[p]++; } }
  });
  const rules = runApriori(trainBaskets, P, settings).rules;
  const sim = itemSimilarity(trainHistory, P);

  const methods = ['Popularity', 'Apriori', 'Collaborative filtering'] as const;
  const stats = methods.map(() => ({ hits: 0, precision: 0, recall: 0, rec: new Set<number>(), n: 0 }));
  for (const [cid, bi] of lastIdx) {
    const h = trainHistory[cid];
    if (!h) continue; // customer has only one invoice: nothing to learn from
    const owned = new Set(Object.keys(h).map(Number));
    const actual = ix.baskets[bi].filter((p) => !owned.has(p));
    if (!actual.length) continue; // nothing new was bought: no fair test
    const actualSet = new Set(actual);
    const pop = popularRecommend(popularity, owned, names, k);
    const fill = (recs: { product: number }[]) => {
      // pad with popular items so every method recommends exactly k
      const got = recs.map((r) => r.product);
      for (const p of pop) { if (got.length >= k) break; if (!got.includes(p.product)) got.push(p.product); }
      return got.slice(0, k);
    };
    const lists = [
      pop.map((r) => r.product),
      fill(aprioriRecommend(rules, owned, names, k)),
      fill(cfRecommend(h, sim, P, names, k)),
    ];
    lists.forEach((list, m) => {
      const hit = list.filter((p) => actualSet.has(p)).length;
      const s = stats[m];
      s.n++;
      if (hit) s.hits++;
      s.precision += hit / k;
      s.recall += hit / actual.length;
      list.forEach((p) => s.rec.add(p));
    });
  }
  return methods.map((method, m) => {
    const s = stats[m];
    return {
      method,
      hitRate: s.n ? s.hits / s.n : 0,
      precision: s.n ? s.precision / s.n : 0,
      recall: s.n ? s.recall / s.n : 0,
      coverage: P ? s.rec.size / P : 0,
      customersTested: s.n,
    };
  });
}

export function runPipeline(
  txns: Txn[],
  health: HealthReport,
  settings: AprioriSettings,
  opts: { analysisDay?: number; skipEval?: boolean; onStage?: (stage: string) => void } = {},
): PipelineResult {
  const timings: Record<string, number> = {};
  const time = <T,>(stage: string, fn: () => T): T => {
    opts.onStage?.(stage);
    const t0 = performance.now();
    const r = fn();
    timings[stage] = performance.now() - t0;
    return r;
  };
  let lastDay = -Infinity;
  for (const t of txns) if (t.day > lastDay) lastDay = t.day;
  const analysisDay = opts.analysisDay ?? lastDay + 1;
  const customers = time('RFM scores', () => computeRFM(txns, analysisDay));
  const ix = time('Group orders into baskets', () => indexTxns(txns));
  const apriori = time('Apriori', () => runApriori(ix.baskets, ix.products.length, settings));
  const sim = time('Collaborative filtering', () => itemSimilarity(ix.history, ix.products.length));
  const evaluation = opts.skipEval ? [] : time('Test recommenders', () => evaluate(ix, settings));
  return { txns, health, analysisDay, products: ix.products, customers, apriori, sim, history: ix.history, evaluation, timings };
}
