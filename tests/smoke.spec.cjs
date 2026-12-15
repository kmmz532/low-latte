const { test, expect, devices } = require('@playwright/test');

for (const profile of ['Desktop Chrome', 'Pixel 7']) {
  test.describe(profile, () => {
    const { defaultBrowserType, ...device } = devices[profile];
    test.use(device);
    test('initialization, editing, preview and help', async ({ page }) => {
      const errors = [];
      page.on('requestfailed', request => console.error(request.url(), request.failure()?.errorText));
      page.on('response', response => { if (response.status() >= 400) console.error(response.status(), response.url()); });
      page.on('pageerror', error => errors.push(error.message));
      await page.goto('http://127.0.0.1:8765/', { waitUntil: 'load' });
      await expect(page.locator('.CodeMirror')).toBeVisible({ timeout: 30000 }).catch(async error => { console.error('Initialization:', await page.locator('#load-error').textContent()); throw error; });
      await expect(page.locator('#load-error')).toBeHidden();
      await page.emulateMedia({ colorScheme: 'dark' });
      await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'dark');
      await page.locator('#theme').click();
      await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'light');
      if (profile === 'Pixel 7') {
        await expect(page.locator('.editor-toolbar')).toHaveCSS('display', 'grid');
        expect(await page.locator('.editor-toolbar').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
        await expect(page.locator('.editor-toolbar button.emoji')).toBeInViewport();
      }
      await page.locator('.CodeMirror').click();
      await page.keyboard.type('# Smoke test');
      if (profile === 'Pixel 7') await page.locator('#preview-tab').tap();
      await expect(page.locator('#preview h1')).toHaveText('Smoke test');
      if (profile === 'Pixel 7') await page.locator('[data-tippy-content]').tap();
      else await page.locator('[data-tippy-content]').hover();
      await expect(page.locator('[data-tippy-root]')).toBeVisible();
      expect(errors).toEqual([]);
    });
  });
}
