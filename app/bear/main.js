import { stage, duration } from 'journey';
import { openAlbum, image, editAlbum, crop, print, lullaby, audioData, familyCopy } from 'album';
import { scheduleWarmBell } from 'score';

const $=id=>document.getElementById(id);
const film=$('film'), play=$('play'), save=$('save'), change=$('change'), scrub=$('scrub');
const capture=new URLSearchParams(location.search).has('capture');
const data=window.__filmAlbum||JSON.parse($('album').textContent);

async function main(){
  document.body.classList.toggle('family',!!data.family);
  const [atlas,valley]=await Promise.all([image('./bear/toys.webp'),image('./bear/valley.webp')]);
  const items=await openAlbum(data,atlas);
  const pictures=items.map(print);
  const scene=stage(film,atlas,valley,pictures);
  let dedication=data.label||'';
  scene.dedicate(dedication);
  let time=0;
  const score=lullaby(duration);
  $('status').textContent='';
  if(capture){
    scene.resize(innerWidth,innerHeight);
    window.__papercraft={
      ready:true, film:{duration},get time(){return time;},
      restart(){time=0;},
      step(dt){time+=dt;scene.draw(time);},
      renderAudio:async()=>audioData(await score)
    };
    scene.draw(0);
    return;
  }

  let ctx, source, start, running=false, recorder=null, request=0, busy=false;
  let fxTime=0, effect='';
  function resize(){
    if(recorder)return;
    const width=Math.min(Math.round(film.clientWidth*devicePixelRatio),1920);
    scene.resize(width,Math.round(width*9/16));refresh();
  }
  function refresh() {
    cancelAnimationFrame(request);
    request=requestAnimationFrame(()=>{
      if(running)time=Math.min(duration,ctx.currentTime-start);
      const age=(performance.now()-fxTime)*.001;
      const pulse=effect && age<1?Math.sin(age*Math.PI)*Math.exp(-age*.65):0;
      scene.draw(time,{[effect]:pulse,spark:pulse});
      scrub.value=time;
      $('time').textContent=String(Math.floor(time)).padStart(2,'0')+' / 25 秒';
      if(time>=duration && running)stop();
      if(running||pulse)refresh();
    });
  }
  function stop(){
    running=false;
    source?.stop();source=null;
    play.textContent=time>=duration?'重播':'播放';
    if(recorder?.state==='recording')recorder.stop();
  }
  async function unlock(){
    ctx??=new AudioContext();
    if(ctx.state!=='running')await ctx.resume();
  }
  const open=!data.family && editAlbum(items,dedication,(replacements,label)=>{
    pictures.forEach((p,i)=>{crop(p.image,replacements[i]);p.needsUpdate=true;});
    dedication=label;scene.dedicate(label);
    time=0;
    begin(false);
  });
  function lock(value){
    for(const el of [play,change,save,scrub,$('share')])if(el)el.disabled=value;
  }
  async function begin(record){
    if(busy || recorder)return;
    busy=true;lock(true);$('status').textContent='';
    try{
      stop();
      await unlock();
      const music=await score;
      if(record||time>=duration)time=0;
      source=ctx.createBufferSource();source.buffer=music;source.connect(ctx.destination);
      if(record){
        const type=['video/mp4;codecs=avc1.42E028,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus']
          .find(t=>window.MediaRecorder?.isTypeSupported(t));
        if(!type||!film.captureStream)throw Error('请在桌面 Chrome 中导出短片');
        scene.resize(1920,1080);
        scene.draw(0);
        const dest=ctx.createMediaStreamDestination();
        source.connect(dest);
        const stream=film.captureStream(30);
        stream.addTrack(dest.stream.getAudioTracks()[0]);
        const parts=[];
        recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:10000000});
        recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
        let failed=false;
        recorder.onerror=()=>{
          failed=true;stop();$('status').textContent='导出中断，请保持页面在前台重试。';
        };
        recorder.onstop=()=>{
          stream.getTracks().forEach(track=>track.stop());
          const link=document.createElement('a');
          link.download='伴熊奇旅.'+(type.startsWith('video/mp4')?'mp4':'webm');
          link.href=URL.createObjectURL(new Blob(parts,{type}));
          if(!failed)link.click();
          setTimeout(()=>URL.revokeObjectURL(link.href),60000);
          recorder=null;lock(false);save.textContent='导出短片';resize();
        };
        recorder.start();
        save.textContent='正在导出…';
      }
      start=ctx.currentTime-time;source.start(0,time);
      running=true;play.textContent='暂停';refresh();
    } catch(e){
      $('status').textContent=e.message;recorder=null;stop();resize();
    } finally {busy=false;lock(!!recorder);}
  }
  play.onclick=()=>running?stop():begin(false);
  save.onclick=()=>begin(true);
  if(!data.family) {
    change.onclick=()=>{stop();open();};
    if(document.querySelector('script[type=module]').src.startsWith('data:')){
      $('share').hidden=false;
      $('share').onclick=()=>familyCopy(pictures,dedication);
    }
  }
  scrub.oninput=()=>{stop();time=Number(scrub.value);refresh();};
  film.onclick=async e=>{
    if(recorder||busy)return;
    const r=film.getBoundingClientRect();
    const x=2*(e.clientX-r.left)/r.width-1, y=1-2*(e.clientY-r.top)/r.height;
    const turned=getComputedStyle(film.parentElement).transform!=='none';
    const picked=turned?scene.hit(-y,x):scene.hit(x,y);
    if(!running&&(!time||time>=duration)){await begin(false);}
    if(!picked)return;
    await unlock();
    fxTime=performance.now();effect=picked;
    const notes={bear:72,moon:84,photo:76,balloon:81,train:67};
    [0,7,12].forEach((d,i)=>scheduleWarmBell(ctx,ctx.destination,notes[picked]+d,ctx.currentTime+i*.09,{vel:.075}));
    refresh();
  };
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)return;
    if(recorder) recorder.onerror();
    else stop();
  });
  resize();
  await score;
  lock(false);
}
main().catch(e=>{$('status').textContent='无法打开影片，请用支持 WebGL 的浏览器重试。';console.error(e);});
