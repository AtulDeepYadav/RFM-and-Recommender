// RFM: Recency, Frequency, Monetary per customer, scored 1-5 by quintile, then placed in a 2x2.
import type { CustomerRFM, SegKey, SegmentedCustomer, Txn } from './types';
import { median } from './util';

export function computeRFM(txns: Txn[], analysisDay: number): CustomerRFM[] {
  const acc = new Map<string, { name?: string; city?: string; last: number; first: number; invoices: Set<string>; spend: number }>();
  for (const t of txns) {
    let a = acc.get(t.customer_id);
    if (!a) {
      a = { name: t.customer_name, city: t.city, last: t.day, first: t.day, invoices: new Set(), spend: 0 };
      acc.set(t.customer_id, a);
    }
    if (t.day > a.last) a.last = t.day;
    if (t.day < a.first) a.first = t.day;
    a.invoices.add(t.invoice_id);
    a.spend += t.quantity * t.unit_price;
  }
  const list: CustomerRFM[] = [];
  for (const [id, a] of acc) {
    const frequency = a.invoices.size;
    list.push({
      id, name: a.name, city: a.city,
      lastDay: a.last, firstDay: a.first,
      recency: analysisDay - a.last,
      frequency,
      monetary: Math.round(a.spend * 100) / 100,
      aov: a.spend / frequency,
      r: 0, f: 0, m: 0, code: '',
    });
  }
  const r = quintileScores(list.map((c) => -c.recency)); // fewer days = better = higher score
  const f = quintileScores(list.map((c) => c.frequency));
  const m = quintileScores(list.map((c) => c.monetary));
  list.forEach((c, i) => {
    c.r = r[i]; c.f = f[i]; c.m = m[i];
    c.code = `${c.r}${c.f}${c.m}`;
  });
  return list;
}

/**
 * Score 1-5 by quintile of rank. Tied values share their average rank,
 * so identical customers always get identical scores.
 */
export function quintileScores(values: number[]): number[] {
  const n = values.length;
  if (!n) return [];
  const idx = values.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const out = new Array<number>(n);
  let i = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && idx[j + 1][0] === idx[i][0]) j++;
    const avgRank = (i + j) / 2; // 0-based
    const score = n === 1 ? 3 : Math.min(5, Math.floor((avgRank / n) * 5) + 1);
    for (let k = i; k <= j; k++) out[idx[k][1]] = score;
    i = j + 1;
  }
  return out;
}

export interface Cuts {
  /** customers with recency <= recencyCut days are "recent" */
  recencyCut: number;
  /** customers with frequency >= frequencyCut orders are "frequent" */
  frequencyCut: number;
}

export function defaultCuts(customers: CustomerRFM[]): Cuts {
  return {
    recencyCut: Math.round(median(customers.map((c) => c.recency))),
    frequencyCut: Math.max(2, Math.round(median(customers.map((c) => c.frequency)))),
  };
}

export function segmentOf(c: CustomerRFM, cuts: Cuts): SegKey {
  const recent = c.recency <= cuts.recencyCut;
  const frequent = c.frequency >= cuts.frequencyCut;
  if (recent && frequent) return 'champions';
  if (!recent && frequent) return 'atrisk';
  if (recent && !frequent) return 'newp';
  return 'lost';
}

export function segmentAll(customers: CustomerRFM[], cuts: Cuts): SegmentedCustomer[] {
  return customers.map((c) => ({ ...c, segment: segmentOf(c, cuts), highValue: c.m >= 4 }));
}

export const SEGMENTS: Record<SegKey, { name: string; short: string; color: string; tint: string; blurb: string; action: string; icon: string }> = {
  champions: {
    name: 'Champions', short: 'Champions', color: '#10b981', tint: 'rgba(16,185,129,.12)',
    blurb: 'Bought recently and buy often. Your best customers.',
    action: 'Reward and retain: loyalty points, early access to new products, and ask them for reviews.',
    icon: 'Trophy',
  },
  atrisk: {
    name: 'At Risk', short: 'At Risk', color: '#f59e0b', tint: 'rgba(245,158,11,.12)',
    blurb: 'Used to buy often but have not come back lately.',
    action: 'Win back: a personalised discount on the products they usually buy, sent this week.',
    icon: 'AlertTriangle',
  },
  newp: {
    name: 'New / Promising', short: 'New', color: '#3b82f6', tint: 'rgba(59,130,246,.12)',
    blurb: 'Bought recently but only a few times so far.',
    action: 'Nurture: a welcome offer plus a bundle built from the Apriori rules to grow basket size.',
    icon: 'Sprout',
  },
  lost: {
    name: 'Lost / Hibernating', short: 'Lost', color: '#94a3b8', tint: 'rgba(148,163,184,.16)',
    blurb: 'Bought rarely and long ago.',
    action: 'Low-cost reactivation: one email or SMS with a small offer; stop spending if there is no response.',
    icon: 'Moon',
  },
};

export const SEG_ORDER: SegKey[] = ['champions', 'atrisk', 'newp', 'lost'];
