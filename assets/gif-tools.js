import {accepts,decodeSource,limits} from './image.js?v=7';
const $=id=>document.getElementById(id);
const split=document.body.dataset.mode==='split';
const files=[],outputs=[];
let busy=false,previewUrl=null;
const status=message=>$('gif-status').textContent=message;
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const png=c=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error('PNG生成に失敗しました')),'image/png'));
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
function save(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function resetOutput(){
 for(const o of outputs)if(o.url)URL.revokeObjectURL(o.url);
 outputs.length=0;if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;
 $('gif-preview').removeAttribute('src');$('gif-preview').hidden=true;$('gif-frames').replaceChildren();$('gif-results').hidden=true;
}
function button(label,fn,disabled){const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=disabled;b.addEventListener('click',fn);return b;}
function valid(){return split?files.length===1:files.length>=2&&$('gif-delay').validity.valid&&$('gif-delay').value!==''&&$('gif-edge').validity.valid&&$('gif-edge').value!=='';}
function render(){
 $('gif-run').disabled=busy||!valid();$('gif-clear').disabled=busy||!files.length;$('gif-files').disabled=busy;$('gif-save').disabled=busy;
 for(const id of ['gif-delay','gif-edge','gif-loop'])if($(id))$(id).disabled=busy;
 $('gif-list').replaceChildren(...files.map((file,i)=>{
  const li=document.createElement('li'),name=document.createElement('span'),actions=document.createElement('div');name.className='file-name';name.textContent=(split?'':(i+1)+'. ')+file.name;actions.className='file-buttons';
  function move(j){[files[i],files[j]]=[files[j],files[i]];resetOutput();render();}
  if(!split){actions.append(button('上へ',()=>move(i-1),busy||i===0),button('下へ',()=>move(i+1),busy||i===files.length-1));}
  actions.append(button('削除',()=>{files.splice(i,1);resetOutput();render();},busy));li.append(name,actions);return li;
 }));
}
function add(list){
 if(busy)return;resetOutput();if(split)files.length=0;let rejected=0;
 for(const f of list){
  const ok=split?accepts(f)&&(f.type==='image/gif'||/\.gif$/i.test(f.name)):accepts(f)&&f.type!=='image/gif'&&!/\.gif$/i.test(f.name);
  if(!ok||files.length>=(split?1:50)||files.reduce((n,x)=>n+x.size,0)+f.size>limits.totalBytes){rejected++;continue;}files.push(f);
 }
 status(rejected?rejected+'件を追加できませんでした。':'');render();
}
$('gif-files').addEventListener('change',e=>{add(e.target.files);e.target.value='';});
for(const event of ['dragover','dragenter'])$('gif-drop').addEventListener(event,e=>{e.preventDefault();if(!busy)$('gif-drop').classList.add('dragging');});
for(const event of ['drop','dragleave'])$('gif-drop').addEventListener(event,e=>{e.preventDefault();$('gif-drop').classList.remove('dragging');if(event==='drop')add(e.dataTransfer.files);});
$('gif-clear').addEventListener('click',()=>{files.length=0;resetOutput();status('');render();});
for(const id of ['gif-delay','gif-edge','gif-loop'])$(id)?.addEventListener('input',()=>{resetOutput();render();});
async function make(){
 const {GIFEncoder,quantize,applyPalette}=await import('https://cdn.jsdelivr.net/npm/gifenc@1.0.3/+esm');
 const edge=$('gif-edge').valueAsNumber,delay=$('gif-delay').valueAsNumber,repeat=Number($('gif-loop').value);
 const gif=GIFEncoder();let c;
 try{
  for(let i=0;i<files.length;i++){
   status((i+1)+' / '+files.length+' フレーム');await tick();
   const img=await decodeSource(files[i]);
   try{
    if(img.width*img.height>limits.pixels)throw new Error('入力画像の解像度が大きすぎます');
    if(!c){const scale=Math.min(1,edge/Math.max(img.width,img.height));c=canvas(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)));if(c.width*c.height*files.length>60_000_000)throw new Error('フレームの合計画素数が上限を超えます');}
    const ctx=c.getContext('2d',{willReadFrequently:true}),scale=Math.min(c.width/img.width,c.height/img.height,1),w=img.width*scale,h=img.height*scale;
    ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.imageSmoothingQuality='high';ctx.drawImage(img,(c.width-w)/2,(c.height-h)/2,w,h);
    const rgba=ctx.getImageData(0,0,c.width,c.height).data,palette=quantize(rgba,256);gif.writeFrame(applyPalette(rgba,palette),c.width,c.height,{palette,delay,repeat});
    if(gif.bytesView().byteLength>limits.totalBytes)throw new Error('出力容量が上限を超えます');
   }finally{img.close();}
  }
  gif.finish();const blob=new Blob([gif.bytes()],{type:'image/gif'});outputs.push({blob,name:'animation.gif'});previewUrl=URL.createObjectURL(blob);$('gif-preview').src=previewUrl;$('gif-preview').hidden=false;
 }finally{if(c)c.width=c.height=1;}
}
async function separate(){
 const {parseGIF,decompressFrame}=await import('https://cdn.jsdelivr.net/npm/gifuct-js@2.1.2/+esm');
 const parsed=parseGIF(await files[0].arrayBuffer());
 if(parsed.header?.signature!=='GIF')throw new Error('GIFファイルではありません');
 const {width:w,height:h}=parsed.lsd,frames=parsed.frames.filter(f=>f.image);
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>4_000_000||!frames.length||frames.length>120||w*h*frames.length>60_000_000)throw new Error('GIFの寸法またはフレーム数が上限を超えます');
 for(const f of frames){const d=f.image.descriptor;if(d.width<1||d.height<1||d.left+d.width>w||d.top+d.height>h)throw new Error('フレームの寸法が不正です');}
 const c=canvas(w,h),patch=canvas(1,1),ctx=c.getContext('2d',{willReadFrequently:true});
 const color=parsed.gct?.[parsed.lsd.backgroundColorIndex];
 function clear(x,y,width,height,transparent){ctx.clearRect(x,y,width,height);if(!transparent&&color){ctx.fillStyle='rgb('+color.join(',')+')';ctx.fillRect(x,y,width,height);}}
 clear(0,0,w,h,Boolean(frames[0].gce?.extras?.transparentColorGiven));
 let total=0;
 try{
  for(let i=0;i<frames.length;i++){
   status((i+1)+' / '+frames.length+' フレーム');await tick();
   const f=decompressFrame(frames[i],parsed.gct,true),d=f.dims;
   const prior=f.disposalType===3?ctx.getImageData(0,0,w,h):null;
   patch.width=d.width;patch.height=d.height;patch.getContext('2d').putImageData(new ImageData(f.patch,d.width,d.height),0,0);
   ctx.drawImage(patch,d.left,d.top);
   const blob=await png(c);total+=blob.size;if(total>limits.totalBytes)throw new Error('出力容量が上限を超えます');
   const name='frame-'+String(i+1).padStart(3,'0')+'.png',url=URL.createObjectURL(blob);
   outputs.push({blob,name,url,delay:f.delay});
   if(f.disposalType===2)clear(d.left,d.top,d.width,d.height,f.transparentIndex!==undefined);
   else if(prior)ctx.putImageData(prior,0,0);
  }
  for(const o of outputs){const figure=document.createElement('figure'),img=document.createElement('img'),caption=document.createElement('figcaption');img.src=o.url;img.alt=o.name;img.loading='lazy';caption.textContent=o.name+' · '+o.delay+' ms';figure.append(img,caption,button('保存',()=>save(o.blob,o.name),false));$('gif-frames').append(figure);}
 }finally{c.width=c.height=patch.width=patch.height=1;}
}
$('gif-run').addEventListener('click',async()=>{if(busy||!valid())return;resetOutput();busy=true;render();try{if(split)await separate();else await make();$('gif-results').hidden=false;status(split?outputs.length+'フレームを分解しました。':files.length+'フレームのGIFを作成しました。');}catch(e){resetOutput();status(e.message||'処理に失敗しました');}finally{busy=false;render();}});
$('gif-save').addEventListener('click',async()=>{if(busy||!outputs.length)return;if(!split){save(outputs[0].blob,outputs[0].name);return;}busy=true;render();try{const {zipSync}=await import('https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js'),entries=Object.create(null);for(const o of outputs)entries[o.name]=new Uint8Array(await o.blob.arrayBuffer());save(new Blob([zipSync(entries,{level:0})],{type:'application/zip'}),'gif-frames.zip');}catch{status('ZIP作成に失敗しました。個別保存を利用してください。');}finally{busy=false;render();}});
render();
