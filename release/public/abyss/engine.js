'use strict';

(function (root) {
  const W = 9, H = 7, N = W * H, PORT = 31;
  const regions = ['流萤浅滩', '鲸落石林', '琥珀海沟', '沉钟王庭', '无光裂谷'];
  // Name, field note, base value, first available depth.
  const relics = [
    ['潮汐螺', '把螺口贴近耳边，能听见明天的潮声。', 32, 1],
    ['月光珠', '每逢新月，珠心便会亮起另一轮满月。', 36, 1],
    ['航海星盘', '黄铜指针始终朝向第一座沉没的港口。', 42, 1],
    ['琉璃海马', '蓝玻璃封存着一颗不肯融化的雪花。', 35, 1],
    ['珊瑚冠', '寄居蟹曾把它当作一座很合身的城堡。', 48, 1],
    ['远洋邮瓶', '写信人把一整片晴空寄到了海底。', 38, 1],
    ['日轮金币', '边缘细密的刻痕记录了一年的日出。', 40, 1],
    ['灯塔芯', '守塔人最后一次点灯，是在沉没之后。', 52, 1],
    ['白鲸之歌', '骨笛上的小孔在潜流中依次鸣响。', 56, 2],
    ['星砂漏', '每翻转一次，沙粒就向上落一回。', 60, 2],
    ['海神叉', '三根叉齿分别指向三股消失的洋流。', 64, 2],
    ['沉城之钥', '锁孔形状的阴影指向一座没有门的城。', 76, 3],
    ['永夜提灯', '灯里游着一群比尘埃还小的发光鱼。', 80, 3],
    ['回声古钟', '轻触钟壁，深海便会回答。', 96, 4],
    ['深渊之眼', '穿过透明的晶体，你看见潜艇正从星空驶来。', 125, 5]
  ];
  const gear = [
    ['储氧罐', '每层初始氧气 +4', [100, 260, 480]],
    ['探测阵列', '每层探测次数 +1', [150, 420]],
    ['钛合金艇壳', '出航时耐久 +1', [210, 540]]
  ];
  const kits = [['供氧舱', '下层氧气 +8'], ['维修组', '修复 1 耐久，下层多 1 次探测'], ['鉴宝仪', '下层宝藏价值 +50%']];
  const cells = Array.from({length:N}, (_, i) => i);
  const distance = (a, b) => Math.max(Math.abs(a % W - b % W), Math.abs(Math.floor(a / W) - Math.floor(b / W)));
  const around = cells.map(i => cells.filter(j => i !== j && distance(i, j) === 1));
  const neighbors = i => around[i];
  const coord = i => 'ABCDEFGHI'[i % W] + (1 + Math.floor(i / W));
  const blank = () => ({coins:0, levels:[0,0,0], book:relics.map(() => 0), best:[0,0], depth:0, wins:0, medals:[]});
  const nat = x => Number.isSafeInteger(x) && x >= 0;
  function validProfile(p) {
    return !!p && [p.coins,p.depth,p.wins].every(nat) &&
      [p.levels,p.book,p.best].every(x => Array.isArray(x) && x.every(nat)) &&
      p.levels.length === 3 && p.levels.every((n,i) => n <= gear[i][2].length) &&
      p.book.length === relics.length && p.best.length === 2 &&
      (p.medals===undefined || (Array.isArray(p.medals) && p.medals.every(id=>typeof id==='string' && Object.hasOwn(voyage.medals,id))));
  }
  function buy(p, slot) {
    const cost = gear[slot]?.[2][p.levels[slot]];
    if (!cost || cost > p.coins) return false;
    p.levels[slot]++;
    p.coins -= cost;
    return true;
  }
  function random(g) {
    g.seed = (Math.imul(1664525, g.seed) + 1013904223) >>> 0;
    return g.seed / 4294967296;
  }
  function pick(g, bag) {
    return bag.splice(Math.floor(random(g) * bag.length), 1)[0];
  }
  const voyage = (typeof module === 'object' && module.exports ? require('./voyage.js') : root.createAbyssVoyage)(
    {W,PORT,cells,around,distance,coord,pick});
  function layer(g, kit, plan) {
    if (plan) voyage.begin(g,plan);
    else g.quota = 2;
    g.layer++;
    g.kit = kit;
    if (kit === 1) g.hull = Math.min(g.maxHull, g.hull + 1);
    const fault = plan?.sea==='fault';
    g.capacity = 32 + g.levels[0] * 4 + (kit === 0 ? 8 : 0) + (fault ? 12 : 0);
    g.oxygen = g.capacity;
    g.scans = 3 + g.levels[1] + (kit === 1 ? 1 : 0);
    g.hints = 2;
    g.found = 0;
    g.pos = PORT;
    g.map = cells.map(i => ({type:i === PORT ? 'port' : 'sea', open:distance(i, PORT) <= 1, mark:0}));
    const pool = cells.filter(i => !g.map[i].open);
    const available = relics.map((r,i) => i).filter(i => relics[i][3] <= g.layer);
    // One nearby find and one in each outer quadrant. Guarantee a
    // specimen from the new stratum on the first visit to that depth.
    function place(type, test = () => true) {
      const i = pick(g, pool.filter(test));
      pool.splice(pool.indexOf(i),1);
      g.map[i].type = type;
      return i;
    }
    const quadrants = [0,1,2,3];
    for (let k = 0; k < 5; k++) {
      const q = k ? pick(g, quadrants) : -1;
      const i = place('gold', j => k ? (Number(j%W > 4) + 2*Number(j >= 36)) === q &&
        (g.dive?.kind !== 'bays' || j%W !== 4) : distance(j,PORT) === 2);
      const fresh = available.filter(n => relics[n][3] === g.layer);
      const id = k === 1 && fresh.length ? pick(g, fresh) : pick(g, available.slice());
      available.splice(available.indexOf(id), 1);
      g.map[i].id = id;
    }
    for (const side of [-1,1]) g.map[place('air', j => side*(j%W-4) >= 2)].open = true;
    // A fault forbids diagonal travel. Keep every usable tile within seven
    // orthogonal steps of port so a winding channel cannot trap a mission.
    const reefs = fault ? 15 : Math.min(18, 10 + g.layer);
    for (let n = 0, tries=0; n<reefs && tries<N*4; tries++) {
      const i = place('reef');
      const reached = new Map([[PORT,0]]);
      for (const [at,steps] of reached) {
        if (fault && steps>=7) continue;
        for (const j of voyage.lanes(g,at)) {
          if (g.map[j].type!=='reef' && !reached.has(j)) reached.set(j,steps+1);
        }
      }
      if (reached.size === N-n-1) n++;
      else { g.map[i].type = 'sea'; pool.push(i); }
    }
    if (plan) voyage.populate(g);
  }
  function start(mode, p = blank(), seed = Math.floor(Math.random()*4294967296)) {
    const maxHull = 3 + p.levels[2];
    const g = {mode,seed:seed>>>0,levels:p.levels.slice(),layer:0,hull:maxHull,maxHull,haul:[],value:0,steps:0,status:'playing'};
    layer(g, -1, mode==='deep' ? {kind:'glow',sea:'calm',bag:[]} : null);
    return g;
  }
  function validRun(g) {
    if (!g || g.status !== 'playing' || !['short','deep'].includes(g.mode) || !Array.isArray(g.map) || g.map.length !== N ||
      !Array.isArray(g.levels) || !validProfile({...blank(),levels:g.levels}) ||
      ![g.pos,g.layer,g.quota,g.steps,g.value,g.seed,g.capacity,g.oxygen,g.hull,g.maxHull,g.scans,g.found,g.hints].every(nat) ||
      g.hints > 2 || g.maxHull !== 3+g.levels[2] || g.hull > g.maxHull ||
      !g.hull || !g.capacity || !g.layer || !g.map[g.pos]?.open || g.map[PORT]?.type !== 'port' ||
      g.map[g.pos].type === 'reef' || (!g.oxygen && g.pos !== PORT) ||
      !Array.isArray(g.haul) || !g.haul.every(i => nat(i) && i < relics.length)) return false;
    return g.map.every(c => c && ['sea','port','gold','reef','air'].includes(c.type) && typeof c.open === 'boolean' &&
      [0,1,2].includes(c.mark) && (!c.open || !c.mark) && (c.type !== 'gold' || (nat(c.id) && c.id < relics.length))) &&
      voyage.valid(g) && route(g,PORT) !== null;
  }
  function clue(g,i) {
    const hidden = voyage.sonar(g,i).filter(j => !g.map[j].open);
    return {hidden, reef:hidden.filter(j => g.map[j].type === 'reef').length,
      gold:hidden.filter(j => g.map[j].type === 'gold').length};
  }
  // All paths share the same search. A fog cell is a possible destination,
  // never an intermediate step. Prefer lower oxygen cost over fewer steps.
  function routes(g) {
    const paths = cells.map(()=>null), costs = cells.map(()=>Infinity);
    const queue = [g.pos];
    paths[g.pos] = [];
    costs[g.pos] = 0;
    while (queue.length) {
      if (g.dive?.sea==='heat') queue.sort((a,b)=>costs[a]-costs[b] || paths[a].length-paths[b].length);
      const i = queue.shift();
      for (const j of voyage.lanes(g,i)) {
        const c = g.map[j], total = costs[i]+voyage.cost(g,j);
        if (c.mark===1 || (c.open && c.type==='reef') || total>costs[j] ||
            (total===costs[j] && paths[j].length<=paths[i].length+1)) continue;
        costs[j] = total;
        paths[j] = [...paths[i],j];
        if (c.open && !queue.includes(j)) queue.push(j);
      }
    }
    return paths;
  }
  const route = (g,dest) => routes(g)[dest] ?? null;
  const oxygenCost = (g,path) => path.reduce((sum,i) => sum+voyage.cost(g,i),0);
  // Simulate only known pickups. Assume the final fog cell is safe and
  // empty, so neither a hidden reward nor a reef leaks through the preview.
  function preview(g,path) {
    const copy = {...g, map:g.map.map(c=>({...c})), haul:g.haul.slice(),
      dive:g.dive && {...g.dive,done:g.dive.done.slice(),echoes:g.dive.echoes.slice()}};
    for (const i of path) {
      if (copy.oxygen<voyage.cost(copy,i)) return null;
      if (!g.map[i].open) copy.map[i] = {type:'sea',open:true,mark:0};
      step(copy,i,[]);
    }
    // A beacon crossed on the way might reveal a shortcut. Do not use
    // those tiles in the homeward estimate before the player sees them.
    for (const i of cells) if (!g.map[i].open && i!==copy.pos) copy.map[i] = {...g.map[i]};
    return copy;
  }
  const forecast = (g,path) => preview(g,path)?.oxygen ?? null;
  function passage(g,path) {
    const at = preview(g,path);
    if (!at) return null;
    const back = route(at,PORT);
    const remaining = forecast(at,back);
    return {left:at.oxygen, home:oxygenCost(at,back), remaining};
  }
  function hint(g) {
    // Only use public numbers. A smaller neighborhood contained in a
    // larger one gives a second clue on their set difference.
    const groups = [];
    const safe = new Map(), riches = new Map(), danger = new Set(), likely = new Set(), risks = new Map();
    function infer({hidden,reef,gold,from}) {
      for (const j of hidden) {
        if (reef === 0 && !safe.has(j)) safe.set(j,from);
        if (reef === hidden.length) danger.add(j);
        if (gold === hidden.length && !riches.has(j)) riches.set(j,from);
        if (gold) likely.add(j);
        if (reef && (risks.get(j)?.rate || 0)<reef/hidden.length) risks.set(j,{rate:reef/hidden.length,from});
      }
    }
    for (const i of cells) {
      if (!g.map[i].open || g.map[i].type === 'reef') continue;
      const c = clue(g,i);
      c.from = coord(i);
      if (c.hidden.length) { groups.push(c); infer(c); }
    }
    for (const a of groups) for (const b of groups) {
      if (a.hidden.length <= b.hidden.length || !b.hidden.every(j => a.hidden.includes(j))) continue;
      infer({hidden:a.hidden.filter(j => !b.hidden.includes(j)),reef:a.reef-b.reef,gold:a.gold-b.gold,from:a.from+' 减 '+b.from});
    }
    const paths = routes(g);
    const targets = cells.filter(j => (!g.map[j].open || (g.map[j].type === 'gold' && !g.map[j].taken)) && paths[j]);
    const rank = i => g.map[i].open || riches.has(i) ? 0 : safe.has(i) ? likely.has(i) ? 1 : 2 : danger.has(i) ? 5 : likely.has(i) ? 3 : 4;
    const d = g.dive;
    let priority = () => 0;
    if (d && !voyage.progress(g).ready) {
      if (d.carrying) return {i:PORT,text:'送回母港可补氧 5，再出发接下一舱。'};
      if (d.kind==='survey' && g.map.filter(c=>c.sampled).length<3) {
        const known = cells.find(i=>g.map[i].open && g.map[i].type==='reef' && !g.map[i].sampled);
        const mine = known ?? [...danger][0];
        if (mine!==undefined) return {i:mine,text:coord(mine)+' · 确定是暗礁，'+(known==null?'先标记再':'直接')+'探测取样。'};
        const prospect = [...risks.keys()].filter(i=>!safe.has(i) && !riches.has(i))
          .sort((a,b)=>risks.get(b).rate-risks.get(a).rate)[0];
        if (prospect!==undefined) return {i:prospect,text:coord(prospect)+' · 根据 '+risks.get(prospect).from+'，这里可能有礁。先标礁再探测。'};
      }
      const sites = d.sites.filter(j=>!d.done.includes(j));
      const objective = d.kind==='temple' ? sites[0] : d.kind==='whale' && d.done.length<2 ? d.sites[d.turn] :
        d.kind==='beacon' || (d.kind==='rescue' && d.done.length<2) ?
          (sites.find(j=>paths[j]) ?? sites.sort((a,b)=>distance(a,g.pos)-distance(b,g.pos))[0]) : null;
      if (objective!=null && paths[objective]) return {i:objective,text:coord(objective)+
        (objective===g.pos?' · 点击潜艇原地等候即可拍照。':' · 可以沿已知航线抵达任务地点。')};
      if (objective!=null) priority = i => distance(i,objective);
      const echo = voyage.candidates(g);
      if (echo.length===1) return {i:echo[0],text:coord(echo[0])+' · 已锁定目标，沿安全海域靠近打捞。'};
      if (echo.length>1) {
        const spot = voyage.sounding(g,echo,paths);
        if (spot) return {i:spot.i,text:coord(spot.i)+' · 驶入测距，候选位置最多剩 '+spot.worst+' 格。'};
        priority = j => echo.includes(j) ? 0 : 1;
      }
      if (d.kind==='bays') priority = j => Number(j%W===4 || g.map.some((c,n)=>
        c.type==='gold' && c.taken && Math.sign(n%W-4)===Math.sign(j%W-4)));
    }
    targets.sort((a,b) => rank(a)-rank(b) || priority(a)-priority(b) || oxygenCost(g,paths[a])-oxygenCost(g,paths[b]));
    const i = targets[0];
    if (i === undefined || rank(i) === 5) return {text:'检查暗礁标记，或先返回母港。'};
    const src = riches.get(i) || safe.get(i);
    const reason = src ? '根据 '+src+'，' : '';
    return {i,text:coord(i)+' · '+reason+['确定有宝藏，驶入打捞。','无礁，可能有宝藏。','无礁，可安全驶入。','可能有宝藏，也有触礁风险。','情况不明，建议先探测。'][rank(i)]};
  }
  function step(g,j,log) {
    const tile = g.map[j];
    tile.open = true;
    tile.mark = 0;
    g.steps++;
    g.oxygen -= voyage.cost(g,j);
    if (tile.type === 'reef') {
      if (g.dive) g.dive.hit = true;
      if (g.dive?.shield) {
        g.dive.shield = false;
        log.push('遗迹护盾挡住了暗礁');
        return 'shield';
      }
      g.hull--;
      g.oxygen = Math.max(0,g.oxygen-4);
      log.push('触礁！耐久 −1，额外耗氧 4');
      return 'hit';
    }
    g.pos = j;
    let sound = '';
    if (tile.type === 'gold' && !tile.taken) {
      tile.taken = true;
      const value = Math.round((relics[tile.id][2]+(g.layer-1)*6) * (g.kit === 2 ? 1.5 : 1));
      g.haul.push(tile.id); g.value += value; g.found++;
      log.push(relics[tile.id][0]+' +'+value+' 贝币');
      voyage.onTreasure(g,j,log);
      sound = 'gold';
    } else if (tile.type === 'air' && !tile.taken) {
      tile.taken = true;
      g.oxygen += 6;
      log.push('气泡泉补氧 +6');
      sound = 'air';
    }
    voyage.onStep(g,j,log);
    return sound;
  }
  // With only one oxygen unit left, hot water can cut off every exit.
  // An unrevealed ordinary tile still counts as an option: never give away
  // a hidden reef, and disregard flags because the player can remove them.
  function failure(g) {
    if (!g.hull) return '艇壳破损';
    if (g.pos===PORT) return '';
    if (!g.oxygen) return '氧气耗尽';
    if (g.oxygen===1 && g.dive?.sea==='heat' && !around[g.pos].some(j=>
      voyage.cost(g,j)===1 && (!g.map[j].open || g.map[j].type!=='reef'))) return '剩余氧气不足以穿过热泉';
    return '';
  }
  function act(g, action, i, branch=0) {
    const error = text => ({ok:false,text});
    const done = (text, sound = action) => ({ok:true,text,sound});
    if (g.status !== 'playing') return error('航程已结束。');
    const ready = voyage.progress(g).ready;
    if (action === 'dock' || action === 'dive') {
      if (g.pos !== PORT) return error('请先返回中央母港。');
      if (action === 'dive') {
        if (g.mode !== 'deep' || !ready || ![0,1,2].includes(i) || ![0,1].includes(branch)) return error('请先完成本层任务并选择补给。');
        const plan = voyage.plans(g)[branch];
        layer(g,i,plan);
        return done(voyage.missions[plan.kind].goal+'。点任务栏查看详情。');
      }
      g.status = ready || g.layer > 1 ? 'won' : 'early';
      return done('已安全靠港。');
    }
    const c = g.map[i];
    if (!c) return error('请选择海图上的位置。');
    if (action === 'mark') {
      if (c.open) return error('只能标记未揭开的海域。');
      c.mark = (c.mark + 1) % 3;
      return done(coord(i)+' · '+['已清除标记','标为暗礁，禁止驶入','标为宝藏，可尝试驶入'][c.mark]);
    }
    if (action === 'scan') {
      const recheck = g.dive?.kind==='survey' && c.type==='reef' && !c.sampled;
      if (c.open && !recheck) return error('此处已探明。');
      const log = [coord(i)];
      if (!g.scans) {
        if (!voyage.emergency(g)) return error('本层探测次数已用完。');
        if (g.oxygen<3) return error('应急探测需要 2 氧气，且须保留 1 氧气。');
        g.oxygen-=2; log.push('应急耗氧 2');
      } else g.scans--;
      const flagged = c.mark===1;
      c.open = true; c.mark = 0;
      log.push(({reef:'发现暗礁',gold:'发现宝藏，驶入打捞',sea:'水域安全'})[c.type]);
      voyage.onScan(g,i,flagged,log);
      const reason = failure(g);
      if (reason) { g.status='lost'; return done(reason,'lost'); }
      const met = !ready && voyage.progress(g).ready;
      if (met) log.push('任务完成');
      return done(log.join(' · '),met?'complete':'scan');
    }
    if (action !== 'move') return error('未知操作。');
    if (c.mark === 1) return error('已标为暗礁，再次标记可解除禁航。');
    const path = route(g,i);
    if (!path) return error(c.open && c.type === 'reef' ? '此处是暗礁。' : '距离太远，先探索相邻海域或远程探测。');
    const wait = !path.length && g.dive?.kind==='whale' && g.dive.done.length<3;
    if (!path.length && !wait) return error('潜艇已在这里。');
    if (wait && !g.oxygen) return error('氧气不足。');
    if (forecast(g,path) === null) return error('氧气不足以走完全程，请分段航行。');
    const log = [];
    let sound = 'move';
    if (wait) { g.oxygen--; log.push('等候耗氧 1'); }
    for (const j of path) sound = step(g,j,log) || sound;
    voyage.onStop(g,log);
    const reason = failure(g);
    if (reason) { g.status='lost'; return done(reason,'lost'); }
    if (!ready && voyage.progress(g).ready) {
      log.push(g.pos===PORT ? '任务完成' : '任务完成，可返航');
      sound = 'complete';
    } else if (g.pos === PORT && !wait && !log.length) log.push('已返回母港');
    else if (log.length && sound==='move') sound='site';
    return done(log.join(' · ') || coord(i)+' · 航行耗氧 '+oxygenCost(g,path),sound);
  }
  function payout(g) {
    const lost = g.status==='lost', ready = voyage.progress(g).ready;
    const cleared = lost ? 0 : g.layer-1 + Number(ready);
    const bonus = !lost && g.dive ? g.dive.bank+(ready?voyage.reward(g.dive):0)+voyage.earned(g).length*voyage.starValue : 0;
    const gain = lost ? Math.floor(g.value/4) : g.value + cleared*30 + bonus;
    return {gain,cleared,bonus};
  }
  function settle(g,p) {
    if (!['won','early','lost'].includes(g.status) || g.paid) return false;
    g.paid = true;
    const lost = g.status === 'lost', won = g.status === 'won';
    const {gain,cleared,bonus} = payout(g);
    const fresh = [];
    if (!lost) for (const id of g.haul) {
      if (!p.book[id]++) fresh.push(id);
    }
    p.coins += gain;
    const medals = voyage.earned(g);
    p.medals = [...new Set([...(p.medals || []),...medals])];
    const slot = Number(g.mode === 'deep');
    const record = won && gain > p.best[slot];
    if (won) {
      p.wins++;
      p.depth = Math.max(p.depth,cleared);
      p.best[slot] = Math.max(p.best[slot],gain);
    }
    return {gain,fresh,record,cleared,bonus,medals};
  }
  const api = {W,H,N,PORT,cells,regions,gear,kits,relics,neighbors,coord,blank,buy,start,validProfile,validRun,
    voyage,clue,routes,route,oxygenCost,forecast,passage,hint,act,payout,settle};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Abyss = api;
})(globalThis);
