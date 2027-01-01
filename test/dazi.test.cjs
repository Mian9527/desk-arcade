'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const E=require('../release/public/dazi/rules.js');
const {lu,cn,nei,yu}=E.presets;
const g=E.group;
const run=(...a)=>g('吃',a);
const set=(kind,x)=>g(kind,Array(kind==='坎'||kind==='碰'?3:4).fill(x));
function player(hand,gs=[]){return {c:E.counts(hand),gs,passed:[],noHu:[]}}
function checkState(s){
  const all=[...s.deck,...s.river.map(f=>f.x)];
  if(s.face)all.push(s.face.x);
  for(const p of s.ps){
    all.push(...E.cards(p.c),...p.gs.flatMap(g=>g.a));
    assert.ok(p.c.every(n=>n>=0&&n<=2));
    for(const g of p.gs){
      if(g.kind==='吃'){
        const [a,b,c]=g.a;
        assert.ok(a%10===b%10&&b%10===c%10&&a!==c||
          c-a===2&&b===a+1&&Math.floor(a/10)===Math.floor(c/10)||
          a%10===1&&b-a===5&&c-a===8);
      }else assert.equal(new Set(g.a).size,1);
    }
  }
  assert.deepEqual(E.counts(all),Array(20).fill(4));
  if(s.result){
    assert.equal(s.options.length,0);
    assert.equal(s.result.delta.reduce((a,b)=>a+b),0);
    if(s.result.who>=0){
      const r=s.result,p=s.ps[r.who];
      assert.ok(r.delta[r.who]>0);
      if(!r.special){
        assert.equal(r.gs.length,7);
        const hand=[...E.cards(p.c),...p.gs.flatMap(g=>g.a)];
        if(s.face)hand.push(s.face.x);
        assert.deepEqual(E.counts(r.gs.flatMap(g=>g.a)),E.counts(hand));
        assert.equal(r.gs.filter(g=>g.kind==='将').length,+r.gs.some(g=>g.a.length===4));
      }
    }else assert.equal(s.deck.length,0);
  }else assert.ok(s.options.length>0);
}
function finish(s,policy){
  while(!s.result){
    assert.ok(s.moves.length<180);
    checkState(s);
    E.move(s,policy(s));
  }
  checkState(s);
}
const ai=s=>s.turn<0?0:E.choose(E.view(s));
test('三家起牌、禁拆坎、拒绝非法输入、不改变牌局',()=>{
  const s=E.deal('lu',123);
  assert.equal(s.deck.length,19);
  assert.deepEqual(s.ps.map(p=>E.cards(p.c).length+p.gs.flatMap(g=>g.a).length),[21,20,20]);
  const before=JSON.stringify(s);
  for(const k of [-1,.5,999,'0',null])assert.throws(()=>E.move(s,k));
  assert.equal(JSON.stringify(s),before);
  assert.ok(s.options.every(a=>a.type==='打'&&s.ps[0].c[a.x]));
  assert.deepEqual(E.deal('lu',123),s);
});
test('大小红黑、碰坎招垅和特殊列胡息',()=>{
  assert.equal(E.str(Array.from({length:20},(_,i)=>i).filter(E.red)),'二七十贰柒拾');
  assert.deepEqual(['碰','坎','招','垅'].map(k=>[0,1,10,11].map(x=>set(k,x).hu)),[
    [1,6,3,9],[6,9,9,12],[9,12,12,15],[12,15,15,18]]);
  assert.deepEqual([[0,1,2],[1,6,9],[10,11,12],[11,16,19],[0,0,10],[3,4,5]].map(a=>run(...a).hu),[3,6,6,9,0,0]);
});
test('拆牌按最高分，不能跨大小顺吃；有招垅要对将',()=>{
  const gs=[set('坎',11),set('坎',12),set('坎',13),set('坎',14),set('坎',15)];
  const p=player([1,1,6,6,9],gs);
  assert.equal(E.win(p,9,lu).hu,E.total(gs)+12);
  assert.equal(E.win(player([8,9],gs.concat(set('坎',7))),10,lu),null);
  const q=player([5],gs.concat(set('招',4)));
  assert.equal(E.win(q,5,lu).gs.at(-1).kind,'将');
  assert.equal(E.win(q,6,lu),null);
  const fourth=player([5,5],gs.concat(set('坎',2)));
  assert.equal(E.win(fourth,2,lu,{self:true}).gs[5].kind,'垅');
  assert.equal(E.win(fourth,2,lu).gs[5].kind,'招');
});
test('门槛、零胡、红黑、归、昆和上限',()=>{
  const blank=[run(2,3,4),run(4,5,6),run(7,8,9),run(12,13,14),run(13,14,15),run(16,17,18),run(8,8,18)];
  assert.equal(E.score(lu,blank),null);
  assert.equal(E.score(cn,blank).factor,2);
  assert.equal(E.score(nei,blank).factor,1);
  const ten=[set('坎',10),set('碰',0),...blank.slice(2)];
  assert.equal(E.score(lu,ten).hu,10);
  assert.equal(E.score(yu,ten),null);
  const black=[0,2,3,4,5,7,8].map(x=>set('坎',x));
  assert.equal(E.score(lu,black).factor,4);
  assert.equal(E.score(cn,black).factor,16);
  const rich=[set('垅',1),set('坎',6),set('坎',11),set('坎',12),set('坎',13),set('坎',15),g('将',[16,16])];
  assert.equal(E.score(lu,rich).factor,2);
  const r=E.score(cn,rich,{self:true,draws:1,last:true});
  assert.ok(r.bonus.some(b=>b.name==='归·二'));
  assert.equal(r.factor,32);
});
// Small positions use the ordinary discard and response scheduler.
function throwTo(mode,players){
  const s=E.deal(mode,123);
  s.ps=players;s.options=[{type:'打',x:1}];
  E.move(s,0);return s;
}
test('上家出牌，碰优先于吃，强制碰和可弃碰，非下家不可吃',()=>{
  const make=()=>[player([1,4]),player([6,9,7]),player([1,1,5])];
  const s=throwTo('lu',make());
  assert.equal(s.turn,2);assert.deepEqual(s.options.map(a=>a.type),['碰']);
  E.move(s,0);
  assert.equal(s.turn,2);assert.equal(s.phase,'discard');
  assert.equal(s.ps[2].gs[0].hu,6);
  const t=throwTo('nei',make());
  E.move(t,1);
  assert.equal(t.turn,1);assert.equal(t.options[0].type,'吃');
  E.move(t,1);assert.equal(t.turn,-1);
  assert.deepEqual(t.ps[1].passed,[1]);
  const u=throwTo('lu',[player([1,5]),player([8]),player([6,9,7])]);
  assert.equal(u.turn,-1);
});
test('七列胡优先于碰；放过后记录禁胡；点炮分摊',()=>{
  const six=[2,3,4,5,7,8].map(x=>set('坎',x));
  for(const mode of Object.keys(E.presets)){
    const create=()=>throwTo(mode,[player([1,4]),player([1,1,5]),player([6,9],six)]);
    const s=create();assert.equal(s.turn,2);assert.equal(s.options[0].type,'胡');
    E.move(s,0);
    const {delta,unit}=s.result;
    assert.equal(delta[0],(mode==='cn'||mode==='yu'?-2:-1)*unit);
    assert.ok(delta[1]===(mode==='yu'?0:-unit));
    const t=create();E.move(t,1);assert.deepEqual(t.ps[2].noHu,[1]);
    assert.equal(t.turn,1);
  }
});
test('第二次招免打，直接下家明摸；自己摸上坎成垅',()=>{
  const s=throwTo('lu',[player([1,3]),player([2,3,4],[set('坎',1),set('垅',10)]),player([8])]);
  assert.equal(s.options[0].type,'招');
  s.deck=[8,12];E.move(s,0);
  assert.equal(s.face.by,2);assert.equal(s.face.x,12);assert.equal(s.ps[1].c[2],1);
  const t=throwTo('lu',[player([1,3]),player([2,4,5],[set('坎',10)]),player([8])]);
  t.deck=[10];E.move(t,0);
  assert.equal(t.options[0].type,'垅');E.move(t,0);assert.equal(t.phase,'discard');
});
test('随机合法推进，所有牌守恒，包含黄庄和胡牌',()=>{
  let n=47,draws=0,wins=0;
  for(const mode of Object.keys(E.presets))for(let i=0;i<12;i++){
    const s=E.deal(mode,11791*(i+1),i%3);
    finish(s,s=>{
      n=(Math.imul(n,1664525)+1013904223)>>>0;
      return i===0?s.options.length-1:Math.floor(n/4294967296*s.options.length);
    });
    if(s.result.who<0)draws++;else wins++;
  }
  assert.ok(draws&&wins);
});
test('电脑视图屏蔽未知牌，同信息给出相同建议',()=>{
  const s=E.deal('cn',123),view=E.view(s),k=E.choose(view);
  assert.deepEqual(Object.keys(view).sort(),['face','options','p','rule','seen']);
  s.deck.reverse();[s.ps[1],s.ps[2]]=[s.ps[2],s.ps[1]];
  assert.deepEqual(E.view(s),view);
  assert.equal(E.choose(E.view(s)),k);
});
test('八局接庄，逐局恢复，所有桌电脑可成胡，重开清分',()=>{
  for(const mode of Object.keys(E.presets)){
    const m=E.start(mode,8,123);let wins=0;
    for(let i=0;i<8;i++){
      assert.equal(E.advance(m),false);
      E.move(m.s,ai(m.s));assert.deepEqual(E.load(E.save(m)),m);
      finish(m.s,ai);
      if(m.s.result.who>=0)wins++;
      const dealer=m.s.result.who<0?m.s.dealer:m.s.result.who;
      assert.equal(E.advance(m,20819+i),i!==7);
      if(i!==7)assert.equal(m.s.dealer,dealer);
      assert.equal(m.points.reduce((a,b)=>a+b),0);
    }
    assert.ok(wins>0);assert.deepEqual(E.load(E.save(m)),m);
    const fresh=E.start(mode,1,22);
    assert.deepEqual(fresh.points,[0,0,0]);assert.equal(fresh.history.length,0);
    assert.equal(fresh.s.moves.length,0);
  }
});
test('损坏存档不加载',()=>{
  for(const raw of [null,'','{','null','[]','[1,"__proto__",8,{}]','[1,"lu",1,{"seed":123,"moves":[999]}]','[1,"lu",8,{"seed":1,"moves":[]},{"seed":2,"moves":[]}]'])assert.equal(E.load(raw),null);
});
test('Node 模拟拒写、提示出牌、随手记暂停、手动恢复与重开',()=>{
  const events=new Map(),nodes={},activity=[];
  function node(id){
    return nodes[id]??={open:false,show(){this.open=true},showModal(){this.open=true},
      close(){this.open=false},contains(){return true},
      addEventListener(name,fn){events.set(id+name,fn)}};
  }
  const document=Object.assign(node('doc'),{querySelector:node,hidden:false});
  // 规则模块在 VM 外加载，直接指定两副需要出牌的起手，避免随机天胡。
  let seed=123;
  const Dazi={...E,start:(mode,limit)=>E.start(mode,limit,seed++)};
  const window=Object.assign(node('window'),{Dazi,ArcadeSolo:{active:v=>activity.push(v)}});
  const jobs=new Set();
  const context={window,document,localStorage:{
    getItem(){return null},setItem(){throw Error('read only')}
  },setTimeout(fn){jobs.add(fn);return fn},clearTimeout(fn){jobs.delete(fn)}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../release/public/dazi/app.js'),'utf8'),context);
  function click(op,v=''){
    const target={dataset:{do:op,v},closest(q){return q==='button[data-do]'?this:null}};
    events.get((node('#sheet').open?'#sheet':'main')+'click')({target});
  }
  const page=()=>node('main').innerHTML;
  assert.match(page(),/快速开局/);
  click('new','8');assert.equal(activity.at(-1),true);
  assert.match(node('#notice').textContent,/写入失败/);
  click('hint');assert.match(page(),/建议打/);
  const k=page().match(/data-do="play" data-v="(\d+)"/)[1];
  click('play',k);assert.equal(jobs.size,1);
  events.get('windowarcade-pause')();
  assert.equal(jobs.size,0);assert.equal(activity.at(-1),false);
  click('close');assert.equal(jobs.size,1);
  events.get('windowblur')();assert.equal(jobs.size,0);
  click('restart');click('confirm');
  assert.match(page(),/轮到你出牌/);assert.equal(activity.at(-1),true);
  document.hidden=true;events.get('docvisibilitychange')();
  document.hidden=false;events.get('docvisibilitychange')();
  assert.equal(activity.at(-1),false);assert.equal(node('#sheet').open,true);
  click('menu');assert.match(node('#sheet').innerHTML,/存档写入失败/);
  click('close');assert.match(node('#sheet').innerHTML,/继续游戏/);
  assert.equal(activity.at(-1),false);
  let blocked=false;
  events.get('headerclick')({target:{closest:q=>q==='header a'?{}:null},preventDefault(){blocked=true}});
  assert.ok(blocked);assert.match(node('#sheet').innerHTML,/确认离开/);
  events.get('#sheetcancel')({preventDefault(){}});
  assert.match(node('#sheet').innerHTML,/继续游戏/);
  click('menu');click('leave');assert.match(page(),/继续对局/);
});
