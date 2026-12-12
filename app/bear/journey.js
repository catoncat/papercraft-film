import * as T from 'three';
import { place, group, flat, mesh, halo, toy, toys, softSpot, train, canvasMap } from 'toys';

const {sin,cos,PI}=Math;
const clamp=v=>Math.max(0,Math.min(1,v));
const ease=(a,b,t)=>{const u=clamp((t-a)/(b-a));return u*u*u*(u*(u*6-15)+10);};
const arc=(a,b,c,d,t)=>ease(a,b,t)-ease(c,d,t);
const tau=PI*2;
export const duration=25;
const font='"Songti SC","STSong","Noto Serif CJK SC",serif';

function typeLine(text,large) {
  return canvasMap(2048,258,(ctx,w,h)=>{
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle=large?'#fff0c6':'#fff7df';
    ctx.shadowColor='#12293f';ctx.shadowBlur=16;ctx.shadowOffsetY=4;
    const chars=Array.from(text);
    const step=Math.min(large?224:128,1820/Math.max(chars.length,1));
    ctx.font='bold '+Math.floor(step*(large?.83:.8))+'px '+font;
    chars.forEach((c,i)=>ctx.fillText(c,w/2+(i-(chars.length-1)/2)*step,h*.51));
  });
}

function skyLights(scene,dot) {
  const count=136;
  const star=canvasMap(64,64,c=>{
    c.translate(32,32);c.fillStyle='#fff5d4';c.beginPath(); c.moveTo(0,-32);
    for(let i=0;i<4;i++) { c.quadraticCurveTo(2,-2,32,0);c.rotate(PI/2); }
    c.fill();
  });
  const lights=new T.InstancedMesh(new T.PlaneGeometry(),flat({map:star,transparent:true,depthWrite:false}),count);
  lights.frustumCulled=false;scene.add(lights);
  const m=new T.Matrix4();
  const streaks=Array.from({length:16},(_,i)=>halo(scene,dot,0xffda89,1,1,0,0,0));
  const points=Array.from({length:3},(_,i)=>{
    const fl=group(scene);
    halo(fl,dot,0xffb441,2.55,2.55,0,0,0,.64);
    toy(fl,star,.65,0,0,.01);
    return fl;
  });
  return (t,camY,travel,bonus)=>{
    for(let i=0;i<count;i++){
      const x=((i*13.43+42-travel*.18)%32)-16;
      const y=(i*9.732%27)+5.45+.13*sin(i+.52*t);
      const s=Math.pow(.5+.5*sin(i*3.9+1.8*t),3)*(.04+(i%9)*.03)+.027;
      m.makeScale(s,s,1); m.setPosition(x,y,-6+i%4);
      lights.setMatrixAt(i,m);
    }
    lights.instanceMatrix.needsUpdate=true;
    const flight=clamp((t-11.3)/4.6);
    const glow=arc(10.9,11.8,15.7,16.5,t);
    streaks.forEach((g,i)=>{
      const u=flight-i*.008;
      const x=-8.9+u*16.5;
      g.position.set(x,camY+2.12+2.1*sin(u*PI)-u*1.33,.93);
      g.scale.setScalar(.68-i*.034);
      g.material.opacity=glow*(1-i/16);
    });
    points.forEach((p,i)=>{
      const reach=ease(16.4+i*.35,19.5+i*.36,t);
      const orbit=sin(t*.92+i*tau/3);
      const fx=[-1.04,0,1.04][i];
      p.position.set((3.57*cos(t*.92+i*tau/3)-1.94)*(1-reach)+fx*reach,
        camY+(2.8*orbit+.41)*(1-reach)+(1.77+.24*(1-Math.abs(fx)))*reach,-.52+reach*1.68);
      p.rotation.z=t*.61+i;
      p.scale.setScalar(.001+(ease(12+i*.48,13.3+i*.5,t)+bonus)*(.9+.12*orbit));
    });
  };
}

function railway(scene) {
  const wood=canvasMap(256,48,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    ['#ffda95','#af6235','#763a22','#431f12'].forEach((v,i)=>g.addColorStop(i/3,v));
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<65;i++){
      c.fillStyle='rgba(65,24,1,.12)';c.fillRect((i*101)%w,(i*79)%h,i%58+13,.6);
    }
  });
  const track=group(scene,0,.79,-.15);
  const ties=new T.InstancedMesh(new T.BoxGeometry(.36,.16,1.44),flat({map:wood}),45);
  for(let i=0;i<45;i++)ties.setMatrixAt(i,new T.Matrix4().makeTranslation((i-22)*.69,-.19,0));
  track.add(ties);
  mesh(track,new T.BoxGeometry(36,.13,.26),flat({map:wood}),0,-.052,.35);
  return ties;
}

export function stage(canvas,atlas,land,pictures) {
  const maps=toys(atlas), dot=softSpot(), scene=new T.Scene();
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:false});
  const camera=new T.PerspectiveCamera(2*Math.atan(4.5/17)*180/PI,16/9,.1,90);
  scene.add(camera);
  scene.background=new T.Color(0x09273a);
  scene.add(new T.HemisphereLight(0xfff9ea,0xe8a479,1.83));
  place(scene,new T.DirectionalLight(0xffebcd,2.32),-6,9,7);
  place(scene,new T.DirectionalLight(0xffdda5,1.78),6,5,-6);
  // Extended sky fades to a continuous deep blue as we climb above the ridge.
  const background=canvasMap(land.width,land.height*2,(c,w,h)=>{
    c.drawImage(land,0,h/2);
    const g=c.createLinearGradient(0,0,0,h*.596);
    g.addColorStop(0,'#032143');g.addColorStop(.85,'#01283e');g.addColorStop(1,'rgba(1,40,62,0)');
    c.fillStyle=g;c.fillRect(0,0,w,h*.596);
  });
  const valley=toy(scene,background,48,0,18,-22);
  const tie=railway(scene);
  const convoy=train(scene,maps,pictures,dot);

  const lights=skyLights(scene,dot);
  const moon=group(scene);
  halo(moon,dot,0xffbf52,6.8,6.8,0,0,0,.46);
  const crescent=toy(moon,maps.moon,2.35,0,0,.03);
  const balloon=toy(scene,maps.balloon,2.48);
  const forest=[];
  for(const [i,z] of [-4.2,-1.78,3.5].entries()){
    const front=i===2;
    for(let n=0;n<(front?4:10);n++){
      const root=group(scene);
      const h=front?2.16+n*.35:1.6+(n*71%8)*.41;
      const y=front?-1.52:1.44-i*.49;
      halo(root,dot,0x542c14,h*1.18,h*.25,0,y,z-.01,.7);
      const pine=toy(root,maps.tree,h,0,y+h*.46,z);
      pine.material.color.setHex(front?0x85786c:i===0?0xcad9d3:0xffffff);
      forest.push({root,idx:n,layer:i});
    }
  }
  const clouds=Array.from({length:19},(_,i)=>toy(scene,maps.cloud,1.01+(i%4)*.5));
  const title=toy(camera,typeLine('伴熊奇旅',true),1.31,0,2.95,-17);
  const verse=toy(camera,typeLine('小熊，带我去摘星星',false),1.06);
  const ending=toy(camera,typeLine('',false),1.19,0,3,-17);
  function dedicate(name) {
    ending.material.map.dispose();
    ending.material.map=typeLine(name?'晚安，'+name:'晚安，我的小星星',false);
  }
  const hits=[
    [convoy.bear,'bear'],[convoy.silk,'balloon'],[convoy.lens,'photo'],[convoy.engine,'train'],
    [balloon,'balloon'],[crescent,'moon'],
  ];
  const ray=new T.Raycaster();
  function hit(x,y){
    ray.setFromCamera({x,y},camera);
    for(const [node,id] of hits) {
      if(!node.visible || !node.parent.visible)continue;
      if(ray.intersectObject(node,true).length)return id;
    }
    return '';
  }
  function draw(t,fx={}) {
    const lift=arc(7,11.95,15.38,20.8,t);
    const travel=t*2.2+2*sin(t*.67);
    const near=arc(2.2,6.6,7.3,11.8,t);
    const pan=arc(7.9,11.3,15,19.4,t);
    const last=arc(15.4,18.9,19.1,22.7,t);
    const sway=sin(t*1.39)*.43*lift;
    const bob=sin(2.11*t)*.154*lift;
    const height=lift*14+bob;
    const skyY=4.5+height;
    camera.position.set(-near*.96+pan*.36+last*.88+cos(t*.63)*.16,
      skyY-.62*near+1.75*lift-.34*last,17-5.54*near-4.52*last+2.8*lift-.65*sin(t*.57));
    camera.rotation.z=.016*lift*sin(t*1.41);
    // Far hills drift slowly. The lamp-lit ridge and the railway remain on separate planes.
    valley.position.set(2.25-travel*.078,18+height*.265,-22);
    valley.material.color.setRGB(1-lift*.21,1-lift*.17,1-lift*.1);
    tie.position.x=-travel%.69;
    for(const {root,idx,layer} of forest) {
      const spacing=[3.68,4.53,7.94][layer], period=spacing*(layer===2?4:10);
      root.position.x=((idx*spacing+9.5+period*4-travel*[.46,.79,1.5][layer])%period)-period/2;
    }
    const flip=[4.08,9.15,14.1,18.93].reduce((n,start)=>n+ease(start,start+1.24,t),0);
    const angle=flip*PI+.18*(fx.photo||0);
    convoy.update(t,travel,height,-2.14*pan+sway,arc(5.9,8.1,20.21,21.94,t),
      angle,Math.floor(flip)%4,fx.bear||0,fx.train||0);
    moon.position.set(6.63-pan*1.04-.014*travel,7.94+height+1.16*lift+.23*sin(t),-4.2);
    moon.rotation.z=.125*sin(t*.65)+.6*(fx.moon||0);
    moon.scale.setScalar(1+.47*lift+.15*(fx.moon||0));
    balloon.position.set(-6.72+.49*sin(t*.71)-.8*lift,6.6+.72*sin(t*.78)+height*.62+1.1*(fx.balloon||0),-3.4);
    balloon.material.opacity=1-.62*lift;
    balloon.rotation.z=.081*sin(t*1.5);
    clouds.forEach((p,i)=>{
      const foreground=i%3===0;
      const x=((i*8.3+96-travel*(foreground?1.1:.45))%32)-16;
      p.position.set(x,8.2+i*1.39+.2*sin(t+i),foreground?3.6:-5.1);
      p.material.opacity=(foreground?.94:.77)*clamp((p.position.y-8)/2.5)
        *clamp((Math.abs(x-4.2)+Math.abs(p.position.y-camera.position.y)-1.45)/2)
        *(foreground?clamp((Math.abs(x+pan*2)-2.32)/2.6):1);
    });
    lights(t,skyY,travel,fx.spark||0);
    title.material.opacity=1-ease(2.15,3.82,t);
    verse.position.set(3.44,-.34,-17);
    verse.material.opacity=arc(10.75,12.1,14.9,16.15,t);
    ending.material.opacity=ease(20.9,22.86,t);
    renderer.render(scene,camera);
  }
  function resize(w,h){renderer.setSize(w,h,false);}
  return {draw,resize,hit,dedicate};
}
