import { api } from '@/services/api-client';
import type {
  ReceiptAccurateCheck,
  ReceiptDraft,
  ReceiptFilters,
  ReceiptSyncTarget,
} from '../types';

export function getReceiptSyncTargets(filters: ReceiptFilters, signal?: AbortSignal) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters))
    if (value !== '') query.set(key, String(value));
  return api<ReceiptSyncTarget[]>(`/receipts/accurate-sync/targets?${query}`, { signal });
}
export const checkAccurateReceipt = (target: ReceiptSyncTarget) =>
  api<ReceiptAccurateCheck>(`/receipts/${encodeURIComponent(target.id)}/accurate-sync`, {
    method: 'POST',
    body: JSON.stringify({ version: target.version }),
  });
export const resolveAccurateReceipt = (check: ReceiptAccurateCheck, action: 'relink' | 'edit') =>
  api<ReceiptDraft>(`/receipts/${encodeURIComponent(check.receiptId)}/accurate-sync/resolve`, {
    method: 'POST',
    body: JSON.stringify({
      version: check.receiptVersion,
      syncVersion: check.version,
      action,
      confirmed: true,
    }),
  });
