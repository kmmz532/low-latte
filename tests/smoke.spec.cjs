const { test, expect, devices } = require('@playwright/test');
for (const profile of ['Desktop Chrome', 'Pixel 7']) {
  test('Data Studio: ' + profile, async ({ browser }) => {
    const { defaultBrowserType, ...device } = devices[profile];
    const context = await browser.newContext(device);
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto('http://127.0.0.1:8765/');
      await expect(page.locator('#chart svg.marks')).toBeVisible();
      await expect(page.locator('#error')).toBeHidden();
      await expect(page.locator('#chart')).toHaveAttribute('aria-busy', 'false');
      if (profile === 'Pixel 7') {
        const graph = await page.locator('#chart').boundingBox();
        const settings = await page.locator('#settings').boundingBox();
        expect(graph.y).toBeLessThan(settings.y);
        expect(graph.y + graph.height).toBeLessThanOrEqual(device.viewport.height);
        for (const width of [320, 360, 393, 430]) {
          await page.setViewportSize({ width, height: 800 });
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
          const controls = await page.locator('#settings select').evaluateAll(items => items.map(el => el.getBoundingClientRect().height));
          expect(controls.every(height => height >= 44)).toBe(true);
        }
        await page.setViewportSize(device.viewport);
      }
      for (const id of ['file-help', 'settings-help', 'table-help']) {
        await test.step('Help: ' + id, async () => {
          const button = page.locator('#' + id + '-button');
          const panel = page.locator('#' + id);
          await expect(panel).toBeHidden();
          if (profile === 'Pixel 7') await button.tap();
          else await button.click();
          await expect(panel).toBeVisible();
          await expect(button).toHaveAttribute('aria-expanded', 'true');
          const bounds = await panel.boundingBox();
          expect(bounds.x).toBeGreaterThanOrEqual(-1);
          expect(bounds.x + bounds.width).toBeLessThanOrEqual(device.viewport.width + 1);
          if (profile === 'Pixel 7') await button.tap();
          else await page.keyboard.press('Escape');
          await expect(panel).toBeHidden();
          await expect(button).toHaveAttribute('aria-expanded', 'false');
        });
      }
      await page.locator('#file-help-button').focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('#file-help')).toBeVisible();
      await page.locator('#chart-title').click();
      await expect(page.locator('#file-help')).toBeHidden();
      await expect(page.locator('#summary')).toContainText('6 行');
      await expect(page.locator('#table tbody tr')).toHaveCount(6);
      await page.locator('#file').setInputFiles({ name: 'test.tsv', mimeType: 'text/tab-separated-values', buffer: Buffer.from('category\tvalue\nA\t12\nB\t24\n') });
      await expect(page.locator('#summary')).toContainText('2 行');
      await expect(page.locator('#table tbody tr')).toHaveCount(2);
      await expect(page.locator('#chart')).toHaveAttribute('aria-busy', 'false');
      await page.locator('#mark').selectOption('histogram');
      await expect(page.locator('#y')).toBeDisabled();
      await expect(page.locator('#chart-title')).toHaveText('ヒストグラム');
      await expect(page.locator('#chart')).toHaveAttribute('aria-busy', 'false');
      await expect(page.locator('#chart svg.marks')).toBeVisible();
      await expect(page.locator('#error')).toBeHidden();
      await page.locator('#table input[type=search]').fill('A');
      await expect(page.locator('#table tbody tr')).toHaveCount(1);
      await expect(page.locator('#table input[type=search]')).toHaveAttribute('placeholder', 'データを検索');
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}

test('Startup failures do not leave an empty loading chart', async ({ browser }) => {
  const { defaultBrowserType, ...device } = devices['Pixel 7'];
  for (const pattern of ['**/app.js?*', '**/papaparse.min.js']) {
    const context = await browser.newContext(device);
    try {
      await context.route(pattern, route => route.abort());
      const page = await context.newPage();
      await page.goto('http://127.0.0.1:8765/');
      await expect(page.locator('#chart-status')).toHaveText('アプリの起動に失敗した。');
      await expect(page.locator('#error')).toBeVisible();
      await expect(page.locator('#chart')).toHaveAttribute('aria-busy', 'false');
      await expect(page.locator('#chart-spinner')).toBeHidden();
      await expect(page.locator('#x')).toBeDisabled();
      expect(await page.locator('#chart').evaluate(el => el.getBoundingClientRect().height)).toBeLessThan(20);
    } finally { await context.close(); }
  }
});

test('Nominal-only CSV and repeated file selection', async ({ page }) => {
  await page.goto('http://127.0.0.1:8765/');
  await expect(page.locator('#chart svg.marks')).toBeVisible();
  const file = { name: 'nominal.csv', mimeType: 'text/csv', buffer: Buffer.from('category\nA\nB\nA\n') };
  await page.locator('#file').setInputFiles(file);
  await expect(page.locator('#summary')).toContainText('nominal.csv · 3 行');
  await expect(page.locator('#y')).toHaveValue('count');
  await expect(page.locator('#aggregate')).toBeDisabled();
  await expect(page.locator('#mark option[value=histogram]')).toBeDisabled();
  await expect(page.locator('#chart')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('#chart svg.marks')).toBeVisible();
  await expect(page.locator('#file')).toHaveValue('');
  await page.locator('#sample').click();
  await expect(page.locator('#summary')).toContainText('6 行');
  await page.locator('#file').setInputFiles(file);
  await expect(page.locator('#summary')).toContainText('nominal.csv · 3 行');
  await expect(page.locator('#chart')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('#error')).toBeHidden();
});
