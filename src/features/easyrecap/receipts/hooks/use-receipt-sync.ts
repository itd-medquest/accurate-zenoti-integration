'use client';
import { useEffect, useRef, useState } from 'react';
import type { ReceiptFilters, ReceiptSyncTarget } from '../types';
import { checkAccurateReceipt, getReceiptSyncTargets } from '../services/receipt-sync.service';

export function useReceiptSync({
  refresh,
  onError,
}: {
  refresh: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [progress, setProgress] = useState<{
    done: number;
    total: number;
    stopping: boolean;
  } | null>(null);
  const [summary, setSummary] = useState('');
  const running = useRef(false),
    stop = useRef(false),
    alive = useRef(true);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stop.current = true;
      controller.current?.abort();
    };
  }, []);
  async function check(targets?: ReceiptSyncTarget[], filters?: ReceiptFilters) {
    if (running.current) return;
    running.current = true;
    stop.current = false;
    setProgress({ done: 0, total: 0, stopping: false });
    setSummary('');
    onError('');
    let done = 0;
    let lastError = '';
    const counts = { MATCHED: 0, MISSING: 0, RELINK_REQUIRED: 0, DIFFERENT: 0, ERROR: 0 };
    try {
      controller.current = new AbortController();
      const requested = filters
        ? await getReceiptSyncTargets(filters, controller.current.signal)
        : (targets ?? []);
      const unique = [...new Map(requested.map((target) => [target.id, target])).values()];
      for (const target of unique) {
        if (stop.current || !alive.current) break;
        if (alive.current) setProgress({ done, total: unique.length, stopping: false });
        try {
          const result = await checkAccurateReceipt(target);
          counts[result.status]++;
        } catch (cause) {
          counts.ERROR++;
          lastError = cause instanceof Error ? cause.message : 'Penerimaan belum dapat diperiksa.';
        }
        done++;
        if (alive.current) setProgress({ done, total: unique.length, stopping: stop.current });
      }
      if (alive.current) {
        await refresh();
        if (lastError) onError(lastError);
        setSummary(
          unique.length
            ? `${done}/${unique.length} penerimaan diperiksa: ${counts.MATCHED} tersinkron, ${counts.MISSING} tidak ditemukan, ${counts.RELINK_REQUIRED} perlu dihubungkan ulang, ${counts.DIFFERENT} berbeda, ${counts.ERROR} gagal diperiksa.${stop.current ? ' Sync dihentikan.' : ''}`
            : 'Tidak ada penerimaan aktual yang siap diperiksa pada filter ini.',
        );
      }
    } catch (cause) {
      if (alive.current)
        onError(cause instanceof Error ? cause.message : 'Sync penerimaan belum dapat dijalankan.');
    } finally {
      running.current = false;
      controller.current = null;
      if (alive.current) setProgress(null);
    }
  }
  return {
    progress,
    summary,
    check,
    cancel: () => {
      stop.current = true;
      setProgress((current) => current && { ...current, stopping: true });
    },
  };
}
