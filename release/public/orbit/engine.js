'use strict';
// All coordinates are in flight space. A portrait screen rotates the entire field.
(function (root) {
  const W = 1280, H = 720, DT = 1 / 60, TAU = Math.PI * 2, WAVE = 28, DASH = 0.185;
  const sectors = ['碎冰航道', '赤潮裂隙', '引力墓场', '日蚀核心'];
  const extraBays = ['halo','bounce','comet','well','wake','prism'];
  const bays = ['rocket','drone','arc','blade','frost','rail',...extraBays];
  const timedBays=bays.filter(k=>k!=='blade' && k!=='prism');
  // Allow simultaneous overdrive trails, dash bursts, wells and comet echoes.
  const MAX_ZONES=112;
  const BAY_COUNT = 3;
  const gear = {
    power: ['钨芯弹', '主炮伤害增加 45%，弹速提高。', 5],
    speed: ['脉冲加速', '主炮每秒多射 1.6 发。', 5],
    wing: ['双翼炮', '每轮增射两枚散弹，单发伤害为主炮的 42%。', 3],
    piercing: ['贯穿矛', '主炮和散弹多穿透一个目标，伤害增加 12%。', 3],
    drone: ['蜂群卫星', '增加一架环绕僚机，自动追射最近的敌舰。', 4],
    rocket: ['追星弹', '每轮增加一枚追踪导弹，命中时范围爆炸。', 4],
    arc: ['电弧线圈', '闪电在敌群间跳跃，每级多命中一艘并提高伤害。', 4],
    blade: ['回旋刃', '增加一把环绕机体的刀刃，切割敌舰并拦截红弹。', 4],
    frost: ['霜星炮', '在目标处引爆冰环，减速敌舰与红弹。升级扩大范围并增伤。', 4],
    rail: ['轨道炮', '优先锁定精英和首领，一击贯穿整列敌舰。升级提高伤害。', 4],
    halo: ['日冕环', '周期灼烧身边所有目标。升级扩大光环并增伤。', 4],
    bounce: ['弹星珠', '发射穿透光球，碰壁反弹。升级增加弹数和威力。', 4],
    comet: ['陨星信标', '在敌群最密处召来陨星。升级扩大落区并增伤。', 4],
    well: ['引力旋涡', '在敌舰脚下展开旋涡，聚拢并撕裂小型敌舰。升级扩大范围并增伤。', 4],
    wake: ['焰尾喷口', '沿航迹留下火种，持续灼烧追兵。升级扩大火线并增伤。', 4],
    prism: ['棱镜阵列', '两束对向激光旋转扫射。升级加宽光束并增伤。', 4],
    magnet: ['磁力井', '吸收半径扩大 85，晶体充能增加 50%。', 3],
    armor: ['纳米装甲', '装甲上限增加 1，立即修复 2 点。', 4],
    dash: ['相位引擎', '冲刺冷却缩短 0.35 秒，撞击伤害增加 24。', 4],
    lens: ['扩束透镜', '爆炸、光环、旋涡和焰尾半径增加 12%。', 3],
    drive: ['矢量推进', '常规飞行速度提高 10%。', 3],
    cooler: ['液冷回路', '副武器攻击和拦截冷却缩短 10%。', 3],
    study: ['晶体解析', '晶体经验增加 20%，零头累计。', 3],
    reserve: ['储能舱', '充满能量触发的超载延长 1 秒。', 3],
    hunt: ['弱点扫描', '对精英和首领的伤害提高 20%。', 3],
    heal: ['紧急焊接', '立即修复 3 点装甲。', Infinity],
    cell: ['聚变电池', '立即超载 8 秒，额外获得 500 分。', Infinity],
    shield: ['量子护盾', '获得 4 秒无敌护盾，时间不叠加。', Infinity],
    contract: ['猎人执照', '接下来 20 秒内，击破得分翻倍。', Infinity],
    focus: ['火控增幅', '接下来 15 秒内，所有武器伤害提高 35%。', Infinity]
  };
  const stats = {
    scout: [14, 13, 100, 1], sniper: [19, 32, 180, 2], ram: [17, 37, 200, 2],
    nest: [24, 46, 240, 2], mite: [10, 8, 70, 0], shield: [23, 56, 275, 3],
    miner: [20, 52, 235, 2], wasp: [16, 36, 220, 2],
    rock: [29, 26, 60, 1], elite: [34, 315, 820, 6], boss: [61, 3800, 5000, 0]
  };
  // A route changes encounters, grants one temporary benefit and arms the boss.
  const routes = {
    meteor: ['碎星流','带尾迹的陨石沿虚线穿越战场','冲刺冷却缩短 25%','碎星巨像'],
    pulse: ['离子走廊','预警线蓄满后，整条轨道通电','主炮射速提高 25%','雷光枢纽'],
    hive: ['蜂巢腹地','巢舰从两翼包抄，核心召唤护卫','每击破 35 个目标修复 1 甲','蜂群母巢'],
    mine: ['磁雷工厂','雷区连锁引爆，冲刺穿过雷心可拆雷','每拆 3 雷修复 1 甲并获得 500 分','铸雷熔炉'],
    tide: ['潮汐之门','边界射出成排弹幕，观察缺口','所有副武器伤害提高 25%','潮汐之眼']
  };
  const lanes = Object.keys(routes);
  const modifiers = {
    mirror:['双向主炮','首领激光同时向后开火'],
    spiral:['螺旋弹环','精英和首领的环射会转弯'],
    escort:['追猎编队','首领切换阶段时召来游隼和盾卫']
  };
  const modifierAt = (s,i) => s.cycle<7?'':Object.keys(modifiers)[(i+s.cycle)%3];
  const arsenal = s => bays.filter(k => s.build[k]);
  const sources=['gun','dash',...bays];
  const newReport=()=>({damage:Object.fromEntries(sources.map(k=>[k,0])),blocks:0,clears:0,mines:0});
  const impact = (s,k) => Math.round(100*s.report.damage[k]/(Object.values(s.report.damage).reduce((sum,d)=>sum+d,0)||1));
  const isRoute = s => s.draft === 'route';
  const bossName = s => routes[s.route]?.[3] || sectors[3];
  function echo(s) {
    if (!s.route || s.cycle < 4 || (s.sector===3 && s.cycle<6)) return '';
    return lanes[(lanes.indexOf(s.route)+1+(s.cycle+s.sector)%4)%lanes.length];
  }
  const links = [
    ['wing','dash','星芒','冲刺时向四周发射 16 枚主炮弹'],
    ['drone','piercing','蜂刺','僚机子弹继承主炮的贯穿次数'],
    ['rocket','magnet','引力爆破','导弹爆炸半径扩大至 128'],
    ['arc','speed','高频放电','电弧发射间隔缩短三分之一'],
    ['arc','frost','超导','电弧对减速目标额外造成 80% 伤害'],
    ['blade','armor','反射镜','刀刃将拦截的红弹反射给附近敌人'],
    ['blade','dash','飞轮','冲刺时刀刃外扩，转速提高，持续 1.2 秒'],
    ['rail','power','长距狙击','轨道炮对 300 以外的目标增伤 60%'],
    ['rail','wing','三叉戟','轨道炮两侧各增射一道 40% 威力的光束'],
    ['rocket','frost','冷凝弹头','导弹爆炸同时减速敌舰和红弹'],
    ['drone','arc','远程接力','每架僚机使电弧多跳一次'],
    ['frost','magnet','极寒磁场','冰环清除中心 90 范围内的红弹并充能'],
    ['halo','lens','耀斑','光环外缘一带伤害翻倍'],
    ['halo','armor','热障','受到伤害时立即释放一次双倍灼烧'],
    ['bounce','drive','光速折射','光球飞行速度提高 35%'],
    ['bounce','piercing','蓄势','光球每次碰壁增伤 25%，最多四次'],
    ['comet','hunt','斩首','额外在精英或首领处标记一颗陨星'],
    ['comet','wing','碎星雨','陨星落下时向八方溅射碎片'],
    ['well','study','拾荒者','旋涡内的晶体自动飞向机体'],
    ['well','frost','寒流','旋涡持续减速范围内的红弹'],
    ['wake','reserve','长燃','火种持续时间从 2 秒延长至 3 秒'],
    ['wake','dash','烈焰突进','冲刺时沿途密集铺设双倍半径的火种'],
    ['prism','cooler','聚光','激光每次命中额外充能 1 点'],
    ['prism','power','熔穿','近身 240 范围内的激光伤害提高 60%']
  ];
  // Evolution is derived from the loadout, including after an endless refit.
  const evolutions = {
    rocket:['magnet','群星裂变','每次爆炸再射出六枚穿透弹'],
    drone:['piercing','猎隼编队','僚机子弹自动转向，穿透后追击下一个目标'],
    arc:['speed','回雷风暴','电弧沿原路折返，再电击一次'],
    blade:['armor','星轮壁垒','刀刃与机体间形成切割光线，拦截冷却减半'],
    frost:['magnet','极夜双星','机体周围同步引爆第二道冰环'],
    rail:['power','超新星炮','在主目标处追加一次范围爆炸'],
    halo:['lens','恒星熔炉','每次灼烧消除环内一枚红弹并充能'],
    bounce:['drive','万花镜','光球碰壁后自动瞄准最近目标，飞行时间翻倍'],
    comet:['hunt','双子星坠','陨星落地后再次引爆更大的余震'],
    well:['study','奇点坍缩','旋涡消失时引爆，清除范围内的红弹'],
    wake:['reserve','流火天幕','每次铺火时在最近敌人脚下同步点火'],
    prism:['cooler','十字星芒','增加一对垂直光束，四向扫射']
  };
  const evolved = (s,k) => s.build[k]===gear[k][2] && s.build[evolutions[k][0]]>0;
  function advances(s,pick) {
    return bays.filter(k=>(k===pick || evolutions[k][0]===pick) &&
      s.build[k]+Number(pick===k)===gear[k][2] &&
      (s.build[evolutions[k][0]] || pick===evolutions[k][0]) && !evolved(s,k));
  }
  function linked(s, preview) {
    return links.filter(([a,b]) => preview ? (a===preview && s.build[b] && !s.build[a]) ||
      (b===preview && s.build[a] && !s.build[b]) : s.build[a] && s.build[b]);
  }
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const vec = (a, speed) => ({ x: Math.cos(a) * speed, y: Math.sin(a) * speed });
  function move(o, a, speed) {
    o.x += Math.cos(a) * speed * DT;
    o.y += Math.sin(a) * speed * DT;
  }
  function random(s) {
    s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
    return s.seed / 4294967296;
  }
  function emit(s, type, at = s.p, value = 0) {
    s.events.push({ type, x: at.x, y: at.y, value });
  }
  function create(mode = 'short', seed = Date.now(), starter = 'rocket') {
    const build = Object.fromEntries(Object.keys(gear).map(k => [k, 0]));
    build[bays.includes(starter)?starter:'rocket']=1;
    return {
      schema: 3, mode, seed: seed >>> 0, status: 'run', time: 0, cycle: 1, sector: 0,
      clock: 0, next: 0, group: 0, elite: false, score: 0, kills: 0, chain: 0,
      comboTime: 0, peak: 0, level: 1, xp: 0, need: 6, id: 0, choices: [],
      draft:'', rerolls:2, refit:false, route:'', modifier:'', incident:0, bounty:0, fields:[],
      p: { x: W/2, y: H/2, a: -Math.PI/2, r: 11, hp: 6, max: 6,
        dx: 0, dy: -1, inv: 1, damageFlash: 0, cd: 0, dash: 0, charge: 0, boost: 0,
        gun: 0, drone: 0, rocket: 0, arc:0, rail:0, frost:0, rotor:0, spin:0,
        focus:0, contract:0, halo:0, bounce:0, comet:0, well:0, wake:0 },
      build, zones:[], xpFifths:0, intercept:[0,0,0,0], report:newReport(),
      enemies: [], shots: [], bullets: [], gems: [], events: []
    };
  }
  function snapshot(s) {
    return JSON.stringify({ ...s, events: [] });
  }
  function migrateLegacy(s) {
    // Preserve the original two auxiliary slots and any upgrade awaiting a choice.
    if (s?.schema!==1) return s;
    const fresh=create(s.mode,0);
    if (!s.build || !s.p || !Array.isArray(s.enemies)) return null;
    for (const k of ['arc','blade','frost','rail','contract','focus']) s.build[k]=0;
    for (const k of ['arc','rail','frost','rotor','spin','contract','focus']) s.p[k]=0;
    s.p.inv=Math.min(s.p.inv,4);
    for (const e of s.enemies) { e.slow=0; e.face=e.a; e.bladeHit=0; }
    for (const k of ['intercept','rerolls','refit','incident','bounty','fields','report']) s[k]=fresh[k];
    s.route=s.cycle>1?lanes[(s.cycle-2)%lanes.length]:'';
    s.modifier=modifierAt(s,0);
    s.incident=s.sector===3?Math.max(0,Math.ceil((s.clock-7)/10)):clamp(Math.ceil((s.clock-4.5)/4.7),0,5);
    s.draft=s.status==='pick'?'gear':'';
    s.schema=2;
    return s;
  }
  function migrate(data) {
    const s=migrateLegacy(data);
    if(s?.schema!==2) return s;
    for(const k of extraBays) {
      s.build[k]=s.report.damage[k]=0;
      if(timedBays.includes(k)) s.p[k]=0;
    }
    for(const k of ['lens','drive','cooler','study','reserve','hunt']) s.build[k]=0;
    s.zones=[];
    s.xpFifths=0;
    s.schema=3;
    return s;
  }
  function restore(data, mode) {
    try {
      const s = migrate(JSON.parse(data));
      const finite = (item,fields) => item && fields.every(k=>Number.isFinite(item[k]));
      if (!s || s.schema !== 3 || s.mode !== mode || !['run','pick'].includes(s.status) ||
          !Number.isInteger(s.xpFifths) || s.xpFifths<0 || s.xpFifths>4 ||
          !Array.isArray(s.zones) || s.zones.length>MAX_ZONES ||
          !s.zones.every(z=>finite(z,['x','y','r','life','duration','tick','damage']) &&
            ['comet','well','wake'].includes(z.kind) && s.build[z.kind] && z.r>0 && z.life>0 && z.duration>=z.life) ||
          !finite(s.p,Object.keys(create(mode,0).p)) || !finite(s.report,['blocks','clears','mines']) ||
          !finite(s.report.damage,sources) || Object.keys(s.report.damage).length!==sources.length ||
          !(s.p.hp > 0 && s.p.hp <= s.p.max && s.p.max <= 10) ||
          !(s.p.x >= 0 && s.p.x<=W && s.p.y >= 0 && s.p.y<=H) ||
          !Number.isInteger(s.sector) || !sectors[s.sector] ||
          !finite(s,['seed','time','cycle','clock','next','level','xp','need','score','id','group','chain','peak','comboTime','kills','rerolls','incident','bounty']) ||
          !Number.isInteger(s.cycle) || s.cycle<1 || (s.route!=='' && !lanes.includes(s.route)) ||
          (s.modifier!=='' && !Object.hasOwn(modifiers,s.modifier)) ||
          ![s.enemies,s.shots,s.bullets,s.gems,s.events,s.choices,s.fields,s.intercept].every(Array.isArray) ||
          s.intercept.length!==4 || !s.intercept.every(Number.isFinite) ||
          !s.fields.every(f=>finite(f,['x','y','delay','duration','r','wind','life']) && ['pulse','mine','tide'].includes(f.kind)) ||
          !s.enemies.every(e => finite(e,['id','x','y','hp','max','r','a','warn','age','cooldown','wind','fire','phase','attack','flash','speed','slow','face','bladeHit']) && Object.hasOwn(stats,e.kind)) ||
          !s.gems.every(g => finite(g,['x','y','xp','life'])) ||
          ![...s.bullets,...s.shots].every(b => finite(b,['x','y','speed','a','life'])) ||
          !s.shots.every(b => Array.isArray(b.hit) && ['gun','drone','rocket','bounce','comet'].includes(b.kind) &&
            (b.kind!=='bounce' || finite(b,['walls','damage']))) ||
          !s.choices.every(k => isRoute(s) ? lanes.includes(k) : Object.hasOwn(gear,k)) ||
          (s.status==='pick' ? !['route','gear'].includes(s.draft) || new Set(s.choices).size!==3 || s.choices.length!==3
            : s.choices.length || s.draft!=='') ||
          (isRoute(s) && (mode!=='endless' || s.cycle<2)) ||
          arsenal(s).length>BAY_COUNT || Object.keys(s.build).length!==Object.keys(gear).length ||
          !Object.keys(gear).every(k => Number.isInteger(s.build[k]) && s.build[k] >= 0 &&
            s.build[k] <= gear[k][2])) return null;
      return s;
    } catch { return null; }
  }
  function poolFor(s) {
    const room=arsenal(s).length<BAY_COUNT;
    const pool=Object.keys(gear).filter(k=>Number.isFinite(gear[k][2]) && s.build[k]<gear[k][2] &&
      (room || !bays.includes(k) || s.build[k]));
    if (s.p.hp<s.p.max-1) pool.push('heal');
    if (pool.length<3) pool.push('shield','focus','contract','cell');
    return pool;
  }
  function deal(s,except=[]) {
    const pool=poolFor(s), cards=[];
    function take(list) {
      if (!list.length) return;
      const item=list[Math.floor(random(s)*list.length)];
      pool.splice(pool.indexOf(item),1);
      cards.push(item);
    }
    if (s.p.hp<=2 && pool.includes('heal')) take(['heal']);
    const fresh=()=>pool.filter(k=>!except.includes(k));
    // Keep an upgrade path in a larger pool without consuming all three slots.
    const finish=fresh().filter(k=>advances(s,k).length);
    if(finish.length) take(finish);
    else if(s.level%2===0 || except.length) {
      const pairs=fresh().filter(k=>linked(s,k).length);
      const partners=pairs.filter(k=>arsenal(s).some(w=>evolutions[w][0]===k));
      take(partners.length?partners:pairs);
    }
    if(cards.length<3 && !cards.some(k=>bays.includes(k) && s.build[k])) {
      take(fresh().filter(k=>bays.includes(k) && s.build[k]));
    }
    if(cards.length<3 && (s.level===2 || s.level%3===0)) take(fresh().filter(k=>bays.includes(k)));
    while(cards.length<3) {
      const next=fresh();
      take(next.length?next:pool);
    }
    return cards;
  }
  function canReroll(s) {
    return s.status==='pick' && s.draft==='gear' && s.rerolls>0 &&
      poolFor(s).some(k=>!s.choices.includes(k));
  }
  function reroll(s) {
    if (!canReroll(s)) return false;
    s.choices=deal(s,s.choices);
    s.rerolls--;
    return true;
  }
  function levelUp(s) {
    if (s.xp < s.need) return;
    s.xp -= s.need;
    s.need = Math.min(100,6+s.level*2);
    s.level++;
    s.choices=deal(s);
    s.draft='gear';
    s.status = 'pick';
    emit(s, 'level');
  }
  function checkpoint(s) {
    const routesLeft=lanes.filter(k=>k!==s.route);
    s.choices=[];
    while (s.choices.length<3) {
      s.choices.push(routesLeft.splice(Math.floor(random(s)*routesLeft.length),1)[0]);
    }
    s.status='pick';
    s.draft='route';
    s.refit=true;
    s.rerolls=2;
  }
  function swap(s,from,to) {
    if (s.status!=='pick' || !isRoute(s) || !s.refit ||
        !arsenal(s).includes(from) || !bays.includes(to) || s.build[to]) return false;
    s.build[to]=s.build[from];
    s.build[from]=0;
    s.refit=false;
    return true;
  }
  function choose(s, k) {
    if (s.status !== 'pick' || !s.choices.includes(k)) return false;
    const p = s.p;
    if (isRoute(s)) {
      s.modifier=modifierAt(s,s.choices.indexOf(k));
      s.route=k;
      s.refit=false;
      s.report=newReport();
    } else {
      if (bays.includes(k) && !s.build[k] && arsenal(s).length>=BAY_COUNT) return false;
      if (s.build[k]>=gear[k][2]) return false;
      if (k === 'armor') { p.max++; p.hp = Math.min(p.max, p.hp+2); }
      if (k === 'heal') p.hp = Math.min(p.max, p.hp+3);
      if (k === 'cell') { p.boost=Math.max(p.boost,8); s.score += 500; }
      if (k === 'shield') p.inv=Math.max(p.inv,4);
      if (k === 'contract') p.contract=20;
      if (k === 'focus') p.focus=15;
      if (Number.isFinite(gear[k][2])) s.build[k]++;
    }
    s.draft='';
    s.choices = [];
    s.status = 'run';
    p.cd=Math.min(p.cd,dashDelay(s));
    p.inv = Math.max(0.65,p.inv);
    return true;
  }
  function charge(s,n) {
    const p = s.p;
    p.charge = Math.min(100,p.charge+n);
    if (p.charge === 100 && !p.boost) {
      p.charge = 0;
      p.boost = 5+s.build.reserve;
      emit(s,'boost');
    }
  }
  function spawn(s, kind, x, y) {
    const [r,base] = stats[kind], boss = kind === 'boss';
    const hp = base * (1 + Math.min(boss ? 6.5 : 9,(s.cycle-1)*(boss ? 0.75 : 0.58)));
    const e = { kind, x, y, r, hp, max: hp, id: ++s.id, a: angle({x,y},s.p),
      warn: boss ? 2 : kind === 'elite' ? 1.45 : 0.95, age: 0, cooldown: 0.9,
      wind: 0, fire: 0, phase: 1, attack: 0, flash: 0, speed: 60 + random(s)*46,
      slow:0, face:0, bladeHit:0 };
    e.face=e.a;
    if (boss && s.modifier==='mirror') e.mirror=true;
    if ((boss || kind==='elite') && s.modifier==='spiral') e.turn=(e.id%2?1:-1)*.59;
    if (kind==='miner') e.cooldown=.48;
    if (kind==='wasp') e.cooldown=.65;
    if (kind==='mite') e.warn=.72;
    s.enemies.push(e);
    return e;
  }
  function field(s,kind,x,y,r,wind,life,vertical=false,delay=0) {
    if (s.fields.length>=12) return;
    s.fields.push({kind,x,y,r,wind,duration:wind,life,vertical,delay});
  }
  function mine(s,x,y,delay=0) {
    field(s,'mine',clamp(x,55,W-55),clamp(y,55,H-55),89,1.65,.26,false,delay);
  }
  // One geometry for the warning marks and the actual bullet curtain.
  function tidePoints(f) {
    const points=[],length=f.vertical?H:W;
    for(let u=22;u<length;u+=35) {
      if (Math.abs(u-(f.vertical?f.y:f.x))<f.r) continue;
      points.push(f.vertical?{x:f.x,y:u,a:f.x?Math.PI:0}:{x:u,y:f.y,a:f.y?-Math.PI/2:Math.PI/2});
    }
    return points;
  }
  function repair(s,count) {
    if (++s.bounty<count) return;
    s.bounty=0;
    s.p.hp=Math.min(s.p.max,s.p.hp+1);
    if (s.route==='mine') s.score+=500;
    emit(s,'repair');
  }
  function fieldsStep(s) {
    const p=s.p;
    for (const f of s.fields) {
      if (f.delay>0) { f.delay=Math.max(0,f.delay-DT); continue; }
      if (f.wind>0) {
        if (f.kind==='mine' && p.dash && dist(p,f)<=62) {
          f.life=0;
          s.report.mines++;
          s.score+=100;
          charge(s,18);
          emit(s,'disarm',f);
          if (s.route==='mine') repair(s,3);
          continue;
        }
        f.wind=Math.max(0,f.wind-DT);
        if (f.wind) continue;
        if (f.kind==='tide') {
          for(const point of tidePoints(f)) s.bullets.push({...point,speed:182+Math.min(78,7*s.cycle),life:8,owner:'tide'});
          f.life=0;
          continue;
        }
        emit(s,f.kind==='mine'?'detonate':'beam',f);
      }
      const range=f.kind==='mine'?dist(p,f):Math.abs(f.vertical?f.x-p.x:f.y-p.y);
      if(range<f.r+p.r) hurt(s,f.kind);
      f.life-=DT;
    }
    s.fields=s.fields.filter(f=>f.life>0);
  }
  function incident(s,kind,boss=false) {
    if (!kind) return;
    emit(s,'incident',s.p,kind);
    const p=s.p,vertical=random(s)<.5;
    if(kind==='pulse') {
      field(s,'pulse',p.x,p.y,16,1.48,.36,vertical);
      if(boss || s.cycle>=5) field(s,'pulse',p.x,p.y,16,1.48,.36,!vertical,.28);
    } else if(kind==='mine') {
      const a=random(s)*TAU;
      mine(s,p.x,p.y);
      for (const sign of [-1,1]) {
        const d=vec(a,sign*193);
        mine(s,p.x+d.x,p.y+d.y,.32);
      }
      if (boss) mine(s,W-p.x,H-p.y,.8);
    } else if (kind==='tide') {
      const edge=random(s)<.5?0:1;
      const gap=vertical?clamp(p.y,135,H-135):clamp(p.x,135,W-135);
      field(s,'tide',vertical?edge*W:gap,vertical?gap:edge*H,boss?83:108,1.55,.1,vertical);
    } else if (kind==='hive') {
      for (const side of [-1,1]) {
        if (s.enemies.length>=26) break;
        const x=side<0?60:W-60;
        const y=p.y>H/2?130:H-130;
        spawn(s,side<0||boss?'nest':'wasp',x,y);
      }
    } else if (kind==='meteor') {
      const n=boss?5:4,fromLeft=p.x>W/2;
      const offset=(random(s)-.5)*64;
      for (let i=0;i<n && s.enemies.length<26;i++) {
        const e=spawn(s,'rock',fromLeft?28:W-28,(i+.5)*H/n+offset);
        e.a=(fromLeft?0:Math.PI)+.12*(vertical?1:-1);
        e.drift=270+i*18;
        e.warn=1.28+i*.12;
      }
    }
  }
  function traffic(s) {
    if(!s.route) return;
    if(s.sector===3) {
      if(echo(s) && s.clock>=7+10*s.incident) { incident(s,echo(s)); s.incident++; }
      return;
    }
    if(s.incident<5 && s.clock>=4.5+4.7*s.incident) {
      incident(s,s.incident%2?echo(s):s.route);
      s.incident++;
    }
  }
  function wave(s) {
    if (s.sector === 3) return;
    if (s.clock >= WAVE) {
      s.sector++;
      s.clock = s.next = s.group = s.incident = 0;
      s.elite = false;
      s.p.hp = Math.min(s.p.max, s.p.hp+1);
      emit(s,'sector');
      if (s.sector === 3) {
        s.enemies = [];
        s.bullets = [];
        s.fields = [];
        spawn(s,'boss',W/2,s.p.y < H/2 ? H-130 : 130);
        return;
      }
    }
    if (s.clock >= 17 && !s.elite) {
      const x=s.p.x<W/2?W-110:110;
      spawn(s,'elite',x,H/2);
      if (s.cycle>=3) spawn(s,'shield',x,H/2-100);
      if (s.cycle>=6) spawn(s,'miner',x,H/2+100);
      s.elite = true;
      emit(s,'elite');
    }
    if (s.clock < s.next || s.enemies.length >= 26) return;
    const i = s.group++, difficulty = s.sector + s.cycle - 1;
    s.next = s.clock + Math.max(1.56, 3 - difficulty*.33);
    const side = Math.floor(random(s)*4);
    const count = 3 + Math.min(3,Math.floor(difficulty/2));
    for (let j=0; j<count; j++) {
      let x = 55 + random(s)*(W-110), y = 55 + random(s)*(H-110);
      if (side < 2) x = side ? W-50 : 50;
      else y = side === 2 ? 50 : H-50;
      if (dist({x,y},s.p) < 280) { x = W-x; y = H-y; }
      if (s.enemies.some(e => Math.hypot(x-e.x,y-e.y) < e.r+32)) continue;
      let kind = j === 0 && (i%2 || difficulty) ? 'sniper' :
        j === 1 && (i%3 === 2 || difficulty >= 2) ? 'ram' : 'scout';
      if (j===0 && (difficulty || i>=3)) {
        const rotation=difficulty ? ['miner','sniper','nest','wasp','shield','sniper'] : ['sniper','nest','wasp'];
        kind=rotation[(i+s.sector)%rotation.length];
      }
      if (j===2 && s.cycle>=2 && i%2===1) kind=['nest','shield','wasp'][i%3];
      if (j===3 && s.cycle>=5 && i%3===0) kind='miner';
      spawn(s,kind,x,y);
    }
    if (i%2 === 0) {
      const x = s.p.x < W/2 ? W-40 : 40, y = random(s)*(H-100)+50;
      // Keep large asteroid warnings clear of ships entering on the same edge.
      const clearY=[y,H-y,90,H-90,H/2].find(v=>!s.enemies.some(e=>e.warn && Math.hypot(x-e.x,v-e.y)<e.r+74));
      if(clearY!==undefined) spawn(s,'rock',x,clearY);
    }
  }
  function nearest(s, origin, exclude, rangeLimit=Infinity) {
    let best = null, d = Infinity;
    for (const e of s.enemies) {
      if (e.warn || e.guard>0 || e.hp <= 0 || exclude?.has(e)) continue;
      const range = dist(origin,e) - e.r;
      if (range <= rangeLimit && range < d) { d = range; best = e; }
    }
    return best;
  }
  function droneAt(s,i) {
    const offset = vec(s.time*2.4 + i*TAU/s.build.drone,44);
    return { x:s.p.x+offset.x,y:s.p.y+offset.y };
  }
  function bladeAt(s,i) {
    const a=s.p.rotor+i*TAU/s.build.blade;
    const d=vec(a,s.p.spin?146:86);
    return {x:s.p.x+d.x,y:s.p.y+d.y,a};
  }
  function trace(s,type,from,to) {
    s.events.push({type,x:from.x,y:from.y,u:to.x,v:to.y});
  }
  function chill(s,origin,r,damage) {
    for(const e of s.enemies) {
      if(e.warn || e.hp<=0 || dist(e,origin)>r+e.r) continue;
      e.slow=Math.max(e.slow,damage?1.7:1);
      if (damage) hit(s,e,damage,'frost');
    }
    for(const b of s.bullets) {
      const d=dist(b,origin);
      if (d>r || b.life<=0) continue;
      b.slow=1.5;
      if (damage && s.build.magnet && d<=90) {
        b.life=0;
        s.report.clears++;
        charge(s,2);
        emit(s,'clear',b);
      }
    }
    emit(s,'ice',origin,r);
  }
  function arc(s) {
    const g=s.build, struck=new Set();
    let start=s.p;
    for(let i=0;i<2+g.arc+g.drone;i++) {
      const target=nearest(s,start,struck,i?295:Infinity);
      if (!target) break;
      struck.add(target);
      trace(s,'arc',start,target);
      hit(s,target,(19+10*g.arc)*(target.slow&&g.frost?1.8:1),'arc');
      start=target;
    }
    if(evolved(s,'arc')) {
      const path=[...struck];
      for(let i=path.length-1;i>=0;i--) {
        trace(s,'arc',path[i],path[i-1] || s.p);
        hit(s,path[i],42,'arc');
      }
    }
  }
  function rail(s,nearestTarget) {
    const {p,build:g}=s;
    const target=s.enemies.find(e=>!e.warn && e.hp>0 && !e.guard && (e.kind==='boss'||e.kind==='elite')) || nearestTarget;
    for(const offset of g.wing?[-.19,0,.19]:[0]) {
      const a=angle(p,target)+offset, d=vec(a,1);
      trace(s,'rail',p,{x:p.x+d.x*1500,y:p.y+d.y*1500});
      for(const e of s.enemies) {
        const x=e.x-p.x, y=e.y-p.y, length=x*d.x+y*d.y;
        if (e.warn || length<0 || Math.abs(x*d.y-y*d.x)>e.r+6) continue;
        hit(s,e,(33+24*g.rail)*(offset ? .4 : 1)*(length>300&&g.power?1.6:1),'rail');
      }
    }
    if(evolved(s,'rail')) blast(s,target,155*area(s),90,'rail');
  }
  function blades(s) {
    const {p,build:g}=s;
    p.rotor=(p.rotor+DT*(p.spin?8:3.6))%TAU;
    for(let i=0;i<g.blade;i++) {
      const pos=bladeAt(s,i);
      for(const e of s.enemies) {
        if(e.warn || e.hp<=0 || e.bladeHit>0) continue;
        if(dist(pos,e)>e.r+19) {
          if(!evolved(s,'blade')) continue;
          const dx=e.x-p.x,dy=e.y-p.y, length=dx*Math.cos(pos.a)+dy*Math.sin(pos.a);
          if(length<0 || length>dist(p,pos) || Math.abs(dx*Math.sin(pos.a)-dy*Math.cos(pos.a))>e.r+3) continue;
        }
        e.bladeHit=.28;
        hit(s,e,36+4*g.blade,'blade',pos);
      }
      if(s.intercept[i]>0) continue;
      const b=s.bullets.find(b=>b.life>0 && dist(b,pos)<25);
      if(!b) continue;
      b.life=0;
      s.report.blocks++;
      s.intercept[i]=(evolved(s,'blade') ? .36 : .72)*cooling(s);
      emit(s,'clear',b);
      if(g.armor) {
        const target=nearest(s,b);
        if(target) {
          trace(s,'reflect',b,target);
          hit(s,target,38,'blade',b);
        }
      }
    }
  }
  const area=s=>1+.12*s.build.lens;
  const cooling=s=>1-.1*s.build.cooler;
  const haloRadius=s=>(104+s.build.halo*22)*area(s);
  const prismWidth=s=>5+3*s.build.prism;
  const prismAngles=s=>evolved(s,'prism')?[s.time*1.35,s.time*1.35+Math.PI/2]:[s.time*1.35];
  function blast(s,at,r,damage,kind) {
    for(const e of s.enemies) if(!e.warn && dist(at,e)<=e.r+r) hit(s,e,damage,kind,at);
    emit(s,'blast',at,r);
  }
  function shards(s,at,count,kind,damage) {
    for(let i=0;i<count;i++) s.shots.push({x:at.x,y:at.y,a:TAU*i/count,damage,speed:620,
      kind,pass:1,life:.45,hit:[],fragment:true});
  }
  function burn(s,scale=1) {
    const r=haloRadius(s);
    for(const e of s.enemies) {
      const d=dist(e,s.p);
      if(e.warn || d>r+e.r) continue;
      hit(s,e,(8+5*s.build.halo)*scale*(s.build.lens && d>=r*.65?2:1),'halo');
    }
    if(evolved(s,'halo')) {
      const b=s.bullets.find(b=>b.life>0 && dist(s.p,b)<=r);
      if(b) { b.life=0; s.report.clears++; charge(s,3); emit(s,'clear',b); }
    }
    emit(s,'flare',s.p,r);
  }
  function sweep(s) {
    const angles=prismAngles(s);
    for(const e of s.enemies) {
      if(e.warn || e.guard>0 || e.hp<=0 || e.nextSweep>s.time) continue;
      const dx=e.x-s.p.x,dy=e.y-s.p.y;
      if(!angles.some(a=>Math.abs(dx*Math.sin(a)-dy*Math.cos(a))<=e.r+prismWidth(s))) continue;
      e.nextSweep=s.time+.21*cooling(s)/(s.p.boost?1.7:1);
      hit(s,e,(15+9*s.build.prism)*(s.build.power && dist(e,s.p)<=240?1.6:1),'prism');
      if(s.build.cooler) charge(s,1);
    }
  }
  function zone(s,kind,at,r,duration,damage) {
    if(kind==='wake') {
      const old=s.zones.find(z=>z.kind==='wake' && z.r===r*area(s) && dist(z,at)<12);
      if(old) {
        old.life=old.duration=duration;
        old.damage=damage;
        return;
      }
    }
    if(s.zones.length>=MAX_ZONES) return;
    s.zones.push({kind,x:at.x,y:at.y,r:r*area(s),life:duration,duration,damage,tick:0});
  }
  function zonesStep(s) {
    const g=s.build;
    for(const z of s.zones) {
      z.life-=DT;
      if(z.kind==='comet') {
        if(z.life>0) continue;
        blast(s,z,z.r,z.damage,'comet');
        if(!z.echo && g.wing) shards(s,z,8,'comet',14);
        if(!z.echo && evolved(s,'comet')) {
          z.echo=true; z.life=z.duration=.38; z.r*=1.35; z.damage*=.7;
        }
        continue;
      }
      const well=z.kind==='well';
      if(well) z.tick-=DT;
      for(const e of s.enemies) {
        if(e.warn || e.guard>0 || e.hp<=0 || dist(z,e)>z.r+e.r) continue;
        if(well) {
          if(!['boss','elite'].includes(e.kind) && !e.fire && !e.wind) move(e,angle(e,z),Math.min(240,dist(z,e)*6));
          if(z.tick<=0) hit(s,e,z.damage,'well',z);
        } else if((e.nextBurn||0)<=s.time) {
          // Overlapping trails never multiply damage while the pilot stands still.
          hit(s,e,z.damage,'wake',z);
          e.nextBurn=s.time+.24;
        }
      }
      if(!well) continue;
      if(z.tick<=0) z.tick=.27;
      if(g.study) for(const gem of s.gems) if(dist(gem,z)<=z.r) gem.pull=true;
      const collapse=z.life<=0 && evolved(s,'well');
      if(collapse) blast(s,z,z.r,85,'well');
      for(const b of s.bullets) {
        if(b.life<=0 || dist(b,z)>z.r) continue;
        if(g.frost) b.slow=.6;
        if(collapse) { b.life=0; s.report.clears++; emit(s,'clear',b); }
      }
    }
    s.zones=s.zones.filter(z=>z.life>0);
  }
  function deploy(s,target,delay) {
    const {p,build:g}=s;
    if(g.wake && (!p.wake || (p.dash && g.dash))) {
      const ready=!p.wake;
      if(ready) p.wake=.2*delay;
      const r=35+g.wake*9, life=g.reserve?3:2, damage=7+g.wake*4;
      zone(s,'wake',p,p.dash && g.dash?r*2:r,life,damage);
      if(ready && target && evolved(s,'wake')) zone(s,'wake',target,r,life,damage);
    }
    if(!target) return;
    if(g.well && !p.well) {
      p.well=3.3*delay;
      zone(s,'well',target,134+21*g.well,2,5+g.well*3);
      emit(s,'vortex',target);
    }
    if(g.comet && !p.comet) {
      p.comet=2.25*delay;
      const r=96+20*g.comet, damage=44+26*g.comet;
      const live=s.enemies.filter(e=>!e.warn && e.hp>0 && !e.guard);
      let center=target, best=0;
      for(const e of live) {
        const n=live.filter(other=>dist(e,other)<=r*area(s)+other.r).length;
        if(n>best) { best=n; center=e; }
      }
      zone(s,'comet',center,r,.44,damage);
      const heavy=live.find(e=>e.kind==='elite'||e.kind==='boss');
      if(g.hunt && heavy) zone(s,'comet',heavy,r,.62,damage);
      emit(s,'mark',center);
    }
  }
  function weapons(s) {
    const {p,build:g} = s;
    const mult = p.boost ? 1.7 : 1;
    const delay=cooling(s)/mult;
    const power = 8*(1+g.power*0.45)*(1+g.piercing*0.12);
    function shot(pos,a,damage,speed,kind,pass=0) {
      s.shots.push({ x:pos.x, y:pos.y, a, damage, speed, kind, pass, life:2, hit:[] });
    }
    if (p.dash===DASH && g.dash && g.wing) {
      for(let i=0;i<16;i++) shot(p,i*TAU/16,power,830,'gun',g.piercing);
    }
    if (g.blade) blades(s);
    if(g.halo && !p.halo) { p.halo=.46*delay; burn(s); }
    if(g.prism) sweep(s);
    if(g.wake || g.well || g.comet) deploy(s,nearest(s,p),delay);
    if(s.zones.length) zonesStep(s);
    let target=nearest(s,p);
    if (!target) return;
    if (g.frost && !p.frost) {
      p.frost=2.15*delay;
      chill(s,target,(120+26*g.frost)*area(s),25+12*g.frost);
      if(evolved(s,'frost')) chill(s,p,224*area(s),73);
      target=nearest(s,p);
    }
    if (target && g.arc && !p.arc) {
      p.arc=(g.speed?1:1.5)*delay;
      arc(s);
      target=nearest(s,p);
    }
    if (target && g.rail && !p.rail) {
      p.rail=1.9*delay;
      rail(s,target);
      target=nearest(s,p);
    }
    if (!target) return;
    p.a = angle(p,target);
    if (!p.gun) {
      p.gun = 1/((6.2 + 1.6*g.speed)*mult*(s.route==='pulse'?1.25:1));
      for (let i=-g.wing; i<=g.wing; i++) {
        shot(p,p.a+i*0.16,power*(i ? 0.42 : 1),830+g.power*50,'gun',g.piercing);
      }
      emit(s,'shot');
    }
    if (g.drone && !p.drone) {
      p.drone = 0.34*delay;
      for (let i=0;i<g.drone;i++) {
        const d = droneAt(s,i);
        shot(d,angle(d,nearest(s,d)),9,710,'drone',g.piercing);
      }
    }
    if (g.rocket && !p.rocket) {
      p.rocket = 1.2*delay;
      for (let i=0;i<g.rocket;i++) shot(p,p.a+(i%2 ? -1 : 1)*(0.65+i*0.3),36,540,'rocket');
    }
    if(g.bounce && !p.bounce) {
      p.bounce=1.45*delay;
      for(let i=0;i<g.bounce;i++) {
        shot(p,p.a+i*TAU/g.bounce,15+6*g.bounce,g.drive?918:680,'bounce',24);
        Object.assign(s.shots.at(-1),{walls:0,life:evolved(s,'bounce')?4:2});
      }
    }
  }
  function hit(s,e,damage,kind='gun',from=s.p) {
    if (e.hp <= 0 || e.guard > 0) return;
    if (s.p.focus) damage*=1.35;
    if (e.kind==='elite' || e.kind==='boss') damage*=1+.2*s.build.hunt;
    if (s.route==='tide' && bays.includes(kind)) damage*=1.25;
    if (e.kind==='shield' && Math.cos(angle(e,from)-e.face)>.32 &&
        (kind==='gun'||kind==='drone'||kind==='rocket')) damage*=.32;
    const oldHp=e.hp;
    e.hp -= damage;
    if (e.kind === 'boss' && e.phase < 3) e.hp = Math.max(e.hp,e.max*(1-e.phase/3));
    // Do not count overkill, phase gates or blocked damage as weapon output.
    s.report.damage[kind]+=oldHp-Math.max(0,e.hp);
    e.flash = 0.07;
    emit(s,'hit',e);
    if (e.hp > 0) return;
    const [,,score,xp] = stats[e.kind];
    s.chain++;
    s.peak = Math.max(s.chain,s.peak);
    s.comboTime = 3;
    s.kills++;
    s.score += Math.round(score*(1+Math.min(20,s.chain-1)*0.1)*(s.p.contract?2:1));
    emit(s,'explode',e,e.r);
    if (xp) s.gems.push({x:e.x,y:e.y,xp,life:18});
    if (s.route==='hive') repair(s,35);
    if (e.kind==='elite') s.rerolls=Math.min(3,s.rerolls+1);
    if (e.kind==='nest' && kind!=='dash') {
      for (const sign of [-1,1]) {
        if (s.enemies.length>=28) break;
        const d=vec(e.a+Math.PI/2,sign*36);
        spawn(s,'mite',clamp(e.x+d.x,18,W-18),clamp(e.y+d.y,18,H-18));
      }
    }
  }
  function hurt(s,source) {
    const p = s.p;
    if (p.inv || p.dash) return;
    s.chain = 0;
    p.inv = 1.6;
    p.damageFlash = .34;
    p.hp--;
    emit(s,'hurt');
    if(p.hp && s.build.halo && s.build.armor) burn(s,2);
    if (!p.hp) { s.status = 'lost'; s.loss=source||'bullet'; }
  }
  function projectiles(s) {
    for (const b of s.shots) {
      const rocket = b.kind === 'rocket' && !b.fragment;
      const seeking=b.kind==='drone' && evolved(s,'drone');
      if (rocket || seeking) {
        const target = nearest(s,b,seeking?new Set(s.enemies.filter(e=>b.hit.includes(e.id))):null);
        if (target) {
          const diff = angle(b,target)-b.a;
          b.a += clamp(Math.atan2(Math.sin(diff),Math.cos(diff)),-0.24,0.24);
        }
      }
      move(b,b.a,b.speed);
      b.life -= DT;
      if(b.kind==='bounce' && (b.x<0 || b.y<0 || b.x>W || b.y>H)) {
        if(b.x<0 || b.x>W) b.a=Math.PI-b.a;
        if(b.y<0 || b.y>H) b.a=-b.a;
        b.x=clamp(b.x,0,W); b.y=clamp(b.y,0,H);
        b.hit.length=0;
        b.walls++;
        const next=evolved(s,'bounce') && nearest(s,b);
        if(next) b.a=angle(b,next);
        emit(s,'rebound',b);
      }
      for (const e of s.enemies) {
        if (e.warn || e.hp <= 0 || b.hit.includes(e.id) || dist(b,e)>e.r+5) continue;
        if (rocket) {
          const radius=(s.build.magnet?128:84)*area(s);
          blast(s,b,radius,b.damage,'rocket');
          if (s.build.frost) chill(s,b,radius,0);
          if (evolved(s,'rocket')) shards(s,b,6,'rocket',12);
        } else {
          const mult=b.kind==='bounce' && s.build.piercing?1+.25*Math.min(4,b.walls):1;
          hit(s,e,b.damage*mult,b.kind,b);
        }
        b.hit.push(e.id);
        if (b.pass-- <= 0) { b.life=0; break; }
      }
    }
    const visible = b => b.life>0 && b.x>-30 && b.x<W+30 && b.y>-30 && b.y<H+30;
    s.shots = s.shots.filter(visible);
    for (const b of s.bullets) {
      if(b.life<=0) continue;
      if(b.slow) b.slow=Math.max(0,b.slow-DT);
      const pace=b.slow ? .48 : 1;
      if(b.turn) b.a+=b.turn*DT*pace;
      move(b,b.a,b.speed*pace);
      b.life -= DT;
      if (s.p.dash && dist(s.p,b)<65) {
        charge(s,6);
        s.report.clears++;
        s.score += 15;
        emit(s,'clear',b);
        b.life=0;
      } else if (dist(s.p,b)<s.p.r+6) { hurt(s,b.owner); b.life=0; }
    }
    s.bullets = s.bullets.filter(visible);
  }
  function fanCount(s,e) {
    if(e.kind==='sniper') return s.sector?1:0;
    if(e.kind==='shield'||e.kind==='wasp') return 1;
    return e.kind==='elite'?2:3+e.phase;
  }
  function fanAngles(s,e) {
    const n=fanCount(s,e), spread=e.kind==='wasp' ? .34 : .18;
    return Array.from({length:2*n+1},(_,i)=>e.a+(i-n)*spread);
  }
  function attack(s,e) {
    const {kind,phase} = e;
    const extra = Math.min(90, (s.cycle-1)*16);
    function bullet(a,speed,turn=0) {
      const d = vec(a,e.r);
      s.bullets.push({x:e.x+d.x,y:e.y+d.y,a,speed:speed+extra,life:7,turn,owner:kind});
    }
    if (kind === 'ram' || e.pattern === 'beam') {
      e.fire = kind === 'ram' ? 0.57 : 0.46;
      emit(s,'beam',e);
    } else if (e.pattern === 'ring') {
      const n = kind === 'elite' ? 12 : 14+phase*4;
      for (let i=0;i<n;i++) bullet(e.a+i*TAU/n,168+phase*15,e.turn);
      if (phase === 3) for (let i=0;i<n;i++) bullet(e.a+(i+0.5)*TAU/n,128,-(e.turn||0));
    } else for(const a of fanAngles(s,e)) bullet(a,kind==='shield'?186:kind==='wasp'?223:277);
    e.cooldown = kind === 'boss' ? 1.04-phase*0.2 : kind === 'elite' ? 1.35 : kind==='wasp'?1.4:2.15;
    e.attack++;
  }
  function beamAngles(e) {
    const front=e.phase === 3 ? [e.a-0.42,e.a,e.a+0.42] : [e.a];
    return e.mirror?front.concat(front.map(a=>a+Math.PI)):front;
  }
  function enemyStep(s,e) {
    const p = s.p, {kind} = e;
    e.flash = Math.max(0,e.flash-DT);
    e.slow = Math.max(0,e.slow-DT);
    e.bladeHit = Math.max(0,e.bladeHit-DT);
    if (e.warn) { e.warn = Math.max(0,e.warn-DT); return; }
    e.age += DT;
    const boss = kind === 'boss';
    const pace = !e.slow ? 1 : boss ? .78 : .47;
    if (e.guard > 0) e.guard = Math.max(0,e.guard-DT);
    if (boss && e.phase < 3 && e.hp <= e.max*(1-e.phase/3)) {
      e.phase++;
      e.wind = e.fire = 0;
      e.guard = 1.8;
      e.cooldown = 0.3;
      e.attack = 1;
      emit(s,'phase',e,e.phase);
      if (s.modifier==='escort') {
        const y=p.y>H/2?95:H-95;
        spawn(s,'wasp',145,y);
        spawn(s,'shield',W-145,y);
      }
    }
    if (kind === 'rock') {
      move(e,e.a,(e.drift||82)*pace);
      if (e.x<-35 || e.x>W+35 || e.y<-35 || e.y>H+35) e.hp=0;
    } else if (kind === 'scout'||kind==='mite'||kind==='nest') {
      e.a = angle(e,p);
      const v=kind==='mite'?191:kind==='nest'?73:e.speed;
      move(e,e.a,(v+Math.min(80,s.sector*11+s.cycle*7))*pace);
      if(kind==='mite') move(e,e.a+Math.PI/2,94*Math.sin(e.age*6)*pace);
    } else if (e.fire) {
      e.fire = Math.max(0,e.fire-DT);
      if (kind === 'ram') move(e,e.a,780*pace);
      else for (const a of beamAngles(e)) {
        const dx=p.x-e.x,dy=p.y-e.y;
        if (dx*Math.cos(a)+dy*Math.sin(a)>0 && Math.abs(dx*Math.sin(a)-dy*Math.cos(a))<p.r+13) hurt(s,'beam');
      }
    } else if (e.wind) {
      e.wind = Math.max(0,e.wind-DT);
      if (!e.wind) attack(s,e);
    } else {
      const d = dist(e,p);
      e.a = angle(e,p);
      if (boss) {
        const goal = {x:W/2+Math.sin(e.age*0.74)*310,y:H/2+Math.cos(e.age*0.94)*190};
        move(e,angle(e,goal),Math.min(162,dist(e,goal)*3)*pace);
      } else if (kind==='shield') {
        const diff=e.a-e.face;
        e.face+=clamp(Math.atan2(Math.sin(diff),Math.cos(diff)),-.017,.017);
        e.a=e.face;
        move(e,e.a,pace*87);
      } else if (kind==='wasp') {
        move(e,e.a,clamp(d-220,-113,143)*pace);
        move(e,e.a+Math.PI/2,(e.id%2?1:-1)*195*pace);
      } else {
        move(e,e.a,(d>340 ? 98 : d<220 ? -58 : 0)*pace);
        move(e,e.a+Math.PI/2,Math.sin(e.age*1.3)*50*pace);
      }
      e.cooldown -= DT;
      if (e.cooldown<=0 && kind==='miner') {
        mine(s,p.x,p.y);
        e.cooldown=3.65;
        trace(s,'plant',e,p);
      } else if (e.cooldown<=0 && boss && s.route && e.attack%3===0) {
        incident(s,s.route,true);
        e.attack++;
        e.cooldown=1.65;
      } else if (e.cooldown<=0) {
        e.wind = kind === 'ram' ? 0.84 : boss ? 0.73 : 0.65;
        e.pattern = boss && e.phase >= 2 && e.attack%3 === 1 ? 'beam' :
          (kind === 'elite' || boss) && e.attack%2 === 0 ? 'ring' : 'fan';
        if (e.pattern === 'beam') { e.wind=1.15; emit(s,'lock',e); }
      }
    }
    if (kind !== 'rock') {
      e.x=clamp(e.x,e.r,W-e.r);
      e.y=clamp(e.y,e.r,H-e.r);
    }
    if (p.dash && dist(p,e)<e.r+34) {
      if (e.dashed !== s.dashId) {
        e.dashed = s.dashId;
        hit(s,e,40+s.build.dash*24,'dash');
        charge(s,9);
      }
    } else if (dist(p,e)<e.r+p.r) hurt(s,kind);
  }
  function collect(s) {
    for (const g of s.gems) {
      g.life -= DT;
      const d = dist(g,s.p);
      if (d < 165+85*s.build.magnet || g.xp >= 6 || s.p.boost || s.sector===3) g.pull = true;
      if (g.pull) move(g,angle(g,s.p),640);
      if (d<25) {
        g.life=0;
        s.xpFifths+=g.xp*s.build.study;
        s.xp+=g.xp+Math.floor(s.xpFifths/5);
        s.xpFifths%=5;
        if(!s.p.boost) charge(s,g.xp*(5+2.5*s.build.magnet));
        emit(s,'gem',g);
      }
    }
    s.gems = s.gems.filter(g=>g.life>0);
  }
  const dashDelay = s => (2.5-0.35*s.build.dash)*(s.route==='meteor' ? .75 : 1);
  function step(s,input={}) {
    s.events.length = 0;
    if (s.status !== 'run') return;
    const p = s.p;
    s.time += DT;
    s.clock += DT;
    s.comboTime -= DT;
    if (s.comboTime<=0) s.chain=0;
    for (const k of ['inv','damageFlash','cd','dash','boost','gun','spin','focus','contract']) p[k] = Math.max(0,p[k]-DT);
    for (const k of timedBays) p[k]=Math.max(0,p[k]-DT);
    for(let i=0;i<s.intercept.length;i++) s.intercept[i]=Math.max(0,s.intercept[i]-DT);
    const speed = Math.hypot(input.x||0,input.y||0);
    if (speed && !p.dash) { p.dx=(input.x||0)/speed; p.dy=(input.y||0)/speed; }
    if (input.dash && !p.cd) {
      p.dash=DASH;
      if(s.build.dash && s.build.blade) p.spin=1.2;
      p.inv=Math.max(p.inv,0.42);
      p.cd=dashDelay(s);
      s.dashId=(s.dashId||0)+1;
      emit(s,'dash');
    }
    const v = p.dash ? 1080 : 305*(1+.1*s.build.drive)*Math.min(1,speed);
    p.x = clamp(p.x+p.dx*v*DT,22,W-22);
    p.y = clamp(p.y+p.dy*v*DT,22,H-22);
    if (!p.boost && p.charge===100) charge(s,0);
    wave(s);
    traffic(s);
    fieldsStep(s);
    if (s.status==='lost') return;
    for (const e of s.enemies) {
      if (e.hp>0) enemyStep(s,e);
      if (s.status==='lost') return;
    }
    weapons(s);
    projectiles(s);
    if (s.status==='lost') return;
    collect(s);
    s.enemies = s.enemies.filter(e=>e.hp>0);
    if (s.sector===3 && !s.enemies.some(e=>e.kind==='boss')) {
      s.score+=p.hp*500;
      s.bullets=[]; s.shots=[]; s.enemies=[]; s.fields=[]; s.zones=[];
      if (s.mode==='short') { s.status='won'; return; }
      s.cycle++;
      s.sector=s.clock=s.next=s.group=s.incident=s.bounty=0;
      s.elite=false;
      p.hp=p.max;
      p.cd=p.dash=p.spin=0;
      checkpoint(s);
      emit(s,'cycle');
      return;
    }
    levelUp(s);
  }
  const api = { W,H,DT,WAVE,sectors,gear,links,linked,create,snapshot,restore,choose,step,droneAt,dashDelay,
    beamAngles,fanAngles,bladeAt,BAY_COUNT,bays,arsenal,reroll,canReroll,swap,routes,isRoute,bossName,echo,
    tidePoints,modifiers,modifierAt,impact,evolutions,evolved,advances,haloRadius,prismAngles,prismWidth };
  if (typeof module==='object' && module.exports) module.exports=api;
  else root.OrbitEngine=api;
})(globalThis);
