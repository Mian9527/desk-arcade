'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../release/public/paohuzi/engine.js');
const {group,deal,play,legal,score,winning,view,advisor,restore}=E;
const same=(k,c)=>group(k,Array(['跑','提'].includes(k)?4:3).fill(c));
const loose=(h=[],ms=[])=>({h,ms,ban:[],river:[]});
const noXi=[3,4,5].map(c=>group('组',[c,c+1,c+2]));
const deck=Array.from({length:80},(_,i)=>i>>2);
const cards=p=>[...p.h,...p.ms.flatMap(m=>m.a)];
const order=h=>h.slice().sort((a,b)=>a-b);
function check(s){
  const all=s.deck.concat(s.ps.flatMap(p=>[...cards(p),...p.river]),s.offer?[s.offer.c]:[]);
  assert.deepEqual(order(all),deck);
  if(!s.result)assert.ok(legal(s).length,'stuck '+s.seed+' / '+s.phase);
  for(const p of s.ps){
    assert.ok(p.ms.length<=7);
    assert.equal(p.h.some((v,i)=>p.h[i+2]===v),false);
  }
}
function checkEnd(s){
  const r=s.result;
  assert.equal(r.delta.reduce((a,b)=>a+b),0);
  if(r.w){
    const {winner:i,ctx,w}=r;
    const held=cards(s.ps[i]);
    if(!ctx.sky)held.push(ctx.c);
    assert.deepEqual(order(w.ms.flatMap(m=>m.a)),order(held));
    assert.equal(w.ms.length,7);
    assert.equal(w.ms.filter(m=>m.k==='将').length,Number(w.ms.some(m=>m.a.length===4)));
    assert.ok(w.raw>=E.tables[s.rule].min||s.rule==='chen'&&w.raw===0);
    assert.ok(r.delta[i]>0);
    if(ctx.shot)assert.equal(r.delta[(6-i-ctx.from)%3],0);
  }else {assert.equal(s.deck.length,0);assert.deepEqual(r.delta,[0,0,0])}
}
test('80 张、红字、庄闲配额、坎提锁定与二提暗补',()=>{
  assert.equal(E.text(E.names.map((_,i)=>i).filter(E.red)),'二七十贰柒拾');
  const s=deal('chen',913,2);check(s);
  const sizes=s.ps.map(p=>cards(p).length-Math.max(0,p.ms.filter(m=>m.k==='提').length-1));
  assert.deepEqual(sizes,[20,20,21]);
  assert.ok(cards(s.ps[2]).includes(s.bright));
  assert.equal(s.deck.length+s.ps.reduce((sum,p)=>sum+cards(p).length,0),80);
  assert.throws(()=>play(s,-1));assert.throws(()=>play(s,1.1));
});
test('比牌必须全部摆出，支持二次比，不能吃尽无牌可出',()=>{
  const x=E.eats([0,1,2,6,9,8],1);
  assert.ok(x.some(a=>a.ms.map(m=>E.text(m.a)).join('/')==='一二三/二七十'));
  assert.ok(x.every(a=>a.h.length===1&&a.h[0]===8));
  assert.deepEqual(E.eats([0,1,2,4],1),[]);
  assert.deepEqual(E.eats([0,2],1),[]);
  assert.ok(E.eats([1,1,0,2,6,9,11,11,8],1).some(a=>a.ms.length===3));
  assert.ok(E.eats([12,12,7],2).some(a=>E.text(a.ms[0].a)==='三叁叁'));
  assert.equal(E.eats([8,9,12],0).length,0);
});
test('碰偎提跑、忍碰后臭偎、明碰不能跑手打牌',()=>{
  const p=loose([3,3,5]);
  assert.equal(E.forced(p,3,true,true).type,'偎');
  p.ban.push(3);assert.equal(E.forced(p,3,true,true).type,'臭偎');
  for(const k of ['坎','偎','臭偎','碰']){
    const q=loose([],[same(k,12)]);
    assert.equal(E.forced(q,12,true,true).type,k==='碰'?'跑':'提');
    assert.equal(E.forced(q,12,false,true).type,'跑');
    assert.equal(E.forced(q,12,false,false)?.type,k==='碰'?undefined:'跑');
  }
  assert.deepEqual(['碰','偎','提','跑'].map(k=>[same(k,1).xi,same(k,11).xi]),[[1,3],[3,6],[9,12],[6,9]]);
});
function arranged(players,c,rule='chang'){
  const s=deal(rule,71239);
  Object.assign(s,{ps:players,phase:'draw',actor:0,deck:[18,17,c],offer:null});
  return s;
}
test('应牌顺序、过张、跟吃限制和重跑免打',()=>{
  const s=arranged([loose([0,2,5]),loose([6,9,7]),loose([1,1,8])],1);
  play(s,0);assert.equal(s.actor,2);assert.equal(legal(s)[0].type,'碰');
  play(s,1);assert.ok(s.ps[2].ban.includes(1));assert.equal(s.actor,0);
  play(s,legal(s).length-1);assert.equal(s.actor,1);
  play(s,0);assert.equal(s.phase,'discard');assert.deepEqual(legal(s),[{type:'打',c:7}]);
  const t=arranged([loose([2,2,7]),loose([1,3,4]),loose()],2);
  play(t,0);assert.deepEqual(legal(t).map(a=>a.type),['偎']);
  const u=arranged([loose([1,9]),loose([4,8],[same('提',0),same('坎',6)]),loose()],6);
  play(u,0);play(u,0);
  assert.equal(u.phase,'draw');assert.equal(u.actor,2);assert.equal(u.ps[1].ms[1].k,'跑');
  const b=arranged([loose([1]),loose([3,8]),loose([0,2,6])],9);
  b.phase='discard';play(b,0);assert.equal(b.phase,'draw');assert.equal(b.actor,1);
});
test('七门、只在跑提后用将、三桌起息、二七十、毛胡和名堂',()=>{
  const nine=[same('坎',10),group('吃',[1,6,9]),...noXi,group('组',[16,17,18]),group('组',[15,16,17])];
  assert.equal(score('chen',nine,{self:true}).unit,2);
  assert.equal(score('heng',nine,{}),null);assert.equal(score('chang',nine,{}),null);
  const ten=[...nine.slice(0,6),same('碰',8)];
  const r=score('heng',ten,{c:8,self:true});
  assert.equal(r.base,3);assert.equal(r.tun,6);assert.equal(r.unit,12);
  const zero=[...noXi,...noXi,group('吃',[17,18,19])];
  assert.equal(score('chen',zero,{self:true}).unit,3);
  assert.equal(score('heng',zero,{}),null);
  const fifteen=[...nine.slice(0,6),group('组',[11,16,19])];
  assert.equal(score('chang',fifteen,{self:true}).tun,2);
  assert.equal(score('chang',fifteen,{shot:true}),null);
  const p=loose([7],[same('提',10),...noXi,group('组',[11,16,19]),group('组',[17,18,19])]);
  assert.equal(winning('chang',p,{c:7}).ms.at(-1).k,'将');
  p.ms[0]=same('坎',10);assert.equal(winning('chen',p,{c:7}),null);
  assert.equal(score('chen',nine.slice(1),{}),null);
});
test('同一张手打牌，常德不能接炮，衡阳包两份，郴州三倍独付',()=>{
  for(const rule of Object.keys(E.tables)){
    const p=loose([1,6],[same('坎',10),same('坎',12),...noXi,group('组',[13,14,15])]);
    const s=arranged([loose([9]),p,loose()],4,rule);
    s.phase='discard';s.drops=1;play(s,0);
    if(rule==='chang'){assert.notEqual(s.phase,'win');continue}
    assert.equal(s.phase,'win');play(s,0);
    const points=rule==='chen'?9:8;
    assert.deepEqual(s.result.delta,[-points,points,0]);
    checkEnd(s);
  }
});
test('改变暗牌、未翻牌和对手暗坎不会改变 AI 视图与决策',()=>{
  const s=deal('chen',71239),a=legal(s),v=view(s),i=advisor(v,a);
  const copy=structuredClone(s);
  copy.deck.reverse();copy.ps[1].h.reverse();copy.ps[1].ms.push(same('坎',8));
  copy.ps[2].h.fill(9);
  assert.deepEqual(view(copy),v);
  assert.equal(advisor(view(copy),legal(copy)),i);
  assert.deepEqual(view(s),v);
});
test('随机合法整局逐步验证守恒、终止、胜负及荒庄',()=>{
  let random=137,won=0,draw=0;
  const hit=new Set();
  for(const rule of Object.keys(E.tables))for(let k=0;k<60;k++){
    const s=deal(rule,10051+k,k%3);
    check(s);
    while(!s.result){
      assert.ok(s.moves.length<220);
      const moves=legal(s);
      random=(Math.imul(random,1664525)+1013904223)>>>0;
      const i=Math.floor(random/4294967296*moves.length);
      hit.add(moves[i].type);play(s,i);check(s);
    }
    checkEnd(s);if(s.result.w)won++;else draw++;
  }
  assert.ok(won&&draw);
  for(const k of ['打','过','吃','碰','偎','提','跑','胡'])assert.ok(hit.has(k),k);
});
test('九局 AI 完赛、断点复盘、累计分、连庄、重开和损坏存档',()=>{
  const data={version:1,rule:'chen',limit:9,rounds:[]},totals=[0,0,0];
  let dealer=0;
  for(let k=0;k<9;k++){
    const s=deal(data.rule,71239+k,dealer);
    data.rounds.push({seed:s.seed,moves:s.moves});
    while(!s.result){
      if(s.moves.length===3)assert.deepEqual(restore(JSON.stringify(data)).s,s);
      assert.ok(s.moves.length<220);
      play(s,advisor(view(s),legal(s)));
    }
    checkEnd(s);if(s.result.winner>=0)dealer=s.result.winner;
    s.result.delta.forEach((v,i)=>totals[i]+=v);
  }
  const saved=JSON.stringify(data);
  const restored=restore(saved);
  assert.deepEqual(restored.totals,totals);assert.equal(restored.history.length,9);
  const next=deal('chen',98789);assert.deepEqual(next.moves,[]);assert.equal(next.result,null);
  assert.notDeepEqual(next.deck,restored.s.deck);
  for(const raw of ['{','null','{}',saved.replace('chen','unknown'),saved.replace('"moves":[','"moves":[-1,')])
    assert.throws(()=>restore(raw));
});

test('本地拒写时可继续，暂停信号须手动恢复，重开需确认（Node 事件桩）',()=>{
  const fs=require('node:fs'),vm=require('node:vm');
  const events={},nodes={},active=[];
  const on=(k,f)=>{events[k]=f};
  const get=k=>nodes[k]??={classList:{add(){},remove(){}},contains:()=>true,
    addEventListener:on,showModal(){this.open=true},close(){this.open=false}};
  const document={addEventListener:on,querySelector:get,hidden:false};
  const window={addEventListener:on,Pao:E,ArcadeSolo:{active:b=>active.push(b)}};
  const localStorage={getItem:k=>k.endsWith('v1')?'{':'off',setItem(){throw Error('quota')}};
  const ctx={window,document,localStorage,clearTimeout(){},setTimeout(){},
    Math:Object.assign(Object.create(Math),{random:()=>71239/4294967296})};
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/paohuzi/game.js'),'utf8'),ctx);
  const click=(act,extra={})=>events.click({target:{closest:()=>({dataset:{act,...extra}})}});
  const app=get('#app'),sheet=get('#sheet');
  assert.match(app.innerHTML,/快速一局/);
  click('series');assert.equal(active.at(-1),true);
  assert.match(app.innerHTML,/未写盘/);
  click('sort');click('hint');assert.match(app.innerHTML,/建议打出/);
  events['arcade-pause']();assert.equal(active.at(-1),false);
  click('resume');events.blur();assert.equal(active.at(-1),false);
  click('resume');document.hidden=true;events.visibilitychange();
  document.hidden=false;events.visibilitychange();assert.equal(active.at(-1),false);
  click('home');assert.match(app.innerHTML,/继续牌局/);
  click('resume');click('pause');click('restart');assert.match(sheet.innerHTML,/确认开桌/);
  click('confirm',{limit:9});assert.equal(active.at(-1),true);
  assert.match(app.innerHTML,/1\/9 局/);
});
