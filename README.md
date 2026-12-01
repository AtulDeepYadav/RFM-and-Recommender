# RFM & Recommender

**Customer Segmentation and Recommendation web app** for the Big Data Analytics course project (Group 5).

Load a retailer's purchase data and the app will:

1. **Segment customers with RFM** (Recency, Frequency, Monetary), shown on a 2x2 matrix and in a detailed table.
2. **Recommend products** two ways: **Apriori** (basic, "bought together") and **item-based collaborative filtering** (modern, "customers like you").
3. **Show it working live** in a mock store, with a simulated live order stream.

**Live app:** https://rfmandrecommender.vercel.app/

Everything runs in the browser. There is no server or database to set up.

**Team (Group 5):** Atul Deep Yadav, Ritesh, Siddhesh Nevagi, Chander, Nikhil, Aayush

---

## Run it locally

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm run dev        # open the printed link, usually http://localhost:5173
```

Production build: `npm run build` (output in `dist/`), preview it with `npm run preview`.

## Hosting

Deployed on Vercel from `main` (framework preset *Vite*, build command `npm run build`, output folder `dist`). Every push to `main` redeploys.

## Data format

One row per product per order. Download the template from the Data tab, or use `sample-data/sample_100_customers.csv`.

| Column | Required | Example |
| --- | --- | --- |
| `customer_id` | Yes | C001 |
| `invoice_id` | Yes | INV-10023 |
| `invoice_date` | Yes | 2026-10-14 (or 14-10-2026) |
| `product` | Yes | Bread |
| `quantity` | Yes | 2 |
| `unit_price` | Yes | 45 (₹) |
| `category` | Optional | Bakery |
| `customer_name` | Optional | Riya Mehta |
| `city` | Optional | Lucknow |

Column names can differ: after upload the app suggests a match for each column, and you confirm it.

**Cleaning rules** (shown in the Data health card): rows with a missing customer ID, invoice ID or date are dropped; returns and cancellations (quantity ≤ 0, or invoice ID starting with "C") are dropped; exact duplicates are removed; lines above the 99th percentile in value are flagged but kept; product names are standardised.

## How it works

| Module | Method |
| --- | --- |
| **RFM** | R = days since last purchase (vs. the day after the latest invoice), F = number of invoices, M = total spend. Each is scored 1–5 by quintile (R reversed). |
| **2x2 matrix** | Recent = recency ≤ median, Frequent = orders ≥ median (both adjustable). Champions / At Risk / New-Promising / Lost-Hibernating. Dot size = spend. |
| **Apriori** | Invoices are baskets. Frequent itemsets up to size 3, then rules A → B with support, confidence, lift, conviction. Drives "Did you forget?". |
| **Collaborative filtering** | Customer × product matrix (log-scaled purchase counts), item-item cosine similarity, score = weighted sum over the customer's products. Cold start = popular items. Drives "Recommended for you". |
| **Evaluation** | Hold out each customer's last order, recommend 5 products not bought before, measure Hit rate@5, Precision@5, Recall@5 and Coverage vs. a popularity baseline. |
| **Live traffic** | Shows *velocity* (data that keeps arriving). Simulated orders built from the real data (customers re-buy their usual products, frequent buyers more often; baskets grow along Apriori rules; ~1 in 12 orders from a new customer) stream in. Each order updates that customer's RFM at once, segment moves are logged, and the recommenders retrain every 30 seconds. The ? button next to the switch explains it step by step. |

## Tech

React + TypeScript + Vite, Tailwind CSS, Three.js (background), D3 (charts), Framer Motion (animations), Papa Parse (CSV). Heavy work runs in a Web Worker (`src/lib/worker.ts`).

```
src/
  lib/          analytics engines (no UI): clean, rfm, apriori, cf, pipeline, worker, sampleData, traffic
  views/        one file per screen (Data, Matrix, Table, Actions, Apriori, CF, Compare, Store)
  components/   header, 3D background, cursor effects, explainer player, shared UI
  explainers.tsx  step-by-step animated explanations
  state.tsx     app state, live traffic loop
scripts/check.ts  runs the pipeline on the sample data and hand-checks RFM for 3 customers (npm run check)
```

## Demo script (5 minutes)

1. **Data:** load sample data; show the Data health card and play "How raw data becomes RFM" (45 s).
2. **RFM Matrix:** click *Explain*, point out where most customers sit, click the At Risk box to open the table (1.5 min).
3. **Apriori → Collaborative filtering → Compare:** one useful rule vs. one obvious rule; the offline test results (1 min).
4. **Store:** pick an At Risk customer, add two items, watch "Did you forget?", check out and watch them change segment (1.25 min).
5. **Live traffic:** switch it on, show the counters and segment mix moving, and a dot changing box on the RFM Matrix (30 s).
