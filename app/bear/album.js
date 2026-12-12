import { canvasMap, toys } from 'toys';
import { renderScoreOffline } from 'score';
import { encodeWav16 } from 'sound';

export async function image(src) {
  const img=new Image();
  img.src=src;
  await img.decode();
  return img;
}

export async function openAlbum(data,atlas) {
  if(data.images) {
    return Promise.all(data.images.map(async src=>{
      const img=await image(src);
      return {img,x:img.width/2,y:img.height/2,size:Math.min(img.width,img.height),zoom:1};
    }));
  }
  if(data.src) {
    const img=await image(data.src);
    return data.frames.map(([x,y,size])=>({img,x,y,size,zoom:1}));
  }
  // The shareable distribution contains only toy portraits.
  const art=toys(atlas);
  return ['bear','balloon','moon','engine'].map((key,i)=>{
    const img=canvasMap(512,512,c=>{
      c.fillStyle=['#efcb92','#f5d99a','#234850','#eed695'][i]; c.fillRect(0,0,512,512);
      const item=art[key].image;
      const k=440/Math.max(item.width,item.height);
      c.translate(256,256);c.scale(k,k);c.drawImage(item,-item.width/2,-item.height/2);
    }).image;
    return {img,x:256,y:256,size:512,zoom:1};
  });
}

export function crop(canvas,item) {
  const {img,size,zoom}=item;
  const r=size/zoom/2;
  item.x=Math.max(r,Math.min(img.width-r,item.x));
  item.y=Math.max(r,Math.min(img.height-r,item.y));
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.fillStyle='#e8ba81';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(img,item.x-r,item.y-r,2*r,2*r,0,0,canvas.width,canvas.height);
}
export const print=item=>canvasMap(896,896,c=>crop(c.canvas,item));

export function editAlbum(items,label,onChange) {
  const $=id=>document.getElementById(id);
  const dialog=$('editor'), slots=$('slots'), files=$('files');
  let draft, which, revision=0;
  const thumbnails=items.map((_,i)=>{
    const slot=document.createElement('div');
    slot.innerHTML='<canvas width="320" height="320"></canvas><input type="range" min="1" max="3" step=".01" aria-label="缩放照片'+(i+1)+'"><button>替换 '+(i+1)+'</button>';
    slots.append(slot);
    const [tile,slider,btn]=slot.children;
    let from;
    tile.onpointerdown=e=>{
      tile.setPointerCapture(e.pointerId);
      from={x:e.clientX,y:e.clientY,p:draft[i].x,q:draft[i].y};
    };
    tile.onpointermove=e=>{
      if(!tile.hasPointerCapture(e.pointerId))return;
      const item=draft[i], factor=item.size/item.zoom/tile.clientWidth;
      item.x=from.p+(from.x-e.clientX)*factor;
      item.y=from.q+(from.y-e.clientY)*factor;
      crop(tile,item);
    };
    slider.oninput=()=>{draft[i].zoom=Number(slider.value);crop(tile,draft[i]);};
    btn.onclick=()=>select(i);
    return ()=>{slider.value=draft[i].zoom;crop(tile,draft[i]);};
  });
  function select(id) {
    which=id; files.multiple=id===-1;files.value='';files.click();
  }
  $('pick').onclick=()=>select(-1);
  files.onchange=async()=>{
    const list=Array.from(files.files);
    if(!list.length)return;
    const pos=which, id=++revision;
    const err=$('error');
    err.textContent='';
    if(pos===-1 && list.length!==4){err.textContent='请一次选择四张照片，或逐张替换。';return;}
    $('apply').disabled=true;
    try {
      const loaded=await Promise.all(list.map(async f=>{
        const url=URL.createObjectURL(f);
        try {
          const img=await image(url);
          return {img,x:img.width/2,y:img.height/2,size:Math.min(img.width,img.height),zoom:1};
        } finally {URL.revokeObjectURL(url);}
      }));
      if(id!==revision)return;
      if(pos===-1) draft=loaded;
      else draft[pos]=loaded[0];
      thumbnails.forEach(paint=>paint());
    } catch {err.textContent='照片无法读取，请换用 JPEG、PNG 或 WebP 照片。';}
    finally {if(id===revision)$('apply').disabled=false;}
  };
  dialog.onclose=()=>{revision++;draft=null;files.value='';};
  $('cancel').onclick=()=>dialog.close();
  $('apply').onclick=()=>{
    items=draft;label=$('name').value.trim();onChange(items,label);dialog.close();
  };
  return ()=>{
    draft=items.map(v=>({...v}));
    $('name').value=label;$('error').textContent='';$('apply').disabled=false;
    thumbnails.forEach(paint=>paint());
    dialog.showModal();
  };
}

export function lullaby(seconds) {
  const notes=[[60,64,67],[55,59,62],[57,60,64],[53,57,60],[52,55,60],[53,57,62],[55,59,62],[48,55,64]];
  const tune=[[76,79,84,83],[79,74,71,74],[76,79,81,84],[81,77,76,72],[76,79,84,88],[86,81,77,74],[79,83,86,83],[84,79,76,72]];
  const bars=notes.map((chord,i)=>({
    chord,bass:[[0,chord[0]-12,.28],[2,chord[1]-12,.21]],
    melody:tune[i].map((n,j)=>[[0,1,1.5,2.7][j],n,.27-j*.017])
  }));
  return renderScoreOffline({
    bars,bpm:80,gain:.79,fadeIn:.17,fadeOut:1.8,
    flourishes:[{t:4.53,notes:[67,71,74,79]},{t:7.35,notes:[69,72,76,81,84]},
      {t:11.62,notes:[72,76,79,84,88]},{t:17.7,notes:[86,81,77,74]},
      {t:20.4,notes:[67,71,74,79,84,88]}],
    bells:[.6,1.16,4.78,9.87,12.8,13.32,13.84,15.06,19.68,21.3,22.65].map((t,i)=>({
      t,midi:[79,84,86,81,76,79,84,81,83,84,91][i],vel:.115,pan:.35*Math.sin(i*2.3)
    }))
  },seconds);
}
export function audioData(buffer) {
  const bytes=encodeWav16(buffer), parts=[];
  for(let i=0;i<bytes.length;i+=16384)parts.push(String.fromCharCode(...bytes.subarray(i,i+16384)));
  return {musicWavB64:btoa(parts.join(''))};
}

// Only include the four visible circular prints. No EXIF, source files or other jobs.
export function familyCopy(pictures,label) {
  const images=pictures.map(({image})=>{
    const print=document.createElement('canvas');
    print.width=print.height=image.width;
    const ctx=print.getContext('2d');
    ctx.beginPath();ctx.arc(print.width/2,print.height/2,print.width/2,0,Math.PI*2);
    ctx.clip();ctx.drawImage(image,0,0);
    return print.toDataURL('image/jpeg',.94);
  });
  const root=document.documentElement.cloneNode(true);
  root.querySelector('#editor').remove();
  root.querySelector('#change').remove();
  root.querySelector('#share').remove();
  root.querySelector('#status').textContent='小熊在准备行李…';
  root.querySelector('#time').textContent='00 / 25 秒';
  root.querySelector('#play').textContent='播放';
  for (const button of root.querySelectorAll('nav button'))button.disabled=true;
  root.querySelector('#album').textContent=JSON.stringify({images,label,family:true}).replaceAll('<','\\u003c');
  const link=document.createElement('a');
  link.download='伴熊奇旅·互动版.html';
  link.href=URL.createObjectURL(new Blob(['<!doctype html>\n',root.outerHTML],{type:'text/html;charset=utf-8'}));
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
