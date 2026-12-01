// Small shared UI building blocks.
import { type ReactNode, useState } from 'react';
import { motion } from 'framer-motion';
import { Info, PlayCircle, Database } from 'lucide-react';
import type { SegKey } from '../lib/types';
import { SEGMENTS } from '../lib/rfm';
import { useApp } from '../state';

export function Card({ children, className = '', pad = true }: { children: ReactNode; className?: string; pad?: boolean }) {
  return <div className={`card ${pad ? 'p-5' : ''} ${className}`}>{children}</div>;
}

export function SectionHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        {subtitle && <p className="muted mt-1 max-w-3xl text-sm">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, sub, accent }: { label: ReactNode; value: ReactNode; sub?: ReactNode; accent?: string }) {
  return (
    <div className="card px-4 py-3">
      <div className="label">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums" style={accent ? { color: accent } : undefined}>{value}</div>
      {sub && <div className="muted mt-0.5 text-xs">{sub}</div>}
    </div>
  );
}

/** Hover / focus tooltip with a one-sentence plain explanation. */
export function Tip({ text, children }: { text: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex items-center gap-1" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      {children}
      <button type="button" aria-label={text} className="muted inline-flex" onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}>
        <Info size={13} />
      </button>
      {open && (
        <span className="absolute left-1/2 top-full z-50 mt-1.5 w-60 -translate-x-1/2 rounded-lg px-3 py-2 text-xs font-normal normal-case tracking-normal shadow-lg"
          style={{ background: 'var(--card-solid)', border: '1px solid var(--border)', color: 'var(--text)' }}>
          {text}
        </span>
      )}
    </span>
  );
}

export function SegBadge({ seg, size = 'sm' }: { seg: SegKey; size?: 'sm' | 'md' }) {
  const s = SEGMENTS[seg];
  return (
    <span className={`chip ${size === 'md' ? 'px-3 py-1 text-sm' : ''}`} style={{ background: s.tint, color: s.color }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
      {s.name}
    </span>
  );
}

export function ScorePill({ v }: { v: number }) {
  const hues = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#10b981'];
  return (
    <span className="inline-flex h-6 w-6 items-center justify-center rounded-md text-xs font-semibold text-white" style={{ background: hues[v - 1] ?? '#94a3b8' }}>
      {v}
    </span>
  );
}

export function Slider({ label, value, min, max, step, onChange, format, tip }: {
  label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format: (v: number) => string; tip?: string;
}) {
  return (
    <label className="block">
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="font-medium">{tip ? <Tip text={tip}>{label}</Tip> : label}</span>
        <span className="tabular-nums" style={{ color: 'var(--accent)' }}>{format(value)}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function ExplainButton({ onClick, label = 'Explain' }: { onClick: () => void; label?: string }) {
  return (
    <button className="btn-ghost" onClick={onClick}>
      <PlayCircle size={16} style={{ color: 'var(--accent)' }} /> {label}
    </button>
  );
}

export function EmptyState() {
  const { loadSample, setTab, mode, setMode, status, progress } = useApp();
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card mx-auto mt-10 max-w-lg p-10 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl" style={{ background: 'color-mix(in srgb, var(--accent) 14%, transparent)' }}>
        <Database style={{ color: 'var(--accent)' }} />
      </div>
      <h3 className="text-lg font-semibold">No data loaded yet</h3>
      <p className="muted mt-1 text-sm">Load the built-in sample (100 customers, 12 months) or upload your own CSV on the Data tab.</p>
      <div className="mt-5 flex justify-center gap-2">
        <button className="btn-primary" disabled={status === 'loading'} onClick={loadSample}>{status === 'loading' ? `Loading… ${progress}` : 'Load sample data'}</button>
        <button className="btn-ghost" onClick={() => { if (mode !== 'manager') setMode('manager'); setTab('data'); }}>Upload CSV</button>
      </div>
    </motion.div>
  );
}

export const fadeUp = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.35, ease: 'easeOut' as const },
};
