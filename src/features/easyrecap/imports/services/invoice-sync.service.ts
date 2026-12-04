import { api } from '@/services/api-client';
import type { AccurateInvoiceCheck } from '../types';

const path = (batchId: string, rowId: string) =>
  `/imports/${encodeURIComponent(batchId)}/rows/${encodeURIComponent(rowId)}/accurate-sync`;
export const checkAccurateInvoice = (batchId: string, rowId: string, version: number) =>
  api<Pick<AccurateInvoiceCheck, 'status' | 'message'>>(path(batchId, rowId), {
    method: 'POST',
    body: JSON.stringify({ version }),
  });

export const resolveAccurateInvoice = (
  batchId: string,
  rowId: string,
  input: {
    version: number;
    syncVersion: number;
    action: 'relink' | 'resubmit' | 'edit';
    confirmed: true;
  },
) =>
  api<{ recoveryBatchId?: string }>(path(batchId, rowId) + '/resolve', {
    method: 'POST',
    body: JSON.stringify(input),
  });
