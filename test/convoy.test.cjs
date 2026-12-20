'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dir=path.join(__dirname,'../release/public/convoy');
const E=require(path.join(dir,'engine.js'));
const must=(s,key,i=0)=>assert.equal(E.act(s,key,i),true, key+' '+i+' in '+s.phase);

function voyage(mode='short',port=1,choice=0) {
  // Freeze the original generation for the historical detour/replay fixtures.
  const s=E.create(mode,13,1);
  must(s,'select',port); must(s,'depart'); must(s,'choose',choice);
  return s;
}
function cross(s) {
  must(s,'depart'); must(s,'choose');
  while (s.phase==='battle') {
    const f=s.fight;
    const pick=names=>names.some(id=>E.act(s,'play',f.hand.indexOf(id)));
    assert.ok(f.turn<12);
    while(pick(['stoke'])) {}
    if (!f.hand.some(id=>E.playable(s,id)&&E.distance(s,id)+1>=f.left)) pick(['ram','plate','fix']);
    while (pick(['boost','drive','ram','fix','plate','stoke'])) {}
    must(s,'end');
    if(s.fight) {
      const {hand,used,bin,draw}=s.fight;
      assert.equal(hand.filter(E.isFind).length,Number(s.v>=2&&s.fight.turn===2));
      assert.deepEqual([...hand.filter(id=>!E.isFind(id)),...used,...bin,...draw].sort(),s.deck.slice().sort());
    }
  }
}

test('convoy | 入口使用共享脚本，资源均位于游戏根目录',()=>{
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  assert.match(html,/<title>蒸汽商队<\/title>/);
  const scripts=Array.from(html.matchAll(/<script defer src="([^"]+)"/g),m=>m[1]);
  assert.deepEqual(scripts,['/chat.js','/solo.js','stories.js','engine.js','art.js','game.js']);
  for(const name of fs.readdirSync(dir)) assert.match(name,/^[a-z]+\.(html|css|js|svg)$/);
  assert.doesNotMatch(fs.readFileSync(path.join(dir,'cover.svg'),'utf8'),/<text\b/);
});

test('convoy | 限制超载、卖空、原地航行和负数输入，预留短局货物',()=>{
  const s=E.create('short',7);
  assert.equal(E.act(s,'sell',0),false);
  for(let i=0;i<3;i++)must(s,'buy',0);
  const before=structuredClone(s);
  for(const [k,i] of [['buy',1],['sell',1],['select',0],['select',-1],['buy',1.5],['play',0]]) {
    assert.equal(E.act(s,k,i),false);
  }
  assert.deepEqual(s,before);
  must(s,'sell',0);
  assert.equal(s.gold,before.gold+E.quote(s,0).sell);
});

test('convoy | 一程送达自动清仓，重开无状态串用，通关后保留船进入远航',()=>{
  const s=E.create('short',11);
  must(s,'buy',0);
  const quote=E.quote(s,0), gold=s.gold;
  cross(s);
  assert.equal(s.phase,'won');
  assert.equal(s.gold,gold+quote.there*3+15);
  assert.equal(E.total(s),0);
  assert.equal(s.rep,2);
  assert.equal(E.act(s,'end'),false);
  const fresh=E.create('short',11);
  assert.equal(fresh.gold,32);assert.equal(fresh.legs,0);
  const saved=s.gold;
  must(s,'continue');must(s,'reward',0);
  assert.equal(s.deck.length,10);assert.equal(s.mode,'free');
  assert.equal(s.gold,saved);assert.equal(s.rep,0);
  assert.deepEqual(s.visited,[1]);assert.equal(fresh.deck.length,9);
});

test('convoy | 旧版存档不跳过战斗，六次真实委托后回到茶雾港可赢得周游',()=>{
  const s=E.create('tour',11,1);
  for (let leg=0;leg<6;leg++) {
    if(leg) {must(s,'buy',s.port);must(s,'buy',s.port);}
    if(leg===1||leg===2) must(s,'upgrade',1);
    if(!s.fuel) must(s,'fuel');
    const locked=s.rates[s.to].slice();
    cross(s);
    assert.deepEqual(s.rates[s.port],locked);
    if(leg<5) {assert.equal(s.phase,'reward');must(s,'reward',3);}
  }
  assert.equal(s.phase,'won');assert.equal(s.rep,12);
  assert.equal(s.hull,14);assert.equal(s.port,0);assert.equal(s.visited.length,6);
});

test('convoy | 空船调港没有酬劳，第九段未达标失败，远航没有期限',()=>{
  for(const mode of ['tour','free']) {
    const s=E.create('tour',37);
    s.mode=mode;s.legs=8;s.hold[0]=0;
    must(s,'depart');must(s,'choose');
    s.fight.left=1;
    must(s,'end');
    assert.equal(s.phase,mode==='tour'?'late':'reward');
    assert.equal(s.gold,32);assert.equal(s.rep,0);
    assert.equal(s.receipt.sale,0);
  }
});
test('convoy | 破防预报与雷暴、空盗、暗礁的实际结算一致，抵港抢先免伤',()=>{
  for(const dest of [1,5,3]) {
    const s=voyage('short',dest);
    const f=s.fight;
    f.left=8;
    const p=E.projection(s);
    assert.equal(p.setback,dest===1?2:0);
    assert.equal(p.loss,dest===5?6:0);
    assert.equal(p.damage,E.danger(s)+(dest===3?1:0));
    must(s,'end');
    assert.equal(s.hull,12-p.damage);assert.equal(s.gold,32-p.loss);
    assert.equal(f.left,7+p.setback);
    f.block=E.danger(s);
    assert.deepEqual(E.projection(s),{damage:0,setback:0,loss:0});
    f.block=0;f.left=1;s.hull=1;
    must(s,'end');assert.equal(s.phase,'won');assert.equal(s.hull,1);
  }
});
test('convoy | 没有防守会沉船，不能靠重复结算获奖',()=>{
  const s=voyage();
  for(let n=0;n<6 && s.phase==='battle';n++)must(s,'end');
  assert.equal(s.phase,'sunk');assert.equal(s.hull,0);
  assert.equal(E.act(s,'reward',0),false);
  assert.equal(E.act(s,'continue'),false);
});
test('convoy | 三种绕行奖励抵港才发，抄近路和换牌各需燃料',()=>{
  for(const d of [1,5,3]) {
    const s=voyage('short',d,1);
    const b=E.detours[s.fight.hazard], r=E.route(s);
    assert.equal(s.fight.left,r.miles+b.extra);
    assert.equal(s.gold,32);
    s.fight.left=1;must(s,'end');
    assert.equal(s.rep,r.rep+b.rep);assert.equal(s.fuel,5-r.fuel+b.fuel);
    assert.equal(s.gold,32+s.receipt.sale+r.pay+b.gold);
  }
  const s=voyage('short',3,2);
  assert.equal(s.fuel,1);
  assert.equal(s.fight.left,E.route(s).miles-4);
  must(s,'redraw');assert.equal(s.fuel,0);
  assert.equal(s.fight.hand.length,4);
  s.fuel=1;assert.equal(E.act(s,'redraw'),false);
});
test('convoy | 涡轮、编队、修复和跨回合蓄压联动，燃料与蒸汽不能透支',()=>{
  const s=voyage('tour',3);
  const f=s.fight;f.hand=['plate','jet','wake','coil','bolt'];f.steam=4;
  const left=f.left;
  must(s,'play');assert.equal(E.distance(s,'jet'),6);
  must(s,'play');assert.equal(E.distance(s,'wake'),6);
  must(s,'play');must(s,'play');
  assert.equal(f.left,left-12);assert.equal(f.block,9);
  assert.equal(E.act(s,'play'),false);
  must(s,'end');assert.equal(f.steam,5);
  assert.equal(f.block,0);assert.equal(f.played,0);
  s.fuel=0;s.hull=11;f.hand=['bolt','fix'];
  assert.equal(E.act(s,'play'),false);
  must(s,'play',1);assert.equal(s.hull,12);
});
test('convoy | 船坞和牌组上限，燃料不足及救济',()=>{
  const s=E.create('tour',56,1);
  s.gold=999;
  must(s,'upgrade',0);must(s,'upgrade',0);
  assert.equal(E.capacity(s),9);assert.equal(E.act(s,'upgrade',0),false);
  must(s,'upgrade',2);
  const first=s.offer[0];must(s,'recruit');assert.equal(s.deck.at(-1),first);
  while(s.deck.length>6)must(s,'remove');
  assert.equal(E.act(s,'remove'),false);
  s.hold[0]=0;s.gold=0;s.fuel=0;
  assert.equal(E.act(s,'depart'),false);must(s,'aid');
  assert.equal(E.act(s,'aid'),false);
  must(s,'depart');assert.equal(E.act(s,'choose',2),false);
  must(s,'choose');assert.equal(s.fight.steam,4);
});
test('convoy | 复盘恢复牌序和战斗，拒绝非法动作与过期记录',()=>{
  const save={v:1,seed:23,mode:'tour',moves:[['buy',0],['select',3],['depart',0],['choose',1],['play',0],['end',0]]};
  const s=E.create(save.mode,save.seed,save.v);
  for(const [key,i] of save.moves)must(s,key,i);
  assert.deepEqual(E.restore(JSON.parse(JSON.stringify(save))),s);
  assert.equal(E.restore({...save,v:0}),null);
  assert.equal(E.restore({...save,moves:[['play',0]]}),null);
  assert.equal(E.restore(null),null);
});

// Exercise the actual page handlers without opening any browser or starting a server.
function localPage(storage=new Map()) {
  const events={}, presence=[];
  function element() {
    return {
      innerHTML:'', hidden:true, open:false,
      contains(target){return target.owner===this;},
      classList:{add(){},remove(){}},
      showModal(){this.open=true;},close(){this.open=false;},
      addEventListener(k,fn){events[k]=fn;}
    };
  }
  const nodes={game:element(),sheet:element(),toast:element(),away:element(),feedback:element()};
  const env={
    document:{...element(),getElementById:id=>nodes[id],hidden:false,body:{}},
    addEventListener(k,fn){events[k]=fn;},scrollTo(){},setTimeout(){},clearTimeout(){},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
    ArcadeSolo:{active:value=>presence.push(value)}
  };
  env.window=env;
  const ctx=vm.createContext(env);
  for(const name of ['stories','engine','art','game']) {
    vm.runInContext(fs.readFileSync(path.join(dir,name+'.js'),'utf8'),ctx,{filename:name+'.js'});
  }
  const click=(act,i=0)=>{
    const owner=nodes.sheet.open?nodes.sheet:!nodes.away.hidden?nodes.away:nodes.game;
    if(owner!==nodes.away) assert.ok(owner.innerHTML.includes('data-act="'+act+'" data-i="'+i+'"'),act);
    const target={owner,dataset:{act,i},closest(){return this;}};
    events.click({target});
  };
  return {nodes,events,click,presence,storage,doc:env.document};
}
test('convoy | 本地脚本渲染、自动暂停不抢聊天和随手记焦点，手动暂停可读档',()=>{
  const {nodes,events,click,presence,storage,doc}=localPage();
  assert.equal(presence.at(-1),false);
  click('start',1);
  assert.equal(presence.at(-1),true);
  assert.match(nodes.game.innerHTML,/雾潮群岛/);
  click('tab',1);click('deck');click('close');
  click('rules');click('close');click('sound');
  click('select',5);click('depart');click('choose',0);
  assert.match(nodes.game.innerHTML,/(空盗|暗礁|雷暴) · 攻击/);
  const snapshot=storage.get('convoy.save');
  events.keydown({key:'1',composedPath:()=>[{matches:()=>true}]});
  assert.equal(storage.get('convoy.save'),snapshot);
  for(const pause of ['arcade-pause','blur','visibilitychange']) {
    if(pause==='visibilitychange') doc.hidden=true;
    events[pause]();
    doc.hidden=false;
    assert.equal(nodes.sheet.open,false);assert.equal(nodes.away.hidden,false);
    assert.equal(nodes.game.inert,true);assert.equal(presence.at(-1),false);
    click('close');assert.equal(presence.at(-1),true);
  }
  click('play');click('pause');assert.equal(nodes.sheet.open,true);click('home');
  const next=localPage(storage);
  next.click('resume');assert.match(next.nodes.game.innerHTML,/第 1 回合/);
  next.click('pause');next.click('restart');next.click('new',1);
  assert.match(next.nodes.game.innerHTML,/雾潮群岛/);
  assert.deepEqual(JSON.parse(storage.get('convoy.save')).moves,[]);
  assert.ok([...storage.keys()].every(k=>k.startsWith('convoy.')));
});

test('convoy | 结算更新本机纪录，刷新后可从胜局转为无尽远航',()=>{
  const storage=new Map([['convoy.save',JSON.stringify({v:1,mode:'short',seed:2,moves:[]})]]);
  const {click,nodes,presence}=localPage(storage);
  click('resume');click('depart');click('choose',2);
  click('play',1);click('play',2);click('end');
  assert.match(nodes.game.innerHTML,/准时交货/);
  assert.equal(presence.at(-1),false);
  assert.ok(JSON.parse(storage.get('convoy.records')).short>0);
  const newPage=localPage(storage);
  newPage.click('resume');newPage.click('continue');
  assert.match(newPage.nodes.game.innerHTML,/挑一张新牌/);
  newPage.click('reward',1);
  assert.match(newPage.nodes.game.innerHTML,/无尽远航/);
  assert.equal(newPage.presence.at(-1),true);
  assert.equal(E.restore(JSON.parse(storage.get('convoy.save'))).deck.length,10);
});

function sailByPlan(s,move,adapt=false) {
  // A reproducible player, not an oracle: decide with only currently visible cards.
  while(s.phase==='battle') {
    const f=s.fight;
    if(f.turn>16) throw Error('did not terminate');
    while(f.hand.length || adapt&&!f.rescue) {
      const plays=f.hand.map((id,i)=>({id,i,...E.preview(s,id)})).filter(p=>!p.reason);
      if(adapt&&!f.rescue&&!f.passed) {
        for(const [i,id] of E.reserves(s).entries()) {
          const p=E.preview(s,id,true);
          if(!p.reason&&(p.passes||p.travel+1>=f.left)) plays.push({...p,i,assist:true});
        }
      }
      if(!plays.length) break;
      const score=p=>{
        const travel=adapt?p.travel:p.move;
        if(travel+1>=f.left) return 100+travel;
        if(adapt&&p.passes) return 26+travel+p.block-(p.assist?3:0);
        if(p.cost===0 && p.block>=0 && p.steam>=0) return 20+p.steam;
        const shield=Math.min(Math.max(0,E.danger(s)-f.block),p.block);
        return (travel+shield+Math.min(E.maxHull(s)-s.hull,p.repair)+.5*p.drawCount+p.bank*.9)/(p.cost||1);
      };
      const chosen=plays.sort((a,b)=>score(b)-score(a))[0];
      if (f.left<=1 && !chosen.repair) break;
      move(chosen.assist?'assist':'play',chosen.i);
    }
    move('end');
  }
}
function exampleTour(ship,seed,advanced=true,version=3) {
  const save={v:version,seed,mode:'tour',moves:[]};
  const s=E.create(save.mode,seed,version);
  const a=(k,i=0)=>{
    if(!E.act(s,k,i))throw Error(k+' in '+s.phase+' '+s.legs+' gold '+s.gold);
    save.moves.push([k,i]);
  };
  a('ship',ship);
  while(s.phase==='dock') {
    for(let i=0;i<6;i++)if(i!==s.port)while(s.hold[i])a('sell',i);
    if(!s.fuel)a('fuel');
    while(s.hold[s.port]<2)a('buy',s.port);
    if(advanced) {
      while (s.hull<E.maxHull(s)-1&&s.gold>=8) a('repair');
      if(s.legs && s.gold>=E.upgradeCost(s,1) && s.mods[1]<2)a('upgrade',1);
      if(s.gold>=E.upgradeCost(s,2)&&s.mods[2]<2)a('upgrade',2);
      if(ship===3) for(const i of [(s.port+2)%6,(s.port+3)%6]) if(s.gold>=E.quote(s,i).buy)a('buy',i);
      while(E.total(s)<5&&s.gold>=E.quote(s,s.port).buy)a('buy',s.port);
    }
    a('depart');a('choose');
    sailByPlan(s,a);
    if(s.phase==='reward')a('reward',advanced?0:3);
  }
  return {s,save};
}

test('convoy | 四艘船按可见手牌完成六港周游，复盘还原船型、海图、牌组与结算',()=>{
  for(let ship=0;ship<E.ships.length;ship++) {
    const {s,save}=exampleTour(ship,11);
    assert.equal(s.phase,'won',E.ships[ship].name);
    assert.equal(s.legs,6);
    assert.equal(s.port,0);
    assert.ok(s.hull>0);
    assert.equal(s.visited.length,6);
    assert.equal(s.ship,ship);
    assert.deepEqual(E.restore(JSON.parse(JSON.stringify(save))),s);
    assert.equal(new Set(s.logbook.map(e=>e.id)).size,6);
    assert.ok(s.rep>=12);
    assert.equal(E.act(s,'ship',2),false);
    must(s,'continue');
    const first=s.reward.slice();
    assert.equal(E.school(first[0]),s.ship);
    assert.equal(new Set(first).size,3);
    const gold=s.gold;
    must(s,'reroll');
    assert.equal(s.gold,gold-6);
    assert.equal(new Set([...first,...s.reward]).size,6);
    assert.equal(E.school(s.reward[0]),s.ship);
    assert.equal(E.act(s,'reroll'),false);
    must(s,'reward',1);assert.equal(s.mode,'free');
    assert.equal(E.act(s,'ship',2),false);
  }
});

test('convoy | 海图预览无副作用，同图起点一致，新图航线有差异且 5 个目的地不重复',()=>{
  const s=E.create('tour',64), copy=structuredClone(s);
  const events=new Set();
  for(const route of s.routes.filter(Boolean)) events.add(route.story);
  assert.equal(events.size,5);
  assert.equal(s.routes.filter(r=>r?.hunter!=null).length,1);
  assert.equal(new Set(s.weather.slice(1)).size,3);
  assert.deepEqual(s.routes,E.create('tour',64).routes);
  assert.notDeepEqual(s.routes,E.create('tour',65).routes);
  for(let dest=5;dest>=1;dest--) {
    must(s,'select',dest);
    for(let i=0;i<3;i++) {
      const o=E.option(s,i), t=structuredClone(s);
      if(o.reason) continue;
      must(t,'depart');must(t,'choose',i);
      assert.equal(t.fight.left,o.miles);
      assert.deepEqual(E.forecast(s,i),[0,1,2,3].map(n=>E.danger(t,n)));
    }
  }
  assert.deepEqual(s,copy);
});

function fightAs(ship=0,story='calf',choice=0,prepare=()=>{}) {
  const s=E.create('tour',77);
  must(s,'ship',ship);
  s.routes[s.to].story=story;
  prepare(s);
  must(s,'depart');must(s,'choose',choice);
  return s;
}
test('convoy | 免费换船只更换两张起始牌，首发牌每航段必在手中，离港锁定',()=>{
  const s=E.create('tour',2);
  must(s,'recruit',0);
  const rest=s.deck.slice(2);
  for(let i=0;i<4;i++) {
    must(s,'ship',i);
    assert.deepEqual(s.deck.slice(2),rest);
    assert.equal(E.act(s,'remove',0),false);
    assert.equal(E.act(s,'remove',1),false);
    assert.deepEqual(s.deck.slice(0,2),[E.ships[i].signature,E.ships[i].support]);
    const t=structuredClone(s);must(t,'depart');must(t,'choose');
    assert.equal(t.fight.hand[0],E.signature(t));
    assert.equal(E.act(t,'ship',1),false);
  }
});
test('convoy | 四条流派可触发，先后顺序影响推进与护盾，金币、蒸汽、油量不能透支',()=>{
  const a=fightAs(0),b=fightAs(1),c=fightAs(2);
  const d=fightAs(3,'calf',0,s=>{s.hold=[2,1,1,0,0,0];});
  a.fight.hand=['stoke','spark','vent','piston'];
  assert.equal(E.preview(a,'vent').move,4);
  assert.equal(E.preview(a,'stoke').move,3);
  must(a,'play');
  assert.equal(E.preview(a,'spark').move,0);
  assert.equal(E.preview(a,'vent').move,5);
  a.fight.steam=2;
  assert.equal(E.preview(a,'piston').block,5);
  a.fuel=0;assert.equal(E.act(a,'play'),false);
  b.fight.hand=['plate','jet','press','anchor'];
  must(b,'play');assert.equal(b.fight.block,6);
  assert.equal(E.preview(b,'jet').move,8);
  assert.equal(E.preview(b,'press').move,9);
  must(b,'play',1);assert.equal(b.fight.block,2);
  must(b,'play',1);must(b,'end');assert.equal(b.fight.block,2);
  c.fight.hand=['plate','drive','wake','tailwind'];
  must(c,'play');must(c,'play');
  const third=E.preview(c,'wake');
  assert.equal(third.drawCount,1);assert.equal(third.block,0);assert.equal(third.move,6);
  assert.equal(third.bonus,'三连');
  must(c,'play');
  assert.equal(E.preview(c,'tailwind').cost,2);
  assert.equal(E.act(c,'play'),false);
  c.fight.steam=2;
  must(c,'play');assert.equal(c.fight.combo,4);
  assert.equal(d.fight.block,2);
  assert.equal(E.preview(d,'manifest').move,5);
  assert.equal(E.preview(d,'manifest').gold,6);
  assert.equal(E.preview(d,'ballast').block,5);
  assert.equal(E.preview(d,'barter').steam,0);
  assert.equal(E.preview(d,'barter').drawCount,2);
  d.gold=3;d.fight.hand=['escort','barter'];
  assert.equal(E.act(d,'play'),false);assert.equal(E.act(d,'play',1),false);
});

test('convoy | 所有牌的手牌预报与实扣资源一致，打出的牌当回合不回手',()=>{
  for(const id of Object.keys(E.cards)) {
    const s=fightAs(E.school(id)),f=s.fight;
    f.hand=[id];f.steam=4;f.block=3;f.played=2;
    s.hull=7;
    const p=E.preview(s,id);
    assert.equal(p.reason,'');
    const gold=s.gold, oil=s.fuel;
    must(s,'play');
    assert.equal(f.left,Math.max(0,f.miles-p.move),id);
    assert.equal(s.gold,gold+p.gold,id);assert.equal(s.fuel,oil-p.oil,id);
    assert.equal(s.hull,7+p.repair,id);
    assert.equal(f.block,3+p.block,id);assert.equal(f.steam,4-p.cost+p.steam,id);
    assert.equal(f.hand.length,p.drawCount,id);assert.deepEqual(f.used,[id]);
  }
});

test('convoy | 30 个事件及三种选择逐项验收，后续来信只在对应支线完成后出现',()=>{
  const all=Object.values(E.stories);
  const echoes=all.filter(st=>st.kind==='echo').map(st=>st.key);
  assert.equal(all.length,30);assert.equal(echoes.length,6);
  const found=new Set();
  for(const st of all) for(const i of [0,1,2]) {
    const o=st.choices[i];
    const s=fightAs(1,st.key,i,t=>{
      t.hold=[2,1,1,1,0,0];t.mods[0]=2;t.hull=6;
    });
    const f=s.fight;
    assert.equal(s.gold,32-(o.cost||0));
    assert.equal(s.fuel,4-(o.oil||0));
    assert.equal(s.hull,6+(o.repair||0));
    assert.equal(f.miles,14+(o.extra||0));
    assert.equal(f.steam,3+(o.steam||0));
    assert.equal(f.hand.length,4+(o.draw||0));
    assert.equal(f.block,o.shield||0);
    const gold=s.gold, fuel=s.fuel;
    f.left=1;f.combo=5;f.burst=15;f.peak=9;
    const payout=2*E.quote(s,0).there+E.route(s).pay;
    must(s,'end');
    const e=s.receipt.event;
    assert.equal(e.id,st.key);assert.equal(e.resolved,i!==0);
    assert.equal(s.gold,gold+payout+(o.prize?.gold||0));
    assert.equal(s.fuel,Math.min(9,fuel+(o.prize?.fuel||0)));
    assert.equal(s.rep,2+(o.prize?.rep||0));
    if(o.prize?.relic) {
      assert.ok(E.relics[o.prize.relic]);
      assert.equal(s.relics[o.prize.relic],3);
    }
    if(o.prize?.next) {
      assert.equal(E.incident(s).key,o.prize.next);
      found.add(o.prize.next);
    } else assert.equal(E.incident(s).kind,'open');
    assert.equal(E.act(s,'end'),false);
  }
  assert.deepEqual([...found].sort(),echoes.sort());
});

test('convoy | 付不起的事件选择不扣款、不改变牌序，沿航标前行始终可用',()=>{
  for(const [key,i] of [['parcel',1],['brass',1],['convoy',1],['forge',2],['lamp',2]]) {
    const s=E.create('tour',1);
    s.routes[1].story=key;s.gold=0;s.fuel=1;s.hold[0]=4;
    const why=E.option(s,i).reason;
    assert.ok(why,key);
    must(s,'depart');
    assert.equal(E.option(s,i).reason,why);
    const before=structuredClone(s);
    assert.equal(E.act(s,'choose',i),false);
    assert.deepEqual(s,before);must(s,'choose');
  }
});
test('convoy | 未达成事件目标只结委托，修复不能抹去破防记录，失约不触发后续',()=>{
  for(const key of ['calf','lamp','mail','wreck','thermal']) {
    const s=fightAs(1,key,1);
    const f=s.fight;
    f.hits=1;f.left=1;f.turn=9;
    assert.equal(E.objective(f).met,false);
    must(s,'end');
    assert.equal(s.rep,2);assert.equal(s.challenges||0,0);
    assert.equal(s.receipt.event.prize,null);
    assert.deepEqual(s.relics,{});
    assert.equal(E.incident(s).kind,'open');
  }
});

test('convoy | 珍宝按后续航段计时，特效能参与实战，重获刷新而非叠加',()=>{
  const s=fightAs(2,'auction',2);
  s.fight.left=1;must(s,'end');
  assert.equal(s.relics.bell,3);
  for(const n of [2,1,0]) {
    must(s,'reward',4);must(s,'depart');must(s,'choose');
    assert.equal(E.preview(s,'relay').block,2);
    s.fight.hand=['relay','relay'];must(s,'play');
    assert.equal(E.preview(s,'relay').block,0);
    s.fight.left=1;must(s,'end');
    assert.equal(s.relics.bell||0,n);
  }
  const t=fightAs(0,'auction',2,x=>{
    x.relics=Object.fromEntries(Object.keys(E.relics).map(k=>[k,1]));
    x.hold[0]=4;
  });
  const f=t.fight;
  assert.equal(f.hand.length,5);assert.equal(f.block,4);
  const fuel=t.fuel;must(t,'redraw');assert.equal(t.fuel,fuel);
  f.hand=['boost','stoke','drive'];
  assert.equal(E.preview(t,'boost').steam,1);must(t,'play');
  assert.equal(E.preview(t,'boost').steam,0);must(t,'play');
  assert.equal(E.preview(t,'drive').move,6);
  f.block=0;f.hazard=1;assert.equal(E.projection(t).loss,0);
  must(t,'end');assert.equal(f.steam,5);
  f.left=1;must(t,'end');assert.deepEqual(t.relics,{bell:3});
});

test('convoy | 三位悬赏对手可用不同打法解除，只有抵港才发赏金',()=>{
  for(const [i,captain] of E.captains.entries()) {
    const s=fightAs(1,'calf',0,t=>{t.routes[1].hunter=i;});
    const f=s.fight,atk=E.danger(s);
    assert.equal(E.bounty(s).caught,false);
    f.hand=[['boost','drive'],['stoke','plate','anchor','drive'],['plate','plate']][i];
    const n=f.hand.length;
    for(let k=0;k<n;k++) must(s,'play');
    assert.ok(E.bounty(s).caught,captain.name);
    assert.equal(E.danger(s),atk-3);
    assert.equal(s.rep,0);assert.equal(s.gold,32);
    const income=2*E.quote(s,0).there+E.route(s).pay;
    f.left=1;must(s,'end');assert.equal(s.receipt.event.captured,i);
    assert.equal(s.rep,3);assert.equal(s.gold,32+income+24);
  }
});
test('convoy | 旧局在港内选装新船保留原牌，升级后可复盘，旧版海上存档不能中途换船',()=>{
  const save={v:1,mode:'tour',seed:92,moves:[['buy',1],['refit',0],['ship',3],['depart',0],['choose',0]]};
  const old=E.create('tour',92,1);
  const s=E.restore(save);assert.equal(s.v,2);
  assert.deepEqual(s.deck.slice(2),old.deck);assert.equal(s.hold[1],1);
  assert.equal(s.fight.hand[0],'manifest');
  assert.equal(E.act(voyage(),'refit'),false);
});

test('convoy | 更换首发、拆牌移位和保留牌组，战斗中不可重选',()=>{
  const s=E.create('tour',12);
  must(s,'lead',5);assert.equal(E.signature(s),'boost');
  must(s,'remove',2);assert.equal(E.signature(s),'boost');
  must(s,'remove',4);assert.equal(E.signature(s),s.deck[0]);
  must(s,'lead',3);
  const lead=E.signature(s);
  must(s,'depart');must(s,'choose');
  assert.equal(s.fight.hand[0],lead);
  assert.equal(E.act(s,'lead',0),false);
  assert.equal(s.fight.hand.length,4);
});

test('convoy | 五港急购不同外来货，抵港兑现报价，补货不能超载或重复扣费',()=>{
  const s=E.create('tour',814);
  const wanted=new Set();
  for(let i=1;i<6;i++) {
    must(s,'select',i);
    const item=s.routes[i].wanted;
    assert.notEqual(item,s.port);assert.notEqual(item,i);
    assert.ok(E.quote(s,item).wanted);assert.ok(E.quote(s,item).there>=28);
    wanted.add(item);
  }
  assert.equal(wanted.size,5);
  const item=s.routes[s.to].wanted, price=E.quote(s,item).there;
  must(s,'buy',item);must(s,'depart');must(s,'choose');
  s.fight.left=1;must(s,'end');must(s,'reward',0);
  assert.equal(E.quote(s,item).sell,price);
  const gold=s.gold;must(s,'sell',item);
  assert.equal(s.gold,gold+price);
  s.hold[item]=4;
  assert.equal(E.act(s,'supply'),false);
  s.hold[item]=0;
  const cost=E.quote(s,s.port).buy*2;
  must(s,'supply');
  assert.equal(E.act(s,'supply'),false);
  assert.equal(s.gold,gold+price-cost);
  assert.equal(s.hold[s.port],2);
});

test('convoy | 12 张海上奇遇只出现在第二回合，换牌保留，弃置和使用都不混入牌组',()=>{
  const seen=new Set();
  for(let seed=1;seed<=14;seed++) {
    const s=E.create('tour',seed);
    must(s,'depart');must(s,'choose');
    const f=s.fight;
    assert.equal(f.hand.filter(E.isFind).length,0);
    must(s,'end');const find=f.hand.find(E.isFind);
    assert.ok(find);seen.add(find);
    assert.deepEqual(E.restore({v:3,seed,mode:'tour',moves:[['depart',0],['choose',0],['end',0]]}),s);
    assert.equal(f.hand.length,5);
    must(s,'redraw');assert.ok(f.hand.includes(find));assert.equal(E.inHand(f),4);
    f.block=10;
    must(s,'end');
    assert.equal(f.turn,3);
    assert.deepEqual([...f.hand,...f.bin,...f.used,...f.draw].sort(),s.deck.slice().sort());
  }
  assert.deepEqual(seen,new Set(Object.keys(E.finds)));
  for(const id of Object.keys(E.finds)) {
    const s=fightAs(1);
    const f=s.fight;
    f.hand.push(id);f.previous=5;f.block=4;
    const preview=E.preview(s,id);
    const atk=E.danger(s),hp=s.hull;
    assert.equal(preview.reason,'');
    must(s,'play',f.hand.indexOf(id));
    assert.equal(f.find,id);
    if(id==='echo') assert.equal(f.left,9);
    if(id==='ink') assert.equal(E.danger(s),atk-2);
    if(id==='drift') assert.equal(s.hold[s.routes[s.to].wanted],1);
    if(id==='chute') {assert.equal(s.hull,hp-2);assert.equal(f.hits,2);}
    assert.deepEqual([...f.hand,...f.bin,...f.used,...f.draw].sort(),s.deck.slice().sort());
    f.left=1;must(s,'end');
    assert.equal(s.receipt.event.find,id);
    assert.equal(s.rep,id==='lifeboat'?3:2);
  }
});
test('convoy | 有代价的奇遇严格校验，不扣到负船体、不挤占已装货物',()=>{
  const s=fightAs();s.hull=2;s.fuel=0;s.hold[0]=5;
  s.fight.hand=['chute','eel','sailfish','echo','drift'];
  const copy=structuredClone(s);
  for(let i=0;i<5;i++)assert.equal(E.act(s,'play',i),false);
  assert.deepEqual(s,copy);
});
test('convoy | 新界面可选船、设首发、预览事件、恢复战斗和图鉴，再试相同海图',()=>{
  const storage=new Map([['convoy.save',JSON.stringify({v:2,mode:'short',seed:1,moves:[]})]]);
  let page=localPage(storage);
  page.click('atlas');assert.match(page.nodes.sheet.innerHTML,/群岛见闻/);page.click('close');
  page.click('resume');page.click('fleet');page.click('ship',1);
  page.click('deck');page.click('lead',5);page.click('close');
  page.click('forecast');assert.match(page.nodes.sheet.innerHTML,/头版招募/);page.click('close');
  page.click('depart');assert.match(page.nodes.game.innerHTML,/单回合出牌前进/);
  page.click('choose',1);page.click('end');
  assert.match(page.nodes.game.innerHTML,/限本回合/);
  page=localPage(storage);page.click('resume');
  assert.match(page.nodes.game.innerHTML,/落水水手/);
  const s=E.restore(JSON.parse(storage.get('convoy.save')));
  const click=(key,i=0)=>{
    page.click(key,i);
    assert.doesNotMatch(page.nodes.game.innerHTML,/undefined|NaN/);
    must(s,key,i);
  };
  sailByPlan(s,click);
  assert.equal(s.phase,'won');
  assert.equal(page.presence.at(-1),false);
  assert.equal(JSON.parse(storage.get('convoy.atlas')).wins[1],1);
  page.click('atlas');assert.match(page.nodes.sheet.innerHTML,/发现 1\/30/);page.click('close');
  page.click('retry');
  assert.deepEqual(E.restore(JSON.parse(storage.get('convoy.save'))),E.create('short',1,2));
});

test('convoy | 第二版存档完整跑完一轮周游和六季共 42 航段，航季不重复、续航可回放',()=>{
  const {s,save}=exampleTour(1,11,true,2), seasons=new Set();
  const a=(key,i=0)=>{
    must(s,key,i);save.moves.push([key,i]);
  };
  const initial=E.nextSeason(s);
  for(let lap=0;lap<E.seasons.length;lap++) {
    const expected=E.nextSeason(s);
    a('continue');assert.equal(s.season,expected);
    assert.ok(!seasons.has(s.season));
    seasons.add(s.season);
    while(s.phase==='reward') {
      a('reward',s.deck.length<14?0:3);
      const g=s.port;
      for(let i=0;i<6;i++) if(i!==g) while(s.hold[i])a('sell',i);
      if(!s.fuel)a('fuel');
      if(s.hold[g]<2)a('supply');
      while(s.hull<E.maxHull(s)&&s.gold>=8)a('repair');
      for(const i of [1,2]) if(s.gold>=E.upgradeCost(s,i)&&s.mods[i]<2)a('upgrade',i);
      const item=s.routes[s.to].wanted;
      if(s.gold>=E.quote(s,item).buy)a('buy',item);
      while(E.total(s)<5&&s.gold>=E.quote(s,g).buy)a('buy',g);
      assert.equal(new Set(s.recent).size,s.recent.length);
      if(expected===4) assert.ok(s.routes.filter(Boolean).every(r=>r.hunter!=null));
      a('depart');a('choose');
      if(expected===3) assert.equal(s.fight.steam,4+s.mods[2]);
      if(expected===4) assert.equal(s.fight.hand.length,5);
      sailByPlan(s,a);
    }
    assert.equal(s.phase,'won',E.seasons[expected].name);
    assert.equal(s.legs,12+lap*6);
    assert.equal(s.rep>=12,true);
  }
  assert.equal(E.nextSeason(s),initial);
  assert.deepEqual(E.restore(JSON.parse(JSON.stringify(save))),s);
});
test('convoy | 航季改变耗汽、连携、护盾及备货的收益',()=>{
  const s=fightAs(0,'calf',0,t=>{t.season=0;});
  assert.equal(E.distance(s,'boost'),11);
  s.fight.hand=['boost','boost'];must(s,'play');
  assert.equal(E.distance(s,'boost'),7);
  assert.equal(E.distance(s,'relay'),0);
  const t=fightAs(1,'calf',0,x=>{x.season=1;x.hold=[2,1,1,0,0,0];});
  assert.equal(t.fight.block,3);
  assert.equal(t.fight.hand.length,5);assert.equal(t.fight.miles,17);
  const u=fightAs(1,'calf',0,x=>{x.season=2;});
  assert.equal(E.distance(u,'drive'),5);
  u.fight.played=3;assert.equal(E.distance(u,'drive'),1);
  const v=fightAs(1,'calf',0,x=>{x.season=5;});
  const w=fightAs(1);
  assert.equal(E.danger(v),E.danger(w)+1);
  v.fight.hand=['plate','plate'];
  assert.equal(E.distance(v,'plate'),3);
  must(v,'play');assert.equal(E.distance(v,'plate'),0);
});

test('convoy | 跨流派制牌每港限一次，费用、同名数量、基础牌和牌组上限均受约束',()=>{
  const s=E.create('tour',1);must(s,'ship',3);
  const plan=E.recipe(s,'jet');
  assert.equal(plan.price,28);
  assert.equal(E.recipe(s,'plate').index,-1);
  assert.equal(E.act(s,'craft',999),false);
  must(s,'craft',plan.index);
  assert.equal(s.gold,4);assert.equal(s.deck.at(-1),'jet');
  s.gold=99;
  assert.equal(E.act(s,'craft',plan.index),false);
  must(s,'depart');must(s,'choose');
  s.fight.left=1;must(s,'end');must(s,'reward',4);
  assert.equal(E.recipe(s,'jet').price,36);
  must(s,'craft',plan.index);
  assert.equal(E.recipe(s,'jet').disabled,'已有两张');
  s.made=false;s.crafts=8;
  assert.equal(E.recipe(s,'relay').price,68);
  s.gold=67;
  assert.equal(E.act(s,'craft',E.recipe(s,'coil').index),false);
  s.gold=80;
  s.deck.push(...Array(24-s.deck.length).fill('drive'));
  assert.equal(E.act(s,'craft',E.recipe(s,'coil').index),false);
});
test('convoy | 空存档查看图册，制牌后可立即指定首发并恢复存档',()=>{
  const {click,nodes,storage}=localPage();
  click('atlas');click('library');
  for(let i=0;i<4;i++){
    click('school',i);
    assert.ok(nodes.sheet.innerHTML.includes(E.cards[E.ships[i].signature][0]));
    assert.ok(!nodes.sheet.innerHTML.includes('data-act="craft"'));
  }
  click('close');assert.match(nodes.sheet.innerHTML,/航海图鉴/);
  click('close');click('start',1);click('ship',0);click('tab',1);
  click('library');click('school',1);
  const s=E.restore(JSON.parse(storage.get('convoy.save')));
  click('craft',E.recipe(s,'jet').index);click('lead',9);click('close');
  click('depart');click('choose');
  const saved=E.restore(JSON.parse(storage.get('convoy.save')));
  assert.equal(saved.fight.hand[0],'jet');assert.equal(saved.gold,4);
  assert.equal(saved.ship,0);assert.equal(saved.deck.length,10);
});

test('convoy | 从暂停打开规则或取消重开，都应回到暂停，聊天输入不能解除暂停',()=>{
  const {nodes,events,click,presence,doc}=localPage();
  click('start',0);click('pause');
  for(const action of ['rules','restart']) {
    click(action);click('close');
    assert.ok(nodes.sheet.open);
    assert.match(nodes.sheet.innerHTML,/航行暂停/);
    assert.equal(presence.at(-1),false);
  }
  click('close');assert.equal(presence.at(-1),true);
  events['arcade-pause']();
  events.keydown({key:'Escape',composedPath:()=>[{matches:()=>true}]});
  assert.equal(presence.at(-1),false);
  events.keydown({key:'Escape',composedPath:()=>[doc.body]});
  assert.equal(presence.at(-1),true);
});

test('convoy | 插画、船型和所有牌的图标均可本地生成，资源没有外部引用',()=>{
  const scope=vm.createContext({Convoy:E});
  scope.window=scope;
  vm.runInContext(fs.readFileSync(path.join(dir,'art.js'),'utf8'),scope);
  const A=scope.ConvoyArt;
  const panels=Object.values(E.stories).map((e,i)=>A.scene(e.art,i%3,e.kind==='echo'));
  const icons=[...Object.values(E.cards),...Object.values(E.finds)].map(c=>A.icon(c[5]));
  const art=[...icons,...panels,...E.ships.map((_,i)=>A.vessel(i)),...E.ports.map((_,i)=>A.island(i))];
  for(const svg of art){
    assert.match(svg,/^<svg /);
    assert.doesNotMatch(svg,/undefined|NaN|<script|<image|href="https?:/);
    assert.match(svg,/<(path|circle)\b/);
  }
});

function offshoreFight(tide=0,level=6,team=0,ship=3,season) {
  return fightAs(ship,'calf',0,s=>{
    s.mode='free';s.legs=6*level;s.freeStart=6;s.tours=level;
    s.mods=[2,2,0];s.hull=E.maxHull(s);s.fuel=6;
    s.season=season;
    Object.assign(s.routes[s.to],{currents:[tide,(tide+1)%8],team});
  });
}

test('convoy | 四船新版特性各有条件，付汽点火、三连异名、借盾上限、货种与货量独立',()=>{
  const hot=fightAs(0), cheap=fightAs(0);
  hot.fight.hand=cheap.fight.hand.slice();
  assert.equal(E.preview(hot,'coil').block,5);
  assert.equal(E.preview(hot,'stoke').block,1);
  hot.fight.hand=['coil','stoke'];must(hot,'play');
  assert.equal(E.preview(hot,'stoke').block,0);
  cheap.fight.hand=['stoke','coil'];must(cheap,'play');
  assert.equal(E.preview(cheap,'coil').block,3);
  const armor=fightAs(1), f=armor.fight;
  f.steam=6;f.hand=['fix','jet','plate','jet','jet'];
  must(armor,'play');
  assert.equal(f.block,3);
  assert.equal(E.preview(armor,'jet').borrowed,3);
  must(armor,'play');must(armor,'play');
  assert.equal(f.block,7);
  assert.equal(E.preview(armor,'jet').borrowed,3);
  must(armor,'play');
  assert.equal(f.borrowed,6);
  assert.equal(E.preview(armor,'jet').move,2);
  assert.equal(f.block,7);
  must(armor,'end');assert.equal(f.borrowed,0);
  const fly=fightAs(2);
  fly.fight.hand=['drive','drive','wake'];
  must(fly,'play');must(fly,'play');
  assert.equal(E.preview(fly,'wake').drawCount,0);
  assert.equal(E.preview(fly,'wake').move,6);
  assert.equal(E.preview(fly,'wake').block,0);
  const trade=fightAs(3,'calf',0,s=>{s.mods[0]=2;s.hold=[7,0,0,0,0,0];});
  assert.equal(trade.fight.block,2);
  assert.equal(E.preview(trade,'ballast').block,6);
  assert.equal(E.preview(trade,'barter').drawCount,1);
  trade.hold=[1,1,1,1,1,1];
  const barter=E.preview(trade,'barter');
  assert.equal(barter.drawCount,2);assert.equal(barter.steam,0);assert.equal(barter.gold,-6);
  assert.equal(E.preview(trade,'manifest').move,6);
  trade.gold=5;assert.equal(E.preview(trade,'barter').reason,'金币不足');
});

test('convoy | 接力终结牌相互取舍，第三张零费常规牌加收一汽，奇遇和满层追击例外',()=>{
  for(const id of ['tailwind','wake','rudder']) {
    // A full combo reaches port on the first, short route. Choose a longer
    // leg so that all three finishers actually exercise the next turn.
    const s=fightAs(3,'calf',0,state=>{
      must(state,'select',3);
      state.routes[state.to].story='calf';
    }), f=s.fight;
    f.hand=['chart','flare','drive',id,'stoke','jelly'];
    assert.equal(E.preview(s,'chart').drawCount,1);
    for(let i=0;i<3;i++) must(s,'play');
    assert.equal(f.link,3);
    assert.equal(f.freePlays,2);
    assert.equal(E.preview(s,'tailwind').cost,0);
    assert.equal(E.preview(s,'wake').move,8);
    assert.equal(E.preview(s,'rudder').block,8);
    assert.equal(E.preview(s,'relay').drawCount,2);
    assert.equal(E.preview(s,'stoke').cost,1);
    assert.equal(E.preview(s,'jelly').cost,0);
    must(s,'play');
    assert.equal(f.link,0);
    assert.equal(f.freePlays,2);
    assert.equal(E.preview(s,'tailwind').cost,2);
    assert.equal(E.preview(s,'wake').move,2);
    assert.equal(E.preview(s,'rudder').block,2);
    assert.equal(E.preview(s,'relay').drawCount,1);
    f.steam=0;
    const previous=structuredClone(s);
    assert.equal(E.act(s,'play'),false);assert.deepEqual(s,previous);
    must(s,'play',1);assert.equal(f.freePlays,2);assert.equal(f.link,1);
    assert.ok(f.left>1);
    must(s,'end');assert.equal(s.phase,'battle');assert.equal(f.turn,2);
    assert.equal(f.freePlays,0);assert.equal(f.link,0);
  }
});

test('convoy | 短航线接力可以直接到港，不额外开始一回合',()=>{
  for(const id of ['tailwind','wake']){
    const s=fightAs(3),f=s.fight;
    f.hand=['chart','flare','drive',id,'stoke','jelly'];
    for(let i=0;i<4;i++)must(s,'play');
    must(s,'play',1);
    assert.ok(f.left<=1);
    must(s,'end');
    assert.equal(s.phase,'reward');
    assert.equal(f.turn,1);
  }
});

test('convoy | 双海图双转舵双涡轮无法反复借盾，旧版规则原样回放',()=>{
  const repeated=['chart','chart','rudder','rudder','jet','jet'];
  for(const version of [2,3]) {
    const s=E.create('tour',11,version);
    must(s,'ship',1);s.deck=repeated.slice();s.mods[2]=2;
    must(s,'select',3);must(s,'depart');must(s,'choose');
    for(const id of repeated) must(s,'play',s.fight.hand.indexOf(id));
    assert.equal(s.fight.moved,version===2?40:14);
    assert.equal(s.fight.block,version===2?16:10);
    assert.equal(E.cardData('wake',s)[3],version===2?2:0);
    assert.equal(E.preview(s,'chart').cost,version===2?0:1);
    assert.equal(s.fight.hand.length,0);
  }
});

test('convoy | 八种潮汐逐项破潮，暂扣推进全额返还且不重复，悬赏按实际推进计算',()=>{
  const examples=[['plate'],['drive'],['boost'],['chart','drive'],['drive','flare'],
    ['drive','plate','stoke'],['boost','drive'],['flare']];
  assert.equal(examples.length,E.currents.length);
  for(const [index,hand] of examples.entries()) {
    const s=offshoreFight(index), f=s.fight, sea=E.offshore(s);
    assert.equal(E.current(s),E.currents[index]);
    assert.equal(E.current(s,1),E.currents[(index+1)%8]);
    f.hand=hand.slice();
    let raw=0;
    for(const [j,id] of hand.entries()) {
      const snap=structuredClone(s);
      const p=E.preview(s,id);
      assert.equal(E.distance(s,id),p.travel);
      assert.deepEqual(s,snap);
      assert.equal(p.passes,j===hand.length-1,E.current(s).name);
      assert.equal(p.reason,'');raw+=p.move;
      must(s,'play');
      assert.equal(f.block-snap.fight.block,p.block);
      assert.equal(f.left,snap.fight.left-p.travel);
      assert.equal(f.moved,raw);
      assert.equal(f.burst,p.passes?raw:Math.max(0,raw-sea.drag));
    }
    assert.equal(f.miles-f.left,raw);
    assert.equal(f.tides,1);
    assert.ok(f.block>=sea.cover);
    assert.ok(f.passed);
    assert.equal(E.tideMissed(s),false);
    assert.equal(E.preview(s,'plate').block,4);
    assert.equal(E.preview(s,'drive').travel,3);
    assert.equal(E.preview(s,hand.at(-1)).passes,false);
  }
  const same=offshoreFight(4);same.fight.hand=['drive','drive','jelly','flare'];
  must(same,'play');
  assert.equal(E.preview(same,'drive').passes,false);
  assert.equal(E.preview(same,'jelly').passes,false);
  assert.equal(E.preview(same,'flare').passes,true);
  const delayed=offshoreFight(5), f=delayed.fight;
  f.hunter=0;f.hand=['boost','drive','anchor'];
  must(delayed,'play');must(delayed,'play');
  assert.equal(f.moved,10);
  assert.equal(E.bounty(delayed).caught,false);
  assert.equal(E.preview(delayed,'anchor').travel,6);
  must(delayed,'play');
  assert.equal(f.burst,10);assert.equal(E.bounty(delayed).caught,true);
});

test('convoy | 错过开局潮汐不返还，下一回合重新判断，过热只看首张和上回合同名',()=>{
  const s=offshoreFight(0), f=s.fight;
  f.hand=['drive','plate'];f.hazard=1;
  must(s,'play');assert.ok(E.tideMissed(s));
  assert.equal(f.left,f.miles);
  assert.equal(E.preview(s,'plate').passes,false);
  must(s,'play');must(s,'end');
  assert.equal(f.left,f.miles-1);
  assert.equal(f.passed,false);assert.equal(E.tideMissed(s),false);
  assert.deepEqual(f.spent,['drive','plate']);
  assert.equal(E.preview(s,'drive').cost,2);
  assert.equal(E.preview(s,'drive').heated,true);
  assert.equal(E.preview(s,'drive').passes,true);
  f.hand=['flare','drive'];must(s,'play');
  assert.equal(E.preview(s,'drive').cost,1);
  assert.equal(E.preview(s,'drive').heated,false);
  assert.equal(E.tideMissed(s),true);
  const early=offshoreFight(3,3);
  early.fight.hand=['boost','stoke'];
  must(early,'play');assert.ok(E.tideMissed(early));
  must(early,'end');
  assert.equal(E.preview(early,'boost').cost,2);
  assert.equal(E.preview(early,'boost').heated,false);
  const seasonal=offshoreFight(1,5,0,3,5);
  seasonal.fight.hand=['drive','plate'];
  must(seasonal,'play');assert.ok(seasonal.fight.passed);
  assert.equal(E.preview(seasonal,'plate').move,3);
});
