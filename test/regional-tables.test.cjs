'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {act,frame,view,settings,OnlineRooms}=require('../release/online-room.cjs');
const games=require('../release/online-games.cjs');
const tiles=require('../release/online-tiles.cjs');
const poker=require('../release/online-cards.cjs');
const regional=require('../release/public/regional-tiles.js');
const seats=[0,1,2,3];
const game=(spec,opts,n)=>{const g={driver:spec.create(opts,n,2),step:0};frame(g);return g};
const face=t=>'牌'+t;

test('联机棋牌主菜单左右至少留 16px，仅标记这类房间的登录页，不影响单机和小岛',()=>{
  const read=file=>require('node:fs').readFileSync(require.resolve('../release/'+file),'utf8');
  const server=read('server.cjs'),css=read('public/online.css'),html=read('public/online.html');
  assert.match(html,/<body>/);
  assert.doesNotMatch(html,/data-table-entry/);
  // Run just the room template pass, without opening a socket or a real database.
  const catalog=require('../release/cabinets.cjs'),assets=new Map(),addAsset=(name,buf)=>assets.set(name,{buf});
  addAsset('/online.html',Buffer.from(html));
  for(const id of Object.keys(games))addAsset('/'+id+'/index.html',Buffer.from('<head></head><body></body>'));
  const start=server.indexOf('const roomPage='),end=server.indexOf('\n}',server.indexOf("addAsset(url+'online.html'"));
  require('node:vm').runInNewContext(server.slice(start,end+2),{assets,addAsset,Buffer,catalog,onlineGames:games});
  const targets=new Set(catalog.filter(g=>g.category==='table').map(g=>g.id));
  for(const id of Object.keys(games)){
    const path='/'+id+'/';
    const page=assets.get(path+'online.html').buf.toString();
    assert.equal(page.includes('<body data-table-entry>'),targets.has(id),id);
    assert.doesNotMatch(assets.get(path+'index.html').buf.toString(),/data-table-entry/,id);
  }
  assert.match(css,/@media\(max-width:760px\)\s*\{\s*body\[data-table-entry\] #entry\.roomPanel\.login\{max-width:calc\(100vw - 32px\)\}/);
  assert.doesNotMatch(read('public/island/index.html'),/data-table-entry|\/online\.css/);
  assert.ok(targets.has('chudi')&&games.chudi);
});

test('地区麻将按桌规展示花牌、单张杠、锁手与多张公开弃牌',()=>{
  const e=require('../release/public/shangma/engine.js');
  const s=e.create('knock');
  s.p[0].f=[31,34,40];
  s.p[1].ready=true;
  const pub=regional.project('shangma',s,e,face,0);
  assert.deepEqual(pub.rows[0].flowers,['牌31','牌34','牌40']);
  assert.equal(pub.turn,e.actor(s));
  assert.equal(pub.rows[1].ready,true);
  const w=require('../release/public/wuhan/rules.js'),wh=w.start(0);
  wh.players[1].bonus=[{t:31,kind:'红中杠'}];
  const row=regional.project('wuhan',wh,w,face,0).rows[1];
  assert.deepEqual(row.flowers,[]);
  assert.deepEqual(row.sets[0].list,['牌31']);
  const c=require('../release/public/changma/rules.js'),cs=c.start('double');
  cs.locked[2]=true;cs.lastOut[2]=[3,0,1];cs.pond[2]=[4,3,0,1];
  const locked=regional.project('changma',cs,c,face,0).rows[2];
  assert.match(locked.info,/锁/);
  assert.deepEqual(locked.last,['牌3','牌0','牌1']);
  assert.deepEqual(locked.river,['牌4','牌3','牌0','牌1']);
});

test('按观察座位遮挡暗杠和扣牌，交接中也不显示原座位的私有信息',()=>{
  const e=require('../release/public/jinma/rules.js'),s=e.start('four');
  const p=s.ps[2];
  p.meld=[{k:'dark',t:33,from:2}];
  p.river=[5,19,7];p.cover=1;p.lastOut=[7];p.ready=true;
  for(const viewer of [-1,0,1,2,3]){
    const row=regional.project('jinma',s,e,face,viewer).rows[2];
    assert.deepEqual(row.river,['牌5',viewer===2?'牌19':'背','牌7']);
    assert.deepEqual(row.last,['牌7']);
    assert.deepEqual(row.sets[0].list,Array(4).fill(viewer===2?'牌33':'背'));
    assert.equal(row.exposed,undefined);
    assert.equal(row.count,p.hand.length+p.lock.length);
  }
  const d=require('../release/public/dongma/rules.js'),ds=d.deal('snow');
  ds.ps[2].ready=1;ds.ps[3].ready=2;
  for(const viewer of [-1,0,1,2,3]){
    const pub=regional.project('dongma',ds,d,face,viewer);
    assert.deepEqual(pub.specials,viewer>=2?ds.treasure.slice(0,2).map(face):[]);
  }
});

// Each seed produces a chow and a competing pong on the first discard.
// Keep the deal, legal options, seat priority and resolution in the real engines.
const competingClaims=[
  ['dongma','snow','deal',e=>e.deal('snow',1,82,1,2)],
  ['hangma',0,'deal',e=>e.deal(0,1,215)],
  ['hkmah','old','deal',e=>e.deal({rule:'old',seed:20})],
  ['beima',0,'start',e=>e.start(0,1,173)],
  ['ximah',1,'start',e=>e.start(1,1,{},29)],
  ['hainan','hai','create',e=>e.create('hai',1,32)],
  ['guangxi','lz','start',e=>e.start('lz',1,2,claimRandom(183))],
  ['yunma','spring','fresh',e=>e.fresh('spring',1,false,e.shuffled(claimRandom(61)))],
  ['changma','double','start',e=>e.start('double',1,1,30)],
  ['guangma',1,'start',e=>e.start(1,1,200)],
  ['mcr','mil','start',e=>e.start(1,'mil',20)]
];
function claimRandom(n){
  return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
}
for(const [id,mode,key,deal] of competingClaims)test(id+' 同一张牌的应答先保密，裁定后只报生效的吃碰和席位',t=>{
  const file=['dongma','changma'].includes(id)?'rules':'engine';
  const e=require('../release/public/'+id+'/'+file+'.js');
  const start=e[key];
  t.mock.method(e,key,()=>deal({...e,[key]:start}));
  for(const pass of [0,1,2,3]){
    const g=game(tiles[id],{mode},4);
    const choose=index=>act(g,g.turn,{op:'act',index});
    if(id==='ximah')for(const i of seats)choose(0);
    choose(g.frame.actions.findIndex(a=>a.kind==='discard'));
    const discard=g.frame.table,chosen=[];
    for(const bit of [1,2]){
      for(const i of seats){
        const waiting=view(g,i);
        assert.equal(waiting.table,discard);
        assert.ok(waiting.benches.every(p=>!p.sets.length));
        if(i!==g.turn)assert.deepEqual(waiting.actions,[]);
      }
      const options=g.frame.actions;
      const pick=options.find(a=>pass&bit?a.label==='过':/^(吃|碰)/.test(a.label));
      assert.ok(pick);
      if(pick.label!=='过')chosen.push({seat:g.turn,label:pick.label});
      choose(options.indexOf(pick));
    }
    const actual=chosen.find(a=>a.label.startsWith('碰'))||chosen[0];
    for(const i of seats){
      const after=view(g,i);
      if(!actual){assert.equal(after.table,discard);continue}
      assert.equal(after.turn,actual.seat);
      assert.equal(after.table,(actual.seat+1)+' 号位 · '+actual.label);
      assert.equal(after.benches[actual.seat].count,11);
      assert.equal(after.benches[actual.seat].sets[0].list.length,3);
      assert.equal(after.benches.flatMap(p=>p.sets).length,1);
      assert.equal(after.drawn,undefined);
    }
  }
});

test('安徽四桌联机暗杠只报动作和牌背，合法按钮与真实牌面仅本人可见',t=>{
  const e=require('../release/public/hefei/engine.js'),start=e.start;
  const seeds={hf:97,que:97,bb:238,wh:85};
  t.mock.method(e,'start',mode=>start(mode,1,seeds[mode]));
  for(const mode of Object.keys(seeds)){
    const g=game(tiles.hefei,{mode},4),me=g.turn;
    const hand=view(g,me),index=hand.actions.findIndex(a=>a.label.startsWith('暗杠 '));
    assert.ok(index>=0);
    const tile=hand.actions[index].label.slice(3);
    for(const i of seats)if(i!==me)assert.deepEqual(view(g,i).actions,[]);
    act(g,me,{op:'act',index});
    for(const i of seats){
      const v=view(g,i);
      assert.equal(v.table,(me+1)+' 号位 · 暗杠');
      assert.equal(v.sets[me][0],i===me?'暗杠 '+tile:'暗杠');
      assert.deepEqual(v.benches[me].sets[0].list,Array(4).fill(i===me?tile:'背'));
      if(i!==me){
        assert.deepEqual(v.actions,[]);
        assert.equal(v.hint,undefined);
        assert.equal(v.openMelds,undefined);
        assert.equal(v.showdown,undefined);
        assert.equal(v.settlement,undefined);
      }
    }
  }
});

test('明楼公开锁手，青岛扣听和普通未听牌始终遮挡',()=>{
  const e=require('../release/public/qilu/engine.js');
  for(const mode of ['ji','yan','qing']){
    const s=e.game(mode,1,135);
    s.p[1].locked=true;
    const {rows}=regional.project('qilu',s,e,face,0);
    assert.equal(rows[2].exposed,undefined);
    assert.equal(rows[1].ready,true);
    assert.deepEqual(rows[1].exposed,mode==='qing'?undefined:e.sorted(s.p[1].hand).map(face));
  }
});

test('云南飞牌和杠补、江西正副精均显示，未翻出的底牌保密',()=>{
  const e=require('../release/public/yunma/engine.js');
  for(const mode of ['bird','spring','snow','mix']){
    const s=e.fresh(mode);
    const pub=regional.project('yunma',s,e,face,0);
    const wild=e.tables[mode].wild;
    assert.deepEqual(pub.wilds,wild<0?[]:[face(wild)]);
    assert.deepEqual(pub.specials,pub.wilds.concat(s.tail.map(face)));
  }
  const j=require('../release/public/ganma/engine.js'),s=j.deal(20,'gz');
  const {specials}=regional.project('ganma',s,j,face,0);
  assert.deepEqual(specials,[s.j,j.next(s.j)].map(face));
});

test('保留局分、牌墙留底和换位后国标计分',()=>{
  const e=require('../release/public/ximah/engine.js'),s=e.start(3);
  s.delta=[1,-1,2,-2];s.total=[10,-10,0,0];
  const pub=regional.project('ximah',s,e,face,0);
  assert.deepEqual(pub.rows.map(r=>r.score),[11,-11,2,-2]);
  assert.equal(pub.left,e.left(s));
  const m=require('../release/public/mcr/engine.js');
  const next=m.start(16,'dry',11,Array(4).fill([1,-1,0,0]));
  const rows=regional.project('mcr',next,m,face,0).rows;
  assert.deepEqual(rows.map(r=>r.score),next.players.map(p=>m.totals(next)[p.id]));
});

test('立四同名手牌按所在区域匹配，扣听后不公开牌面',t=>{
  const e=require('../release/public/jinma/rules.js'),s=e.start('four');
  const p=s.ps[s.turn];
  p.hand=[0,1,2,3,4,5,6,7,8,8];p.lock=[8,9,10,11];s.drawn=8;
  t.mock.method(e,'start',()=>s);
  const g=game(tiles.jinma,{mode:'four'},4),me=g.turn;
  const own=view(g,me),ready=own.actions.findIndex(a=>a.label.includes('听')&&a.cards?.length);
  assert.ok(ready>=0);
  assert.equal(own.lockStart,10);
  assert.deepEqual(own.actions[ready].cards,[10]);
  assert.ok(own.actions.filter(a=>a.label.startsWith('打出')).every(a=>a.cards[0]<10));
  act(g,me,{op:'act',index:ready});
  const other=view(g,(me+1)%4);
  assert.equal(other.rivers[me].at(-1),'背');
  assert.deepEqual(other.discards[me],['背']);
  assert.doesNotMatch(other.table,/九万/);
});

test('福建五十一四种桌规首弃牌后各席可见桌牌，牌库与暗弃牌不下发',()=>{
  for(const [mode] of games.fiftyone.options.mode[1]){
    const g=game(games.fiftyone,{mode},3);
    const initial=view(g,g.turn),pick=initial.actions[0];
    assert.deepEqual(initial.center,[{label:'桌牌',cards:[]}]);
    const card=initial.hand[pick.cards[0]];
    act(g,g.turn,{op:'act',index:0});
    for(const i of [0,1,2]){
      const v=view(g,i);
      assert.deepEqual(v.center,[{label:'桌牌',cards:[card]}]);
      assert.equal(v.stock,undefined);
      assert.equal(v.out,undefined);
    }
  }
});

test('挖坑竞叫未完成时只可见扣牌，坑主确定后四张牌公开',()=>{
  const spec=games.wakeng,g=game(spec,settings(spec),3);
  const bid=n=>{
    const index=g.frame.actions.findIndex(a=>a.label===n+' 分');
    assert.ok(index>=0);
    act(g,g.turn,{op:'act',index});
  };
  bid(1);
  const hidden=view(g,0).center.find(c=>c.label==='坑牌');
  assert.deepEqual(hidden.cards,Array(4).fill('背'));
  bid(3);
  const open=view(g,1).center.find(c=>c.label==='坑牌');
  assert.equal(open.cards.length,4);
  assert.ok(open.cards.every(c=>c!=='背'));
  assert.deepEqual(view(g,2).center,view(g,1).center);
});

test('红心大战传牌提示对应三张，尚未传完时看不到他人所选牌',()=>{
  const g=game(games.hearts,{},4),own=view(g,0);
  assert.match(own.prompt,/3 张/);
  assert.deepEqual(own.center,[{label:'本墩',cards:[]}]);
  assert.equal(view(g,1).prompt,undefined);
  act(g,0,{op:'select',cards:[0,1,2]});
  const next=view(g,1);
  assert.match(next.prompt,/3 张/);
  assert.ok(!next.hand.some(c=>own.hand.slice(0,3).includes(c)));
  assert.ok(!next.front.some(Boolean));
  assert.deepEqual(next.center,own.center);
});

test('东北麻将结算以引擎本副累计为准，原有开局分不重复叠加',()=>{
  const e=require('../release/public/dongma/rules.js');
  for(const id of Object.keys(e.rules)){
    const initial=[10,-10,0,0],s=e.deal(id,8,112,2,1,initial);
    assert.deepEqual(regional.scores('dongma',s,e),initial);
    for(let i=0;i<300&&!s.result;i++)e.advance(s);
    assert.ok(s.result);
    assert.deepEqual(s.score,initial);
    assert.deepEqual(regional.scores('dongma',s,e),initial.map((v,i)=>v+s.result.delta[i]));
  }
});

test('炒地皮首副未亮不标庄，亮反主即时更新，照底、换庄和续副沿用真实庄家',t=>{
  const e=require('../release/public/chao/engine.js'),start=e.create;
  const target=[[0],[13,67],[52,106],[53,107]],rest=Array.from({length:108},(_,i)=>i).filter(i=>!target.flat().includes(i));
  const deck=target.flatMap(h=>h.concat(rest.splice(0,25-h.length))).concat(rest);
  let opts={},s;
  t.mock.method(e,'create',config=>s=start({...config,...opts,deck}));
  const setup=()=>game(games.chao,{mode:'garden'},4);
  const check=(g,seat)=>{
    const v=view(g,0);
    assert.equal(v.benches.findIndex(b=>b.dealer),seat);
    if(seat<0)assert.doesNotMatch(v.status,/号位庄/);
    else assert.ok(v.status.includes((seat+1)+' 号位庄'));
  };
  const choice=(g,index=0)=>act(g,g.turn,{op:'act',index});
  const pass=setup();
  for(let i=0;i<4;i++){check(pass,-1);choice(pass)}
  assert.ok(s.lit);
  check(pass,0);
  for(const swap of [false,true]){
    opts={swap};
    const g=setup();
    check(g,-1);
    choice(g,1);check(g,0);
    choice(g,1);check(g,1);
    for(let i=0;i<3;i++)choice(g);
    assert.equal(s.phase,'bury');
    choice(g,g.frame.hint);
    assert.equal(s.phase,'fry');
    choice(g,1);check(g,swap?2:1);
  }
  opts={round:2,dealer:2};
  check(setup(),2);
});

test('炒地皮按对家显示队伍级数，闲家抓分单列，结算沿用原引擎级数',t=>{
  const e=require('../release/public/chao/engine.js'),start=e.create;
  let s;
  t.mock.method(e,'create',opts=>s=start({...opts,levels:[11,14],deck:e.shuffle(()=>0.37)}));
  for(const mode of ['river','garden']){
    const g=game(games.chao,{mode},4);
    for(let step=0;step<180;step++){
      const levels=s.result?.levels||s.levels;
      for(const i of seats){
        const v=view(g,i);
        assert.deepEqual(v.scores,[levels[0],levels[1],levels[0],levels[1]]);
        assert.ok(v.benches.every(b=>b.scoreUnit==='级'));
        if(s.phase==='play')assert.ok(v.status.endsWith('闲家 '+s.score+' 分'));
        if(s.result)assert.ok(v.status.endsWith('闲家 '+s.result.total+' 分'));
      }
      if(g.phase==='end')break;
      g.frame.auto();g.step++;frame(g);
    }
    assert.equal(g.phase,'end');
    assert.deepEqual(s.levels,[11,14]);
  }
  const ordinary=game(games.sandayi,{mode:'anshan'},4);
  assert.ok(view(ordinary,0).benches.every(b=>b.scoreUnit!=='级'));
});

test('升级首副亮主时不提前定庄或标无主，叫定、王对无主和无人亮翻底跟随引擎',t=>{
  const e=require('../release/public/tractor/engine.js'),deal=e.deal;
  let s,seed;
  t.mock.method(e,'deal',table=>s=deal(table,false,seed));
  for(const [mode,dealSeed,bid] of [['0',1,'♠2'],['2',3,'大王 ×2 无主'],['5',14,'小王 ×3 无主'],['1',2,null]]){
    seed=dealSeed;
    const g=game(games.tractor,{mode},4);
    const choose=label=>act(g,g.turn,{op:'act',index:g.frame.actions.findIndex(a=>a.label===label)});
    for(const i of seats){
      const v=view(g,i);
      assert.match(v.status,/亮主.*待定/);
      assert.doesNotMatch(v.status,/号位庄|无主/);
      assert.ok(v.benches.every(b=>!b.dealer&&b.scoreUnit==='级'));
      assert.deepEqual(v.scores,[2,2,2,2]);
    }
    choose('不亮');
    if(bid){
      choose('亮 '+bid);
      assert.ok(view(g,0).benches.every(b=>!b.dealer));
      assert.ok(g.frame.status.includes(s.trump===4?'无主':'主 '+e.suits[s.trump]));
      assert.doesNotMatch(g.frame.status,/主 无主|待定|号位庄/);
    }
    for(let i=0;i<3;i++)choose('不亮');
    assert.equal(s.phase,'bury');
    assert.equal(s.dealer,bid?1:0);
    assert.ok(g.frame.status.includes((s.dealer+1)+' 号位庄'));
    assert.ok(g.frame.status.includes(s.trump===4?'无主':'主 '+e.suits[s.trump]));
    assert.equal(view(g,0).benches.findIndex(b=>b.dealer),s.dealer);
    for(let i=0;i<190&&g.phase==='play';i++){
      if(s.phase==='play')assert.ok(g.frame.status.endsWith('闲家 '+s.captured+' 分'));
      g.frame.auto();g.step++;frame(g);
    }
    assert.equal(g.phase,'end');
    assert.deepEqual(view(g,0).scores,seats.map(i=>s.result.levels[i%2]));
  }
});

test('三打一未叫定不亮底，高叫后仅庄家可见原底，低叫完成才全桌公开',()=>{
  for(const bid of [60,70]){
    const spec=games.sandayi,g=game(spec,{mode:'anshan'},4);
    const owner=g.turn;
    const inspect=i=>view(g,i).center?.find(c=>/底/.test(c.label))?.cards||[];
    const call=n=>act(g,g.turn,{op:'act',index:g.frame.actions.findIndex(a=>a.label===(n?'叫 '+n+' 分':'过'))});
    call(bid);
    assert.ok(seats.every(i=>!inspect(i).some(c=>c!=='背')));
    while(g.frame.status.startsWith('叫牌'))call(0);
    for(const i of seats){
      const cards=inspect(i);
      assert.equal(cards.filter(c=>c!=='背').length,bid<=65||i===owner?6:0);
    }
  }
});

test('三打一四桌保留按席可见的六张底牌，本墩不重复座前牌并按引擎区分主副门',t=>{
  const e=require('../release/public/sandayi/engine.js'),start=e.create;
  let s;
  t.mock.method(e,'create',id=>s=start(id,1,1,Array.from({length:54},(_,i)=>i)));
  for(const mode of Object.keys(e.tables)){
    const g=game(games.sandayi,{mode},4);
    const bid=e.tables[mode].max;
    act(g,g.turn,{op:'act',index:g.frame.actions.findIndex(a=>a.label==='叫 '+bid+' 分')});
    assert.equal(s.hands[s.bank].length,18);
    while(s.phase==='bury'||s.phase==='trump')act(g,g.turn,{op:'act',index:g.frame.hint});
    const leads=new Set();
    for(let step=0;step<48;step++){
      for(const i of seats){
        const v=view(g,i);
        assert.equal(v.center.length,1);
        const [row]=v.center;
        assert.equal(row.cards.length,6);
        if(i!==s.bank){
          assert.match(row.label,/暗底.*6 张/);
          assert.deepEqual(row.cards,Array(6).fill('背'));
        }else assert.ok(!row.cards.includes('背'));
        for(const p of s.pile)assert.deepEqual(v.front[p.seat],[(e.suits[e.suit(p.card)]||'')+e.face(p.card)]);
        if(s.pile.length){
          const p=s.pile[0],group=e.group(p.card,s.trump);
          leads.add(group===4?'主':'副');
          assert.ok(row.label.includes((p.seat+1)+' 号位领'+(group===4?'主牌':e.flowers[group])));
        }
      }
      act(g,g.turn,{op:'act',index:g.frame.hint});
    }
    assert.equal(leads.size,2);
    assert.equal(g.phase,'end');
    assert.ok(seats.every(i=>!view(g,i).center[0].cards.includes('背')));
  }
});

test('克里比奇第二家扣牌前不翻牌，之后双方看见相同的明牌、累计点数与出牌次序',()=>{
  const spec=games.cribbage;
  for(const [mode] of spec.options.mode[1]){
    const g=game(spec,{mode},2);
    const drop=()=>act(g,g.turn,{op:'select',cards:[0,1]});
    drop();
    for(const i of [0,1])assert.deepEqual(view(g,i).center,[{label:'各自选两张入底'}]);
    drop();
    const initial=view(g,0).center;
    assert.equal(initial[0].cards.length,1);
    const cut=initial[0].cards[0];
    assert.match(cut,/^[♠♥♣♦](?:[A2-9JQK]|10)$/);
    assert.equal(initial[0].label,'翻牌 '+cut+' · 当前点数 0');
    assert.deepEqual(initial[1],{label:'本段出牌',cards:[]});
    assert.deepEqual(initial,view(g,1).center);
    const order=[];
    let total=0;
    for(let n=0;n<2;n++){
      const a=view(g,g.turn);
      order.push(a.hand[a.actions[0].cards[0]]);
      const rank=order.at(-1).slice(1);
      total+=rank==='A'?1:Number(rank)||10;
      act(g,g.turn,{op:'act',index:0});
      assert.deepEqual(view(g,0).center,view(g,1).center);
      const [up,trail]=view(g,0).center;
      assert.deepEqual(up,{label:'翻牌 '+cut+' · 当前点数 '+total,cards:[cut]});
      assert.deepEqual(trail,{label:'本段出牌',cards:order});
    }
  }
});

test('未显式接入的牌类保留原本的暗牌边界',()=>{
  const {handTable}=require('../release/online-card-utils.cjs');
  const f=handTable([[1],[2]],0,String,'',{center:[{label:'暗垫',cards:['保密']} ]});
  assert.equal(f.view(1).center,undefined);
});

test('惠斯特所有人可见明将和庄位，按桌上实际牌型显示领先与赢墩，打出后仍标记原明将',t=>{
  const e=require('../release/public/whist/engine.js'),start=e.start;
  const face=c=>'♠♥♣♦'[e.suit(c)]+('23456789TJQKA'[e.rank(c)-2].replace('T','10'));
  let s;
  t.mock.method(e,'start',mode=>s=start(mode,1222));
  for(const mode of ['full','short']){
    const g=game(games.whist,{mode},4);
    for(;;){
      const played=s.table.includes(s.face)||s.history.some(t=>t.cards.includes(s.face));
      for(const i of seats){
        const v=view(g,i),[up,lead]=v.center;
        assert.deepEqual(up,{label:played?'明将 · 已出':'明将',cards:[face(s.face)]});
        assert.equal(v.benches[s.dealer].dealer,true);
        assert.equal(v.benches[i].scoreUnit,'墩');
        assert.equal(v.scores[i],s.tricks[i%2]);
        assert.deepEqual(lead.cards,s.table.map(face));
        if(s.table.length)assert.ok(lead.label.endsWith((e.ahead(s)+1)+' 号位 领先'));
        else if(s.history.length)assert.equal(lead.label,(s.history.at(-1).winner+1)+' 号位 赢墩');
      }
      if(g.phase==='end')break;
      act(g,g.turn,{op:'act',index:g.frame.hint});
    }
    assert.equal(s.history.length,13);
  }
});

const mockSocket=()=>({readyState:1,bufferedAmount:0,send(raw){this.last=JSON.parse(raw)}});
function twoSeats(t,id){
  const service=new OnlineRooms(id,games[id]),a=mockSocket(),b=mockSocket();
  t.after(()=>service.close());
  service.message(a,{op:'create',name:'甲'});
  const room=a.cabinet;
  service.message(b,{op:'join',name:'乙',code:room.code});
  assert.throws(()=>service.message(b,{op:'start'}),/房主/);
  service.message(a,{op:'start',rev:room.rev});
  return {service,room,a,b};
}

// Feed real room packets to the online renderer. No network, stored profile or DOM dependency.
function playerList(id,table=false){
  const elements={},node=()=>({children:[],dataset:{},classList:{remove(){}},close(){},toggleAttribute(){},setAttribute(){},
    set textContent(value){this.children=[];this.text=value},get textContent(){return this.text},
    append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items}});
  let ws;
  require('node:vm').runInNewContext(['room-protocol','online'].map(name=>require('node:fs').readFileSync(require.resolve('../release/public/'+name+'.js'),'utf8')).join('\n'),{
    window:{ArcadeTable:table?{network(){}}:undefined,ArcadeRoomEntry:{decorate(){},facePicker(){},take(){},valid(){},nickname(){}},addEventListener(){}},
    document:{createElement:node,querySelector(){},getElementById:k=>elements[k]??=node()},
    WebSocket:class{constructor(){ws=this}},location:{origin:'http://example.test',pathname:'/'+id+'/'},history:{replaceState(){}},URLSearchParams,clearTimeout
  });
  const receive=packet=>ws.onmessage({data:JSON.stringify(packet)});
  const {kind,cooperative,max}=games[id];
  receive({type:'info',kind,cooperative,max});
  const draw=packet=>{
    receive(packet);
    return Array.from(elements.players.children,p=>Array.from(p.children[1].children,v=>v.textContent).join(' '));
  };
  draw.wait=()=>elements.wait.textContent;
  draw.finish=()=>elements.finish&&[elements.finish.textContent,...elements.finish.children.map(el=>el.textContent)].filter(Boolean).join(' · ');
  draw.menu=()=>[elements.back.textContent,elements.menu.hidden];
  draw.scores=()=>Array.from(elements.players.children,p=>p.children[2]?.textContent);
  draw.replaceAction=id=>{elements[id].onclick=()=>{}};
  draw.hideBack=()=>{elements.back.hidden=true};
  return draw;
}

test('争分联机明细区分零分及其他分值，五十K保留四席且每队仅列一笔抓分',t=>{
  for(const id of ['zhengfen','wsk']){
    const {a,room,service}=twoSeats(t,id),draw=playerList(id,true),g=room.game;
    const packet=a.last;
    draw(packet);
    assert.deepEqual(draw.scores(),packet.game.scores.map(n=>id==='wsk'?'抓 '+n+' 分':n+' 分'));
    if(id==='zhengfen'){
      draw({...packet,game:{...packet.game,phase:'end',scores:[0,20,80]}});
      assert.deepEqual(draw.scores(),['0 分','20 分','80 分']);
    }
    while(g.phase==='play'&&g.step<600){g.frame.auto();g.step++;frame(g)}
    assert.equal(g.phase,'end');
    service.advance(room);
    for(const {seat:i} of a.last.users){
      const v=view(g,i),rows=draw({...a.last,me:i,game:v});
      if(id==='zhengfen'){assert.deepEqual(draw.scores(),v.scores.map(n=>n+' 分'));continue}
      const [red,blue]=v.scores;
      assert.deepEqual(v.scores,[red,blue,red,blue]);
      assert.equal(draw.finish(),v.finish+' · 红队抓 '+red+' 分 · 蓝队抓 '+blue+' 分');
      assert.deepEqual(draw.scores(),[undefined,undefined,undefined,undefined]);
      assert.equal(rows.length,4);
      rows.forEach((row,i)=>assert.ok(row.includes(i%2?'蓝队':'红队')));
    }
  }
});

test('联机明细按实际分值、棋子、捕获、筹码和级牌标单位，非本批标识保持原样',t=>{
  const {a}=twoSeats(t,'zhengfen');
  const render=(id,scores,phase='end',opts={})=>{
    const draw=playerList(id,true);
    const rows=draw({...a.last,count:scores.length,opts,game:{...a.last.game,phase,scores,
      details:id==='guandan'?['红队 · 余 0 张 · A 级','蓝队 · 余 1 张 · 9 级']:[],
      benches:scores.map(()=>id==='hearts'?{scoreUnit:'罚分'}:{})}});
    return {scores:draw.scores(),rows,title:draw.finish()};
  };
  for(const id of [...Object.keys(tiles),'pdk','qianfen','redten','fiftyone','shangyou','zhengfen','zhaojia','wakeng',
    'sandayi','gongzhu','daban','dgg','baohuang','shuangkou','doudizhu','cribbage','gin','eights','domino',
    'shisanzhang','sihuse','dazi','zipai','paohuzi','tavli','feiqi','rainbow','yacht']){
    assert.deepEqual(render(id,[0,10,-10]).scores,['0 分','10 分','-10 分'],id);
  }
  for(const [id,live,end] of [
    ['tianjiu','3 栋','3 分'],['hearts','罚分 3','罚分 3'],['douniu','累计 3 分','累计 3 分'],
    ['oware','3 粒','3 粒'],['reversi','3 子','3 子'],['douqi','吃 3 只','吃 3 只'],['pawpark','3 只','3 只'],
    ['holdem','持有 3 筹码','本手 +3 筹码'],['zhajinhua','持有 3','持有 3'],['colorcode',3,3]]){
    assert.equal(render(id,[3,4],'play').scores[0],live,id);
    assert.equal(render(id,[3,4]).scores[0],end,id);
  }
  assert.deepEqual(render('ur',['1/3','3/3']).scores,['1/3 子','3/3 子']);
  const level=render('guandan',[14,9]);
  assert.deepEqual(level.scores,['A 级','9 级']);
  assert.ok(level.rows.every(x=>!x.includes('级')));
  assert.match(render('shangyou',[0,0,0,0,0,0],'end',{mode:'hai'}).title,/舟队得 0 分 · 潮队得 0 分/);
  assert.match(render('gouji',[5,1,5,1,5,1]).title,/红队得 5 分 · 蓝队得 1 分/);
  assert.match(render('gongzhu',[90,-120,90,-120],'end',{mode:'team'}).title,/1、3 号位得 90 分 · 2、4 号位得 -120 分/);
  assert.deepEqual(render('gongzhu',[90,-120,90,-120],'end',{mode:'home'}).scores,['90 分','-120 分','90 分','-120 分']);
  assert.deepEqual(render('gongzhu',[1,2,3,4],'end',{mode:'team'}).scores,['1 分','2 分','3 分','4 分']);
});

test('惠斯特联机侧栏全程标墩，未声明单位的数字保留原样',t=>{
  const {a,room,service}=twoSeats(t,'whist'),draw=playerList('whist',true),g=room.game;
  for(;;){
    draw(a.last);
    assert.deepEqual(draw.scores(),a.last.game.scores.map(n=>n+' 墩'));
    if(g.phase==='end')break;
    act(g,g.turn,{op:'act',index:g.frame.hint});
    service.advance(room);
  }
  a.last.game.benches.forEach(b=>delete b.scoreUnit);
  draw(a.last);
  assert.deepEqual(draw.scores(),a.last.game.scores);
});

test('锄大地三桌联机仅在结算标注引擎本局罚分，不把余张当作罚分',t=>{
  const e=require('../release/public/chudi/engine.js'),start=e.start;
  let s,multiplied=false;
  t.mock.method(e,'start',opts=>s=start(opts,Array.from({length:52},(_,i)=>i)));
  const {a}=twoSeats(t,'chudi'),draw=playerList('chudi',true);
  for(const mode of ['gd','hk','tw']){
    const g=game(games.chudi,{mode},4);
    const first=view(g,0);
    assert.equal(first.scores,undefined);
    assert.ok(first.benches.every(b=>b.scoreUnit===undefined));
    while(g.phase==='play'&&g.step<250){g.frame.auto();g.step++;frame(g)}
    assert.equal(g.phase,'end');
    const scores=s.bill.map(b=>b.points);
    multiplied||=s.bill.some(b=>b.points>b.n);
    for(const {seat:i} of a.last.users){
      const v=view(g,i);
      assert.deepEqual(v.scores,scores);
      assert.ok(v.benches.every(b=>b.scoreUnit==='罚分'));
      draw({...a.last,me:i,game:v});
      assert.deepEqual(draw.scores(),scores.map(n=>'罚分 '+n));
    }
  }
  assert.ok(multiplied);
});

const tableGuides={
  draughts:['红方先行','斜向前','有吃必吃','连跳','升王','无路可走','判和'],
  gomoku:['交叉点','横、竖或斜','五连及以上','正好五连','和棋','交换执色'],
  weiqi:['交叉点','气','提子','重现','停一手','死子','7.5 子','多者胜'],
  anqi:['首翻定色','兵能吃将','炮隔一子','民间','台湾','吃光','粤式揭棋','将死'],
  sihuse:['将帅','车马炮','台湾十胡','明杠必接','金门单胡','奇数','3 分'],
  dazi:['二七十','七列','泸州','长宁','内江','重庆','零胡','15 胡','两份'],
  zipai:['一同比出','开舵','七比','桂林大字牌','桂林十五胡','柳州八一','进一子','进一舵'],
  paohuzi:['二七十','须比出','要偎','七门','郴州字牌','毛胡','衡阳十胡卡','三囤','常德跑胡子','只胡墩牌'],
  tianma:['只能自摸','津门老桌','小和练习','刮大风','乘龙家桌','捉五龙'],
  beima:['素牌推倒胡','混儿桌','百搭','捉五魁','五万','包三家'],
  nanjing:['七对','硬花','门清','跑二十','城北跑十','进园子','300 分'],
  shangma:['敲听','锁手','清混碰','互包','百搭自摸','翻倍'],
  hangma:['爆头','白板自摸','翻财放冲','庄三','笃三老庄','萧山翻财'],
  wuhan:['开口番','红中发财杠','七皮四赖','口口番','二五八将','16 分','32 分','64 分'],
  changma:['二五八将','锁手','双鸟','单鸟','大胡 6 分','翻倍'],
  twmah:['五组','底 3','南部桌','北部宽平桌','正花','无台'],
  hkmah:['三番起胡','旧章','清净桌','门前清','八番','两倍'],
  guangma:['广州鸡平胡','五番爆胡','广州推倒胡','抢补杠','四马抓马','接炮'],
  mcr:['八番起和','花不凑起和','赛事补充','81 番种','无花自定','各付 8 分','点和'],
  guangxi:['南宁','9 分','柳州','七星烂','桂林','追牌','包付'],
  hefei:['合肥','八支','暗杠','必缺一门','蚌埠','芜湖','压档'],
  northwest:['两报','三报','报章','悄悄胡','银川','西宁','杠后花','血战'],
  ximah:['关中炮子','长安带字','庄分翻倍','西安推倒胡','一炮多响','五墩留底','杠分'],
  yunma:['曲靖','飞小鸡','飞白板','零番','昆明春城','昆明飞小鸡','补摸'],
  guima:['贵阳','开豆','5 分','遵义','缺一门','翻鸡'],
  ganma:['上精','替牌','南昌','赣州','抢杠','正精 2 分','副精 1 分'],
  fuma:['泉州刺桐','四组一对','五组一对','福州','金雀','厦门','游金','海丝','倍数'],
  dongma:['哈尔滨','开门报听','长春','对宝','沈阳','夹张','翻倍'],
  hebei:['石家庄','缺一门','唐山','混','保定','八张','翻倍'],
  qilu:['济南','二五八将','青岛','扣听','烟台','明楼','点炮'],
  jinma:['山西推倒胡','一炮多响','太原立四','立牌','晋中榆次','包三家'],
  zhongyuan:['郑州','1 号位固定 0 跑','其余各席随机 0～3 跑','双方跑数','洛阳','皮次','信阳','开封','10 分'],
  hainan:['接炮','一番','海口','座花','文昌','一台','抢补杠'],
};
test('中原麻将联机郑州直接发牌，首席零跑，其余三席随机，保留单机自选跑数',t=>{
  const e=require('../release/public/zhongyuan/engine.js'),start=e.start;
  const spec=tiles.zhongyuan,values=new Set();
  assert.deepEqual(Object.keys(spec.options),['mode']);
  assert.doesNotMatch(spec.help,/选跑|选择跑数|自行下跑/);
  let seed;
  t.mock.method(e,'start',opts=>start({...opts,seed}));
  for(seed of [1,81536,902348,8888888]){
    const ref=start({city:'z',seed}),g=game(spec,{mode:'z'},4);
    assert.equal(ref.runs[0],0);
    assert.equal(start({city:'z',seed,run:2}).runs[0],2);
    values.add(ref.runs[1]);
    for(const i of seats){
      const v=view(g,i);
      assert.equal(v.turn,0);
      assert.equal(v.hand.length,i===0?14:13);
      assert.deepEqual(v.benches.map(b=>b.info),ref.runs.map(n=>n+' 跑'));
      if(i===0)assert.ok(v.actions.some(a=>a.kind==='discard'));
    }
  }
  assert.deepEqual([...values].sort(),[0,1,2,3]);
  for(const mode of ['l','x','k']){
    const v=view(game(spec,{mode},4),0);
    assert.ok(v.benches.every(b=>!b.info?.includes('跑')));
  }
});

test('地方麻将每款都有独立联机说明，十三张和十六张桌分别说明组数',()=>{
  const ids=Object.keys(tiles);
  assert.deepEqual(ids.filter(id=>!Object.hasOwn(tableGuides,id)),[]);
  assert.equal(new Set(ids.map(id=>tiles[id].help)).size,ids.length);
  assert.doesNotMatch(tiles.twmah.help,/四组/);
  assert.match(tiles.fuma.help,/十三张.*四组.*十六张.*五组/);
});
for(const [id,terms] of Object.entries(tableGuides)){
  test(id+' 联机玩法给出可用操作、桌规差异和胜负或计分',t=>{
    const service=new OnlineRooms(id,games[id]),socket=mockSocket();
    t.after(()=>service.close());
    service.message(socket,{op:'info'});
    const {help}=socket.last;
    if(tiles[id])assert.match(help,/打出.*过/);
    assert.doesNotMatch(help,/按所选地方桌规结算单局积分|成组与计分沿用本地桌规/);
    for(const term of terms)assert.ok(help.includes(term),id+' 缺少 '+term);
  });
}

test('刨幺联机玩法和房间实际按钮、两桌牌型、三种胜法及追雪结算一致',t=>{
  const service=new OnlineRooms('paoyao',games.paoyao),socket=mockSocket();
  t.after(()=>service.close());
  service.message(socket,{op:'info'});
  const {help,options}=socket.last;
  for(const rule of [/点选.*出牌/,/不出.*过牌/,/单张.*对子.*同型/,/跟龙.*同重/,/炸弹.*三路/,
    /幺/,/5 分.*10 分/,/140 分/,/头游.*90 分/,/双飞/,/松江大三.*追雪.*25 分/,/林海小三.*立即结算/,/4、2、1 星/])
    assert.match(help,rule);
  assert.doesNotMatch(help,/六星长赛/);
  for(const [mode,title] of options.mode[1]){
    assert.ok(help.includes(title));
    const g=game(games.paoyao,{mode},4),lead=view(g,g.turn);
    assert.equal(lead.select.label,'出牌');
    assert.ok(!lead.actions.some(a=>a.label==='不出'));
    act(g,g.turn,{op:'select',cards:[0]});
    assert.ok(view(g,g.turn).actions.some(a=>a.label==='不出'));
  }
});

test('刨幺联机两桌单局各自按引擎标抓分和本局一、二、四星，局中不提前披露奖励',t=>{
  const e=require('../release/public/paoyao/engine.js'),start=e.start;
  const {a}=twoSeats(t,'paoyao'),draw=playerList('paoyao',true);
  let s,seed;
  t.mock.method(e,'start',(mode,goal)=>s=start(mode,goal,e.shuffle(()=>
    (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)));
  for(const [mode,seeds] of [['forest',[1,4,7]],['river',[1,8,11]]]){
    for(const [k,n] of seeds.entries()){
      seed=n;
      const g=game(games.paoyao,{mode},4);
      assert.equal(s.goal,1);
      assert.equal(g.driver.nextRound,undefined);
      while(g.phase==='play'&&g.step<350){
        const v=view(g,0);
        assert.ok(v.benches.every(b=>b.starGain===undefined&&b.scoreUnit===undefined));
        assert.deepEqual(v.scores,seats.map(i=>s.score[i%2]));
        g.frame.auto();g.step++;frame(g);
      }
      assert.equal(g.phase,'end');
      assert.equal(s.result.award,[1,2,4][k]);
      const v=view(g,1);
      assert.deepEqual(v.scores,seats.map(i=>s.score[i%2]));
      assert.ok(v.benches.every(b=>b.scoreUnit==='抓分'&&b.stars===undefined));
      assert.deepEqual(v.benches.map(b=>b.starGain),seats.map(i=>s.tally[i%2]));
      const rows=draw({...a.last,game:v,me:1});
      assert.deepEqual(draw.scores(),v.scores.map(n=>'抓 '+n+' 分'));
      for(const i of seats){
        assert.ok(rows[i].includes('本局 +'+v.benches[i].starGain+' 星'));
        assert.doesNotMatch(rows[i],/累计/);
      }
    }
  }
});

test('炒地皮和升级明细按各自队伍级数标级，保留过 A 和其他扑克原分数',t=>{
  for(const id of ['chao','tractor','sandayi']){
    const {a}=twoSeats(t,id),draw=playerList(id,true);
    const packet=a.last;
    packet.game.phase='end';
    for(const scores of [[2,10,2,10],[11,12,11,12],[13,14,13,14],[15,9,15,9]]){
      packet.game.scores=scores;
      draw(packet);
      const expected=scores.map(n=>n>14?(id==='chao'?'升过 A':'过 A'):(n<=10?n:'JQKA'[n-11])+' 级');
      assert.deepEqual(draw.scores(),id==='sandayi'?scores.map(n=>n+' 分'):expected);
    }
  }
});

for(const id of ['klondike','twentyfour','colorcode','whist'])test(id+' 断线保留原姓名，主动离开后只给接管席位标电脑补位',t=>{
  const {service,room,a,b}=twoSeats(t,id),draw=playerList(id);
  const initial=draw(b.last);
  assert.match(initial[0],/甲.*房主/);
  if(id==='whist')assert.match(initial[2],/电脑补位/);
  service.logout(a);
  assert.match(draw(b.last)[0],/甲.*重连中/);
  const next=mockSocket();
  service.message(next,{op:'resume',ticket:a.last.ticket});
  assert.match(draw(b.last)[0],/甲.*房主/);
  service.message(next,{op:'leave'});
  const list=draw(b.last);
  assert.equal(b.last.host,true);
  if(id==='whist'){
    assert.equal(room.game.phase,'play');
    assert.match(list[0],/电脑补位/);
  }else{
    assert.equal(room.game.phase,'end');
    assert.match(b.last.game.finish,/1 号位已离开/);
    assert.match(list[0],/已离开/);
    assert.ok(!list.some(text=>text.includes('电脑补位')));
    assert.match(draw.wait(),/返回房间等待新玩家/);
    assert.doesNotMatch(draw.wait(),/重连/);
    const expired=mockSocket();
    service.message(expired,{op:'resume',ticket:a.last.ticket});
    assert.equal(expired.last.type,'gone');
  }
});

const shared={...tiles,...poker,...Object.fromEntries('hearts whist cribbage eights gin fiftyone redten wakeng daban dgg baohuang gouji zhaojia sandayi tractor chao pengyou gongzhu'.split(' ').map(id=>[id,games[id]]))};
for(const id of Object.keys(shared))test(id+' 分席开局、操作隔离、断线回座、结算、再开和回收',t=>{
  const {service,room,a,b}=twoSeats(t,id),g=room.game;
  assert.throws(()=>service.message(mockSocket(),{op:'join',name:'丙',code:room.code}),/已经开局/);
  assert.throws(()=>service.message(a,{op:'act',index:0,rev:room.rev-1}),/局面已变化/);
  assert.throws(()=>service.message(g.turn===0?b:a,{op:'act',index:0,rev:room.rev}),/还没轮到/);
  const resumed=mockSocket(),replacement=mockSocket(),last=b.last;
  service.logout(b);
  assert.equal(a.last.users[1].online,false);
  service.message(resumed,{op:'resume',ticket:last.ticket});
  assert.equal(resumed.last.me,1);
  assert.deepEqual(resumed.last.game,last.game);
  service.message(replacement,{op:'resume',ticket:last.ticket});
  assert.equal(resumed.last.type,'gone');
  assert.equal(resumed.cabinet,null);
  for(;g.phase==='play'&&g.step<1200;){
    const f=g.frame;
    // Check every seat at the start, then the active seat and a spectator on every turn.
    const indexes=g.step===0?Array.from({length:room.count},(_,i)=>i):[g.turn,(g.turn+1)%room.count];
    for(const i of indexes){
      const v=view(g,i);
      assert.equal(v.benches.length,room.count);
      assert.equal(v.acting,g.turn===i);
      assert.equal(v.showdown,undefined);
      assert.equal(v.settlement,undefined);
      assert.equal(v.hands,undefined);
      assert.equal(v.wall,undefined);
      assert.equal(v.stock,undefined);
      if(!v.acting){
        assert.equal(v.hint,undefined);
        assert.equal(v.prompt,undefined);
        assert.equal(v.select,undefined);
        assert.deepEqual(v.actions,[]);
      }else for(const action of v.actions){
        assert.ok(!action.cards||action.cards.every(k=>Number.isInteger(k)&&k>=0&&k<v.hand.length));
      }
      if(tiles[id]){
        assert.ok(v.status.startsWith('余 '+v.compass.left+' 张'));
        assert.equal(v.rivers.length,4);
        assert.equal(v.discards.length,4);
        assert.equal(v.benches[i].count,v.hand.length);
        for(const j of seats)if(i!==j){
          for(const group of v.benches[j].sets)if(group.secret)assert.deepEqual(group.list,Array(4).fill('背'));
          if(id!=='qilu')assert.equal(v.benches[j].exposed,undefined);
        }
      }else{
        if(id!=='pengyou'||!v.caption)assert.equal(v.benches[i].count,v.hand.length);
        if(id==='zhengfen'&&v.center.length){
          assert.match(v.center[0].label,/号位 · /);
          assert.equal(v.center[0].cards,undefined);
          assert.ok(v.front.some(a=>a?.length));
          assert.match(v.status,/桌面 \d+ 分/);
        }
      }
    }
    if(f.auto){f.auto();g.step++;frame(g)}
    else act(g,g.turn,{op:'act',index:f.hint??0});
  }
  assert.equal(g.phase,'end');
  service.advance(room);
  assert.equal(a.last.game.finish,replacement.last.game.finish);
  const draw=playerList(id,true);
  for(const packet of [a.last,replacement.last]){
    draw(packet);
    assert.deepEqual(draw.menu(),['‹ 菜单',true]);
  }
  if(id==='sandayi'){
    const ordinary=playerList(id);
    ordinary(a.last);
    assert.deepEqual(ordinary.menu(),['‹ 菜单',false]);
    for(const key of ['menu','back','hidden']){
      const custom=playerList(id,true);
      if(key==='hidden')custom.hideBack();
      else custom.replaceAction(key);
      custom(a.last);
      assert.deepEqual(custom.menu(),['‹ 菜单',false]);
    }
  }
  assert.deepEqual(a.last.game.scores,replacement.last.game.scores);
  assert.equal(a.last.game.showdown.length,room.count);
  assert.deepEqual(a.last.finalNames,['甲','乙',...Array(room.count-2).fill(null)]);
  if(tiles[id]){
    const {settlement,scores}=a.last.game;
    assert.deepEqual(settlement,replacement.last.game.settlement);
    assert.deepEqual(settlement.rows.at(-1),{label:'本局合计',values:scores});
    assert.doesNotMatch(JSON.stringify(settlement),/undefined|NaN|\[object Object\]|\b(seed|history|deck|wall|ticket)\b/);
  }
  if(id==='shuangkou'){
    assert.match(g.frame.finish,/号位头游 · /);
    assert.equal(g.frame.details.filter(s=>s.includes('头游')).length,1);
  }
  assert.throws(()=>service.message(replacement,{op:'again'}),/房主/);
  service.message(a,{op:'again',rev:room.rev});
  assert.equal(a.last.game.step,0);
  assert.equal(replacement.last.game.showdown,undefined);
  assert.equal(replacement.last.finalNames,undefined);
  assert.equal(replacement.last.game.settlement,undefined);
  service.message(a,{op:'leave'});
  assert.equal(replacement.last.host,true);
  service.message(replacement,{op:'leave'});
  assert.equal(service.rooms.size,0);
});

test('逮狗腿地主定局按桌规和星牌提供叫腿、改叫或独打，保留挖坑叫分',t=>{
  const e=require('../release/public/dgg/engine.js'),deal=e.deal;
  const labels={team:'叫腿',call:'改叫',solo:'明独打',hide:'暗独打'};
  let role,s;
  t.mock.method(e,'deal',opts=>s=deal({...opts,role,seed:132}));
  for(const mode of ['heart','diamond'])for(role of ['lord','self']){
    const g=game(games.dgg,{mode},5),choices=e.bids(s).map(k=>labels[k]);
    for(const me of e.seats){
      const v=view(g,me);
      assert.equal(v.status,'地主定局 · '+(s.lord+1)+' 号位地主 · 身份牌 '+e.label(s.mark));
      assert.deepEqual(v.actions.map(a=>a.label),me===s.lord?choices:[]);
    }
    act(g,s.lord,{op:'act',index:0});
    assert.match(g.frame.status,/^决定明暗 · /);
    assert.deepEqual(g.frame.actions.map(a=>a.label),['不明牌','明牌']);
  }
  assert.match(game(games.wakeng,{mode:'xian'},3).frame.status,/^叫分 · /);
});

test('青岛保皇只标本人的皇侍印，同点先出无印王，侍印打出才公开身份',t=>{
  const e=require('../release/public/baohuang/engine.js'),s=e.create({table:'qd'},0);
  t.mock.method(e,'create',()=>s);
  const g=game(games.baohuang,{mode:'qd'},5),{emperor,guard}=s;
  for(const me of e.seats){
    const v=view(g,me);
    assert.deepEqual(v.hand,e.view(s,me).hand.map(e.label));
    assert.deepEqual(v.marks.filter(Boolean),me===guard?['侍']:me===emperor?['皇']:[]);
    assert.equal(v.marks.length,v.hand.length);
    if(me===emperor)assert.equal(v.marks[v.hand.lastIndexOf('大王')],'皇');
    if(me!==guard){
      assert.equal(v.turn,null);
      assert.equal(v.benches[guard].info,'未明');
      assert.deepEqual(v.actions,[]);
      assert.equal(v.showdown,undefined);
    }
  }
  assert.throws(()=>act(g,emperor,{op:'act',index:1}),/还没轮到你/);
  act(g,guard,{op:'act',index:0});
  for(let i=0;i<3;i++)act(g,g.turn,{op:'act',index:0});
  const hand=view(g,emperor).hand,other=hand.findIndex(c=>c!==hand[0]);
  assert.throws(()=>act(g,emperor,{op:'select',cards:[0,other]}),/普通牌只选一种点数/);
  assert.equal(g.turn,emperor);
  act(g,emperor,{op:'select',cards:[0]});
  for(let left=3;left>0;left--){
    for(let i=0;i<(left===3?2:4);i++)act(g,g.turn,{op:'act',index:0});
    assert.equal(g.turn,guard);
    const v=view(g,guard),mark=v.marks.indexOf('侍');
    assert.equal(v.hand.filter(c=>c==='小王').length,left);
    assert.equal(mark,v.hand.lastIndexOf('小王'));
    act(g,guard,{op:'select',cards:[mark]});
    assert.deepEqual(view(g,emperor).front[guard],['小王']);
    assert.equal(s.shown,left===1);
    assert.equal(view(g,emperor).benches[guard].info,left===1?'侍卫':'未明');
    assert.equal(view(g,guard).marks.includes('侍'),left>1);
  }
});

test('青岛独保只向本人同时标两印，同点可挂王',t=>{
  const e=require('../release/public/baohuang/engine.js'),s=e.create({table:'qd'},3);
  t.mock.method(e,'create',()=>s);
  const g=game(games.baohuang,{mode:'qd'},5),me=s.emperor;
  assert.equal(me,s.guard);
  assert.deepEqual(view(g,me).marks.filter(Boolean),['侍','皇']);
  for(const i of e.seats.filter(i=>i!==me)){
    assert.equal(view(g,i).benches[me].info,'皇帝');
    assert.deepEqual(view(g,i).marks.filter(Boolean),[]);
  }
  act(g,me,{op:'act',index:1});
  const hand=view(g,me).hand,first=hand.findIndex((c,i)=>c===hand[i+1]&&!c.includes('王'));
  assert.ok(first>=0);
  act(g,me,{op:'select',cards:[first,first+1,hand.indexOf('大王')]});
  assert.deepEqual(view(g,me).front[me],[hand[first],hand[first],'大王']);
  assert.deepEqual(view(g,me).marks.filter(Boolean),['侍','皇']);
});

test('潍坊保皇的叫保牌保留花色，暗保和表决只向本人分发，公开出牌也用原牌面',t=>{
  const e=require('../release/public/baohuang/engine.js'),s=e.create({table:'wf'},1);
  t.mock.method(e,'create',()=>s);
  const g=game(games.baohuang,{mode:'wf'},5);
  for(const me of e.seats)assert.deepEqual(view(g,me).marks.filter(Boolean),me===s.emperor?['皇']:[]);
  act(g,g.turn,{op:'act',index:0});
  const face=e.face(s.called),guard=s.guard;
  const own=view(g,guard),mark=own.marks.indexOf('保');
  assert.equal(own.hand[mark],face);
  assert.equal(own.caption,'侍卫');
  for(const i of e.seats.filter(j=>j!==guard)){
    const v=view(g,i);
    assert.equal(v.turn,null);
    assert.equal(v.benches[guard].info,'未明');
    assert.ok(!v.marks.includes('保'));
    assert.ok(!v.details[guard].includes('侍卫'));
  }
  act(g,guard,{op:'act',index:0});
  for(let i=0;i<3;i++){
    assert.equal(view(g,guard).turn,null);
    act(g,g.turn,{op:'act',index:0});
  }
  assert.equal(s.shown,false);
  assert.equal(s.phase,'play');
  s.front[guard]=[18];
  frame(g);
  assert.deepEqual(view(g,s.emperor).front[guard],[face]);
  assert.equal(view(g,s.emperor).benches[guard].info,'未明');
});

test('拱猪头张亮只发首张，暗卖对旁人公开张数，卖家保留自己的牌面',t=>{
  const e=require('../release/public/gongzhu/engine.js');
  const first=game(games.gongzhu,{mode:'first'},4);
  for(const i of seats){
    const v=view(first,i);
    assert.equal(v.hand.length,1);
    assert.equal(v.benches[i].count,13);
    assert.match(v.status,/只看首张/);
  }
  const s=e.start('boulder',false,4,e.deck.slice());
  t.mock.method(e,'start',()=>s);
  const g=game(games.gongzhu,{mode:'boulder'},4);
  while(!e.legal(s).length)act(g,g.turn,{op:'act',index:0});
  const seller=g.turn,card=e.face(e.legal(s)[0]);
  const index=g.frame.actions.findIndex(a=>a.label===card+' ×2');
  assert.ok(index>=0);
  act(g,seller,{op:'act',index});
  for(const i of seats){
    const label=view(g,i).center[0].label;
    if(i===seller)assert.ok(label.includes(card+' ×2'));
    else{
      assert.match(label,/暗卖 1 张/);
      assert.ok(!label.includes(card));
    }
  }
});

function finishTiles(g){
  while(g.phase==='play'&&g.step<500)act(g,g.turn,{op:'act',index:g.frame.hint??0});
  assert.equal(g.phase,'end');
}
test('江西南昌自摸与赣州接炮按引擎原分列精、杠和胡分，终局前不公开',t=>{
  const e=require('../release/public/ganma/engine.js'),deal=e.deal;
  let s;
  t.mock.method(e,'deal',(_,mode)=>s=deal(mode==='nc'?6:1,mode));
  for(const mode of ['nc','gz']){
    const g=game(tiles.ganma,{mode},4);
    for(const i of seats){
      const v=view(g,i);
      assert.equal(v.settlement,undefined);
      if(mode==='gz')assert.doesNotMatch(v.status,/下翻|左翻|右翻/);
    }
    finishTiles(g);
    const {settlement:d,finish,scores}=view(g,0),r=s.result;
    assert.ok(finish.endsWith(mode==='nc'?'自摸':'接炮'));
    assert.equal(d.summary,r.tags[0]);
    assert.ok(r.tags.slice(1).every(tag=>d.lines.some(line=>line.includes(tag))));
    const items=d.rows.filter(x=>x.label.endsWith('净分'));
    assert.deepEqual(items.map(x=>x.values),r.rows.map(x=>x.delta));
    for(const [k,x] of r.rows.entries()){
      assert.ok(items[k].label.startsWith(x.name));
      if(x.raw){
        assert.ok(items[k].label.includes(e.names[x.t]+' / '+e.names[e.next(x.t)]));
        const line=d.rows.find(y=>y.label.startsWith(x.name)&&y.label.includes('原分'));
        assert.deepEqual(line.values,x.raw.map((n,j)=>n+'→'+x.points[j]));
      }
    }
    assert.deepEqual(seats.map(i=>items.reduce((n,x)=>n+x.values[i],0)),scores);
  }
});

test('国标麻将结算分数按桌上座位映射，明暗杠和花牌只列实得番',t=>{
  const e=require('../release/public/mcr/engine.js');
  const s=e.start(16,'mil',1,Array(4).fill([1,-1,0,0]));
  Object.assign(s.players[0],{hand:[3,4,5,12,13,14,27],melds:[{k:'gang',t:0},{k:'an',t:20}],flowers:[35,36]});
  Object.assign(s,{phase:'claim',actor:0,from:3,tile:27});
  s.players[3].river.push(27);
  t.mock.method(e,'start',()=>s);
  const g=game(tiles.mcr,{mode:'mil'},4);
  act(g,0,{op:'act',index:g.frame.actions.findIndex(a=>a.label.includes('胡'))});
  const v=view(g,1);
  assert.equal(v.settlement.summary,'10 番');
  assert.ok(v.settlement.lines.some(t=>t.includes('明暗杠')&&t.includes('5 番')));
  assert.ok(v.settlement.lines.some(t=>t.includes('花牌')&&t.includes('2 番')));
  assert.deepEqual(v.scores,s.players.map(p=>s.end.delta[p.id]));
  assert.deepEqual(v.scores,[34,-8,-8,-18]);
});

test('已结算后赢家退房，余席刷新仍见原姓名和分数，换桌后不带旧身份',t=>{
  const e=require('../release/public/ganma/engine.js'),deal=e.deal;
  t.mock.method(e,'deal',()=>deal(1,'nc'));
  const {service,room,a,b}=twoSeats(t,'ganma'),draw=playerList('ganma');
  assert.equal(a.last.finalNames,undefined);
  finishTiles(room.game);service.advance(room);
  const {game:done,finalNames}=a.last;
  assert.match(done.finish,/2 号位/);
  assert.deepEqual(finalNames,['甲','乙',null,null]);
  service.logout(b);
  assert.match(draw(a.last)[1],/乙.*重连中/);
  assert.match(draw.wait(),/等待重连/);
  const reconnect=mockSocket(),host=mockSocket();
  service.message(reconnect,{op:'resume',ticket:b.last.ticket});
  service.message(reconnect,{op:'leave'});
  assert.equal(a.last.users.length,1);
  assert.equal(a.last.ready,false);
  assert.match(draw(a.last)[1],/乙.*已离开/);
  assert.doesNotMatch(draw.wait(),/重连/);
  assert.match(draw(a.last)[2],/电脑补位/);
  service.logout(a);
  service.message(host,{op:'resume',ticket:a.last.ticket});
  assert.deepEqual(host.last.finalNames,finalNames);
  assert.deepEqual(host.last.game,done);
  assert.match(draw(host.last)[1],/乙.*已离开/);
  service.message(host,{op:'lobby'});
  assert.equal(host.last.finalNames,undefined);
  const third=mockSocket();
  service.message(third,{op:'join',code:room.code,name:'丙'});
  service.message(host,{op:'start'});
  assert.equal(host.last.finalNames,undefined);
  assert.match(draw(host.last)[1],/丙/);
});

test('炸金花只在自然亮牌后下发本手净额，结算后赢家或输家离席保留原姓名',t=>{
  const e=require('../release/public/zhajinhua/engine.js');
  for(const departing of [0,1]){
    const service=new OnlineRooms('zhajinhua',games.zhajinhua),users=[mockSocket(),mockSocket()];
    t.after(()=>service.close());
    service.message(users[0],{op:'create',name:'甲',opts:{fill:0}});
    const room=users[0].cabinet;
    service.message(users[1],{op:'join',name:'乙',code:room.code});
    service.message(users[0],{op:'start'});
    const {game:g}=room;
    for(const ws of users){
      assert.equal(ws.last.game.board,undefined);
      assert.equal(ws.last.game.privateCards,undefined);
      assert.ok(ws.last.game.benches.every(b=>b.scoreText==='持有 '+(e.START_CHIPS-e.ANTE)));
    }
    const choose=label=>service.message(users[g.turn],{op:'act',rev:room.rev,index:g.frame.actions.findIndex(a=>a.label===label)});
    choose('跟 1');choose('跟 1');choose('弃牌');
    const stay=users[1-departing],before=stay.last.game;
    assert.equal(before.board.kind,'showdown');
    assert.deepEqual(before.board.hands.map(h=>h.delta),[-2,2]);
    assert.deepEqual(before.scores.map(n=>n-e.START_CHIPS),[-2,2]);
    service.message(users[departing],{op:'leave'});
    assert.equal(stay.last.host,true);
    assert.equal(stay.last.ready,false);
    const next=mockSocket(),draw=playerList('zhajinhua',true);
    service.message(next,{op:'resume',ticket:stay.last.ticket});
    assert.deepEqual(next.last.game,before);
    assert.deepEqual(next.last.finalNames,['甲','乙']);
    assert.equal(draw(next.last)[departing].split(' · ')[0],departing?'乙':'甲');
    assert.deepEqual(draw.scores(),before.scores.map(n=>'持有 '+n));
    assert.deepEqual(draw.menu(),['‹ 菜单',true]);
  }
});

test('找朋友在局抓分单列，普通桌结算按级牌索引，奉贤红五星积分按分',t=>{
  const e=require('../release/public/pengyou/engine.js'),start=e.make;
  let s;
  t.mock.method(e,'make',opts=>s=start({...opts,seed:55}));
  for(const mode of Object.keys(e.tables)){
    const g=game(games.pengyou,{mode},5);
    for(let k=0;g.phase==='play'&&k<260;k++){
      const v=view(g,0);
      assert.ok(v.benches.every(b=>b.scoreUnit==='分'));
      assert.deepEqual(v.scores,s.bank);
      g.frame.auto();g.step++;frame(g);
    }
    assert.equal(g.phase,'end');
    const v=view(g,0);
    assert.deepEqual(v.scores,s.result.levels);
    assert.ok(v.benches.every(b=>b.scoreUnit===(mode==='red'?'分':'级')));
  }
  const {a}=twoSeats(t,'pengyou'),draw=playerList('pengyou',true);
  const packet=a.last;
  packet.game.scores=[0,8,9,12,13];
  for(const unit of ['级','分']){
    packet.game.benches.forEach(b=>b.scoreUnit=unit);
    draw(packet);
    assert.deepEqual(draw.scores(),unit==='级'?['2 级','10 级','J 级','A 级','过 A']:['0 分','8 分','9 分','12 分','13 分']);
  }
});

test('斗牛只在赛末保留公开昵称，真人离场和刷新不覆盖排名或电脑席',t=>{
  const {service,room,a,b}=twoSeats(t,'douniu'),g=room.game;
  for(let i=0;i<96&&g.phase==='play';i++){
    const v=view(g,0);
    assert.equal(a.last.finalNames,undefined);
    assert.equal(v.showdown,undefined);
    if(v.bull.phase!=='reveal')assert.ok(v.bull.players.slice(1).every(p=>p.cards.every(c=>c===null)));
    g.frame.auto();g.step++;frame(g);service.advance(room);
  }
  const done=a.last.game;
  assert.equal(done.bull.phase,'over');
  assert.equal(done.bull.hand,8);
  assert.equal(done.showdown,undefined);
  assert.deepEqual(a.last.finalNames,['甲','乙',null,null]);
  service.message(b,{op:'leave'});
  const host=mockSocket();
  service.message(host,{op:'resume',ticket:a.last.ticket});
  assert.deepEqual(host.last.game,done);
  assert.deepEqual(host.last.finalNames,['甲','乙',null,null]);
  const list=playerList('douniu')(host.last);
  assert.match(list[1],/乙.*已离开/);
  assert.match(list[2],/电脑补位/);
  service.message(host,{op:'lobby'});
  assert.equal(host.last.finalNames,undefined);
});

test('默契行动解密完毕后留名，中断不暴露其他人的底牌或终局名单',t=>{
  for(const complete of [false,true]){
    const service=new OnlineRooms('accord',games.accord),[a,b,c]=[mockSocket(),mockSocket(),mockSocket()];
    t.after(()=>service.close());
    service.message(a,{op:'create',name:'甲'});
    const room=a.cabinet;
    for(const [ws,name] of [[b,'乙'],[c,'丙']])service.message(ws,{op:'join',name,code:room.code});
    service.message(a,{op:'start'});
    const answer=(i,data)=>act(room.game,i,{op:'answer',data});
    for(let k=0;k<4;k++){
      for(let i=0;i<3;i++)answer(i,i+1);
      for(let i=0;i<3;i++)answer(i,'ok');
    }
    if(complete)for(let i=0;i<3;i++)answer(i,'show');
    service.advance(room);
    service.message(c,{op:'leave'});
    assert.deepEqual(a.last.finalNames,complete?['甲','乙','丙']:undefined);
    assert.equal(a.last.game.board.shown.length,complete?3:0);
    assert.equal(a.last.game.showdown,undefined);
  }
});

test('认输、离开导致的非自然结束只报原因，不公开底牌、计分明细或终局名单',t=>{
  const {service,room,a}=twoSeats(t,'ganma');
  service.end(room,1,'已离开');
  assert.equal(a.last.game.showdown,undefined);
  assert.equal(a.last.game.settlement,undefined);
  assert.equal(a.last.finalNames,undefined);
});

test('国标联机提示与托管采用原策略的动作与牌值，不能因附加评估回退首张',t=>{
  const e=require('../release/public/mcr/engine.js'),start=e.start;
  let s,seed,other=0;
  t.mock.method(e,'start',()=>s=start(1,'mil',seed));
  for(seed=1;seed<=100;seed++){
    const g=game(tiles.mcr,{mode:'mil'},4),me=g.turn;
    const legal=e.legal(s),suggestion=e.policy(e.view(s,me),legal);
    const expected=legal.findIndex(x=>x.k===suggestion.k&&x.t===suggestion.t);
    const v=view(g,me);
    assert.equal(v.hint,expected,'牌局 '+seed);
    if(suggestion.k!=='out')continue;
    if(expected>0)other++;
    assert.equal(v.hand[v.actions[v.hint].cards[0]],e.name(suggestion.t));
    act(g,me,{op:'act',index:g.frame.hint});
    assert.deepEqual(view(g,(me+1)%4).discards[me],[e.name(suggestion.t)]);
  }
  assert.ok(other>0);
});

test('争上游候场上限由桌规确定，满席及断线保留席位均不能超收或缩桌',t=>{
  for(const [mode,count] of [['lane',3],['classic',4],['hai',6]]){
    const service=new OnlineRooms('shangyou',games.shangyou),a=mockSocket();
    t.after(()=>service.close());
    service.message(a,{op:'create',name:'甲',opts:{mode}});
    const r=a.cabinet,join=i=>{const peer=mockSocket();service.message(peer,{op:'join',code:r.code,name:'席'+i});return peer};
    assert.equal(a.last.count,count);
    let b;
    for(let i=1;i<count;i++)b=join(i);
    assert.throws(()=>join(count),/已满/);
    assert.equal(r.users.length,count);
    if(count>3){
      const rev=r.rev;
      assert.throws(()=>service.message(a,{op:'settings',opts:{mode:'lane'}}),/人数/);
      assert.equal(r.opts.mode,mode);
      assert.equal(r.rev,rev);
    }
    service.logout(b);
    assert.throws(()=>join(count),/已满/);
    service.message(mockSocket(),{op:'resume',ticket:b.last.ticket});
    service.message(a,{op:'start'});
    assert.equal(a.last.count,count);
    if(mode==='lane')assert.equal(a.last.game.hand.length,18);
    if(mode==='hai')assert.equal(a.last.game.hand.length,27);
  }
});

test('争上游可从三人改为六人，其他动态桌不按当前开局人数限入',t=>{
  for(const id of ['shangyou','zhengfen']){
    const service=new OnlineRooms(id,games[id]),a=mockSocket();
    t.after(()=>service.close());
    service.message(a,{op:'create',name:'甲',opts:id==='shangyou'?{mode:'lane'}:{}});
    assert.equal(a.last.count,3);
    if(id==='shangyou')service.message(a,{op:'settings',opts:{mode:'hai'}});
    for(let i=1;i<6;i++)service.message(mockSocket(),{op:'join',name:'席'+i,code:a.cabinet.code});
    assert.equal(a.last.count,6);
    assert.equal(a.last.users.length,6);
  }
});

test('争上游大怪路子按两队原分判断并列或胜出，不能把先出完者当个人赢家',t=>{
  const e=require('../release/public/shangyou/engine.js'),create=e.create;
  let seed,s;
  t.mock.method(e,'create',mode=>s=create(mode,false,false,seed));
  for(const [num,title] of [[2,'并列第一 · 舟队、潮队'],[1,'舟队胜出'],[9,'潮队胜出']]){
    seed=num;
    const g=game(games.shangyou,{mode:'hai'},6);
    while(g.phase==='play'&&g.step<600){g.frame.auto();g.step++;frame(g)}
    assert.equal(g.phase,'end');
    assert.equal(g.frame.finish,title);
    assert.equal(g.winner,-1);
    assert.deepEqual(g.frame.scores,e.outcome('hai',s.places).points);
    for(let i=0;i<6;i++)assert.ok(view(g,i).benches[i].info.includes(i%2?'潮队':'舟队'));
  }
});
