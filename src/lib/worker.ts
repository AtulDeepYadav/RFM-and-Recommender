/// <reference lib="webworker" />
// Background thread: heavy work runs here so the UI and the 3D background never freeze.
import { cleanRows, type Field } from './clean';
import { runPipeline } from './pipeline';
import { generateSample } from './sampleData';
import type { AprioriSettings, Txn, HealthReport } from './types';

export type WorkerRequest =
  | { id: number; type: 'clean+run'; records: Record<string, unknown>[]; mapping: Partial<Record<Field, string>>; settings: AprioriSettings }
  | { id: number; type: 'run'; txns: Txn[]; health: HealthReport; settings: AprioriSettings; analysisDay?: number }
  | { id: number; type: 'scale'; rows: number; settings: AprioriSettings };

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const msg = e.data;
  const progress = (stage: string) => ctx.postMessage({ id: msg.id, progress: stage });
  try {
    if (msg.type === 'clean+run') {
      progress('Cleaning');
      const t0 = performance.now();
      const { txns, health } = cleanRows(msg.records, msg.mapping);
      const clean = performance.now() - t0;
      const result = runPipeline(txns, health, msg.settings, { onStage: progress });
      result.timings = { Cleaning: clean, ...result.timings };
      ctx.postMessage({ id: msg.id, result });
    } else if (msg.type === 'run') {
      const result = runPipeline(msg.txns, msg.health, msg.settings, { analysisDay: msg.analysisDay, onStage: progress });
      ctx.postMessage({ id: msg.id, result });
    } else if (msg.type === 'scale') {
      progress('Generating data');
      const t0 = performance.now();
      // ~23 rows per customer in the generator
      const records = generateSample(Math.max(20, Math.round(msg.rows / 23)), 7) as unknown as Record<string, unknown>[];
      const gen = performance.now() - t0;
      progress('Cleaning');
      const t1 = performance.now();
      const map = Object.fromEntries(Object.keys(records[0]).map((k) => [k, k])) as Partial<Record<Field, string>>;
      const { txns, health } = cleanRows(records, map);
      const clean = performance.now() - t1;
      const result = runPipeline(txns, health, msg.settings, { onStage: progress, skipEval: true });
      ctx.postMessage({
        id: msg.id,
        scale: {
          rows: txns.length,
          customers: health.customers,
          invoices: health.invoices,
          generateMs: gen,
          timings: { Cleaning: clean, ...result.timings },
          rules: result.apriori.rules.length,
        },
      });
    }
  } catch (err) {
    ctx.postMessage({ id: msg.id, error: err instanceof Error ? err.message : String(err) });
  }
};
