// Synthetic live orders, shaped by the real data: shoppers re-buy what they know,
// and baskets grow along the Apriori rules, so the stream "looks like" the store.
import type { ProductInfo, Rule, Txn } from './types';

let liveInvoice = 900001;
let newCustomer = 1;

export function makeLiveOrder(
  rnd: () => number,
  customerIds: string[],
  weights: number[],
  history: Record<string, Record<number, number>>,
  products: ProductInfo[],
  rules: Rule[],
  day: number,
  info: Record<string, { name?: string; city?: string }>,
): Txn[] {
  const isNew = rnd() < 0.08 || !customerIds.length;
  // frequent buyers come back more often than lapsed ones
  let cid: string;
  if (isNew) cid = `NEW-${String(newCustomer++).padStart(3, '0')}`;
  else {
    const total = weights.reduce((a, b) => a + b, 0);
    let x = rnd() * total, k = 0;
    while (k < weights.length - 1 && (x -= weights[k]) > 0) k++;
    cid = customerIds[k];
  }
  const owned = Object.entries(history[cid] ?? {}).sort((a, b) => b[1] - a[1]).map(([p]) => Number(p));
  const basket = new Set<number>();
  const seeds = 1 + Math.floor(rnd() * 2);
  for (let i = 0; i < seeds; i++) {
    if (owned.length && rnd() < 0.75) basket.add(owned[Math.floor(rnd() * Math.min(owned.length, 6))]);
    else {
      // popular product, weighted by number of buyers
      const total = products.reduce((a, p) => a + p.buyers, 0);
      let x = rnd() * total;
      for (let p = 0; p < products.length; p++) if ((x -= products[p].buyers) <= 0) { basket.add(p); break; }
    }
  }
  // follow up to two rules
  for (let step = 0; step < 2; step++) {
    const fire = rules.filter((r) => !basket.has(r.consequent) && r.antecedent.every((a) => basket.has(a)));
    if (!fire.length || rnd() > 0.6) break;
    basket.add(fire[Math.floor(rnd() * Math.min(3, fire.length))].consequent);
  }
  const invoice = `LIVE-${liveInvoice++}`;
  const meta = info[cid] ?? {};
  return [...basket].map((p) => ({
    customer_id: cid,
    customer_name: meta.name ?? (isNew ? 'New shopper' : undefined),
    city: meta.city,
    invoice_id: invoice,
    day,
    product: products[p].name,
    category: products[p].category,
    quantity: 1 + (rnd() < 0.25 ? 1 : 0),
    unit_price: products[p].price,
  }));
}

export function nextInvoiceId() {
  return `LIVE-${liveInvoice++}`;
}
