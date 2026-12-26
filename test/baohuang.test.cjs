'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const E = require('../release/public/baohuang/engine.js');
const sum = ns=>ns.reduce((a,b)=>a+b,0);
const file = name=>fs.readFileSync(path.join(__dirname,'../release/public/baohuang',name),'utf8');

test('青岛四副精简牌，皇侍各有标记，明暗和独保',()=>{
  const s=E.create({},10);
  assert.deepEqual(s.hands.map(h=>h.length),[33,33,33,33,33]);
  assert.equal(new Set(s.hands.flat()).size,165);
  assert.equal(s.hands.flat().filter(c=>E.rank(c)===6).length,13);
  assert(s.hands[s.emperor].includes(212));
  assert(s.hands[s.guard].includes(208));
  const observer=E.seats.find(i=>i!==s.guard && i!==s.emperor);
  assert.equal(E.publicRole(s,s.guard,observer),s.guard===s.emperor?'皇帝':'未明');
  E.step(s,true);
  assert.equal(s.turn,s.emperor);
  assert(s.open && s.shown);
  assert.equal(E.publicRole(s,s.guard,observer),E.role(s,s.guard));
  let solo;
  for(let k=0;k<80;k++) {
    const r=E.create({},k);
    if(r.emperor===r.guard){solo=r;break;}
  }
  assert(solo);assert.equal(E.role(solo,solo.guard),'独保');
  E.step(solo,false);
  assert.equal(solo.phase,'vote');
});

test('暗保投票只用各自信息，两票逼亮，零票保持隐藏',()=>{
  const s=E.create({},13);
  s.guard=1;s.emperor=2;
  E.step(s,false);
  for(const i of [0,3,4]) s.hands[i]=[64];
  const dark=structuredClone(s);
  E.step(dark,false);
  assert(!dark.shown && !dark.open);
  assert.equal(E.view(dark,0).roles[1],'未明');
  const a=E.view(dark,2);
  dark.guard=4;
  [dark.hands[1],dark.hands[4]]=[dark.hands[4],dark.hands[1]];
  [dark.hands[1],dark.hands[4]]=[[76],[79]];
  const other=structuredClone(dark);
  other.guard=1;other.hands[4]=[208];other.hands[1]=[207];
  assert.deepEqual(E.view(dark,2),E.view(other,2));
  assert.equal(a.roles[1],'未明');
  s.hands[3]=[192,193,194,195,196,197,198,199,200];
  E.step(s,true);
  assert.deepEqual(s.revolt,[0,3]);assert(s.shown && s.open);
});

test('步步高比较、挂王数量、非法混点、灭王张数边界',()=>{
  assert(E.beats([17,11,11],[9,9,16]));
  assert(E.beats([17,17,11],[9,9,16]));
  assert(!E.beats([17,9,9],[9,9,16]));
  assert(!E.beats([15,15,15],[9,9,16]));
  assert(!E.beats([9,10],null));
  assert(!E.beats([17,17],[16]));
  assert(!E.beats([15,15,15],[17]));
  assert(E.beats([15,15,15],[17],true));
  assert(!E.beats([15,15,15,15],[18],true));
  assert(E.beats([15,15,15,15],[18],true,4));
  assert(E.beats([15,15,15,15,15],[18],true,5));
  const v={phase:'play',hand:[10,10,17,17,18],top:{cards:[9,16,17]},wf:true,kill:5};
  assert(E.plays(v).some(c=>c.join()==='10,17,18'));
  assert(E.error(v,[10,18,18]));
  assert.equal(E.error(v,[10,17,18]),'');
});

test('潍坊买三、让位逼位、叫保和老花归属',()=>{
  const s=E.create({table:'wf'},31);
  assert.equal(new Set(s.hands.flat()).size,205);
  for(const hand of s.hands) assert.equal(hand.filter(c=>c<16).length,1);
  while(s.passes<5) E.step(s,-1);
  assert.throws(()=>E.step(s,-1));
  const group=E.view(s,s.turn).calls[0];
  E.step(s,group);
  assert(s.hands[s.guard].includes(s.special));
  assert.equal(E.face(group),E.face(s.special));
  assert.equal(E.rank(s.special,s.special),18);
  assert(s.hands[s.emperor].includes(212));
  E.step(s,true);
  assert(E.error(E.view(s,s.turn),[3]));
  assert(!E.plays(E.view(s,s.turn)).some(a=>a.includes(3)));
});

test('过后可再跟，领出者走完时下家接风，暗侍打出才揭晓',()=>{
  const s=E.create({},8);
  Object.assign(s,{emperor:0,guard:1,turn:0,phase:'play',hands:[[48,49],[208,55],[80],[95],[100]]});
  assert.throws(()=>E.step(s,[]));
  assert.throws(()=>E.step(s,[6,6,6]));
  E.step(s,[6]);E.step(s,[]);E.step(s,[8]);
  for(let k=0;k<3;k++) E.step(s,[]);
  assert.equal(s.turn,1);assert(!s.shown);
  E.step(s,[16]);assert(s.shown && !s.open);
  for(let k=0;k<3;k++) E.step(s,[]);
  assert.equal(s.turn,1);assert.equal(s.top,null);
  E.step(s,[6]);for(let k=0;k<3;k++) E.step(s,[]);
  assert.equal(s.turn,3);assert.equal(s.top,null);
});

test('憋三被闷倒排，守住可单领，闷分与闷贡分开结算',()=>{
  const s=E.create({table:'wf',rounds:5,bonus:true},5);
  Object.assign(s,{emperor:0,guard:1,turn:0,phase:'play',hands:[[0,16],[1,32],[2,48],[3,64],[4,80]]});
  E.step(s,[4]);E.step(s,[5]);
  assert.deepEqual(s.traps,[[0,1]]);
  for(let k=0;k<3;k++) E.step(s,[]);
  assert.deepEqual(E.plays(E.view(s,1)),[[3]]);
  E.step(s,[3]);assert.equal(s.turn,2);
  E.step(s,[6]);E.step(s,[7]);E.step(s,[8]);
  assert.deepEqual(s.order,[1,4,3,2,0]);
  assert.equal(s.unit,0);
  assert.deepEqual(s.delta,[-1,1,-1,0,1]);
  assert.equal(s.debts.length,3);
  E.step(s,'next');
  assert.equal(s.log.filter(l=>l.includes('闷贡')).length,3);
});

test('皇侍、革命、独保和明保计分均为零和',()=>{
  assert.deepEqual(E.score(E.seats,0,1,true).delta,[12,6,-6,-6,-6]);
  assert.deepEqual(E.score(E.seats,3,4,false).delta,[3,3,3,-6,-3]);
  for(const e of E.seats) {
    assert.equal(E.score(E.seats,e,e,false).delta[e],[16,4,0,-4,-16][e]);
    for(const g of E.seats) for(const open of [true,false])
      assert.equal(sum(E.score(E.seats,e,g,open).delta),0);
  }
});

test('五局电脑赛、进还贡、行动回放、损坏拒绝与新局隔离',()=>{
  for(const table of ['qd','wf']) {
    let s=E.create({table,rounds:5},22);
    for(let r=1;r<=5;r++){
      if(r>1) {
        E.step(s,'next');
        if(table==='qd') assert.equal(s.log.filter(l=>l.includes('名次贡') && l.includes('回')).length,2);
      }
      for(let k=0;s.phase!=='done';k++){
        assert(k<1100);E.auto(s);
        if(k===18) {
          const restored=E.load(E.save(s));
          assert.deepEqual(restored,s);s=restored;
        }
      }
      assert.equal(sum(s.total),0);assert.equal(s.ledger.length,r);
    }
    assert.throws(()=>E.step(s,'next'));
    assert.throws(()=>E.load(E.save(s).slice(0,-7)));
    assert.throws(()=>E.load('[1,{},1,[]]'));
    const fresh=E.create({table,rounds:5},22);
    assert.deepEqual(fresh.total,[0,0,0,0,0]);assert.equal(fresh.history.length,0);
  }
});

test('两种地方桌随机合法动作都能收局，手牌和打出数量守恒',()=>{
  let x=3579;
  function pick(n){x=(Math.imul(1664525,x)+1013904223)>>>0;return Math.floor(x/4294967296*n);}
  for(const table of ['qd','wf']) for(let seed=1;seed<=6;seed++){
    const s=E.create({table,kill:4+seed%2,bonus:true},seed);
    while(s.phase!=='done'){
      assert(s.history.length<1100);
      if(s.phase!=='play') {E.auto(s);continue;}
      const v=E.view(s,s.turn),moves=E.plays(v);
      if(v.top) moves.push([]);
      assert(moves.length>0);
      const action=moves[pick(moves.length)];
      assert.equal(E.error(v,action),'');
      E.step(s,action);
    }
    assert.deepEqual([...s.order].sort(),E.seats);
    assert.equal(sum(s.delta),0);
    assert.equal(s.hands.flat().length+s.played.length,s.wf?205:165);
  }
});

test('Node 事件桩验证入口、存储拒绝、暂停、手动恢复和随手记按键边界',()=>{
  const html=file('index.html');
  assert(html.includes('<title>保皇</title>'));
  assert(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
  const els={},events={},active=[];
  const listen=(type,fn)=>events[type]=fn;
  const document={getElementById:id=>els[id]??={focus(){},contains(){return true;}},
    addEventListener:listen,querySelector:q=>q==='header'?{}:null};
  const window={Bao:E,ArcadeSolo:{active:on=>active.push(on)},addEventListener:listen};
  const fail=()=>{throw Error('禁用');};
  vm.runInNewContext(file('game.js'),{Cards:require('./deck-fixture.cjs')('baohuang',window),document,window,localStorage:{getItem:fail,setItem:fail,removeItem:fail},
    setTimeout:()=>1,clearTimeout:()=>{}});
  const click=act=>events.click({target:{closest:()=>({dataset:{do:act}})}});
  assert.match(els.scene.innerHTML,/快速一局/);
  click('wf');click('five');assert(active.at(-1));assert.equal(els.warning.hidden,false);
  events.blur();assert(!active.at(-1));assert.match(els.sheet.innerHTML,/继续游戏/);
  events.keydown({code:'KeyB',target:{closest:()=>null}});assert(!active.at(-1));
  click('close');assert(active.at(-1));
  events['arcade-pause']();assert(!active.at(-1));
  click('home');assert.match(els.scene.innerHTML,/继续对局/);
  click('resume');document.hidden=true;events.visibilitychange();assert(!active.at(-1));
});
