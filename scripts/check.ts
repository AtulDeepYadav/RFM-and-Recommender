import { generateSample } from '../src/lib/sampleData';
import { cleanRows, autoMap } from '../src/lib/clean';
import { runPipeline, DEFAULT_SETTINGS } from '../src/lib/pipeline';
import { defaultCuts, segmentAll } from '../src/lib/rfm';

const raw = generateSample(100) as any[];
const map = autoMap(Object.keys(raw[0]));
const { txns, health } = cleanRows(raw, map);
console.log('rows', raw.length, 'kept', health.rowsKept, health.removed, 'cust', health.customers, 'inv', health.invoices, 'prod', health.products);
const r = runPipeline(txns, health, DEFAULT_SETTINGS);
console.log('timings', r.timings);
const cuts = defaultCuts(r.customers);
const seg = segmentAll(r.customers, cuts);
const counts: any = {}; seg.forEach(c => counts[c.segment] = (counts[c.segment]||0)+1);
console.log('cuts', cuts, counts);
const rev: any = {}; seg.forEach(c => rev[c.segment] = (rev[c.segment]||0)+c.monetary);
console.log('rev', rev);
console.log('rules', r.apriori.rules.length, 'items', r.apriori.frequentItems, 'sets', r.apriori.frequentItemsets);
const names = r.products.map(p=>p.name);
r.apriori.rules.slice(0,12).forEach(x => console.log(x.antecedent.map(a=>names[a]).join('+'),'->',names[x.consequent], x.support.toFixed(3), x.confidence.toFixed(2), x.lift.toFixed(2)));
console.log(r.evaluation);
// hand check RFM for 3 customers
for (const id of ['C001','C010','C050']) {
  const t = txns.filter(x=>x.customer_id===id);
  const last = Math.max(...t.map(x=>x.day));
  const inv = new Set(t.map(x=>x.invoice_id)).size;
  const m = t.reduce((a,x)=>a+x.quantity*x.unit_price,0);
  const c = r.customers.find(c=>c.id===id)!;
  console.log(id, 'hand', r.analysisDay-last, inv, m, '| engine', c.recency, c.frequency, c.monetary, c.code);
}
