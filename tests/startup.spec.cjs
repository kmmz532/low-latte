const {test,expect}=require('@playwright/test');
const {open,imageFile}=require('./image-fixture.cjs');
test('起動時に外部依存を取得せず、画像未選択なら実行不可',async({page})=>{
 const external=[];page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:8765/')&&!r.url().startsWith('blob:'))external.push(r.url());});
 await open(page);await expect(page.locator('#run')).toBeDisabled();expect(external).toEqual([]);
});
test('不正な画像を失敗表示し保存しない',async({page})=>{
 await open(page);await page.locator('#files').setInputFiles({name:'bad.png',mimeType:'image/png',buffer:Buffer.from('invalid')});
 await page.locator('#run').click();await expect(page.locator('#result-status')).toContainText('失敗 1枚');await expect(page.locator('#zip')).toBeDisabled();
});
test('無効設定・不正形式を拒否する',async({page})=>{
 await open(page);await page.locator('#files').setInputFiles({name:'bad.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg/>')});
 await expect(page.locator('#notice')).toContainText('1枚を追加できません');
 await page.locator('#files').setInputFiles(await imageFile(page));await page.locator('#edge').fill('0');await expect(page.locator('#run')).toBeDisabled();
});
