'use strict';
window.OrbitFlight = function (canvas, E) {
  const { W,H } = E, tau = Math.PI*2;
  const c = canvas.getContext('2d',{alpha:false});
  const surface = (w,h) => {
    const el=document.createElement('canvas');
    el.width=w; el.height=h;
    return el;
  };
  let seed=32;
  const random=()=> (seed=(1664525*seed+1013904223)>>>0)/4294967296;
  const cyan='#56f9ff', orange='#ff833e', coral='#ff4a61', violet='#cd89ff';
  const glows=new Map();
  function glow(x,y,r,color) {
    if (!glows.has(color)) {
      const el=surface(96,96), g=el.getContext('2d');
      const light=g.createRadialGradient(48,48,0,48,48,48);
      light.addColorStop(0,color);
      light.addColorStop(.22,color+'83');
      light.addColorStop(.6,color+'22');
      light.addColorStop(1,color+'00');
      g.fillStyle=light; g.fillRect(0,0,96,96); glows.set(color,el);
    }
    c.drawImage(glows.get(color),x-r,y-r,2*r,2*r);
  }
  function circle(x,y,r,color,stroke=0,a=0,b=tau) {
    c.beginPath(); c.arc(x,y,r,a,b);
    if (stroke) { c.lineWidth=stroke; c.strokeStyle=color; c.stroke(); }
    else { c.fillStyle=color; c.fill(); }
  }
  function poly(color, ...xy) {
    c.beginPath(); c.moveTo(xy[0],xy[1]);
    for (let i=2;i<xy.length;i+=2) c.lineTo(xy[i],xy[i+1]);
    c.closePath(); c.fillStyle=color; c.fill();
  }
  function line(x,y,u,v,color,w=1) {
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);
    c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  // Fractal value noise and a band of dust crossing the system. Built only once.
  function nebula() {
    const el=surface(640,360), g=el.getContext('2d'), img=g.createImageData(640,360);
    const lut=Array.from({length:65536},random);
    const mix=(a,b,k)=>a+k*(b-a);
    const smooth=x=>x*x*(3-2*x);
    function noise(x,y) {
      const a=Math.floor(x),b=Math.floor(y),k=smooth(x-a),i=(a+256*b)&65535;
      return mix(mix(lut[i],lut[(i+1)&65535],k),mix(lut[(i+256)&65535],lut[(i+257)&65535],k),smooth(y-b));
    }
    for(let y=0,i=0;y<360;y++) for(let x=0;x<640;x++) {
      let n=0;
      for(let f=1;f<80;f*=2) n+=noise(x*f/106,y*f/98)/(f**.78);
      const band=Math.exp(-(((y+x*.46-326)/94+n-1)**2));
      const k=Math.max(0,n-.48)**2*band, cold=noise(x/145,y/130);
      img.data[i++]=5+(49-42*cold)*k;
      img.data[i++]=12+(8+53*cold)*k;
      img.data[i++]=30+79*k;
      img.data[i++]=255;
    }
    g.putImageData(img,0,0);
    for(let i=0;i<1450;i++) {
      g.fillStyle='rgba(185,221,255,'+random()*.68+')';
      g.fillRect(random()*640,random()*360,random()+.12,.7);
    }
    g.translate(470,122);g.rotate(-.39);
    const planet=g.createRadialGradient(-20,25,24,0,0,112);
    planet.addColorStop(0,'#060e23');planet.addColorStop(.73,'#131c41');
    planet.addColorStop(.97,'#244179');planet.addColorStop(1,'#6191be');
    g.fillStyle=planet;
    g.beginPath();g.arc(0,0,112,0,tau);g.fill();
    for(let i=0;i<33;i++) {
      g.strokeStyle=i%4 ? '#85c6ff16' : '#bd93ff23';
      g.beginPath();g.ellipse(0,0,162+i*1.9,27+i*.52,0,-.85,Math.PI+.85);g.stroke();
    }
    return el;
  }
  const sky=nebula();
  const stars=Array.from({length:88},()=>({x:random()*1400,y:random()*810,d:random()}));
  let particles=[],waves=[],trail=[],rays=[];
  function feedback(events) {
    for (const e of events) {
      if(e.u!==undefined) {
        const path=[[e.x,e.y]],dx=e.u-e.x,dy=e.v-e.y;
        if(e.type==='arc') {
          const steps=Math.ceil(Math.hypot(dx,dy)/27);
          for(let i=1;i<steps;i++) path.push([e.x+dx*i/steps+random()*18-9,e.y+dy*i/steps+random()*18-9]);
        }
        path.push([e.u,e.v]);
        rays.push({type:e.type,path,life:e.type==='plant' ? .34 : .19});
        continue;
      }
      const color=({explode:orange,hurt:coral,hit:'#f9e6b0',gem:cyan,blast:orange,clear:cyan,dash:cyan,
        boost:violet,ice:'#89d3ff',disarm:'#42ffb0',detonate:coral,repair:'#8affb9',
        flare:'#ffda70',rebound:'#61ffcd'})[e.type];
      if (!color) continue;
      const count=e.type==='hit'?2:e.type==='explode'?19:7;
      for (let i=0;i<count;i++) {
        const a=random()*tau,v=random()*210+45;
        particles.push({x:e.x,y:e.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,
          life:random()*(count===2 ? .14 : .42)+.06,color});
      }
      if (count>2 && e.type!=='gem' && e.type!=='clear')
        waves.push({x:e.x,y:e.y,r:['blast','ice','flare'].includes(e.type)?e.value:e.value*2+28,life:.34,color});
    }
    if (particles.length>360) particles.splice(0,particles.length-360);
  }
  function effects(dt,p) {
    if (p.dash && dt) trail.push({x:p.x,y:p.y,life:.2});
    for (const f of trail) {
      c.globalAlpha=f.life*3;
      glow(f.x,f.y,48,cyan);
      f.life-=dt;
    }
    trail=trail.filter(f=>f.life>0);
    for (const w of waves) {
      c.globalAlpha=w.life*2;
      circle(w.x,w.y,w.r*(1-w.life/.35),w.color,3);
      w.life-=dt;
    }
    waves=waves.filter(w=>w.life>0);
    for(const ray of rays) {
      c.save();
      const rail=ray.type==='rail',plant=ray.type==='plant';
      const color=({arc:'#87aaff',rail:'#ffc56f',reflect:'#48ffda',plant:'#ff5992'})[ray.type];
      if(plant) c.setLineDash([9,8]);
      c.lineJoin='round';
      c.beginPath();
      ray.path.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
      c.globalAlpha=Math.min(1,ray.life*6);
      c.strokeStyle=color+'44';c.lineWidth=rail?17:9;c.stroke();
      c.strokeStyle=color;c.lineWidth=rail?6:3.8;c.stroke();
      if(!plant) { c.strokeStyle='#fff';c.lineWidth=1.65;c.stroke(); }
      c.restore();
      ray.life-=dt;
    }
    rays=rays.filter(ray=>ray.life>0);
    for (const f of particles) {
      c.globalAlpha=Math.min(1,f.life*4);
      line(f.x,f.y,f.x+f.vx*.029,f.y+f.vy*.029,f.color,2);
      f.x+=f.vx*dt;f.y+=f.vy*dt;f.life-=dt;
    }
    particles=particles.filter(f=>f.life>0);
    c.globalAlpha=1;
  }
  function player(s) {
    const {p}=s,color=p.boost?violet:cyan;
    if(s.build.blade) {
      circle(p.x,p.y,p.spin?146:86,'#3effc030',1.3);
      for(let i=0;i<s.build.blade;i++) {
        const b=E.bladeAt(s,i);
        const ready=!s.intercept[i];
        if(E.evolved(s,'blade')) line(p.x,p.y,b.x,b.y,'#7bffdbab',4);
        circle(p.x,p.y,p.spin?146:86,ready?'#69ffd586':'#86aade4a',4,b.a-.44,b.a);
        c.save(); c.translate(b.x,b.y);c.rotate(b.a);
        if(ready) glow(0,0,23,'#2affac');
        poly('#152a4a',-8,-15,6,-7,6,9,-10,21,-3,1);
        poly(ready?'#57fbc6':'#7997b8',-7,-14,4,-7,4,9,-9,20,0,5);
        poly('#ecfff9',0,-10,7,-3,6,8,-9,20,2,5);
        c.restore();
      }
    }
    for(let i=0;i<s.build.drone;i++) {
      const d=E.droneAt(s,i);
      line(d.x,d.y,p.x,p.y,'#85faff62');
      glow(d.x,d.y,15,violet);
      circle(d.x,d.y,5,'#341d58');circle(d.x,d.y,5,violet,2);circle(d.x,d.y,2,'white');
    }
    c.save();c.translate(p.x,p.y);c.rotate(p.a);
    if(p.focus) glow(0,0,50,'#ffb445');
    if(p.inv || p.dash) circle(0,0,p.dash?61:29,p.dash?cyan:'#bfffffa0',p.dash?3:1.7);
    for (const sign of [1,-1]) {
      c.save();c.scale(1,sign);
      glow(-20,9,20,color);
      poly(color,-13,6,-37-7*Math.sin(s.time*42),9,-13,12);
      poly('#fff',-14,7,-27,9,-14,11);
      poly('#040c20',31,0,-20,24,-13,11,-21,6,-17,0);
      poly('#d8f4ff',22,0,-17,21,-6,5,-13,0);
      poly(orange,8,6,-16,20,-8,10);
      poly('#678aad',11,4,-17,12,-16,6);
      poly('#fff',10,4,-14,7,-14,4);
      c.restore();
    }
    poly('#f7ffff',30,0,-10,-7,-18,0,-10,7);
    poly('#ff6826',30,0,14,-3,19,1,14,3);
    poly('#142443',14,0,0,-5,-9,0,0,5);
    poly(color,10,-1,-1,-3,-5,1,0,2);
    if(!p.inv && s.bullets.some(b=>(b.x-p.x)**2+(b.y-p.y)**2<145**2)) {
      circle(0,0,p.r,'#051535d0',3);
      circle(0,0,p.r,'#f0ffff',1.2);
      circle(0,0,2.6,'white');
    }
    circle(0,0,33,'#ffffff35',2);
    circle(0,0,33,p.cd?'#7e9dc6':color,2.3,-Math.PI/2,-Math.PI/2+tau*(1-p.cd/E.dashDelay(s)));
    if(p.boost && p.charge) circle(0,0,38,violet,2.5,-Math.PI/2,-Math.PI/2+tau*p.charge/100);
    c.restore();
  }
  function telegraph(e,t,s) {
    c.save(); c.translate(e.x,e.y);
    if (e.warn) {
      if(e.drift) {
        c.save();c.rotate(e.a);c.setLineDash([12,10]);
        line(0,0,1490,0,'#ff9b5380',2);
        c.setLineDash([]);
        for(let x=120;x<1460;x+=185) poly('#ffba79be',x,-6,x+13,0,x,6,x+5,0);
        c.restore();
      }
      const r=e.r+10+e.warn*13;
      circle(0,0,r,'#ff543f24');
      circle(0,0,r,orange,1.6);
      c.rotate(t*2);
      for (let i=0;i<4;i++) {
        c.rotate(tau/4);poly(orange,r+5,-5,r-4,0,r+5,5);
      }
    } else if (e.wind || e.fire) {
      const beam=e.pattern==='beam', ram=e.kind==='ram';
      if (e.pattern==='ring') {
        circle(0,0,e.r+e.wind*42,coral,2);
        const n=e.kind==='elite'?12:14+e.phase*4;
        c.rotate(e.a);
        for (let i=0;i<n;i++) {
          c.rotate(tau/n);line(e.r+4,0,e.r+24,0,'#ff8c7a',2);
          if(e.turn) {
            c.beginPath();c.moveTo(e.r+24,0);
            c.quadraticCurveTo(e.r+65,0,e.r+100,e.turn*27);
            c.strokeStyle='#ff7463ad';c.lineWidth=1.8;c.stroke();
          }
        }
      } else {
        const angles=beam?E.beamAngles(e):ram?[e.a]:E.fanAngles(s,e);
        for (const a of angles) {
          c.save();c.rotate(a);
          const end=beam?1600:ram?445:300;
          if (beam&&e.fire) {
            line(0,0,end,0,'#ff234b50',46);line(0,0,end,0,coral,26);line(0,0,end,0,'#fff2c6',12);
          } else {
            if (beam||ram) line(0,0,end,0,'#ff334526',28);
            c.setLineDash([10,6]);
            line(0,0,end,0,beam||ram?'#ff6652':'#ff9680ad',beam||ram?3:1.4);
          }
          c.restore();
        }
      }
    }
    c.restore();
  }
  function danger(f) {
    if(f.delay) return;
    const t=1-f.wind/f.duration, r=f.r;
    c.save();
    if(f.kind==='pulse') {
      c.translate(f.vertical?f.x:0,f.vertical?0:f.y);
      if(f.vertical) c.rotate(Math.PI/2);
      const size=f.vertical?H:W;
      if(f.wind) {
        c.fillStyle='#ff264225';c.fillRect(0,-r,size,r*2);
        c.setLineDash([10,7]);
        for(const sign of [-1,1]) line(0,sign*r,size,sign*r,'#ff6c77',1.6);
        c.setLineDash([]);
        line(0,0,size*t/2,0,coral,4);line(size,0,size-size*t/2,0,coral,4);
        for(let x=30;x<size;x+=62) {
          poly('#ffb395',x-4,-5,x+4,-5,x,2);
          poly('#ffb395',x-4,5,x+4,5,x,-2);
        }
      } else {
        line(0,0,size,0,'#ff384d68',48);line(0,0,size,0,coral,32);line(0,0,size,0,'#fff7cb',13);
      }
    } else if(f.kind==='tide') {
      for(const point of E.tidePoints(f)) {
        c.save();c.translate(point.x,point.y);c.rotate(point.a);
        line(0,0,42+t*65,0,'#ff37555e',2);
        poly('#ff5264',5,-10,23,0,5,10,10,0);
        poly('#ffeb9e',13,-4,22,0,13,4);
        c.restore();
      }
      c.translate(f.x,f.y);
      if(f.vertical) c.rotate(Math.PI/2);
      line(-r,0,r,0,'#53ffd1',11);
    } else {
      c.translate(f.x,f.y);
      if (f.wind) {
        circle(0,0,r,'#fc245923');
        c.setLineDash([7,6]);circle(0,0,r,'#ff6a86',1.5);c.setLineDash([]);
        circle(0,0,r,'#ff4260',3,-Math.PI/2,-Math.PI/2+t*tau);
        circle(0,0,r*(1-t),'#ff879c9e',1.7);
        glow(0,0,30,'#ff3d67');
        c.rotate(t*1.8);
        for(let i=0;i<6;i++) {c.rotate(tau/6);poly('#ff8690',20,0,4,-5,4,5);}
        circle(0,0,9,'#42152d');circle(0,0,5,'#fff0b3');
      } else {
        circle(0,0,r,'#ff395973');circle(0,0,r,'#ff8e85',5);glow(0,0,r,'#ff8673');
      }
    }
    c.restore();
  }
  function hull(kind,t) {
    if(kind==='mite') {
      poly('#b31e65',-17,-15,24,0,-17,15,-9,0);
      poly('#ffac53',-15,-15,24,0,-15,15,0,0);
      circle(-3,0,6,'#fff4a6');
      return;
    }
    if(kind==='miner') {
      circle(0,0,17,'#531338');
      circle(0,0,15,'#ee5881',2);
      c.save();c.rotate(t*.8);
      for(let i=0;i<4;i++) {
        c.rotate(tau/4);
        poly('#802355',8,-10,21,-8,17,9,8,9);
        poly('#ff5282',12,-10,20,-8,17,6,15,-4);
        poly('#ffb4c8',16,-9,24,-6,18,0);
      }
      c.restore();
      for(let i=0;i<6;i++) { c.rotate(tau/6);poly('#ff8098',13,0,3,4,3,-4); }
      circle(0,0,5,'#ffeeae');
      return;
    }
    if(kind==='nest') {
      poly('#431631',-19,-9,-4,-20,11,-13,19,0,11,13,-4,20,-19,9);
      poly('#d35224',-20,-6,6,-13,14,0,6,13,-20,6);
      for(const sign of [-1,1]) {
        c.save();c.scale(1,sign);
        poly('#5a2c3b',-20,14,-13,4,11,2,11,12,1,20);
        poly('#ffb439',-20,14,-1,14,11,7,4,19,-9,18);
        poly('#ffe5ac',6,6,16,1,5,14,0,15);
        circle(-7,8,4,'#ff7044');circle(-7,8,2.2,'#fff8ae');
        c.restore();
      }
      circle(10,0,4.1,'#fff1bb');
      return;
    }
    if(kind==='shield') {
      poly('#361b32',-19,-12,2,-17,17,-12,19,0,17,12,2,17,-19,12);
      for(const sign of [-1,1]) {
        c.save();c.scale(1,sign);
        poly('#8a4045',-22,7,3,2,14,9,4,16,-17,13);
        poly('#e59952',-17,12,3,8,12,9,4,15);
        poly('#ffc57e',-17,12,-6,10,5,15);
        line(-10,3,-10,7,'#ff6942',3);
        c.restore();
      }
      poly('#ffc87c',10,-15,20,-8,20,8,10,15,14,0);
      circle(0,0,25,'#ff912645',8,-1.24,1.24);
      circle(0,0,25,'#ffe5a6',2.5,-1.24,1.24);
      circle(7,0,4.6,coral);circle(7,0,2.5,'#fff2c5');
      return;
    }
    for(const sign of [-1,1]) {
      c.save();c.scale(1,sign);
      poly('#611946',-8,2,-22,22,3,18,24,12,8,7);
      poly('#ff6755',-22,22,-4,13,24,12,2,18);
      poly('#fff194',7,14,24,12,-4,8);
      c.restore();
    }
    poly('#d34639',-22,-6,4,-8,15,0,4,8,-22,6,-12,0);
    poly('#fff090',22,0,-6,-4,2,0,-6,4);
  }
  const accents={pulse:'#ff76d2',mine:'#ff5065',meteor:'#ffb162',hive:'#ffc64c',tide:'#b68bff'};
  function crown(route,t) {
    if (!route) return;
    const color=accents[route];
    c.save();
    if(route==='hive'||route==='mine') c.rotate(-t*.57);
    const n=({hive:3,mine:8,meteor:5,pulse:4,tide:2})[route];
    for(let i=0;i<n;i++) {
      c.rotate(tau/n);
      if(route==='tide') {
        circle(0,0,28,'#735a9a',3,-1.2,.93);
        circle(0,0,30,color,.7,-1.2,.93);
        poly(color,18,19,26,15,7,31);
      } else if(route==='pulse') {
        poly('#562547',12,-5,35,-2,29,4,13,6);
        poly(color,17,-3,35,-2,26,0,34,1,24,3);
        glow(31,0,5,color);
      } else if(route==='meteor') {
        poly('#64334a',10,-8,26,-8,31,0,21,9,11,3);
        poly(color,16,-4,26,-8,31,0,26,-3,21,4);
      } else if(route==='mine') {
        poly(color,16,-6,30,0,16,6);circle(25,0,1.3,'#fff6d9');
      } else {
        circle(23,0,8,'#613748');
        circle(23,0,7,color,1.5);
        circle(23,0,3,'#ffdf71');
      }
    }
    c.restore();
  }
  function enemy(e,t,route) {
    c.save();c.translate(e.x,e.y);
    const {r,kind}=e,big=kind==='boss'||kind==='elite';
    if(e.warn) c.globalAlpha=.25;
    if(e.slow) circle(0,0,r+5,'#8bcfff',2.5);
    if(e.drift&&!e.warn) {
      c.save();c.rotate(e.a);
      poly('#fd84245a',-12,-20,-115,0,-12,20);
      poly('#ffb0328c',-10,-13,-72,2,-10,13);
      glow(-20,0,41,'#ff8145');
      c.restore();
    }
    c.rotate(kind==='rock'?t*.32+e.id:e.a);
    c.scale(r/20,r/20);
    if (kind==='rock') {
      poly('#384368',-21,-5,-11,-18,8,-21,19,-9,21,9,8,18,-9,19,-18,11);
      poly('#9d92a3',-21,-5,-11,-18,8,-21,19,-9,4,-12,-10,-9,-18,11);
      poly('#646784',4,-12,19,-9,21,9,12,5);
      poly('#262d4c',-18,11,-3,4,12,5,21,9,8,18,-9,19);
      line(-19,-6,-11,-17,'#ffc38d',1.7);
      poly('#252a42',-8,-6,0,-9,4,-2,-3,2);
    } else if (big) {
      const col=kind==='boss'?[orange,coral,violet][e.phase-1]:orange;
      if(kind==='boss') {
        crown(route,t);
        for (const side of [1,-1]) {
          c.save();c.scale(1,side);
          poly('#110e26',-28,10,-12,29,9,28,25,16,-3,19,-8,9);
          poly('#5d536f',-27,11,-12,28,4,28,23,17,0,22,-8,12);
          poly('#cec1c8',-27,11,-12,28,4,28,-9,24);
          poly(col,-27,11,-12,22,-1,22,-8,14);
          poly('#26203c',-6,25,3,25,23,17,2,22);
          glow(-12,21,8,col);
          circle(-12,21,1.4,'#fffbd1');
          c.restore();
        }
      }
      circle(0,0,19,'#171533');circle(0,0,18,col,1);
      c.save();c.rotate(t*(.38+e.phase*.25));
      for (let i=0;i<6;i++) {
        c.rotate(tau/6);
        poly('#292445',10,-6,18,-10,23,-5,21,7,12,6);
        poly('#bd8fa3',11,-5,18,-10,22,-5,17,-3);
        poly('#584867',13,6,17,-3,22,-5,21,7);
        poly(col,20,-4,22,-5,21,6,19,5);
        line(14,-3,13,4,'#130f27',1.8);
      }
      c.restore();
      circle(0,0,12,'#16152a');circle(0,0,11,col,1.1);
      for(const sign of [1,-1]) {
        c.save();c.scale(1,sign);
        poly('#f5c7ae',8,8,24,10,20,6,12,4);
        poly('#8c4767',10,9,24,10,14,13);
        c.restore();
      }
      glow(0,0,17,col);circle(0,0,5.2,col);circle(1,0,3.4,'#fff9d7');
      if(e.guard>0) circle(0,0,25,'#96e4ff',1.2);
    } else if(['wasp','shield','miner','mite','nest'].includes(kind)) {
      hull(kind,t);
    } else {
      const ram=kind==='ram',sniper=kind==='sniper';
      for (const sign of [1,-1]) {
        c.save();c.scale(1,sign);
        poly('#261736',-19,0,-17,18,13,12,22,0);
        poly('#942951',-15,1,-19,19,10,12,18,0);
        poly(sniper?'#de84ff':'#ff6266',-19,19,13,11,ram?28:19,0,-6,9);
        poly('#ffc1a0',-19,19,13,11,ram?28:19,0,10,8);
        if(sniper) poly('#9965ce',-10,14,22,10,24,6,1,7);
        c.restore();
      }
      if(ram) poly('#ffaa63',30,0,-12,-6,-3,0,-12,6);
      glow(1,0,14,coral);circle(1,0,4,'#fff2cd');
    }
    if (e.flash) circle(0,0,18,'#fff9df55');
    c.restore();
    if(kind==='elite'&&!e.warn) {
      line(e.x-r,e.y-r-14,e.x+r,e.y-r-14,'#241e33',5);
      line(e.x-r,e.y-r-14,e.x-r+2*r*Math.max(0,e.hp/e.max),e.y-r-14,orange,4);
    }
  }
  // Render friendly effects below the telegraphs and hostile bullets.
  function armaments(s) {
    const {p,build:g,time:t}=s;
    for(const z of s.zones) {
      const {x,y,r}=z, remaining=z.life/z.duration;
      if(z.kind==='comet') {
        const color=z.echo?'#ffb474':'#ffe07d';
        circle(x,y,r,color+'14');
        circle(x,y,r,color+'aa',2);
        for(let i=0;i<4;i++) {
          const a=t*2+i*tau/4;
          circle(x,y,r*remaining,color,4,a,a+.85);
        }
        const u=x+remaining*145,v=y-remaining*270;
        line(u,v,u+32,v-61,color+'99',7);
        glow(u,v,36,orange);
        circle(u,v,8,'#ffefaf');
      } else if(z.kind==='well') {
        const size=Math.min(1,remaining*6);
        circle(x,y,r,'#8254ea19');
        circle(x,y,r,'#b292ff66',1.4);
        for(let i=0;i<6;i++) {
          const a=t*3+i*tau/3;
          circle(x,y,(i<3 ? .82 : .51)*r*size,'#c5a3ff78',3,a,a+1.25);
        }
        glow(x,y,58*size,violet);
        circle(x,y,15*size,'#100c29');
        circle(x,y,16*size,'#e1b1ff',2);
      } else {
        c.globalAlpha=.16+.54*remaining;
        glow(x,y,r,orange);
        circle(x,y,r,'#ffac491a');
        const a=x+y+t*4;
        circle(x,y,r*.94,'#ffcc83a0',2,a,a+1.6);
        c.globalAlpha=1;
      }
    }
    if(g.halo) {
      const r=E.haloRadius(s);
      circle(p.x,p.y,r,'#ffb9480c');
      circle(p.x,p.y,r,'#ffce6cb0',1.8);
      if(g.lens) circle(p.x,p.y,r*.825,'#ffc55312',r*.35);
      for(let i=0;i<8;i++) {
        const a=t*.85+i*tau/8;
        circle(p.x,p.y,r,'#ffe7a2',4,a,a+.17);
      }
    }
    if(g.prism) for(const a of E.prismAngles(s)) {
      const dx=Math.cos(a)*1500,dy=Math.sin(a)*1500;
      line(p.x-dx,p.y-dy,p.x+dx,p.y+dy,'#b69bff38',E.prismWidth(s)*2);
      line(p.x-dx,p.y-dy,p.x+dx,p.y+dy,'#d6caffb0',2);
    }
  }
  function draw(s,portrait,dt,pointer) {
    const {width:w,height:h}=canvas;
    c.setTransform(1,0,0,1,0,0);
    if(portrait) { c.translate(w,0);c.rotate(Math.PI/2); }
    c.scale((portrait?h:w)/W,(portrait?w:h)/H);
    const t=s.time,dx=s.p.x/W,dy=s.p.y/H;
    c.save();
    if(s.route==='mine'||s.route==='tide') {c.translate(W,0);c.scale(-1,1);}
    if(s.route==='pulse'||s.route==='hive') {c.translate(0,H);c.scale(1,-1);}
    c.drawImage(sky,-14-dx*42,-9-dy*24,W+68,H+42);
    c.restore();
    if(s.route) {
      c.fillStyle=accents[s.route]+'10';
      c.fillRect(0,0,W,H);
    }
    if (s.sector) {
      c.fillStyle=['','#8305371c','#60129822','#c942151c'][s.sector];
      c.fillRect(0,0,W,H);
    }
    for(const a of stars) {
      const x=(a.x+1400-(t*21*(1+a.d))%1400)%1400-dx*115*a.d,y=a.y-88*dy*a.d;
      line(x,y,x+a.d*3,y,'#b6e6ff95',.65+a.d);
    }
    armaments(s);
    for(const f of s.fields) danger(f);
    for(const e of s.enemies) telegraph(e,t,s);
    for(const g of s.gems) {
      const {x,y}=g,r=(g.xp>2?10:6)+Math.sin(t*6+g.x);
      glow(x,y,20,'#2affc0');
      poly('#64ffcf',x-r,y,x,y-r*1.3,x+r,y,x,y+r*1.3);
      poly('#1b9891',x,y-r,x+r*.7,y,x,y+r);
    }
    for(const b of s.shots) {
      const dx=Math.cos(b.a),dy=Math.sin(b.a);
      const color=b.fragment?'#ffcd77':b.kind==='rocket'?orange:b.kind==='drone'?violet:cyan;
      if(b.kind==='bounce') {
        glow(b.x,b.y,24,'#4bffc4');
        circle(b.x,b.y,8,'#5affce',2);
        circle(b.x,b.y,4,'#ebfffd');
        continue;
      }
      line(b.x,b.y,b.x-dx*30,b.y-dy*30,color+'50',6);
      line(b.x,b.y,b.x-dx*22,b.y-dy*22,color,2);
      glow(b.x,b.y,11,color);
      line(b.x,b.y,b.x-dx*10,b.y-dy*10,'#fff',2.6);
    }
    for(const e of s.enemies) enemy(e,t,s.route);
    effects(dt,s.p);
    for(const b of s.bullets) {
      if(b.turn) {
        const dx=Math.cos(b.a), dy=Math.sin(b.a);
        line(b.x,b.y,b.x-24*dx,b.y-24*dy,'#ff6a7bbf',3);
        line(b.x,b.y,b.x+37*dx-3*b.turn*dy,b.y+37*dy+3*b.turn*dx,'#ff907569',1.4);
      }
      glow(b.x,b.y,19,coral);
      circle(b.x,b.y,7,'#ff3158');circle(b.x,b.y,4.5,'#fff2c5');
      if(b.slow) circle(b.x,b.y,9,'#7bd7ff',1.6);
    }
    player(s);
    if(pointer) {
      circle(pointer.x,pointer.y,28,'#d0ffff6e',2);
      circle(pointer.x+pointer.dx*24,pointer.y+pointer.dy*24,10,'#8deadfa5');
    }
    if(s.p.damageFlash>0) {
      c.strokeStyle='#ff405eb3';c.lineWidth=10;c.strokeRect(0,0,W,H);
    }
  }
  return { draw,feedback,reset(){waves=[];particles=[];trail=[];rays=[];} };
};
