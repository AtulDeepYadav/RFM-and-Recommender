import { useMemo, useRef, useState } from 'react';
import Papa from 'papaparse';
import { motion } from 'framer-motion';
import { Upload, Sparkles, Download, CheckCircle2, AlertCircle, FileSpreadsheet, ArrowRight, Timer } from 'lucide-react';
import { useApp } from '../state';
import { Card, SectionHeader, Stat, ExplainButton, SegBadge, ScorePill, fadeUp } from '../components/ui';
import { FIELDS, autoMap, mappingComplete, type Field } from '../lib/clean';
import { TEMPLATE_HEADER, generateSample } from '../lib/sampleData';
import { dayToLabel, downloadCSV, inr, num, byCustomerId } from '../lib/util';
import { RFMExplainer } from '../explainers';

export default function DataView() {
  const app = useApp();
  const { status, progress, error, result, loadSample, loadRecords } = app;
  const [pending, setPending] = useState<{ name: string; headers: string[]; records: Record<string, unknown>[]; map: Partial<Record<Field, string>> } | null>(null);
  const [drag, setDrag] = useState(false);
  const [parseError, setParseError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const onFile = (file: File) => {
    setParseError('');
    Papa.parse<Record<string, unknown>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (res) => {
        const headers = res.meta.fields ?? [];
        if (!res.data.length || !headers.length) { setParseError('The file looks empty or has no header row.'); return; }
        // Pre-fill the mapping from known column names; the user confirms before processing.
        setPending({ name: file.name, headers, records: res.data, map: autoMap(headers) });
      },
      error: (err) => setParseError(err.message),
    });
  };

  const template = () => {
    const rows = generateSample(5, 3).slice(0, 12);
    downloadCSV('rfm_template.csv', [TEMPLATE_HEADER, ...rows.map((r) => TEMPLATE_HEADER.map((h) => (r as unknown as Record<string, string | number>)[h]))]);
  };

  return (
    <div className="space-y-5">
      <SectionHeader title="Data" subtitle="Load purchase data, check its quality, and see how raw rows turn into RFM numbers." />
      <div className="grid items-start gap-5 lg:grid-cols-[1.1fr_1fr]">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold">Load data</h3>
            <button className="btn-ghost !py-1.5 text-xs" onClick={template}><Download size={14} /> CSV template</button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <button onClick={loadSample} disabled={status === 'loading'} className="card flex flex-col items-start gap-2 p-4 text-left transition hover:-translate-y-0.5" style={{ borderColor: 'color-mix(in srgb, var(--accent) 40%, var(--border))' }}>
              <Sparkles style={{ color: 'var(--accent)' }} />
              <span className="font-semibold">Use sample data</span>
              <span className="muted text-xs">100 customers · 40 grocery products · 12 months · ~2,200 rows</span>
            </button>
            <div
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) onFile(f); }}
              onClick={() => fileRef.current?.click()}
              role="button" tabIndex={0}
              className="flex cursor-pointer flex-col items-start gap-2 rounded-[18px] border-2 border-dashed p-4 transition"
              style={{ borderColor: drag ? 'var(--accent)' : 'var(--border)', background: drag ? 'color-mix(in srgb, var(--accent) 8%, transparent)' : 'transparent' }}>
              <Upload style={{ color: 'var(--accent)' }} />
              <span className="font-semibold">Upload CSV</span>
              <span className="muted text-xs">Drag and drop, or click to choose a file</span>
              <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
            </div>
          </div>
          {status === 'loading' && (
            <div className="mt-4 flex items-center gap-2 text-sm" style={{ color: 'var(--accent)' }}>
              <motion.span className="h-4 w-4 rounded-full border-2 border-current border-t-transparent" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }} />
              Processing data… {progress}
            </div>
          )}
          {(error || parseError) && <div className="mt-4 flex items-center gap-2 text-sm text-rose-500"><AlertCircle size={16} /> {error || parseError}</div>}

          {pending && (
            <motion.div {...fadeUp} className="mt-5 rounded-2xl p-4" style={{ border: '1px solid var(--border)', background: 'var(--card-solid)' }}>
              <div className="mb-3 flex items-center gap-2 text-sm"><FileSpreadsheet size={16} style={{ color: 'var(--accent)' }} /> <b>{pending.name}</b> <span className="muted">· {num(pending.records.length)} rows · match your columns</span></div>
              <div className="grid gap-2 sm:grid-cols-2">
                {FIELDS.map((f) => (
                  <label key={f.key} className="text-sm">
                    <span className="mb-1 flex items-center gap-1">{f.label}{f.required && <span className="text-rose-500">*</span>}</span>
                    <select className="input" value={pending.map[f.key] ?? ''} onChange={(e) => setPending({ ...pending, map: { ...pending.map, [f.key]: e.target.value || undefined } })}>
                      <option value="">{f.required ? '— choose column —' : '— not in file —'}</option>
                      {pending.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </label>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="muted text-xs">{mappingComplete(pending.map) ? 'All required columns matched.' : 'Match every column marked *.'}</span>
                <div className="flex gap-2">
                  <button className="btn-ghost" onClick={() => setPending(null)}>Cancel</button>
                  <button className="btn-primary" disabled={!mappingComplete(pending.map)} onClick={() => { loadRecords(pending.records, pending.map, pending.name); setPending(null); }}>Process data <ArrowRight size={16} /></button>
                </div>
              </div>
            </motion.div>
          )}
        </Card>

        <Card>
          <h3 className="mb-3 font-semibold">Expected format</h3>
          <p className="muted mb-3 text-sm">One row per product per order. Column names can differ: you match them after upload.</p>
          <table className="tbl w-full">
            <thead><tr><th>Column</th><th>Required</th><th>Example</th></tr></thead>
            <tbody>
              {FIELDS.map((f) => (
                <tr key={f.key}><td className="font-mono text-xs">{f.key}</td><td>{f.required ? 'Yes' : 'Optional'}</td><td className="muted">{f.hint}</td></tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      {status === 'ready' && result && <Health />}
      {status === 'ready' && result && <RawToRFM />}
    </div>
  );
}

function Health() {
  const { result, txns } = useApp();
  const h = result!.health;
  const totalMs = Object.values(result!.timings).reduce((a, b) => a + b, 0);
  return (
    <motion.div {...fadeUp} className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Rows kept" value={num(h.rowsKept)} sub={`of ${num(h.rowsRead)} read`} />
        <Stat label="Customers" value={num(h.customers)} />
        <Stat label="Orders" value={num(h.invoices)} />
        <Stat label="Products" value={num(h.products)} />
        <Stat label="Revenue" value={inr(h.revenue)} />
        <Stat label="Date range" value={<span className="text-sm leading-6">{dayToLabel(h.firstDay)} –<br />{dayToLabel(h.lastDay)}</span>} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="mb-3 flex items-center gap-2 font-semibold"><CheckCircle2 size={18} className="text-emerald-500" /> Data health</h3>
          <ul className="space-y-2 text-sm">
            {h.removed.map((r) => (
              <li key={r.reason} className="flex items-center justify-between gap-3">
                <span className="muted">{r.reason}</span>
                <span className={`chip ${r.count ? 'bg-rose-500/10 text-rose-500' : 'bg-emerald-500/10 text-emerald-600'}`}>{r.count ? `${num(r.count)} removed` : 'none'}</span>
              </li>
            ))}
            <li className="flex items-center justify-between gap-3">
              <span className="muted">Unusually large lines (above 99th percentile)</span>
              <span className="chip bg-amber-500/10 text-amber-600">{num(h.outliersFlagged)} flagged, kept</span>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span className="muted">Product names standardised (spacing and capitals)</span>
              <span className="chip bg-emerald-500/10 text-emerald-600">done</span>
            </li>
          </ul>
          {txns.length > h.rowsKept && <p className="muted mt-3 text-xs">+ {num(txns.length - h.rowsKept)} rows added this session from live traffic and store checkouts.</p>}
        </Card>
        <Card>
          <h3 className="mb-3 flex items-center gap-2 font-semibold"><Timer size={18} style={{ color: 'var(--accent)' }} /> Processing steps and time</h3>
          <div className="space-y-2.5">
            {Object.entries(result!.timings).map(([k, v]) => (
              <div key={k} className="text-sm">
                <div className="flex justify-between"><span>{k}</span><span className="tabular-nums muted">{v < 1 ? '<1' : num(v)} ms</span></div>
                <div className="mt-1 h-1.5 rounded-full" style={{ background: 'var(--border)' }}>
                  <motion.div initial={{ width: 0 }} animate={{ width: `${Math.max(2, (v / totalMs) * 100)}%` }} transition={{ duration: 0.7 }} className="h-full rounded-full" style={{ background: 'var(--accent)' }} />
                </div>
              </div>
            ))}
          </div>
          <p className="muted mt-3 text-xs">All steps run inside the browser, in the background, so the page stays smooth while data is processed.</p>
        </Card>
      </div>
    </motion.div>
  );
}

function RawToRFM() {
  const { segmented, txns, result } = useApp();
  const sorted = useMemo(() => [...segmented].sort(byCustomerId), [segmented]);
  // start the walkthrough on the top spender: a clear Champions example
  const [id, setId] = useState(() => [...segmented].sort((a, b) => b.monetary - a.monetary)[0]?.id ?? '');
  const [open, setOpen] = useState(false);
  const c = segmented.find((x) => x.id === id) ?? sorted[0];
  if (!c) return null;
  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">How raw data becomes RFM</h3>
          <p className="muted text-sm">Pick any customer to see their three numbers, scores and segment.</p>
        </div>
        <div className="flex gap-2">
          <select className="input !w-64" value={c.id} onChange={(e) => setId(e.target.value)}>
            {sorted.map((x) => <option key={x.id} value={x.id}>{x.id}{x.name ? ` · ${x.name}` : ''}</option>)}
          </select>
          <ExplainButton onClick={() => setOpen(true)} label="Play animation" />
        </div>
      </div>
      <div className="grid items-center gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
        <div className="rounded-xl p-4" style={{ border: '1px solid var(--border)' }}>
          <div className="label">Raw</div>
          <div className="mt-1 text-sm">{num(txns.filter((t) => t.customer_id === c.id).length)} purchase rows</div>
          <div className="muted text-xs">first order {dayToLabel(c.firstDay)} · last {dayToLabel(c.lastDay)}</div>
        </div>
        <ArrowRight className="muted hidden md:block" />
        <div className="grid grid-cols-3 gap-2 rounded-xl p-4 text-center" style={{ border: '1px solid var(--border)' }}>
          <div><div className="label">R</div><div className="font-semibold tabular-nums">{c.recency}d</div></div>
          <div><div className="label">F</div><div className="font-semibold tabular-nums">{c.frequency}</div></div>
          <div><div className="label">M</div><div className="font-semibold tabular-nums">{inr(c.monetary)}</div></div>
        </div>
        <ArrowRight className="muted hidden md:block" />
        <div className="flex items-center justify-between rounded-xl p-4" style={{ border: '1px solid var(--border)' }}>
          <div className="flex gap-1"><ScorePill v={c.r} /><ScorePill v={c.f} /><ScorePill v={c.m} /></div>
          <SegBadge seg={c.segment} />
        </div>
      </div>
      <RFMExplainer open={open} onClose={() => setOpen(false)} customer={c} txns={txns} all={segmented} analysisDay={result!.analysisDay} />
    </Card>
  );
}
