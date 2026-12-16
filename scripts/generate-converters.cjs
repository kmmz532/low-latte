// Generate static entry points from the shared application page. No runtime build step.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const config=require('./converter-pages.json');
function generate(html,config){
 const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
 const routes=config.routes.map(r=>({...r,slug:r.from+"-to-"+r.to,src:config.formats[r.from],dst:config.formats[r.to]}));
 const nav=prefix=>`<!-- converter-links:start --><details class="converter-links"><summary>変換ツール</summary><nav aria-label="変換ツール">${routes.map(r=>`<a href="${prefix}${r.slug}/">${r.src.label} → ${r.dst.label}</a>`).join("")}</nav></details><!-- converter-links:end -->`;
 const canonical=url=>`<link rel="canonical" href="${esc(url)}">`;
 const root=html.replace(/<!-- converter-links:start -->[\s\S]*?<!-- converter-links:end -->/,nav("./convert/")).replace(/<link rel="canonical" href="[^"]*">/,canonical(config.base));
 const pages=Object.fromEntries(routes.map(r=>{
  const title=r.src.label+" to "+r.dst.label;
  let page=root.replace('<title>RasterRelay — 画像一括加工</title>',`<title>${title} — 無料画像変換 | RasterRelay</title>`)
   .replace(/<meta name="description" content="[^"]*">/,`<meta name="description" content="${esc(title+"： "+r.note+" ブラウザ内で一括変換。登録不要。")}">`)
   .replace(canonical(config.base),canonical(config.base+"convert/"+r.slug+"/"))
   .replace('<h1>RasterRelay</h1>',`<div class="route-title"><a href="../../" class="brand-link">RasterRelay</a><h1>${title}</h1></div>`)
   .replace('<body>',`<body data-source-mime="${esc(r.src.mime)}" data-source-accept="${esc(r.src.accept)}" data-source-ext="${esc(r.src.extensions.join(","))}">`)
   .replace('画像の一括リサイズ・圧縮・形式変換を行う。',esc(r.note)+" ")
   .replace(/<input id="files"[^>]+>/,`<input id="files" type="file" multiple accept="${esc(r.src.accept)}">`)
   .replace('＋ 画像を追加',`＋ ${r.src.label}を追加`)
   .replace(/<option value="([^"]+)" selected>/g,'<option value="$1">')
   .replace(`<option value="${r.dst.mime}">`,`<option value="${r.dst.mime}" selected>`)
   .replace('id="edge" type="number" min="1" max="8192" step="1" value="1600"',`id="edge" type="number" min="1" max="8192" step="1" value="${r.edge||8192}"`)
   .replace('id="target" type="number" min="0" max="20000" step="1" value="300"','id="target" type="number" min="0" max="20000" step="1" value="0"')
   .replace('id="shrink" type="checkbox" checked','id="shrink" type="checkbox"')
   .replace('disabled>加工する</button>',`disabled>${r.dst.label}に変換</button>`)
   .replace(/<!-- converter-links:start -->[\s\S]*?<!-- converter-links:end -->/,nav("../"))
   .replaceAll('href="./assets/','href="../../assets/').replaceAll('src="./app.js','src="../../app.js');
  // Dedicated pages keep the source and target pair fixed. Other transform settings remain editable.
  page=page.replace('<select id="format">','<select id="format" disabled>').replace('<select id="preset">','<select id="preset" disabled>');
  page=page.replace('<div class="field-heading"><label for="preset">', '<div class="field-heading route-preset"><label for="preset">');
  page=page.replace('<select id="preset" disabled>', '<select id="preset" disabled hidden>');
  return ["convert/"+r.slug+"/index.html",page];
 }));
 const sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[config.base,...routes.map(r=>config.base+"convert/"+r.slug+"/")].map(u=>`  <url><loc>${esc(u)}</loc></url>`).join("\n")+'\n</urlset>\n';
 return {"index.html":root,...pages,"sitemap.xml":sitemap};
}
const files=generate(fs.readFileSync(path.join(root,'index.html'),'utf8'),config);
let mismatch=false;
for(const [name,content] of Object.entries(files)){
 const file=path.join(root,name);
 if(process.argv.includes('--check')){
  if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==content){console.error('Out of date: '+name);mismatch=true;}
 }else{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,content);}
}
if(mismatch)process.exitCode=1;
