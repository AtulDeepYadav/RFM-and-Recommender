// Apriori: find product sets that appear together often, then turn them into rules A -> B.
import type { AprioriResult, AprioriSettings, Rec, Rule } from './types';

/** baskets: each basket is a sorted array of product indexes (one basket = one invoice). */
export function runApriori(baskets: number[][], nProducts: number, s: AprioriSettings): AprioriResult {
  const N = baskets.length;
  if (!N) return { baskets: 0, frequentItems: 0, frequentItemsets: 0, rules: [] };
  const minCount = Math.max(1, Math.ceil(s.minSupport * N));

  // Level 1: count single items
  const c1 = new Int32Array(nProducts);
  for (const b of baskets) for (const i of b) c1[i]++;
  const frequent1 = new Set<number>();
  for (let i = 0; i < nProducts; i++) if (c1[i] >= minCount) frequent1.add(i);

  // Keep only frequent items in each basket (Apriori property: supersets of rare items are rare)
  const trimmed = baskets.map((b) => b.filter((i) => frequent1.has(i)));

  // Level 2: count pairs
  const pairCounts = new Map<number, number>();
  const key2 = (a: number, b: number) => a * 1000000 + b;
  for (const b of trimmed) {
    for (let x = 0; x < b.length; x++) for (let y = x + 1; y < b.length; y++) {
      const k = key2(b[x], b[y]);
      pairCounts.set(k, (pairCounts.get(k) ?? 0) + 1);
    }
  }
  const counts = new Map<string, number>(); // itemset key "a,b(,c)" -> count
  const frequentPairs: [number, number][] = [];
  for (const [k, cnt] of pairCounts) {
    if (cnt >= minCount) {
      const a = Math.floor(k / 1000000), b = k % 1000000;
      frequentPairs.push([a, b]);
      counts.set(`${a},${b}`, cnt);
    }
  }

  // Level 3: candidates whose every 2-subset is frequent
  if (s.maxLen >= 3 && frequentPairs.length) {
    const pairSet = new Set(frequentPairs.map(([a, b]) => `${a},${b}`));
    const tripleCounts = new Map<string, number>();
    for (const b of trimmed) {
      if (b.length < 3) continue;
      for (let x = 0; x < b.length; x++) for (let y = x + 1; y < b.length; y++) {
        if (!pairSet.has(`${b[x]},${b[y]}`)) continue;
        for (let z = y + 1; z < b.length; z++) {
          if (!pairSet.has(`${b[x]},${b[z]}`) || !pairSet.has(`${b[y]},${b[z]}`)) continue;
          const k = `${b[x]},${b[y]},${b[z]}`;
          tripleCounts.set(k, (tripleCounts.get(k) ?? 0) + 1);
        }
      }
    }
    for (const [k, cnt] of tripleCounts) if (cnt >= minCount) counts.set(k, cnt);
  }

  const sup = (items: number[]) => {
    if (items.length === 1) return c1[items[0]] / N;
    return (counts.get([...items].sort((a, b) => a - b).join(',')) ?? 0) / N;
  };

  // Rules with a single consequent: (itemset minus B) -> B
  const rules: Rule[] = [];
  for (const [k, cnt] of counts) {
    const items = k.split(',').map(Number);
    const sAB = cnt / N;
    for (const b of items) {
      const ante = items.filter((i) => i !== b);
      const sA = sup(ante);
      const sB = c1[b] / N;
      if (!sA || !sB) continue;
      const confidence = sAB / sA;
      const lift = confidence / sB;
      if (confidence < s.minConfidence || lift < s.minLift) continue;
      rules.push({
        antecedent: ante,
        consequent: b,
        support: sAB,
        confidence,
        lift,
        conviction: confidence >= 1 ? Infinity : (1 - sB) / (1 - confidence),
        leverage: sAB - sA * sB,
        count: cnt,
      });
    }
  }
  rules.sort((a, b) => b.lift - a.lift || b.confidence - a.confidence);
  return { baskets: N, frequentItems: frequent1.size, frequentItemsets: frequent1.size + counts.size, rules };
}

/**
 * Recommend items for a set of products already in the cart / history.
 * A rule fires when all of its left side is present and its right side is not.
 */
export function aprioriRecommend(rules: Rule[], present: Set<number>, names: string[], k = 3, exclude?: Set<number>): Rec[] {
  const best = new Map<number, Rec & { rule: Rule }>();
  for (const r of rules) {
    if (present.has(r.consequent) || exclude?.has(r.consequent)) continue;
    if (!r.antecedent.every((a) => present.has(a))) continue;
    const score = r.lift * r.confidence;
    const prev = best.get(r.consequent);
    if (!prev || score > prev.score) {
      const ante = r.antecedent.map((a) => names[a]).join(' + ');
      best.set(r.consequent, {
        product: r.consequent,
        score,
        rule: r,
        reason: `${ante} → ${names[r.consequent]} · lift ${r.lift.toFixed(2)}`,
        detail: `Seen together in ${(r.support * 100).toFixed(1)}% of baskets. When ${ante} is bought, ${names[r.consequent]} follows ${(r.confidence * 100).toFixed(0)}% of the time — ${r.lift.toFixed(2)}× more than usual.`,
      });
    }
  }
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, k).map(({ rule: _r, ...rec }) => rec);
}

export const ruleKey = (r: Rule) => `${r.antecedent.join('+')}>${r.consequent}`;

/** Simple label: a strong rule is useful, a very common one with lift close to 1 is obvious. */
export function ruleTag(r: Rule): 'Useful' | 'Obvious' | null {
  if (r.lift >= 2) return 'Useful';
  if (r.lift < 1.3 && r.support >= 0.05) return 'Obvious';
  return null;
}
