'use strict';
window.CavernPaint = function(canvas) {
  const E=Cavern, ctx=canvas.getContext('2d'), bg=document.createElement('canvas');
  let g=ctx, old, scale, width, height, cam=0, seed, particles=[];
  const mint='#80ffe2', gold='#ffc24a', ink='#091b2b', cream='#fff5ce';
  const palettes=[
    ['#12455d','#268e91','#64dbcf','#103349','#0b243b','#338699'],
    ['#492836','#aa5140','#ffaf60','#482336','#291c30','#b65738'],
    ['#292657','#675abc','#ce9bff','#322652','#191836','#7960ac']
  ];
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
  function dot(x,y,r,c){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill()}
  function glow(x,y,r,c){
    const a=g.createRadialGradient(x,y,0,x,y,r);
    a.addColorStop(0,c);a.addColorStop(1,c.slice(0,7)+'00');dot(x,y,r,a);
  }
  function path(list,c,w=0){
    g.beginPath();for(const p of list)g.lineTo(...p);
    if(w){g.lineWidth=w;g.strokeStyle=c;g.stroke()}
    else {g.closePath();g.fillStyle=c;g.fill()}
  }
  function label(x,y,t,c=cream,size=15){
    g.font='bold '+size+'px "Microsoft YaHei UI","PingFang SC",sans-serif';
    g.textAlign='center';g.textBaseline='middle';
    const w=g.measureText(t).width+18;
    g.fillStyle='#051425dc';g.beginPath();g.roundRect(x-w/2,y-size*.84,w,size*1.65,5);g.fill();
    g.fillStyle=c;g.fillText(t,x,y);
  }
  function background(l){
    seed=157+l.i;
    const p=palettes[l.biome];
    const d=Math.min(3.5,Math.max(1,scale));
    bg.width=Math.ceil(1180*d);bg.height=Math.ceil(540*d);
    g=bg.getContext('2d');
    g.setTransform(d,0,0,d,50*d,0);
    rect(-50,0,1180,540,p[0]);
    glow(660,182,650,p[1]);glow(286,254,276,p[1]);
    for(let i=0;i<15;i++){
      const x=rand()*1260;
      path([[x,0],[x+rand()*110,0],[x-182,480],[x-320,480]],'#c7ffef09');
    }
    for(let i=0;i<2;i++){
      for(let x=-100;x<1140;x+=26+rand()*55) {
        let h=60+rand()*180-i*60;
        path([[x-66,540],[x,540-h-135],[x+32,540-h-90],[x+79,540]],p[i===0?0:3]+'82');
        path([[x-55,0],[x+22,h],[x+50,h*.45],[x+100,0]],p[0]+'90');
      }
    }
    // Abandoned tramline, with sagging cables and tiny warning lamps.
    for(const x of [138,601,966]){
      const y=186+rand()*85;
      for(let u=0;u<9;u++) {
        const v=y+u*38;
        path([[x-12,v+38],[x+12,v],[x-12,v],[x+12,v+38]],p[3],3);
      }
      rect(x-14,y,4,288,p[3]);rect(x+10,y,4,288,p[3]);rect(x-30,y,60,6,p[3]);
      rect(x-2,y-14,4,14,p[3]);dot(x,y-15,3,gold);
      for(const a of [-8,5]){
        g.beginPath();g.moveTo(x-22,y+a);g.quadraticCurveTo(x-226,y+95,x-500,y-26+a);
        g.strokeStyle=p[3];g.lineWidth=2;g.stroke();
      }
    }
    rect(-50,0,1180,540,'#02152b40');
    function cliff(points,side){
      const rim=side>0?540:0;
      path([[0,rim],...points,[1080,rim]],p[4]);
      for(let j=1;j<points.length;j++){
        const [a,b]=points[j-1], [x,y]=points[j];
        const mid=(a+x)/2;
        path([[a,b],[x,y],[mid+8,(b+y)/2+side*(8+rand()*40)]],p[5]+'88');
        path([[a,b],[mid,(b+y)/2+side*24],[x,rim],[a,rim]],p[3]);
        path([[a,rim],[mid,(b+y)/2+side*(24+rand()*50)],[x,rim]],ink+'94');
        path([[a,b],[x,y]],p[2],2.5);
      }
    }
    cliff(l.floor,1);cliff(l.roof,-1);
    for(let i=0;i<76;i++) {
      let x=rand()*1080, y=rand()<.34?0:540, a=y?1:-1;
      const h=(11+rand()*35)*a;
      path([[x-12,y],[x-7,y-.65*h],[x+6,y-h],[x+10,y]],p[5]);
      path([[x-7,y-.65*h],[x+6,y-h],[x+1,y]],p[2]+'ad');
      dot(x+5,y-h,1.7,p[2]);
    }
    for(const x of [-50,1080])rect(x,0,50,540,ink);
    g=ctx;
  }
  function miner(x,y,a=1) {
    g.save();g.translate(x,y);g.scale(a,a);
    rect(-6,-9,4,9,ink);rect(2,-9,4,9,ink);
    rect(-7,-18,14,13,ink);rect(-5,-18,10,11,'#ff8231');
    rect(-5,-13,10,3,cream);dot(0,-22,9,ink);dot(0,-22,7,gold);
    rect(-6,-24,12,6,ink);rect(-3,-23,8,3,mint);rect(-8,-26,16,3,cream);g.restore();
  }
  function deck(x,c,t) {
    const y=E.pad;
    rect(x-68,y,136,25,ink);rect(x-68,y-2,136,5,c);
    for(let i=-62;i<=59;i+=13) path([[x+i,y+17],[x+i+7,y+7]],c,5);
    for(const u of [x-65,x+65]){
      rect(u-2,y-19,5,18,ink);dot(u,y-19,4,c);glow(u,y-19,21,c+'a0');
    }
    label(x,y+42,t,c);
  }
  function person(s,p,i,t){
    if(s.mask&(1<<i))return;
    const {x,y}=p;
    const a=y-166;
    const near=Math.abs(s.x-x)<100;
    rect(x-55,a,110,127,near?'#ffdf6340':'#ffdf631a');
    g.setLineDash([6,6]);g.lineDashOffset=-t*12;
    path([[x-55,y-39],[x-55,a],[x+55,a],[x+55,y-39]],gold,1.7);
    g.setLineDash([]);
    const v=y-58+4*Math.sin(5*t);
    path([[x-8,v],[x,v+6],[x+8,v]],gold,4);
    glow(x,y-18,40,'#ffba40bb');miner(x,y,1.2);
    label(x,y+20,E.count(s)>=s.l.need?'加救 +500':'待救 '+(i+1),gold,14);
  }
  function hazards(s,t){
    const l=s.l;
    for(const w of l.winds){
      const x=w.x, a=E.line(l.roof,x), b=E.line(l.floor,x);
      rect(x-43,a,86,b-a,'#a4ffe612');
      const dir=Math.sign(w.force);
      for(let j=0;j<18;j++){
        const xx=x-35+j*29%71;
        const y=a+((j*37+t*dir*83)%(b-a)+b-a)%(b-a);
        path([[xx-4,y],[xx,y+5*dir],[xx+4,y]],'#d1ffe895',1.8);
      }
      label(x,b+19,dir<0?'上涌':'下压',mint,14);
    }
    for(const m of l.gates){
      const x=m.x,b=E.gateBottom(l,m,s.time);
      rect(x-13,0,26,b,'#172939');rect(x-7,0,14,b,'#70959a');
      rect(x-22,b-22,44,22,ink);
      for(let j=-18;j<15;j+=11)path([[x+j,b-4],[x+j+7,b-18]],gold,5);
      rect(x-22,b-3,44,4,'#ff6942');
      glow(x,b,32,'#ff724087');
    }
    if(!s.can){
      const {x,y}=l.fuel;
      glow(x,y,36,'#52ffb567');rect(x-11,y-13,22,26,ink);rect(x-8,y-10,16,20,mint);
      rect(x-5,y-1,10,3,ink);rect(x-1.5,y-5,3,11,ink);
      for(let i=0;i<4;i++)dot(x+19*Math.sin(t*2+i*1.57),y+19*Math.cos(t*2+i*1.57),1.8,mint);
    }
  }
  function craft(s,t){
    const {x,y}=s;
    if(s.mask && s.len>3){
      const p=E.tip(s);
      path([[x,y],[p.x,p.y]],ink,4);
      path([[x,y],[p.x,p.y]],Math.abs(s.swing)>.44?'#ff6548':cream,1.8);
      if(s.len>15) {
        for(let i=0;i<E.count(s);i++)miner(p.x+(s.mask===3?i*11-5:0),p.y+9,.68);
        rect(p.x-12,p.y+6,24,4,gold);
      }
    }
    g.save();g.translate(x,y);g.rotate(s.angle);
    if(s.inv>0 && Math.sin(t*32)>0)g.globalAlpha=.52;
    for(const a of [-1,1]){
      const f=s.jet*(1-s.tilt*a*.66);
      const u=a*20;
      if(f>0 && s.phase==='flying'){
        const h=12+f*(22+6*Math.sin(t*46+a));
        glow(u,12,19,'#ff9e30bd');
        path([[u-6,8],[u,8+h],[u+6,8]],'#ff7d2c');
        path([[u-4,8],[u,8+h*.65],[u+4,8]],'#fffcd8');
      }
      rect(u-7,-11,14,22,ink);rect(u-5,-9,10,14,'#ff792f');
      rect(u-5,-8,10,4,gold);rect(u-5,-1,10,3,cream);
      rect(u-4,7,8,2,f?cream:'#5b6f73');
      path([[a*7,7],[a*10,15],[a*16,15]],cream,2.6);
    }
    dot(0,-1,17,ink);dot(0,-1,14,'#fc7228');
    path([[-13,-1],[-8,-11],[0,-14],[9,-11],[14,0]],gold);
    rect(-14,-3,28,6,cream);
    path([[-4,-10],[6,-10],[12,-3],[10,1],[-3,1]],ink);
    path([[-2,-9],[5,-9],[10,-4],[-2,-4]],mint);
    rect(-4,5,8,3,cream);rect(-1,3,3,7,cream);
    if(s.brake){g.beginPath();g.arc(0,0,33,0,Math.PI*2);g.strokeStyle=mint;g.lineWidth=1.6;g.stroke()}
    g.restore();
  }
  function burst(s,c){
    for(let i=0;i<24;i++){
      const a=i*2.4,r=20+Math.random()*88;
      particles.push({x:s.x,y:s.y,c,vx:r*Math.cos(a),vy:r*Math.sin(a),life:.7});
    }
  }
  function draw(s,t,elapsed){
    const d=Math.min(window.devicePixelRatio||1,2);
    const w=Math.round(canvas.clientWidth*d),h=Math.round(canvas.clientHeight*d);
    if(!w||!h)return;
    if(canvas.width!==w||canvas.height!==h||old!==s){
      canvas.width=w;canvas.height=h;
      scale=Math.min(Math.max(w/1080,h/540),w/530,h/478);
      width=w/scale;height=h/scale;
      if(old!==s)particles=[];
      old=s;background(s.l);
    }
    cam=width>=1080?(1080-width)/2:Math.max(0,Math.min(1080-width,s.x-width*.4));
    const top=(540-height)/2;
    g.setTransform(scale,0,0,scale,-cam*scale,-top*scale);
    rect(cam,top,width,height,'#071525');
    g.drawImage(bg,-50,0,1180,540);
    const l=s.l;
    for(let j=0;j<80;j++){
      dot((j*183.9+7*t)%1080,65+((j*j*5.14+385-9*t%385)%385),j%3===0?1.8:.9,'#fbffc461');
    }
    hazards(s,t);
    const enough=E.count(s)>=l.need;
    deck(95,'#a2cbd8','出发');
    deck(E.end,enough?mint:'#aec1c9',enough?'降落区':'等待救援');
    if(enough){
      rect(921,311,120,95,'#45ffbf16');
      for(let i=0;i<3;i++){
        const y=322+((t*22+i*18)%54);
        path([[970,y],[981,y+6],[992,y]],mint,2.6);
      }
    }
    l.people.forEach((p,i)=>person(s,p,i,t));
    craft(s,t);
    for(const a of particles){
      dot(a.x,a.y,Math.max(.2,a.life*5),a.c);
      a.x+=a.vx*elapsed;a.y+=a.vy*elapsed;a.vy+=160*elapsed;a.life-=elapsed;
    }
    particles=particles.filter(a=>a.life>0);
    if(width<1010){
      const x=cam+width/2-137,y=top+height-22;
      rect(x-13,y-9,300,19,'#061425dc');rect(x,y,274,2,'#728899');
      l.people.forEach((p,i)=>{if(!(s.mask&(1<<i)))dot(x+p.x/1080*274,y,5,gold)});
      rect(x+245,y-4,12,8,mint);dot(x+s.x/1080*274,y,6,cream);
    }
  }
  return {draw,burst};
};
