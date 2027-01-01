'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'../release/public/klondike');
const file=name=>fs.readFileSync(path.join(root,name),'utf8');
const E=require(path.join(root,'engine.js'));
const full={mode:'full',draw:1,id:0};
const short={mode:'short',draw:1,id:0};

function check(s) {
  const all=[...s.stock,...[...E.sources].flatMap(k=>s[k])];
  assert.equal(all.length,52);
  assert.equal(new Set(all).size,52);
  for(const k of E.tabs){
    assert.ok(!s[k].length?s.down[k-1]===0:s.down[k-1]<s[k].length);
    for(let i=s.down[k-1]+1;i<s[k].length;i++)assert.ok(E.fits(s[k][i],s[k][i-1]));
  }
  for(const [j,k] of [...E.bases].entries())s[k].forEach((c,i)=>assert.equal(c,13*j+i));
}
test('七列发牌、明暗数量、同种子可重开，模式与牌号有边界',()=>{
  const g=E.create(full);
  check(g.state);
  assert.equal(E.hidden(g.state),21);
  assert.equal(g.state.stock.length,24);
  for(const k of E.tabs)assert.equal(g.state[k].length,+k);
  const original=E.key(g.state);
  assert.ok(E.play(g,'37'));
  assert.equal(E.hidden(g.state),20);
  assert.equal(E.key(E.create(full).state),original);
  for(const x of [{id:-1},{id:40},{id:1.1},{mode:'__proto__'},{draw:2},{draw:'1'},{mode:'short',id:12}])
    assert.throws(()=>E.create({...full,...x}));
  assert.throws(()=>E.deal(0,1));
  assert.throws(()=>E.create({mode:'free',id:2**32,draw:1}));
  assert.throws(()=>E.daily('2026-02-30'));
});
test('同色不可叠、点数必须相差一、空列仅限 K，允许拆叠和整列',()=>{
  const g=E.create(short), s=g.state;
  assert.ok(E.fits(21,9));
  assert.ok(!E.fits(8,9));
  assert.ok(!E.fits(20,9));
  assert.ok(!E.fits(11,undefined));
  assert.ok(E.fits(12,undefined));
  assert.equal(E.transfer(s,'1','3',0),null);
  assert.equal(E.transfer(s,'1','2',1),null);
  assert.equal(E.transfer(s,'7','1',0),null);
  assert.equal(E.transfer(s,'1','3',1).count,3);
  assert.ok(E.play(g,'13'));
  assert.deepEqual(g.state[3],[25,11,23,9]);
  check(g.state);
  assert.ok(E.undo(g));
  assert.ok(E.play(g,'12'));
  assert.equal(g.state[1].length,0);
  assert.deepEqual(g.state[2],s[1]);
  for(const bad of [null,undefined,'','XX','42a','ww','0c','73','2w','1a'])assert.ok(!E.play(g,bad));
});
test('按花色逐级回收，允许回退，不能偷取非顶牌',()=>{
  const s=E.deal(1,1);
  s.w=[13,0]; s[1]=[14];
  assert.equal(E.transfer(s,'w','b',0),null);
  assert.equal(E.move(s,'wb'),null);
  assert.equal(E.move(s,'1b'),null);
  const n=E.move(s,'wa');
  assert.deepEqual(n.a,[0]);assert.deepEqual(n.w,[13]);
  assert.equal(E.move(n,'ab'),null);
  assert.deepEqual(E.move(n,'a1')[1],[14,0]);
});
test('翻一张与翻三张，空牌堆重发按原顺序，末包不足时不补齐',()=>{
  for(const d of [1,3]){
    const s=E.deal(37,d);
    let p=E.move(s,'.');
    assert.deepEqual(p.w,s.stock.slice(-d).reverse());
    while(p.stock.length)p=E.move(p,'.');
    assert.equal(p.w.length,24);
    const reset=E.move(p,'.');
    assert.equal(reset.turns,1);
    assert.equal(E.key(reset),E.key(s));
  }
  const s=E.deal(39,3);
  s.stock=[9,21,0,13];
  const n=E.move(E.move(s,'.'),'.');
  assert.equal(E.top(n.w),9);
  assert.equal(n.stock.length,0);
  s.stock=[3,21,39,13,0];
  const p=E.move(E.move(s,'.'),'wd');
  assert.ok(p);
  const reset=E.move(E.move(p,'.'),'.');
  assert.deepEqual(reset.stock,[3,21,13,0]);
  assert.equal(E.top(E.move(reset,'.').w),21);
});
test('首题教学恰好两步解锁收尾，预演不改动局面，胜后锁定',()=>{
  const g=E.create(short);
  assert.equal(E.banked(g.state),36);
  assert.equal(E.finish(g.state),null);
  for(const code of ['w1','71']){
    assert.equal(E.hint(g).code,code);
    assert.ok(E.play(g,code));
  }
  const before=E.key(g.state), line=E.finish(g.state);
  assert.equal(line.length,16);
  assert.equal(E.key(g.state),before);
  for(const code of line)assert.ok(E.play(g,code));
  assert.ok(E.won(g.state));assert.equal(E.score(g),262);
  assert.equal(E.hint(g),null);
  assert.ok(!E.undo(g));assert.ok(!E.play(g,'a1'));
  assert.equal(E.decode(E.encode(g)),null);
});
test('精选 80 个完整局及 24 个残局全部逐步验证解法',()=>{
  let count=0;
  for(const draw of [1,3])for(const mode of ['short','full']){
    const size=E.size(mode,draw);
    assert.equal(size,mode==='short'?12:40);
    for(let id=0;id<size;id++){
      const g=E.create({mode,draw,id});
      check(g.state);
      if(mode==='short'){assert.ok(E.banked(g.state)>0);assert.equal(E.finish(g.state),null)}
      while(!E.won(g.state)){
        const h=E.hint(g);
        assert.ok(h?.proof);
        assert.equal(E.stuck(g.state),false,`${mode} ${draw}/${id} step ${g.moves.length}`);
        assert.ok(E.play(g,h.code));
        assert.ok(g.moves.length<=180);
        if(g.moves.length%16===0)check(g.state);
      }
      check(g.state);count++;
    }
  }
  assert.equal(count,104);
});
test('每日固定轮换，不能篡改日期对应的翻法和牌号；随机有死局',()=>{
  const a=E.daily('2026-12-19'),b=E.daily('2026-12-20');
  assert.notEqual(a.draw,b.draw);
  assert.deepEqual(E.daily(a.date),a);
  assert.throws(()=>E.create({...a,id:(a.id+1)%40}));
  assert.ok(E.hint(E.create(a)).proof);
  const s=E.create({mode:'free',draw:3,id:67}).state;
  assert.ok(E.stuck(s));
  assert.ok(!E.stuck(E.create(full).state));
  assert.equal(E.finish(s),null);
  assert.equal(E.hint(E.create({mode:'free',draw:3,id:67})),null);
});
test('死局排除可重发的翻一和翻三，识别只能在回收位与牌列间循环的局面',()=>{
  for(const draw of [1,3]){
    let s=E.deal(6,draw);
    while(s.stock.length)s=E.move(s,'.');
    assert.equal(E.suggest(s).length,0);
    assert.equal(E.stuck(s),false);
  }
  const s=E.move(E.deal(231,3),'4c'),before=JSON.stringify(s);
  assert.equal(E.stuck(s),true);
  assert.equal(JSON.stringify(s),before);
  const n=E.move(s,'c7');
  assert.equal(E.stuck(n),true);
  assert.equal(E.key(E.move(n,'7c')),E.key(s));
});
test('逐步重放进度、撤销、积分、拒绝损坏或超限的存档',()=>{
  const g=E.create(E.daily('2026-12-19'));
  for(let i=0;i<40;i++)assert.ok(E.play(g,E.hint(g).code));
  g.hints=2;g.seconds=330;
  assert.ok(E.undo(g));
  const raw=E.encode(g), loaded=E.decode(raw);
  assert.deepEqual(loaded.state,g.state);
  assert.equal(E.score(loaded),E.score(g));
  assert.equal(loaded.seconds,330);assert.equal(loaded.hints,2);
  assert.ok(E.undo(loaded));assert.equal(loaded.undos,2);
  assert.deepEqual(loaded.state,g.states.at(-2));
  assert.equal(E.decode('bad'),null);
  for(const diff of [{v:0},{hints:'5'},{undos:-1},{seconds:1e30},{spec:{}},{log:'aa'},{log:'.'.repeat(40001)},{log:'a'}])
    assert.equal(E.decode(JSON.stringify({...JSON.parse(raw),...diff})),null);
});
test('页面入口顺序、隔离脚本、原创牌面与封面格式',()=>{
  const html=file('index.html');
  assert.ok(html.includes('<title>纸牌接龙</title>'));
  assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
  assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"[^>]*><\/script>/g)].map(m=>m[1]),
    ['/chat.js','/solo.js','deals.js','engine.js','/gdy/rules.js','/gdy/cards.js','faces.js','game.js']);
  assert.ok(!/\son\w+=|https?:\/\//i.test(html));
  assert.ok(html.includes('href="/"'));
  const cover=file('cover.svg');
  assert.match(cover,/viewBox="0 0 1200 900"/);
  assert.doesNotMatch(cover,/<text|<image|<script/);
  const {Cards}=cardScripts();
  assert.equal(new Set(Array.from({length:53},(_,i)=>Cards.legacy(i))).size,53);
  for(const name of fs.readdirSync(root))assert.match(name,/^[a-z]+\.(html|css|js|svg)$/);
});
function cardScripts(){
  const ctx=vm.createContext({Klondike:E});
  for(const name of ['../gdy/rules.js','../gdy/cards.js','faces.js'])vm.runInContext(file(name),ctx);
  return vm.runInContext('({Cards,KlondikeFaces})',ctx);
}
test('矮横屏登录只左移纸牌接龙的可见面板，给主角双眼留出空间',()=>{
  const css=file('../online.css');
  const scope='body[data-table-entry] #gate > #roomCover[src="/art/klondike-cover.webp"] + #entry.roomPanel.login:not([hidden])';
  const start=css.indexOf(scope);
  assert.notEqual(start,-1,'缺少纸牌接龙专用登录规则');
  const media=css.slice(css.lastIndexOf('@media',start),start).replace(/\s/g,'');
  assert.equal(media,'@media(min-width:761px)and(max-width:880px)and(max-height:430px)and(orientation:landscape){');
  const rule=css.slice(start+scope.length,css.indexOf('}',start)+1);
  const margin=rule.match(/^\s*\{\s*margin-left:\s*([\d.]+)vw;\s*\}$/);
  assert.ok(margin,'只允许改变登录面板左边距');
  // 入口内边距 2vw，面板宽 376px。左侧避开返回按钮，右侧止于原画眼角之前。
  for(const w of [761,844,880]){
    const left=w*(2+Number(margin[1]))/100;
    assert.ok(left>=w*.04+106,`${w}px 下登录面板不能压住返回按钮圆角`);
    assert.ok(left+376<=w*.68-4,`${w}px 下登录面板不能遮挡主角眼角`);
  }
});
test('全部 52 张明牌直接使用干瞪眼牌面，牌背不暴露牌值',()=>{
  const {Cards,KlondikeFaces:F}=cardScripts();
  const order=['3','4','5','6','7','8','9','10','J','Q','K','A','2'];
  for(let c=0;c<52;c++){
    const r=['A','2','3','4','5','6','7','8','9','10','J','Q','K'][c%13];
    const suit=Math.floor(c/13),ref=Cards.front(order.indexOf(r)*4+suit);
    assert.ok(F.front(c).includes(ref));
    assert.equal(F.fromLabel('♠♥♣♦'[suit]+r),F.front(c));
    assert.ok(F.front(c,.28).includes(ref));
    assert.ok(ref.includes('aria-label="'+['黑桃','红桃','梅花','方块'][suit]+r+'"'));
    assert.equal(ref.includes('class="court"'),['J','Q','K'].includes(r));
  }
  assert.ok(F.back.includes(Cards.back));
  assert.doesNotMatch(F.back,/avatar|data-id|<text|王|[♠♥♣♦]|gdy-face/);
});
test('牌库与暗牌共用蓝金牌背，翻牌后无多余牌背或隐藏正面',()=>{
  const {$,key}=harness();
  assert.ok(file('index.html').includes('href="/gdy/cards.css"'));
  assert.doesNotMatch(file('faces.css'),/\.k-back::?before|repeating-linear-gradient|#cf4831|#931f20|[♠♥♣♦]/i);
  $.full.onclick();
  const count=()=>($.board.innerHTML.match(/<gdy-back\b/g)||[]).length;
  assert.equal(count(),22);
  const {back}=cardScripts().KlondikeFaces;
  for(const el of $.board.innerHTML.matchAll(/<div class="tile covered"[^>]*>(.*?)<\/div>/g)){
    assert.equal(el[1],back);
  }
  key('3');key('7');
  assert.equal(count(),21);
  key('u');
  assert.equal(count(),22);
  for(let i=0;i<24;i++)key(' ');
  assert.equal(count(),21);
  key(' ');
  assert.equal(count(),22);
});
// Exercise event wiring in Node with isolated in-memory controls and storage.
// No user data, browser, timers, sockets or real audio involved.
function harness({denied=false}={}){
  class Control {
    constructor(){
      this.children=[];this.dataset={};this.events={};
      this.classList=new Set();
      this.classList.remove=(...names)=>names.forEach(name=>this.classList.delete(name));
      this.style={setProperty(k,v){this[k]=v}};this.clientWidth=1240;this.clientHeight=760;
    }
    get childElementCount(){return this.children.length}
    append(b){this.children.push(b)}
    replaceChildren(){this.children=[]}
    addEventListener(k,fn){this.events[k]=fn}
    setAttribute(k,v){this[k]=v}
    querySelector(){return this.child??=new Control()}
    querySelectorAll(){return []}
    showModal(){this.open=true}
    close(){this.open=false}
    closest(){return null}
    hasPointerCapture(){return false}
    setPointerCapture(){}
    getBoundingClientRect(){return {left:0,top:0}}
  }
  const $=Object.fromEntries([...file('index.html').matchAll(/\bid="(\w+)"/g)].map(m=>[m[1],new Control()]));
  $.menu.parentElement=new Control();
  $.switch.children=[1,3].map(draw=>Object.assign(new Control(),{dataset:{draw}}));
  const window=new Control(),document=new Control(),data=new Map(),timers=new Map();
  $.board.querySelectorAll=selector=>Object.values($).map(el=>el.child).filter(el=>
    el&&selector.split(',').some(cls=>el.classList.has(cls.slice(1))));
  let timer=0;
  document.createElement=()=>new Control();
  document.getElementById=id=>{
    if(/^pile[1-7abcdw]$|^stock$/.test(id))return $[id]??=new Control();
    assert.ok($[id],'missing '+id);return $[id];
  };
  window.Klondike=E;
  window.ArcadeSolo={active(v){window.playing=v}};
  const localStorage={
    getItem(k){if(denied)throw Error();return data.get(k)??null},
    setItem(k,v){if(denied)throw Error();data.set(k,v)},
    removeItem(k){if(denied)throw Error();data.delete(k)}
  };
  vm.runInNewContext(file('game.js'),{window,document,localStorage,...cardScripts(),setInterval(){},
    setTimeout(fn){timers.set(++timer,fn);return timer},clearTimeout(k){timers.delete(k)}});
  const action=text=>{
    const b=$.actions.children.find(x=>x.textContent===text);
    assert.ok(b,'missing action '+text);b.onclick();
  };
  const tick=()=>{const [k,fn]=timers.entries().next().value;timers.delete(k);fn()};
  const key=key=>window.events.keydown({key,target:$.board,preventDefault(){}});
  const tap=(pile,at)=>$.board.events.click({detail:1,target:{closest:selector=>
    !pile?null:selector==='button'?{dataset:{at}}:{dataset:{pile}}}});
  return {$,window,document,action,tick,key,timers,data,Control,tap};
}
test('完整首局误点回收位或不匹配的明牌后保留来源与合法目标，可直接改点第七列',()=>{
  const {$,tap,data}=harness();
  $.full.onclick();
  const before=data.get('klondike.v1.run.full1');
  tap('3',2);
  for(const [pile,at,reason] of [['a',undefined,/从 A/],['4',3,/红黑/]]){
    tap(pile,at);
    assert.match($.tip.textContent,reason);
    assert.ok($.pile3.child.classList.has('mark'));
    assert.ok($.pile7.child.classList.has('target'));
    assert.equal(data.get('klondike.v1.run.full1'),before);
  }
  tap('7',6);
  assert.deepEqual(E.decode(data.get('klondike.v1.run.full1')).moves,['37']);
  assert.equal(Number($.score.textContent),9);
  assert.equal($.board.querySelectorAll('.mark,.target').length,0);
});
test('空列误点保留整叠，点空白或 Esc 取消，重选后仍能再点快捷移牌',()=>{
  const {$,tap,key,data}=harness();
  $.short.onclick();
  tap('1',1);tap('2');
  assert.match($.tip.textContent,/空列.*K/);
  assert.match($.tip.textContent,/取消/);
  tap('3',0);
  assert.deepEqual(E.decode(data.get('klondike.v1.run.short1')).moves,['13']);
  key('u');
  for(const cancel of [()=>tap(),()=>key('Escape')]){
    tap('1',1);tap('2');cancel();
    assert.equal($.board.querySelectorAll('.mark,.target').length,0);
    assert.ok(!$.sheet.open);
  }
  tap('1',1);tap('1',1);
  assert.deepEqual(E.decode(data.get('klondike.v1.run.short1')).moves,['13']);
});
test('拖错落点清除拖影，保留选牌并可点按合法目标完成',()=>{
  const {$,document,window,key,data,Control}=harness();
  $.full.onclick();
  const b=new Control();
  b.isConnected=true;b.dataset.at='2';b.parentElement={dataset:{pile:'3'}};
  $.board.events.pointerdown({target:{closest:()=>b},button:0,isPrimary:true,pointerId:3,clientX:1,clientY:1});
  $.board.events.pointermove({pointerId:3,clientX:30,clientY:9});
  document.elementFromPoint=()=>({closest:()=>({dataset:{pile:'a'}})});
  window.events.pointerup({pointerId:3,clientX:30,clientY:9});
  assert.equal($.ghost.hidden,true);
  assert.equal($.ghost.childElementCount,0);
  assert.ok($.pile3.child.classList.has('mark'));
  assert.ok($.pile7.child.classList.has('target'));
  key('7');
  assert.deepEqual(E.decode(data.get('klondike.v1.run.full1')).moves,['37']);
});
test('死局提示不会被点牌覆盖，不强制结束，开局无步可撤时提示重新洗牌',()=>{
  const {$,data,key,action}=harness();
  const g=E.create({mode:'free',draw:3,id:67});
  data.set('klondike.v1.run.free3',E.encode(g));
  $.switch.children[1].onclick();$.free.onclick();
  assert.match($.tip.textContent,/死局.*重新洗牌/);
  assert.doesNotMatch($.tip.textContent,/撤销/);
  assert.equal($.undo.disabled,true);
  assert.equal($.hint.disabled,true);
  key('1');key('1');
  assert.match($.tip.textContent,/死局/);
  assert.ok(!$.sheet.open);
  key(' ');
  assert.match($.tip.textContent,/死局.*重新洗牌/);
  $.restart.onclick();action('取消');
  assert.match($.tip.textContent,/死局/);
  $.menu.onclick();$.full.onclick();
  assert.doesNotMatch($.tip.textContent,/死局/);
  assert.ok(!data.has('klondike.v1.records'));
});
test('移牌陷入死局后仍能撤销，撤销后取消警示并恢复提示',()=>{
  const {$,data,key}=harness();
  const g=E.create({mode:'free',draw:3,id:231});
  data.set('klondike.v1.run.free3',E.encode(g));
  $.switch.children[1].onclick();$.free.onclick();
  key('4');key('4');
  assert.match($.tip.textContent,/死局.*撤销/);
  assert.equal($.undo.disabled,false);
  assert.equal($.hint.disabled,true);
  key('u');
  assert.doesNotMatch($.tip.textContent,/死局/);
  assert.equal($.hint.disabled,false);
  assert.equal(E.key(E.decode(data.get('klondike.v1.run.free3')).state),E.key(g.state));
});
function checkWonTable($) {
  const html=$.board.innerHTML;
  assert.deepEqual([...html.matchAll(/aria-label="回收区 ([^"]+)"/g)].map(m=>m[1]),
    ['黑桃K','红桃K','梅花K','方块K']);
  assert.equal((html.match(/列空位，只接 K/g)||[]).length,7);
  assert.equal((html.match(/data-at=/g)||[]).length,4);
  assert.equal($.progress.textContent,'52/52');
  assert.equal($.board.querySelectorAll('.mark,.target').length,0);
  assert.match($.tip.textContent,/全部回收/);
  assert.doesNotMatch($.tip.textContent,/快捷移动|自动收尾|正在回收/);
  for(const button of [$.undo,$.auto,$.hint])assert.equal(button.disabled,true);
}
test('完整首局逐步点按通关，结算打开前已绘制最后一张 K，再玩从初始牌阵开始',()=>{
  const {$,tap,data,action}=harness();
  const g=E.create(full);
  $.full.onclick();
  const opening=$.board.innerHTML;
  $.sheet.showModal=()=>{checkWonTable($);$.sheet.open=true};
  while(!E.won(g.state)){
    const {code}=E.hint(g);
    if(code==='.')tap('stock');
    else{
      const [from,to]=code;
      tap(from,E.transfer(g.state,from,to).at);
      tap(to,g.state[to].length-1);
    }
    assert.ok(E.play(g,code));
    assert.equal($.steps.textContent,g.moves.length+' 步');
  }
  assert.ok($.sheet.open);
  assert.equal($.heading.textContent,'接龙成功');
  assert.equal($.steps.textContent,'111 步');
  assert.equal(Number($.score.textContent),869);
  assert.equal(JSON.parse(data.get('klondike.v1.records')).wins,1);
  assert.ok(!data.has('klondike.v1.run.full1'));
  action('再玩本局');
  assert.equal($.board.innerHTML,opening);
  assert.equal($.progress.textContent,'0/52');
  assert.equal($.steps.textContent,'0 步');
  assert.doesNotMatch($.tip.textContent,/全部回收/);
});
test('首次指引、整叠拖动、暂停、续玩、收尾与局后记录',()=>{
  const {$,window,document,action,key,timers,data,tick,Control}=harness();
  assert.equal(window.playing,false);
  $.short.onclick();
  assert.ok(window.playing);
  assert.match($.tip.textContent,/红桃 9/);
  assert.match($.board.innerHTML,/第 1 列 黑桃10/);
  assert.equal($.auto.disabled,true);
  const first=new Control();
  first.isConnected=true;first.dataset.at='1';first.parentElement={dataset:{pile:'1'}};
  $.board.events.pointerdown({target:{closest:()=>first},button:0,isPrimary:true,pointerId:1,clientX:1,clientY:1});
  $.board.events.pointermove({pointerId:1,clientX:20,clientY:5});
  document.elementFromPoint=()=>({closest:()=>({dataset:{pile:'3'}})});
  window.events.pointerup({pointerId:1});
  assert.equal(E.decode(data.get('klondike.v1.run.short1')).state[3].length,4);
  key('u');key('w');key('1');
  assert.match($.tip.textContent,/黑桃 8/);
  window.events['arcade-pause']();
  assert.equal(window.playing,false);
  assert.equal($.away.hidden,false);
  assert.equal($.play.inert,true);
  assert.ok(!$.sheet.open);
  $.backtoplay.onclick();
  assert.equal($.play.inert,false);
  $.pause.onclick();action('主菜单');
  $.short.onclick();
  assert.match($.steps.textContent,/1 步/);
  key('7');key('1');
  assert.equal($.auto.disabled,false);
  $.auto.onclick();tick();
  window.events.blur();
  assert.equal(timers.size,0);
  assert.equal(window.playing,false);
  action('继续游戏');key('a');
  for(let i=0;i<60&&timers.size;i++)tick();
  assert.equal($.heading.textContent,'接龙成功');
  checkWonTable($);
  assert.equal(window.playing,false);
  assert.ok(!data.has('klondike.v1.run.short1'));
  assert.equal(JSON.parse(data.get('klondike.v1.records')).wins,1);
  action('下一题');
  assert.match($.round.textContent,/#02/);
});
test('禁写下可继续，翻三张独立存档，重开、认输与回主页',()=>{
  const {$,document,key,window,action}=harness({denied:true});
  $.switch.children[1].onclick();$.full.onclick();key(' ');
  assert.equal($.warning.hidden,false);
  assert.match($.round.textContent,/翻三张/);
  assert.match($.board.innerHTML,/余 21 张/);
  document.hidden=true;document.events.visibilitychange();
  assert.equal(window.playing,false);
  document.hidden=false;action('主菜单');
  $.switch.children[0].onclick();$.full.onclick();
  assert.match($.steps.textContent,/0 步/);
  $.menu.onclick();$.switch.children[1].onclick();$.full.onclick();
  assert.match($.steps.textContent,/1 步/);
  $.restart.onclick();action('重开本局');
  assert.match($.steps.textContent,/0 步/);
  $.pause.onclick();action('认输');action('确认认输');
  assert.equal($.heading.textContent,'本局结束');
  action('主菜单');$.journal.onclick();
  assert.match($.copy.innerHTML,/认输 1 局/);
});
test('桌面与窄屏牌桌边界，长牌列和翻三张展开牌不越界',()=>{
  const {$,window,data}=harness();
  for(const [draw,id,steps] of [[1,29,26],[3,18,38]]){
    const g=E.create({mode:'full',id,draw});
    for(let i=0;i<steps;i++)E.play(g,E.hint(g).code);
    data.set('klondike.v1.run.full'+draw,E.encode(g));
    $.switch.children[draw===1?0:1].onclick();
    $.full.onclick();
    for(const [width,height] of [[1328,815],[1771,1115],[304,340],[370,565],[548,239],[461,170]]){
      $.board.clientWidth=width;$.board.clientHeight=height;
      window.events.resize();
      const cw=parseFloat($.board.style['--cw']);
      assert.ok(cw>32);
      const markers=[...$.board.innerHTML.matchAll(/data-pile="(\w+)" style="top:([\d.]+)px;left:([\d.]+)px;height:([\d.]+)px"/g)];
      assert.equal(markers.length,13);
      for(const [,k,y,x,h] of markers){
        assert.ok(+y+Number(h)<=height+.1);
        assert.ok(+x+cw*(k==='w'&&draw===3?1.66:1)<=width+.1);
      }
      assert.doesNotMatch($.board.innerHTML,/NaN|Infinity/);
    }
    $.menu.onclick();
  }
});
test('点按目标、快捷移动、自动提示和菜单战绩各自生效',()=>{
  const {$,data,action,tap}=harness();
  $.short.onclick();
  $.hint.onclick();
  assert.match($.tip.textContent,/参考解/);
  tap('w',0);tap('1',3);
  assert.deepEqual(E.decode(data.get('klondike.v1.run.short1')).moves,['w1']);
  tap('7',4);tap('7',4);
  assert.equal($.auto.disabled,false);
  $.rules.onclick();action('继续游戏');
  $.journal.onclick();action('继续游戏');
  $.menu.onclick();$.daily.onclick();
  assert.match($.round.textContent,/每日挑战/);
  $.menu.onclick();$.book.onclick();assert.match($.copy.innerHTML,/完整接龙/);
});
