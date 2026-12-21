import { expect, test } from '@playwright/test';
import { expectHeading, openPage, waitForAnalytics } from './helpers';

test.describe('dashboard', () => {
    test('shows independently verified operational KPIs', async ({ page }) => {
        await openPage(page, '/dashboard');
        await expectHeading(page, 'Operations overview');
        await waitForAnalytics(page);
        await expect(page.getByText('99,441', { exact: true })).toBeVisible();
        await expect(page.getByText('96,478', { exact: true })).toBeVisible();
        await expect(page.getByText(/13,221,498\.11/)).toBeVisible();
        await expect(page.getByText('4.09 / 5')).toBeVisible();
        await expect(page.getByText('96,470 eligible delivered orders; 8 excluded')).toBeVisible();
        await expect(page.getByText(/unreviewed/)).toBeVisible();
    });

    test('recalculates KPIs for a purchase-date range and restores the full period', async ({
        page,
    }) => {
        await openPage(page, '/dashboard');
        await waitForAnalytics(page);
        await expect(page.getByText('99,441')).toBeVisible();

        await page.locator('#start-date').fill('2018-01-01');
        await page.locator('#end-date').fill('2018-03-31');
        await expect(page.getByText('21,208')).toBeVisible();
        await expect(page.locator('#start-date')).toHaveValue('2018-01-01');
        await expect(page.locator('#end-date')).toHaveValue('2018-03-31');

        await page.getByRole('button', { name: 'Clear filters' }).click();
        await expect(page.getByText('99,441')).toBeVisible();
    });

    test('rejects an end date earlier than the start date', async ({ page }) => {
        await openPage(page, '/dashboard');
        await waitForAnalytics(page);
        await page.locator('#start-date').fill('2018-06-01');
        await page.locator('#end-date').fill('2018-01-01');
        await expect(page.getByRole('heading', { name: 'Date range is invalid' })).toBeVisible();
        await expect(page.locator('#end-date-error')).toBeVisible();
    });
});
