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
        await expect(page.locator('.editor-toolbar')).toHaveCSS('display', 'flex');
        await expect(page.getByRole('button', { name: 'その他の編集ツール' })).toBeVisible();
        await expect(page.locator('.editor-toolbar > button.emoji')).toBeHidden();
        for (const width of [320, 360, 393, 430, 575, 768]) {
          await page.setViewportSize({ width, height: 850 });
          await expect(page.locator('.editor-toolbar')).toHaveCSS('display', 'flex');
          expect(await page.locator('.editor-toolbar').evaluate(el => el.getBoundingClientRect().height)).toBeLessThanOrEqual(56);
          const sizes = await page.locator('.editor-toolbar button:visible').evaluateAll(buttons => buttons.map(button => { const { width, height } = button.getBoundingClientRect(); return { width, height }; }));
          expect(sizes.length).toBe(6);
          expect(sizes.every(size => size.width >= 43.9 && size.height >= 43.9)).toBe(true);
          expect(await page.locator('.editor-toolbar').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
        }
        await page.setViewportSize(device.viewport);
      }
      const tools = page.locator('.editor-toolbar button:visible');
      await expect(tools.first()).toHaveAttribute('tabindex', '0');
      await tools.first().focus();
      await page.keyboard.press('Tab');
      await expect(tools.nth(1)).toBeFocused();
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

test('Module load failure is visible', async ({ page }) => {
  await page.route('**/app.js?*', route => route.abort());
  await page.goto('http://127.0.0.1:8765/');
  await expect(page.locator('#load-error')).toBeVisible();
  await expect(page.locator('#load-error')).toContainText('アプリを読み込めなかった');
});

test('Autosaved Markdown is restored after reload', async ({ page }) => {
  await page.goto('http://127.0.0.1:8765/');
  await expect(page.locator('.CodeMirror')).toBeVisible();
  const markdown = '# Restored draft';
  await page.locator('.CodeMirror').evaluate((el, text) => el.CodeMirror.setValue(text), markdown);
  await expect.poll(() => page.evaluate(text => Object.values(localStorage).some(value => value.includes(text)), markdown)).toBe(true);
  await page.reload();
  await expect(page.locator('#preview h1')).toHaveText('Restored draft');
  await expect(page.locator('#load-error')).toBeHidden();
});
