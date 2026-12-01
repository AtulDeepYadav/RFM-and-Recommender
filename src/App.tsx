import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Database, ScatterChart, Table2, Megaphone, Link2, Users, Scale } from 'lucide-react';
import Background3D from './components/Background3D';
import CursorFX from './components/CursorFX';
import Header from './components/Header';
import { useApp, type TabKey } from './state';
import DataView from './views/DataView';
import MatrixView from './views/MatrixView';
import TableView from './views/TableView';
import ActionsView from './views/ActionsView';
import AprioriView from './views/AprioriView';
import CFView from './views/CFView';
import CompareView from './views/CompareView';
import StoreView from './views/StoreView';
import { EmptyState } from './components/ui';

const TABS: { key: TabKey; label: string; icon: typeof Database; needsData: boolean }[] = [
  { key: 'data', label: 'Data', icon: Database, needsData: false },
  { key: 'matrix', label: 'RFM Matrix', icon: ScatterChart, needsData: true },
  { key: 'table', label: 'RFM Table', icon: Table2, needsData: true },
  { key: 'actions', label: 'Actions', icon: Megaphone, needsData: true },
  { key: 'apriori', label: 'Apriori', icon: Link2, needsData: true },
  { key: 'cf', label: 'Collaborative filtering', icon: Users, needsData: true },
  { key: 'compare', label: 'Compare', icon: Scale, needsData: true },
];

const VIEWS: Record<TabKey, () => JSX.Element> = {
  data: DataView, matrix: MatrixView, table: TableView, actions: ActionsView,
  apriori: AprioriView, cf: CFView, compare: CompareView,
};

export default function App() {
  const { mode, tab, setTab, status, setMode } = useApp();
  const current = TABS.find((t) => t.key === tab)!;
  const View = VIEWS[tab];
  const showEmpty = current.needsData && status !== 'ready';
  const idx = TABS.findIndex((t) => t.key === tab);
  const next = TABS[idx + 1];
  return (
    <div className="relative min-h-full">
      <Background3D />
      <CursorFX />
      <Header />
      <main className="relative z-10 mx-auto max-w-[1400px] px-4 pb-16 pt-4 sm:px-6">
        {mode === 'manager' && (
          <nav className="card mb-5 flex gap-1 overflow-x-auto p-1.5" aria-label="Manager sections">
            {TABS.map((t) => {
              const on = t.key === tab;
              return (
                <button key={t.key} onClick={() => setTab(t.key)} aria-current={on ? 'page' : undefined}
                  className="relative flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition">
                  {on && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-xl" style={{ background: 'color-mix(in srgb, var(--accent) 14%, transparent)' }} transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
                  <t.icon size={16} className="relative" style={{ color: on ? 'var(--accent)' : 'var(--muted)' }} />
                  <span className="relative" style={{ color: on ? 'var(--text)' : 'var(--muted)' }}><span className="mr-1 text-xs tabular-nums opacity-60">{TABS.indexOf(t) + 1}</span>{t.label}</span>
                </button>
              );
            })}
          </nav>
        )}
        <AnimatePresence mode="wait">
          <motion.div key={mode === 'store' ? 'store' : tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
            {mode === 'store' ? (status === 'ready' ? <StoreView /> : <EmptyState />) : showEmpty ? <EmptyState /> : <View />}
          </motion.div>
        </AnimatePresence>
        {/* presentation flow: one click to the next screen */}
        {mode === 'manager' && status === 'ready' && (
          <div className="mt-8 flex justify-end">
            {next ? (
              <button className="btn-ghost" onClick={() => { setTab(next.key); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                Next: <b>{idx + 2}. {next.label}</b> <ArrowRight size={16} style={{ color: 'var(--accent)' }} />
              </button>
            ) : (
              <button className="btn-primary" onClick={() => { setMode('store'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                Next: try it in the Live Store <ArrowRight size={16} />
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
