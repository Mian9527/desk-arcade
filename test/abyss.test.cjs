'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const E = require('../release/public/abyss/engine.js');

const game = (mode='short') => E.start(mode,E.blank(),42);
function act(g,action,i) {
  const r = E.act(g,action,i);
  assert.ok(r.ok,action+' '+i+': '+r.text);
  return r;
}
function finishFirst(g) {
  act(g,'move',11);
  act(g,'move',38);
  assert.equal(g.found,2);
  act(g,'move',E.PORT);
}

test('独立入口、脚本顺序、图标和封面', () => {
  const read = name => readFileSync(path.join(__dirname,'../release/public/abyss',name),'utf8');
  const html = read('index.html'), app = read('app.js'), icons = read('icons.svg');
  assert.match(html,/<title>深海寻宝<\/title>/);
  assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]),['/chat.js','/solo.js','voyage.js','engine.js','app.js']);
  assert.ok(html.includes('href="/"'));
  assert.ok(!/<script[^>]*>\s*[^<\s]|\son\w+=/i.test(html));
  assert.match(read('cover.svg'),/viewBox="0 0 1440 1080"/);
  assert.doesNotMatch(read('cover.svg'),/<text/);
  assert.match(read('charts.svg'),/viewBox="0 0 960 300"/);
  const markup = html+app;
  for (const [,id] of app.matchAll(/\$\('([a-zA-Z]+)'\)/g)) assert.ok(markup.includes('id="'+id+'"'),id);
  for (const [,id] of html.matchAll(/icons.svg#(\w+)/g)) assert.ok(icons.includes('id="'+id+'"'),id);
  E.relics.forEach((_,n)=>assert.ok(icons.includes('id="r'+n+'"')));
  for (const id of [...Object.keys(E.voyage.seas),...Object.values(E.voyage.missions).map(m=>m.icon)]) {
    assert.ok(icons.includes('id="'+id+'"'),id);
  }
  const css=read('abyss.css');
  for (const kind of Object.keys(E.voyage.missions).slice(1)) assert.ok(css.includes('[data-art="'+kind+'"]'),kind);
});

test('海图可重现，母港周边安全，所有宝物可达', () => {
  for (const seed of [0,1,42,87,4294967295]) {
    const g = E.start('deep',E.blank(),seed);
    assert.deepEqual(g,E.start('deep',E.blank(),seed));
    assert.equal(E.neighbors(0).length,3);
    assert.equal(E.neighbors(E.PORT).length,8);
    assert.ok(E.neighbors(E.PORT).every(i=>g.map[i].open && g.map[i].type==='sea'));
    assert.equal(g.map.filter(c=>c.type==='reef').length,11);
    assert.equal(g.map.filter(c=>c.type==='air' && c.open).length,2);
    assert.equal(new Set(g.map.filter(c=>c.type==='gold').map(c=>c.id)).size,5);
    for (const c of g.map) c.open = true;
    for (const i of E.cells) assert.equal(Boolean(E.route(g,i)),g.map[i].type !== 'reef');
  }
});

test('标记不修改声呐，禁止驶入标礁，探测仅揭开且动态扣除', () => {
  const g = game();
  const before = E.clue(g,21);
  assert.equal(before.gold,1);
  act(g,'mark',11);
  assert.equal(E.route(g,11),null);
  assert.equal(E.act(g,'move',11).ok,false);
  assert.deepEqual(E.clue(g,21),before);
  act(g,'mark',11);
  assert.deepEqual(E.route(g,11),[21,11]);
  act(g,'mark',11);
  assert.equal(g.map[11].mark,0);
  act(g,'scan',11);
  assert.equal(g.found,0);
  assert.equal(E.clue(g,21).gold,0);
  assert.equal(g.scans,2);
  assert.equal(g.oxygen,32);
  assert.equal(E.act(g,'scan',11).ok,false);
  assert.equal(E.clue(g,23).reef,1);
  act(g,'scan',14);
  assert.equal(E.clue(g,23).reef,0);
  assert.equal(E.route(g,14),null);
  act(g,'scan',62);
  assert.equal(E.act(g,'scan',1).ok,false);
  assert.equal(E.route(g,62),null);
});

test('推理提示中的确定结论与实际海图一致', () => {
  for (const seed of [5,21,61]) {
    const g = E.start('short',E.blank(),seed);
    for (let n=0;n<7;n++) {
      const {text,i} = E.hint(g);
      assert.ok(Number.isInteger(i));
      if (text.includes('无礁')) assert.notEqual(g.map[i].type,'reef');
      if (text.includes('确定有宝藏')) assert.equal(g.map[i].type,'gold');
      act(g,'move',i);
    }
  }
});

test('短局带两件回港，货物只能打捞与结算一次，重开清空航程', () => {
  const p = E.blank(), g = game();
  act(g,'move',11);
  const first = g.value;
  assert.equal(E.act(g,'dock').ok,false);
  act(g,'move',E.PORT);
  act(g,'move',11);
  assert.equal(g.value,first);
  act(g,'move',38);
  act(g,'move',E.PORT);
  assert.equal(E.act(g,'dive',0).ok,false);
  assert.equal(E.settle(g,p),false);
  act(g,'dock');
  assert.equal(g.status,'won');
  const result = E.settle(g,p);
  assert.equal(result.gain,g.value+30);
  assert.equal(result.fresh.length,2);
  assert.equal(p.coins,p.best[0]);
  assert.equal(p.wins,1);
  assert.equal(E.settle(g,p),false);
  assert.equal(E.act(g,'move',21).ok,false);
  const next = E.start('short',p,43);
  assert.equal(next.haul.length,0);
  assert.equal(next.oxygen,32);
  assert.equal(next.pos,E.PORT);
  assert.notDeepEqual(next.map,g.map);
  assert.equal(p.book.filter(Boolean).length,2);
});

test('提前靠港能保存打捞品，无达标奖金和纪录', () => {
  const g = game(), p = E.blank();
  act(g,'move',38);
  act(g,'move',E.PORT);
  act(g,'dock');
  assert.equal(g.status,'early');
  assert.equal(E.settle(g,p).gain,g.value);
  assert.equal(p.wins,0);
  assert.equal(p.best[0],0);
  assert.equal(p.book[g.haul[0]],1);
});

test('触礁停在前一格，耐久和氧气扣除；救援只给四分之一', () => {
  const g = game(), p = E.blank();
  act(g,'move',11);
  act(g,'move',E.PORT);
  g.hull = 1;
  const before = g.oxygen;
  const route = E.route(g,14);
  act(g,'move',14);
  assert.equal(g.status,'lost');
  assert.equal(g.oxygen,before-6);
  assert.equal(g.pos,route.at(-2));
  assert.ok(g.map[14].open);
  assert.equal(E.settle(g,p).gain,Math.floor(g.value/4));
  assert.equal(p.book.filter(Boolean).length,0);
});

test('最后一口氧气能靠港和补氧，港外耗尽失败，气泡泉不可重复', () => {
  const g = game();
  g.oxygen = 2;
  act(g,'move',21);
  act(g,'move',E.PORT);
  assert.equal(g.oxygen,0);
  assert.equal(g.status,'playing');
  act(g,'dock');
  const out = game();
  out.oxygen = 1;
  assert.equal(E.act(out,'move',11).ok,false);
  act(out,'move',21);
  assert.equal(out.status,'lost');
  const spring = game();
  act(spring,'move',38);
  act(spring,'move',37);
  spring.oxygen = 1;
  act(spring,'move',36);
  assert.equal(spring.oxygen,6);
  act(spring,'move',37);
  act(spring,'move',36);
  assert.equal(spring.oxygen,4);
});

test('深潜按门槛解锁，补给复原，存档可续且丢失时风险覆盖全程', () => {
  for (const kit of [0,1,2]) {
    const g = game('deep');
    assert.equal(E.act(g,'dive',kit).ok,false);
    finishFirst(g);
    const value = g.value;
    g.hull = 2;
    act(g,'dive',kit);
    assert.equal(g.layer,2);
    assert.equal(g.haul.length,2);
    assert.equal(g.value,value);
    assert.equal(g.found,0);
    assert.equal(g.hull,kit===1?3:2);
    assert.equal(g.oxygen,kit===0?40:32);
    assert.equal(g.scans,kit===1?4:3);
    const copy = JSON.parse(JSON.stringify(g));
    assert.ok(E.validRun(copy));
    assert.deepEqual(E.hint(copy),E.hint(g));
    copy.oxygen = 1;
    act(copy,'move',21);
    assert.equal(E.settle(copy,E.blank()).gain,Math.floor(value/4));
    act(g,'dock');
    assert.equal(g.status,'won');
    assert.equal(E.settle(g,E.blank()).gain,value+30);
  }
});

test('改装扣款和上限，新航程生效，损坏存档拒绝加载', () => {
  const p = E.blank();
  assert.equal(E.buy(p,0),false);
  p.coins = 3000;
  const g = E.start('short',p);
  for (let i=0; i<3; i++) {
    for (const cost of E.gear[i][2]) {
      const before = p.coins;
      assert.equal(E.buy(p,i),true);
      assert.equal(p.coins,before-cost);
    }
    assert.equal(E.buy(p,i),false);
  }
  assert.deepEqual(g.levels,[0,0,0]);
  const next = E.start('short',p);
  assert.deepEqual([next.oxygen,next.scans,next.hull],[44,5,5]);
  assert.equal(E.validProfile({...p,coins:-1}),false);
  assert.equal(E.validRun({...g,map:[]}),false);
  assert.equal(E.validRun({...g,hull:10}),false);
  assert.equal(E.validRun({...g,oxygen:-1}),false);
  assert.ok(E.validRun(next));
});

const V = E.voyage;
// Reproducible input-only record. Negative numbers are probes; in the
// survey they also stand for the reef flag placed just before the probe.
const logs = [
  ['glow',  [11,38,31]],
  ['signal',[49,47,55,31]],
  ['rescue',[20,19,18,31,24,25,26,31,50,31]],
  ['bays',  [12,24,31]],
  ['temple',[20,9,15,7,17,38,37,45,31]],
  ['beacon',[29,28,27,15,16,17,31]],
  ['whale', [29,28,38,46,54,19,9,31]],
  ['survey',[-12,-20,-43,33,31]],
  ['signal',[49,58,31]],
  ['eye',   [-15,14,15,25,34,29,31]],
  ['bays',  [11,10,25,31]]
];
function replay(g,moves) {
  for (const j of moves) {
    if (j<0 && g.dive.kind==='survey') act(g,'mark',-j);
    act(g,j<0?'scan':'move',Math.abs(j));
    assert.ok(E.validRun(g),'invalid at layer '+g.layer+' after '+j);
  }
}
function descend(g,n) {
  const option = n%2, plan = V.plans(g)[option];
  const r = E.act(g,'dive',n%3,option);
  assert.ok(r.ok,r.text);
  assert.equal(g.dive.kind,plan.kind);
  assert.equal(g.dive.sea,plan.sea);
}
const checkpoints = [];
function atLayer(layer) {
  if (!checkpoints[0]) checkpoints.push(game('deep'));
  while (checkpoints.length<layer) {
    const n = checkpoints.length-1, g = structuredClone(checkpoints[n]);
    replay(g,logs[n][1]);
    descend(g,n);
    checkpoints.push(g);
  }
  return structuredClone(checkpoints[layer-1]);
}

test('十一层实航：只用航行、标记、探测完成所有任务，中途读档、跨两处遗迹后结算', () => {
  const p = E.blank();
  let g = game('deep');
  const seas = new Set(), missions = new Set();
  for (const [n,[kind,moves]] of logs.entries()) {
    assert.equal(g.dive.kind,kind);
    assert.ok(!V.progress(g).ready);
    assert.equal(E.act(g,'dive',1).ok,false);
    seas.add(g.dive.sea); missions.add(kind);
    assert.equal(g.map.filter(c=>c.type==='reef').length,Math.min(18,11+n));
    const middle = Math.floor(moves.length/2);
    replay(g,moves.slice(0,middle));
    const before = V.progress(g);
    g = JSON.parse(JSON.stringify(g));
    assert.ok(E.validRun(g));
    assert.deepEqual(V.progress(g),before);
    replay(g,moves.slice(middle));
    assert.equal(g.pos,E.PORT);
    assert.ok(V.progress(g).ready);
    if (n<logs.length-1) descend(g,n);
  }
  assert.equal(seas.size,4);
  assert.equal(missions.size,9);
  assert.deepEqual(E.payout(g),{gain:3203,cleared:11,bonus:735+3*V.starValue});
  act(g,'dock');
  assert.equal(E.settle(g,p).gain,3203);
  assert.deepEqual(p.medals,['temple','beacon','survey']);
  assert.equal(p.depth,11);
  assert.equal(p.best[1],3203);
  assert.equal(p.book.reduce((a,b)=>a+b,0),18);
  assert.equal(E.settle(g,p),false);
});

test('航线预报不改变随机序列，常规任务整轮不重复，跨轮避开最近三层', () => {
  for (let layer=1; layer<=11; layer++) {
    const g = atLayer(layer);
    const snapshot = structuredClone(g);
    const plans = V.plans(g);
    assert.deepEqual(plans,V.plans(JSON.parse(JSON.stringify(g))));
    assert.deepEqual(g,snapshot);
    assert.equal(plans.length,2);
    assert.notEqual(plans[0].sea,plans[1].sea);
    for (const p of plans) {
      assert.ok(!g.dive.recent.includes(p.kind));
      assert.notEqual(p.sea,g.dive.sea);
      assert.equal(!!V.missions[p.kind].ruin,(layer+1)%5===0);
      assert.equal(p.bag.includes(p.kind),false);
    }
    if ((layer+1)%5!==0 && g.dive.bag.length!==1) assert.notEqual(plans[0].kind,plans[1].kind);
  }
  const g = atLayer(1);
  finishFirst(g);
  const before = structuredClone(g);
  assert.equal(E.act(g,'dive',0,2).ok,false);
  assert.deepEqual(g,before);
  const other = structuredClone(g);
  act(g,'dive',0);
  assert.ok(E.act(other,'dive',0,1).ok);
  assert.notEqual(g.dive.kind,other.dive.kind);
  assert.equal(new Set(logs.slice(1,8).map(([id])=>id)).size,7);
});

test('旧版存档保留当前海图和三件目标，达标后转入新航线', () => {
  const g = game('deep');
  delete g.dive;
  g.layer=4; g.quota=3;
  assert.ok(E.validRun(g));
  finishFirst(g);
  assert.equal(V.progress(g).ready,false);
  assert.equal(E.act(g,'dive',0).ok,false);
  replay(g,[24,25,31]);
  assert.equal(E.payout(g).cleared,4);
  const oldValue = g.value;
  act(g,'dive',1);
  assert.ok(E.validRun(g));
  assert.equal(g.dive.kind,'temple');
  assert.equal(g.dive.bank,0);
  assert.equal(g.value,oldValue);
  assert.equal(g.haul.length,3);
  assert.equal(E.payout(g).cleared,4);
});

test('流萤和灯塔仅照亮邻区，不代替打捞。短局不触发深潜机制', () => {
  const quick = game(), g = game('deep');
  act(g,'mark',2);
  act(g,'move',11);
  act(quick,'move',11);
  assert.ok(E.neighbors(11).every(i=>g.map[i].open && !g.map[i].mark));
  assert.ok(!quick.map[2].open);
  assert.equal(quick.dive,undefined);
  assert.deepEqual(V.plans(quick),[]);
  const b = atLayer(6);
  replay(b,[29,28,27,31]);
  assert.deepEqual(b.dive.done,[27]);
  assert.ok(E.neighbors(27).every(i=>b.map[i].open));
  replay(b,[12,31]);
  assert.ok(b.found>=b.quota);
  assert.equal(E.act(b,'dive',0).ok,false);
  replay(b,[27,31]);
  assert.deepEqual(b.dive.done,[27]);
});

test('两湾各一件，重复往西不解锁，探测只奖励一次', () => {
  const g = atLayer(4), scans = g.scans;
  replay(g,[12,48,57,31]);
  assert.equal(g.found,2);
  assert.equal(g.scans,scans+1);
  assert.equal(V.progress(g).ready,false);
  assert.equal(E.act(g,'dive',0).ok,false);
  replay(g,[24,31]);
  assert.equal(g.scans,scans+2);
  assert.ok(V.progress(g).ready);
});

test('救援只载一舱，最后一口氧气到港也能获得补给，两次送回修复艇壳', () => {
  const g = atLayer(3);
  g.hull=1;
  replay(g,[20,19,18]);
  assert.equal(g.dive.carrying,true);
  assert.equal(E.hint(g).i,E.PORT);
  replay(g,[27,36,45,54]);
  assert.deepEqual(g.dive.done,[18]);
  const back = E.route(g,E.PORT);
  g.oxygen = E.oxygenCost(g,back);
  const snapshot = structuredClone(g);
  assert.equal(E.forecast(g,back),11); // Pass spring B2 and return a pod.
  assert.deepEqual(g,snapshot);
  act(g,'move',E.PORT);
  assert.equal(g.oxygen,11);
  assert.equal(g.dive.carrying,false);
  replay(g,[24,25,26]);
  assert.equal(V.progress(g).ready,false);
  g.oxygen=E.oxygenCost(g,E.route(g,E.PORT));
  act(g,'move',E.PORT);
  assert.equal(g.oxygen,5);
  assert.equal(g.hull,2);
  assert.ok(V.progress(g).ready);
  assert.equal(g.dive.done.length,2);
  assert.equal(V.medal(g).met,false);
  g.oxygen=20;
  replay(g,[54,31]);
  assert.equal(g.hull,2);
  assert.equal(g.dive.done.length,3);
  assert.ok(V.medal(g).met);
});

test('定位谜匣使用测距交集，探测锁定仍需驶入，打捞普通宝藏不能跳关', () => {
  const g = atLayer(2);
  assert.equal(V.candidates(g).length,7);
  replay(g,[49,47]);
  assert.deepEqual(V.candidates(g),[45,55]);
  act(g,'scan',55);
  assert.deepEqual(V.candidates(g),[55]);
  assert.equal(E.hint(g).i,55);
  replay(g,[24,31]);
  assert.ok(g.found>=g.quota);
  assert.equal(E.act(g,'dive',2).ok,false);
  replay(g,[55,31]);
  assert.deepEqual(V.candidates(g),[]);
  assert.ok(V.progress(g).ready);
});

test('白鲸按航行指令换位，等待也能留影，标记、探测和失败指令不换位', () => {
  const g = atLayer(7);
  act(g,'mark',28);
  act(g,'scan',28);
  assert.equal(E.act(g,'move',54).ok,false);
  assert.equal(g.dive.turn,0);
  replay(g,[29,28,19,9]);
  assert.equal(g.dive.turn,0);
  const air = g.oxygen;
  replay(g,[9,9,9]);
  assert.equal(g.oxygen,air-3);
  assert.deepEqual(g.dive.done,[9]);
  for (let i=0;i<4;i++) {
    act(g,'move',9);
    assert.notEqual(g.dive.turn,2);
  }
  assert.deepEqual(g.dive.done,[9]);
});

test('暗礁测绘：先标后探测返还次数，回响仅揭开，补测去重，应急耗氧有下限', () => {
  const g = atLayer(8);
  const scans = g.scans;
  replay(g,[-12]);
  assert.equal(g.scans,scans);
  assert.equal(E.act(g,'scan',12).ok,false);
  act(g,'scan',5);
  assert.equal(g.scans,scans-1);
  assert.ok(g.map[4].open && !g.map[4].sampled);
  assert.ok(g.map[6].open && !g.map[6].sampled);
  assert.ok(g.map[5].sampled);
  g.scans = 0; g.oxygen = 2;
  assert.ok(V.emergency(g));
  assert.equal(E.act(g,'scan',6).ok,false);
  assert.equal(g.oxygen,2);
  g.oxygen=9;
  act(g,'scan',6);
  assert.equal(g.oxygen,7);
  assert.ok(g.map[6].sampled);
  assert.ok(!V.emergency(g));
  assert.equal(V.progress(g).ready,false);
  replay(g,[33,31]);
  assert.ok(V.progress(g).ready);
});

test('遗迹古钟需按序激活，奖金与护盾只发一次，触礁仍消耗基础用氧', () => {
  const g = atLayer(5);
  replay(g,[15,7,17,31]);
  assert.equal(g.dive.done.length,0);
  assert.equal(E.act(g,'dive',1).ok,false);
  replay(g,[20,9]);
  const before = g.oxygen;
  replay(g,[10,9]);
  assert.ok(g.oxygen<before);
  assert.deepEqual(g.dive.done,[9]);
  replay(g,[17,38,37,45,31]);
  const reward = E.payout(g);
  act(g,'dive',0);
  assert.equal(g.dive.shield,true);
  assert.deepEqual(E.payout(g),reward);
  const path = E.route(g,20), air=g.oxygen, hull=g.hull;
  assert.equal(act(g,'move',20).sound,'shield');
  assert.equal(g.dive.shield,false);
  assert.equal(g.hull,hull);
  assert.equal(g.oxygen,air-path.length);
  act(g,'move',49);
  assert.equal(g.hull,hull-1);
});

test('双眼石允许反向打捞，提前收起第二枚不会抹去第一枚的测距历史', () => {
  const g = atLayer(10);
  replay(g,[21,29]);
  assert.equal(g.dive.echoes.length,3);
  assert.ok(V.candidates(g).includes(34));
  assert.equal(V.progress(g).ready,false);
  replay(g,[-15,14,15,25,34,31]);
  assert.deepEqual(g.dive.echoes,[]);
  assert.ok(V.progress(g).ready);
  assert.equal(g.scans,4);
});

test('折光改为十字两格，移动仍可斜行，回响探测不会越过左右边界', () => {
  const g=atLayer(3);
  assert.deepEqual(V.sonar(g,31),[13,22,29,30,32,33,40,49]);
  assert.deepEqual(V.sonar(g,0),[1,2,9,18]);
  assert.deepEqual(E.clue(g,31),{hidden:[13,29,33,49],reef:4,gold:0});
  assert.deepEqual(E.route(g,21),[21]);
  const pulse=atLayer(2);
  act(pulse,'scan',9);
  assert.ok([0,9,10,18].every(i=>pulse.map[i].open));
  assert.ok([1,8,17,19].every(i=>!pulse.map[i].open));
  assert.equal(pulse.found,0);
});

test('热泉航线能多走一格省氧，预报与实耗一致，预览不泄露未知地形', () => {
  const g=atLayer(5);
  const path=E.route(g,15);
  const snapshot=structuredClone(g);
  const preview=E.passage(g,path);
  assert.deepEqual(g,snapshot);
  assert.equal(E.oxygenCost(g,path),3);
  const fake=structuredClone(g);
  fake.map[15].type='reef';
  assert.deepEqual(E.passage(fake,path),preview);
  act(g,'move',15);
  assert.equal(g.oxygen,preview.left);
  act(g,'move',E.PORT);
  assert.equal(g.oxygen,preview.remaining);

  for (const c of g.map) c.open=true;
  g.pos=3;
  const direct=E.route({...g,dive:undefined},27);
  const detour=E.route(g,27);
  assert.equal(direct.length,3);
  assert.equal(E.oxygenCost(g,direct),6);
  assert.equal(detour.length,4);
  assert.equal(E.oxygenCost(g,detour),5);
  const air=g.oxygen;
  act(g,'move',27);
  assert.equal(g.oxygen,air-5);
});

test('低氧不会卡死在热泉包围中，未揭开的普通格仍算可选出口', () => {
  const g=atLayer(5);
  g.dive.hot=E.neighbors(21).slice();
  g.oxygen=2;
  const other=structuredClone(g);
  other.dive.hot=other.dive.hot.filter(i=>i!==13);
  act(g,'move',21);
  assert.equal(g.status,'lost');
  assert.equal(g.oxygen,1);
  act(other,'move',21);
  assert.equal(other.status,'playing');
  assert.ok(!other.map[13].open && other.map[13].type==='reef');
  act(other,'scan',13);
  assert.equal(other.status,'lost');
});

test('附加挑战在离层时判定，失事不发勋章，安全返航永久记录且不重复', () => {
  const g=atLayer(6);
  replay(g,logs[5][1]);
  assert.ok(V.medal(g).met);
  const safe=structuredClone(g);
  g.oxygen=11;
  assert.ok(!V.medal(g).met);
  const paid=E.payout(g);
  assert.equal(E.payout(safe).gain,paid.gain+V.starValue);
  act(g,'dive',0);
  assert.equal(g.oxygen,40);
  assert.deepEqual(g.dive.earned,['temple']);
  assert.deepEqual(E.payout(g),paid);
  g.oxygen=1;
  act(g,'move',21);
  const p=E.blank();
  assert.deepEqual(E.settle(g,p).medals,[]);
  assert.deepEqual(p.medals,[]);
  const second=structuredClone(safe);
  for (const copy of [safe,second]) {
    act(copy,'dock');
    E.settle(copy,p);
    assert.deepEqual(p.medals,['temple','beacon']);
  }
});

test('勋章目标可主动追求，误触或探测会按对应条件失去本层资格', () => {
  const glow=atLayer(1);
  replay(glow,[11,38,24,25,31]);
  assert.ok(V.medal(glow).met);
  const signal=atLayer(2);
  replay(signal,[47,55,49,31]);
  assert.ok(V.medal(signal).met);
  const bay=atLayer(4);
  replay(bay,[12,48,57,24,15,5,31]);
  assert.ok(V.medal(bay).met);
  const bell=atLayer(5);
  replay(bell,[13]);
  assert.ok(V.medal(bell).locked);
  const eye=atLayer(10);
  replay(eye,[14,15,25,34,29,31]);
  assert.ok(V.medal(eye).met);
  const scanned=atLayer(10);
  act(scanned,'scan',14);
  assert.ok(V.medal(scanned).locked);
});

test('任意未知坐标、重复站点、损坏的测距与无效轮换信息都不能读入', () => {
  const g=atLayer(2);
  for (const change of [{kind:'other'},{sea:'other'},{hot:[63]},{echoes:[[31,1]]},
    {signals:[60]},{bag:['signal']},{turn:4},{earned:['bad']}]) {
    assert.equal(E.validRun({...g,dive:{...g.dive,...change}}),false);
  }
  const temple=atLayer(5);
  temple.dive.sites[0]=temple.dive.sites[1];
  assert.equal(E.validRun(temple),false);
  const oldProfile=E.blank();
  delete oldProfile.medals;
  assert.ok(E.validProfile(oldProfile));
  oldProfile.medals=['invalid'];
  assert.ok(!E.validProfile(oldProfile));
});

test('测距提示不读取隐藏目标，用全部等距候选验证提示上限', () => {
  for (const layer of [2,9,10]) {
    const original=atLayer(layer), possible=V.candidates(original);
    const best=V.sounding(original,possible,E.routes(original));
    const hint=E.hint(original);
    assert.equal(hint.i,best.i);
    assert.ok(best.worst<possible.length);
    assert.ok(original.map[best.i].open);
    for (const candidate of possible) {
      const g=structuredClone(original);
      // Exchange the signal treasure and another equally plausible hidden
      // tile. The suggested measurement must not distinguish these worlds.
      const old=g.dive.signals[0];
      [g.map[old],g.map[candidate]]=[g.map[candidate],g.map[old]];
      g.dive.signals[0]=candidate;
      assert.deepEqual(E.hint(g),hint);
      act(g,'move',best.i);
      const next=V.candidates(g);
      assert.ok(next.includes(candidate));
      assert.ok(next.length<=best.worst);
    }
  }
});

test('镜潮与断层：另一条航线续至第十五层，跨过三处遗迹', () => {
  const g=atLayer(10);
  replay(g,logs[9][1]);
  // Complete the first ten layers, then take a different route at the fork.
  const after = [
    ['beacon','mirror',0,[-10,20,10,0,25,17,31]],
    ['rescue','fault',1,[42,43,44,31,20,11,10,9,0,31]],
    ['bays','pulse',0,[11,10,14,7,31]],
    ['survey','mirror',0,[-2,-3,-5,14,31]],
    ['temple','fault',1,[14,15,16,17,20,19,18,42,43,44,53,31]]
  ];
  for (const [kind,sea,branch,moves] of after) {
    assert.ok(E.act(g,'dive',(g.layer-1)%3,branch).ok);
    assert.equal(g.dive.kind,kind);
    assert.equal(g.dive.sea,sea);
    if (sea==='mirror') {
      const i=-moves[0], mirror=2*E.PORT-i;
      const copy=structuredClone(g);
      act(copy,'mark',mirror);
      act(copy,'scan',i);
      assert.equal(copy.scans,g.scans-1);
      assert.ok(copy.map[mirror].open);
      assert.equal(copy.map[mirror].mark,0);
      assert.equal(copy.found,0);
      assert.equal(copy.map.filter(c=>c.sampled).length,Number(kind==='survey'));
    }
    if (sea==='fault') {
      assert.equal(g.capacity,44);
      assert.equal(E.route(g,21).length,2);
      assert.equal(V.sonar(g,E.PORT).length,8);
      assert.equal(V.lanes(g,E.PORT).length,4);
      const full=structuredClone(g);
      for (const t of full.map) t.open=true;
      const paths=E.routes(full);
      for (const i of E.cells) {
        if (full.map[i].type==='reef') continue;
        assert.ok(paths[i] && paths[i].length<=7);
        let from=E.PORT;
        for (const j of paths[i]) {
          assert.ok([1,9].includes(Math.abs(j-from)));
          from=j;
        }
      }
    }
    replay(g,moves);
    assert.equal(g.pos,E.PORT);
    assert.ok(V.progress(g).ready);
  }
  assert.deepEqual(E.payout(g),{cleared:15,gain:4690,bonus:1340});
  const onward=JSON.parse(JSON.stringify(g));
  act(onward,'dive',1);
  assert.ok(E.validRun(onward));
  assert.equal(onward.layer,16);
  assert.equal(onward.dive.shield,true);
  act(g,'dock');
  const p=E.blank(), settlement=E.settle(g,p);
  assert.equal(settlement.medals.length,6);
  assert.equal(p.medals.length,3);
  assert.equal(p.depth,15);
});
