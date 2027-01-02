'use strict';
(()=>{
  // Use the game's own connection and seat when present. A lobby or offline
  // single-player menu can still join the public channel without joining a match.
  const globalOnly=document.currentScript?.dataset.chat==='public';
  const host=document.createElement('div');
  host.id='arcade-chat';
  const root=host.attachShadow({mode:'open'});
  const $=selector=>root.querySelector(selector);
  const icon='<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 18H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-5l-5 3z"/><path d="M7.5 9h9m-9 4h5"/></svg>';
  const hall=document.querySelector('main > .games')?.parentElement;
  const tableArea=document.querySelector('#roomView > #chat')?.parentElement;
  const wideTable=matchMedia('(min-width:1150px) and (min-aspect-ratio:4/5)');
  const nativeButton=document.querySelector('#chatBtn,#chatToggle');
  const badge=nativeButton?.querySelector('sup,#unread');
  const notes=document.querySelector('#pad,#notes,#note');
  const expand='<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3h5v5m0-5-6 6M8 17H3v-5m0 5 6-6"/></svg>';
  root.innerHTML='<link rel="stylesheet" href="/chat.css">'+
    '<button id="open" aria-label="在线聊天" aria-expanded="false" aria-controls="pane">'+icon+'<span>聊天</span><b hidden></b></button>'+
    '<section id="pane" aria-label="在线聊天" hidden>'+
      '<header><div id="grip">'+icon+'<strong>在线聊天</strong><small id="status" role="status"></small></div>'+
      '<nav aria-label="聊天频道"><button id="room" disabled>房间</button><button id="public" aria-pressed="true">全局</button></nav>'+
      '<button id="size" aria-label="放大聊天框" title="放大聊天框">'+expand+'</button>'+
      '<button id="close" aria-label="收起聊天" title="收起聊天"><svg width="16" height="16" viewBox="0 0 20 20" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 10h12"/></svg></button></header>'+
      '<div id="log" role="log" aria-live="polite" aria-relevant="additions"></div>'+
      '<button id="new" hidden>有新消息 ↓</button>'+
      '<div id="quick"></div><p id="error" role="alert" hidden></p>'+
      '<form><label><span id="identity"></span><input id="alias" aria-label="聊天昵称" maxlength="12" autocomplete="off" hidden></label>'+
      '<div class="line"><input id="text" aria-label="聊天消息" autocomplete="off" enterkeyhint="send"><button id="send" type="submit" disabled>发送</button></div></form></section>';
  const pane=$('#pane'),open=$('#open'),log=$('#log'),field=$('#text'),alias=$('#alias'),later=$('#new');
  const portraits=window.ArcadePortraits;
  let chatFace;
  if(portraits&&!['gdy','mahjong','bigtwo','arena','auction'].includes(location.pathname.split('/')[1])){
    const button=document.createElement('button');
    button.id='chatPortrait';button.type='button';button.title='选择头像';
    button.setAttribute('aria-label','选择头像');
    field.before(button);
    chatFace=portraits.bind(button);
  }
  const grip=$('#grip'),resize=$('#size');
  if(globalOnly){
    root.querySelector('nav').remove();
    const title=grip.querySelector('strong');
    title.textContent='全局聊天';title.style.display='block';
    open.querySelector('span').textContent='全局';
    for(const el of [open,pane])el.setAttribute('aria-label','全局聊天');
  }
  host.toggleAttribute('data-hall',!!hall);
  const collapse=document.currentScript?.dataset.collapse;
  const preference=document.currentScript?.dataset.chatPreference;
  const compact=collapse&&matchMedia(collapse);
  const chatKey=()=>preference+(compact?.matches?'-compact':'');
  function prefersOpen(){
    try{return localStorage.getItem(chatKey())==='1'}catch{return false}
  }
  function remember(){
    if(preference)try{localStorage.setItem(chatKey(),pane.hidden?'0':'1')}catch{}
  }
  if(collapse){
    pane.hidden=preference?!prefersOpen():compact.matches;
    compact.addEventListener('change',e=>{
      if(preference){if(prefersOpen())show();else hide()}
      else if(e.matches)hide();
    });
  }
  host.toggleAttribute('data-open',!pane.hidden);
  const channels={public:[],room:[]},drafts={public:'',room:''},unread={public:0,room:0};
  let channel='public',info={},socket=null,standalone=false,retry,away=false,ready=false;
  let failureTimer,waiting=null,ackTimer;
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
    for(const b of [open.querySelector('b'),badge])if(b){
      b.hidden=!count;b.textContent=count?String(Math.min(99,count)):'';
    }
    if(!globalOnly){
      for(const id of ['room','public']){
        const tab=$('#'+id),name=id==='room'?'房间':'全局';
        tab.setAttribute('aria-pressed',String(channel===id));
        tab.setAttribute('aria-label',name);
        tab.textContent=name+(unread[id]?' '+Math.min(99,unread[id]):'');
      }
      $('#room').disabled=!info.room||!ready;
      $('#room').title=info.room?'房间 '+info.room:'加入联机房间后可用';
      $('#public').title='所有游戏的玩家都能看到';
    }
    $('#status').textContent=ready?'在线':'连接中';
    $('#status').classList.toggle('live',ready);
    grip.title=(ready?'在线':'连接中')+(host.hasAttribute('data-dock')?'':' · 拖动移动');
    $('#send').disabled=!ready||!!waiting||(channel==='room'&&!info.room);
  }
  function markRead(){
    if(pane.hidden||host.hidden||document.hidden)return;
    unread[channel]=0;later.hidden=true;buttons();
  }
  const atBottom=()=>log.scrollHeight-log.scrollTop-log.clientHeight<36;
  function tail(){log.scrollTop=log.scrollHeight;markRead()}
  function append(m){
    const row=document.createElement('div'),label=document.createElement('small'),body=document.createElement('p');
    const stamp=new Date(m.time).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
    row.className=m.mine?'mine':'peer';
    label.textContent=(m.mine?'我':m.name)+'  '+stamp;
    if(portraits?.valid(m.portrait)){
      const photo=document.createElement('i');
      photo.style.cssText=portraits.style(m.portrait);
      photo.className='chatPortrait';label.prepend(photo);
    }
    body.textContent=m.text;
    row.append(label,body);log.append(row);
    if(log.childElementCount>100)log.firstElementChild.remove();
  }
  const phrases=document.querySelector('#chat #phrases');
  function quickReplies(){
    const local=channel==='room';
    const game=local&&phrases?[...phrases.querySelectorAll('button')].map(b=>b.textContent.trim()).filter(Boolean):[];
    const lines=game.length?game:local?['准备好了','等一下','再来一局']:['大家好','有人一起吗？','我来！'];
    $('#quick').replaceChildren(...lines.map(text=>{
      const b=document.createElement('button');
      b.textContent=text;b.onclick=()=>submit(text,false);return b;
    }));
  }
  if(phrases)new MutationObserver(quickReplies).observe(phrases,{childList:true});
  function display(){
    log.replaceChildren();
    for(const m of channels[channel])append(m);
    const local=channel==='room';
    field.placeholder=local?'发给房间 '+info.room:'发给所有玩家';
    field.value=drafts[channel];
    $('#identity').textContent=info.name?'以 '+info.name+' 发送':'昵称';
    alias.hidden=!!info.name;
    alias.placeholder=info.guest||'输入昵称';
    quickReplies();
    later.hidden=true;error('');buttons();tail();
  }
  // The hall and the wide puffer table reserve a column for chat.
  // Elsewhere float above the game and keep the controls usable.
  function dock(){
    const onTable=!!(tableArea&&info.native&&info.room&&wideTable.matches&&!pane.hidden);
    const parent=hall||(onTable?tableArea:document.body);
    if(tableArea)tableArea.classList.toggle('chatting',onTable);
    if(host.parentElement!==parent)parent.append(host);
    host.toggleAttribute('data-dock',!!(hall||onTable)&&!pane.hidden);
    host.toggleAttribute('data-table',onTable);
    host.toggleAttribute('data-open',!pane.hidden);
    open.setAttribute('aria-expanded',String(!pane.hidden));
    nativeButton?.setAttribute('aria-expanded',String(!pane.hidden));
    if(nativeButton)nativeButton.removeAttribute('aria-controls');
    open.hidden=!!nativeButton&&!nativeButton.hidden;
    schedule();
  }
  function hide(){
    root.activeElement?.blur();
    pane.hidden=true;dock();buttons();
  }
  function show(target=channel){
    if(target==='room'&&(!ready||!info.room))return;
    const changed=pane.hidden||channel!==target;
    channel=target;pane.hidden=false;dock();
    if(changed)display();else{buttons();tail()}
  }
  function toggle(){if(pane.hidden)show();else hide();remember()}
  function visibility(){
    const wasHidden=host.hidden;
    host.hidden=!!notes&&!notes.hidden;
    if(host.hidden)root.activeElement?.blur();
    else if(wasHidden&&!pane.hidden)display();
    else if(!pane.hidden&&atBottom())markRead();
    dock();
  }
  if(nativeButton){
    // One panel for both channels, including games that have a chat shortcut in their own toolbar.
    nativeButton.addEventListener('click',e=>{
      e.preventDefault();e.stopImmediatePropagation();toggle();
    },true);
    new MutationObserver(visibility).observe(nativeButton,{attributes:true,attributeFilter:['hidden']});
  }
  if(notes)new MutationObserver(visibility).observe(notes,{attributes:true,attributeFilter:['hidden']});
  if(tableArea)wideTable.addEventListener('change',dock);
  open.onclick=toggle;$('#close').onclick=()=>{hide();remember()};
  if(!globalOnly){$('#room').onclick=()=>show('room');$('#public').onclick=()=>show('public')}
  resize.onclick=()=>{
    const large=host.toggleAttribute('data-large');
    resize.title=large?'缩小聊天框':'放大聊天框';
    resize.setAttribute('aria-label',resize.title);
    schedule();tail();
  };
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const fixedControls='.joy,#boost,#cast,#dash,#powers,#drive,#controls,#touchControls,#slots,#actions,#tools,#hand,#mini,#seats button,#myTray,header.gamebar';
  let manual=null,drag=null,frame=0;
  function move(x,y){
    host.style.left=Math.round(x)+'px';host.style.top=Math.round(y)+'px';
  }
  function position(){
    frame=0;
    if(host.hidden||host.hasAttribute('data-dock')||!host.offsetWidth)return;
    const w=host.offsetWidth,h=host.offsetHeight,margin=innerWidth<760||innerHeight<500?8:16;
    const right=Math.max(margin,innerWidth-w-margin),bottom=Math.max(margin,innerHeight-h-margin);
    if(manual){
      move(clamp(manual.x,margin,right),clamp(manual.y,margin,bottom));
      return;
    }
    // Compare the corners and the spaces immediately above touch controls.
    const choices=[[right,bottom],[right,margin],[margin,bottom],[margin,margin]];
    const boxes=[];
    const selector=fixedControls+',button,input,select,a[href],[role="button"]';
    for(const el of document.querySelectorAll(selector)){
      if(el.closest('#squares,#pad,#notes,#note,dialog:not([open]),[hidden]'))continue;
      const r=el.getBoundingClientRect();
      if(!r.width||!r.height||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)continue;
      if(r.width>innerWidth*.85&&r.height>innerHeight*.6)continue;
      const fixed=el.matches(fixedControls);
      boxes.push([r,fixed?3:1]);
      if(fixed&&r.top>h+margin*2)choices.push([r.left+r.width/2<innerWidth/2?margin:right,r.top-h-margin]);
      if(fixed&&r.bottom+margin<=bottom)choices.push([right,r.bottom+margin],[margin,r.bottom+margin]);
    }
    for(const x of [right,margin])choices.push([x,clamp(76,margin,bottom)],[x,(bottom+margin)/2]);
    let best=Infinity,spot=choices[0];
    for(const pt of choices){
      const [x,y]=pt;
      let overlap=0;
      for(const [r,weight] of boxes){
        const dx=Math.min(r.right+5,x+w)-Math.max(r.left-5,x);
        const dy=Math.min(r.bottom+5,y+h)-Math.max(r.top-5,y);
        if(dx>0&&dy>0)overlap+=weight*(dx*dy+500);
      }
      if(overlap<best){best=overlap;spot=pt}
      if(!overlap)break;
    }
    move(...spot);
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(position)}
  const observer=new ResizeObserver(schedule);
  observer.observe(host);
  if(!hall){
    for(const el of document.querySelectorAll(fixedControls+',main>section,#home,#play,#lobby,#roomView,header,footer'))observer.observe(el);
    new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['class']});
  }
  window.addEventListener('resize',schedule);
  grip.onpointerdown=e=>{
    if(host.hasAttribute('data-dock')||e.button!==0)return;
    const r=host.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top};
    grip.setPointerCapture(e.pointerId);e.preventDefault();
  };
  grip.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    manual={x:e.clientX-drag.x,y:e.clientY-drag.y};schedule();
  };
  grip.onlostpointercapture=()=>{drag=null};
  grip.ondblclick=()=>{manual=null;schedule()};
  visibility();display();
  later.onclick=tail;
  field.oninput=()=>drafts[channel]=field.value;
  alias.onchange=()=>{try{localStorage.setItem('arcade-chat-name',alias.value.trim())}catch{}};
  log.onscroll=()=>{if(atBottom()&&!later.hidden)markRead()};
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&atBottom())markRead()});

  // Do not let typing, including IME confirmation, activate shortcuts or fire weapons.
  root.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.isComposing||e.keyCode===229)return;
    if(e.key==='Escape'){e.preventDefault();hide();remember()}
    if(e.key==='Enter'&&e.repeat)e.preventDefault();
  });
  for(const type of ['click','pointerdown','pointerup','touchstart','wheel','keypress','submit'])
    root.addEventListener(type,e=>e.stopPropagation());
  $('form').onsubmit=e=>{e.preventDefault();submit(field.value,true)};
  function submit(text,typed){
    if(!ready||socket?.readyState!==1)return error('正在连接聊天频道');
    if(waiting)return;
    if(!/[^\s\p{Cf}\p{M}\p{Cc}]/u.test(text))return error('请输入消息');
    if(channel==='room'&&!info.room)return error('请先加入联机房间');
    if(Array.from(text.trim()).length>120)return error('每条消息最多 120 个字');
    waiting={channel,text,typed};
    clearTimeout(ackTimer);
    const pending=waiting;
    ackTimer=setTimeout(()=>{
      if(waiting===pending){waiting=null;buttons();error('未收到发送确认，请检查连接')}
    },6000);
    const native=channel==='room'&&info.native;
    socket.send(JSON.stringify(native?{op:'chat',text}:{op:'chat:send',channel,room:info.room,text,name:alias.value,portrait:chatFace?.()}));
    buttons();field.focus({preventScroll:true});
  }
  function receive(m){
    if(hall&&m.event==='activity'){
      window.dispatchEvent(new CustomEvent('arcade-activity',{detail:m.games}));return;
    }
    if(m.event==='roster')return roster(m);
    if(m.event==='state'){
      if(globalOnly)m={...m,room:'',native:false};
      const changed=info.room!==m.room||info.native!==m.native;
      if(changed){
        channels.room.length=0;unread.room=0;drafts.room='';
        if(info.room||m.room)root.activeElement?.blur();
        channel=m.room?'room':'public';
        if(waiting?.channel==='room')waiting=null;
      }
      info=m;ready=true;dock();display();return;
    }
    if(m.event==='error'){waiting=null;buttons();return error(m.message)}
    if(m.event!=='message'||(globalOnly&&m.channel!=='public')||(m.channel==='room'&&(!info.room||m.room!==info.room)))return;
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
  // Dedicated games reuse the live game connection, including while chat is hidden.
  let management;
  function roster(m){
    management?.dispose();
    management=null;
    if(!m?.players.length)return;
    const box=document.createElement('div');
    box.id='room-host';
    const ui=box.attachShadow({mode:'open'});
    ui.innerHTML='<link rel="stylesheet" href="/room-host.css"><button>移出玩家</button>'+
      '<dialog aria-label="移出玩家"><h2></h2><section></section></dialog>';
    const dialog=ui.querySelector('dialog'),actions=ui.querySelector('section');
    function option(text,action){
      const b=document.createElement('button');
      b.textContent=text;b.onclick=action;actions.append(b);
    }
    function show(player){
      ui.querySelector('h2').textContent=player?'确定将「'+player.name+'」移出房间？':'移出玩家';
      actions.replaceChildren();
      option('返回',()=>player?show():dialog.close());
      if(player)option('确认移出',()=>{
        dialog.close();
        if(socket?.readyState===1)socket.send(JSON.stringify({
          op:'kick',code:m.code,rev:m.version,seat:player.seat,name:player.name
        }));
      });
      else for(const p of m.players)option(p.name+(p.online?'':' · 离线'),()=>show(p));
      if(!dialog.open)dialog.showModal();
      actions.firstChild.focus();
    }
    ui.querySelector('button').onclick=()=>show();
    for(const event of ['keydown','keyup','pointerdown','click'])box.addEventListener(event,e=>e.stopPropagation());
    function mount(){
      const parent=document.querySelector('dialog:modal')||document.body;
      if(box.parentNode!==parent){dialog.close();parent.append(box)}
    }
    const observer=new MutationObserver(mount);
    observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
    mount();
    management={dispose(){observer.disconnect();dialog.close();box.remove()}};
  }
  function attach(ws,own=false){
    roster();
    clearTimeout(retry);
    const prev=socket;
    if(standalone)prev?.close();
    socket=ws;standalone=own;ready=false;waiting=null;buttons();
    ws.addEventListener('open',()=>{
      if(ws===socket)ws.send(JSON.stringify({op:'chat:watch',presence:!!hall,manage:!own&&!globalOnly}));
    });
    ws.addEventListener('message',e=>{
      if(typeof e.data!=='string')return;
      if(info.native&&ws===socket&&e.data.startsWith('{"type":"chat",')){
        const msg=JSON.parse(e.data);
        // Preserve seat speech bubbles when minimized. Both versions of a
        // game speak the same room protocol, so no second broadcast is needed.
        if(!pane.hidden||host.hidden)e.stopImmediatePropagation();
        receive({...msg,event:'message',channel:'room',room:String(msg.code??info.room)});
        if(pane.hidden)setTimeout(buttons,0);
        return;
      }
      if(info.native&&ws===socket&&waiting?.channel==='room'&&e.data.startsWith('{"type":"error",')){
        waiting=null;buttons();return;
      }
      if(ws===socket&&e.data.startsWith('{"type":"removed",')&&['arena','auction','tanks','island'].includes(location.pathname.split('/')[1])){
        error(JSON.parse(e.data).message);return;
      }
      if(!e.data.startsWith('{"type":"arcadeChat",'))return;
      e.stopImmediatePropagation();
      if(ws===socket)receive(JSON.parse(e.data));
    });
    ws.addEventListener('close',()=>{
      if(ws!==socket)return;
      roster();socket=null;ready=false;waiting=null;buttons();
      if(hall)window.dispatchEvent(new Event('arcade-disconnected'));
      if(info.room){root.activeElement?.blur();channel='public';info={};
        channels.room.length=0;unread.room=0;drafts.room='';dock();display()}
      if(!away)retry=setTimeout(fallback,own?3200:700);
    });
  }
  // The Android host shares only the current seat's public room code.
  window.ArcadeChat={attach,get room(){return ready?info.room||'':''},
    // Entry menus share the floating launcher. Keep the actual channel permissions intact.
    entryLauncher(enabled){
      if(nativeButton)nativeButton.hidden=enabled;
      if(globalOnly)open.querySelector('span').textContent=enabled?'聊天':'全局';
      dock();
    }
  };
  window.addEventListener('pagehide',()=>{
    away=true;clearTimeout(retry);if(standalone)socket?.close();
  });
  window.addEventListener('pageshow',()=>{away=false;if(!socket)fallback()});
  if(document.readyState==='complete')fallback();
})();
