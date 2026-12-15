const { test, expect, devices } = require('@playwright/test');

for (const profile of ['Desktop Chrome', 'Pixel 7']) {
  test('E03 candidate compatibility: ' + profile, async ({ browser }) => {
    test.setTimeout(120000);
    const { defaultBrowserType, ...device } = devices[profile];
    const context = await browser.newContext(device);
    try {
      const page = await context.newPage();
      await page.goto('http://127.0.0.1:8765/');
      await expect(page.locator('.CodeMirror')).toBeVisible();
      await expect(page.locator('#load-error')).toBeHidden();
      await page.addScriptTag({ path: require.resolve('morphdom/dist/morphdom-umd.js') });
      if (profile === 'Pixel 7') await page.locator('#preview-tab').tap();
      const checks = await page.evaluate(async () => {
        const { renderDocument } = await import('/assets/render.js?v=15');
        const preview = document.querySelector('#preview');
        const text = '# Original\n\nKeep this selection.\n\n' +
          'Paragraph with <img src="data:image/png;base64,AA==" onerror="window.e03Unsafe = true">.\n\n' +
          'Repeated paragraph.\n\n'.repeat(100);
        const original = await renderDocument(text);
        preview.replaceChildren(...original.childNodes);
        const paragraph = preview.querySelector('p');
        const range = document.createRange();
        range.selectNodeContents(paragraph);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        preview.scrollTop = 100;
        const scrollBefore = preview.scrollTop;
        const target = await renderDocument(text.replace('# Original', '# Updated'));
        const expected = target.cloneNode(true);
        const morph = target => window.morphdom(preview, target, {
          childrenOnly: true, getNodeKey: () => undefined,
          onBeforeElUpdated: (from, to) => !from.isEqualNode(to)
        });
        const equalTo = expected => preview.childNodes.length === expected.childNodes.length &&
          [...preview.childNodes].every((node, index) => node.isEqualNode(expected.childNodes[index]));
        morph(target);
        const checks = {
          equal: equalTo(expected),
          nodePreserved: paragraph === preview.querySelector('p'),
          selectionPreserved: selection.toString() === 'Keep this selection.',
          scrollPreserved: preview.scrollTop === scrollBefore,
          sanitized: !preview.querySelector('[onerror]') && !window.e03Unsafe
        };
        selection.removeAllRanges();
        const diagram = await renderDocument('```mermaid\ngraph TD\n  A --> B\n```');
        const expectedDiagram = diagram.cloneNode(true);
        morph(diagram);
        checks.diagramRendered = !!preview.querySelector('img[src^="data:image/svg+xml"]');
        checks.diagramEqual = equalTo(expectedDiagram);
        return checks;
      });
      console.log(JSON.stringify({ profile, checks }));
      expect(checks).toEqual({
        equal: true, nodePreserved: true, selectionPreserved: true,
        scrollPreserved: true, sanitized: true, diagramRendered: true, diagramEqual: true
      });
    } finally { await context.close(); }
  });
}
