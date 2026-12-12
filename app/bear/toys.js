// Miniature theatre. World units at the front of the train fill a 16 × 9 gate.
import * as T from 'three';

export function place(parent, object, x=0, y=0, z=0) {
  parent.add(object);
  object.position.set(x,y,z);
  return object;
}
export const group = (parent,...xyz) => place(parent,new T.Group(),...xyz);
export const mesh = (parent,geo,mat,...xyz) => place(parent,new T.Mesh(geo,mat),...xyz);
export const flat = opts => new T.MeshBasicMaterial(opts);
const brass = new T.MeshStandardMaterial({ color:0xf2ba6a, metalness:0.52, roughness:0.32 });
const cocoa = new T.MeshStandardMaterial({ color:0x70351d });
const jade = new T.MeshStandardMaterial({ color:0x12504f });
const red = new T.MeshStandardMaterial({color:0xa33119});
const unit = new T.PlaneGeometry();
const TAU = Math.PI*2;

export function canvasMap(width,height,paint) {
  const c = document.createElement('canvas');
  c.width=width; c.height=height;
  paint(c.getContext('2d'),width,height);
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

// Each subimage keeps its own alpha and mip chain. Neighbouring cells never bleed.
export function toys(atlas) {
  const parts = {
    bear:[45,6,427,499], engine:[512,83,510,381], balloon:[1110,5,324,495],
    canopy:[1110,5,324,305], tree:[68,520,387,486], cloud:[497,582,527,330],
    moon:[1074,524,427,470],
    wheel:[552,326,126,126], smallWheel:[694,339,109,109],
  };
  return Object.fromEntries(Object.entries(parts).map(([key,[x,y,w,h]])=>[
    key,canvasMap(w,h,c=>c.drawImage(atlas,x,y,w,h,0,0,w,h))
  ]));
}
export function toy(parent,map,height,...xyz) {
  const plane=mesh(parent,unit,flat({map,transparent:true,depthWrite:false}),...xyz);
  plane.scale.set(height*map.image.width/map.image.height,height,1);
  return plane;
}
export function softSpot() {
  return canvasMap(160,160,c=>{
    const g=c.createRadialGradient(80,80,0,80,80,80);
    for (const [p,a] of [[0,1],[.12,.8],[.36,.4],[.7,.1],[1,0]]) g.addColorStop(p,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,160,160);
  });
}
export function halo(parent,map,color,w,h,x,y,z,opacity=1) {
  const m=toy(parent,map,h,x,y,z);
  m.scale.x=w;
  m.material.color.setHex(color);
  m.material.opacity=opacity;
  return m;
}
function box(parent,w,h,d,mat,...xyz) {
  return mesh(parent,new T.BoxGeometry(w,h,d),mat,...xyz);
}
function drum(parent,r,d,mat,...xyz) {
  const o=mesh(parent,new T.CylinderGeometry(r,r,d,96),mat,...xyz);
  o.rotation.x=Math.PI/2;
  return o;
}
function trim(parent,r,d,material,z) {
  return mesh(parent,new T.TorusGeometry(r,d,12,128),material,0,0,z);
}
function studs(parent,r,count,size,z,material) {
  const inst=new T.InstancedMesh(new T.SphereGeometry(size,8,6),material,count);
  const m=new T.Matrix4();
  for(let i=0;i<count;i++) {
    const a=TAU*i/count;
    m.makeTranslation(Math.sin(a)*r,Math.cos(a)*r,z);
    inst.setMatrixAt(i,m);
  }
  parent.add(inst);
}
function makeLocket(parent,pictures) {
  const pivot=group(parent);
  const medallion=group(pivot);
  drum(medallion,1.84,.21,cocoa);
  trim(pivot,2.09,.069,brass,.145);
  trim(pivot,1.985,.106,jade,.14);
  studs(pivot,1.99,72,.026,.246,brass);
  const faces=[0,1].map(side=>{
    const surface=group(medallion);
    surface.rotation.y=side*Math.PI;
    trim(surface,1.848,.039,brass,.105);
    return mesh(surface,new T.CircleGeometry(1.84,128),flat({map:pictures[side]}),0,0,.109);
  });
  function turn(angle,index) {
    medallion.rotation.y=angle;
    // Refill only the hidden side, well before it rotates into view.
    const next=(index+1)%pictures.length;
    faces[index%2].material.map=pictures[index];
    faces[next%2].material.map=pictures[next];
  }
  return {pivot,turn};
}

function wheel(parent,x,maps) {
  const hub=group(parent,x,1.23,.14);
  drum(hub,.427,.27,cocoa);
  drum(hub,.367,.29,red);
  trim(hub,.36,.03,brass,.15);
  drum(hub,.122,.39,brass);
  mesh(hub,new T.CircleGeometry(.39,56),flat({map:maps.wheel}),0,0,.199);
  return hub;
}

export function train(scene,maps,pictures,dot) {
  const base=group(scene);
  const bearCar=group(base,-3.88,0,0);
  const wheels=[];
  for(const [parent,w] of [[base,4.52],[bearCar,3.13]]) {
    box(parent,w,.23,.63,jade,0,1.66,0);
    box(parent,w+.025,.067,.65,brass,0,1.786,0);
    box(parent,w-.17,.17,.39,cocoa,0,1.47,0);
    for (const i of [-1,1]) wheels.push(wheel(parent,i*(w/2-.61),maps));
  }
  const bear=group(bearCar,0,1.81,.25);
  const teddy=toy(bear,maps.bear,3.35,0,1.65,0);
  box(base,.6,.086,.1,brass,2.34,1.51,.06);
  const engine=group(base,4.47,.76,.19);
  const k=4.35/510;
  toy(engine,maps.engine,381*k,0,381*k/2,0);
  for(const [x,y,r] of [[614.5,389,63],[748,393,54.5],[875,393,54.5]]) {
    const roller=mesh(engine,new T.CircleGeometry(k*r,56),
      flat({map:r===63?maps.wheel:maps.smallWheel}),(x-767)*k,(464-y)*k,.016);
    roller.userData.radius=k*r;
    wheels.push(roller);
  }
  const lamp=halo(engine,dot,0xffdd83,2.5,2.5,1.8,1.77,.04);
  lamp.material.blending=T.AdditiveBlending;
  const steam=Array.from({length:7},()=>toy(engine,maps.cloud,.45));
  const carriage=makeLocket(base,pictures);
  const balloon=group(carriage.pivot);
  // Suspension ropes meet the two metal eyes, keeping the portrait unobscured.
  for(const sign of [-1,1]) {
    const cord=mesh(balloon,new T.CylinderGeometry(.025,.03,2.74,8),brass,sign*1.16,3.035,-.03);
    cord.rotation.z=sign*.061;
    trim(group(balloon,sign*1.24,1.76,0),.136,.041,brass,0);
  }
  const silk=toy(balloon,maps.canopy,3.76,0,5.025,.04);
  const shadow=halo(base,dot,0x532609,17.6,1.3,.3,.76,-.08,.76);
  const underBear=halo(bearCar,dot,0x422010,3.75,.41,0,1.83,.32,.69);
  function update(t,travel,lift,swing,unfurl,angle,index,bounce,whistle) {
    const bump=Math.sin(travel*2.7);
    wheels.forEach(w=>w.rotation.z=-travel/(w.userData.radius||.425));
    bear.rotation.z=.035*Math.sin(t*2.7)+.024*bump+.18*bounce;
    bear.position.y=1.81+Math.abs(bump)*.037+bounce*.58;
    underBear.material.opacity=.69-.5*bounce;
    engine.rotation.z=.009*bump;
    lamp.material.opacity=.56+.07*Math.cos(t*6)+.32*whistle;
    steam.forEach((p,i)=>{
      const age=(t*.56+i/7)%1;
      const s=.15+age*.76+.22*whistle;
      p.scale.set(s*1.38,s,1);
      p.position.set(1.23-age**1.6*2,3.1+1.93*age+.1*Math.sin(i+4*age),-.03);
      p.material.opacity=(1-age)**1.5*.84;
    });
    shadow.material.opacity=.72+.05*bump;
    carriage.pivot.position.set(swing,3.97+lift+.018*bump,.06);
    carriage.pivot.rotation.z=.062*Math.sin(t*1.85)*Math.min(lift,1);
    carriage.turn(angle,index);
    balloon.visible=unfurl>0;
    balloon.scale.setScalar(Math.max(unfurl,.001));
    balloon.position.y=2.08*(1-unfurl);
  }
  return {update,bear:teddy,lens:carriage.pivot,engine,silk};
}
