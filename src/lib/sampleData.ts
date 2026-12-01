// Generates a realistic grocery dataset with planted patterns, so every module has something to show:
// - four customer life-cycles (champions, slipping, new, lapsed)
// - four shopper personas with different category tastes
// - product bundles that Apriori should discover (Bread+Milk+Butter, Pasta+Sauce+Cheese, ...)
import { mulberry32, ymdToDay, dayToISO } from './util';

export interface RawRow {
  customer_id: string;
  customer_name: string;
  city: string;
  invoice_id: string;
  invoice_date: string;
  product: string;
  category: string;
  quantity: number;
  unit_price: number;
}

type Cat = 'Bakery' | 'Dairy' | 'Snacks & Beverages' | 'Staples' | 'Fruits & Vegetables' | 'Personal Care';

export const CATALOG: { name: string; category: Cat; price: number }[] = [
  { name: 'Bread', category: 'Bakery', price: 45 },
  { name: 'Brown Bread', category: 'Bakery', price: 55 },
  { name: 'Buns', category: 'Bakery', price: 40 },
  { name: 'Cake Slice', category: 'Bakery', price: 60 },
  { name: 'Cookies', category: 'Bakery', price: 90 },
  { name: 'Milk', category: 'Dairy', price: 32 },
  { name: 'Butter', category: 'Dairy', price: 58 },
  { name: 'Cheese', category: 'Dairy', price: 120 },
  { name: 'Curd', category: 'Dairy', price: 35 },
  { name: 'Paneer', category: 'Dairy', price: 90 },
  { name: 'Eggs (12)', category: 'Dairy', price: 84 },
  { name: 'Greek Yogurt', category: 'Dairy', price: 70 },
  { name: 'Chips', category: 'Snacks & Beverages', price: 30 },
  { name: 'Soft Drink', category: 'Snacks & Beverages', price: 45 },
  { name: 'Namkeen', category: 'Snacks & Beverages', price: 55 },
  { name: 'Chocolate', category: 'Snacks & Beverages', price: 80 },
  { name: 'Instant Noodles', category: 'Snacks & Beverages', price: 28 },
  { name: 'Tea', category: 'Snacks & Beverages', price: 140 },
  { name: 'Biscuits', category: 'Snacks & Beverages', price: 35 },
  { name: 'Coffee', category: 'Snacks & Beverages', price: 220 },
  { name: 'Fruit Juice', category: 'Snacks & Beverages', price: 110 },
  { name: 'Rice (5kg)', category: 'Staples', price: 380 },
  { name: 'Toor Dal', category: 'Staples', price: 160 },
  { name: 'Atta (5kg)', category: 'Staples', price: 260 },
  { name: 'Cooking Oil', category: 'Staples', price: 190 },
  { name: 'Pasta', category: 'Staples', price: 95 },
  { name: 'Pasta Sauce', category: 'Staples', price: 150 },
  { name: 'Sugar', category: 'Staples', price: 48 },
  { name: 'Oats', category: 'Staples', price: 180 },
  { name: 'Banana', category: 'Fruits & Vegetables', price: 50 },
  { name: 'Apple', category: 'Fruits & Vegetables', price: 160 },
  { name: 'Onion', category: 'Fruits & Vegetables', price: 40 },
  { name: 'Tomato', category: 'Fruits & Vegetables', price: 36 },
  { name: 'Potato', category: 'Fruits & Vegetables', price: 30 },
  { name: 'Spinach', category: 'Fruits & Vegetables', price: 25 },
  { name: 'Avocado', category: 'Fruits & Vegetables', price: 120 },
  { name: 'Shampoo', category: 'Personal Care', price: 190 },
  { name: 'Conditioner', category: 'Personal Care', price: 210 },
  { name: 'Soap', category: 'Personal Care', price: 45 },
  { name: 'Toothpaste', category: 'Personal Care', price: 95 },
];

/** Bundles: when the first item lands in a basket, the others follow with probability p. */
const BUNDLES: { items: string[]; p: number }[] = [
  { items: ['Bread', 'Milk', 'Butter'], p: 0.65 },
  { items: ['Pasta', 'Pasta Sauce', 'Cheese'], p: 0.7 },
  { items: ['Chips', 'Soft Drink'], p: 0.7 },
  { items: ['Tea', 'Biscuits', 'Milk'], p: 0.6 },
  { items: ['Rice (5kg)', 'Toor Dal'], p: 0.65 },
  { items: ['Shampoo', 'Conditioner'], p: 0.6 },
  { items: ['Onion', 'Tomato', 'Potato'], p: 0.6 },
  { items: ['Oats', 'Banana', 'Greek Yogurt'], p: 0.55 },
  { items: ['Instant Noodles', 'Soft Drink'], p: 0.45 },
];

/** Personas: weight per category. */
const PERSONAS: Record<string, Partial<Record<Cat, number>>> = {
  family: { Staples: 4, Dairy: 3, Bakery: 2, 'Fruits & Vegetables': 3, 'Personal Care': 1.5, 'Snacks & Beverages': 1 },
  snacker: { 'Snacks & Beverages': 5, Bakery: 2, Dairy: 1, Staples: 0.8, 'Personal Care': 0.6, 'Fruits & Vegetables': 0.4 },
  health: { 'Fruits & Vegetables': 5, Dairy: 3, Staples: 1.5, Bakery: 0.8, 'Personal Care': 1, 'Snacks & Beverages': 0.6 },
  basic: { Staples: 2, Dairy: 2, Bakery: 2, 'Snacks & Beverages': 2, 'Fruits & Vegetables': 2, 'Personal Care': 1 },
};

const FIRST = ['Aarav', 'Vivaan', 'Aditya', 'Ananya', 'Diya', 'Ishaan', 'Kavya', 'Rohan', 'Saanvi', 'Arjun', 'Meera', 'Kabir', 'Priya', 'Rahul', 'Neha', 'Vikram', 'Pooja', 'Siddharth', 'Riya', 'Karan', 'Sneha', 'Aman', 'Tanvi', 'Nikhil', 'Isha', 'Varun', 'Aditi', 'Harsh', 'Shreya', 'Manav'];
const LAST = ['Sharma', 'Verma', 'Gupta', 'Singh', 'Iyer', 'Nair', 'Reddy', 'Patel', 'Mehta', 'Joshi', 'Das', 'Kapoor', 'Mishra', 'Rao', 'Yadav', 'Khan', 'Bose', 'Pandey'];
const CITIES = ['Lucknow', 'Delhi', 'Mumbai', 'Bengaluru', 'Pune', 'Kolkata', 'Hyderabad', 'Jaipur'];

/** Life-cycle templates. Days are relative to the 365-day window. */
const LIFECYCLES = [
  { key: 'champion', share: 0.24, start: [0, 120], end: [345, 364], gap: [14, 30] },
  { key: 'slipping', share: 0.2, start: [0, 90], end: [150, 260], gap: [14, 32] },
  { key: 'new', share: 0.24, start: [300, 350], end: [345, 364], gap: [12, 30] },
  { key: 'lapsed', share: 0.32, start: [0, 200], end: [40, 230], gap: [45, 110] },
] as const;

export const SAMPLE_START = ymdToDay(2025, 12, 1);

export function generateSample(nCustomers = 100, seed = 42): RawRow[] {
  const rnd = mulberry32(seed);
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rnd() * arr.length)];
  const between = (a: number, b: number) => a + rnd() * (b - a);
  const byName = new Map(CATALOG.map((p) => [p.name, p]));
  const rows: RawRow[] = [];
  let inv = 10001;

  const personaKeys = Object.keys(PERSONAS);
  for (let c = 0; c < nCustomers; c++) {
    const id = `C${String(c + 1).padStart(nCustomers >= 1000 ? 5 : 3, '0')}`;
    const name = `${pick(FIRST)} ${pick(LAST)}`;
    const city = pick(CITIES);
    // choose life-cycle by share
    let u = rnd(), lc: (typeof LIFECYCLES)[number] = LIFECYCLES[0];
    for (const l of LIFECYCLES) { if ((u -= l.share) <= 0) { lc = l; break; } lc = l; }
    const persona = PERSONAS[pick(personaKeys)];
    const spendMult = between(0.7, 1.6) * (lc.key === 'champion' ? 1.25 : 1);
    // each customer has favourite products drawn from persona weights
    const weights = CATALOG.map((p) => (persona[p.category] ?? 1) * between(0.3, 1.7));
    const totalW = weights.reduce((a, b) => a + b, 0);
    const drawProduct = () => {
      let x = rnd() * totalW;
      for (let i = 0; i < CATALOG.length; i++) if ((x -= weights[i]) <= 0) return CATALOG[i];
      return CATALOG[CATALOG.length - 1];
    };

    const start = Math.round(between(lc.start[0], lc.start[1]));
    const end = Math.max(start, Math.round(between(lc.end[0], lc.end[1])));
    let day = start;
    let orders = 0;
    while (day <= end && day <= 364) {
      orders++;
      const basket = new Map<string, number>();
      const size = 2 + Math.floor(rnd() * 4);
      while (basket.size < size) {
        const p = drawProduct();
        basket.set(p.name, Math.max(1, Math.round(between(0.6, 2.4))));
        for (const b of BUNDLES) {
          if (b.items[0] === p.name || (b.items.includes(p.name) && rnd() < 0.3)) {
            for (const other of b.items) if (other !== p.name && rnd() < b.p) basket.set(other, 1 + (rnd() < 0.2 ? 1 : 0));
          }
        }
      }
      const date = dayToISO(SAMPLE_START + day);
      const invoice = `INV-${inv++}`;
      for (const [prod, qty] of basket) {
        const info = byName.get(prod)!;
        // small price noise (offers, pack sizes)
        const price = Math.round(info.price * between(0.92, 1.08));
        rows.push({ customer_id: id, customer_name: name, city, invoice_id: invoice, invoice_date: date, product: prod, category: info.category, quantity: Math.max(1, Math.round(qty * spendMult)), unit_price: price });
      }
      day += Math.round(between(lc.gap[0], lc.gap[1]));
      if (lc.key === 'new' && orders >= 3) break;
    }
    // guarantee at least one order inside the window
    if (orders === 0) {
      const p = drawProduct();
      rows.push({ customer_id: id, customer_name: name, city, invoice_id: `INV-${inv++}`, invoice_date: dayToISO(SAMPLE_START + Math.min(start, 364)), product: p.name, category: p.category, quantity: 1, unit_price: p.price });
    }
  }
  // a few dirty rows so the Data health report has something to show
  if (rows.length > 20) {
    rows.push({ ...rows[3] }); // duplicate
    rows.push({ ...rows[10], quantity: -1, invoice_id: 'C' + rows[10].invoice_id }); // return
    rows.push({ ...rows[15], customer_id: '' }); // missing id
  }
  return rows;
}

export const TEMPLATE_HEADER = ['customer_id', 'customer_name', 'city', 'invoice_id', 'invoice_date', 'product', 'category', 'quantity', 'unit_price'];
