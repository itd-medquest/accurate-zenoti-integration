'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import type { Batch } from '../types';
import { removeBatch } from '../services/imports.service';
import { invoiceBatchPath } from '../../routes';

export function InvoiceRecoveryNotice({ batch, busy }: { batch: Batch; busy: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState('');
  if (!batch.recovery) return null;
  const origin = invoiceBatchPath(batch.recovery.originBatchId);
  async function cancel() {
    if (pending) return;
    setPending(true);
    setError('');
    try {
      await removeBatch(batch.id, { version: batch.version });
      setOpen(false);
      router.push(origin);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Draft belum dapat dibatalkan.');
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <Alert variant="info" className="mb-4" role="status">
        <AlertDescription className="flex flex-col gap-3">
          <p>
            {batch.recovery.status === 'DRAFT'
              ? 'Draft pemulihan faktur. Edit rincian, selesaikan pemeriksaan, lalu submit untuk mengirim ulang. Dokumen sumber dan batch sebelumnya tetap disimpan.'
              : 'Batch pemulihan faktur. Riwayat pengiriman sebelumnya tetap disimpan.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={busy || pending}
              onClick={() => router.push(origin)}
            >
              Lihat batch sebelumnya
            </Button>
            {batch.recovery.status === 'DRAFT' && (
              <Button
                variant="outline"
                size="sm"
                disabled={busy || pending}
                onClick={() => {
                  setError('');
                  setOpen(true);
                }}
              >
                Batalkan draft pemulihan
              </Button>
            )}
          </div>
        </AlertDescription>
      </Alert>
      <AlertDialog
        open={open}
        onOpenChange={(value) => {
          if (!pending) setOpen(value);
        }}
      >
        <AlertDialogContent
          onEscapeKeyDown={(event) => {
            if (pending) event.preventDefault();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Batalkan draft pemulihan faktur?</AlertDialogTitle>
            <AlertDialogDescription>
              Draft akan dihapus dari daftar. Dokumen sumber dan riwayat perubahan tetap disimpan.
              Anda dapat menjalankan Sync kembali pada batch sebelumnya.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Kembali</AlertDialogCancel>
            <Button variant="destructive" disabled={pending} onClick={() => void cancel()}>
              {pending ? 'Membatalkan…' : 'Batalkan pemulihan'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
