import * as T from './three.js';
const O=OfficeGame,PI=Math.PI,TAU=PI*2;
const sin=.775,cos=Math.sqrt(1-sin*sin),center=7.03;
const V=T.Vector3,material=new T.MeshLambertMaterial({vertexColors:true});
const basic=new T.MeshBasicMaterial({vertexColors:true});
const cache=new Map();
function shape(key,make){
 if(!cache.has(key))cache.set(key,make().toNonIndexed());
 return cache.get(key);
}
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
// Batch the individual toy parts by rigid body so a room of 25 animals stays inexpensive.
function model(build,mat=material){
 const vertices=[],normals=[],colors=[];
 const put=(geo,c,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0)=>{
   const color=new T.Color(c),g=geo.clone();
   g.scale(w,h,d);if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);if(rz)g.rotateZ(rz);
   const p=g.attributes.position,n=g.attributes.normal;
   for(let i=0;i<p.count;i++){
     vertices.push(p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z);
     normals.push(n.getX(i),n.getY(i),n.getZ(i));
     colors.push(color.r,color.g,color.b);
   }
   g.dispose();
 };
 const box=(c,x,y,z,w,h,d,r=0,rz=0,rx=0,ry=0)=>put(shape('b'+[w,h,d,r],()=>rounded(w,h,d,r)),c,x,y,z,1,1,1,rx,ry,rz);
 const ball=(c,x,y,z,w,h=w,d=w,rz=0,rx=0)=>put(shape('s',()=>new T.SphereGeometry(1,12,9)),c,x,y,z,w,h,d,rx,0,rz);
 const tube=(c,x,y,z,r,h,k=1,rx=0,rz=0,N=12)=>put(shape('t'+[k,N],()=>new T.CylinderGeometry(k,1,1,N)),c,x,y,z,r,h,r,rx,0,rz);
 const torus=(c,x,y,z,r,t,rx=0,ry=0)=>put(shape('o'+[r,t],()=>new T.TorusGeometry(r,t,6,22)),c,x,y,z,1,1,1,rx,ry);
 build(box,ball,tube,torus);
 const geo=new T.BufferGeometry();
 for(const [k,v] of [['position',vertices],['normal',normals],['color',colors]])geo.setAttribute(k,new T.Float32BufferAttribute(v,3));
 return new T.Mesh(geo,mat);
}
const ink=0x253347,white=0xfff8e9,mint=0x66c5ae,wood=0xf5c18a,orange=0xff9654,blue=0x76abd1,dark=0x274857;
function figure(k){
 const chief=k===0,cat=k<=1,bunny=k===2,bear=k===3,panda=k===4,dog=k===5;
 const fur=[0x454557,0xffa343,0xfffbef,0xc68557,0xf58445,0xf3c181][k];
 const coat=[0x253652,0x73caba,0xff9d90,0x6699d0,0x9f91cf,0xffc251][k],muzzle=0xffeed3;
 const head=model((box,ball,tube,ring)=>{
   const trim=chief?0x333344:dog?0xad673d:0xda6f29;
   ball(fur,0,0,0,.648,.547,.535);
   for(const q of [-1,1]){
     if(bunny){
       ball(fur,q*.24,.55,-.075,.139,.42,.12,-q*.18);
       ball(0xffb2af,q*.24,.605,.009,.08,.261,.054,-q*.18);
     }else if(bear||panda){
       ball(fur,q*.429,.34,-.05,.21,.217,.15);
       ball(bear?0x8c513e:0xffd5a0,q*.429,.34,.018,.144,.145,.1);
     }else if(dog){
       ball(0x92542f,q*.526,.1,.01,.177,.349,.216,q*.28);
     }else{
       tube(fur,q*.414,.388,-.033,.269,.526,.13,0,-q*.31,7);
       tube(chief?0xb06b6d:0xffb0a2,q*.433,.44,.091,.148,.289,.06,0,-q*.31,7);
     }
     if(panda)ball(0xfff0d8,q*.31,.08,.39,.164,.236,.071,-q*.5);
     if(dog||bear)ball(0xffe3ae,q*.219,.134,.488,.077,.043,.03);
     if(cat&&!chief)ball(trim,q*.169,.372,.365,.055,.125,.04,q*.28);
     if(!chief)ball(0xff8a7e,q*.36,-.114,.428,.083,.039,.033);
     ball(muzzle,q*.088,-.17,.481,.197,.148,.09);
     ball(0x2c1c28,q*.229,.012,.505,.058,.085,.04);
     ball(0xfffefa,q*.211,.044,.544,.019);
     if(chief){
       ring(0x1c2334,q*.244,.018,.538,.193,.031);
       box(0x171f33,q*.205,.142,.552,.223,.056,.052,.02,q*.3);
     }
   }
   if(chief)box(ink,0,.044,.55,.112,.038,.047);
   if(k===1)ball(0xdc7329,0,.407,.351,.063,.148,.05);
   ball(bunny?0xf37a80:0x3e2730,0,-.094,.586,.073,.054,.041);
   ball(0x763335,0,-.221,.556,.05,.036,.023);
 });
 const body=model((b,s,t,ring)=>{
   b(coat,0,.593,0,.73,.78,.54,.195);b(chief?ink:0x415168,0,.3,.01,.628,.268,.475,.1);
   for(const q of [-1,1])b(white,q*.106,.829,.262,.202,.172,.065,.02,q*.53);
   if(chief){
     b(0xef5144,0,.626,.294,.139,.337,.065,.02);
     b(0xf35640,0,.785,.307,.14,.133,.071,.025,PI*.25);
     ring(0xf4bc58,.49,.82,.555,.246,.059);
     b(0x714126,.587,.564,.549,.074,.326,.075,.02,.42);
   }else{
     b(0x284961,0,.679,.285,.048,.245,.046);
     b(white,.006,.537,.303,.22,.15,.048,.03,.095);
     b(0x397d83,.006,.553,.333,.15,.038,.025,0,.09);
   }
   if(cat||panda||dog)for(let i=0;i<5;i++)s(panda&&i%2||k===1&&i===3?0xb45931:fur,.14+.086*i,.392+.067*i,-.265-i*.046,.113);
 });
 const foot=model((b,s)=>s(ink,0,.025,.04,.17,.128,.206));
 const arm=model((b,s)=>{s(coat,0,-.12,0,.155,.215,.16);s(fur,0,-.26,.02,.128,.138,.136)});
 const paper=model((b)=>{b(0x335067,0,0,0,.49,.48,.06,.03);b(white,0,.02,.034,.425,.387,.032);for(let i=0;i<3;i++)b(0x6db2b1,-.022,.09-i*.085,.054,.28,.034,.015)});
 return {head,body,foot,arm,paper};
}
// A different silhouette for each of the five employees of a species.
// Accessories are assigned by badge number, independently of the hidden roles.
function headwear(style){
 return model((box,ball,tube,ring)=>{
  if(style===0){
   // Navy cap, red band and gold shield for the supervisor.
   tube(0x132845,0,.42,-.015,.545,.17,1.085,-.12,0,24);
   ball(0x192f53,0,.515,-.045,.598,.188,.566);
   tube(0xd13728,0,.41,-.016,.554,.092,1.018,-.12,0,24);
   ball(0x13233d,0,.407,.429,.496,.072,.314);
   ball(0xffbb31,0,.416,.474,.487,.046,.292);
   ball(0x172644,0,.44,.429,.493,.062,.324);
   box(0xffc236,0,.569,.494,.19,.19,.053,.046,PI/4);
   box(0xb14219,0,.57,.532,.076,.076,.034,.018,PI/4);
  }else if(style===1){
   for(const q of [-1,1]){
    ball(0xc22349,q*.159+.18,.524,.193,.186,.164,.109,q*.43);
    ball(0xfe5a74,q*.159+.18,.555,.218,.154,.137,.098,q*.43);
   }
   ball(0xffc045,.18,.524,.282,.101);
  }else if(style===2){
   ball(0x196ac9,0,.415,.018,.529,.218,.469);
   ball(0x103d9d,0,.387,.453,.425,.052,.272);
   ball(0x459aff,0,.409,.443,.433,.051,.27);
   ball(0xfffbca,0,.532,.413,.084,.075,.039);
  }else if(style===3){
   ring(0x473781,0,.016,0,.607,.064);
   for(const q of [-1,1]){
    ball(0x492478,.586*q,.014,.04,.126,.246,.22);
    ball(0x9e6bf0,.655*q,.014,.04,.109,.209,.198);
    ball(0xffe580,.729*q,.024,.035,.048,.097,.097);
   }
  }else if(style===4){
    ball(0x12634b,0,.381,0,.519,.153,.43);
    ball(0x14a677,-.08,.476,-.038,.553,.185,.459,-.18);
    ball(0x14683e,-.118,.658,-.007,.068);
    ball(0xffdc58,.25,.471,.336,.075);
  }
 });
}
function buildAnimal(template,hat){
 const root=new T.Group(),bob=new T.Group();root.add(bob);
 const {head,body,arm,foot,paper}=template;
 const face=head.clone(),pad=paper.clone();face.position.y=1.348;pad.position.set(0,.672,.491);pad.rotation.x=-.35;pad.visible=false;
 if(hat)face.add(hat.clone());
 bob.add(body.clone(),face,pad);
 const hands=[],feet=[];
 for(const q of [-1,1]){
   const a=arm.clone(),b=foot.clone();a.position.set(q*.405,.776,0);b.position.set(q*.173,.11,0);bob.add(a);root.add(b);hands.push(a);feet.push(b);
 }
 return {root,bob,face,hands,feet,pad};
}
function office(){
 const shell=model((b,s,t,ring)=>{
  b(0x497f83,15,-.34,8,30.6,.68,16.54,.22);
  b(0xa7ded1,15,-.125,8,30.36,.25,16.35,.12);
  b(0xfef4d7,15,1.61,-.13,30.4,3.22,.28,.095);
  b(mint,15,.45,.035,30,.86,.13);
  b(white,15,.095,.18,30,.18,.17);
  for(let j=0;j<5;j++){
    const x=2.98+j*6.01;
    b(0x87d7ed,x,2.13,.037,5.6,2.01,.14);
    for(let m=0;m<7;m++){
     const v=x+(m-3)*.78,h=.48+((j*13+m*7)%13)/11;
     b(m%2?0x6ebbd9:0x8fc9e4,v,1.08+h/2,.131,.697,h,.072);
     for(const q of [-1,1])b(0xc9f3ef,v+.14*q,h+.884,.177,.115,.145,.05);
    }
    for(let m=-1;m<=1;m++)b(white,x+2.806*m,2.11,.191,.101,2.12,.142);
    b(white,x,2.73,.19,5.67,.078,.134);
    b(0xf9f6e2,x,1.046,.176,5.93,.148,.42,.039);
    b(0xf9f6e2,x,3.16,.146,5.97,.179,.3,.05);
   }
   for(const x of [.1,29.9]){
    b(0x83c9bf,x,.49,8,.38,1,16,.088);
    b(0xffecbc,x,1,8,.42,.118,16,.042);
   }
   for(const x of [6,12,18,24]){
     b(0x78b2ac,x,1.65,.093,.43,3.34,.5,.061);
     b(white,x,3.24,.1,.49,.23,.565,.044);
   }
   function plant(x,y,z,k=1){
    t(0xfff0d7,x,y+.27*k,z,.29*k,.54*k,1.31);
    t(0x92663e,x,y+.557*k,z,.343*k,.049*k);
    for(let a=0;a<6;a++){
      const v=a*TAU/6;
      s([0x399a65,0x6ab854,0x388675,0x86c64c][a%4],x+.216*k*Math.sin(v),y+(.84+a%3*.086)*k,z+.226*k*Math.cos(v),.154*k,.445*k,.136*k,-Math.sin(v)*.72,Math.cos(v)*.68);
    }
   }
   for(const x of [3.9,13.6,22,26.4])plant(x,1.12,.25,.58);
   for(const x of [.83,29.17])for(const y of [1,5.61,10.53,15.14])plant(x,0,y,1.17);
   // Four shared worktables with monitors, chairs, keyboards and stationery.
   for(const {x,y:z} of O.desks){
     for(const q of [-1,1]){
       b(0xb18966,x+2.17*q,.43,z,.32,.86,1.8);
     }
     b(0xe4a165,x,.84,z,5.4,.17,2.12,.063);
     b(0xffdaa2,x,.932,z,5.44,.12,2.15,.053);
     b(0x5eb09f,x,1.372,z,5.35,.79,.12,.058);
     b(0x378c84,x,1.775,z,5.38,.068,.125,.023);
     b(0x66b6a4,x,1.18,z,.073,.57,2.11);
     for(const q of [-1,1])for(const f of [-1,1]){
       const X=x+1.36*q,Z=z+f*.412;
       b(ink,X,1.135,Z,.094,.347,.117);
       b(0x335167,X,1.452,Z,1.135,.744,.109,.051);
       b(f>0?0x83cde7:0xabe6e1,X,1.457,Z+f*.061,1.002,.614,.039,.014);
       if(f>0){
         b(0xdff6ed,X-.111,1.487,Z+.09,.558,.362,.012);
         for(let i=0;i<3;i++)b(i===1?0xe59575:0x4eabb3,X-.145,1.57-i*.096,Z+.098,.298+.077*i,.035,.006);
       }
       b(0x49738a,X,1.024,z+.806*f,.888,.058,.295,.024);
       for(let i=0;i<3;i++)b(0xebf7ed,X,1.058,z+(.741+i*.07)*f,.781,.036,.029);
       b(0x385a66,X,.278,z+f*1.536,.7,.12,.597,.05);
       b((f*q===1)?0x4b9891:0x4d89af,X,.48,z+f*1.519,.846,.235,.72,.113);
       b(f*q===1?0x68beb1:0x76abcd,X,.68,z+f*1.862,.87,.685,.16,.078);
       if(f*q===1)plant(X+.86*q,1.02,Z,.51);
       else{
         t(0xff8753,X+.86*q,1.119,Z,.13,.27,1.13);
         ring(orange,X+1.003*q,1.128,Z,.09,.027);
         b(0xffde56,X-.79*q,1.486,z+.08*f,.279,.296,.029,.01,-.177);
       }
     }
   }
   // Coffee, water, copier, filing, sofa and the contraband arcade machine.
   b(0xb87e5c,1.58,.532,3.14,2.12,1.05,2.47,.105);
   b(wood,1.58,1.085,3.14,2.21,.183,2.54,.068);
   b(0xd5563d,1.35,1.794,2.881,1.34,1.2,1.001,.14);b(0x532f26,1.35,1.73,3.353,1.102,.879,.136);
   b(orange,1.35,2.084,3.42,1.177,.251,.138,.051);
   for(let j=0;j<3;j++)s(white,.99+.26*j,2.063,3.523,.054);
   t(white,1.354,1.414,3.637,.233,.413,1.1);ring(white,1.6,1.41,3.635,.127,.043);t(0x81573b,1.354,1.623,3.637,.2,.025);
   b(white,28.44,.89,3.1,1.669,1.813,1.441,.148);
   t(0x5dbce6,28.44,2.158,3.1,.584,.88,1);
   s(0xa3eaff,28.44,2.58,3.1,.578,.184,.589);
   b(0x415269,28.44,1.143,3.836,1.018,.903,.054,.026);
   b(0xe95547,28.236,1.339,3.937,.217,.152,.23);b(0x2aaee2,28.647,1.339,3.937,.217,.152,.23);
   b(0xdfede8,1.53,.851,8.04,1.938,1.702,1.68,.146);b(dark,1.53,1.173,8.879,1.475,.297,.121);
   b(white,1.53,1.107,9.134,1.137,.045,.621);
   b(0x47667a,1.53,1.802,7.819,2,.213,1.473,.076);b(white,1.53,1.931,7.829,1.874,.139,1.298,.05);
   b(0x5fa89c,28.412,1.099,7.947,2.013,2.174,1.861,.1);
   for(let j=0;j<3;j++){
    b(0xa4d8c2,28.412,.449+j*.664,8.896,1.84,.579,.093,.045);
    b(white,28.412,.515+j*.664,8.97,.59,.15,.065);
    b([orange,white,blue][j],28.338,2.222+j*.107,7.97,1.526,.106,.941,0,0,0,j*.1);
   }
   b(0xe26c46,1.552,.394,12.93,2.204,.623,2.72,.2);
   b(0xff9165,.731,.935,12.93,.441,1.309,2.77,.195);
   for(const sign of [-1,1]){
    b(0xffae75,1.726,.707,12.93+sign*.572,1.64,.316,1.023,.14);
    b(0xf78c61,1.552,.775,12.93+sign*1.232,2.197,.947,.387,.169);
   }
   b(0xffeda3,1.3,1.097,13.283,.389,.779,.834,.186,-.38);
   b(0x7359a4,28.427,1.211,12.983,1.951,2.429,1.747,.188);
   b(0x343263,28.427,1.82,13.843,1.698,1.041,.194,.087);
   b(0x4a9eb0,28.427,1.82,13.966,1.44,.842,.083);
   b(0xff758e,28.427,2.518,12.96,1.96,.33,1.88,.116);
   b(0x9572c9,28.427,1.132,13.957,1.986,.265,.668,.059);
   t(ink,27.921,1.435,14.044,.05,.348);s(0xf25448,27.921,1.592,14.044,.142);
   for(const q of [-1,0,1])s(q===1?0xffcc56:0xff6b89,28.886+.202*q,1.285,14,.087);
   s(0xffdd5d,28.427,1.833,14.047,.257,.174,.062);
 });
 return shell;
}
function surface(w,h,paint){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 paint(canvas.getContext('2d'),w,h);const texture=new T.CanvasTexture(canvas);
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;return texture;
}
function floor(){
 const tex=surface(1920,1024,c=>{
  c.scale(64,64);c.fillStyle='#f6d099';c.fillRect(0,0,30,16);
  for(let i=0;i<20;i++)for(let j=0;j<9;j++){
    c.fillStyle=['#f9d89f','#f8d59e','#f8cc94','#f5cc91'][(i*11+j*13)%4];
    c.fillRect(j*4-i%2*2,i*.8,3.981,.78)
  }
  c.fillStyle='#69bca8';c.beginPath();c.roundRect(12.922,5.529,4.15,4.97,.56);c.fill();
  c.lineWidth=.053;c.strokeStyle='#c0ebcf';c.beginPath();c.roundRect(13.032,5.639,3.93,4.75,.43);c.stroke();
  c.globalAlpha=.57;c.fillStyle='#f2fcdb';
  for(const [x,y,r] of [[15,8.361,.52],[14.228,7.943,.207],[14.693,7.458,.24],[15.307,7.458,.24],[15.772,7.943,.207]]){
    c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
  }c.globalAlpha=1;
  for(let i=0;i<15;i++){
    c.fillStyle='#ffffdc3d';c.beginPath();c.moveTo(3*i,0);c.lineTo(3*i+2.4,0);c.lineTo(3*i-2,7.9);c.lineTo(3*i-4.4,7.9);c.fill()
  }
  for(const [x,y,w,d] of O.blocks){
   c.fillStyle='#7043264a';c.shadowColor='#7a422ba4';c.shadowBlur=34;c.shadowOffsetY=15;c.shadowOffsetX=9;
   c.beginPath();c.roundRect(x-w,y-d,w*2,d*2,.185);c.fill();c.shadowColor='transparent';
  }
  c.fillStyle='#513e291e';
  for(const [x,y] of O.seats){c.beginPath();c.ellipse(x,y,.535,.448,0,0,TAU);c.fill()}
 });
 const p=new T.Mesh(new T.PlaneGeometry(30,16),new T.MeshBasicMaterial({map:tex}));
 p.rotation.x=-PI/2;p.position.set(15,.005,8);return p;
}
const shadowMap=()=>surface(64,64,c=>{
 const r=c.createRadialGradient(32,32,3,32,32,32);r.addColorStop(0,'#281900ab');r.addColorStop(.65,'#4b2e1a50');r.addColorStop(1,'#4b2e1a00');c.fillStyle=r;c.fillRect(0,0,64,64);
});
export function build(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
 renderer.setClearColor(0,0);
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-16,16,9,-9,.1,120);
 const hemi=new T.HemisphereLight(0xfff9ed,0xd7dbff,1.88),sun=new T.DirectionalLight(0xffecd6,2.26),rim=new T.DirectionalLight(0xd3f2ff,1.02);
 sun.position.set(-5,10,6);rim.position.set(5,4,-5);scene.add(hemi,sun,rim);
 scene.add(office(),floor());
 const ao=new T.Mesh(new T.PlaneGeometry(1.95,1.59),new T.MeshBasicMaterial({map:shadowMap(),transparent:true,depthWrite:false}));
 ao.rotation.x=-PI/2;
 const templates=Array.from({length:6},(_,i)=>figure(i)),actors=[];
 const hats=Array.from({length:5},(_,i)=>headwear(i));
 const step=65,fan=new T.BufferGeometry(),verts=new Float32Array((step+2)*3);
 const fanIndex=[];for(let i=1;i<=step;i++)fanIndex.push(0,i+1,i);
 fan.setAttribute('position',new T.BufferAttribute(verts,3));fan.setIndex(fanIndex);
 const cone=new T.Mesh(fan,new T.MeshBasicMaterial({color:0xff693c,transparent:true,opacity:.33,depthWrite:false,side:T.DoubleSide}));
 cone.frustumCulled=false;scene.add(cone);
 function reticle(color,r){const p=new T.Mesh(new T.RingGeometry(r-.087,r,42),new T.MeshBasicMaterial({color}));p.rotation.x=-PI/2;scene.add(p);return p}
 const mine=reticle(0xfffae0,.876),job=reticle(0x0aab87,1.238),danger=reticle(0xff704d,.937);
 // Clip the sweep to the same wall and desk boundaries as the inspection.
 const segments=120,band=new T.BufferGeometry(),wave=new Float32Array((segments+1)*6),faces=[];
 for(let i=0;i<segments;i++){const j=2*i;faces.push(j,j+1,j+2,j+2,j+1,j+3)}
 band.setAttribute('position',new T.BufferAttribute(wave,3));band.setIndex(faces);
 const sweep=new T.Mesh(band,new T.MeshBasicMaterial({color:0x079e8a,transparent:true,depthWrite:false,side:T.DoubleSide}));
 sweep.frustumCulled=false;scene.add(sweep);
 function ray(b,a,radius){
  const dx=Math.sin(a),dy=Math.cos(a);
  let r=.04;
  while(r<radius&&O.clear(b.x+dx*r,b.y+dy*r,0))r+=.096;
  return Math.min(r,radius);
 }
 const rims=Array.from({length:25},()=>reticle(0xff3935,.874));
 let cx=0,cy=0,S=1;
 function resize(w,h){
  cx=w/2;cy=h/2;S=Math.min(w/30.95,h/15.75);
  cam.left=-cx/S;cam.right=cx/S;cam.top=cy/S;cam.bottom=-cy/S;
  cam.position.set(15,sin*45,center+cos*45);cam.lookAt(15,0,center);cam.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1.25,1.65,1700/w));
  renderer.setSize(w,h,false);
 }
 function project(x,z,h=0){return [cx+(x-15)*S,cy+((z-center)*sin-h*cos)*S]}
 function world(x,y){return {x:(x-cx)/S+15,y:(y-cy)/S/sin+center}}
 function draw(state,dt,hover=-1){
  const t=state.t,b=state.people[0],me=state.people[state.id];
  const rule=O.RULES,length=state.special==='dark'?rule.darkSight:rule.sight;
  sweep.visible=state.scanLeft>0;
  if(sweep.visible){
   const u=(1-state.scanLeft/rule.sweepTime)*3%1;
   const radius=(state.special==='dark'?5.5:rule.sweepRadius)*u;
   for(let i=0;i<=segments;i++){
    const a=i*TAU/segments,dx=Math.sin(a),dy=Math.cos(a);
    const outer=ray(b,a,radius),inner=Math.min(outer,Math.max(0,radius-.24));
    wave.set([b.x+dx*inner,.054,b.y+dy*inner,b.x+dx*outer,.054,b.y+dy*outer],6*i);
   }
   band.attributes.position.needsUpdate=true;
   sweep.material.opacity=(1-u*.85)*.94;
  }
  verts.set([b.x,.034,b.y]);
  for(let i=0;i<=step;i++){
    const a=b.r+(i/step-.5)*rule.angle,dx=Math.sin(a),dy=Math.cos(a);
    const r=ray(b,a,length);
    verts.set([b.x+dx*r,.034,b.y+dy*r],(i+1)*3);
  }
  fan.attributes.position.needsUpdate=true;
  cone.material.color.set(state.seen&&!me.acting?0xff311d:0xff8636);cone.material.opacity=state.seen?.51:.37;
  mine.visible=!me.caught;mine.position.set(me.x,.079,me.y);
  danger.visible=state.id!==0;danger.position.set(b.x,.071,b.y);
  job.visible=state.goal>=0&&!me.caught;
  if(job.visible){
    const [x,y]=O.posts[state.goal];job.position.set(x,.064,y);job.scale.setScalar(1+.063*Math.sin(t*4.5));
  }
  for(const a of state.people){
   let actor=actors[a.id];
   if(!actor||actor.skin!==a.skin){
    if(actor)scene.remove(actor.root);
    const hat=!a.id?hats[0]:a.id>5?hats[Math.floor((a.id-1)/5)]:null;
    actor=buildAnimal(templates[a.skin],hat);actor.skin=a.skin;actors[a.id]=actor;scene.add(actor.root);
    const shade=ao.clone();shade.position.y=.04;actor.root.add(shade);
    if(!a.id)actor.root.scale.setScalar(1.29);
    actor.bob.rotation.y=a.r||0;
   }
   const {root,bob,hands,feet,face,pad}=actor;
   root.visible=!a.caught&&!a.out;
   const rim=rims[a.id],locked=a.id===state.watch,over=hover===a.id;
   rim.visible=root.visible&&!!a.id&&!state.id&&!a.checked&&!!(a.clue||locked||over);
   if(rim.visible){
    rim.material.color.set(locked?0xc22145:a.clue==='fish'?0xff2925:a.clue==='odd'?0xf39b05:0x007a75);
    rim.position.set(a.x,.082,a.y);rim.scale.setScalar(locked||a.clue==='fish'?1.055+.075*Math.sin(t*9):1);
   }
   if(!root.visible)continue;
   root.position.set(a.x,0,a.y);
   const angle=a.r-bob.rotation.y;
   bob.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,dt*19);
   const walk=a.go?Math.sin(t*12+a.id):0,beat=Math.sin(t*3+a.id);
   bob.position.y=.022*beat+.081*Math.abs(walk);
   face.rotation.x=-.28+.052*beat+(a.work?.13:0);face.rotation.z=walk*.086+(a.work?.065:0);
   pad.visible=a.work&&!!a.id;
   for(let j=0;j<2;j++){
    const q=2*j-1,dx=walk*q*.18;
    hands[j].rotation.x=a.work?-1.25+.105*Math.sin(t*16+j):!a.id&&j?-1.31:walk*q*.87;
    hands[j].rotation.z=.16*q;
    const ang=bob.rotation.y;
    feet[j].position.set(Math.cos(ang)*q*.16+Math.sin(ang)*dx,.131+Math.max(0,dx*.67),-Math.sin(ang)*q*.16+Math.cos(ang)*dx);
    feet[j].rotation.y=ang;
   }
  }
  renderer.render(scene,cam);
 }
 return {draw,resize,project,world,get scale(){return S}};
}
