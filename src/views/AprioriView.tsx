import { useEffect, useMemo, useState } from 'react';
import * as d3 from 'd3';
import { motion } from 'framer-motion';
import { ArrowRight, Loader2 } from 'lucide-react';
import { useApp } from '../state';
import { Card, SectionHeader, Slider, Stat, ExplainButton, Tip } from '../components/ui';
import { useWidth } from '../components/useSize';
import { AprioriExplainer } from '../explainers';
import { ruleKey, ruleTag } from '../lib/apriori';
import type { AprioriSettings, Rule } from '../lib/types';
import { num, pct } from '../lib/util';

type SortKey = 'lift' | 'confidence' | 'support' | 'conviction';

export default function AprioriView() {
  const { result, settings, setSettings, names, modelsUpdatedAt } = useApp();
  const [draft, setDraft] = useState<AprioriSettings>(settings);
  const [busy, setBusy] = useState(false);
  const [sort, setSort] = useState<SortKey>('lift');
  const [tagFilter, setTagFilter] = useState<'all' | 'Useful' | 'Obvious'>('all');
  const [explain, setExplain] = useState(false);
  const [hoverRule, setHoverRule] = useState<string | null>(null);

  // apply slider changes after a short pause, so dragging stays smooth
  useEffect(() => {
    if (JSON.stringify(draft) === JSON.stringify(settings)) return;
    const t = setTimeout(() => { setBusy(true); setSettings(draft); }, 350);
    return () => clearTimeout(t);
  }, [draft, settings, setSettings]);
  useEffect(() => setBusy(false), [modelsUpdatedAt]);

  const ap = result!.apriori;
  const rules = useMemo(() => {
    const list = ap.rules.filter((r) => tagFilter === 'all' || ruleTag(r) === tagFilter);
    return [...list].sort((a, b) => (b[sort] === a[sort] ? b.lift - a.lift : (b[sort] as number) - (a[sort] as number)));
  }, [ap.rules, sort, tagFilter]);
  const ruleText = (r: Rule) => r.antecedent.map((a) => names[a]).join(' + ');

  return (
    <div className="space-y-5">
      <SectionHeader title="Apriori · products bought together"
        subtitle="Each invoice is a basket. Apriori finds product sets that appear together often, then writes rules like Bread → Milk. These rules power the store's “Did you forget?” widget."
        actions={<ExplainButton onClick={() => setExplain(true)} />} />

      <div className="grid gap-5 xl:grid-cols-[340px_1fr]">
        <Card>
          <div className="mb-4 flex items-center justify-between"><h3 className="font-semibold">Settings</h3>{busy && <Loader2 size={16} className="animate-spin" style={{ color: 'var(--accent)' }} />}</div>
          <div className="space-y-5">
            <Slider label="Minimum support" value={draft.minSupport} min={0.005} max={0.2} step={0.005} onChange={(v) => setDraft({ ...draft, minSupport: v })} format={(v) => pct(v, 1)}
              tip="Support: share of all baskets that contain the products together. Higher = only common combinations." />
            <Slider label="Minimum confidence" value={draft.minConfidence} min={0.05} max={1} step={0.05} onChange={(v) => setDraft({ ...draft, minConfidence: v })} format={(v) => pct(v)}
              tip="Confidence: of baskets with A, how many also have B." />
            <Slider label="Minimum lift" value={draft.minLift} min={1} max={5} step={0.1} onChange={(v) => setDraft({ ...draft, minLift: v })} format={(v) => `${v.toFixed(1)}×`}
              tip="Lift: how much more likely B is when A is in the basket, compared with chance. Above 1 = a real link." />
            <Slider label="Max products per rule" value={draft.maxLen} min={2} max={3} step={1} onChange={(v) => setDraft({ ...draft, maxLen: v })} format={(v) => `${v}`} />
          </div>
          <div className="mt-6 grid grid-cols-2 gap-2">
            <Stat label="Baskets" value={num(ap.baskets)} />
            <Stat label="Frequent items" value={num(ap.frequentItems)} />
            <Stat label="Frequent sets" value={num(ap.frequentItemsets)} />
            <Stat label="Rules" value={num(ap.rules.length)} accent="var(--accent)" />
          </div>
        </Card>
        <Card>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-semibold">Rule network</h3>
            <span className="muted text-xs">Top 40 rules by lift · arrow width = lift · circle size = how often bought</span>
          </div>
          <Network rules={ap.rules.slice(0, 40)} names={names} counts={result!.products.map((p) => p.baskets)} categories={result!.products.map((p) => p.category)} hoverRule={hoverRule} />
        </Card>
      </div>

      <Card pad={false}>
        <div className="flex flex-wrap items-center gap-2 p-4">
          <h3 className="mr-2 font-semibold">Rules</h3>
          {(['all', 'Useful', 'Obvious'] as const).map((t) => (
            <button key={t} className="chip" onClick={() => setTagFilter(t)} style={tagFilter === t ? { background: 'var(--accent)', color: 'white' } : { border: '1px solid var(--border)' }}>
              {t === 'all' ? 'All' : t === 'Useful' ? 'Useful (lift ≥ 2)' : 'Obvious (common, lift < 1.3)'}
            </button>
          ))}
          <span className="muted ml-auto text-sm">Sort by</span>
          <select className="input !w-36" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="lift">Lift</option><option value="confidence">Confidence</option><option value="support">Support</option><option value="conviction">Conviction</option>
          </select>
        </div>
        <div className="max-h-[520px] overflow-auto">
          <table className="tbl w-full">
            <thead className="sticky top-0" style={{ background: 'var(--card-solid)' }}>
              <tr>
                <th>If basket has</th><th /><th>Then also</th>
                <th className="text-right"><Tip text="Share of baskets with all these products.">Support</Tip></th>
                <th className="text-right"><Tip text="How often the rule is right.">Confidence</Tip></th>
                <th className="text-right"><Tip text="Times more likely than chance.">Lift</Tip></th>
                <th className="text-right"><Tip text="How rarely the rule is wrong. Higher is stronger; ∞ means never wrong in the data.">Conviction</Tip></th>
                <th>Tag</th>
              </tr>
            </thead>
            <tbody>
              {rules.slice(0, 150).map((r, i) => {
                const tag = ruleTag(r);
                return (
                  <motion.tr key={ruleKey(r)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(i, 20) * 0.015 }} onMouseEnter={() => setHoverRule(ruleKey(r))} onMouseLeave={() => setHoverRule(null)}>
                    <td className="font-medium">{ruleText(r)}</td>
                    <td><ArrowRight size={14} className="muted" /></td>
                    <td className="font-medium" style={{ color: 'var(--accent)' }}>{names[r.consequent]}</td>
                    <td className="text-right tabular-nums">{pct(r.support, 1)}</td>
                    <td className="text-right tabular-nums">{pct(r.confidence)}</td>
                    <td className="text-right tabular-nums font-semibold">{r.lift.toFixed(2)}×</td>
                    <td className="text-right tabular-nums">{Number.isFinite(r.conviction) ? r.conviction.toFixed(2) : '∞'}</td>
                    <td>{tag && <span className={`chip ${tag === 'Useful' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-slate-500/10 text-slate-500'}`}>{tag}</span>}</td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
          {!rules.length && <div className="muted p-6 text-center text-sm">No rules at these settings. Try lowering minimum support or confidence.</div>}
        </div>
      </Card>
      <AprioriExplainer open={explain} onClose={() => setExplain(false)} />
    </div>
  );
}

interface Node extends d3.SimulationNodeDatum { id: number }

function Network({ rules, names, counts, categories, hoverRule }: { rules: Rule[]; names: string[]; counts: number[]; categories: string[]; hoverRule: string | null }) {
  const [wrap, width] = useWidth<HTMLDivElement>();
  const H = 420;
  const [hover, setHover] = useState<number | null>(null);
  const cats = useMemo(() => [...new Set(categories)], [categories]);
  const color = useMemo(() => d3.scaleOrdinal<string, string>().domain(cats).range(['#3b6ef5', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#ef4444', '#84cc16']), [cats]);

  const layout = useMemo(() => {
    const ids = [...new Set(rules.flatMap((r) => [...r.antecedent, r.consequent]))];
    const nodes: Node[] = ids.map((id) => ({ id }));
    const links = rules.flatMap((r) => r.antecedent.map((a) => ({ source: a, target: r.consequent, lift: r.lift, key: ruleKey(r) })));
    const sim = d3.forceSimulation(nodes)
      .force('link', d3.forceLink<Node, { source: number; target: number }>(links.map((l) => ({ ...l }))).id((d) => d.id).distance(85).strength(0.6))
      .force('charge', d3.forceManyBody().strength(-260))
      // pull separate product groups toward the middle so none drift to the edges
      .force('x', d3.forceX(width / 2).strength(0.07))
      .force('y', d3.forceY(H / 2).strength(0.11))
      .force('collide', d3.forceCollide(38))
      .stop();
    for (let i = 0; i < 300; i++) sim.tick();
    nodes.forEach((n) => { n.x = Math.max(56, Math.min(width - 56, n.x!)); n.y = Math.max(26, Math.min(H - 44, n.y!)); });
    return { nodes, links, pos: new Map(nodes.map((n) => [n.id, n])) };
  }, [rules, width]);

  const maxCount = Math.max(1, ...counts);
  const r = (id: number) => 7 + Math.sqrt(counts[id] / maxCount) * 12;
  const maxLift = Math.max(1, ...rules.map((x) => x.lift));

  if (!rules.length) return <div ref={wrap} className="muted flex h-[420px] items-center justify-center text-sm">No rules to draw at these settings.</div>;
  return (
    <div ref={wrap} className="relative">
      <svg width={width} height={H} role="img" aria-label="Network of products linked by Apriori rules">
        <defs>
          <marker id="ap-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--muted)" /></marker>
          <marker id="ap-arrow-hl" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--accent)" /></marker>
        </defs>
        {layout.links.map((l, i) => {
          const s = layout.pos.get(l.source)!, t = layout.pos.get(l.target)!;
          const dx = t.x! - s.x!, dy = t.y! - s.y!, d = Math.hypot(dx, dy) || 1;
          const x2 = t.x! - (dx / d) * (r(l.target) + 3), y2 = t.y! - (dy / d) * (r(l.target) + 3);
          const hl = hoverRule === l.key || hover === l.source || hover === l.target;
          const dim = (hover !== null || hoverRule) && !hl;
          return (
            <motion.line key={i} x1={s.x} y1={s.y} initial={{ x2: s.x, y2: s.y }} animate={{ x2, y2, opacity: dim ? 0.12 : hl ? 1 : 0.5 }} transition={{ duration: 0.8, delay: i * 0.01 }}
              stroke={hl ? 'var(--accent)' : 'var(--muted)'} strokeWidth={0.8 + (l.lift / maxLift) * 3} markerEnd={`url(#${hl ? 'ap-arrow-hl' : 'ap-arrow'})`} />
          );
        })}
        {layout.nodes.map((n, i) => {
          const dim = hover !== null && hover !== n.id && !layout.links.some((l) => (l.source === hover && l.target === n.id) || (l.target === hover && l.source === n.id));
          return (
            <motion.g key={n.id} initial={{ opacity: 0, scale: 0.3 }} animate={{ opacity: dim ? 0.3 : 1, scale: 1 }} transition={{ delay: 0.2 + i * 0.02 }}
              style={{ transformOrigin: `${n.x}px ${n.y}px`, cursor: 'pointer' }} onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)}>
              <circle cx={n.x} cy={n.y} r={r(n.id)} fill={color(categories[n.id])} fillOpacity={0.9} stroke="var(--card-solid)" strokeWidth={2} />
              <text x={n.x} y={n.y! + r(n.id) + 13} textAnchor="middle" fontSize={11} fontWeight={hover === n.id ? 600 : 500} fill="var(--text)" stroke="var(--card-solid)" strokeWidth={3.5} strokeLinejoin="round" style={{ paintOrder: 'stroke' }}>{names[n.id]}</text>
            </motion.g>
          );
        })}
      </svg>
      <div className="mt-1 flex flex-wrap gap-3 text-xs">
        {cats.map((c) => <span key={c} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: color(c) }} />{c}</span>)}
      </div>
    </div>
  );
}
