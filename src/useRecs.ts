// Recommendations for one customer (or a cart), from the current models.
import { useMemo } from 'react';
import { useApp } from './state';
import { aprioriRecommend } from './lib/apriori';
import { cfRecommend, popularRecommend } from './lib/cf';
import type { Rec } from './lib/types';

export function useModels() {
  const { result, names, history } = useApp();
  return useMemo(() => {
    const P = names.length;
    const rules = result?.apriori.rules ?? [];
    const sim = result?.sim ?? new Float32Array(0);
    const popularity = result?.products.map((p) => p.buyers) ?? [];
    const owned = (id: string) => new Set(Object.keys(history[id] ?? {}).map(Number));

    return {
      P, names, rules, sim, popularity,
      /** Collaborative filtering; falls back to "popular" for shoppers with no history (cold start). */
      cf(id: string, k = 5, exclude?: Set<number>): Rec[] {
        const h = history[id];
        if (!h || !Object.keys(h).length) return popularRecommend(popularity, exclude ?? new Set(), names, k, 'New shopper: popular right now');
        return cfRecommend(h, sim, P, names, k, exclude);
      },
      /** Apriori on a customer's whole history. */
      apriori(id: string, k = 5): Rec[] {
        return aprioriRecommend(rules, owned(id), names, k);
      },
      /** Apriori on the cart: "Did you forget?" */
      cart(cart: Set<number>, k = 3, exclude?: Set<number>): Rec[] {
        return aprioriRecommend(rules, cart, names, k, exclude);
      },
      popular(id: string, k = 5): Rec[] {
        return popularRecommend(popularity, owned(id), names, k);
      },
      /** Products this customer buys most (for "Buy again"). */
      favourites(id: string, k = 5): Rec[] {
        return Object.entries(history[id] ?? {})
          .sort((a, b) => b[1] - a[1])
          .slice(0, k)
          .map(([p, c]) => ({ product: Number(p), score: c, reason: `Bought in ${c} orders` }));
      },
      owned,
    };
  }, [result, names, history]);
}

/**
 * A good default customer for demos: buys regularly but not the whole catalogue,
 * so recommendations are meaningful. Falls back to the first option.
 */
export function pickDemoCustomer(options: { id: string; frequency: number }[], history: Record<string, Record<number, number>>): string {
  const scored = options
    .map((c) => ({ id: c.id, f: c.frequency, owned: Object.keys(history[c.id] ?? {}).length }))
    .filter((c) => c.f >= 4 && c.owned >= 6 && c.owned <= 18)
    .sort((a, b) => b.f - a.f);
  return scored[0]?.id ?? options[0]?.id ?? '';
}
