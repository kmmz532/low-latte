const { test, expect, devices } = require('@playwright/test');
const { readFile } = require('node:fs/promises');
const origin = 'http://127.0.0.1:8765/';
const edit = (page, text) => page.locator('.CodeMirror').evaluate((el, value) => el.CodeMirror.setValue(value), text);

test('LaTeX, HTML export and unsafe Markdown', async ({ page }) => {
  await page.goto(origin);
  await expect(page.locator('#load-error')).toBeHidden();
  await expect(page.locator('.CodeMirror')).toBeVisible();
  const markdown = '# Math\n\n```math\n\\frac{a}{b}\n```\n\n<img src="data:image/png;base64,AA==" onerror="window.unsafe = true">\n\n<script>window.unsafe = true</script>';
  await edit(page, markdown);
  await expect(page.locator('#preview .katex-display')).toBeVisible();
  await expect(page.locator('#preview [onerror], #preview script')).toHaveCount(0);
  expect(await page.evaluate(() => window.unsafe)).toBeUndefined();
  await page.getByRole('button', { name: '操作メニュー' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#save-html').click()]);
  const html = await readFile(await download.path(), 'utf8');
  expect(html).toContain('katex-display');
  expect(html).not.toContain('onerror=');
  expect(html).not.toContain('<script>');
  await page.getByRole('button', { name: '操作メニュー' }).click();
  const [md] = await Promise.all([page.waitForEvent('download'), page.locator('#save-md').click()]);
  expect(await readFile(await md.path(), 'utf8')).toBe(markdown);
});

test('Mermaid dependency failure is visible and source is preserved', async ({ page }) => {
  await page.route('**/mermaid@*/**', route => route.abort());
  await page.goto(origin);
  await edit(page, '```mermaid\ngraph TD\nA --> B\n```');
  await expect(page.locator('#preview')).toContainText('Mermaidライブラリを読み込めなかった');
  await expect(page.locator('#preview code.language-mermaid')).toContainText('A --> B');
});

test('Mobile preview is deferred until requested', async ({ browser }) => {
  const { defaultBrowserType, ...device } = devices['Pixel 7'];
  const context = await browser.newContext(device);
  try {
    const page = await context.newPage();
    await page.goto(origin);
    await edit(page, '# Deferred');
    await page.waitForTimeout(350);
    await expect(page.locator('#preview h1')).toHaveCount(0);
    await page.locator('#preview-tab').tap();
    await expect(page.locator('#preview h1')).toHaveText('Deferred');
  } finally { await context.close(); }
});

test('Offline shell preserves editing and math after reload', async ({ page, context }) => {
  test.setTimeout(120000);
  await page.goto(origin);
  await expect(page.locator('.CodeMirror')).toBeVisible();
  await page.getByRole('button', { name: '操作メニュー' }).click();
  await page.locator('#offline-setup').click();
  await expect(page.locator('#offline-status')).toHaveText('オフライン準備済み・更新を確認', { timeout: 90000 });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.getByRole('button', { name: '操作メニュー' }).click();
  await page.locator('#offline-setup').click();
  await expect(page.locator('#offline-status')).toHaveText('オフライン準備済み・更新を確認');
  await edit(page, '# Offline draft');
  await expect.poll(() => page.evaluate(() => Object.values(localStorage).some(value => value.includes('Offline draft')))).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#load-error')).toBeHidden();
  await expect(page.locator('#preview h1')).toHaveText('Offline draft');
  await edit(page, '```math\nx^2\n```');
  await expect(page.locator('#preview .katex-display')).toBeVisible();
});

test('Math toolbar inserts an editable LaTeX block', async ({ page }) => {
  await page.goto(origin);
  await expect(page.locator('.CodeMirror')).toBeVisible();
  await page.locator('.editor-toolbar button.math').click();
  await expect(page.locator('#preview .katex-display')).toBeVisible();
  expect(await page.locator('.CodeMirror').evaluate(el => el.CodeMirror.getSelection())).toBe('x^2');
});

test('Preview recovers after a rendering error', async ({ page }) => {
  await page.goto(origin);
  await expect(page.locator('.CodeMirror')).toBeVisible();
  await page.evaluate(() => {
    const original = window.marked;
    window.marked = { parse() { throw new Error('test render failure'); } };
    window.restoreParser = () => { window.marked = original; };
  });
  await edit(page, '# Failing');
  await expect(page.locator('#load-error')).toContainText('test render failure');
  await page.evaluate(() => window.restoreParser());
  await edit(page, '# Recovered');
  await expect(page.locator('#preview h1')).toHaveText('Recovered');
  await expect(page.locator('#load-error')).toBeHidden();
});

test('Mobile overflow runs existing math command and quick save', async ({ browser }) => {
  const { defaultBrowserType, ...device } = devices['Pixel 7'];
  const context = await browser.newContext(device);
  try {
    const page = await context.newPage();
    await page.goto(origin);
    await expect(page.locator('.CodeMirror')).toBeVisible();
    await page.getByRole('button', { name: 'その他の編集ツール' }).tap();
    await expect(page.locator('.toolbar-more [data-tool="math"]')).toBeVisible();
    await page.locator('.toolbar-more [data-tool="math"]').tap();
    await expect(page.locator('.toolbar-more .dropdown-menu')).toBeHidden();
    expect(await page.locator('.CodeMirror').evaluate(el => el.CodeMirror.getSelection())).toBe('x^2');
    await expect(page.locator('#document-status')).toContainText('自動保存');
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#quick-save').tap()]);
    expect(await readFile(await download.path(), 'utf8')).toContain('x^2');
    await page.locator('#preview-tab').tap();
    await expect(page.locator('#preview .katex-display')).toBeVisible();
  } finally { await context.close(); }
});
