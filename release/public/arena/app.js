'use strict';
let room=null,user=null,ws,online=false,duplicate=false,nextAttempt=0,offset=0,wantsRoom=false,pending=false;
const invite=new URLSearchParams(location.search).get('room')||'';
let firstInvite=/^\d{4}$/.test(invite);
const getGame=()=>room?.game;
const now=()=>Date.now()+offset;
function post(op,body={}){
 if(!online||ws.readyState!==1){toast('连接中，请稍候');return false;}
 ws.send(JSON.stringify({op,...body}));return true;
}
function heroFace(){
 return '<div class="pick">'+titles.map((v,i)=>button('face',avatar(i)+'<b>'+v+'</b>',user?.face===i?'chosen':'','style="--t:'+colors[i]+'" aria-pressed="'+(user?.face===i)+'" data-v="'+i+'"')).join('')+'</div>';
}
function home(){
 main.className='home';
 main.innerHTML='<header class="nav"><div class="left"><a class="return" href="/">'+icon('back')+'街机厅</a>'+
 button('profile',avatar(user?.face||0)+'<span>'+esc(user?.bound?user.name:'绑定昵称')+'</span>','profile')+'</div>'+topTools()+'</header>'+
 '<section class="launch"><h1><img src="../art/logo.webp" alt="碰碰擂台"></h1>'+heroFace()+
 '<div class="entry">'+button('solo',icon('play')+'单人开战','btn primary')+button('friends',icon('users')+'好友对战','btn pink')+'</div>'+
 '</section>';
}
function profile(go=false){
 wantsRoom=go;
 if(user?.bound)return pop('我的机甲','<div class="identity">'+avatar(user.face)+'<h3>'+esc(user.name)+'</h3></div><p>昵称已绑定当前浏览器</p>'+button('board','查看排行榜','btn primary wide'));
 pop('绑定昵称','<div class="identity">'+avatar(user?.face||0)+'</div><input id="name" maxlength="12" autocomplete="off" aria-label="昵称" placeholder="输入昵称"><p>只用昵称，绑定当前浏览器</p>'+button('bind','确认','btn primary wide'));
 $('#name').focus();
}
function friends(){
 if(!user?.bound)return profile(true);
 pop('好友对战',button('create',icon('plus')+'创建房间','btn primary wide')+
 '<div class="or">或</div><div class="joinrow"><input id="code" inputmode="numeric" autocomplete="off" placeholder="四位房号" aria-label="房间号" maxlength="4" value="'+(/^\d{4}$/.test(invite)?invite:'')+'">'+button('join','加入','btn pink')+'</div><p>2 到 4 人开战</p>');
}
function rules(){
 const help=[['fire','拉弓','向后拖或按方向键开始拉弓，最多 5 秒，到时自动锁定。提前松手或按空格发射，拉回起点或按 Esc 取消。也可直接点落点。'],['users','同时发射','大家锁定后一起弹出。单人不限时，联机超时自动防守。'],['shield','防守','原地增重，更难被撞飞。红格本轮结束时塌陷，记得先离开。'],['trophy','胜负','每人两条命，掉下去扣一条。最多十轮，按剩余生命、存活轮数、击飞、拾取和距中心远近排名。'],['note','随手记','按 B 收起，Esc 返回。好友对战继续计时。']];
 pop('擂台规则','<div class="manual"><div class="rules">'+help.map(([k,t,b])=>'<div>'+icon(k)+'<div><b>'+t+'</b>'+b+'</div></div>').join('')+impactFX.options()+'</div>'+gearGuide()+'</div>'+button('close','明白了','btn primary wide'),'rulebook');
}
function board(m){
 pop('街机排行榜','<div class="tabs">'+button('singleTab','单人',m.solo?'sel':'')+button('multiTab','好友对战',m.solo?'':'sel')+'</div>'+
 '<div class="leaders">'+(m.rows.length?'<div><b>#</b><span>玩家</span><small>冠军 / 场次</small><strong>最高分</strong></div>'+m.rows.map((p,i)=>'<div><b>'+(i+1)+'</b><span>'+avatar(p.face)+esc(p.name)+'</span><small>'+p.wins+' / '+p.games+'</small><strong>'+p.best+'</strong></div>').join(''):'<p>还没有人上榜</p>')+'</div>'+
 '<p>击飞 120 分，拾取 20 分，剩余每条命 50 分。前三名另加 300、140、60 分。绑定昵称后记榜。</p>','board');
}
function inviteLink(){
 const link=location.origin+'/arena/?room='+room.code;
 const e=document.createElement('textarea');e.value=link;document.body.append(e);e.select();
 let ok=false;try{ok=document.execCommand('copy');}catch{}e.remove();
 if(ok)return toast('已复制邀请链接');
 pop('邀请好友','<input id="share" aria-label="邀请链接" readonly value="'+esc(link)+'">');$('#share').select();
}
function lobby(r){
 main.className='waiting';
 const assigned=[];
 main.innerHTML='<header class="nav">'+button('leave',icon('back')+'离开房间','flat')+topTools(false)+'</header>'+
 '<section class="panel"><header><h2>房间 <b>'+r.code+'</b></h2>'+button('invite',icon('copy')+'复制邀请','flat')+'</header>'+
 '<div class="slots">'+Array.from({length:4},(_,i)=>{
   const p=r.members[i];
   if(!p)return '<div class="empty">'+icon('users')+'<span>空位</span></div>';
   const f=assigned.includes(p.face)?[0,1,2,3].find(x=>!assigned.includes(x)):p.face;assigned.push(f);
   return '<div style="--t:'+colors[f]+'">'+avatar(f)+'<b>'+esc(p.name)+'</b><small>'+(p.online?(p.host?'房主':i===r.you?'你':'已就绪'):'重连中')+'</small></div>';
 }).join('')+'</div><p>两人即可开始，空位由电脑补齐。同款机甲自动换色。</p>'+
 (r.host?button('start',r.members.length>1?icon('play')+'开始对战':'等待好友加入','btn primary',r.members.length<2?'disabled':''):'<h3>等待房主开始</h3>')+'</section>';
}
function result(r){
 const g=r.game,me=g.players[g.you],rank=g.ranked.find(x=>x.i===g.you)?.place||4;
 const pts=me.kos*120+me.loot*20+me.hp*50+[0,300,140,60,0][rank];
 main.className='waiting';
 main.innerHTML='<section class="panel finish" style="--t:'+colors[me.face]+'"><div class="medal">'+avatar(me.face)+'<div><h2>'+(rank===1?'擂台霸主':'第 '+rank+' 名')+'</h2><strong>'+pts+' 分</strong></div></div>'+
 '<div class="places">'+g.ranked.map(({i,place})=>{
   const p=g.players[i];return '<div class="'+(g.you===i?'self':'')+'"><b>'+place+'</b>'+avatar(p.face)+'<strong>'+(i===g.you?'你':esc(p.name))+'</strong><span>'+p.kos+' 击飞</span><span>'+p.loot+' 拾取</span><b>♥ '+p.hp+'</b></div>';
 }).join('')+'</div><div class="finaltools">'+button('board',icon('trophy')+'排行榜','flat')+button('history',icon('book')+'击飞记录','flat')+'</div>'+
 '<div class="entry">'+button('leave','返回首页','btn dim')+button('again',r.members[g.you].again?'等待队友':'再来一局','btn primary',r.members[g.you].again?'disabled':'')+'</div></section>';
}
function historyBox(){
 const g=getGame(),who=i=>i===g.you?'你':esc(g.players[i].name);
 pop('击飞记录','<div class="log">'+(g.log.flatMap(h=>h.events.map(e=>'<p><b>第 '+h.turn+' 轮</b> '+(e.from!==-1?who(e.from)+' 击飞 '+who(e.i):who(e.i)+(e.why==='edge'?' 飞出擂台':' 随地块塌陷'))+'</p>')).join('')||'<p>无人掉落</p>')+'</div>');
}
function take(action,value,pulled=false){
 const g=getGame(),p=g?.players[g.you];
 if(!g||g.phase!=='aim'||!p.hp||p.locked||pending||!modal.hidden||!$('#notes').hidden)return;
 if(post('action',{action,value,pulled,round:g.round,phase:g.phase})){pending=true;chime('bid');}
}
function displayed(r){
 const old=getGame(),g=r.game;
 if(!room||!g||!old||g.phase!==old?.phase||g.round!==old?.round){pending=false;dismissGear();closePop();}
 room=r;offset=r.time-Date.now();
 if(!g)return lobby(r);
 if(g.players[g.you].locked)pending=false;
 if(g.phase==='end'){
  if(old?.phase!=='end')chime(g.ranked.find(p=>p.i===g.you)?.place===1?'end':'loss');
  return result(r);
 }
 showBoard(r,old);
}
function connect(){
 if(duplicate)return;
 const s=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/arena/play');
 window.ArcadeChat?.attach(s);
 s.onopen=()=>s.send(JSON.stringify({op:'hello',key:store.read('link','',true)||store.read('ticket','')}));
 s.onmessage=evt=>{
  if(ws!==s)return;
  const m=JSON.parse(evt.data);
  if(m.type==='user'){
    const binding=online&&!user?.bound&&m.bound;user=m;online=true;nextAttempt=0;$('#connection').hidden=true;
    store.set('link',m.key,true);if(m.bound)store.set('ticket',m.key);
    if(!room)home();
    if(binding){closePop();if(wantsRoom)friends();else toast('昵称已绑定');wantsRoom=false;}
  }
  if(m.type==='home'){
    cancelAim();dismissGear();closePop();room=null;pending=false;home();
    if(firstInvite){firstInvite=false;friends();}
  }
  if(m.type==='room'){firstInvite=false;displayed(m);}
  if(m.type==='board')board(m);
  if(m.type==='error'){pending=false;toast(m.message);}
 };
 s.onclose=evt=>{
   if(ws!==s)return;
   online=false;pending=false;cancelAim();$('#connection').hidden=false;
   if(evt.code===4001){duplicate=true;$('#connection').textContent='已转到另一页面，刷新可接回';main.inert=true;return;}
   $('#connection').textContent='正在重连';setTimeout(connect,Math.min(4500,500*2**nextAttempt++));
 };
}
function notes(on){
 dismissGear();const note=$('#notes textarea');
 cancelAim();
 $('#shell').hidden=on;$('#notes').hidden=!on;document.title=on?'随手记':'碰碰擂台';
 $('link[rel=icon]').href=on?'data:,':'../mark.svg';
 if(on){note.value=store.read('note','');note.focus();}else note.blur();
}
$('#notes textarea').oninput=e=>store.set('note',e.target.value);
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
 if(!$('#notes').hidden){if(e.key==='Escape')notes(false);return;}
 if(e.key==='Escape'){if(!modal.hidden)closePop();else if(inspected)dismissGear();else cancelAim();return;}
 if(e.target.id==='code'||e.target.id==='name'){if(e.key==='Enter')$('[data-act="'+(e.target.id==='code'?'join':'bind')+'"]').click();return;}
 if(e.code==='KeyB'&&!e.repeat){e.preventDefault();notes(true);return;}
 if(!modal.hidden)return;
 if(e.code==='Space'&&e.target.closest?.('.tool-chip,.dismiss'))return;
 if(getGame()?.phase==='aim')keyAim(e);
});
document.addEventListener('click',e=>{
 if(e.target===modal)return closePop();
 const b=e.target.closest('[data-act]');if(!b||b.disabled)return;
 const a=b.dataset.act;if(a==='resume')return notes(false);if(a==='note')return notes(true);
 unlock();
 if(a==='audio'){
  sound=!sound;store.set('sound',sound);unlock();b.title=sound?'关闭音效':'打开音效';b.setAttribute('aria-label',b.title);b.innerHTML=icon(sound?'sound':'mute');chime('tap');return;
 }
 chime('tap');
 switch(a){
  case 'face':post('face',{face:+b.dataset.v});break;
  case 'profile':profile();break;
  case 'effects':
    impactFX.select(b.dataset.level);
    for(const btn of modal.querySelectorAll('[data-level]'))btn.setAttribute('aria-pressed',String(btn===b));
    $('#fx-state').textContent=impactFX.still()?'柔和 · 保留火花，关闭镜头震动':'完整 · 开启撞击震动与电弧';
    break;
  case 'friends':friends();break;
  case 'bind':post('bind',{name:$('#name').value,face:user?.face||0});break;
  case 'join':post('join',{code:$('#code').value.trim()});break;
  case 'help':dismissGear();cancelAim();rules();break;
  case 'close':closePop();break;
  case 'invite':inviteLink();break;
  case 'board':case 'singleTab':case 'multiTab':post('board',{solo:a==='board'?getGame()?.solo??true:a==='singleTab'});break;
  case 'solo':case 'again':case 'create':case 'start':post(a);break;
  case 'brace':cancelAim();take('brace');break;
  case 'history':historyBox();break;
  case 'leave':
    cancelAim();
    if(!getGame()||getGame().phase==='end')return post('leave');
    pop('离开擂台','<p>退出本局将放弃成绩。</p><div class="entry">'+button('close','继续玩','btn primary')+button('quit','退出','btn dim')+'</div>');break;
  case 'quit':post('leave');break;
 }
});
home();connect();
