'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const T=require('../release/public/dice/engine.js');

function oldGame(mode='short',job=0,seed=1,origin=0,vow=0){
 return T.load(JSON.stringify([1,[mode,job,seed,origin,vow],[]]));
}
function simulate(mode,job,seed,vow=0,trace=false){
 const s=oldGame(mode,job,seed,0,vow);
 function doIt(...a){assert.ok(T.play(s,...a),a.join(' '))}
 let bossTurns=0;
 for(let n=0;n<500;n++){
  if(trace&&n%17===4)assert.deepEqual(T.load(T.save(s)),s);
  if(s.page==='loot'){
   let i=s.runes.indexOf(0);
   if(s.offers[2].kind==='relic'||i<0)doIt('take',2,0);
   else doIt('take',0,i);
  }else if(s.page==='map'){
   const shop=s.paths.indexOf('shop');
   doIt('path',shop>=0&&s.gold>=52&&s.hp>s.max*0.55?shop:0);
  }else if(s.page==='shop'){
   if(s.offers[0]&&s.gold>=52)doIt('take',0,0);
   else if(s.offers[3]&&s.hp<s.max-6&&s.gold>=16)doIt('take',3,0);
   else doIt('take',-1,0);
  }else if(s.page==='battle'){
   if(s.enemy.phase===2)bossTurns++;
   // A deliberately simple baseline, greedy and without tuning.
   for(const k of [1,2,0,3]){
    if(T.forecast(s).kill)break;
    let best=-1,value=-1;
    for(let i=0;i<s.dice.length;i++){
     const a=T.preview(s,i,k);
     if(!a.error){
      const v=a.hit+a.guard+a.venom*2+a.power+a.energy*2;
      if(v>value){best=i;value=v}
     }
    }
    if(best>=0)doIt('use',best,k);
    else if(s.rolls&&s.dice.length&&k<3){
     doIt('roll');
     let i=s.dice.findIndex((_,i)=>!T.preview(s,i,k).error);
     if(i>=0)doIt('use',i,k);
    }
    if(s.page!=='battle')break;
   }
   if(s.page==='battle')doIt('end');
  }else return {s,bossTurns};
 }
 throw Error('unreachable end');
}

test('锁骰重掷与调点只作用于合法目标，重复锁定不改变存档',()=>{
 const s=T.create(),start=T.save(s);
 assert.deepEqual(s.dice.map(d=>d.value),[2,3,4,5]);
 assert.ok(T.play(s,'lock',2));assert.ok(T.play(s,'lock',2));
 assert.equal(T.save(s),start);
 T.play(s,'lock',1);T.play(s,'roll');
 assert.equal(s.dice[1].value,3);assert.equal(s.rolls,0);
 assert.equal(T.play(s,'roll'),false);
 assert.ok(T.play(s,'tune',1,-1));assert.equal(s.energy,2);
 assert.equal(T.play(s,'tune',1,2),false);
 assert.deepEqual(T.load(T.save(s)),s);
});
test('拆分与合并遵守点数守恒、刻印归属及回合边界',()=>{
 const s=T.create('long',0,1,2),total=()=>s.dice.reduce((a,d)=>a+d.value,0);
 const v=total();assert.ok(T.play(s,'split',0));assert.equal(s.dice.length,5);
 assert.equal(s.dice[0].rune,1);assert.equal(s.dice.at(-1).rune,0);
 assert.equal(total(),v);assert.equal(T.play(s,'merge',0,1),false);
 const x=s.dice[0].value;T.play(s,'roll');assert.equal(s.dice[0].value,x);
 T.play(s,'end');assert.equal(s.dice.length,4);assert.equal(s.dice[0].rune,1);
 const a=T.create();assert.equal(T.play(a,'merge',2,3),false);
 assert.ok(T.play(a,'merge',1,0));assert.equal(a.dice[0].value,5);
 assert.equal(T.play(a,'lock',0),false);assert.deepEqual(T.load(T.save(a)),a);
});
test('旧档装备限制、耗能、格挡与蓄力的下轮一次性加成',()=>{
 const s=oldGame();
 assert.equal(T.play(s,'use',1,1),false);
 assert.ok(T.play(s,'use',2,1));assert.equal(s.guard,9);
 assert.equal(T.forecast(s).harm,0);assert.equal(T.play(s,'use',0,1),false);
 assert.ok(T.play(s,'use',1,2));assert.equal(s.energy,1);
 assert.ok(T.play(s,'use',1,3));assert.equal(s.next,5);assert.equal(s.energy,3);
 T.play(s,'end');assert.equal(s.guard,0);assert.equal(s.energy,4);assert.equal(s.power,5);
 assert.equal(T.preview(s,0,0).hit,2*s.dice[0].value+7);
 T.play(s,'use',0,0);assert.equal(s.power,0);assert.equal(s.hp,s.max);
});
test('蛇印、蜂针和夜猎叠毒，毒发在敌方行动前穿甲结算',()=>{
 const s=T.create('short',1,1,3);
 s.dice[0].rune=5;s.enemy.armor=25;s.enemy.hp=8;s.hp=1;
 T.play(s,'use',0,0);assert.equal(s.enemy.poison,8);assert.equal(s.enemy.hp,8);
 assert.equal(T.forecast(s).kill,true);T.play(s,'end');
 assert.equal(s.page,'study');assert.ok(T.play(s,'study',1));assert.equal(s.page,'loot');assert.equal(s.hp,4);
});
test('半血后延迟变招，霜墙小点破甲，赤月奇偶连击',()=>{
 const s=T.create();Object.assign(s.enemy,{id:4,hp:77,max:150});
 const hit=T.intent(s).hit;T.play(s,'use',3,0);
 assert.equal(T.forecast(s).hit,hit);T.play(s,'end');assert.equal(s.enemy.phase,2);
 assert.equal(T.intent(s).name,'裂地');assert.equal(s.hp,s.max-hit);
 const ice=T.create();ice.act=1;ice.enemy.armor=12;T.play(ice,'use',0,0);
 assert.equal(ice.enemy.armor,0);assert.equal(ice.enemy.hp,34);
 const moon=T.create();moon.act=2;T.play(moon,'use',0,1);
 assert.equal(T.preview(moon,0,0).hit,13);assert.equal(T.preview(moon,1,0).hit,10);
});
test('路线、刻印、商店付款、精英额外奖励和祭坛保底',()=>{
 const s=T.create('long',0,1,1);
 s.enemy.hp=1;T.play(s,'use',0,0);assert.ok(T.play(s,'study',0));const id=s.offers[0].id;
 assert.ok(T.play(s,'take',0,2));assert.equal(s.runes[2],id);
 T.play(s,'path',1);assert.equal(s.enemy.id,3);
 s.enemy.hp=1;T.play(s,'use',0,0);assert.equal(s.relics.length,1);
 assert.ok(T.play(s,'take',2,0));assert.equal(s.relics.length,2);
 s.paths=['shop'];T.play(s,'path',0);let gold=s.gold;
 assert.ok(T.play(s,'take',0,0));assert.equal(s.gold,gold-52);
 assert.equal(T.play(s,'take',0,0),false);
 s.gold=0;assert.equal(T.play(s,'take',2,0),false);
 assert.ok(T.play(s,'take',-1,0));assert.equal(s.page,'battle');
 s.page='map';s.paths=['altar'];s.hp=1;T.play(s,'path',0);
 assert.equal(T.play(s,'take',0,0),false);assert.ok(T.play(s,'take',1,0));
 assert.ok(s.hp>=6);assert.equal(s.page,'battle');
});
test('誓约与出身改变规则，失败后不能行动，新局独立',()=>{
 const s=T.create('long',0,1,2,1);
 assert.equal(T.intent(s).hit,10);assert.equal(s.gold,0);assert.equal(s.runes[0],1);
 assert.equal(T.create('short',2,1,0,2).rolls,0);
 while(s.page==='battle')T.play(s,'end');
 assert.equal(s.page,'lost');assert.equal(T.play(s,'roll'),false);
 assert.deepEqual(T.load(T.save(s)),s);
 const a=T.create();assert.equal(a.hp,a.max);assert.equal(a.log.length,0);assert.equal(a.runes[0],0);
});
test('存档拒绝未知版本、越界动作、恶意属性和畸形输入',()=>{
 for(const raw of [null,'','{','{}','0'.repeat(200001),'[0,[],[]]','[1,["short",0,1,0,0],[["__proto__"]]]',
 '[1,["long",99,1,0,0],[]]','[1,["long",0,1,0,0],[["use",1,-1]]]','[1,["long",0,1,0,0],[["lock",8]]]'])assert.equal(T.load(raw),null);
 const s=T.create();for(const cmd of [['use',0,-1],['tune',0,0],['roll',0],['path',0],['constructor'],['merge',1,1],['use','1',2]]){
  const before=structuredClone(s);assert.equal(T.play(s,...cmd),false);assert.deepEqual(s,before);
 }
});
for(const m of ['short','long'])for(let j=0;j<3;j++)test(`旧存档 ${m} · ${T.classes[j][0]} 回放结果与更新前一致`,()=>{
 const {s,bossTurns}=simulate(m,j,2,0,true);
 assert.equal(s.page,'won');assert.equal(s.wins,m==='short'?3:12);assert.ok(bossTurns>0);
 const expected=m==='short'?[[1499075569,765,25,10],[2625436828,742,14,9],[3334143022,729,13,10]]:[[2067840928,2542,24,44],[3906738989,2565,5,36],[4183491982,2529,13,42]];
 assert.deepEqual([s.seed,s.score,s.hp,s.rounds],expected[j]);
 assert.ok(s.hp>0&&s.score>0);assert.deepEqual(T.load(T.save(s)),s);assert.equal(T.play(s,'end'),false);
});



// Uses only the current hand and visible intent. No look-ahead at the seed.
function journey(mode,school,seed,spec=0,vow=0,arts=true){
 const s=T.create(mode,Math.floor(school/3),seed,0,vow,school%3);
 const move=(...args)=>assert.ok(T.play(s,...args),args.join(' '));
 const index=fn=>s.dice.findIndex(fn);
 const skill=i=>arts&&!T.technique(s,i).error;
 const canEnd=()=>s.page!=='battle'||T.forecast(s).kill;
 function encounter(){
  const split=(low,high)=>{const i=index(d=>!d.time&&d.value>=low&&d.value<=high);if(i>=0)move('split',i)};
  if(arts){
   if(school===1&&!s.dice.some(d=>d.value===1))split(2,3);
   if(school===2||school===4)split(4,6);
   if(school===7&&!s.dice.some((d,i)=>s.dice.some((x,j)=>i!==j&&d.value===x.value)))split(6,6);
   if(school===8){
    const i=index(d=>!d.time&&d.value>=4);
    if(i>=0&&skill(i))move('art',i);
   }
  }
  for(let n=0;n<16&&!canEnd();n++){
   const e=s.enemy,f=s.flow,risk=T.forecast(s).harm;
   let pick,score=-Infinity;
   function consider(value,...a){if(value>score){score=value;pick=a}}
   if(skill(0)){
    const a=T.technique(s,0);
    if(T.damage(s,a)+e.poison-(a.clear||0)>=e.hp)consider(200,'art',0);
    if(school===0&&(s.guard-a.spend>=T.intent(s).hit||!s.dice.length&&s.hp>a.spend+14))consider(6,'art',0);
    if(school===2)consider(22,'art',0);
    if(school===3&&s.spec===1&&risk>6&&e.poison>=8)consider(12,'art',0);
    if(school===5&&(a.volley===3||risk>=7&&!s.dice.length))consider(20,'art',0);
    if(school===6&&(a.hit>=15||risk>=8))consider(20,'art',0);
   }
   for(let i=0;i<s.dice.length;i++){
    const d=s.dice[i];
    if(arts&&school===1&&skill(i)&&d.value!==1&&d.value<5&&(s.hp>13||e.hp<=7)&&!s.used[0])consider(17,'art',i);
    for(const k of [1,2,0,3,4]){
     if(k===4&&(!arts||![4,7].includes(school)))continue;
     const a=k===4?T.technique(s,i):T.preview(s,i,k);
     if(a.error)continue;
     let v=a.hit+Math.min(risk,a.guard)*1.8+a.guard*.12+a.venom*1.8+a.energy+a.power*.73+a.heal*2;
     if(school===0)v+=a.guard*.5;
     if(school===5&&!(f.quiver&a.arrow))v+=4;
     if(school===6&&a.star)v+=5;
     if(a.breakSeal)v+=5;
     if(k===3)v-=7;
     if(school===7&&k!==4&&s.dice.some((x,j)=>i!==j&&x.value===d.value)&&!f.uses)v+=7;
     if(T.damage(s,a)+a.venom+e.poison>=e.hp)v+=120;
     if(k===4)consider(v+5,'art',i);else consider(v,'use',i,k);
    }
   }
   if(score<5&&s.rolls&&s.dice.some(d=>!d.fixed)&&s.used.slice(0,3).includes(false)){move('roll');continue}
   if(!pick)break;
   move(...pick);
  }
  if(s.page==='battle')move('end');
 }
 for(let n=0;n<350;n++){
  if(s.page==='battle')encounter();
  else if(s.page==='study')move('study',s.wins===1?spec:[1,0,2].find(i=>!s.arts.includes(i)));
  else if(s.page==='loot'){
   const i=s.runes.indexOf(0);
   if(i>=0&&s.offers[2].kind!=='relic')move('take',0,i);
   else move('take',2,0);
  }else if(s.page==='map'){
   const shop=s.paths.indexOf('shop'),forge=s.paths.indexOf('forge');
   if(s.hp<s.max*.66&&s.paths.includes('camp'))move('path',s.paths.indexOf('camp'));
   else if(shop>=0&&s.gold>=52)move('path',shop);
   else if(forge>=0&&s.step===1)move('path',forge);
   else move('path',0);
  }else if(s.page==='forge'){
   const fav=[6,1,6,4,2,6,6,4,5][school];
   const i=s.faces.findIndex(f=>!f.every(x=>x===fav));
   move('craft',i,fav);
  }else if(s.page==='shop'){
   if(s.offers[0]&&s.gold>=52)move('take',0,0);
   else if(s.offers[3]&&s.hp<s.max-6&&s.gold>=16)move('take',3,0);
   else move('take',-1,0);
  }else return s;
 }
 throw Error('unreachable end');
}


function follow(page,s){
 const {click,elements}=page;
 for(const [cmd,i,j] of s.log){
  if(cmd==='use'){click('die '+i);click('use '+j)}
  else if(cmd==='art'){
   if(elements.main.innerHTML.includes(`data-cmd="die ${i}"`))click('die '+i);
   click('art');
  }
  else if(cmd==='split'){click('die '+i);click('split')}
  else if(cmd==='craft'){click('base '+i);click('value '+j);click('craft')}
  else if(cmd==='take'){click('offer '+i);if(elements.popup.open)click('engrave '+j)}
  else click(['path','study'].includes(cmd)?cmd+' '+i:cmd);
 }
}

const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const folder=path.resolve(__dirname,'../release/public/dice');
const source=f=>fs.readFileSync(path.join(folder,f),'utf8');
test('资源清单、脚本顺序、独立资源与 CSP 约束',()=>{
 const html=source('index.html');
 assert.match(html,/<title>骰塔远征<\/title>/);
 assert.doesNotMatch(html,/\son\w+=|<script[^>]*>\s*[^<\s]|https?:\/\//i);
 assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]),['/chat.js','/solo.js','engine.js','game.js']);
 for(const file of fs.readdirSync(folder))assert.match(file,/^[a-z]+\.(js|html|css|svg)$/);
 for(const match of (html+source('style.css')).matchAll(/(?:href="|url\()([a-z]+\.(?:svg|css))/g))assert.ok(source(match[1]).length);
 for(const name of ['hero',...T.foes.map(f=>f[1])])assert.match(source(name+'.svg'),/^<svg /);
 assert.doesNotMatch(source('cover.svg'),/<text\b/);
});
function mockPage(disabled=false,seed=2){
 const events={},elements={},memory=new Map(),states=[];
 for(const id of ['main','notice','bar','popup','towercode','seederror'])elements[id]={
  innerHTML:'',open:false,showModal(){this.open=true},close(){this.open=false},
  addEventListener(k,fn){events[id+k]=fn},
  querySelector(q){return this.innerHTML.includes(q.match(/data-cmd="([^"]+)"/)[0])}
 };
 const document={getElementById:id=>elements[id],addEventListener:(k,fn)=>events[k]=fn,querySelector:()=>elements.popup.open};
 const window={ArcadeSolo:{active:v=>states.push(v)},addEventListener:(k,fn)=>events[k]=fn};
 const localStorage={
  getItem:k=>memory.get(k)??null,
  setItem(k,v){if(disabled)throw Error('denied');memory.set(k,v)},
  removeItem:k=>memory.delete(k)
 };
 const ctx=vm.createContext({document,window,localStorage});
 vm.runInContext('Math.random=()=>'+seed+'/4294967296',ctx);
 for(const f of ['engine.js','game.js'])vm.runInContext(source(f),ctx);
 function click(cmd){
  const area=elements.popup.open?'popup':elements.bar.innerHTML.includes('data-cmd="'+cmd+'"')?'bar':'main';
  const tag=elements[area].innerHTML.match(new RegExp('<button [^>]*data-cmd="'+cmd+'"[^>]*>'))?.[0];
  assert.ok(tag&&!tag.includes('disabled'),cmd+' missing or disabled in '+area);
  events[area+'click']({target:{closest:()=>({dataset:{cmd}})}});
 }
 return {events,click,elements,memory,states};
}
test('用模拟按钮完整执行十二战，核对逐步存档、结算解锁和重开',()=>{
 const {click,elements,memory,states}=mockPage(false,1);
 const s=journey('long',0,1);
 click('start long');
 follow({click,elements},s);
 assert.match(elements.main.innerHTML,/塔顶凯旋/);
 assert.equal(states.at(-1),false);assert.equal(memory.has('dice.long'),false);
 assert.equal(JSON.parse(memory.get('dice.book')).tier,3);
 click('again');assert.equal(states.at(-1),true);assert.equal(T.load(memory.get('dice.long')).wins,0);
});
test('暂停、撤回、损坏存档、双模式续玩和浏览器禁写降级',()=>{
 const {events,click,elements,memory,states}=mockPage();
 memory.set('dice.short','{');click('start short');const old=memory.get('dice.short');
 click('die 0');click('use 0');click('undo');assert.equal(memory.get('dice.short'),old);
 click('lock');click('roll');const after=memory.get('dice.short');
 for(const name of ['arcade-pause','blur']){
  events[name]();assert.equal(states.at(-1),false);click('close');assert.equal(states.at(-1),true);
 }
 click('pause');click('home');click('start short');assert.ok(elements.popup.open);click('close');
 click('start long');click('pause');click('home');click('resume short');
 assert.equal(memory.get('dice.short'),after);assert.ok(memory.has('dice.long'));
 const page=mockPage(true);page.click('start short');page.click('end');assert.match(page.elements.notice.textContent,/存储不可用/);
});


test('键盘可完成首次出手，B、聊天区、输入控件和弹窗不触发战斗',()=>{
 const {events,click,elements,memory}=mockPage();
 click('start short');
 function key(code,editing=false){
  let consumed=false;
  events.keydown({code,target:{closest:()=>editing},preventDefault(){consumed=true}});
  return consumed;
 }
 const before=memory.get('dice.short');
 assert.equal(key('KeyB'),false);assert.equal(key('KeyQ',true),false);
 click('rules');assert.equal(key('Space'),false);click('close');
 assert.equal(memory.get('dice.short'),before);
 assert.ok(key('Digit1'));assert.ok(key('KeyQ'));assert.ok(T.load(memory.get('dice.short')).enemy.hp<40);
 assert.ok(key('KeyZ'));assert.equal(memory.get('dice.short'),before);
 assert.ok(key('Space'));assert.equal(T.load(memory.get('dice.short')).turn,2);
 key('Escape');assert.ok(elements.popup.open);
});
test('未防御会战败并开启第一组挑战，重开仍有完整生命',()=>{
 const {click,elements,memory,states}=mockPage();
 click('start short');
 for(let i=0;i<10&&memory.has('dice.short');i++)click('end');
 assert.match(elements.main.innerHTML,/止步于/);assert.equal(states.at(-1),false);
 assert.equal(JSON.parse(memory.get('dice.book')).tier,1);
 click('home');click('setup');click('origin 1');click('vow 1');click('close');
 click('start short');
 const s=T.load(memory.get('dice.short'));assert.equal(s.hp,s.max);assert.equal(s.gold,68);assert.equal(s.vow,1);
});
// Controlled hands isolate a rule from the random opening. End-to-end cases
// below use only actual seeds and commands and verify their replayed state.
function hand(school,values,spec=-1){
 const s=T.create('long',Math.floor(school/3),1,0,0,school%3);
 s.spec=spec;s.enemy.hp=s.enemy.max=500;
 deal(s,values);return s;
}
function deal(s,values){
 s.dice=values.map((value,i)=>({value,locked:false,parts:[i],rune:0}));
}
function yes(s,...args){assert.ok(T.play(s,...args),JSON.stringify(args))}
function no(s,...args){
 const before=structuredClone(s);assert.equal(T.play(s,...args),false);
 assert.deepEqual(s,before);
}
test('铁壁可牺牲防御击穿护甲，回旋盾保留格挡且无伤试炼只计一次',()=>{
 const a=hand(0,[6,4],0);
 no(a,'art',0);yes(a,'use',0,1);assert.equal(a.guard,13);
 const old=structuredClone(a),p=T.technique(a,0);assert.deepEqual(a,old);
 assert.equal(p.spend,4);yes(a,'art',0);assert.equal(a.guard,9);
 no(a,'art',0);yes(a,'end');assert.equal(a.guard,2);
 deal(a,[6,4]);yes(a,'use',0,1);yes(a,'art',0);yes(a,'end');
 assert.ok(a.trial.done);assert.equal(a.score,250);assert.equal(a.guard,4);
 const b=hand(0,[6],1);b.enemy.armor=40;yes(b,'use',0,1);
 yes(b,'art',0);assert.equal(b.enemy.armor,0);assert.equal(b.enemy.hp,480);
 assert.equal(T.forecast(b).harm,2);
});
test('血契不能自杀，先燃血再用小点才推进试炼，治疗每轮只有一次',()=>{
 const s=hand(1,[3,1,1],1);s.hp=3;no(s,'art',0);s.hp=10;
 for(let t=0;t<2;t++){
  if(t){deal(s,[3,1,1]);s.hp=10}
  yes(s,'art',0);assert.equal(s.hp,7);assert.equal(s.dice[0].value,6);no(s,'lock',0);
  yes(s,'use',1,1);assert.equal(s.hp,12);yes(s,'use',1,3);assert.equal(s.hp,12);
  if(!t)yes(s,'end');
 }
 assert.ok(s.trial.done);
 const b=hand(1,[2,6],0);no(b,'art',1);assert.equal(T.technique(b,0).hit,11);
 b.hp=15;assert.equal(T.technique(b,0).hit,17);
});
test('熔铸拆合产火、刷新武防限制和烙铁增伤',()=>{
 const s=hand(2,[4,1,3,6],0);yes(s,'merge',1,2);assert.equal(s.flow.heat,3);
 no(s,'art',0);yes(s,'use',0,1);yes(s,'use',1,0);yes(s,'art',0);
 assert.equal(s.flow.heat,1);assert.equal(s.tongs,1);assert.ok(!s.used[0]&&!s.used[1]);
 yes(s,'split',0);yes(s,'use',0,0);assert.equal(s.trial.value,1);no(s,'art',0);
 const b=hand(2,[6,3],1);yes(b,'split',0);assert.equal(T.preview(b,0,0).hit-T.preview(b,1,0).hit,4);
});
test('毒牙可以在有护甲时引爆，保留毒种或换取防御',()=>{
 for(const spec of [0,1]){
  const s=hand(3,[1,1,6],spec);s.enemy.armor=40;s.enemy.poison=13;
  assert.equal(T.technique(s,0).hit,26);yes(s,'art',0);
  assert.equal(s.enemy.armor,40);assert.equal(s.enemy.hp,474);
  assert.equal(s.enemy.poison,spec===0?7:0);assert.equal(s.guard,spec===0?0:7);
  assert.ok(s.trial.done);no(s,'art',0);
 }
});
test('影舞可接成四连，疾步有两次追刃，折返认可同点',()=>{
 const s=hand(4,[1,2,3,4,2],1);
 no(s,'art',3);yes(s,'art',0);yes(s,'use',0,0);yes(s,'use',0,1);yes(s,'use',0,2);
 assert.ok(s.trial.done);assert.equal(s.flow.links,4);
 yes(s,'art',0);assert.equal(s.flow.links,1);assert.equal(s.flow.uses,2);
 const t=hand(4,[2,2],0);yes(t,'art',0);assert.ok(T.preview(t,0,0).combo);
});
test('鹰弦同档不叠加，双箭护身，三箭穿甲，箭支跨轮保留',()=>{
 const s=hand(5,[1,1,4,6],0);
 yes(s,'use',0,0);yes(s,'use',0,1);assert.equal(s.flow.quiver,1);
 no(s,'art',0);yes(s,'use',0,2);yes(s,'art',0);assert.equal(s.flow.quiver,2);
 assert.equal(s.guard,17);yes(s,'end');deal(s,[1,5]);yes(s,'use',0,0);yes(s,'use',0,1);
 s.enemy.armor=50;const hp=s.enemy.hp;yes(s,'art',0);
 assert.equal(s.enemy.hp,hp-20);assert.equal(s.flow.quiver,4);assert.ok(s.trial.done);
 const b=hand(5,[4],1);b.flow.quiver=5;yes(b,'art',0);
 assert.equal(b.next,6);assert.equal(b.flow.quiver,0);
});
test('星轨先用奇星进攻再用偶星防御，星雨的第二发只耗一星',()=>{
 const s=hand(6,[3,2,5,6],1);
 yes(s,'use',0,0);yes(s,'use',0,1);no(s,'art',0);yes(s,'use',0,3);
 assert.equal(T.technique(s,0).hit,15);yes(s,'art',0);
 yes(s,'use',0,2);assert.equal(s.flow.stars,1);
 assert.equal(T.technique(s,0).guard,10);yes(s,'art',0);assert.equal(s.flow.stars,0);
 assert.ok(s.trial.done);
 const b=hand(6,[5],0);b.flow.stars=4;yes(b,'use',0,3);assert.equal(T.technique(b,0).guard,5);
});
test('双镜按原槽点数复写，保留刻印，不能刷新普通插槽',()=>{
 const s=hand(7,[3,4,5],0);s.dice[1].rune=3;
 no(s,'art',0);yes(s,'use',0,2);no(s,'art',1);
 const a=T.technique(s,0);assert.equal(a.value,3);assert.equal(a.hit,16);
 assert.equal(a.energy,1);yes(s,'art',0);
 assert.ok(s.used[2]);assert.deepEqual(s.flow.values,[3,3]);no(s,'art',0);
 const b=hand(7,[6],1);yes(b,'split',0);yes(b,'use',0,0);b.energy=0;
 assert.equal(T.technique(b,0).guard,5);yes(b,'art',0);
});
test('时砂先存后用，时骰不能重掷、拆合或无限寄存，仅翻倍基础数值',()=>{
 const s=hand(8,[6,5],0);s.dice[0].rune=1;s.energy=0;no(s,'art',0);
 s.energy=7;yes(s,'art',0);assert.equal(s.guard,3);
 yes(s,'end');assert.equal(s.dice.length,5);assert.ok(s.dice[4].time);
 no(s,'split',4);no(s,'merge',0,4);no(s,'merge',4,0);no(s,'lock',4);
 no(s,'art',0);yes(s,'roll');assert.equal(s.dice[4].value,6);
 assert.equal(T.preview(s,4,2).hit,42);yes(s,'use',4,2);assert.equal(s.used[2],false);
 no(s,'art',0);yes(s,'end');assert.equal(s.dice.length,4);assert.ok(!T.technique(s,0).error);
 const b=hand(8,[4],1);yes(b,'art',0);assert.equal(b.next,4);assert.equal(b.energy,3);
});

test('六种破绽按实际出骰生效，取消敌甲，只减一次伤，半血变招不改当轮结算',()=>{
 const seq=[[2,2],[3,4],[2,3,4],[4,3],[1,6],[1,2,5]];
 for(let id=0;id<seq.length;id++){
  const s=hand(0,seq[id]);s.enemy.id=4;s.enemy.seal=id;
  s.gear=[0,19,2,15];
  const hit=T.intent(s).hit;assert.ok(T.intent(s).armor>0);
  seq[id].forEach((_,j)=>{
   const k=[0,1,3][j];const p=T.preview(s,0,k);
   assert.equal(p.breakSeal,j===seq[id].length-1);yes(s,'use',0,k);
  });
  assert.equal(T.intent(s).hit,hit-5);assert.equal(T.intent(s).armor,0);assert.equal(s.record.breaks,1);
  const harm=T.forecast(s).harm,hp=s.hp;yes(s,'end');
  assert.equal(s.hp,hp-harm);assert.equal(s.enemy.armor,0);assert.equal(s.enemy.broken,false);
 }
});
test('塔图只由模式和编号决定，工坊改造自选骰的两个面，之后刻印会覆盖改造',()=>{
 const a=T.create('long',0,991),b=T.create('long',2,991,1,2,2);
 assert.deepEqual(a.plan,b.plan);assert.notDeepEqual(a.plan,T.create('long',0,992).plan);
 assert.equal(new Set(a.plan.slice(0,6).map(x=>x.seal)).size,6);
 for(const s of [a,b]){
  s.enemy.hp=1;yes(s,'use',0,3);s.enemy.poison=1;yes(s,'end');
  no(s,'take',0,0);no(s,'study',2);yes(s,'study',1);no(s,'study',0);
  yes(s,'take',2,0);yes(s,'path',2);
  assert.equal(s.page,'forge');no(s,'craft',-1,1);no(s,'craft',0,7);no(s,'craft',0,0);
  yes(s,'craft',1,5);
  assert.deepEqual(s.faces[1],[3,4,5,5,5,6]);assert.deepEqual(s.faces[0],[1,2,3,4,5,6]);
  s.enemy.hp=1;s.enemy.poison=1;yes(s,'end');
  const rune=s.offers[0].id;yes(s,'take',0,1);assert.deepEqual(s.faces[1],T.runes[rune][2]);
 }
 assert.deepEqual(T.runes[0][2],[1,2,3,4,5,6]);
});
test('精英赠礼与路线预告一致，三个变体都有可利用的弱点',()=>{
 const seen=new Set();
 for(let seed=1;seed<32&&seen.size<3;seed++){
  const s=T.create('long',0,seed);s.enemy.hp=1;yes(s,'use',0,0);yes(s,'study',0);
  yes(s,'take',0,0);const shown=s.gift;yes(s,'path',1);const variant=s.enemy.variant;
  seen.add(variant);assert.equal(T.foe(s)[0],T.elites[variant][0]);
  const hit=T.intent(s).hit;
  deal(s,[6,2,1,4]);s.enemy.seal=-1;
  if(variant===0){yes(s,'use',0,1);yes(s,'art',0);assert.equal(T.intent(s).hit,hit-6)}
  if(variant===1){assert.equal(s.enemy.armor,5);yes(s,'use',0,1);assert.equal(s.enemy.armor,0)}
  if(variant===2){yes(s,'use',0,0);yes(s,'use',0,1);yes(s,'use',0,2);assert.equal(T.intent(s).hit,hit-6)}
  s.enemy.hp=1;s.enemy.poison=1;yes(s,'end');
  assert.deepEqual(s.bonus,shown);assert.ok(s.relics.includes(shown.id));
  assert.notEqual(s.offers[2].id,shown.id);
 }
 assert.equal(seen.size,3);
});
test('传承和新遗物遵守每轮触发次数，锁骰和重掷形成连携',()=>{
 const s=hand(2,[4,2,6,3],0);s.relics=[11,12,13,14,15];s.arts=[0,2];
 yes(s,'lock',0);yes(s,'roll');assert.ok(s.dice[0].saved);
 const first=T.preview(s,0,0);assert.equal(first.hit,15);assert.equal(first.guard,4);
 yes(s,'split',0);assert.equal(s.guard,4);s.enemy.seal=0;
 yes(s,'use',0,0);assert.equal(s.guard,14);yes(s,'art',0);assert.equal(s.next,3);
 const second=T.preview(s,s.dice.length-1,0);assert.equal(second.guard,0);assert.equal(second.energy,1);
 assert.ok(second.breakSeal);yes(s,'split',s.dice.length-1);assert.equal(s.guard,14);
});
test('拒绝跨版本或不合时机的专精、工坊和职业技指令',()=>{
 assert.throws(()=>T.create('long',0,10,0,0,3));
 for(const value of [[1,['short',0,1,0,0,0],[]],[2,['short',0,1,0,0],[]],
  [2,['short',0,1,0,0,0],[['study',0]]],[2,['short',0,1,0,0,0],[['craft',1,2]]],
  [2,['short',0,1,0,0,0],[['art',0]]],[1,['short',0,1,0,0],[['art',0]]]]){
  assert.equal(T.load(JSON.stringify(value)),null);
 }
 no(hand(1,[4]),'art',1);no(hand(1,[4]),'art',-1);
});
test('所有职业的两种专精均能完成长程，重放开局、专精、锻造与职业技',()=>{
 for(let school=0;school<9;school++)for(let spec=0;spec<2;spec++){
  const cases=[1,2,3,4,5,6].map(seed=>()=>journey('long',school,seed,spec));
  const winner=cases.reduce((win,next)=>win?.page==='won'?win:next(),null);
  assert.equal(winner.page,'won',T.schools[school].name+' '+spec);
  assert.equal(winner.spec,spec);assert.equal(winner.arts.length,2);
  assert.ok(winner.record.casts>0&&winner.record.breaks>0&&winner.record.crafted>0);
  assert.deepEqual(T.load(T.save(winner)),winner);
 }
});
test('九流派菜单、技能、专精、工坊、图鉴徽记与同塔重试能从模拟页面完成',()=>{
 for(let school=0;school<9;school++){
  let seed=2,s=journey('short',school,seed);
  while(s.page!=='won'&&seed<6)s=journey('short',school,++seed);
  assert.equal(s.page,'won');
  const p=mockPage(false,seed);
  p.click('job '+Math.floor(school/3));p.click('style '+school%3);
  p.click('start short');assert.equal(T.load(p.memory.get('dice.short')).school,school);
  p.click('techhelp');assert.ok(p.elements.popup.innerHTML.includes(T.schools[school].rule));p.click('close');
  follow(p,s);
  assert.match(p.elements.main.innerHTML,/塔顶凯旋/);
  const entry=JSON.parse(p.memory.get('dice.marks'))[school];
  assert.equal(entry.short,s.score);assert.equal(!!entry.master,s.trial.done);
  p.click('retry');p.click('book');p.click('select '+(school+1)%9);p.click('start short');
  const next=T.load(p.memory.get('dice.short'));assert.deepEqual(next.plan,s.plan);
  assert.equal(next.school,(school+1)%9);
 }
});
test('输入编号、职业技撤回、暂停续玩与旧档恢复互不干扰',()=>{
 const p=mockPage();
 p.click('tower');p.elements.towercode.value='<script>';p.click('towerMode set');
 assert.ok(p.elements.popup.open);assert.ok(p.elements.seederror.textContent);
 p.elements.towercode.value='FFFFFFFF';p.click('towerMode set');
 p.click('style 1');p.click('start short');const before=p.memory.get('dice.short');
 const s=T.load(before);assert.equal(s.start[2],4294967295);
 p.click('die '+s.dice.findIndex(d=>d.value<6));p.click('art');
 const after=p.memory.get('dice.short');assert.notEqual(after,before);
 p.click('pause');p.click('home');p.click('resume short');p.click('undo');
 assert.equal(p.memory.get('dice.short'),before);
 p.memory.set('dice.long',T.save(oldGame('long',1)));p.click('pause');p.click('home');
 p.click('resume long');assert.ok(!p.elements.main.innerHTML.includes('data-cmd="art"'));
 p.click('bag');assert.match(p.elements.popup.innerHTML,/旧版存档/);p.click('close');
 p.click('end');assert.equal(T.load(p.memory.get('dice.long')).version,1);
});
