'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { invoiceBatchPath } from '../../routes';
import type { Batch, Row } from '../types';
import { checkAccurateInvoice, resolveAccurateInvoice } from '../services/invoice-sync.service';
import { getBatch } from '../services/imports.service';

export function useInvoiceSync({
  batch,
  setBusy,
  onUpdated,
  onError,
}: {
  batch: Batch | null;
  setBusy: (value: boolean) => void;
  onUpdated: (batch: Batch) => void;
  onError: (message: string) => void;
}) {
  const router = useRouter();
  const [progress, setProgress] = useState<{
    done: number;
    total: number;
    stopping: boolean;
  } | null>(null);
  const [summary, setSummary] = useState('');
  const [selection, setSelection] = useState<{
    row: Row;
    action: 'relink' | 'resubmit' | 'edit';
  } | null>(null);
  const [dialogError, setDialogError] = useState('');
  const running = useRef(false);
  const stop = useRef(false);
  const alive = useRef(true);
  const activeBatch = useRef(batch?.id);
  const focusTarget = useRef<HTMLElement | null>(null);
  const focusFallback = useRef<HTMLElement | null>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stop.current = true;
    };
  }, []);
  useEffect(() => {
    activeBatch.current = batch?.id;
    stop.current = true;
    setSummary('');
    setSelection(null);
  }, [batch?.id]);

  async function check(requested: Row[]) {
    if (!batch || running.current) return;
    const unique = [
      ...new Map(
        requested.filter((row) => row.canSyncAccurate).map((row) => [row.invoiceId, row]),
      ).values(),
    ];
    if (!unique.length) return;
    running.current = true;
    stop.current = false;
    setBusy(true);
    setSummary('');
    onError('');
    const counts = { MATCHED: 0, MISSING: 0, RELINK_REQUIRED: 0, DIFFERENT: 0, HELD: 0, ERROR: 0 };
    let done = 0;
    setProgress({ done, total: unique.length, stopping: false });
    try {
      for (const row of unique) {
        if (stop.current) break;
        try {
          const result = await checkAccurateInvoice(batch.id, row.id, batch.version);
          counts[result.status]++;
        } catch (error) {
          counts.ERROR++;
          if (alive.current)
            onError(error instanceof Error ? error.message : 'Pemeriksaan faktur gagal.');
        }
        done++;
        if (alive.current) setProgress({ done, total: unique.length, stopping: stop.current });
      }
      const updated = await getBatch(batch.id);
      if (alive.current && activeBatch.current === batch.id) {
        onUpdated(updated);
        setSummary(
          `${done}/${unique.length} faktur diperiksa: ${counts.MATCHED} tersinkron, ${counts.MISSING} tidak ditemukan, ${counts.RELINK_REQUIRED} perlu dihubungkan ulang, ${counts.DIFFERENT + counts.HELD} perlu diperiksa, ${counts.ERROR} gagal diperiksa.${stop.current ? ' Sync dihentikan setelah pemeriksaan terakhir selesai.' : ''}`,
        );
      }
    } catch (error) {
      if (alive.current)
        onError(
          error instanceof Error ? error.message : 'Hasil Sync gagal dimuat. Muat ulang preview.',
        );
    } finally {
      running.current = false;
      if (alive.current) {
        setBusy(false);
        setProgress(null);
      }
    }
  }

  function choose(row: Row, action: 'relink' | 'resubmit' | 'edit') {
    if (running.current) return;
    focusTarget.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    focusFallback.current = focusTarget.current?.closest('tr') ?? null;
    setDialogError('');
    setSelection({ row, action });
  }

  async function resolve() {
    if (!batch || !selection?.row.accurateSync || running.current) return;
    running.current = true;
    setBusy(true);
    setDialogError('');
    onError('');
    try {
      const result = await resolveAccurateInvoice(batch.id, selection.row.id, {
        version: batch.version,
        syncVersion: selection.row.accurateSync.version,
        action: selection.action,
        confirmed: true,
      });
      if (result.recoveryBatchId && alive.current && activeBatch.current === batch.id) {
        setSelection(null);
        router.push(`${invoiceBatchPath(result.recoveryBatchId)}?review=1`);
        return;
      }
      const updated = await getBatch(batch.id);
      if (alive.current && activeBatch.current === batch.id) {
        onUpdated(updated);
        setSummary(
          selection.action === 'relink'
            ? 'Referensi faktur diperbarui. Kembali ke penerimaan dan periksa kembali sisa tagihan.'
            : 'Pengiriman ulang masuk antrean. Status akan diperbarui setelah hasil Accurate terverifikasi.',
        );
        setSelection(null);
      }
    } catch (error) {
      if (alive.current)
        setDialogError(
          error instanceof Error
            ? error.message
            : 'Perubahan belum dapat disimpan. Jalankan Sync kembali.',
        );
    } finally {
      running.current = false;
      if (alive.current) setBusy(false);
    }
  }

  return {
    progress,
    summary,
    selection,
    dialogError,
    focusTarget,
    focusFallback,
    check,
    choose,
    resolve,
    close: () => {
      if (!running.current) setSelection(null);
    },
    cancel: () => {
      stop.current = true;
      setProgress((value) => value && { ...value, stopping: true });
    },
  };
}
