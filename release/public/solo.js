'use strict';
// One socket for public chat and activity. Play state, scores and notes stay on this device.
(()=>{
 const slug=location.pathname.split('/')[1];
 let socket,reconnect,away=false,playing=false,last=null;
 const guideStyle=document.createElement('link');
 guideStyle.rel='stylesheet';
 guideStyle.href='/guide.css';
 document.head.append(guideStyle);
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
 function report(){
   if(socket?.readyState!==WebSocket.OPEN)return;
   const active=playing&&!away&&!document.hidden&&!memo.open;
   if(last!==active){last=active;socket.send(JSON.stringify({op:'state',active}))}
 }
 function pause(){window.dispatchEvent(new Event('arcade-pause'));report()}
 function connect(){
   if(away||socket||!/^https?:$/.test(location.protocol))return;
   const ws=socket=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/'+slug+'/play');
   window.ArcadeChat?.attach(ws);
   ws.addEventListener('open',()=>{last=null;report()});
   ws.addEventListener('close',()=>{
     if(socket!==ws)return;
     socket=null;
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
 window.ArcadeSolo=Object.freeze({active(on){playing=!!on;report()},notes(){toggle(true)},guide});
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
