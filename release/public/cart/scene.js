import * as T from '../office/three.js';
const C=CartRace,{clamp,mix,mod,WIDTH,SHORT}=C;
const V=T.Vector3,PI=Math.PI,TAU=PI*2,rad=PI/180;
const ink=0x21344b,metal=0x48596a,bright=0xfff4ca,gold=0xffba25,red=0xeb3726,cyan=0x23f7ff;
const themes=[
 {sky:0x1678e4,horizon:0xfff0c9,fog:0xffd9a9,sun:0xffedca,amb:0xfff2ef,ground:0xffbf8b,
  rock:[0xaf4932,0xc45b36,0xdf7341,0xe5864f,0xffae64],timber:0xa65429,plank:0xc07b47,trim:0xffb329},
 {sky:0x1a1654,horizon:0x64ddec,fog:0x79b6e5,sun:0xb8f9ff,amb:0xc6cdff,ground:0x9376c8,
  rock:[0x27234c,0x3b3564,0x564b8c,0x635ea2,0x5572ab],timber:0x403d61,plank:0x81709e,trim:0x6fffee},
 {sky:0x361d46,horizon:0xffb556,fog:0xff9964,sun:0xffdf98,amb:0xffefe3,ground:0xff793d,
  rock:[0x352032,0x532633,0x642f3a,0x783e3b,0x954138],timber:0x562c32,plank:0x9b5949,trim:0xffaa14}
];
const lit=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const flat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
const matte=new T.MeshPhongMaterial({vertexColors:true,shininess:24,specular:0x342829});
const geometry=new Map(),colorCache=new Map();
function shape(k,fn){
 if(!geometry.has(k)){const mesh=fn();geometry.set(k,mesh.index?mesh.toNonIndexed():mesh)}
 return geometry.get(k);
}
function tint(col){
 if(col.isColor)return col;
 if(!colorCache.has(col))colorCache.set(col,new T.Color(col));
 return colorCache.get(col);
}
const origin=new V(),scale=new V(),rot=new T.Quaternion(),mat=new T.Matrix4(),normal=new T.Matrix3(),euler=new T.Euler();
const vec=new V(),norm=new V(),na=new V(),nb=new V();
// A small number of static batches per stretch of road. Rigid parts that
// move independently (wheels, body, pilot, rockets) get their own mesh.
class Batch{
 constructor(){
  this.v=[];this.n=[];this.c=[];this.base=new T.Matrix4();
 }
 at(p,dy=0,turn=0,pitch=true){
  rot.setFromEuler(euler.set(pitch?Math.atan(p.slope||0):0,yaw(p)+turn,0,'YXZ'));
  this.base.makeRotationFromQuaternion(rot).setPosition(p.x,p.y+dy,p.z);return this;
 }
 clear(){this.base.identity();return this}
 put(g,col,x,y,z,w,h,d,rx,ry,rz){
  const cc=tint(col),p=g.attributes.position,n=g.attributes.normal;
  mat.compose(origin.set(x,y,z),rot.setFromEuler(euler.set(rx||0,ry||0,rz||0,'YXZ')),scale.set(w,h,d));
  mat.premultiply(this.base);normal.getNormalMatrix(mat);
  for(let i=0;i<p.count;i++){
   vec.fromBufferAttribute(p,i).applyMatrix4(mat);
   norm.fromBufferAttribute(n,i).applyNormalMatrix(normal);
   this.v.push(vec.x,vec.y,vec.z);this.n.push(norm.x,norm.y,norm.z);this.c.push(cc.r,cc.g,cc.b);
  }
 }
 box(col,x,y,z,w,h,d,rx,ry,rz){
  this.put(shape('b',()=>new T.BoxGeometry()),col,x,y,z,w,h,d,rx,ry,rz);
 }
 orb(col,x,y,z,w,h=w,d=w,rx=0,ry=0,rz=0,n=10){
  this.put(shape('o'+n,()=>new T.SphereGeometry(1,n,Math.round(n*.7))),col,x,y,z,w,h,d,rx,ry,rz);
 }
 rock(col,x,y,z,w,h=w,d=w,rx=0,ry=0,rz=0){
  this.put(shape('r',()=>new T.DodecahedronGeometry(1)),col,x,y,z,w,h,d,rx,ry,rz);
 }
 tube(col,x,y,z,r,h,k=1,rx=0,rz=0,n=10,ry=0){
  this.put(shape('t'+[k,n],()=>new T.CylinderGeometry(k,1,1,n)),col,x,y,z,r,h,r,rx,ry,rz);
 }
 quad(col,a,b,c,d){
  const cc=tint(col);na.subVectors(b,a);nb.subVectors(d,a);na.cross(nb).normalize();
  for(const p of [a,b,c,a,c,d]){
   this.v.push(p.x,p.y,p.z);this.n.push(na.x,na.y,na.z);this.c.push(cc.r,cc.g,cc.b);
  }
 }
 mesh(material=lit){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.v,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
  g.computeBoundingSphere();return new T.Mesh(g,material);
 }
}
function yaw(p){return Math.atan2(-p.tx,-p.tz)}
function place(o,p,height=0){
 o.position.set(p.x,p.y+height,p.z);o.rotation.set(Math.atan(p.slope||0),yaw(p),0,'YXZ');
 return o;
}
function model(build,material){const m=new Batch();build(m);return m.mesh(material)}
function tex(w,h,draw){
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;
 draw(cv.getContext('2d'),w,h);
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;return t;
}
function plaque(w,h,map){
 return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
}
function sign(text,back,fore='#fff4c5'){
 return tex(512,128,(c,w,h)=>{
  c.fillStyle=back;c.beginPath();c.roundRect(2,2,w-4,h-4,18);c.fill();
  c.strokeStyle=fore;c.lineWidth=6;c.stroke();
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=fore;c.font='italic 1000 80px Microsoft YaHei, sans-serif';
  c.fillText(text,w*.49,h*.53,w*.9);
 });
}
function sky(scene,theme,rand,id){
 const sphere=new T.SphereGeometry(320,36,22);
 const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,
  uniforms:{top:{value:tint(theme.sky)},low:{value:tint(theme.horizon)}},
  vertexShader:'varying vec3 v; void main(){v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 v; uniform vec3 top; uniform vec3 low;
  void main(){
   vec3 dir=normalize(v);
   vec3 c=mix(low,top,smoothstep(-.08,.37,dir.y));
   float sun=max(dot(dir,normalize(vec3(.52,.32,-.78))),0.);
   c+=vec3(1.,.85,.5)*(pow(sun,32.)*.32+smoothstep(.9965,.997,sun));
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
  }`});
 const dome=new T.Mesh(sphere,m);
 dome.renderOrder=-5;dome.frustumCulled=false;scene.add(dome);
 const clouds=new Batch();
 for(let i=0;i<(id===1?165:32);i++){
  const a=rand()*TAU,y=id===1?24+rand()*125:18+rand()*56;
  const x=Math.cos(a)*180,z=Math.sin(a)*180;
  if(id===1){clouds.rock(0xfeffef,x,y,z,.16+rand()*.35);continue}
  for(let j=-1;j<3;j++){
   clouds.rock(id===2?0xdb7366:0xfff7e4,x+j*9,y+rand()*2,z,9+rand()*12,4+rand()*6,11+rand()*11);
  }
 }
 const billows=clouds.mesh(new T.MeshBasicMaterial({vertexColors:true,fog:false,transparent:true,opacity:id===1?.87:.64,depthWrite:false}));
 billows.renderOrder=-4;dome.add(billows);
 return dome;
}

function tracks(scene,tr,t,rnd){
 const id=tr.id,rails=[-5.2,-3.65,-.78,.78,3.65,5.2];
 const planks=[.81,.85,.91,.95,1,.98,1.05,1.11,1.17].map(b=>tint(t.plank).clone().multiplyScalar(b));
 const pos=(p,x,y)=>new V(p.x-p.tz*x,p.y+y,p.z+p.tx*x);
 function stretch(start,end,route,w){
  const alt=route>=0,gate=tr.gates[route],steps=Math.ceil((end-start)/1.32),unit=(end-start)/steps;
  const rc=alt?[-.86,.86]:rails;
  const metalColor=id===1?0xcbdfff:0xffe0ad;
  let b=new Batch(),glow=new Batch(),p=tr.frame(start,route);
  for(let i=0;i<steps;i++){
   const s=start+i*unit,next=tr.frame(s+unit,route),m=tr.frame(s+unit/2,route);
   const tile=(col,x1,x2,h=0,slope=0,mesh=b)=>mesh.quad(col,pos(p,x1,h),pos(p,x2,h+slope),pos(next,x2,h+slope),pos(next,x1,h));
   const plank=alt?tint(0x288e99):planks[Math.floor(rnd()*planks.length)];
   tile(plank,-w,w);
   for(const d of [-1,1]){
    tile(plank.clone().multiplyScalar(.77),d*(w-1.45),d*(w-.58),.011);
    tile(plank.clone().multiplyScalar(.54),d*(w-.91),d*w,.017);
   }
   b.at(p);
   b.box(alt?0x155466:id===1?0x423560:0x6c3828,0,.006,0,w*2,.015,.037);
   if(i%3===0){
    for(let j=0;j<(alt?1:3);j++){
     const x=(rnd()-.5)*(w*2-3);
     b.box(alt?0x286971:planks[j*2],x,.018,.35,.65+rnd()*1.45,.009,.035);
     b.box(alt?0x195869:0x8e513a,x+.17,.017,.51,.74,.008,.024);
    }
   }
   for(const x of rc){
    tile(id===1?0x3f475e:0x71432c,x-.18,x+.18,.024);
    tile(0x41485a,x-.112,x+.112,.057);
    tile(alt?0x87ffff:metalColor,x-.04,x+.052,.061);
   }
   const mainGate=alt?null:tr.gates.find(g=>s>g.start-2&&s<g.end+2);
   const dist=alt?Math.min(s-start,end-s):mainGate?Math.min(s-mainGate.start,mainGate.end-s):99;
   for(const side of [-1,1]){
    const inner=alt?side===-gate.side:side===mainGate?.side;
    const gap=inner&&dist<22;
    const x=side*(w-.36);
    if(!gap){
     tile(i%6<3?alt?cyan:t.trim:ink,x-.32,x+.32,.047);
     tile(ink,side*w,side*w,.02,-.88);
     tile(alt?0x167b94:metal,x-.135,x+.135,.83);
     tile(alt?0x184357:t.timber,x-side*.13,x-side*.13,.82,-.32);
     tile(alt?cyan:t.trim,x-side*.136,x-side*.136,.75,-.095,glow);
     if(i%3===0){
      b.box(ink,x,.21,0,.45,1.62,.45);
      b.box(0x80645a,x-side*.8,.061,0,.1,.031,.1);
      b.box(0x553e36,x-side*.8,.063,.29,.1,.031,.1);
      b.box(alt?0x9affff:t.trim,x,1.04,0,.48,.15,.48);
      if(i%9===0)glow.at(p).box(alt?cyan:bright,x,1.17,0,.37,.16,.37);
     }
    }
   }
   if(i%8===0&&(!alt||dist>17)){
    b.at(m,0,0,false);
    b.box(t.timber,0,-.81,0,w*2+.92,1.08,.95);
    for(const side of [-1,1]){
     b.box(t.timber,side*w*.77,-17,0,.89,33,.91,0,0,side*.035);
     b.box(ink,side*w*.77,-1.44,0,1,1.28,1.07);
     b.box(t.timber,side*w*.38,-5.4,0,.61,11.8,.62,0,0,side*.78);
    }
   }
   // Turn arrows are outside the barrier, never across the drivable deck.
   if(!alt&&Math.abs(m.k)>.011&&i%9===0&&dist>27){
    const side=Math.sign(m.k),x=-side*(w+1.26),turn=side*.43;
    b.at(m,0,turn,false);glow.at(m,0,turn,false);
    const u=x/Math.cos(turn);
    b.box(ink,u,1.9,0,2.85,1.75,.21);
    for(const j of [-1,1])for(const k of [-1,1]){
     glow.box(t.trim,u+j*.6,1.91+k*.29,.12,.31,.86,.08,0,0,side*k*.82);
    }
   }
   p=next;
   if(i%54===53||i===steps-1){
    scene.add(b.mesh());if(glow.v.length)scene.add(glow.mesh(flat));
    b=new Batch();glow=new Batch();
   }
  }
 }
 stretch(0,tr.L,-1,WIDTH);
 for(const g of tr.gates){
  stretch(g.start,g.end,g.id,SHORT);
  const pg=tr.world(g.start,g.shift);
  const b=new Batch().at(pg,0,0,false);
  for(const d of [-1,1]){
   b.box(ink,d*3.42,3.23,0,.4,6.46,.48);
   b.box(cyan,d*3.42,3.23,.26,.2,6.46,.1);
  }
  b.box(ink,0,6.39,0,7.25,.48,.54);
  // Put the sign on the approach side of the crossbar, with vertical clearance
  // for a cart coming off a jump. The upright face stays legible on steep hills.
  const panel=plaque(6.32,1.58,sign('捷 径','#05374c','#66fff6'));
  panel.position.set(pg.x-pg.tx*.43,pg.y+6.38,pg.z-pg.tz*.43);
  panel.rotation.y=yaw(pg);
  scene.add(b.mesh(),panel);
  const gl=new Batch();
  for(let j=0;j<4;j++){
   const p=tr.world(g.start-5-j*4,g.shift*(1-j*.07));
   gl.at(p,0,g.side*-.13);
   for(const side of [-1,1])gl.box(cyan,side*.87,.093,0,2.12,.06,.63,0,-side*.46);
  }
  scene.add(gl.mesh(flat));
 }
 const arch=new Batch().at(tr.world(0),0,0,false);
 for(const side of [-1,1]){
  arch.box(ink,side*7.3,3.8,0,.92,8.6,1.3);
  for(let i=0;i<6;i++)arch.box(i%2?gold:ink,side*7.29,i+.8,.69,.97,1,.17);
  arch.box(t.timber,side*5.8,6,0,.58,4.2,.7,0,0,side*.96);
 }
 arch.box(ink,0,7.62,0,16.3,2.1,1.3);
 for(let i=0;i<30;i++)for(let j=0;j<3;j++){
  if((i+j)%2)arch.box(bright,(i-14.5)*.52,7.62+(j-1)*.52,.67,.52,.52,.12);
  arch.box((i+j)%2?ink:bright,(i-14.5)*.5,.075,.5*j-.5,.51,.05,.52);
 }
 scene.add(arch.mesh(),place(plaque(7.9,1.975,sign('疯狂矿车','#0b2940','#ffd559')),tr.world(-.91),7.65));
 for(const a of tr.props){
  if(a.type!=='pad'&&a.type!=='ramp')continue;
  const ramp=a.type==='ramp',b=new Batch(),gl=new Batch();
  const p=tr.world(a.s-(ramp?2.12:0),a.x,a.route);
  p.slope+=ramp?.21:0;
  b.at(p,ramp?.54:.098);gl.at(p,ramp?.54:.098);
  b.box(ramp?0x127794:0xf4611c,0,0,0,3.72,.08,4.8);
  for(const d of [-1,1]){
   gl.box(ramp?cyan:gold,d*1.76,.05,0,.16,.05,4.84);
   for(let i=-1;i<=1;i++)gl.box(ramp?0x8fffff:0xfff494,d*.64,.074,i*1.37,1.67,.08,.53,0,-d*.51);
  }
  scene.add(b.mesh(),gl.mesh(flat));
 }
}

function landscape(scene,tr,t,rnd){
 const id=tr.id,points=[];
 for(let s=0;s<tr.L;s+=5)points.push(tr.frame(s));
 for(const g of tr.gates)for(let s=g.start;s<g.end;s+=5)points.push(tr.frame(s,g.id));
 function range(x,z,r){
  const d=(r+10.2)**2;
  return points.every(a=>(a.x-x)**2+(a.z-z)**2>d);
 }
 const floor=new T.Mesh(new T.PlaneGeometry(1450,1450),new T.MeshBasicMaterial({color:[0x59c9cd,0x123e78,0xff6e1c][id]}));
 floor.rotation.x=-PI/2;floor.position.y=-25;scene.add(floor);
 const tallest=[38,52,31][id],mesa=new Batch(),shine=new Batch();
 for(let i=0;i<170;i++){
  const angle=(i%50)*TAU/50,far=242+rnd()*54;
  const x=i<50?Math.sin(angle)*far:(rnd()-.5)*485;
  const z=i<50?Math.cos(angle)*far:(rnd()-.5)*485;
  const r=i<50?22+rnd()*32:6+rnd()*21;
  if(!range(x,z,r*1.2))continue;
  let y=-26,scale=.95+rnd()*.19;
  const top=11+rnd()*tallest-(i<50?-5:14);
  for(let j=0;j<5;j++){
   const height=(top+26)*[.38,.29,.09,.18,.06][j];
   const k=[.84,.96,1.05,.9,1.04][j];
   mesa.tube(t.rock[j],x,y+height*.5-.06,z,r*scale,height+.24,k,0,0,8,angle);
   y+=height;scale*=k;
  }
  if(id===2){
   mesa.tube(0x4b3440,x,y+4,z,3.2,9,.8,0,0,9);
   shine.tube(0xff8f27,x,y+8.5,z,2.71,.6,1);
  }else if(id===1||rnd()<.7){
   for(const d of [-1,0,1]){
    const h=2+rnd()*8;
    mesa.rock(id===1?0x72daff:t.rock[3],x+d*r*.41,y+.25,z,2+r*.12,h,2+r*.13,.18,.4,.25*d);
   }
  }
 }
 scene.add(mesa.mesh());if(shine.v.length)scene.add(shine.mesh(flat));
 for(let i=0;i<Math.floor(tr.L/75);i++){
  const b=new Batch(),gl=new Batch();
  for(let j=0;j<8;j++){
   const s=i*75+j*9.2,side=(j+i)%2?1:-1,dist=14+rnd()*15,p=tr.world(s,side*dist);
   if(!range(p.x,p.z,4.4)||rnd()<.12)continue;
   const h=-6+rnd()*13;
   b.at(p,h,0,false);gl.at(p,h,0,false);
   const tall=p.y+h+25;
   b.tube(t.rock[1],0,-tall*.5,0,7.1,tall,.67,0,0,8);
   b.tube(t.rock[3],0,-.92,0,5,2,1.02,0,0,8);
   b.tube(t.rock[4],0,.19,0,5.21,.39,.95,0,0,8);
   if(id===0&&rnd()<.7){
    const green=0x298c71;
    b.tube(green,0,2.9,0,.57,5.4,.92);
    b.orb(0x4ba37b,0,5.44,0,.52,.6,.52);
    for(let d of [-1,1]){
     b.box(green,d*.78,2.75+d*.48,0,1.56,.66,.74);
     b.tube(0x399d7f,d*1.34,3.57+d*.48,0,.41,2,1);
     b.orb(0x6fbc76,d*1.34,4.49+d*.48,0,.41);
    }
    b.rock(0xe64c27,0,6.04,0,.41,.34,.36);
   }else if(id===1){
    for(let n=-1;n<=1;n++){
     const h=4+rnd()*9;
     b.tube(n?0x6885ec:0x38c2db,n*1.89,h*.3,0,1.5,h*.76,.81,0,-n*.23,6);
     gl.tube(n?0xa288ff:cyan,n*(1.89+h*.12),h*.74,0,1.24,h*.27,0,0,-n*.23,6);
    }
   }else if(id===2){
    const size=7+rnd()*12;
    b.tube(0x412839,0,size*.5,0,2.23,size,.8,0,0,12);
    for(let y=0;y<4;y++){
     b.tube(0x322634,0,size-y*3,0,2.39,1,.94);
     gl.tube(0xff621e,0,size-y*3+.55,0,2.3,.34,.94);
    }
    gl.tube(gold,0,size+.55,0,1.87,.85);
   }else{
    for(let d of [-1,1]){
     b.box(0x663834,d*2.4,5.03,0,.65,10.2,.71);
     b.box(t.timber,0,5.03,d*.18,.45,10.8,.62,0,0,.46*d);
    }
    b.box(0x67382e,0,10.3,0,7.7,.68,3.2);
    b.box(0xf28d38,0,11,0,5.7,.96,2.7);
    gl.box(gold,0,11.7,0,4.31,.37,.65);
   }
   b.rock(t.rock[2],-2.4,.58,2.1,1.56,1,1.6);
  }
  if(b.v.length)scene.add(b.mesh());
  if(gl.v.length)scene.add(gl.mesh(flat));
 }
 for(let i=0;i<(id===0?2:4);i++){
  const base=tr.L*[.32,.74,.1,.47][i],b=new Batch(),gl=new Batch();
  for(let j=0;j<(id===0?3:7);j++){
   const s=base+j*7.7;
   if(tr.gates.some(g=>s>g.start-20&&s<g.end+20)||tr.props.some(a=>a.type==='ramp'&&a.s<=s&&a.s>s-46))continue;
   const p=tr.frame(s);
   b.at(p,0,0,false);gl.at(p,0,0,false);
   for(const d of [-1,1]){
    b.box(t.timber,d*7.86,4.72,0,.8,10,.79);
    b.box(ink,d*7.84,2.1,0,.95,.6,.98);
    b.box(t.timber,d*6.65,7.53,0,.74,4.14,.66,0,0,d*.87);
    gl.box(id===1?cyan:gold,d*7.44,4.6,0,.43,1.55,.48);
   }
   b.box(t.timber,0,9.13,0,17.6,1,.9);
   b.box(ink,0,8.36,0,4.15,.82,.96);
   gl.box(id===1?cyan:gold,0,8.37,.5,3.81,.39,.17);
  }
  if(b.v.length)scene.add(b.mesh(),gl.mesh(flat));
 }
}

function cart(id){
 const col=tint(C.colors[id]),shade=col.clone().multiplyScalar(.52);
 const trim=id===0?gold:col.clone().lerp(tint(bright),.22),fur=[0x945038,0x73717a,0xbc7553,0x583a36,0x7d4a39,0x74636a,0x994f38,0xaf7142][id];
 const scarf=[0x00bfc0,0xffcf2c,0x7ecfff,0xff701b,0x38598c,0xe84241,0x9ae54d,0xff624c][id];
 const root=new T.Group(),rig=new T.Group(),body=new T.Group(),wheels=[],jets=[];
 root.add(rig);rig.add(body);
 const hull=model(b=>{
  // Undercarriage and riveted hopper.
  b.box(ink,0,.46,0,1.74,.28,2.36);
  b.box(shade,0,.72,0,1.79,.42,2.17);
  b.box(col,0,1.06,0,2.07,.66,2.33);
  b.box(trim,0,1.39,0,2.2,.17,2.42);
  b.box(ink,0,1.48,0,1.78,.035,1.93);
  for(const d of [-1,1]){
   b.box(ink,0,.57,1.18*d,2.16,.21,.16);
   b.box(metal,0,.65,1.24*d,1.96,.075,.1);
   b.box(shade,d*1.035,1.01,0,.055,.078,2.16);
   b.box(ink,d*.94,1.09,1.14,.19,.78,.22,.13);
   b.box(metal,d*.94,1.46,1.15,.32,.14,.29);
   for(const x of [-1,1]){
    b.orb(0x95a5a9,d*.94,1.1+x*.23,1.265,.054,.054,.022);
    b.box(ink,d*1.03,1.07,x*.88,.12,.7,.14,0,0,-d*.14);
    b.box(metal,d*1.08,1.42,x*.88,.22,.19,.21);
   }
   // Twin exhausts.
   b.tube(ink,d*.743,.69,1.26,.31,.51,1.12,PI/2);
   b.tube(0xb89365,d*.743,.69,1.48,.33,.09,1,PI/2);
   b.tube(ink,d*.743,.69,1.55,.265,.09,1,PI/2);
   b.tube(0x0084bd,d*.743,.69,1.6,.17,.03,1,PI/2);
   b.box(ink,d*.61,1.2,1.21,.34,.185,.09);
   b.box(0xff3624,d*.61,1.2,1.265,.24,.099,.064);
   b.tube(metal,d*.55,1.48,-.67,.045,.58,1,.4);
   b.orb(red,d*.55,1.74,-.58,.103);
  }
  b.box(ink,0,.94,1.221,.55,.55,.14,0,0,.7854);
  b.box(trim,0,.94,1.315,.43,.43,.07,0,0,.7854);
  b.box(0x12c9ed,0,.94,1.374,.33,.33,.08,0,0,.7854);
  b.tube(0x8bfaff,0,.94,1.423,.18,.087,0,PI/2,0,4);
  b.box(ink,0,1,-1.2,.69,.69,.18,0,0,.7854);
  b.box(cyan,0,1,-1.31,.5,.5,.18,0,0,.7854);
 },matte);
 body.add(hull);
 const pilot=model(b=>{
  b.orb(fur,0,.28,0,.55,.54,.39);
  b.orb(0xffe4bd,0,.28,-.22,.42,.39,.21);
  for(const d of [-1,1]){
   b.orb(fur,d*.51,.26,-.26,.18,.19,.4,-.12);
   b.orb(0x4e322d,d*.53,.22,-.53,.16,.17,.18);
  }
  b.orb(scarf,0,.48,.015,.64,.18,.51);
  b.orb(fur,0,.89,0,.76,.55,.66,0,0,0,16);
  b.orb(0xffe6c4,0,.74,-.32,.69,.36,.42);
  for(const d of [-1,1]){
   b.orb(0x38262b,d*.32,.94,-.49,.36,.24,.17,0,0,d*.24);
   b.orb(0x171724,d*.25,.98,-.643,.094,.12,.068);
   b.orb(bright,d*.234,1.025,-.702,.033);
   b.tube(fur,d*.718,1.46,.03,.286,.73,.18,0,-d*.42,7);
   b.tube(0xffdfb7,d*.748,1.53,.021,.224,.59,.15,0,-d*.42,7);
   b.tube(0x57302f,d*.733,1.505,-.061,.173,.492,.15,0,-d*.42,7);
   b.orb(fur,d*.54,.84,.14,.243,.266,.32);
   b.tube(0xffddb2,d*.666,.79,-.046,.14,.28,.08,0,-d*1.88,7);
   b.tube(0x4e3028,d*.64,1.27,-.08,.216,.51,.07,0,-d*.49,7);
  }
  b.orb(0x38252b,0,.795,-.756,.127,.074,.066);
  // Miner's hard hat, leather strap, headlamp and racing stripes.
  b.orb(trim,0,1.29,0,.713,.525,.683,0,0,0,18);
  b.tube(col,0,1.19,0,.819,.117,.97,0,0,24);
  b.tube(0xffb421,0,1.205,0,.82,.055,.98,0,0,24);
  b.tube(0x513c35,0,1.364,0,.72,.137,.98,0,0,20);
  b.orb(trim,0,1.51,0,.117,.337,.622,0,0,0,14);
  b.tube(ink,0,1.57,-.663,.232,.207,1,PI/2,0,14);
  b.tube(bright,0,1.57,-.783,.173,.062,1,PI/2);
  b.box(ink,0,1.37,.705,.45,.147,.08);
  b.box(0xfeeb96,0,1.37,.758,.235,.08,.031);
  for(const d of [-1,1]){
   b.orb(ink,d*.282,1.443,-.58,.29,.178,.159,0,-d*.34);
   b.orb(0x03aecf,d*.282,1.458,-.607,.254,.144,.163,0,-d*.34);
   b.orb(0x99f6ff,d*.295,1.5,-.729,.125,.034,.029,0,-d*.34,.13);
   b.box(0x95b7bb,d*.356,1.38,.637,.08,.121,.095,0,d*.32);
  }
 },matte);
 pilot.position.set(0,1.36,-.125);body.add(pilot);
 const tail=model(b=>{
  for(let j=0;j<7;j++){
   const u=j/6,y=.33*Math.sin(u*PI)-u*.22,size=.176+Math.sin(u*PI)*.109;
   b.orb(j%2?0x39282a:j===6?0xffdda5:fur,.09+j*.091,y,j*.193,size,size,.211);
  }
 },matte);
 tail.position.set(.06,1.51,.22);body.add(tail);
 const ribbon=model(b=>{
  b.box(scarf,0,.07,.3,.29,.105,.7,-.23);
  b.box(scarf,-.06,.19,.93,.27,.091,.69,-.12,-.18);
  b.box(0xd6fff7,-.098,.22,1.12,.278,.095,.067,-.12,-.18);
  b.box(scarf,.17,.06,.41,.205,.09,.82,-.09,.28);
 },matte);
 ribbon.position.set(-.37,1.88,.2);body.add(ribbon);
 for(let d of [-1,1]){
  const tire=model(b=>{
   b.tube(ink,0,0,0,.435,.36,1,0,PI/2,14);
   b.tube(metal,d*.17,0,0,.38,.14,1,0,PI/2,14);
   b.tube(0x1e2939,d*.25,0,0,.28,.055,1,0,PI/2,14);
   b.tube(trim,d*.29,0,0,.15,.083,1,0,PI/2,8);
   for(let i=0;i<10;i++){
    const a=i*TAU/10;
    b.box(0x47505b,0,.429*Math.cos(a),.429*Math.sin(a),.32,.049,.127,a);
   }
  },matte);
  for(let u of [-1,1]){
   const o=tire.clone();o.position.set(d*.95,.474,u*.781);rig.add(o);wheels.push(o);
  }
  const fire=model(b=>{
   b.tube(0x05c5ff,0,0,.86,.199,1.77,0,PI/2,0,8);
   b.tube(0xc4ffff,0,0,.495,.202,.99,.11,PI/2,0,8);
  },flat);
  fire.position.set(d*.743,.69,1.605);body.add(fire);jets.push(fire);
 }
 const shield=new T.Mesh(new T.IcosahedronGeometry(1.92,2),new T.MeshPhongMaterial({transparent:true,opacity:.26,color:0x6ffbff,shininess:90,depthWrite:false}));
 shield.position.y=1.43;shield.scale.z=1.18;rig.add(shield);
 const ghost=new T.Mesh(new T.CircleGeometry(1,22),new T.MeshBasicMaterial({color:0x241523,transparent:true,depthWrite:false,opacity:.36}));
 ghost.position.y=.165;ghost.rotation.x=-PI/2;ghost.scale.set(1.43,1.92,1);root.add(ghost);
 const translucent=new Map();
 rig.traverse(o=>{
  if(o.material&&o!==shield){
   if(!translucent.has(o.material))translucent.set(o.material,o.material.clone());
   o.material=translucent.get(o.material);
  }
 });
 return {root,rig,body,shield,ghost,jets,wheels,ribbon,tail,pilot,materials:[...translucent.values()]};
}

function pieces(){
 const gem=model(b=>{
  b.tube(0x0869c2,0,-.32,0,.105,.88,8.4,0,0,6);
  b.tube(0x2fe3ff,0,.3,0,.88,.4,.62,0,0,6);
  b.tube(0xc5ffff,0,.53,0,.56,.06,1,0,0,6);
  for(let i=0;i<6;i++){
   const a=i*PI/3;
   b.orb(0xa7ffff,Math.sin(a)*.84,.1,Math.cos(a)*.84,.069);
  }
 },flat);
 const ring=new T.Mesh(new T.TorusGeometry(.99,.044,5,24),new T.MeshBasicMaterial({color:0xe2ffff}));
 ring.rotation.x=1.25;gem.add(ring);
 const star=plaque(.75,.76,tex(96,96,c=>{
  c.textAlign='center';c.font='1000 82px Arial';c.fillStyle='#093451';c.fillText('?',48,80);
 }));
 star.position.z=.826;gem.add(star);
 const rock=model(b=>{
  b.rock(0x654449,0,.76,0,1.34,1,1.1,.16,-.3,.1);
  b.rock(0x956452,-.17,1.08,0,.99,.94,.73,.21,.3);
  b.box(ink,0,.82,.92,2.28,.62,.18);
  for(let j=-2;j<=2;j++)b.box(0xffab18,j*.431,.82,1.037,.247,.583,.06,0,0,-.46);
  b.rock(0x955041,.64,.33,.87,.41,.39,.52);
 });
 const mine=model(b=>{
  b.tube(red,0,.79,0,.72,1.4,1,0,0,14);
  for(const y of [.23,1.33])b.tube(ink,0,y,0,.775,.2,1,0,0,14);
  b.tube(bright,0,.76,0,.748,.55,1,0,0,14);
  b.tube(ink,0,1.56,0,.083,.4,1,0,-.37);
  b.rock(gold,.1,1.76,0,.21);
 });
 const name=plaque(1.28,.54,tex(192,80,c=>{
  c.fillStyle='#ffedca';c.fillRect(0,0,192,80);
  c.font='1000 78px Arial';c.fillStyle='#a31617';c.textAlign='center';c.fillText('TNT',96,68);
 }));
 name.position.set(0,.76,.769);mine.add(name);
 const back=name.clone();back.position.z=-.769;back.rotation.y=PI;mine.add(back);
 return {gem,mine,rock};
}
function cleanup(scene){
 const seen=new Set();
 scene.traverse(o=>{
  if(o.geometry&&!seen.has(o.geometry)){o.geometry.dispose();seen.add(o.geometry)}
  if(o.material&&!seen.has(o.material)){
   o.material.map?.dispose();o.material.dispose();seen.add(o.material);
  }
 });
}
const stamp=new T.Object3D(),projection=new V();
export class TrackView{
 constructor(canvas,overlay){
  this.renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'});
  this.renderer.setClearColor(0x84c8ff);
  this.camera=new T.PerspectiveCamera(57,16/9,.18,410);
  this.overlay=overlay;this.ctx=overlay.getContext('2d');
  this.rear=false;this.speed=0;this.shake=0;this.camAngle=NaN;this.quality=1;
  this.resize();
 }
 resize(){
  const w=Math.round(this.overlay.clientWidth||innerWidth),h=Math.round(this.overlay.clientHeight||innerHeight);
  const pixel=Math.min(1.5,devicePixelRatio,Math.sqrt(2430000/(w*h)));
  this.renderer.setPixelRatio(Math.min(pixel,Math.max(.68,1180/w,this.quality)*pixel));
  this.renderer.setSize(w,h,false);
  this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
  this.w=w;this.h=h;this.overlay.width=Math.round(w*pixel);this.overlay.height=Math.round(h*pixel);
  this.ctx.setTransform(pixel,0,0,pixel,0,0);
 }
 prepare(map){
  this.camAngle=NaN;this.shake=this.speed=0;this.clock=0;this.fxs=[];this.prev=null;
  this.target=new V();this.resize();
  if(this.tr?.id===map)return;
  if(this.scene)cleanup(this.scene);
  const scene=this.scene=new T.Scene(),rnd=C.random(44571+map);
  const tr=this.tr=C.course(map),t=themes[map];
  scene.fog=new T.Fog(t.fog,39,166);
  this.dome=sky(scene,t,rnd,map);
  scene.add(new T.HemisphereLight(t.amb,t.ground,1.87));
  const sun=new T.DirectionalLight(t.sun,2.18);sun.position.set(40,75,-30);scene.add(sun);
  const rim=new T.DirectionalLight(0x99dfff,.63);rim.position.set(-45,15,27);scene.add(rim);
  landscape(scene,tr,t,rnd);tracks(scene,tr,t,rnd);
  this.models=C.colors.map((_,i)=>cart(i));
  for(const m of this.models)scene.add(m.root);
  const base=pieces();
  this.props=tr.props.map(a=>{
   if(!base[a.type])return null;
   const p=tr.world(a.s,a.x,a.route),mesh=place(base[a.type].clone(),p);
   mesh.userData.baseY=p.y;
   scene.add(mesh);return mesh;
  });
  this.mines=C.colors.map(()=>{let m=base.mine.clone();scene.add(m);return m});
  this.spark=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),260);
  this.spark.frustumCulled=false;scene.add(this.spark);
 }
 burst(p,col,size=1,n=16){
  for(let j=0;j<n;j++){
   const v=3+Math.random()*6,a=Math.random()*TAU;
   this.fxs.push({x:p.x,y:p.y+.61,z:p.z,dx:Math.sin(a)*v*size,dy:(Math.random()*9+1)*size,
    dz:Math.cos(a)*v*size,col:j%4?col:bright,life:.24+Math.random()*.42,w:(.06+Math.random()*.126)*size});
  }
 }
 effects(events,me,g,dt){
  this.shake=Math.max(0,this.shake-dt*.8);
  for(const e of events){
   const crash=['scrape','rock','blast','shock','bump'].includes(e.type);
   if(crash&&e.car===me)this.shake=e.type==='scrape'||e.type==='bump'?.075:.21;
   if(crash||['item','pad','jump','jet','pulse','block','drift'].includes(e.type)){
    this.burst(this.tr.world(e.s,e.x,e.route),crash?gold:e.type==='pulse'?0xff42d4:cyan,e.type==='blast'?1.7:e.type==='bump'?.65:1,e.type==='pulse'?64:18);
   }
  }
  this.fxs=this.fxs.filter(a=>a.life>0).slice(-255);
  this.spark.count=this.fxs.length;
  let j=0;
  for(const a of this.fxs){
   a.life-=dt;a.x+=a.dx*dt;a.y+=a.dy*dt;a.z+=a.dz*dt;a.dy-=23*dt;
   const s=a.w*clamp(a.life*6,0,1);
   stamp.position.set(a.x,a.y,a.z);stamp.rotation.set(a.life*14,a.dy,a.dx);
   stamp.scale.set(s*.63,s,s*2.33);stamp.updateMatrix();
   this.spark.setMatrixAt(j,stamp.matrix);this.spark.setColorAt(j++,tint(a.col));
  }
  this.spark.instanceMatrix.needsUpdate=true;if(this.spark.instanceColor)this.spark.instanceColor.needsUpdate=true;
 }
 lookBack(on){
  if(this.rear===on)return;
  this.rear=on;this.camAngle=NaN;
  this.renderer.domElement.style.transform=on?'scaleX(-1)':'';
 }
 follow(c,p,dt){
  const tr=this.tr,cam=this.camera;
  const t=1-Math.exp(-dt*12),reset=isNaN(this.camAngle);
  const ahead=tr.frame(c.s+(this.rear?-4.2:4.2),c.route),angle=yaw(ahead)+(this.rear?PI:0);
  this.camAngle=reset?angle:this.camAngle+(mod(angle-this.camAngle+PI,TAU)-PI)*t;
  const f=this.camAngle,back=9.51+this.speed*.71,dist=8.4,h=height(c);
  const delta=clamp(p.slope,-.16,.16)*(this.rear?-1:1);
  const y=p.y+h*.58;
  const offset=c.x*(c.route===-1?.18:.06);
  cam.position.set(p.x+p.tz*offset+Math.sin(f)*back-this.shake*Math.sin(this.clock*90),
    y+5.64-delta*back+this.shake*Math.sin(this.clock*131),p.z-p.tx*offset+Math.cos(f)*back);
  this.target.set(p.x+p.tz*offset*.75-Math.sin(f)*dist,y+1.05+delta*dist,p.z-p.tx*offset*.75-Math.cos(f)*dist);
  cam.lookAt(this.target);
  cam.rotateZ(-clamp(c.vx*.0032+p.k*.41,-.05,.05));
  cam.fov=mix(cam.fov,56+this.speed*7+Math.max(0,c.v-16)*.091,t);
  cam.updateProjectionMatrix();
  this.dome.position.copy(cam.position);
 }

 overlayFX(ctx,g,own,me,w,h,rush){
  if(rush){
   ctx.save();ctx.strokeStyle='rgba(109,255,255,.65)';ctx.lineWidth=Math.max(1,h/380);
   for(const sign of [-1,1])for(let j=0;j<5;j++){
    const t=mod(this.clock*1.8+j*.2,1),dy=h*(.42+.59*t*t);
    const x=w*.5+sign*h*(.075+.48*t*t);
    ctx.beginPath();ctx.moveTo(x,dy);ctx.lineTo(x+sign*h*(.025+.087*t),dy+h*(.02+.1*t));ctx.stroke();
   }
   ctx.restore();
  }
  for(const e of g.events){
   const life=g.time-e.t;
   if(life<0||life>.52||!['shock','pulse','blast','block','finish'].includes(e.type))continue;
   if(e.type==='finish'){
    if(e.car!==me)continue;
    ctx.save();
    for(let i=0;i<66;i++){
     ctx.fillStyle=['#ffdf46','#91faff','#fffad9','#ff6542'][i%4];
     const x=i%2?w*(1-life*(.31+mod(i*.42,1))):w*life*(.34+mod(i*.61,1));
     const y=h*(.72+life*life*2.1-life*(1.25+mod(i*.27,1)*1.75));
     ctx.save();ctx.translate(x,y);ctx.rotate(i+life*10);ctx.fillRect(-4,-9,8,17);ctx.restore();
    }
    ctx.restore();continue;
   }
   const obj=this.models[e.car].root;
   if(!obj.visible)continue;
   projection.copy(obj.position);projection.y+=1.34;projection.project(this.camera);
   if(projection.z<0||projection.z>1)continue;
   const x=(1+(this.rear?-1:1)*projection.x)*w*.5,y=(1-projection.y)*h*.5;
   const k=life/.52,r=h*(.09+k*.29)*Math.min(1,10/Math.max(1,this.camera.position.distanceTo(obj.position)));
   ctx.save();ctx.globalAlpha=.95*(1-k);
   ctx.shadowBlur=11;ctx.strokeStyle=ctx.shadowColor=e.type==='pulse'?'#ef91ff':e.type==='blast'?'#ffb839':'#abffff';
   ctx.lineWidth=1+r*.044;ctx.beginPath();
   if(e.type==='shock'){
    ctx.moveTo(x-15,0);
    for(let j=1;j<9;j++)ctx.lineTo(x+(j%2?1:-1)*(.32+Math.sin(j*3.5+k)*.17)*r,y*(j/9));
    ctx.lineTo(x,y);
   }else ctx.ellipse(x,y,r*1.37,r*(e.type==='pulse'?.39:.71),0,0,TAU);
   ctx.stroke();ctx.restore();
  }
 }
 render(g,me,dt,events){
  this.clock+=dt;
  const time=this.clock,tr=this.tr,own=g.cars[me],w=this.w,h=this.h;
  const rush=!own.finish&&tr.total-own.s<260&&own.draft>.6;
  this.speed=mix(this.speed,own.boost>0||rush?1:0,1-Math.exp(-dt*6));
  for(const a of tr.props){
   const o=this.props[a.id];if(!o)continue;
   const ahead=mod((a.s-own.s)*(this.rear?-1:1)+16,tr.L);
   o.visible=ahead<168&&g.spent[a.id]<=Math.max(0,g.time);
   if(o.visible&&a.type==='gem'){
    o.position.y=o.userData.baseY+1.43+Math.sin(time*3.6+a.id)*.17;
    o.rotation.y=yaw(tr.frame(a.s,a.route))+.35*Math.sin(time*3+a.id);
    o.children[0].rotation.y=time*2.2;
   }
  }
  this.mines.forEach((o,i)=>{
   const a=g.mines[i];o.visible=!!a;if(!a)return;
   const p=tr.world(a.s,a.x,a.route);
   place(o,p,.11);o.rotation.z=Math.sin(time*16)*.1;
   o.scale.setScalar(.97+.065*Math.sin(time*13));
  });
  for(const c of g.cars){
   const m=this.models[c.id],p=tr.world(c.s,c.x,c.route);
   const d=mod((c.s-own.s)*(this.rear?-1:1)+20,tr.L)-20;
   const alpha=c.id===me?1:clamp((d+1.9+Math.min(1.5,Math.abs(c.x-own.x)*.3))/1.84,0,1);
   m.root.visible=c.id===me||(!c.finish&&alpha>0&&d<144);
   if(m.root.visible)for(const mat of m.materials){
    if(mat.transparent!==(alpha<1)){mat.transparent=alpha<1;mat.depthWrite=alpha===1;mat.needsUpdate=true}
    mat.opacity=alpha;
   }
   if(!m.root.visible)continue;
   place(m.root,p);m.rig.position.y=height(c);
   const slant=c.vx*.016+c.dir*.25;
   m.rig.rotation.y=c.spin>0?c.spin*TAU/.61:-slant;
   m.body.rotation.z=slant*.29;m.body.rotation.x=c.air>0?(c.air-.51)*.56:0;
   m.body.position.y=Math.sin(time*24+c.id)*.012+(c.dir?.03:0);
   m.pilot.rotation.z=slant*.42;m.pilot.rotation.y=-c.dir*.42+Math.sin(time*3)*.06;
   m.tail.rotation.y=.23*Math.sin(time*5.5)+c.dir*.48;
   m.ribbon.rotation.x=.17*Math.sin(time*17);m.ribbon.rotation.y=c.dir*.79;
   m.shield.visible=c.shield>0||c.armor>0&&Math.sin(time*24)>0;
   m.shield.material.opacity=alpha*(c.shield>0?.27+.064*Math.sin(time*6):.16);
   for(const o of m.wheels)o.rotation.x=-c.s*2.1;
   for(const o of m.jets){o.visible=c.boost>0||(!c.finish&&tr.total-c.s<260&&c.draft>.6);o.scale.z=1.02+.35*Math.sin(time*42+o.position.x)}
   m.ghost.material.opacity=alpha*(.38-height(c)*.093);
   if(c.dir&&c.v>12&&Math.random()<dt*33){
    const pt=tr.world(c.s-.7,c.x+1.06*c.dir,c.route);
    this.burst(pt,c.drift>=.64?gold:cyan,.43,2);
   }
   if(c.id===me)this.follow(c,p,dt);
  }
  this.effects(events,me,g,dt);
  this.renderer.render(this.scene,this.camera);
  const ctx=this.ctx;ctx.clearRect(0,0,w,h);
  if(this.speed>.1){
   ctx.save();ctx.translate(w*.5,h*.47);ctx.scale(w*.56,h*.59);
   for(let i=0;i<62;i++){
    let a=i*2.4,d=.75+mod(time*1.75+i*.123,1)*.45;
    ctx.strokeStyle='rgba(192,252,255,'+(.49*this.speed)+')';
    ctx.lineWidth=.001+(i%4)*.0009;
    ctx.beginPath();ctx.moveTo(Math.cos(a)*d,Math.sin(a)*d);ctx.lineTo(Math.cos(a)*(d+.11),Math.sin(a)*(d+.11));ctx.stroke();
   }
   ctx.restore();
  }
  this.overlayFX(ctx,g,own,me,w,h,rush);
  const used=[];
  for(const c of [own,...g.cars.filter(a=>a.id!==me&&!a.finish).sort((a,b)=>a.s-b.s)]){
   const o=this.models[c.id],dist=mod((c.s-own.s)*(this.rear?-1:1),tr.L);
   if(c.id===me||dist>(rush?65:54)||!o.root.visible||g.time<0)continue;
   projection.copy(o.root.position);projection.y+=3.89+height(c);
   projection.project(this.camera);
   if(projection.z<0||projection.z>1||Math.abs(projection.x)>.98)continue;
   const x=(1+(this.rear?-projection.x:projection.x))*w/2;
   let y=(1-projection.y)*h/2;
   if(y>h*.64||y<38)continue;
   const size=Math.round(clamp(h*.022-dist*.1,12,19));
   ctx.font='bold '+size+'px "Microsoft YaHei", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
   const label=Array.from(c.name).slice(0,7).join('')+(this.rear?' '+Math.round(dist)+'m':''),len=ctx.measureText(label).width+32;
   for(const prev of used)if(Math.abs(x-prev.x)<(len+prev.len)/2&&Math.abs(y-prev.y)<size+10)y=prev.y-size-11;
   if(y<38)continue;
   used.push({x,y,len});
   const target=this.rear&&own.trap<=0&&c.route===own.route&&Math.abs(c.x-own.x)<1.88&&dist>7&&dist<41;
   ctx.fillStyle=target?'#cb3423':rush&&c.route===own.route&&Math.abs(c.x-own.x)<3.1?'#006889':'rgba(9,24,44,.84)';ctx.beginPath();ctx.roundRect(x-len/2,y-size*.5-5,len,size+10,7);ctx.fill();
   ctx.fillStyle=C.colors[c.id];ctx.beginPath();ctx.arc(x-len/2+10,y,4,0,TAU);ctx.fill();
   ctx.fillStyle='#fff8e8';ctx.fillText(label,x+4,y+.5);
  }
 }
}
function height(c){return c.air>0?2.65*Math.sin(PI*c.air/1.02):0}
