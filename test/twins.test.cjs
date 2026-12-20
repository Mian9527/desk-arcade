'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const E=require('../release/public/twins/engine.js');
const read=f=>fs.readFileSync(path.resolve(__dirname,'../release/public/twins',f),'utf8');
const last=g=>g.states.at(-1);
function play(g,actions){
 for(const a of actions)assert.ok(E.act(g,Number(a)),g.id+' at '+g.moves.length+' action '+a);
 return g;
}
test('30 islands with distinct standard and relic shortest paths, replay and restart',()=>{
 assert.equal(E.levels.length,30);
 assert.equal(E.regions.length,6);
 assert.equal(new Set(E.levels.map(l=>l.name)).size,30);
 for(const l of E.levels){
   for(const t of l.tiles){
     assert.match(t,/^[.SEabABtTXMPIVKk*-]{42}$/);
     for(const ch of 'SE')assert.equal(t.split(ch).length,2);
     assert.ok(t.split('X').length<=2);
     for(const ch of 'Kk')assert.equal(t.split(ch).length,l.linked?2:1);
     if(l.paired)assert.doesNotMatch(t,/[MP]/);
   }
   assert.equal(l.tiles.join('').split('*').length,2);
   assert.ok(E.trial[l.id]>E.par[l.id]);
   for(const hard of [false,true]){
     const route=E.solve(l,l.start,hard);
     assert.equal(route.length,(hard?E.trial:E.par)[l.id],l.name);
     const g=play(E.begin(l.id,hard),route);
     assert.equal(E.result(g),'won');assert.equal(last(g).gem,hard);
     assert.equal(E.act(g,1),false);
     while(E.undo(g)){}
     assert.deepEqual(last(g),l.start);
     assert.deepEqual(E.begin(l.id).moves,[]);
   }
 }
});
const turn=(u,v)=>E.chord(u,v);
test('duet is atomic in either input order, with constrained previews and replaceable choices',()=>{
 const g=E.begin(20),l=E.levels[20];
 assert.equal(E.pick(g,1,1),'ready');
 assert.equal(g.focus,0);
 assert.equal(g.moves.length,0);
 assert.equal(last(g),l.start);
 assert.equal(E.pick(g,0,1),'moved');
 assert.equal(g.focus,1);
 const s=last(g);
 assert.deepEqual(E.plans(l,s).possible[0][1],[1]);
 assert.equal(E.pick(g,0,1),'ready');
 for(const reply of [3,4])assert.equal(E.pick(g,1,reply),'conflict');
 assert.equal(last(g),s);
 assert.deepEqual(g.draft,{i:0,d:1});
 assert.equal(E.pick(g,0,2),'ready');
 assert.equal(g.draft.d,2);
 assert.equal(E.undo(g),true);assert.equal(g.moves.length,1);assert.equal(g.draft,null);
 assert.equal(E.undo(g),true);assert.equal(last(g),l.start);
 assert.equal(E.pick(g,0,4),'ready');
 assert.equal(E.pick(g,1,4),'conflict');
 assert.equal(E.pick(g,1,1),'moved');
 assert.deepEqual(E.unchord(g.moves[0]),[4,1]);
});
test('reject invalid intents, cross-mode actions and double waits',()=>{
 const normal=E.begin(0),g=E.begin(20);
 assert.equal(E.pick(normal,0,1),'invalid');
 assert.equal(E.act(normal,turn(1,1)),false);
 assert.equal(E.chord(4,4),null);
 for(const d of [-1,5,undefined,null,NaN,Infinity,.5,'1']){
   assert.equal(E.chord(d,0),null);
   assert.equal(E.pick(g,1,d),'invalid');
   assert.equal(E.pick(g,d,0),'invalid');
 }
 for(const a of [0,8,33,34,15.5,null,undefined,'9'])assert.equal(E.act(g,a),false);
 assert.equal(g.moves.length,0);
});
test('opposite bridges require a real counterstep and pressure is sampled before each beat',()=>{
 const g=play(E.begin(21),[turn(1,3),turn(0,4),turn(1,4)]);
 const l=E.levels[21];
 assert.ok(E.pressed(l,last(g),'a'));
 play(g,[turn(3,3),turn(2,4)]);
 assert.equal(E.open(l,last(g),'A'),false);
 assert.deepEqual(E.plans(l,last(g)).possible[0][1],[3]);
 assert.equal(E.act(g,turn(1,1)),false);
 assert.equal(E.act(g,turn(1,4)),false);
 assert.equal(E.act(g,turn(1,3)),true);
 assert.ok(E.pressed(l,last(g),'b'));
});
test('linked boxes both push or neither moves, the goal unlocks only when both are docked',()=>{
 const l=E.levels[25],g=play(E.begin(25),[turn(1,1)]);
 assert.equal(E.pick(g,0,1),'unavailable');
 play(g,[turn(4,1),turn(4,1)]);
 assert.equal(E.act(g,turn(1,4)),false);
 assert.equal(E.act(g,turn(4,2)),false);
 assert.equal(E.open(l,last(g),'E'),false);
 play(g,[turn(1,2),turn(1,2)]);
 assert.deepEqual(last(g).c,l.sockets);assert.equal(E.open(l,last(g),'E'),true);
 E.undo(g);assert.equal(E.open(l,last(g),'E'),false);
 const h=play(E.begin(27),[turn(0,3),turn(0,3),turn(0,2)]);
 assert.equal(E.act(h,turn(1,2)),false,'the crate also has to respect the bridge');
 assert.equal(E.act(h,turn(1,1)),true);
});
test('tide waits for a completed duet and is restored by undo',()=>{
 const g=play(E.begin(22),[turn(1,1)]);
 assert.equal(E.act(g,turn(1,1)),false,'sand cannot open its own beat');
 play(g,[turn(1,4)]);
 assert.equal(last(g).time,4);
 E.pick(g,0,3);assert.equal(last(g).time,4);
 E.pick(g,1,1);assert.equal(last(g).time,3);
 E.undo(g);assert.equal(last(g).time,4);
});
test('all paired trials accept either player leading and hints can honor a fixed first choice',()=>{
 for(const l of E.levels.slice(20)){
   const route=E.solve(l,l.start,true),g=E.begin(l.id,true);
   let pushes=0,bridges=0;
   for(const [n,a] of route.entries()){
     const dirs=E.unchord(a),lead=n%2,s=last(g);
     assert.equal(E.pick(g,lead,dirs[lead]),'ready');
     if(n===Math.floor(route.length/2)){
       const advice=E.solve(l,s,true,45000,g.draft);
       assert.equal(E.unchord(advice[0])[lead],dirs[lead]);
       assert.equal(advice.length,route.length-n);
     }
     assert.equal(E.pick(g,1-lead,dirs[1-lead]),'moved');
     assert.equal(g.moves.at(-1),a);
     if(l.linked){
       assert.equal(s.c[0]===last(g).c[0],s.c[1]===last(g).c[1]);
       if(s.c[0]!==last(g).c[0])pushes++;
     }
     if(s.p.some((p,i)=>p!==last(g).p[i]&&'IV'.includes(l.tiles[i][last(g).p[i]])))bridges++;
   }
   assert.equal(E.result(g),'won');
   assert.ok(bridges>0,l.name);
   if(l.linked)assert.ok(pushes>=(l.id===28?6:2),l.name);
 }
});
test('first island controls, closed gate and simultaneous occupancy',()=>{
 const g=play(E.begin(0),'5');
 assert.equal(E.act(g,5),false);
 play(g,'115');assert.equal(E.open(E.levels[0],last(g),'A'),true);
 play(g,'11');assert.equal(E.open(E.levels[0],last(g),'A'),false);
 assert.equal(E.result(g),'play');
 play(g,'55');assert.equal(E.result(g),'won');
 assert.equal(E.result(play(E.begin(0),'11555511')),'won');
});
test('block push is persistent, rejected actions consume nothing and undo restores pressure',()=>{
 const g=play(E.begin(2),'111');
 assert.equal(E.pressed(E.levels[2],last(g),'a'),true);
 assert.equal(E.act(g,1),false);
 assert.equal(g.moves.length,3);E.undo(g);
 assert.equal(E.pressed(E.levels[2],last(g),'a'),false);
 const turn=play(E.begin(19),'12321');
 assert.equal(E.pressed(E.levels[19],last(turn),'a'),true);
});
test('exchange requires a pad and two destinations, mirror is a single atomic action',()=>{
 const g=play(E.begin(5),'11');
 assert.equal(E.act(g,8),false);
 play(g,'0');const old=last(g);
 assert.ok(E.act(g,8));assert.deepEqual(last(g).p,old.p.slice().reverse());
 E.undo(g);assert.deepEqual(last(g),old);
 const m=play(E.begin(10),'11'),before=last(m);
 assert.equal(E.act(m,2),false);
 assert.deepEqual(last(m),before);
 play(m,'1');assert.deepEqual(last(m).p,[before.p[0]+1,before.p[1]-1]);
 assert.equal(m.moves.length,3);
});
test('four-step tide counts both actors, can be refreshed and rewound',()=>{
 const g=play(E.begin(15),'11');
 assert.equal(last(g).time,4);
 play(g,'5455');assert.equal(last(g).time,0);
 assert.equal(E.act(g,4),false);
 E.undo(g);assert.equal(last(g).time,1);
 play(g,'31');assert.equal(last(g).time,4);
 play(g,'54');assert.equal(last(g).time,2);
});
test('trial misses, budget exhaustion and reversible failure',()=>{
 const g=play(E.begin(0,true),'11555511');
 assert.equal(E.result(g),'miss');assert.equal(E.finish([],g),false);
 E.undo(g);assert.equal(E.result(g),'play');
 const h=play(E.begin(0,true),'13'.repeat(6));
 assert.equal(E.result(h),'spent');assert.equal(E.act(h,1),false);
 E.undo(h);assert.equal(E.result(h),'play');
 const normal=play(E.begin(0),'13'.repeat(100));
 assert.equal(E.result(normal),'spent');
});
test('journey branches, optional vaults, other save slot stays independent',()=>{
 const d=E.load(),r=d.records;
 const clear=(id,trial=false)=>{
   assert.ok(E.unlock(r,id));
   const l=E.levels[id],g=play(E.begin(id,trial),E.solve(l,l.start,trial));
   assert.ok(E.finish(r,g));
 };
 assert.equal(E.unlock(r,1),false);
 clear(0,true);clear(2);clear(3);
 assert.equal(E.unlock(r,4),false);assert.equal(E.unlock(r,5),true);
 clear(1,true);assert.ok(E.unlock(r,4));clear(4);clear(0);
 assert.deepEqual(r[0],{best:8,gem:true,trial:true});
 for(const id of [5,6,8,10,12,13,15,17,18])clear(id);
 d.quick=play(E.begin(19,true),'12555552100111');
 d.journey=play(E.begin(18),'11051155555486');
 d.journey.focus=0;d.duo=true;
 const resumed=E.load(E.save(d));
 assert.deepEqual(resumed,d);
 assert.ok(E.undo(resumed.quick));
 assert.equal(resumed.quick.moves.length,d.quick.moves.length-1);
 assert.ok(resumed.practice.every(x=>!x));
});
test('invalid save data, out of bounds actions and inter-row wrap are rejected',()=>{
 for(const raw of [null,'true','{','[]','x'.repeat(13000)])assert.deepEqual(E.load(raw),E.load());
 for(const slot of [{id:42,moves:[]},{id:0,moves:[3]},{id:0,moves:[1.5]},{id:0,moves:Array(500).fill(1)},{id:0,moves:'1'},{id:0,moves:[1,1,5,5,5,5,1,1]}]){
   assert.equal(E.load(JSON.stringify({version:1,quick:slot})).quick,null);
 }
 assert.equal(E.load('{"version":1,"journey":{"id":19,"moves":[]}}').journey,null);
 const l={tiles:['-'.repeat(42),'-'.repeat(42)]};
 assert.equal(E.step(l,{p:[6,7],c:[-1,-1]},1),null);
 assert.equal(E.step(l,{p:[5,7],c:[6,-1]},1),null);
 for(const a of [-1,'2',null,9,Infinity])assert.equal(E.act(E.begin(0),a),false);
 assert.throws(()=>E.begin(-1),RangeError);
});
test('v1 records and partial moves survive the extension, invalid drafts never execute',()=>{
 const raw={version:1,sound:false,duo:true,records:Array(20).fill(null),practice:Array(20).fill(null),
   quick:{id:19,hard:true,moves:[1,2,5,5],focus:1},journey:{id:1,hard:false,moves:[1],focus:0}};
 raw.records[0]={best:8,gem:true,trial:true};
 raw.practice[19]={best:25,gem:false,trial:false};
 const d=E.load(JSON.stringify(raw));
 assert.deepEqual(d.records[0],raw.records[0]);
 assert.deepEqual(d.practice[19],raw.practice[19]);
 assert.equal(d.records.length,30);assert.equal(d.ensemble.length,30);
 assert.deepEqual(d.quick.moves,raw.quick.moves);assert.deepEqual(d.journey.moves,[1]);
 assert.equal(d.sound,false);assert.equal(d.duo,true);
 d.duet=play(E.begin(20),[turn(1,1)]);
 E.pick(d.duet,1,1);assert.deepEqual(E.load(E.save(d)),d);
 const bad=JSON.parse(E.save(d));
 bad.duet.draft={i:0,d:99};
 const recovered=E.load(JSON.stringify(bad));
 assert.equal(recovered.duet.draft,null);assert.deepEqual(recovered.duet.moves,[turn(1,1)]);
 bad.duet={id:0,moves:[1]};
 assert.equal(E.load(JSON.stringify(bad)).duet,null);
});
test('six-region journey unlocks both forks, two-gem vaults and the new finale',()=>{
 const d=E.load(),r=d.records;
 for(let base=0;base<30;base+=5){
   for(const id of [base,base+1,base+3]){
     assert.ok(E.unlock(r,id));
     const trial=id!==base+3;
     const level=E.levels[id];
     assert.ok(E.finish(r,play(E.begin(id,trial),E.solve(level,level.start,trial))));
   }
   assert.ok(E.unlock(r,base+4));
   assert.equal(E.unlock(r,base+6),false);
   assert.deepEqual(E.load(E.save(d)).records,r);
 }
});
test('entry is self-contained with ordered shared scripts and matching art',()=>{
 const html=read('index.html');
 assert.match(html,/<title>双生遗迹<\/title>/);
 assert.match(html,/<a href="\/"/);
 assert.doesNotMatch(html,/\son\w+=|<script>|<style>|https?:\/\//i);
 assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script>\s*<script defer src="\/solo.js"><\/script>/);
 assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]),['/chat.js','/solo.js','engine.js','art.js','game.js']);
 assert.match(read('style.css'),/url\(\/art\/twins-cover\.webp\)/);
 const cover=read('cover.svg');
 assert.match(cover,/viewBox="0 0 1200 900"/);
 assert.doesNotMatch(cover,/<text|<image/);
});

// Only stubbed JS objects. No browser, network, audio, real storage or game service.
function client(deny=false,motion=false,raw=null){
 const nodes={},listeners={},values=new Map(),activity=[];
 if(raw)values.set('twins.v1',raw);
 function element(){
   return {hidden:false,children:[],classList:{toggle(){}},clientWidth:760,
     append(n){this.children.push(n)},replaceChildren(){this.children=[]},
     setPointerCapture(){},showModal(){this.open=true},close(){this.open=false},click(){this.onclick()},
     querySelector(){return {}},getBoundingClientRect(){return {left:0,top:0,width:760,height:610}},
     getContext(){return new Proxy({},{get:(t,k)=>t[k]||(()=>({addColorStop(){}}))})}};
 }
 for(const m of read('index.html').matchAll(/ id="(\w+)"/g))nodes[m[1]]=element();
 const boards=[element(),element()];boards.forEach(b=>b.parentElement=element());
 const listen=(k,f)=>{listeners[k]=f};
 const document={getElementById:id=>nodes[id],querySelectorAll:()=>boards,createElement:element,querySelector:()=>nodes.panel.open?nodes.panel:null,addEventListener:listen};
 const localStorage={getItem:k=>values.get(k),setItem(k,v){if(deny)throw Error('disabled');values.set(k,v)}};
 const s={document,localStorage,performance,devicePixelRatio:1,Path2D:class{},matchMedia:()=>({matches:!motion}),requestAnimationFrame:fn=>{listeners.frame=fn;return 1},addEventListener:listen,ArcadeSolo:{active:on=>activity.push(on)},cancelAnimationFrame(){delete listeners.frame}};
 s.window=s;vm.createContext(s);
 for(const f of ['engine.js','art.js','game.js'])vm.runInContext(read(f),s);
 const key=(code,blocked=false)=>listeners.keydown({code,target:{closest:()=>blocked},preventDefault(){}});
 return {nodes,boards,document,listeners,key,activity,data:()=>E.load(values.get('twins.v1'))};
}
test('duet shortcut solves its intro from a shared keyboard, isolated from short and long play',()=>{
 const {nodes:n,key,data,activity}=client();
 n.quick.click();key('KeyD');n.menu.click();n.journey.click();key('KeyD');n.menu.click();
 n.duet.click();assert.equal(n.people.textContent,'双人同键盘');
 assert.equal(n.rhythm.hidden,false);assert.equal(n.moonRest.hidden,false);
 assert.equal(data().duet.id,20);
 key('KeyD');assert.equal(data().duet.draft.i,0);
 key('ArrowRight');assert.equal(data().duet.moves.length,1);
 key('KeyD');key('ArrowLeft');assert.match(n.notice.textContent,/不匹配/);
 assert.equal(data().duet.moves.length,1);
 key('KeyZ');assert.equal(data().duet.draft,null);
 for(const k of ['KeyD','ArrowRight','ArrowRight','KeyD','KeyQ','ArrowUp','KeyQ','ArrowUp','KeyD','ArrowRight'])key(k);
 assert.equal(n.heading.textContent,'双灵归位');assert.equal(activity.at(-1),false);
 assert.match(n.copy.textContent,/同时移动 4 拍/);
 assert.equal(data().ensemble[20].best,6);assert.equal(data().duet,null);
 assert.equal(data().practice[20],null);assert.equal(data().records[20],null);
 assert.deepEqual(data().quick.moves,[1]);assert.deepEqual(data().journey.moves,[1]);
 n.options.children[0].click();assert.equal(data().duet.id,21);
 n.menu.click();n.quick.click();assert.equal(n.people.textContent,'单人切换');
});
test('solo alternation, pause, reload and hint after half a beat',()=>{
 const c=client();c.nodes.duet.click();c.nodes.people.click();
 c.key('ArrowRight');c.key('ArrowRight');c.key('ArrowRight');
 const g=c.data().duet;
 assert.equal(g.moves.length,1);assert.equal(g.focus,1);assert.deepEqual(g.draft,{i:0,d:1});
 c.listeners['arcade-pause']();
 const {nodes:n,key,data}=client(false,false,E.save(c.data()));
 n.duet.click();assert.equal(n.people.textContent,'单人切换');
 assert.equal(n.undoLabel.textContent,'收回');
 n.hint.click();n.hint.click();assert.match(n.notice.textContent,/下一拍.*光灵向右.*影灵向右/);
 key('ArrowRight',true);assert.equal(data().duet.moves.length,1);
 key('ArrowRight');assert.equal(data().duet.moves.length,2);
 key('KeyZ');assert.equal(data().duet.moves.length,1);
 key('KeyR');n.options.children[0].click();assert.equal(data().duet.moves.length,0);
 key('KeyQ');key('ArrowRight');assert.deepEqual(data().duet.moves,[turn(4,1)]);
});
test('two simultaneous pointers keep separate gestures and map marks never move pieces',()=>{
 const c=client(),[sun,moon]=c.boards;
 c.nodes.duet.click();
 const p={button:0,pointerId:11,clientX:286,clientY:278};
 const q={button:0,pointerId:12,clientX:286,clientY:354};
 sun.onpointerdown(p);moon.onpointerdown(q);
 moon.onpointerup(q);sun.onpointerup(p);
 assert.deepEqual(c.data().duet.moves,[turn(1,1)]);
 sun.oncontextmenu({...p,preventDefault(){},clientX:380});
 assert.match(c.nodes.notice.textContent,/同向桥/);
 assert.equal(c.data().duet.moves.length,1);
 sun.onpointerdown(p);moon.onpointerdown(q);
 sun.onpointerup({...p,clientX:363});moon.onpointerup({...q,clientX:367});
 assert.equal(c.data().duet.moves.length,2);
 c.nodes.sunRest.click();assert.equal(c.data().duet.draft.d,4);
 c.nodes.undo.click();assert.equal(c.data().duet.draft,null);
});
test('advanced controller applies paired moves and star sockets, including the thirty-beat ending',()=>{
 const {nodes:n,key,data,listeners}=client(false,true);
 n.duet.click();n.pause.click();n.options.children[1].click();
 assert.equal(n.tabs.children.length,2);
 n.tabs.children[1].click();n.list.children[4].click();
 assert.equal(data().duet.id,29);
 const route=E.solve(E.levels[29]);
 for(const a of route){
   const [u,v]=E.unchord(a);
   key(['KeyW','KeyD','KeyS','KeyA','KeyQ'][u]);
   key(['ArrowUp','ArrowRight','ArrowDown','ArrowLeft','Slash'][v]);
   listeners.frame?.(performance.now()+80);
 }
 assert.match(n.copy.textContent,/合推 4 次/);
 assert.equal(data().ensemble[29].best,30);
 assert.equal(data().duet,null);
});
test('mock controller handles solo, notes, focus, pause, victory, pointer, two-player and storage denial',()=>{
 const {nodes:n,boards,listeners,key,activity,data}=client();
 n.quick.click();assert.equal(activity.at(-1),true);
 key('KeyB');key('ArrowRight',true);assert.equal(data().quick.moves.length,0);
 key('ArrowRight');key('ArrowRight');key('Space');key('ArrowRight');
 listeners['arcade-pause']();assert.equal(activity.at(-1),false);
 key('ArrowRight');assert.equal(data().quick.moves.length,3);
 n.options.children[0].click();
 for(let i=0;i<3;i++)key('ArrowRight');
 key('Space');key('ArrowRight');key('ArrowRight');
 assert.equal(n.heading.textContent,'双灵归位');assert.equal(activity.at(-1),false);
 n.options.children.at(-1).click();n.journey.click();n.people.click();
 key('KeyD');key('ArrowRight');assert.deepEqual(data().journey.moves,[1,5]);
 const p={button:0,pointerId:1,clientX:380,clientY:278};
 boards[0].onpointerdown(p);boards[0].onpointerup(p);
 assert.deepEqual(data().journey.moves,[1,5,1]);
 n.hint.click();n.hint.click();assert.match(n.notice.textContent,/下一步/);
 listeners.blur();assert.equal(n.heading.textContent,'已暂停');
 const off=client(true);off.nodes.quick.click();off.key('KeyD');
 assert.equal(off.nodes.storage.hidden,false);assert.match(off.nodes.count.textContent,/1 步/);
});
test('mock controller can leave a failed trial, resume, retry and replay an advanced island',()=>{
 const {nodes:n,key,data}=client();
 n.choose.click();n.trial.click();n.list.children[0].click();
 for(let j=0;j<6;j++){key('ArrowRight');key('ArrowLeft')}
 assert.equal(n.heading.textContent,'步数用尽');
 n.options.children[2].click();n.list.children[0].click();
 assert.equal(data().quick.moves.length,11);key('KeyR');n.options.children[0].click();
 assert.equal(data().quick.moves.length,0);
 n.menu.click();n.choose.click();n.tabs.children[3].click();n.list.children[4].click();
 n.people.click();
 for(const a of E.solve(E.levels[19]))key(['KeyW','KeyD','KeyS','KeyA','ArrowUp','ArrowRight','ArrowDown','ArrowLeft','KeyF'][a]);
 assert.equal(data().practice[19].best,25);
});

test('mock journey carries a relic trial through a fork and stops animation when hidden',()=>{
 const {nodes:n,key,data,listeners,activity,document}=client(false,true);
 n.map.click();n.trial.click();n.list.children[0].click();
 assert.equal(data().journey.hard,true);
 for(const code of ['ArrowRight','ArrowRight','ArrowDown','ArrowDown','ArrowUp','ArrowUp','Space','ArrowRight','ArrowRight','ArrowRight','ArrowRight','Space','ArrowRight','ArrowRight']){
   key(code);listeners.frame?.(performance.now()+80);
 }
 assert.equal(n.heading.textContent,'寻宝试炼成功');
 assert.equal(listeners.frame,undefined);
 n.options.children[0].click();assert.equal(n.list.children[3].disabled,true);
 assert.equal(n.list.children[2].disabled,false);
 n.list.children[2].click();n.people.click();
 for(const a of E.solve(E.levels[2],undefined,true))key(['KeyW','KeyD','KeyS','KeyA','ArrowUp','ArrowRight','ArrowDown','ArrowLeft'][a]);
 n.options.children[0].click();assert.equal(data().journey.id,3);assert.equal(data().journey.hard,true);
 assert.equal(activity.at(-1),true);
 document.hidden=true;listeners.visibilitychange();assert.equal(listeners.frame,undefined);assert.equal(activity.at(-1),false);
});
