'use strict';
// The controller still owns every real button, selection, timer and game rule.
// Only read public seat information, never retain a reference to a private hand.
window.ArcadeTable=(()=>{
  const {game:id,kind,online}=document.currentScript.dataset;
  const tiles=kind==='tiles';
  // [active container, hand, replaced seats, pass-through wrappers, status]
  const localTiles={
    hebei:['main article:has(> .board)', '.rack', '.board', '', '.caption'],
    qilu:['#play','.hand','.felt,:scope>.rack','#controls','.bar'],
    jinma:['.match','.rack','.felt','.dock','.info'],
    zhongyuan:['#game','#hand','.board','.dock',''],
    hainan:['.play','.rack','.others,.felt,.bottom>.own','.bottom',':scope>.line'],
    guangxi:['.table','#rack','.felt','.tray','.ribbon'],
    hefei:['.board:has(> .felt)','.hand','.felt','.tray','.ribbon'],
    northwest:['.game','.hand','.felt','.tray',':scope>.line'],
    ximah:['#game','#hand','#felt','#desk',':scope>.bar'],
    yunma:['.match','.rack','.felt','',':scope>.bar'],
    guima:['.game','.hand','.felt','.controls','.meta'],
    ganma:['.game','.hand','.felt','.tray',':scope>.strip'],
    fuma:['.game','.hand','.felt','',':scope>.info'],
    dongma:['.game','.hand','.felt',':scope>.rack',':scope>.strip'],
    tianma:['.board:has(> .felt)','.hand','.felt',':scope>.rack',':scope>.strip'],
    beima:['.table','.hand','.others,.middle,.mine','',':scope>.strap'],
    nanjing:['.game','.rack','.felt,.keys','',':scope>.bar'],
    shangma:['.game','.rack','.felt,.keys','',':scope>.bar'],
    hangma:['.desk','.hand','.opponents,.center,.seat.me','#controls',':scope>.line'],
    wuhan:['#board','.hand','#felt','#rack','#strip'],
    changma:['.desk','.bottom .rack','.felt','.bottom',':scope>.strip'],
    twmah:['.game','.hand','.felt','',':scope>.line'],
    hkmah:['#game','#hand','#opponents,.mid','.felt,.rack',':scope>.strip'],
    guangma:['#game','#rack','#felt','.tray','#round'],
    mcr:['.board:has(>.felt)','.hand','.felt','','.meta']
  };
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const label=(names,i)=>typeof names==='function'?names(i):names?.[i];
  const scoreLabel=({score,scoreText,scoreUnit})=>{
    if(scoreText!=null)return String(scoreText);
    if(typeof score==='string')return score;
    if(!Number.isFinite(score))return '';
    if(id==='fiftyone'&&scoreUnit==null)return '累计 '+score+' 分';
    const unit=scoreUnit??(id==='whist'?'墩':'分');
    return (unit==='分'&&score>0?'+':'')+score+(unit?' '+unit:'');
  };
  const rotation=(i,me,n)=>(i-me+n)%n;
  const role=(i,me,humans)=>i===me?'':humans>1&&i<humans?'同屏':'电脑';
  function localTileData({state:s,engine:e,names,me=0,label:face,humans,scores,covered}){
    if(!s)return;
    face??=e.label||e.tile||e.name||e.face;
    const viewer=covered?-1:me;
    const pub=RegionalTiles.project(id,s,e,face,viewer);
    const rows=pub.rows.map((p,i)=>({...p,name:label(names,i),score:scores?.[i]??p.score,face:[0,7,5,6][id==='mcr'?s.players[i].id:i],
      badge:role(i,me,humans||s.humans||1),dealer:pub.dealer===i}));
    return {...pub,rows,me:Math.max(0,me)};
  }
  function player(row,pos,turn){
    const face=Number.isInteger(row.face)&&row.face>=0&&row.face<9?row.face:pos%9;
    const name=row.name||'第 '+(pos+1)+' 席';
    const score=scoreLabel(row);
    const count=Number.isFinite(row.count)&&row.count>=0;
    const badge=row.badge==='电脑'&&/^电脑\s*\d+$/.test(name)?'':row.badge;
    const details=String(row.info??'').split(/\s*·\s*/).filter(part=>
      !(count&&pos&&!tiles&&/^(?:余\s*)?\d+\s*张$/.test(part))&&!(row.dealer&&part==='庄家'));
    const tags=[turn?'行动中':'',badge,row.ready?'听牌':'',row.flowers?.length?'花 '+row.flowers.length:'',...details];
    const extra=[...new Set(tags.filter(Boolean))].join(' · ');
    const stock=tiles||!pos||!count?'':'<arc-count><arc-backs>'+('<i></i>').repeat(Math.min(5,row.count))+'</arc-backs>'+row.count+' 张</arc-count>';
    return '<arc-player data-pos="'+pos+'"'+(turn?' data-active':'')+(row.dealer?' data-dealer':'')+'>'+
      '<arc-avatar style="background-position:'+face%3*50+'% '+Math.floor(face/3)*50+'%"></arc-avatar>'+
      '<arc-caption><b title="'+esc(name)+'">'+esc(name)+'</b>'+
      (score?'<strong>'+esc(score)+'</strong>':'')+stock+'</arc-caption>'+
      (extra?'<arc-tag title="'+esc(extra)+'">'+esc(extra)+'</arc-tag>':'')+'</arc-player>';
  }
  const stone=(name,mark='')=>name==='背'?'<arc-stone class="mj-stone back" aria-label="背面"></arc-stone>':
    '<arc-stone class="mj-stone" aria-label="'+esc(name)+'" '+mark+'>'+MJTiles.face(name)+'</arc-stone>';
  const stones=list=>list.map(t=>stone(t)).join('');
  function bank(row,i,pos){
    const melds=row.sets.map(({list,from,secret})=>{
      const side=from==null?0:rotation(from,i,4);
      const sideways=side===3?0:side===1?list.length-1:side===2?1:-1;
      return '<arc-meld>'+list.map((t,j)=>stone(t,!secret&&j===sideways?'data-called':'')).join('')+'</arc-meld>';
    }).join('');
    const flowers=row.flowers.length?'<arc-meld data-flower>'+stones(row.flowers)+'</arc-meld>':'';
    const hidden=pos?(row.exposed?.length?stones(row.exposed):stone('背').repeat(row.count)):'';
    const slots=(row.exposed?.length??row.count)+row.sets.reduce((n,m)=>n+m.list.length+.5,0)+row.flowers.length;
    return '<arc-bench data-pos="'+pos+'" style="--slots:'+Math.max(14,slots)+'">'+
      hidden+melds+flowers+'</arc-bench>';
  }
  function tileSurface(g){
    let html='',winds='',rivers='';
    const longest=Math.max(...g.rows.map(r=>r.river.length));
    const lines=Math.max(2,Math.ceil(longest/7));
    for(let i=0;i<4;i++){
      const row=g.rows[i],pos=rotation(i,g.me,4),active=i===g.turn;
      html+=player(row,pos,active)+bank(row,i,pos);
      if(row.last.length)html+='<arc-last data-pos="'+pos+'" aria-label="最近出牌">'+stones(row.last)+'</arc-last>';
      winds+='<arc-wind data-pos="'+pos+'"'+(active?' data-active':'')+'>'+'东南西北'[rotation(i,g.dealer,4)]+'</arc-wind>';
      rivers+='<arc-river data-pos="'+pos+'" aria-label="'+esc(row.name)+'的牌河">'+stones(row.river)+'</arc-river>';
    }
    const special=g.specials?.length||g.specialText?'<arc-special title="'+esc(g.specialText)+'"><span>'+
      esc(g.specialText||'特殊牌')+'</span>'+stones([...new Set(g.specials||[])])+'</arc-special>':'';
    return html+special+'<arc-compass style="--lines:'+lines+'">'+winds+'<b>'+g.left+'</b><small>余牌</small>'+rivers+'</arc-compass>';
  }
  // Poker controls continue to use their own ids/events. Keep exchanges, bidding,
  // trump choices, the cribbage board and every special action in their original DOM.
  // Entries additionally identify the central play area, utility row and status text.
  const localPoker={
    hearts:['#app>.desk','.hand','.inlay,.seat,.last,.trick','.felt','.info','.exchange','','.last'],
    cribbage:['#app>.match','.hand','.opponent','.play,.felt','.meta,.board','.middle,.countzone','aside','.feedback'],
    gin:['#app>.table','.hand','.score,.hiddenhand','.rack,.rail','.round','.center','.metrics','.readout'],
    whist:['#app.game','.hand','.felt','',':scope>.status','','','.felt .lead'],
    eights:['#app>.desk','#hand','#seats,.keys','','.meta','.arena','.mine','.message'],
    fiftyone:['#app>.board','.hand','.rivals','','.meta','.felt','.mine','.preview'],
    shangyou:['#app>.game','#hand','.seats','','.meta','.pool','.status','.status #tip'],
    zhengfen:['#app>.board','.hand','.seats','.dock','.rail','.felt','.dock>.line','.tip'],
    qianfen:['#app>.board','.hand','.seats','.rack',':scope>.line','.felt','.rack>.line','.message'],
    zhaojia:['#game>.match','.hand','.seat','.felt','.stats','.middle','.handbar','.middle'],
    paoyao:['#app>.board','#hand','.seat','.felt','.score','.center','.tools','#feedback'],
    wakeng:['#board','#hand','.opponents','.arena,.desk','','.center','.desk>.strip','#feedback'],
    sandayi:['#app>.board','.hand','.north,.west,.east','.felt,.rack','.hud','.kitty,.tricks','.self','.self>span'],
    wsk:['main>.board','.hand','.seats','#controls,.felt','.ledger','.center','.handtop','.ribbon'],
    redten:['#app>.game','#hand','.seat','.felt,.tray','.ribbon','.trick','.mine','#tip'],
    pengyou:['#app>.board','.hand','.people','',':scope>.status','.cloth','.tools','.explain'],
    chao:['#app.board','.hand','.seat','#dock','.score','.felt','#dock>.line','#dock>.line'],
    gongzhu:['#app>.match','.hand','.seat,.center','.tray,.felt','.strip','.sales','','.notice'],
    chudi:['#app>.room','.hand','.seat','.felt,.rack','.meta','.middle','.info','#tip'],
    daban:['#app.game','.hand','.rivals,.orbit','.felt,.rack','.strip','.center','.self','#tip'],
    dgg:['#app>.game','#hand','.seats','.felt,.rack','.meta','.center','.rack>.row','#msg'],
    baohuang:['#scene>.game','.hand','.seat','.felt,.dock','.bar','.center','.player','.ticker'],
    gouji:['#app.match','#hand','#players','.arena,#table,#dock','#score','#center','#cue','#cue>span'],
    shuangkou:['#game:has(>#felt)','#hand','#seats,.ring','#felt,#console','#ribbon','.middle','','#cue'],
    pdk:['#match','#hand','.rivals','.felt,.bottom','.ribbon','.middle','.me','#feedback'],
    tractor:['#board','#cards','.seat','#stage','#top','.center','.tools','#controls>div'],
    guandan:['#app>.game','.hand','.player','.felt,#rack','.bar','.center','.racktop','#controls>.info'],
    doudizhu:['#game>.board','.hand','.seats','.dock','.bar','.pond','.myline','#cue']
  };
  const order={
    2:['self','north'],3:['self','west','east'],4:['self','east','north','west'],
    5:['self','east','ne','nw','west'],6:['self','east','ne','north','nw','west']
  };
  function localPokerData({state:s,engine:e,names,me=0,human,humans,info,scores,scoreUnit}){
    if(!s?.hands?.length)return;
    me=Math.max(0,me);
    const n=s.hands.length;
    const points=scores===undefined?[s.scores,s.total,s.totals,s.score].find(a=>Array.isArray(a)&&a.length===n):scores;
    // In Chao's first deal the opening seat is only a placeholder until a bid or a bottom flip.
    const pendingDealer=id==='chao'&&s.round===1&&!s.bid&&!s.lit;
    const dealer=pendingDealer?null:id==='doudizhu'?s.land:s.dealer;
    const rows=s.hands.map((hand,i)=>{
      const play=s.front?.[i];
      const badge=human?(i===me?'':human(i)?'同屏':'电脑'):role(i,me,humans||s.humans||1);
      const front=play?.map(c=>id==='baohuang'&&c===18&&s.called>=0?e.face(s.called):String(SeatCardLabel(e,c)));
      return {name:label(names,i),face:[0,6,5,7,2,8][i],badge,score:label(points,i),scoreUnit,
        dealer:dealer===i,info:info?.(i),count:hand.length,front};
    });
    // Cribbage keeps the last pegging turn while revealing, counting and after a win.
    if(id==='cribbage'){
      const turn=s.phase==='discard'?me:s.phase==='peg'?s.turn:null;
      return {me,turn,rows};
    }
    const simultaneous=id==='hearts'&&['pass','ready'].includes(s.phase);
    const turn=simultaneous?me:id==='whist'?e.turn(s):s.turn??s.actor;
    return {me,turn,rows};
  }
  function place(i,me,n){
    // Hearts passes left to the next seat. Whist also numbers west first.
    const rel=rotation(i,me,n);
    const clockwise=id==='hearts'||id==='whist';
    return order[n]?.[clockwise?(n-rel)%n:rel];
  }
  function pokerSurface(g){
    const n=g.rows.length;
    return g.rows.map((row,i)=>{
      const rel=rotation(i,g.me,n);
      const position=place(i,g.me,n)||'north';
      const cards=row.front||[];
      const front=!row.front?'':'<arc-front data-play-seat="'+i+'" style="--played:'+cards.length+'">'+
        (cards.length?cards.map(c=>'<arc-card>'+ (Cards.picture(c)||esc(c))+'</arc-card>').join(''):'不出')+'</arc-front>';
      return '<arc-place data-place="'+position+'" data-index="'+i+'">'+player(row,rel,i===g.turn)+front+'</arc-place>';
    }).join('');
  }
  function cardsArea(scene,profile,hand){
    const [,,,,,middle,utils]=profile;
    markAll(scene,middle,'middle');
    markAll(scene,utils,'utility');
    if(!hand)return;
    // The same game can use grouped ranks locally and individual cards online.
    const stacks=hand.querySelectorAll('.stack:has(gdy-face)');
    const group=stacks.length>0;
    hand.toggleAttribute('data-grouped',group);
    const faces=group?stacks:Array.from(hand.querySelectorAll('gdy-face'),face=>
      face.closest('button')||face.parentElement);
    hand.toggleAttribute('data-has-cards',!!faces.length);
    if(!faces.length){
      for(const key of ['--cards','--rows','--cols'])hand.style.removeProperty(key);
      return;
    }
    hand.style.setProperty('--cards',faces.length);
    const compact=innerHeight<=530&&innerWidth>innerHeight;
    const limit=group?Math.max(6,Math.floor(innerWidth/(compact?52:innerWidth<680?45:63))):
      innerWidth<=640?14:innerWidth<=900?18:23;
    const rows=Math.ceil(faces.length/limit);
    hand.style.setProperty('--rows',rows);
    hand.style.setProperty('--cols',Math.ceil(faces.length/rows));
    for(const el of faces){
      let parent=el.parentElement;
      while(parent&&parent!==hand){
        mark(parent,'card-row');parent=parent.parentElement;
      }
      mark(el,'piece');
      if(!group){
        const paper=el.querySelector('gdy-face').parentElement;
        if(paper!==el)mark(paper,'paper');
      }
    }
  }

  const mark=(node,part)=>{if(node&&node.dataset.tablePart!==part)node.dataset.tablePart=part};
  const markAll=(scene,selector,part)=>{if(selector)scene.querySelectorAll(selector).forEach(el=>mark(el,part))};
  function setArea(scene,profile,hand){
    const [, ,removed,groups,head]=profile;
    markAll(scene,removed,'source');
    markAll(scene,groups,'group');
    markAll(scene,head,'status');
    mark(hand,'hand');
    // Only the game's own visible hand is resized. All selected, wild and
    // disabled states are still provided by the controller.
    if(hand&&tiles){
      // Waiting and claim windows can replace playable buttons with plain
      // stones. Only count direct faces, never the face inside a button.
      const n=hand.querySelectorAll('button,:scope>.mj-stone').length;
      const width=Math.max(1,n);
      hand.style.setProperty('--cards',width);
      hand.style.setProperty('--columns',Math.ceil(width/(width>9?2:1)));
      // A sorted draw may be anywhere. Only use a controller's explicit mark.
      // Shanghai's "fresh" marks possible declarations, not a drawn tile.
      const drawn=hand.querySelector('button:is(.drawn,.draw,.new)')||
        (id==='guangma'?hand.querySelector('button:has(>.mj-stone.fresh)'):
          id==='tianma'||id==='nanjing'?hand.querySelector('button.fresh'):null);
      const previous=hand.querySelector('[data-table-part=drawn]');
      if(previous&&previous!==drawn)previous.removeAttribute('data-table-part');
      mark(drawn,'drawn');
    }
    if(!tiles)cardsArea(scene,profile,hand);
    const controls=el=>{
      for(const child of el.children){
        if(child.dataset.tablePart==='group')controls(child);
        else if((!child.dataset.tablePart||['commands','note'].includes(child.dataset.tablePart))&&
          !child.matches('arc-surface,dialog,script,style,template')){
          mark(child,child.matches('button,input,select')||child.querySelector('button,input,select')?'commands':'note');
        }
      }
    };
    controls(scene);
    for(const button of scene.querySelectorAll('[data-table-part=commands] button')){
      button.toggleAttribute('data-gold',/^(?:打出|出牌|胡|和牌|自摸|确定|确认|叫分|抢地主)/.test(button.textContent.trim()));
    }
  }
  function paint(scene,data){
    let surface=scene.querySelector(':scope>arc-surface');
    if(!surface){
      surface=document.createElement('arc-surface');
      scene.prepend(surface);
    }
    const content=tiles?tileSurface(data):pokerSurface(data);
    if(surface._view!==content){
      if(!surface._view)surfaceSize?.observe(surface);
      surface._view=content;
      surface.innerHTML=content;
      surface.dataset.count=data.rows.length;
      if(!tiles)scheduleSurface();
      if(id==='wuhan')surface.querySelectorAll('arc-player').forEach(node=>{
        const target=scene.querySelector(+node.dataset.pos?'.rival.r'+node.dataset.pos:'.myriver');
        if(!target)return;
        node.setAttribute('role','button');node.tabIndex=0;
        node.setAttribute('aria-label',target.getAttribute('aria-label'));
        node.onclick=()=>target.click();
        node.onkeydown=event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();target.click()}};
      });
    }
  }
  // A new public play can change the space between the top and bottom seats
  // without resizing the felt. Measure both after the controller finishes.
  const surfaceSize=tiles?null:new ResizeObserver(scheduleSurface);
  let read,current,frame=0;
  function scheduleSurface(){
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      const surface=current?.querySelector(':scope>arc-surface');
      if(!surface?.isConnected)return;
      const rect=surface.getBoundingClientRect();
      const left=rect.left+rect.width*.26,right=rect.right-rect.width*.26;
      let top=rect.top,bottom=rect.bottom;
      for(const place of surface.children){
        const where=place.dataset.place;
        if(where==='east'||where==='west')continue;
        const self=where==='self';
        const node=self?place.querySelector('arc-front'):place;
        if(!node)continue;
        const box=node.getBoundingClientRect();
        if(box.right<left||box.left>right)continue;
        if(self)bottom=Math.min(bottom,box.top-4);
        else top=Math.max(top,box.bottom+4);
      }
      const room=Math.max(0,Math.min(bottom-top,rect.height*.68));
      const center=Math.min(bottom-room*.5,Math.max(top+room*.5,rect.top+rect.height*.54));
      current.style.setProperty('--middle',Math.round(surface.offsetTop+center-rect.top)+'px');
      current.style.setProperty('--middle-room',Math.floor(room)+'px');
      current.style.setProperty('--stage-height',surface.offsetHeight+'px');
      current.style.setProperty('--below',current.clientHeight-surface.offsetTop-surface.offsetHeight+'px');
    });
  }
  function measure(){
    if(!current?.isConnected)return;
    const bar=document.querySelector('body>header,main>header,body>nav,#shell>header');
    const h=bar&& !current.contains(bar)?Math.max(0,bar.getBoundingClientRect().bottom):0;
    current.style.setProperty('--bar-height',Math.ceil(Math.min(innerHeight*.19,h))+'px');
  }
  function activate(scene){
    if(scene===current){if(scene)measure();return}
    if(current){
      current.removeAttribute('data-table-layout');
      const surface=current.querySelector(':scope>arc-surface');
      if(surface){surfaceSize?.unobserve(surface);surface.remove()}
      for(const key of ['--bar-height','--middle','--middle-room','--stage-height','--below'])current.style.removeProperty(key);
      current.querySelectorAll('[data-table-part=hand]').forEach(el=>{
        for(const key of ['--cards','--rows','--cols','--columns'])el.style.removeProperty(key);
        el.removeAttribute('data-grouped');el.removeAttribute('data-has-cards');
      });
      current.querySelectorAll('[data-table-part]').forEach(el=>el.removeAttribute('data-table-part'));
      current.querySelectorAll('[data-gold]').forEach(el=>el.removeAttribute('data-gold'));
    }
    current=scene;
    document.documentElement.toggleAttribute('data-table-open',!!scene);
    if(scene){scene.dataset.tableLayout=kind;measure()}
  }
  function sync(){
    const profile=(tiles?localTiles:localPoker)[id];
    if(!profile||!read)return;
    const scene=document.querySelector(profile[0]);
    if(!scene||scene.closest('[hidden]')||!scene.getClientRects().length)return activate(null);
    const hand=scene.querySelector(profile[1]);
    if(!hand&&!scene.querySelector('.handoff,.cover,.covered,.shield,.pass,#tray,.actions,.moves,#controls,#rack,.countzone,.prompt,.wait'))return activate(null);
    const data=tiles?localTileData(read()):localPokerData(read());
    if(!data)return activate(null);
    activate(scene);
    setArea(scene,profile,hand);
    paint(scene,data);
  }
  // solo.js turns the game header into a direct link to the mode picker.
  // Let the controller handle its own menu, pause, handoff and result actions.
  function guardExit(event){
    if(event.defaultPrevented||event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    const link=event.target.closest?.('a[href="./"]');
    if(!link||link.hasAttribute('download')||link.target&&link.target!=='_self'||
      !link.textContent.includes('返回上一级')||!current?.isConnected||!current.getClientRects().length)return;
    const state=read()?.state;
    if(!state||state.result||state.end||['end','over','done'].includes(state.phase))return;
    event.preventDefault();
    if(document.querySelector('#arc-table-leave'))return;
    const prompt=document.createElement('dialog');
    prompt.id='arc-table-leave';
    prompt.setAttribute('aria-labelledby','arc-leave-title');
    prompt.setAttribute('aria-describedby','arc-leave-note');
    prompt.innerHTML='<h2 id="arc-leave-title">离开牌桌？</h2>'+
      '<p id="arc-leave-note">本局尚未结束。返回上一级会离开当前牌桌，未保存的操作可能丢失。</p>'+
      '<div><button type="button" autofocus>取消</button><button type="button">确认离开</button></div>';
    const [cancel,exit]=prompt.querySelectorAll('button');
    // Keep game shortcuts (including Escape and Space) off the underlying hand.
    const shield=e=>{if(prompt.open)e.stopImmediatePropagation()};
    window.addEventListener('keydown',shield,true);
    window.addEventListener('keyup',shield,true);
    prompt.onclick=e=>e.stopPropagation();
    cancel.onclick=()=>prompt.close();
    exit.onclick=()=>{exit.disabled=true;location.assign(link.href)};
    prompt.onclose=()=>{
      window.removeEventListener('keydown',shield,true);
      window.removeEventListener('keyup',shield,true);
      prompt.remove();
      if(link.isConnected)link.focus({preventScroll:true});
    };
    document.body.append(prompt);
    prompt.showModal();
  }
  function watch(get){
    read=get;
    const start=()=>{
      if(online==='0'&&(tiles?localTiles:localPoker)[id]&&document.querySelector('script[src="/solo.js"][data-online]')){
        window.addEventListener('click',guardExit);
      }
      const monitor=new MutationObserver(records=>{
        if(records.some(m=>!m.target.closest?.('arc-surface,#arcade-chat,dialog')))sync();
      });
      monitor.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
      sync();
    };
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
    else queueMicrotask(start);
  }
  function network({room,g,name,$}){
    const scene=$('match');
    if(!scene||g.phase==='end'){activate(null);return}
    const me=room.me,n=room.count;
    const rows=Array.from({length:n},(_,i)=>{
      const user=room.users.find(u=>u.seat===i);
      const detail=g.details?.[i]||'';
      const extra=g.benches?.[i]||{};
      const count=String(detail).match(/(\d+)\s*张/);
      return {...extra,name:name(i),face:user?.face??[0,6,5,7,2,8][i],dealer:g.compass?.dealer===i||extra.dealer,
        info:extra.info??detail,score:g.scores?.[i]??extra.score,
        badge:!user?'电脑':!user.online?'重连中':user.auto?'托管':i===me?'我':'',
        count:extra.count??(i===me?g.hand?.length:count?Number(count[1]):null),
        last:g.discards?.[i],river:g.rivers?.[i],front:g.front?.[i]};
    });
    const data={...g.compass,me,turn:g.acting?me:g.turn,specials:g.specials??g.wilds,specialText:g.specialText,rows};
    activate(scene);
    const profile=['#match','#rack>.hand',tiles?'#players,#field':'#players,#field>.seat-plays,#field>.empty-pile',
      '#stage,#surface,#rack,#panel','#status',tiles?'':'#field','#panel>.heading'];
    const hand=scene.querySelector(tiles?'#rack>.tiles':'#rack>.hand');
    if(tiles)hand?.querySelectorAll('.tile').forEach(el=>el.classList.add('mj-stone'));
    mark($('console'),'commands');
    markAll(scene,'#rack>.rack-label','note');
    if(!tiles)mark($('field'),'middle');
    setArea(scene,profile,hand);
    paint(scene,data);
    // On leaving a room the original menu and lobby are visible again.
    if(!leave){
      leave=new MutationObserver(()=>{if(scene.hidden)activate(null)});
      leave.observe(scene,{attributes:true,attributeFilter:['hidden']});
    }
  }
  let leave;
  window.addEventListener('resize',()=>{
    if(!current)return;
    measure();
    if(online==='1'){
      if(!tiles)cardsArea(current,[],current.querySelector('#rack>.hand'));
    }else if(read)sync();
  });
  return {watch,network,place,stop:()=>activate(null)};
})();
