const { test, expect, devices } = require('@playwright/test');

for (const profile of ['Desktop Chrome', 'Pixel 7']) {
  test('E02 startup: ' + profile, async ({ browser }, testInfo) => {
    test.setTimeout(180000);
    const { defaultBrowserType, ...device } = devices[profile];
    const samples = [];
    for (let trial = 0; trial < 5; trial++) {
      const context = await browser.newContext({ ...device, colorScheme: 'light' });
      const page = await context.newPage();
      const failures = [];
      const requests = [];
      page.on('requestfailed', request => failures.push({ url: request.url(), error: request.failure()?.errorText }));
      page.on('response', response => {
        if (response.status() >= 400) failures.push({ url: response.url(), status: response.status() });
      });
      page.on('pageerror', error => failures.push({ error: error.message }));
      page.on('requestfinished', request => requests.push((async () => ({
        url: request.url(),
        type: request.resourceType(),
        ...(await request.sizes())
      }))()));
      let readyMs = null;
      try {
        await page.goto('http://127.0.0.1:8765/', { waitUntil: 'commit', timeout: 30000 });
        await page.waitForFunction(() => document.querySelector('.CodeMirror') && document.querySelector('#load-error').classList.contains('d-none') && typeof document.querySelector('#save-md').onclick === 'function', { }, { timeout: 30000 });
        readyMs = await page.evaluate(() => performance.now());
        await page.waitForLoadState('load');
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        await expect(page.locator('#load-error')).toBeHidden();
      } catch (error) {
        failures.push({ error: error.message });
      }
      try {
        const resources = await Promise.all(requests);
        samples.push({
          trial: trial + 1, readyMs,
          requestCount: resources.length,
          responseBodyBytes: resources.reduce((sum, request) => sum + request.responseBodySize, 0),
          failures, resources
        });
      } finally { await context.close(); }
    }
    const result = { profile, commit: process.env.GITHUB_SHA, samples };
    await testInfo.attach('startup-' + profile.replaceAll(' ', '-'), { body: JSON.stringify(result, null, 2), contentType: 'application/json' });
    console.log(JSON.stringify({ profile, samples: samples.map(({ resources, ...sample }) => sample) }));
    expect(samples.every(sample => sample.readyMs !== null && sample.failures.length === 0)).toBe(true);
  });
}
