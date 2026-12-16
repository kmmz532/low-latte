const {test,expect}=require('@playwright/test');
const {open,imageFile}=require('./image-fixture.cjs');
const fs=require('node:fs/promises');
test('ZIP出力と名前の重複回避',async({page})=>{
 await open(page);const file=await imageFile(page,'same.png',32,24);await page.locator('#files').setInputFiles([file,file]);
 await page.locator('#run').click();await expect(page.locator('#result-status')).toContainText('成功 2 / 2枚');
 const promise=page.waitForEvent('download',{timeout:25000});await page.locator('#zip').click();const download=await promise;
 expect(download.suggestedFilename()).toBe('image-studio.zip');const bytes=await fs.readFile(await download.path());
 expect(bytes.readUInt32LE(0)).toBe(0x04034b50);expect(bytes.includes(Buffer.from('same.webp'))).toBe(true);expect(bytes.includes(Buffer.from('same-2.webp'))).toBe(true);
});
test('ZIP依存障害でも個別保存できる',async({page})=>{
 await page.route('https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js',r=>r.abort());
 await open(page);await page.locator('#files').setInputFiles(await imageFile(page,'sample.png',32,24));await page.locator('#run').click();
 await expect(page.locator('#result-status')).toContainText('成功 1 / 1枚');await page.locator('#zip').click();
 await expect(page.locator('#notice')).toContainText('ZIP作成に失敗');await expect(page.getByRole('button',{name:'保存',exact:true})).toBeEnabled();
});
