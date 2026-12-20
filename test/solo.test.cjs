'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../release/public/solo.js'),'utf8');

// A synthetic document and socket. Never open a port or touch browser storage.
function fixture(){
  const sent=[],connections=[],memo=new EventTarget(),field={value:'',focus(){}};
  const w=new EventTarget(),doc=new EventTarget(),root={querySelector:s=>s==='textarea'?field:{}};
  Object.assign(memo,{
    style:{},open:false,setAttribute(){},append(){},showModal(){this.open=true},close(){this.open=false}
  });
  Object.assign(doc,{
    hidden:false,title:'游戏',querySelector:()=>null,body:{append(){}},head:{append(){}},
    createElement:tag=>tag==='dialog'?memo:{style:{},attachShadow:()=>root},
  });
  let pauses=0;
  w.addEventListener('arcade-pause',()=>pauses++);
  class Socket extends EventTarget{
    static OPEN=1;
    constructor(url){super();this.url=url;this.readyState=0;connections.push(this)}
    open(){this.readyState=1;this.dispatchEvent(new Event('open'))}
    close(){this.readyState=3;this.dispatchEvent(new Event('close'))}
    send(raw){sent.push(JSON.parse(raw))}
  }
  const storage=new Map();
  vm.runInNewContext(code,{
    document:doc,window:w,location:{pathname:'/testgame/',protocol:'https:',host:'arcade.example'},
    getComputedStyle:node=>node.style,
    WebSocket:Socket,Event,clearTimeout,setTimeout(){throw Error('unexpected reconnect')},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
  });
  function key(key,code,{inChat=false,repeat=false}={}){
    const e=new Event('keydown',{cancelable:true});
    const node={closest:s=>inChat&&s.includes('#arcade-chat')?node:null};
    Object.defineProperty(e,'target',{value:node});
    Object.assign(e,{key,code,repeat});
    w.dispatchEvent(e);
    return e.defaultPrevented;
  }
  return {w,doc,memo,field,key,sent,connections,pauses:()=>pauses};
}
test('manual close forwards exactly one return action and never guesses between choices',()=>{
  const {w,doc}=fixture();
  let pinned,returns=0,stopped=0;
  const back={click(){returns++}},other={click(){assert.fail('wrong manual action')}};
  const grain='radial-gradient(white, transparent)',paper='rgb(255, 242, 206)';
  const panel={style:{overflowY:'auto',backgroundImage:grain,backgroundColor:paper},scrollTop:100,classList:new Set(),
    querySelectorAll:selector=>selector==='#back'?[back]:[other,back]};
  const heading={parentElement:panel,style:{color:'rgb(42, 50, 68)',setProperty(key,value){this[key]=value}},
    querySelector:()=>pinned,append(button){assert.equal(pinned,undefined);pinned=button}};
  doc.querySelector=s=>s==='#title'?heading:null;
  doc.createElement=tag=>({tag,classList:new Set(),remove(){pinned=undefined},
    setAttribute(key,value){this[key]=value}});
  const {guide}=w.ArcadeSolo;
  guide('#title');
  assert.equal(pinned,undefined);
  guide('#title','#back');
  assert.equal(panel.scrollTop,0);
  assert.ok(panel.classList.has('arcade-guide-scroll'));
  assert.equal(heading.style['--guide-surface'],`${grain}, linear-gradient(${paper},${paper}), var(--guide-paper)`);
  assert.equal(pinned.tag,'button');
  assert.equal(pinned.type,'button');
  assert.equal(pinned['aria-label'],'关闭');
  assert.ok(pinned.classList.has('on-paper'));
  const click=()=>pinned.onclick({stopPropagation(){stopped++}});
  click();
  assert.equal(returns,1);
  panel.style={overflowY:'visible',backgroundImage:'none',backgroundColor:'rgba(0, 0, 0, 0)'};
  guide('#title',()=>{returns+=10});
  assert.equal(heading.style['--guide-surface'],'var(--guide-paper)');
  click();
  assert.equal(returns,11);
  assert.equal(stopped,2);
  panel.querySelectorAll=()=>[back];
  guide('#title');
  click();
  assert.equal(returns,12);
});
test('chat focus and B in a chat field do not open a modal or pause the game',()=>{
  const {w,key,memo,pauses}=fixture();
  w.dispatchEvent(new Event('focusin'));
  assert.equal(key('b','KeyB',{inChat:true}),false);
  assert.equal(key('b','KeyB',{repeat:true}),false);
  assert.equal(memo.open,false);
  assert.equal(pauses(),0);
  assert.ok(key('b','KeyB'));
  assert.equal(memo.open,true);
  assert.equal(pauses(),1);
  assert.ok(key('Escape','Escape'));
  assert.equal(memo.open,false);
});
test('notes remain local and duplicate presence states never reach the socket',()=>{
  const {w,doc,memo,field,key,sent,connections}=fixture();
  assert.equal(connections[0].url,'wss://arcade.example/testgame/play');
  connections[0].open();
  w.ArcadeSolo.active(true);
  w.ArcadeSolo.active(true);
  w.ArcadeSolo.notes();
  assert.equal(doc.title,'随手记');
  field.value='仅本机';
  field.oninput();
  key('Escape','Escape');
  assert.equal(doc.title,'游戏');
  w.ArcadeSolo.notes();
  assert.equal(field.value,'仅本机');
  memo.dispatchEvent(new Event('cancel',{cancelable:true}));
  assert.equal(memo.open,false);
  assert.deepEqual(sent,[false,true,false,true,false,true].map(active=>({op:'state',active})));
});
test('hiding pauses, pagehide closes the socket and a restored page opens exactly one new connection',()=>{
  const {w,doc,sent,connections,pauses}=fixture();
  connections[0].open();
  w.ArcadeSolo.active(true);
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(pauses(),1);
  w.dispatchEvent(new Event('pagehide'));
  assert.equal(connections[0].readyState,3);
  assert.equal(pauses(),2);
  doc.hidden=false;
  w.dispatchEvent(new Event('pageshow'));
  w.dispatchEvent(new Event('pageshow'));
  assert.equal(connections.length,2);
  connections[1].open();
  assert.deepEqual(sent,[false,true,false,true].map(active=>({op:'state',active})));
});
