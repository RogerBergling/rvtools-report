import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const baseUrl = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const out = 'docs/screenshots';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1080 } });
await page.goto(baseUrl, { waitUntil: 'networkidle' });
await page.getByRole('complementary').getByRole('button', { name: 'Load synthetic demo' }).click();
await page.waitForTimeout(800);
await dismissToast(page);
await page.screenshot({ path: `${out}/setup.png` });

await page.getByRole('button', { name: 'Veeam' }).first().click();
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/veeam.png` });

await page.getByRole('button', { name: /Preview & export/ }).first().click();
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/preview.png` });

await page.addStyleTag({
  content: '.app-header,.preview-sidebar,.preview-toolbar{display:none!important}',
});
await page.locator('.report-section-diagrams').screenshot({ path: `${out}/diagrams.png` });

await browser.close();

async function dismissToast(page) {
  const dismiss = page.getByRole('button', { name: 'Dismiss notification' });
  if (await dismiss.count()) await dismiss.first().click();
}
