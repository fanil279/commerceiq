import { expect, test } from '@playwright/test';
import { expectHeading, openPage } from './helpers';

const views = [
    { label: 'Import', heading: 'Import' },
    { label: 'Dashboard', heading: 'Operations overview' },
    { label: 'Orders', heading: 'Orders' },
    { label: 'Delivery', heading: 'Delivery performance' },
    { label: 'Sellers', heading: 'Seller performance' },
    { label: 'Categories', heading: 'Product and category analytics' },
    { label: 'Reviews', heading: 'Customer reviews' },
    { label: 'Reports', heading: 'Reports' },
    { label: 'Exceptions', heading: 'Exceptions' },
] as const;

test.describe('workspace navigation', () => {
    test('loads the workspace and reaches every core view from persistent navigation', async ({
        page,
    }) => {
        await openPage(page, '/');
        await expectHeading(page, 'Workspace');
        await expect(page.getByText('Dataset status', { exact: true })).toBeVisible();

        const nav = page.getByRole('navigation', { name: 'Primary' });
        for (const view of views) {
            await nav.getByRole('link', { name: view.label, exact: true }).click();
            await expectHeading(page, view.heading);
        }
    });

    test('keeps navigation reachable at tablet width', async ({ page }) => {
        await page.setViewportSize({ width: 768, height: 1024 });
        await openPage(page, '/dashboard');
        await expectHeading(page, 'Operations overview');
        await page.getByRole('button', { name: 'Open navigation' }).click();
        await page
            .getByRole('navigation', { name: 'Primary' })
            .getByRole('link', { name: 'Orders' })
            .click();
        await expectHeading(page, 'Orders');
        await expect(page.getByRole('status', { name: 'Loading analytical data' })).toHaveCount(0);
        await expect(page.locator('table').first()).toBeVisible();
    });
});
