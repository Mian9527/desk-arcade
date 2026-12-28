'use strict';
(()=>{
 let session;
 function stop(){
  if(!session)return;
  clearInterval(session.flush);session.observer.disconnect();session.el.remove();session=null;
 }
 function render({$,g,room,send,button}){
  const field=$('field');
  if(g.phase==='end'){stop();return}
  field.hidden=false;field.style.cssText='width:100%;min-width:0;overflow:hidden;position:relative;aspect-ratio:8/5';
  $('prompt').textContent=room.ready?'点击游戏区域使用键盘':'等待队友重新连接';
  if(room.host)$('moves').append(button('结束协作',()=>send('finish')));
  if(session?.seed===g.board.seed){
   session.ready=room.ready;
   if(!room.ready)session.inputs.length=0;
   return;
  }
  stop();
  const el=document.createElement('iframe'),seed=g.board.seed;
  el.title=document.title;el.style.cssText='position:absolute;inset:0;display:block;border:0;width:1280px;height:800px;transform-origin:top left';
  el.src='shared.html#'+seed;
  const observer=new ResizeObserver(()=>{
   const scale=field.clientWidth/1280;
   el.style.transform='scale('+scale+')';
  });
  const s=session={el,seed,observer,ready:room.ready,queue:[],cursor:0,time:0,target:0,inputs:[]};
  function pump(){
   if(!s.loaded||session!==s||s.busy)return;
   s.busy=true;
   const now=window.seatScreen?.realTime||(()=>performance.now());
   const deadline=now()+12;
   while(s.time<s.target){
    const next=s.queue[s.cursor],at=Math.min(next?.[0]??s.target,s.time+4);
    const data=next?.[0]===at?s.queue[s.cursor++][1]:[];
    s.time=el.contentWindow.sharedStep(at,data);
    if(now()>deadline)break;
   }
   if(s.cursor===s.queue.length){s.queue=[];s.cursor=0}
   s.busy=false;
   if(s.time<s.target)setTimeout(pump,0);
  }
  s.pump=pump;
  el.onload=()=>{
   if(session!==s)return;
   s.loaded=true;
   el.contentWindow.queueControl=e=>{
    if(!s.ready||s.target-s.time>6)return;
    if(e[0].endsWith('move')){
     const last=s.inputs.findLastIndex(a=>a[0]===e[0]);
     if(last>=0)s.inputs.splice(last,1);
    }
    s.inputs.push(e);
   };
   pump();
  };
  s.flush=setInterval(()=>{
   if(s.inputs.length&&s.ready)send('input',{events:s.inputs.splice(0,16)});
  },25);
  field.replaceChildren(el);observer.observe(field);
 }
 render.stop=stop;
 render.receive=m=>{
  const s=session;if(!s)return;
  if(m.type==='replay'){
   s.queue=window.seatScreen?m.history.filter(([tick])=>tick>s.time):m.history;
   s.cursor=0;s.target=m.tick;
  }
  else{
   s.target=m.batch[0];
   if(m.batch[1].length)s.queue.push(m.batch);
  }
  s.pump();
 };
 window.ArcadeRender=render;
})();
