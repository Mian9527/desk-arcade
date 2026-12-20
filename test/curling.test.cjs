'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const E=require('../release/public/curling/engine.js');
const rock=(x,y,t)=>({x,y,t,angle:0});
const config=E.config(E.create('quick'),0);
const close=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b);
const blank={power:100,spin:0};
function draw(g,x=0,y=0,spin=0){return E.draw(x,y,spin,E.config(g))}
function throughEnd(g,win){
 // Let every stone run through except the winner's last delivery.
 while(g.phase==='aim'){
  const count=E.quota(g)*2-g.throw;
  E.play(g,count<=2&&E.turn(g)===win?draw(g):{power:26,aim:3});
 }
}
test('house edge, nearest opponent, dead heat and draw-to-button',()=>{
 const reds=[rock(.05,0,0),rock(0,.45,0),rock(.75,0,0)];
 assert.equal(E.score([...reds,rock(.6,0,1)]).points,2);
 assert.equal(E.score([...reds,rock(0,-.05,1)]).team,-1);
 assert.equal(E.score([rock(E.BACK+E.R,0,0)]).points,1);
 assert.equal(E.score([rock(-2,0,1)]).points,0);
 assert.equal(E.score([rock(-2,0,1)],true).team,1)
});
test('opposite rotations mirror, brushing extends and straightens, no energy after contact',()=>{
 const run=(spin,b=0)=>E.simulate([],{power:56,spin},0,config,false,b).stone;
 const a=run(1),b=run(-1),s=run(1,2);
 close(a.x,b.x);close(a.y,-b.y);assert.ok(a.y>.4&&s.x>a.x&&s.y<a.y);
 const m=E.launch([rock(0,0,1)],{power:78},0,config);
 let energy=Infinity;
 while(!m.done){
  E.step(m,m.touch);
  const e=m.stones.reduce((n,s)=>n+s.vx*s.vx+s.vy*s.vy,0);
  assert.ok(e<=energy+1e-8);energy=e
 }
 assert.equal(m.brush,config.brush);
 assert.ok(m.touch&&m.stones[0].out&&!m.stone.out)
});
test('three surface models and roles, accurate free draws and release error',()=>{
 for(let ice=0;ice<3;ice++)for(let role=0;role<3;role++){
  const c=E.config(E.create('quick',{ice,role}),0);
  const a=E.draw(.35,-.22,-2,c);
  assert.deepEqual(E.release(a,.12,c),a);
  assert.notEqual(E.release(a,.92,c).power,a.power);
  const m=E.simulate([],a,0,c,false,0,true);
  close(m.stone.x,.35);close(m.stone.y,-.22);assert.ok(m.paths[0].length>10)
 }
});
test('hog, back and side exits, free guard rollback and open takeout',()=>{
 for(const a of [{power:26},blank,{power:90,aim:3.5}])assert.equal(E.simulate([],a,0,config).result.length,0);
 const board=[rock(-2.6,0,1)],a=E.strike(board[0],0,config,85);
 const blocked=E.simulate(board,a,0,config,true);
 assert.ok(blocked.foul);assert.deepEqual(blocked.result,board);
 const open=E.simulate(board,a,0,config);
 assert.ok(!open.foul&&open.result.every(s=>!s.t));
 assert.deepEqual(board,[rock(-2.6,0,1)])
});
test('six training layouts solved with playable reference lines, retries reset',()=>{
 const shots=[{power:60},{power:49.3},{power:80},E.draw(0,0,2,E.config(E.create('puzzle'))),{power:86,aim:.13},{power:60}];
 shots.forEach((shot,puzzle)=>{
  const g=E.create('puzzle',{puzzle});
  assert.equal(E.turn(g),0);
  const original=E.load(E.save(g));
  E.play(g,shot);assert.equal(g.phase,'done');assert.equal(g.winner,0);
  E.play(original,{power:26});assert.equal(original.winner,1)
 })
});
test('short match, tied ends and repeated shootout exchange last rock',()=>{
 const g=E.create('quick');
 assert.equal(E.turn(g),1);
 throughEnd(g,-1);assert.equal(g.throw,8);
 assert.equal(g.phase,'end');E.advance(g);
 assert.equal(g.hammer,1);assert.equal(E.quota(g),1);
 throughEnd(g,-1);E.advance(g);assert.equal(g.hammer,0);
 throughEnd(g,0);assert.equal(g.winner,0);assert.equal(g.phase,'done');assert.equal(E.advance(g),false);
 const next=E.create('quick');assert.equal(next.throw,0);assert.equal(next.board.length,0);
 throughEnd(next,1);assert.equal(next.winner,1)
});
test('four ends and local three ends, hammer persists for a blank',()=>{
 for(const mode of ['match','local']){
  const g=E.create(mode);
  throughEnd(g,0);E.advance(g);assert.equal(g.hammer,1);
  throughEnd(g,-1);E.advance(g);assert.equal(g.hammer,1);
  throughEnd(g,0);
  if(mode==='match'){E.advance(g);throughEnd(g,1)}
  assert.equal(g.phase,'done');assert.equal(g.winner,0)
 }
});
test('legacy league round robin, resume training, final and elimination paths',()=>{
 for(const champion of [true,false]){
  let g=E.create('league',{seed:1,classic:true});
  for(let stage=0;stage<=(champion?5:4);stage++){
   assert.equal(g.stage,stage);
   if(stage<5)assert.equal(g.opponent,stage+1);
   for(let end=0;end<3;end++){
    throughEnd(g,champion?0:1);
    if(end<2)E.advance(g)
   }
   g=E.load(E.save(g));
   assert.equal(g.table.reduce((n,r)=>n+r.wins,0),3*Math.min(5,stage+1));
   if(g.phase==='upgrade'){
    assert.equal(E.advance(g,88),false);E.advance(g,stage%3);
    assert.equal(g.skills.reduce((a,b)=>a+b),stage+1);assert.deepEqual(g.totals,[0,0])
   }
  }
  assert.equal(g.phase,'done');assert.equal(g.winner,champion?0:1);
  assert.equal(E.standings(g)[champion?0:5].id,0)
 }
});
test('seeded CPU lines are legal, reproducible on save and sensitive to tactics',()=>{
 const xs=[];
 for(let style=0;style<3;style++){
  const g=E.create('quick',{style,seed:50,level:2});
  const shot=E.bot(g);assert.deepEqual(shot,E.bot(E.load(E.save(g))));
  const m=E.play(g,shot);assert.equal(m.foul,false);assert.ok(!m.stone.out);xs.push(m.stone.x);
  E.play(g,draw(g,-.56,0,-1));
  const loaded=E.load(E.save(g));assert.deepEqual(g,loaded);
  assert.deepEqual(E.bot(g),E.bot(loaded))
 }
 assert.ok(xs[0]>-1&&xs[2]<-2)
});
test('invalid settings, save corruption, wrong player and repeat settlement',()=>{
 const g=E.create('constructor',{ice:22,level:-1,style:NaN});
 assert.equal(g.mode,'quick');assert.equal(g.ice,0);
 const data=E.save(g);assert.deepEqual(E.load(data),g);
 for(const raw of [null,'','bad',data.slice(0,-1),data.replace('quick','local'),E.save({...g,table:null}),E.save({...g,board:[rock(88,0,1)]}),E.save({...g,role:9})])assert.equal(E.load(raw),null);
 assert.equal(E.finish(g,E.simulate(g.board,blank,0,config)),false);
 const shot=E.play(g,blank);assert.equal(E.finish(g,shot),false);assert.equal(g.throw,1)
});
test('standalone assets, CSP markup, shared scripts, bound interface controls',()=>{
 const dir=path.join(__dirname,'../release/public/curling');
 const read=name=>fs.readFileSync(path.join(dir,name),'utf8');
 const html=read('index.html');
 assert.match(html,/<title>冰壶大师<\/title>/);
 assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
 assert.doesNotMatch(html,/\son\w+=|<script(?! defer src=)|https?:/i);
 for(const file of fs.readdirSync(dir))assert.match(file,/^[a-z]+\.(html|css|js|svg)$/);
 for(const [,file] of html.matchAll(/(?:src|href)="([^/"]+)"/g))assert.ok(fs.existsSync(path.join(dir,file)));
 for(const [,id] of read('game.js').matchAll(/\$\('([a-z]+)'\)/g))assert.ok(html.includes('id="'+id+'"'),id);
 assert.doesNotMatch(read('cover.svg'),/<text|<script|<image/i)
});

test('live brush forecast is side-effect free and predicts a split collision',()=>{
 const m=E.launch([rock(.1,.06,1)],{power:64},0,config);
 for(let i=0;i<54;i++)E.step(m,true);
 const before=JSON.stringify(m),prediction=E.forecast(m);
 assert.equal(JSON.stringify(m),before);
 while(!m.done)E.step(m);
 assert.ok(prediction.touch&&prediction.paths[0].length>2);
 assert.deepEqual(prediction.result,m.result)
});
function controller(storage=null){
 const vm=require('node:vm');
 const dir=path.join(__dirname,'../release/public/curling');
 const read=name=>fs.readFileSync(path.join(dir,name),'utf8');
 const nodes={},events={};
 let now=0,next=null,active=false;
 const noop=()=>{};
 const ctx=new Proxy({createLinearGradient(){return {addColorStop:noop}}},{get:(o,k)=>o[k]||noop});
 const node=()=>({style:{},classList:{toggle:noop,add:noop,remove:noop},replaceChildren:noop,setAttribute:noop,
   setPointerCapture:noop,getContext:()=>ctx,getBoundingClientRect:()=>({width:600,height:311})});
 for(const [,id] of read('index.html').matchAll(/id="([^"]+)"/g))nodes[id]=node();
 const doc={getElementById:key=>nodes[key],querySelector:s=>s==='#sheet'?nodes.sheet:node(),
  createElement:node,querySelectorAll:()=>[],addEventListener:(key,fn)=>events[key]=fn};
 const sandbox={document:doc,structuredClone,performance:{now:()=>now},requestAnimationFrame:fn=>{next=fn;return 1},
  cancelAnimationFrame:()=>next=null,ResizeObserver:class{observe(){}},addEventListener:doc.addEventListener,
  ArcadeSolo:{active:value=>active=value},localStorage:storage?{
   getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)
  }:{getItem(){throw Error()},setItem(){throw Error()}}};
 sandbox.window=sandbox;
 vm.createContext(sandbox);
 for(const file of ['engine.js','tour.js','tactics.js','coach.js','rink.js','game.js'])vm.runInContext(read(file),sandbox);
 function click(id,dataset){nodes[id].onclick({target:{closest:()=>({dataset})}})}
 const action=a=>click('panel',{action:a});
 function tick(count){
  while(count--&&next){now+=50;const fn=next;next=null;fn(now)}
 }
 return {nodes,events,action,tick,click,coach:sandbox.CurlingCoach,active:()=>active,running:()=>!!next}
}
test('controller with synthetic events, no browser, denied storage, interrupted delivery and resume',()=>{
 const {nodes,events,action,tick,click,active,running}=controller();
 assert.equal(nodes.storage.hidden,false);
 click('home',{mode:'puzzle'});action('p0');assert.ok(active());
 nodes.throw.onclick();tick(16);assert.equal(nodes.throw.textContent,'定点出手');
 events['arcade-pause']();assert.ok(!active()&&!running());action('continue');
 nodes.throw.onclick();tick(190);
 assert.ok(!active());assert.match(nodes.panel.innerHTML,/挑战成功/);
 action('review');assert.equal(nodes.throw.textContent,'回到结算');nodes.throw.onclick();assert.ok(!active());action('home');click('home',{mode:'local'});action('start');
 click('controls',{kind:'guard'});nodes.throw.onclick();tick(16);nodes.throw.onclick();
 nodes.throw.onpointerdown({preventDefault(){},pointerId:1});tick(5);
 assert.equal(nodes.throw.textContent,'擦冰中');
 events.blur();action('home');assert.match(nodes.saves.innerHTML,/继续同屏双人/);
 click('home',{resume:'local'});assert.equal(nodes.throw.textContent,'开始投壶');
 assert.ok(active());events['arcade-pause']();action('home');
 click('home',{mode:'quick'});action('start');tick(170);
 assert.equal(nodes.throw.textContent,'开始投壶');assert.match(nodes.status.textContent,/赤隼/)
});

const T=E.Tour,A=E.Tactics;
function position(board,totals,k,level=2){
 return Object.assign(E.create('quick',{level,seed:50}),{board,totals,throw:k,hammer:k%2});
}
test('score and hammer affect strategy, including a deliberate blank and a safe pass',()=>{
 const lead=position([],[0,2],0),behind=position([],[2,0],0);
 const defense=E.bot(lead),attack=E.bot(behind);
 assert.equal(defense.intent,'defend');assert.equal(attack.intent,'steal');
 assert.ok(E.near(E.play(lead,defense).stone));
 assert.ok(E.guard(E.play(behind,attack).stone));
 const last=position([rock(0,.28,0)],[1,3],7),original=structuredClone(last.board);
 const safe=E.bot(last);assert.equal(safe.kind,'safe');
 E.play(last,safe);assert.deepEqual(original,last.board);assert.equal(last.winner,1);
 const even=E.create('match',{seed:42,level:2});
 throughEnd(even,1);E.advance(even);throughEnd(even,0);E.advance(even);
 assert.equal(even.hammer,1);
 for(let i=0;i<9;i++)E.play(even,blank);
 const keep=E.bot(even);assert.equal(keep.intent,'blank');
 E.play(even,keep);assert.equal(even.history[2].team,-1);E.advance(even);
 assert.equal(even.hammer,1);assert.equal(E.bot(position([],[0,0],7)).intent,'win')
});
test('hammer takes a double or a runback to win instead of accepting a tie',()=>{
 const examples=[
  ['double',[rock(-.6,0,0),rock(.34,-.65,0),rock(.72,.95,1)]],
  ['run',[rock(-2.9,.1,1),rock(0,.22,0),rock(-.36,-.45,1)]]
 ];
 for(const [kind,board] of examples){
  const g=position(board,[2,1],7),a=E.bot(g);
  assert.equal(a.kind,kind);assert.ok(a.report.checks>0);
  const m=E.play(g,a);assert.ok(!m.foul);
  assert.equal(g.winner,1);assert.equal(g.history[0].points,2);
  assert.equal(g.log.at(-1).kind,kind)
 }
});
test('seeded search can pause at a candidate and uses only completed throws',()=>{
 const g=position([rock(-3,0,0),rock(.32,.25,1)],[1,1],5);
 g.reads=[0,1,2].map(()=>({kind:'hit',hit:true,side:1,spin:0}));
 const original=structuredClone(g);
 const work=A.plan(g);assert.equal(work.next().done,false);
 let item;
 do{item=work.next()}while(!item.done);
 const pick=item.value;
 assert.deepEqual(g,original);assert.equal(pick.report.scout,'hitter');
 assert.ok(pick.report.habits&&pick.report.checks&&pick.report.replies&&pick.report.followups);
 const restored=E.load(E.save(g));restored.aim={power:86,aim:-2.2,spin:1};
 assert.deepEqual(E.bot(restored),pick);
 g.level=0;
 const simple=E.bot(g);
 assert.equal(simple.report.replies,0);assert.equal(simple.report.scout,'neutral');
 assert.ok(simple.report.tested<pick.report.tested)
});
test('tactic board options are distinct, reproducible and honour protected guards',()=>{
 const g=E.create('local',{seed:17});g.board=[rock(-2.67,0,0)];
 const raw=E.save(g),choices=A.suggestions(g);
 assert.equal(E.save(g),raw);assert.ok(choices.length>=2);
 assert.equal(new Set(choices.map(c=>c.kind)).size,choices.length);
 for(const c of choices){
  assert.equal(c.a.brush,0);assert.ok(!c.m.foul);
  const trial=E.load(raw),m=E.play(trial,c.a);
  assert.deepEqual(m.result,c.m.result);
  assert.equal(A.net(m.result,1),c.actual)
 }
 assert.deepEqual(A.suggestions(E.create('puzzle')),[])
});
test('season schedules are reproducible and cover all 15 pairings exactly once',()=>{
 const route=seed=>T.route(E.create('league',{seed}));
 assert.notDeepEqual(route(1),route(2));
 for(const seed of [0,17,2147483647]){
  const stops=route(seed);assert.deepEqual(stops,route(seed));
  const meetings=new Set();
  for(const stop of stops.slice(0,5)){
   assert.equal(new Set(stop.pairs.flat()).size,6);assert.notEqual(stop.ice,stop.alt);
   for(const [a,b] of stop.pairs)meetings.add([a,b].sort().join(':'))
  }
  assert.equal(meetings.size,15);
  assert.equal(new Set(stops.slice(0,5).map(s=>s.goal)).size,5);
  assert.equal(new Set(stops.map(s=>s.ice)).size,3);
  assert.equal(stops[5].goal,7)
 }
});
test('deployment is atomic, guarded and limited to once per hammer team',()=>{
 const g=E.create('league',{seed:1});
 const raw=E.save(g);
 for(const opts of [{call:4},{role:3},{staff:2},{staff:-1}])assert.equal(T.open(g,opts),false);
 assert.equal(E.save(g),raw);
 assert.equal(T.open(g,{role:1,staff:1,call:2}),true);
 assert.equal(g.tour.tokens,0);assert.equal(g.role,1);assert.equal(g.ice,T.route(g)[0].alt);
 assert.deepEqual(g.board,T.formation(2,0));assert.equal(E.score(g.board).team,0);
 assert.ok(E.guard(g.board[0]));assert.equal(T.open(g,{call:3}),false);
 assert.deepEqual(E.load(E.save(g)),g);
 const m=E.play(g,{power:26,aim:2});
 assert.equal(m.foul,false);
 const attack=E.strike(g.board[0],0,E.config(g),86);
 const foul=E.play(g,attack);assert.ok(foul.foul);assert.deepEqual(g.board,T.formation(2,0));
 while(g.phase==='aim')E.play(g,{power:26});
 assert.equal(g.history[0].call,2);
 E.advance(g);assert.equal(g.hammer,1);assert.ok(g.tour.used[1]);
 assert.equal(g.board[0].t,0);assert.equal(g.board[1].t,1);
 while(g.phase==='aim')E.play(g,{power:26});
 E.advance(g);assert.equal(g.tour.call,0);assert.equal(T.open(g,{call:1}),false);
 while(g.phase==='aim')E.play(g,{power:26});
 E.advance(g);assert.ok(g.extra);assert.equal(g.board.length,0);assert.equal(T.open(g,{call:3}),false)
});
test('season objectives pay once, fatigue and staff affect only the intended players',()=>{
 const g=E.create('league',{seed:1});T.open(g);
 assert.equal(g.tour.goal,4);assert.ok(!g.tour.met);
 for(let i=0;i<3;i++){throughEnd(g,0);if(i<2)E.advance(g)}
 assert.equal(g.tour.tokens,2);assert.equal(g.tour.completed,1<<4);
 assert.ok(E.advance(g,0));assert.deepEqual(g.tour.fatigue,[1,0,0]);
 close(E.config(g,0).zone,.28);close(E.config(g,0).brush,1.45);
 const fatigue=E.load(E.save(g)),opponent=E.config(g,1);
 assert.ok(T.open(g,{staff:2}));assert.equal(g.tour.tokens,1);
 close(E.config(g,0).zone,.31);close(E.config(g,0).brush,1.75);
 assert.deepEqual(E.config(g,1),opponent);
 assert.ok(T.open(fatigue,{role:1}));
 for(let i=0;i<3;i++){throughEnd(fatigue,0);if(i<2)E.advance(fatigue)}
 assert.ok(E.advance(fatigue,2));assert.deepEqual(fatigue.tour.fatigue,[0,1,0]);
 assert.deepEqual(g.tour.rounds,fatigue.tour.rounds.slice(0,1))
});
function playSeason(win,seed=1,stopAtLast=false){
 let g=E.create('league',{seed,level:2});
 for(let k=0;k<6;k++){
  assert.equal(g.stage,k);assert.ok(T.open(g));
  if(k===5){
   assert.equal(g.hammer,0);
   assert.equal(g.opponent,E.standings(g)[1].id);
   assert.equal(g.reads.length,8);assert.deepEqual(g.reads,g.tour.memory[g.opponent]);
  }
  for(let j=0;j<3;j++){
   if(g.tour.call===null)assert.ok(T.open(g));
   if(stopAtLast&&k===5&&j===2)return g;
   throughEnd(g,win);
   assert.deepEqual(E.load(E.save(g)),g);
   if(j<2)assert.ok(E.advance(g))
  }
  g=E.load(E.save(g));
  assert.equal(g.tour.rounds.length,k+1);
  assert.equal(g.table.reduce((n,row)=>n+row.diff,0),0);
  if(g.phase!=='upgrade')break;
  E.advance(g,k%3)
 }
 return g
}
test('full tour, eliminated tour, local archive and repeat rival memory',()=>{
 const {coach}=controller(),archive=coach.clubData('invalid');
 const champion=playSeason(0),eliminated=playSeason(1);
 assert.equal(champion.stage,5);assert.equal(champion.phase,'done');assert.equal(champion.winner,0);
 assert.equal(champion.tour.rounds.length,6);assert.ok(champion.tour.completed&128);
 assert.equal(eliminated.stage,4);assert.equal(eliminated.phase,'done');assert.equal(eliminated.tour.rounds.length,5);
 coach.addRecord(archive,eliminated);coach.addRecord(archive,champion);
 const valid=coach.clubData(JSON.stringify(archive));
 assert.equal(valid.count,2);assert.equal(valid.best[2],1);assert.ok(valid.badges&128);
 assert.match(coach.archive(valid),/重走赛程/);
 valid.recent[0].seed='<svg>';assert.equal(coach.clubData(JSON.stringify(valid)).count,0)
});
test('a pre-upgrade match keeps its existing state, malformed season data is rejected',()=>{
 const old=E.create('league',{classic:true,seed:101});
 E.play(old,draw(old));delete old.log;delete old.reads;
 const original=E.load(E.save(old));
 assert.deepEqual(original.board,old.board);assert.equal(original.tour,undefined);
 assert.deepEqual(original.log,[]);assert.deepEqual(original.reads,[]);
 const g=E.create('league',{seed:19});
 for(const patch of [{tokens:-1},{memory:[]},{call:3},{fatigue:[0,0,3]},{goal:27},{staff:12},{rounds:[[]]}]){
  assert.equal(E.load(E.save({...g,tour:{...g.tour,...patch}})),null)
 }
 assert.equal(E.load(E.save({...g,reads:[{kind:'<script>'}]})),null)
});
test('interactive league deployment, suspension during CPU search and selectable tactic',()=>{
 const store=new Map(),ui=controller(store);
 const {nodes,events,action,tick,click}=ui;
 click('home',{mode:'league'});action('start');
 assert.match(nodes.panel.innerHTML,/赛前部署/);assert.ok(!ui.active());
 action('crew2');action('staff1');action('layout3');
 assert.match(nodes.panel.innerHTML,/右翼强攻/);
 const pending=E.load(store.get('curling.league'));assert.equal(pending.tour.tokens,1);
 action('deploy');assert.ok(ui.active());tick(1);
 events['arcade-pause']();assert.ok(!ui.active()&&!ui.running());
 const g=E.load(store.get('curling.league'));
 assert.equal(g.tour.tokens,0);assert.equal(g.role,2);assert.equal(g.tour.call,3);
 action('continue');tick(180);assert.equal(nodes.throw.textContent,'开始投壶');
 assert.equal(nodes.playbook.hidden,false);
 nodes.playbook.onclick();assert.ok(!ui.active());
 assert.match(nodes.panel.innerHTML,/data-action="route0"/);assert.match(nodes.panel.innerHTML,/<polyline/);
 action('route0');assert.ok(ui.active());assert.equal(nodes.throw.textContent,'开始投壶');
 assert.equal(E.load(store.get('curling.league')).throw,1);
 nodes.card.onclick();assert.match(nodes.panel.innerHTML,/本局投壶记录/);
 action('home');click('home',{resume:'league'});
 assert.ok(ui.active());assert.equal(nodes.throw.textContent,'开始投壶')
});
