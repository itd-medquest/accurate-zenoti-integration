import { expect, test, type Page } from '@playwright/test';
import type { Dashboard } from '../../src/features/easyrecap/dashboard/types';
import { workspaceRoutingApi } from '../helpers/workspace-routing-api';

function data(): Dashboard {
  return {
    summary: { total: 15, synced: 8, pending: 3, processing: 1, failed: 1, local: 1, simulation: 1, invoices: 10, receipts: 5, partial: 1, closed: 9, open: 1, outstanding: 100 },
    breakdown: {
      invoice: { total: 10, synced: 6, pending: 1, processing: 0, failed: 1, local: 1, simulation: 1 },
      receipt: { total: 5, synced: 2, pending: 2, processing: 1, failed: 0, local: 0, simulation: 0 },
    },
    health: { completed: 9, synced: 8, failed: 1, excluded: 6 },
    hasActiveWork: false,
    rate: 88.9,
    recent: [], errors: [],
    trend: [{ date: '2026-12-03', total: 15, synced: 8, failed: 1 }],
  };
}
const card = (page: Page, label: string) => page.locator('.stat-card').filter({ has: page.getByText(label, { exact: true }) });

async function fixture(page: Page, response = data()) {
  const f = await workspaceRoutingApi(page);
  const queries: URL[] = [];
  await page.route('**/api/dashboard?*', async (route) => {
    queries.push(new URL(route.request().url()));
    await route.fulfill({ json: response });
  });
  return { ...f, queries, response };
}

for (const mobile of [false, true])
  test(`combined document cards display distinct states and reconcile totals (${mobile ? 'mobile' : 'desktop'})`, async ({ page }) => {
    const f = await fixture(page);
    await page.setViewportSize({ width: mobile ? 390 : 1600, height: mobile ? 844 : 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/easyrecap/dashboard');
    await expect(page.locator('.stats-grid .stat-card')).toHaveCount(5);
    for (const [label, value] of [['Total invoice', '15'], ['Berhasil tersinkron', '8'], ['Menunggu', '3'], ['Sedang diproses', '1'], ['Butuh perhatian', '1']])
      await expect(card(page, label).locator('strong')).toHaveText(value);
    await expect(card(page, 'Total invoice')).toContainText('Jumlah hasil seluruh invoices');
    await expect(card(page, 'Butuh perhatian')).toContainText('Gagal & perlu ditinjau');
    await expect(page.getByRole('img', { name: 'Keberhasilan sinkronisasi 88.9%' })).toBeVisible();
    await expect(page.getByText(/8 berhasil dari 9 hasil pengiriman aktual/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(f.writes).toEqual([]);
    expect(f.errors).toEqual([]);
    await page.screenshot({ path: `tmp/dashboard-metrics-${mobile ? 'mobile' : 'desktop'}.png`, fullPage: true });
  });

test('health distinguishes no outcomes from a zero-percent failure rate', async ({ page }) => {
  const response = data();
  response.health = { completed: 0, synced: 0, failed: 0, excluded: 15 };
  response.rate = 0;
  const f = await fixture(page, response);
  await page.goto('/easyrecap/dashboard');
  await expect(page.getByRole('img', { name: 'Belum ada hasil pengiriman aktual' })).toBeVisible();
  await expect(page.locator('.progress-ring strong')).toHaveText('—');
  response.health = { completed: 1, synced: 0, failed: 1, excluded: 14 };
  await page.reload();
  await expect(page.getByRole('img', { name: 'Keberhasilan sinkronisasi 0%' })).toBeVisible();
  await expect(page.locator('.progress-ring strong')).toHaveText('0%');
  expect(f.errors).toEqual([]);
});

test('company and period filters apply to the same combined dashboard request', async ({ page }) => {
  const f = await fixture(page);
  await page.goto('/easyrecap/dashboard');
  await expect(card(page, 'Total invoice')).toBeVisible();
  await page.getByRole('combobox', { name: 'Filter periode', exact: true }).click();
  await page.getByRole('option', { name: '7 hari terakhir', exact: true }).click();
  await expect.poll(() => f.queries.at(-1)?.searchParams.get('days')).toBe('7');
  await page.getByRole('combobox', { name: 'Filter cabang', exact: true }).click();
  await page.getByRole('option', { name: 'Company Routing', exact: true }).click();
  await expect.poll(() => f.queries.at(-1)?.searchParams.get('branch')).toBe('company');
  expect(f.queries.at(-1)?.searchParams.get('days')).toBe('7');
  expect(f.errors).toEqual([]);
});

test('an actual queued job polls even with no sending count, then stops when work finishes', async ({ page }) => {
  await page.clock.install();
  const response = data();
  response.summary.processing = 0;
  response.hasActiveWork = true;
  const f = await fixture(page, response);
  await page.goto('/easyrecap/dashboard');
  await expect(card(page, 'Sedang diproses').locator('strong')).toHaveText('0');
  const initial = f.queries.length;
  response.hasActiveWork = false;
  response.summary.synced = 9;
  await page.clock.fastForward(16_000);
  await expect(card(page, 'Berhasil tersinkron').locator('strong')).toHaveText('9');
  expect(f.queries.length).toBe(initial + 1);
  await page.clock.fastForward(45_000);
  expect(f.queries.length).toBe(initial + 1);
  expect(f.errors).toEqual([]);
});
