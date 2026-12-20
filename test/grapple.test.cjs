'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dir=path.resolve(__dirname,'../release/public/grapple');
const E=require(path.join(dir,'engine.js'));
const tick=(g,n,u={})=>{for(let i=0;i<n;i++)E.step(g,u)};

// The courier reacts only to the same gold and blue cues as the player.
// Four ticks in focus mode are about 0.2 seconds of wall time.
function deliver(g,high=true){
  let cue=0,wait=0;
  for(let t=0;t<4000&&g.status==='play';t++){
    const kind=g.map.gaps[g.check].kind;
    const reel=kind==='t'||(high&&kind==='f');
    let hook=g.ground;
    if(g.rope){
      const p=E.guide(g);
      cue=(p.go||p.transfer)?cue+1:0;
      hook=cue<4;
      if(!hook){wait=p.transfer?24:0;cue=0}
    }else if(wait){wait--;hook=!wait}
    E.step(g,{hook,reel});
    assert.equal(g.restore,0,g.spec.name+' '+kind+' '+g.reason);
  }
  assert.equal(g.status,'won',g.spec.name);
  assert.equal(g.check,g.spec.code.length);
  assert.ok(E.score(g)>1);
}
test('六条短途用提示完成，默认第一关无需收绳滑翔，影子确定可复现',()=>{
  for(let i=0;i<6;i++){
    const g=E.create(i);deliver(g,false);
    assert.ok(g.trace.length>10&&g.trace.every(pt=>pt.every(Number.isFinite)));
    const after=JSON.stringify(g);tick(g,9,{hook:true});assert.equal(JSON.stringify(g),after);
  }
  const p=E.create(),q=E.create(),r=E.create();
  deliver(p);deliver(q);deliver(r,false);
  assert.deepEqual(p.trace,q.trace);assert.equal(E.count(p.banked),4);
  assert.ok(E.score(p)<E.score(r));
  assert.equal(E.score(p),Math.round(p.ticks*100/E.HZ)-160);
});
test('挂索后动力收绳并保留切向速度，落点预测不改游戏状态',()=>{
  const g=E.create();tick(g,100);
  assert.equal(g.ticks,0);
  tick(g,1,{hook:true});const start=g.rope.len;
  tick(g,75,{hook:true});
  assert.ok(g.rope.len<start&&g.vx>450&&g.vy<0);
  const prev=JSON.stringify(g),vx=g.vx;
  assert.equal(E.guide(g).pad,1);assert.equal(JSON.stringify(g),prev);
  E.step(g);assert.equal(g.rope,null);assert.equal(g.vx,vx);
  tick(g,120);assert.equal(g.check,1);assert.equal(g.banked,1);
});
test('双环取信、红棘、移动环、风带和长峡单次飞越',()=>{
  const g=E.create(4);
  assert.equal(E.target(g,false).branch,false);assert.equal(E.target(g,true).branch,true);
  const m=E.create(2).map.rings[1];
  assert.notEqual(E.ringAt(m,1).x,E.ringAt(m,90).x);
  const atGap=(route,index)=>{
    const d=E.create(route);d.check=index;Object.assign(d,d.map.pads[index]);return d;
  };
  const t=atGap(3,1);tick(t,61,{hook:true});assert.equal(t.reason,'红棘');
  const s=atGap(3,1);tick(s,68,{hook:true,reel:true});assert.equal(E.guide(s).go,true);
  assert.ok(s.rope.len<t.map.pads[1].y-205);
  const a=atGap(1,1),b=atGap(1,1);b.map.winds=[];
  for(const game of [a,b]){tick(game,73,{hook:true});tick(game,23)}
  assert.ok(a.vy<b.vy);
  for(const [reel,glide] of [[false,true],[true,false],[false,false]]){
    const d=atGap(4,2);tick(d,90,{hook:true,reel});
    assert.equal(E.guide(d,glide).go,reel||glide);
    tick(d,170,{glide});assert.equal(d.check,reel||glide?3:2);
  }
});
test('失手只保留归档邮件，回退检查点，超时或损坏失败，重开归零',()=>{
  const g=E.create();tick(g,56,{hook:true});
  while(!g.restore&&g.ticks<230)E.step(g);
  assert.ok(g.collected);assert.equal(g.penalty,3);assert.equal(g.falls,1);
  tick(g,70);assert.equal(g.x,0);assert.equal(g.collected,0);
  deliver(g);assert.equal(g.falls,1);
  const timed=E.create();tick(timed,6000,{hook:true});
  assert.equal(timed.status,'lost');assert.equal(timed.reason,'超时');
  const t=E.newTrip();t.life=1;
  const last=E.create(0,t);tick(last,45,{hook:true});tick(last,190);
  assert.equal(last.status,'lost');assert.equal(t.life,0);
  const fresh=E.create();assert.equal(fresh.penalty+fresh.check+fresh.ticks,0);
  assert.equal(E.newTrip().life,5);
});
test('空中存档回到最近栈台，耐久、罚时、计时和信件保留',()=>{
  const t=E.newTrip(),g=E.create(0,t);
  tick(g,45,{hook:true});tick(g,180);tick(g,76,{hook:true});tick(g,90);
  assert.equal(g.check,1);tick(g,35,{hook:true});assert.ok(g.rope);
  const copy=E.loadTrip(E.saveTrip(t,g)),q=E.create(0,copy);
  assert.equal(copy.life,4);assert.equal(q.penalty,3);assert.equal(q.ticks,g.ticks);
  assert.equal(q.check,1);assert.equal(q.x,g.map.pads[1].x);assert.equal(q.banked,1);
  assert.equal(q.rope,null);deliver(q);
});
test('完整八站连续远征，林间与峭壁线均可无升级通关，补给站可续玩',()=>{
  for(const high of [false,true]){
    let t=E.newTrip(),sum=0;
    for(let i=0;i<E.legs;i++){
      assert.equal(t.leg,i);t.high=high;
      const g=E.create(i,t),initial=t.stamps;
      deliver(g);
      assert.equal(t.stamps,initial+E.reward(g));sum+=E.score(g);
      assert.equal(t.total,sum);
      if(i<7){
        t=E.loadTrip(E.saveTrip(t,g));assert.ok(t.stops);assert.equal(t.record,null);
      }
    }
    assert.equal(t.leg,8);assert.ok(t.delivered>20);assert.equal(t.life,5);
  }
});
test('装备不能透支和重复购买，修理有上限，升级对实际飞行生效',()=>{
  const t=E.newTrip();assert.equal(E.buy(t,0),false);t.stops=true;
  assert.equal(E.buy(t,0),false);assert.ok(E.buy(t,5));assert.equal(t.life,6);assert.equal(t.stamps,0);
  t.stamps=20;assert.equal(E.buy(t,5),false);
  for(let i=0;i<5;i++){assert.ok(E.buy(t,i));assert.equal(E.buy(t,i),false)}
  t.leg=7;t.high=true;
  const g=E.create(0,E.loadTrip(E.saveTrip(t)));
  assert.equal(g.wing,2.2);assert.equal(g.limit,g.spec.limit+12);
  deliver(g);assert.equal(E.count(g.banked),9);
});
test('拒绝损坏、越界与夹带游戏状态的存档',()=>{
  for(const value of ['bad','null','{}','[]','0',null])assert.equal(E.loadTrip(value),null);
  const t=E.newTrip();E.saveTrip(t,E.create(0,t));
  for(const bad of [{leg:8},{kit:-1},{kit:32},{high:'true'},{life:0},{record:{...t.record,check:9}},{record:{...t.record,banked:1}},{record:{...t.record,ticks:9999}}]){
    assert.equal(E.loadTrip(E.saveTrip({...t,...bad})),null);
  }
  const raw=E.saveTrip({...t,record:{...t.record,status:'won',x:1e8}});
  assert.equal(E.create(0,E.loadTrip(raw)).status,'play');
});
test('入口资源、共享脚本顺序与文件命名',()=>{
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  assert.match(html,/<title>飞索行者<\/title>/);
  assert.doesNotMatch(html,/\son[a-z]+\s*=|<script[^>]*>\s*[^<\s]|https?:/i);
  const scripts=[...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(scripts,['/chat.js','/solo.js','engine.js','scene.js','game.js']);
  for(const f of fs.readdirSync(dir))assert.match(f,/^[a-z]+\.(html|css|js|svg)$/);
  for(const f of [...scripts,'cover.svg','style.css'])assert.ok(fs.existsSync(path.join(dir,f.startsWith('/')?'..':'.',f)));
});

// No browser or network. Exercise the page adapter with a deterministic frame clock.
test('页面适配层：禁写存储、按键与触控、聊天隔离、随手记与失焦暂停、远征回营',()=>{
  const stub=()=>{};
  function surface(){
    const handlers={};
    return {dataset:{},children:[],classList:{toggle:stub},append(...a){this.children.push(...a)},
      replaceChildren(...a){this.children=a},closest:()=>false,
      addEventListener(n,f){handlers[n]=f},setPointerCapture:stub,
      fire(n,values={}){handlers[n]?.({target:this,preventDefault:stub,...values})}};
  }
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  const el=Object.fromEntries([...html.matchAll(/ id="(\w+)"/g)].map(m=>[m[1],surface()]));
  const canvas=surface(),header=surface();
  canvas.clientWidth=1920;canvas.clientHeight=1080;
  const gradient={addColorStop:stub};
  const ctx=new Proxy({createRadialGradient:()=>gradient,createLinearGradient:()=>gradient},{
    get:(t,p)=>t[p]??stub
  });
  canvas.getContext=()=>ctx;
  const inputs=['reel','glide','hook'].map(key=>({...surface(),dataset:{key}}));
  const document={...surface(),getElementById:id=>el[id],querySelectorAll:()=>inputs,createElement:surface,
    querySelector:q=>q==='canvas'?canvas:q==='header'?header:null};
  let now=0,frame,playing;
  const window={...surface(),Grapple:E,ArcadeSolo:{active(on){playing=on}}};
  const sandbox=vm.createContext({window,document,devicePixelRatio:1,performance:{now:()=>now},Path2D:class{},
    cancelAnimationFrame:()=>{frame=null},requestAnimationFrame:f=>{frame=f;return 1}});
  for(const file of ['scene.js','game.js'])vm.runInContext(fs.readFileSync(path.join(dir,file),'utf8'),sandbox);
  const run=(count=1)=>{for(let i=0;i<count;i++){now+=1000/60;frame(now)}};
  const key=(code,down=true)=>window.fire(down?'keydown':'keyup',{code});
  const select=label=>el.choices.children.find(b=>b.textContent===label).fire('click');
  assert.equal(playing,false);assert.equal(el.warning.hidden,false);
  el.quick.onclick();run();assert.equal(playing,true);
  const start=el.clock.textContent;
  window.fire('keydown',{code:'Space',target:{closest:()=>true}});run();assert.equal(el.clock.textContent,start);
  key('Space');run(37);assert.equal(el.guide.className,'go');
  window.fire('arcade-pause');assert.equal(playing,false);
  select('继续飞行');run();assert.equal(el.cue.textContent,'按住挂索');
  key('Space');run(3);key('Space',false);run(45);
  assert.equal(el.letters.textContent,'1/4');
  window.fire('blur');select('回到营地');el.long.onclick();
  canvas.clientWidth=390;canvas.clientHeight=844;window.fire('resize');
  canvas.fire('pointerdown',{button:0,pointerId:1});run(42);
  assert.equal(el.cue.textContent,'松手！');
  canvas.fire('pointerup',{pointerId:1});run(47);
  document.hidden=true;document.fire('visibilitychange');assert.equal(playing,false);
  document.hidden=false;select('保存回营');el.long.onclick();run();
  assert.equal(el.letters.textContent,'1/4');assert.equal(playing,true);
  key('Escape');select('重置远征');select('重新出发');run();
  assert.equal(el.letters.textContent,'0/4');
  window.fire('blur');select('飞行手册');select('知道了');select('保存回营');
  assert.equal(playing,false);
});

test('六条路线上都能凭实际按键同时取得三印，包含单索滑翔过长峡',()=>{
  // Hold durations are in physics ticks. The landing point and momentum
  // of each jump carry into the next cast after the landing animation.
  const solutions=[
    [69,67,73,66],[69,71,64,74,68],[69,67,74,69,68,74],
    [69,63,72,74,67,68],[79,65,81,70,76,65,64],[77,61,78,70,59,65,76,72]
  ];
  solutions.forEach((sequence,i)=>{
    const g=E.create(i);
    sequence.forEach((n,j)=>{
      const kind=g.spec.code[j];
      tick(g,n,{hook:true,reel:'ft'.includes(kind),glide:kind==='c'});
      for(let k=0;k<270&&!g.ground;k++)E.step(g,{glide:kind==='c'});
      assert.equal(g.check,j+1,g.spec.name+' 第 '+(j+1)+' 段');
      assert.equal(E.count(g.banked),j+1);
      tick(g,E.LAND_TICKS);
    });
    assert.equal(g.skips,[...g.spec.code].filter(k=>k==='c').length);
    assert.equal(E.seals(g),7,g.spec.name);
  });
});
test('接力长峡稍早按住时会在进入射程后抓住第二环',()=>{
  const g=E.create(4);
  g.check=2;Object.assign(g,g.map.pads[2]);
  tick(g,72,{hook:true});assert.ok(E.guide(g).transfer);
  E.step(g);assert.equal(E.target(g),null);
  tick(g,19,{hook:true});
  assert.ok(g.rope);assert.equal(g.casts,2);
});
