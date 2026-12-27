'use client';

import { useCallback, useEffect, useRef } from 'react';
import type { Job, RequestMessage } from '../../lib/mp3-editor.worker';

type Response = { id: number; result?: unknown; error?: string; verifying?: true };
type Pending = { resolve: (value: unknown) => void; reject: (reason: Error) => void; verifying?: () => void };

export function useMp3Jobs() {
  const worker = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, Pending>());
  const sequence = useRef(0);
  const stop = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
    for (const request of pending.current.values()) request.reject(new Error('cancelled'));
    pending.current.clear();
  }, []);
  useEffect(() => stop, [stop]);
  const run = useCallback(<T,>(job: Job, verifying?: () => void): Promise<T> => new Promise((resolve, reject) => {
    if (!worker.current) {
      worker.current = new Worker('/runtime/mp3-editor.worker.js', { type: 'module' });
      worker.current.onmessage = ({ data }: MessageEvent<Response>) => {
        const request = pending.current.get(data.id);
        if (!request) return;
        if (data.verifying) { request.verifying?.(); return; }
        pending.current.delete(data.id);
        if (data.error) request.reject(new Error(data.error));
        else request.resolve(data.result);
      };
      worker.current.onerror = () => {
        for (const request of pending.current.values()) request.reject(new Error('workerUnavailable'));
        pending.current.clear();
        stop();
      };
    }
    const id = ++sequence.current;
    pending.current.set(id, { resolve: value => resolve(value as T), reject, verifying });
    const message: RequestMessage = { id, job };
    try { worker.current.postMessage(message); }
    catch (error) { pending.current.delete(id); reject(error); }
  }), [stop]);
  return { run, stop };
}
