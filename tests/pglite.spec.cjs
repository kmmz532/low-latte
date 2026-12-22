const {test,expect}=require('@playwright/test');
const base='http://127.0.0.1:8765/experiments/pglite/';
test('PGliteでPostgreSQLの複数SQLを実行',async({page})=>{
 test.setTimeout(120000);
 const id='multi-'+Date.now();
 await page.goto(base+'?db='+id);
 await expect(page.locator('#status')).toHaveText('準備完了',{timeout:60000});
 await page.locator('#sql').fill("CREATE TABLE test_rows (id INTEGER PRIMARY KEY, label TEXT, enabled BOOLEAN); INSERT INTO test_rows VALUES (1, 'PostgreSQL', true), (2, 'WASM', false); SELECT * FROM test_rows ORDER BY id;");
 await page.locator('#run').click();
 await expect(page.locator('#status')).toHaveText('完了',{timeout:60000});
 await expect(page.locator('#result')).toContainText('PostgreSQL');
 await expect(page.locator('#result')).toContainText('affectedRows');
});
test('PGliteのIndexedDB保存を再読み込み後に復元',async({page})=>{
 test.setTimeout(120000);
 const id='persist-'+Date.now();
 await page.goto(base+'?db='+id);
 await expect(page.locator('#status')).toHaveText('準備完了',{timeout:60000});
 await page.locator('#sql').fill("CREATE TABLE durable (value TEXT); INSERT INTO durable VALUES ('survives reload');");
 await page.locator('#run').click();
 await expect(page.locator('#status')).toHaveText('完了',{timeout:60000});
 await page.reload();
 await expect(page.locator('#status')).toHaveText('準備完了',{timeout:60000});
 await page.locator('#sql').fill('SELECT value FROM durable;');
 await page.locator('#run').click();
 await expect(page.locator('#result')).toContainText('survives reload',{timeout:60000});
});


test('PostgreSQLのtar.gzバックアップを別DBとして復元できる',async({page})=>{
 test.setTimeout(180000);
 await page.goto('http://127.0.0.1:8765/');
 await expect(page.locator('#startup')).toBeHidden({timeout:60000});
 await page.locator('#new-database').click();
 await page.locator('#new-name').fill('Backup source');
 await page.locator('#new-engine').selectOption('postgresql');
 await page.locator('#create-database').click();
 await expect(page.locator('#database-name')).toHaveText('Backup source',{timeout:60000});
 await page.locator('#sql-editor').fill("CREATE TABLE backup_rows (id INTEGER PRIMARY KEY, value TEXT); INSERT INTO backup_rows VALUES (1, 'restored from dump');");
 await page.locator('#run-query').click();
 await expect(page.locator('#query-status')).toContainText('完了',{timeout:60000});
 const downloadPromise=page.waitForEvent('download');
 await page.locator('#export-db').click();
 const download=await downloadPromise;
 expect(download.suggestedFilename()).toBe('Backup source.tar.gz');
 const stream=await download.createReadStream();
 const chunks=[];
 for await (const chunk of stream) chunks.push(chunk);
 const backup=Buffer.concat(chunks);
 await page.locator('#import-file').setInputFiles({name:'restored.tar.gz',mimeType:'application/gzip',buffer:backup});
 await expect(page.locator('#database-name')).toHaveText('restored',{timeout:60000});
 await page.locator('#sql-editor').fill('SELECT value FROM backup_rows;');
 await page.locator('#run-query').click();
 await expect(page.locator('#query-results')).toContainText('restored from dump',{timeout:60000});
});
