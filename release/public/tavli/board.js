'use strict';
function tavliTable(canvas) {
  const W=1200,H=880, pi=Math.PI*2;
  const base=document.createElement('canvas');
  base.width=canvas.width=W*1.6;
  base.height=canvas.height=H*1.6;
  let c=base.getContext('2d');
  c.scale(1.6,1.6);
  let seed=56;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const stops=(g,a)=>{a.forEach((v,i)=>g.addColorStop(i/(a.length-1),v));return g};
  const grad=(x,y,w,h,...a)=>stops(c.createLinearGradient(x,y,x+w,y+h),a);
  const rad=(x,y,r,...a)=>stops(c.createRadialGradient(x,y,0,x,y,r),a);
  function draw(fill,stroke,l=1) {
    if(fill){c.fillStyle=fill;c.fill();}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=l;c.stroke();}
  }
  function box(x,y,w,h,r,...paint) {
    c.beginPath();c.roundRect(x,y,w,h,r);draw(...paint);
  }
  function circle(x,y,r,...paint) {
    c.beginPath();c.arc(x,y,r,0,pi);draw(...paint);
  }
  function poly(a,...paint) {
    c.beginPath();c.moveTo(a[0],a[1]);
    for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
    c.closePath();draw(...paint);
  }
  function label(t,x,y,size,color,weight=600) {
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;
    c.font=weight+' '+size+'px "Segoe UI","Microsoft Yahei",sans-serif';
    c.fillText(t,x,y);
  }
  const xAt=i=>{const j=i<=12?12-i:i-13;return 82+j*84+(j>=6?80:0)};
  function location(i,p,k,n) {
    if(i===0)return [1159,p?76+20*k:804-20*k];
    const bar=i===25, top=bar?!p:i>12;
    // Keep a clear strip above and below the dice for clickable pips,
    // including when a point holds five or more checkers.
    const y=(bar?130:90)+Math.min(k,6)*Math.min(bar?62:69,(bar?190:230)/(Math.min(n,7)-1||1));
    return [bar?584:xAt(i),top?y:H-y];
  }
  function wood(x,y,w,h,r,vertical) {
    c.save();
    c.translate(x,y);
    if(vertical){c.translate(w,0);c.rotate(Math.PI/2);[w,h]=[h,w];}
    box(0,0,w,h,r,grad(0,0,w,0,'#35180f','#914a28','#552513','#7d3d20','#472012','#84401e','#31150f'),'#190a04',4);
    c.clip();
    for(let i=0;i<h*1.7;i++) {
      const y0=random()*h, a=random()*w*1.5-w*0.5;
      c.beginPath();c.moveTo(a,y0);
      c.bezierCurveTo(a+w*0.12,y0+random()*12-6,a+w*0.4,y0+random()*10-5,a+random()*w,y0+random()*5-2);
      c.lineWidth=random()*2;c.strokeStyle=random()<0.5?'#1e050547':'#ffb26329';c.stroke();
    }
    box(1,1,w-2,h-2,r,grad(0,0,0,h,'#ffc98744','#48190600','#1808014a'),'#e5a96384',2);
    c.restore();
  }
  const gold=(x,y,w,h)=>grad(x,y,w,h,'#744223','#ffde8a','#ba7b35','#f5c87c','#774521');
  function ground() {
    const fleck=document.createElement('canvas');
    fleck.width=272;fleck.height=256;
    const texture=fleck.getContext('2d');
    texture.scale(1.6,1.6);
    for(let i=0;i<3200;i++){
      texture.fillStyle=i%2?'#fff0b612':'#080f0f16';
      texture.fillRect(random()*170,random()*160,random()*2.4,random()*2);
    }
    const leather=c.createPattern(fleck,'repeat');
    wood(3,4,1194,871,30,false);
    for (const x of [4,544,1128]) wood(x,44,x===4?36:x===544?80:68,792,5,true);
    for (const y of [5,833]) wood(5,y,1190,42,10,false);
    for(const start of [40,624]) {
      box(start-4,43,512,794,7,'#261309','#dfa55c',1.3);
      box(start,48,504,784,4,rad(start+214,380,494,'#33726b','#215654','#133b3c','#102d2d'));
      c.save();c.clip();
      for(let j=0;j<6;j++)for(const top of [true,false]) {
        const warm=!!(j%2)===top;
        c.save();c.translate(start+42+j*84,top?48:832);
        if(!top)c.scale(1,-1);
        poly([-41,0,0,318,41,0],warm?grad(0,0,0,320,'#9e4227','#cc6642','#ad4e36'):grad(0,0,0,320,'#b99b6a','#e6cd97','#c0a46c'),'#121c1988',2);
        poly([-35,4,0,277,35,4],null,warm?'#ffd48b94':'#825c3e99',1.5);
        poly([0,255,5,219,0,193,-5,219],warm?'#e5b781':'#8e6840');
        c.restore();
      }
      c.save();c.scale(1/1.6,1/1.6);
      c.fillStyle=leather;c.fillRect(start*1.6,48*1.6,504*1.6,784*1.6);
      c.restore();
      for(let i=0;i<20;i++)box(start+i,48+i,504-2*i,784-2*i,3,null,'#0f080627',2);
      c.setLineDash([5,5]);box(start+10,58,484,764,4,null,'#ffe7b367',1.2);c.setLineDash([]);
      c.restore();
    }
    for(let i=1;i<=24;i++) label(i,xAt(i),i>12?26:854,21,'#ffe2ad');
    for(const y of [53,820]) {
      box(553,y-2,62,11,4,'#240e05');
      box(551,y-26,66,53,4,gold(551,y-26,66,17),'#51250b',2);
      box(546,y-7,76,14,4,gold(546,y-7,0,14),'#593615');
      for(const dx of [-21,21])for(const dy of [-16,16]) {
        circle(584+dx,y+dy,4,'#663d21','#f2d79a');
        poly([581+dx,y+dy,587+dx,y+dy],null,'#1c1307',1.5);
      }
    }
    for(const x of [23,1175])for(const y of [25,855]) {
      circle(x,y,8,gold(x-6,y-6,12,12),'#2a1108',2);
      circle(x,y,4,null,'#58361d');
    }
    for(const y of [58,507]) box(1137,y,44,315,11,grad(1137,0,44,0,'#0d0703','#47230e','#281004'),'#c38b4b',2);
    for (const [x,y] of [[584,440],[1159,440]]) {
      poly([x,y-49,x+20,y,x,y+49,x-20,y],null,'#e2aa60',1.8);
      poly([x,y-34,x+5,y-6,x+16,y,x+5,y+6,x,y+34,x-5,y+6,x-16,y,x-5,y-6],gold(x-18,y,36,0));
      circle(x,y,4,'#633316');
    }
  }
  ground();
  // Paint the reflective surfaces once. A drag or roll only composites
  // cached pieces, rather than recreating hundreds of gradients each frame.
  const pieces=[0,1].map(p=>{
    const sprite=document.createElement('canvas');
    sprite.width=sprite.height=192;
    c=sprite.getContext('2d');c.translate(96,96);c.scale(2,2);
    const light=!p;
    circle(2,6,40,rad(2,6,40,'#050605b0','#0506059e','#01030300'));
    circle(0,4,36,grad(-34,0,68,0,...(light?['#613009','#dd8119','#834007','#562100']:['#0e1518','#36404d','#0a0c14','#070808'])),'#170e08',1.8);
    circle(0,0,36,grad(-18,-32,36,64,...(light?['#fff7bb','#e8911e','#8a3605','#ffbd37']:['#a9c7cd','#313e50','#10141d','#637b81'])),'#23130b',1.2);
    circle(0,0,32,rad(10,16,51,...(light?['#ffe58a','#ffb324','#d26405','#8f3401']:['#415566','#1a2937','#0b1320','#536574'])),light?'#ffd376':'#93a8aa',1.5);
    circle(0,0,26,null,light?'#803602aa':'#abbaba88',2.1);
    circle(0,0,23,null,light?'#fff9ab8a':'#101621',1.6);
    c.beginPath();c.ellipse(-7,-15,22,11,-0.38,0,pi);
    draw(grad(0,-30,0,27,'#ffffffe0','#ffffff10','#ffffff00'));
    c.beginPath();c.arc(0,0,34,3.5,4.95);draw(null,'#fffbe4bb',2.3);
    return sprite;
  });
  c=canvas.getContext('2d');c.scale(1.6,1.6);
  function stone(p,x,y,r,n=0) {
    c.save();c.translate(x,y);c.scale(r/36,r/36);
    c.drawImage(pieces[p],-48,-48,96,96);
    if (n>=6) {circle(0,0,18,'#0c1d20','#d9ae6b');label(n,0,0,22,'#fff0bb');}
    c.restore();
  }
  function die(x,y,n,a,scale,cube=false) {
    c.save();c.translate(x,y);c.rotate(a);c.scale(scale,scale);
    box(-30,-23,67,65,12,'#0b120f70');
    box(-32,-28,64,65,11,cube?'#80420f':'#708f89','#141b18',2);
    box(-32,-32,64,64,11,cube?gold(-32,-32,64,64):grad(-20,-30,46,60,'#fffffff5','#d3eddfeb','#97bab4dd','#f1ffeced'),'#fffbdb',2);
    box(-28,-28,56,56,8,null,'#fafcdd8c',1.5);
    if(cube)label(n,0,1,31,'#40220e',800);
    else {
      const dot=(u,v)=>{circle(u,v+1,5.5,'#faffec');circle(u,v,5.2,rad(u+1,v+2,7,'#305851','#081a1d'));};
      if(n%2)dot(0,0);
      if(n>1){dot(-16,-16);dot(16,16);}
      if(n>3){dot(16,-16);dot(-16,16);}
      if(n===6){dot(16,0);dot(-16,0);}
    }
    c.restore();
  }
  function drawTable(g,ui={}) {
    c.drawImage(base,0,0,W,H);
    const {moves=[],selected,focus,hint,anim,demo,drag}=ui;
    const b=g.board, p=g.turn;
    const places=new Map();
    for(const m of moves) {
      if(selected==null) places.set(m.from,0);
      else if (m.from===selected&&(!places.has(m.to)||hint?.d===m.d)) places.set(m.to,m.d);
    }
    function mark(i,active) {
      const x=i===25?584:i===0?1159:xAt(i), top=i===25?!p:i===0?!!p:i>12;
      const highlight=active||hint&&(hint.to===i||hint.from===i);
      const color=highlight?'#fff3a6':'#70ffdf';
      const w=i===0?50:78;
      box(x-w/2,top?51:520,w,309,9,highlight?'#ffdc6b33':'#77fff51f',color,highlight?4:2.5);
      if(places.has(i)) {
        const d=places.get(i), y=top?381:499;
        circle(x,y,d?18:9,d?'#113932':color,color,2);
        if(d)label(d,x,y,25,color,700);
      }
    }
    for(const i of places.keys())mark(i,i===focus);
    if(selected!=null)mark(selected,true);
    const motion=anim?.kind==='step'?anim:null;
    for(let side=0;side<2;side++)for(let i=0;i<=25;i++) {
      const n=i===0?b.off[side]:i===25?b.bar[side]:b.cells[i]*(side?-1:1);
      const skip=drag&&side===p&&i===drag.from||
        motion&&((side===p&&motion.m.to===i)||(motion.m.hit&&side!==p&&i===25));
      const count=n-(skip?1:0);
      for(let k=0;k<Math.min(i?7:15,count);k++) {
        const [x,y]=location(i,side,k,count);
        if(i===0)box(x-18,y-9,36,18,6,side?grad(x,y-9,0,18,'#9faeac','#21344a','#081421'):gold(x,y-9,0,18),'#190d08',1.5);
        else stone(side,x,y,i===25?30:36,k===Math.min(6,count-1)?count:0);
      }
    }
    if(g.enabled&&!g.crawford)die(170,440,g.cube,0,0.82,true);
    const spinning=anim?.kind==='roll';
    if(g.dice.length||demo||spinning) {
      const t=spinning?anim.t:1;
      for(let j=0;j<2;j++) {
        const angle=(j?0.19:-0.16)+(1-t)*(j?5:-6);
        die((demo?327:831)+j*(demo?148:93)+Math.sin(t*pi*1.5)*38*(1-t),
          440+(j?1:-1)*(1-t)*97,spinning&&t<0.8?(Math.floor(t*16)+j*3)%6+1:demo?[5,3][j]:g.dice[j]||j+2,angle,demo?1.53:1);
      }
    }
    if(motion){
      const {m,old,t}=motion;
      function fly(side,from,to) {
        const n=(a,i)=>!i?a.off[side]:i===25?a.bar[side]:Math.abs(a.cells[i]);
        const start=n(old,from),end=n(b,to);
        const [x,y]=location(from,side,Math.min(6,start-1),start);
        const [xx,yy]=location(to,side,to?Math.min(6,end-1):end-1,end);
        const u=t*t*(3-2*t);
        stone(side,x+(xx-x)*u,y+(yy-y)*u-26*Math.sin(t*Math.PI),34+6*Math.sin(t*Math.PI));
      }
      if(m.hit)fly(1-p,m.to,25);
      fly(p,m.from,m.to);
    }
    if (drag) {
      c.save();c.globalAlpha=.88;
      stone(p,drag.x,drag.y,39);
      c.restore();
    }
  }
  function position(event,p) {
    const r=canvas.getBoundingClientRect(), x=(event.clientX-r.left)*W/r.width,y=(event.clientY-r.top)*H/r.height;
    // Pointer capture delivers releases outside the board too. Such releases
    // must never count as a move to the nearest point or an accidental exit.
    if(!(x>=0&&x<W&&y>=0&&y<H))return {x,y,i:-1};
    let i=-1;
    if(x>1128) {
      if(p?y<=400:y>=480)i=0;
    } else if(x>=544&&x<=624) {
      if(p?y>=480:y<=400)i=25;
    } else if(x>=40&&Math.abs(y-440)>=40) {
      const j=Math.min(11,Math.floor((x-40-(x>544?80:0))/84));
      i=y<440?j+13:12-j;
    }
    return {x,y,i};
  }
  return {draw:drawTable,position};
}
