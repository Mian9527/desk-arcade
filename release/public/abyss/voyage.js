'use strict';

// Expedition rules use the same chart and seeded RNG as the basic sonar game.
// A saved dive carries every choice and discovery. Opening a forecast is pure.
(function (root) {
  function createVoyage({W, PORT, cells, around, distance, coord, pick}) {
    const missions = {
      glow: {
        name:'流萤引航', area:'流萤浅滩', icon:'glow', quota:2, bonus:0,
        goal:'打捞 2 件，首件照亮周围八格',
        detail:'第一件宝藏会放出一群流萤，照亮周围八格。收齐两件回港，选择下一条航线。'
      },
      beacon: {
        name:'重燃灯塔', area:'灯火列岛', icon:'beacon', quota:1, bonus:30, sites:2,
        goal:'点亮两座灯塔，带回 1 件宝藏',
        detail:'驶入两座灯塔，顺序不限。每座灯塔都会照亮周围八格，规划一条能顺路打捞的航线。'
      },
      bays: {
        name:'东西双湾', area:'珊瑚海峡', icon:'bays', quota:2, bonus:30,
        goal:'西湾 A–D、东湾 F–I 各打捞 1 件',
        detail:'两侧海湾各有宝藏。每个海湾第一次打捞时返还一次探测。中央 E 列的宝藏只增加货值。'
      },
      rescue: {
        name:'深海救援', area:'鲸落石林', icon:'pod', quota:1, bonus:50, sites:3,
        goal:'分两趟送回救生舱，带回 1 件宝藏',
        detail:'三舱任选两舱。经过救生舱就会接上幸存者，一次只能载一舱。每趟送回母港补氧 5，第二趟再修复 1 点耐久。可自愿折返接最后一舱。'
      },
      signal: {
        name:'追踪谜匣', area:'回声蓝洞', icon:'signal', quota:2, bonus:40, signals:1,
        goal:'打捞 2 件，其中一件必须是谜匣',
        detail:'环纹标出谜匣的可能位置。每次停船，声呐都会测出到谜匣的横向格数与纵向格数之和。换个方向航行可排除更多位置。探明后仍要驶入打捞。'
      },
      survey: {
        name:'暗礁测绘', area:'碎帆浅礁', icon:'survey', quota:1, bonus:45,
        goal:'探测命中 3 处暗礁，带回 1 件宝藏',
        detail:'用探测瞄准暗礁才算测绘。先标为暗礁再探测，猜对返还这次探测。撞礁或回响揭开的礁可以补测。未满三处且探测用完时，可耗氧 2 应急探测，必须留足 1 氧气。'
      },
      whale: {
        name:'白鲸留影', area:'歌鲸环礁', icon:'whale', quota:1, bonus:45, sites:4,
        goal:'在两处鲸影拍照，带回 1 件宝藏',
        detail:'白鲸每次航行结束后游到下一处水纹，按编号循环。停在当前鲸影上自动拍照，每处只能拍一次。点潜艇原地等候耗氧 1，探测与标记不会惊动白鲸。'
      },
      temple: {
        name:'沉钟王庭', area:'沉没王城', icon:'bell', quota:1, bonus:110, sites:3, ruin:true,
        goal:'依次敲响 ① ②、进宝库并打捞 1 件',
        detail:'按序驶入两口古钟，再到宝库。每次敲钟照亮周围八格并补氧 3。另需打捞一件宝藏。达标下潜可获得一面护盾，抵消一次触礁损伤和额外耗氧。'
      },
      eye: {
        name:'深渊双眼', area:'永夜裂谷', icon:'eye', quota:2, bonus:135, signals:2, ruin:true,
        goal:'追踪两枚眼石，全部打捞',
        detail:'先追踪一枚眼石，打捞后切换另一枚。环纹是横纵距离之和与历次测距都相符的位置。提前捞起另一枚也算。每枚补氧 4、探测 +1。达标下潜可获得一次触礁护盾。'
      }
    };
    const seas = {
      calm:{name:'静水', effect:'常规声呐，每格耗氧 1', bonus:0},
      pulse:{name:'回响', effect:'探测同时照亮上下左右一格', bonus:0},
      cross:{name:'折光', effect:'声呐只数上下左右各两格', bonus:30},
      heat:{name:'热泉', effect:'进入橙色热泉格耗氧 2', bonus:40},
      mirror:{name:'镜潮', effect:'同时探测关于母港对称的格子', bonus:10},
      fault:{name:'断层', effect:'仅横竖航行，初始氧气 +12', bonus:45}
    };
    const regular = ['beacon','bays','rescue','signal','survey','whale'];
    const axis = cells.map(i => cells.filter(j => i !== j && distance(i,j) <= 2 &&
      (i%W === j%W || Math.floor(i/W) === Math.floor(j/W))));
    const plus = axis.map((line,i) => line.filter(j => distance(i,j) === 1));
    const sonar = (g,i) => g.dive?.sea === 'cross' ? axis[i] : around[i];
    const lanes = (g,i) => g.dive?.sea === 'fault' ? plus[i] : around[i];
    const echoArea = (g,i) => g.dive?.sea==='pulse' ? plus[i] :
      g.dive?.sea==='mirror' ? [2*PORT-i] : [];
    const cost = (g,i) => g.dive?.hot.includes(i) ? 2 : 1;
    const range = (a,b) => Math.abs(a%W-b%W) + Math.abs(Math.floor(a/W)-Math.floor(b/W));
    const reward = d => missions[d.kind].bonus + seas[d.sea].bonus;
    const treasure = (g,i) => g.map[i].type === 'gold';
    const bay = i => Math.sign(i%W-4);
    const landed = (g,side) => cells.filter(i => bay(i) === side && treasure(g,i) && g.map[i].taken).length;
    const surveyed = g => g.map.filter(t => t.sampled).length;
    const emergency = g => g.dive?.kind === 'survey' && surveyed(g)<3 && !g.scans;
    const starValue = 50;
    // Optional objectives are evaluated on departure. The record for this
    // expedition becomes permanent only after a safe return to the surface.
    const medals = {
      glow:['流萤满舱','打捞至少 3 件',g => g.found>=3],
      beacon:['从容返航','回港时剩余氧气 ≥ 12',g => g.pos===PORT && g.oxygen>=12],
      bays:['双湾丰收','东西两湾各打捞 2 件',g => landed(g,-1)>=2 && landed(g,1)>=2],
      rescue:['全员生还','送回全部 3 舱',g => g.dive.done.length===3 && !g.dive.carrying],
      signal:['一网命中','第一件就捞到谜匣',g => g.found>0 && g.haul.at(-g.found)===g.map[g.dive.signals[0]].id],
      survey:['识礁能手','先标后探，命中 3 次',g => g.map.filter(t=>t.precise).length>=3],
      whale:['鲸歌三重奏','在 3 处鲸影留影',g => g.dive.done.length>=3],
      temple:['无伤寻钟','本层不触礁',g => !g.dive.hit],
      eye:['静默潜航','本层不用探测',g => !g.dive.probed]
    };
    function medal(g) {
      const [name,text,check] = medals[g.dive.kind];
      const met = progress(g).ready && check(g);
      const locked = (g.dive.kind==='signal' && g.found && !check(g)) ||
        (g.dive.kind==='temple' && g.dive.hit) || (g.dive.kind==='eye' && g.dive.probed);
      return {name,text,met,locked:Boolean(locked)};
    }
    function earned(g) {
      if (!g.dive || g.status==='lost') return [];
      return medal(g).met ? [...g.dive.earned,g.dive.kind] : g.dive.earned.slice();
    }

    // Offer the remaining missions without replacement. On the last draw or
    // at a ruin the two routes trade an easier sea for a larger bounty.
    function plans(g) {
      if (g.mode !== 'deep') return [];
      const layer = g.layer+1;
      const rng = {seed:(g.seed ^ Math.imul(layer,0x9e3779b9))>>>0};
      const ruin = layer%5 === 0;
      const bag = g.dive?.bag.length ? g.dive.bag.slice() : regular.slice();
      const recent = g.dive?.recent || [];
      const candidates = bag.filter(id => !recent.includes(id));
      const easy = layer>10 && layer%3===2 ? 'mirror' : g.dive?.sea === 'pulse' ? 'calm' : 'pulse';
      const hard = layer>10 && layer%3===0 ? 'fault' : pick(rng,['cross','heat'].filter(id => id !== g.dive?.sea));
      const first = ruin ? (layer%10 === 0 ? 'eye' : 'temple') : pick(rng,candidates);
      const second = !ruin && candidates.length ? pick(rng,candidates) : first;
      return [first,second].map((kind,i) => ({
        kind, sea:i ? hard : easy, bag:bag.filter(id => id !== kind)
      }));
    }

    function begin(g, plan) {
      const old = g.dive;
      g.dive = {
        ...plan, bank:old ? old.bank+reward(old) : 0,
        recent:[...(old?.recent || []),plan.kind].slice(-3),
        shield:Boolean(old && (old.shield || missions[old.kind].ruin)),
        earned:earned(g), hit:false, probed:false,
        sites:[], done:[], signals:[], echoes:[], hot:[], carrying:false, turn:0
      };
      g.quota = missions[plan.kind].quota;
    }

    function populate(g) {
      const d = g.dive, m = missions[d.kind];
      const rng = {seed:(g.seed ^ 0x82ac19bd)>>>0};
      // Prefer sites on opposite sides, with space between them. Never
      // replace a treasure or an oxygen spring with an objective.
      const sea = cells.filter(i => !g.map[i].open && g.map[i].type === 'sea');
      const side = pick(rng,[-1,1]);
      for (let k = 0; k < (m.sites || 0); k++) {
        const score = i => Math.min(4,distance(i,PORT),...d.sites.map(j=>distance(i,j))) +
          Number(k>=2 || bay(i)===(k ? -side : side))*3;
        const best = Math.max(...sea.map(score));
        const site = pick(rng,sea.filter(i => score(i)===best));
        sea.splice(sea.indexOf(site),1);
        d.sites.push(site);
        g.map[site].open = true;
      }
      if (m.signals) {
        const gold = cells.filter(i => treasure(g,i));
        const far = gold.filter(i => distance(i,PORT)>=3);
        const first = pick(rng,far.length ? far : gold.slice());
        d.signals.push(first);
        if (m.signals===2) {
          const opposite = gold.filter(i => bay(i) !== bay(first) && i !== first);
          d.signals.push(pick(rng,opposite));
        }
        listen(g);
      }
      if (d.sea === 'heat') {
        const slope = pick(rng,[1,-1]), offset = pick(rng,[0,1,2,3,4]);
        d.hot = cells.filter(i => distance(i,PORT)>=2 &&
          ((i%W + slope*Math.floor(i/W) + offset + 10)%5)<2);
      }
    }
    function target(g) {
      return g.dive?.signals.find(i => !g.map[i].taken);
    }
    function listen(g) {
      const d = g.dive, t = target(g);
      if (t === undefined || d.echoes.some(([at]) => at===g.pos)) return;
      d.echoes.push([g.pos,range(g.pos,t)]);
    }
    function candidates(g) {
      const t = target(g);
      if (t === undefined) return [];
      if (g.map[t].open) return [t];
      return cells.filter(i => !g.map[i].open && g.dive.echoes.every(([at,n])=>range(at,i)===n));
    }
    // Minimize the largest possible group of candidates after a reading.
    // Only coordinates already visible to the player enter this calculation.
    function sounding(g,possible,paths) {
      let best = null;
      for (const i of cells) {
        const path = paths[i];
        if (!path?.length || !g.map[i].open || g.dive.echoes.some(([at])=>at===i)) continue;
        const units = path.reduce((sum,j)=>sum+cost(g,j),0);
        if (units>=g.oxygen || units>3) continue;
        const groups = new Map();
        for (const j of possible) {
          const n = range(i,j);
          groups.set(n,(groups.get(n) || 0)+1);
        }
        const worst = Math.max(...groups.values());
        if (worst>=possible.length || (best && worst*4+units>=best.worst*4+best.units)) continue;
        best = {i,units,worst};
      }
      return best;
    }
    function progress(g) {
      const d = g.dive;
      const met = g.found>=g.quota;
      if (!d) return {ready:met, text:'打捞 '+g.found+' / '+g.quota};
      const done = d.done.length;
      const gold = '打捞 '+Math.min(g.found,g.quota)+'/'+g.quota;
      let text = gold, complete = true;
      switch (d.kind) {
        case 'glow': text = gold+' · '+(g.found ? '流萤已照亮邻格' : '首件照亮周围八格'); break;
        case 'beacon': complete = done===2; text = '点亮灯塔 '+done+'/2 · '+gold; break;
        case 'bays': {
          const west = landed(g,-1), east = landed(g,1);
          complete = west>0 && east>0;
          text = '西湾 A–D '+west+' 件'+(west?' ✓':'')+' · 东湾 F–I '+east+' 件'+(east?' ✓':'');
          break;
        }
        case 'rescue':
          complete = done-Number(d.carrying)>=2;
          text = (d.carrying?'送回母港':'已救回')+' '+(done-Number(d.carrying))+'/'+(done===3?3:2)+' 舱 · '+gold;
          break;
        case 'signal': case 'eye': {
          const t = target(g), possible = candidates(g);
          complete = t === undefined;
          const lock = complete ? '已回收' : possible.length===1 ? '锁定 '+coord(t) : '距离 '+range(g.pos,t)+' · '+possible.length+' 格待查';
          text = (d.kind==='eye'?'眼石 '+(2-d.signals.filter(j=>!g.map[j].taken).length)+'/2':'谜匣')+' '+lock+(d.kind==='eye'?'':' · '+gold);
          break;
        }
        case 'survey':
          complete = surveyed(g)>=3; text = '探测暗礁 '+Math.min(3,surveyed(g))+'/3 · '+gold; break;
        case 'whale':
          complete = done>=2;
          text = '留影 '+done+'/'+(done===3?3:2)+(done===3?'':' · 鲸在 '+coord(d.sites[d.turn]))+' · '+gold; break;
        case 'temple':
          complete = done===3;
          text = (complete?'宝库已开':(done<2?'敲钟 '+(done+1):'进宝库')+' · '+coord(d.sites[done]))+' · '+gold;
          break;
      }
      return {ready:complete && met, text};
    }

    function reveal(g,indices) {
      for (const i of indices) { g.map[i].open = true; g.map[i].mark = 0; }
    }
    function onScan(g,i,flagged,log) {
      const d = g.dive;
      if (!d) return;
      d.probed = true;
      if (d.kind==='survey' && g.map[i].type==='reef') {
        g.map[i].sampled = true;
        if (flagged) { g.scans++; g.map[i].precise = true; }
        log.push('测绘 '+surveyed(g)+' 处'+(flagged?'，探测 +1':''));
      }
      const extra = echoArea(g,i).filter(j=>!g.map[j].open);
      if (extra.length) {
        reveal(g,extra);
        log.push(d.sea==='pulse'?'回响扩散':'镜潮照亮 '+coord(extra[0]));
      }
    }
    function onTreasure(g,i,log) {
      const d = g.dive;
      if (!d) return;
      if (d.kind==='glow' && g.found===1) {
        reveal(g,around[i]); log.push('流萤照亮邻格');
      }
      if (d.kind==='bays' && bay(i) && landed(g,bay(i))===1) {
        g.scans++; log.push((bay(i)<0?'西':'东')+'湾探测 +1');
      }
      if (d.signals.includes(i)) {
        // An eye stone can be found out of order. Keep the triangulation
        // history if it still refers to the same first stone.
        if (d.signals[0]===i || g.map[d.signals[0]].taken) d.echoes = [];
        if (d.kind==='eye') { g.oxygen+=4; g.scans++; log.push('眼石补氧 +4，探测 +1'); }
        else log.push('谜匣已回收');
      }
    }
    function onStep(g,i,log) {
      const d = g.dive;
      if (!d) return;
      if (d.kind==='rescue' && i===PORT && d.carrying) {
        d.carrying = false; g.oxygen+=5;
        if (d.done.length===2) g.hull = Math.min(g.maxHull,g.hull+1);
        log.push('救援成功，补氧 +5');
      }
      if (!d.sites.includes(i) || d.done.includes(i)) return;
      if (d.kind==='beacon') {
        d.done.push(i); reveal(g,around[i]); log.push('灯塔点亮');
      } else if (d.kind==='rescue' && !d.carrying) {
        d.done.push(i); d.carrying = true; log.push('已接上幸存者，请送回母港');
      } else if (d.kind==='temple' && i===d.sites[d.done.length]) {
        d.done.push(i);
        if (d.done.length<3) {
          g.oxygen+=3; reveal(g,around[i]); log.push('钟声回荡，补氧 +3');
        } else log.push('宝库已开');
      }
    }
    function onStop(g,log) {
      const d = g.dive;
      if (!d) return;
      if (d.kind==='whale' && d.done.length<3) {
        if (g.pos===d.sites[d.turn] && !d.done.includes(g.pos)) {
          d.done.push(g.pos); log.push('白鲸留影 '+d.done.length+' 处');
        }
        do { d.turn = (d.turn+1)%d.sites.length; } while (d.done.includes(d.sites[d.turn]));
      }
      listen(g);
    }
    function valid(g) {
      const d = g.dive;
      // Runs made before the expedition update keep their current quota.
      if (d === undefined) return true;
      if (!d || g.mode!=='deep' || typeof d.kind!=='string' || typeof d.sea!=='string' ||
          !Object.hasOwn(missions,d.kind) || !Object.hasOwn(seas,d.sea)) return false;
      const m = missions[d.kind];
      const list = (a,ok) => Array.isArray(a) && new Set(a).size===a.length && a.every(ok);
      const index = i => Number.isInteger(i) && i>=0 && i<cells.length;
      return g.quota===m.quota && Number.isSafeInteger(d.bank) && d.bank>=0 &&
        [d.shield,d.carrying,d.hit,d.probed].every(v=>typeof v==='boolean') &&
        Array.isArray(d.earned) && d.earned.length<g.layer &&
        d.earned.every(id=>typeof id==='string' && Object.hasOwn(medals,id)) &&
        list(d.recent,id => typeof id==='string' && Object.hasOwn(missions,id)) &&
        d.recent.length<=3 && d.recent.at(-1)===d.kind &&
        list(d.bag,id => regular.includes(id) && id!==d.kind) &&
        (!d.bag.length || d.bag.some(id=>!d.recent.includes(id))) &&
        list(d.sites,i => index(i) && g.map[i].type==='sea' && g.map[i].open) &&
        d.sites.length===(m.sites || 0) && list(d.done,i=>d.sites.includes(i)) &&
        list(d.signals,i => index(i) && treasure(g,i)) && d.signals.length===(m.signals || 0) &&
        (!d.carrying || (d.kind==='rescue' && d.done.length>0 && g.pos!==PORT)) &&
        d.done.length<=3 &&
        list(d.hot,index) && Number.isInteger(d.turn) && d.turn>=0 && d.turn<4 &&
        Array.isArray(d.echoes) && d.echoes.every(pair => Array.isArray(pair) && index(pair[0]) &&
          target(g)!==undefined && pair[1]===range(pair[0],target(g)));
    }
    return {missions,seas,medals,starValue,medal,earned,plans,reward,begin,populate,progress,sonar,lanes,echoArea,cost,
      candidates,sounding,emergency,onScan,onTreasure,onStep,onStop,valid};
  }
  if (typeof module === 'object' && module.exports) module.exports = createVoyage;
  else root.createAbyssVoyage = createVoyage;
})(globalThis);
