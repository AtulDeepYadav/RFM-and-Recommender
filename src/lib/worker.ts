/// <reference lib="webworker" />
// Background thread: heavy work runs here so the UI and the 3D background never freeze.
import { cleanRows, type Field } from './clean';
import { runPipeline } from './pipeline';
import type { AprioriSettings, Txn, HealthReport } from './types';

export type WorkerRequest =
  | { id: number; type: 'clean+run'; records: Record<string, unknown>[]; mapping: Partial<Record<Field, string>>; settings: AprioriSettings }
  | { id: number; type: 'run'; txns: Txn[]; health: HealthReport; settings: AprioriSettings; analysisDay?: number };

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
    }
  } catch (err) {
    ctx.postMessage({ id: msg.id, error: err instanceof Error ? err.message : String(err) });
  }
};
