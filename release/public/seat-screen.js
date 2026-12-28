'use strict';
// Loaded before the game's scripts, only inside the replay document.
(()=>{
  const slug=location.pathname.split('/')[1];
  let socket,clock=0,epoch=Date.now(),started=false;
  for(const key of ['localStorage','sessionStorage']){
    const data=new Map();
    Object.defineProperty(window,key,{value:{
      getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k),clear:()=>data.clear()
    }});
  }
  window.WebSocket=class extends EventTarget{
    static OPEN=1;
    constructor(url,protocol){
      super();
      this.readyState=1;this.bufferedAmount=0;this.protocol=protocol||'';
      if(new URL(url,location.href).pathname==='/'+slug+'/play')socket=this;
      queueMicrotask(()=>this.onopen?.({target:this}));
    }
    send(){}
    close(){this.readyState=3}
  };
  const now=performance.now.bind(performance),raf=requestAnimationFrame.bind(window);
  Object.defineProperty(performance,'now',{value:()=>started?clock:now()});
  window.requestAnimationFrame=fn=>raf(()=>fn(performance.now()));
  const real=Date.now;
  Date.now=()=>started?epoch+clock:real();
  // Replay is read-only and muted, including hidden keyboard shortcuts.
  window.AudioContext=window.webkitAudioContext=undefined;
  document.addEventListener('play',e=>{e.target.muted=true},true);
  function receive(m){
    if(slug==='island')return window.seatScreen.island(m);
    const e=new MessageEvent('message',{data:JSON.stringify(m)});
    socket.dispatchEvent(e);
    socket.onmessage?.(e);
  }
  window.seatScreen={
    ready:()=>slug==='island'?!!window.seatScreen.island:!!socket?.onmessage,
    realTime:now,
    init(start,info,seat){
      started=true;epoch=start;
      if(info)receive(info);
      if(['tanks','arena','auction'].includes(slug))receive({type:'user',name:(seat+1)+' 号位',bound:true,face:0});
    },
    at(ms){clock=ms},
    receive(ms,m){clock=ms;receive(m)}
  };
})();
