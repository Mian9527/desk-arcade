'use strict';
// The station is drawn in a fixed coordinate system, with a separate camera for the title.
function polarScene(canvas, getState){
  const c=canvas.getContext('2d'),tau=Math.PI*2;
  let t=0,seed=42;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function disc(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
  function path(p,col,w=0){
    c.beginPath();c.moveTo(p[0],p[1]);
    for(let n=2;n<p.length;n+=2)c.lineTo(p[n],p[n+1]);
    if(w){c.lineWidth=w;c.strokeStyle=col;c.stroke()}else{c.closePath();c.fillStyle=col;c.fill()}
  }
  function gradient(y,h,...colors){
    const g=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  function glow(x,y,r,col){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col);g.addColorStop(1,'transparent');rect(x-r,y-r,2*r,2*r,g);
  }
  function label(x,y,str,size,color='#f9fffa'){
    c.textAlign='center';c.font='bold '+size+'px "Microsoft YaHei",sans-serif';c.fillStyle=color;c.fillText(str,x,y);
  }
  function sky(storm){
    rect(-600,-300,2300,900,gradient(-70,390,'#050e29','#123861','#438fbb','#f8b59f'));
    for(let i=0;i<220;i++){
      const x=random()*1900-370,y=random()*290-70;
      disc(x,y,random()*1.4,'#d4faffbd');
      if(i%16===0){rect(x-4,y,8,.8,'#ffffffe0');rect(x,y-4,.8,8,'white')}
    }
    c.save();c.globalCompositeOperation='lighter';
    for(let b=0;b<3;b++){
      const g=gradient(-30,165,'#60ffff00',b===2?'#926cec46':'#39edbf53',b===2?'#b894f7ae':'#47ffdca6');
      c.fillStyle=g;
      c.save();
      for(let i=-400;i<1500;i+=3){
        const d=Math.sin(i*.009+b*.85+t*.15);
        const y=86+49*d+24*Math.sin(i*.017-b+t*.2)-b*42;
        c.setTransform(camera);
        c.translate(i,y-135);c.transform(1,0,-.34,1,0,0);
        c.globalAlpha=(.44+.28*Math.sin(i*.027+b)+random()*.24)*(storm?.28:1);
        c.fillRect(0,-30,3.3,165);
      }
      c.restore();
    }
    c.restore();
    glow(865,109,127,'#baffff91');
    disc(865,109,50,gradient(59,100,'#fffbed','#b8facb'));
    disc(881,98,46,gradient(52,92,'#1d4763','#518da2'));
    c.save();c.translate(865,109);c.rotate(-.29);
    for(let i=0;i<3;i++){c.beginPath();c.ellipse(0,0,88+i*6,10+i*3,0,0,Math.PI);c.strokeStyle='#e0fffbb0';c.lineWidth=1.5;c.stroke()}c.restore();
    for(let row=0;row<3;row++){
      for(let x=-550;x<1600;x+=80+random()*100){
        const y=135+row*44+random()*78,w=95+random()*150,base=380;
        const light=['#8abedb','#5288b4','#285783'][row],dark=['#5486b0','#315685','#17355b'][row];
        path([x-w,base,x-w*.46,(y+base)*.5-17,x,y,x+w*.32,y+53,x+w,base],light);
        path([x,y,x+w*.32,y+53,x+w,base,x-w*.35,base,x+.08*w,y+72],dark);
        path([x-w*.46,(y+base)*.5-17,x,y,x+w*.32,y+53,x+w*.1,y+37,x+.04*w,y+47,x,y+21,x-w*.23,y+93,x-w*.13,y+49],row===2?'#69a0be':'#add7e8');
        for(let i=0;i<8;i++){
          const f=random()*.75;
          path([x-f*w*.6,y+(base-y)*f,x-f*w*.69-10,y+(base-y)*f+32,x-f*w*.63,y+(base-y)*f+13],dark);
        }
      }
    }
    rect(-550,329,2200,300,gradient(329,158,'#a2d2e3','#5691b8','#163560'));
    for(let i=0;i<105;i++){
      const x=random()*1800-400,y=random()*125+336;
      path([x,y,x+random()*150,y-5,x+50,y+2],i%2?'#dffbff50':'#19366133');
    }
    path([-500,386,30,361,221,385,649,374,1008,351,1600,380,1600,409,-500,413],'#c4ebf5');
    path([-500,412,400,396,990,381,1590,404,1590,480,-500,460],'#5383ac');
    if(storm)rect(-500,-300,2000,900,'#94b6cf60');
  }
  function person(x,y,col,scale=1,move=false){
    c.save();c.translate(x,y);c.scale(scale,scale);
    const v=move?Math.sin(t*7)*3:0;
    rect(-8-v,-9,6,10,'#142b45');rect(2+v,-9,6,10,'#142b45');
    rect(-11,-23,20,16,'#14263d');rect(-8,-25,16,18,col);rect(-8,-14,16,3,'#fff4ce');
    rect(-13,-22,6,12,'#3b5167');rect(6,-22,5,11,col);rect(7,-13,5,5,'#162a49');
    disc(0,-30,12,'#23334b');disc(0,-30,11,col);disc(2,-30,9,'#ffeaca');
    rect(-4,-35,14,9,'#112740');rect(0,-34,8,3,'#62cad9');rect(5,-34,2,4,'#d6ffff');c.restore();
  }
  function cabin(x,y,id,power,crew,up=false){
    c.save();c.translate(x,y);
    const lit=power>0;
    const hue=lit?['#ffb658','#a8edb3','#ffcea0','#86cfea','#f78d5d','#ffc366'][id]:'#6691af';
    path([-4,83,-4,6,8,-4,185,-4,197,6,197,83],'#122339');
    rect(2,6,189,72,'#36516b');rect(9,10,175,66,gradient(10,66,lit?'#774234':'#172f52',hue));
    rect(10,67,172,9,'#3f4150');
    for(let n=0;n<6;n++){rect(13+n*29,14,2,48,'#172d4736');rect(12+n*29,69,25,2,'#dda86377')}
    if(id===0){
      rect(23,11,14,56,'#713b30');rect(16,24,63,43,'#383e4a');
      rect(21,29,53,30,'#1c2637');
      for(let j=0;j<6;j++){
        const h=10+Math.sin(t*5+j*3)*4;
        path([24+j*8,56,29+j*8,56-h-8,32+j*8,56],lit?'#ff7538':'#6384a5');
        rect(24+j*8,54-h*.6,7,h*.6,lit?'#fff1a6':'#90cbe6');
      }
      rect(135,29,40,38,'#683932');disc(155,43,10,'#f4dc9e');path([155,43,160,37],'#ad3722',2);
      if(lit)glow(50,41,67,'#ff833883');
    }else if(id===1){
      for(const u of [20,124])for(const v of [40,65]){
        rect(u,v,48,3,'#385655');
        for(let j=0;j<4;j++){
          const a=u+6+j*11;rect(a-4,v-7,8,7,'#894737');
          path([a,v-7,a-7,v-17,a,v-13,a+6,v-21,a+3,v-8],'#177851');
        }
      }
    }else if(id===2){
      for(const u of [17,126]){
        rect(u,47,49,21,'#394659');rect(u+3,20,42,27,'#17243c');rect(u+6,23,36,20,'#397998');
        path([u+7,36,u+14,33,u+21,37,u+27,27,u+34,36,u+41,34],'#84fcff',2);
      }
    }else if(id===3){
      for(let i=0;i<7;i++){rect(16+24*i,22,16,42,'#1c384c');rect(20+24*i,28,8,31,hue)}
    }else if(id===4){
      for(const u of [19,113])for(const v of [37,61]){
        rect(u,v,57,5,'#543738');rect(u,v-7,52,7,'#e2a27e');rect(u,v-10,14,9,'#fff0bd');
      }
    }else{
      rect(18,45,155,8,'#723d2e');rect(29,53,6,15,'#49252a');rect(150,53,6,15,'#49252a');
      for(let u=30;u<=150;u+=30){rect(u,37,12,8,'#fffbce');rect(u,25,3,8,'#fff6cfaa')}
    }
    for(const u of [36,130]){
      rect(u,10,26,4,lit?'#fffbd9':hue);
      if(lit)path([u,14,u+26,14,u+46,63,u-18,63],'#fff5b42a');
    }
    crew.forEach((i,j)=>person(95+(j-(crew.length-1)/2)*27,67,Colony.people[i][3],.92));
    rect(1,76,191,7,'#15243b');rect(10,77,172,2,hue);
    rect(0,-3,193,8,'#4a6b81');
    path([-5,2,0,-6,43,-10,74,-7,138,-9,194,-5,199,2,155,2,128,6,124,2],'#defaff');
    if(!up){
      rect(63,-18,66,20,'#0e243b');label(96,-3,Colony.jobs[id]+' '+power,14,hue);
    }
    c.restore();
  }
  function base(s){
    const built=id=>!s||s.built.includes(id);
    const staff=j=>s?s.crew.map((v,i)=>{
      if(Colony.outside(s,i))return -1;
      return (Colony.offline(s,v)?4:v)===j?i:-1;
    }).filter(i=>i>=0):[[0],[1],[2],[3],[4]][j]||[];
    const team=s?.convoy?Colony.rescueStats(s):null;
    if(team){
      for(let i=0;i<team.teams;i++){
        const x=18+(i%2)*64,y=329+Math.floor(i/2)*32;
        path([x-4,y+28,x+10,y,x+38,y-7,x+54,y+19,x+46,y+29],'#254868');
        path([x+5,y+25,x+17,y+1,x+40,y-1,x+48,y+23],'#e7773f');
        path([x-2,y+8,x+9,y-4,x+38,y-9,x+50,y+2,x+17,y+6],'#c3eaff');
        rect(x+19,y+9,12,15,'#ffdd94');rect(x+36,y+10,6,7,'#ffe29d');
        glow(x+26,y+19,26,'#ffac508a');
      }
    }
    if(s?.city.includes(0)){
      c.save();
      c.translate(550,324);c.scale(1,.78);
      c.beginPath();c.arc(0,0,301,Math.PI,tau);c.fillStyle='#80ffef2b';c.fill();
      c.strokeStyle='#c9fffcd9';c.lineWidth=4;c.stroke();
      for(let i=1;i<5;i++){
        c.beginPath();c.ellipse(0,0,i*61,301,0,Math.PI,tau);
        c.strokeStyle='#91fceabf';c.lineWidth=1.6;c.stroke();
      }
      c.restore();
    }
    if(s?.city.includes(1)){
      for(let i=0;i<9;i++){
        const x=955+i*16,y=358+4*i;
        rect(x,y-11,2,11,'#0e2235');
        glow(x,y-11,14,'#ff843bef');disc(x,y-11,2,'#fff4b6');
      }
    }
    if(s?.city.includes(2)){
      for(let i=0;i<3;i++){
        c.beginPath();c.arc(925,99,12+i*9+5*Math.sin(t*2),-2.65,-.56);
        c.strokeStyle='#a7fff9';c.lineWidth=2.5;c.stroke();
      }
    }
    path([140,411,243,381,845,375,984,408,775,421],'#19345482');
    for(let x=231;x<875;x+=105){
      rect(x,355,13,48,'#162947');rect(x-7,398,27,6,'#263d5b');
      path([x+5,401,x+48,360,x+91,401],'#304663',6);
    }
    for(let i=0;i<3;i++){
      const x=235+219*i;
      rect(x-10,287,219,64,'#243853');
      if(built(i)){
        rect(x+44,242,106,65,'#2a415a');
        cabin(x,190,3+i,1,i===2?staff(4):[],true);
      }
      const power=s?(Colony.offline(s,i)?0:s.power[i]):2;
      cabin(x,300,i,power,staff(i));
      if(power)glow(x+100,404,66,'#ffbf6f65');
    }
    const roof=built(0)?183:292;
    rect(260,roof-47,17,51,'#182f48');rect(258,roof-47,21,7,'#fa9866');
    for(let i=0;i<11;i++){
      const phase=(i*9+t*16)%98;
      disc(268+phase*.65,roof-49-phase*.72,4+phase*.2,'rgba(219,247,255,'+(.34-phase*.0034)+')');
    }
    if(built(0)){
      rect(188,164,8,222,'#34526a');disc(192,162,9,'#ffb45d');
      c.save();c.translate(192,162);c.rotate(t*.67);
      for(let n=0;n<3;n++){path([0,-6,13,-29,0,-84,-3,-25],'#d5eff1');c.rotate(tau/3)}c.restore();
    }
    const level=s?(team?.teams??s.signal):3;
    path([884,389,925,135,966,389,884,389,957,338,900,294,945,243,914,207,930,176],'#182f46',6);
    rect(923,97,4,99,'#1a3851');
    for(let i=0;i<3;i++)rect(911-i*5,130+i*22,28+i*10,4,i<level?'#ffad66':'#8096a4');
    glow(925,99,25+6*Math.sin(t*4),'#ff5729ed');disc(925,99,4,'#ffedb0');
    path([924,111,960,119,950,124,960,131,924,126],'#fc6942');
    const order=s?.convoy?.order;
    if(order){
      const method=order.code%3;
      if(method===1){
        for(let j=0;j<3;j++){
          c.beginPath();c.arc(925,99,12+(t*24+19*j)%56,-1.2,.25);
          c.strokeStyle='#67fee6';c.lineWidth=3;c.stroke();
        }
      }else{
        const x=1012+Math.sin(t)*10;
        if(!method)person(x,391,Colony.people[order.who][3],1.14,true);
        else{
          rect(x-37,377,74,17,'#13263a');
          for(let j=-2;j<=2;j++)disc(x+14*j,386,6,'#617484');
          rect(x-35,356,66,21,'#ff863c');rect(x,339,28,19,'#223a4e');
          rect(x+5,343,18,10,'#ffe39c');
          path([x+28,379,x+54,376,x+50,362,x+57,389,x+39,389],'#436678',5);
          glow(x+33,367,28,'#ffb870e3');
        }
      }
    }
    if(!built(2))staff(4).forEach((i,j)=>person(805-j*27,408,Colony.people[i][3],.9));
    const trip=s?.trip;
    const x=trip?80+Math.sin(t)*30:118;
    path([x-56,409,x+45,409,x+56,400],'#071932',5);
    rect(x-52,385,95,20,'#172138');rect(x-48,387,42,14,'#ff843f');rect(x-29,387,5,14,'#ffebae');
    path([x-3,398,x,383,x+22,377,x+39,397],'#e05232');
    if(trip)person(x+3,387,Colony.people[trip.who][3],1,true);
    staff(3).forEach((i,j)=>person(196+j*30+Math.sin(t)*10,417,Colony.people[i][3],1.03,true));
    if(!trip){glow(x+44,392,45,'#ffec9988');disc(x+41,391,4,'#fffed3')}
    path([-600,436,-1,421,240,438,432,416,640,440,951,413,1600,418,1600,750,-600,750],gradient(410,84,'#83b6cf','#14304e','#091929'));
    for(let i=0;i<32;i++){
      const x=random()*1480-150,y=432+random()*28;
      path([x,y,x+25,y-6,x+75,y+2],'#bfdde739');
    }
  }
  let camera;
  function draw(){
    const s=getState(),menu=!s,storm=s&&Colony.forecast(s).code>=4;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const dpr=Math.min(window.devicePixelRatio||1.0,1.6);
    if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){
      canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    }
    const wide=width/height>1.18;
    const scale=menu?(wide?width*.00073:width*.00095):width/1100;
    const cx=menu&&wide?width*.68:width/2;
    const cy=menu?(wide?height*.68:Math.min(height*.34,width*.42)):height*.88;
    c.setTransform(scale*dpr,0,0,scale*dpr,(cx-550*scale)*dpr,(cy-406*scale)*dpr);
    camera=c.getTransform();seed=181;
    rect(-1200,-2000,4000,5000,'#091929');
    sky(storm);base(s);
    for(let i=0;i<(storm?400:110);i++){
      const speed=random()+.3;
      const x=((random()*2100-t*speed*(storm?180:16))%2100+2100)%2100-490;
      const y=(random()*820+t*speed*37)%820-250;
      path([x,y,x+(storm?11:1),y-2],'#edfaffae',speed*1.7);
    }
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let previous=0;
  function loop(now){
    if(!document.hidden&&!reduced.matches&&!document.body.classList.contains('paused')&&now-previous>65){
      t+=Math.min(.1,(now-previous)/1000);previous=now;draw();
    }
    requestAnimationFrame(loop);
  }
  new ResizeObserver(draw).observe(canvas);
  requestAnimationFrame(loop);return draw;
}


// Terrain, selected track and the current snowcat position share one coordinate system.
// The map is re-drawn only on a change of plan. The base canvas sleeps underneath it.
function convoyChart(s,n,path){
  const e=Colony;
  const wave=e.waves[n],leg=s.convoy.legs[n];
  const order=e.sector(s)===n?e.planned(s):null;
  const view=e.legView(s,n,path);
  const snow=['#b0e4fa','#91d8e9','#86bde6','#95c0f1'][n];
  const cols=['#1d4a69','#184b59','#243e64','#303660'];
  const glyphs=[
    '<path d="M-20 14-15-9-7-3 0-20 12-7 17-13 22 14Z" fill="#81c9ed"/><path d="m-15-9 3 15 5-9 4 17L0-20l7 20 5-7-2 14 7-20" fill="#eefbff"/><path d="M-22 14h45" stroke="#bdf0ff" stroke-width="4"/>',
    '<path d="M-11-13-23 8h7l-6 8H0l-5-7h5Zm18-8L-5 3h6l-7 12h26L13 3h6Z" fill="#6edaac"/><path d="m-11-13-8 14 8-4 6 2Zm18-8L0-7l6-4 8 3Z" fill="#dcfff7"/><path d="M-11 15v4M7 13v6" stroke="#aaeed9" stroke-width="4"/>',
    '<g fill="none" stroke-linecap="round" stroke-width="4"><path d="M-18-8Q-10-18 0-9T19-8M-18 5q9-8 18 0t18-1" stroke="#ae86fc"/><path d="M-15 13Q-7 5 1 13T17 12" stroke="#86e9ff"/></g><path d="M0-16 7-2 0-5-7-2Z" fill="#f3deff"/>',
    '<path d="M-23-10H-8L-3 3-9 17-23 12ZM23-10H9L4 17H23Z" fill="#70bdde"/><path d="M-22-10h14m16 0h15" stroke="#f4fdff" stroke-width="4"/><path d="M-15-18V1M15-18V1M-15-17Q0-2 15-17M-15-6H15" fill="none" stroke="#ffbf75" stroke-width="3"/>',
    '<path d="M-23 16-13-12 5-18 22 7 16 16Z" fill="#eb8953"/><path d="m-23 16 10-28L0 16Z" fill="#ffbe75"/><path d="M-17 16-12 2-7 16Z" fill="#293954"/><path d="M7-6V9M0 1h14" stroke="#fff8ef" stroke-width="5"/>'
  ];
  let art='';
  for(let i=0;i<9;i++){
    const d=i*19;
    art+='<path d="M-70 '+(277+d)+' Q 124 '+(85+d)+' 251 '+(106+d)+' T 474 '+(50+d)+' T 811 '+(80+d)+' T 1190 '+(d-20)+'" fill="none" stroke="#b2e5e9" stroke-width="1.6" opacity=".11"/>';
  }
  for(let j=0;j<8;j++){
    const x=80+j*133,y=238+Math.sin(j*6.9+n)*15;
    art+='<g transform="translate('+x+' '+y+') scale(.83)"><path d="M-52 19-13-22 6-8 25-29 62 21Z" fill="#467498"/><path d="M-52 19-13-22 6-8-12-13-14-7-21-10ZM0-2 25-29 62 21 24-15 16-4 17-12Z" fill="'+snow+'"/><path d="M23-17 5 16 45 16ZM-15-11-34 16H2Z" fill="#173355"/></g>';
  }
  const lines=[],nodes=[];
  let driver=[94,235];
  for(const p of [0,1]){
    const selected=p===path,tiles=e.track(s,n,p);
    const spots=tiles.map((id,i)=>{
      const x=135+830*(i+1)/(tiles.length+1);
      const y=(p===0?132:328)+((i+n)%2?13:-13);
      return [x,y];
    });
    const pts=[[94,235],...spots,[1005,235]];
    const poly=arr=>arr.map(p=>p.join(',')).join(' ');
    const stroke=selected?'#ffcb88':'#82abc5';
    const done=leg.path===p?leg.step:0;
    const next=done+(order?.path===p?order.steps:0);
    if(done)driver=leg.arrived?[1005,235]:[spots[done-1][0],spots[done-1][1]+(p?-46:95)];
    lines.push('<polyline points="'+poly(pts)+'" fill="none" stroke="#06152d" stroke-width="15" stroke-linejoin="round" opacity=".7"/>');
    lines.push('<polyline points="'+poly(pts)+'" fill="none" stroke="'+stroke+'" stroke-width="5" stroke-dasharray="10 10" stroke-linejoin="round"/>');
    if(done)lines.push('<polyline points="'+poly(pts.slice(0,leg.arrived?pts.length:done+1))+'" fill="none" stroke="#69eccb" stroke-width="7" stroke-linejoin="round"/>');
    if(next>done)lines.push('<polyline class="march" points="'+poly(pts.slice(done,next===tiles.length?pts.length:next+1))+'" fill="none" stroke="#ffde8d" stroke-width="7" stroke-dasharray="14 8" stroke-linejoin="round"/>');
    const cy=p?361:124;
    nodes.push(`<g data-route="${p}" class="${leg.path===-1?'trackpick':''}">
      <rect x="13" y="${cy-24}" width="168" height="55" rx="21" stroke="${stroke}" stroke-width="2.5" fill="#0b1e35"/>
      <text x="97" y="${cy+13}" font-size="29" fill="${stroke}">${wave.paths[p][0]}</text>`);
    spots.forEach(([x,y],i)=>{
      const rim=i<done?'#70efd0':i<next?'#ffdf82':stroke;
      const id=tiles[i];
      nodes.push(`<g transform="translate(${x} ${y})" opacity="${selected?1:leg.path===-1?.86:.46}">
      ${i>=done&&i<next?'<circle r="38" fill="#ffb359" opacity=".23"/>':''}
      <circle r="30" stroke="${rim}" stroke-width="4" fill="#102841"/>
      ${i<done?'<path d="m-14 1 10 11 21-24" stroke="#7cffe0" stroke-width="7" fill="none"/>':glyphs[id]}
      <rect x="-77" y="36" width="154" height="36" rx="13" fill="#081b31" stroke="${rim}" stroke-width="1.2"/>
      <text y="62" font-size="26" fill="${i<done?'#87ffdb':'#e4f8ff'}">${e.terrain[id]} ${i<done?'✓':e.people[id][0]}</text></g>`);
    });
    nodes.push('</g>');
  }
  const tower=`<g transform="translate(1005 235)"><circle r="60" fill="url(#homelight)"/>
    <path d="M6 16 18-75 34 16 9 1 28-25 16-41" fill="none" stroke="#102944" stroke-width="6"/>
    <circle cx="18" cy="-75" r="6" fill="#ff7c62"/><path d="M-37-17H27V18H-37Z" fill="#b65336"/>
    <path d="M-44-13-36-26H28L38-13Z" fill="#d5f5fc"/><path d="M-29-5h14v14h-14zm21 0H6V9H-8Zm21 0h8V9h-8Z" fill="#ffe393"/>
    <path d="M-43 21H37" stroke="#10233c" stroke-width="8"/>
    <text y="54" font-size="26" fill="#e9f9ff">基地</text></g>`;
  const [cx,cy]=driver;
  const driverY=leg.arrived?cy+79:cy;
  return `<svg class="chart" role="img" aria-label="${wave.name}接应图，${wave.paths[path][0]}，已通过 ${leg.step} 处，共 ${view.tiles.length} 处" viewBox="0 0 1100 466" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="icewater" x1="0" x2=".25" y2="1"><stop stop-color="#101e3a"/><stop offset=".6" stop-color="${cols[n]}"/><stop offset="1" stop-color="#091d34"/></linearGradient>
      <radialGradient id="homelight"><stop stop-color="#ffa25b"/><stop offset="1" stop-color="#ff7540" stop-opacity="0"/></radialGradient>
      <pattern id="polargrid" width="55" height="55" patternUnits="userSpaceOnUse"><path d="M55 0H0V55" stroke="#e4f7ff" opacity=".1" fill="none"/></pattern>
    </defs>
    <rect width="1100" height="466" rx="12" fill="url(#icewater)"/>
    <rect width="1100" height="466" fill="url(#polargrid)"/>
    ${art}
    <g text-anchor="middle" font-weight="700">
    ${lines.join('')}${nodes.join('')}${tower}
    <circle cx="94" cy="235" r="20" fill="#071e37" stroke="#81def0" stroke-width="4"/>
    <text x="94" y="295" font-size="25" fill="#e6fbff">起点</text>
    <g transform="translate(${cx} ${driverY})">
    <circle r="41" fill="url(#homelight)"/><path d="M20-4 70-15 70 12Z" fill="#ffe8b6" opacity=".4"/>
    <rect x="-32" y="6" width="62" height="13" rx="6" fill="#09172a"/>
    <path d="M-31-12H-7V-20H16L32-5V9H-31Z" fill="#ff874d" stroke="#162842" stroke-width="3"/>
    <path d="M-3-16H13L23-6H-3Z" fill="#fce5ab"/><circle cx="29" r="4" fill="#fff9c6"/>
    <path d="M-26 13H24" stroke="#9eb3c9" stroke-dasharray="6 4" stroke-width="5"/></g>
    </g></svg>`;
}
