'use strict';
// Loaded only in the embedded game. No socket or persistent solo saves.
(()=>{
 let seed=Number(location.hash.slice(1))||1,frame=0,serial=0;
 const initial=seed;
 const epoch=1767225600000+seed,now=()=>frame*1000/60;
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const NativeDate=Date;
 window.Date=class extends NativeDate{
  constructor(...args){super(...(args.length?args:[epoch+Math.floor(now())]))}
  static now(){return epoch+Math.floor(now())}
 };
 Object.defineProperty(performance,'now',{value:now});
 for(const name of ['localStorage','sessionStorage']){
  const data=new Map();
  Object.defineProperty(window,name,{value:{
   getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k),clear:()=>data.clear()
  }});
 }
 const timers=new Map();
 function schedule(fn,delay=0,loop=false){
  const step=Math.max(1,Math.ceil(delay*.06)||1);
  timers.set(++serial,{fn,at:frame+step,repeat:loop?step:0});
  return serial;
 }
 window.requestAnimationFrame=fn=>schedule(()=>fn(now()));
 window.setTimeout=(fn,d,...a)=>schedule(()=>fn(...a),d);
 window.setInterval=(fn,d,...a)=>schedule(()=>fn(...a),d,true);
 window.cancelAnimationFrame=window.clearTimeout=window.clearInterval=id=>timers.delete(id);
 for(const kind of ['blur','visibilitychange'])addEventListener(kind,e=>{
  if(kind==='blur'&&e.target===window){
   for(const [code,key] of localKeys)window.queueControl?.(['keyup',code,key]);
   localKeys.clear();
  }
  if(e.target===window||e.target===document)e.stopImmediatePropagation();
 },true);
 Object.defineProperties(document,{hidden:{value:false},visibilityState:{value:'visible'}});
 const captured=new Map(),localKeys=new Map();
 Element.prototype.setPointerCapture=function(id){captured.set(id,this)};
 Element.prototype.hasPointerCapture=function(id){return captured.get(id)===this};
 Element.prototype.releasePointerCapture=id=>captured.delete(id);
 const kinds=['pointerdown','pointermove','pointerup','pointercancel','click','dblclick','contextmenu','mousedown','mouseup','mousemove','keydown','keyup','input','change'];
 const pathOf=el=>{
  const path=[];
  while(el&&el!==document.body){
   const parent=el.parentElement;if(!parent)return null;
   path.unshift(Array.prototype.indexOf.call(parent.children,el));el=parent;
  }
  return path;
 };
 function capture(e){
  if(!e.isTrusted)return;
  e.stopImmediatePropagation();
  const el=e.target,type=e.type;
  if(el.closest?.('a')){e.preventDefault();return}
  if(type.startsWith('key')){
   if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||!/^(Key[A-Z]|Digit\d|Arrow(Up|Down|Left|Right)|Space|Enter|Escape|Shift(Left|Right)|Backspace|Tab|Numpad\d)$/.test(e.code))return;
   if(type==='keydown')localKeys.set(e.code,e.key);else localKeys.delete(e.code);
   e.preventDefault();window.queueControl?.([type,e.code,e.key]);return;
  }
  const path=pathOf(el);
  if(!path)return;
  if(type==='input'||type==='change'){
   window.queueControl?.([type,path,String(el.value).slice(0,64)]);return;
  }
  if(el.closest('input,select,textarea'))return;
  if(type==='click'||type==='contextmenu')e.preventDefault();
  if(type.endsWith('move')&&!e.buttons&&el.tagName!=='CANVAS')return;
  window.queueControl?.([type,path,Math.round(e.clientX),Math.round(e.clientY),e.buttons,e.button]);
 }
 for(const kind of kinds)addEventListener(kind,capture,true);
 const pressed=new Map(),held=[new Map(),new Map()],pointers=[];

 function apply([seat,type,path,x,y,buttons,button]){
  const pointerId=seat+1,init={bubbles:true,cancelable:true};
  let target=document.body,event;
  if(type==='release'){
   for(const [code,key] of held[seat])apply([seat,'keyup',code,key]);
   if(pointers[seat])apply([seat,'pointercancel',pointers[seat],0,0,0,0]);
   return;
  }
  if(type.startsWith('key')){
   if(type==='keydown')held[seat].set(path,x);else held[seat].delete(path);
   const owners=pressed.get(path)||new Set();pressed.set(path,owners);
   if(type==='keydown'){if(owners.has(seat))return;owners.add(seat);if(owners.size>1)return}
   else{owners.delete(seat);if(owners.size)return}
   event=new KeyboardEvent(type,{...init,key:x,code:path});
  }else{
   if(type==='pointerdown')pointers[seat]=path;
   if(type==='pointerup'||type==='pointercancel')pointers[seat]=null;
   for(const index of path)target=target?.children[index];
   if(type.startsWith('pointer'))target=captured.get(pointerId)||target;
   if(!target||target.closest('a'))return;
   if(type==='input'||type==='change'){
    if(!target.matches('input:not([type=file]),textarea,select'))return;
    target.value=x;event=new Event(type,init);
   }else{
    event=new PointerEvent(type,{...init,clientX:x,clientY:y,buttons,button,detail:1,pointerId,pointerType:'mouse',isPrimary:true});
   }
  }
  Object.defineProperty(event,'timeStamp',{value:now()});
  target.dispatchEvent(event);
  if(type==='pointerup'||type==='pointercancel')captured.delete(pointerId);
 }
 window.sharedStep=(tick,inputs)=>{
  while(frame<tick){
   frame++;
   // Rebuild the random stream at each tick. Off-clock work (audio, layout,
   // extensions) must never advance the next simulation step's generator.
   seed=initial+Math.imul(frame,0x9e3779b9)>>>0;
   seed=Math.imul(seed^(seed>>>16),0x21f0aaad);
   seed=Math.imul(seed^(seed>>>15),0x735a2d97);
   seed^=seed>>>15;
   if(frame===tick)inputs.forEach(apply);
   for(const [id,t] of [...timers]){
    if(t.at>frame||!timers.has(id))continue;
    if(t.repeat)t.at+=t.repeat;else timers.delete(id);
    t.fn();
   }
  }
  return frame;
 };
})();