import * as T from '../office/three.js';
const E=TimeEcho,{clamp,mix,W,H}=E,V=T.Vector3,PI=Math.PI,TAU=PI*2;
const ink=0x091528,night=0x17283b,slate=0x466278,pearl=0xfff5d9,gold=0xe29c37,light=0xffdd7d,coral=0xff4b20,sky=0x54efff;
function rounded(w,h,d,r){
 const g=new T.BoxGeometry(w,h,d,r?4:1,r?4:1,r?4:1),p=g.attributes.position,n=g.attributes.normal;
 if(!r)return g;
 r=Math.min(w*.49,h*.49,d*.49,r);
 const bound=(v,half)=>Math.min(half-r,Math.max(-half+r,v));
 const edge=(v,size)=>!v?0:Math.sign(v)*(Math.abs(v)>size*.38?size/2:size/2-r);
 for(let i=0;i<p.count;i++){
   const x=edge(p.getX(i),w),y=edge(p.getY(i),h),z=edge(p.getZ(i),d);
   const q=new V(bound(x,w/2),bound(y,h/2),bound(z,d/2)),u=new V(x,y,z).sub(q).normalize();
   n.setXYZ(i,u.x,u.y,u.z);q.addScaledVector(u,r);p.setXYZ(i,q.x,q.y,q.z);
 }
 return g;
}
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
// Batch the static scenery and each rigid group of moving parts separately.
class Batch{
 constructor(compact=false){
  this.compact=compact;this.v=[];this.n=[];this.c=[];this.base=new T.Matrix4();
 }
 at(x,y,z,angle=0){
  this.base.makeRotationY(angle).setPosition(x,y,z);return this;
 }
 round(col,x,y,z,w,h,d,r=.09,rx=0,ry=0,rz=0){
  if(this.compact&&r<.1)return this.box(col,x,y,z,w,h,d,rx,ry,rz);
  this.put(shape('round'+[w,h,d,r],()=>rounded(w,h,d,r)),col,x,y,z,1,1,1,rx,ry,rz);
 }
 ring(col,x,y,z,r,t,rx=0,ry=0,rz=0){
  this.put(shape('ring'+[r,t],()=>new T.TorusGeometry(r,t,6,18)),col,x,y,z,1,1,1,rx,ry,rz);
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
  if(this.compact)n=Math.max(6,Math.round(n*.66));
  this.put(shape('o'+n,()=>new T.SphereGeometry(1,n,Math.round(n*.7))),col,x,y,z,w,h,d,rx,ry,rz);
 }
 rock(col,x,y,z,w,h=w,d=w,rx=0,ry=0,rz=0){
  this.put(shape('r',()=>new T.DodecahedronGeometry(1)),col,x,y,z,w,h,d,rx,ry,rz);
 }
 tube(col,x,y,z,r,h,k=1,rx=0,rz=0,n=10,ry=0){
  if(this.compact)n=Math.max(6,Math.round(n*.66));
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

const themes=[
 {floor:['#224958','#153545','#0b1e30'],rim:'#fec16b',glow:'#4dfaff',iron:0x22485a,roof:0x35596b,edge:0xb97438,sky:['#f79c51','#8d4751','#18364a'],orb:'#ffbd7a'},
 {floor:['#3a496d','#29345a','#111f39'],rim:'#b8ecff',glow:'#6dfff6',iron:0x274375,roof:0x476998,edge:0x85a5c5,sky:['#acdefc','#42779d','#362e5f'],orb:'#9be7ff'},
 {floor:['#513450','#33233d','#170f2c'],rim:'#f3ae8c',glow:'#ff7aa6',iron:0x48294f,roof:0x6a466d,edge:0xcc815c,sky:['#f88273','#792d5b','#211839'],orb:'#ff779b'}
];
const both=[-1,1],scarves=[0xff501a,0xda235a,0xffbd16,0x9c55f2];
const shell=[0xfff4dc,0xff8791,0xffc235,0xc0a0ff];
function lights(scene){
 scene.add(new T.HemisphereLight(0xfff8f2,0xa5b8e9,1.78));
 const sun=new T.DirectionalLight(0xffe4b3,2.08);sun.position.set(-24,37,-14);scene.add(sun);
 const rim=new T.DirectionalLight(0xacf6ff,1.07);rim.position.set(14,11,18);scene.add(rim);
}
// The runner is built in local +Z. Each side has a moving boot, and the
// independently swivelling torso has a scarf joint and a weapon socket.
function runner(id,echo){
 const group=new T.Group(),chest=new T.Group(),b=new Batch(echo),v=echo?0xffffff:E.colors[id];
 const base=echo?v:shell[id],dark=echo?new T.Color(v).multiplyScalar(.127):ink;
 const trim=echo?new T.Color(v).multiplyScalar(.6):gold,coat=echo?dark:night;
 const blue=echo?v:scarves[id],shine=echo?0xf2ffff:v;
 const mat=echo?new T.MeshLambertMaterial({vertexColors:true,emissive:0x0c2130,emissiveIntensity:.62,transparent:true,opacity:.66,depthWrite:true}):matte;
 b.round(coat,0,.012,0,.589,.65,.438,.13);
 b.tube(dark,0,-.22,0,.302,.186,.91);
 b.tube(trim,0,-.186,0,.319,.076);
 b.round(dark,0,0,-.229,.42,.432,.196,.069);
 b.tube(trim,0,.034,-.346,.177,.06,1,PI/2);
 b.tube(v,0,.034,-.383,.128,.015,1,PI/2);
 for(const i of both){
  b.round(base,i*.155,.065,.176,.211,.36,.122,.045,0,0,-.33*i);
  b.orb(base,i*.326,.133,.021,.203,.205,.207);
  b.round(dark,i*.337,.079,.309,.219,.226,.43,.074,-.12,-i*.26);
  b.tube(trim,.268*i,.137,.476,.147,.088,1,PI/2);
  b.orb(dark,.229*i,.137,.543,.145,.147,.141);
 }
 b.tube(blue,0,.29,0,.369,.194,1.02,0,0,12);
 b.orb(blue,-.144,.276,-.265,.188,.167,.148);
 // Full visor, illuminated eye slits and the clockwork earpieces.
 b.orb(dark,0,.671,0,.505,.493,.491,0,0,0,14);
 b.orb(base,0,.742,-.053,.49,.457,.457,0,0,0,14);
 b.round(dark,0,.708,.29,.868,.414,.346,.153,-.425);
 b.round(base,0,.987,.196,.689,.171,.446,.081,-.18);
 b.round(trim,0,1.189,-.028,.067,.043,.433,.011,.015);
 for(const i of both){
  b.round(shine,.189*i,.801,.45,.247,.085,.058,.025,-.38,i*.11,i*.28);
  b.tube(dark,.452*i,.624,0,.207,.109,1,0,PI/2,12);
  b.tube(trim,.51*i,.624,0,.167,.066,1,0,PI/2,12);
  b.tube(shine,.546*i,.624,0,.105,.045,1,0,PI/2);
  b.round(base,.377*i,.93,-.12,.175,.149,.445,.056,.24,0,-i*.29);
 }
 chest.add(b.mesh(mat));group.add(chest);
 const foot=new Batch(echo);foot.round(dark,0,-.145,0,.231,.358,.243,.078);
 foot.round(base,0,-.306,.063,.247,.229,.372,.073);
 foot.round(dark,0,-.422,.059,.253,.082,.383,.04);
 const leg=foot.mesh(mat);group.add(leg,leg.clone());
 const tail=new Batch(echo);tail.round(blue,0,0,-.349,.191,.089,.796,.034,-.09);
 tail.round(blue,-.142,-.049,-.829,.156,.063,.483,.026,.33,.639);
 tail.round(blue,.095,.042,-.692,.105,.051,.404,.021,-.119,-.64);
 const ribbon=tail.mesh(mat);ribbon.position.set(-.148,.276,-.246);chest.add(ribbon);
 const socket=new T.Group();socket.position.set(0,.154,.556);chest.add(socket);
 for(let k=0;k<3;k++){
  const g=new Batch(echo);
  if(k===0){
   for(const i of both){
    g.round(dark,i*.245,.062,.205,.17,.248,.566,.041);
    g.round(base,i*.245,.16,.195,.193,.093,.479,.026);
    g.box(shine,i*.245,.219,.182,.065,.04,.307);
    g.tube(shine,i*.245,.087,.5,.068,.064,1,PI/2);
   }
  }else if(k===1){
   g.round(base,0,.08,.197,.536,.28,.445,.069);
   for(const i of [-1,0,1]){
    g.tube(dark,i*.173,.061,.393,.108,.484,1.08,PI/2,0,8);
    g.tube(trim,i*.173,.061,.603,.128,.12,1,PI/2,0,8);
    g.tube(shine,i*.173,.061,.679,.081,.032,1,PI/2,0,8);
   }
  }else{
   g.round(dark,0,.104,.34,.39,.224,.881,.04);
   for(const i of both){
    g.round(trim,.134*i,.159,.537,.132,.153,.931,.036);
    g.box(base,.135*i,.25,.776,.123,.056,.39);
   }
   g.round(shine,0,.175,.637,.095,.114,.67,.035);
   g.tube(dark,0,.278,.14,.108,.415,1.2,PI/2);
   g.tube(shine,0,.278,.355,.097,.04,1,PI/2);
  }
  socket.add(g.mesh(mat));
 }
 group.scale.setScalar(echo?.834:.966);
 return group;
}
function pose(o,a,dt,clock){
 const [chest,left,right]=o.mesh.children,[,ribbon,socket]=chest.children;
 const speed=clamp(Math.hypot(a.vx,a.vz)/6.2,0,1),move=Math.atan2(a.vz,a.vx);
 const dir=PI/2-a.angle,body=PI/2-move;
 const turn=E.diff(o.yaw,dir);
 o.yaw+=turn*(1-Math.exp(-30*dt));
 chest.rotation.y=o.yaw;
 o.phase+=dt*(speed*16+1.6);
 const step=Math.sin(o.phase)*speed;
 chest.position.y=.748+Math.abs(step)*.081+Math.sin(clock*4+a.id)*.024-(a.dash?.118:0);
 chest.rotation.x=a.dash?.51:speed*.11-.185;
 chest.rotation.z=step*.048;
 for(const i of both){
  const limb=i<0?left:right,ang=speed>.05?body:o.yaw;
  limb.position.set(Math.cos(ang)*i*.157,.459+Math.abs(step)*.028,-Math.sin(ang)*i*.157);
  limb.rotation.order='YXZ';limb.rotation.y=ang;limb.rotation.x=i*step*.803;
 }
 ribbon.rotation.y=Math.sin(clock*6+a.id)*.22+speed*.28;ribbon.rotation.x=.06+speed*.28+Math.sin(clock*8)*.114;
 const kick=Math.max(0,o.kick-=dt*7.6);
 socket.position.z=.556-kick*.14;socket.rotation.x=-kick*.28;
 socket.children.forEach((m,i)=>{m.visible=a.gun===i});
}


function disc(c,x,y,r,fill,line,width=1){
 if(r<=0)return;c.beginPath();c.arc(x,y,r,0,TAU);
 if(fill){c.fillStyle=fill;c.fill()}if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke()}
}
function glow(c,x,y,r,col,alpha=1){
 if(r<=0)return;c.save();c.globalAlpha*=alpha;
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,col);g.addColorStop(.22,col+'88');g.addColorStop(1,col+'00');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
}
function line(c,x,y,a,b,col,w){
 c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=col;c.lineWidth=w;c.stroke();
}
function path(c,list,col,w,fill){
 c.beginPath();for(const [x,y] of list)c.lineTo(x,y);
 if(fill){c.closePath();c.fillStyle=fill;c.fill()}
 if(col){c.lineWidth=w;c.strokeStyle=col;c.stroke()}
}
function gear(c,x,y,r,n,color,trim,angle){
 c.save();c.translate(x,y);c.rotate(angle);
 c.beginPath();
 for(let i=0;i<n;i++)for(const [k,rad] of [[0,.855],[.11,1],[.52,1],[.63,.855]]){
  const a=(i+k)*TAU/n;c.lineTo(r*rad*Math.cos(a),r*rad*Math.sin(a));
 }
 c.closePath();c.moveTo(.663*r,0);c.arc(0,0,.663*r,0,TAU,true);c.fillStyle=color;c.fill('evenodd');
 c.strokeStyle=trim;c.lineWidth=.0135*r;c.stroke();
 disc(c,0,0,r*.777,null,trim,r*.019);
 for(let i=0;i<6;i++){
  c.rotate(PI/3);c.fillStyle=color;c.fillRect(-r*.067,r*.137,r*.134,r*.557);
  line(c,-r*.067,r*.153,-r*.067,r*.668,trim,r*.017);
 }
 disc(c,0,0,r*.229,color,trim,r*.027);disc(c,0,0,r*.104,trim);
 c.restore();
}
function skybox(c,w,h,theme,scale){
 const rng=E.random(719518),bg=c.createLinearGradient(0,0,0,h);
 for(let i=0;i<3;i++)bg.addColorStop(i*.5,theme.sky[i]);
 c.fillStyle=bg;c.fillRect(0,0,w,h);
 glow(c,w*.13,h*.019,w*.34,'#ffce75',.76);
 glow(c,w*.99,h*.22,w*.25,theme.glow,.38);
 for(let i=0;i<68;i++){
  const x=rng()*w,y=h*(rng()*.63-.1);
  const a=rng();c.fillStyle=a>.4?'#fff5d017':'#180e2c1a';
  c.beginPath();c.ellipse(x,y,(.3+.7*a)*w*.085,h*.021*a,-.17,0,TAU);c.fill();
 }
 for(let j=0;j<3;j++){
  let x=-30;
  c.globalAlpha=[.3,.66,1][j];
  while(x<w){
   const width=scale*(.41+rng()*1.52),y=h*(.12+j*.216+rng()*.284);
   const roof=y-scale*(.32+rng()*1.91);
   const col=['#343653','#162d45','#0b1a30'][j],lit=['#76485b','#513e51','#2a2d48'][j];
   c.fillStyle=col;c.fillRect(x,y,width,h);
   if(rng()<.7)path(c,[[x-2,y],[x+width*.41,roof],[x+width*.62,roof],[x+width+2,y]],null,0,col);
   if(rng()<.44){
    line(c,x+width*.51,roof+4,x+width*.51,roof-width*.66,col,width*.063);
    disc(c,x+width*.51,roof-width*.68,width*.045,theme.orb);
    if(width>scale*.74)disc(c,x+width/2,y+width*.416,width*.253,lit,theme.orb,width*.05);
   }
   c.fillStyle=lit;c.fillRect(x,y,width*.158,h);c.fillRect(x,y,width,3);
   for(let i=0;i<3;i++)for(let k=0;k<9;k++)if(rng()>.55){
    c.fillStyle=rng()<.5?'#ffa45886':'#ffdc8e37';c.fillRect(x+width*(.28+.21*i),y+width*(.83+.275*k),width*.066,width*.155);
   }
   x+=width*.93;
  }
 }
 c.globalAlpha=1;
 for(const side of both){
  const x=w*.5+side*scale*(W+2.46);
  for(const y of [h*.16,h*.9]){
   gear(c,x,y,scale*3.08,24,'#293041','#d99051',side*.712);
   gear(c,x-side*scale*1.21,y+scale*(y<h/2?2.984:-2.984),scale*1.69,15,'#372c38','#ce854f',-side*.354);
  }
 }
 const fade=c.createLinearGradient(0,0,0,h);fade.addColorStop(0,'#15233811');fade.addColorStop(1,'#061325aa');
 c.fillStyle=fade;c.fillRect(0,0,w,h);
}
function floorArt(tr,t){
 const canvas=document.createElement('canvas'),w=W*2,h=H*2,scale=87;
 canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
 const c=canvas.getContext('2d'),r=E.random(19330+tr.id);
 c.scale(scale,scale);c.translate(W,H);
 const gradient=c.createRadialGradient(0,0,.44,0,0,15);
 gradient.addColorStop(0,t.floor[0]);gradient.addColorStop(.54,t.floor[1]);gradient.addColorStop(1,t.floor[2]);
 c.fillStyle=gradient;c.fillRect(-W,-H,w,h);
 const grid='#7ae5ff13',dark='#0913218c',lineCol=t.rim+'84';
 for(let i=-12;i<=12;i+=1.5)line(c,i,-H,i,H,grid,.014);
 for(let i=-6;i<=6;i+=1.5)line(c,-W,i,W,i,grid,.014);
 for(const i of both)for(const j of both){
  c.save();c.scale(i,j);
  for(const [x,z] of [[10.77,5.18],[12.75,.91],[8.8,6.36],[10.15,.99]])gear(c,x,z,1.238+r()*1.019,22,'#111c293b',t.rim+'31',r());
  path(c,[[.41,H-.31],[8.91,H-.31],[12.67,3.99],[12.67,.52]],lineCol,.036);
  path(c,[[7.06,H-.51],[8.73,H-.51],[12.48,3.81],[12.48,2.04]],t.rim+'57',.024);
  path(c,[[8.68,H-.11],[12.89,3.83],[12.89,H-.11]],lineCol,.032,'#0b11206a');
  for(let i=0;i<7;i++){
   const x=10+i*.305;
   line(c,x,H-.548,x+.363,H-.851,t.rim+'52',.074);
  }
  c.restore();
 }
 const ring=(rad,col,s=.031)=>disc(c,0,0,rad,null,col,s);
 for(const rad of [1.16,1.35,2.91,3.74,4.74,4.86,5.82,6.62,6.79,7.19,8.08,8.16,10.09])ring(rad,'#06152368',.034);
 ring(6.2,'#0b14245b',.87);ring(6.74,t.rim+'96',.049);ring(6.68,lineCol,.018);ring(5.76,lineCol,.026);
 ring(4.84,t.rim+'65');ring(2.92,t.glow+'47',.018);
 const marks=['Ⅻ','Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ','Ⅵ','Ⅶ','Ⅷ','Ⅸ','Ⅹ','Ⅺ'];
 for(let i=0;i<120;i++){
  c.save();c.rotate(TAU*i/120);
  const major=i%10===0,mid=i%5===0;
  line(c,0,-6.6,0,-(major?6.31:mid?6.37:6.48),major?t.rim+'b4':t.rim+'72',major?.069:.024);
  if(major){
   line(c,0,-5.75,0,-1.05,t.rim+'37',.014);
   c.font='bold .54px Georgia,serif';c.textAlign='center';c.fillStyle=t.rim+'a1';
   c.save();c.translate(0,-6.047);c.scale(.01,.01);c.font='bold 52px Georgia,serif';c.fillText(marks[i/10],0,16);c.restore();
   path(c,[[0,-5.69],[-.104,-5.397],[0,-5.03],[.104,-5.397]],null,0,t.rim+'68');
   path(c,[[0,-4.69],[-.17,-2.92],[0,-.69],[.17,-2.92]],'#afcef920',.015,'#05132217');
  }
  if(i%2===0)line(c,0,-4.753,0,-4.593,t.glow+'6a',.038);
  c.restore();
 }
 for(let i=0;i<4;i++){
  c.save();c.rotate(i*PI/2);
  path(c,[[0,-2.3],[-.226,-.598],[0,0],[.226,-.598]],t.rim+'69',.026,t.rim+'1e');c.restore();
 }
 disc(c,0,0,.52,'#132234',lineCol,.05);ring(.397,t.rim+'88');disc(c,0,0,.184,t.rim+'af');
 for(let i=0;i<7000;i++){
  c.fillStyle=r()>.52?'#080c1c19':'#fff5d411';c.fillRect((r()-.5)*w,(r()-.5)*h,.018+r()*.071,.009+r()*.021);
 }
 for(const b of tr.walls){
  c.fillStyle=dark;c.shadowBlur=30;c.shadowColor='#030b14';
  c.beginPath();c.roundRect(b.l-.124,b.f-.079,b.w+.31,b.h+.35,.154);c.fill();c.shadowBlur=0;
  c.strokeStyle=lineCol;c.lineWidth=.023;c.stroke();
 }
 for(const axis of both){
  for(const j of [-1,0,1]){
   const x=axis*(W-.824),z=j*H*.61;
   for(let k=0;k<3;k++)path(c,[[x-axis*k*.246,z-.235],[x-axis*k*.246-axis*.182,z],[x-axis*k*.246,z+.235]],t.glow+'65',.046);
  }
 }
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 const floor=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture}));
 floor.rotation.x=-PI/2;return floor;
}


function field(tr){
 const scene=new T.Scene(),t=themes[tr.id],b=new Batch(),l=new Batch();lights(scene);scene.add(floorArt(tr,t));
 b.round(ink,0,-.53,0,2*W+.93,1.02,2*H+.91,.31);
 b.round(t.edge,0,-.367,0,2*W+.98,.17,2*H+.98,.085);
 for(const s of both){
  for(let axis=0;axis<2;axis++){
   const n=axis?8:14,len=axis?H:W;
   b.at(axis?s*(W+.227):0,0,axis?0:s*(H+.227),axis?PI/2:0);l.base.copy(b.base);
   b.box(t.edge,0,.058,0,len*2+.813,.199,.428);
   b.box(ink,0,.141,0,len*2+.172,.123,.294);
   for(let i=0;i<n;i++){
    const u=2*len/n,x=-len+(i+.5)*u;
    b.round(t.roof,x,.215,0,u-.061,.158,.338,.037);
    b.box(t.edge,x-u*.46,.274,0,.162,.139,.363);
    b.box(light,x-u*.471,.347,0,.052,.029,.174);
    if(i%3!==1)l.box(t.glow,x+.069,.306,0,u*.705,.023,.062);
   }
  }
  for(const j of both){
   b.at(s*(W+.219),0,j*(H+.172));l.base.copy(b.base);
   b.tube(ink,0,.18,0,.571,.594,.95,0,0,8);b.tube(t.edge,0,.474,0,.544,.14,.89,0,0,8);
   b.tube(night,0,.536,0,.386,.18,.91,0,0,10);l.tube(t.glow,0,.643,0,.228,.054,.98,0,0,10);
   b.tube(pearl,0,.691,0,.095,.066,.85);
  }
 }
 for(const wall of tr.walls){
  const {x,z,w,h}=wall,dx=Math.max(w,h),dz=Math.min(w,h);
  b.at(x,0,z,w<h?PI/2:0);l.base.copy(b.base);
  b.round(ink,0,.206,0,dx+.103,.412,dz+.097,.087);
  b.round(t.edge,0,.27,0,dx+.071,.123,dz+.072,.06);
  b.round(t.iron,0,.613,0,dx-.06,.711,dz-.041,.09);
  b.round(t.edge,0,.993,0,dx,.112,dz,.053);
  b.round(t.roof,0,1.048,0,dx-.098,.15,dz-.081,.073);
  b.box(night,0,1.124,0,dx-.37,.033,dz*.53);
  for(const s of both){
   b.round(t.edge,s*(dx/2-.133),.71,0,.183,.929,dz+.09,.046);
   b.box(light,s*(dx/2-.133),1.185,0,.077,.022,dz*.815);
   b.box(ink,0,.669,s*(dz*.5-.009),dx*.65,.267,.059);
   l.box(t.glow,0,.68,s*dz*.5,dx*.57,.067,.063);
   for(const j of both)b.tube(light,s*(dx*.5-.344),1.147,j*(dz*.34),.049,.038,.841);
  }
  for(const s of both)if(dx>1.6)l.box(t.glow,s*(dx*.25-.025),1.155,0,dx*.46-.428,.025,.052);
  b.box(t.edge,0,1.167,0,.386,.069,.386,0,PI/4);
  b.box(ink,0,1.217,0,.283,.034,.283,0,PI/4);
  l.box(t.glow,0,1.24,0,.146,.029,.146,0,PI/4);
 }
 scene.add(b.mesh(matte),l.mesh(flat));return scene;
}
function coreModel(){
 const group=new T.Group(),b=new Batch(),ring=new Batch();
 b.tube(0xff891d,0,.219,0,.38,.438,.016,0,0,5);
 b.tube(0xffd352,0,-.219,0,.38,.438,.016,PI,0,5);
 b.ring(light,0,0,0,.39,.043,PI/2);
 ring.ring(0xffdf7d,0,0,0,.542,.041,PI/2);
 for(const i of both)ring.orb(pearl,.545*i,0,0,.068);
 group.add(b.mesh(matte),ring.mesh(flat));return group;
}
function stroke(c,x,y,val,size,color,align='center'){
 c.save();c.fillStyle=color;c.font='900 '+size+'px "Microsoft YaHei UI",Arial,sans-serif';
 c.textAlign=align;c.strokeStyle='#081022f2';c.lineJoin='round';c.lineWidth=Math.max(2.85,size*.214);
 c.strokeText(val,x,y);c.fillText(val,x,y);c.restore();
}
function arc(c,x,y,r,a,col,w){
 c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(x,y,r,-PI/2,TAU*a-PI/2);c.stroke();
}


// Reuse one articulated rig, copied to instanced torso, legs, scarf and guns.
// Up to twenty echoes cost at most six draw calls. The originals keep their
// full materials and individual poses, and no simulation ticks are dropped.
class EchoLayer{
 constructor(scene){
  this.rig=runner(0,true);this.parts=[];
  const [chest,leg]=this.rig.children,[shell,scarf,socket]=chest.children;
  const capacity=(E.LOOPS-1)*E.colors.length;
  for(const source of [shell,leg,scarf,...socket.children]){
   const m=new T.InstancedMesh(source.geometry,source.material,source===leg?capacity*2:capacity);
   m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0;
   m.frustumCulled=false;m.setColorAt(0,tint(E.colors[0]));
   m.instanceColor.setUsage(T.DynamicDrawUsage);m.visible=false;
   this.parts.push(m);scene.add(m);
  }
  this.shades=E.colors.map(v=>tint(v));
 }
 begin(){for(const m of this.parts)m.count=0}
 place(index,src,col){
  const mesh=this.parts[index],i=mesh.count++;
  mesh.setMatrixAt(i,src.matrixWorld);mesh.setColorAt(i,col);
 }
 add(a){
  this.rig.updateMatrixWorld(true);
  const [chest,left,right]=this.rig.children,[shell,scarf,socket]=chest.children,col=this.shades[a.owner];
  this.place(0,shell,col);this.place(1,left,col);this.place(1,right,col);
  this.place(2,scarf,col);this.place(3+a.gun,socket.children[a.gun],col);
 }
 commit(){
  for(const m of this.parts){
   m.visible=m.count>0;
   if(m.count)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
  }
 }
}

export const itemIcons=[
 'M12 2 3.5 5v6c0 5 4 9 8.5 11 4.5-2 8.5-6 8.5-11V5zM12 6v11',
 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
 'M3 4h6l6 8-6 8H3l6-8ZM14 4l7 8-7 8',
 'M14 2 4 14h7l-1 8 10-13h-7Z',
 'M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M7 5a8.6 8.6 0 0 0 0 14m10-14a8.6 8.6 0 0 1 0 14M3 3Q-3 12 3 21M21 3Q27 12 21 21'
];
const emblems=new Map();
function supplyBadge(kind){
 if(emblems.has(kind))return emblems.get(kind);
 const canvas=document.createElement('canvas'),col=E.items[kind].color;
 canvas.width=canvas.height=128;const c=canvas.getContext('2d');c.translate(64,64);
 glow(c,0,0,64,col,.75);
 c.beginPath();
 for(let n=0;n<6;n++){const a=n*TAU/6-PI/2;c.lineTo(42*Math.cos(a),42*Math.sin(a))}
 c.closePath();c.lineJoin='round';c.lineWidth=5;c.fillStyle='#061929';c.fill();c.strokeStyle=col;c.stroke();
 c.scale(2.16,2.16);c.translate(-12,-12);c.lineWidth=2.45;c.lineCap='round';
 c.stroke(new Path2D(itemIcons[kind]));emblems.set(kind,canvas);return canvas;
}

export class ClockArena{
 constructor(back,floor,models,fx){
  this.back=back;this.floor=floor;this.fx=fx;this.top=fx.getContext('2d');this.low=floor.getContext('2d');
  this.gl=new T.WebGLRenderer({canvas:models,alpha:true,antialias:true,powerPreference:'high-performance'});this.gl.setClearColor(0,0);
  this.cam=new T.OrthographicCamera(-14,14,7.5,-7.5,.3,112);this.cam.position.set(0,34,20);
  this.cam.lookAt(0,0,0);this.cam.updateMatrixWorld();
  this.cos=34/Math.hypot(34,20);this.sin=20/Math.hypot(34,20);
  this.scene=new T.Scene();lights(this.scene);
  this.echoes=new EchoLayer(this.scene);
  this.gem=coreModel();this.scene.add(this.gem);this.actors=new Map();this.prototypes={};this.w=0;
 }
 prepare(map){
  if(this.tr?.id!==map){
   if(this.stage)this.stage.traverse(o=>{
    if(o.isMesh){o.geometry.dispose();if(o.material.map){o.material.map.dispose();o.material.dispose()}}
   });
   this.tr=E.board(map);this.stage=field(this.tr);this.theme=themes[map];this.w=0;
  }
  this.reset();this.resize();
 }
 reset(){
  this.particles=[];this.serial=0;this.lastTick=-1;this.clock=0;
  this.echoes.begin();this.echoes.commit();
  for(const o of this.actors.values()){o.mesh.visible=false;o.visible=false;o.trail=[];o.kick=0;o.prev=null}
 }
 resize(){
  const w=this.fx.clientWidth,h=this.fx.clientHeight;if(!this.stage||!w||!h||this.w===w&&this.h===h)return;
  const px=Math.min(1.6,Math.max(1,devicePixelRatio),Math.sqrt(2790000/(w*h)));
  this.w=w;this.h=h;
  const sc=this.scale=Math.min(w/27.98,h/13.92),cam=this.cam;
  cam.left=-w*.5/sc;cam.right=-cam.left;cam.top=h*.5/sc;cam.bottom=-cam.top;cam.updateProjectionMatrix();
  for(const el of [this.back,this.floor,this.fx]){
   el.width=Math.round(w*px);el.height=Math.round(h*px);el.getContext('2d').setTransform(px,0,0,px,0,0);
  }
  this.gl.setPixelRatio(px);this.gl.setSize(w,h,false);this.gl.render(this.stage,cam);
  const c=this.back.getContext('2d');skybox(c,w,h,this.theme,sc);
  c.drawImage(this.gl.domElement,0,0,w,h);
  // Keep the arena, the text and the effects sharp on high-DPI displays.
  const budget=Math.sqrt(1780000/(w*h));
  if(px>budget)this.gl.setPixelRatio(budget);
 }
 xy(p,y=0){return {x:this.w*.5+p.x*this.scale,y:this.h*.5+(p.z*this.cos-y*this.sin)*this.scale}}
 fromMouse(x,y,player){
  const r=this.fx.getBoundingClientRect(),base=this.xy(player,.79);
  return Math.atan2((y-r.top-base.y)/this.cos,x-r.left-base.x);
 }
 unit(a){
  const key=a.id;
  if(!this.actors.has(key)){
   const mesh=a.echo>=0?this.echoes.rig:(this.prototypes[a.owner]??=runner(a.owner,false));
   if(a.echo<0)this.scene.add(mesh);
   this.actors.set(key,{mesh,phase:key*3.31,trail:[],yaw:PI/2-a.angle,prev:null,kick:0});
  }
  return this.actors.get(key);
 }
 trace(s,me){
  const c=this.low,sc=this.scale,route=s.path||s.trails?.[me];
  if(!route)return;
  const f=clamp((E.GAP-s.countdown)/E.GAP,0,1),marker=Math.round((1-f)*(route.length-1));
  let prev=null;
  for(const [j,b] of route.entries()){
   if(!b){prev=null;continue}
   const v=this.xy({x:b[0],z:b[1]},.06);
   if(prev&&Math.hypot(v.x-prev.x,v.y-prev.y)<sc*2.86){
    line(c,prev.x,prev.y,v.x,v.y,'#082032bb',5);
    line(c,prev.x,prev.y,v.x,v.y,j>marker?'#5bfaff9b':'#fff5b9d7',2);
   }
   if(j%4===0)disc(c,v.x,v.y,2.71,'#fff2b2');
   if(j===marker){glow(c,v.x,v.y,.93*sc,'#6cfffc');disc(c,v.x,v.y,.16*sc,'#ffffff')}
   prev=v;
  }
 }
 draw(s,me,dt,pointer,focus){
  if(!s||!this.w)return;
  if(s.tick<this.lastTick)this.reset();
  const c=this.low,top=this.top,sc=this.scale;
  this.clock+=dt;c.clearRect(0,0,this.w,this.h);top.clearRect(0,0,this.w,this.h);
  c.lineJoin=top.lineJoin=c.lineCap=top.lineCap='round';
  if(s.phase==='rewind')this.trace(s,me);
  const past=s.players[me].back;
  if(past&&s.phase==='play'){
   const pt=this.xy(past);disc(c,pt.x,pt.y,sc*.375,'#45f6ff16','#85f2ff98',1.4);
   arc(c,pt.x,pt.y,sc*.464,.769,'#6cf6ff7a',1.7);
   line(c,pt.x,pt.y,pt.x,pt.y-sc*.217,'#c5fbff94',1.6);line(c,pt.x,pt.y,pt.x-sc*.134,pt.y+sc*.121,'#c5fbff94',1.6);
  }
  this.drawCore(s);this.drawSupply(s);this.echoes.begin();
  for(const o of this.actors.values()){o.visible=false;o.mesh.visible=false}
  const update=s.tick!==this.lastTick;this.lastTick=s.tick;
  for(const a of s.bodies){
   const o=this.unit(a),color=E.colors[a.owner],real=a.echo<0;
   const pos=this.xy(a,.038);
   if(!o.prev||E.sq(o.prev,a)>3.8){o.trail=[];o.yaw=PI/2-a.angle}
   if(update){
    if(a.shot)o.kick=1;
    if(!o.prev||E.sq(o.prev,a)>.0008)o.trail.push({x:a.x,z:a.z,at:this.clock,dash:a.dash});
    o.prev={x:a.x,z:a.z};
   }
   while(o.trail.length&&(o.trail.length>13||this.clock-o.trail[0].at>=(o.trail[0].dash?.285:real?.117:.172)))o.trail.shift();
   for(let j=1;j<o.trail.length;j++){
    const t=o.trail[j],u=this.xy(o.trail[j-1],.48),v=this.xy(t,.48);
    c.globalAlpha=(j/o.trail.length)*(t.dash?.69:.26);
    line(c,u.x,u.y,v.x,v.y,color,sc*(t.dash?.53:.18));if(t.dash)line(c,u.x,u.y,v.x,v.y,'#e3ffff',sc*.108);
   }
   c.globalAlpha=1;
   c.beginPath();c.ellipse(pos.x+1.9,pos.y+1.7,sc*.564,sc*.36,0,0,TAU);c.fillStyle=real?'#05091fba':'#05091f66';c.fill();
   c.beginPath();c.ellipse(pos.x,pos.y,sc*(real?.619:.469),sc*(real?.486:.339),0,0,TAU);
   c.lineWidth=real?2.38:1.14;c.strokeStyle=real?color:color+'7b';c.stroke();
   o.visible=true;o.mesh.visible=true;o.mesh.position.set(a.x,0,a.z);pose(o,a,dt,this.clock);
   if(!real)this.echoes.add(a);
   if(real&&a.owner===me&&s.phase==='play'){
    const f=pointer?.active?this.fromMouse(pointer.x,pointer.y,a):a.angle;
    const dx=Math.cos(f),dz=Math.sin(f),amt=E.guns[a.gun].range,dist=E.clip(this.tr,a.x,a.z,dx*amt,dz*amt)*amt;
    const from=this.xy(a,.79),to=this.xy({x:a.x+dx*dist,z:a.z+dz*dist},.79);
    if(pointer?.active){
     c.save();c.setLineDash([6,5]);line(c,from.x,from.y,to.x,to.y,'#dafeffb3',1.5);c.restore();
    }
    const x=from.x+dx*sc*1.56,y=from.y+dz*sc*1.56*this.cos;
    c.save();c.translate(x,y);c.rotate(f);path(c,[[-5,-4.8],[3,0],[-5,4.8]],'#0b1c2a',1.8,'#fff6bd');c.restore();
   }
  }
  for(const o of this.actors.values())if(!o.visible)o.prev=null;
  this.echoes.commit();
  this.gl.render(this.scene,this.cam);
  this.drawShots(s);
  for(const e of s.events)if(e.i>this.serial){
   this.serial=e.i;this.particles.push({...e,age:Math.max(0,s.tick-e.t)/E.HZ});
  }
  this.effects(dt,me);
  this.markers(s,me,focus);
 }

 drawSupply(s){
  if(!s.drops?.length||s.phase!=='play')return;
  const c=this.low,sc=this.scale,sz=clamp(sc*1.16,37,80);
  for(const v of s.drops){
   const loc=this.xy(v),item=E.items[v.kind];
   const y=loc.y-sc*.27-Math.sin(5*this.clock+v.id)*2.4;
   c.beginPath();c.ellipse(loc.x,loc.y,sc*.51,sc*.22,0,0,TAU);
   c.fillStyle='#060f24b0';c.fill();c.strokeStyle=item.color+'b2';c.lineWidth=1.4;c.stroke();
   c.drawImage(supplyBadge(v.kind),loc.x-sz/2,y-sz/2,sz,sz);
   const remaining=(v.until-s.frame)/(v.until-v.at);
   arc(c,loc.x,y,sz*.374,remaining,item.color,2.2);
   stroke(c,loc.x,y-sz*.433,item.name,clamp(sc*.31,11,17),item.color);
  }
 }
 drawCore(s){
  const core=s.core,c=this.low,sc=this.scale,clock=this.clock;
  this.gem.visible=false;
  if(!core||s.phase==='end')return;
  const v=this.xy(core),ready=s.frame>=core.open,owner=core.owner;
  const color=core.contest?'#ff866c':ready&&owner>=0?E.colors[owner]:'#ffcf56';
  const size=1.31*sc;
  c.save();c.translate(v.x,v.y);c.scale(1,this.cos);
  disc(c,0,0,size,ready?'#ffaa1037':'#ffcf5612',ready?color:color+'62',1.6);
  c.save();c.rotate(clock*.74);c.setLineDash([sc*.301,sc*.188]);disc(c,0,0,size+3,null,color,2.15);c.restore();
  glow(c,0,0,size,color,ready?.69:.235);
  if(ready){
   if(core.hold>0)arc(c,0,0,size-4,core.hold/E.CAPTURE,color,4.7);
   this.gem.visible=true;this.gem.position.set(core.x,.968+.11*Math.sin(clock*4),core.z);
   this.gem.children[0].rotation.y=clock*2.22;this.gem.children[1].rotation.set(.61,clock*2.23,.63);
  }else{
   path(c,[[0,-.43*sc],[.297*sc,0],[0,.43*sc],[-.297*sc,0],[0,-.43*sc]],'#ffda78',1.71,'#fcbd3855');
   arc(c,0,0,size-3,1-clamp((core.open-s.frame)/85,0,1),'#ffe994',3.05);
  }
  c.restore();
  if(s.phase==='play'&&!ready)stroke(c,v.x,v.y+.793*sc,((core.open-s.frame)/30).toFixed(1)+'s',clamp(sc*.283,11,17),'#ffe69f');
 }
 drawShots(s){
  const c=this.top,sc=this.scale;
  for(const a of s.bullets){
   const v=this.xy(a,.781),color=E.colors[a.owner],trail=a.gun===1?.023:.037,echo=a.src>=4;
   const x=v.x-a.vx*sc*trail,y=v.y-a.vz*sc*trail*this.cos;
   c.globalAlpha=echo?.69:1;
   line(c,x,y,v.x,v.y,color+'4f',sc*.203);line(c,x,y,v.x,v.y,color,sc*(echo?.075:.104));
   line(c,mix(x,v.x,.39),mix(y,v.y,.39),v.x,v.y,'#ffffef',sc*.043);
  }
  c.globalAlpha=1;
 }
 effects(dt,me){
  const c=this.top,sc=this.scale;
  for(const e of this.particles){
   const dur=e.type==='beam'?.246:e.type==='kill'||e.type==='core'||e.type==='pickup'?.85:e.type==='back'?.41:.234;
   const u=clamp(e.age/dur,0,1),ease=1-(1-u)**3;
   e.age+=dt;if(u>=1||!Number.isFinite(e.x))continue;
   const v=this.xy(e,.75),col=E.colors[e.owner]||'#ffdb81';
   c.globalAlpha=Math.min(1,(1-u)*2.15);
   if(e.type==='beam'||e.type==='back'){
    const beam=e.type==='beam',b=this.xy(beam?{x:e.tx,z:e.tz}:{x:e.ox,z:e.oz},.75);
    const w=(1-u)*(e.src>=4||e.echo?.68:1)*sc;
    line(c,v.x,v.y,b.x,b.y,col+'4a',.464*w);line(c,v.x,v.y,b.x,b.y,col,w*.216);
    line(c,v.x,v.y,b.x,b.y,'#fffceb',w*.08);
    if(!beam){
     disc(c,v.x,v.y,sc*ease*.984,null,col,2.3);
     disc(c,b.x,b.y,sc*(1-ease),null,col,1.8);
    }
   }else if(e.type==='kill'||e.type==='core'){
    c.save();c.globalAlpha*=1-ease*.72;
    const gold=e.type==='core',bright=gold?'#ffda61':col;
    for(let j=0;j<13;j++){
     const t=e.i+j*TAU/13,f=(j%2?.56:1.067)*ease*sc;
     const x=v.x+Math.cos(t)*f,y=v.y+Math.sin(t)*f;
     line(c,x,y,x+Math.cos(t)*sc*.18,y+Math.sin(t)*sc*.18,j%3?bright:'#fff',2.54*(1-u));
    }
    disc(c,v.x,v.y,ease*sc*.81,bright+'42',bright,1.28);
    c.restore();
    if(e.owner===me){
     stroke(c,v.x,v.y-sc*(.39+ease*.89),e.type==='core'?'核心 +3':(e.src>=4?'分身 ':'')+'+'+e.points,clamp(sc*.473,14,26),gold?'#ffdd61':'#afffff');
    }
    if(e.loser===me&&u<.28){
     c.globalAlpha=.24*(1-u/.28);c.fillStyle='#fc5050';c.fillRect(0,0,this.w,this.h);
    }
   }else if(e.type==='pickup'){
    const item=E.items[e.kind],pulse=item.id==='pulse';
    disc(c,v.x,v.y,sc*(pulse?5.5:1.28)*ease,item.color+'10',item.color,3*(1-u));
    if(e.owner===me){
     stroke(c,v.x,v.y-sc*(.85+ease*.97),item.name,clamp(sc*.422,13,23),item.color);
    }
   }else if(e.type==='chip'||e.type==='reform'){
    for(let j=0;j<4;j++)disc(c,v.x+Math.cos(j*1.59+e.i)*ease*sc*.38,v.y+Math.sin(j*1.59+e.i)*ease*sc*.31,(1-u)*2.34,'#ffcb7a');
   }else if(e.type==='dash')disc(c,v.x,v.y,sc*ease*.63,null,col,1.5);
  }
  c.globalAlpha=1;this.particles=this.particles.filter(e=>e.age<.9);
 }
 // Draw from recorded positions, so a seek produces the same path as playback.
 route(tape,id,frame){
  const c=this.top;
  c.save();c.beginPath();
  let prev=null;
  for(const s of tape){
   if(s.frame<frame-45)continue;
   if(s.frame>frame)break;
   const a=s.bodies.find(b=>b.id===id);
   if(a){
    const p=this.xy(a,.12);
    if(!prev||a.warp||E.sq(a,prev)>3.8)c.moveTo(p.x,p.y);
    else c.lineTo(p.x,p.y);
   }
   prev=a;
  }
  c.strokeStyle='#082435';c.lineWidth=6;c.stroke();
  c.strokeStyle='#ffeb93';c.lineWidth=3;c.stroke();c.restore();
 }
 markers(s,me,focus){
  const c=this.top,sc=this.scale,names=[];
  const bodies=s.bodies.slice().sort((a,b)=>(a.owner===me?-1:0)-(b.owner===me?-1:0));
  for(const a of bodies){
   const v=this.xy(a,.86),col=E.colors[a.owner],real=a.echo<0;
   if(a.blink>0){glow(c,v.x,v.y,.83*sc,'#ffe1ac',.17*a.blink)}
   if(a.shield>0){disc(c,v.x,v.y,.845*sc,col+'2a','#cffffe',1.81)}
   if(focus===a.id){
     c.save();c.beginPath();c.ellipse(v.x,v.y,.88*sc,.81*sc,this.clock,.01,TAU);
     c.strokeStyle='#fff5ac';c.lineWidth=2.1;c.setLineDash([sc*.35,sc*.14]);c.stroke();c.restore();
     if(!real)stroke(c,v.x,Math.max(19,v.y-sc*1.08),'分身 '+(a.echo+1),clamp(sc*.32,12,18),'#fff5ac');
    }
   if(!real){
    if(a.hp<a.max&&s.phase==='play'&&!s.bodies.some(b=>b.echo<0&&E.sq(a,b)<1.38)){
     const width=Math.max(12,sc*.38);c.fillStyle='#060d18b3';c.fillRect(v.x-width*.5,v.y-sc*.739,width,3);
     c.fillStyle=col;c.fillRect(v.x-width*.5,v.y-sc*.739,width*a.hp/a.max,2);
    }
    continue;
   }
   const owner=s.players[a.owner];
   if(owner.guard>0){
    arc(c,v.x,v.y,sc*.81,owner.guard/36,'#63edff',3.2);
    disc(c,v.x,v.y,sc*.79,'#4ddcff1c','#c9ffff80',1.1);
   }
   if(owner.rapid>0||owner.speed>0){
    const px=this.xy(a,.07),col=owner.rapid>0?'#ff885a':'#ffdc61';
    c.beginPath();c.ellipse(px.x,px.y,sc*.7,sc*.543,0,0,TAU);c.strokeStyle=col;c.lineWidth=2.2;c.stroke();
   }
   const w=clamp(sc*1.03,33,63),h=clamp(sc*.11,4.3,6.5),mine=a.owner===me;
   const x=clamp(v.x,w*.76,this.w-w*.76);
   let y=Math.max(24,v.y-sc*1.07);
   const base=y;
   for(let i=1;i<=5&&names.some(b=>Math.abs(x-b.x)<w*1.61&&Math.abs(y-b.y)<26);i++)y=base-i*27>=24?base-i*27:base+i*27;
   names.push({x,y});
   const full=mine?'你':s.players[a.owner].name;
   const name=Array.from(full).slice(0,5).join('');
   c.fillStyle='#071422';c.beginPath();c.roundRect(x-w*.5-2,y-2,w+4,h+4,3);c.fill();
   c.fillStyle=col;c.fillRect(x-w*.5,y,Math.max(0,w*a.hp/100),h);
   for(let k=1;k<4;k++)c.fillStyle='#0e2136',c.fillRect(x+w*(k*.25-.5),y,1,h);
   stroke(c,x,y-5,name,clamp(sc*.329,12,19),mine?'#ffffff':col);
   if(mine)path(c,[[x-5,y+h+3],[x+5,y+h+3],[x,y+h+9]],'#0c192b',1.5,'#fff');
  }
 }
}
