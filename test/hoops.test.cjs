'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const H=require('../release/public/hoops/engine.js');
function ready(stage=-1,seed=1){
 const g=H.create({stage,seed});
 for(let i=0;i<70&&g.freeze;i++)H.step(g);
 assert.equal(g.freeze,0);return g;
}
function ticks(g,n,input){for(let i=0;i<n;i++)H.step(g,input)}
function shoot(g,n=38){
 H.command(g,'shot');ticks(g,n);H.command(g,'up');
}
function free(g){
 Object.assign(g.players[2],{x:440,y:30});
 Object.assign(g.players[3],{x:-440,y:30});
}
function memory(){
 let raw=null;
 return {getItem:()=>raw,setItem:(k,v)=>{assert.equal(k,'hoops.league.v1');raw=v}};
}
test('入口、独立资源及公共脚本次序',()=>{
 const root=path.resolve(__dirname,'../release/public/hoops');
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.ok(html.includes('<title>街角篮球</title>'));
 const common='<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>';
 assert.ok(html.includes(common)&&html.indexOf(common)<html.indexOf('engine.js'));
 assert.match(html,/href="\/"/);
 assert.doesNotMatch(html,/https?:|\son\w+=|<script>/);
 for(const f of fs.readdirSync(root))assert.match(f,/^[a-z]+\.(?:svg|html|css|js)$/);
 const svg=fs.readFileSync(path.join(root,'cover.svg'),'utf8');
 assert.match(svg,/viewBox="0 0 960 720"/);assert.doesNotMatch(svg,/<text|<image/);
});
test('关键球完美远投，领先终局锁定，重开为新比赛',()=>{
 const g=ready();free(g);assert.deepEqual(g.score,[5,5]);
 shoot(g);assert.equal(g.ball.value,3);assert.equal(g.ball.quality,1);
 ticks(g,64);assert.equal(g.winner,0);assert.deepEqual(g.score,[8,5]);
 const old=JSON.stringify(g);H.command(g,'pass');ticks(g,100);assert.equal(JSON.stringify(g),old);
 const fresh=H.create();assert.deepEqual(fresh.score,[5,5]);assert.equal(fresh.winner,-1);
 assert.equal(fresh.ball,null);assert.equal(fresh.clock,16);
});
test('离线验证球场绘图参数，覆盖出手、篮板和空中传接',()=>{
 const vm=require('node:vm');
 let depth=0,draws=0;
 const context=new Proxy({
  createLinearGradient(){return {addColorStop(){}}},
  save(){depth++},restore(){assert.ok(depth>0);depth--},
  drawImage(){draws++}
 },{get:(obj,k)=>obj[k]||((...args)=>{
  for(const a of args)if(typeof a!=='string')assert.ok(Number.isFinite(a),String(k));
 })});
 const surface=()=>({getContext:()=>context});
 const source=fs.readFileSync(path.resolve(__dirname,'../release/public/hoops/court.js'),'utf8');
 const court=vm.runInNewContext(source+'\ncreateCourt',{Hoops:H,document:{createElement:surface}});
 const paint=court(surface());
 const g=ready(0);free(g);paint(g);
 H.command(g,'pass');ticks(g,8);paint(g);ticks(g,19);paint(g);
 H.command(g,'shot');ticks(g,38);paint(g);H.command(g,'up');g.ball.good=false;paint(g);
 ticks(g,55);paint(g);assert.equal(depth,0);assert.equal(draws,6);
});
test('弧线计分边界、近筐节奏、早放和超时松手',()=>{
 for(const [d,v] of [[H.ARC-1,2],[H.ARC,3],[90,2]]){
  const g=ready();free(g);g.players[0].y=d;
  shoot(g,Math.round(H.ideal(g.players[0])*60));assert.equal(g.ball.quality,1);assert.equal(g.ball.value,v);
  ticks(g,60);assert.equal(g.winner,0);
 }
 const g=ready();free(g);shoot(g,12);assert.ok(g.ball.quality<.2);
 const late=ready();free(late);H.command(late,'shot');ticks(late,72);assert.equal(late.ball.type,'shot');assert.ok(!late.aim);
});
test('假投骗跳、冲刺冷却与场地边界',()=>{
 const g=ready();g.players[2].y=340;shoot(g,4);
 assert.equal(g.owner,0);assert.ok(g.players[2].jump>0);assert.equal(g.stats[0][1],0);
 H.command(g,'dash');ticks(g,16,{x:1});assert.ok(g.players[0].x>80);
 H.command(g,'dash');assert.equal(g.players[0].burst,0);
 ticks(g,190,{x:1,y:1});assert.ok(g.players[0].x<=475&&g.players[0].y<=580);
});
test('传切持续到接球后，回传重新控制切入人，挡拆制造顺下',()=>{
 const g=ready();free(g);H.command(g,'pass');ticks(g,26);
 assert.equal(g.owner,1);assert.equal(g.control,1);assert.equal(g.order,'cut');
 const start=H.dist(g.players[0]);ticks(g,32);assert.ok(H.dist(g.players[0])<start-70);
 free(g);H.command(g,'pass');ticks(g,36);assert.equal(g.owner,0);
 const s=ready();H.command(s,'pick');ticks(s,75);assert.equal(s.order,'roll');assert.ok(s.players[2].daze>0);
 const y=s.players[1].y;ticks(s,18);assert.ok(s.players[1].y<y);
});
test('传球路线遭截、抢断后禁止直接投篮，带出再攻',()=>{
 const g=ready();const [a,b,d]=g.players;
 d.x=(a.x+b.x)/2;d.y=(a.y+b.y)/2;
 H.command(g,'pass');ticks(g,17);assert.equal(g.turn,1);assert.equal(g.stats[1][3],1);
 g.control=0;Object.assign(a,{x:10,y:110});Object.assign(d,{x:10,y:160,burst:0});
 H.command(g,'pick');assert.equal(g.owner,0);assert.ok(g.clear);assert.equal(g.clock,16);
 H.command(g,'shot');assert.equal(g.aim,false);
 H.command(g,'dash');ticks(g,80,{y:1});assert.equal(g.clear,false);H.command(g,'shot');assert.ok(g.aim);
});
test('换权可向外传球完成出线，投进后换发且不要求重复出线',()=>{
 const g=ready(0);free(g);
 g.clear=true;Object.assign(g.players[0],{x:0,y:224});
 H.command(g,'pass');ticks(g,25);assert.equal(g.owner,1);assert.equal(g.clear,false);
 shoot(g);ticks(g,54);assert.equal(g.turn,1);assert.equal(g.clock,16);assert.equal(g.clear,false);assert.equal(g.score[0],3);
});
test('16 秒违例换权，压哨出手仍计分',()=>{
 const g=ready();g.clock=.01;H.step(g);assert.equal(g.owner,2);assert.equal(g.clock,16);assert.equal(g.turn,1);
 H.command(g,'shot');assert.equal(g.players[0].jump,0);
 const q=ready();free(q);q.clock=.65;shoot(q);ticks(q,80);assert.equal(q.winner,0);
});
test('防守切换、封盖、篮板落点、进攻板与防守板',()=>{
 const g=ready(0);g.clock=.01;H.step(g);ticks(g,65);
 H.command(g,'pass');assert.equal(g.control,1);H.command(g,'pass');assert.equal(g.control,0);
 Object.assign(g.players[0],{x:0,y:340});Object.assign(g.players[2],{x:0,y:405});
 g.aim=true;g.charge=.50;H.command(g,'shot');ticks(g,14);
 assert.equal(g.stats[0][4],1);assert.equal(g.ball.type,'loose');
 for(const id of [0,2]){
  const s=structuredClone(g);
  for(const p of s.players)Object.assign(p,{x:465,y:550,jump:0,lock:0});
  Object.assign(s.ball,{tx:-100,ty:135,age:s.ball.duration});
  Object.assign(s.players[id],{x:-100,y:135});
  H.step(s);assert.equal(s.owner,id);assert.equal(s.stats[id>>1][2],1);
  assert.equal(s.clear,id===0);assert.equal(s.clock,16);
 }
});
test('打铁后提前起跳优先夺板',()=>{
 const g=ready();free(g);shoot(g);g.ball.good=false;
 while(g.ball.type==='shot')H.step(g);
 assert.equal(g.ball.type,'loose');const b=g.ball;
 b.age=b.duration*.84;const pos=H.position(g);
 Object.assign(g.players[g.control],{x:pos.x,y:pos.y,jump:.35});
 H.step(g);assert.equal(g.stats[0][2],1);assert.equal(g.clear,false);
});
test('联赛存档可精确还原传球和飞行，拒写、截断与损坏安全降级',()=>{
 const g=ready(0);const store=memory();free(g);H.command(g,'pass');ticks(g,6);
 assert.ok(H.save(store,g));const copy=H.load(store).game;assert.deepEqual(copy,g);
 for(const v of [g,copy]){ticks(v,23);shoot(v);ticks(v,6)}
 assert.deepEqual(copy,g);assert.equal(g.ball.type,'shot');assert.ok(H.save(store,g));
 const after=H.load(store).game;ticks(g,58);ticks(after,58);assert.deepEqual(after,g);
 const denied={getItem(){throw Error()},setItem(){throw Error()}};
 assert.ok(H.load(denied).error);assert.equal(H.save(denied,g),false);
 for(const raw of ['null','{','{}',JSON.stringify({...g,owner:8}),JSON.stringify({...g,players:[]}),JSON.stringify({...g,boost:[99,0,0]})]){
  assert.ok(H.load({getItem:()=>raw}).error);
 }
 assert.equal(H.save(store,ready()),false);
});
test('无人操作电脑能取胜，败局重开保留队伍、站次与强化',()=>{
 const g=ready(0,25);ticks(g,60*300);assert.equal(g.winner,1);assert.equal(H.next(g,0),null);
 const fresh=H.create(g);assert.deepEqual(fresh.score,[0,0]);assert.equal(fresh.team,g.team);assert.equal(fresh.stage,g.stage);
 assert.deepEqual(fresh.boost,g.boost);assert.ok(H.valid(fresh));
});
test('固定种子模拟：真实按键时序可连闯五站，逐场保存、进阶到冠军',()=>{
 let g=H.create({stage:0,seed:1});
 const store=memory();
 for(let stage=0;stage<5;stage++){
  assert.equal(g.stage,stage);assert.equal(g.opponent,stage+3);
  for(let i=0;i<9000&&g.winner===-1;i++){
   const p=g.players[g.control];
   if(!g.turn&&g.owner>=0){
    if(g.aim){if(g.charge>=H.ideal(p)-.012)H.command(g,'up')}
    else if(g.live<.08)H.command(g,'pick');
    else if(g.live>.83)H.command(g,'shot');
   }else if(g.turn&&g.owner!==-1&&g.charge>.36)H.command(g,'shot');
   H.step(g,{y:g.clear?1:0});
   if(i%120===0){assert.ok(H.save(store,g));g=H.load(store).game}
  }
  assert.equal(g.winner,0,'第 '+(stage+1)+' 站 '+g.score.join(':'));
  assert.ok(H.save(store,g));g=H.next(H.load(store).game,0);
 }
 assert.equal(g,null);
});
