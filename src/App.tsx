import { AnimatePresence, motion } from 'framer-motion';
import { Database, ScatterChart, Table2, Megaphone, Link2, Users, Scale, Gauge } from 'lucide-react';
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
import ScaleView from './views/ScaleView';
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
  { key: 'scale', label: 'Scale test', icon: Gauge, needsData: false },
];

const VIEWS: Record<TabKey, () => JSX.Element> = {
  data: DataView, matrix: MatrixView, table: TableView, actions: ActionsView,
  apriori: AprioriView, cf: CFView, compare: CompareView, scale: ScaleView,
};

export default function App() {
  const { mode, tab, setTab, status } = useApp();
  const current = TABS.find((t) => t.key === tab)!;
  const View = VIEWS[tab];
  const showEmpty = current.needsData && status !== 'ready';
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
                  <span className="relative" style={{ color: on ? 'var(--text)' : 'var(--muted)' }}>{t.label}</span>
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
      </main>
    </div>
  );
}
