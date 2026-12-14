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

test('works on insecure origins without crypto.randomUUID', async ({ page }) => {
  await page.addInitScript(() => {
    try {
      Object.defineProperty(Crypto.prototype, 'randomUUID', {
        value: undefined,
        configurable: true,
      });
    } catch {
      // The property is already unavailable.
    }
  });
  await page.goto('/');
  await page
    .getByRole('complementary')
    .getByRole('button', { name: 'Load synthetic demo' })
    .click();
  await expect(page.getByRole('heading', { name: 'Shape the customer report' })).toBeVisible();

  await page.getByRole('button', { name: 'Veeam' }).first().click();
  const jobs = page.locator('.job-card');
  const before = await jobs.count();
  await page.getByRole('button', { name: 'Add replication job' }).click();
  await expect(jobs).toHaveCount(before + 1);

  await page.getByRole('button', { name: /Report setup/ }).first().click();
  await page.getByRole('tab', { name: 'Screenshots' }).click();
  await page
    .locator('input[type=file][accept*="image/png"]')
    .first()
    .setInputFiles('docs/rvtools-report-icon.png');
  await expect(page.locator('.attachment-card')).toHaveCount(1);
  await page.locator('.attachment-card textarea').fill('Customer evidence note');
  await page.getByRole('button', { name: /Preview & export/ }).first().click();
  await expect(
    page.locator('.report-section-executiveSummary .report-image-note'),
  ).toContainText('Customer evidence note');
});

test('translates the shipped report title and subtitle when Swedish is selected', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByRole('complementary')
    .getByRole('button', { name: 'Load synthetic demo' })
    .click();
  await expect(page.getByRole('heading', { name: 'Shape the customer report' })).toBeVisible();
  await page.locator('#report-title').fill('vSphere Environment Report');
  await page
    .locator('#report-subtitle')
    .fill('Infrastructure assessment and operational review');
  await page.getByRole('button', { name: 'SV' }).click();
  await expect(page.locator('#report-title')).toHaveValue('vSphere Documentation');
  await expect(page.locator('#report-subtitle')).toHaveValue(
    'Infrastrukturutvärdering och driftöversikt',
  );
  await page.getByRole('button', { name: /Förhandsgranska & exportera/ }).first().click();
  await expect(page.locator('.report-cover h1')).toHaveText('vSphere Documentation');
  await expect(page.locator('.report-cover-subtitle')).toHaveText(
    'Infrastrukturutvärdering och driftöversikt',
  );
});

test('shows replicated VM folders and allows adding custom source folders', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('complementary')
    .getByRole('button', { name: 'Load synthetic demo' })
    .click();
  await page.getByRole('button', { name: 'Veeam' }).first().click();
  await expect(page.locator('.source-card').filter({ hasText: '/DR/Replicas' })).toHaveCount(1);
  await page.getByLabel('Add folder').fill('/PROD/Manual folder');
  await page.getByRole('button', { name: 'Add folder' }).click();
  await expect(
    page.locator('.source-card').filter({ hasText: '/PROD/Manual folder' }),
  ).toHaveCount(1);
  await page.waitForTimeout(900);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(
    page.locator('.source-card').filter({ hasText: '/PROD/Manual folder' }),
  ).toHaveCount(1);
});

test('long scripts render as full-width code blocks in the report', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('complementary')
    .getByRole('button', { name: 'Load synthetic demo' })
    .click();
  await page.getByRole('button', { name: 'Runbooks' }).first().click();
  await expect(
    page.getByRole('heading', { name: 'Long commands, scripts and config blocks' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Add script block' }).click();
  const card = page.locator('.runbook-card').last();
  await card.getByLabel('Title').fill('ESXi hardening script');
  await card.getByLabel('Language / format').selectOption('powershell');
  await card.getByLabel('Introduction / description').fill('Applied during the maintenance window.');
  const script = `$cred = Get-Credential\nConnect-VIServer -Server "vcenter.example" -Credential $cred\nGet-VMHost | ForEach-Object {\n    Get-VMHostService -VMHost $_\n}`;
  await card.locator('textarea.code-editor').fill(script);
  await page.getByRole('button', { name: /Preview & export/ }).first().click();
  const section = page.locator('.report-section-runbooks');
  await expect(section).toContainText('ESXi hardening script');
  await expect(section).toContainText('Applied during the maintenance window.');
  await expect(section.locator('.report-code pre').last()).toContainText('Get-VMHostService -VMHost $_');
  await expect(section.locator('.report-code-head').last()).toContainText('PowerShell');
});

test('datacenter notes and screenshots flow into the datacenter report section', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('complementary')
    .getByRole('button', { name: 'Load synthetic demo' })
    .click();
  await page.getByRole('button', { name: 'Infrastructure' }).first().click();
  const card = page.locator('.entity-card').filter({ hasText: 'PROD' }).first();
  await card.locator('textarea').nth(0).fill('PROD datacenter customer summary');
  await card.getByRole('button', { name: 'Add field' }).click();
  const field = card.locator('.custom-field').last();
  await field.locator('input').nth(0).fill('Cooling');
  await field.locator('input').nth(1).fill('Redundant A/B');
  await card.locator('input[type=file]').setInputFiles('docs/rvtools-report-icon.png');
  await page.waitForTimeout(900);
  const thumb = card.locator('.screenshot-thumb').last();
  await thumb.locator('input').fill('Datacenter rack elevation');
  await thumb.locator('textarea').fill('Datacenter evidence note');
  await page.getByRole('button', { name: /Preview & export/ }).first().click();
  const section = page.locator('.report-section-datacenters');
  await expect(section).toContainText('Datacenter · PROD');
  await expect(section).toContainText('PROD datacenter customer summary');
  await expect(section).toContainText('Cooling');
  await expect(section).toContainText('Redundant A/B');
  await expect(section.locator('.report-image-note')).toContainText('Datacenter evidence note');
  await expect(section).toContainText('PROD-CLUSTER');
  await expect(section).toContainText('DR-CLUSTER');
});
