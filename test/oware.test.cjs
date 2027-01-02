'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const E=require('../release/public/oware/engine.js');
const total=s=>[...s.p,...s.score].reduce((n,a)=>n+a,0);

test('标准局，两排方向相反，预览纯函数与同屏悔棋',()=>{
  const g=E.game('quick',3),initial=structuredClone(g);
  assert.deepEqual(g.state.p,Array(12).fill(4));
  assert.deepEqual(E.legal(g.state),[0,1,2,3,4,5]);
  const preview=E.play(g.state,4);
  assert.deepEqual(preview.route,[5,6,7,8]);
  assert.deepEqual(g,initial);
  assert.deepEqual(E.advance(g,4),preview);
  assert.equal(E.machine(g),false);
  const first=structuredClone(g);
  assert.deepEqual(E.advance(g,11).route,[0,1,2,3]);
  assert.deepEqual(E.undo(g),first);
  assert.deepEqual(E.undo(first),initial);
  assert.deepEqual(E.undo(initial),initial);
});

test('逐圈跳原坑，既不跨界回收也不漏种',()=>{
  for(let side=0;side<2;side++){
    const i=side*6+4;
    const p=Array(12).fill(0);
    p[i]=34;p[(i+8)%12]=1;
    const m=E.play(E.start(p,[6,7],side),i);
    assert.equal(m.route.length,34);
    assert.equal(m.route.includes(i),false);
    assert.equal(m.route.at(-1),i+1);
    assert.equal(m.state.p[i],0);
    assert.equal(m.gain,0);
    assert.equal(total(m.state),48);
  }
  const m=E.play(E.game('lesson',2).state,5);
  assert.deepEqual(m.route,[6,7,8,9,10,11,0,1,2,3,4,6]);
  assert.deepEqual(m.take,[6]);
});

test('连收 2、3，到 1 停止，双方对称，达到 25 即结束',()=>{
  const p=[1,0,2,1,4,0,0,2,1,0,1,1];
  const m=E.play(E.start(p,[22,13]),4);
  assert.deepEqual(m.take,[8,7]);
  assert.equal(m.gain,5);
  assert.equal(m.state.p[6],1);
  assert.equal(m.state.score[0],27);
  assert.deepEqual(E.legal(m.state),[]);
  const north=E.play(E.start(p.slice(6).concat(p.slice(0,6)),[13,22],1),10);
  assert.deepEqual(north.take,[2,1]);
  assert.equal(E.outcome(north.state),-1);
  const home=E.play(E.start([0,0,0,3,1,2,1,0,0,0,1,0],[20,20]),3);
  assert.deepEqual(home.take,[6]);
  assert.equal(home.state.p[5],3);
});

test('吃空则全部放弃收子，必须喂子，不能喂则归各岸',()=>{
  const m=E.play(E.start([1,0,0,0,0,2,1,2,0,0,0,0],[21,21]),5);
  assert.equal(m.spare,true);
  assert.equal(m.gain,0);
  assert.deepEqual(m.state.p.slice(6,8),[2,3]);
  const s=E.start([5,5,2,3,1,1,0,0,0,0,0,0],[17,14]);
  assert.deepEqual(E.legal(s),[1,3,5]);
  assert.throws(()=>E.play(s,4));
  const stuck=E.start([5,0,0,0,1,0,0,0,0,0,0,0],[18,24]);
  assert.match(stuck.end,/无子/);
  assert.deepEqual(stuck.score,[24,24]);
  assert.deepEqual(stuck.sweep,[6,0]);
  assert.equal(E.outcome(stuck),0);
  assert.equal(total(stuck),48);
});

test('重复三次、100 手未收、24 比 24 三种终局',()=>{
  let s=E.start([1,0,0,0,0,0,1,0,0,0,0,0],[23,23]);
  const t=E.play({...s,quiet:99},0).state;
  assert.match(t.end,/100/);
  assert.deepEqual(t.sweep,[1,1]);
  for(let j=0;j<24;j++){
    assert.equal(s.end,'');
    s=E.play(s,E.legal(s)[0]).state;
  }
  assert.match(s.end,/三次/);
  assert.deepEqual(s.score,[24,24]);
  assert.match(E.start(Array(12).fill(0),[24,24]).end,/24/);
});

test('六道残局逐一穷举，限定手数内首着唯一，允许任意合法防守',()=>{
  function win(s,remaining){
    if(s.end)return E.outcome(s)>0;
    if(!remaining)return false;
    return E.legal(s)[s.turn?'every':'some'](i=>win(E.play(s,i).state,remaining-1));
  }
  const book=E.fresh();
  for(const [i,[,,limit]] of E.lessons.entries()){
    const g=E.game('lesson',i);
    const answers=E.legal(g.state).filter(j=>win(E.play(g.state,j).state,limit*2-2));
    assert.deepEqual(answers,[[3],[4],[5],[3],[4],[0]][i]);
    while(!E.done(g)){
      const move=E.machine(g)?E.reply(g):E.hint(g);
      E.advance(g,move);
    }
    assert.equal(g.moves.length,2*limit-1);
    assert.ok(g.state.end);
    assert.equal(E.outcome(g.state),1);
    E.settle(book,g);
    assert.throws(()=>E.advance(g,0));
  }
  assert.deepEqual(book.passed,[0,1,2,3,4,5]);
  const fail=E.game('lesson',0,[0]);
  assert.ok(E.done(fail));
  assert.equal(fail.state.end,'');
  const fresh=E.fresh();
  E.settle(fresh,fail);
  assert.deepEqual(fresh.passed,[]);
  assert.deepEqual(E.game('lesson',0).moves,[]);
});

test('残局守方抵抗到最后，提示会识别已经错过的机会',()=>{
  const g=E.game('lesson',4);
  assert.equal(E.hint(g),4);
  E.advance(g,4);
  assert.equal(E.reply(g),11);
  E.advance(g,11);
  assert.equal(E.hint(g),0);
  E.advance(g,3);
  E.advance(g,E.reply(g));
  assert.equal(E.hint(g),null);
  assert.equal(E.hint(E.undo(g)),0);
  assert.throws(()=>E.hint(E.game('quick',0)));
});

test('三档人机只走合法棋，撤回己方和对方，恢复未应手与已应手存档',()=>{
  for(let i=0;i<3;i++){
    const g=E.game('quick',i);
    E.advance(g,0);
    assert.ok(E.machine(g));
    assert.deepEqual(E.undo(g),E.game('quick',i));
    const move=E.reply(g);
    assert.ok(E.legal(g.state).includes(move));
    E.advance(g,move);
    assert.deepEqual(E.undo(g),E.game('quick',i));
    for(const moves of [[0],g.moves]){
      const slot=E.restore(JSON.stringify({...E.fresh(),quick:{index:i,moves}})).quick;
      assert.deepEqual(E.game('quick',slot.index,slot.moves),E.game('quick',i,moves));
    }
  }
});

test('杯赛开局可达到，资格分、风险分、淘汰及决赛重赛',()=>{
  const seen=new Set();
  for(let i=0;i<10;i++){
    const g=E.game('cup',i);
    assert.equal(total(g.state),48);
    assert.deepEqual(g.state.score,[0,0]);
    assert.equal(g.state.turn,0);
    assert.equal(g.state.quiet,0);
    assert.equal(g.state.seen.length,1);
    seen.add(g.state.p.join());
  }
  assert.equal(seen.size,10);
  assert.equal(E.points(1,0),0);
  assert.equal(E.points(0,0),1);
  assert.equal(E.points(3,1),3);
  assert.equal(E.standings([[0,0],[2,0],[4,0],[6,0]]).phase,'out');
  const book=E.fresh();
  book.rounds=[[1,1],[2,1],[4,-1],[6,-1]];
  assert.deepEqual(E.standings(book.rounds),{total:5,phase:'final'});
  E.settle(book,{...E.game('cup',8),state:E.start(Array(12).fill(0),[24,24])});
  assert.equal(E.standings(book.rounds).phase,'final');
  assert.equal(E.standings([...book.rounds,[8,-1]]).phase,'out');
  assert.throws(()=>E.standings([[0,1],[0,0]]));
  const eliminated={...E.fresh(),rounds:[[0,-1],[2,0],[4,0],[6,-1]]};
  const snapshot=structuredClone(eliminated);
  assert.throws(()=>E.settle(eliminated,{...E.game('cup',8),state:E.start(Array(12).fill(0),[25,23])}));
  assert.deepEqual(eliminated,snapshot);
});

test('实走五站，从中途落盘续玩到夺冠，所有步骤保持 48 粒',()=>{
  let book=E.fresh();
  for(const index of [0,2,4,6,9]){
    let g=E.game('cup',index);
    while(!E.done(g)){
      const move=E.machine(g)?E.reply(g):E.choose(g.state,1);
      E.advance(g,move);
      assert.equal(total(g.state),48);
      assert.ok(g.moves.length<=2500);
      if(g.moves.length===9){
        book.cup={index,moves:g.moves};
        book=E.restore(JSON.stringify(book));
        const resumed=E.game('cup',book.cup.index,book.cup.moves);
        assert.deepEqual(g,resumed);
        g=resumed;
      }
    }
    E.settle(book,g);
    assert.equal(book.cup,undefined);
  }
  assert.equal(E.standings(book.rounds).phase,'champion');
  assert.equal(book.crowns,1);
  assert.deepEqual(E.restore(JSON.stringify(book)),book);
});

test('异常输入与坏档隔离，忽略伪造的局面和越界数据',()=>{
  for(const bad of [null,undefined,-1,1.5,6,12,'0',NaN]) assert.throws(()=>E.play(E.start(),bad));
  assert.throws(()=>E.start(Array(12).fill(5)));
  assert.throws(()=>E.game('quick',3,Array(2501).fill(0)));
  assert.throws(()=>E.game('__proto__',1));
  assert.throws(()=>E.game('lesson',6));
  assert.equal(E.restore('{').damaged,true);
  assert.equal(E.restore(' '.repeat(50001)).damaged,true);
  const book=E.restore(JSON.stringify({...E.fresh(),quick:{index:0,moves:[0],score:[48,0]},cup:{index:4,moves:[]},
    lesson:{index:0,moves:[3]},stats:[1,-1,0],passed:[0,0,2.4,7,'1'],sound:'true'}));
  assert.deepEqual(book.quick,{index:0,moves:[0]});
  assert.equal(book.cup,undefined);
  assert.equal(book.lesson,undefined);
  assert.deepEqual(book.stats,[0,0,0]);
  assert.deepEqual(book.passed,[0]);
  assert.equal(book.sound,true);
  assert.ok(book.damaged);
});

test('静态入口、共享脚本顺序、资源和交互目标完整',()=>{
  const dir=path.join(__dirname,'../release/public/oware');
  const read=file=>fs.readFileSync(path.join(dir,file),'utf8');
  const html=read('index.html'),js=read('game.js');
  assert.match(html,/<title>非洲播棋<\/title>/);
  assert.match(html,/<a class="hallReturn" id="parentLink" href="\/">/);
  assert.doesNotMatch(html,/\son\w+=|<script(?! defer src=)|https?:/i);
  assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]),['/chat.js','/solo.js','engine.js','game.js']);
  for(const match of js.matchAll(/\$\('([a-z]+)'\)/g)) assert.ok((html+js).includes('id="'+match[1]+'"'),match[1]);
  for(const match of read('style.css').matchAll(/url\(([^)]+)\)/g)) assert.ok(fs.existsSync(path.join(dir,match[1].startsWith('/')?'..':'.',match[1])));
  const cover=read('cover.svg');
  assert.match(cover,/viewBox="0 0 1200 900"/);
  assert.doesNotMatch(cover,/<text|<script|href="(?!#)/);
});

// Run the real interaction script against a small event and timer model.
// All storage is in memory. Browser layout and native input remain integration checks.
function controls(initial=null,blocked=false) {
  const vm=require('node:vm');
  const read=name=>fs.readFileSync(path.join(__dirname,'../release/public/oware',name),'utf8');
  const el={},listeners={},timers=new Map(),active=[];
  let data=initial,focus,serial=0,memo=false;
  class Element {
    constructor(tag='div') {
      this.tag=tag;
      this.style={};
      this.children=[];
      this.dataset={};
      this.attributes={};
      this.className='';
      this.classList={
        add:cls=>this.className+=' '+cls,
        toggle:()=>{}
      };
    }
    set innerHTML(html) {
      this.markup=html;
      this.children=[];
      for(const [,tag,id] of html.matchAll(/<(\w+)[^>]*\sid="(\w+)"/g)) el[id]=new Element(tag);
      if(html.includes('class="mini"')) this.mini=new Element();
    }
    get innerHTML(){return this.markup||''}
    set id(id){el[id]=this}
    get firstChild(){return this.children[0]}
    append(child){this.children.push(child);child.parent=this}
    remove(){this.parent.children=this.parent.children.filter(x=>x!==this)}
    replaceChildren(...children){this.children=children;this.markup=''}
    querySelector(selector){return selector==='.mini'?this.mini:this.children.find(x=>x.tag===selector)}
    setAttribute(k,v){this.attributes[k]=v}
    addEventListener(kind,fn){this[kind]=fn}
    closest(selectors){return selectors.split(',').includes(this.tag)?this:null}
    showModal(){this.open=true}
    close(){this.open=false;focus=document.body}
    blur(){focus=document.body}
    focus(){focus=this}
  }
  const levels=[0,1,2,3].map(i=>{const b=new Element('button');b.dataset.level=i;return b});
  const listen=(type,fn)=>{listeners[type]=fn};
  const notes=new Element('dialog');
  const document={
    body:new Element('body'),createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag),
    get activeElement(){return focus},
    getElementById:id=>el[id],addEventListener:listen,querySelectorAll:()=>levels,
    querySelector:selector=>memo?notes:(selector==='dialog[open]'&&el.dialog.open?el.dialog:null)
  };
  document.body.innerHTML=read('index.html');
  const localStorage={
    getItem(){if(blocked)throw Error();return data},
    setItem(k,v){assert.equal(k,'oware.book.v1');if(blocked)throw Error();data=v}
  };
  vm.runInNewContext(read('game.js'),{
    Oware:E,document,localStorage,matchMedia:()=>({matches:false}),
    window:{ArcadeSolo:{active:x=>active.push(x)},addEventListener:listen},
    setTimeout(fn){timers.set(++serial,fn);return serial},clearTimeout(id){timers.delete(id)}
  });
  const click=(id,n)=>{
    const target=typeof id==='string'?el[id]:id;
    const button=n===undefined?target:target.children[n];
    assert.ok(!button.disabled,'disabled '+id+' '+n);
    button.focus();
    button.onclick();
  };
  const key=(key,target=focus||document.body)=>{
    let prevented=false;
    listeners.keydown({key,target,preventDefault(){prevented=true}});
    if(!prevented && key==='Enter' && target.tag==='button' && !target.disabled)click(target);
  };
  return {
    el,levels,click,key,listeners,document,timers,active,read:()=>JSON.parse(data),
    notes(on){memo=on;if(on) listeners['arcade-pause']();else notes.close()},
    step(){assert.ok(timers.size);const [id,fn]=timers.entries().next().value;timers.delete(id);fn()}
  };
}

test('入门说明每次从顶部阅读，关闭和 Esc 均回到原棋局，其他弹窗保留自己的操作',()=>{
  const {click,el,document,active,read}=controls();
  click('guide');
  assert.equal(el.heading.textContent,'播棋入门');
  assert.equal(el.guideClose.hidden,false);
  assert.equal(document.activeElement,el.details);
  assert.equal(el.details.tabIndex,0);
  el.details.scrollTop=200;
  click('guideClose');
  assert.equal(el.dialog.open,false);
  click('guide');
  assert.equal(el.details.scrollTop,0);
  click('choices',1);
  click('lessons');
  assert.equal(el.guideClose.hidden,true);
  assert.equal(el.details.tabIndex,-1);
  assert.equal(document.activeElement,el.choices.firstChild);
  click('choices',0);
  click('quick');
  const before=read().quick;
  for(const exit of [()=>click('guideClose'),()=>el.dialog.oncancel({preventDefault(){}}),()=>click('choices',0)]){
    click('guide');
    assert.equal(active.at(-1),false);
    assert.equal(el.choices.firstChild.textContent,'返回对局');
    exit();
    assert.equal(el.dialog.open,false);
    assert.equal(active.at(-1),true);
    assert.deepEqual(read().quick,before);
  }
  click('pause');
  assert.equal(el.guideClose.hidden,true);
  assert.equal(el.heading.textContent,'棋局暂停');
});

test('重复数字只预览，空坑清掉旧选择，回车尊重焦点，聊天不触发落子',()=>{
  const ui=controls(),{click,key,el,read}=ui;
  click('quick');
  key('1');key('1');
  assert.deepEqual(read().quick.moves,[]);
  assert.match(el.commit.textContent,/1 号/);
  key('2',{closest:s=>s.includes('#arcade-chat')});
  assert.match(el.commit.textContent,/1 号/);
  key('Enter',el.pause);
  assert.equal(el.heading.textContent,'棋局暂停');
  assert.deepEqual(read().quick.moves,[]);
  click('choices',0);
  key('1');key('Enter');
  assert.deepEqual(read().quick.moves,[0]);
  click('commit');
  click('undo');
  assert.equal(ui.timers.size,0);
  click('menu');click('choices',1);click('lessons');click('list',0);
  key('4');key('2');key('Enter');
  assert.deepEqual(read().lesson.moves,[]);
  assert.ok(el.commit.disabled);
});

test('随手记与切页暂停不丢落子，复盘不会触发电脑或改变存档',()=>{
  const ui=controls(),{click,el,read}=ui;
  click('quick');click('board',3);click('board',3);
  ui.step();ui.notes(true);
  assert.equal(ui.active.at(-1),false);
  assert.equal(ui.timers.size,0);
  assert.ok(!el.dialog.open);
  ui.notes(false);
  assert.equal(el.heading.textContent,'棋局暂停');
  click('choices',0);
  assert.equal(ui.timers.size,1);
  click('review');click('prev');
  assert.equal(ui.timers.size,0);
  assert.match(el.report.textContent,/开局/);
  click('next');
  assert.match(el.board.children[3].className,/selected/);
  assert.match(el.path.innerHTML,/path/);
  click('back');
  assert.deepEqual(read().quick.moves,[3]);
  ui.step();
  ui.document.hidden=true;
  ui.listeners.visibilitychange();
  assert.equal(ui.timers.size,0);
  assert.equal(read().quick.moves.length,2);
  ui.document.hidden=false;
  click('choices',0);click('undo');
  assert.deepEqual(read().quick.moves,[]);
  ui.listeners.blur();
  assert.equal(el.heading.textContent,'棋局暂停');
});

test('最后一手动画中仍能看到结算，复盘不会重复计分，禁写时可继续玩',()=>{
  const ui=controls(),{click,el,read}=ui;
  click('lessons');click('list',0);
  click('board',3);click('commit');
  assert.equal(ui.timers.size,1);
  click('menu');
  assert.equal(el.heading.textContent,'解题成功');
  assert.ok(el.dialog.open);
  assert.equal(ui.timers.size,0);
  assert.deepEqual(read().passed,[0]);
  click('choices',3);click('back');
  assert.deepEqual(read().passed,[0]);
  const blocked=controls(null,true);
  assert.match(blocked.el.notice.textContent,/无法保存/);
  blocked.click('quick');blocked.click('speed');blocked.key('1');blocked.key('Enter');
  blocked.step();
  assert.equal(blocked.el.turn.textContent,'第 3 手 · 南岸');
});

test('同屏北岸数字从左到右，悔棋只撤回一手，重开恢复初盘',()=>{
  const ui=controls(),{click,read,key}=ui;
  click(ui.levels[3]);click('quick');click('speed');
  key('6');key('Enter');key('1');key('Enter');
  assert.deepEqual(read().quick.moves,[5,11]);
  assert.equal(ui.timers.size,0);
  click('undo');
  assert.deepEqual(read().quick.moves,[5]);
  click('restart');click('choices',1);
  assert.deepEqual(read().quick.moves,[]);
});

test('残局按局面提示，推荐只预览，错过机会后可撤回并重新解题',()=>{
  const {click,el,read,key,step}=controls();
  click('lessons');click('list',4);click('speed');
  click('hint');click('choices',1);
  assert.deepEqual(read().lesson.moves,[]);
  assert.match(el.commit.textContent,/5 号/);
  key('Enter');step();
  assert.deepEqual(read().lesson.moves,[4,11]);
  click('hint');
  assert.match(el.details.innerHTML,/南 1/);
  click('choices',0);
  key('4');key('Enter');step();
  click('hint');
  assert.match(el.details.innerHTML,/不足以保证获胜/);
  click('choices',0);
  assert.deepEqual(read().lesson.moves,[4,11]);
  key('1');key('Enter');step();
  click('hint');click('choices',1);
  assert.match(el.commit.textContent,/6 号/);
  key('Enter');
  assert.equal(el.heading.textContent,'解题成功');
  assert.deepEqual(read().passed,[4]);
});

test('杯赛首手前可改选，轮到电脑时刷新只应手一次，恢复后能看到上手说明',()=>{
  const ui=controls();
  ui.click('cup');ui.click('paths',0);ui.click('menu');ui.click('choices',1);ui.click('cup');
  assert.equal(ui.el.choices.children[1].textContent,'改选对手');
  ui.click('choices',1);ui.click('paths',1);
  assert.equal(ui.read().cup.index,1);
  ui.click('speed');ui.key('1');ui.key('Enter');
  const pending=controls(JSON.stringify(ui.read()));
  pending.click('cup');
  assert.equal(pending.el.choices.children.length,2);
  pending.click('choices',0);
  assert.match(pending.el.message.textContent,/南 1.*对方思考中/);
  pending.step();
  assert.equal(pending.timers.size,0);
  assert.equal(pending.read().cup.moves.length,2);
  const restored=controls(JSON.stringify(pending.read()));
  restored.click('cup');restored.click('choices',0);
  assert.match(restored.el.message.textContent,/北 [1-6] →/);
  assert.equal(restored.timers.size,0);
  assert.deepEqual(restored.read().cup,pending.read().cup);
});

test('无法晋级时重开杯赛要确认，取消保留进度，确认只清本届',()=>{
  const book={...E.fresh(),crowns:2,rounds:[[0,-1],[3,-1],[4,0]],passed:[1],quick:{index:3,moves:[2]},cup:{index:6,moves:[0]}};
  const {click,el,read}=controls(JSON.stringify(book));
  click('cup');
  assert.match(el.details.innerHTML,/本届已无法晋级/);
  click('choices',1);click('choices',0);
  assert.deepEqual(read(),book);
  click('choices',1);click('choices',1);
  const expected={...book,rounds:[]};
  delete expected.cup;
  assert.deepEqual(read(),expected);
  assert.match(el.heading.textContent,/榕树湾/);
});

test('同屏完整手顺复现无子可喂，终局与复盘分别显示余子归属',()=>{
  const moves=[0,8,2,6,5,8,3,8,4,10,2,11,0,8,1,8,4,6,2,9,4,10,3,6,4,10,2,9,3,10,4,7,4,9,2,10,3,8,4,10,5,11,4,9,5,8,2,10,3,9,4,11];
  const {click,el,read,key}=controls(JSON.stringify({...E.fresh(),fast:true,quick:{index:3,moves}}));
  click('resume');key('6');
  assert.match(el.message.textContent,/南 \+0，北 \+4/);
  key('Enter');
  assert.equal(el.heading.textContent,'北岸获胜');
  assert.match(el.details.innerHTML,/无子可喂/);
  assert.match(el.details.innerHTML,/南 \+0，北 \+4/);
  assert.deepEqual(read().stats,[0,0,0]);
  click('choices',1);
  assert.match(el.report.textContent,/无子可喂.*北 \+4/);
});

test('18 粒绕盘显示所有种子、逐坑增量和跳坑路线，悬停不改变棋局',()=>{
  const moves=[0,10,1,11,0,6,1,9,1,7,0,8,1,10,0,11];
  const {click,el,read}=controls(JSON.stringify({...E.fresh(),quick:{index:3,moves}}));
  click('resume');
  const pits=el.board.children,source=pits[2];
  assert.equal(source.innerHTML.match(/<i /g).length,18);
  source.pointerenter({pointerType:'mouse'});
  assert.equal(el.commit.disabled,true);
  assert.equal(source.querySelector('em'),undefined);
  assert.equal(pits[3].querySelector('em').textContent,'+2');
  assert.match(el.path.innerHTML,/ C1190 .* C10 .* Q510 /);
  source.pointerleave();
  assert.equal(pits[3].querySelector('em'),undefined);
  assert.deepEqual(read().quick.moves,moves);
  click(source);click(source);click('commit');
  assert.equal(source.dataset.count,'0');
  assert.equal(pits[3].dataset.count,'12');
  assert.deepEqual(read().quick.moves,moves.concat(2));
});

test('资格赛只剩最后一站且差 3 分时，选路前告知唯一晋级条件',()=>{
  const {click,el}=controls(JSON.stringify({...E.fresh(),rounds:[[0,1],[3,-1],[5,-1]]}));
  click('cup');
  assert.match(el.details.innerHTML,/只有战胜猎手才能晋级/);
  assert.equal(el.paths.children.length,2);
});

test('未完局离场可取消，暂停与复盘保持原位置，同屏保留手顺',()=>{
  const {click,el,levels,read,key}=controls();
  click(levels[3]);click('quick');key('1');key('Enter');click('commit');
  const saved=read();
  click('menu');
  assert.equal(el.heading.textContent,'离开当前对局？');
  click('choices',0);
  assert.equal(el.dialog.open,false);
  click('pause');click('choices',1);
  assert.equal(el.heading.textContent,'离开当前对局？');
  el.dialog.oncancel({preventDefault(){}});
  assert.equal(el.heading.textContent,'棋局暂停');
  click('choices',0);click('review');click('prev');
  let prevented=false;
  el.parentLink.onclick({preventDefault(){prevented=true}});
  assert.ok(prevented);
  click('choices',0);
  assert.equal(el.replay.hidden,false);
  assert.equal(el.slider.value,0);
  click('back');click('menu');click('choices',1);
  assert.equal(el.home.hidden,false);
  assert.deepEqual(read(),saved);
});
