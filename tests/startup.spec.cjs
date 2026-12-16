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

test('全公開ページのOGPとmanifest、アイコンを検証する',async({request,page})=>{
 const config=require('../scripts/converter-pages.json'),routes=require('../scripts/generate-converters.cjs').routesFor(config),root='http://127.0.0.1:8765/';
 const sitemap=await (await request.get(root+'sitemap.xml')).text();
 for(const path of ['','convert/','gif-maker/','gif-splitter/',...routes.map(r=>'convert/'+r.slug+'/')]){
  const res=await request.get(root+path);expect(res.ok()).toBe(true);const html=await res.text();
  expect(html).toContain('property="og:url" content="'+config.base+path+'"');expect(html).toContain('rel="manifest"');expect(sitemap).toContain('<loc>'+config.base+path+'</loc>');
  if(path)expect(html).toContain('"@type":"BreadcrumbList"');
 }
 const m=await (await request.get(root+'manifest.webmanifest')).json();expect(m.scope).toBe('./');expect(m.start_url).toBe('./');
 for(const [path,w,h] of [['assets/icon-48.png',48,48],['assets/apple-touch-icon.png',180,180],['assets/icon-192.png',192,192],['assets/icon-512.png',512,512],['assets/ogp.png',1200,630]]){
  await page.goto(root+path);expect(await page.locator('img').evaluate(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]})).toEqual([w,h]);
 }
});
test('PWA オフラインで基本変換・訪問済みページを利用できる',async({page,context})=>{
 await open(page);await page.evaluate(()=>navigator.serviceWorker.ready);
 await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
 await page.goto('http://127.0.0.1:8765/convert/png-to-ico/');await expect(page.locator('#workspace')).toBeVisible();
 await context.setOffline(true);try{await page.reload();await expect(page.locator('#workspace')).toBeVisible();await page.locator('#files').setInputFiles(await imageFile(page,'offline.png',32,24));await page.locator('#run').click();await expect(page.locator('#result-status')).toContainText('成功 1 / 1枚');
 await page.goto('http://127.0.0.1:8765/');await expect(page.locator('#workspace')).toBeVisible();await page.goto('http://127.0.0.1:8765/convert/jpg-to-webp/');await expect(page.locator('h2')).toContainText('オフラインで利用できません');}finally{await context.setOffline(false);}
});

test('大きな加工結果は一覧サムネイルのみ縮小する',async({page})=>{
 await open(page);await page.locator('#files').setInputFiles(await imageFile(page,'large.png',800,600));await page.locator('#format').selectOption('image/png');await page.locator('#target').fill('0');await page.locator('#run').click();await expect(page.locator('#result-status')).toContainText('成功 1 / 1枚');
 expect(await page.locator('.thumb').evaluate(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]})).toEqual([512,384]);
 await page.getByRole('button',{name:'プレビュー',exact:true}).click();expect(await page.locator('#preview-after').evaluate(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]})).toEqual([800,600]);
});
