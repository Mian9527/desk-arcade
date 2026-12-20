'use strict';
(() => {
  const E=window.Grapple, canvas=document.querySelector('canvas'), c=canvas.getContext('2d',{alpha:false});
  const TAU=2*Math.PI, line='#213443', cream='#fff3c4';
  // Daylight, river, amber hills, dusk, blue hour, afterglow.
  const skies=[
    ['#58caca','#fff8c4','#65b498','#358584','#17585e','#0c393e'],
    ['#62bfeb','#e6ffff','#77bfc4','#3c92a6','#22677b','#143c55'],
    ['#edac65','#fff6c3','#daa565','#bc754a','#84484a','#432f43'],
    ['#e47976','#ffda94','#c68478','#975977','#663d62','#362946'],
    ['#434883','#ffbdb6','#8e81aa','#595883','#393967','#1b2245'],
    ['#245381','#8dd5c9','#4e9ba5','#2d768e','#224267','#142440']
  ];
  let W,H,scale,dpr,camera=0,tilt=0,time=0,colors=skies[0],seed=81,fx=[],trail=[],lead=0;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const box=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h)};
  function path(p,f,s,w=1){
    if(f){c.fillStyle=f;c.fill(p)}
    if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke(p)}
  }
  function poly(pts,f,s,w){
    c.beginPath();c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    if(f){c.closePath();c.fillStyle=f;c.fill()}
    if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke()}
  }
  const stroke=(a,b,x,y,s,w)=>poly([a,b,x,y],null,s,w);
  function oval(x,y,a,b,f,s,w=1,rot=0){
    c.beginPath();c.ellipse(x,y,a,b,rot,0,TAU);
    if(f){c.fillStyle=f;c.fill()}if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke()}
  }
  function fade(y,btm,...stops) {
    const p=c.createLinearGradient(0,y,0,btm);
    stops.forEach((s,j)=>p.addColorStop(j/(stops.length-1),s));return p;
  }
  function glow(x,y,r,color){
    const p=c.createRadialGradient(x,y,0,x,y,r);
    p.addColorStop(0,color);p.addColorStop(1,color.slice(0,7)+'00');box(x-r,y-r,2*r,2*r,p);
  }
  function at(x,y,z=1,rot=0){c.save();c.translate(x,y);c.rotate(rot);c.scale(z,z)}
  function star(x,y,z,color=cream){
    poly([x,y-z,x+z*.24,y-z*.23,x+z*.72,y,x+z*.24,y+z*.16,x,y+z,x-z*.2,y+z*.16,x-z*.72,y,x-z*.2,y-z*.23],color);
  }
  function pine(x,y,h,f) {
    poly([x,y-h,x-h*.14,y-h*.54,x-h*.065,y-h*.58,x-h*.21,y-h*.29,x-h*.12,y-h*.33,x-h*.29,y,x+h*.29,y,x+h*.12,y-h*.33,x+h*.21,y-h*.29,x+h*.065,y-h*.58,x+h*.14,y-h*.54],f);
  }
  function hills(k,off,base,amp,f) {
    const step=40+k*10, offset=camera*off, start=Math.floor(offset/step)-1,pts=[];
    const height=i=>base+amp*(Math.sin(i*.54+k)*.6+Math.cos(i*.29+3*k)*.4+Math.sin(i*23)*.13);
    for(let i=start;i<=start+W/step+3;i++){
      const x=i*step-offset,y=height(i);
      pts.push(x,y);
      seed=10003*i+1321*k;
      if(k>0)for(let j=0;j<4;j++)pine(x+j*step*.25,y+(height(i+1)-y)*j*.25+10,(.3+random())*(k*29+13),f);
    }
    poly([...pts,W+80,H+800,-80,H+800],f);
  }
  function fall(x,y,w){
    at(x,y);
    poly([-146,85,-92,21,-58,6,0,0,w,0,w+40,8,w+116,128,w+179,760,-183,760],colors[3]);
    poly([-86,44,-9,0,0,68,-35,275,-119,490],colors[4]);
    box(0,0,w,850,fade(0,490,'#eaffd9','#7cd8d5','#e5ffff'));
    for(let i=0;i<18;i++){
      let a=(i*159.6+time*(150+i%4*50))%650;
      box((.03+i*.054)*w,a-70<0?0:a-70,1+i%3,Math.min(a,70),'#f4fff989');
    }
    for(let i=-3;i<=3;i++){
      pine(i*17+(i>=0?w+19:-10),10+Math.abs(i*3),50+21*Math.sin(15*i),colors[4]);
      oval(i*18+(i>=0?w+17:-11),8,19,9,colors[4]);
    }
    for(let i=0;i<7;i++)oval(w*.5+(i-3)*31,429+12*Math.cos(time+i),52,75,'#d2ffee40');
    c.restore();
  }
  function background() {
    const top=300-H/2, bottom=top+H;
    box(0,top-120,W,H+240,fade(top-50,410,colors[0],colors[1]));
    const sun=W*.72-camera*.017;
    glow(sun,124,278,'#fff9bda8');
    oval(sun,124,62,62,'#ffffd8');
    seed=60;
    for(let i=0;i<13;i++){
      let x=((random()*2600-camera*.059+time*5)%(W+460)+W+460)%(W+460)-200,y=30+random()*189;
      oval(x,y,132,6,'#fffde94a');oval(x-15,y-2,52,13,'#fffde964');
    }
    if(colors===skies[5]||colors===skies[4]){
      for(let i=0;i<80;i++)star(random()*W,top+random()*(230-top),random()*3.2,'#fff4cf99');
    }
    hills(0,.09,205,144,colors[2]);
    box(0,62,W,330,fade(62,375,'#fff0aa00',colors[1]+'c0'));
    hills(1,.16,276,97,colors[3]);
    box(0,160,W,380,fade(160,482,colors[1]+'00',colors[1]+'bc'));
    for(let x=548-camera*.23%1260-1260;x<W+200;x+=1260)fall(x,218,85);
    hills(2,.32,491,120,colors[4]);
    box(0,125,W,bottom,fade(125,635,colors[1]+'00',colors[1]+'99',colors[2]));
    for(let i=0;i<5;i++){
      const x=(W+500)-(time*25+i*41+camera*.13)%(W+650)-180;
      const y=169+13*Math.sin(i*1.8+time*.55),a=Math.sin(time*4+i)*4;
      poly([x-8,y-2+a,x,y+1,x+6,y-4+a],null,colors[4],1.8);
    }
    for(let x=68-camera*.53%830-830;x<W+120;x+=830){
      at(x,480,.7);treehouse(true);c.restore();
    }
    box(0,325,W,bottom,fade(325,700,colors[1]+'00',colors[2]+'88',colors[4]));
    hills(3,.61,673,61,colors[5]);
  }
  function treehouse(back=false,floating=false) {
    const wood=back?colors[4]:'#8c5032',ink=back?colors[5]:line;
    if(!floating)box(-18,0,36,940,wood);
    if(!floating)for(const s of [-1,1]){
      stroke(0,109,s*71,-3,ink,11);
      stroke(0,109,s*71,-3,wood,6);
    }
    poly([-59,0,-59,-81,48,-81,51,0],back?colors[3]:'#fdb85e',ink,4);
    box(20,-75,27,74,wood);
    for(let i=0;i<5;i++)stroke(-56,-12-i*13,45,-12-i*13,ink+'65',2);
    stroke(-13,-192,-13,-128,ink,5);
    poly([-12,-190,27,-183+5*Math.sin(time*3),12,-175,27,-163,-12,-165],'#fc5235',ink,2);
    poly([-86,-71,-48,-99,-13,-151,14,-121,41,-104,81,-78,59,-76,39,-68,-62,-65],back?colors[4]:'#cc4431',ink,5);
    poly([-76,-77,-44,-97,-13,-148,-2,-115,23,-77],back?colors[3]:'#ff8635');
    stroke(-82,-74,62,-76,back?colors[5]:'#ffca61',5);
    oval(-12,-99,14,14,cream,ink,4);stroke(-12,-111,-12,-86,wood,3);
    box(-28,-47,34,47,ink);box(-24,-43,26,43,wood);oval(-6,-18,2,2,cream);
    box(-51,-47,14,21,cream);box(23,-49,16,22,cream);
    box(-84,-4,163,12,ink);
    glow(29,-40,35,'#ffce6e70');
  }
  function lantern(x,y,z,lit=false){
    at(x,y,z);
    if(lit)glow(0,4,49,'#ffeb8db0');
    stroke(0,11,0,23,'#c95029',4);
    oval(0,23,4,3,'#ffd154',line,1.6);
    oval(0,0,12,15,lit?'#ffbd42':'#d24432',line,2.5);
    oval(0,0,7,14,lit?'#fff8b4':'#ff8c40','#903627',1.2);
    for(const h of [-14,14]){
      box(-9,h-2,18,5,line);
      box(-7,h-1,14,2,'#dca64f');
    }
    star(0,0,8,lit?'#f99028':cream);c.restore();
  }
  function platform(pad,i,active,last,ticks){
    const y=E.padY(pad,ticks);
    at(pad.x,y+22);
    if(pad.lift){
      const base=pad.y-y;
      c.setLineDash([3,6]);
      for(const d of [-1,1])stroke(d*118,base-pad.lift,d*118,base+pad.lift,'#fff5b6',2);
      c.setLineDash([]);
      for(const d of [-1,1]){
        const h=base+(pad.lift+8)*d;
        poly([-124,h-6*d,-118,h,-112,h-6*d],null,line,7);
        poly([-124,h-6*d,-118,h,-112,h-6*d],null,'#7cffff',3.5);
        stroke(d*83,1,d*48,67,line,6);
        stroke(d*83,1,d*48,67,'#eaa64b',2);
        oval(d*52,52,25,22,'#188b98',line,4);
        oval(d*52,52,10,21,'#83fff0',line,2);
        stroke(d*74,54,d*31,54,line,3);
        const a=time*16;
        oval(d*52,80,8+18*Math.abs(Math.cos(a)),3,cream,line,2);
      }
      if(last){at(27,0,.77);treehouse(false,true);c.restore()}
    }
    else if(!i||last){at(last?43:-48,0,.85);treehouse();c.restore()}
    else {
      poly([-28,56,29,45,46,H+100,-46,H+100],colors[5]);
      poly([-22,54,-9,54,-17,222,-19,449,-32,557],colors[4]);
      poly([1,51,22,53,19,162,7,309],colors[4]);
      stroke(-10,129,-91,10,colors[5],12);stroke(5,110,91,10,colors[5],14);
      for(let k=0;k<4;k++)box(-16,84+k*24,32,6,'#99724b');
    }
    for(let j=-1;j<2;j++){
      const x=j*84;
      stroke(x,-24,x,6,'#744535',6);
      if(j<1)poly([x,-18,x+42,-9,x+84,-18],null,'#905c3a',2);
    }
    poly([-109,0,109,0,94,24,69,29,33,54,-58,49,-92,24],'#4c3b35',line,5);
    for(let j=-4;j<=4;j++){
      const x=j*23;
      box(x-10,0,21,j%2?17:13,j%2?'#a05b36':'#bf7747');
      box(x-10,-3,21,7,'#ffd67b');oval(x,9,1.8,1.8,line);
    }
    if(i){
      box(-E.CENTER,-4,2*E.CENTER,7,'#fff8c1');
      box(-E.CENTER,-3,2*E.CENTER,4,'#ffc232');
      poly([-11,2,0,-9,11,2,0,11],'#ffb931',line,2);star(0,1,7,'#fff8c1');
    }
    seed=i*1404;
    for(let k=0;k<16;k++){
      const x=random()*178-89,y=22+(1-Math.abs(x)/89)*19;
      oval(x,y,15,6+random()*5,k%3?'#1b7156':'#69a940',null,1,random()*.75-.38);
      if(k%5===0)oval(x,y-3,3,3,'#ffb441');
    }
    if(i){
      stroke(63,0,63,-95,line,5);oval(63,-94,5,5,cream,line,2);
      poly([64,-89,105,-88+3*Math.sin(time*4+i),96,-76,104,-64,64,-61],last?'#ff532a':active?'#36be92':'#2c6b71',line,2);
      if(last)envelope(81,-75,.58);
      else {c.font='bold 16px system-ui';c.fillStyle=cream;c.textAlign='center';c.fillText(i,80,-69)}
    }
    c.restore();
  }
  function envelope(x,y,z){
    at(x,y,z,-.1);poly([-20,-13,20,-13,20,13,-20,13],'#fff5c6','#733835',3);
    poly([-19,-11,0,3,19,-11],null,'#bf603a',2.5);
    oval(0,3,4.5,4.5,'#f54629');c.restore();
  }
  function anchor(a,r,on,attached) {
    at(a.x,a.y);
    const mark=r.branch?'#fb836d':r.motion||r.relay?'#8fffea':'#ffde62';
    if(r.motion){
      const x=r.x-a.x;
      stroke(x-r.motion-12,-38,x+r.motion+12,-38,line,6);
      stroke(x-r.motion-12,-38,x+r.motion+12,-38,cream,2);
      oval(0,-38,8,8,mark,line,4);
    }
    stroke(0,r.motion?-38:-H,0,-10,colors[5],5);
    stroke(1,r.motion?-38:-H,1,-10,'#dfb05c',1.5);
    if(!r.motion)for(let j=1;j<=5;j++){
      const d=j%2===1?-1:1;
      oval(d*9,-19-j*17,13,5,j%3?'#318457':'#8abb41',colors[5],1,-d*.53);
    }
    box(-8,-22,16,11,line);box(-8,-20,16,4,mark);
    if(on||attached){glow(0,0,58,'#fff882af');oval(0,0,27+2*Math.sin(time*6),27+2*Math.sin(time*6),null,'white',2)}
    oval(0,0,15,15,attached?cream:line,line,6);
    oval(0,0,13.5,13.5,null,mark,6);
    if(r.branch)poly([-5,4,0,-4,5,4],null,'#fff',2.5);
    else if(r.relay){
      poly([-3,-5,3,0,-3,5],null,mark,2.8);
      for(let i=0;i<r.relay;i++)poly([25+i*9,-4,29+i*9,1,25+i*9,6],null,line,5);
      for(let i=0;i<r.relay;i++)poly([25+i*9,-4,29+i*9,1,25+i*9,6],null,mark,2.7);
    }
    else oval(0,0,4,4,on?'white':mark);
    c.restore();
  }
  function obstacle(g){
    for(const a of g.map.arches){
      if(a.x+a.w<camera-70||a.x>camera+W+70)continue;
      at(a.x,a.y);
      for(const d of [12,a.w-12]){
        stroke(d,-H,d,-54,colors[5],8);
        stroke(d,-H,d,-54,'#875741',2);
        for(let j=0;j<6;j++)oval(d+8*(j%2?1:-1),-86-j*16,14,6,j%3?'#40945c':'#badc67',colors[5],1.5,j%2?-.65:.65);
      }
      poly([-16,-72,38,-79,a.w+24,-65,a.w,-27,5,-25],'#8f583f',line,5);
      for(let j=0;j<7;j++){
        const x=j*a.w/6;
        poly([x-10,-33,x,-2,x+11,-33],'#ea4553','#712233',3);
        poly([x-6,-22,x,-3,x+2,-22],'#ffd069');
        oval(x,-46+4*Math.sin(j),22,15,j%2?'#3b9b56':'#257556',colors[5],1.3);
      }
      for(let j=0;j<4;j++){
        const x=j*a.w/3,y=-55+8*Math.cos(j*3);
        for(let k=0;k<5;k++){
          const r=k*TAU/5;
          oval(x+Math.cos(r)*10,y+Math.sin(r)*10,10,7,j%2?'#ff7764':'#ffb184','#ad483d',1.4,r);
        }
        oval(x,y,7,7,'#ffdb56','#be5031',2);
      }
      stroke(a.w,-52,a.w+32,-44,line,6);
      stroke(a.w+30,-44,a.w+30,-29,line,2);lantern(a.w+30,-19,.66,g.collected&(1<<a.gap));
      poly([40,-70,51,-61,62,-70],null,line,8);
      poly([40,-70,51,-61,62,-70],null,cream,4);
      c.restore();
    }
    for(const w of g.map.winds){
      if(w.x+w.w<camera||w.x>camera+W)continue;
      at(w.x,w.y);
      box(0,0,w.w,w.h,fade(0,w.h,'#b0ffff00','#2df6ff96','#46deed00'));
      for(let j=0;j<15;j++){
        const x=12+j*13.7,y=w.h-(time*95+j*73)%w.h;
        stroke(x,y,x+2,y+24,'#e3ffff96',2);
        if(j%3===1)poly([x-8,y+8,x,y,x+8,y+8],null,'#fff',3);
      }c.restore();
    }
    for(const t of g.map.thorns){
      if(t.x+t.w<camera||t.x>camera+W)continue;
      at(t.x,t.y);
      poly([0,27,34,18,82,29,155,19,161,58,86,193,27,126],'#563247',line,5);
      for(let j=0;j<10;j++){
        const x=7+j*16.4,y=1+Math.sin(j*5)*4;
        poly([x-13,43,x,y,x+11,42],'#dc3243','#661938',3);
        poly([x-7,24,x,y,x+3,22],'#ffbd5e');
        oval(x,45,12,8,j%2?'#9f2642':'#bf3542');
      }
      for(let j=0;j<5;j++)oval(16+j*30,19-((time*26+j*43)%62),2,3,'#ff623e');
      c.restore();
    }
  }
  const cloak=new Path2D('M2 -8 Q-25 -8 -52 -4 Q-74 -1 -91 -24 Q-75 12 -51 17 Q-28 7 0 8Z');
  function courier(x,y,g,ghost=false) {
    const run=g.ground, stride=run&&g.settle?g.settle/E.LAND_TICKS:0;
    const a=run?stride*.16:Math.atan2(g.vy,Math.max(260,Math.abs(g.vx)))*.48;
    at(x,y,1,a);
    if(ghost)c.globalAlpha=.37;
    const ink='#41273a',red='#f37226';
    if(run)c.translate(0,Math.sin(time*5)*1.1+stride*5);
    // Ringed tail and a striped sail that fans out during glides.
    at(-10,8,.87,run?Math.sin(time*5)*.1:.45);
    poly([3,-7,-25,-5,-36,-12,-44,-24,-55,-21,-51,-5,-37,6,-12,9,1,6],red,ink,2.5);
    stroke(-27,-4,-30,6,'#8c3331',7);stroke(-41,-15,-49,-9,'#8c3331',6);c.restore();
    for(const d of [-1,1]){
      const x1=d*(9+stride*8)-(run?0:7),y1=run?18-stride*(6+d*3):14+d*5;
      stroke(0,5,x1,y1,ink,10);oval(x1+2,y1,8,4,'#a84f31',ink,2);
    }
    oval(0,0,16,15,'#28ac9d',ink,3);
    at(-16,-6,.9,-.21);box(-14,-12,20,26,ink);box(-12,-10,16,22,'#b25831');envelope(-5,-4,.43);c.restore();
    at(-4,-7,1,Math.sin(time*12)*.1+(g.gliding?.38:g.braking?1.02:0));
    c.scale(run?.55+stride*.48:g.braking?.63:1,g.gliding?1.85:g.braking?1.5:.76);
    path(cloak,['#f5472a','#16c896','#6646cd','#ffb42c'][g.cape||0],ink,2.5);
    poly([-5,-3,-53,1,-76,-8,-59,8,-31,3,-8,4],['#ffc742','#f5ffb6','#73faed','#f13934'][g.cape||0]);
    c.restore();
    oval(0,-9,19,6,'#ff4c2a',ink,2);
    at(3,-23,1,-a*.6);
    for(const d of [-1,1]){
      oval(d*16,-11,8,11,cream,ink,2.7,d*.5);
      oval(d*16,-10,4,7,'#b04332',null,1,d*.4);
    }
    oval(0,0,23,18,red,ink,2.8);
    poly([-22,1,-12,2,2,8,11,3,21,3,16,12,5,16,-10,14,-20,9],cream);
    oval(-3,1,3,4,ink);oval(16,0,2.7,4,ink);oval(8,5,3.6,2.4,ink);
    oval(-2,0,1,1,'#fff');oval(17,-1,1,1,'#fff');
    stroke(-19,-9,20,-13,ink,6);
    for(const j of [-5,13]){
      oval(j,-13,9,7,'#ffbc35',ink,2);oval(j,-13,6,4,'#266178');stroke(j-4,-12,j,-15,'#bbffef',2);
    }
    c.restore();
    stroke(0,1,14,g.rope?-9:4,ink,9);
    oval(14,g.rope?-9:4,5,5,'#8b4432',ink,2);
    c.restore();
  }
  function resize(){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    dpr=Math.min(2,devicePixelRatio||1,2560/Math.max(1,width));
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    scale=Math.min(height/682,width/665);
    W=width/scale;H=height/scale;
  }
  function reset(g){
    camera=g.x-W*.25;tilt=lead=0;fx=[];trail=[];colors=skies[g.spec.theme];
  }
  function burst(g,f,n){
    for(let i=0;i<n;i++)fx.push({x:g.x,y:g.y,vx:Math.random()*320-160,vy:Math.random()*-270,f,t:.5+Math.random()*.3});
  }
  function thread(g,x,y,ticks){
    const a=E.ringAt(g.map.rings[g.rope.id],ticks);
    const angle=Math.atan2(g.vy,Math.max(260,Math.abs(g.vx)))*.48;
    const hx=x+14*Math.cos(angle)+9*Math.sin(angle),hy=y+14*Math.sin(angle)-9*Math.cos(angle);
    const dx=a.x-hx,dy=a.y-hy,d=Math.hypot(dx,dy);
    const slack=Math.max(0,g.rope.len-d-20);
    const active=g.rope.reeling;
    const pts=[];
    for(let n=0;n<=12;n++){
      const t=n/12;
      pts.push(hx+dx*t,hy+dy*t+Math.sin(t*Math.PI)*slack*.55);
    }
    poly(pts,null,line,6);poly(pts,null,active?'#ffa423':cream,3);
    if(active){
      for(let j=0;j<3;j++){
        const t=1-((time*2+j/3)%1);
        star(hx+dx*t,hy+dy*t+Math.sin(t*Math.PI)*slack*.55,6);
      }
    }
  }
  function preview(g,hint,x,y){
    const cue=hint.go||hint.transfer||hint.relay;
    const f=hint.go?'#ffda34':cue?'#74ffff':'#ffffec';
    const edge=hint.go?'#814420':line;
    if(g.rope&&cue){
      const left=hint.remaining??1;
      c.beginPath();c.arc(x,y-7,46,-Math.PI*.5,Math.PI*(2*left-.5));
      c.lineWidth=7;c.strokeStyle=edge;c.stroke();c.lineWidth=3.2;c.strokeStyle=f;c.stroke();
    }
    if(!g.rope)c.globalAlpha=.68;
    for(let i=0;i<Math.min(20,hint.points.length);i++){
      const p=hint.points[i],r=(cue&&g.rope?5:3)*(1-i*.018);
      oval(p[0],p[1],r,r,f,edge,1.4);
    }
    if(hint.go){
      const ty=hint.y+15;
      if(g.map.pads[hint.pad].lift){
        stroke(hint.x-43,ty+5,hint.x+43,ty+5,'#fff5b599',4);
      }
      glow(hint.x,ty,57,hint.perfect?'#fff868cb':'#ffda378a');
      const bob=ty-31+Math.sin(time*12)*3;
      if(hint.perfect){
        star(hint.x,bob,24,line);star(hint.x,bob,19,'#ffda34');star(hint.x,bob,10,cream);
      }else{
        poly([hint.x-9,bob-8,hint.x,bob,hint.x+9,bob-8],null,line,9);
        poly([hint.x-9,bob-8,hint.x,bob,hint.x+9,bob-8],null,f,5);
      }
      oval(hint.x,ty,15,4,cream,edge,2);
    }
    c.globalAlpha=1;
  }
  function draw(g,u,hint,ghost,delta,previous=null,blend=1){
    time+=delta;
    const mix=previous&&previous.restore<=0&&!g.restore?1-blend:0;
    const x=g.x+((previous?.x??g.x)-g.x)*mix,y=g.y+((previous?.y??g.y)-g.y)*mix;
    const ticks=g.ticks+((previous?.ticks??g.ticks)-g.ticks)*mix;
    // Keep a landing or a change of focus from pulling the camera backwards.
    const look=Math.min(W*.095,Math.max(0,g.vx)*.089);
    lead+=(look-lead)*(1-Math.exp(-delta*7));
    const aim=(g.restore?g.map.pads[g.check].x:x+lead)-W*.25;
    if(aim>camera||g.restore||g.vx<0||x<camera+.15*W)
      camera+=(aim-camera)*(1-Math.exp(-delta*(g.restore?14:9)));
    tilt+=((Math.max(-112,Math.min(25,y-400)*.25))-tilt)*(1-Math.exp(-delta*5));
    const factor=dpr*scale;
    c.setTransform(factor,0,0,factor,0,(H/2-300-tilt)*factor);
    c.lineJoin=c.lineCap='round';
    background();
    at(-camera,0);
    const visible=x=>x>camera-180&&x<camera+W+180;
    const target=g.rope?null:E.target(g,u.reel);
    obstacle(g);
    g.map.pads.forEach((p,i)=>{if(visible(p.x))platform(p,i,i<=g.check,i===g.map.gaps.length,ticks)});
    g.map.mail.forEach((m,i)=>{
      if(!visible(m.x)||g.collected&(1<<i)||i<g.check)return;
      const y=m.y+Math.sin(time*4+i)*4;
      glow(m.x,y,42,'#ffde3dda');oval(m.x,y,22,22,'#ffbb24','#fffdd2',2.5);
      envelope(m.x,y,.81);star(m.x+17,y-15,7+Math.sin(time*5)*3);
    });
    if(target){
      const a=E.ringAt(target,ticks);
      c.setLineDash([3,10]);stroke(x+12,y-10,a.x,a.y,hint?.relay?'#78ffff':'#fffbd4c4',3);c.setLineDash([]);
    }
    if(g.rope)thread(g,x,y,ticks);
    for(const r of g.map.rings)if(visible(r.x))anchor(E.ringAt(r,ticks),r,r===target,g.rope?.id===r.id);
    if(hint)preview(g,hint,x,y);
    if(ghost&&g.ready&&g.ticks<=ghost.length*8){
      const n=(g.ticks-1)/8, p=ghost[Math.floor(n)],q=ghost[Math.ceil(n)]||p;
      if(p){
        const x=p[0]+(q[0]-p[0])*(n%1),y=p[1]+(q[1]-p[1])*(n%1);
        if(visible(x))courier(x,y,{ground:false,vy:0,vx:0},true);
      }
    }
    if(g.restore||g.ground)trail=[];
    else if(delta>0&&(!trail.length||Math.hypot(x-trail.at(-1)[0],y-trail.at(-1)[1])>6)){
      trail.push([x,y]);if(trail.length>13)trail.shift();
    }
    trail.forEach(([tx,ty],i)=>{
      if(g.stars>=4&&i%3===1)star(tx-13,ty-10,5+i*.42,g.stars===8?'#ffe053':'#9bfff0');
      else oval(tx-13,ty-9,i*.58,i*.34,g.linked?'#ffda6399':'#fff8c378');
    });
    if(g.restore<=0)courier(x,y,g);
    const power=E.push(g);
    if(power){
      stroke(x-29,y+33,x+29,y+33,line,9);
      stroke(x-29,y+33,x-29+58*power,y+33,g.perfect?'#ffdd52':'#ffae44',5);
      if(g.perfect)star(x-29+58*power,y+33,8);
    }
    for(const p of fx){
      p.x+=p.vx*delta;p.y+=p.vy*delta;p.vy+=delta*420;p.t-=delta;
      if(p.t>0)star(p.x,p.y,Math.min(p.t*23,8),p.f);
    }
    fx=fx.filter(p=>p.t>0);
    c.restore();
    seed=85;
    for(let i=0;i<44;i++){
      const x=((random()*4000-camera*.88+time*(12+random()*33))%(W+40)+W+40)%(W+40)-20;
      const y=300+H*(random()-.5)+Math.sin(time+i)*15;
      oval(x,y,random()*4+1,1.7,i%3===0?'#f9bd45':'#fff8cb9c',null,1,time+i);
    }
    box(0,300+tilt-H/2,W,H*.26,fade(300+tilt-H/2,300+tilt-H*.24,'#14353e88','#13333b00'));
    box(0,300+tilt+H*.26,W,H*.24,fade(300+tilt+H*.26,300+tilt+H*.5,'#112a3a00','#082232c9'));
  }
  resize();
  window.GrappleArt={resize,draw,reset,burst};
})();
