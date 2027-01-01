'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const W=require('../release/public/wakeng/rules.js');
const {xian,bomb}=W.tables;
let seed=8721;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const cards=(...ranks)=>{
  const used={};
  return ranks.map(r=>4*W.faces.indexOf(String(r))+((used[r]=(used[r]||0)+1)-1));
};
const make=(...ranks)=>W.shape(cards(...ranks),xian);
const deck=Array.from({length:52},(_,i)=>i);
test('牌序、重复牌、连牌下限与上限、炸弹范围',()=>{
  assert.ok(W.beats(make(3),make(2))&&W.beats(make(2),make('A')));
  assert.equal(W.shape([0,0],xian),null);
  for(const a of [[4,5],[4,4,5,5],[4,4,4,5],['Q','K','A'],['A',2,3],[4,5,7]])assert.equal(make(...a),null);
  assert.equal(make('J','Q','K').name,'顺子');
  assert.equal(make(4,4,5,5,6,6).name,'连对');
  assert.equal(make(4,4,4,5,5,5,6,6,6).name,'连三');
  assert.equal(make(4,4,4,4,5,5,5,5,6,6,6,6).name,'连四');
  assert.ok(!W.beats(make(6,7,8,9),make(4,5,6)));
  assert.ok(!W.beats(make(3,3,3,3),make(4)));
  assert.ok(W.beats(W.shape([0,1,2,3],bomb),make(3)));
  assert.ok(!W.beats(W.shape([0,1,2,3],bomb),W.shape([4,5,6,7],bomb)));
});
test('红桃落坑顺延、限定加叫、烂挖和首出',()=>{
  const d=deck.slice();[d[0],d[48]]=[d[48],d[0]];
  const s=W.start('xian',0,d);
  assert.equal(s.first,1);
  W.act(s,1);assert.throws(()=>W.act(s,1));W.act(s,2);W.act(s,0);
  assert.equal(s.owner,2);assert.equal(s.hands[2].length,20);assert.equal(s.turn,1);
  const t=W.start('xian',0,d);
  for(let i=0;i<3;i++)W.act(t,0);
  assert.equal(t.bid,1);assert.equal(t.owner,1);
  const u=W.start('blind',2);
  assert.deepEqual(u.hands,[[],[],[]]);assert.equal(u.deck,null);
  W.act(u,4,d);assert.equal(u.owner,2);assert.equal(u.bid,4);assert.equal(u.turn,1);
  const v=W.start('blind',1);
  for(let i=0;i<3;i++)W.act(v,0,d);
  assert.equal(v.phase,'bid');assert.equal(v.turn,1);
});
test('非法操作不改状态，压过后两过重领',()=>{
  const s=W.start('xian',0,deck);
  W.act(s,3);
  assert.throws(()=>W.act(s,[]));assert.throws(()=>W.act(s,[1]));
  W.act(s,[0]);assert.throws(()=>W.act(s,[1]));W.act(s,[4]);
  W.act(s,[]);W.act(s,[]);assert.equal(s.pile,null);assert.equal(s.turn,1);
  W.act(s,[1]);assert.equal(s.pile.hi,0);
});
test('带花加分、炸弹翻倍、坑主与联手胜负',()=>{
  const d=deck.filter(c=>c<28||c>=32).concat([28,29,30,31]);
  const f=W.start('flower',0,d); W.act(f,0);W.act(f,3);
  assert.equal(f.turn,1);assert.equal(W.unit(f),7);
  f.hands[1]=[28];W.act(f,[28]);assert.deepEqual(f.delta,[-7,14,-7]);
  const s=W.start('bomb',0,deck);
  W.act(s,2);W.act(s,0);W.act(s,0);
  s.hands=[[48,49],[0,1,2,3],[5]];
  W.act(s,[48]);W.act(s,[0,1,2,3]);
  assert.deepEqual(s.delta,[-8,4,4]);assert.throws(()=>W.act(s,[]));
});
test('决策隔离暗牌，能收官时直接走完',()=>{
  const s=W.start('xian',0,deck),v=W.view(s);
  assert.equal(v.deck,undefined);assert.equal(v.pit,undefined);assert.equal(v.hands,undefined);
  [s.hands[1][0],s.pit[0]]=[s.pit[0],s.hands[1][0]];
  assert.deepEqual(W.view(s),v);
  W.act(s,3);s.hands[0]=[0,4,8];
  assert.deepEqual(W.robot(W.view(s)),[0,4,8]);
});
test('四桌随机合法推进与电脑六局赛、逐局重放、重开',()=>{
  for(const mode of Object.keys(W.tables)){
    for(const ai of [false,true]){
      const m=W.match(mode,6,!ai,W.shuffle(rand));
      for(let i=0;i<6;i++){
        const s=m.games[i];
        if(i&&mode==='blind')assert.equal(s.turn,m.games[i-1].lead);
        while(s.phase!=='end'){
          assert.ok(s.events.length<162);
          const v=W.view(s);
          let action;
          if(ai)action=W.robot(v,rand);
          else{
            const options=s.phase==='blind'?[0,4]:s.phase==='bid'?[0,...[1,2,3].filter(n=>n>s.bid)]:
              W.choices(v.hand,v.rule,v.last).map(p=>p.cards).concat(v.last?[[]]:[]);
            assert.ok(options.length);
            action=options[Math.floor(rand()*options.length)];
          }
          W.act(s,action,s.phase==='blind'?W.shuffle(rand):undefined);
          if(s.events.length===8)assert.deepEqual(W.restore(W.encode(m)),m);
        }
        assert.equal(s.hands[s.winner].length,0);
        assert.equal(s.delta.reduce((n,x)=>n+x),0);
        assert.ok(s.delta[s.winner]>0);
        assert.deepEqual(W.restore(W.encode(m)),m);
        if(i<5)W.advance(m,W.shuffle(rand));
      }
      assert.throws(()=>W.advance(m));
      assert.equal(W.totals(m).reduce((n,x)=>n+x),0);
      assert.deepEqual(W.totals(W.match(mode)),[0,0,0]);
    }
  }
});
test('拒绝损坏存档、伪造牌堆和非法动作',()=>{
  const m=W.match('blind');W.act(m.games[0],0);
  assert.deepEqual(W.restore(W.encode(m)),m);
  for(const raw of [null,'{','[]',W.encode(m).replace('[0]','[7]'),W.encode(m).replace('blind','constructor'),
    W.encode(W.match('xian',1,false,deck)).replace('[0,1','[1,1')])assert.equal(W.restore(raw),null);
});

// Only controller callbacks are exercised here. No rendering or browser is involved.
function controller(blocked=false,storage=new Map()){
  const nodes=new Map(), listeners={};
  let timer,active,table,summary;
  function node(id){
    if(!nodes.has(id))nodes.set(id,{
      classList:{toggle(){}},focus(){},addEventListener(k,f){listeners[k]=f}
    });
    return nodes.get(id);
  }
  const context={
    ArcadeShowdown:{solo(state,engine,names,options){summary=options}},
    Wakeng:W,ArcadeTable:{watch(read){table=read}},
    document:{querySelector:node,addEventListener:node('doc').addEventListener},
    window:{ArcadeSolo:{active(v){active=v}},addEventListener:node('win').addEventListener},
    localStorage:{
      getItem(k){if(blocked)throw Error();return storage.get(k)??null},
      setItem(k,v){if(blocked)throw Error();storage.set(k,v)}
    },
    setTimeout(fn){timer=fn;return 1},clearTimeout(){timer=null}
  };
  const src=require('node:fs').readFileSync(require.resolve('../release/public/wakeng/game.js'),'utf8');
  context.Cards=require('./deck-fixture.cjs')('wakeng',context.window);
  require('node:vm').runInNewContext(src,context);
  return {node,listeners,storage,table,get summary(){return summary},get active(){return active},get timer(){return timer},
    click(cmd,card){listeners.click({target:{closest:()=>({dataset:{do:cmd,card}})}})}};
}
test('电脑定时器在失焦时停止，手动恢复，拒写仍能页内续玩和重开',()=>{
  const ui=controller(true);
  ui.click('tableblind');ui.click('quick');ui.click('bid0');
  assert.ok(ui.timer);assert.equal(ui.active,true);
  ui.listeners.blur();
  assert.equal(ui.timer,null);assert.equal(ui.active,false);
  assert.equal(ui.node('#board').innerHTML,'');
  ui.click('back');assert.ok(ui.timer);
  ui.listeners['arcade-pause']();ui.click('menu');
  assert.match(ui.node('#warning').textContent,/写入失败/);
  assert.match(ui.node('#saves').innerHTML,/继续单局/);
  ui.click('resume1');assert.ok(ui.timer);
  ui.click('pause');ui.click('restart');ui.click('launch');
  assert.match(ui.node('#moves').innerHTML,/黑挖 4 分/);
});
test('同屏交接隐藏手牌，通过提示、出牌与过完成结算并进入下一局',()=>{
  const ui=controller();ui.click('share');ui.click('series');
  const saved=()=>W.restore(ui.storage.get('wakeng.v1.6'));
  for(let n=0;n<162;n++){
    const s=saved().games[0];
    if(s.phase==='end')break;
    assert.equal(ui.active,false);
    assert.equal(ui.node('#board').innerHTML,'');
    ui.click('reveal');assert.equal(ui.active,true);
    if(s.phase==='bid')ui.click('bid3');
    else if(W.advice(W.view(s)).moves.length){
      ui.click('hint');ui.click('play');
    }else ui.click('pass');
  }
  assert.equal(saved().games[0].phase,'end');
  assert.match(ui.node('#sheet').innerHTML,/累计/);
  assert.equal(ui.active,false);
  ui.click('next');assert.equal(saved().games.length,2);
});
test('牌谱只在定主后展示四张坑牌，黑挖不提前发牌',()=>{
  const ui=controller();
  ui.click('tableblind');ui.click('quick');ui.click('log');
  assert.match(ui.node('#sheet').innerHTML,/尚未开坑/);
  assert.equal(W.restore(ui.storage.get('wakeng.v1.1')).games[0].deck,null);
  ui.click('back');ui.click('bid4');ui.click('log');
  const s=W.restore(ui.storage.get('wakeng.v1.1')).games[0];
  assert.equal(s.hands[0].length,20);
  assert.match(ui.node('#sheet').innerHTML,/每份 4 分/);
  for(const c of s.pit)assert.ok(ui.node('#sheet').innerHTML.includes(W.label(c)));
  assert.equal(ui.timer,null);
});
test('桌心在黑挖前不摆牌，叫分只露牌背，开坑后显示坑牌、身份和累计分',()=>{
  const ui=controller();
  ui.click('tableblind');ui.click('quick');
  const center=()=>ui.node('#board').innerHTML.split('class="center"')[1].split('class="desk"')[0];
  assert.doesNotMatch(center(),/gdy-face|gdy-back/);
  ui.click('pause');ui.click('menu');ui.click('tablexian');ui.click('share');ui.click('series');ui.click('reveal');
  assert.equal(center().match(/<gdy-back/g)?.length,4);
  assert.doesNotMatch(center(),/gdy-face/);
  ui.click('bid3');ui.click('reveal');
  assert.equal(center().match(/<gdy-face/g)?.length,4);
  assert.match(center(),/坑主.*3 分/);
  assert.deepEqual(ui.table().scores,[0,0,0]);
  assert.equal(ui.table().info(ui.table().state.owner),'坑主');
});
test('单人六局赛结算传递真实累计，单局不重复展示',()=>{
  for(const rounds of [6,1]){
    const m=W.match('xian',rounds,false,deck);
    for(let i=0;i<(rounds===6?2:1);i++){
      if(i)W.advance(m,deck);
      const s=m.games.at(-1);
      while(s.phase!=='end')W.act(s,s.phase==='bid'?3:W.robot(W.view(s)));
    }
    const save=JSON.parse(W.encode(m));
    save.games.at(-1).actions.pop();
    const ui=controller(false,new Map([['wakeng.v1.'+rounds,JSON.stringify(save)]]));
    ui.click('resume'+rounds);ui.click('hint');ui.click('play');
    assert.match(ui.node('#sheet').innerHTML,/首先出完/);
    assert.deepEqual(ui.summary?.totals,rounds===6?[12,-6,-6]:undefined);
    assert.equal(ui.node('#sheet').innerHTML.includes('<th>累计</th>'),rounds===6);
  }
});
