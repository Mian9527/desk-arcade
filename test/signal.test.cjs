'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dir=path.join(__dirname,'../release/public/signal');
const E=require(path.join(dir,'engine.js'));
const read=name=>fs.readFileSync(path.join(dir,name),'utf8');

test('signal · 环形延迟、翻转、定时器五档，断线与全灭不同',()=>{
  assert.equal(E.apply('1',[129],8),3);
  assert.equal(E.apply('3',[0xC01],12),14);
  assert.equal(E.apply('n',[0],8),255);
  assert.equal(E.apply('n',[],8),null);
  assert.deepEqual([...'abcef'].map(c=>E.apply(c,[4095],12)),[0x555,0xaaa,0x249,0x492,0x924]);
  for(const [group] of E.parts){
    let cur=group[0];
    for(const c of group){assert.equal(cur,c);cur=E.rotate(cur)}
    assert.equal(cur,group[0]);
  }
});
test('signal · 与、或、异或必须两路，普通元件不混线',()=>{
  assert.deepEqual([...'&|x'].map(c=>E.apply(c,[3,5],8)),[1,7,6]);
  for(const c of '&|x'){
    assert.equal(E.apply(c,[0],8),null);
    assert.equal(E.apply(c,[0,1,2],8),null);
  }
  assert.equal(E.apply('-',[12,1],8),null);
  const t=E.trace('----d-----...............',[3,8],8);
  assert.equal(t.outputs[1],null);
  assert.deepEqual(t.pins[26],[3,8]);
  assert.deepEqual(E.trace('p----....................',[5],8).outputs,[5,null,null,null,null]);
});
test('signal · 快速点灯三课，错误方向、旋转、撤销、重开与替代解',()=>{
  const s=E.stations[0],d=E.resume(s);
  assert.equal(E.address(12),'C3');
  assert.equal(E.place(s,d,12,'1'),true);
  assert.equal(E.evaluate(s,d.board).won,true);
  assert.deepEqual(E.evaluate(s,d.board).results[0].outputs,[null,null,82,null,null]);
  assert.equal(E.undo(d),true);
  assert.equal(E.undo(d),false);
  assert.equal(d.board,s.initial);
  const split=E.stations[1],d2=E.resume(split);
  E.place(split,d2,12,'q');
  assert.deepEqual(E.evaluate(split,d2.board).results[0].wrong,[1]);
  E.place(split,d2,12,E.rotate(d2.board[12]));
  assert.equal(E.evaluate(split,d2.board).won,true);
  const lake=E.stations[2],d3=E.resume(lake);
  for(const [i,c] of [[6,'2'],[7,'d'],[13,'n']])assert.ok(E.place(lake,d3,i,c));
  assert.notEqual(d3.board,lake.solution);
  assert.equal(E.evaluate(lake,d3.board).won,true);
  assert.equal(E.resume(lake).board,lake.initial);
});
test('signal · 多期仅通过第一期仍失败；全灯吻合超预算也失败',()=>{
  const s=E.stations[3];
  const tougher={...s,phases:[s.phases[0],{...s.phases[1],goal:[null,null,7,null,null]}]};
  assert.equal(E.evaluate(tougher,s.solution).failed,1);
  assert.equal(E.evaluate(tougher,s.solution).won,false);
  const d=E.resume(s,{board:s.solution});
  E.place(s,d,1,'n');
  const result=E.evaluate(s,d.board);
  assert.equal(result.failed,-1);
  assert.equal(result.won,false);
});
function verify(s){
  assert.equal(E.validBoard(s,s.solution),true);
  assert.equal(E.evaluate(s,E.resume(s).board).won,false);
  const pass=E.evaluate(s,s.solution);
  assert.equal(pass.won,true,s.title);
  assert.equal(pass.spent,s.par);
  for(const phase of s.phases)for(const goal of phase.goal)if(goal!==null)assert.ok(goal>0&&goal<(1<<s.beats)-1);
  for(const r of pass.results)assert.deepEqual(r.faults,[]);
  const d=E.resume(s);
  assert.equal(E.hint(s,d).text,s.tip);
  assert.equal(typeof E.hint(s,d).index,'number');
  for(let n=0;n<25&&!E.evaluate(s,d.board).won;n++){
    const {index,text}=E.hint(s,d);
    assert.ok(text.includes(E.address(index)));
    assert.ok(E.place(s,d,index,s.solution[index]));
  }
  assert.ok(E.evaluate(s,d.board).won);
}
test('signal · 林间 16 站与夜航 10 站独立开放，全部线路与分段提示可解',()=>{
  assert.equal(E.stations.length,26);
  assert.equal(E.chapter,16);
  assert.equal(E.unlocked([],16),true);
  const records=[];
  E.stations.forEach((s,i)=>{
    verify(s);
    assert.equal(E.unlocked(records,i),true);
    const pos=(i<E.chapter?i:i-E.chapter)%3;
    if(pos!==1)records[i]={board:s.solution};
    if(pos===1)assert.equal(E.unlocked(records,i+2),false);
  });
  assert.equal(E.unlocked(records,26),false);
});
test('signal · 三档随机频段有确定的可行解与非空目标',()=>{
  for(const seed of [0,1,73,55578,1234567890,3490184000,4294967295]){
    for(const tier of [0,1,2]){
      const s=E.randomStation(seed,tier);
      assert.deepEqual(E.randomStation(seed,tier),s);
      assert.equal(s.phases.length,tier+1);
      verify(s);
    }
  }
  for(const args of [[0,-1],[-1,0],[2.5,1],[2,3],[4294967296,0]])assert.throws(()=>E.randomStation(...args));
});
test('signal · 存档重算星数、随机续接与坏档过滤、不可覆盖固定槽',()=>{
  const s=E.stations[0],draft=E.resume(s);
  for(const i of [-1,0,10,25,5.6,Infinity])assert.equal(E.place(s,draft,i,'1'),false);
  for(const code of ['#','?',null,'11','__proto__'])assert.equal(E.place(s,draft,12,code),false);
  const r=E.randomStation(12,2);
  const state=E.resume(r,{board:r.solution,phase:2,tips:1,undo:[r.initial]});
  const raw={v:1,mute:true,records:[{board:s.solution,stars:999,blind:true},{board:s.solution}],
    drafts:[{board:s.solution,tips:-1,phase:2,undo:['?',s.initial]}],radio:{tier:2,seed:12,state,edition:2},counts:[3,-1,'7']};
  const loaded=E.restore(JSON.stringify(raw));
  assert.equal(loaded.records[0].stars,3);
  assert.equal(loaded.records[1],null);
  assert.deepEqual(loaded.counts,[3,0,0]);
  assert.equal(loaded.drafts[0].tips,0);
  assert.equal(loaded.drafts[0].phase,0);
  assert.equal(loaded.drafts[0].undo.length,1);
  assert.deepEqual(loaded.radio.state,state);
  E.undo(loaded.radio.state);
  assert.equal(loaded.radio.state.board,r.initial);
  for(const input of ['','{','null','[]','{"v":1,"radio":{"tier":9}}'])assert.equal(E.restore(input).radio,null);
});
test('signal · 静态资源、脚本顺序和隔离边界',()=>{
  const html=read('index.html');
  assert.match(html,/<title>萤火电台<\/title>/);
  assert.match(html,/href="\/"/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script>\s*<script defer src="\/solo.js"><\/script>/);
  assert.doesNotMatch(html,/\bon\w+\s*=|<script[^>]*>\s*[^<\s]|https?:/i);
  assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]),['/chat.js','/solo.js','engine.js','game.js']);
  for(const f of fs.readdirSync(dir))assert.match(f,/^[a-z]+\.(html|css|js|svg)$/);
  assert.doesNotMatch(read('game.js'),/fetch\(|WebSocket|XMLHttpRequest/);
  assert.doesNotMatch(read('cover.svg'),/<text|<script/);
  const ids=[...html.matchAll(/id="(\w+)"/g)].map(m=>m[1]);
  for(const [,id] of read('game.js').matchAll(/\$\('(\w+)'\)/g))assert.ok(ids.includes(id),id);
});

// Lightweight event harness, no browser or external dependencies.
function harness(blocked=false,initial){
  const events={},nodes={},intervals=new Map(),storage=new Map();
  if(initial)storage.set('signal.radio.v1',initial);
  let active=false;
  const elem=()=>({dataset:{},classList:{toggle(){},add(){},remove(){}},firstElementChild:{focus(){}},
    addEventListener(k,fn){this[k]=fn},focus(){},scrollIntoView(){},showModal(){this.open=true},close(){this.open=false},
    click(){this.onclick?.({target:this})}});
  const get=id=>nodes[id]??=elem();
  const tools=['probe','rotate','erase','restore'].map(name=>Object.assign(get('tool-'+name),{dataset:{tool:name}}));
  const doc={getElementById:get,querySelector:s=>s==='dialog[open]'?null:get(s),querySelectorAll:s=>s==='[data-tool]'?tools:[],addEventListener(){}};
  const win={Math:Object.assign(Object.create(Math),{random:()=>.752}),
    addEventListener:(k,f)=>events[k]=f,scrollTo(){},ArcadeSolo:{active:on=>active=on}};
  const ctx=vm.createContext(Object.assign(win,{window:win,document:doc,localStorage:{
    getItem:k=>storage.get(k),setItem:(k,v)=>{if(blocked)throw Error();storage.set(k,v)}},
    setInterval:f=>{intervals.set(1,f);return 1},clearInterval:i=>intervals.delete(i)}));
  for(const f of ['engine.js','game.js'])vm.runInContext(read(f),ctx);
  const tap=(id,dataset)=>get(id).click({target:{closest:()=>({dataset})}});
  const click=(id,dataset)=>get(id).onclick({target:{closest:()=>({dataset}),dataset}});
  return {get,events,intervals,storage,tap,click,active:()=>active};
}
test('signal · 模拟菜单到结算、暂停、继续、输入保护和局内续接',()=>{
  const {get,events,intervals,storage,tap,click,active}=harness();
  tap('main',{go:'quick'});
  assert.equal(active(),true);
  get('run').click();
  intervals.get(1)();
  assert.match(get('beat').textContent,/2 \/ 8/);
  events['arcade-pause']();
  assert.equal(intervals.size,0);
  assert.equal(active(),false);
  click('actions',{action:'0'});
  assert.equal(active(),true);
  events.keydown({key:'Enter',target:{closest:()=>true}});
  get('send').click();
  assert.match(get('prompt').textContent,/未通过/);
  click('slots',{cell:'12'});
  get('send').click();
  assert.equal(active(),false);
  assert.match(get('heading').textContent,/收到了/);
  click('actions',{action:'0'});
  assert.match(get('title').textContent,/两盏松灯/);
  get('back').click();tap('main',{go:'trail'});tap('main',{station:'0'});
  click('slots',{cell:'12'});
  get('back').click();tap('main',{station:'0'});
  assert.match(get('send').textContent,/✓/);
  get('send').click();
  assert.equal(E.restore(storage.get('signal.radio.v1')).records[0].stars,3);
  click('actions',{action:'1'});
  assert.match(get('total').textContent,/3 \/ 48/);
});
test('signal · 禁止存储时仍可选频和继续，失焦立即停播',()=>{
  const {get,events,tap,active}=harness(true);
  tap('main',{go:'random'});tap('main',{tier:'2'});
  const name=get('title').textContent;
  assert.match(get('prompt').textContent,/存储不可用/);
  get('back').click();tap('main',{go:'resume'});
  assert.equal(get('title').textContent,name);
  events.blur();
  assert.equal(active(),false);
});


function wire(h,s,stored){
  let tool=s.id===0?'1':s.id===1?'p':'-';
  const before=stored(JSON.parse(h.storage.get('signal.radio.v1'))).board;
  for(let i=0;i<25;i++){
    const c=s.solution[i];
    if(before[i]===c)continue;
    if(c==='.'){
      h.get('slots').oncontextmenu({preventDefault(){},target:{closest:()=>({dataset:{cell:i}})}});
      continue;
    }
    const group=E.parts.findIndex(([codes])=>codes.includes(c));
    if(!E.parts[group][0].includes(tool)){
      h.click('parts',{part:String(group)});
      tool=E.parts[group][0][0];
    }
    const first=E.parts[group][0].includes(before[i])?E.rotate(before[i]):tool;
    for(let cur=first;;cur=E.rotate(cur)){
      h.click('slots',{cell:String(i)});
      if(cur===c)break;
    }
  }
  const saved=JSON.parse(h.storage.get('signal.radio.v1'));
  assert.equal(stored(saved).board,s.solution,s.title);
  h.get('send').click();
  assert.equal(h.active(),false);
}
test('signal · 模拟选件、转向、发报和巡台全程，不直接设置棋盘',()=>{
  const h=harness();
  h.tap('main',{go:'trail'});
  for(const s of E.stations){
    if(s.id===E.chapter){
      assert.match(h.get('total').textContent,/48 \/ 48/);
      h.tap('main',{map:'1'});
    }
    h.tap('main',{station:String(s.id)});
    assert.equal(h.active(),true);
    if(s.phases.length>1)h.click('phases',{phase:'1'});
    wire(h,s,saved=>saved.drafts[s.id]);
    h.get('modal').cancel({preventDefault(){}});
  }
  assert.match(h.get('total').textContent,/30 \/ 30/);
  assert.equal(E.restore(h.storage.get('signal.radio.v1')).records.filter(Boolean).length,26);
});
test('signal · 测灯不改线路，点选节拍，随机重玩不重复累计',()=>{
  const h=harness(),readData=()=>JSON.parse(h.storage.get('signal.radio.v1'));
  h.tap('main',{go:'random'});h.tap('main',{tier:'2'});
  const {tier,seed}=readData().radio,s=E.randomStation(seed,tier);
  h.get('tool-probe').click();
  h.click('slots',{cell:'12'});
  assert.match(h.get('probe').innerHTML,/输出/);
  h.click('waves',{tick:'8'});
  assert.equal(h.get('beat').textContent,'9 / 12 拍');
  assert.equal(readData().radio.state.board,s.initial);
  h.get('tool-probe').click();
  wire(h,s,d=>d.radio.state);
  assert.equal(readData().counts[2],1);
  h.click('actions',{action:'1'});
  assert.equal(readData().radio.seed,seed);
  assert.equal(readData().radio.state.board,s.initial);
  wire(h,s,d=>d.radio.state);
  assert.equal(readData().counts[2],1);
});


test('signal · 捕闪、余辉按环形相邻拍计算，轮值取上、下两束',()=>{
  // Beat 8 and beat 1 are both on. Changing polarity selects falling edges.
  const signal=0b10001101;
  assert.equal(E.apply('g',[signal],8),0b10000100);
  assert.equal(E.apply('h',[signal],8),0b00010010);
  assert.equal(E.apply('j',[signal],8),0b10011111);
  assert.equal(E.apply('k',[signal],8),0b00001001);
  for(const c of 'ghjk')assert.equal(E.apply(c,[],12),null);
  assert.equal(E.apply('m',[255,0],8),85);
  assert.equal(E.apply('l',[255,0],8),170);
  assert.equal(E.apply('m',[2],8),null);
  assert.equal(E.apply('l',[2,4,9],8),null);
  const path=E.trace('d.....m---u..............',[13,null,11],8);
  assert.deepEqual(path.pins[6],[13,11]);
  assert.equal(path.outputs[1],15);
  const s=E.stations[0],d=E.resume(s);
  assert.equal(E.place(s,d,12,'g'),false);
});
test('signal · 风口在元件输出后分光前工作，同一输入可产生不同目标',()=>{
  const p=E.trace('.....'+'..---'+'-p---'+'.....'+'.....',[null,null,129],8,{11:'1'});
  assert.equal(p.raw[11],129);
  assert.equal(p.values[11],3);
  assert.deepEqual(p.outputs,[null,3,3,null,null]);
  assert.equal(E.trace('n........................',[],8,{0:'n'}).values[0],null);
  const e=E.trace('g----....................',[21],8,{0:'n'});
  assert.equal(e.values[0],234);
  assert.notEqual(e.values[0],E.apply('g',[234],8));
  for(const i of [19,20,21,23,25]){
    const s=E.stations[i],p=s.phases;
    assert.deepEqual(p[0].source,p[1].source);
    assert.notDeepEqual(p[0].goal,p[1].goal);
    const noWind={...s,phases:p.map(x=>({...x,wind:{}}))};
    assert.equal(E.evaluate(noWind,s.solution).failed,1);
  }
});
test('signal · 抢修只按最终不同格计费，预算、备件和灯谱独立验收',()=>{
  const s=E.stations[22],d=E.resume(s);
  assert.equal(d.board,s.base);
  E.place(s,d,12,'l');E.place(s,d,12,'m');
  assert.deepEqual(E.evaluate(s,d.board).changed,[12]);
  E.place(s,d,12,s.base[12]);
  assert.equal(E.evaluate(s,d.board).changed.length,0);
  E.undo(d);
  assert.equal(d.board[12],'m');
  d.board=s.solution;
  E.place(s,d,2,'-');
  const excess=E.evaluate(s,d.board);
  assert.equal(excess.failed,-1);
  assert.equal(excess.won,false);
  assert.equal(excess.spent,s.par);
  const slack={...s,limit:s.limit+1};
  assert.equal(E.grade(slack,d.board,true).stars,2);
  assert.equal(E.grade(slack,s.solution,true).stars,3);
  assert.equal(E.grade(slack,s.solution,false).stars,2);
  assert.equal(E.resume(s).board,s.base);
  assert.equal(E.evaluate(s,s.solution.replace('#','-')).won,false);
});
test('signal · 旧版未完成的随机局按原题恢复，保留盘面、撤销、星数和静音',()=>{
  const first=E.stations[0];
  const solution='........##q1b--.3-&nn-p3-';
  const old={v:1,mute:true,records:[{board:first.solution,blind:true}],counts:[4,5,6],
    radio:{tier:2,seed:73,state:{board:solution,phase:2,tips:1,undo:['........##q1b--.3-&nn-p3.']}}};
  const migrated=E.restore(JSON.stringify(old));
  const scene=E.journey(migrated.radio).station;
  assert.equal(migrated.radio.edition,1);
  assert.equal(scene.solution,solution);
  assert.equal(migrated.radio.state.board,solution);
  assert.equal(migrated.radio.state.phase,2);
  assert.equal(migrated.radio.state.undo.length,1);
  assert.deepEqual(scene.phases[0].goal,[null,null,2082,3646,3592]);
  assert.equal(migrated.records[0].stars,3);
  assert.equal(migrated.mute,true);
  assert.deepEqual(migrated.counts,[4,5,6]);
  assert.deepEqual(E.restore(JSON.stringify(migrated)).radio,migrated.radio);
  assert.equal(E.dialCode(migrated.radio),'A30-21');
  const h=harness(false,JSON.stringify(old));
  h.tap('main',{go:'random'});h.tap('main',{go:'resume'});
  assert.match(h.get('send').textContent,/✓/);
  h.get('send').click();
  assert.equal(E.restore(h.storage.get('signal.radio.v1')).counts[2],7);
});
test('signal · 题号可还原档位与玩法，拒绝畸形、越界及未定义的旧版玩法',()=>{
  for(const tier of [0,1,2])for(const style of E.styles)for(const seed of [0,1,123,4294967295]){
    const r={edition:2,tier,style,seed};
    assert.deepEqual(E.parseCode(' '+E.dialCode(r).toLowerCase()+' '),r);
  }
  for(const invalid of [1,null,'F44-9','A13-2','F10--1','F10-ZZZZZZZ','  ','F1B-D','F21-0<script>','F11-12345678'])assert.equal(E.parseCode(invalid),null);
});
test('signal · 三档共 22 种路线，有效光源、不同灯谱、旧台修复和风向变化',()=>{
  for(const tier of [0,1,2]){
    const seen=new Set(),layouts=new Set();
    for(let seed=0;seed<24;seed++){
      const s=E.randomStation(seed,tier);
      const p=s.phases[0];
      seen.add(s.family);layouts.add([p.source.filter(v=>v!==null).length,p.goal.filter(v=>v!==null).length].join('/'));
      assert.equal(E.evaluate(s,s.solution).won,true);
      assert.equal(E.evaluate(s,s.solution).results.some(r=>r.faults.length),false);
      assert.ok(s.phases.every(p=>[...p.source,...p.goal].every(v=>v===null||v>0&&v<(1<<s.beats)-1)));
    }
    assert.equal(seen.size,[6,7,9][tier]);
    assert.ok(layouts.size>=4);
    for(const seed of [1,6,1982,2948574]){
      const fix=E.randomStation(seed,tier,'fix');
      assert.ok(fix.target>=2&&fix.target<=tier+2);
      assert.ok(E.evaluate(fix,fix.base).failed>=0);
      verify(fix);
      const wind=E.randomStation(seed,tier,'wind');
      assert.deepEqual(wind.phases[0].source,wind.phases[1].source);
      assert.notDeepEqual(wind.phases[0].goal,wind.phases[1].goal);
      verify(wind);
    }
    for(const style of E.styles)verify(E.reserveStation(27,tier,style));
  }
});
test('signal · 连播继承实际替代解、两条路线均有解，往返读档重建同一任务',()=>{
  const s=E.randomStation(0,0,'relay');
  const board='..#....-3-2u.#....#......';
  assert.notEqual(s.solution,board);
  assert.equal(E.evaluate(s,board).won,true);
  const a=E.nextStation(s,board,'calm'),b=E.nextStation(s,board,'wind');
  assert.equal(a.base,board);assert.equal(b.base,board);
  assert.equal(a.limit,a.target+1);
  assert.equal(b.limit,b.target);
  assert.notDeepEqual(a.phases,b.phases);
  verify(a);verify(b);
  const c=E.nextStation(b,b.solution,'wind');
  verify(c);
  const r={edition:2,seed:0,tier:0,style:'relay',legs:[{board,route:'wind',blind:true},{board:b.solution,route:'wind',blind:false}],
    state:{board:c.solution,phase:1,tips:0,undo:[c.base]}};
  const loaded=E.restore(JSON.stringify({v:1,radio:r})).radio;
  const route=E.journey(loaded);
  assert.equal(route.points,7);
  assert.deepEqual(route.station,c);
  assert.equal(loaded.state.phase,1);
  assert.equal(loaded.state.board,c.solution);
  assert.throws(()=>E.nextStation(s,s.initial,'wind'));
  assert.throws(()=>E.nextStation(c,c.solution,'wind'));
  r.legs[0].board='?'.repeat(25);
  const broken=E.restore(JSON.stringify({v:1,radio:r,records:[{board:E.stations[0].solution}]}));
  assert.equal(broken.radio,null);
  assert.equal(broken.records[0].stars,2);
});
test('signal · 连播选路与中途回家重载，三班 13 分，重接不重复累计',()=>{
  let h=harness();
  const raw=()=>h.storage.get('signal.radio.v1'),game=()=>E.restore(raw());
  h.tap('main',{go:'random'});h.tap('main',{style:'relay'});h.tap('main',{tier:'2'});
  for(let n=0;n<3;n++){
    const current=E.journey(game().radio).station;
    if(n)assert.equal(current.route,'wind');
    wire(h,current,d=>d.radio.state);
    if(n===2)break;
    assert.match(h.get('heading').textContent,/选下一班/);
    assert.equal(game().radio.waiting,true);
    h.click('actions',{action:'2'});
    h=harness(false,raw());
    h.tap('main',{go:'random'});h.tap('main',{go:'resume'});
    assert.match(h.get('heading').textContent,/选下一班/);
    h.click('actions',{action:'1'});
    assert.equal(game().radio.legs.length,n+1);
    assert.equal(game().radio.state.board,current.solution);
    assert.equal(h.active(),true);
  }
  assert.equal(game().radio,null);
  assert.deepEqual(game().series[2],{wins:1,best:13});
  assert.match(h.get('body').innerHTML,/13 \/ 13/);
  h.click('actions',{action:'1'});
  assert.equal(game().radio.replay,true);
  for(let n=0;n<3;n++){
    wire(h,E.journey(game().radio).station,d=>d.radio.state);
    if(n<2)h.click('actions',{action:'0'});
  }
  assert.deepEqual(game().series[2],{wins:1,best:13});
});
test('signal · 题号输入、对照、抢修复原与撤销、重新接线',()=>{
  const h=harness(),live=()=>E.restore(h.storage.get('signal.radio.v1')).radio;
  h.tap('main',{go:'random'});
  h.get('code').value='无效';h.get('replay').click();
  assert.match(h.get('invalid').textContent,/题号格式/);
  h.get('code').value='F31-1B';h.get('replay').click();
  const s=E.journey(live()).station;
  assert.equal(s.style,'fix');
  h.get('compare').click();assert.equal(h.active(),false);
  h.click('actions',{action:'3'});assert.equal(live().state.phase,1);
  const index=E.changes(s.base,s.solution)[0];
  h.get('tool-erase').click();
  h.click('slots',{cell:String(index)});
  assert.equal(live().state.board[index],'.');
  h.get('tool-restore').click();h.click('slots',{cell:String(index)});
  assert.equal(live().state.board,s.base);
  h.get('undo').click();assert.equal(live().state.board[index],'.');
  h.get('reset').click();h.click('actions',{action:'0'});
  assert.equal(live().state.board,s.base);
  assert.equal(live().state.undo.length,0);
});

test('signal · 留样可跨会话，对照后取回可撤销，不覆盖提示与当前期次',()=>{
  let h=harness();
  const raw=()=>h.storage.get('signal.radio.v1'),live=()=>E.restore(raw()).radio;
  h.tap('main',{go:'random'});h.tap('main',{style:'fix'});h.tap('main',{tier:'1'});
  h.get('compare').click();h.click('actions',{action:'1'});
  const base=live().state.board;
  assert.equal(live().state.snapshot,base);
  h.get('hint').click();
  h.get('tool-erase').click();
  h.click('slots',{cell:String(base.search(/[^.#]/))});
  h.click('phases',{phase:'1'});
  const modified=live().state.board;
  assert.notEqual(modified,base);
  h=harness(false,raw());
  h.tap('main',{go:'random'});h.tap('main',{go:'resume'});
  h.get('compare').click();
  assert.match(h.get('body').innerHTML,/紫色为留样/);
  h.click('actions',{action:'2'});
  assert.equal(live().state.board,base);
  assert.equal(live().state.tips,1);
  assert.equal(live().state.phase,1);
  h.get('undo').click();assert.equal(live().state.board,modified);
  h.get('reset').click();h.click('actions',{action:'0'});
  assert.equal(live().state.snapshot,undefined);
  const s=E.stations[25],d=E.resume(s,{board:s.solution,snapshot:'n'.repeat(25)});
  assert.equal(d.snapshot,undefined);
  assert.equal(E.recall(s,d),false);
});
test('signal · 最近题号限六条，同分按电量再按备件保留最佳，损坏记录隔离',()=>{
  const data=E.restore(null),spec={edition:2,tier:2,style:'relay',seed:427};
  for(let i=0;i<7;i++)E.archive(data,{...spec,seed:i},7,12,4);
  assert.equal(data.recent.length,6);
  assert.equal(data.recent.at(-1).code,'F33-1');
  assert.equal(E.archive(data,spec,12,36,5).improved,false);
  assert.ok(E.archive(data,spec,13,40,7).improved);
  assert.ok(E.archive(data,spec,13,35,9).improved);
  assert.ok(E.archive(data,spec,13,35,5).improved);
  assert.equal(E.archive(data,spec,13,35,8).improved,false);
  assert.equal(data.recent.filter(x=>x.code===E.dialCode(spec)).length,1);
  const expected=data.recent[0];
  data.recent.unshift({code:'<img>',score:3,spent:3,changed:3},{...expected,score:99},null);
  assert.deepEqual(E.restore(JSON.stringify(data)).recent[0],expected);
});
test('signal · 随机题号列表重玩可还原相同题目和原有最佳成绩',()=>{
  const h=harness(),read=()=>E.restore(h.storage.get('signal.radio.v1'));
  h.tap('main',{go:'random'});h.tap('main',{style:'wind'});h.tap('main',{tier:'0'});
  const s=E.journey(read().radio).station;
  wire(h,s,d=>d.radio.state);
  h.click('actions',{action:'2'});
  const code=read().recent[0].code;
  assert.ok(h.get('recent').innerHTML.includes(code));
  h.tap('main',{code});
  assert.deepEqual(E.journey(read().radio).station,s);
  h.get('hint').click();
  wire(h,s,d=>d.radio.state);
  assert.equal(read().recent[0].score,3);
  assert.equal(read().counts[0],1);
});

test('signal · 先完成区域末站会优先推荐同篇可玩站，两个篇章互不挡路',()=>{
  const records=[];
  records[2]={};
  assert.equal(E.following(records,2).id,0);
  records[0]={};
  assert.equal(E.following(records,2).id,3);
  records[18]={};
  assert.equal(E.following(records,18).id,16);
  const finished=E.stations.map(()=>({}));
  assert.equal(E.following(finished,25),undefined);
  finished[11]=null;
  assert.equal(E.following(finished,25).id,11);
});
test('signal · 夜航第一站只需四格，直接进入并使用捕闪起亮与熄灭',()=>{
  const h=harness();
  h.tap('main',{go:'trail'});h.tap('main',{map:'1'});
  assert.match(h.get('routes').innerHTML,/17 草尖初醒/);
  h.tap('main',{station:'16'});
  h.click('parts',{part:'9'});
  h.click('slots',{cell:'7'});
  h.click('slots',{cell:'12'});h.click('slots',{cell:'12'});
  h.click('parts',{part:'0'});h.click('slots',{cell:'8'});h.click('slots',{cell:'13'});
  h.get('send').click();
  assert.equal(E.restore(h.storage.get('signal.radio.v1')).records[16].stars,3);
});
test('signal · 常用入口和新模式按钮都有页面目标，视口约束和共享脚本未丢失',()=>{
  const html=read('index.html'),script=read('game.js'),css=read('style.css');
  for(const name of E.styles)assert.ok(html.includes('data-style="'+name+'"'));
  const ids=[...html.matchAll(/id="(\w+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  assert.ok(html.includes('width=device-width'));
  assert.ok(!/\sstyle=|<style|onclick|onload/i.test(html));
  assert.equal(css.split('{').length,css.split('}').length);
  for(const [,path] of css.matchAll(/url\(([^)]+)\)/g))assert.equal(path,'/art/signal-cover.webp');
  assert.match(script,/arcade-pause/);
  assert.match(script,/visibilitychange/);
  assert.match(script,/ArcadeSolo/);
});
