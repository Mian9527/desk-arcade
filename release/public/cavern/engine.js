'use strict';
(function (root, factory) {
  const engine = factory();
  if (typeof module === 'object' && module.exports) module.exports = engine;
  else root.Cavern = engine;
})(globalThis, () => {
  const dt = 1 / 120, pad = 408, end = 981;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const between = (v,a,b) => Number.isFinite(v) && v >= a && v <= b;
  const integer = (v,a,b) => Number.isInteger(v) && between(v,a,b);
  const names = ['萤石前哨','回声断桥','涌泉井','琥珀拱廊','熔炉栈道','风箱隘口','紫晶裂隙','潮汐深井','地心灯塔'];
  const kits = ['稳索器','副油箱','防撞甲'];
  // Signed heights at the three throats. Positive rises from the floor.
  const rock = [
    [0, 54, 0], [-125, 130, -84], [80,-125,130],
    [138, -155, 72], [-145, 162, -138], [125, -145, 164],
    [-162, 184, 130], [170, -150, -166], [-176, 186, -173]
  ];
  function level(i=0, deep=false, short=false) {
    if (!integer(i,0,8)) throw new RangeError('航段不存在');
    const sign = deep ? -1 : 1;
    const shape = rock[i].map((v,j) => sign * v + (deep ? (v>0 ? -24 : 24) : 0));
    const floor = [[0,pad],[177,pad]], roof = [[0,52],[177,52]];
    function throat(x, n) {
      const bottom = 456-Math.max(0,n), top = 45-Math.min(0,n);
      floor.push([x-27,bottom],[x+21,bottom]);
      roof.push([x-21,top],[x+25,top]);
    }
    const people = [365,695].map((x,k) => ({
      x, y: i===0 && !deep ? 412 : 365+((i*43+k*57+(deep?33:0))%80)
    }));
    for (let j=0;j<3;j++) {
      throat(235+300*j,shape[j]);
      if (j<2) {
        const {x,y}=people[j];
        floor.push([x-65,y],[x+65,y]);
        roof.push([x-65,62],[x,36],[x+65,55]);
      }
    }
    floor.push([903,pad],[1080,pad]); roof.push([903,69],[1080,52]);
    const gates=[], winds=[];
    if(i>=2 || deep) {
      winds.push({x:i%2 ? 235:835, force:(i%3===2 ? -1:1)*(deep?128:94)});
    }
    if(i>=3 || deep && i>=1) gates.push({x:535,span:deep?110:88});
    if(i>=6) gates.push({x:i%2?835:235,span:deep?100:76});
    const fuel = {x:535, y: shape[1]>0?168:295};
    return {i,name:names[i], deep,short, floor,roof, people, gates,winds,fuel,
      need:deep ? 2:1, biome:Math.floor(i/3)};
  }
  function line(points,x) {
    for(let j=1;j<points.length;j++) {
      const [b,h]=points[j], [a,y]=points[j-1];
      if(x<=b) return y+(h-y)*clamp((x-a)/(b-a),0,1);
    }
    return points[points.length-1][1];
  }
  function gateBottom(l,g,t) {
    const h=line(l.roof,g.x), f=line(l.floor,g.x);
    return h+15+(f-h-145)*(1+Math.sin(t*(0.85+g.span/240)+g.x))/2;
  }
  function wind(l,w,t) {
    return w.force*(0.68+0.32*Math.cos(t*2.2+w.x));
  }
  function create(l=level(), kit=0) {
    const capacity = kit===1 ? 56:40;
    return {l,kit,capacity, hp:kit===2?5:3, fuel:capacity, time:0, x:95,y:pad-17,
      vx:0,vy:0,angle:0,spin:0,swing:0,rate:0,len:0,
      mask:0,can:false, inv:0, phase:'ready',reason:'',events:[],jet:0,tilt:0,brake:false};
  }
  function count(s) {return (s.mask & 1)+(s.mask>>1)}
  function tip(s) {
    return {x:s.x+s.len*Math.sin(s.swing), y:s.y+11+s.len*Math.cos(s.swing)};
  }
  function score(s) {
    return 500*count(s)+Math.ceil(s.fuel*8)+s.hp*60+
      Math.max(0,600-Math.round(s.time*15))+(s.l.deep?400:0);
  }
  function fail(s,reason) {
    s.phase='lost'; s.reason=reason; s.events.push('lost');
  }
  function hit(s,reason) {
    if(s.inv>0) return;
    s.inv=1.25;
    s.events.push(reason);
    if(--s.hp<=0) fail(s,reason);
  }
  function limits(s) {
    const team=count(s);
    return {vx:68-team*4,vy:89-team*6,angle:0.34,swing:0.44};
  }
  function safe(s) {
    const m=limits(s);
    return Math.abs(s.vx)<=m.vx && Math.abs(s.vy)<=m.vy &&
      Math.abs(s.angle)<=m.angle && Math.abs(s.swing)<=m.swing;
  }
  function step(s,c={}) {
    if(s.phase==='ready' && (c.up || c.left && c.right)) s.phase='flying';
    if(s.phase!=='flying') return;
    const {l}=s, load=count(s);
    s.time+=dt;
    s.inv=Math.max(0,s.inv-dt);
    const dir=Number(!!c.right)-Number(!!c.left);
    const up=c.up || (c.left && c.right);
    s.brake=!!c.brake;
    s.tilt=c.brake?dir*.42:dir;
    s.jet=c.brake?0.55:up?1:dir?0.58+load*0.045:0;
    s.fuel=Math.max(0,s.fuel-dt*(0.065+s.jet*(1+load*0.12)+(c.brake?0.47:0)));
    if(!s.fuel) {fail(s,'燃料耗尽');return}
    const mass=1+load*0.105+(s.kit===2?0.07:0);
    const oldX=s.x;
    // Differential thrust acts through a damped angular servo.
    s.spin+=((s.tilt*0.57-s.angle)*68-s.spin*13)*dt;
    s.angle+=s.spin*dt;
    let ax=354*s.jet*Math.sin(s.angle)/mass-1.13*s.vx;
    let ay=176-354*s.jet*Math.cos(s.angle)/mass-1.18*s.vy;
    // The marked deck supplies a landing beacon. It can slow a relaxed
    // descent, but cannot cancel a dive at the edge of the deck.
    if(!s.jet && Math.abs(s.x-end)<=60) ay=(54-s.vy)*4.2;
    if(c.brake) {
      ax=(dir*46-s.vx)*5;
      ay=((up?-58:0)-s.vy)*5;
    }
    for(const w of l.winds) {
      const weight=clamp(1-Math.abs(s.x-w.x)/65,0,1);
      ay+=weight*wind(l,w,s.time)*(c.brake?0.22:1);
    }
    s.vx=clamp(s.vx+ax*dt,-185,185);
    s.vy=clamp(s.vy+ay*dt,-172,180);
    s.x+=s.vx*dt;
    s.y+=s.vy*dt;
    if(s.x<26 || s.x>1054) {
      if(Math.abs(s.vx)>90) hit(s,'撞上岩壁');
      s.x=clamp(s.x,26,1054); s.vx*=-0.35;
    }
    let top=Math.max(...[-18,0,18].map(dx=>line(l.roof,s.x+dx)))+15;
    let bottom=Math.min(...[-18,0,18].map(dx=>line(l.floor,s.x+dx)))-17;
    let gateContact=false;
    for(const g of l.gates) {
      if(Math.abs(s.x-g.x)<42) {
        const lip=gateBottom(l,g,s.time)+16;
        if(s.y<lip && Math.abs(oldX-g.x)>=42) {
          s.x=oldX; s.vx*=-0.5; hit(s,'撞上闸门');
        } else if(lip>top) {
          gateContact=true;
          top=lip;
        }
      }
    }
    if(s.phase==='lost') return;
    if(s.y<top) {
      s.y=top; s.vy=Math.abs(s.vy)*0.42+22; s.vx*=0.8;
      hit(s,gateContact?'撞上闸门':'擦碰洞顶');
    }
    const onPad=Math.abs(s.x-end)<=60;
    if(s.y>=bottom) {
      s.y=bottom;
      if(onPad && load>=l.need && safe(s) && s.phase==='flying') {
        s.phase='won'; s.vy=s.vx=0; s.events.push('won'); return;
      }
      const home=s.x>=35 && s.x<=155;
      if((home||onPad) && safe(s)) {
        s.vy=0; s.vx*=0.94;
        if(onPad && load<l.need && s.inv===0) {
          s.events.push('尚有人待救'); s.inv=0.6;
        }
      } else {
        s.vy=-Math.max(52,Math.abs(s.vy)*0.48);
        s.vx*=0.6;
        hit(s,onPad?'着陆过猛':'擦碰岩床');
      }
    }
    if(s.phase==='lost')return;
    if(!s.can && Math.hypot(s.x-l.fuel.x,s.y-l.fuel.y)<41) {
      s.can=true; s.fuel=Math.min(s.capacity,s.fuel+10); s.events.push('fuel');
    }
    if(load) {
      // Shorten the hoist above the landing deck. Braking also damps the pendulum.
      const reel = onPad ? clamp(pad-s.y-27,0,65) : c.brake?29:64+6*load;
      s.len+=clamp(reel-s.len,-dt*(onPad?210:94),dt*78);
      const damping = (s.kit===0?2.45:1.05)+(c.brake?5:0);
      s.rate+=dt*((-340*Math.sin(s.swing)-ax*Math.cos(s.swing))/Math.max(35,s.len)-damping*s.rate);
      s.swing=clamp(s.swing+s.rate*dt,-1.32,1.32);
      const p=tip(s);
      if(!onPad && p.y+9>line(l.floor,p.x)) {
        s.len=Math.max(0,s.len-3);
        s.vy=Math.min(-42,s.vy); s.rate*=-0.25;
        hit(s,'吊舱触地');
      }
      for(const g of l.gates) {
        if(Math.abs(p.x-g.x)<30 && p.y-10<gateBottom(l,g,s.time)) {
          s.swing=0; s.rate=0; hit(s,'吊舱碰闸');
        }
      }
    }
    if(s.phase==='lost')return;
    for(const [i,p] of l.people.entries()) {
      if(s.mask & (1<<i)) continue;
      const h=p.y-s.y;
      if(Math.abs(p.x-s.x)<=55 && h>=39 && h<=166 && Math.abs(s.vx)<122 && Math.abs(s.vy)<112) {
        s.mask|=1<<i;
        s.swing=Math.atan2(p.x-s.x,h);
        s.len=Math.min(128,Math.hypot(p.x-s.x,h)-25);
        s.rate=-s.vx/120;
        s.events.push('rescue');
        s.vy=Math.min(-14,s.vy);
      }
    }
  }

  const fields=['x','y','vx','vy','angle','spin','swing','rate','len','time','fuel','hp','inv','mask','can','phase'];
  function snapshot(s) {
    return Object.fromEntries(fields.map(k=>[k,s[k]]));
  }
  function restore(l,kit,v) {
    if(!v || !integer(kit,0,2)) return null;
    const s=create(l,kit);
    if(!between(v.x,26,1054)||!between(v.y,45,pad+50)||
      !between(v.vx,-190,190)||!between(v.vy,-190,190)||!between(v.angle,-1,1)||
      !between(v.spin,-12,12)||!between(v.swing,-1.32,1.32)||!between(v.rate,-16,16)||
      !between(v.len,0,130)||!between(v.time,0,1100)||!between(v.fuel,0.000001,s.capacity)||
      !integer(v.hp,1,s.hp)||!between(v.inv,0,1.25)||!integer(v.mask,0,3)||
      typeof v.can!=='boolean'||!['ready','flying'].includes(v.phase))return null;
    if(v.phase==='ready')return s;
    for(const k of fields)s[k]=v[k];
    return s;
  }
  const key='cavern.v1';
  function journey() {return {i:0,total:0,saved:0,deep:false,kit:0,flight:null}}
  function advance(j,s) {
    if(s.phase!=='won'||s.l.short||s.l.i!==j.i)return j;
    return {...journey(),i:j.i+1,total:j.total+score(s),saved:j.saved+count(s),kit:s.kit};
  }
  function read(store) {
    const data={sound:true,best:[0,0,0],record:0,run:null};
    try {
      const raw=store.getItem(key);
      if(!raw)return data;
      const v=JSON.parse(raw);
      if(typeof v.sound==='boolean') data.sound=v.sound;
      if(integer(v.record,0,50000)) data.record=v.record;
      if(Array.isArray(v.best)&&v.best.length===3&&v.best.every(n=>integer(n,0,5000))) data.best=v.best;
      const j=v.run;
      if(j && integer(j.i,0,8)&&integer(j.total,0,j.i*5000)&&integer(j.saved,j.i,2*j.i)&&
        typeof j.deep==='boolean'&&integer(j.kit,0,2)) {
        const state=restore(level(j.i,j.deep),j.kit,j.flight);
        data.run={i:j.i,total:j.total,saved:j.saved,deep:j.deep,kit:j.kit,flight:state?snapshot(state):null};
      }
    }catch{}
    return data;
  }
  function write(store,data) {
    try {store.setItem(key,JSON.stringify(data)); return true}catch{return false}
  }
  return {dt,pad,end,level,create,line,gateBottom,wind,count,tip,score,limits,safe,step,
    snapshot,restore,journey,advance,read,write,names,kits};
});
