'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../release/public');
const source=file=>fs.readFileSync(path.join(root,file),'utf8');
const Gdy=require('../release/public/gdy/rules.js');
const Cards=vm.runInNewContext(source('gdy/cards.js')+'\nCards',{Gdy});

test('共享扑克 · 旧牌桌的 span 角标样式不能隐藏或翻转人物和大小王',()=>{
  for(let id=0;id<54;id++){
    const label=Gdy.label(id),picture=Cards.picture(label);
    assert.doesNotMatch(picture,/<span\b/,label);
    const face=Cards.front(id,true);
    assert.ok(face.startsWith('<button data-id="'+id+'"'),label);
    if(id>=32&&id<=43||id>=52){
      const position=face.match(/background-position:[^"]+/)[0];
      assert.ok(picture.includes(position),label);
      assert.match(picture,/class="court"/,label);
      assert.match(picture,/class="avatar"/,label);
    }
  }
});

function adapters(game){
  const file=['wakeng','doudizhu'].includes(game)?'rules.js':'engine.js';
  const E=require(path.join(root,game,file)),window={};
  const document={currentScript:{dataset:{game}},documentElement:{dataset:{}}};
  vm.runInNewContext(source('seat-plays.js'),{Cards,window,document});
  return {E,...window};
}

// Use the actual pack layouts, not a 0..53 scan. In particular, red ten
// starts at 12, the jokers are 64 and 68, and shuangkou duplicates each rank.
const decks=[
  ['doudizhu',108,54],['guandan',108,54],['shangyou',162,54],['chudi',52,52],
  ['zhengfen',54,54],['shuangkou',108,54],['pdk',52,52],['paoyao',108,54],
  ['wsk',108,54],['dgg',162,54],['daban',108,54],['wakeng',52,52],
  ['tractor',162,54],['pengyou',162,54],['chao',108,54],['sandayi',54,54],
  ['gongzhu',52,52],['hearts',52,52],['whist',52,52],['eights',52,52],
  ['gin',52,52],['cribbage',52,52],['fiftyone',54,54],
  ['redten',Array.from({length:52},(_,i)=>i+12).concat(64,68),54],
  ['zhaojia',['0','1'].flatMap(i=>['JB'+i,'JS'+i,...[...'SHCD'].flatMap(s=>[...'5689TJQKA27'].map(r=>s+r+i))]),46]
];
for(const [game,deck,count] of decks)test('共享扑克 · '+game+' 整副牌在手牌、座前、结算同号同花色',()=>{
  const {E,SeatCard,SeatCardLabel,SeatPlays}=adapters(game);
  const pack=Array.isArray(deck)?deck:Array.from({length:deck},(_,i)=>i);
  const faces=new Map();
  for(const card of pack){
    const label=SeatCardLabel(E,card),face=Cards.index(label);
    assert.ok(face>=0,game+' '+card+' -> '+label);
    const html=SeatCard(E,card);
    assert.equal(html,Cards.picture(Gdy.label(face)));
    assert.ok(SeatPlays({front:[[card]]},0,E,true).includes(html));
    faces.set(face,(faces.get(face)||0)+1);
  }
  assert.equal(faces.size,count);
  assert.ok([...faces.values()].every(n=>n===pack.length/count));
  assert.equal(SeatCard(E,null),Cards.back);
  assert.equal(SeatPlays({hands:[pack]},0,E),'');
  assert.match(SeatPlays({front:[[]]},0,E),/>不出</);
});

for(const game of ['qianfen','gouji','baohuang'])test('共享扑克 · '+game+' 只按公开点数分组，保留重复张数和真王牌',()=>{
  const {E,SeatCard,SeatPlays}=adapters(game);
  for(let r=3;r<=15;r++){
    const face=SeatCard(E,r);
    assert.match(face,/不分花色/);
    assert.equal((face.match(/<path /g)||[]).length,4);
    const front=SeatPlays({front:[[r,r,r]]},0,E);
    assert.equal(front.split(face).length,4);
  }
  if(game!=='qianfen'){
    assert.equal(SeatCard(E,16),Cards.picture('小王'));
    assert.equal(SeatCard(E,17),Cards.picture('大王'));
  }
  if(game==='baohuang'){
    assert.equal(SeatCard(E,18,{called:20}),Cards.picture(E.face(20)));
    assert.doesNotMatch(SeatPlays({front:[[18]],called:-1},0,E),/gdy-face/);
    assert.doesNotMatch(SeatPlays({front:[[18]],called:null},0,E),/gdy-face/);
  }
});

test('共享扑克 · 不同牌组的起点、花色顺序和王号',()=>{
  const examples={
    hearts:[[0,'♣2'],[36,'♠Q'],[51,'♥A']],whist:[[0,'♠2'],[51,'♦A']],
    eights:[[0,'♠A'],[25,'♥K']],gin:[[0,'♠A'],[51,'♦K']],cribbage:[[9,'♠10']],
    doudizhu:[[0,'♠3'],[53,'大王']],guandan:[[0,'♠2'],[55,'♥2']],
    shangyou:[[0,'♠2'],[161,'大王']],chudi:[[0,'♦3'],[51,'♠2']],
    zhengfen:[[0,'♠3'],[52,'小王']],shuangkou:[[0,'♠3'],[4,'♠3'],[106,'大王']],
    pdk:[[0,'♠3']],paoyao:[[0,'♠3'],[13,'♥3']],wsk:[[0,'♦3'],[1,'♣3']],
    dgg:[[0,'♠3'],[160,'小王']],daban:[[0,'♥2'],[26,'♦2']],wakeng:[[0,'♥4'],[51,'♣3']],
    tractor:[[0,'♠2'],[51,'♦A']],pengyou:[[13,'♥2']],chao:[[0,'♦2'],[51,'♠A']],
    sandayi:[[0,'♠2'],[53,'大王']],gongzhu:[[10,'♠Q'],[48,'♦J']],
    fiftyone:[[0,'♠A'],[52,'小王']],redten:[[40,'♥10'],[41,'♦10'],[64,'小王'],[68,'大王']],
    zhaojia:[['ST0','♠10'],['JS1','小王'],['JB0','大王']]
  };
  for(const [id,cases] of Object.entries(examples)){
    const {E,SeatCard}=adapters(id);
    for(const [card,label] of cases)assert.equal(SeatCard(E,card),Cards.picture(label),id+' '+label);
  }
});

// A small dialog fixture for the synchronous room view and the deferred solo view.
function settlement(game,framed=false){
  const body=[],queue=[],controls={};
  function element(tag){
    return {tag,children:[],style:{setProperty(){}},dataset:{},className:'',textContent:'',
      append(...nodes){this.children.push(...nodes)},setAttribute(k,v){this[k]=v},
      addEventListener(k,fn){this[k+'Event']=fn},showModal(){this.open=true},
      close(){this.open=false;this.closeEvent?.()},remove(){const i=body.indexOf(this);if(i>=0)body.splice(i,1)},
      get classList(){return {add:(...cs)=>this.className+=' '+cs.join(' ')}},
      click(){this.onclick?.()}
    };
  }
  const document={body:{append:e=>body.push(e)},currentScript:{dataset:{game}},documentElement:{dataset:{}},
    createElement:element,querySelector:()=>null,querySelectorAll:()=>[],getElementById:id=>controls[id]};
  const window={addEventListener(){},RegionalTiles:require('../release/public/regional-tiles.js')};
  const context=vm.createContext({window,document,Cards,Gdy,ResizeObserver:class {},queueMicrotask:f=>queue.push(f),
    meldFaces:require('../release/public/meld-faces.js')});
  for(const file of ['seat-plays.js','mahjong/tiles.js','showdown.js'])vm.runInContext(source(file),context);
  if(framed)vm.runInContext(source('game-table.js'),context);
  const all=(cls,nodes=body)=>nodes.flatMap(n=>[...(n.className.split(' ').includes(cls)?[n]:[]),...all(cls,n.children)]);
  const flush=()=>queue.splice(0).forEach(f=>f());
  return {...window.ArcadeShowdown,body,all,controls,flush,tiles:window.MJTiles};
}

test('结算 · 国标四个风圈轮座后，座位、牌、本人及积分始终对应同一人',()=>{
  const E=require('../release/public/mcr/engine.js'),s=settlement('mcr',true);
  const past=[-8,32,-8,-16],delta=[40,-8,-16,-16];
  for(let index=0;index<16;index++){
    const g=E.start(16,'mil',31,Array(index).fill(past)),me=E.human(g);
    g.end={delta};
    const name=i=>E.names[g.players[i].id];
    s.solo(g,E,name,{tiles:true,me,scores:g.players.map(p=>delta[p.id])});s.flush();
    for(const [offset,area] of ['bottom','right','top','left'].entries()){
      const i=(me+offset)%4,p=g.players[i],seat=s.all('sd-'+area)[0].children[0];
      assert.equal(seat.dataset.seat,i);
      assert.equal(seat.children[0].textContent,name(i));
      assert.deepEqual(s.all('sd-piece',[seat]).map(n=>n['aria-label']),[...p.flowers,...p.hand].map(E.name));
      assert.deepEqual(s.all('sd-score')[offset].children.map(n=>n.textContent),
        [name(i),'本局 '+(delta[p.id]>0?'+':'')+delta[p.id]+' 分','累计 '+(past[p.id]*index+delta[p.id])+' 分']);
    }
    s.close();
  }
});

test('结算 · 联机麻将跟随本人的座位，和牌摘要只列一次，明细保留在原桌',()=>{
  const s=settlement('mcr',true),names=['甲','乙','丙','丁'];
  const game={phase:'end',finish:'1 号位和牌',showdown:[['一万'],['二万'],['三万'],['四万']],
    scores:[48,-16,-16,-16],rivers:[[],[],[],[]],settlement:{summary:'自摸 · 清一色',lines:['完整番种另见明细']}};
  for(let me=0;me<4;me++){
    s.online({me,rev:me,game},i=>names[i]);
    assert.deepEqual(s.all('sd-detail').map(el=>el.textContent),['自摸 · 清一色']);
    assert.equal(s.all('sd-right')[0].children[0].dataset.seat,(me+1)%4);
    assert.equal(s.all('sd-left')[0].children[0].dataset.seat,(me+3)%4);
  }
});

test('结算 · 麻将本局标明正负与零分，保留进园子初始余额，不虚构联机累计',()=>{
  const s=settlement('nanjing',true),names=['甲','乙','丙','丁'],hands=names.map(()=>[]);
  const diff=[-80,-40,120,0],points=[220,260,420,300];
  const labels=['本局 -80 分','本局 -40 分','本局 +120 分','本局 0 分'];
  s.solo({mode:'garden',hands,end:{diff},points},{},names,{tiles:true});s.flush();
  assert.deepEqual(scoreLines(s),names.map((name,i)=>[name,labels[i],'累计 '+points[i]+' 分']));
  const online=settlement('dongma',true);
  online.online({me:2,rev:1,game:{phase:'end',scores:diff,showdown:hands,rivers:hands}},i=>names[i]);
  assert.deepEqual(scoreLines(online),[2,3,0,1].map(i=>[names[i],labels[i]]));
  const sichuan=settlement('mahjong');
  const players=[-17,0,15,2].map((total,i)=>({hand:[],total,delta:diff[i]}));
  sichuan.solo({players},{},names,{tiles:true,scores:diff});sichuan.flush();
  assert.deepEqual(scoreLines(sichuan),names.map((name,i)=>[name,labels[i],'累计 '+players[i].total+' 分']));
});

test('结算 · 按本人换位，麻将、共用牌桌及专用牌桌分别保留原出牌方向',()=>{
  const arrangements=[
    ['mahjong',false,[3],[2],[1]],['hebei',true,[3],[2],[1]],['shuangkou',true,[3],[2],[1]],
    ['hearts',true,[1],[2],[3]],['whist',true,[1],[2],[3]],['douniu',false,[1],[2],[3]],
    ['holdem',false,[1],[2,3,4],[5]],['baohuang',true,[4],[3,2],[1]],['gouji',true,[5],[4,3,2],[1]],
    ['doudizhu',true,[],[1,2],[]],['gin',true,[],[1],[]]
  ];
  for(const [id,framed,left,top,right] of arrangements){
    const s=settlement(id,framed),n=left.length+top.length+right.length+1;
    const rows=Array.from({length:n},(_,i)=>({name:'玩家'+i,hand:[]}));
    for(let me=0;me<n;me++){
      s.show({rows,me,tiles:id==='mahjong'||id==='hebei'});
      for(const [area,offsets] of Object.entries({left,top,right,bottom:[0]})){
        assert.deepEqual(s.all('sd-'+area)[0].children.map(seat=>seat.dataset.seat),
          offsets.map(j=>(me+j)%n),id+' '+me+' '+area);
      }
    }
  }
});

test('结算 · 只展示余牌或最后一手，保留本局及累计分，下一局取消待显示的旧结算',()=>{
  const s=settlement('hearts'),E=adapters('hearts').E;
  const g={phase:'round',mode:'match',history:[{delta:[0,13]}],total:[6,20],hands:[[],[0]],front:[[36],[38]]};
  s.solo(g,E,['甲','乙']);s.solo(g,E,['甲','乙']);s.flush();
  assert.equal(s.body.length,1);
  assert.deepEqual(s.all('sd-piece').map(n=>n.innerHTML),[Cards.picture('♠Q'),Cards.picture('♣2')]);
  assert.deepEqual(s.all('sd-score').map(n=>n.children.map(b=>b.textContent)),[['甲','罚分 0','累计罚分 6'],['乙','罚分 13','累计罚分 20']]);
  s.close();
  s.solo(g,E);s.close();s.flush();
  assert.equal(s.body.length,0);
  s.solo(g,E);g.phase='play';s.flush();
  assert.equal(s.body.length,0);
});

test('结算 · 暗抢和中断不亮牌，访客等待房主，结算明细关闭后重复快照不重开',()=>{
  const s=settlement('douniu'),name=i=>'玩家'+i;
  const room={me:1,rev:10,host:false,game:{phase:'end',finish:'1 号位获胜',
    bull:{phase:'bid',players:[{cards:[null,null]},{cards:[{s:1,r:11}]}]}}};
  s.online(room,name);assert.equal(s.body.length,0);
  s.controls.again={textContent:'再来一局',click(){throw Error('访客不应发起下一局')}};
  s.controls.wait={textContent:'等待房主'};
  room.game.bull={phase:'over',players:[{cards:[{s:2,r:14}],chips:101,delta:1},{cards:[{s:3,r:2}],chips:99,delta:-1}]};
  room.rev++;s.online(room,name);
  assert.equal(s.body.length,1);
  assert.equal(s.all('sd-bottom')[0].children[0].dataset.seat,1);
  assert.equal(s.all('sd-nav')[0].children.length,1);
  assert.equal(s.all('sd-wait')[0].textContent,'等待房主');
  s.all('sd-nav')[0].children[0].click();s.online(room,name);
  assert.equal(s.body.length,0);
  room.host=true;s.online(room,name);
  assert.equal(s.all('sd-nav')[0].children.length,2);
  room.game.phase='play';s.online(room,name);
  assert.equal(s.body.length,0);
});

test('结算 · 二十四点只列一组原题，十三张与德州使用原牌号，合作桌未亮齐不补牌',()=>{
  const s=settlement('twentyfour'),name=i=>'第'+i+'席';
  const room={rev:2,game:{phase:'end',finish:'1 号位获胜',table:'24 = 24',
    board:{kind:'twentyfour',initial:[0,22,37,51].map(id=>({id}))}}};
  s.online(room,name);const dialog=s.body[0];s.online(room,name);
  assert.equal(s.body[0],dialog);
  assert.equal(s.all('sd-seat').length,0);
  assert.deepEqual(s.all('sd-piece').map(n=>n.innerHTML),['♠A','♥10','♣Q','♦K'].map(Cards.picture));
  const a=settlement('accord');
  room.game.board={kind:'accord',chips:[2,1,3],common:[5,6,7,8,9],shown:[{seat:1,cards:[10,11]}]};
  a.online(room,name);assert.equal(a.body.length,0);
  room.game.board.shown.push({seat:0,cards:[0,1]},{seat:2,cards:[12,13]});
  a.online(room,name);assert.equal(a.all('sd-piece').length,11);
  const thirteen=settlement('shisanzhang');
  thirteen.show({rows:[{hand:['♣2','♦A']}]});
  assert.deepEqual(thirteen.all('sd-piece').map(n=>n.innerHTML),[Cards.front(50),Cards.front(47)]);
  const h=settlement('holdem');
  h.online({rev:5,game:{phase:'end',showdown:[['K♠','A♥'],['Q♣','10♦']],center:[{cards:['2♥','9♠','J♣']},{cards:['K♠','A♥']}]}},name);
  assert.equal(h.all('sd-piece').length,7);
});

test('结算 · 德州本手净额与持有筹码分列，只有本人有本桌累计，补入另计',()=>{
  const s=settlement('holdem'),E=require('../release/public/holdem/engine.js');
  const hand=(stacks,ending,invested)=>{
    const players=ending.map((stack,i)=>({stack,total:i===2?10:205,cards:[i*2,i*2+1]}));
    s.solo({config:{stacks,invested},players,result:{delta:ending[0]-stacks[0]}},E,['甲','乙','丙'],{label:E.label});
    s.flush();
    return s.all('sd-score').map(n=>n.children.map(b=>b.textContent));
  };
  assert.deepEqual(hand([1000,1000,1000],[795,1208,990],1000),[
    ['甲','本手 -205','持有 795','累计 -205'],['乙','本手 +208','持有 1208'],['丙','本手 -10','持有 990']
  ]);
  assert.deepEqual(hand([795,1208,990],[900,1103,990],1000)[0],['甲','本手 +105','持有 900','累计 -100']);
  assert.deepEqual(hand([1000,2000,990],[1190,1810,990],2000)[0],['甲','本手 +190','持有 1190','累计 -810']);
  assert.deepEqual(hand([1000,1000,1000],[1200,800,1000],undefined)[0],['甲','本手 +200','持有 1200']);
  s.online({rev:1,game:{phase:'end',scores:[10,-10],showdown:[['A♠','Q♥'],['K♣','2♦']]}},i=>['甲','乙'][i]);
  assert.deepEqual(s.all('sd-score').map(n=>n.children.map(b=>b.textContent)),[['甲','本手 +10'],['乙','本手 -10']]);
});

test('结算 · 麻将同库画副露和手牌，暗牌没有正面字图',()=>{
  const s=settlement('hebei');
  const names=['一万','二万','三万','红中','东','发','白','春','兰'];
  s.solo({players:[{hand:[3,4,5,6],flowers:[7,8],melds:[{kind:'chi',t:0}],total:13}],result:{delta:[5]}},
    {label:i=>names[i]},['甲'],{tiles:true});s.flush();
  assert.equal(s.all('sd-meld').length,5);
  assert.deepEqual(s.all('mj-stone').map(n=>n.innerHTML),[0,1,2,7,8,3,4,5,6].map(i=>s.tiles.face(names[i])));
  s.show({rows:[{hand:['背']}],tiles:true});
  assert.equal(s.all('back').length,1);
  assert.equal(s.all('back')[0].innerHTML,undefined);
});

test('结算 · 双扣只展示服务端已公布的名次，过牌不作末手',()=>{
  const s=settlement('shuangkou');
  const game={phase:'end',finish:'3 号位头游 · 双扣',scores:[2,-2,2,-2],
    showdown:[[],['♠8'],[],['♥4']],front:[['小王'],[],['♦A'],[]],
    details:['红队 · 二游','蓝队 · 同负','红队 · 头游','蓝队 · 同负']};
  s.online({game,me:1,host:false,rev:10},i=>['甲','乙','丙','丁'][i]);
  const title=s.all('sd-report')[0].children[0].textContent;
  assert.equal(title,'丙头游 · 双扣');
  const notes=s.all('sd-name').flatMap(el=>el.children.map(c=>c.textContent)).join(' ');
  assert.equal((notes.match(/同负/g)||[]).length,2);
  assert.equal((notes.match(/最后一手/g)||[]).length,2);
  assert.doesNotMatch(notes,/三游|末游/);
  assert.equal(s.all('sd-piece').length,4);
});

test('结算 · 惠斯特同时标明墩数、本副所得和整场累计',()=>{
  const s=settlement('whist'),e=adapters('whist').E;
  s.solo({phase:'deal',mode:'long',hands:[[],[],[],[]],front:[[1],[14],[27],[40]],
    tricks:[8,5],total:[4,3],history:[{}]},e,['甲','乙','丙','丁']);s.flush();
  const rows=s.all('sd-score').map(n=>n.children.map(b=>b.textContent));
  assert.deepEqual(rows[0],['甲','8 墩 · +2 分','累计 4']);
  assert.deepEqual(rows[1],['乙','5 墩 · +0 分','累计 3']);
});

test('结算 · 炒地皮按两地桌规显示结算后的队伍级数，不把闲家抓分当级别',()=>{
  const s=settlement('chao',true),E=adapters('chao').E;
  for(const region of ['river','garden']){
    const {target,step}=E.regions[region];
    for(const [score,levels,expected] of [
      [target,[10,11],['10 级','J 级']],
      [target+step,[12,12],['Q 级','K 级']],
      [step,[13,2],['A 级','2 级']],
      [0,[14,10],['升过 A','10 级']]
    ]){
      const g={phase:'done',region,score,levels,dealer:0,long:true,bottom:[],hands:[[],[],[],[]]};
      g.result=E.settle(g,{win:0,table:[{cards:[0]}]});
      s.solo(g,E,['南','东','北','西']);s.flush();
      assert.deepEqual(s.all('sd-score').map(row=>row.children.map(n=>n.textContent)),
        ['南','东','北','西'].map((name,i)=>[name,expected[i%2]]));
      assert.equal(g.score,score);
      assert.equal(g.result.total,score);
    }
  }
});

test('结算 · 炒地皮联机逐席保留原级数，换座后仍按 2 到 A 或升过 A 显示',()=>{
  const s=settlement('chao',true),E=adapters('chao').E;
  for(let level=2;level<=17;level++){
    const scores=Object.freeze([level,10,level,10]),me=level%4;
    s.online({me,rev:level,game:{phase:'end',scores,showdown:[[],[],[],[]]}},i=>'席'+i);
    assert.deepEqual(s.all('sd-score').map(row=>row.children.map(n=>n.textContent)),
      [0,1,2,3].map(offset=>{
        const i=(me+offset)%4,n=scores[i];
        return ['席'+i,n>14?'升过 A':E.ranks[n]+' 级'];
      }));
  }
});

test('结算 · 升级拖拉机七套桌规保留闲家抓分和抠底分，按结算后两队级数展示',()=>{
  const s=settlement('tractor',true),T=adapters('tractor').E;
  const level=n=>n>14?'过 A':T.pip(n)+' 级';
  for(let table=0;table<T.tables.length;table++){
    const g=T.deal(table,true,107+table,table===6?[14,14]:[10,12],0,5);
    while(!g.result)T.move(g,T.suggest(T.view(g)));
    const {captured,result:r}=g,summary=JSON.stringify(r);
    s.solo(g,T,T.seats);s.flush();
    assert.deepEqual(s.all('sd-score').map(row=>row.children.map(n=>n.textContent)),
      T.seats.map((name,i)=>[name,level(r.levels[i%2])]));
    assert.equal(g.captured,captured);
    assert.equal(JSON.stringify(g.result),summary);
    assert.equal(r.total,captured+r.base*r.mult);
  }
});

test('结算 · 升级拖拉机联机直接读取四席级数，跨过 A 后不误作大小王',()=>{
  const s=settlement('tractor',true);
  for(const [rev,[a,b,left,right]] of [[2,10,'2 级','10 级'],[11,12,'J 级','Q 级'],
    [13,14,'K 级','A 级'],[15,16,'过 A','过 A'],[20,14,'过 A','A 级']].entries()){
    const game={phase:'end',scores:Object.freeze([a,b,a,b]),showdown:[[],[],[],[]],status:'本副结算 · 闲家 120 分'};
    s.online({game,rev,me:1,host:false},i=>'席'+i);
    assert.deepEqual(s.all('sd-score').map(row=>row.children.map(n=>n.textContent)),
      [['席1',right],['席2',left],['席3',right],['席0',left]]);
    assert.equal(game.status,'本副结算 · 闲家 120 分');
  }
});

test('结算 · 找朋友以 0 对应 2，奉贤红五星只按积分，不把抓分或负值当级牌',()=>{
  const s=settlement('pengyou',true),E=adapters('pengyou').E;
  const names=['南','东','东北','西北','西'],hand=names.map(()=>[]);
  for(const [mode,rule] of Object.entries(E.tables)){
    const levels=Object.freeze(rule.red?[-16,2,12,13,30]:[0,8,9,12,13]);
    const expected=rule.red?['-16 分','2 分','12 分','13 分','30 分']:['2 级','10 级','J 级','A 级','过 A'];
    const g={rule,hands:hand,bank:[35,40,65,20,40],result:{levels,score:125}};
    s.solo(g,E,names);s.flush();
    assert.deepEqual(s.all('sd-score').map(n=>n.children[1].textContent),expected,mode);
    const benches=names.map(()=>({scoreUnit:rule.red?'分':'级'}));
    s.online({me:2,rev:mode,game:{phase:'end',showdown:hand,scores:levels,benches}},i=>names[i]);
    assert.deepEqual(s.all('sd-score').map(n=>n.children[1].textContent),
      expected.slice(2).concat(expected.slice(0,2)),mode);
  }
});

test('结算 · 炸金花单机与联机区分本手净额和持有筹码，未下发净额时不推算',()=>{
  const s=settlement('zhajinhua'),name=i=>['甲','乙'][i];
  const expected=[['甲','本手 +3','持有 206'],['乙','本手 -3','持有 394']];
  const rows=()=>s.all('sd-score').map(n=>n.children.map(c=>c.textContent));
  s.show({rows:[{hand:[],name:'甲',score:3,total:206},{hand:[],name:'乙',score:-3,total:394}]});
  assert.deepEqual(rows(),expected);
  const game={phase:'end',scores:Object.freeze([206,394]),board:{kind:'showdown',hands:[
    {cards:[{s:0,r:14}],delta:3},{cards:[{s:1,r:13}],delta:-3}]}};
  s.online({rev:1,me:1,game},name);
  assert.deepEqual(rows(),expected.slice().reverse());
  for(const p of game.board.hands)delete p.delta;
  s.online({rev:2,me:0,game},name);
  assert.deepEqual(rows(),[['甲','持有 206'],['乙','持有 394']]);
});

test('结算 · 锄大地按各座本局罚分显示，零罚分保留，联赛才有累计罚分',()=>{
  const s=settlement('chudi',true),names=['南','东','北','西'];
  const scores=Object.freeze([0,8,20,39]),hands=names.map(()=>[]);
  const game={phase:'end',scores,showdown:hands,benches:names.map(()=>({scoreUnit:'罚分'}))};
  const rows=view=>view.all('sd-score').map(n=>n.children.map(c=>c.textContent));
  for(let me=0;me<4;me++){
    s.online({me,rev:me,game},i=>names[i]);
    assert.deepEqual(rows(s),names.map((_,j)=>{
      const i=(me+j)%4;
      return [names[i],'罚分 '+scores[i]];
    }));
  }
  const plain=names.map((name,i)=>[name,'罚分 '+scores[i]]);
  s.solo({hands,bill:scores.map(points=>({points}))},adapters('chudi').E,names);s.flush();
  assert.deepEqual(rows(s),plain);
  s.solo({hands,bill:scores.map(points=>({points})),limit:8,past:[{points:[7,0,1,2]}],winner:0},adapters('chudi').E,names);s.flush();
  assert.deepEqual(rows(s),plain.map((r,i)=>r.concat('累计罚分 '+[7,8,21,41][i])));
  const h=settlement('other',true);
  h.online({me:0,rev:1,game},i=>names[i]);
  assert.deepEqual(rows(h),names.map((name,i)=>[name,scores[i]]));
});

test('结算 · 刨幺双飞可由抓分较少的一队获胜，长赛另列累计星数',()=>{
  const s=settlement('paoyao',true),E=adapters('paoyao').E;
  const names=['南','东','北','西'];
  const g={goal:6,hands:[[],[],[],[]],score:[100,25],tally:[3,2],
    result:{winner:1,reason:'双飞出清',award:1}};
  s.solo(g,E,names);s.flush();
  const rows=()=>s.all('sd-score').map(row=>row.children.map(n=>n.textContent));
  assert.deepEqual(rows(),names.map((name,i)=>i%2?
    [name,'抓 25 分','本局 +1 星','累计 2 星']:[name,'抓 100 分','本局 +0 星','累计 3 星']));
  s.solo({...g,goal:1,score:[0,140],tally:[0,4],result:{winner:1,award:4}},E,names);s.flush();
  assert.deepEqual(rows()[0],['南','抓 0 分','本局 +0 星']);
  assert.deepEqual(rows()[1],['东','抓 140 分','本局 +4 星']);
});

test('结算 · 刨幺联机按原座展示抓分和本局星数，不推算或显示跨局累计',()=>{
  const s=settlement('paoyao',true),names=['南','东','北','西'];
  const game={phase:'end',showdown:names.map(()=>[]),scores:Object.freeze([80,90,80,90]),
    benches:names.map((_,i)=>({scoreUnit:'抓分',starGain:i%2}))};
  s.online({me:1,rev:1,game},i=>names[i]);
  assert.deepEqual(s.all('sd-score').map(row=>row.children.map(n=>n.textContent)),[
    ['东','抓 90 分','本局 +1 星'],['北','抓 80 分','本局 +0 星'],
    ['西','抓 90 分','本局 +1 星'],['南','抓 80 分','本局 +0 星']
  ]);
  s.online({me:0,rev:2,game:{...game,benches:undefined}},i=>names[i]);
  assert.deepEqual(s.all('sd-score')[0].children.map(n=>n.textContent),['南','抓 80 分']);
});

test('结算 · 跑得快六局联赛逐局按净分与累计分显示，短局和联机只标本局',()=>{
  const s=settlement('pdk',true),E=adapters('pdk').E,names=['青舟','赤鲤','白鹭'];
  const rows=()=>s.all('sd-score').map(row=>row.children.map(n=>n.textContent));
  const points=n=>(n>0?'+':'')+n+' 分';
  const series=E.start('classic',{},6,2026),sum=[0,0,0];
  for(let round=0;round<6;round++){
    if(round)assert.ok(E.next(series,2026+round));
    const g=series.rounds.at(-1);
    for(let j=0;j<144&&!g.result;j++)assert.ok(E.play(g,E.bot(E.view(g))));
    const delta=g.result.delta;
    delta.forEach((n,i)=>sum[i]+=n);
    s.solo(g,E,names,{totals:E.totals(series)});s.flush();
    assert.deepEqual(rows(),names.map((name,i)=>[name,'本局 '+points(delta[i]),'累计 '+points(sum[i])]));
  }
  const g=E.start('short',{},1,30).rounds[0];
  for(let j=0;j<144&&!g.result;j++)assert.ok(E.play(g,E.bot(E.view(g))));
  s.solo(g,E,names);s.flush();
  assert.deepEqual(rows(),names.map((name,i)=>[name,'本局 '+points(g.result.delta[i])]));
  s.online({me:2,rev:1,game:{phase:'end',showdown:[[],[],[]],scores:[8,0,-8]}},i=>names[i]);
  assert.deepEqual(rows(),[['白鹭','本局 -8 分'],['青舟','本局 +8 分'],['赤鲤','本局 0 分']]);
});

const scoreLines=s=>s.all('sd-score').map(line=>line.children.map(c=>c.textContent));
test('结算 · 个人积分只用结算值，短局不重复累计，首局同分的长赛仍标累计',()=>{
  const names=['甲','乙','丙','丁'],hands=names.map(()=>[]),delta=[7,-9,2,0],total=[7,4,-11,0];
  for(const [id,state,league] of [
    ['qianfen',{history:[{rows:delta.map(gain=>({gain,caught:20}))}],scores:total},{target:1000}],
    ['redten',{history:[{delta}],total},{limit:6}],
    ['fiftyone',{result:{earned:delta,total,raw:[2,3,4,5]}},{options:{goal:100}}],
    ['shangyou',{results:[{points:delta}],totals:total},{long:true}],
    ['zhengfen',{result:{score:delta},totals:total},{target:500}],
    ['zhaojia',{result:{delta,total:75},scores:total},{length:6}],
    ['sandayi',{result:{delta},totals:total},{limit:8}],
    ['dgg',{result:{delta,totals:total}},{config:{limit:5}}],
    ['baohuang',{delta,total},{config:{rounds:5}}],
    ['shuangkou',{result:{delta},scores:total},{total:8}],
    ['doudizhu',{result:{delta},scores:total},{rounds:6}],
    ['gongzhu',{history:[{delta,raw:[0,0,0,0]}],total},{long:true}]
  ]){
    const s=settlement(id,true),solo=opts=>{
      s.close();s.solo({...state,hands,...opts},{},names);s.flush();return scoreLines(s);
    };
    const short=names.map((name,i)=>[name,'本局 '+['+7','-9','+2','0'][i]+' 分']);
    assert.deepEqual(solo({}),short,id);
    assert.deepEqual(solo(league),short.map((r,i)=>r.concat('累计 '+['+7','+4','-11','0'][i]+' 分')),id);
    s.online({me:0,rev:2,game:{phase:'end',showdown:hands,scores:delta}},i=>names[i]);
    assert.deepEqual(scoreLines(s),short,id);
  }
  for(const [id,state] of [['wakeng',{delta}],['daban',{result:{points:delta}}]]){
    const s=settlement(id,true);
    s.solo({...state,hands},{},names);s.flush();
    assert.deepEqual(scoreLines(s)[1],['乙','本局 -9 分']);
  }
});

test('结算 · 五十K 采用队伍结算分，红蓝联机按本人所在队在前，成绩不按人数重复',()=>{
  const s=settlement('wsk',true),names=['甲','乙','丙','丁'],hands=names.map(()=>[]);
  for(const long of [true,false]){
    s.solo({hands,o:{long},bank:[5,15,10,20],result:{gain:[120,-20],total:[330,80]}},{},names);s.flush();
    assert.deepEqual(scoreLines(s),long?
      [['我方','本局 +120 分','累计 +330 分'],['对方','本局 -20 分','累计 +80 分']]:
      [['我方','本局 +120 分'],['对方','本局 -20 分']]);
  }
  const game={phase:'end',showdown:hands,scores:[120,-20,120,-20]};
  s.online({me:1,rev:1,game},i=>names[i]);
  assert.deepEqual(scoreLines(s),[['蓝队','本局 -20 分'],['红队','本局 +120 分']]);
  assert.equal(s.all('sd-seat').length,4);
  for(const seat of s.all('sd-seat'))assert.equal(seat.children[0].children[0].textContent,seat.dataset.seat%2?' · 蓝队':' · 红队');
});

test('结算 · 够级取联邦积分，争上游和拱猪仅组队桌合并，整千翻正取最终分',()=>{
  const names=['甲','乙','丙','丁','戊','己'],hands=names.map(()=>[]);
  const E=adapters('gouji').E,s=settlement('gouji',true);
  const order=[0,2,4,1,3,5],mode='quick',result={...E.score(order,mode),order};
  const g={mode,result,hands,orders:[[1,3,5,4,2,0]],limit:3};
  s.solo(g,E,names);s.flush();
  assert.deepEqual(scoreLines(s),['海青','霞红'].map((n,i)=>[n,'本局 '+(result.earned[i]?'+':'')+result.earned[i]+' 分','累计 +'+E.total(g)[i]+' 分']));
  const y=settlement('shangyou',true);
  y.online({opts:{mode:'hai'},me:3,rev:2,game:{phase:'end',showdown:hands,scores:[0,3,0,3,0,3]}},i=>names[i]);
  assert.deepEqual(scoreLines(y),[['潮队','本局 +3 分'],['舟队','本局 0 分']]);
  const p=settlement('gongzhu',true);
  p.solo({hands:hands.slice(0,4),long:true,mode:'swap',history:[{delta:[-20,0,0,0]}],total:[1000,10,20,30]},{},names);p.flush();
  assert.deepEqual(scoreLines(p)[0],['甲','本局 -20 分','累计 +1000 分']);
  p.solo({hands:hands.slice(0,4),mode:'team',history:[{delta:[-80,20,-80,20]}]},{},names);p.flush();
  assert.deepEqual(scoreLines(p),[['南北队','本局 -80 分'],['东西队','本局 +20 分']]);
});

test('结算 · 整场积分、本手净额与罚分按不同规则展示，联机不外推累计',()=>{
  const names=['甲','乙'],hands=[[],[]],scores=[26,0];
  for(const [id,mode] of [['gin',{mode:'match'}],['eights',{goal:100}],['cribbage',{}],['hearts',{mode:'quick'}]]){
    const s=settlement(id,true);
    s.solo({hands,...mode,...(id==='cribbage'?{score:scores}:id==='hearts'?{history:[{delta:scores}],total:scores}:{scores})},{},names);s.flush();
    assert.deepEqual(scoreLines(s)[0],['甲',id==='hearts'?'罚分 26':id==='cribbage'?'全场 26 分':'累计 26 分']);
    s.online({me:0,rev:2,game:{phase:'end',showdown:hands,scores}},i=>names[i]);
    assert.deepEqual(scoreLines(s)[1],['乙',id==='hearts'?'罚分 0':id==='cribbage'?'全场 0 分':'本局 0 分']);
  }
  const d=settlement('douniu'),players=[{delta:-5,chips:50,cards:[]},{delta:5,chips:-50,cards:[]}];
  d.solo({players},{},names);d.flush();
  assert.deepEqual(scoreLines(d)[0],['甲','本手 -5 分','累计 +50 分']);
  d.online({me:1,rev:1,game:{phase:'end',bull:{phase:'over',players}}},i=>names[i]);
  assert.deepEqual(scoreLines(d)[0],['乙','本手 +5 分','累计 -50 分']);
});
