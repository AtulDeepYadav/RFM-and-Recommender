// Item-based collaborative filtering:
// products bought by the same customers are "similar"; recommend products similar to what you already buy.
import type { Rec } from './types';

/**
 * history: customer -> product -> number of invoices with that product.
 * Ratings are log-scaled (log1p) so one heavy buyer does not dominate.
 * Returns a P×P cosine-similarity matrix (row-major).
 */
export function itemSimilarity(history: Record<string, Record<number, number>>, P: number): Float32Array {
  const dot = new Float64Array(P * P);
  const sq = new Float64Array(P);
  for (const cid in history) {
    const items = Object.entries(history[cid]).map(([p, c]) => [Number(p), Math.log1p(c)] as const);
    for (let a = 0; a < items.length; a++) {
      const [i, vi] = items[a];
      sq[i] += vi * vi;
      for (let b = a + 1; b < items.length; b++) {
        const [j, vj] = items[b];
        const v = vi * vj;
        dot[i * P + j] += v;
        dot[j * P + i] += v;
      }
    }
  }
  const sim = new Float32Array(P * P);
  for (let i = 0; i < P; i++) {
    sim[i * P + i] = 1;
    for (let j = i + 1; j < P; j++) {
      const d = Math.sqrt(sq[i]) * Math.sqrt(sq[j]);
      const s = d ? dot[i * P + j] / d : 0;
      sim[i * P + j] = s;
      sim[j * P + i] = s;
    }
  }
  return sim;
}

/**
 * Score every product the customer has not bought:
 * score(j) = Σ over bought items i of  rating(i) × sim(i, j).
 * The reason names the bought item that contributed most.
 */
export function cfRecommend(
  owned: Record<number, number>,
  sim: Float32Array,
  P: number,
  names: string[],
  k = 5,
  exclude?: Set<number>,
): Rec[] {
  const items = Object.entries(owned).map(([p, c]) => [Number(p), Math.log1p(c)] as const);
  if (!items.length) return [];
  const ownedSet = new Set(items.map(([p]) => p));
  const out: Rec[] = [];
  for (let j = 0; j < P; j++) {
    if (ownedSet.has(j) || exclude?.has(j)) continue;
    let score = 0, bestI = -1, bestC = 0, norm = 0;
    for (const [i, r] of items) {
      const s = sim[i * P + j];
      const c = r * s;
      score += c;
      norm += r;
      if (c > bestC) { bestC = c; bestI = i; }
    }
    if (score <= 0 || bestI < 0) continue;
    const top = sim[bestI * P + j];
    out.push({
      product: j,
      score: score / norm,
      reason: `Because you buy ${names[bestI]} · similarity ${top.toFixed(2)}`,
      detail: `Customers who buy ${names[bestI]} also tend to buy ${names[j]} (cosine similarity ${top.toFixed(2)}). Combined score across everything you buy: ${(score / norm).toFixed(2)}.`,
    });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, k);
}

/** Popularity baseline: most-bought products (by number of customers) that this customer does not own. */
export function popularRecommend(popularity: number[], owned: Set<number>, names: string[], k = 5, label = 'Popular with all shoppers'): Rec[] {
  return popularity
    .map((v, i) => [i, v] as const)
    .filter(([i]) => !owned.has(i))
    .sort((a, b) => b[1] - a[1])
    .slice(0, k)
    .map(([i, v]) => ({ product: i, score: v, reason: `${label} · ${v} buyers`, detail: `${names[i]} is one of the most widely bought products.` }));
}
