import { expect, type Page } from '@playwright/test';

export async function hideDevOverlays(page: Page) {
    await page.addInitScript(() => {
        const style = document.createElement('style');
        style.textContent =
            '.tsqd-parent-container, nextjs-portal, #next-logo { display: none !important; pointer-events: none !important; }';
        document.documentElement.appendChild(style);
    });
}

export async function openPage(page: Page, path: string) {
    await hideDevOverlays(page);
    await page.goto(path);
    await page.locator('nextjs-portal, .tsqd-parent-container').evaluateAll((nodes) => {
        for (const node of nodes) {
            (node as HTMLElement).style.display = 'none';
            (node as HTMLElement).style.pointerEvents = 'none';
        }
    });
}

export async function expectHeading(page: Page, name: string) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}

export async function waitForAnalytics(page: Page) {
    await expect(page.getByRole('status', { name: 'Loading analytical data' })).toHaveCount(0);
}
