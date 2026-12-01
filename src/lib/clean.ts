// Turns raw CSV records into clean Txn rows and a "Data health" report.
import type { HealthReport, Txn } from './types';
import { parseDate, quantile } from './util';

export type Field = 'customer_id' | 'customer_name' | 'city' | 'invoice_id' | 'invoice_date' | 'product' | 'category' | 'quantity' | 'unit_price';

export const FIELDS: { key: Field; label: string; required: boolean; hint: string }[] = [
  { key: 'customer_id', label: 'Customer ID', required: true, hint: 'e.g. C001' },
  { key: 'invoice_id', label: 'Invoice / order ID', required: true, hint: 'e.g. INV-10023' },
  { key: 'invoice_date', label: 'Invoice date', required: true, hint: 'YYYY-MM-DD or DD-MM-YYYY' },
  { key: 'product', label: 'Product', required: true, hint: 'e.g. Bread' },
  { key: 'quantity', label: 'Quantity', required: true, hint: 'number > 0' },
  { key: 'unit_price', label: 'Unit price (₹)', required: true, hint: 'number ≥ 0' },
  { key: 'category', label: 'Category', required: false, hint: 'e.g. Bakery' },
  { key: 'customer_name', label: 'Customer name', required: false, hint: 'optional' },
  { key: 'city', label: 'City', required: false, hint: 'optional' },
];

const SYNONYMS: Record<Field, string[]> = {
  customer_id: ['customer_id', 'customerid', 'custid', 'cust_id', 'customer', 'customer no', 'customer number', 'client_id', 'user_id', 'userid'],
  customer_name: ['customer_name', 'name', 'customername', 'client_name'],
  city: ['city', 'location', 'town', 'region'],
  invoice_id: ['invoice_id', 'invoiceno', 'invoice', 'invoice_no', 'invoice number', 'order_id', 'orderid', 'orderno', 'order_no', 'order number', 'order', 'bill_no', 'billno', 'bill number', 'transaction_id', 'txn_id', 'receipt', 'receipt_no'],
  invoice_date: ['invoice_date', 'invoicedate', 'date', 'order_date', 'orderdate', 'purchase_date', 'txn_date', 'transaction_date'],
  product: ['product', 'product_name', 'item', 'item_name', 'description', 'sku', 'stockcode'],
  category: ['category', 'product_category', 'department', 'aisle'],
  quantity: ['quantity', 'qty', 'units', 'count'],
  unit_price: ['unit_price', 'unitprice', 'price', 'rate', 'mrp', 'selling_price'],
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Guess which CSV column feeds each field. */
export function autoMap(headers: string[]): Partial<Record<Field, string>> {
  const out: Partial<Record<Field, string>> = {};
  const used = new Set<string>();
  for (const f of FIELDS) {
    const syn = SYNONYMS[f.key].map(norm);
    const hit = headers.find((h) => !used.has(h) && syn.includes(norm(h)));
    if (hit) { out[f.key] = hit; used.add(hit); }
  }
  return out;
}

export function mappingComplete(map: Partial<Record<Field, string>>) {
  return FIELDS.filter((f) => f.required).every((f) => map[f.key]);
}

const cleanName = (s: string) => {
  const t = String(s ?? '').trim().replace(/\s+/g, ' ');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
};

export function cleanRows(records: Record<string, unknown>[], map: Partial<Record<Field, string>>): { txns: Txn[]; health: HealthReport } {
  const get = (r: Record<string, unknown>, f: Field) => {
    const col = map[f];
    return col ? r[col] : undefined;
  };
  const removed: Record<string, number> = {
    'Missing customer ID, invoice ID or date': 0,
    'Return or cancellation (qty ≤ 0 or invoice starts with "C")': 0,
    'Missing product, bad quantity or price': 0,
    'Exact duplicate row': 0,
  };
  const seen = new Set<string>();
  const txns: Txn[] = [];
  // Product names are matched case-insensitively and standardised to the first spelling seen.
  const canonical = new Map<string, string>();

  for (const r of records) {
    const cid = String(get(r, 'customer_id') ?? '').trim();
    const inv = String(get(r, 'invoice_id') ?? '').trim();
    const day = parseDate(String(get(r, 'invoice_date') ?? ''));
    if (!cid || !inv || day === null) { removed['Missing customer ID, invoice ID or date']++; continue; }
    const qty = Number(get(r, 'quantity'));
    if ((Number.isFinite(qty) && qty <= 0) || /^c/i.test(inv)) { removed['Return or cancellation (qty ≤ 0 or invoice starts with "C")']++; continue; }
    const priceRaw = String(get(r, 'unit_price') ?? '').replace(/[₹,\s]/g, '');
    const price = Number(priceRaw);
    let product = cleanName(String(get(r, 'product') ?? ''));
    if (!product || !Number.isFinite(qty) || !Number.isFinite(price) || price < 0) { removed['Missing product, bad quantity or price']++; continue; }
    const key = `${cid}|${inv}|${day}|${product.toLowerCase()}|${qty}|${price}`;
    if (seen.has(key)) { removed['Exact duplicate row']++; continue; }
    seen.add(key);
    const lower = product.toLowerCase();
    if (canonical.has(lower)) product = canonical.get(lower)!; else canonical.set(lower, product);
    txns.push({
      customer_id: cid,
      customer_name: get(r, 'customer_name') ? String(get(r, 'customer_name')).trim() : undefined,
      city: get(r, 'city') ? String(get(r, 'city')).trim() : undefined,
      invoice_id: inv,
      day,
      product,
      category: cleanName(String(get(r, 'category') ?? '')) || 'Other',
      quantity: qty,
      unit_price: price,
    });
  }

  const values = txns.map((t) => t.quantity * t.unit_price);
  const p99 = quantile(values, 0.99);
  const outliers = values.filter((v) => v > p99).length;
  let first = Infinity, last = -Infinity, revenue = 0;
  for (let i = 0; i < txns.length; i++) {
    const t = txns[i];
    if (t.day < first) first = t.day;
    if (t.day > last) last = t.day;
    revenue += values[i];
  }
  const health: HealthReport = {
    rowsRead: records.length,
    rowsKept: txns.length,
    removed: Object.entries(removed).map(([reason, count]) => ({ reason, count })),
    outliersFlagged: outliers,
    customers: new Set(txns.map((t) => t.customer_id)).size,
    invoices: new Set(txns.map((t) => t.invoice_id)).size,
    products: new Set(txns.map((t) => t.product)).size,
    firstDay: Number.isFinite(first) ? first : 0,
    lastDay: Number.isFinite(last) ? last : 0,
    revenue,
  };
  return { txns, health };
}
