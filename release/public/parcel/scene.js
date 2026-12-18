import * as T from '../office/three.js';
const P=Parcel,{clamp,mix}=P,V=T.Vector3,PI=Math.PI,TAU=PI*2;
const ink=0x203051,night=0x384361,slate=0x64789a,pearl=0xfff6db,gold=0xffbd30,light=0xffec89,coral=0xf24740,sky=0x54dafa;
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
 constructor(){
  this.v=[];this.n=[];this.c=[];this.base=new T.Matrix4();
 }
 at(x,y,z,angle=0){
  this.base.makeRotationY(angle).setPosition(x,y,z);return this;
 }
 round(col,x,y,z,w,h,d,r=.09,rx=0,ry=0,rz=0){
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


const mirror=[-1,1];
const paint=[0x35be7b,0xf3841d,0x44cff5,0xa26af2,0xeb405c];
const accent=[0x0f664e,0xb13a19,0x247db9,0x5a41c4,0xa42249];
function tower(type,lvl){
 const c=paint[type],low=accent[type],metal=lvl===3?gold:lvl===2?0xb5d9e4:0x899bb6;
 const base=new Batch(),b=new Batch(),out=new T.Group(),h=.96+(lvl-1)*.12;
 base.tube(ink,0,.12,0,.68,.23,.96,0,0,10);
 base.tube(metal,0,.25,0,.63,.11,.94,0,0,10);
 base.tube(low,0,.43,0,.565,.35,.86);
 base.tube(c,0,.52,0,.53,h-.53,.88);
 base.tube(ink,0,h-.19,0,.55,.16,1.04);
 base.tube(metal,0,h-.09,0,.58,.11,.97);
 for(let i=0;i<8;i++){
  const a=i*PI/4;
  base.at(Math.sin(a)*.5,0,Math.cos(a)*.5,a);
  base.box(metal,0,.48,0,.085,.33,.075);
  if(lvl>1)base.box(lvl===3?gold:pearl,0,h-.07,0,.19,.22,.12);
 }
 const center=(col=ink,size=.43)=>b.orb(col,0,.1,0,size,size*.85,size);
 if(type===0){
  center(0x426d52);b.round(ink,0,.26,0,.29,.26,1.47);
  b.box(gold,0,.415,-.02,.17,.055,1.3);
  b.box(0x774125,0,.42,.41,1.32,.14,.16);
  for(const i of mirror){
   b.round(c,i*.52,.36,.28,.77,.23,.19,.075,0,i*.55);
   b.box(pearl,i*.45,.43,-.17,.056,.046,1.04,0,i*1.08);
   b.orb(gold,i*.85,.36,.075,.107);
   b.box(0x6cf6a6,i*.10,.51,-.44,.15,.12,.35,0,-i*.38);
  }
  b.tube(pearl,0,.52,.32,.044,1.05,1,PI/2);
  b.tube(0xc9fff1,0,.52,.76,.17,.32,.04,PI/2,0,5);
 }else if(type===1){
  for(let i=0;i<8;i++){
   const a=i*PI/4;b.orb(i%2?c:0xffa119,.31*Math.sin(a),.19,.31*Math.cos(a),.29,.51,.29);
  }
  b.tube(0x399458,0,.72,-.04,.11,.31,.65,0,.24);
  b.orb(0x8fce38,.20,.75,0,.24,.075,.124,0,0,-.36);
  const ang=PI/2-.29;
  b.tube(night,0,.32,.56,.315,.76,1.02,ang);
  b.tube(gold,0,.395,.82,.37,.23,1.02,ang);
  b.tube(ink,0,.43,.942,.29,.045,1,ang);
  b.tube(0x14172b,0,.44,.97,.208,.034,1,ang);
  for(const i of mirror)b.orb(gold,i*.55,.15,0,.11,.155,.155);
 }else if(type===2){
  b.tube(low,0,.09,0,.46,.18,.68);
  b.ring(pearl,0,.13,0,.39,.045,PI/2);
  b.tube(0x3fcaf5,0,.36,0,.16,.53,2.39,0,0,6);
  b.tube(0x97fffe,0,.91,0,.386,.56,.015,0,0,6);
  for(let i=0;i<5;i++){
   const a=i*TAU/5;b.at(Math.sin(a)*.432,.19,Math.cos(a)*.432,a);
   b.tube(0x77e9ff,0,.095,0,.154,.49,.02,.4,0,5);
  }
 }else if(type===3){
  b.tube(ink,0,.34,0,.22,.7,.92);
  for(let i=0;i<3;i++)b.tube(i===1?pearl:c,0,.15+.16*i,0,.39,.093,.95);
  b.orb(c,0,.75,0,.37);
  b.ring(0xffda63,0,.74,0,.52,.066,1,0,-.55);
  b.orb(0xfff7ff,-.125,.94,.2,.102);
  for(const i of mirror){
   b.tube(low,i*.4,.23,0,.08,.57,.94,0,-i*.39);
   b.orb(gold,i*.515,.49,0,.135);
  }
 }else{
  b.round(c,0,.18,-.15,.82,.59,.98,.17);
  b.tube(ink,0,.24,.74,.156,1.37,1,1.49);
  b.tube(pearl,0,.286,1.19,.20,.43,1.03,1.49);
  b.tube(ink,0,.309,1.421,.139,.055,1,1.49);
  b.round(pearl,0,.44,-.17,.42,.19,.8,.087);
  b.tube(night,0,.57,-.12,.158,.58,1.18,PI/2);
  b.tube(sky,0,.57,.175,.13,.066,1,PI/2);
  for(const i of mirror){
   b.round(gold,i*.42,.32,-.42,.18,.21,.73,.076,-.18,-.33*i);
   b.orb(ink,i*.38,.124,0,.1,.21,.21);
  }
 }
 const gun=b.mesh(matte);
 gun.position.y=h;out.add(base.mesh(),gun);
 return out;
}


const sizeOf={rush:.75,puff:.81,mini:.61,split:.92,tank:1,haste:1,boss:1.51,gold:.8};
function monster(kind){
 const b=new Batch(),fur=P.units[kind].color,boss=kind==='boss',rush=kind==='rush',rhino=kind==='tank',mush=kind==='split'||kind==='mini',mage=kind==='haste',puff=kind==='puff';
 const skin=mush?0xffdb9c:fur;
 const pair=new T.Group(),limb=new Batch();
 limb.orb(rhino?ink:skin,0,0,.024,.167,.159,.205);
 const foot=limb.mesh(matte);pair.add(foot,foot.clone());
 b.orb(skin,0,0,0,.501,rhino?.424:.49,.45,0,0,0,14);
 if(!mush)b.orb(rhino?slate:pearl,0,-.184,.313,.312,.245,.154);
 for(const i of mirror){
  b.orb(skin,.464*i,-.115,0,.139,.179,.173,0,0,.54*i);
  const x=.177*i;
  b.orb(ink,x,.075,.406,.073,.102,.047);
  b.orb(0xffffff,x-.012,.106,.448,.028);
  if(!boss&&!rhino)b.orb(0xff9087,i*.323,-.044,.327,.073,.041,.042);
  if(rhino||boss)b.round(ink,x,.204,.427,.243,.085,.061,.025,0,0,.32*i);
  if(rush){
   b.orb(fur,i*.245,.51,-.118,.146,.412,.134,-.42,0,-.3*i);
   b.orb(0xffdbcc,i*.249,.536,-.009,.083,.315,.087,-.40,0,-.3*i);
  }else if(puff||boss||mage){
   b.tube(boss?pearl:gold,i*.421,.345,-.046,.158,.39,.13,0,-i*.68);
   b.tube(boss?gold:pearl,i*.532,.522,-.046,.074,.21,.03,0,-i*.36);
  }
 }
 b.orb(ink,0,-.079,.458,.084,.061,.039);
 b.orb(coral,0,-.103,.487,.052,.026,.016);
 if(mush){
  b.orb(fur,0,.293,0,.63,.445,.618,0,0,0,14);
  b.orb(pearl,0,.566,.429,.128,.109,.122);
  for(let i=0;i<5;i++){
   const a=i*TAU/5+.77;
   b.orb(pearl,.541*Math.sin(a),.466,.538*Math.cos(a),.09,.085,.087);
  }
  b.orb(pearl,-.14,.695,-.081,.164,.067,.157);
 }else if(boss||rhino){
  b.orb(boss?0x822446:night,0,.247,-.11,.523,.32,.472);
  for(const i of mirror){
   b.round(rhino?0xb4ccdc:0x992644,i*.48,.042,-.023,.295,.328,.512,.075,0,0,-i*.42);
   b.tube(pearl,i*.506,.259,-.054,.089,.253,.025,0,-i*.51);
  }
  if(rhino){
   b.orb(0xa4b3ca,0,-.123,.408,.278,.17,.131);
   b.tube(pearl,0,.09,.503,.13,.438,.04,.57);
   b.round(0xb8cedc,0,.33,-.022,.135,.47,.88,.066,.1);
   for(const i of mirror)b.orb(ink,i*.09,-.116,.535,.034);
  }else{
   b.tube(gold,0,.531,0,.291,.239,1.24);
   b.tube(0x9e1547,0,.64,0,.279,.09,1);
   for(let i=0;i<6;i++){
    const a=TAU*i/6;
    b.tube(gold,Math.cos(a)*.306,.73,Math.sin(a)*.306,.129,.267,.1);
   }
   b.orb(sky,0,.592,.312,.101,.099,.052);
   for(const i of mirror)b.tube(pearl,i*.148,-.109,.458,.028,.156,2.51);
  }
 }else if(mage){
  b.tube(0x3c2671,0,.343,-.02,.506,.103,.99);
  b.tube(0x6335b3,0,.602,-.055,.354,.553,.1,-.2);
  b.orb(gold,0,.849,-.117,.098);
  b.tube(gold,.273,-.125,.521,.091,.471,1.8,1.52,0,9,.32);
  b.tube(0xba5b24,.339,-.109,.755,.135,.047,1,1.52);
 }else if(kind==='gold'){
  b.ring(light,0,.56,0,.307,.048,PI/2);
  b.orb(light,-.2,.283,.217,.089);
 }else {
  b.tube(coral,0,-.252,0,.449,.135,.961);
  b.round(coral,-.29,-.256,-.446,.243,.116,.811,.04,-.18,.62);
  if(puff){
   b.orb(night,0,.376,-.011,.366,.183,.334);
   b.orb(ink,0,.317,.274,.296,.056,.253);
   b.round(gold,0,.418,.295,.184,.114,.054,.023);
  }else b.round(gold,0,.273,.347,.49,.072,.084,.03);
 }
 pair.add(b.mesh(matte));pair.scale.setScalar(sizeOf[kind]);
 return pair;
}
function pose(m,phase,hop=1){
 const [left,right,body]=m.children,step=Math.sin(phase)*hop;
 left.position.set(-.21,.15+Math.max(0,step*.136),step*.163);
 right.position.set(.21,.15+Math.max(0,-step*.136),-step*.163);
 body.position.y=.601+Math.abs(step)*.1;body.rotation.z=step*.092;
 body.rotation.x=-.28+step*.04;
}
function postage(b,w=1){
 b.round(0xfbb657,0,.43*w,0,w,.852*w,.86*w,.055);
 b.box(coral,0,.437*w,0,.191*w,.869*w,.883*w);
 b.box(0xffdf91,0,.433*w,0,1.013*w,.137*w,.872*w);
 b.box(pearl,.263*w,.596*w,.448*w,.271*w,.163*w,.03,0,0,.12);
}
const themes=[
 {sky:'#64c8ee',low:'#d1fff8',grass:0x8dce59,edge:0x69b445,rock:0xb56545,dark:0x87493d,road:0xf7cf91,trim:0xd38a50,line:0xffe0a2,
  leaf:[0x228969,0x41b458,0x6ac847],bud:[0xff6a56,0xffeb68,0xfff4e3],dirt:0x8bcb4b},
 {sky:'#7e9eed',low:'#ffe5ee',grass:0xfef0e5,edge:0xb6deee,rock:0xa77cae,dark:0x79548b,road:0xf3ae81,trim:0xd57c87,line:0xffd7b0,
  leaf:[0xf16e89,0x65c3c5,0xffacc9],bud:[0xf27092,0xc997cc,0xf98464],dirt:0xfbd6d3},
 {sky:'#272658',low:'#6278b7',grass:0x307b7a,edge:0x245e74,rock:0x444576,dark:0x303258,road:0xb791bf,trim:0x7e5b9b,line:0xd7bad9,
  leaf:[0x19466a,0x186479,0x24978e],bud:[0x50fff5,0xf3ff53,0xe991f1],dirt:0x2e6f71}
];



function road(ctx,tr,t){
 const random=P.random(72206);
 const color=n=>'#'+n.toString(16).padStart(6,'0');
 ctx.save();
 const grass=ctx.createLinearGradient(0,-6.65,0,6.65);
 grass.addColorStop(0,'#1a523c22');grass.addColorStop(.39,'#d7ffde0a');grass.addColorStop(.73,'#379d5b09');grass.addColorStop(1,'#06584624');
 ctx.fillStyle=grass;ctx.fillRect(-10.64,-6.65,21.28,13.3);
 for(let i=0;i<470;i++){
  ctx.beginPath();ctx.fillStyle=i%2?'#01522f10':'#fffcd926';
  ctx.arc(random()*21.3-10.65,random()*13.3-6.65,.033+random()*.14,0,TAU);ctx.fill();
 }
 ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
 for(const v of tr.path)ctx.lineTo(v.x,v.z);
 const stripe=(w,c)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()};
 // Rounded joins avoid overlapping triangles on the inside of tight bends.
 stripe(1.79,'#431e3324');stripe(1.684,color(t.trim));stripe(1.554,color(t.line));stripe(1.374,color(t.road));
 ctx.setLineDash([.23,.43]);ctx.lineCap='butt';stripe(1.329,'#fff7bb20');ctx.setLineDash([]);
 for(let i=.08;i<tr.len-.3;i+=.114){
  const p=tr.at(i),r=(random()-.5)*1.331;
  ctx.save();ctx.translate(p.x+r*p.dz,p.z-r*p.dx);ctx.rotate(random()*PI);
  ctx.fillStyle=random()>.6?'#ffffff60':'#61281818';
  ctx.beginPath();ctx.roundRect(-.054,-.037,.04+random()*.116,.063,.024);ctx.fill();ctx.restore();
 }
 for(let i=2.02;i<tr.len-1.6;i+=5.92){
  const p=tr.at(i);ctx.save();ctx.translate(p.x,p.z);ctx.rotate(Math.atan2(p.dz,p.dx));
  ctx.strokeStyle='#fff5ce';ctx.lineWidth=.14;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(-.117,-.307);ctx.lineTo(.16,0);ctx.lineTo(-.117,.307);ctx.stroke();ctx.restore();
 }
 ctx.restore();
}

function postOffice(b,x,z){
 b.at(x,.04,z,-.24);
 b.round(0xad5740,0,.20,0,2.15,.36,1.94,.13);
 b.round(0xffdf94,0,.91,0,1.87,1.43,1.7,.08);
 for(const i of mirror){
  b.round(0xdd4935,i*.574,1.846,0,1.502,.25,2.17,.07,0,0,-i*.598);
  b.round(coral,i*.559,1.95,0,1.42,.20,1.951,.073,0,0,-i*.598);
  for(let u=-1;u<=1;u+=.4)b.tube(0xff6c3f,i*.57,1.994,u,.059,1.42,1,0,i*.97);
  b.box(0xae5330,.87*i,.89,.825,.132,1.311,.145);
  b.round(ink,i*.94,.968,0,.058,.72,.802,.024);
  b.round(sky,i*.976,.976,0,.031,.591,.705,.014);
  b.box(pearl,i*.999,.976,0,.038,.648,.073);
 }
 b.box(0xffd66c,0,1.694,.534,1.184,1.184,.63,0,0,.785);
 b.round(0x693e38,0,.674,.841,.82,1.14,.148,.061);
 b.round(0x257a9f,0,.666,.925,.642,1.026,.067,.033);
 b.orb(gold,.18,.643,.981,.078);
 b.round(ink,0,1.591,.994,1.16,.746,.141,.067);
 b.round(pearl,0,1.59,1.076,.973,.587,.042,.022);
 for(const i of mirror)b.box(coral,.208*i,1.682,1.11,.542,.074,.04,0,0,.496*i);
 b.round(ink,.48,2.61,-.646,.062,1.615,.076,.024);
 b.round(coral,.88,3.099,-.646,.86,.13,.59,.049,.42,0,.045);
 b.orb(gold,.48,3.413,-.646,.105);
 b.clear();
}
function gate(b,x,z){
 b.at(x,0,z);
 for(const i of mirror){
  b.round(0x453f58,0,.762,i*.976,.51,1.564,.48,.074);
  b.round(0x597798,0,1.07,i*.976,.57,.929,.543,.068);
  for(let j=0;j<2;j++)b.box(0xffbd38,0,.974+j*.271,i*.976,.586,.132,.566);
 }
 b.round(ink,0,1.769,0,.696,.632,2.618,.122);
 b.round(0x416489,0,1.905,0,.723,.435,2.631,.102);
 b.round(gold,0,2.131,0,.561,.053,2.334,.021);
 b.at(x,2.158,z,-.35);postage(b,.873);b.clear();
}
function makeField(tr){
 const map=tr.id,t=themes[map],b=new Batch(),rng=P.random(718925+map);
 const choice=a=>a[Math.floor(rng()*a.length)],isNight=map===2;
 const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=1280;
 const ctx=canvas.getContext('2d');ctx.scale(canvas.width/21.28,canvas.height/13.3);ctx.translate(10.64,6.65);
 function shade(x,z,w,h=w*.7,amount=.26){
  ctx.save();ctx.translate(x+.068,z+.084);ctx.scale(w,h);
  const grad=ctx.createRadialGradient(0,0,.022,0,0,1);
  grad.addColorStop(0,'rgba(20,18,33,'+amount+')');grad.addColorStop(.53,'rgba(17,30,36,'+amount*.66+')');grad.addColorStop(1,'rgba(17,31,32,0)');
  ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 b.round(t.dark,0,-1.01,0,20.81,1.744,12.86,.835);
 b.round(t.rock,0,-.804,0,21.063,1.39,13.17,.69);
 b.round(t.edge,0,-.35,0,21.391,.63,13.43,.314);
 b.round(t.grass,0,-.185,0,21.43,.364,13.45,.181);
 for(let i=-9;i<=9;i++){
  const d=.32+rng()*.32;
  b.rock(i%2?t.rock:t.dark,i*1.04,-.955,6.17,.75,d+.24,.441);
  if(rng()>.45)b.tube(t.edge,i+.13,-.492,6.653,.157,.428,.74,0,0,8);
 }
 road(ctx,tr,t);
 for(let s=1;s<tr.len-.9;s+=.48+rng()*.35){
  const v=tr.at(s);b.at(v.x,.045,v.z,Math.atan2(v.dx,v.dz));
  if(rng()<.63)continue;
  if(rng()>.44)b.round(map===2?0xcaa6dc:0xffdfad,(rng()>.5?1:-1)*.728,.025,0,.17,.096,.22+rng()*.206,.044);
 }
 b.clear();
 const start=tr.at(0),end=tr.at(tr.len);
 shade(start.x,start.z,1.11,1.59);shade(end.x,end.z,1.63,1.34,.49);
 gate(b,start.x,start.z);postOffice(b,end.x,end.z);
 for(let i=0;i<3;i++){
  b.at(start.x+.214+i*.553,0,start.z>1?start.z+1.68:start.z-1.685,rng()*.53);
  postage(b,.49+rng()*.17);b.clear();
 }
 for(const a of tr.slots){
  const {x,z}=a;
  shade(x,z,1.043,.996,.53);
  b.tube(map===2?0x45547b:0xa4845b,x,.067,z,.774,.173,1.01,0,0,12);
  b.tube(map===2?0x7e97af:0xffedbf,x,.157,z,.768,.141,.912,0,0,12);
  b.tube(map===2?0x526482:0xdbbd8e,x,.236,z,.604,.028,1,0,0,12);
  b.tube(map===2?0x566996:0xe7cf9a,x,.254,z,.552,.019,1,0,0,12);
  for(const i of mirror)b.round(0xfffbe2,x,.291,z,.658,.071,.198,.031,0,i<0?0:PI/2);
 }
 const distPts=[];for(let i=0;i<=tr.len;i+=.423)distPts.push(tr.at(i));
 const objects=[{...start,r:1.527},{...end,r:1.474}];
 const safe=(v,r)=>!distPts.some(p=>(p.x-v.x)**2+(p.z-v.z)**2<(r+.855)**2)
    &&!tr.slots.some(p=>P.dist(v,p)<r+1.086)&&!objects.some(p=>P.dist(v,p)<p.r+r);
 function tree(x,z,h,seed){
  const leaf=choice(t.leaf);
  b.tube(0x854631,x,.264*h,z,.119*h,.638*h,.82);
  if(map===1){
   b.orb(leaf,x,.91*h,z,.546*h,.637*h,.55*h);
   b.orb(0xfffaf0,x,1.265*h,z,.474*h,.356*h,.477*h);
   b.orb(0xff4b72,x+.017,1.616*h,z,.107*h);
  }else if(seed>.51){
   b.tube(t.leaf[0],x,.733*h,z,.654*h,.954*h,.1,0,0,8);
   b.tube(leaf,x,1.033*h,z,.542*h,.861*h,.1,0,0,8);
   b.tube(t.leaf[2],x,1.359*h,z,.406*h,.823*h,.05,0,0,8);
  }else {
   b.orb(t.leaf[0],x,.658*h,z,.639*h,.524*h,.592*h);
   b.orb(leaf,x,.979*h,z,.587*h,.619*h,.59*h,-.46);
   b.orb(t.leaf[2],x-.25*h,1.169*h,z+.16*h,.309*h,.358*h,.347*h,.46);
   for(let j=0;j<3;j++)b.orb(choice(t.bud),x+(rng()-.5)*h,h*(.718+rng()*.476),z+.402*h,.074*h);
  }
 }
 for(let i=0;i<370;i++){
  const z=(rng()-.5)*12.34,x=(rng()-.5)*20.06;
  if(Math.abs(z)<4.9&&Math.abs(x)<8.7&&rng()>.09)continue;
  const v={x,z},r=.263+rng()*.421;
  if(!safe(v,r)||z>3&&tr.slots.some(s=>Math.abs(s.x-x)<1&&z-s.z<1.7&&z>s.z))continue;
  shade(x,z,r*1.775,r*1.42,.41);
  if(r>.415)tree(x,z,r*(z>3?1.32:1.985),rng());
  else {
   b.rock(t.leaf[1],x,.21,z,r,.354,r);
   b.rock(t.leaf[2],x-.296,.13,z-.074,r*.868,.264,r*.868);
   b.orb(choice(t.bud),x,.469,z+.105,.101);
  }
  objects.push({x,z,r});
 }
 for(let i=0;i<500;i++){
  const z=(rng()-.5)*12.84,x=(rng()-.5)*20.81;
  if(!safe({x,z},.033))continue;
  if(i%4){
   b.tube(t.dirt,x,.003,z,.077+rng()*.123,.003,.97,0,0,6);
   if(i%3===0)for(const j of mirror)b.tube(t.leaf[2],x+j*.041,.094,z,.042,.202,.03,0,j*-.433,4);
  }else{
   const s=.047+rng()*.072;
   b.tube(t.leaf[1],x,s,z,.029,s*2);b.orb(choice(t.bud),x,s*2,z,s,s*.847,s,0,0,0,6);
   b.orb(light,x,s*2.621,z,.036,undefined,undefined,0,0,0,6);
  }
 }
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 const ao=new T.Mesh(new T.PlaneGeometry(21.28,13.3),new T.MeshBasicMaterial({map:texture,depthWrite:false,transparent:true}));
 ao.rotation.x=-PI/2;ao.position.y=.046;ao.renderOrder=1;
 const obj=new T.Group();obj.add(b.mesh(),ao);
 return obj;
}

function lightScene(scene,map=0){
 scene.add(new T.HemisphereLight(0xfffcf5,0xffd9cb,1.71));
 const sun=new T.DirectionalLight(map===2?0xe1eaff:0xfff1d4,1.72);sun.position.set(-18,37,9);scene.add(sun);
 const edge=new T.DirectionalLight(0xc4f4ff,.91);edge.position.set(7,13,-13);scene.add(edge);
}
function cloudBank(c,w,h,map){
 const rng=P.random(12763),t=themes[map],grad=c.createLinearGradient(0,0,0,h);
 grad.addColorStop(0,t.sky);grad.addColorStop(1,t.low);c.fillStyle=grad;c.fillRect(0,0,w,h);
 const night=map===2;
 if(night)for(let i=0;i<103;i++){
  c.fillStyle='rgba(255,246,218,'+(.31+rng()*.68)+')';
  c.fillRect(rng()*w,rng()*h,1.87,1.87);
 }
 for(let i=0;i<36;i++){
  const x=rng()*w,y=rng()*h,s=w*(.011+.032*rng());
  c.fillStyle='rgba(252,254,255,'+(night?.045:.1+rng()*.18)+')';
  c.beginPath();for(let j=-1;j<=1;j++){
   const r=(j===0?1.12:.61)*s;
   c.moveTo(x+s*j+r,y);c.ellipse(x+s*j,y,r,r*.82,0,0,TAU);
  }c.fill();
 }
}
function shadow(){
 const c=document.createElement('canvas');c.width=c.height=64;
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,.5,32,32,31.95);
 g.addColorStop(0,'rgba(27,21,53,.66)');g.addColorStop(.56,'rgba(57,21,12,.33)');g.addColorStop(1,'rgba(57,21,12,0)');
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
 const plane=new T.Mesh(new T.PlaneGeometry(1.46,1.13),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),depthWrite:false,transparent:true}));
 plane.rotation.x=-PI/2;plane.renderOrder=2;return plane;
}
export class ParcelBoard{
 constructor(ground,canvas,fx,mini){
  this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  this.renderer.setClearColor(0x000000,0);this.ground=ground;this.fx=fx;this.ctx=fx.getContext('2d');this.mini=mini;
  this.camera=new T.OrthographicCamera(-11,11,6.5,-6.5,.3,120);
  this.camera.position.set(0,32,20.5);this.camera.lookAt(0,0,0);this.camera.updateMatrixWorld();
  this.cos=32/Math.hypot(32,20.5);this.sin=20.5/Math.hypot(32,20.5);
  this.models={};this.shade=shadow();
  this.icons=this.portraits();
 }
 model(k){
  if(!this.models[k])this.models[k]=k[0]==='T'?tower(+k[1],+k[2]):monster(k);
  return this.models[k].clone();
 }
 portraits(){
  const scene=new T.Scene();lightScene(scene);
  const cam=new T.OrthographicCamera(-1,1,1,-1,.1,30);
  const renderer=this.renderer;renderer.setSize(160,160,false);
  const picture=(k,isTower)=>{
   const model=this.model(k);
   if(!isTower)pose(model,.77);
   model.rotation.y=isTower?-.695:-.315;
   const bounds=new T.Box3().setFromObject(model,true),center=bounds.getCenter(new V());
   const size=bounds.getSize(new V()),m=Math.max(size.x,size.y)*.552;
   model.position.sub(center);scene.add(model);
   cam.position.set(0,isTower?5.84:3.5,9);cam.lookAt(0,0,0);
   cam.left=cam.bottom=-m;cam.right=cam.top=m;cam.updateProjectionMatrix();
   renderer.render(scene,cam);scene.remove(model);
   return renderer.domElement.toDataURL('image/png');
  };
  return {towers:P.towers.map((_,i)=>picture('T'+i+'1',true)),units:Object.fromEntries(Object.keys(P.units).map(k=>[k,picture(k,false)]))};
 }
 prepare(map){
  this.previous=null;this.bodies=new Map();this.turrets=[];this.bursts=[];this.clock=0;
  this.miniAt=NaN;this.scene=new T.Scene();lightScene(this.scene,map);
  if(this.tr?.id!==map){
   if(this.back)this.back.traverse(o=>{
    if(o.isMesh){o.geometry.dispose();if(o.material.map){o.material.map.dispose();o.material.dispose()}}
   });
   this.tr=P.board(map);this.back=new T.Scene();lightScene(this.back,map);
   this.back.add(makeField(this.tr));this.w=0;
  }
  this.resize();
 }
 resize(){
  if(!this.tr)return;
  const w=this.fx.clientWidth,h=this.fx.clientHeight;
  if(w<5||h<5)return;
  if(this.w===w&&this.h===h)return;
  const pixel=Math.min(1.65,Math.max(1,devicePixelRatio),Math.sqrt(2600000/(w*h)));
  const scale=this.scale=Math.min(w/22.33,h/13.18),cam=this.camera;
  this.w=w;this.h=h;cam.left=-w*.5/scale;cam.right=-cam.left;cam.top=h*.5/scale;cam.bottom=-cam.top;
  cam.updateProjectionMatrix();
  this.renderer.setPixelRatio(pixel);this.renderer.setSize(w,h,false);
  this.fx.width=this.ground.width=Math.floor(w*pixel);
  this.fx.height=this.ground.height=Math.floor(h*pixel);
  this.ctx.setTransform(pixel,0,0,pixel,0,0);
  const ctx=this.ground.getContext('2d');ctx.setTransform(pixel,0,0,pixel,0,0);cloudBank(ctx,w,h,this.tr.id);
  // The fixed camera lets all map geometry be rendered once per resize.
  this.renderer.render(this.back,cam);ctx.drawImage(this.renderer.domElement,0,0,w,h);
 }
 xy(p,height=0){return {x:this.w*.5+p.x*this.scale,y:this.h*.5+(p.z*this.cos-height*this.sin)*this.scale}}
 pad(i,h=.31){return this.xy(this.tr.slots[i],h)}
 moveUnits(p,s,dt){
  const set=new Set(),scene=this.scene;
  for(const m of p.enemies){
   let obj=this.bodies.get(m.id);
   if(!obj){
    const mesh=this.model(m.kind),shade=this.shade.clone();
    const u=sizeOf[m.kind];shade.scale.set(u,u,1);scene.add(mesh,shade);
    obj={mesh,shade,s:m.s,kind:m.kind,id:m.id,phase:m.id*12.51};this.bodies.set(m.id,obj);
   }
   const frozen=m.ice>s.time,ds=(m.s-obj.s)*(1-Math.exp(-dt*28));
   obj.s+=ds;
   const v=this.tr.at(obj.s);
   const side=m.kind==='boss'?0:Math.sin(m.id*4.8)*.217;
   v.x+=side*v.dz;v.z-=side*v.dx;
   obj.mesh.position.set(v.x,.083,v.z);obj.shade.position.set(v.x+.038,.067,v.z+.036);
   const target=Math.atan2(v.dx,v.dz)*.72;
   obj.mesh.rotation.y=mix(obj.mesh.rotation.y,target,Math.min(1,dt*13));
   if(!frozen)obj.phase+=ds*3.1+dt*.9;
   pose(obj.mesh,obj.phase,frozen?.04:1);obj.data=m;set.add(m.id);
  }
  for(const [id,obj] of this.bodies)if(!set.has(id)){
   scene.remove(obj.mesh,obj.shade);this.bodies.delete(id);
  }
 }
 towers(p,dt){
  for(let i=0;i<p.towers.length;i++){
   const s=this.tr.slots[i],t=p.towers[i],o=this.turrets[i];
   if(o&&(!t||o.type!==t.type||o.lvl!==t.lvl)){
    this.scene.remove(o.mesh);this.turrets[i]=null;
   }
   if(!t)continue;
   if(!this.turrets[i]){
    const mesh=this.model('T'+t.type+t.lvl),head=mesh.children[1];
    mesh.position.set(s.x,.26,s.z);this.scene.add(mesh);
    this.turrets[i]={type:t.type,lvl:t.lvl,mesh,head,height:head.position.y,spring:1,kick:0};
   }
   const v=this.turrets[i],a=v.head.rotation.y,delta=t.aim-a;
   v.head.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*28));
   v.kick=Math.max(0,v.kick-dt*7);v.spring=Math.max(0,v.spring-dt*4.3);
   v.head.position.y=v.height-v.kick*.165+(t.type===2||t.type===3?.078*Math.sin(this.clock*3.4+i):0);
   v.mesh.scale.y=1+Math.sin(v.spring*PI)*.22;
  }
 }
 record(events,id,s){
  for(const e of events){
   if(e.seat!==id)continue;
   const track=this.tr;
   if(e.type==='shot'){
    const gun=this.turrets[e.slot];if(!gun)continue;
    gun.kick=1;const chain=[];
    for(const i of e.chain){
     const enemy=this.bodies.get(i);
     if(enemy)chain.push(track.at(enemy.s));
     else {
      const end=s.events.find(x=>x.idKilled===i);
      if(end)chain.push(track.at(end.s));
     }
    }
    this.bursts.push({...e,from:track.slots[e.slot],height:gun.height+.63,to:track.at(e.s),age:0,duration:[.174,.325,.398,.252,.173][e.k],chain});
   }else if(['kill','leak','freeze','upgrade','build','sell','arrive'].includes(e.type)){
    this.bursts.push({...e,at:e.type==='leak'?track.at(track.len):e.slot!=null?track.slots[e.slot]:track.at(e.s||0),age:0,duration:e.type==='freeze'?1.12:.73});
   }
  }
 }
 draw(s,id,target,events,dt,selection){
  this.clock+=dt;
  if(this.previous!==id){
   this.previous=id;this.bursts.length=0;
   for(const v of this.turrets)if(v)this.scene.remove(v.mesh);
   this.turrets=[];
  }
  const p=s.players[id];this.towers(p,dt);this.moveUnits(p,s,dt);this.record(events,id,s);
  this.renderer.render(this.scene,this.camera);
  const c=this.ctx;c.clearRect(0,0,this.w,this.h);c.lineCap='round';c.lineJoin='round';
  this.ambient(c);this.rings(c,p,selection);this.bars(c,s);this.sparks(c,dt);
  if(s.time!==this.miniAt||target?.id!==this.miniId||s.phase==='plan'){
   this.miniId=target?.id;this.miniAt=s.time;this.radar(target,s);
  }
 }

 ambient(c){
  if(this.tr.id!==2)return;
  const sc=this.scale,time=this.clock;
  c.save();
  for(let i=0;i<36;i++){
   const u=i*376.27,angle=.58*time+u;
   const pos=this.xy({x:Math.cos(u*3.27)*9.97+Math.sin(angle)*.22,z:Math.cos(u)*5.82+Math.sin(angle*1.6)*.21},.49+.22*Math.sin(angle));
   const r=sc*(.15+.046*Math.sin(u*.75+time*2.08)),g=c.createRadialGradient(pos.x,pos.y,0,pos.x,pos.y,r);
   g.addColorStop(0,'rgba(255,255,181,.95)');g.addColorStop(.20,'rgba(224,255,131,.7)');g.addColorStop(1,'rgba(135,255,128,0)');
   c.fillStyle=g;c.fillRect(pos.x-r,pos.y-r,r*2,r*2);
  }
  c.restore();
 }
 rings(c,p,{slot,kind,hover,over}){
  const sc=this.scale;
  for(let i=0;i<p.towers.length;i++){
   const t=p.towers[i],point=this.pad(i);
   if(t&&t.lvl>1){
    const y=point.y+.35*sc,r=Math.max(3.6,.092*sc);
    for(let j=0;j<t.lvl;j++){
     const x=point.x+(j-(t.lvl-1)*.5)*r*2.5;
     c.beginPath();for(let a=0;a<10;a++){
      const h=(a%2?.55:1)*r,f=TAU*a/10;
      c.lineTo(x+Math.sin(f)*h,y-Math.cos(f)*h);
     }
     c.closePath();c.strokeStyle='#62361b';c.lineWidth=2.5;c.stroke();c.fillStyle='#ffea68';c.fill();
    }
   }
   if((!t&&kind>=0)||i===hover||i===slot){
    c.beginPath();c.ellipse(point.x,point.y,.76*sc,.76*sc*this.cos,0,0,TAU);
    c.fillStyle=i===slot||i===hover?'#f7ffae62':'#beffea24';c.fill();
    c.strokeStyle=i===slot||i===hover?'#ffff9d':'rgba(255,255,255,.94)';
    c.lineWidth=i===slot||i===hover?3.4:1.9;c.stroke();
   }
  }
  const index=slot>=0?slot:hover;
  if(index<0)return;
  const obj=p.towers[index],k=obj?.type??(over>=0?over:kind);
  if(k<0)return;
  const spot=this.pad(index,.09),r=P.statsFor(k,obj?.lvl||1).range*sc;
  c.beginPath();c.ellipse(spot.x,spot.y,r,r*this.cos,0,0,TAU);
  c.fillStyle='#127fbb34';c.fill();c.setLineDash([8,6]);
  c.strokeStyle='#ffffffed';c.lineWidth=2.35;c.stroke();c.setLineDash([]);
 }
 bars(c,s){
  const sc=this.scale;
  const labels=[];
  for(const obj of this.bodies.values()){
   const m=obj.data,frozen=m.ice>s.time,slow=m.chill>s.time,isBoss=m.kind==='boss',mailed=m.from>=0,k=sizeOf[m.kind];
   const p=this.xy(obj.mesh.position,.09),pt=this.xy(obj.mesh.position,1.55*k);
   if(frozen||slow||m.aura||mailed){
    c.beginPath();c.ellipse(p.x,p.y,.589*k*sc,.381*k*sc,0,0,TAU);
    c.strokeStyle=frozen||slow?'#abfbff':m.aura?'#fffb7b':'#ff4c54';
    c.lineWidth=frozen?4:1.85;c.stroke();
    if(frozen){
     c.fillStyle='#b6f6ff77';c.beginPath();c.arc(pt.x,p.y-.38*k*sc,.643*k*sc,0,TAU);c.fill();
     c.strokeStyle='#ecffff';c.lineWidth=1.7;c.stroke();
    }
   }
   if(!mailed&&!isBoss&&m.hp>=m.max)continue;
   const w=clamp(sc*(isBoss?1.14:.57),isBoss?32:14,68),h=isBoss?6:3,x=Math.floor(pt.x-w*.5);
   let y=Math.floor(pt.y-k*sc*.18);
   for(let n=0;n<4&&labels.some(b=>Math.abs(x-b.x)<w*.89&&Math.abs(y-b.y)<h+3);n++)y-=h+4;
   labels.push({x,y});
   c.fillStyle='#1d273d';c.fillRect(x-1.5,y-1.5,w+3,h+3);
   c.fillStyle=frozen?'#3fe4ff':mailed||isBoss?'#ff5367':'#89f16d';c.fillRect(x,y,Math.ceil(w*Math.max(0,m.hp/m.max)),h);
   if(isBoss)this.label(c,pt.x,y-5,'暴君',Math.max(12,sc*.334),'#ffe375');
  }
 }
 label(c,x,y,word,size,color){
  c.font='1000 '+size+'px "Microsoft YaHei UI",Arial,sans-serif';c.textAlign='center';c.lineWidth=3.45;
  c.strokeStyle='#27324e';c.strokeText(word,x,y);c.fillStyle=color;c.fillText(word,x,y);
 }
 sparks(c,dt){
  const sc=this.scale,disc=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
  for(const e of this.bursts){
   const u=Math.min(1,e.age/e.duration);e.age+=dt;
   c.globalAlpha=Math.min(1,(1-u)*2.85);
   if(e.type==='shot'){
    const from=this.xy(e.from,e.height),to=this.xy(e.to,.62),color=P.towers[e.k].color;
    if(e.k===3||e.k===4){
     let last=from;c.beginPath();c.moveTo(from.x,from.y);
     for(const pt of e.chain.length?e.chain.map(a=>this.xy(a,.61)):[to]){
      if(e.k===3)for(let j=1;j<7;j++)c.lineTo(mix(last.x,pt.x,j/7)+Math.sin(e.id+j*69+u*13)*4,mix(last.y,pt.y,j/7)+Math.cos(j*17+u*19)*5);
      c.lineTo(pt.x,pt.y);last=pt;
     }
     c.lineWidth=5.72*(1-u)+1;c.strokeStyle=color;c.stroke();c.strokeStyle='#fffde8';c.lineWidth=2.05;c.stroke();
    }else{
     const f=Math.min(u*1.89,1),x=mix(from.x,to.x,f),y=mix(from.y,to.y,f)-(e.k===1?sc*.78*Math.sin(f*PI):0);
     if(f<1){
      const t=Math.max(f-.24,0);
      c.beginPath();c.moveTo(mix(from.x,to.x,t),mix(from.y,to.y,t)-(e.k===1?sc*.78*Math.sin(t*PI):0));c.lineTo(x,y);c.strokeStyle=e.k===0?'#ffeba0':color;c.lineWidth=e.k===0?2.61:4.48;c.stroke();
      disc(x,y,sc*(e.k===1?.129:.072),e.k===1?'#532e3e':'#fff');
     }else if(e.k!==0){
      const r=(u-.48)*2*sc*(e.k===1?1.53:1.39);
      c.beginPath();c.ellipse(x,y,r,r*this.cos,0,0,TAU);
      c.strokeStyle=e.k===1?'#fff798':'#e4ffff';c.lineWidth=3.17;c.fillStyle=color+'66';c.fill();c.stroke();
     }
    }
    continue;
   }
   if(e.type==='freeze'){
    c.fillStyle='rgba(99,227,255,'+(.32*(1-u))+')';c.fillRect(0,0,this.w,this.h);
    c.strokeStyle='#d8ffffb0';c.lineWidth=7;c.beginPath();c.arc(this.w*.5,this.h*.5,u*this.w*.72,0,TAU);c.stroke();continue;
   }
   const a=this.xy(e.at,e.slot!=null?1.21:.6),fail=e.type==='leak',d=1-(1-u)**3;
   for(let i=0;i<8;i++){
    const f=(e.id+.27*i)*4.93,r=(.34+(i%3)*.16)*d*sc;
    disc(a.x+Math.sin(f)*r,a.y+Math.cos(f)*r-u*.43*sc,Math.max(1,(1-u)*sc*.081),fail?'#ff4f58':i%2?'#ffc129':'#fffde6');
   }
   const word=fail?'−'+e.hurt:e.type==='upgrade'?'升级！':e.coins?'+'+e.coins:'';
   if(word)this.label(c,a.x,a.y-sc*(.22+d*.65),word,Math.max(13,sc*(fail?.59:.35)),fail?'#ff6d6d':'#ffe263');
  }
  c.globalAlpha=1;this.bursts=this.bursts.filter(b=>b.age<b.duration);
 }
 radar(p,s){
  const el=this.mini,c=el.getContext('2d'),w=el.width,h=el.height,t=this.tr;
  c.clearRect(0,0,w,h);if(!p)return;
  const x=a=>w*(.50+a.x/22),y=a=>h*(.50+a.z/12.91);
  c.lineJoin='round';c.lineCap='round';
  c.beginPath();for(const point of t.path)c.lineTo(x(point),y(point));
  c.lineWidth=22;c.strokeStyle='#10283f';c.stroke();c.lineWidth=15;c.strokeStyle='#5f8197';c.stroke();
  for(const [i,a] of t.slots.entries()){
   const obj=p.towers[i];
   c.lineWidth=4;c.strokeStyle='#0a2739';c.fillStyle=obj?P.towers[obj.type].color:'#5d879466';
   const r=obj?8.2+obj.lvl*1.9:5;c.beginPath();c.roundRect(x(a)-r,y(a)-r,r*2,r*2,4);c.fill();c.stroke();
   if(obj){c.fillStyle='#fff';c.fillRect(x(a)-6,y(a)-2,12,4)}
  }
  for(const m of p.enemies){
   const a=t.at(m.s);c.fillStyle=m.ice>s.time?'#6cfcff':m.from>=0?'#ffbd40':P.units[m.kind].color;
   c.beginPath();c.arc(x(a),y(a),m.kind==='boss'?13:m.from>=0?8.25:6.6,0,TAU);
   c.strokeStyle='#16253d';c.lineWidth=3.31;c.stroke();c.fill();
  }
  const port=t.at(t.len);c.fillStyle='#ffecb6';
  c.beginPath();c.moveTo(x(port)-14,y(port));c.lineTo(x(port),y(port)-15);c.lineTo(x(port)+14,y(port));c.fill();
  c.fillRect(x(port)-10,y(port)-2,20,13);
 }
}
