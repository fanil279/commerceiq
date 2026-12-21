import { expect, test } from '@playwright/test';
import { expectHeading, openPage, waitForAnalytics } from './helpers';

test.describe('analytical pages', () => {
    test('supports order search, sorting and pagination', async ({ page }) => {
        await openPage(page, '/orders');
        await expectHeading(page, 'Orders');
        await waitForAnalytics(page);
        await expect(page.getByText('99,441')).toBeVisible();
        await expect(page.getByText('Page 1 of')).toBeVisible();

        const firstOrder = page.locator('table tbody tr').first();
        await expect(firstOrder).toBeVisible();
        const firstId = (await firstOrder.locator('td').first().innerText()).trim();

        await page.getByRole('button', { name: 'Next', exact: true }).click();
        await expect(page.getByText('Page 2 of')).toBeVisible();
        await expect(page.locator('table tbody tr').first().locator('td').first()).not.toHaveText(
            firstId,
        );

        await page.getByRole('button', { name: /Merchandise/ }).click();
        await expect(page.locator('table tbody tr').first()).toBeVisible();

        await page.getByLabel('Order search').fill(firstId);
        await expect(page.getByLabel('Order search')).toHaveValue(firstId);
        await expect(page.getByText('Page 1 of 1')).toBeVisible();
        await expect(page.getByRole('cell', { name: firstId })).toBeVisible();
    });

    test('shows an empty-result state for a search with no matches', async ({ page }) => {
        await openPage(page, '/orders');
        await waitForAnalytics(page);
        await page.getByLabel('Order search').fill('zzzz-no-such-order');
        await expect(page.getByText('No rows match the current filters')).toBeVisible();
        await expect(page.getByLabel('Order search')).toBeVisible();
    });

    test('loads delivery, seller, category, review and report views', async ({ page }) => {
        await openPage(page, '/delivery');
        await expectHeading(page, 'Delivery performance');
        await waitForAnalytics(page);
        await expect(page.getByText('Average delivery duration', { exact: true })).toBeVisible();
        await expect(page.getByText('Excluded delivered orders', { exact: true })).toBeVisible();
        await expect(page.getByRole('table', { name: 'Delivered order dates' })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Estimated delivery' })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Customer delivery' })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Carrier handover' })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Delivery delay' })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Delivery status' })).toBeVisible();

        await openPage(page, '/sellers');
        await expectHeading(page, 'Seller performance');
        await waitForAnalytics(page);
        await expect(page.getByText('1,278', { exact: true })).toBeVisible();
        await expect(
            page.getByText(/Seller review score uses the latest order review/),
        ).toBeVisible();

        await openPage(page, '/categories');
        await expectHeading(page, 'Product and category analytics');
        await waitForAnalytics(page);
        await expect(page.getByRole('table', { name: 'Category comparison' })).toBeVisible();

        await openPage(page, '/reviews');
        await expectHeading(page, 'Customer reviews');
        await waitForAnalytics(page);
        await expect(page.getByText('4.09 / 5')).toBeVisible();

        await openPage(page, '/reports');
        await expectHeading(page, 'Reports');
        await waitForAnalytics(page);
        await expect(page.getByRole('heading', { name: 'Order summary' })).toBeVisible();
        await page.locator('#report-key').click();
        await page.getByRole('option', { name: 'Delivery' }).click();
        await expect(page.getByRole('heading', { name: 'Delivery summary' })).toBeVisible();
    });

    test('shows the latest import summary', async ({ page }) => {
        await openPage(page, '/import');
        await expectHeading(page, 'Import');
        await expect(page.getByRole('heading', { name: 'Latest import summary' })).toBeVisible();
        await expect(page.getByText('Succeeded', { exact: true })).toBeVisible();
        await expect(page.getByText('Started', { exact: true })).toBeVisible();
        await expect(page.getByText('Finished', { exact: true })).toBeVisible();
        await expect(page.getByRole('table', { name: 'Import file results' })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Records imported' })).toBeVisible();
        await expect(page.getByRole('table', { name: 'Warning counts by type' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Import issues' })).toBeVisible();
    });

    test('shows order delivery dates and exception records', async ({ page }) => {
        await openPage(page, '/orders');
        await expectHeading(page, 'Orders');
        await waitForAnalytics(page);
        await expect(page.getByRole('columnheader', { name: 'Carrier handover' })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Customer delivery' })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Estimated delivery' })).toBeVisible();

        await openPage(page, '/exceptions');
        await expectHeading(page, 'Exceptions');
        await expect(
            page.getByText('Missing customer delivery date', { exact: true }),
        ).toBeVisible();
        await expect(page.getByText('8', { exact: true })).toBeVisible();
        await expect(page.getByText('775', { exact: true })).toBeVisible();
        await expect(page.getByRole('table', { name: 'Exception records' })).toBeVisible();
        await expect(
            page.getByText(
                'Excluded from average delivery duration, late-delivery rate and on-time delivery rate.',
            ),
        ).toBeVisible();
        await page.getByLabel('Order search').fill('zzzz-no-such-order');
        await expect(
            page.getByText('No exception records match the current filters'),
        ).toBeVisible();
    });
});
