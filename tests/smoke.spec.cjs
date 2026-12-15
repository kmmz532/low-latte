const { test, expect, devices } = require('@playwright/test');

for (const profile of ['Desktop Chrome', 'Pixel 7']) {
  test.describe(profile, () => {
    test.use(devices[profile]);
    test('initialization, editing, preview and help', async ({ page }) => {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto('http://127.0.0.1:8765/', { waitUntil: 'load' });
      await expect(page.locator('.CodeMirror')).toBeVisible({ timeout: 30000 });
      await expect(page.locator('#load-error')).toBeHidden();
      await page.locator('.CodeMirror').click();
      await page.keyboard.type('# Smoke test');
      if (profile === 'Pixel 7') await page.locator('#preview-tab').tap();
      await expect(page.locator('#preview h1')).toHaveText('Smoke test');
      await page.locator('[data-tippy-content]').click();
      await expect(page.locator('[data-tippy-root]')).toBeVisible();
      expect(errors).toEqual([]);
    });
  });
}
