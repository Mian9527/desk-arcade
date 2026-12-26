'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/dgg/engine.js');
const cards=(r,n)=>Array.from({length:n},(_,i)=>r*4+i%4+54*Math.floor(i/4));
const jokers=[52,106,160,53,107,161];
function advance(s,a) {
  assert.ok(E.act(s,a),JSON.stringify({turn:s.turn,phase:s.phase,a}));
}
function begin(s,bid=E.bids(s)[0],show=[]) {
  advance(s,bid);
  for (let n=0;n<5;n++) advance(s,show.includes(s.turn)?'show':'keep');
  return s;
}
function finish(s,random=false) {
  let x=s.config.seed;
  function pick(n) { x=(Math.imul(1103515245,x)+12345)>>>0; return x%n; }
  while (!s.result) {
    assert.ok(s.history.length<820,'bounded progress');
    const v=E.view(s,s.turn);
    let a;
    if (random && s.phase==='play') {
      const opts=E.options(v.hand,v.top,v.wild,v.secret);
      if (v.canReveal && pick(3)===0) a='reveal';
      else if (v.top && (!opts.length || pick(4)===0)) a='pass';
      else a=opts[pick(opts.length)].cards;
    } else a=E.bot(v);
    advance(s,a);
  }
  assert.equal(s.hands[s.result.winner].length,0);
  assert.equal(s.result.delta.reduce((a,b)=>a+b),0);
  const all=s.hands.flat().concat(s.history.filter(m=>m.combo).flatMap(m=>m.action));
  assert.equal(all.length,162);
  assert.equal(new Set(all).size,162);
  return s;
}

test('三副五家，七底归地主，只有一张星牌，指定练习身份',()=>{
  for (const table of ['heart','diamond']) for (const role of ['leg','self','lord','random']) {
    const s=E.deal({seed:132,role,table});
    assert.equal(new Set(s.hands.flat()).size,162);
    assert.deepEqual(s.hands.map(h=>h.length),E.seats.map(i=>i===s.lord?38:31));
    assert.equal(s.hands.flat().filter(c=>E.face(c)===s.mark).length,3);
    if (role==='leg') assert.notEqual(s.lord,0);
    if (role!=='random') assert.equal(s.hands[0].includes(s.mark),role!=='lord');
    if (role==='lord') assert.deepEqual(E.bids(s),['team']);
  }
});
test('普通牌、连续边界、蝴蝶和同型跟牌',()=>{
  const a=cards(1,3),b=cards(2,3),p=cards(4,2),q=cards(5,2);
  assert.equal(E.shape([...a,...b,...p,...q]).type,'蝴蝶');
  assert.equal(E.shape([...a,...b,...p,...cards(6,2)]),null);
  assert.equal(E.shape([...a,...b]).type,'三顺');
  assert.equal(E.shape([...a,...q]).type,'三带二');
  assert.equal(E.shape([...p,...q]),null);
  assert.equal(E.shape([...p,...q,...cards(6,2)]).type,'连对');
  assert.equal(E.shape([...cards(0,3),...a]),null);
  assert.equal(E.shape([...cards(10,3),...cards(11,3)]),null);
  assert.equal(E.shape([1,1]),null);
  assert.equal(E.shape([162]),null);
  assert.ok(E.beats(E.shape([...b,...p]),E.shape([...a,...q])));
  assert.ok(!E.beats(E.shape(p),E.shape(a)));
  assert.ok(!E.beats(E.shape([...p,...q,...cards(6,2)]),E.shape([...a,...b])));
});
test('炸弹张数、各级王炸、无敌和星牌合用',()=>{
  for (const [js,n] of [[jokers.slice(0,3),5],[jokers.slice(3),6],[jokers.slice(0,4),8],[jokers.slice(0,5),10],[jokers,12]]) {
    assert.ok(E.beats(E.shape(js),E.shape(cards(12,n))));
    if (n<12) assert.ok(E.beats(E.shape(cards(0,n+1)),E.shape(js)));
  }
  assert.equal(E.shape([52,53]),null);
  assert.ok(E.beats(E.shape([21],21),E.shape(jokers)));
  assert.equal(E.shape([21,75],21).type,'对子');
  assert.equal(E.shape([21]).type,'单张');
  assert.ok(E.options([75,21],E.shape(jokers),21,21).some(m=>m.cards[0]===21));
});
test('改叫指定花色第三张，地主出同名牌不暴露，暗腿出牌亮明',()=>{
  assert.equal(E.alternative([21,75,47,101,46,100,154,49,103]),47);
  assert.equal(E.alternative([21,75,49,103,52,106]),null);
  const s=begin(E.deal({seed:6,role:'self'}),'call');
  assert.equal(s.hands[0].filter(c=>E.face(c)===s.called).length,2);
  assert.ok(s.hands[s.leg].includes(s.target));
  advance(s,[s.hands[0].find(c=>E.face(c)===s.called)]);
  assert.equal(s.revealed,false);
  for (let n=0;n<4;n++) advance(s,'pass');
  advance(s,[s.hands[0].find(c=>E.rank(c)<E.rank(s.target))]);
  while(s.turn!==s.leg) advance(s,'pass');
  advance(s,[s.target]);
  assert.equal(E.view(s,0).leg,s.leg);
});
test('明牌、家规主动亮腿和普通随牌亮的时机',()=>{
  for (const mode of ['show','manual','play']) {
    const s=begin(E.deal({seed:42,role:'leg',bonus:mode==='manual'}),'team',mode==='show'?[0]:[]);
    assert.equal(s.revealed,mode==='show');
    assert.ok(!E.act(s,'reveal'));
    advance(s,[s.hands[s.lord].find(c=>E.rank(c)<5)]);
    while (s.turn!==0) advance(s,'pass');
    assert.equal(E.act(s,'reveal'),mode==='manual');
    assert.equal(s.turn,0);
    assert.equal(E.act(s,'reveal'),false);
    advance(s,[s.mark]);
    assert.equal(s.revealed,true);
    assert.equal(E.score(s,0).factor,mode==='play'?1:2);
  }
});
test('四过收轮，非法跟牌不推进，地主或腿出完均为同方赢',()=>{
  const s=begin(E.deal({seed:99,role:'lord'}));
  assert.equal(E.act(s,'pass'),false);
  assert.equal(E.act(s,[s.hands[1][0]]),false);
  advance(s,[s.hands[0][0]]);
  assert.equal(E.act(s,s.hands[1].slice(0,2)),false);
  assert.equal(s.turn,1);
  for (let n=0;n<4;n++) advance(s,'pass');
  assert.equal(s.turn,0);
  assert.equal(s.top,null);
  assert.deepEqual(E.score(s,0).delta,E.score(s,s.leg).delta);
  const other=E.seats.find(i=>i && i!==s.leg);
  assert.equal(E.score(s,other).delta[0],-3);
  s.hands[0]=[s.hands[0][0]];
  advance(s,s.hands[0]);
  assert.equal(s.result.winner,0);
  assert.equal(E.act(s,'pass'),false);
});
test('方块暗独打不可见，明暗输赢、双方明牌、炸弹封顶',()=>{
  const s=begin(E.deal({seed:22,table:'diamond',role:'self'}),'hide');
  assert.equal(E.view(s,1).solo,false);
  assert.equal(E.score(s,0).delta[0],8);
  assert.equal(E.score(s,1).delta[0],-4);
  advance(s,[s.mark]);
  assert.equal(s.top.combo.type,'天下第一');
  assert.equal(E.view(s,1).solo,true);
  const t=begin(E.deal({seed:22,table:'diamond',role:'self'}),'solo',[0,1,2]);
  assert.equal(E.score(t,1).delta[0],-32);
  t.hands[0]=[...cards(1,5),...cards(2,5),...cards(3,5)];
  for (let i=1;i<=3;i++) {
    advance(t,cards(i,5));
    if (i<3) for (let k=0;k<4;k++) advance(t,'pass');
  }
  assert.equal(t.result.factor,32);
});
test('暗手互换不会改变 AI 及提示，公开明牌可见',()=>{
  const s=begin(E.deal({seed:100,role:'lord'}));
  const a=E.view(s,0);
  const old=s.leg, other=old===1?2:1;
  [s.hands[old],s.hands[other]]=[s.hands[other],s.hands[old]];
  s.leg=other;
  const b=E.view(s,0);
  assert.deepEqual(a,b);
  assert.deepEqual(E.bot(a),E.bot(b));
  assert.deepEqual(E.choices(a),E.choices(b));
  assert.ok(b.open.every(h=>h===null));
  const t=begin(E.deal({seed:10,role:'lord'}),'team',[2]);
  assert.deepEqual(E.view(t,0).open[2],t.hands[2]);
});
test('随机合法出牌与 AI 均可收局，牌张守恒，回放一致',()=>{
  for(let seed=0;seed<16;seed++){
    const s=finish(E.deal({seed,table:seed%2?'heart':'diamond',bonus:!!(seed%3),role:['self','leg','random','self'][seed%4]}),seed<8);
    assert.deepEqual(E.load(E.save(s)),s);
  }
});
test('五局轮庄续玩、拒绝损坏存档、重开不带入旧牌',()=>{
  let s=E.deal({seed:0,limit:5});
  for(let i=0;i<5;i++){
    assert.equal(s.lord,i);
    advance(s,E.bids(s)[0]);
    s=E.load(E.save(s));
    const reset=E.deal({...s.config,seed:i+100});
    assert.deepEqual(reset.config.totals,s.config.totals);
    assert.equal(reset.history.length,0);
    assert.notDeepEqual(reset.hands,s.hands);
    finish(s);
    const prev=s.result.totals;
    s=E.next(s,i+1);
    if (i<4) assert.deepEqual(s.config.totals,prev);
  }
  assert.equal(s,null);
  for (const raw of ['{','null','{}',JSON.stringify({version:1,config:{seed:1},actions:['pass']}),JSON.stringify({version:1,config:{seed:1,round:12},actions:[]})]) assert.equal(E.load(raw),null);
});
test('喜牌分独立叠加，天赦只在启用且地主无火力时触发',()=>{
  assert.equal(E.lucky([1,3,55,57,109,111,0,2]),4);
  assert.equal(E.lucky(jokers),6);
  assert.equal(E.lucky(jokers.slice(3)),2);
  const t=finish(E.deal({seed:113,festival:true,role:'leg'}));
  assert.deepEqual(t,E.load(E.save(t)));
  assert.equal(t.result.extra.reduce((a,b)=>a+b),0);
  for (const festival of [false,true]) {
    const s=E.deal({seed:7,role:'lord',festival});
    const plain=Array.from({length:13},(_,i)=>cards(i,3)).flat().filter(c=>c!==21);
    const rest=Array.from({length:162},(_,i)=>i).filter(c=>!plain.includes(c));
    s.hands=[plain,...[0,1,2,3].map(i=>rest.slice(i*31,i*31+31))];
    advance(s,'team');
    assert.equal(s.phase,festival?'over':'open');
    if(festival) assert.equal(s.result.pardon,true);
  }
});

// Run the event controller in Node with only the DOM properties it consumes.
function controller(refuse=false,engine=E) {
  const vm=require('node:vm');
  const fs=require('node:fs');
  const listeners={},nodes={},storage=new Map(),timers=new Set();
  let active=false;
  const elem=id=>nodes[id] ||= {open:false,close(){this.open=false;},showModal(){this.open=true;},
    addEventListener(){},contains(){return true;}};
  const listen=(id,fn)=>{listeners[id]=fn;};
  const box={
    window:{Dgg:engine,ArcadeSolo:{active(v){active=v;}},addEventListener:listen},
    document:{getElementById:elem,addEventListener:listen,querySelector:()=>null},
    setTimeout(fn){timers.add(fn);return fn;},clearTimeout(fn){timers.delete(fn);},
    localStorage:{getItem:key=>storage.get(key)??null,setItem(key,val){
      if(refuse) throw Error('denied');
      storage.set(key,val);
    }}
  };
  box.Cards=require('./deck-fixture.cjs')('dgg',box.window);
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/dgg/game.js'),'utf8'),box);
  const click=act=>listeners.click({target:{closest:()=>({dataset:{act}})}});
  function tick(){
    const fn=timers.values().next().value;
    if (!fn) return false;
    timers.delete(fn);fn();return true;
  }
  return {nodes,click,tick,storage,listeners,active:()=>active};
}
test('事件控制器可独立完成短局、复盘、再开，暂停期间定时器停止',()=>{
  const {nodes,click,tick,storage,listeners,active}=controller();
  const state=()=>E.load(storage.get('dgg.game1'));
  click('diamond'); click('self'); click('new1'); click('hide'); click('keep');
  assert.equal(active(),true);
  listeners.blur();
  assert.ok(nodes.panel.open);
  assert.equal(active(),false);
  assert.equal(tick(),false);
  click('go');
  assert.equal(active(),true);
  for(let n=0;n<820 && active();n++){
    if (tick()) continue;
    click('hint');
    click(/data-act="play"[^>]*disabled/.test(nodes.moves.innerHTML)?'pass':'play');
  }
  assert.equal(state().phase,'over');
  assert.equal(active(),false);
  assert.match(nodes.app.innerHTML,/再来一局/);
  click('history');assert.match(nodes.panel.innerHTML,/终局余牌/);click('go');
  click('again');assert.equal(state().phase,'bid');
  listeners['arcade-pause']();click('restart');click('confirm');
  assert.equal(state().history.length,0);
  assert.ok(active());
});
test('拒写降级为页面续玩，五局赛离开后可手动恢复',()=>{
  const {nodes,click,tick,listeners,active}=controller(true);
  click('new5');
  assert.match(nodes.warning.textContent,/无法写入/);
  click(/data-act="team"/.test(nodes.moves.innerHTML)?'team':/data-act="call"/.test(nodes.moves.innerHTML)?'call':'solo');
  click('keep');
  listeners.pagehide();click('menu');
  assert.match(nodes.app.innerHTML,/继续牌局/);
  click('load5');
  assert.ok(active() && tick());
});

test('领出时快捷键提示原因，保留已选牌且不推进牌局',()=>{
  const {click,listeners,nodes,storage,tick}=controller();
  click('lord');click('new1');click('team');click('keep');while (tick()) {}
  const saved=storage.get('dgg.game1');
  const key=code=>listeners.keydown({code,target:{},preventDefault(){}});
  key('Enter');
  assert.match(nodes.msg.textContent,/先选牌/);
  key('KeyH');
  const hand=nodes.hand.innerHTML;
  key('KeyP');
  assert.match(nodes.msg.textContent,/领出时不能/);
  assert.equal(nodes.hand.innerHTML,hand);
  assert.equal(storage.get('dgg.game1'),saved);
});

test('提示找不到可出组合时不清空预选',()=>{
  let empty=false;
  const {click,tick,nodes}=controller(false,{...E,choices:v=>empty?[]:E.choices(v)});
  click('lord');click('new1');click('team');click('keep');while (tick()) {}
  click('hint');
  const hand=nodes.hand.innerHTML;
  assert.match(hand,/aria-pressed="true"/);
  empty=true;
  click('hint');
  assert.match(nodes.msg.textContent,/没有能压的牌/);
  assert.equal(nodes.hand.innerHTML,hand);
});
