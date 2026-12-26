'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dir=path.join(__dirname,'../release/public/cribbage');
const E=require('../release/public/cribbage/engine.js');
const sum=groups=>E.points(groups);
const by=(groups,name)=>sum(groups.filter(g=>g.label===name));
const next=s=>assert.ok(E.step(s,'next'));
const drop=(s,m=0)=>assert.ok(E.step(s,[...s.six[0].slice(0,2),s.goal===31?-1:m]));

test('cribbage | 29 分标准手牌与配将、同花例外',()=>{
  const best=E.show([17,30,43,10],4);
  assert.equal(sum(best),29);
  assert.equal(by(best,'十五'),16);
  assert.equal(by(best,'对子'),12);
  assert.equal(by(best,'配将'),1);
  assert.equal(by(E.show([0,2,6,8],25),'同花'),4);
  assert.equal(by(E.show([0,2,6,8],25,true),'同花'),0);
  assert.equal(by(E.show([0,2,6,8],12,true),'同花'),5);
  assert.equal(by(E.show([1,10,20,32],23),'配将'),0);
  assert.equal(by(E.show([1,10,20,32],3,true),'配将'),1);
});

test('cribbage | 重复顺子分别算，最长优先，A 只能低接',()=>{
  assert.equal(by(E.show([2,3,16,4],17),'顺子'),12);
  assert.equal(by(E.show([2,3,16,4],5),'顺子'),8);
  assert.equal(by(E.show([0,1,2,3],4),'顺子'),5);
  assert.equal(by(E.show([11,12,0,1],7),'顺子'),0);
  assert.equal(sum(E.show([0,15,32,47],38)),0);
});

test('cribbage | 出牌只看连续后缀，十五可与顺子叠加',()=>{
  assert.equal(sum(E.pegging([3,18,30])),5);
  assert.equal(sum(E.pegging([4,17,30])),8);
  assert.equal(sum(E.pegging([0,13,26,39])),12);
  assert.equal(sum(E.pegging([0,1,14,2])),0);
  assert.equal(sum(E.pegging([0,1,14,2,3])),3);
  assert.equal(sum(E.pegging([10,11])),0);
  assert.equal(sum(E.pegging([10,11,12])),3);
  assert.equal(sum(E.pegging([10,11,12,0])),2);
});

test('cribbage | 发牌不重复，拒绝错牌、重复扣牌、跳步，翻 J 可立刻获胜',()=>{
  const s=E.start(31,0,42);
  assert.equal(new Set([...s.six.flat(),s.cut]).size,13);
  assert.equal(E.rank(s.cut),11);
  const [a,b]=s.hands[0];
  for (const action of ['next',[a,a,-1],[a,s.cut,-1],[a,b,0],[a,b],null]) assert.equal(E.step(s,action),false);
  s.score[s.dealer]=30;
  drop(s);
  assert.equal(s.crib.length,4);
  assert.equal(s.kept.flat().length,8);
  next(s);
  assert.equal(s.winner,s.dealer);
  assert.equal(s.phase,'done');
  assert.equal(s.score[s.dealer],31);
  assert.equal(s.log.at(-1).n,2);
  assert.equal(E.step(s,'next'),false);
});

test('cribbage | 双方停叫，尾张得一，归零后对方先出',()=>{
  const s=E.start(31,0,1);
  Object.assign(s,{phase:'peg',turn:0,trail:[9,10,5],last:1,hands:[[7,6],[11,12]],played:[9,10,5]});
  assert.deepEqual(E.legal(s),[]);
  assert.equal(E.step(s,7),false);
  assert.ok(E.step(s,'go'));
  next(s);
  assert.deepEqual(s.score,[0,1]);
  assert.equal(s.phase,'reset');
  next(s);
  assert.equal(s.turn,0);
  assert.equal(E.step(s,'go'),false);
  assert.deepEqual(E.legal(s),[7,6]);
  assert.deepEqual(s.trail,[]);
});

test('cribbage | 停叫后可连出，正好 31 不再给尾张分，末张进数牌',()=>{
  const s=E.start(31,0,1);
  drop(s);
  Object.assign(s,{phase:'peg',turn:1,trail:[9,10,6],last:0,hands:[[0,2],[11]],played:[7,8,9,10,6]});
  next(s);
  assert.ok(E.step(s,0));
  assert.equal(s.turn,0);
  assert.ok(E.step(s,2));
  assert.equal(s.phase,'reset');
  assert.equal(s.score[0],2);
  next(s);next(s);
  assert.equal(s.score[1],1);
  next(s);
  assert.equal(s.log.at(-1).p,1-s.dealer);
  next(s);
  assert.equal(s.log.at(-1).p,s.dealer);
  next(s);
  assert.equal(s.log.at(-1).label,'底牌');
  const dealer=s.dealer;
  next(s);
  assert.equal(s.round,2);
  assert.notEqual(s.dealer,dealer);
});

test('cribbage | 终局闲家先到线，后手不再数，航章不会改分',()=>{
  const s=E.start(121,0,1);
  drop(s,1);
  s.phase='reset';s.played=Array(8).fill(0);
  s.dealer=1;s.kept[0]=[17,30,43,10];s.cut=4;
  s.score=[92,120];
  next(s);
  assert.equal(s.winner,0);
  assert.deepEqual(s.score,[121,120]);
  assert.equal(s.medals,1);
  assert.equal(E.undo(s),null);
});

test('cribbage | 提示按未知明牌均值计算，不读对手暗牌',()=>{
  const s=E.start(121,2,9999), choices=E.recommend(s,0);
  assert.equal(choices.length,15);
  s.six[1]=[];s.cut=0;
  assert.deepEqual(E.recommend(s,0),choices);
  assert.ok(choices.every(o=>o.avg>=0 && o.avg<=29));
  const keep=s.six[0].filter(c=>!choices[0].drop.includes(c));
  let total=0;
  for (let c=0;c<52;c++) if (!s.six[0].includes(c)) total+=sum(E.show(keep,c));
  assert.equal(choices[0].avg,total/46);
});

test('cribbage | 同种子重开、撤销、坏档及非法输入边界',()=>{
  const s=E.start(121,1,4444);
  drop(s,2);next(s);
  const restored=E.restore(E.save(s));
  assert.deepEqual(restored,s);
  const old=E.undo(s);
  assert.equal(old.phase,'discard');
  assert.equal(old.practice,true);
  assert.deepEqual(old.six,s.six);
  const bad=JSON.parse(E.save(s));
  for (const raw of [null,'{','[]',' '.repeat(20001),...[{v:2},{actions:['go']},{seed:0},{actions:[null]},{level:3},{goal:15},{actions:Array(1601).fill(0)}].map(x=>JSON.stringify({...bad,...x}))]) {
    assert.equal(E.restore(raw),null);
  }
  assert.throws(()=>E.start(121,0,-1));
  assert.equal(E.undo(E.start(31,1,2)),null);
});

test('cribbage | 三档电脑与两种目标完整对弈，断点续玩、胜负和复盘一致',()=>{
  const winners=new Set();
  for (const level of [0,1,2]) for (const goal of [31,121]) {
    let s=E.start(goal,level,123456);
    while (s.phase!=='done') {
      if (s.actions.length===13) {
        const copy=E.restore(E.save(s));
        assert.deepEqual(copy,s);
        s=copy;
      }
      assert.ok(s.actions.length<500);
      if (s.phase==='discard') drop(s,s.round%3);
      else if (s.phase==='peg' && s.turn===0) assert.ok(E.step(s,E.choose(s,0,1)));
      else next(s);
    }
    winners.add(s.winner);
    assert.equal(s.score[s.winner],goal);
    assert.ok(s.score[1-s.winner]<goal);
    assert.ok(s.round>=2);
    assert.deepEqual(E.restore(E.save(s)),s);
    assert.deepEqual(E.start(goal,level,123456).score,[0,0]);
  }
  assert.equal(winners.size,2);
});


test('cribbage | 静态入口、CSP、自带资源和共享脚本顺序',()=>{
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  assert.match(html,/<title>克里比奇<\/title>/);
  assert.match(html,/href="\/"/);
  const files=fs.readdirSync(dir);
  for (const f of files) assert.match(f,/^[a-z]+\.(html|css|js|svg)$/);
  assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"[^>]*><\/script>/g)].map(m=>m[1]),['/chat.js','/solo.js','engine.js','game.js']);
  assert.doesNotMatch(html,/\son[a-z]+=|<style|https?:/);
  for (const name of ['engine.js','game.js','style.css']) {
    const src=fs.readFileSync(path.join(dir,name),'utf8');
    assert.doesNotMatch(src,/https?:|\bfetch\(|\bWebSocket\(/);
  }
  assert.doesNotMatch(fs.readFileSync(path.join(dir,'cover.svg'),'utf8'),/<text\b/);
});

// Minimal fake event targets to exercise the real controller without a browser.
function harness(blockStorage=false) {
  const timers=new Map(), saves=new Map();
  let id=0,active=false;
  function element() {
    const listeners={};
    return {dataset:{},open:false,innerHTML:'',addEventListener(name,fn){listeners[name]=fn},
      fire(name,e){listeners[name](e)},querySelector(){return {}},setAttribute(){},
      showModal(){this.open=true},close(){this.open=false}};
  }
  const nodes=Object.fromEntries(['app','panel','bar','pause','status','sound'].map(k=>[k,element()]));
  const document=Object.assign(element(),{getElementById:k=>nodes[k],querySelector:()=>nodes.bar});
  const window=Object.assign(element(),{Cribbage:E,ArcadeSolo:{active(v){active=v}},crypto:{getRandomValues(a){a[0]=1}}});
  const localStorage={
    getItem(k){if (blockStorage) throw Error();return saves.get(k)},
    setItem(k,v){if (blockStorage) throw Error();saves.set(k,v)}
  };
  vm.runInNewContext(fs.readFileSync(path.join(dir,'game.js'),'utf8'),{Cards:require('./deck-fixture.cjs')('cribbage',window),
    window,document,localStorage,setTimeout(fn){timers.set(++id,fn);return id},clearTimeout(i){timers.delete(i)}
  });
  function click(action,n='') {
    const el=nodes.panel.open?nodes.panel:nodes.app;
    assert.ok((el.innerHTML+(!nodes.panel.open?'<button data-do="pause"':'' )).includes('data-do="'+action+'"'),action);
    el.fire('click',{target:{closest:()=>({dataset:{do:action,n}})}});
  }
  return {nodes,window,click,active:()=>active,game:g=>JSON.parse(saves.get('cribbage.game.'+g)),
    tick(){assert.equal(timers.size,1);const [key,fn]=timers.entries().next().value;timers.delete(key);fn()}};
}

test('cribbage | 送底、随手记暂停、撤销、复盘和续玩控制流',()=>{
  const h=harness(), {click,nodes}=h;
  click('learn');click('answer',2);
  assert.match(nodes.panel.innerHTML,/答对了/);
  click('close');
  click('new',121);click('mission',2);click('card',0);click('card',1);click('confirm');
  assert.ok(h.active());
  assert.equal(h.game(121).actions[0][2],2);
  click('next');click('card',0);
  h.window.fire('arcade-pause');
  assert.ok(nodes.panel.open && nodes.app.inert && !h.active());
  click('close');h.tick();
  click('log');click('event',1);click('backlog');click('close');
  click('undo');click('rewind');
  assert.ok(h.game(121).practice);
  h.window.fire('blur');click('menu');
  assert.ok(!h.active());
  click('resume',121);
  assert.ok(h.active());
  assert.match(nodes.app.innerHTML,/练习局/);
});

test('cribbage | 禁止存储时仍能开局和本页续玩',()=>{
  const h=harness(true);
  h.click('new',31);h.click('card',0);h.click('card',1);h.click('confirm');
  h.window.fire('blur');h.click('menu');h.click('resume',31);
  assert.match(h.nodes.app.innerHTML,/翻明牌/);
  assert.match(h.nodes.app.innerHTML,/仅本页保存/);
});

test('cribbage | 控制器贯通短局、明细高亮、结算与再来一局',()=>{
  const h=harness(),{click,nodes}=h;
  click('level',0);click('new',31);
  let marked=false;
  for (let i=0;i<160;i++) {
    const s=E.restore(JSON.stringify(h.game(31)));
    assert.doesNotMatch(nodes.app.innerHTML,/undefined|NaN/);
    if (s.phase==='done') break;
    if (s.phase==='discard') {click('card',0);click('card',1);click('confirm')}
    else if (s.phase==='peg') {
      if (s.turn) h.tick();
      else if (E.legal(s).length) click('card',s.hands[0].indexOf(E.legal(s)[0]));
      else click('go');
    } else {
      if (s.phase==='count' && s.log.at(-1).n) {
        click('focus',0);assert.match(nodes.app.innerHTML,/lit/);marked=true;
      }
      click('next');
    }
  }
  assert.ok(marked && !h.active());
  click('again');
  assert.ok(h.active());
  assert.deepEqual(h.game(31).actions,[]);
});
test('cribbage | 提示、牌谱与待翻明牌使用共享牌具，送底可取消',()=>{
  const {click,nodes}=harness();
  click('new',31);
  click('hint');
  assert.equal((nodes.panel.innerHTML.match(/<gdy-face /g)||[]).length,6);
  click('close');
  click('card',0);click('card',0);
  assert.match(nodes.app.innerHTML,/送入底牌　0 \/ 2/);
  click('card',1);click('card',2);click('confirm');
  assert.match(nodes.app.innerHTML,/class="cut".*<gdy-back /);
  assert.match(nodes.app.innerHTML,/class="tiny"><gdy-face /);
  click('next');
  assert.match(nodes.app.innerHTML,/class="cut".*<gdy-face /);
});
