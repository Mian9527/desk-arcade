'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const E=require('../release/public/twentyfour/engine.js');
const custom=(cards,rule='classic')=>E.start({custom:cards,rule,seed:42});
const copy=x=>JSON.parse(JSON.stringify(x));
function answer(s) {
  const path=s.bot.path;
  if (path) for (const m of path) assert.ok(E.play(s,m));
  else E.settle(s,'none');
}

test('3、3、8、8 的精确分数解和正整数桌无解',()=>{
  const s=custom([3,3,8,8]);
  const moves=[[4,'÷',1],[2,'−',5],[8,'÷',7]];
  const frames=E.replay(s.initial,moves,'classic');
  assert.deepEqual(frames.slice(1).map(a=>E.fmt(a.at(-1))),['8/3','1/3','24']);
  for (const m of moves) assert.ok(E.play(s,m));
  assert.equal(s.scores[0],100);
  assert.equal(E.verdict(s),'挑战成功');
  const t=custom([3,3,8,8],'whole');
  assert.equal(t.bot.path,null);
  assert.equal(E.play(t,moves[0]),false);
  assert.equal(E.settle(t,'none').points,130);
});

test('同点不同牌、禁止复用、除零、负数、整除、撤销及提前凑到 24',()=>{
  const s=custom([6,4,1,1]);
  assert.equal(E.play(s,[1,'×',1]),false);
  assert.equal(E.play(s,[1,'×',2]),true);
  assert.equal(E.finished(s),false);
  assert.equal(E.play(s,[3,'+',1]),false);
  assert.ok(E.play(s,[4,'−',8]));
  assert.equal(E.play(s,[3,'÷',12]),false);
  E.undo(s);
  assert.equal(s.nodes.length,3);
  E.undo(s,true);
  assert.deepEqual(s.nodes,s.initial);
  const t=custom([1,2,3,4],'whole');
  assert.equal(E.play(t,[1,'−',2]),false);
  assert.equal(E.play(t,[2,'÷',4]),false);
  assert.ok(E.play(t,[8,'÷',2]));
  const z=custom([1,1,2,3],'whole');
  assert.equal(E.play(z,[1,'−',2]),false);
  const u=custom([1,2,3,4]);
  E.play(u,[1,'−',2]); E.play(u,[4,'÷',3]);
  assert.equal(E.fmt(u.nodes.at(-1)),'-3');
  assert.throws(()=>E.board([2,2,3,4],'classic'));
  assert.throws(()=>custom([11,1,1,1]));
});

test('人头两种计法、红负黑正与负目标',()=>{
  const h=[1,11,12,13];
  assert.deepEqual(custom(h,'court').nodes.map(x=>x.n),h);
  assert.equal(custom(h,'ace').bot.path,null);
  assert.deepEqual(custom(h,'color').nodes.map(x=>x.n),[1,-11,12,-13]);
  const s=custom([6,4,1,1],'color');
  for (const m of [[1,'×',2],[4,'+',8],[3,'+',12]]) assert.ok(E.play(s,m));
  assert.equal(s.nodes[0].n,-24);
  assert.equal(s.scores[0],150);
  assert.equal(E.target(s.nodes[0],'court'),false);
});

test('按初始牌报无解、提示扣分、错报与放弃',()=>{
  const s=custom([1,1,1,1]);
  assert.match(E.hint(s),/无解/);
  assert.equal(E.settle(s,'none').points,50);
  assert.throws(()=>E.settle(s,'none'));
  const t=custom([1,2,3,4]);
  E.play(t,[1,'−',2]); E.play(t,[4,'+',3]);
  assert.match(E.hint(t),/撤销/);
  assert.equal(E.settle(t,'none').right,false);
  assert.equal(E.verdict(t),'挑战未过');
  const u=custom([1,2,3,4]);
  assert.equal(E.settle(u,'pass').winner,-1);
});

test('24 个独立关卡逐步回放，分数章限制和计星',()=>{
  assert.equal(new Set(E.levels.map(a=>a.join(','))).size,24);
  for(let stage=0;stage<24;stage++){
    const s=E.start({mode:'tour',stage});
    assert.equal(s.bot.path.length,3);
    if(stage>=18) assert.equal(E.solve(s.initial,'whole'),null);
    const frames=E.replay(s.initial,s.bot.path,s.config.rule);
    assert.deepEqual(frames.map(x=>x.length),[4,3,2,1]);
    assert.equal(frames.at(-1)[0].n,24);
    if(stage===1) E.hint(s);
    E.tick(s,stage===2?45001:45000);
    answer(s);
    assert.equal(s.log[0].stars,stage===1?1:stage===2?2:3);
  }
});

test('竞速边界、电脑只依据当前明牌、胜负、相同牌局重开',()=>{
  const s=E.start({mode:'race',seed:1234});
  const first=copy(s.bot);
  assert.deepEqual(E.opponent(s.initial,'classic',1,1),first);
  E.tick(s,s.bot.clock-1); assert.equal(s.log.length,0);
  E.tick(s,1); assert.equal(s.log[0].winner,1);
  while(!E.finished(s)) E.tick(s,s.bot.clock);
  assert.equal(s.log.length,5);
  assert.equal(E.verdict(s),'惜败');
  const again=E.start(s.config);
  assert.deepEqual(again.bot,first);
  assert.deepEqual(again.scores,[0,0]);
  while(!E.finished(again)) answer(again);
  assert.deepEqual(again.scores,[500,0]);
  assert.equal(E.verdict(again),'夺得第一');
});

test('四人一副牌不重发，提示零分、无解弃置与平局',()=>{
  const s=E.start({mode:'table',seed:1234});
  E.hint(s);answer(s);
  assert.equal(s.log[0].points,0);
  while(!E.finished(s)) { E.hint(s); answer(s); }
  assert.equal(E.verdict(s),'并列第一');
  for (const [rule,info] of Object.entries(E.rules)) {
    const t=E.start({mode:'table',rule,seed:42});
    assert.equal(t.hands.length,info.max);
    assert.equal(new Set(t.hands.flat()).size,info.max*4);
    for(let i=0;i<info.max;i++){
      const possible=!!t.bot.path;
      answer(t);
      assert.equal(t.log[i].winner,possible?0:-1);
      assert.equal(t.log[i].points,Number(possible));
    }
    assert.ok(E.finished(t));
  }
});

test('随机合法局推进，各桌规不循环，逐轮核算积分',()=>{
  let seed=9;
  const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
  for (const rule of Object.keys(E.rules)) for(const mode of ['free','race','table']) {
    const s=E.start({mode,rule,seed:rand(99999),pace:rand(3)});
    let steps=0;
    while(!E.finished(s)){
      assert.ok(++steps<=4*s.hands.length);
      const moves=[...E.choices(s.nodes,rule)];
      if (!moves.length || rand(8)===0) E.settle(s,rand(2)?'pass':'none');
      else if(s.bot.clock && rand(6)===0) E.tick(s,s.bot.clock);
      else assert.ok(E.play(s,moves[rand(moves.length)].move));
    }
    assert.equal(s.log.length,s.hands.length);
    assert.deepEqual(s.scores,s.scores.map((_,i)=>s.log.reduce((a,t)=>a+(t.winner===i?t.points:0),0)));
    assert.deepEqual(E.restore(copy(E.snapshot(s))).scores,s.scores);
  }
});

test('保存进度按操作重建，拒写、破损、假分与过期时间',()=>{
  const db=E.profile(),s=db.save=E.start({mode:'race',seed:1234});
  answer(s); E.tick(s,1200); E.hint(s); E.play(s,[1,'+',2]);
  let raw;
  assert.equal(E.store({setItem(k,v){assert.equal(k,'twentyfour.v1');raw=v;}},db),true);
  assert.deepEqual(E.profile(raw).save,s);
  const forged=JSON.parse(raw);
  forged.save.log[0].points=10000;
  assert.deepEqual(E.profile(JSON.stringify(forged)).save.scores,s.scores);
  forged.save.turn.ms=s.bot.clock;
  assert.equal(E.profile(JSON.stringify(forged)).broken,true);
  assert.equal(E.profile('{').broken,true);
  assert.equal(E.store({setItem(){throw Error('quota');}},db),false);
  const x=copy(E.snapshot(s));
  x.turn.moves=[[1,'+',1]];
  assert.throws(()=>E.restore(x));
});

test('静态接入和资源范围',()=>{
  const dir=path.join(__dirname,'../release/public/twentyfour');
  for(const f of fs.readdirSync(dir)) assert.match(f,/^(?:(?:cover|thumb)\.webp|[a-z]+\.(html|js|css|svg))$/);
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  assert.ok(html.includes('<title>二十四点</title>'));
  assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
  assert.ok(html.includes('href="/"'));
  assert.doesNotMatch(html,/\son\w+=|<script>|https?:/i);
  assert.doesNotMatch(fs.readFileSync(path.join(dir,'cover.svg'),'utf8'),/<text\b/i);
});

function loadUI(ctx) {
  const vm=require('node:vm');
  const run=file=>vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../release/public',file),'utf8'),ctx);
  for(const file of ['gdy/rules.js','gdy/cards.js','twentyfour/engine.js','twentyfour/cards.js'])run(file);
  return run;
}

test('52 张题牌逐张匹配干瞪眼，变体的实际算值和分数独立显示',()=>{
  const ctx={};
  loadUI(ctx);
  const cards=require('node:vm').runInNewContext('TwentyFourCards',ctx);
  for(let id=0;id<52;id++){
    const label='♠♥♣♦'[E.suit(id)]+E.face(id);
    const html=cards.face(id);
    assert.equal(html,cards.fromLabel(label));
    assert.ok(html.includes('aria-label="'+['黑桃','红桃','梅花','方块'][E.suit(id)]+E.face(id)+'"'));
    assert.equal((html.match(/<path /g)||[]).length,2+(E.rank(id)>10?2:E.rank(id)));
  }
  assert.match(cards.content({id:23,n:-11,d:1}),/>-11</);
  assert.match(cards.content({id:12,n:1,d:1}),/>1</);
  assert.match(cards.content({n:8,d:3}),/>8\/3</);
});

test('Node 事件替身：手动恢复、输入保护、完成首关和分步回放',()=>{
  const events={},nodes={},activity=[];
  const listen=(k,f)=>{events[k]=f;};
  const get=id=>nodes[id]??={children:[],classList:{toggle(){}},querySelector:get};
  get('.row').children=[{},{},{}];
  get('.row').addEventListener=(k,f)=>{events.replay=f;};
  const window={scrollTo(){},addEventListener:listen,ArcadeSolo:{active:on=>activity.push(on)},
    localStorage:{getItem:()=>null,setItem(){}}};
  const document={getElementById:get,addEventListener:listen,querySelector:()=>null};
  let summary;
  const ArcadeShowdown={problem:cards=>cards,show:data=>{summary=data;}};
  loadUI({document,window,ArcadeShowdown,performance:{now:()=>100},setInterval(){},clearInterval(){}})('twentyfour/game.js');
  const click=act=>events.click({target:{closest:()=>({dataset:{act},closest:()=>true})}});
  click('tour');click('level-0');
  assert.equal(activity.at(-1),true);
  for(const key of ['blur','arcade-pause','visibilitychange']){
    document.hidden=key==='visibilitychange';
    events[key]();
    assert.equal(activity.at(-1),false);
    document.hidden=false;
    events.visibilitychange();
    assert.equal(activity.at(-1),false);
    click('resume');
    assert.equal(activity.at(-1),true);
  }
  for(const key of ['b','1']) events.keydown({key,target:{closest:()=>key==='1'},preventDefault:()=>assert.fail()});
  for(const key of ['1','+','2','1','+','3','1','*','2']){
    events.keydown({key,target:{closest:()=>false},preventDefault(){}});
  }
  assert.equal(activity.at(-1),false);
  assert.match(get('page').innerHTML,/挑战成功/);
  assert.match(summary.detail,/ = 24/);
  assert.equal(summary.common.length,4);
  assert.equal(summary.actions[1],get('.primary'));
  for(let i=0;i<3;i++) events.replay({target:{dataset:{act:'forward'}}});
  assert.match(get('equation').textContent,/3 \/ 3.*= 24$/);
  click('advance');
  assert.match(get('mode').textContent,/第 2 关/);
});

test('矮横屏仅左移二十四点封面旁的可见登录菜单',()=>{
  const css=fs.readFileSync(path.join(__dirname,'../release/public/online.css'),'utf8');
  const scope='body[data-table-entry] #gate > #roomCover[src="/twentyfour/cover.webp"] + #entry.roomPanel.login:not([hidden])';
  const start=css.indexOf(scope);
  assert.notEqual(start,-1);
  const rules=css.slice(css.lastIndexOf('@media',start),start);
  const panel=css.slice(start,css.indexOf('}',start));
  assert.match(panel,/margin-left:\s*136px/);
  assert.match(panel,/width:\s*min\(376px,\s*44vw\)/);
  assert.match(rules,/min-width:\s*761px/);
  assert.match(rules,/max-width:\s*880px/);
  assert.match(rules,/max-height:\s*430px/);
  assert.match(rules,/orientation:\s*landscape/);
});
