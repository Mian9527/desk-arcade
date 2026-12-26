'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const E=require('../release/public/shangyou/engine.js');
const classic=cs=>E.read(cs,'classic');
const lane=cs=>E.read(cs,'lane');
const hai=(cs,level=2)=>E.read(cs,'hai',level);
function fixture(hands,revolt=false){
  const s=E.create('classic',false,revolt,11);
  return Object.assign(s,{hands,turn:0,first:false});
}
test('入口、脚本顺序与独立资源',()=>{
  const dir='release/public/shangyou/';
  const html=fs.readFileSync(dir+'index.html','utf8');
  assert.ok(html.includes('<title>争上游</title>'));
  assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
  assert.ok(html.indexOf('/solo.js')<html.indexOf('engine.js'));
  assert.doesNotMatch(html,/on\w+\s*=\s*"[^"]*\(|https?:\/\//);
  for(const file of fs.readdirSync(dir)) assert.match(file,/^(?:(?:cover|thumb)\.webp|[a-z]+\.(html|svg|js|css))$/);
});
test('发牌、首手黑桃三、非法操作无副作用',()=>{
  for(const mode of Object.keys(E.tables)){
    const s=E.create(mode,true,true,253);
    const lengths=s.hands.map(h=>h.length).sort();
    assert.deepEqual(lengths,mode==='hai'?Array(6).fill(27):mode==='lane'?[18,18,18]:[13,13,14,14]);
    assert.equal(new Set(s.hands.flat()).size,mode==='hai'?162:54);
    const before=structuredClone(s);
    assert.equal(E.act(s,[]),false);
    assert.equal(E.act(s,[s.hands[(s.turn+1)%s.hands.length][0]]),false);
    assert.equal(E.act(s,[4,4]),false);
    if(mode!=='hai'){
      assert.ok(s.hands[s.turn].includes(4));
      assert.equal(E.act(s,[s.hands[s.turn].find(c=>c!==4)]),false);
    }else assert.equal(s.revolt,false);
    assert.deepEqual(s,before);
    assert.ok(E.act(s,E.bot(E.view(s))));
  }
});
test('经典顺子连对连三边界与点序',()=>{
  assert.equal(classic([4,9,14,19]),null);
  assert.equal(classic([4,9,14,19,20]).type,'顺子');
  assert.equal(classic([32,36,40,44,48]).key,14);
  assert.equal(classic([36,40,44,48,0]),null);
  assert.equal(classic([4,5,8,9]).type,'连对');
  assert.equal(classic([4,5,6,8,9,10]).type,'连三');
  assert.equal(classic([4,5,6,8,9]),null);
  assert.equal(classic([52,53]),null);
  assert.ok(E.beats(classic([0]),classic([48]),'classic'));
  assert.ok(E.beats(classic([52]),classic([0]),'classic'));
  assert.ok(E.beats(classic([53]),classic([52]),'classic'));
  assert.ok(!E.beats(classic([5]),classic([4]),'classic'));
  assert.ok(!E.beats(classic([8,9]),classic([4]),'classic'));
  assert.ok(E.beats(classic([4,5,6,7]),classic([53]),'classic'));
});
test('弄堂同花只跨杂顺，双王封顶，连对起点不同',()=>{
  const flush=lane([4,8,12]);
  assert.equal(lane([4,5,8,9]),null);
  assert.equal(lane([4,5,8,9,12,13]).type,'连对');
  assert.ok(E.beats(flush,lane([12,16,21]),'lane'));
  assert.ok(!E.beats(flush,lane([4,5,6]),'lane'));
  assert.ok(!E.beats(flush,lane([8,12,17,20]),'lane'));
  assert.ok(E.beats(lane([52,53]),lane([0,1,2,3]),'lane',true));
});
test('四同革命即时翻转，再炸还原，王位不动',()=>{
  const s=fixture([[8,9,10,11,40],[4,5,6,7,35],[1],[53]],true);
  assert.ok(E.act(s,[8,9,10,11]));
  assert.equal(s.reverse,true);
  assert.ok(E.beats(classic([4]),classic([0]),'classic',true));
  assert.ok(E.beats(classic([53]),classic([4]),'classic',true));
  assert.ok(E.act(s,[4,5,6,7]));
  assert.equal(s.reverse,false);
  assert.ok(!E.beats(classic([4]),classic([0]),'classic'));
});
test('过后仍可再跟，领出者走完后顺延，尾家自动落位',()=>{
  const s=fixture([[4,28],[12],[8,21],[15]]);
  for(const cards of [[4],[],[8],[],[],[12],[],[],[]]) assert.ok(E.act(s,cards));
  assert.equal(s.turn,2);
  assert.equal(s.top,null);
  assert.deepEqual(s.places,[1]);
  for(const cards of [[21],[],[28]]) assert.ok(E.act(s,cards));
  assert.deepEqual(s.places,[1,2,0,3]);
  assert.deepEqual(s.totals,[0,1,0,0]);
  assert.equal(E.act(s,[]),false);
  assert.equal(E.next(s),false);
});
test('上海五张分级、将牌、同花逐张、百搭与同张数限制',()=>{
  const ladder=[[4,8,13,16,20],[4,8,16,24,28],[4,5,6,12,13],[4,5,6,7,8],[4,8,12,16,20],[4,5,6,7,58]].map(cs=>hai(cs));
  assert.deepEqual(ladder.map(x=>x.type),['杂顺','同花','三带对','四带一','同花顺','五同']);
  for(let i=1;i<ladder.length;i++) assert.ok(E.beats(ladder[i],ladder[i-1],'hai'));
  assert.equal(hai([4,5,6,7]),null);
  assert.equal(hai([4,5,6,52,8]).type,'四带一');
  assert.equal(hai([4,8,13,16,53]).key,6);
  assert.equal(hai([48,0,4,8,13]).key,5);
  assert.equal(hai([4,8,12,16,20],5).key,7);
  assert.ok(E.beats(hai([12],5),hai([48],5),'hai'));
  assert.ok(E.beats(hai([4,8,16,28,32]),hai([4,8,12,28,32]),'hai'));
  assert.ok(!E.beats(ladder.at(-1),hai([4]),'hai'));
  assert.ok(!hai([4,5,6,7,4]));
});
test('抓尾由队伍连续末位决定，受贡者与进贡者一一配对',()=>{
  for(const [places,pts,count] of [
    [[0,2,4,1,3,5],6,3],[[0,1,2,4,3,5],3,2],[[0,1,2,3,4,5],1,1],[[0,1,3,5,2,4],0,0]
  ]){
    const r=E.outcome('hai',places);
    assert.deepEqual(r.points,[pts,0,pts,0,pts,0]);
    assert.equal(r.exchanges.length,count);
    assert.equal(new Set(r.exchanges.flat()).size,count*2);
    for(const [from,to] of r.exchanges) {assert.equal(from%2,1);assert.equal(to%2,0)}
  }
  assert.deepEqual(E.outcome('lane',[2,0,1]),{points:[1,0,2],exchanges:[[1,2]]});
});
test('同一公开局面中交换敌家暗牌不会改变建议',()=>{
  for(const mode in E.tables){
    const s=E.create(mode,false,false,13);
    const v=E.view(s);
    assert.equal(v.hands,undefined);
    assert.equal(v.seed,undefined);
    const [a,b]=s.hands.filter((_,i)=>i!==s.turn);
    [a[0],b[0]]=[b[0],a[0]];
    assert.deepEqual(v,E.view(s));
    assert.deepEqual(E.bot(v),E.bot(E.view(s)));
  }
});
test('存档损坏、伪造与重新开桌',()=>{
  const s=E.create('classic',true,true,44);
  E.act(s,[4]);
  const raw=E.save(s);
  assert.deepEqual(E.restore(raw),s);
  for(const x of ['','{','null','[]',raw.replace('classic','lane'),E.save({...s,actions:[[]]})]) assert.equal(E.restore(x),null);
  const fresh=E.create('classic',true,true,44);
  assert.deepEqual(fresh.totals,[0,0,0,0]);
  assert.equal(fresh.actions.length,0);
  assert.equal(fresh.first,true);
});
for(const mode of Object.keys(E.tables)) test(mode+' 随机合法与电脑对战，长线逐局交换、结算、续玩',()=>{
  let seed=17, trades=0;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  for(let trial=0;trial<4;trial++){
    const s=E.create(mode,true,!!(trial%2),Math.floor(rand()*2**32));
    do{
      let steps=0;
      const deck=s.hands.length===6?162:54;
      while(s.stage!=='end'){
        assert.ok(++steps<=deck*s.hands.length+3,'推进上限');
        const v=E.view(s);
        if(s.stage==='give'){
          trades++;
          const t=s.trade.find(t=>t.back===undefined);
          assert.equal(t.to,s.turn);
          assert.ok(s.hands[t.from].every(c=>E.weight(c,s.level)<=E.weight(t.gift,s.level)));
          assert.deepEqual(E.restore(E.save(s)),s);
          assert.equal(E.act(s,[]),false);
        }
        let cards;
        if(trial%2) cards=E.bot(v);
        else{
          const opts=E.options(v);
          cards=v.top && rand()<.28?[]:opts[Math.floor(rand()*opts.length)]?.cards||[];
        }
        assert.ok(E.act(s,cards));
        if(steps===11) assert.deepEqual(E.restore(E.save(s)),s);
      }
      assert.equal(new Set(s.places).size,s.hands.length);
      assert.equal(s.hands.filter(h=>h.length).length,1);
      const all=s.log.flatMap(e=>e.play?.cards||[]).concat(s.hands.flat());
      assert.equal(all.length,deck);
      assert.equal(new Set(all).size,deck);
      const r=s.results.at(-1);
      assert.deepEqual(s.totals,s.hands.map((_,i)=>s.results.reduce((n,x)=>n+x.points[i],0)));
      if(mode==='hai') assert.equal(r.promote,!!r.exchanges.length && r.lead%2===r.places[0]%2);
    }while(E.next(s));
    assert.equal(s.round,E.tables[mode].rounds);
    assert.equal(s.stage,'end');
    assert.deepEqual(E.restore(E.save(s)),s);
  }
  assert.ok(trades>0);
});

test('纯 Node 事件桩：拒写、手动恢复、跳过电脑、短局续成长线与重开',()=>{
  const vm=require('node:vm');
  const listeners={}, nodes={}, buttons={}, flags=[];
  const node=id=>nodes[id]??={
    innerHTML:'',focus(){},contains(b){return b.area===id},
    querySelectorAll(){return []},
    querySelector(selector){return buttons[selector]??={}}
  };
  const listen=(k,f)=>{listeners[k]=f};
  const document={getElementById:node,addEventListener:listen,querySelector:node};
  const window={Shangyou:E,ArcadeSolo:{active(val){flags.push(val)}},addEventListener:listen};
  const localStorage={getItem(){return null},setItem(){throw Error('denied')}};
  let task;
  const ctx={window,document,localStorage,setTimeout:f=>{task=f;return 1},clearTimeout:()=>{task=null}};
  let readTable;
  ctx.ArcadeTable={watch(read){readTable=read}};
  ctx.Cards=require('./deck-fixture.cjs')('shangyou',ctx.window);
  vm.runInNewContext(fs.readFileSync('release/public/shangyou/game.js','utf8'),ctx);
  const click=(id,area='app')=>{
    const b={area,dataset:{do:id}};
    listeners.click({target:{closest:()=>b}});
  };
  click('quick');
  assert.equal(flags.at(-1),true);
  assert.match(node('notice').textContent,/无法写入/);
  for(const evt of ['blur','arcade-pause','visibilitychange']){
    document.hidden=true;
    listeners[evt]();
    assert.equal(flags.at(-1),false);
    assert.equal(task,null);
    document.hidden=false;
    listeners.visibilitychange();
    assert.equal(flags.at(-1),false);
    click('back','veil');
    assert.equal(flags.at(-1),true);
  }
  for(let step=0;step<130 && flags.at(-1);step++){
    const {state}=readTable();
    if(state.top){
      assert.match(node('app').innerHTML,/领先/);
      assert.doesNotMatch(node('app').innerHTML,/cards mini|data-play-seat/);
      assert.deepEqual(state.front[state.owner],state.top.cards);
    }
    if(task) click('skip');
    else if(buttons['[data-do="hint"]'].disabled) click('pass');
    else {click('hint');click('play')}
  }
  assert.match(node('app').innerHTML,/续成长线/);
  assert.equal(flags.at(-1),false);
  click('extend');
  assert.match(node('app').innerHTML,/2 \/ 5 局/);
  click('pause','header');click('restart','veil');click('yes','veil');
  assert.match(node('app').innerHTML,/1 \/ 5 局/);
  assert.equal(readTable().state.front.length,0);
});
