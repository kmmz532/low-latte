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

test('ヘルプを狭い画面で開閉し、重要な注意は表示する',async({page})=>{
 for(const width of [320,360,393,430,1280]){
  await page.setViewportSize({width,height:800});await open(page);
  for(const id of ['files','preset','format','edge','target','quality','shrink','privacy']){
   const button=page.locator('[popovertarget="help-'+id+'"]'),pop=page.locator('#help-'+id);
   await button.click();await expect(pop).toBeVisible();
   const bounds=await pop.boundingBox();expect(bounds.x).toBeGreaterThanOrEqual(0);expect(bounds.x+bounds.width).toBeLessThanOrEqual(width+1);
   await page.keyboard.press('Escape');await expect(pop).toBeHidden();
  }
  await page.locator('[popovertarget="help-target"]').click();await page.mouse.click(2,2);await expect(page.locator('#help-target')).toBeHidden();
  await page.locator('#format').selectOption('image/jpeg');await expect(page.locator('#format-warning')).toBeVisible();
  await page.locator('#format').selectOption('image/png');await expect(page.locator('#format-warning')).toBeHidden();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 }
});
test('キーボードでヘルプ、ホバーとフォーカスでツールチップ',async({page})=>{
 await open(page);const help=page.locator('[popovertarget="help-quality"]');await help.focus();await page.keyboard.press('Enter');
 await expect(page.locator('#help-quality')).toBeVisible();await page.keyboard.press('Escape');await expect(page.locator('#help-quality')).toBeHidden();
 await page.locator('#files').setInputFiles(await imageFile(page,'a.png',32,24));
 const clear=page.locator('#clear'),tip=page.locator('#tip-clear');await clear.hover();await expect(tip).toBeVisible();
 await tip.hover();await expect(tip).toBeVisible();await page.keyboard.press('Escape');await expect(tip).toBeHidden();
 await page.locator('h1').hover();await page.keyboard.press('Tab');await clear.focus();await expect(tip).toBeVisible();
 await page.keyboard.press('Escape');await expect(tip).toBeHidden();
});
test('タッチ操作でヘルプを開閉できる',async({browser})=>{
 const context=await browser.newContext({viewport:{width:393,height:800},isMobile:true,hasTouch:true});try{
 const page=await context.newPage();await open(page);
 await page.locator('[popovertarget="help-target"]').tap();await expect(page.locator('#help-target')).toBeVisible();
 await page.touchscreen.tap(2,2);await expect(page.locator('#help-target')).toBeHidden();
 }finally{await context.close();}
});

test('説明をヘルプに集約し、必要な警告・結果だけ表示する',async({page})=>{
 await open(page);
 await expect(page.locator('h1')).toHaveText('Image Studio');
 await expect(page.locator('.results')).toBeHidden();
 await expect(page.locator('#data-warning')).toBeHidden();
 await expect(page.locator('#help-files')).toBeHidden();
 await expect(page.locator('#help-target')).toBeHidden();
 await expect(page.getByText('またはここにドロップ',{exact:true})).toHaveCount(0);
 await page.locator('[popovertarget="help-files"]').click();
 await expect(page.locator('#help-files')).toContainText('最大50枚');
 await page.keyboard.press('Escape');
 await page.locator('[popovertarget="help-target"]').click();
 await expect(page.locator('#help-target')).toContainText('0は無制限');
 await page.keyboard.press('Escape');
 await page.locator('#files').setInputFiles(await imageFile(page,'a.png',32,24));
 await expect(page.locator('#data-warning')).toBeVisible();
 await expect(page.locator('.results')).toBeHidden();
 await page.locator('#run').click();await expect(page.locator('#result-status')).toContainText('成功 1 / 1枚');
 await expect(page.locator('#metrics')).toBeVisible();
 await page.locator('#clear').click();await expect(page.locator('.results')).toBeHidden();
 await expect(page.locator('#data-warning')).toBeHidden();
});
