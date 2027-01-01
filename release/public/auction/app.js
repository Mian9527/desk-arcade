'use strict';
let user=null,room=null,ws=null,online=false,retry=0,duplicate=false,offset=0;
let choice=0,afterBind='',draft=null,wasAt='',pending='';
const invite=new URLSearchParams(location.search).get('room');
let initial=!!invite;
const inLobby=()=>!room||!room.game;
function post(op,more={}){
  if(!online||ws?.readyState!==1){toast('连接还没准备好，请稍候');return false;}
  ws.send(JSON.stringify({op,...more}));return true;
}
function home(){
  const label=user?.bound?esc(user.name):'绑定昵称';
  main.className='home';
  main.innerHTML='<header class="bar"><div class="back-group"><a href="/" class="arcade-back" aria-label="返回街机厅" title="返回街机厅"><svg viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"><path d="M3 11L12 3l9 8v10h-6v-7H9v7H3z"/></svg>街机厅</a>'+button('profile',face(user?.face||0)+'<strong>'+label+'</strong>'+icon('chevron'),'profile')+
    '</div>'+tools()+'</header><section class="menu"><h1><img src="art/title.webp" alt="开仓大吉"></h1>'+
    '<div class="actions">'+button('solo',icon('gavel')+'<span>单人开仓</span>'+icon('chevron'),'btn primary big')+
    button('friends',icon('users')+'<span>好友竞拍</span>'+icon('chevron'),'btn sea big')+'</div>'+
    '<nav>'+[['help','help','玩法'],['album','book','藏品册'],['board','trophy','排行榜']].map(([a,k,t])=>button(a,icon(k)+t,'link')).join('')+'</nav></section>';
}
function binding(then=''){
  if(user?.bound){
    pop('我的名片','<div class="calling">'+face(user.face)+'<h3>'+esc(user.name)+'</h3></div><p class="hint">昵称已绑定此浏览器，完成五仓后自动记榜。</p>'+button('board','查看排行榜','btn primary wide'));
    return;
  }
  afterBind=then;
  pop('取个昵称','<div class="facepick">'+Array.from({length:9},(_,j)=>button('face',face(j),j===choice?'picked':'','aria-label="头像 '+(j+1)+'" data-v="'+j+'"')).join('')+'</div>'+
    '<input id="name" placeholder="输入昵称" maxlength="12" aria-label="昵称" autocomplete="off"><p class="hint">仅需昵称，将绑定到此浏览器。</p>'+
    button('bind','确定','btn primary wide'));
  $('#name').focus();
}
function friends(){
  if(!user?.bound)return binding('friends');
  const val=/^\d{4}$/.test(invite)?invite:'';
  pop('好友竞拍',button('create',icon('plus')+'创建房间','btn primary wide')+
    '<div class="divider"><span>或加入房间</span></div><div class="entry"><input id="code" placeholder="四位房号" maxlength="4" aria-label="房间号" value="'+val+'" inputmode="numeric" autocomplete="off">'+button('join','加入','btn sea')+
    '</div><p class="hint">2 至 4 人开拍。</p>');
  if(val)$('#code').focus();
}
function waiting(r){
  main.className='waiting';
  main.innerHTML='<header class="bar">'+button('leave',icon('door')+'离开房间','utility')+tools(true)+'</header>'+
  '<section class="lobby"><div class="room-title"><h2>房间 <strong>'+r.code+'</strong></h2>'+button('invite',icon('copy')+'复制邀请','utility')+'</div>'+
  '<div class="seats">'+Array.from({length:4},(_,j)=>{
    const p=r.members[j];
    return p?'<div>'+face(p.face)+'<span>'+esc(p.name)+'</span><small>'+(p.online?(p.host?'房主':j===r.you?'我':'已入座'):'重连中')+'</small></div>':
      '<div class="empty"><b>'+icon('users')+'</b><span>空位</span></div>';
  }).join('')+'</div><p class="hint">两人就能开局，空位由电脑补齐。</p>'+
  (r.host?button('start',icon('gavel')+(r.members.length>=2?'开始竞拍':'等待好友加入'),'btn primary',r.members.length>=2?'':'disabled'):'<b>等待房主开拍…</b>')+'</section>';
}
function rules(){
  pop('玩法','<div class="rules" data-manual>'+[
    ['glass','验货','每人带 3,000 金币。每仓点一箱免费验货，全局另有两张复验券，每仓最多用一张。'],
    ['tag','私单','每人都有一件想收的货，金色标牌提示它可能藏在哪箱。拍到后无论怎么卖都能多赚一笔，验到才计入估价。'],
    ['gavel','暗标','出的是三箱总价。首轮最高两人能再暗加一次，价高者拿走整仓。首轮同价抽签，终轮同价由首轮领先者胜。'],
    ['star','猜宝','没进终轮就点你认为最贵的箱子，猜中加 100。'],
    ['rise','出货','直接卖按实价结算，也能交给夜市寄卖，赚亏当场揭晓。五仓结束，金币最多的人赢。'],
    ['note','随手记','按 B 收起，Esc 返回。单人可以随时停，多人继续计时，超时自动弃拍、保留原价或直接卖出。']
  ].map(([k,t,b])=>'<div>'+icon(k)+'<p><strong>'+t+'</strong>'+b+'</p></div>').join('')+'</div>'+button('close','知道了','btn primary wide'));
}
function album(){
  const found=store.read('found',[]);
  pop('藏品册　'+found.length+' / 16','<div class="album">'+GOODS.map((name,j)=>'<div class="'+(found.includes(j)?'':'locked')+'">'+sprite('loot',j)+'<b>'+(found.includes(j)?name:'未收藏')+'</b></div>').join('')+'</div><p class="hint">拍下整仓即可收录，藏品保存在此浏览器。</p>','booklet');
}
function board(msg){
  pop('捡漏榜','<div class="tabs">'+button('bsolo','单人',msg.solo?'picked':'')+button('bfriends','好友局',!msg.solo?'picked':'')+'</div>'+
    (msg.rows.length?'<div class="ranklist"><div class="row headings"><span>名次</span><span>玩家</span><span>冠军 / 场次</span><span>最高净赚</span></div>'+msg.rows.map((p,j)=>
    '<div class="row"><b>'+(j+1)+'</b><span>'+face(p.face)+esc(p.name)+'</span><span>'+p.wins+' / '+p.games+'</span>'+delta(p.best)+'</div>').join('')+'</div>':'<p class="empty-board">还没人上榜，来拿个第一！</p>')+
    '<p class="hint">绑定昵称后完成五仓，按单局净收益排名。</p>'+(!user.bound&&inLobby()?button('profile','绑定昵称','btn sea wide'):''),'board');
}
function notes(on){
  const memo=$('#memo');$('#shell').hidden=on;$('#notes').hidden=!on;
  document.title=on?'随手记':'开仓大吉';
  $('link[rel=icon]').href=on?'data:,':'./crate.svg';
  if(on){memo.value=store.read('memo','');$('#count').textContent=memo.value.length+' 字';memo.focus();}
  else memo.blur();
}
$('#memo').oninput=e=>{
  const value=e.target.value;
  $('#count').textContent=value.length+' 字';
  $('.notes-top span').textContent=store.set('memo',value)?'本地保存':'暂时无法保存';
};
function share(){
  const address=location.origin+'/auction/?room='+room.code;
  const field=document.createElement('textarea');field.value=address;
  document.body.append(field);field.select();
  let copied=false;try{copied=document.execCommand('copy');}catch{}field.remove();
  if(copied)return toast('邀请链接已复制');
  pop('邀请好友','<input aria-label="邀请链接" readonly id="invite" value="'+esc(address)+'">');$('#invite').select();
}
function giveUp(){
  if(!room?.game||room.game.phase==='end')return post('leave');
  pop('退出本局','<p class="confirm">退出后无法回到本局，也不会记榜。</p><div class="pair">'+button('close','继续玩','btn sea')+button('quit','退出','btn primary')+'</div>');
}
function act(action,value){
  const g=room?.game;
  if(!g||pending)return;
  if(post('action',{action,value,phase:g.phase,round:g.round})){
    pending=action;
    chime(action==='inspect'?'scan':action==='bid'||action==='raise'?value?'bid':'pass':'tap');
  }
}
function render(m){
  const g=m.game,previous=room?.game;
  const uid=m.code+'-'+(g?.round||0)+'-'+(g?.phase||'wait');
  const changed=wasAt!==uid;
  if(changed){closePop();draft=null;}
  if(!room)closePop();
  wasAt=uid;room=m;offset=m.time-Date.now();
  if(!g){waiting(m);return;}
  if((g.phase==='settle'&&g.result.who===g.you)||g.phase==='end'){
    const found=store.read('found',[]);
    const ids=g.history.filter(h=>h.who===g.you).flatMap(h=>h.goods);
    store.set('found',[...new Set([...found,...ids])]);
  }
  if(changed){
    if(g.phase==='end')chime('end');
    else if(g.phase==='settle')chime(g.players[g.you].delta<0?'loss':'win');
    else if(g.phase==='bid'||g.phase==='sale')chime('open');
  }
  if(g.phase==='end')results(m);
  else play(m,changed,previous);
}
function connect(){
  if(duplicate)return;
  const socket=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/auction/play');
  window.ArcadeChat?.attach(socket);
  socket.onopen=()=>socket.send(JSON.stringify({op:'hello',key:store.read('link','',true)||store.read('ticket','')}));
  socket.onmessage=event=>{
    if(socket!==ws)return;
    const m=JSON.parse(event.data);
    if(m.type==='user'){
      const wasOnline=online;
      retry=0;online=true;$('#net').hidden=true;user=m;
      store.set('link',m.key,true);
      if(m.bound)store.set('ticket',m.key);
      if(!room)home();
      if(wasOnline){closePop();if(afterBind==='friends')friends();else toast('昵称已绑定');afterBind='';}
    }else if(m.type==='home'){
      pending='';room=null;wasAt='';closePop();home();
      if(initial){initial=false;friends();}
    }else if(m.type==='room'){pending='';initial=false;render(m);}
    else if(m.type==='board')board(m);
    else if(m.type==='error'){pending='';toast(m.message);}
  };
  socket.onclose=event=>{
    if(socket!==ws)return;
    online=false;pending='';
    $('#net').hidden=false;
    if(event.code===4001){
      duplicate=true;$('#net').textContent='游戏已转到另一个页面，刷新可接回';main.inert=true;return;
    }
    $('#net').textContent='正在重连…';setTimeout(connect,Math.min(5000,450*2**retry++));
  };
}
document.addEventListener('keydown',e=>{
  if(e.isComposing||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
  if(!$('#notes').hidden){if(e.key==='Escape')notes(false);return;}
  if(e.key==='Escape'&&!modal.hidden){closePop();return;}
  if(e.key==='Enter'&&e.target.id==='name')return $('[data-do="bind"]').click();
  if(e.key==='Enter'&&e.target.id==='code')return $('[data-do="join"]').click();
  if(e.key.toLowerCase()==='b'&&e.target.tagName!=='INPUT'){e.preventDefault();notes(true);}
});
document.addEventListener('click',e=>{
  if(e.target===modal)return closePop();
  const b=e.target.closest('button[data-do]');if(!b||b.disabled)return;
  const a=b.dataset.do,v=b.dataset.v;
  if(a==='resume')return notes(false);
  if(a==='notes')return notes(true);
  unlock();
  if(a==='sound'){
    sound=!sound;store.set('sound',sound);unlock();
    b.innerHTML=icon(sound?'sound':'mute');b.title=sound?'关闭音效':'打开音效';b.setAttribute('aria-label',b.title);chime('tap');return;
  }
  if(!['inspect','bid','raise','sell','guess','skip'].includes(a))chime('tap');
  switch(a){
    case 'close':closePop();break;
    case 'help':rules();break;
    case 'profile':binding();break;
    case 'face':choice=Number(v);$('.facepick .picked')?.classList.remove('picked');b.classList.add('picked');break;
    case 'bind':post('bind',{name:$('#name').value,face:choice});break;
    case 'friends':friends();break;
    case 'join':post('join',{code:$('#code').value.trim()});break;
    case 'invite':share();break;
    case 'album':album();break;
    case 'board':case 'bsolo':case 'bfriends':post('board',{solo:a==='board'?room?.game?.solo??true:a==='bsolo'});break;
    case 'create':case 'solo':case 'start':case 'again':post(a);break;
    case 'leave':giveUp();break;
    case 'quit':post('leave');break;
    case 'inspect':case 'guess':act(a,Number(v));break;
    case 'sell':act('sell',v);break;
    case 'next':act('next');break;
    case 'price':setPrice(Number(v));break;
    case 'step':setPrice(draft+Number(v));break;
    case 'bid':case 'raise':act(a,draft);break;
    case 'skip':act(room.game.phase==='duel'?'raise':'bid',0);break;
    case 'ledger':ledger(room.game);break;
  }
});
setInterval(()=>{if(room?.game?.until)clock(room.game);},200);
home();connect();
