import { expect, test } from '@playwright/test';

test('demo environment becomes a customer-ready report', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Import the RVTools export' })).toBeVisible();
  await page
    .getByRole('complementary')
    .getByRole('button', { name: 'Load synthetic demo' })
    .click();

  await expect(page.getByRole('heading', { name: 'Shape the customer report' })).toBeVisible();
  await page.getByLabel('Report title').fill('Reload persistence check');
  await page.waitForTimeout(900);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByLabel('Report title')).toHaveValue('Reload persistence check');
  await page.getByRole('tab', { name: 'Sections & scope' }).click();
  await expect(page.getByText('Sections to include')).toBeVisible();
  await page.getByRole('tab', { name: 'Screenshots' }).click();
  await expect(page.getByText('Screenshots and evidence')).toBeVisible();
  await page.getByRole('button', { name: 'Infrastructure' }).first().click();
  await expect(page.getByRole('heading', { name: 'Add context to the imported facts' })).toBeVisible();
  await page.getByRole('button', { name: 'Veeam' }).first().click();
  await expect(page.getByRole('heading', { name: 'Describe the Veeam jobs' })).toBeVisible();
  await page.getByRole('button', { name: /Preview & export/ }).first().click();
  await expect(page.locator('.report-cover')).toBeVisible();
  await expect(page.locator('.report-section-executiveSummary')).toContainText(
    'Executive summary',
  );
  await expect(page.locator('.report-section-veeam')).toContainText('Backup and replication');

  const downloadPromise = page.waitForEvent('download', { timeout: 120_000 });
  await page.getByRole('button', { name: 'Download PDF' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.pdf$/);

  await page.getByRole('button', { name: 'SV' }).click();
  await expect(page.getByRole('heading', { name: 'Granska och exportera' })).toBeVisible();
});
