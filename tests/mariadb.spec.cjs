const {test,expect}=require('@playwright/test');

test('MariaDB WASM: create, query, persist, export and restore',async({page})=>{
  test.setTimeout(300000);
  await page.goto('http://127.0.0.1:8765/');
  await expect(page.locator('#startup')).toBeHidden({timeout:90000});
  await expect.poll(()=>page.evaluate(()=>crossOriginIsolated),{timeout:90000}).toBe(true);

  await page.locator('#new-database').click();
  await page.locator('#new-name').fill('MariaDB source');
  await page.locator('#new-engine').selectOption('mariadb');
  await page.locator('#create-database').click();
  await expect(page.locator('#database-name')).toHaveText('MariaDB source',{timeout:150000});

  await page.locator('#sql-editor').fill(
    "CREATE TABLE maria_rows (id INT PRIMARY KEY, value VARCHAR(80), enabled BOOLEAN) ENGINE=InnoDB; " +
    "INSERT INTO maria_rows VALUES (1, 'MariaDB WASM', TRUE); " +
    "SELECT * FROM maria_rows;"
  );
  await page.locator('#run-query').click();
  await expect(page.locator('#query-status')).toContainText('完了',{timeout:150000});
  await expect(page.locator('#query-results')).toContainText('MariaDB WASM');
  await expect(page.locator('#table-list')).toContainText('maria_rows');

  await page.reload();
  await expect(page.locator('#startup')).toBeHidden({timeout:150000});
  await page.locator('#database-list').getByRole('button').filter({hasText:'MariaDB source'}).click();
  await expect(page.locator('#table-list')).toContainText('maria_rows',{timeout:150000});
  await page.locator('#sql-editor').fill('SELECT value FROM maria_rows WHERE id = 1;');
  await page.locator('#run-query').click();
  await expect(page.locator('#query-results')).toContainText('MariaDB WASM',{timeout:150000});

  const downloadPromise=page.waitForEvent('download');
  await page.locator('#export-db').click();
  const download=await downloadPromise;
  expect(download.suggestedFilename()).toBe('MariaDB source.mariadb.tar.gz');
  const stream=await download.createReadStream();
  const chunks=[];
  for await (const chunk of stream) chunks.push(chunk);
  const backup=Buffer.concat(chunks);

  await page.locator('#import-file').setInputFiles({
    name:'MariaDB restored.mariadb.tar.gz',
    mimeType:'application/gzip',
    buffer:backup
  });
  await expect(page.locator('#database-name')).toHaveText('MariaDB restored',{timeout:150000});
  await page.locator('#sql-editor').fill('SELECT value FROM maria_rows;');
  await page.locator('#run-query').click();
  await expect(page.locator('#query-results')).toContainText('MariaDB WASM',{timeout:150000});
});
