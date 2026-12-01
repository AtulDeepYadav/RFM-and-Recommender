// Step-by-step explainer: a visual that changes per step, a caption, Back/Next and autoplay.
import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';

export interface ExplainStep { title: string; text: ReactNode }

export default function ExplainPlayer({ open, onClose, title, steps, visual, stepMs = 4500 }: {
  open: boolean;
  onClose: () => void;
  title: string;
  steps: ExplainStep[];
  visual: (step: number) => ReactNode;
  stepMs?: number;
}) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  useEffect(() => { if (open) { setStep(0); setPlaying(true); } }, [open]);
  useEffect(() => {
    if (!open || !playing) return;
    if (step >= steps.length - 1) { setPlaying(false); return; }
    const t = setTimeout(() => setStep((s) => s + 1), stepMs);
    return () => clearTimeout(t);
  }, [open, playing, step, steps.length, stepMs]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') { setPlaying(false); setStep((s) => Math.min(steps.length - 1, s + 1)); }
      if (e.key === 'ArrowLeft') { setPlaying(false); setStep((s) => Math.max(0, s - 1)); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, steps.length]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
          <motion.div role="dialog" aria-modal="true" aria-label={title} className="card relative w-full max-w-4xl overflow-hidden !p-0" style={{ background: 'var(--card-solid)' }}
            initial={{ y: 24, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 24, scale: 0.97 }} transition={{ type: 'spring', stiffness: 300, damping: 28 }}>
            <div className="flex items-center justify-between px-5 pt-4">
              <div>
                <div className="label">Explain · step {step + 1} of {steps.length}</div>
                <h3 className="text-lg font-semibold">{title}</h3>
              </div>
              <button className="btn-ghost !px-2" onClick={onClose} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="relative mx-5 mt-3 overflow-hidden rounded-2xl" style={{ background: 'color-mix(in srgb, var(--accent) 5%, var(--card-solid))', border: '1px solid var(--border)', minHeight: 340 }}>
              {visual(step)}
            </div>
            <div className="px-5 py-4">
              <AnimatePresence mode="wait">
                <motion.div key={step} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
                  <div className="font-semibold">{steps[step].title}</div>
                  <div className="muted mt-1 text-sm leading-relaxed">{steps[step].text}</div>
                </motion.div>
              </AnimatePresence>
              <div className="mt-4 flex items-center justify-between">
                <div className="flex gap-1.5">
                  {steps.map((_, i) => (
                    <button key={i} aria-label={`Go to step ${i + 1}`} onClick={() => { setPlaying(false); setStep(i); }}
                      className="h-1.5 rounded-full transition-all" style={{ width: i === step ? 28 : 10, background: i <= step ? 'var(--accent)' : 'var(--border)' }} />
                  ))}
                </div>
                <div className="flex gap-2">
                  <button className="btn-ghost" disabled={step === 0} onClick={() => { setPlaying(false); setStep(step - 1); }}><ChevronLeft size={16} /> Back</button>
                  <button className="btn-ghost" onClick={() => { if (step >= steps.length - 1) setStep(0); setPlaying(!playing || step >= steps.length - 1); }}>
                    {playing ? <><Pause size={15} /> Pause</> : <><Play size={15} /> {step >= steps.length - 1 ? 'Replay' : 'Play'}</>}
                  </button>
                  <button className="btn-primary" onClick={() => { setPlaying(false); if (step < steps.length - 1) setStep(step + 1); else onClose(); }}>
                    {step < steps.length - 1 ? <>Next <ChevronRight size={16} /></> : 'Done'}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
