// Top bar: brand, analytics-lifecycle stepper, Manager/Store switch, live traffic, theme.
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import { Moon, Sun, Radio, LayoutDashboard, Store, Activity, IndianRupee, ShoppingCart, ArrowRightLeft, HelpCircle } from 'lucide-react';
import { LiveExplainer } from '../explainers';
import { useApp, type TabKey } from '../state';
import { inr, num } from '../lib/util';
import { SEGMENTS, SEG_ORDER } from '../lib/rfm';

const STAGES = ['Discovery', 'Data prep', 'Model planning', 'Model building', 'Operationalise'];
const STAGE_OF: Record<TabKey | 'store', number[]> = {
  data: [0, 1], matrix: [3], table: [3], actions: [4], apriori: [3], cf: [3], compare: [2], store: [4],
};

export default function Header() {
  const { theme, setTheme, mode, setMode, tab, live, setLiveOn, setLiveSpeed, status, datasetName } = useApp();
  const active = STAGE_OF[mode === 'store' ? 'store' : tab];
  const [liveHelp, setLiveHelp] = useState(false);
  return (
    <header className="sticky top-0 z-40 px-4 pt-3 sm:px-6">
      <div className="card flex flex-wrap items-center gap-3 px-4 py-2.5 xl:flex-nowrap">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm" style={{ background: 'linear-gradient(135deg,#3b6ef5,#8b5cf6)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="7" cy="16" r="3.2" fill="white" /><circle cx="16.5" cy="8" r="3.2" fill="white" opacity=".75" /><path d="M9.5 14l4.5-4" stroke="white" strokeWidth="1.6" strokeLinecap="round" /></svg>
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold">RFM &amp; Recommender</div>
            <div className="muted max-w-[260px] truncate text-[11px]" title={datasetName}>Group 5 · Big Data Analytics{datasetName ? ` · ${datasetName}` : ''}</div>
          </div>
        </div>

        {/* lifecycle stepper */}
        <ol className="mx-auto hidden items-center gap-1 xl:flex" aria-label="Analytics lifecycle">
          {STAGES.map((s, i) => {
            const on = active.includes(i);
            return (
              <li key={s} className="flex items-center gap-1">
                <span className="chip whitespace-nowrap !px-2 text-[11px] transition-all" style={on ? { background: 'var(--accent)', color: 'white' } : { color: 'var(--muted)', border: '1px solid var(--border)' }}>
                  <span className="tabular-nums opacity-70">{i + 1}</span> {s}
                </span>
                {i < STAGES.length - 1 && <span className="h-px w-3" style={{ background: 'var(--border)' }} />}
              </li>
            );
          })}
        </ol>

        <div className="ml-auto flex items-center gap-2">
          <div className="flex rounded-xl p-0.5" style={{ border: '1px solid var(--border)', background: 'var(--card-solid)' }} role="tablist" aria-label="Mode">
            {([['manager', 'Manager', LayoutDashboard], ['store', 'Store', Store]] as const).map(([k, label, Icon]) => (
              <button key={k} role="tab" aria-selected={mode === k} onClick={() => setMode(k)}
                className="relative flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-sm font-medium">
                {mode === k && <motion.span layoutId="mode-pill" className="absolute inset-0 rounded-[10px]" style={{ background: 'var(--accent)' }} transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                <span className="relative flex items-center gap-1.5" style={{ color: mode === k ? 'white' : 'var(--muted)' }}><Icon size={15} /> {label}</span>
              </button>
            ))}
          </div>

          <button className="btn-ghost whitespace-nowrap" disabled={status !== 'ready'} onClick={() => setLiveOn(!live.on)} title="Stream synthetic orders into the app">
            <span className="relative flex h-2.5 w-2.5">
              {live.on && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-500 opacity-70" />}
              <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${live.on ? 'bg-rose-500' : 'bg-slate-400'}`} />
            </span>
            <Radio size={15} /> <span className="hidden sm:inline">{live.on ? 'Live: on' : 'Live traffic'}</span>
          </button>
          <button className="btn-ghost !px-2" aria-label="What does Live traffic do?" title="What does Live traffic do?" onClick={() => setLiveHelp(true)}><HelpCircle size={16} /></button>
          {live.on && (
            <label className="hidden items-center gap-2 text-xs md:flex">
              <span className="muted">Orders/s</span>
              <input type="range" min={1} max={20} value={live.speed} onChange={(e) => setLiveSpeed(Number(e.target.value))} className="w-20" />
              <span className="w-5 tabular-nums">{live.speed}</span>
            </label>
          )}

          <button className="btn-ghost !px-2.5" aria-label="Toggle light or dark mode" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={theme} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.2 }}>
                {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              </motion.span>
            </AnimatePresence>
          </button>
        </div>
      </div>
      <AnimatePresence>{live.on && <LiveStrip />}</AnimatePresence>
      <LiveExplainer open={liveHelp} onClose={() => setLiveHelp(false)} />
    </header>
  );
}

function LiveStrip() {
  const { live, segmented, moves } = useApp();
  const now = Date.now();
  const perMin = live.revenueWindow.filter((x) => now - x.t < 60000).reduce((a, x) => a + x.v, 0);
  const last10s = live.revenueWindow.filter((x) => now - x.t < 10000).length;
  const counts = SEG_ORDER.map((k) => segmented.filter((c) => c.segment === k).length);
  const total = counts.reduce((a, b) => a + b, 0) || 1;
  const last = moves.find((m) => m.source === 'live');
  return (
    <motion.div initial={{ opacity: 0, y: -6, height: 0 }} animate={{ opacity: 1, y: 0, height: 'auto' }} exit={{ opacity: 0, y: -6, height: 0 }} className="overflow-hidden">
      <div className="card mt-2 flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2 text-sm">
        <span className="flex items-center gap-1.5 font-medium text-rose-500"><Activity size={15} /> Simulated live orders</span>
        <span className="flex items-center gap-1.5"><ShoppingCart size={14} className="muted" /> <b className="tabular-nums">{num(live.orders)}</b> <span className="muted">orders this session</span></span>
        <span className="flex items-center gap-1.5"><IndianRupee size={14} className="muted" /> <b className="tabular-nums">{inr(perMin)}</b> <span className="muted">revenue / min</span></span>
        <span className="flex items-center gap-1.5"><span className="muted">Orders in last 10 s</span> <b className="tabular-nums">{last10s}</b></span>
        <span className="flex min-w-[220px] flex-1 items-center gap-2">
          <span className="muted whitespace-nowrap">Segment mix</span>
          <span className="flex h-2 flex-1 overflow-hidden rounded-full">
            {SEG_ORDER.map((k, i) => <motion.span key={k} layout className="h-full" style={{ width: `${(counts[i] / total) * 100}%`, background: SEGMENTS[k].color }} title={`${SEGMENTS[k].name}: ${counts[i]}`} />)}
          </span>
        </span>
        {last && (
          <motion.span key={last.at} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} className="muted flex items-center gap-1 text-xs">
            <ArrowRightLeft size={13} /> {last.id} moved {last.from ? SEGMENTS[last.from].short : 'new'} → <b style={{ color: SEGMENTS[last.to].color }}>{SEGMENTS[last.to].short}</b>
          </motion.span>
        )}
      </div>
    </motion.div>
  );
}
