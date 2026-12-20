'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dir=path.join(__dirname,'../release/public/fable');
const source=file=>fs.readFileSync(path.join(dir,file),'utf8');
const g=require(path.join(dir,'engine.js'));
const trial=()=>g.create('trial',0,314);
const resume=s=>g.restore(JSON.stringify(s));

test('试炼首战 1 W 2 4 可以免费结交，异系连携与换位保护正确',()=>{
  const s=trial();
  assert.equal(g.preview(s).incoming,21);
  assert.equal(g.act(s,'join'),false);
  assert.deepEqual(g.act(s,'attack'),{hit:11,hurt:21,combo:false});
  assert.equal(s.team[0].e,5);
  assert.equal(g.preview(s).combo,false);
  assert.ok(g.swap(s,1));
  assert.equal(g.swap(s,0),false);
  assert.ok(g.preview(s).combo);
  assert.deepEqual(resume(s),s);
  assert.deepEqual(g.act(s,'skill'),{hit:37,hurt:4,combo:true});
  assert.equal(s.battle.link,-1);
  assert.equal(s.battle.bond,1);
  assert.equal(s.team[1].e,0);
  assert.equal(g.act(s,'skill'),false);
  assert.equal(g.preview(s).cost,0);
  g.act(s,'join');
  assert.equal(s.phase,'camp');
  assert.equal(s.fruit,2);
  assert.equal(s.team[2].id,3);
  assert.deepEqual(resume(s),s);
  assert.ok(g.camp(s,'shell',2));
  assert.equal(g.maxHP(s.team[2]),70);
  assert.equal(s.team[2].hp,70);
  assert.equal(s.fruit,0);
  assert.equal(g.camp(s,'rest'),false);
  assert.equal(s.options[1].id,6);
  assert.ok(g.enter(s,1));
  assert.equal(g.act(s,'join'),false);
});
test('格挡递减，满信任可用灵果，结盾回合不加信任',()=>{
  const s=trial();
  assert.equal(g.act(s,'guard').hurt,2);
  assert.equal(g.preview(s).block,7);
  assert.equal(g.act(s,'guard').hurt,3);
  assert.equal(s.battle.bond,1);
  const back=s.team[1].hp;
  g.act(s,'attack');
  assert.equal(s.team[1].hp,back-4);
  g.act(s,'guard');
  assert.equal(s.battle.bond,1);
  assert.equal(s.battle.shield,12);
  assert.equal(g.preview(s).attack,0);
  g.act(s,'attack');
  g.act(s,'guard');
  assert.equal(s.battle.bond,2);
  assert.equal(g.preview(s).low,false);
  assert.ok(g.act(s,'join'));
  assert.equal(s.fruit,1);
  assert.equal(g.camp(s,'fang',0),false);
  assert.ok(g.camp(s,'pick'));
  assert.equal(s.fruit,3);
});
test('灼伤两轮、预览、首领天气与击倒免反击',()=>{
  const s=g.create('trial',1,27);
  g.swap(s,1);
  g.act(s,'skill');
  assert.equal(s.battle.fire,2);
  for(let n=1;n>=0;n--){
    assert.equal(g.act(s,'guard').hit,6);
    assert.equal(s.battle.fire,n);
  }
  s.battle.hp=1;
  assert.equal(g.act(s,'attack').hurt,0);
  g.camp(s,'fang',0);
  assert.equal(s.team[0].evo,1);
  g.enter(s,0);
  s.battle.w=2;
  s.battle.hp=s.battle.max/2+1;
  g.act(s,'attack');
  assert.equal(s.battle.w,0);
});
test('无效输入不改变进度，损坏或不合法的存档不进入游戏',()=>{
  const s=trial(),before=structuredClone(s);
  for(const i of [-1,2,3.5,NaN,'1',undefined])assert.equal(g.swap(s,i),false);
  assert.equal(g.act(s,'toString'),false);
  assert.equal(g.enter(s,1),false);
  assert.equal(g.recruit(s,0),false);
  assert.deepEqual(s,before);
  for(const raw of [null,'{','null','{}','x'.repeat(8300)])assert.equal(g.restore(raw),null);
  for(const change of [
    v=>v.team[0].e=-1,v=>v.team[0].id=8,v=>v.team[0].hp=0,v=>v.battle.front=5,
    v=>v.battle.turn=20,v=>v.battle.w=3,v=>v.battle.id=8,v=>v.phase='won',v=>v.score='<img>',
    v=>v.options[1].gift=9,v=>v.relics=[0],v=>v.friends={},v=>v.version=0
  ]){
    const v=structuredClone(s);change(v);assert.equal(resume(v),null);
  }
});
test('耗尽回合或全队倒下均结算失败，重开清除局内状态',()=>{
  const s=trial();s.battle.turn=14;
  g.act(s,'guard');
  assert.equal(s.phase,'lost');
  assert.equal(g.act(s,'attack'),false);
  assert.equal(resume(s),null);
  const v=trial();
  v.team.forEach(u=>u.hp=1);
  g.act(v,'attack');
  assert.equal(v.battle.front,1);
  g.act(v,'attack');
  assert.equal(v.phase,'lost');
  assert.equal(v.battle.front,-1);
  assert.equal(trial().rounds,0);
  assert.equal(trial().phase,'fight');
});

// 仅使用界面披露的血量、能量、元素、敌意图与行动。每一步从存档恢复。
function play(mode,i,cautious=true,useDuets=false,risk=false){
  let s=g.create(mode,i%3,i*171819);
  const visited=new Set();
  for(let step=0;step<230;step++){
    visited.add(s.phase);
    if(['won','lost'].includes(s.phase))return {s,visited};
    const recovered=resume(s);
    assert.ok(recovered,'存档恢复 '+s.phase+' '+s.step);
    s=recovered;
    const b=s.battle;
    if(s.phase==='route'){
      assert.notEqual(s.options[0].w,s.options[1].w);
      assert.notEqual(s.options[0].gift,s.options[1].gift);
      let side=i%2;
      if(mode==='trek'&&s.options[0].id>=6){
        side=[0,1].find(n=>(g.omenAt(s,n)>=0)===risk);
      }
      assert.ok(g.enter(s,side));
    }else if(s.phase==='event'){
      const options=g.choices(s,g.latest(s).id);
      const pick=useDuets&&options[2]?.needs!==undefined&&!options[2].reason?2:options.findIndex(o=>!o.reason);
      assert.ok(g.decide(s,pick));
    }else if(s.phase==='camp'){
      const j=s.team.findIndex(u=>!u.evo);
      if(j<0||!cautious||s.team.some(u=>u.hp<20)||!g.camp(s,'fang',j))assert.ok(g.camp(s,'rest'));
    }else if(s.phase==='relic'){
      assert.equal(g.relic(s,4),false);
      assert.ok(g.relic(s,g.zone(s)*2+i%2));
    }else if(s.phase==='join'){
      assert.equal(g.recruit(s,4),false);
      assert.ok(g.recruit(s,3));
    }else{
      let p=g.preview(s),u=s.team[b.front];
      if(cautious&&p.canJoin){assert.ok(g.act(s,'join'));continue}
      if(cautious&&!b.changed){
        let j=useDuets?b.echo:-1;
        if(useDuets&&b.link!==-1)j=s.team.findIndex((v,k)=>v.hp&&k!==b.front&&g.preview(s,k).duet?.reason==='');
        if(j===-1)j=s.team.findIndex((v,k)=>v.hp&&k!==b.front&&(u.hp<=p.incoming||v.e>=3&&b.link!==-1&&g.species[v.id].type!==b.link));
        if(j>=0)assert.ok(g.swap(s,j));
      }
      p=g.preview(s);u=s.team[b.front];
      const key=useDuets&&p.echo?'attack':useDuets&&p.duet?.reason===''?'duet':
        cautious&&p.act.kind==='h'&&p.special<b.hp&&u.e<4?'guard':u.e>=3?'skill':'attack';
      assert.ok(g.act(s,key));
    }
  }
  assert.fail('旅程没有结算');
}
test('双战试炼与三境九战都有可行路线，长期养成和选择影响结果',()=>{
  for(const i of [0,3,5])assert.equal(play('trial',i).s.phase,'won');
  const {s,visited}=play('trek',3);
  assert.equal(s.phase,'won');
  assert.deepEqual(s.relics,[1,3]);
  assert.ok(visited.has('join'));
  assert.equal(s.step,8);
  assert.equal(s.rounds,61);
  assert.deepEqual(s.seals,[]);
  const expedition=play('trek',3,true,true,true).s;
  assert.equal(expedition.phase,'won');
  assert.equal(expedition.seals.length,3);
  assert.equal(expedition.visits.length,6);
  assert.ok(expedition.songs.length>=2&&expedition.relays>=1);
  assert.deepEqual(expedition,play('trek',3,true,true,true).s);
  assert.equal(play('trek',3,false).s.phase,'lost');
  assert.equal(play('trek',5).s.phase,'won');
  assert.equal(resume(s),null);
});

test('独立目录与 CSP 引用，原创封面和页面入口',()=>{
  const html=source('index.html');
  assert.match(html,/<title>灵兽山谷<\/title>/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script><script defer src="\/solo.js"><\/script>/);
  assert.doesNotMatch(html,/\son\w+=|https?:|<script[^>]*>\s*[^<\s]/i);
  for(const [,ref] of html.matchAll(/(?:href|src)="([^"/]+)"/g))assert.ok(source(ref).length);
  assert.match(source('cover.svg'),/viewBox="0 0 1200 900"/);
  assert.doesNotMatch(source('cover.svg'),/<text|<script|<image/);
  for(const name of fs.readdirSync(dir))assert.match(name,/^[a-z]+\.(html|js|css|svg)$/);
});

// 无浏览器的渲染契约测试，只模拟所需事件和独立的内存存储。
function controller(denied=false,store=new Map()){
  const events={},main={dataset:{},addEventListener(k,fn){events[k]=fn}};
  const win={addEventListener:main.addEventListener,scrollTo(){},ArcadeSolo:{active(v){win.active=v}}};
  const doc={getElementById:()=>main,addEventListener:main.addEventListener,querySelector:()=>null};
  const localStorage={getItem(k){if(denied)throw Error();return store.get(k)},setItem(k,v){if(denied)throw Error();store.set(k,v)},removeItem:k=>store.delete(k)};
  const context=vm.createContext(Object.assign(win,{window:win,document:doc,localStorage}));
  for(const file of ['journey.js','engine.js','art.js','game.js'])vm.runInContext(source(file),context);
  const click=key=>{
    assert.ok(main.innerHTML.includes('data-key="'+key+'"'),key);
    events.click({target:{closest:()=>({dataset:{key}})}});
    assert.doesNotMatch(main.innerHTML,/undefined|NaN/);
  };
  const press=(code,blocked=false)=>events.keydown({code,target:{closest:()=>blocked},preventDefault(){}});
  return {main,win,events,doc,click,press,store};
}
test('隔离控制器验证入口、实际游玩状态、暂停、结交、禁写与续玩',()=>{
  const {main,win,events,doc,click,press,store}=controller();
  assert.equal(win.active,false);
  assert.match(main.innerHTML,/href="\/"/);
  click('trial');assert.equal(win.active,true);
  press('KeyB');press('Digit1',true);
  assert.equal(JSON.parse(store.get('fable.trial')).rounds,0);
  press('Digit1');press('KeyW');press('Digit2');press('Digit4');
  assert.equal(main.dataset.page,'camp');
  events['arcade-pause']();assert.equal(win.active,false);
  click('continue');events.blur();assert.equal(main.dataset.page,'pause');
  click('continue');doc.hidden=true;events.visibilitychange();doc.hidden=false;
  click('home');click('trek');click('pair-2');click('enter-0');
  click('rules');assert.equal(win.active,false);
  click('back');assert.equal(win.active,true);
  const fresh=controller(false,store);
  fresh.click('resume-trial');fresh.click('rest');fresh.click('enter-1');
  fresh.click('book');fresh.click('back');fresh.click('pause');fresh.click('home');
  fresh.click('trial');fresh.click('new-trial');
  assert.equal(JSON.parse(store.get('fable.trial')).rounds,0);
  assert.ok(store.has('fable.trek'));
  const blocked=controller(true);
  blocked.click('trial');blocked.click('attack');
  assert.match(blocked.main.innerHTML,/无法保存/);
});

test('满队可以换入新伙伴，倒下者营地复苏，重新编队会影响出场顺序',()=>{
  const s=g.create('trek',0,88);
  g.enter(s,0);
  assert.ok(g.decide(s,1));
  s.battle.hp=1;
  g.act(s,'join');
  g.camp(s,'rest');
  const id=s.options[1].id;
  g.enter(s,1);
  assert.ok(g.decide(s,1));
  s.team[2].hp=0;
  s.battle.hp=1;
  g.act(s,'join');
  assert.equal(s.phase,'join');
  const t=resume(s);
  assert.ok(g.recruit(t,0));
  assert.equal(t.team[0].id,id);
  assert.equal(t.team[2].hp,8);
  assert.equal(t.team.length,3);
  assert.ok(g.camp(t,'rest'));
  const lead=t.team[2].id;
  assert.ok(g.swap(t,2));
  g.enter(t,0);
  assert.equal(t.team[t.battle.front].id,lead);
});
test('控制器从试炼完整结算，重玩或换境会清空局内记录并保留纪录',()=>{
  const c=controller();
  c.click('trial');
  for(const key of ['attack','swap-1','skill','join','rest','enter-0'])c.click(key);
  for(let n=0;n<20&&c.win.active;n++){
    const s=g.restore(c.store.get('fable.trial'));
    const b=s.battle;
    const u=s.team[b.front];
    const i=s.team.findIndex((v,k)=>v.hp&&k!==b.front&&v.e>=3&&b.link!==-1&&g.species[v.id].type!==b.link);
    if(i>=0)c.click('swap-'+i);
    c.click((s.team[i]||u).e>=3?'skill':'attack');
  }
  assert.equal(c.main.dataset.page,'won');
  assert.equal(c.win.active,false);
  assert.ok(JSON.parse(c.store.get('fable.record')).trial>0);
  assert.equal(c.store.has('fable.trial'),false);
  c.click('next');
  assert.equal(g.zone(g.restore(c.store.get('fable.trial'))),1);
  for(let n=0;n<14&&c.win.active;n++)c.click('guard');
  assert.equal(c.main.dataset.page,'lost');
  c.click('again');
  assert.equal(g.restore(c.store.get('fable.trial')).rounds,0);
  assert.equal(c.win.active,true);
});


test('岩谷和神殿试炼，地形增益、能量上限与首领种类',()=>{
  for(const area of [1,2]){
    const s=g.create('trial',area,17,area);
    assert.deepEqual(resume(s),s);
    const front=s.team[0];
    front.e=0;
    g.act(s,'attack');
    assert.equal(front.e,area===1?2:3);
    g.swap(s,1);
    assert.equal(g.preview(s).bonus,area===1?18:12);
    s.battle.hp=1;
    g.act(s,'join');g.camp(s,'rest');g.enter(s,0);
    assert.equal(s.battle.id,6+area);
    assert.deepEqual(resume(s),s);
  }
});
test('伙伴绝技在护盾、横扫、汲能与倒下状态下正确结算',()=>{
  const s=trial();
  s.team[0].id=3;s.team[0].hp=50;
  const damage=g.preview(s).special;
  s.battle.shield=12;
  assert.equal(g.preview(s).attack,6);
  assert.equal(g.act(s,'skill').hit,damage);
  assert.equal(s.battle.shield,0);
  const t=trial();
  t.team[0].id=4;
  t.battle.link=2;
  const p=g.preview(t);
  assert.equal(p.skillBlock,24);
  assert.equal(g.act(t,'skill').hurt,Math.max(0,p.incoming-24));
  const v=trial();
  v.team[1].hp=0;
  g.act(v,'skill');
  assert.equal(v.team[1].hp,0);
  const r=trial();
  r.battle.turn=3;
  const hp=r.team[1].hp;
  g.act(r,'guard');
  assert.equal(r.team[1].hp,hp);
  const q=g.create('trial',2,99,2);
  q.battle.turn=2;
  assert.equal(g.preview(q).act.kind,'d');
  g.act(q,'guard');
  assert.equal(q.team[0].e,5);
});

// 独立规则夹具只缩短前置战斗；完整通关由 play 逐步恢复存档验证。
function pass(s){
  assert.equal(s.phase,'fight');
  s.battle.hp=1;
  assert.ok(g.act(s,'attack'));
  if(s.phase==='relic')assert.ok(g.relic(s,g.zone(s)*2));
  if(s.phase==='camp')assert.ok(g.camp(s,'rest'));
}
function routeAt(step,seed=1){
  const s=g.create('trek',0,seed);
  while(s.step<step){
    g.enter(s,0);
    if(s.phase==='event'){
      const choices=g.choices(s,g.latest(s).id);
      g.decide(s,choices.findIndex(o=>!o.reason));
    }
    pass(s);
  }
  return s;
}
function eventAt(id){
  for(let seed=0;seed<100;seed++){
    const s=routeAt(3*Math.floor(id/5),seed);
    const side=g.paths(s).indexOf(id);
    if(side===-1)continue;
    assert.ok(g.enter(s,side));
    assert.equal(g.latest(s).id,id);
    return s;
  }
  assert.fail('找不到奇遇 '+id);
}
test('六个路口洗牌不重样，15 个奇遇均可到达，读档、预览和非法选择不改变奖励',()=>{
  const a=g.create('trek',0,99),b=g.create('trek',0,15);
  const deck=s=>[0,1,3,4,6,7].flatMap(i=>g.paths(s,i));
  assert.notDeepEqual(deck(a),deck(b));
  assert.equal(new Set(deck(a)).size,12);
  assert.deepEqual(deck(a),deck(resume(a)));
  assert.deepEqual(g.paths(trial()),[]);
  assert.deepEqual(g.paths(a,2),[]);
  for(let id=0;id<15;id++){
    const s=eventAt(id);
    const original=structuredClone(s);
    assert.equal(s.phase,'event');
    assert.deepEqual(resume(s),s);
    assert.equal(g.act(s,'attack'),false);
    assert.equal(g.enter(s,0),false);
    for(const i of [-1,9,0.5,NaN,'1',undefined])assert.equal(g.decide(s,i),false);
    const options=g.choices(s,id);
    assert.deepEqual(s,original);
    for(const [index,choice] of options.entries()){
      const t=resume(s);
      if(choice.reason){
        assert.equal(g.decide(t,index),false);
        assert.deepEqual(t,original);
        continue;
      }
      assert.ok(g.decide(t,index));
      assert.equal(t.phase,'fight');
      assert.equal(t.fruit,original.fruit-choice.cost+(choice.fruit||0));
      const updated=structuredClone(t);
      assert.equal(g.decide(t,index),false);
      assert.deepEqual(t,updated);
      assert.deepEqual(resume(t),t);
      if(choice.power)assert.ok(g.powers(t).has(choice.power));
    }
  }
});
test('邮舟和幼灵的选择各自延续三境，跳过故事时不会凭空获得结局',()=>{
  for(const initial of [0,1]){
    let s=eventAt(initial);
    assert.equal(s.step,0);
    assert.ok(g.decide(s,0));
    for(let step=0;step<6;step++){
      pass(s);
      const paths=g.paths(s);
      if(s.step%3===0){
        const side=paths.indexOf(initial+g.zone(s)*5);
        assert.ok(side>=0);
        g.enter(s,side);
        s=resume(s);
        const last=g.latest(s);
        assert.equal(g.choices(s,last.id)[2].locked,false);
        assert.ok(g.decide(s,2));
      }else{
        g.enter(s,0);
        if(s.phase==='event')assert.ok(g.decide(s,1));
      }
      assert.deepEqual(resume(s),s);
    }
    assert.ok(g.taleAt(g.latest(s)).ending);
    assert.deepEqual([...g.powers(s)],[initial?'family':'letter']);
    if(!initial){
      assert.ok(g.preview(s).evade||!g.preview(s).act.amount);
      if(!g.preview(s).act.amount)g.act(s,'guard');
      assert.equal(g.act(s,'attack').hurt,0);
      assert.ok(s.battle.evaded);
      assert.equal(g.preview(s).evade,false);
    }else{
      s.team[0].hp=1;
      if(!g.preview(s).act.amount)s.battle.turn++;
      assert.equal(g.act(s,'attack').revived,s.team[0].id);
      assert.equal(s.team[0].hp,20);
      assert.ok(s.battle.revived);
    }
  }
  const plain=eventAt(5);
  const unlinked=g.create('trek',0,plain.seed);
  assert.equal(g.choices(unlinked,5)[2].locked,true);
  assert.equal(g.choices(unlinked,10)[2].locked,true);
});
test('奇遇按阵容减免费用，战斗与区域增益按期失效，任务成败可续玩',()=>{
  const ferry=eventAt(0);
  ferry.fruit=0;
  assert.ok(g.choices(ferry,0)[0].free);
  ferry.team[1].id=2;ferry.team[1].hp=48;
  assert.equal(g.decide(ferry,0),false);
  assert.ok(g.decide(ferry,1));
  const bloom=eventAt(4);
  g.decide(bloom,0);
  bloom.battle.hp=1;
  assert.ok(g.act(bloom,'join'));
  assert.equal(bloom.team[2].evo,2);
  assert.equal(bloom.team[2].hp,g.maxHP(bloom.team[2]));
  g.camp(bloom,'rest');
  assert.equal(g.powers(bloom).has('bud'),false);
  const drum=eventAt(3);
  assert.ok(g.decide(drum,0));
  for(const turn of [4,5]){
    const t=resume(drum);
    t.battle.turn=turn;t.battle.hp=1;
    assert.ok(g.act(t,'attack'));
    assert.equal(g.latest(t).success,turn===4);
    assert.equal(t.fruit,drum.fruit+(turn===4?3:1));
    assert.deepEqual(resume(t),t);
  }
  const forge=eventAt(8);
  const h=forge.team[0].hp;
  assert.ok(g.decide(forge,1));
  assert.equal(forge.team[0].evo,2);
  assert.equal(forge.team[0].hp,Math.min(h+32,g.maxHP(forge.team[0])));
  const sky=eventAt(13);
  assert.ok(g.swap(sky,1));
  assert.ok(g.decide(sky,0));
  assert.equal(sky.battle.w,1);
  assert.equal(g.skyType(resume(sky)),1);
});

function prepared(a,b,third=-1){
  const s=trial();
  s.team=[a,b,third].filter(id=>id>=0).map(id=>({id,hp:g.species[id].hp,evo:0,e:3}));
  s.battle.max=s.battle.hp=250;
  g.act(s,'attack');
  assert.equal(s.battle.from,0);
  assert.ok(g.swap(s,1));
  return s;
}
test('15 种异兽配方与同种并影均可用，合技次数按组合而非施放顺序计算',()=>{
  const seen=new Set();
  assert.equal(g.pairs.length,15);
  for(const [a,b] of [...g.pairs,[0,0]]){
    const s=prepared(a,b);
    const song=g.duetFor(a,b),p=g.preview(s);
    assert.equal(song.id,g.duetFor(b,a).id);
    assert.equal(p.duet.id,song.id);
    assert.equal(p.duet.reason,'');
    const restored=resume(s);
    assert.deepEqual(restored,s);
    const result=g.act(s,'duet');
    assert.deepEqual(result,g.act(restored,'duet'));
    assert.equal(result.song,song.id);
    assert.equal(result.hit,p.duet.damage+p.burn);
    assert.equal(result.hurt,song.cancel?0:Math.max(0,p.incoming-p.duet.block));
    assert.equal(s.battle.link,-1);
    assert.deepEqual(s.battle.used,[song.id]);
    assert.deepEqual(s.songs,[song.id]);
    assert.equal(s.battle.bond,1);
    assert.equal(s.team[0].e,song.energy?5:3);
    assert.equal(s.team[1].e,song.energy?4:2);
    assert.deepEqual(resume(s),s);
    g.act(s,'attack');
    assert.ok(g.swap(s,0));
    assert.equal(g.preview(s).duet.reason,'本战已用');
    const snap=structuredClone(s);
    assert.equal(g.act(s,'duet'),false);
    assert.deepEqual(s,snap);
    seen.add(song.name);
  }
  assert.equal(seen.size,16);
});
test('合技先决条件、能量不足、留印者倒下、换位预览均与结算相符',()=>{
  const s=trial();
  assert.equal(g.act(s,'duet'),false);
  g.act(s,'attack');
  assert.equal(g.act(s,'duet'),false);
  const preview=g.preview(s,1);
  assert.ok(g.swap(s,1));
  assert.deepEqual(g.preview(s),preview);
  for(const [hp,source,actor] of [[0,4,2],[30,1,2],[30,2,0]]){
    s.team[0].hp=hp;s.team[0].e=source;s.team[1].e=actor;
    const t=structuredClone(s);
    assert.ok(g.preview(s).duet.reason);
    assert.equal(g.act(s,'duet'),false);
    assert.deepEqual(s,t);
  }
  s.team[0].e=2;s.team[1].e=1;
  assert.ok(g.act(s,'duet'));
  assert.deepEqual(s.team.map(u=>u.e),[0,0]);
});
test('三兽接力只有下轮有效，两条进化与复苏可联动，接力也会留印',()=>{
  const s=prepared(0,3,2);
  s.team[2].hp=0;
  g.act(s,'duet');
  assert.equal(s.team[2].hp,18);
  assert.equal(s.battle.echo,2);
  assert.deepEqual(resume(s),s);
  const delayed=resume(s);
  g.act(delayed,'guard');
  g.swap(delayed,2);
  assert.equal(g.preview(delayed).echo,false);
  for(let evo=0;evo<=2;evo++){
    const t=resume(s);
    t.team[2].evo=evo;
    assert.ok(g.swap(t,2));
    const p=g.preview(t);
    assert.equal(p.relayPower,evo===1?14:8);
    assert.equal(p.attackBlock,evo===2?10:0);
    const r=g.act(t,'attack');
    assert.equal(r.hit,p.attack);
    assert.equal(r.hurt,Math.max(0,p.incoming-p.attackBlock));
    assert.equal(r.relay,true);
    assert.equal(t.relays,1);
    assert.equal(t.battle.echo,-1);
    assert.equal(t.battle.from,2);
    assert.ok(g.swap(t,0));
    assert.equal(g.preview(t).duet.reason,'');
  }
});
test('特性合技可穿盾、阻止横扫、持续减伤、反弹、引爆灼伤或保留留印者最后一点生命',()=>{
  const pierce=prepared(1,5);
  const damage=g.preview(pierce).duet.damage;
  pierce.battle.shield=12;
  assert.equal(g.act(pierce,'duet').hit,damage+14);
  const cloud=prepared(1,2,4);
  cloud.battle.turn=3;
  const before=cloud.team.map(u=>u.hp);
  assert.equal(g.act(cloud,'duet').hurt,0);
  assert.deepEqual(cloud.team.map(u=>u.hp),before);
  const frost=prepared(1,4);
  g.act(frost,'duet');
  assert.equal(frost.battle.frost,2);
  assert.equal(g.preview(frost).incoming,0);
  g.act(frost,'guard');g.act(frost,'guard');
  assert.equal(frost.battle.frost,0);
  const bounce=prepared(2,4);
  bounce.battle.turn=1;
  assert.equal(g.preview(bounce).duet.block,14);
  const fire=prepared(2,3);
  const base=g.preview(fire).duet.damage;
  fire.battle.fire=2;
  assert.equal(g.act(fire,'duet').hit,base+14+6);
  assert.equal(fire.battle.fire,2);
  const bull=prepared(2,5);
  bull.team[0].hp=2;
  g.act(bull,'duet');
  assert.equal(bull.team[0].hp,1);
});


test('每个首领的常规与异象路线可辨认，六种异象各自改变战术并给出奖励',()=>{
  const covered=new Set();
  for(let i=0;i<24;i++){
    const fresh=g.create('trek',0,0x16433*i);
    for(const step of [2,5,8]){
      fresh.step=step;
      const pair=[0,1].map(side=>g.omenAt(fresh,side));
      assert.equal(pair.filter(n=>n<0).length,1);
      const id=pair.find(n=>n>=0);
      assert.equal(Math.floor(id/2),g.zone(fresh));
      covered.add(id);
    }
  }
  assert.equal(covered.size,6);
  const route=routeAt(2,3);
  const side=[0,1].find(i=>g.omenAt(route,i)>=0);
  const s=resume(route);
  g.enter(s,side);
  assert.deepEqual(s,resume(s));
  const normal=resume(route);
  g.enter(normal,1-side);
  const before=s.fruit;
  for(const t of [s,normal]){
    t.battle.hp=1;
    g.act(t,'attack');
    assert.equal(t.phase,'relic');
    assert.deepEqual(resume(t),t);
  }
  assert.equal(s.score-normal.score,120);
  assert.equal(s.fruit-before,2);
  assert.deepEqual(s.seals,[s.battle.omen]);

  const leaf=prepared(0,1);
  leaf.battle.turn=3;leaf.battle.omen=0;
  assert.equal(g.preview(leaf).attack,0);
  assert.ok(g.preview(leaf).duet.damage>22);
  const grow=prepared(0,1);
  grow.battle.omen=1;
  assert.equal(g.act(grow,'attack').regen,8);
  const stone=prepared(0,1);
  const plain=g.preview(stone);
  stone.battle.omen=2;
  assert.equal(g.preview(stone).attack,plain.attack-9);
  assert.equal(g.preview(stone).special,plain.special);
  const shock=prepared(1,0,4);
  shock.battle.omen=3;shock.battle.turn=1;
  const safe=structuredClone(shock);
  const hp=shock.team[2].hp;
  assert.ok(g.preview(shock).quake);
  g.act(shock,'attack');g.act(safe,'duet');
  assert.equal(shock.team[2].hp,hp-9);
  assert.equal(safe.team[2].hp,hp);
  const mirror=prepared(0,1);
  mirror.battle.omen=4;
  assert.equal(g.preview(mirror).attack,Math.floor(plain.attack/2));
  mirror.battle.turn=3;
  assert.equal(g.preview(mirror).special,Math.floor(plain.special/2));
  const drain=prepared(0,1);
  drain.battle.omen=5;drain.battle.turn=3;
  const held=structuredClone(drain);
  g.act(drain,'attack');
  assert.ok(drain.team.every(u=>u.e===0));
  g.act(held,'guard');
  assert.ok(held.team.every(u=>u.e>0));
});
test('旧版战斗迁移保留队伍、连携与资源，下一路口再引入奇遇',()=>{
  const s=g.create('trek',0,42);
  g.enter(s,0);g.decide(s,1);g.act(s,'attack');
  const old=structuredClone(s);
  old.version=1;
  for(const k of ['visits','songs','origin','pair','startAt','relays','seals'])delete old[k];
  for(const k of ['from','used','echo','frost','wall','revived','evaded','omen'])delete old.battle[k];
  const migrated=resume(old);
  assert.equal(migrated.version,2);
  assert.deepEqual(migrated.team,old.team);
  assert.equal(migrated.fruit,old.fruit);
  assert.deepEqual(migrated.visits,[]);
  assert.equal(migrated.battle.from,-1);
  assert.ok(g.swap(migrated,1));
  assert.ok(g.preview(migrated).combo);
  assert.equal(g.preview(migrated).duet,null);
  pass(migrated);
  assert.ok(g.enter(migrated,0));
  assert.equal(migrated.phase,'event');
  assert.deepEqual(resume(migrated),migrated);
});
test('新存档拒绝非法事件分支、伪造接力、重复合技、越界天时与错误异象',()=>{
  const s=eventAt(13);
  for(const edit of [
    t=>t.visits=[],t=>t.visits.at(-1).id=14,t=>t.visits.at(-1).pick=0,
    t=>t.visits.at(-1).side=8,t=>t.origin=-10,t=>t.relays=999,t=>t.songs=[1,1],
    t=>t.battle.used=[999],t=>t.battle.echo=2,t=>t.battle.from=7,t=>t.battle.omen=2
  ]){
    const t=structuredClone(s);edit(t);assert.equal(resume(t),null);
  }
  g.decide(s,0);
  g.latest(s).type='<img>';
  assert.equal(resume(s),null);
});
test('远征控制器可解锁组队、调整首位、续玩待选奇遇、按 5 合技并查看旅记',()=>{
  const c=controller();
  for(const k of ['trial','attack','swap-1','skill','join','pause','home','trek','custom','pickmate-0','pickmate-3','pair-3'])c.click(k);
  c.press('KeyW');
  const saved=()=>g.restore(c.store.get('fable.trek'));
  assert.equal(saved().team[0].id,3);
  c.click('enter-0');
  assert.equal(c.main.dataset.page,'event');
  const pending=saved();
  c.press('Digit1');
  assert.deepEqual(pending,saved());
  c.events['arcade-pause']();
  assert.equal(c.win.active,false);
  const fresh=controller(false,c.store);
  fresh.click('resume-trek');
  assert.equal(fresh.main.dataset.page,'event');
  assert.ok(fresh.main.innerHTML.includes(g.tales[g.latest(pending).id].title));
  fresh.click('decide-1');
  assert.equal(fresh.main.dataset.page,'fight');
  fresh.press('Digit1');fresh.press('KeyW');
  assert.ok(fresh.main.innerHTML.includes('栖木长歌'));
  fresh.press('Digit5');
  assert.deepEqual(saved().songs,[2]);
  assert.deepEqual(JSON.parse(c.store.get('fable.record')).songs,[2]);
  fresh.click('journal');assert.equal(fresh.win.active,false);
  assert.match(fresh.main.innerHTML,/本战已用/);
  fresh.click('back');
  assert.equal(fresh.win.active,true);
  fresh.click('book');fresh.click('songs');
  assert.match(fresh.main.innerHTML,/已施展 1\/16/);
  fresh.click('tales');
  assert.match(fresh.main.innerHTML,/已遇 1\/15/);
  fresh.press('Escape');
  assert.equal(fresh.main.dataset.page,'fight');
  assert.equal(fresh.win.active,true);
  assert.equal(JSON.parse(fresh.store.get('fable.trial')).phase,'camp');
});
test('同图再战重建最初的地图和搭档，常规再来一次允许重新组队',()=>{
  const initial=g.create('trek',0,2),s=structuredClone(initial);
  g.enter(s,0);g.decide(s,1);s.battle.turn=14;
  const c=controller(false,new Map([['fable.trek',JSON.stringify(s)]]));
  c.click('resume-trek');c.click('guard');
  assert.equal(c.main.dataset.page,'lost');
  c.click('retry');
  assert.deepEqual(JSON.parse(c.store.get('fable.trek')),initial);
  assert.equal(c.main.dataset.page,'route');
});

// 新玩法测试结尾
