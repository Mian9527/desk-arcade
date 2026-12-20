'use strict';

// Coordinates in metres. A gate is a plane at z, with one or two openings.
(function (root) {
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
  const step = 1 / 120;
  const gates = 20;
  const spacing = 138;
  const length = spacing * gates + 40;
  const chartBook = typeof module==='object' && module.exports ? require('./routes.js') : root.GlideRoutes;
  const chart = chartBook({noise,clamp,gates,spacing});
  const diveDepth = 15;
  const pullWindow = 1.25;
  const regions = ['晴岚山口', '琥珀峡湾', '紫暮雪峰', '翡翠群岛'];
  const plan = [
    [0, 86], [14, 74], [43, 60], [20, 69, 'lift'], [-16, 96],
    [-30, 94, 'fork'], [-25, 77, 'fork'], [6, 59], [43, 50], [68, 61, 'lift'],
    [52, 96], [16, 110], [-22, 82], [-55, 61, 'fork'], [-48, 57, 'fork'],
    [-14, 72, 'lift'], [30, 102], [58, 87, 'gold'], [34, 62], [0, 49, 'finish']
  ];
  // Four lines with different flying rhythms. The twenty columns in each
  // profile specify lateral position, elevation and the ring at that station.
  // D = dual, H = thermal, G = gold, P = the pass into the next valley.
  const profiles = [
    {
      x:[0, 14, 42, 18,-16,-33,-28,  3, 43, 67, 54, 20,-21,-47,-38, -8, 31, 48,  8, 0],
      y:[86,74, 56, 66, 96, 97, 84, 60, 45, 58, 90,108, 82, 58, 60, 72,103, 90, 73,72],
      rings:'...H.DD..H...DDH.G.P'
    },{
      x:[0,-28,-61,-78,-49,-10, 31, 56, 69, 45,  7,-34,-60,-59,-26, 12, 44, 51, 13, 0],
      y:[78,99,111, 83, 55, 39, 49, 75,100,112, 94, 71, 45, 42, 68, 89,105, 99, 76,72],
      rings:'H..GDDH.G..G.H.DD..P'
    },{
      x:[0, 24, 46, 29,  4,-15,-47,-67,-44, -6, 24, 51, 70, 38, 16, -8,-40,-48,-12, 0],
      y:[78,72, 98,124,103, 81, 54, 62, 95,123,112, 88, 62, 73, 98,112, 88, 63, 69,72],
      rings:'.H..DDGH...G.H.DD.HP'
    },{
      x:[0,-32,-59,-21, 14, 33,  7,-32,-54,-17, 22, 59, 51, 23,  1,-36,-57,-28,  8, 0],
      y:[78,95, 82, 57, 56, 68, 92,108, 85, 59, 42, 56, 79, 98, 98, 82, 56, 64, 77,72],
      rings:'H..GDD...G.H.DD.GH.P'
    }
  ];
  const routeNames = {start:'初航', wind:'顺风', ridge:'险峰', classic:'续航'};
  const tasks = [
    ['穿环',12,15], ['精准穿环',6,8], ['掠风后穿环',2,3],
    ['连穿',7,10], ['穿金环',3,4], ['时速超 220 穿环',4,7],
    ['精准穿绿环',2,3], ['精准穿金环',2,3], ['穿追风环',1,2], ['冲刺穿环',4,6]
  ];
  function course(s,sector=Math.floor(s.next/gates)) {
    return s.mode==='trip' && s.chart===2 && sector>=4 && (s.route==='wind'||s.route==='ridge') ?
      chart(s.seed,sector,s.route) : null;
  }
  function leg(s) { return course(s)?.info || null; }
  function region(s) { return leg(s)?.region ?? Math.floor(s.next/gates)%regions.length; }
  function forecast(s,route) {
    const sector=Math.floor(s.next/gates)+1;
    return s.mode==='trip' && sector>=4 ? chart(s.seed,sector,route).info : null;
  }
  function nextTask(s,route) {
    return task({mode:'trip',seed:s.seed,route,chart:2,next:(Math.floor(s.next/gates)+1)*gates});
  }
  function task(s) {
    const sector = Math.floor(s.next / gates);
    const c=sector>=5 && course(s);
    const kind = c ? c.kind : !sector ? 0 : 1 + (sector - 1 + s.seed % 5) % 5;
    const [title, calm, hard] = tasks[kind];
    let goal=s.route==='ridge' ? hard : calm;
    if(c && c.info.stage==='休整')goal=calm;
    if(c && c.info.pressure>.78 && [1,3,5,8,9].includes(kind))goal++;
    return {kind, title, goal};
  }
  // Offsets gather the rings into short runs with breathing room between them.
  // The length of a valley is fixed and the last fork is always at its end.
  const offsets = [0,10,6,-10,0,18,0,-16,4,13,-4,-19,0,14,1,-12,5,20,0,0];
  function lineAt(i, route) {
    const delta = route==='ridge' ? offsets[i%gates] : route==='wind' ? -offsets[i%gates]*.7 : 0;
    return 178 + i * spacing + delta;
  }
  function lineFor(s,i=s.next) {
    // The last plane is shared by both forks, including older saved charts.
    if(i%gates===gates-1)return 178+i*spacing;
    const c=course(s,Math.floor(i/gates));
    return c ? c.layout[i%gates].z : lineAt(i,s.route);
  }
  function noise(n) {
    let a = Math.imul((n | 0) ^ 0x33912, 0x45d9f3b);
    a = Math.imul(a ^ (a >>> 16), 0x45d9f3b);
    return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
  }
  // Keep the original fixed race and allow an already saved expedition to
  // finish its current valley without moving the gates underneath the pilot.
  function gate(i, seed = 0) {
    const sector = Math.floor(i / gates), j = i % gates;
    const z = 178 + spacing * i;
    let [x, y, kind = 'blue'] = plan[j];
    if (sector) {
      const k = seed + sector * 37;
      const sign = noise(k) > .5 ? 1 : -1;
      // Vary the phase and wavelength per valley. Ease back to the centre
      // at each pass so successive valleys always meet at a reachable gate.
      const t = Math.min(1, j / 2, (gates - 1 - j) / 2);
      const phase = noise(k + 1) * 6;
      const wave = j * (.51 + noise(k + 2) * .25);
      x = sign * t * (59 * Math.sin(wave + phase) + 17 * Math.sin(j * .38));
      y = 78 + t * (27 * Math.sin(j * .81 + noise(k + 3)*6) + 13 * Math.sin(j * .39));
      const fork = 4 + Math.floor(noise(k + 4)*3);
      kind = j === 19 ? 'finish' :
        j === fork || j === fork+1 || j === 14 || j === 15 ? 'fork' :
        j === 0 || j === 9 || j === 17 ? 'lift' :
        j === 3 || j === 12 ? 'gold' : 'blue';
      if (j === 0) y = 63;
      if (j === 1) y = 89;
      if (j === 19) y = 56;
    }
    const radius = 17 - Math.min(5, sector * .8);
    function hole(x, y, type, r) { return {x, y, type, r}; }
    if (kind === 'fork') {
      const side = (j < 10 ? 1 : -1) * (noise(seed + sector * 7) > .5 ? 1 : -1);
      return {i, z, holes: [
        hole(x - side * 26, y + 7, 'lift', radius + 2),
        hole(x + side * 26, y - 7, 'gold', radius - 3)
      ]};
    }
    return {i, z, holes: [hole(x, y, kind, radius + (kind === 'finish' ? 6 : 0))]};
  }
  function kiteX(drift,time) {
    return drift.x+drift.amp*Math.sin(drift.phase+time*drift.rate);
  }
  function valleyGate(i,seed,route,time) {
    const sector=Math.floor(i/gates), j=i%gates, ridge=route==='ridge';
    const profile=profiles[sector%profiles.length];
    const k=seed+sector*37;
    const sign=noise(k)<.5?-1:1;
    const t=sector ? Math.min(1,j/3,(gates-1-j)/3) : 0;
    const bend=noise(k+1)*6;
    // Keep joins in the centre and vary both curves and heights with the seed.
    const x=sign*(profile.x[j]*(ridge?1:.92)+t*12*Math.sin(j*.57+bend));
    const y=(sector && j===0 ? 78 : profile.y[j])+t*9*Math.sin(j*.49+noise(k+2)*6);
    const z=lineAt(i,route), kind=profile.rings[j];
    const r=(ridge?14:18)-Math.min(3,sector*.45);
    if(kind==='P') {
      return {i,z,choice:true,holes:[
        {x:-30,y:78,type:'lift',r:21},
        {x:30,y:66,type:'gold',r:18}
      ]};
    }
    if(kind==='D'){
      const side=(j<10 ? 1:-1)*sign;
      // Lean the ends of a split toward the neighbouring single openings.
      // This leaves room for the wider line even at full boost in a crosswind.
      const edge = profile.rings[j-1]==='D' ? j+1 : j-1;
      const forkX = x + sign * clamp((profile.x[edge]-profile.x[j])*.24,-8,8);
      return {i,z,holes:[
        {x:forkX-side*24,y:y+6,type:'lift',r:r+2},
        {x:forkX+side*24,y:y-6,type:'gold',r:r-2}
      ]};
    }
    // Ridge-only windborne rings. Their time base is flight time, so pausing
    // the game or reloading a saved run never changes the phase of a crossing.
    if(ridge && kind==='.' && [2,8,10,12,17].includes(j)){
      const drift={x,amp:5+Math.min(3,sector*.5),phase:noise(seed+i*7)*6,
        rate:.88+noise(seed+i*11)*.28};
      return {i,z,drift,holes:[{x:kiteX(drift,time),y,type:'kite',r}]};
    }
    return {i,z,holes:[{x,y,type:kind==='G'?'gold':kind==='H'?'lift':'blue',r}]};
  }
  function create(mode = 'race', seed = 1) {
    return {
      mode, seed: mode === 'race' ? 0 : seed >>> 0, state: 'flying',
      time: 0, z: 0, x: 0, y: 92, vx: 0, vy: 0, speed: 42, wind: 0,
      lift: 100, turbo: 0, draft: 0, boosting: false, next: 0,
      combo: 0, best: 0, hits: 0, perfect: 0, points: 0, bonus: 0,
      dive: 0, pull: 0, spent: false, swoops: 0,
      route:mode==='trip'?'start':'race', progress:0, tasks:0, guard:false,
      rescues:0, ridges:0, chart:2, chain:0, relays:0
    };
  }
  function score(s) { return s.points + Math.floor(s.z); }
  function result(s) { return Math.max(0, s.time - s.bonus); }
  function medal(seconds) {
    const cs = Math.round(seconds * 100);
    return cs <= 2800 ? '金翼' : cs <= 3600 ? '银翼' : cs <= 4700 ? '铜翼' : '完赛';
  }
  function nearest(g, x, y) {
    return g.holes.reduce((best, h) => {
      const ratio = Math.hypot(h.x - x, h.y - y) / h.r;
      return !best || ratio < best.ratio ? {h, ratio} : best;
    }, null);
  }
  function currentGate(s, ahead=0, time=s.time) {
    const i=s.next+ahead;
    if(s.mode==='race'||s.route==='classic') return gate(i,s.seed);
    const c=course(s,Math.floor(i/gates));
    if(c) {
      const g=c.layout[i%gates], d=g.drift;
      if(!d)return g;
      const h={...g.holes[0],x:kiteX(d,time),y:d.y+d.vertical*Math.cos(d.phase+time*d.rate)};
      return {...g,holes:[h]};
    }
    return valleyGate(i,s.seed,s.route,time);
  }
  function objective(s, event) {
    if (s.mode!=='trip' || s.route==='classic' || event.type==='miss') return;
    const {kind,goal}=task(s);
    if (s.progress>=goal) return;
    if (kind===3) s.progress=Math.max(s.progress,Math.min(s.combo,s.next%gates+1));
    else {
      const earned=[true,event.perfect,s.spent,false,event.type==='gold',Math.round(s.speed*3.6)>220,
        event.perfect && event.type==='lift',event.perfect && event.type==='gold',
        event.type==='kite',s.boosting];
      if (earned[kind]) s.progress++;
    }
    if (s.progress>=goal) {
      s.progress=goal;
      s.guard=true;
      s.tasks++;
      s.points+=1500;
      event.task=true;
      event.valley=region(s);
      event.ridge=s.route==='ridge';
    }
  }
  function pass(s, x, y, fraction) {
    const g = currentGate(s,0,s.time-step*(1-fraction));
    const {h, ratio} = nearest(g, x, y);
    let event;
    if (ratio > 1) {
      s.combo = 0;
      event={type:'miss'};
    } else {
      event=reward(s,h,ratio);
    }
    if(g.link) {
      const onPath=event.type!=='miss' && h.mark && s.chain===g.link-1;
      s.chain=onPath?g.link:0;
      if(s.chain===3) {
        s.relays++;
        s.chain=0;
        s.points+=1200;
        s.lift=Math.min(100,s.lift+12);
        event.relay=true;
      }
    }
    s.next++;
    if (s.mode==='trip' && s.next%gates===0) {
      if(s.route==='ridge')s.ridges++;
      s.route=event.type==='gold'?'ridge':'wind';
      s.chart=2;
      s.progress=0;
      event.route=s.route;
    }
    return event;
  }
  function reward(s, h, ratio) {
    const perfect = ratio <= .42, gold = h.type === 'gold', hot = h.type === 'lift';
    s.hits++;
    if (perfect) s.perfect++;
    s.combo++;
    s.best = Math.max(s.best, s.combo);
    const mult = Math.min(5, 1 + Math.floor((s.combo - 1) / 3));
    const base=gold ? 200 : h.type==='kite' ? 150 : 100;
    const points = base * (perfect ? 2 : 1) * mult * (s.route==='ridge'?2:1);
    const bonus = (gold ? .6 : 0) + (perfect ? .25 : 0) + mult * .1;
    s.bonus += bonus;
    s.points += points;
    const event={type:h.type,perfect,points,bonus,mult};
    objective(s,event);
    const basic=s.mode==='race'||s.route==='classic'?7:5;
    s.lift = Math.min(100, s.lift + (hot ? 30 : basic) + (perfect ? 3 : 0));
    s.speed = Math.min(88, s.speed + (gold ? 11 : 3) + (perfect ? 2 : 0));
    if (gold) s.turbo = Math.min(2.6, s.turbo + 1.4);
    if (hot) s.draft = 1.1;
    s.spent = false;
    return event;
  }

  // Full deflection banks progressively. Level the wing sooner when the pilot
  // lets go, and bite into a counter-turn without cancelling momentum instantly.
  function response(velocity, desired, input, rate) {
    const opposite = input * velocity < 0;
    const k = opposite ? 8.7 : rate + (7.9 - rate) * (1 - Math.abs(input));
    return velocity + (desired - velocity) * k * step;
  }
  function conditions(s) {
    const sector=Math.floor(s.next/gates);
    if (!sector) return {wind:0,rise:0,cruise:47,drain:3.05};
    if (s.route==='classic') return {
      wind:Math.min(12,3*sector)*Math.sin(s.z*.008+s.seed%100), rise:0,
      cruise:47+Math.min(sector*2,12), drain:3.05+Math.min(2,sector*.25)
    };
    const ridge=s.route==='ridge', region=sector%4;
    const local=s.z-40-sector*gates*spacing;
    const fade=clamp(Math.min(local,gates*spacing-local)/160,0,1);
    const c=course(s,sector);
    if(c) {
      const {pressure:p}=c.info, phase=c.phase;
      const gust=c.weather===1, wave=c.weather===2, stream=c.weather===3;
      const sway=Math.sin(local*(gust?.011:.006)+phase);
      const wind=fade ? fade*((ridge?6.8:2.8)+4.3*p)*(gust?1.22:1)*sway : 0;
      const rise=wave?fade*(2.5+2*p)*Math.sin(local*.012+phase):0;
      const tail=stream?fade*(4+4*Math.cos(local*.012+phase)):0;
      return {wind,rise,cruise:(ridge?56:48)+p*7+tail,
        drain:(ridge?5.35:3.85)+p*1.35};
    }
    const phase=s.seed%97+sector*1.77;
    const level=Math.min(1,sector/8), amp=(ridge?8:3)+4*level;
    const sway=region===1 ? Math.sin(local*.011+phase)*1.13 : Math.sin(local*.007+phase);
    const wind=fade ? fade*amp*sway : 0;
    // Thermal ridges follow the snowy summits. Island channels add tailwind
    // rather than another sideways force; both ease in and out at the pass.
    const rise=region===2 ? fade*4.5*Math.sin(local*.014+phase) : 0;
    const tail=region===3 ? fade*(4+4*Math.cos(local*.012+phase)) : 0;
    return {wind,rise,cruise:(ridge?56:48)+level*6+tail,
      drain:(ridge?5.65:3.95)+level*1.02};
  }

  // Shared by the flight integrator and the hands-off flight path indicator.
  function motion(s, roll, pitch, boost) {
    s.boosting = boost || s.turbo > 0;
    const air = Math.min(1, s.draft * 4);
    const weather=conditions(s);
    s.wind=weather.wind;
    const power = clamp(s.speed / 44, .62, 1.07);
    const turn = clamp(45 + (s.speed - 48) * .16, 41, 51);
    const rise = pitch * (pitch > 0 ? 29 * power : 34) - 1.9 + air * 16 + weather.rise;
    const sideSpeed=roll*turn+s.wind;
    const turnRoom=sideSpeed*s.x>0 ? clamp((148-Math.abs(s.x))/22,0,1) : 1;
    const headRoom=rise>0 ? clamp((165-s.y)/20,0,1) : 1;
    s.vx = response(s.vx, sideSpeed*turnRoom, roll, 5.6);
    s.vy = response(s.vy, rise*headRoom, pitch, 5.4);
    s.x = clamp(s.x + s.vx * step, -148, 148);
    s.y = Math.min(165, s.y + s.vy * step);
    if (Math.abs(s.x) === 148) s.vx = 0;
    if (s.y === 165) s.vy = 0;
    const target = weather.cruise + (s.boosting ? 31 : 0);
    const drag = Math.abs(roll) * 1.4;
    // Gravity can build speed in a dive. In an updraft, rising costs less
    // speed, but pushing against the rising air earns no free acceleration.
    s.speed = clamp(s.speed + ((target - s.speed) * .56 - drag -
      (1 - air) * s.vy * .47) * step, 24, 88);
    s.z += s.speed * step;
    s.lift -= step * (weather.drain +
      (boost && s.turbo <= 0 ? 10 : 0) + (1 - air) * Math.max(0, pitch) * 2.6);
    s.turbo = Math.max(0, s.turbo - step);
    s.draft = Math.max(0, s.draft - step);
  }

  // Accumulate real descent, not keypresses, and spend it by pulling out.
  // Re-arm only on a hit so the boost cannot be farmed by wiggling in place.
  function swoop(s, pitch, descent) {
    if (s.spent) return;
    if (pitch < -.25 && descent > 0) {
      s.dive = Math.min(diveDepth, s.dive + descent);
      s.pull = pullWindow;
    } else if (s.pull > 0 && pitch > .28 && s.dive >= diveDepth) {
      s.turbo = Math.min(2.6, s.turbo + 1.1);
      s.boosting = true;
      s.swoops++;
      s.spent = true;
      s.pull = s.dive = 0;
    } else {
      s.pull = Math.max(0, s.pull - step);
      if (!s.pull || (pitch > .28 && s.dive < diveDepth)) s.dive = s.pull = 0;
    }
  }

  // Predict the intersection if the controls are released now. Include lateral
  // drift, residual climb, the whole remaining thermal and the changing wind.
  function aim(s, g = currentGate(s)) {
    const coast = {...s};
    let x=s.x, y=s.y, t=0;
    while (coast.z < g.z && t < 8) {
      const z0=coast.z, x0=coast.x, y0=coast.y;
      motion(coast,0,0,false);
      const f = Math.min(1,(g.z-z0)/(coast.z-z0));
      x = x0 + (coast.x-x0)*f;
      y = y0 + (coast.y-y0)*f;
      t += step*f;
      if (y <= 0) break;
    }
    const target=g.drift ? currentGate(s,0,s.time+t) : g;
    const hit=nearest(target,x,y);
    // Mid-relay, point towards the next flag when neither lane is lined up.
    // An intentional switch to an open alternative always takes precedence.
    if(hit.ratio>1 && s.chain>0 && g.link===s.chain+1 && !hit.h.mark) {
      const h=target.holes.find(q=>q.mark);
      return {g,x,y,t,h,ratio:Math.hypot(h.x-x,h.y-y)/h.r};
    }
    return {g,x,y,t,...hit};
  }

  // Fixed timestep isolates flight response and timing from the display refresh rate.
  function tick(s, input) {
    if (s.state !== 'flying') return;
    const roll = clamp(input.x || 0, -1, 1);
    const pitch = clamp(input.y || 0, -1, 1);
    const boost = !!input.boost && s.lift > 5;
    const x0 = s.x, y0 = s.y, z0 = s.z, lift0=s.lift;
    motion(s, roll, pitch, boost);
    swoop(s, pitch, y0 - s.y);
    s.time += step;
    const line = lineFor(s);
    const fraction = (line - z0) / (s.z - z0);
    const sea=s.y<=0?y0/(y0-s.y):Infinity;
    const empty=s.lift<=0?lift0/(lift0-s.lift):Infinity;
    const end=Math.min(sea,empty);
    let event;
    // A ring reached just before exhaustion must still be able to save a run.
    if (fraction<=1 && fraction<end) {
      event = pass(s, x0 + (s.x - x0) * fraction, y0 + (s.y - y0) * fraction,fraction);
      if (s.mode === 'race' && s.next === gates) {
        s.state = 'won';
        s.time -= step * (1 - fraction);
        s.z = length;
        return event;
      }
    }
    if (s.y <= 0 || s.lift <= 0) {
      if(s.mode==='trip' && s.guard) {
        // A stored feather is a one-shot rescue. Never skip a gate crossed
        // during the rescue or change the route without the usual pass logic.
        s.guard=false;
        s.rescues++;
        s.combo=0;
        s.y=Math.max(36,s.y);
        s.vy=Math.max(8,s.vy);
        s.lift=Math.max(42,s.lift);
        s.dive=s.pull=0;
        s.draft=1.1;
        if (!event && fraction<=1)event=pass(s,x0+(s.x-x0)*fraction,s.y,fraction);
        return {...(event||{type:'rescue'}),rescue:true};
      }
      s.state = sea<=empty ? 'sea' : 'empty';
      s.x = x0+(s.x-x0)*end;
      s.z = z0+(s.z-z0)*end;
      s.y = s.state==='sea'?0:Math.max(0,s.y);
      s.lift = s.state==='empty'?0:Math.max(0,s.lift);
      s.time -= step*(1-end);
      return {type:s.state};
    }
    return event;
  }

  function restore(data) {
    if (!data || data.mode !== 'trip' || data.state !== 'flying') return null;
    const s = create('trip');
    const legacy=!('route' in data);
    if(legacy)s.route='classic';
    const oldChart=!('chart' in data);
    if(oldChart)s.chart=1;
    for (const key of Object.keys(s)) {
      if(oldChart && ['chart','chain','relays'].includes(key))continue;
      if (legacy && !(key in data) && ['dive','pull','spent','swoops','route','progress','tasks','guard','rescues','ridges'].includes(key)) continue;
      if (typeof s[key] === 'number' && (!Number.isFinite(data[key]) ||
          Math.abs(data[key]) > Number.MAX_SAFE_INTEGER)) return null;
      if (typeof s[key] !== typeof data[key]) return null;
      s[key] = data[key];
    }
    if (s.time < 0 || s.z < 0 || Math.abs(s.x) > 148 || s.y <= 0 || s.y > 165 ||
        s.lift <= 0 || s.lift > 100 || s.speed < 24 || s.speed > 88 ||
        !Object.hasOwn(routeNames,s.route) || (s.route==='start' && s.next>=gates) ||
        (s.next<gates && !['start','classic'].includes(s.route)) ||
        ![1,2].includes(s.chart) || !Number.isSafeInteger(s.next) || s.next<0 ||
        s.z >= lineFor(s) || (s.next>0 && s.z<lineFor(s,s.next-1)) ||
        Math.abs(s.vx) > 65 || Math.abs(s.vy) > 50 || Math.abs(s.wind) > 14 ||
        s.turbo < 0 || s.turbo > 2.6 || s.draft < 0 || s.draft > 1.1 ||
        s.dive < 0 || s.dive > diveDepth || s.pull < 0 || s.pull > pullWindow ||
        s.swoops > s.hits+1 || (s.spent && s.dive > 0) ||
        ![s.next,s.combo,s.best,s.hits,s.perfect,s.points,s.seed,s.swoops,s.progress,
          s.tasks,s.rescues,s.ridges,s.chain,s.relays].every(v=>Number.isInteger(v)&&v>=0) ||
        s.chain>2 || (s.chain && currentGate(s).link!==s.chain+1) ||
        s.relays*3+s.chain>s.hits || s.relays>2*Math.max(0,Math.ceil(s.next/gates)-4) ||
        s.progress > task(s).goal || s.progress > s.next%gates ||
        s.rescues+Number(s.guard)>s.tasks || s.tasks>Math.ceil(s.next/gates) ||
        s.ridges>Math.floor(s.next/gates) || s.seed>4294967295 ||
        s.hits > s.next || s.perfect > s.hits || s.best > s.hits || s.combo > s.best ||
        s.points > 4000*s.hits+1500*s.tasks+1200*s.relays || s.bonus < 0 || s.bonus > 1.36*s.hits) return null;
    return s;
  }
  const api = {create, restore, score, result, medal, tick, gate, nearest, noise, clamp,
    step, gates, spacing, length, regions, currentGate, aim, diveDepth, pullWindow,
    task, routeNames, conditions, leg, region, forecast, nextTask};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GlideFlight = api;
})(globalThis);
