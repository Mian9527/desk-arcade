'use strict';
(()=>{
  // Use the game's own connection and seat when present. A lobby or offline
  // single-player menu can still join the public channel without joining a match.
  const host=document.createElement('div');
  host.id='arcade-chat';
  const root=host.attachShadow({mode:'open'});
  const $=selector=>root.querySelector(selector);
  const icon='<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 18H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-5l-5 3z"/><path d="M7.5 9h9m-9 4h5"/></svg>';
  root.innerHTML='<link rel="stylesheet" href="/chat.css">'+
    '<button id="open" aria-label="在线聊天" aria-expanded="false" aria-controls="pane">'+icon+'<span>聊天</span><b hidden></b></button>'+
    '<section id="pane" aria-label="在线聊天" hidden>'+
      '<header>'+icon+'<strong>在线聊天</strong><small id="status" role="status"></small><button id="close" aria-label="收起聊天">×</button></header>'+
      '<nav><button id="room" hidden>房间</button><button id="public">公共频道</button></nav>'+
      '<div id="log" role="log" aria-live="polite" aria-relevant="additions"></div>'+
      '<button id="new" hidden>有新消息 ↓</button>'+
      '<div id="quick"></div><p id="error" role="alert" hidden></p>'+
      '<form><label><span id="identity"></span><input id="alias" aria-label="聊天昵称" maxlength="12" autocomplete="off" hidden></label>'+
      '<div class="line"><input id="text" aria-label="聊天消息" autocomplete="off" enterkeyhint="send"><button id="send" type="submit">发送</button></div></form></section>';
  const pane=$('#pane'),open=$('#open'),log=$('#log'),field=$('#text'),alias=$('#alias'),later=$('#new');
  const notes=document.querySelector('#pad,#notes,#note');
  const nativeButton=document.querySelector('#chatBtn,#chatToggle');
  const nativeTitle=document.querySelector('#chat h3');
  const publicButton=document.createElement('button');
  const channels={public:[],room:[]},drafts={public:'',room:''},unread={public:0,room:0};
  let channel='public',info={},socket=null,standalone=false,retry,away=false,ready=false;
  let failureTimer,waiting=null;
  try{alias.value=localStorage.getItem('arcade-chat-name')||''}catch{}
  function error(text){
    clearTimeout(failureTimer);
    const box=$('#error');
    box.textContent=text;
    box.hidden=!text;
    if(text)failureTimer=setTimeout(()=>box.hidden=true,3300);
  }
  function buttons(){
    const count=unread.public+unread.room;
    open.querySelector('b').hidden=!count;
    open.querySelector('b').textContent=count>99?'99+':String(count);
    $('#public').textContent='公共频道'+(unread.public?' · '+unread.public:'');
    publicButton.textContent='公共'+(unread.public?' · '+unread.public:'');
    $('#room').hidden=!info.room;
    $('#room').textContent='房间 '+(info.room||'')+(unread.room?' · '+unread.room:'');
    for(const id of ['room','public'])$('#'+id).setAttribute('aria-pressed',String(channel===id));
    $('#status').textContent=ready?'在线':'连接中';
    $('#status').classList.toggle('live',ready);
    $('#send').disabled=!ready||!!waiting;
  }
  function markRead(){
    if(pane.hidden||document.hidden)return;
    unread[channel]=0;later.hidden=true;buttons();
  }
  const atBottom=()=>log.scrollHeight-log.scrollTop-log.clientHeight<36;
  function tail(){log.scrollTop=log.scrollHeight;markRead()}
  function append(m){
    const row=document.createElement('div'),label=document.createElement('small'),body=document.createElement('p');
    const stamp=new Date(m.time).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
    row.className=m.mine?'mine':'peer';
    label.textContent=(m.mine?'我':m.name)+'  '+stamp;
    body.textContent=m.text;
    row.append(label,body);log.append(row);
    if(log.childElementCount>100)log.firstElementChild.remove();
  }
  function display(){
    log.replaceChildren();
    for(const m of channels[channel])append(m);
    const local=channel==='room';
    field.placeholder=local?'发给同房玩家':'发给所有游戏的玩家';
    field.value=drafts[channel];
    $('#identity').textContent=info.name?'以 '+info.name+' 发送':'昵称';
    alias.hidden=!!info.name;
    alias.placeholder=info.guest||'输入昵称';
    $('#quick').replaceChildren();
    for(const text of local?['准备好了','等一下','再来一局']:['大家好','有人一起吗？','我来！']){
      const b=document.createElement('button');
      b.textContent=text;b.onclick=()=>submit(text,false);$('#quick').append(b);
    }
    later.hidden=true;error('');buttons();tail();
  }
  function hide(){
    pane.hidden=true;open.setAttribute('aria-expanded','false');
    if(root.activeElement)root.activeElement.blur();
  }
  function show(target){
    if(target==='room'&&info.native){
      hide();
      if(document.querySelector('#chat')?.hidden)nativeButton?.click();
      document.querySelector('#message')?.focus({preventScroll:true});
      return;
    }
    channel=target;
    pane.hidden=false;open.setAttribute('aria-expanded','true');display();
    if(matchMedia('(pointer:fine)').matches)field.focus({preventScroll:true});
  }
  function visibility(){
    host.hidden=!!notes&&!notes.hidden;
    if(host.hidden)hide();
    open.hidden=!!nativeButton&&!nativeButton.hidden;
  }
  if(nativeTitle){
    publicButton.type='button';
    publicButton.setAttribute('aria-label','公共频道');
    publicButton.style.cssText='display:inline-flex;vertical-align:middle;white-space:nowrap;margin-left:7px;border:1px solid currentColor;border-radius:10px;padding:3px 7px;min-width:0;min-height:0;height:auto;font:600 12px/1.3 sans-serif;color:inherit;background:transparent;box-shadow:none';
    publicButton.onclick=e=>{e.stopPropagation();show('public')};
    nativeTitle.append(publicButton);
  }
  for(const el of [notes,nativeButton])if(el)new MutationObserver(visibility).observe(el,{attributes:true,attributeFilter:['hidden']});
  document.body.append(host);visibility();
  // Keep the launcher clear of dash, spells and the touch joysticks. The
  // controls can appear after joining a match or rotating a phone.
  const controls=[...document.querySelectorAll('.joy,#boost,#cast,#dash,#powers,#drive,#controls,#touchControls,#slots,#actions')];
  function position(){
    if(!open.offsetWidth)return;
    const dock=host.getBoundingClientRect(),h=open.offsetHeight;
    let bottom=dock.bottom;
    const boxes=controls.map(el=>el.getBoundingClientRect())
      .filter(r=>r.width&&r.height&&r.right>dock.left-5&&r.left<dock.right+5)
      .sort((a,b)=>b.bottom-a.bottom);
    for(const r of boxes)if(r.top<bottom+6&&r.bottom>bottom-h-6&&r.top>h+12)bottom=r.top-9;
    open.style.bottom=(dock.bottom-bottom)+'px';
  }
  if(controls.length){
    const observer=new ResizeObserver(position);
    for(const control of [...controls,open])observer.observe(control);
    window.addEventListener('resize',position);
  }
  open.onclick=()=>pane.hidden?show(info.room?'room':'public'):hide();
  $('#close').onclick=hide;
  $('#room').onclick=()=>show('room');
  $('#public').onclick=()=>show('public');
  later.onclick=tail;
  field.oninput=()=>drafts[channel]=field.value;
  alias.onchange=()=>{try{localStorage.setItem('arcade-chat-name',alias.value.trim())}catch{}};
  log.onscroll=()=>{if(atBottom()&&!later.hidden)markRead()};
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&atBottom())markRead()});
  document.addEventListener('pointerdown',e=>{
    if(!pane.hidden&&!e.composedPath().includes(host)&&e.target!==publicButton)hide();
  },true);
  // Do not let typing, including IME confirmation, activate shortcuts or fire weapons.
  root.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.isComposing||e.keyCode===229)return;
    if(e.key==='Escape'){e.preventDefault();hide()}
    if(e.key==='Enter'&&e.repeat)e.preventDefault();
  });
  for(const type of ['click','pointerdown','pointerup','touchstart','wheel','keypress','submit'])
    root.addEventListener(type,e=>e.stopPropagation());
  $('form').onsubmit=e=>{e.preventDefault();submit(field.value,true)};
  function submit(text,typed){
    if(!ready||socket?.readyState!==1)return error('正在连接聊天频道');
    if(waiting)return;
    if(!text.trim())return error('请输入消息');
    if(Array.from(text.trim()).length>120)return error('每条消息最多 120 个字');
    waiting={channel,text,typed};
    socket.send(JSON.stringify({op:'chat:send',channel,room:info.room,text,name:alias.value}));
    buttons();field.focus({preventScroll:true});
  }
  function receive(m){
    if(m.event==='state'){
      const changed=info.room!==m.room||info.native!==m.native;
      if(changed){
        channels.room.length=0;unread.room=0;drafts.room='';
        if(info.room||m.native)hide();
        channel=m.room&&!m.native?'room':'public';
      }
      info=m;ready=true;display();return;
    }
    if(m.event==='error'){waiting=null;buttons();return error(m.message)}
    if(m.event!=='message'||(m.channel==='room'&&(!info.room||m.room!==info.room)))return;
    if(m.mine&&waiting?.channel===m.channel){
      if(waiting.typed&&drafts[m.channel]===waiting.text){
        drafts[m.channel]='';
        if(channel===m.channel)field.value='';
      }
      waiting=null;error('');
    }
    const list=channels[m.channel];
    list.push(m);
    if(list.length>100)list.shift();
    const here=m.channel===channel&&!pane.hidden&&!host.hidden;
    const follow=here&&(m.mine||atBottom());
    if(!m.mine&&(!follow||document.hidden))unread[m.channel]=Math.min(99,unread[m.channel]+1);
    if(here){
      append(m);
      if(follow)tail();
      else later.hidden=false;
    }
    buttons();
  }
  function fallback(){
    if(away||socket)return;
    const protocol=location.protocol==='https:'?'wss:':'ws:';
    attach(new WebSocket(protocol+'//'+location.host+'/chat'),true);
  }
  function attach(ws,own=false){
    clearTimeout(retry);
    const prev=socket;
    if(standalone)prev?.close();
    socket=ws;standalone=own;ready=false;waiting=null;buttons();
    ws.addEventListener('open',()=>{
      if(ws===socket)ws.send(JSON.stringify({op:'chat:watch'}));
    });
    ws.addEventListener('message',e=>{
      if(typeof e.data!=='string'||!e.data.startsWith('{"type":"arcadeChat",'))return;
      e.stopImmediatePropagation();
      if(ws===socket)receive(JSON.parse(e.data));
    });
    ws.addEventListener('close',()=>{
      if(ws!==socket)return;
      socket=null;ready=false;waiting=null;buttons();
      if(info.room)hide();
      if(!away)retry=setTimeout(fallback,own?3200:700);
    });
  }
  window.ArcadeChat={attach};
  window.addEventListener('pagehide',()=>{
    away=true;clearTimeout(retry);if(standalone)socket?.close();
  });
  window.addEventListener('pageshow',()=>{away=false;if(!socket)fallback()});
  if(document.readyState==='complete')fallback();
})();
