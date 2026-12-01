import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Download, Trophy, AlertTriangle, Sprout, Moon, Pencil, Check, Package } from 'lucide-react';
import { useApp } from '../state';
import { SectionHeader } from '../components/ui';
import { SEGMENTS, SEG_ORDER } from '../lib/rfm';
import type { SegKey } from '../lib/types';
import { inr, num, pct } from '../lib/util';
import { exportCustomers } from './TableView';

const ICONS: Record<SegKey, typeof Trophy> = { champions: Trophy, atrisk: AlertTriangle, newp: Sprout, lost: Moon };
const CHANNEL: Record<SegKey, string> = { champions: 'App push + email', atrisk: 'SMS + email, this week', newp: 'Email series over 2 weeks', lost: 'One email or SMS' };

function loadText(): Partial<Record<SegKey, string>> {
  try { return JSON.parse(localStorage.getItem('rfm-actions') ?? '{}'); } catch { return {}; }
}

export default function ActionsView() {
  const { segmented, result, names } = useApp();
  const [text, setText] = useState(loadText);
  const [editing, setEditing] = useState<SegKey | null>(null);
  const save = (k: SegKey, v: string) => {
    const next = { ...text, [k]: v };
    setText(next);
    try { localStorage.setItem('rfm-actions', JSON.stringify(next)); } catch { /* storage unavailable */ }
  };

  const total = segmented.reduce((a, c) => a + c.monetary, 0) || 1;
  const bundle = useMemo(() => {
    // a bundle people actually buy: high support and a real link (lift)
    const r = [...(result?.apriori.rules ?? [])].filter((x) => x.antecedent.length === 1).sort((a, b) => b.support * b.confidence - a.support * a.confidence)[0];
    return r ? `${names[r.antecedent[0]]} + ${names[r.consequent]}` : null;
  }, [result, names]);

  return (
    <div className="space-y-5">
      <SectionHeader title="Segment actions" subtitle="One recommended action per segment, from describing customers (who they are) to prescribing what to do. Click the pencil to edit the text; export the target list for each campaign." />
      <div className="grid gap-4 md:grid-cols-2">
        {SEG_ORDER.map((k, i) => {
          const seg = SEGMENTS[k];
          const Icon = ICONS[k];
          const list = segmented.filter((c) => c.segment === k);
          const rev = list.reduce((a, c) => a + c.monetary, 0);
          const top = [...list].sort((a, b) => b.monetary - a.monetary).slice(0, 5);
          const body = text[k] ?? seg.action;
          return (
            <motion.div key={k} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }} className="card relative overflow-hidden p-5">
              <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full" style={{ background: seg.tint }} />
              <div className="relative flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: seg.tint, color: seg.color }}><Icon size={20} /></div>
                  <div>
                    <div className="font-semibold">{seg.name}</div>
                    <div className="muted text-xs">{seg.blurb}</div>
                  </div>
                </div>
                <button className="btn-ghost !px-2" aria-label={`Edit ${seg.name} action`} onClick={() => setEditing(editing === k ? null : k)}>{editing === k ? <Check size={15} /> : <Pencil size={15} />}</button>
              </div>
              <div className="relative mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl p-2" style={{ border: '1px solid var(--border)' }}><div className="label">Customers</div><div className="font-semibold tabular-nums">{num(list.length)}</div></div>
                <div className="rounded-xl p-2" style={{ border: '1px solid var(--border)' }}><div className="label">Revenue</div><div className="font-semibold tabular-nums">{inr(rev)}</div></div>
                <div className="rounded-xl p-2" style={{ border: '1px solid var(--border)' }}><div className="label">Share</div><div className="font-semibold tabular-nums">{pct(rev / total)}</div></div>
              </div>
              <div className="relative mt-4">
                <div className="label mb-1">Recommended action</div>
                {editing === k ? (
                  <textarea className="input min-h-[84px]" value={body} onChange={(e) => save(k, e.target.value)} autoFocus />
                ) : (
                  <p className="text-sm leading-relaxed">{body}</p>
                )}
                {k === 'newp' && bundle && <div className="mt-2 flex items-center gap-1.5 text-xs" style={{ color: seg.color }}><Package size={13} /> Suggested bundle from Apriori: <b>{bundle}</b></div>}
                <div className="muted mt-2 text-xs">Channel: {CHANNEL[k]}</div>
              </div>
              <div className="relative mt-4 flex items-center justify-between gap-3">
                <div className="flex -space-x-1">
                  {top.map((c) => (
                    <span key={c.id} title={`${c.id}${c.name ? ' · ' + c.name : ''}`} className="flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-semibold text-white" style={{ background: seg.color, boxShadow: '0 0 0 2px var(--card-solid)' }}>
                      {(c.name ?? c.id).split(' ').map((w) => w[0]).join('').slice(0, 2)}
                    </span>
                  ))}
                  {list.length > 5 && <span className="muted pl-3 text-xs leading-8">+{list.length - 5}</span>}
                </div>
                <button className="btn-primary" disabled={!list.length} onClick={() => exportCustomers(list, `target_${k}.csv`)}><Download size={15} /> Export target list</button>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
