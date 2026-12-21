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
