'use strict';
// One socket for public chat and activity. Saves and private notes stay on this device.
(()=>{
 if(document.currentScript?.hasAttribute('data-shared')){
   window.ArcadeSolo={guide,active(){},track(type,read){window.sharedState=read}};
   return;
 }
 const slug=location.pathname.split('/')[1];
 let socket,reconnect,away=false,playing=false,last=null;
 const guideStyle=document.createElement('link');
 guideStyle.rel='stylesheet';
 guideStyle.href='/guide.css';
 document.head.append(guideStyle);
 if(document.currentScript?.hasAttribute('data-guide-only')){
   window.ArcadeSolo={guide};
   return;
 }
 // Only the local branch of a two-level game carries data-online.
 if(document.currentScript?.hasAttribute('data-online')){
   const selector='a[href="/"],a[href="/#regional/tiles"]';
   function parentLink(link){
     link.setAttribute('href','./');
     link.textContent='‹ 返回上一级';
     link.removeAttribute('aria-label');
   }
   const link=document.querySelector(selector);
   if(link)parentLink(link);
   else {
     // Some games redraw the entire header whenever their menu changes.
     new MutationObserver(records=>{
       for(const record of records)for(const node of record.addedNodes){
         if(node.nodeType!==1)continue;
         const back=node.matches(selector)?node:node.querySelector(selector);
         if(back)parentLink(back);
       }
     }).observe(document.body,{childList:true,subtree:true});
   }
 }
 // Opt in after rendering a guide. Use the game's own return action, never
 // dialog.close(): some games must restore a pause menu or a previous page.
 function guide(selector,exit){
   const heading=document.querySelector(selector);
   if(!heading)return;
   heading.querySelector('.arcade-guide-close')?.remove();
   const panel=heading.parentElement;
   if(typeof exit!=='function'){
     const actions=panel.querySelectorAll(exit||'button:not([hidden])');
     if(actions.length!==1)return;
     exit=()=>actions[0].click();
   }
   const close=document.createElement('button');
   close.type='button';
   close.className='arcade-guide-close';
   close.setAttribute('aria-label','关闭');
   close.title='关闭';
   // Fallback for translucent panels, with the game's own surface on top.
   const rgb=getComputedStyle(heading).color.match(/\d+/g);
   if(rgb&&rgb[0]*.299+rgb[1]*.587+rgb[2]*.114<145)close.classList.add('on-paper');
   close.onclick=e=>{e.stopPropagation();exit()};
   heading.append(close);
   const layers=[];
   for(let el=panel;el&&el!==document.body;el=el.parentElement){
     const {backgroundColor:color,backgroundImage:image,overflowY}=getComputedStyle(el);
     if(!layers.length){
       if(image&&image!=='none')layers.push(image);
       if(color&&color!=='rgba(0, 0, 0, 0)')layers.push(`linear-gradient(${color},${color})`);
     }
     if(!/auto|scroll/.test(overflowY))continue;
     el.classList.add('arcade-guide-scroll');
     el.scrollTop=0;
     break;
   }
   // Always terminate translucent layers with an opaque backing, even when
   // the page is the scroller or this heading is reused by a different guide.
   heading.style.setProperty('--guide-surface',[...layers,'var(--guide-paper)'].join(', '));
 }
 const memo=document.createElement('dialog');
 memo.setAttribute('aria-label','随手记');
 memo.style.cssText='position:fixed;inset:0;border:0;max-width:none;max-height:none;box-sizing:border-box;padding:0;margin:0;width:100vw;height:100dvh;background:white;color:#252826;z-index:999999';
 // Native dialogs provide focus trapping, but only ordinary elements can host a shadow tree.
 const content=document.createElement('div');
 content.style.height='100%';
 memo.append(content);
 const panel=content.attachShadow({mode:'open'});
 panel.innerHTML='<style>section{display:flex;flex-direction:column;height:100%;background:white;color:#292d34;font:15px system-ui,sans-serif}header{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #ddd;padding:14px 20px;background:#f7f8fa}button{border:0;background:none;color:inherit;cursor:pointer;font:inherit}textarea{border:0;outline:0;resize:none;padding:24px;flex:1;color:inherit;background:white;font:inherit;line-height:1.6}</style><section><header>随手记<button>返回　Esc</button></header><textarea aria-label="随手记内容" placeholder="记录事项…" spellcheck="false"></textarea></section>';
 const field=panel.querySelector('textarea'),favicon=document.querySelector('link[rel=icon]');
 let title,icon;
 document.body.append(memo);
 // Record only gameplay counters and moves. No DOM, save blobs, names or typed text.
 const groups={
   board:'ply moves history log check captures passes side player pieces',
   puzzle:'moves history steps mistakes hints lives solved matched pairs errors attempts grid cells',
   sport:'sets goals runs shots pins strokes speed distance lap wins holes inning balls rolls throws',
   strategy:'wave day hp energy gold food money cash deck hand enemies towers resources',
   sim:'day money cash gold population food energy orders wins losses resources',
   action:'hp lives combo streak wave distance speed hits misses kills coins rings jumps energy time',
   cards:'hand hands cards deck trick tricks pot chips bid bet dealer history log stock piles trump multiplier',
   tiles:'hand hands wall deck discards river banker dealer wind fan hu melds history log',
   tokens:'hand deck tiles history log trick points'
 };
 groups.table=groups.cards;groups.boards=groups.board;
 let reader,kind,lastRow='',poll;
 function counters(obj,keys){
   const row={};
   for(const key of keys.split(' ')){
     const value=obj?.[key];
     if(Number.isFinite(value))row[key]=Math.round(value*100)/100;
     else if(typeof value==='boolean'||(typeof value==='string'&&/^[a-zA-Z0-9_+-]{1,24}$/.test(value)))row[key]=value;
     else if(Array.isArray(value))row[key]=value.length;
   }
   return row;
 }
 function sample(){
   if(!reader||socket?.readyState!==1)return;
   try{
     const g=reader();if(!g)return;
     const row=counters(g,'mode phase status level stage index round turn actor winner won over score points step result done end moves time remaining path tick progress history ms '+groups[kind]);
     const players=g.players||g.ps||g.hands||g.scores||g.score;
     if(Array.isArray(players))row.players=players.slice(0,10).map(p=>Number.isFinite(p)?p:Array.isArray(p)?p.length:
       counters(p,'score points hp hand cards melds discards river chips bet total wins tricks hu'));
     if(g.result&&typeof g.result==='object')row.result=counters(g.result,'win won winner score points total fan');
     const moves=[g.moves,g.log,g.history,g.path].find(Array.isArray);
     const last=g.last?.move??moves?.at(-1)??g.last;
     const move=last?.m??last?.move??last;
     if(Number.isFinite(move))row.move=move;
     else if(Array.isArray(move))row.move=move.filter(Number.isInteger).slice(0,16);
     else if(move)row.move=counters(move,'from to a b x y piece tile card suit rank side seat action pass check captured');
     if(kind==='board'||kind==='boards'){
       const board=g.board||g.state?.board||g.log?.at?.(-1)?.board;
       if(Array.isArray(board)&&board.length<=100&&board.every(Number.isInteger))row.board=board;
       if(Array.isArray(g.moves)&&g.moves.length&&Number.isInteger(g.moves.at(-1)))row.path=g.moves.slice(-16).filter(Number.isInteger);
     }
     const body=JSON.stringify(row);
     if(body!=='{}'&&body!==lastRow&&body.length<3000){
       socket.send(JSON.stringify({op:'journal',data:row}));lastRow=body;
     }
   }catch{/* Diagnostics must not interrupt a game or its saves. */}
 }
 function watch(active){
   if(!reader)return;
   if(active&&!poll){
     lastRow='';sample();
     poll=setInterval(sample,['board','cards','tiles','tokens','table','boards'].includes(kind)?200:1500);
   }else if(!active&&poll){sample();clearInterval(poll);poll=null}
 }
 function report(){
   if(socket?.readyState!==WebSocket.OPEN)return;
   const active=playing&&!away&&!document.hidden&&!memo.open;
   if(last!==active){
     if(!active)watch(false);
     last=active;socket.send(JSON.stringify({op:'state',active}));
     if(active)watch(true);
     window.PuzzleArchive?.connect(active?socket:null);
   }
 }
 function pause(){window.dispatchEvent(new Event('arcade-pause'));report()}
 function connect(){
   if(away||socket||!/^https?:$/.test(location.protocol))return;
   const ws=socket=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/'+slug+'/play');
   window.ArcadeChat?.attach(ws);
   ws.addEventListener('open',()=>{last=null;report()});
   ws.addEventListener('close',()=>{
     if(socket!==ws)return;
     watch(false);socket=null;
     if(!away)reconnect=setTimeout(connect,3000);
   });
 }
 function toggle(on){
   if(on===memo.open)return;
   if(on){
     title=document.title;icon=favicon?.getAttribute('href');
     try{field.value=localStorage.getItem('hall-notes')||''}catch{}
     memo.showModal();pause();document.title='随手记';
     if(favicon)favicon.href='data:,';
     field.focus();
   }else{
     memo.close();document.title=title;
     if(icon)favicon.setAttribute('href',icon);
     report();
   }
 }
 panel.querySelector('button').onclick=()=>toggle(false);
 memo.addEventListener('cancel',e=>{e.preventDefault();toggle(false)});
 field.oninput=()=>{try{localStorage.setItem('hall-notes',field.value)}catch{}};
 window.addEventListener('keydown',e=>{
   if(memo.open){
     if(e.key==='Escape'){e.preventDefault();toggle(false)}
     e.stopImmediatePropagation();return;
   }
   if(e.isComposing||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.code!=='KeyB')return;
   if(e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable=true]'))return;
   e.preventDefault();e.stopImmediatePropagation();toggle(true);
 },true);
 window.ArcadeSolo=Object.freeze({track(type,get){kind=type;reader=get},active(on){playing=!!on;report()},notes(){toggle(true)},guide});
 document.addEventListener('visibilitychange',()=>document.hidden?pause():report());
 window.addEventListener('pagehide',()=>{
   away=true;pause();clearTimeout(reconnect);
   socket?.close();socket=null;
 });
 window.addEventListener('pageshow',()=>{away=false;connect();report()});
 // Chat handles its keyboard events in the shadow root. A modal pause here
 // would immediately make that input inert and redirect focus back to play.
 connect();
})();
