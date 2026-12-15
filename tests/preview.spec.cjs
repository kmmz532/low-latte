const { test, expect, devices } = require('@playwright/test');

for (const profile of ['Desktop Chrome', 'Pixel 7']) {
  test('E03 preview comparison: ' + profile, async ({ browser }, testInfo) => {
    test.setTimeout(120000);
    const { defaultBrowserType, ...device } = devices[profile];
    const context = await browser.newContext({ ...device, colorScheme: 'light' });
    try {
      const page = await context.newPage();
      await page.goto('http://127.0.0.1:8765/', { waitUntil: 'load' });
      await expect(page.locator('.CodeMirror')).toBeVisible();
      await expect(page.locator('#load-error')).toBeHidden();
      await page.addScriptTag({ path: require.resolve('morphdom/dist/morphdom-umd.js') });
      if (profile === 'Pixel 7') await page.locator('#preview-tab').tap();
      const results = await page.evaluate(async () => {
        const { renderDocument } = await import('/assets/render.js?v=15');
        const preview = document.querySelector('#preview');
        const methods = {
          replace: target => preview.replaceChildren(...target.childNodes),
          morph: target => window.morphdom(preview, target, {
            childrenOnly: true, getNodeKey: () => undefined,
            onBeforeElUpdated: (from, to) => !from.isEqualNode(to)
          })
        };
        const section = i => [
          '## Section ' + i, '', 'Text with **bold** and [reference][ref].', '',
          '| A | B |', '| --- | --- |', '| one | two |', '',
          '- [x] Done', '- [ ] Todo', '', 'Inline math: $x^2+y^2$.', '',
          '```javascript', 'const value = ' + i + ';', '```', ''
        ].join('\n');
        const source = count => '# Example\n\n' + Array.from({ length: count }, (_, i) => section(i)).join('\n') + '\n[ref]: https://example.com/\n';
        const cases = [
          { name: 'short', text: source(2) },
          { name: 'long', text: source(100) },
          { name: 'reference-change', text: source(30), reference: true }
        ];
        const rows = [];
        for (const item of cases) {
          const changed = item.reference ? item.text.replace('https://example.com/', 'https://example.org/') : item.text.replace('Text with', 'Edited text with');
          for (let trial = -2; trial < 10; trial++) {
            const start = performance.now();
            const target = await renderDocument(changed);
            const renderMs = performance.now() - start;
            const original = await renderDocument(item.text);
            const expected = target.cloneNode(true);
            for (const method of trial % 2 === 0 ? ['replace', 'morph'] : ['morph', 'replace']) {
              preview.replaceChildren(...original.cloneNode(true).childNodes);
              await new Promise(resolve => requestAnimationFrame(resolve));
              const candidate = target.cloneNode(true);
              const observer = new MutationObserver(() => {});
              observer.observe(preview, { subtree: true, childList: true, attributes: true, characterData: true });
              const updateStart = performance.now();
              methods[method](candidate);
              const updateMs = performance.now() - updateStart;
              const mutations = observer.takeRecords().reduce((sum, record) => sum + (record.type === 'childList' ? record.addedNodes.length + record.removedNodes.length : 1), 0);
              observer.disconnect();
              const equal = preview.childNodes.length === expected.childNodes.length && [...preview.childNodes].every((node, i) => node.isEqualNode(expected.childNodes[i]));
              if (trial >= 0) rows.push({ case: item.name, trial, method, renderMs, updateMs, mutations, equal });
            }
          }
        }
        return rows;
      });
      await testInfo.attach('preview-' + profile.replaceAll(' ', '-'), { body: JSON.stringify({ profile, commit: process.env.GITHUB_SHA, results }, null, 2), contentType: 'application/json' });
      const median = values => { const sorted = [...values].sort((a,b) => a-b); return (sorted[4] + sorted[5]) / 2; };
      const summary = ['short', 'long', 'reference-change'].flatMap(name => ['replace', 'morph'].map(method => {
        const rows = results.filter(row => row.case === name && row.method === method);
        return { case: name, method, renderMedianMs: median(rows.map(r => r.renderMs)), updateMedianMs: median(rows.map(r => r.updateMs)), updateP95Ms: Math.max(...rows.map(r => r.updateMs)), mutationMedian: median(rows.map(r => r.mutations)), equal: rows.every(r => r.equal) };
      }));
      console.log(JSON.stringify({ profile, summary }));
      expect(results).toHaveLength(60);
      expect(results.filter(r => r.method === 'replace').every(r => r.equal)).toBe(true);
      // A mismatch in the experimental candidate is a measured result, not a production regression.
    } finally { await context.close(); }
  });
}
