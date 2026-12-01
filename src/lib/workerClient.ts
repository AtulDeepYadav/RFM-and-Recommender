// Promise wrapper around the analytics Web Worker.
import type { WorkerRequest } from './worker';
import type { PipelineResult } from './types';

export interface ScaleResult {
  rows: number;
  customers: number;
  invoices: number;
  generateMs: number;
  timings: Record<string, number>;
  rules: number;
}

type Pending = { resolve: (v: any) => void; reject: (e: Error) => void; onProgress?: (s: string) => void };

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, Pending>();

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => {
    const { id, result, scale, error, progress } = e.data;
    const p = pending.get(id);
    if (!p) return;
    if (progress) { p.onProgress?.(progress); return; }
    pending.delete(id);
    if (error) p.reject(new Error(error));
    else p.resolve(result ?? scale);
  };
  return worker;
}

type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

function call<T>(req: DistOmit<WorkerRequest, 'id'>, onProgress?: (s: string) => void): Promise<T> {
  const id = ++seq;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress });
    getWorker().postMessage({ ...req, id });
  });
}

export const workerApi = {
  cleanAndRun: (req: Omit<Extract<WorkerRequest, { type: 'clean+run' }>, 'id' | 'type'>, onProgress?: (s: string) => void) =>
    call<PipelineResult>({ type: 'clean+run', ...req }, onProgress),
  run: (req: Omit<Extract<WorkerRequest, { type: 'run' }>, 'id' | 'type'>, onProgress?: (s: string) => void) =>
    call<PipelineResult>({ type: 'run', ...req }, onProgress),
  scale: (rows: number, settings: Extract<WorkerRequest, { type: 'scale' }>['settings'], onProgress?: (s: string) => void) =>
    call<ScaleResult>({ type: 'scale', rows, settings }, onProgress),
};
