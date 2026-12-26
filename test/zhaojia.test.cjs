'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/zhaojia/engine.js');
const vm=require('node:vm');
const fs=require('node:fs');
const {cs,xt,home}=E.tables;
const pair=f=>[f+'0',f+'1'];
const seq=(...fs)=>fs.flatMap(pair);
function random(seed){return ()=> (seed=seed*16807%2147483647)/2147483647}
function auto(g){E.move(g,E.recommend(E.view(g)))}
// No browser. Exercise the controller with in-memory storage and a manual timer.
function controller(refuse=false){
  const events={},nodes={},storage=new Map();
  let timer,active;
  const stub=()=>({
    addEventListener:(event,fn)=>{events[event]=fn},
    querySelector(){return this},focus(){},remove(){},contains(){return true},
    replaceChildren(){this.innerHTML=''},insertAdjacentHTML(_,s){this.innerHTML+=s}
  });
  const document={...stub(),getElementById:id=>nodes[id]??=stub(),querySelector:()=>null};
  const window={...stub(),ArcadeSolo:{active:on=>{active=on}}};
  const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>{
    if(refuse)throw Error('quota');
    storage.set(k,v);
  }};
  const code=fs.readFileSync(require.resolve('../release/public/zhaojia/game.js'),'utf8');
  vm.runInNewContext(code,{Cards:require('./deck-fixture.cjs')('zhaojia',window),window,document,ZhaoJia:E,localStorage,
    setTimeout:fn=>{timer=fn;return 1},clearTimeout:()=>{timer=null}});
  return {nodes,events,storage,document,active:()=>active,tick:()=>timer?.(),
    click:act=>events.click({target:{closest:()=>({dataset:{act}})}})};
}
test('控制器 · 跳叫拿底、埋底、手动下一墩、暂停与结算',()=>{
  const {click,nodes,events,document,active,storage,tick}=controller();
  assert.equal(active(),false);
  click('new-1');click('lower');click('bid-5');
  assert.equal((nodes.game.innerHTML.match(/class="newcard"/g)||[]).length,8);
  click('trump-H');click('hint');click('play');
  assert.equal(active(),true);
  click('hint');click('play');
  for(const signal of ['blur','arcade-pause','visibilitychange']){
    document.hidden=signal==='visibilitychange';
    events[signal]();
    const old=storage.get('zhaojia.v1.1');
    document.hidden=false;events.visibilitychange();tick();
    assert.equal(storage.get('zhaojia.v1.1'),old);
    assert.equal(active(),false);
    click('close');assert.equal(active(),true);
  }
  tick();tick();tick();
  assert.match(nodes.game.innerHTML,/下一墩/);
  click('skip');
  assert.doesNotMatch(nodes.game.innerHTML,/下一墩/);
  for(let i=0;active()&&i<140;i++){
    if(nodes.game.innerHTML.includes('data-act="play"')){click('hint');click('play')}
    else tick();
  }
  assert.match(nodes.game.innerHTML,/再来一局/);
  assert.equal(active(),false);
  click('again');
  assert.equal(E.load(storage.get('zhaojia.v1.1')).phase,'bid');
});
test('控制器 · 禁写时仍可在本页恢复六局赛和重开',()=>{
  const {click,nodes,active}=controller(true);
  click('table-xt');click('new-6');click('bid-5');
  assert.match(nodes.notice.textContent,/写入失败/);
  click('pause');click('home');
  assert.match(nodes.game.innerHTML,/继续六局赛/);
  click('resume-6');
  assert.match(nodes.game.innerHTML,/定主/);
  click('pause');click('restart');click('confirm');
  assert.equal(active(),true);
  assert.match(nodes.game.innerHTML,/叫 70/);
});
test('三桌发牌、四人份数、总分及重新开场',()=>{
  for(const [key,n] of [['cs',21],['xt',19],['home',22]]){
    const g=E.start(key),r=E.tables[key],deck=g.hands.flat().concat(g.bottom);
    assert.deepEqual(g.hands.map(h=>h.length),Array(4).fill(n));
    assert.equal(g.bottom.length,r.bottom);
    assert.equal(new Set(deck).size,4*n+r.bottom);
    assert.equal(E.sum(deck),200);
    assert.equal(deck.some(c=>c[1]==='6'),key!=='xt');
    E.move(g,5);
    const fresh=E.start(key);
    assert.equal(fresh.phase,'bid');
    assert.equal(fresh.log.length,1);
    assert.deepEqual(fresh.scores,[0,0,0,0]);
  }
});
test('轮叫退出、强叫、拿底、无主、拒绝非法动作且状态不变',()=>{
  const g=E.start('cs');
  assert.throws(()=>E.move(g,0));
  for(const a of [80,0,75,0])E.move(g,a);
  assert.equal(g.turn,0);
  E.move(g,70);
  assert.equal(g.turn,2);
  E.move(g,0);
  assert.equal(g.hands[0].length,29);
  E.move(g,'N');
  const old=E.save(g);
  assert.throws(()=>E.move(g,Array(8).fill(g.hands[0][0])));
  assert.equal(E.save(g),old);
  E.move(g,g.hands[0].slice(0,8));
  assert.equal(g.phase,'play');
  const x=E.start('xt');
  const v={...E.view(x),hand:seq('H2','D7','JS'),bid:70};
  assert.equal(E.bids(v)[0],60);
  assert.ok(!E.bids(v).includes(0));
  E.move(x,5);
  assert.throws(()=>E.move(x,'N'));
});
test('常主层级、重牌同级先大、跨七与去六、主拖拉机',()=>{
  const ranks=['JB','JS','H7','C7','H2','S2','HA','HK'].map(f=>E.rank(f,'H',cs));
  assert.ok(ranks.every((n,i)=>!i||n<ranks[i-1]));
  assert.equal(E.shape(seq('S6','S8'),'H',cs),'拖拉机');
  assert.equal(E.shape(seq('S5','S8'),'H',xt),'拖拉机');
  assert.equal(E.shape(seq('S5','S8'),'H',cs),'');
  assert.equal(E.shape(seq('HA','S2','H2','D7','H7','JS','JB'),'H',cs),'拖拉机');
  assert.equal(E.shape(seq('S2','D2'),'H',cs),'');
  assert.equal(E.shape(seq('JS','JB'),'N',cs),'');
  assert.equal(E.winning([{seat:2,cards:pair('D7')},{seat:3,cards:pair('S7')}],'H',cs).seat,2);
});
test('先跟足首门，能跟连对不可拆，连对不足要带尽对子',()=>{
  const lead=seq('S5','S6'),hand=seq('S9','ST','SA','H7');
  assert.match(E.check(hand,seq('H7'),pair('S5'),'H',cs),/首门/);
  assert.match(E.check(hand,['S90','SA1'],pair('S5'),'H',cs),/对/);
  assert.match(E.check(hand,seq('S9','SA'),lead,'H',cs),/连对/);
  assert.equal(E.check(hand,seq('S9','ST'),lead,'H',cs),'');
  const weak=seq('S9','SA').concat('SJ0','SK0');
  assert.match(E.check(weak,pair('SA').concat('SJ0','SK0'),lead,'H',cs),/对/);
  assert.equal(E.check(weak,seq('S9','SA'),lead,'H',cs),'');
  assert.equal(E.check(['S90',...pair('H2')],['S90','H20'],pair('S5'),'H',cs),'');
});
test('缺门垫牌、主毙与盖毙须同型',()=>{
  const win=(...a)=>E.winning(a.map((cards,seat)=>({seat,cards})),'H',cs).seat;
  assert.equal(win(pair('SA'),['JB1','JS1'],pair('DA')),0);
  assert.equal(win(seq('S9','ST'),seq('HA','H5'),seq('H5','H6'),seq('H6','H8')),3);
});
test('扣底倍率和清光、压线、倒庄、进档与零和',()=>{
  const calc=(r,n,cards,seat=2,bid=60)=>E.settle(r,bid,0,n,pair('SK'),{seat,cards},'H');
  assert.equal(calc(cs,0,pair('SA')).title,'清光');
  assert.equal(calc(cs,0,pair('HA'),0).factor,0);
  assert.equal(calc(cs,0,pair('HA')).title,'小光');
  assert.equal(calc(cs,40,pair('HA')).title,'垮庄');
  assert.equal(calc(xt,20,pair('HA')).total,60);
  assert.equal(calc(home,20,seq('HK','HA')).title,'小倒');
  assert.equal(calc(xt,110,['HA0']).title,'大倒');
  assert.equal(calc(xt,30,pair('DA')).title,'保庄');
  assert.deepEqual(calc(xt,5,pair('DA'),2,5).delta,[-9,3,3,3]);
  assert.deepEqual(calc(xt,0,pair('DA'),2,50).delta,[18,-6,-6,-6]);
});
test('电脑只接收己手及公开信息，换暗牌不改变建议',()=>{
  const g=E.start('cs');
  E.move(g,5);auto(g);auto(g);
  const old=E.view(g);
  assert.equal('hands' in old||'bottom' in old||'log' in old,false);
  [g.hands[1],g.hands[3]]=[g.hands[3],g.hands[1]];
  g.bottom.reverse();
  assert.deepEqual(E.view(g),old);
  assert.deepEqual(E.recommend(old),E.recommend(E.view(g)));
});
test('损坏存档、非法重放拒绝恢复',()=>{
  for(const bad of [null,'{','{}','[]','{"version":1,"key":"cs","length":6,"log":[[]]}'])assert.equal(E.load(bad),null);
  const g=E.start(),data=JSON.parse(E.save(g));
  data.log.push(0);
  assert.equal(E.load(JSON.stringify(data)),null);
  data.log.pop();data.log[0][1]=data.log[0][0];
  assert.equal(E.load(JSON.stringify(data)),null);
});
for(const key of Object.keys(E.tables))test(key+' 随机合法与电脑对局，六局全程复盘续玩',()=>{
  const rnd=random(7937);
  for(let mode=0;mode<2;mode++){
    let g=E.start(key,6,rnd);
    for(let i=1;i<=6;i++){
      let n=0;
      while(!g.result){
        assert.ok(++n<120);
        const v=E.view(g);
        if(!mode)auto(g);
        else{
          const pick=a=>a[Math.floor(rnd()*a.length)];
          if(v.phase==='bid')E.move(g,pick(E.bids(v)));
          else if(v.phase==='trump')E.move(g,pick(E.trumpOptions(v.r)));
          else if(v.phase==='bury')E.move(g,v.hand.slice(-v.r.bottom));
          else E.move(g,pick(E.choices(v)));
        }
        if(n===9){const restored=E.load(E.save(g));assert.deepEqual(restored,g);g=restored}
      }
      assert.ok(g.hands.every(a=>!a.length));
      assert.equal(E.sum(g.bottom)+g.history.reduce((s,x)=>s+x.pts,0),200);
      assert.equal(g.scores.reduce((a,b)=>a+b,0),0);
      if(i<6)E.next(g,rnd);
    }
    assert.deepEqual(E.load(E.save(g)),g);
    assert.throws(()=>E.next(g));
  }
});
test('玩法帮助可用 Esc 关闭，焦点回到工具栏，保持局面',()=>{
  const {click,nodes,events,document,storage}=controller();
  click('new-1');
  const saved=storage.get('zhaojia.v1.1');
  document.activeElement={dataset:{act:'help'}};
  let focus;
  nodes.tools.querySelector=selector=>({focus(){focus=selector}});
  click('help');
  assert.match(nodes.overlay.innerHTML,/三打哈 · 玩法/);
  assert.match(nodes.overlay.innerHTML,/知道了/);
  events.keydown({key:'Escape',target:{},preventDefault(){}});
  assert.equal(nodes.overlay.hidden,true);
  assert.equal(focus,'[data-act="help"]');
  assert.equal(storage.get('zhaojia.v1.1'),saved);
});
