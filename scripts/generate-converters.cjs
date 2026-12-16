// Generate the complete static converter catalog from one format registry.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const config=require('./converter-pages.json');
function routesFor(config){
 const entries=Object.entries(config.formats);
 return entries.flatMap(([from,src])=>entries.filter(([to])=>to!==from).map(([to,dst])=>{
  const slug=from+"-to-"+to;
  return {from,to,src,dst,slug,edge:dst.edge,note:config.overrides[slug]||src.inputNote+" "+dst.outputNote};
 }));
}
function generate(html,config){
 const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
 const routes=routesFor(config);
 const canonical=url=>`<link rel="canonical" href="${esc(url)}">`;
 const link=(r,prefix)=>`<a href="${prefix}${r.slug}/">${esc(r.src.label)} → ${esc(r.dst.label)}</a>`;
 const crumbs=(prefix,title)=>`<nav class="breadcrumbs" aria-label="パンくずリスト"><ol><li><a href="${prefix}">RasterRelay</a></li><li>${title?'<a href="../">変換ツール</a>':'<span aria-current="page">変換ツール</span>'}</li>${title?`<li aria-current="page">${esc(title)}</li>`:""}</ol></nav>`;
 const marker=/<!-- converter-links:start -->[\s\S]*?<!-- converter-links:end -->/;
 const root=html.replace(marker,'<!-- converter-links:start --><nav class="converter-links" aria-label="変換ツール"><a href="./convert/">すべての変換ツール</a></nav><!-- converter-links:end -->').replace(/<link rel="canonical" href="[^"]*">/,canonical(config.base));
 const pages=Object.fromEntries(routes.map(r=>{
  const title=r.src.label+" to "+r.dst.label;
  const related=routes.filter(x=>x.from===r.from&&x.to!==r.to);
  const reverse=routes.find(x=>x.from===r.to&&x.to===r.from);
  const links=`<!-- converter-links:start --><nav class="converter-links" aria-label="関連する変換"><a href="../">すべての変換ツール</a><details><summary>関連する変換</summary><div class="converter-grid">${[reverse,...related].map(x=>link(x,"../")).join("")}</div></details></nav><!-- converter-links:end -->`;
  let page=root.replace('<title>RasterRelay — 画像一括加工</title>',`<title>${title} — 無料画像変換 | RasterRelay</title>`)
   .replace(/<meta name="description" content="[^"]*">/,`<meta name="description" content="${esc(title+"： "+r.note+" ブラウザ内で一括変換。登録不要。")}">`)
   .replace(canonical(config.base),canonical(config.base+"convert/"+r.slug+"/"))
   .replace('<h1>RasterRelay</h1>',`<h1>${title}</h1>`)
   .replace('<main>',`<main>${crumbs("../../",title)}`)
   .replace('<body>',`<body data-source-mime="${esc(r.src.mime)}" data-source-accept="${esc(r.src.accept)}" data-source-ext="${esc(r.src.extensions.join(","))}">`)
   .replace('画像の一括リサイズ・圧縮・形式変換を行う。',esc(r.note)+" ")
   .replace(/<input id="files"[^>]+>/,`<input id="files" type="file" multiple accept="${esc(r.src.accept)}">`)
   .replace('＋ 画像を追加',`＋ ${r.src.label}を追加`)
   .replace(`<option value="${r.dst.mime}">`,`<option value="${r.dst.mime}" selected>`)
   .replace('id="edge" type="number" min="1" max="8192" step="1" value="1600"',`id="edge" type="number" min="1" max="8192" step="1" value="${r.edge}"`)
   .replace('id="target" type="number" min="0" max="20000" step="1" value="300"','id="target" type="number" min="0" max="20000" step="1" value="0"')
   .replace('id="shrink" type="checkbox" checked','id="shrink" type="checkbox"')
   .replace('disabled>加工する</button>',`disabled>${r.dst.label}に変換</button>`)
   .replace(marker,links)
   .replaceAll('href="./assets/','href="../../assets/').replaceAll('src="./app.js','src="../../app.js')
   .replace('<select id="format">','<select id="format" disabled>').replace('<select id="preset">','<select id="preset" disabled hidden>')
   .replace('<div class="field-heading"><label for="preset">','<div class="field-heading route-preset"><label for="preset">');
  return ["convert/"+r.slug+"/index.html",page];
 }));
 const style=root.match(/<link rel="stylesheet" href="([^"]+)">/)[1].replace("./","../");
 const catalog=`<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="description" content="RasterRelayの画像変換ツール一覧。${routes.length}種類の変換から選べる。">${canonical(config.base+"convert/")}<title>画像変換ツール一覧 | RasterRelay</title><link rel="stylesheet" href="${style}"></head>
<body><header><div class="header-inner"><h1>変換ツール</h1></div></header><main>${crumbs("../","")}<p class="catalog-count">${routes.length}種類</p><div class="catalog-jump" aria-label="入力形式">${Object.entries(config.formats).map(([id,fmt])=>`<a href="#${id}">${fmt.label}</a>`).join("")}</div><div class="catalog-grid">${Object.entries(config.formats).map(([id,fmt])=>`<section class="panel" id="${id}"><h2>${fmt.label}から変換</h2><div class="converter-grid">${routes.filter(r=>r.from===id).map(r=>link(r,"./")).join("")}</div></section>`).join("")}</div></main></body></html>\n`;
 const sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[config.base,config.base+"convert/",...routes.map(r=>config.base+"convert/"+r.slug+"/")].map(u=>`  <url><loc>${esc(u)}</loc></url>`).join("\n")+'\n</urlset>\n';
 return {"index.html":root,"convert/index.html":catalog,...pages,"sitemap.xml":sitemap};
}
module.exports={routesFor,generate};
if(require.main===module){
 const outputArg=process.argv.indexOf('--output');
 const output=outputArg<0?root:path.resolve(root,process.argv[outputArg+1]);
 if(output!==root&&output!==path.join(root,'_site'))throw new Error('Use --output _site');
 const files=generate(fs.readFileSync(path.join(root,'index.html'),'utf8'),config);
 let mismatch=false;
 if(output!==root&&!process.argv.includes('--check')){
  fs.rmSync(output,{recursive:true,force:true});fs.mkdirSync(output,{recursive:true});
  for(const name of ['assets','app.js','sw.js','CNAME','.nojekyll']){
   const src=path.join(root,name);if(fs.existsSync(src))fs.cpSync(src,path.join(output,name),{recursive:true});
  }
  fs.writeFileSync(path.join(output,'.nojekyll'),'');
 }
 for(const [name,content] of Object.entries(files)){
  const file=path.join(output,name);
  if(process.argv.includes('--check')){
   if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==content){console.error('Out of date: '+name);mismatch=true;}
  }else{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,content);}
 }
 const dir=path.join(output,'convert');
 if(fs.existsSync(dir))for(const item of fs.readdirSync(dir,{withFileTypes:true})){
  if(!item.isDirectory()||!/^\w+-to-\w+$/.test(item.name)||files['convert/'+item.name+'/index.html'])continue;
  if(process.argv.includes('--check')){console.error('Obsolete route: '+item.name);mismatch=true;}
  else {const file=path.join(dir,item.name,'index.html');if(fs.existsSync(file))fs.rmSync(file);if(!fs.readdirSync(path.join(dir,item.name)).length)fs.rmdirSync(path.join(dir,item.name));}
 }
 console.log(routesFor(config).length+' conversion routes');
 if(mismatch)process.exitCode=1;
}
