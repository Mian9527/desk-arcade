'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../release/public/changma/rules.js');
const waiting=[0,1,2,3,4,5,9,10,11,18,19,20,7];
function game(mode='double'){
  const s=M.start(mode,1,1,57);
  s.hands=[[...waiting,8],...[1,2,3].map(()=>[0,0,2,2,4,4,6,6,9,10,12,13,19])];
  s.bonuses=[[],[],[],[]];
  s.last=8;
  return s;
}
function act(s,type,t){
  const i=M.options(s).findIndex(a=>a.type===type&&(t===undefined||a.t===t));
  assert.ok(i>=0,type+' '+s.phase+' '+JSON.stringify(M.options(s)));
  M.step(s,i);
}
function verify(s){
  const tiles=[...s.wall,...s.hands.flat(),...s.pond.flat(),...s.melds.flat(1).flatMap(g=>g.tiles),...(s.wall.length?s.result?.birds||[]:[])];
  // Sea birds reference the river. An ordinary last draw can leave one actual bird.
  if(s.result?.birds.length&&!s.wall.length&&!s.sea) tiles.push(...s.result.birds);
  assert.deepEqual(M.sort(tiles),Array.from({length:108},(_,i)=>Math.floor(i/4)));
  assert.equal(s.scores.reduce((a,b)=>a+b),0);
  if(s.phase!=='end') for(let i=0;i<4;i++){
    const total=s.hands[i].length+3*s.melds[i].length;
    const extra=(s.phase==='turn'&&s.actor===i)||(s.pending?.reason==='rob'&&s.pending.from===i);
    assert.equal(total,13+Number(extra));
  }
}
test('二五八将与例外、跨门不能组成顺子、全求人须明组',()=>{
  assert.deepEqual(M.waits(waiting),[7]);
  assert.equal(M.win(waiting.slice(0,-1).concat(6,6)),null);
  assert.equal(M.win([7,8,9,0,1,2,12,13,14,21,22,23,4,4]),null);
  assert.equal(M.win([0,0,0,9,9,9,11,11,11,20,20,20,8,8]).big,1);
  assert.equal(M.win([0,0,0,0,1,1,2,2,3,3,4,4,5,5]).big,3);
  assert.deepEqual(M.win([1,1,4,7,7,10,10,13,13,16,19,22,25,25]).tags,['将将胡']);
  const g=[0,3,9,18].map(i=>({kind:'chi',tiles:[i,i+1,i+2]}));
  assert.deepEqual(M.win([6,6],g).tags,['全求人']);
  g[0]={kind:'dark',tiles:[0,0,0,0]};
  assert.equal(M.win([6,6],g),null);
});
test('起手四项及三同，单鸟起手不追鸟，双鸟逐笔翻倍',()=>{
  const h=[0,0,0,0,2,2,2,3,3,6,6,8,8];
  assert.deepEqual(M.opening(h,'double'),['四喜','板板胡','缺一色','六六顺']);
  const triple=[0,0,9,9,18,18,2,3,4,5,6,7,8];
  for(const mode of ['double','single']){
    assert.equal(M.opening(triple,mode).includes('三同'),mode==='single');
    const s=game(mode);
    s.bonuses[1]=['缺一色'];
    s.wall=[1,5,8];s.hands[0]=waiting.concat(7);s.last=7;
    act(s,'win');
    assert.equal(s.result.rows[0].amount,mode==='double'?8:2);
    assert.deepEqual(s.result.hits,mode==='double'?[1,1]:[1]);
    assert.deepEqual(s.result.awards[0].tags,['天胡']);
    assert.equal(s.result.rows[3].amount,mode==='double'?28:14);
  }
});
test('上家可吃，其余不可吃，碰优先于吃，吃碰后不能直接胡',()=>{
  const s=game();
  s.hands[1]=[6,7,...waiting.slice(0,11)];
  s.hands[2]=[8,8,6,7,1,3,4,12,12,18,21,24,26];
  act(s,'out',8); act(s,'chi');
  assert.equal(s.actor,2);
  assert.ok(!M.options(s).some(a=>a.type==='chi'));
  act(s,'pong');
  assert.equal(s.actor,2);assert.equal(s.draw,'claim');
  assert.ok(M.options(s).every(a=>a.type==='out'));
  assert.equal(s.pond[0].length,0);
});
test('一炮多响，地胡仅庄家首打，只有放炮者付分',()=>{
  const s=game();
  s.hands[1]=waiting.slice();s.hands[2]=waiting.slice();
  act(s,'out',7);act(s,'win');act(s,'win');
  assert.deepEqual(s.result.awards.map(w=>w.i),[1,2]);
  assert.ok(s.result.rows.every(r=>r.by===0&&r.label==='地胡'));
  assert.equal(s.result.dealer,0);
});
test('暗杠双开中两张、单鸟只开一张，补走不同墙端',()=>{
  for(const mode of ['double','single']){
    const setup=()=>{
      const s=game(mode);
      s.hands[0]=[12,12,12,12,...waiting.slice(3)];
      s.last=12;
      return s;
    };
    const s=setup();s.wall=Array(15).fill(7);
    act(s,'kong');
    assert.equal(s.result.awards[0].big,mode==='double'?2:1);
    const b=setup();b.wall=[6,7,8];
    act(b,'supply');assert.equal(b.last,mode==='double'?8:6);
    assert.equal(b.locked[0],false);
    const k=setup();k.wall=Array(15).fill(8);
    act(k,'kong');assert.ok(k.locked[0]);
    assert.equal(k.pond[0].length,M.tables[mode].flip);
    k.phase='turn';k.actor=0;k.hands[0].push(8);k.last=8;
    assert.deepEqual(M.options(k),[{type:'out',t:8}]);
  }
});
test('杠上炮与抢加杠都只收一家的分，抢成功保留原碰',()=>{
  const s=game(); s.hands[0]=[12,12,12,12,...waiting.slice(3)];
  s.hands[1]=waiting.slice(0,-1).concat(4);s.wall=Array(15).fill(4);
  act(s,'kong');act(s,'win');
  assert.equal(s.result.rows[0].label,'双杠上炮');
  const b=game();b.hands[0]=[7,...waiting.slice(3)];
  b.melds[0]=[{kind:'pong',tiles:[7,7,7]}];b.hands[1]=waiting.slice();
  act(b,'supply');act(b,'win');
  assert.equal(b.result.rows[0].label,'抢杠胡');
  assert.equal(b.melds[0][0].kind,'pong');
});
test('漫游海底，自摸和点炮用海底作鸟，四过保留起手分',()=>{
  const setup=()=>{
    const s=game();
    s.wall=[7];s.hands[0][12]=6;
    act(s,'out',8);
    assert.equal(s.phase,'sea');
    return s;
  };
  const s=setup();s.hands[2]=waiting.slice();act(s,'pass');act(s,'take');
  assert.equal(s.result.awards[0].tags[0],'海底捞月');
  assert.deepEqual(s.result.hits,[3]);
  const b=setup();b.hands[2]=waiting.slice();act(b,'take');act(b,'win');
  assert.equal(b.result.rows[0].label,'海底炮');assert.equal(b.result.from,1);
  const d=setup(); d.bonuses[0]=['四喜'];
  for(let j=0;j<4;j++) act(d,'pass');
  assert.deepEqual(d.scores,[6,-2,-2,-2]);assert.equal(d.result.dealer,1);
});
test('电脑只能根据自己的手牌和明牌决策',()=>{
  const s=M.start('double',1,1,163),v=M.view(s);
  s.wall.reverse(); [s.hands[1],s.hands[2]]=[s.hands[2],s.hands[1]];
  assert.deepEqual(M.view(s),v);
  assert.equal(M.advise(v),M.advise(M.view(s)));
  assert.throws(()=>M.step(s,-1));
  assert.equal(s.log.length,0);
});
test('随机合法走完多桌八局，守恒、续玩、坏档与重开',()=>{
  let state=31337;
  for(let i=0;i<6;i++){
    const s=M.start(i%2?'double':'single',8,1+i%2,i+17);
    while(s.phase!=='end'||s.round<8){
      verify(s);
      const a=M.options(s);
      assert.ok(a.length&&s.log.length<2500);
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      M.step(s,state%a.length);
      if(s.log.length===72) assert.deepEqual(M.load(M.save(s)),s);
    }
    verify(s);assert.equal(s.history.length,8);
    assert.deepEqual(M.load(M.save(s)),s);
    assert.equal(M.load(M.save(s)+'!'),null);
    const fresh=M.start(s.mode,8,s.humans,s.seed);
    assert.equal(fresh.log.length,0);assert.equal(fresh.round,1);
  }
  for(const bad of [null,'','{}','1|[0]', 'x'.repeat(20001)]) assert.equal(M.load(bad),null);
});
test('电脑策略实战可胡牌并完成短局',()=>{
  let wins=0;
  for(let i=1;i<=6;i++){
    const s=M.start(i%2?'double':'single',1,1,i);
    while(s.phase!=='end'){
      verify(s);
      assert.ok(s.log.length<300);M.step(s,M.advise(M.view(s)));
    }
    verify(s);wins+=s.result.awards.length;
    assert.deepEqual(M.options(s),[]);
  }
  assert.ok(wins>=3);
});
test('同屏电脑回合读档与暂停均先遮挡手牌，确认后仅展示当前玩家',()=>{
  const s=M.start('double',1,2,163);
  while(s.actor<2){
    const i=M.options(s).findIndex(a=>a.type==='out'||a.type==='pass');
    assert.ok(i>=0);
    M.step(s,i);
  }
  const stage={contains:()=>true,querySelectorAll:()=>[]},bar={};
  let click;
  const document={
    getElementById:id=>id==='stage'?stage:bar,
    addEventListener:(type,fn)=>{if(type==='click') click=fn;}
  };
  const sandbox={document,Changma:M,clearTimeout(){},setTimeout(){},
    window:{MJTiles:require('./helpers/mahjong-faces.cjs'),addEventListener(){},scrollTo(){}},
    localStorage:{getItem:key=>key==='changma.v1.1'?M.save(s):null}
  };
  const code=require('node:fs').readFileSync(require.resolve('../release/public/changma/game.js'),'utf8');
  require('node:vm').runInNewContext(code,sandbox);
  const command=cmd=>click({target:{closest:()=>({dataset:{cmd}})}});
  const link={dataset:{},hasAttribute:()=>false,focus(){focused=true;}};
  let dialog,focused;
  document.body={append:el=>{dialog=el;}};
  document.getElementById=id=>id==='stage'?stage:id==='bar'?bar:dialog;
  const cancel={},exit={};
  document.createElement=()=>({
    setAttribute(){},querySelectorAll:()=>[cancel,exit],
    showModal(){this.open=true;},close(){this.onclose();},remove(){dialog=null;}
  });
  function checkReturn(guarded){
    const before=stage.innerHTML;
    let blocked=false;
    focused=false;
    click({button:0,target:{closest:selector=>selector.startsWith('header')?link:null},preventDefault(){blocked=true;}});
    assert.equal(blocked,guarded);
    if(guarded){
      assert.ok(dialog.open);
      cancel.onclick();
      assert.ok(focused);
      assert.equal(dialog,null);
      assert.equal(stage.innerHTML,before);
      assert.doesNotMatch(stage.innerHTML,/class="rack"/);
    }
  }
  checkReturn(false);
  for(const cmd of ['load1','resume']){
    command(cmd);
    assert.match(stage.innerHTML,/请交给 玩家甲/);
    assert.doesNotMatch(stage.innerHTML,/class="rack"/);
    checkReturn(true);
    command('reveal');
    checkReturn(false);
    const rack=stage.innerHTML.split('class="rack">')[1];
    assert.deepEqual([...rack.matchAll(/<button [^>]*aria-label="([^"]+)"/g)].map(m=>m[1]),s.hands[0].map(M.name));
    command('pause');
    checkReturn(true);
  }
});
