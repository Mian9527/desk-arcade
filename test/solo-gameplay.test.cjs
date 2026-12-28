'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {outcome}=require('../release/admin.cjs');

// Exercise the real solo.js sampler with each controller. Timers, drawing and
// storage are isolated so these tests need neither a browser nor a real socket.
function play(id,globalName,saved={}){
  const nodes=new Map(),handlers={},sent=[],frames=new Map(),intervals=new Map();
  let serial=0,now=1;
  class Element {
    constructor(tag){
      this.tag=tag;this.children=[];this.dataset={};this.style={setProperty(){}};
      this.classList={toggle(){},contains:css=>this.className===css};
    }
    addEventListener(key,fn){this['on'+key]=fn}
    setAttribute(key,value){this[key]=value}
    removeAttribute(key){delete this[key]}
    append(...list){this.children.push(...list)}
    add(el){if(!this.children.length)this.value=el.value;this.append(el)}
    prepend(el){this.children.unshift(el)}
    replaceChildren(...list){this.children=list}
    focus(){} scrollIntoView(){} animate(){}
    get firstChild(){return this.children[0]}
    get lastChild(){return this.children.at(-1)}
    set innerHTML(text){
      this.children=[...text.matchAll(/<(button|input|output)\b([^>]*)>/g)].map(([,tag,attrs])=>{
        const child=new Element(tag);
        for(const [,key,value] of attrs.matchAll(/data-(\w+)="([^"]*)"/g))child.dataset[key]=value;
        return child;
      });
    }
    querySelectorAll(tag){return this.children.flatMap(el=>el.tag===tag?[el]:el.querySelectorAll?.(tag)||[])}
    querySelector(tag){return this.querySelectorAll(tag)[0]||new Element(tag)}
    closest(selector){return this.id&&selector.split(',').includes('#'+this.id)?this:null}
    matches(){return false}
    showModal(){this.open=true}
    close(){if(this.open){this.open=false;this.onclose?.()}}
    attachShadow(){return new Element('shadow')}
    click(){if(!this.disabled)this.onclick({target:this,preventDefault(){}})}
  }
  function node(key){
    if(!nodes.has(key))nodes.set(key,Object.assign(new Element('div'),{id:key}));
    return nodes.get(key);
  }
  const listen=(type,fn)=>(handlers[type]??=[]).push(fn);
  function dispatch(event){
    for(const fn of handlers[event.type]||[]){fn(event);if(event.stopped)break}
  }
  const document={
    head:node('head'),body:node('body'),getElementById:node,addEventListener:listen,
    createElement:tag=>tag==='dialog'?node('memo'):new Element(tag),
    querySelector:q=>q==='dialog[open]'?[...nodes.values()].find(el=>el.open):q==='link[rel=icon]'?null:node(q)
  };
  const context={
    document,window:{addEventListener:listen,dispatchEvent:dispatch,scrollTo(){}},
    location:{protocol:'http:',host:'test',pathname:'/'+id+'/'},Event,scrollTo(){},
    WebSocket:class {
      static OPEN=1;
      readyState=1;
      send(raw){sent.push(JSON.parse(raw))}
      addEventListener(){}
    },
    Option:class {constructor(text,value){this.value=value}},ResizeObserver:class{observe(){}},
    setInterval(fn,ms){intervals.set(++serial,{fn,ms});return serial},
    clearInterval(key){intervals.delete(key)},performance:{now:()=>now},
    requestAnimationFrame(fn){frames.set(++serial,fn);return serial},
    cancelAnimationFrame(key){frames.delete(key)},matchMedia:()=>({matches:false}),
    ArcadeKit:{store:()=>({get:(k,d)=>saved[k]??d,set:(k,v)=>saved[k]=v}),beep(){}},
    [globalName]:require('../release/public/'+id+'/rules.js'),
    drawIsland(){},painter:()=>()=>{},makeStage:()=>()=>{},mountain:()=>({draw(){}}),
    Wheel:{colors:[['青瓷','#fff']],draw(){}}
  };
  const run=file=>vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/'+file),'utf8'),context,{filename:file});
  run('solo.js');
  context.ArcadeSolo=context.window.ArcadeSolo;
  if(id==='ascent')node('limbs').innerHTML='<button>'.repeat(4);
  run(id+'/game.js');
  node('start').click();
  const active=()=>sent.findLast(row=>row.op==='state')?.active;
  const sample=()=>sent.findLast(row=>row.op==='journal')?.data;
  assert.equal(active(),true);
  return {
    node,active,sample,saved,
    tick(ms=100){
      now+=ms;
      const batch=[...frames.values()];frames.clear();
      for(const fn of batch)fn(now);
      for(const job of [...intervals.values()])if(job.ms<=ms)job.fn();
    },
    key(key,code,target='play'){
      const event={type:'keydown',key,code,target:node(target),defaultPrevented:false,
        preventDefault(){this.defaultPrevented=true},stopImmediatePropagation(){this.stopped=true}};
      dispatch(event);
      return event.defaultPrevented;
    },
    settled(expected){
      assert.equal(active(),false,'结算时须先上报终局，再离开对局');
      assert.equal(outcome(id,sample(),true),expected);
    }
  };
}

test('发条远行在随手记打开时原地暂停，继续后记录灯数、步数和占槽数',()=>{
  const p=play('clockbot','Clockbot',{draft0:[['F','F','B'],[]]});
  p.node('run').click();
  p.key('b','KeyB');p.tick(600);p.tick(600);
  assert.equal(p.node('steps').textContent,'步数 1 / 128');
  assert.equal(p.node('run').textContent,'继续');
  p.key('Escape','Escape');p.tick(600);
  assert.equal(p.node('steps').textContent,'步数 1 / 128');
  p.node('run').click();p.tick(600);
  p.settled('胜利');
  const {level,step,moves,progress,remaining,move}=p.sample();
  assert.deepEqual([level,step,moves,progress,remaining,move.x,move.y],[1,3,3,1,0,2,0]);
  p.node('again').click();
  assert.equal(p.active(),true);
  assert.equal(p.sample().step,0);
});
test('牧羊犬小队在随手记中停表，返回后清除先前按下的方向键',()=>{
  const p=play('sheep','Pasture');
  p.key('ArrowRight','ArrowRight');p.tick();p.tick();
  const clock=()=>p.node('clock').textContent;
  const before=clock();
  assert.notEqual(before,'0.0 秒');
  p.key('b','KeyB');
  for(let i=0;i<20;i++)p.tick();
  assert.equal(clock(),before);
  p.key('Escape','Escape');p.tick();
  assert.equal(clock(),before);
  for(let i=0;i<45;i++)p.tick();
  assert.equal(p.active(),true);
  assert.notEqual(clock(),before);
});
test('陶轮物语结算后停止上报，重试后恢复',()=>{
  const p=play('pottery','Pottery');
  for(let i=0;i<3;i++)p.node('plus').click();
  p.node('go').click();p.node('colors').firstChild.click();p.node('go').click();
  p.settled('胜利 · 得分 100');
  assert.equal(p.sample().board[6],84);
  p.node('retry').click();
  assert.equal(p.active(),true);
  p.node('go').click();p.node('colors').firstChild.click();p.node('go').click();
  assert.match(outcome('pottery',p.sample(),true),/^失败/);
});
test('陶轮物语局内一级返回只到主菜单，试釉可继续塑形，暂停也可回菜单',()=>{
  const p=play('pottery','Pottery');
  const hall=p.node('.hallReturn'),back=p.node('returnHome');
  assert.equal(hall.hidden,true);
  assert.equal(back.hidden,false);
  p.node('go').click();
  assert.equal(p.node('back').hidden,false);
  p.node('back').click();
  assert.equal(p.node('shape').hidden,false);
  assert.equal(hall.hidden,true);
  back.click();
  assert.equal(p.active(),false);
  assert.equal(p.node('home').hidden,false);
  assert.equal(hall.hidden,false);
  assert.equal(back.hidden,true);
  p.node('start').click();p.node('pause').click();p.node('exit').click();
  assert.equal(p.node('home').hidden,false);
  assert.equal(hall.hidden,false);
  assert.equal(back.hidden,true);
});
test('风筝解线师结算记录最后挂钩，忽略损坏的旧成绩',()=>{
  const p=play('rigging','Rigging',{best0:'bad'});
  const hooks=p.node('pins').children;
  hooks[3].click();hooks[4].click();
  p.settled('胜利');
  assert.equal(p.saved.best0,1);
  assert.deepEqual(p.sample().board,[4]);
  p.node('again').click();assert.equal(p.active(),true);
});
test('花火剧场仅在正式演出结束时记录结果，继续编辑可再次结算',()=>{
  const p=play('fireworks','Fireworks');
  p.node('show').click();p.tick(5000);
  p.settled('失败 · 得分 50');
  p.node('resume').click();assert.equal(p.active(),true);
  p.node('early').click();p.node('show').click();p.tick(5000);
  p.settled('胜利 · 得分 100');
  assert.equal(p.sample().level,1);
  assert.equal(p.sample().time,4.1);
  p.node('menu').click();assert.equal(p.active(),false);
});
test('偏旁工坊盖印记录本局得分和胜负',()=>{
  const p=play('glyph','Glyph');
  for(const name of ['拆开休','拆开村','取休中的木','取村中的木']){
    p.node('tray').querySelectorAll('button').find(b=>b['aria-label']===name).click();
  }
  p.node('print').click();p.settled('胜利 · 得分 3');
});
test('绝壁攀登的无效旧成绩不会污染本次登顶',()=>{
  const p=play('ascent','Ascent',{best0:'bad'});
  for(let i=0;i<8;i++)p.node('grip').click();
  p.settled('胜利');
  assert.equal(p.saved.best0,8);
  assert.equal(p.sample().move.length,4);
});
for(const [id,name,key,code,field] of [
  ['pottery','Pottery','ArrowRight','ArrowRight','reading'],
  ['ascent','Ascent',' ','Space','stats'],
  ['rigging','Rigging','h','KeyH','note'],
  ['sheep','Pasture','q','KeyQ','clock'],
  ['glyph','Glyph','Escape','Escape','heading']
])test(id+' 全局聊天按键不操作游戏',()=>{
  const p=play(id,name);
  const before=p.node(field).textContent;
  p.key(key,code,'arcade-chat');p.tick();p.tick();
  assert.equal(p.node(field).textContent,before);
});

for(const [id,name,panel,target] of [
  ['glyph','Glyph','sheet','print'],
  ['pottery','Pottery','break','wheel'],
  ['rigging','Rigging','sheet','pins']
])test(id+' 首次 Esc 打开暂停且阻止同次取消，再按 Esc 交给弹窗默认关闭',()=>{
  const p=play(id,name);
  const prevented=p.key('Escape','Escape',target);
  assert.equal(p.node(panel).open,true);
  assert.equal(prevented,true,'打开暂停框时须拦截本次 Escape');
  assert.equal(p.key('Escape','Escape',panel),false,'保留原生弹窗的 Esc 关闭');
});
