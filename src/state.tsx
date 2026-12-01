// App-wide state: data, model results, settings, theme, live traffic.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AprioriSettings, CustomerRFM, PipelineResult, SegKey, SegmentedCustomer, Txn } from './lib/types';
import { DEFAULT_SETTINGS } from './lib/pipeline';
import { computeRFM, defaultCuts, segmentAll, segmentOf, type Cuts } from './lib/rfm';
import { workerApi } from './lib/workerClient';
import { generateSample } from './lib/sampleData';
import { autoMap, type Field } from './lib/clean';
import { makeLiveOrder } from './lib/traffic';
import { mulberry32 } from './lib/util';

export type Mode = 'manager' | 'store';
export type TabKey = 'data' | 'matrix' | 'table' | 'actions' | 'apriori' | 'cf' | 'compare';
export type Theme = 'light' | 'dark';

export interface MoveEvent { id: string; name?: string; from: SegKey | null; to: SegKey; at: number; source: 'live' | 'store' }

export interface LiveStats { on: boolean; speed: number; orders: number; revenue: number; startedAt: number; revenueWindow: { t: number; v: number }[] }

interface Ctx {
  theme: Theme; setTheme: (t: Theme) => void;
  mode: Mode; setMode: (m: Mode) => void;
  tab: TabKey; setTab: (t: TabKey) => void;
  status: 'empty' | 'loading' | 'ready' | 'error'; progress: string; error: string;
  datasetName: string;
  result: PipelineResult | null;
  txns: Txn[];
  customers: CustomerRFM[];
  segmented: SegmentedCustomer[];
  segmentById: Map<string, SegmentedCustomer>;
  history: Record<string, Record<number, number>>;
  names: string[];
  cuts: Cuts; setCuts: (c: Cuts) => void; resetCuts: () => void;
  settings: AprioriSettings; setSettings: (s: AprioriSettings) => void;
  loadSample: () => void;
  loadRecords: (records: Record<string, unknown>[], mapping: Partial<Record<Field, string>>, name: string) => void;
  addOrder: (lines: Txn[], source: 'live' | 'store') => void;
  refreshModels: () => void;
  live: LiveStats; setLiveOn: (on: boolean) => void; setLiveSpeed: (n: number) => void;
  moves: MoveEvent[];
  tableFilter: SegKey | null; setTableFilter: (s: SegKey | null) => void;
  selectedCustomer: string | null; setSelectedCustomer: (id: string | null) => void;
  modelsUpdatedAt: number;
}

const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp outside provider');
  return c;
};

function readTheme(): Theme {
  try { return (localStorage.getItem('rfm-theme') as Theme) || 'light'; } catch { return 'light'; }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readTheme);
  const [mode, setMode] = useState<Mode>('manager');
  const [tab, setTab] = useState<TabKey>('data');
  const [status, setStatus] = useState<Ctx['status']>('empty');
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [datasetName, setDatasetName] = useState('');
  const [result, setResult] = useState<PipelineResult | null>(null);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [customers, setCustomers] = useState<CustomerRFM[]>([]);
  const [history, setHistory] = useState<Record<string, Record<number, number>>>({});
  const [cuts, setCutsState] = useState<Cuts>({ recencyCut: 60, frequencyCut: 3 });
  const [settings, setSettingsState] = useState<AprioriSettings>(DEFAULT_SETTINGS);
  const [moves, setMoves] = useState<MoveEvent[]>([]);
  const [tableFilter, setTableFilter] = useState<SegKey | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);
  const [live, setLive] = useState<LiveStats>({ on: false, speed: 4, orders: 0, revenue: 0, startedAt: 0, revenueWindow: [] });
  const [modelsUpdatedAt, setModelsUpdatedAt] = useState(0);

  // keep latest values for callbacks / intervals
  const ref = useRef({ txns, customers, history, result, cuts, settings, live });
  ref.current = { txns, customers, history, result, cuts, settings, live };

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    try { localStorage.setItem('rfm-theme', t); } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => { document.documentElement.classList.toggle('dark', theme === 'dark'); }, [theme]);

  const applyResult = useCallback((r: PipelineResult, keepCuts = false) => {
    setResult(r);
    setTxns(r.txns);
    setCustomers(r.customers);
    setHistory(r.history);
    if (!keepCuts) setCutsState(defaultCuts(r.customers));
    setStatus('ready');
    setProgress('');
    setModelsUpdatedAt(Date.now());
  }, []);

  const loadRecords = useCallback((records: Record<string, unknown>[], mapping: Partial<Record<Field, string>>, name: string) => {
    setStatus('loading'); setError(''); setProgress('Starting');
    setMoves([]);
    setLive((l) => ({ ...l, on: false, orders: 0, revenue: 0, revenueWindow: [] }));
    workerApi
      .cleanAndRun({ records, mapping, settings: ref.current.settings }, setProgress)
      .then((r) => {
        if (!r.txns.length) throw new Error('No valid rows after cleaning. Check the column mapping.');
        setDatasetName(name);
        applyResult(r);
      })
      .catch((e: Error) => { setStatus('error'); setError(e.message); });
  }, [applyResult]);

  const loadSample = useCallback(() => {
    const rows = generateSample(100) as unknown as Record<string, unknown>[];
    loadRecords(rows, autoMap(Object.keys(rows[0])), 'Sample grocery data · 100 customers');
  }, [loadRecords]);

  /** Re-run Apriori, collaborative filtering and evaluation on the current data. */
  const refreshModels = useCallback(() => {
    const { txns: t, result: r, settings: s } = ref.current;
    if (!r) return;
    const sentLength = t.length;
    workerApi.run({ txns: t, health: r.health, settings: s, analysisDay: r.analysisDay }).then((res) => {
      // Orders that arrived while the worker was busy must not be lost:
      // take the new models (rules, similarity, evaluation) but keep the newest data.
      if (ref.current.txns.length > sentLength) {
        setResult({ ...res, txns: ref.current.txns, customers: ref.current.customers, history: ref.current.history });
        setModelsUpdatedAt(Date.now());
      } else applyResult(res, true);
    });
  }, [applyResult]);

  const setSettings = useCallback((s: AprioriSettings) => {
    setSettingsState(s);
    ref.current.settings = s;
    refreshModels();
  }, [refreshModels]);

  const setCuts = useCallback((c: Cuts) => setCutsState(c), []);
  const resetCuts = useCallback(() => setCutsState(defaultCuts(ref.current.customers)), []);

  /** Append an order (live stream or store checkout), update RFM and log any segment moves. */
  const addOrder = useCallback((lines: Txn[], source: 'live' | 'store') => {
    if (!lines.length) return;
    const { txns: t, history: h, result: r, cuts: c, customers: before } = ref.current;
    if (!r) return;
    const nextTxns = t.concat(lines);
    const cid = lines[0].customer_id;
    const nextHist = { ...h, [cid]: { ...(h[cid] ?? {}) } };
    const idx = new Map(r.products.map((p, i) => [p.name, i]));
    for (const p of new Set(lines.map((l) => idx.get(l.product)!))) nextHist[cid][p] = (nextHist[cid][p] ?? 0) + 1;
    const nextCustomers = computeRFM(nextTxns, r.analysisDay);
    const prev = before.find((x) => x.id === cid);
    const now = nextCustomers.find((x) => x.id === cid)!;
    const fromSeg = prev ? segmentOf(prev, c) : null;
    const toSeg = segmentOf(now, c);
    if (fromSeg !== toSeg) setMoves((m) => [{ id: cid, name: now.name, from: fromSeg, to: toSeg, at: Date.now(), source }, ...m].slice(0, 60));
    setTxns(nextTxns);
    setHistory(nextHist);
    setCustomers(nextCustomers);
    ref.current = { ...ref.current, txns: nextTxns, history: nextHist, customers: nextCustomers };
    const value = lines.reduce((a, l) => a + l.quantity * l.unit_price, 0);
    if (source === 'live') {
      const tnow = Date.now();
      setLive((l) => ({ ...l, orders: l.orders + 1, revenue: l.revenue + value, revenueWindow: [...l.revenueWindow.filter((x) => tnow - x.t < 60000), { t: tnow, v: value }] }));
    }
    window.dispatchEvent(new CustomEvent('order-pulse', { detail: { value } }));
  }, []);

  // Live traffic loop
  const rndRef = useRef(mulberry32(2026));
  useEffect(() => {
    if (!live.on || status !== 'ready') return;
    const tickMs = 1000 / live.speed;
    const id = window.setInterval(() => {
      const { result: r, customers: cs, history: h } = ref.current;
      if (!r) return;
      const info: Record<string, { name?: string; city?: string }> = {};
      for (const c of cs) info[c.id] = { name: c.name, city: c.city };
      const lines = makeLiveOrder(rndRef.current, cs.map((c) => c.id), cs.map((c) => c.frequency * c.frequency + 1), h, r.products, r.apriori.rules, r.analysisDay - 1, info);
      addOrder(lines, 'live');
    }, tickMs);
    const refresh = window.setInterval(() => refreshModels(), 30000);
    return () => { window.clearInterval(id); window.clearInterval(refresh); };
  }, [live.on, live.speed, status, addOrder, refreshModels]);

  // open with the sample data already loaded, so the demo never starts on an empty screen
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    loadSample();
  }, [loadSample]);

  const setLiveOn = useCallback((on: boolean) => setLive((l) => ({ ...l, on, startedAt: on && !l.startedAt ? Date.now() : l.startedAt })), []);
  const setLiveSpeed = useCallback((n: number) => setLive((l) => ({ ...l, speed: n })), []);

  const segmented = useMemo(() => segmentAll(customers, cuts), [customers, cuts]);
  const segmentById = useMemo(() => new Map(segmented.map((c) => [c.id, c])), [segmented]);
  const names = useMemo(() => result?.products.map((p) => p.name) ?? [], [result]);

  const value: Ctx = {
    theme, setTheme, mode, setMode, tab, setTab, status, progress, error, datasetName,
    result, txns, customers, segmented, segmentById, history, names,
    cuts, setCuts, resetCuts, settings, setSettings, loadSample, loadRecords, addOrder, refreshModels,
    live, setLiveOn, setLiveSpeed, moves, tableFilter, setTableFilter, selectedCustomer, setSelectedCustomer, modelsUpdatedAt,
  };
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
