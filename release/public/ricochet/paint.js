'use strict';
window.ForgePaint = function (canvas) {
  const { W, H, BASE, FLOOR, target, preview, weakPoint, pullTime, guided } = window.Forge;
  const ctx = canvas.getContext('2d');
  let c = ctx, time = 0, shake = 0, cache, ratio;
  let lastTurn = 0, descent = 0, sight;
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const sparks = [], rings = [], labels = [], arcs = [];
  const flashes = new Map(), numbers = new Map();
  const tileId = o => o.x + W * o.y;
  let ballSprite;
  const tau = Math.PI * 2;
  const stops = (g, colors) => {
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  };
  function gradient(y, h, ...colors) { return stops(c.createLinearGradient(0,y,0,y+h),colors); }
  function radial(x,y,r,...colors) { return stops(c.createRadialGradient(x,y,0,x,y,r),colors); }
  function rect(x,y,w,h,color,r=0) {
    c.fillStyle = color;
    if (!r) c.fillRect(x,y,w,h);
    else { c.beginPath(); c.roundRect(x,y,w,h,r); c.fill(); }
  }
  function circle(x,y,r,color,line=0) {
    c.beginPath(); c.arc(x,y,r,0,tau);
    if (line) { c.lineWidth=line; c.strokeStyle=color; c.stroke(); }
    else { c.fillStyle=color; c.fill(); }
  }
  function path(color,points,line=0) {
    c.beginPath(); c.moveTo(points[0],points[1]);
    for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    if (line) { c.strokeStyle=color; c.lineWidth=line; c.stroke(); }
    else { c.fillStyle=color; c.fill(); }
  }
  function text(str,x,y,size,color,stroke=false) {
    c.textAlign='center'; c.textBaseline='middle';
    c.font='900 '+size+'px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
    if (stroke) { c.lineWidth=4; c.strokeStyle='#120e10'; c.strokeText(str,x,y); }
    c.fillStyle=color; c.fillText(str,x,y);
  }
  function layer(w,h,d,paint) {
    const el=document.createElement('canvas'), old=c;
    el.width=Math.round(w*d); el.height=Math.round(h*d);
    c=el.getContext('2d'); c.scale(d,d); paint(); c=old;
    return el;
  }
  function field() {
    rect(0,0,W,H,'#080d11');
    rect(16,22,608,680,gradient(22,680,'#151d25','#1b2a34','#101a21','#32231d'));
    c.save(); c.beginPath(); c.rect(16,22,608,680); c.clip();
    c.translate(320,417);
    for (let i=0;i<30;i++) {
      rect(-9,-190,18,26,'#0e181f',2); c.rotate(tau/30);
    }
    for (const [r,l] of [[158,30],[129,3],[106,8],[98,1],[66,10]]) circle(0,0,r,'#101b22',l);
    for (let i=0;i<6;i++) {
      circle(0,-157,8,'#263741'); rect(-11,65,22,40,'#101b22');
      c.rotate(tau/6);
    }
    path('#24333a',[-12,45,-35,21,-31,-5,9,-48,19,-8,29,-16,36,17,10,45,14,14,5,2]);
    c.restore();
    for(let x=16;x<625;x+=76) for(let y=22;y<=702;y+=68) {
      rect(x,y,75,67,'#070c101c',4);
      circle(x,y,1.8,'#adbfcb55');
    }
    for(const x of [0,W-16]) {
      rect(x,0,16,753,stops(c.createLinearGradient(x,0,x+16,0),['#362312','#edb767','#996441','#362115','#d18643']));
      for(let y=25;y<701;y+=68) {
        rect(x+2,y,12,62,'#0d1218',2);
        rect(x+4,y+3,8,56,gradient(y,57,'#495c62','#20262c','#141920'),2);
        circle(x+8,y+12,3,'#d7a267');
        rect(x+6,y+24,4,26,y>550?'#ff6d25':'#809294',2);
      }
    }
    rect(0,0,W,20,gradient(0,20,'#fed698','#c37c38','#311e12','#946339','#151718'));
    for(let x=25;x<622;x+=19) path('#241915',[x,3,x+9,3,x+3,14,x-6,14]);
    rect(0,FLOOR,W,11,'#511e10');
    for(let x=0;x<W;x+=18) path('#ff7126',[x,702,x+10,702,x+4,711,x-6,711]);
    rect(0,712,W,108,gradient(712,108,'#5b2f1d','#1a1b1d','#0d1319','#101d24'));
    rect(13,752,W-26,11,gradient(752,11,'#d3a05e','#65371d','#110d0b'),5);
    for(const x of [22,618]) circle(x,757,4,'#1f1e20');
    rect(18,769,604,42,'#071016',7);
    for(let x=28;x<618;x+=12) rect(x,775,5,30,'#14232b',2);
  }
  function steel(x,y,r) {
    circle(x,y,r,'#090f13');
    circle(x,y,r-.7,radial(x-r*.33,y-r*.48,r*1.5,'#fff','#c6e1ec','#637f91','#182734','#101923','#ffad54'));
    circle(x-r*.23,y-r*.48,r*.22,'#fff');
    path('#ffb355',[x-r*.68,y+r*.39,x,y+r*.61,x+r*.73,y+r*.18,x+r*.42,y+r*.62,x,y+r*.76]);
  }
  const colors={
    bomb:'#ff563b',rotor:'#e0baff',magnet:'#73b7ff',plus:'#ffdf67',split:'#44f8dc',core:'#ff8229',ore:'#ffaf56',mark:'#ffda57',hammer:'#77f9f0',
    crit:'#ffdf57',shock:'#69ffea',hot:'#ff9748',clear:'#fff196',miss:'#ffedd0'
  };
  function emblem(kind) {
    const col=colors[kind];
    if (kind==='rotor') {
      for (let i=0;i<8;i++) { rect(-4,-26,8,9,'#ba90ff',2); c.rotate(tau/8); }
      circle(0,0,21,'#6e4aa3');circle(0,0,19,col,3);
      for(let i=0;i<3;i++){path(col,[-3,-3,-13,-8,-3,-15,4,-12,3,-2]);c.rotate(tau/3);}
      circle(0,0,6,'#321d53');circle(0,0,3,'white');
      return;
    }
    circle(0,0,23,'#0c141a');circle(0,0,21,col,2.6);circle(0,0,18,col+'23');
    if(kind==='magnet'){
      c.beginPath();c.arc(0,1,10,0,Math.PI);c.lineWidth=6;c.strokeStyle=col;c.stroke();
      for(const x of [-13,7]) {rect(x,-5,6,7,col);rect(x,-12,6,5,'#fff');}
    }else if(kind==='plus'){
      rect(-12,-3,24,6,col,1);rect(-3,-12,6,24,col,1);
    }else if(kind==='split'){
      for (const [x,y] of [[-10,-6],[10,-6],[0,10]]) {
        path(col,[0,2,x,y],3);circle(x,y,4.6,col);
      }
    }else if(kind==='core'){
      path(col,[-7,13,-14,2,4,-16,6,-4,11,-7,13,6,2,14,3,1]);
    }else if(kind==='bomb'){
      for(let i=0;i<8;i++){path(col,[-5,-5,0,-17,5,-5]);c.rotate(tau/8);}
      circle(0,0,9,'#fff1b5');
    }else if(kind==='mark'){
      for(let i=0;i<4;i++){
        path(col,[-12,-4,-12,-12,-4,-12],3);c.rotate(tau/4);
      }
      path(col,[0,-7,6,0,0,7,-6,0]);
    }else if(kind==='hammer'){
      c.save();c.rotate(-.68);
      rect(-2,-1,4,16,col,1);rect(-13,-10,26,10,col,2);
      rect(-11,-9,3,7,'#ddfffc');rect(6,-9,2,7,'#196963');
      c.restore();
    }else steel(0,0,13);
  }
  function icon(kind) {
    const el=layer(56,56,2,()=>{c.translate(28,28);emblem(kind);});
    el.setAttribute('aria-hidden','true');return el;
  }
  function ore(o) {
    const core=o.kind==='core', bomb=o.kind==='bomb';
    const col=core?'#ff9c20':bomb?'#ff5039':o.max>14?'#ff783f':o.max>8?'#ffa942':'#84bfd1';
    const edge=o.w/2;
    rect(-edge,-28,o.w,62,'#080d11',10);
    rect(-edge,-30,o.w,60,gradient(-30,60,col,'#5a493b','#171d25',col),10);
    rect(-edge+2,-28,o.w-4,56,gradient(-28,56,'#475962','#1a252e','#10161f'),9);
    if (core || bomb) {
      rect(-edge+5,-25,o.w-10,50,core?'#742810':'#7c201d',7);
      rect(-edge+8,-22,o.w-16,44,'#250f10',6);
      for(const x of [-edge+7,edge-7]) for(const y of [-22,22]) circle(x,y,2.5,'#ffd694');
      if(core){
        c.save();c.translate(-36,0);emblem('core');c.restore();
        rect(-57,21,114*o.hp/o.max,4,'#ffbc40');
      }else{
        c.save();c.translate(-12,0);c.scale(.76,.76);emblem('bomb');c.restore();
      }
    }else{
      c.save();
      if((o.row+o.col)%2) c.scale(-1,1);
      path(col+'aa',[-31,-17,-10,-27,25,-25,6,-17,-17,-7]);
      path(col+'66',[-31,-16,-19,-8,-17,10,-31,19]);
      path(col+'44',[27,-23,16,-8,21,9,31,16,31,-16]);
      path(col+'99',[-27,23,0,16,15,20,30,14,24,26,-23,27]);
      path(col,[-25,-22,-8,-28,15,-26,-10,-25,-16,-19]);
      path(col,[28,16,19,22,6,18,19,25,28,22]);
      if(o.hp<o.max*.7) path(col,[20,-27,14,-16,20,-11,14,1],2);
      if(o.hp<o.max*.4) path(col,[-30,16,-15,11,-18,3,-6,-3],2);
      c.restore();
    }
    text(o.hp,core?19:bomb?15:0,0,o.hp>9999?16:o.hp>999?20:o.hp>99?24:30,'#fff6db',true);
  }
  function mark(o,locked) {
    const half=o.w/2+1;
    c.save();
    c.strokeStyle='#ffdd55';
    const gap=locked||reduce?0:1.6*(1+Math.sin(time*6));
    for(const sx of [-1,1])for(const sy of [-1,1]){
      c.save();c.scale(sx,sy);
      const x=half+gap,y=30+gap;
      const corner=[x-14,y,x-4,y,x,y-4,x,y-14];
      path('#301700',corner,6);
      path(locked?'#fff6bb':'#ffdc42',corner,3);
      c.restore();
    }
    path('#42200b',[-11,26,0,16,11,26,0,36]);
    path('#ffcf34',[-8,26,0,19,8,26,0,33]);
    if(locked)path('#fff9b9',[-4,26,0,22,4,26,0,30]);
    c.restore();
  }
  function tile(o,marked,locked,ready) {
    c.save();c.translate(o.x,o.y);
    const f=flashes.get(tileId(o));
    if(f&&!reduce){
      const strength=(1-f.age/.125)**2;
      c.translate(-f.nx*strength*3.2,-f.ny*strength*3.2);
      c.scale(1+strength*.035,1-strength*.055);
    }
    if(['ore','core','bomb'].includes(o.kind)) ore(o);
    else {
      const col=colors[o.kind];
      circle(0,0,34,radial(0,0,34,col+'66',col+'00'));
      if(!reduce){
        if(o.kind==='rotor')c.rotate(time*1.5);
        else c.translate(0,2*Math.sin(time*3+o.x));
      }
      emblem(o.kind);
    }
    if(f){
      c.globalAlpha=(1-f.age/.125)*.44;
      rect(-o.w/2,-30,o.w,60,f.col,10);
      c.globalAlpha=1;
    }
    if(o.row===9 && ['ore','core','bomb'].includes(o.kind)) {
      rect(-o.w/2,-30,o.w,60,'#ff371837',10);
      rect(-o.w/2,26,o.w,4,'#ff531a',3);
    }
    if(marked)mark(o,locked);
    if(ready){
      const x=o.w/2-12;
      circle(x,-20,7,'#08252c');
      path('#64ffeb',[x-1,-25,x+4,-25,x+1,-21,x+5,-21,x-3,-14,x-1,-19,x-5,-19]);
    }
    c.restore();
  }
  function effect(e) {
    const col=colors[e.type]||'#ffba5c';
    const x=e.hitX??e.x,y=e.hitY??e.y;
    const str=({hot:'过载  ·  直击 +1',split:'分裂',magnet:'全场磁吸',plus:'弹仓 +1',
      crit:'弱点  +'+e.value,shock:'震击  ×'+e.value,miss:'靠近矿石时再按',clear:'炉心熔毁'})[e.type];
    if(str){
      const big=['clear','hot','shock','miss'].includes(e.type);
      const left=big?W/2:Math.min(W-82,Math.max(82,e.x));
      const top=big?(e.type==='miss'?658:122):Math.max(94,e.y-36);
      if(big){
        const prev=labels.findIndex(p=>p.big);
        if(prev>=0)labels.splice(prev,1);
      }
      if(labels.length<6||big)labels.push({x:left,y:top,age:0,col,str,big});
    }
    if(e.type==='miss')return;
    if(e.type==='arc'){
      if(arcs.length<48)arcs.push({...e,age:0});
      return;
    }
    if(e.type==='hit'||e.type==='break'){
      const k=tileId(e);
      if(e.type==='hit'){
        flashes.set(k,{age:0,nx:e.nx||0,ny:e.ny||0,col:e.kind==='core'?'#ffb947':'#fff7d0'});
      }else flashes.delete(k);
      // Merge a burst on the same tile. Avoid covering other targets with damage text.
      if(e.value>=3||e.kind==='core'||numbers.has(k)){
        const n=numbers.get(k);
        if(n||numbers.size<7)numbers.set(k,{
          value:e.value+(n?.value||0),age:0,x:e.x-8,
          y:Math.max(33,e.y-23),col:e.kind==='core'?'#ffb864':'#ffefae'
        });
      }
    }
    if(['bomb','rotor','split','magnet','break','plus','crit','clear','shock'].includes(e.type)&&rings.length<38){
      const radius=({bomb:e.value*69+21,shock:132,crit:75,clear:275})[e.type]||51;
      rings.push({x:e.x,y:e.y,col,radius,age:0});
    }
    if(reduce)return;
    shake=Math.max(shake,({bomb:5,shock:6,crit:2.5,clear:8})[e.type]||0);
    const shattered=e.type==='break';
    const count=({break:14,wall:2,hit:4,crit:17,bomb:22,hot:11,clear:46,shock:25})[e.type]||6;
    const angle=Math.atan2(e.ny||0,e.nx||0);
    for(let i=0;i<count&&sparks.length<180;i++){
      const a=e.nx!==undefined&&!shattered?angle+(Math.random()-.5)*2.6:Math.random()*tau;
      const v=80+Math.random()*(shattered?360:240);
      const chip=shattered&&i<5;
      sparks.push({x:chip?e.x:x,y:chip?e.y:y,dx:v*Math.cos(a),dy:v*Math.sin(a),
        age:0,life:chip ? .46:.12+Math.random()*.18,chip,angle:a,col:i%3===0?'#fff9cd':col});
    }
  }
  function placeBanner(g) {
    // Prefer open lanes. Cover the status strip only when every lane is busy.
    for(const p of labels)if(p.big && !p.placed){
      const choices=[560,492,424,356,288,220,152,628];
      const free=choices.find(y=>g.blocks.every(o=>!o.hp||
        Math.abs(o.x-W/2)>o.w/2+125||Math.abs(o.y-y)>62));
      p.y=free??790;
      p.placed=true;
    }
  }
  function effects(dt) {
    for(const [k,f] of flashes){
      f.age+=dt;
      if(f.age>=.125)flashes.delete(k);
    }
    c.save();
    for(const list of [arcs,rings,sparks])for(let i=list.length-1;i>=0;i--){
      const p=list[i];p.age+=dt;
      const t=p.age/(p.life||(list===arcs ? .19:.34));
      if(t>=1){list.splice(i,1);continue;}
      c.globalAlpha=1-t;
      if(list===arcs){
        const dx=p.hitX-p.x,dy=p.hitY-p.y;
        const k=24/Math.max(24,Math.hypot(dx,dy));
        const x=p.x+dx*k,y=p.y+dy*k;
        const midX=(p.hitX+x)/2,midY=(p.hitY+y)/2;
        const bolt=[p.hitX,p.hitY,midX+6,midY-5,midX-6,midY+5,x,y];
        path('#15d4e6',bolt,8);path('#dbfff7',bolt,3);
      }else if(list===rings){
        const radius=reduce?p.radius*.55:8+p.radius*(1-(1-t)**3);
        circle(p.x,p.y,radius,p.col,Math.max(.5,4*(1-t)));
        if(!reduce&&t<.35)circle(p.x,p.y,radius,radial(p.x,p.y,radius,p.col+'7a',p.col+'00'));
      }else{
        p.x+=p.dx*dt;p.y+=p.dy*dt;p.dy+=dt*560;
        if(p.chip){
          c.save();c.translate(p.x,p.y);c.rotate(p.angle+t*6);
          c.scale(1-t,1-t);
          path('#536472',[-7,-3,6,-7,8,1,0,7,-7,3]);
          path(p.col,[-7,-3,6,-7,0,-1]);
          path('#1d2933',[8,1,0,7,-7,3,0,-1]);
          c.restore();
        }else path(p.col,[p.x,p.y,p.x-p.dx*.031,p.y-p.dy*.031],2.5);
      }
    }
    for(const [k,p] of numbers){
      p.age+=dt;
      const t=p.age/.44;
      if(t>=1){numbers.delete(k);continue;}
      c.globalAlpha=Math.min(1,(1-t)*2);
      text('−'+p.value,p.x,p.y-(reduce?0:Math.min(14,p.y-32)*t),p.value>999?15:17,p.col,true);
    }
    for(let i=labels.length-1;i>=0;i--){
      const p=labels[i];p.age+=dt;
      const t=p.age/(p.big ? .84:.69);
      if(t>=1){labels.splice(i,1);continue;}
      c.globalAlpha=Math.min(1,(1-t)*2.3);
      const y=p.y-(reduce||p.big?0:34*t);
      if(p.big)rect(p.x-123,y-21,246,42,'#080e16df',8);
      text(p.str,p.x,y,p.big?26:21,p.col,true);
    }
    c.restore();
  }
  function draw(g,dt,aim,near) {
    time+=dt;
    const d=Math.min(2.5,Math.max(1,Math.ceil(canvas.clientWidth*devicePixelRatio/W*2)/2));
    if(ratio!==d){ratio=d;canvas.width=W*d;canvas.height=H*d;cache=layer(W,H,d,field);ballSprite=layer(22,22,d,()=>steel(11,11,10));}
    c.setTransform(d,0,0,d,0,0);
    c.drawImage(cache,0,0,W,H);
    const flying=g.phase==='flight',hot=flying && g.combo>=target(g);
    const warning=g.blocks.some(o=>o.hp&&o.row===9&&['ore','core','bomb'].includes(o.kind));
    rect(16,FLOOR-42,608,42,gradient(FLOOR-42,42,'#ff520000',warning?'#ff3900aa':'#ff6a0026'));
    if(hot || g.magnet>0) {
      const col=hot?'#ff8519':'#65c6ff';
      rect(13,22,4,680,col);rect(623,22,4,680,col);
    }
    if(lastTurn!==g.turn){
      if(lastTurn && !reduce && g.round>1)descent=.25;
      lastTurn=g.turn;sight=null;flashes.clear();numbers.clear();
    }
    descent=flying ? 0 : Math.max(0,descent-dt);
    if(g.phase==='aim'&&(!sight||sight.angle!==g.angle||sight.pull!==g.perks.pull)){
      const route=preview(g,g.angle);
      sight={angle:g.angle,pull:g.perks.pull,route,mark:weakPoint(g),points:route.flatMap(p=>[p.x,p.y])};
    }
    const marked=flying?g.mark:sight?.mark;
    const bonus=g.phase==='aim'?sight.route.at(-1).bonus:0;
    c.save(); c.beginPath();c.rect(16,22,608,680);c.clip();
    if(descent)c.translate(0,-68*(descent/.25)**3);
    if(shake>0){c.translate(Math.sin(time*90)*shake,Math.cos(time*72)*shake);shake=Math.max(0,shake-dt*45);}
    for(const o of g.blocks)if(o.hp)tile(o,o===marked,bonus>0,near?.has(o));
    c.restore();
    if(g.phase==='aim'){
      const end=sight.route.at(-1);
      const tint=bonus?'#ffda48':g.perks.pull?'#90ceff':'#fff6c9';
      c.save();c.lineCap='round';c.setLineDash([1,15]);
      c.lineDashOffset=reduce?0:-time*42;
      path(tint,sight.points,aim?6:4);
      c.restore();
      circle(end.x,end.y,10,tint,2);
      if(bonus)circle(end.x,end.y,4,'#fff8bb');
    }
    const x=g.origin;
    c.save();c.translate(x,BASE);
    circle(0,0,23,'#0e161c');circle(0,0,20,'#ca8d45',4);
    c.rotate(g.angle);
    const recoil=flying&&g.pending&&!reduce?Math.max(0,g.delay)*58:0;
    c.translate(0,recoil);
    rect(-12,-37,24,35,'#b06a30',4);rect(-9,-33,18,27,'#242e35',4);
    rect(-14,-38,28,7,'#ffb64d',2);
    if(!flying||g.pending)steel(0,0,13);
    c.restore();
    if(flying && g.landing!==null)path('#ffe08a',[g.landing,732,g.landing-8,747,g.landing+8,747]);
    if(!g.cleared)for(const b of g.balls){
      const gold=b.lead&&g.mark;
      const tint=gold?'#ffe153':guided(g,b)?'#67c6ff':hot?'#ff8526':'#aee5ff';
      if(!reduce){
        const tail=hot||gold ? .048:.033;
        const dx=b.vy*.009,dy=-b.vx*.009;
        path(tint+'77',[b.x+dx,b.y+dy,b.x-dx,b.y-dy,b.x-b.vx*tail,b.y-b.vy*tail]);
        path(tint+'df',[b.x+dx*.58,b.y+dy*.58,b.x-dx*.58,b.y-dy*.58,
          b.x-b.vx*tail*.79,b.y-b.vy*tail*.79]);
      }
      if(gold||hot||b.power>1)circle(b.x,b.y,gold?13:11,gold?tint:'#ff9928');
      c.drawImage(ballSprite,b.x-11,b.y-11,22,22);
    }
    placeBanner(g);
    effects(dt);
    let line;
    if(labels.some(p=>p.big&&p.y===790))return;
    if(flying){
      const multiplier=Math.min(5,1+Math.floor(g.combo/10));
      const magnetic=g.magnet>0&&!g.cleared;
      const info=g.cleared?'炉心熔毁':magnetic?(g.pickupTime>0?'全场磁吸 ':'弹仓磁吸 ')+g.magnet.toFixed(1)+'s':
        !g.spent?(near?.size?'可震 '+near.size+' 块':'震击就绪'):'在场 '+g.balls.length;
      text(info,117,790,20,magnetic?'#8bd6ff':g.spent?'#e0edf7':'#7cfae8');
      text(g.combo+' 连击',320,790,24,hot?'#ffb84e':'#fff2d5');
      text((hot?'过载  ':'得分  ')+'×'+multiplier,520,790,20,hot?'#ff9041':'#d1e1eb');
      return;
    }
    if(aim==='cancel')line='松开取消发射';
    else if(g.turn===1&&bonus&&!aim)line='拖动瞄准，松开发射  ·  弱点 +'+bonus;
    else if(bonus)line=(warning?'警戒  ·  ':'')+'锁定弱点  ·  首击 +'+bonus;
    else if(warning)line='警戒！清除底排矿石';
    else if(g.round>=8)line='集中火力，击碎炉心';
    else if(aim)line='松开发射  ·  移到底部取消';
    else if(g.turn===1)line='拖动瞄准金色弱点  ·  松开发射';
    else if(g.perks.pull)line='弹仓磁吸  ·  '+pullTime(g)+' 秒';
    else line=g.spent?'拖动瞄准  ·  松开发射':'飞行时可按震击，震伤附近矿石';
    text(line,320,790,21,warning?'#ff9241':bonus?'#ffda54':'#f6dcaf');
  }
  return {draw,effect,icon,reset(){rings.length=sparks.length=labels.length=arcs.length=shake=lastTurn=descent=0;flashes.clear();numbers.clear();sight=null;}};
};
