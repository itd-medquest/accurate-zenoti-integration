import type { Invoice } from '@/features/easyrecap/invoices/types';
export type Dashboard = {
  integrationMode?: 'simulation' | 'live';
  summary: {
    total: number;
    synced: number;
    processing: number;
    failed: number;
    pending: number;
    closed: number;
    open: number;
    outstanding: number;
    local?: number;
    simulation?: number;
    invoices?: number;
    receipts?: number;
    partial?: number;
  };
  breakdown?: Record<'invoice' | 'receipt', {
    total: number;
    synced: number;
    pending: number;
    processing: number;
    failed: number;
    local: number;
    simulation: number;
  }>;
  health?: { completed: number; synced: number; failed: number; excluded: number };
  hasActiveWork?: boolean;
  rate: number;
  trend: { date: string; total: number; synced: number; failed: number }[];
  recent: (Invoice & { dashboardStatus?: 'synced' | 'pending' | 'processing' | 'failed' | 'local' | 'simulation' })[];
  errors: { message: string; count: number }[];
};
