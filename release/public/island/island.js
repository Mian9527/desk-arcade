import {ocean} from './ocean.js';
import {surface} from './hud.js';
import {seashore} from './sound.js';
import {Harbor} from './harbor.js';

const $=id=>document.getElementById(id);
const world=$('world'),hud=$('hud'),stage=$('stage'),ui=$('ui'),note=$('note');
const boot=$('loading'),status=$('status');
let game,gfx,ctx,scale=1,rotated=false,hidden=false,mini=false,failed=false,initialized=false;
let appFlags=0,last=0,dirty=true,watermark=0,pxSize=1;
let pointerId=null;
const audio=seashore();
const mem=()=>game.memory.buffer;
const actions={
  save:()=>game?.save(),
  rename(name){
    const raw=new Uint32Array(mem(),game.label(),32);
    raw.fill(0);raw.set(Array.from(name,c=>c.codePointAt(0)).slice(0,30));
    game.renamePlayer();
  },
  release(){if(initialized){game.releaseInput();pointerId=null;}dirty=true;},
  redraw(){dirty=true;},
  match(active,site){if(initialized){game.competition(active,site);dirty=true;}},
  receive(buf){
    const offset=game.packet(buf.byteLength);
    if(!offset){fatal('客户端版本已变化，请刷新游戏');return;}
    new Uint8Array(mem(),offset,buf.byteLength).set(new Uint8Array(buf));game.sync();dirty=true;
  }
};
const harbor=new Harbor(actions);
function progress(n,msg){$('bar').style.width=n+'%';if(msg)status.textContent=msg;}
function fatal(x){
  if(failed)return;
  failed=true;console.error(x);
  boot.hidden=false;boot.classList.remove('ready');
  const message=x?.message||String(x);
  status.textContent=message==='unreachable'?'游戏载入失败，请重新进入':message.slice(0,180);
  const retry=document.createElement('button');retry.textContent='重新进入';retry.onclick=()=>location.reload();status.append(retry);
}
function frameSize(){
  // On mobile, innerWidth includes overflow from the pre-rotation canvas.
  // Size the canvas from the layout viewport, independent of its old bounds.
  const root=document.documentElement;
  const w=Math.max(1,root.clientWidth),h=Math.max(1,root.clientHeight);
  rotated=w<h*.97&&!mini;
  let width=rotated?h:w,height=rotated?w:h;
  if(mini){width=Math.min(w-44,Math.max(363,w*.36));height=Math.round(width*.57);}
  stage.classList.toggle('rotated',rotated);
  stage.style.width=width+'px';stage.style.height=height+'px';
  pxSize=Math.max(1,Math.min(devicePixelRatio||1,2,3200/width,2100/height));
  const cw=Math.round(width*pxSize),ch=Math.round(height*pxSize);
  if(hud.width!==cw||hud.height!==ch){hud.width=cw;hud.height=ch;}
  scale=Math.min(width/1320,height/820);
  ui.style.width=width/scale+'px';ui.style.height=height/scale+'px';ui.style.transform='scale('+scale+')';
  gfx?.resize(cw,ch);
  if(initialized)game.resize(cw,ch,!!document.fullscreenElement);
  dirty=true;last=0;return [cw,ch];
}
function cover(on){
  hidden=on;note.hidden=!on&&!mini;document.body.classList.toggle('covered',on);
  document.title=on?'随手记':'摸鱼小岛 · 3D';
  if(on){actions.release();audio.sound(0);$('paper').focus({preventScroll:true});}
  else {
    $('paper').blur();if(!harbor.room&&!mini)game.pauseGame(0);
    last=0;dirty=true;
  }
}
function control(op,value){
  if(op>=10){harbor.input(op,value);return;}
  if(op===1)harbor.account();
  if(op===2)harbor.contest();
  if(op===3)harbor.confirmLeave();
  if(op===4){
    if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
    else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>harbor.notify('请使用浏览器全屏快捷键'));
    else harbor.notify('此浏览器请使用系统全屏模式');
  }
  if(op===5){
    mini=!!value;document.body.classList.toggle('mini',mini);note.hidden=!mini;
    $('resume').textContent=mini?'还原　F8':'返回　Esc';if(!mini)$('paper').blur();
    frameSize();
  }
  if(op===6)cover(true);
  dirty=true;
}
function point(event,mode){
  const r=hud.getBoundingClientRect();
  let u=rotated?(event.clientY-r.top)/r.height:(event.clientX-r.left)/r.width;
  let v=rotated?(r.right-event.clientX)/r.width:(event.clientY-r.top)/r.height;
  appFlags=game.pointer(u*hud.width,v*hud.height,mode);
  hud.classList.toggle('dragging',!!(appFlags&32768));
  dirty=true;
}
// Both F1 and the canvas button select panel 12 in game.wasm.
const manual=$('islandManual');
const manualPanel=12;
function listen(){
  manual.querySelector('button').onclick=()=>manual.close();
  manual.onclose=()=>{
    if(((appFlags>>3)&31)!==manualPanel)return;
    game.keys(27,1);
    appFlags=game.keys(27,0);
    dirty=true;
  };
  const keyCodes={ShiftLeft:16,ShiftRight:16,Space:32,ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40,
    Escape:27,Tab:9,Enter:13,F1:112,F8:119};
  function key(ev){
    if(manual.open){
      if(ev.code==='F1'){
        ev.preventDefault();
        if(ev.type==='keydown'&&!ev.repeat)manual.close();
      }
      return;
    }
    if(ev.isComposing||ev.ctrlKey||ev.altKey||ev.metaKey)return;
    const down=ev.type==='keydown',code=ev.code;
    if(hidden){
      if(down&&!ev.repeat&&(code==='Escape'||(code==='KeyB'&&document.activeElement!==$('paper')))){
        ev.preventDefault();cover(false);
      }
      return;
    }
    if(mini&&(code==='F8'||code==='Escape')){
      if(down&&!ev.repeat)game.keys(119,1);
      ev.preventDefault();return;
    }
    if(ev.target===$('paper'))return;
    if(harbor.screen){
      if(down&&code==='Escape'){ev.preventDefault();harbor.escape();}
      return;
    }
    if(harbor.room?.state==='countdown')return;
    let n=keyCodes[code]||(/^(Key[A-Z]|Digit[123])$/.test(code)?code.charCodeAt(code.length-1):0);
    if(!n)return;
    if(ev.shiftKey&&code==='Tab')return;
    ev.preventDefault();
    if(down&&ev.repeat)return;
    if(down)audio.unlock();
    appFlags=game.keys(n,down?1:0);dirty=true;
  }
  document.addEventListener('keydown',key);document.addEventListener('keyup',key);
  hud.addEventListener('contextmenu',e=>e.preventDefault());
  hud.addEventListener('pointerdown',e=>{
    if(harbor.screen||hidden||harbor.room?.state==='countdown')return;
    e.preventDefault();audio.unlock();
    if(e.button===2){point(e,3);return;}
    if(pointerId!==null||e.button!==0)return;
    pointerId=e.pointerId;hud.setPointerCapture(pointerId);point(e,1);
  });
  hud.addEventListener('pointermove',e=>{
    if(harbor.screen||hidden||harbor.room?.state==='countdown')return;
    if(pointerId!==null&&e.pointerId!==pointerId)return;
    if(pointerId!==null&&!(e.buttons&1)){point(e,2);pointerId=null;return;}
    point(e,0);
  });
  hud.addEventListener('pointerup',e=>{
    if(e.pointerId!==pointerId||e.button!==0)return;
    pointerId=null;point(e,2);
    if(hud.hasPointerCapture(e.pointerId))hud.releasePointerCapture(e.pointerId);
  });
  const cancel=e=>{if(e.pointerId===pointerId)actions.release();};
  hud.addEventListener('pointercancel',cancel);hud.addEventListener('lostpointercapture',cancel);
  hud.addEventListener('wheel',e=>{
    if(harbor.screen||hidden)return;
    e.preventDefault();game.scroll(-Math.sign(e.deltaY));dirty=true;
  },{passive:false});
  function away(){
    if(hidden)return;
    actions.release();
    if((appFlags&7)===1&&!harbor.room&&!mini&&!harbor.screen)game.pauseGame(1);
    if(document.hidden)audio.sound(0);
    last=0;dirty=true;
  }
  window.addEventListener('blur',away);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)away();else {last=0;dirty=true;}});
  window.addEventListener('pagehide',()=>{game.save();harbor.flush();});
  window.addEventListener('pageshow',e=>{if(e.persisted){harbor.ensure();last=0;dirty=true;}});
  window.addEventListener('resize',frameSize);document.addEventListener('fullscreenchange',frameSize);
  $('resume').addEventListener('click',()=>{if(hidden)cover(false);if(mini)game.keys(119,1);});
  world.addEventListener('webglcontextlost',e=>{e.preventDefault();game.save();fatal('显卡连接暂时中断，请重新进入');});
  window.addEventListener('error',e=>{if(e.error)fatal(e.error);});
}


function draw(t){
  if(failed)return;
  requestAnimationFrame(draw);
  if(document.hidden||hidden){last=0;return;}
  const menu=((appFlags>>3)&31)!==0||!!(appFlags&4096);
  const cutoff=harbor.screen?180:menu?100:mini?40:0;
  if(!dirty&&t-last<cutoff)return;
  const dt=last?Math.min(.128,Math.max(0,(t-last)/1000)):0;
  last=t;dirty=false;
  appFlags=game.frame(dt);
  harbor.tick();
  if(watermark!==appFlags){
    watermark=appFlags;
    hud.dataset.scene=['island','pier','aquarium'][appFlags&7];
    hud.dataset.phase=['aim','charge','cast','wait','strike','fight','land','caught','lost'][(appFlags>>8)&15];
    hud.dataset.panel=String((appFlags>>3)&31);
    if(((appFlags>>3)&31)===manualPanel){
      if(!manual.open){manual.showModal();manual.scrollTop=0;}
    }else if(manual.open)manual.close();
    hud.dataset.paused=String(!!(appFlags&4096));
  }
}
async function start(){
  progress(6,'正在载入海岛');
  const signin=harbor.resume();
  const compiled=WebAssembly.compileStreaming(fetch('./game.wasm'));
  gfx=await ocean(world,mem,value=>progress(8+value*64));
  progress(76,'正在布置码头');
  ctx=surface(hud,mem,gfx.album,$('island-title'));
  const system={fd_close:()=>8,fd_seek:()=>8,poll_oneoff:()=>52,fd_write:(id,ptr,count,out)=>{
    const m=new DataView(mem());let n=0;
    for(let k=0;k<count;k++)n+=m.getUint32(ptr+k*8+4,true);
    m.setUint32(out,n,true);return 0;
  }};
  const instance=await WebAssembly.instantiate(await compiled,{island:{
    clock:()=>Date.now()/1000,
    calendar:t=>{const d=new Date(t*1000);return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();},
    render:gfx.render,mesh:gfx.mesh,waves:gfx.waves,sound:audio.sound,control,hud:ctx,
    store:(op,ptr,len)=>harbor.storage(op,ptr,len,mem())
  },wasi_snapshot_preview1:system});
  game=instance.exports;game._initialize();
  await signin;
  actions.rename(harbor.player?.name||'绑定昵称');
  progress(88,'正在布置水族馆');
  const [w,h]=frameSize();
  await new Promise(resolve=>requestAnimationFrame(resolve));
  game.init(w,h,crypto.getRandomValues(new Uint32Array(1))[0],gfx.software);
  initialized=true;listen();harbor.begin();
  progress(100,'即将靠岸');
  watermark=-1;
  draw(performance.now());
  document.body.dataset.ready='true';
  requestAnimationFrame(()=>{
    if(failed)return;boot.classList.add('ready');
    setTimeout(()=>{if(!failed)boot.hidden=true;},390);
  });
}
start().catch(fatal);
