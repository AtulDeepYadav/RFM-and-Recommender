// Shared data types used by the engines, the worker and the UI.

/** One cleaned purchase line: one product in one invoice. */
export interface Txn {
  customer_id: string;
  customer_name?: string;
  city?: string;
  invoice_id: string;
  /** Day number since 1970-01-01 (UTC). Integer, fast to compare. */
  day: number;
  product: string;
  category: string;
  quantity: number;
  unit_price: number;
}

export interface HealthReport {
  rowsRead: number;
  rowsKept: number;
  removed: { reason: string; count: number }[];
  outliersFlagged: number;
  customers: number;
  invoices: number;
  products: number;
  firstDay: number;
  lastDay: number;
  revenue: number;
}

export interface CustomerRFM {
  id: string;
  name?: string;
  city?: string;
  lastDay: number;
  firstDay: number;
  recency: number; // days since last purchase (vs analysis day)
  frequency: number; // distinct invoices
  monetary: number; // total spend ₹
  aov: number; // avg order value ₹
  r: number; // 1-5
  f: number; // 1-5
  m: number; // 1-5
  code: string; // e.g. "545"
}

export type SegKey = 'champions' | 'atrisk' | 'newp' | 'lost';

export interface SegmentedCustomer extends CustomerRFM {
  segment: SegKey;
  highValue: boolean;
}

export interface ProductInfo {
  name: string;
  category: string;
  price: number; // typical (median) unit price
  buyers: number; // distinct customers
  baskets: number; // invoices containing it
}

export interface AprioriSettings {
  minSupport: number; // 0-1
  minConfidence: number; // 0-1
  minLift: number;
  maxLen: number; // 2 or 3
}

export interface Rule {
  antecedent: number[]; // product indexes
  consequent: number; // product index
  support: number;
  confidence: number;
  lift: number;
  conviction: number; // Infinity when confidence = 1
  leverage: number;
  count: number; // baskets containing antecedent ∪ consequent
}

export interface AprioriResult {
  baskets: number;
  frequentItems: number;
  frequentItemsets: number;
  rules: Rule[];
}

export interface Rec {
  product: number;
  score: number;
  reason: string;
  /** Extra numbers for the "Why this?" view. */
  detail?: string;
}

export interface EvalRow {
  method: 'Popularity' | 'Apriori' | 'Collaborative filtering';
  hitRate: number;
  precision: number;
  recall: number;
  coverage: number;
  customersTested: number;
}

export interface PipelineResult {
  txns: Txn[];
  health: HealthReport;
  analysisDay: number;
  products: ProductInfo[];
  customers: CustomerRFM[];
  apriori: AprioriResult;
  /** Item-item cosine similarity, row-major P×P. */
  sim: Float32Array;
  /** customer id -> product index -> number of invoices containing that product */
  history: Record<string, Record<number, number>>;
  evaluation: EvalRow[];
  timings: Record<string, number>;
}
