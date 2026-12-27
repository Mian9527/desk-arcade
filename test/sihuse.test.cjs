'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/sihuse/engine.js');
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
function checkDeck(s) {
  const all=s.stock.concat(s.players.flatMap(p=>[...p.hand,...p.river,...p.melds.flatMap(g=>g.cards)]));
  if(s.offer) all.push(s.offer.card);
  const count=Array(28).fill(0);
  for(const x of all) count[x]++;
  assert.deepEqual(count,Array(28).fill(4));
}
function offer(mode,hands,card,draw=false) {
  const s=E.start(mode,4,1,random(47));
  s.players.forEach((p,i)=>p.hand=hands[i]);
  s.phase='offer'; s.offer={from:0,card,draw};
  return s;
}
function finish(s,choose) {
  for(let k=0;!s.result;k++){
    assert.ok(k<350,'推进超限');
    const t=E.turn(s);
    assert.ok(t.moves.length>0);
    const m=t.seat<0?t.moves[0]:choose(t);
    E.play(s,m.id);
    checkDeck(s);
  }
  assert.equal(E.turn(s),null);
  assert.equal(s.result.delta.reduce((a,b)=>a+b),0);
  if(s.result.winner>=0) {
    assert.equal(E.total(s.result.groups),s.result.hu);
    assert.equal(s.result.groups.flatMap(g=>g.cards).length,21);
    assert.ok(E.qualifies(s.result.hu,s.mode));
  } else assert.equal(s.stock.length,0);
}
test('112 张、人数和庄家，禁止将帅出牌与非法操作',()=>{
  for(const n of [2,3,4]) {
    const s=E.start('tw',n,1,random(n));
    checkDeck(s);
    assert.equal(s.players[0].hand.length,21);
    assert.ok(s.players.slice(1).every(p=>p.hand.length===20));
    assert.equal(s.stock.length,111-n*20);
    assert.ok(E.turn(s).moves.every(m=>!E.general(m.card)));
    const before=E.encode(s);
    for(const id of ['d0','d7','d14','d21','pass','draw','win']) assert.throws(()=>E.play(s,id));
    assert.equal(E.encode(s),before);
  }
  assert.throws(()=>E.start('km',3));
});
test('同色宫组、车马炮、异色兵及拆分冲突',()=>{
  for(const [hand,tw,km] of [
    [[0,1,2],2,1],[[0],1,1],[[10,11,12],1,1],[[6,13,20],3,1],[[6,13,20,27],5,2],
    [[3,3],0,0],[[6,6],0,0],[[22,22,22],3,3],[[8,8,8,8],8,8],[[14,14,14,14],6,8],
    [[0,1,2,1,1,1],5,4],[[6,6,13,13,20,27],6,2]
  ]){
    for(const [mode,value] of [['tw',tw],['km',km]]) {
      const a=E.analyze(hand,mode);
      assert.deepEqual(a.loose,[]);
      assert.equal(a.hu,value,mode+' '+hand);
      assert.deepEqual(a.groups.flatMap(g=>g.cards).sort(),hand.slice().sort());
    }
  }
  assert.equal(E.analyze([0,8,2]).loose.length,2);
  assert.equal(E.analyze([3,11,5]).loose.length,3);
});
test('单胡与十胡门槛，来牌按明组，接翻计分',()=>{
  assert.equal(E.qualifies(8,'km'),false);
  assert.ok(E.qualifies(1,'km'));
  assert.equal(E.qualifies(9,'tw'),false);
  assert.ok(E.qualifies(10,'tw'));
  const hand=[1,1,1,1,2,2,0,3,3];
  assert.equal(E.winning(hand,'tw',[],3).hu,10);
  assert.equal(E.winning(hand.concat(3),'tw').hu,12);
  assert.equal(E.winning(hand.filter(c=>c!==0),'tw',[],3),null);
  const s=offer('tw',[[10],hand,[3,4],[12]],3,true);
  E.play(s,'win');
  assert.equal(s.result.method,'接翻');
  assert.deepEqual(s.result.delta,[-1,3,-1,-1]);
  const k=offer('km',[[3,4],[12],[10],[9]],5,true);
  E.play(k,'win');
  assert.equal(k.result.method,'自摸');
  assert.deepEqual(k.result.delta,[12,-4,-4,-4]);
});
test('下家吃与跨座碰优先级，过碰后恢复吃，弃牌人不能反接',()=>{
  const s=offer('tw',[[3,4],[3,4,9],[3,4,10],[5,5,11]],5);
  assert.deepEqual(E.responses(s,0),[]);
  assert.deepEqual(E.responses(s,2),[]);
  assert.equal(E.turn(s).seat,3);
  assert.equal(E.turn(s).moves[0].kind,'peng');
  E.play(s,'pass');
  const t=E.turn(s);
  assert.equal(t.seat,1);
  E.play(s,t.moves[0].id);
  assert.deepEqual(s.players[1].hand,[9]);
  assert.equal(s.players[1].melds[0].hu,1);
  assert.deepEqual(E.turn(s).moves.map(m=>m.id),['d9']);
});
test('翻将必收、无牌可打不接，台湾强杠与金门选杠、吃对差异',()=>{
  const s=offer('tw',[[1,8],[10],[11],[12]],0,true);
  assert.deepEqual(E.turn(s).moves.map(m=>m.kind),['take']);
  E.play(s,E.turn(s).moves[0].id);
  assert.equal(s.players[0].melds[0].hu,1);
  const no=offer('tw',[[7],[9],[10],[11]],0,true);
  assert.equal(E.turn(no).moves[0].kind,'sink');
  for(const mode of ['tw','km']){
    const g=offer(mode,[[1],[2],[3,3,3,9],[12]],3);
    assert.equal(E.turn(g).moves[0].group.hu,6);
    assert.equal(E.turn(g).moves.some(m=>m.kind==='pass'),mode==='km');
    const p=offer(mode,[[1],[3,9],[4],[5]],3);
    assert.equal(E.responses(p,1).some(m=>m.kind==='pair'),mode==='km');
  }
});
test('电脑只使用本人手牌及公开牌，暗牌互换不改变建议',()=>{
  const s=E.start('tw',4,1,random(15));
  const v=E.view(s,0), t=E.turn(s);
  assert.deepEqual(Object.keys(v).sort(),['hand','melds','mode','seen']);
  [s.stock[1],s.players[1].hand[0]]=[s.players[1].hand[0],s.stock[1]];
  assert.deepEqual(E.view(s,0),v);
  assert.deepEqual(E.recommend(v,t.moves),E.recommend(E.view(s,0),t.moves));
});
test('末张无人接则流局，清零，不能多打一局',()=>{
  const s=offer('tw',[[2],[4],[8],[10]],1,true);
  s.stock=[];E.play(s,'sink');
  assert.equal(s.result.winner,-1);
  assert.deepEqual(E.scores(s),[0,0,0,0]);
  assert.throws(()=>E.advance(s));
});
test('随机合法出牌推进，覆盖四种桌型',()=>{
  const rng=random(298);
  for(const [mode,n] of [['tw',2],['tw',3],['tw',4],['km',4]]) for(let i=0;i<3;i++){
    const s=E.start(mode,n,1,rng);
    finish(s,t=>t.moves[Math.floor(rng()*t.moves.length)]);
    assert.deepEqual(E.restore(E.encode(s)),s);
  }
});
test('八局轮庄，建议对战可胡、结算守恒、可重开',()=>{
  const rng=random(39);
  let s=E.start('tw',4,8,rng);
  for(let i=0;i<8;i++){
    assert.equal(s.dealer,i%4);
    finish(s,t=>E.recommend(E.view(s,t.seat),t.moves));
    assert.equal(E.scores(s).reduce((a,b)=>a+b),0);
    if(i<7) s=E.advance(s,rng);
  }
  assert.ok(s.history.some(h=>h.winner>=0));
  assert.deepEqual(E.restore(E.encode(s)),s);
  assert.throws(()=>E.advance(s));
  const fresh=E.start('tw',4,8,rng);
  assert.deepEqual(fresh.history,[]);
  assert.notDeepEqual(s.records[0].deck,fresh.records[0].deck);
});
test('中途存档可回放，拒绝损坏牌序、越权动作及错误版本',()=>{
  const s=E.start('km',4,8,random(23));
  E.play(s,E.turn(s).moves[0].id);
  assert.deepEqual(E.restore(E.encode(s)),s);
  for(const text of ['{','null','{}',' '.repeat(60001)]) assert.equal(E.restore(text),null);
  for(const change of [o=>o.version++,o=>o.records[0].deck.fill(0),o=>o.records[0].actions.push('d28'),o=>o.n=2]){
    const o=JSON.parse(E.encode(s));change(o);
    assert.equal(E.restore(JSON.stringify(o)),null);
  }
});

test('命令行模拟事件，拒写仍能开局、暂停、恢复与回到茶楼',()=>{
  const fs=require('node:fs'),vm=require('node:vm');
  const hooks={},nodes={},active=[];
  const on=(type,fn)=>{hooks[type]=fn};
  function node(id){
    return nodes[id]??={querySelector:()=>({focus(){}}),contains:()=>true,focus(){}};
  }
  const document={getElementById:node,addEventListener:on,querySelector:()=>null,hidden:false};
  const window={addEventListener:on,ArcadeSolo:{active:v=>active.push(v)}};
  const ctx=vm.createContext({document,window,setTimeout:()=>1,clearTimeout(){},
    localStorage:{getItem:()=>'{',setItem(){throw Error('full')}}});
  vm.runInContext('Math.random=()=>0.314',ctx);
  for(const f of ['engine','game']){
    vm.runInContext(fs.readFileSync(require.resolve('../release/public/sihuse/'+f+'.js'),'utf8'),ctx);
    if(f==='engine') window.Sihuse=ctx.Sihuse;
  }
  const click=act=>{
    const target={dataset:{act},closest:()=>target};
    hooks.click({target});
  };
  assert.match(nodes.warning.textContent,/损坏/);
  click('km');click('new8');
  assert.match(nodes.warning.textContent,/失败/);
  assert.equal(active.at(-1),true);
  click('hint');click('sort');
  for(const name of ['blur','arcade-pause','visibilitychange']){
    document.hidden=name==='visibilitychange';hooks[name]();
    assert.equal(active.at(-1),false);
    assert.match(nodes.shade.innerHTML,/继续游戏/);
    document.hidden=false;hooks.visibilitychange();
    assert.equal(active.at(-1),false);
    click('close');assert.equal(active.at(-1),true);
  }
  click('hint');
  const board=nodes.table.innerHTML;
  assert.match(board,/aria-pressed="true"/);
  click('pause');click('menu');
  assert.match(nodes.shade.innerHTML,/本页.*继续八局赛/);
  assert.equal(nodes.table.inert,true);
  assert.equal(active.at(-1),false);
  click('close');
  assert.match(nodes.shade.innerHTML,/继续游戏/);
  assert.equal(nodes.table.inert,true);
  click('close');
  assert.equal(nodes.table.innerHTML,board);
  assert.equal(active.at(-1),true);
  click('pause');click('menu');click('leave');
  assert.equal(nodes.shade.hidden,true);
  assert.match(nodes.table.innerHTML,/继续八局赛/);
  assert.equal(active.at(-1),false);
  click('resume8');assert.equal(active.at(-1),true);
});
