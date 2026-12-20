'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dir=path.join(__dirname,'../release/public/stack');
const E=require(path.join(dir,'engine.js'));
const M=require(path.join(dir,'motion.js'));
const read=file=>fs.readFileSync(path.join(dir,file),'utf8');

// Each triplet encodes the material, clockwise quarter turns and left column
// (hex). The independent pin mask keeps these complete walkthroughs legible.
const routes=[
 ['007 117','11'],
 ['004 00a 605','011'],
 ['007 117 117','110'],
 ['117 106 007 007','1100'],
 ['402 40a 605','110'],
 ['007 117 106 117','0110'],
 ['007 007 105 105 117','01100'],
 ['003 00b 103 109 605','11110'],
 ['117 117 605 117','1110'],
 ['003 00b 101 10b 103 109 605','0111110'],
 ['008 118 606 118 118','11110'],
 ['002 00c 102 10a 605','11110'],
 ['007 117 605 117 106 117','011110'],
 ['002 00c 002 00c 102 10a 605','0011110'],
 ['007 117 106 605 117 117 117','1110110']
];
function solve(id,kit=0){
 const [steps,pins]=routes[id];
 const s=E.create(id,kit);
 steps.split(' ').forEach((m,i)=>{
   const [k,r,x]=Array.from(m,ch=>parseInt(ch,16));
   assert.ok(E.place(s,k,r,x,pins[i]==='1'));
   assert.equal(s.status,'build',s.job.name+' #'+i);
 });
 assert.equal(s.ready,true);
 assert.equal(E.proof(s),true);
 assert.equal(s.status,'won');
 return s;
}
test('全部短单与四岛工程均可用基础工具交付，回放不改变结构',()=>{
 assert.equal(routes.length,E.endless);
 for(const j of E.jobs.slice(0,-1)){
   const s=solve(j.id);
   assert.ok(s.stars>=2);
   const replay=E.unpack(E.pack(s));
   E.proof(replay);assert.deepEqual(replay,s);
   assert.ok(!E.place(s,1,0,6));
 }
});
test('全部委托可达三星，后期可借助生涯解锁的强化铆钉',()=>{
 for(const [id,pins] of [[9,'1111110'],[12,'111110'],[14,'1110110']]){
   const s=E.create(id,1);
   routes[id][0].split(' ').forEach((m,i)=>E.place(s,...Array.from(m,ch=>parseInt(ch,16)),pins[i]==='1'));
   assert.ok(E.proof(s));assert.equal(s.stars,3,s.job.name);
 }
 for(let i=0;i<routes.length;i++)if(![9,12,14].includes(i))assert.equal(solve(i).stars,3);
});
test('首次体验无需铆接即可拿三星，重开恢复库存',()=>{
 const s=E.create();
 assert.ok(!E.proof(s));E.place(s,0,0,7);
 E.place(s,1,1,8);E.proof(s);
 assert.equal(s.stars,3);
 assert.deepEqual(E.create().stock,E.jobs[0].stock);
 assert.equal(E.create().height,0);
});
test('异形旋转、接触高度、失足、耗材和撤销',()=>{
 const s=E.create(1);
 for(let k=0;k<7;k++)for(let r=0;r<4;r++){
   const p=E.shape(k,r);
   assert.equal(new Set(p.cells.map(String)).size,E.shape(k,0).cells.length);
   assert.ok(p.cells.every(([a,b])=>a>=0&&b>=0&&a<p.w&&b<p.h));
 }
 assert.equal(E.landing(s,4,0,2).feet.length,2);
 E.place(s,0,0,7,true);
 assert.equal(s.status,'build');assert.equal(s.damage.report.reason,'落空');
 assert.equal(s.pins,2);assert.equal(s.blocks.length,0);
 assert.deepEqual(s.stock,s.job.stock);
 assert.deepEqual(E.undo(s),E.create(1));
 assert.equal(E.undo(E.create()),null);
});
test('桥梁必须上下连通且达到净空，生涯塔需覆盖挂点',()=>{
 const s=E.create(1);
 E.place(s,6,0,5);
 assert.equal(s.height,1);assert.equal(s.ready,false);
 const t=E.create(3);E.place(t,1,1,7,true);E.place(t,1,1,7,true);
 assert.equal(t.height,8);assert.equal(t.ready,false);
 const b=E.create(1);
 E.place(b,0,0,4);E.place(b,0,0,10);E.place(b,1,0,4,true);E.place(b,1,0,8,true);
 assert.equal(b.ready,false);
});
test('铆接、铁砂、风摩擦、压裂及试载失败',()=>{
 const bad=E.create();E.place(bad,1,0,9);
 assert.equal(bad.damage.report.reason,'倾覆');assert.equal(bad.status,'build');
 assert.ok(bad.report.risk<1);
 const pin=E.create();E.place(pin,1,0,9,true);assert.equal(pin.status,'build');
 const balance=E.create(14);E.place(balance,1,0,8,true);
 const before=E.stress(balance,0).checks[0].tip;
 E.place(balance,5,0,8);assert.ok(E.stress(balance,0).checks[0].tip<before);
 const rain=E.create(14);E.place(rain,6,1,7);
 const gust=E.stress(rain,12);
 assert.equal(gust.reason,'打滑');assert.ok(gust.risk>1);
 const varnish=E.create(14,2);E.place(varnish,6,1,7);
 assert.ok(E.stress(varnish,12).slip<gust.slip);
 assert.equal(E.stress(rain,0,{i:0,x:7.5,weight:18}).reason,'压裂');
 const s=E.create();E.place(s,3,0,7);E.place(s,1,1,7);
 assert.equal(s.status,'build');assert.ok(E.trial(s).risk>=1);
 const old=E.pack(s);
 assert.ok(E.proof(s));assert.equal(s.status,'build');
 assert.equal(s.damage.caught,1);assert.equal(s.damage.recovered,1);
 assert.equal(s.blocks.length,1);assert.equal(s.height,4);
 assert.deepEqual(s.blocks[0],E.landing(E.create(),1,1,7));
 assert.deepEqual(E.unpack(E.pack(s)),s);
 assert.deepEqual(E.pack(E.undo(s)),old);
 assert.ok(E.place(s,1,1,7,true));assert.ok(E.proof(s));assert.equal(s.status,'won');
});
test('生涯星级、航路、工具和蓝图重算',()=>{
 const data=E.progress();
 assert.equal(E.unlocked(data,6),false);
 data.blueprints[3]=E.pack(solve(3));
 data.blueprints[4]=E.pack(solve(4));
 data.blueprints[4].stars=999;data.kit=2;
 data.runs[6]=E.pack(E.undo(solve(6,2)));
 const restored=E.progress(JSON.stringify(data));
 assert.equal(E.stars(restored),6);assert.equal(restored.kit,2);
 assert.equal(E.unlocked(restored,6),true);assert.equal(E.unlocked(restored,9),false);
 assert.equal(E.unpack(restored.runs[6]).kit,2);
 assert.equal(E.create(7,1).pins,E.create(7).pins+2);
});
test('80 块远航交替补给，自选路线冲到 96 格，含浮台转换与续玩',()=>{
 const s=E.create(E.endless);
 const section=[[0,6,true],[0,8,true],[1,6,false],[4,6,false],[1,6,true],
   [6,5,true],[2,6,false],[5,8,false],[6,5,true],[3,7,false]];
 assert.equal(E.supply(s,0),false);
 for(let stage=0;stage<8;stage++){
   for(const [k,x,pin] of section){
     assert.ok(E.place(s,k,k===3?2:0,x,pin));
     assert.equal(s.damage,null);
     if(s.status==='supply'){
       assert.equal(E.place(s,0,0,7),false);
       assert.deepEqual(E.unpack(E.pack(s)),s);
       assert.ok(E.supply(s,1-s.level%2));
       if(!s.blocks.length)assert.equal(E.undo(s).blocks.length,9);
     }
   }
 }
 assert.equal(s.status,'won');assert.equal(s.altitude+s.height,96);
 assert.deepEqual(E.unpack(E.pack(s)),s);
});
test('非法坐标、破损进度和越界物料均拒绝',()=>{
 const s=E.create();
 for(const m of [[0,0,-1],[1,1,16],[1,4,8],[4,0,13],[5,0,7],[0,0,NaN],[0,0,1.3],[0,0,6,1]]){
   assert.equal(E.place(s,...m),false);
 }
 assert.deepEqual(s,E.create());
 for(const raw of ['','null','{"runs":{','x'.repeat(150001),'{"best":987,"kit":3,"runs":{"0":{"id":0,"moves":[]}}}']){
   assert.deepEqual(E.progress(raw),E.progress());
 }
 assert.equal(E.unpack({id:0,kit:0,moves:Array(100).fill([])}),null);
 for(const move of [['test'],['pin',30],['lift',0],['other',0],[0,0,5,{}],[8,1,8,false]]){
   assert.equal(E.unpack({id:0,kit:0,moves:[[0,1,3,true],move]}),null);
 }
});
test('资源范围、共享脚本顺序、无内联事件和远程资源',()=>{
 const files=fs.readdirSync(dir);
 files.forEach(file=>assert.match(file,/^[a-z]+\.(html|css|js|svg)$/));
 const html=read('index.html');
 assert.match(html,/<title>浮塔工匠<\/title>/);
 assert.match(html,/<a href="\/"/);
 assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script>\s*<script defer src="\/solo.js"><\/script>/);
 const scriptNames=[...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(scriptNames,['/chat.js','/solo.js','engine.js','motion.js','paint.js','game.js']);
 assert.doesNotMatch(html,/\son\w+=|<script>|style=|https?:/i);
 for(const file of scriptNames.slice(2)){
   const source=read(file);
   new vm.Script(source);
   assert.doesNotMatch(source,/\b(fetch|WebSocket|XMLHttpRequest|eval)\s*\(/);
 }
 for(const m of read('style.css').matchAll(/url\(([^)]+)\)/g)){
   if(m[1]==='/art/stack-cover.webp')assert.ok(fs.existsSync(path.join(dir,'..',m[1])));
   else assert.ok(files.includes(m[1]));
 }
 assert.doesNotMatch(read('cover.svg'),/<text|<script|<image/);
 assert.match(read('cover.svg'),/viewBox="0 0 1200 900"/);
});

// Exercise event wiring and the animation loop without a browser, a server
// or access to actual browser storage. Drawing operations are inert here.
function harness(failStorage=false,saved=''){
 const elements={},events={},frames=[],signals=[];
 let clock=0,save=saved;
 const ctx=new Proxy({
   createLinearGradient:()=>({addColorStop(){}}),measureText:()=>({width:18})
 },{get:(obj,name)=>obj[name]??((...args)=>{
   if(args.some(a=>typeof a==='number'&&!Number.isFinite(a)))throw Error('invalid canvas coordinate: '+name);
 })});
 function element(name){
   return {tagName:name.toUpperCase(),children:[],clientWidth:1200,clientHeight:680,offsetWidth:250,
     append(child){this.children.push(child)},blur(){},focus(){},classList:{toggle(){}},
     getBoundingClientRect(){return {top:0,left:0,bottom:680}},
     setAttribute(){},setPointerCapture(){},getContext:()=>ctx,
     querySelector:tag=>element(tag),closest:()=>null,
     addEventListener(type,fn){this[type]=fn}};
 }
 for(const m of read('index.html').matchAll(/<(\w+)[^>]*? id="(\w+)"/g))elements[m[2]]=element(m[1]);
 const listen=(type,fn)=>{events[type]=fn};
 const document={
   getElementById:id=>elements[id],createElement:element,addEventListener:listen,
   querySelector:q=>q==='header'?element(q):elements[q.slice(1)]
 };
 const window={addEventListener:listen,matchMedia:()=>({matches:true}),ArcadeSolo:{active:v=>signals.push(v)}};
 const localStorage={
   getItem(){if(failStorage)throw Error('denied');return save},
   setItem(k,v){if(failStorage)throw Error('denied');assert.match(k,/^stack/);save=v}
 };
 const sandbox=vm.createContext({document,window,localStorage,
   getComputedStyle:()=>({position:'absolute'}),requestAnimationFrame:fn=>frames.push(fn)});
 for(const file of ['engine.js','motion.js','paint.js','game.js'])vm.runInContext(read(file),sandbox);
 function key(code,target=elements.scene){
   events.keydown({code,target,preventDefault(){}});
 }
 function tick(n=16,interval=50){
   for(let i=0;i<n;i++)frames.shift()?.(clock+=interval);
 }
 function action(act){
   assert.ok(elements.paper.innerHTML.includes('data-act="'+act+'"'),act);
   elements.paper.click({target:{closest:()=>({dataset:{act}})}});
 }
 return {el:elements,events,signals,key,tick,action,save:()=>JSON.parse(save)};
}
test('模拟首局键鼠、暂停、随手记、聊天、存档、交付和蓝图重开',()=>{
 const {el,events,signals,key,tick,action,save}=harness();
 assert.equal(el.home.onclick,undefined);
 el.quick.onclick();action('job0');tick(2);
 assert.equal(signals.at(-1),true);
 key('KeyB');key('Space',{closest:()=>true});
 assert.equal(save().runs[0],undefined);
 el.drop.onclick();tick(2);events['arcade-pause']();
 assert.equal(signals.at(-1),false);
 key('Space');tick(6);action('continue');tick();
 events.blur();action('home');
 el.resume.onclick();tick(2);
 assert.equal(save().runs[0].moves.length,1);
 key('Digit2');key('KeyR');key('Space');tick();
 assert.equal(el.proof.disabled,false);
 key('Enter');tick(36);
 assert.equal(signals.at(-1),false);
 assert.equal(save().blueprints[0].stars,3);
 assert.equal(save().runs[0],undefined);
 action('retry');el.plan.onclick();tick(2);
 assert.match(el.advice.textContent,/蓝影/);
 events.visibilitychange();events.pagehide();action('home');
 el.career.onclick();action('job3');tick(2);
 assert.match(el.brief.innerHTML,/挂点/);
 el.pause.onclick();action('home');el.high.onclick();action('job15');tick(2);
 assert.equal(el.proof.hidden,true);
});
test('拒写时拖放落空、撤销与重试仍可操作',()=>{
 const {el,events,action,tick}=harness(true);
 assert.match(el.storage.textContent,/无法写入/);
 el.quick.onclick();action('job0');tick(2);
 const event={button:0,pointerId:1,clientX:600,clientY:220};
 el.scene.pointerdown(event);el.scene.pointermove({...event,clientX:80});el.scene.pointerup({...event,clientX:80});
 tick(32);assert.match(el.advice.textContent,/落空.*回收/);
 assert.equal(el.veil.hidden,true);
 el.undo.onclick();tick();assert.equal(el.undo.disabled,true);
 el.drop.onclick();tick();assert.equal(el.undo.disabled,false);
 events.blur();action('retry');tick();assert.equal(el.undo.disabled,true);
});

// Every surviving contact must still touch an earlier rigid body or an
// island. Rebuild independently to catch stale ids and overlapping cells.
function checkBoard(s){
 const scratch=E.create(s.id,s.kit);
 scratch.bases=s.bases;
 const cells=new Set();
 for(const b of s.blocks){
   assert.deepEqual(E.landing(scratch,b.k,b.r,b.x,b.pin),b);
   for(const cell of b.cells){
     assert.ok(!cells.has(String(cell)));cells.add(String(cell));
   }
   scratch.blocks.push(b);
 }
 assert.equal(s.height,Math.max(0,...s.blocks.map(p=>p.y+p.h)));
 assert.equal(s.ready,E.meets(s));
 assert.ok(E.stress(s,s.report.wind||0,s.report.load).risk<1);
 if(s.id!==E.endless){
   const left=s.job.stock.slice();
   for(const b of s.blocks)left[b.k]--;
   assert.deepEqual(s.stock,left);
 }
 assert.deepEqual(E.unpack(JSON.parse(JSON.stringify(E.pack(s)))),s);
}
test('顶端失稳只回收掉落的木料，原位继续完成三星交付',()=>{
 const s=E.create(0);
 E.place(s,0,0,7);
 const base=structuredClone(s);
 const plan=E.preview(s,1,0,8);
 assert.ok(plan.report.risk>=1);
 assert.deepEqual(s,base);
 E.place(s,1,0,8);
 assert.equal(s.status,'build');
 assert.equal(s.damage.report.i,1);
 assert.deepEqual(s.blocks,base.blocks);
 assert.deepEqual(s.stock,base.stock);
 assert.deepEqual(E.undo(s),base);checkBoard(s);
 E.place(s,1,1,8);E.proof(s);assert.equal(s.stars,3);
 const data=E.progress(JSON.stringify({blueprints:{0:E.pack(s)}}));
 assert.equal(data.blueprints[0].stars,3);
 assert.deepEqual(E.unpack(data.blueprints[0]).blocks,s.blocks);
});
test('双柱横梁失去一端后仍由另一柱支撑，接触索引随保留木料更新',()=>{
 const s=E.create(8,1);
 E.place(s,1,1,7);E.place(s,1,1,8,true);E.place(s,1,0,6,true);
 const before=structuredClone(s);
 assert.equal(s.blocks[2].feet.length,2);
 E.place(s,0,0,5);
 assert.equal(s.damage.report.i,0);assert.equal(s.damage.recovered,2);
 assert.deepEqual(s.blocks[0],before.blocks[1]);
 assert.equal(s.blocks[1].y,before.blocks[2].y);
 assert.deepEqual(s.blocks[1].feet,[{x:8.5,y:4,id:0}]);
 assert.equal(s.blocks[1].pin,true);
 checkBoard(s);assert.deepEqual(E.undo(s),before);
});
test('左岸连锁倾覆不动右岸，断钉不退，余料可重建桥面',()=>{
 const s=E.create(1);
 E.place(s,0,0,4);E.place(s,0,0,10);E.place(s,1,0,4,true);
 const before=structuredClone(s);
 E.place(s,6,0,5);
 assert.equal(s.damage.waves.length,3);assert.equal(s.damage.pins,1);
 assert.equal(s.pins,1);assert.deepEqual(s.blocks,[before.blocks[1]]);
 assert.equal(s.ready,false);checkBoard(s);
 assert.deepEqual(E.undo(s),before);
 E.place(s,0,0,4);E.place(s,6,0,5);
 assert.equal(s.ready,true);E.proof(s);assert.equal(s.status,'won');
});
test('检修支持原位补铆和无损拆回，拆掉承重配重前能预判二次失稳',()=>{
 const s=E.create();E.place(s,3,0,7);E.place(s,1,1,7);
 assert.ok(E.trial(s).risk>1);
 assert.equal(E.service(s,'lift',0),false);
 const fix=E.previewService(s,'pin',0);
 assert.ok(E.trial(fix).risk<1);
 assert.equal(s.blocks[0].pin,false);assert.equal(s.pins,2);
 assert.ok(E.service(s,'pin',0));assert.deepEqual(s,fix);
 assert.equal(E.service(s,'pin',0),false);
 E.proof(s);assert.equal(s.status,'won');
 const t=E.create(14);
 E.place(t,1,0,9,true);E.place(t,5,0,9);E.place(t,5,0,12);
 const prev=structuredClone(t);
 assert.equal(E.previewService(t,'lift',0),null);
 const risky=E.previewService(t,'lift',1);
 assert.equal(risky.damage.report.reason,'倾覆');
 assert.deepEqual(t,prev);
 E.service(t,'lift',1);assert.deepEqual(t,risky);
 assert.deepEqual(E.undo(t),prev);checkBoard(t);
 E.service(prev,'lift',2);E.service(prev,'lift',1);E.service(prev,'lift',0);
 assert.equal(prev.pins,prev.job.pins);
 assert.deepEqual(prev.stock,prev.job.stock);
});
test('冲高退回四块再搭到五块不会重复发放补给',()=>{
 const s=E.create(E.endless);
 for(const m of [[0,0,7,true],[0,0,7],[1,1,8,true],[1,1,8,true],[3,2,7]])E.place(s,...m);
 assert.equal(s.status,'supply');E.supply(s,0);
 E.place(s,0,0,6);
 assert.ok(s.damage);assert.equal(s.blocks.length,4);
 E.place(s,3,2,7);
 assert.equal(s.blocks.length,5);assert.equal(s.status,'build');
 assert.equal(s.level,1);assert.equal(E.supply(s,1),false);
 assert.equal(E.nextTest(s),10);checkBoard(s);
});
test('反复续建跨过原先的存档长度限制，非法支点和伪造库存被拒绝',()=>{
 const s=E.create();
 E.place(s,0,0,7);
 // One operation beyond the journal rollover, then reload and undo.
 for(let i=0;i<256;i++)E.place(s,1,0,8);
 assert.ok(s.anchor);assert.equal(s.blocks.length,1);checkBoard(s);
 const raw=JSON.stringify({runs:{0:E.pack(s)},recent:0});
 const data=E.progress(raw);
 assert.equal(data.recent,0);assert.deepEqual(E.unpack(data.runs[0]),s);
 assert.deepEqual(E.undo(s).blocks,s.blocks);
 for(const patch of [{layout:[[0,0,0,false]]},{wind:40},{pins:8},{stages:[[1,[]]]}]){
   const saved=JSON.parse(raw).runs[0];
   Object.assign(saved.anchor,patch);
   assert.equal(E.unpack(saved),null);
 }
});
test('动画按落距计时，冲击只沿受力分支传播，倒塌终帧与续建坐标完全一致',()=>{
 assert.ok(M.fallTime(1)<M.fallTime(6));
 const s=E.create(1);E.place(s,0,0,4);E.place(s,0,0,10);
 const quiet=M.flex(s.blocks,s.report,1);
 const active=M.flex(s.blocks,s.report,1,{dt:.05,i:0,power:1,side:1});
 assert.notDeepEqual(active[0],quiet[0]);assert.deepEqual(active[1],quiet[1]);
 E.place(s,1,0,4,true);E.place(s,6,0,5);
 const a=M.plan(s,'fall',{at:2,from:{hand:6}});
 assert.equal(a.waves.length,3);
 const frame=M.sample(s,2+a.end,a);
 assert.deepEqual(frame.blocks,s.blocks);
 assert.deepEqual(frame.poses,M.sample(s,2+a.end,null).poses);
 for(let i=0;i<35;i++){
   const snap=M.sample(s,2+a.end*i/35,a);
   for(const pose of snap.poses)assert.ok(Object.values(pose).every(Number.isFinite));
 }
});

test('失稳途中暂停、重新加载、直接续建，未触发失败弹窗或自动回滚',()=>{
 const {el,events,key,tick,action,save,signals}=harness();
 el.quick.onclick();action('job0');tick(2);
 key('Space');tick();key('ArrowRight');tick(2);
 assert.match(el.advice.textContent,/倾覆/);
 key('Space');tick(8);
 const damaged=E.unpack(save().runs[0]);
 assert.equal(damaged.blocks.length,1);assert.equal(damaged.damage.recovered,1);
 events['arcade-pause']();tick();assert.equal(signals.at(-1),false);
 action('continue');tick(24);
 assert.equal(signals.at(-1),true);assert.equal(el.veil.hidden,true);
 assert.match(el.advice.textContent,/保住 1 块.*回收 1 块/);
 const reload=harness(false,JSON.stringify(save()));
 reload.el.resume.onclick();reload.tick(3);
 assert.match(reload.el.brief.innerHTML,/塔高 2/);
 reload.key('Digit2');reload.key('KeyR');reload.key('Space');
 reload.tick();reload.key('Enter');reload.tick(36);
 assert.equal(reload.save().blueprints[0].stars,3);
});
test('检修点选、方向切换、吊回、补铆，以及试载事故的一键撤销',()=>{
 const {el,key,tick,action,save}=harness();
 el.quick.onclick();action('job0');tick();
 // T beam on one foot with a mast near the left edge: passes placement,
 // but can't take the extra test load without reinforcing its base.
 key('Digit4');key('Space');tick();
 key('Digit2');key('KeyR');key('ArrowLeft');key('Space');tick();
 // The three-cell base starts at x=7. Moving it left would center the
 // mast above the foot and remove the intended overturning moment.
 assert.deepEqual(save().runs[0].moves,[[3,0,7,false],[1,1,7,false]]);
 assert.match(el.advice.textContent,/试载会使第 1 块/);
 key('Enter');tick(38);assert.equal(el.veil.hidden,true);
 assert.match(el.advice.textContent,/接住 1/);
 const after=E.unpack(save().runs[0]);assert.equal(after.height,4);
 key('KeyZ');tick(2);assert.equal(E.unpack(save().runs[0]).height,6);
 el.repair.onclick();tick(2);assert.match(el.meter.innerHTML,/1 号.*补铆/);
 assert.equal(el.lift.disabled,true);key('ArrowRight');tick();
 assert.match(el.meter.innerHTML,/2 号/);assert.equal(el.lift.disabled,false);
 el.scene.pointerdown({pointerId:2,button:0,clientX:620,clientY:520});tick(3);
 assert.match(el.meter.innerHTML,/1 号/);
 key('ArrowRight');key('KeyD');tick();
 assert.equal(E.unpack(save().runs[0]).height,2);
 key('KeyZ');tick();key('KeyX');key('KeyF');tick();
 assert.ok(E.unpack(save().runs[0]).blocks[0].pin);
 assert.equal(el.proof.disabled,false);el.proof.onclick();tick(36);
 assert.equal(save().blueprints[0].stars,3);
});
test('旋转一周不漂移，拖出场外取消，窄屏和横屏动画坐标有效',()=>{
 const {el,key,tick,action,save}=harness();
 el.quick.onclick();action('job0');
 el.scene.clientWidth=375;el.scene.clientHeight=400;
 tick(3);key('Digit2');
 for(let i=0;i<4;i++)el.turn.onclick();
 key('Space');tick();
 assert.deepEqual(save().runs[0].moves[0],[1,0,6,false]);
 const drag={pointerId:2,button:0,clientX:180,clientY:200};
 el.scene.pointerdown(drag);el.scene.pointermove({...drag,clientX:68});
 el.scene.pointerup({...drag,clientX:-20});
 assert.equal(save().runs[0].moves.length,1);
 el.scene.clientWidth=812;el.scene.clientHeight=195;
 tick();key('Space');tick(32);assert.equal(el.veil.hidden,true);
});
