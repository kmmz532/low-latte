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
      await expect(page.locator('#summary')).toContainText('6 行');
      await expect(page.locator('#table tbody tr')).toHaveCount(6);
      await page.locator('#file').setInputFiles({ name: 'test.tsv', mimeType: 'text/tab-separated-values', buffer: Buffer.from('category\tvalue\nA\t12\nB\t24\n') });
      await expect(page.locator('#summary')).toContainText('2 行');
      await expect(page.locator('#table tbody tr')).toHaveCount(2);
      await page.locator('#mark').selectOption('histogram');
      await expect(page.locator('#y')).toBeDisabled();
      await page.locator('#settings button').click();
      await expect(page.locator('#chart svg.marks')).toBeVisible();
      await expect(page.locator('#error')).toBeHidden();
      await page.locator('#table input[type=search]').fill('A');
      await expect(page.locator('#table tbody tr')).toHaveCount(1);
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}
