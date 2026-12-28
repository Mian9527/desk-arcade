'use strict';
(()=>{
 const O=OfficeGame,$=q=>document.querySelector(q),$$=q=>Array.from(document.querySelectorAll(q));
 const home=$('#home'),play=$('#play'),field=$('#field'),veil=$('#veil'),dialog=$('#dialog'),pad=$('#pad');
 const paths={
  scan:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 8-8m-8 8h.01',target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6',
  back:'M20 12H4m7-7-7 7 7 7',next:'M9 5l7 7-7 7',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12 12 14m0 3h.01',
  team:'M10 8a3.4 3.4 0 1 1-6.8 0A3.4 3.4 0 1 1 10 8M1 20q0-6 6-6t6 6H1m13-15a3.5 3.5 0 1 1 0 7m2 2q6 0 6 6h-5',
  mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q6 7 0 14',
  edit:'M19 13v7H4V5h7m-3 11 1-4 10-10 3 3-10 10z',
  pause:'M7 5h3v14H7zM15 5h3v14h-3z',close:'M6 6l12 12M6 18 18 6',
  check:'M4 12l6 6L21 6',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  fish:'M2 6l5 4Q16 1 22 12 16 23 7 14l-5 4 1-6zM16 11h.2',
  work:'M3 7h18v14H3zM9 7V3h6v4M3 11l9 3 9-3m-9 2v3',
  search:'M17 10a7.1 7.1 0 1 1-14.2 0 7.1 7.1 0 1 1 14.2 0M15 15l6 6',
  cup:'M3 9h14v6q0 5-7 5t-7-5zM17 10q8 0 2 6h-2M6 3v2m4-2v2m4-2v2',
  drink:'M5 7h14l-2 14H7zM4 7h16M12 14l2-11h4M6 13h11',
  copy:'M6 7V2h12v5M6 17H2V7h20v10h-4m-12-4h12v9H6zM9 17h6m2-7h1',
  box:'M2 7l10-5 10 5v10l-10 5-10-5zM2 7l10 5 10-5m-10 5v10M7 5l10 5',
  sofa:'M5 11V6q0-2 2-2h10q2 0 2 2v5M6 14h12q0-7 4-4v9H2v-9q4-3 4 4m-1 5v2m14-2v2',
  game:'M4 7q1-3 5-1l6 0q4-2 5 1l2 9q0 6-6-1H8q-6 7-6 1zM6 10h4M8 8v4M16 10h.1M18 8h.1'
 };
 const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
 const escape=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const get=k=>{try{return localStorage.getItem(k)||''}catch{return ''}};
 const set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
 const put=(el,value)=>{if(el.textContent!==value)el.textContent=value};
 const html=(el,value)=>{if(el._last!==value){el.innerHTML=value;el._last=value}};
 $$('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
 let sound=get('office-sound')==='1',audio;
 function soundUI(){
  $$('[data-act=audio]').forEach(el=>{
   el.innerHTML=icon(sound?'sound':'mute');el.title=sound?'关闭音效':'打开音效';el.setAttribute('aria-label',el.title);
  });
 }
 function note(hz,delay=0,len=.12){
  if(!sound||!pad.hidden||!window.AudioContext)return;
  try{
   if(!audio)audio=new AudioContext();
   if(audio.state==='suspended')audio.resume();
   const start=audio.currentTime+delay,q=audio.createOscillator(),v=audio.createGain();
   q.type='sine';q.frequency.value=hz;v.gain.setValueAtTime(.096,start);v.gain.exponentialRampToValueAtTime(.0001,start+len);
   q.connect(v).connect(audio.destination);q.start(start);q.stop(start+len);
  }catch{}
 }
 soundUI();
 let game=null,state=null,scene=null,loading=null,mode='',paused=false,started=false,role='',last=0,rest=0,changed=false,flag='',alertId=0;
 let ws=null,lobby=null,host=false,turn=-1;
 const keys=new Set(),marks=[];
 const ask=(a,text,style='')=>'<button data-act="'+a+'" class="'+style+'">'+text+'</button>';
 const roles={staff:'员工',chief:'主管'};
 function popup(key,title,body,close=''){
  mode=key;veil.hidden=false;
  dialog.innerHTML='<div class="sheetHeading">'+(close?'<button class="close" data-act="'+close+'" aria-label="关闭">'+icon('close')+'</button>':'')+
   '<h2 id="heading">'+title+'</h2></div>'+body;
  dialog.scrollTop=0;
  home.inert=play.inert=true;
 }
 function dismiss(){
  mode='';veil.hidden=true;dialog.replaceChildren();home.inert=play.inert=false;
 }
 function help(){
  popup('help','工位躲猫猫 · 玩法',
   '<div class="help"><img src="cat.svg" alt=""><div><b data-manual>员工 · 偷偷摸鱼</b>点任务前往绿圈，停留片刻。按空格装忙可摆脱追查。露馅后要先离开主管视野。</div></div>'+
   '<div class="help"><img src="chief.svg" alt=""><div><b>主管 · 揪出摸鱼的人</b>按 Q 巡查附近。点红鱼标或按空格追查，黄叹号仅代表可疑。误查冷却 '+O.RULES.wrong+' 秒。</div></div>'+
   '<p>90 秒内有一人完成全部任务，员工就赢。平时 3 件，6 人以上 4 件。</p>'+
   '<p class="keys"><kbd>WASD</kbd>移动 <kbd>空格</kbd>行动 <kbd>Esc</kbd>菜单 <kbd>B</kbd>随手记</p>'+
   '<div class="row">'+ask('staff','扮演员工','gold')+ask('chief','扮演主管','teal')+'</div>'+ask('home','知道了','cream manualDone'),'home');
 }
 function send(data){if(ws?.readyState===1)ws.send(JSON.stringify(data))}
 function input(cmd){
  if(!state||state.round!=='play'||state.people[state.id].caught)return;
  if(game)O.input(game,0,cmd);else send({op:'control',cmd});
 }
 function resetKeys(){
  if(keys.size)input({type:'axis',x:0,y:0});
  keys.clear();
 }
 function saveSeat(value){
  try{
   if(value)sessionStorage.setItem('office-seat',JSON.stringify({code:value.code,ticket:value.ticket}));
   else sessionStorage.removeItem('office-seat');
  }catch{}
 }
 function savedSeat(){
  try{return JSON.parse(sessionStorage.getItem('office-seat'))}catch{return null}
 }
 function stop(keep=false){
  if(keep!==true){send({op:'leave'});saveSeat(null)}
  resetKeys();started=false;state=game=null;turn=-1;paused=false;role='';rest=0;
  if(ws){const old=ws;ws=null;old.close()}
  lobby=null;host=false;
  play.hidden=true;home.hidden=false;dismiss();
 }
 function pause(){
  if(!started||mode||state.round!=='play')return;
  resetKeys();paused=!!game;
  popup('pause',game?'已暂停':'房间 '+lobby.code,
   '<p>'+(game?'扮演'+roles[role]+' · '+clock(state.left):'联机对局仍在继续')+'</p>'+
   '<div class="row">'+ask('home',game?'回到首页':'退出房间','cream')+ask('resume','继续游戏','gold')+'</div>','resume');
 }
 function notes(on){
  resetKeys();pad.hidden=!on;$('#game').inert=on;
  document.title=on?'随手记':'工位躲猫猫';
  $('link[rel=icon]').href=on?'data:,':'cat.svg';
  if(on){
    $('textarea').value=get('hall-notes');$('textarea').focus();
  }else{$('textarea').blur();last=performance.now()}
 }
 $('textarea').oninput=e=>set('hall-notes',e.target.value);
 function clock(v){const n=Math.ceil(v);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}
 function resize(){
  if(!scene||play.hidden)return;
  scene.resize(field.clientWidth,field.clientHeight);changed=true;
 }
 new ResizeObserver(resize).observe(field);
 async function ready(){
  if(scene)return;
  loading??=import('./scene.js').then(m=>m.build($('#world')));
  scene=await loading;
 }
 function fail(){
  loading=null;stop();
  popup('fail','办公室加载失败','<p>请确认浏览器已开启 WebGL 和硬件加速，然后重试。</p>'+ask('home','知道了','gold'),'home');
 }
 async function solo(who){
  stop();
  popup('load','正在开门…','');
  try{await ready()}catch(e){console.error(e);fail();return}
  if(mode!=='load')return;
  game=O.make(crypto.getRandomValues(new Uint32Array(1))[0],[who]);
  begin(O.view(game,0));
 }
 function begin(view){
  dismiss();state=view;role=view.id===0?'chief':'staff';
  flag='';alertId=0;pointer=null;hover=-1;prevFish.clear();rest=0;last=performance.now();started=true;changed=true;paused=false;
  home.hidden=true;play.hidden=false;
  $('#face').src=role==='chief'?'chief.svg':'cat.svg';
  $('#notice').hidden=true;
  $('[data-act=pause]').setAttribute('aria-label',game?'暂停':'房间菜单');
  $('#clickSpot').className='';
  $('#pins').replaceChildren();marks.length=0;
  for(const a of state.people){
   const el=document.createElement('div');$('#pins').appendChild(el);marks[a.id]=el;
  }
  resize();render(0);note(493);note(740,.1);
 }
 function conclude(){
  if(!started||state.round!=='end')return;
  resetKeys();paused=false;
  const s=state,win=s.winner===role;
  const title=win?(role==='staff'?'摸鱼成功！':'全员归位！'):(role==='staff'?(s.people[s.id].caught?'被主管抓到了':'下班铃响了'):'有人摸鱼成功');
  const line=s.left<=0?'时间到，主管守住了办公室。':s.winner==='chief'?'摸鱼的员工都被抓到了。':s.first===s.id?'任务全部完成，收工！':'一名员工悄悄完成了全部任务。';
  const stats=(a,b)=>'<div><b>'+a+'</b>'+b+'</div>';
  const statsLine=stats(clock(Math.floor(s.t+.001)),'用时')+(role==='staff'?stats(s.done+' / '+s.tasks,'我的任务'):stats(String(s.missed),'误查'))+stats(s.caught+' / '+s.total,'已抓到');
  const options=game?ask('replay','再来一局','gold'):host?ask('again','回到房间','gold'):'';
  if(mode!=='end'){note(win?660:390);note(win?880:311,.1);note(win?990:220,.23,.38)}
  popup('end',title,'<img class="medal" alt="" src="'+(s.winner==='staff'?'cat':'chief')+'.svg"><p>'+line+'</p>'+
   '<div class="result">'+statsLine+'</div>'+(!game&&!host?'<p>等待房主开启下一局</p>':'')+
   '<div class="row">'+ask('home',game?'回到首页':'退出房间','cream')+options+'</div>');
 }
 ArcadeLaunchPanel({
  name:get('office-name')||ArcadeRoomEntry.nickname(),
  open:room,
  enterRoom:connect
});
function room(code='',preferred){
  popup('room','好友联机',ArcadeLobby.entry({id:'nameInput',name:preferred||get('office-name')||ArcadeRoomEntry.nickname(),extra:'<div id="problem" role="alert"></div>'}),'home');
  ArcadeLobby.identity();
 if(code)joinBox(code);else if(!$('#nameInput').value)$('#nameInput').focus();
 }
 function error(msg){
  if($('#problem'))put($('#problem'),msg);
  else{stop();popup('error','连接中断','<p>'+escape(msg)+'</p>'+ask('room','重新连接','gold'),'home')}
 }
 function waiting(){
  const r=lobby;
  host=r.me===0;started=false;game=state=null;play.hidden=true;home.hidden=false;
  popup('lobby','房间 '+r.code,ArcadeLobby.render({code:r.code,host,me:r.me,max:8,key:'act',leave:'home',
   users:r.names.map((name,i)=>({name,face:r.faces?.[i],role:i===r.chief?'主管':'员工'})),
   fields:{chief:['主管',r.chief,r.names,false]},summary:['每人 '+O.taskCount(r.names.length-1)+' 个任务'],
   apply:v=>send({op:'chief',index:+v.chief})})+'<div id="problem" role="alert"></div>');
 }
 function copyInvite(){
  const field=document.createElement('textarea');
  field.value=location.origin+'/office/?room='+lobby.code;
  field.style.cssText='position:fixed;left:-9999px';document.body.append(field);field.select();
  let ok=false;try{ok=document.execCommand('copy')}catch{}field.remove();
  put($('#problem'),ok?'已复制邀请链接':field.value);
 }
 function joinBox(code){
  const nick=$('#nameInput');
  ArcadeRoomEntry.join({name:nick.value,code,submit(name,value){nick.value=name;connect('join',value)}});
 }
 async function connect(op,code){
  const name=$('#nameInput').value.trim();
  if(!name)return error('先填一个昵称');
  if(op==='join'&&!/^\d{4}$/.test(code))return error('请输入四位房间号');
  set('office-name',name);
  for(const el of $$('#dialog .row button'))el.disabled=true;
  put($('#problem'),'正在连接…');
  try{await ready()}catch(e){console.error(e);fail();return}
  if(mode!=='room')return;
  if(ws){const old=ws;ws=null;old.close()}
  socket({op,name,face:ArcadeLobby.face(),code});
 }
 async function restore(){
  const seat=savedSeat();
  if(!seat?.ticket)return room();
  popup('load','正在恢复座位…','');
  try{await ready()}catch(e){fail();return}
  if(mode==='load')socket({op:'resume',code:seat.code,ticket:seat.ticket});
 }
 function socket(request){
  const conn=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/office/play');
  window.ArcadeChat?.attach(conn);
  conn.onopen=()=>{if(ws===conn)send(request)};
  conn.onclose=()=>{
   if(conn!==ws)return;
   ws=null;
   if(savedSeat()?.ticket){
    stop(true);
    popup('error','连接中断','<p>断线后座位保留 30 秒。</p>'+ask('restore','重新连接','gold'),'home');
    return;
   }
   if(mode==='room')for(const el of $$('#dialog .row button'))el.disabled=false;
   error('房间连接已中断，请重新加入。');
  };
  conn.onmessage=e=>{
   if(conn!==ws)return;
   const data=JSON.parse(e.data);
   if(data.type==='removed'){stop();popup('error','已离开房间','<p>'+escape(data.message)+'</p>','home');return}
   if(data.type==='error'){
    if(mode==='room'){ws=null;conn.close();for(const el of $$('#dialog .row button'))el.disabled=false}
    error(data.message);
   }else if(data.type==='seat'){
    saveSeat(data);lobby={code:data.code};
   }else if(data.type==='lobby'){
    saveSeat(data);
    lobby=data;waiting();
   }else if(data.type==='frame'){
    host=data.host;
    data.view.paused=data.paused;
    if(data.paused)keys.clear();
    if(turn!==data.turn||!started){turn=data.turn;begin(data.view)}
    else{state=data.view;changed=true}
    if(state.round==='end')conclude();
   }
  };
 }
 const at=(el,x,y)=>{el.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px)'};
 const badge=id=>String(id).padStart(2,'0');
 let pointer=null,hover=-1,prevFish=new Set();
 function overlay(){
  const s=state,me=s.people[s.id],staff=!!s.id,alive=!me.caught;
  const goal=O.posts[s.goal],chip=$('#goalPin');
  chip.hidden=!staff||!goal||!alive;
  if(!chip.hidden){
   const [x,y,,kind,label]=goal;
   const [px,py]=scene.project(x<15?1.60:28.40,y,2.35);
   at(chip,px,Math.max(34,py));
   html(chip,'<span class="flag">'+icon(kind)+label+'</span>');
  }
  const labels=[];
  for(const a of s.people){
   const el=marks[a.id],mine=a.id===s.id;
   let label='',rank=0;
   if(!a.out&&!a.caught){
    if(!a.id){
     label='<span class="pin chiefPin">'+icon('search')+(mine?'我':'主管')+'</span>';rank=5;
    }else if(mine){label='<span class="pin">'+(a.acting?'装忙中':'我')+'</span>';rank=6}
    else if(!staff){
     const id=badge(a.id),tag=' data-target="'+a.id+'"';
     if(s.watch===a.id){
       label='<span class="pin locked">'+icon('target')+' '+id+'</span>';rank=8;
     }else if(a.checked){label='<span class="check">'+icon('check')+'</span>';rank=1}
     else if(a.clue==='fish'){
       label='<span class="fish"'+tag+'>'+icon('fish')+id+'</span>';rank=7;
     }else if(a.clue==='odd'){
       label='<span class="odd"'+tag+'><b>!</b>'+id+'</span>';rank=4;
     }else if(a.id===hover){
       label='<span class="pin over"'+tag+'>'+id+' 号</span>';rank=3;
     }
    }
   }
   el.hidden=!label;
   if(!label)continue;
   html(el,label);
   const [x,y]=scene.project(a.x,a.y,!a.id?3.15:2.36);
   labels.push({el,rank,x,y});
  }
  // Keep the two clickable markers separate even when employees share a copier.
  const placed=[],unit=Math.max(12,Math.min(23,play.clientWidth*.011));
  labels.sort((a,b)=>b.rank-a.rank);
  for(const item of labels){
   const {el,rank,x}=item;
   let y=Math.max(2*unit,item.y);
   const w=(rank===1?1.5:rank===5?4.8:3.7)*unit;
   for(let n=0;n<6&&placed.some(p=>Math.abs(x-p.x)<(p.w+w)/2&&Math.abs(y-p.y)<unit*2);n++){
    y-=unit*2.04;
    if(y<unit*1.6)y=item.y+unit*2.05*(n+1);
   }
   placed.push({x,y,w});
   at(el,x,y);el.style.zIndex=rank;
  }
  const dim=s.special==='dark';play.classList.toggle('dim',dim);
  if(dim){
   const [x,y]=scene.project(me.x,me.y);
   const el=$('#fog');
   el.style.setProperty('--x',x+'px');el.style.setProperty('--y',y+'px');el.style.setProperty('--light',5*scene.scale+'px');
  }
 }
 function chiefHUD(s){
  const fish=s.people.filter(a=>a.clue==='fish'),odd=s.people.filter(a=>a.clue==='odd');
  const chasing=s.watch>0,scanning=s.scanLeft>0;
  if(fish.some(a=>!prevFish.has(a.id))){note(698);note(932,.075)}
  prevFish=new Set(fish.map(a=>a.id));
  $('#mission').disabled=s.scanCd>0;
  $('#mission').title='Q 巡查附近的摸鱼痕迹，隔板会挡住视线';
  html($('#missionIcon'),icon('scan'));
  html($('#guide'),scanning?'巡查中':s.scanCd>0?'巡查 '+Math.ceil(s.scanCd)+' 秒':'巡查 <kbd>Q</kbd>');
  $('#mission i').style.transform='scaleX('+(1-s.scanCd/O.RULES.sweepCd)+')';
  const list=$('#leads');
  const strong=fish.filter(a=>s.watch!==a.id);
  list.hidden=!strong.length;
  html(list,strong.map(a=>'<button class="lead" data-act="track" data-index="'+a.id+'" aria-label="追查 '+badge(a.id)+' 号">'+icon('fish')+badge(a.id)+'</button>').join(''));
  put($('#hint'),chasing?'正在追查 '+badge(s.watch)+' 号':fish.length?'发现摸鱼':'红鱼标可追查，黄叹号仅可疑');
  if(!chasing&&!fish.length&&scanning)put($('#hint'),odd.length?'发现 '+odd.length+' 处可疑行为':'正在查看附近的动静');
  if(!chasing&&!fish.length&&s.cd>1)put($('#hint'),'查错人，稍后可再次检查');
  for(const el of list.children)el.disabled=s.cd>0;
  return fish.length>0;
 }
 function hud(){
  const s=state,me=s.people[s.id],staff=!!s.id,alive=!me.caught,goal=O.posts[s.goal];
  put($('#job'),alive?roles[role]:'观战');
  const total=staff?s.tasks:s.total,done=staff?s.done:s.caught;
  html($('#tally'),staff?Array.from({length:total},(_,i)=>'<i class="'+(i<s.done?'scored':'')+'">'+icon('fish')+'</i>').join(''):'抓到 '+s.caught+' / '+s.total);
  $('#tally').setAttribute('aria-label',done+' / '+total);
  put($('#time b'),clock(s.left));$('#time').classList.toggle('danger',s.left<=15);
  let found=false;
  if(staff){
   $('#mission').disabled=!alive||!goal;
   html($('#missionIcon'),icon(goal?.[3]||'fish'));
   html($('#guide'),!alive?'已被抓到':goal?.[2]||'完成任务');
   $('#mission i').style.transform='scaleX('+s.work+')';
   $('#mission').title='点击自动前往';
   $('#leads').hidden=true;
   put($('#hint'),!alive?'等待队友完成任务':s.exposed?'':s.work>0?'别动，马上完成…':me.acting?'移动可结束装忙':s.seen?'主管在看你，躲到隔板后':'点任务自动前往，停在绿圈里');
  }else found=chiefHUD(s);
  $('#gauge').hidden=!staff||!alive||!s.auto;
  $('#gauge i').style.transform='scaleX('+(s.heat/100)+')';
  const busy=s.cd>0&&!me.acting;
  $('#use').hidden=!alive;$('#use').disabled=busy||s.exposed;
  const text=me.acting?'结束装忙':busy?Math.ceil(s.cd)+' 秒':s.exposed?'已露馅':staff?'装忙':found?'追查':'查人';
  html($('#use'),icon(staff?'work':'search')+text+'<kbd>空格</kbd>');
  const notice=$('#notice'),ev=s.alerts.at(-1);
  let msg='',warn=false;
  if(ev){
    msg=ev.type==='caught'?(s.id===ev.target?'你被主管抓到了':staff?'有同事被抓到了':'抓到 '+badge(ev.target)+' 号！'):
        ev.type==='busy'?'这位员工正在忙':ev.type==='escaped'?(staff?'成功躲过检查':badge(ev.target)+' 号装忙躲过了检查'):
        ev.type==='fish'?'摸鱼成功 · '+s.done+' / '+s.tasks:ev.type==='far'?'附近没人，点击目标自动追查':staff?'主管查错人了':'查错人了，'+O.RULES.wrong+' 秒内不能查人';
    warn=ev.type==='wrong'&&!staff||ev.type==='caught'&&staff;
    if(ev.id!==alertId){alertId=ev.id;note(warn?249:660);note(warn?160:988,.09,.22)}
  }
  if(s.special!==flag){flag=s.special;if(flag)note(540,0,.42)}
  if(!msg&&s.special){
    const clue=staff?{meeting:'全员开会 · 去中间的爪印地毯',freeze:'老板巡视 · 停在原地',dark:'办公室停电 · 趁机行动'}:
      {meeting:'全员开会 · 留意没来的人',freeze:'老板巡视 · 找出还在动的人',dark:'办公室停电 · 靠近检查'};
    msg=clue[s.special]+'　'+Math.ceil(s.ends-s.t)+' 秒';
    warn=s.special!=='dark';
  }
  if(alive&&staff&&!me.acting){
   if(s.exposed){msg='被看见了，快绕到隔板后！';warn=true}
   else if(s.pursued||s.auto&&s.heat>60){msg=busy?'主管盯上你了，快跑！':'快按空格装忙！';warn=true}
   else if(s.scanLeft>0&&!msg){msg='主管正在巡查';warn=true}
  }
  if(!msg&&s.t<4.2)msg=staff?'避开主管，完成 '+s.tasks+' 个任务':'抓住 '+s.total+' 个摸鱼员工 · 点红鱼标追查';
  if(s.paused){msg='同事断线，已暂停，最多等待 30 秒';warn=true}
  notice.hidden=!msg;put(notice,msg);notice.classList.toggle('warn',warn);
 }
 function render(dt){
  hover=state.id===0&&pointer?hit(pointer.x,pointer.y):-1;
  field.classList.toggle('aiming',hover>0);
  scene.draw(state,dt,hover);overlay();hud();changed=false;
 }
 function tick(now){
  requestAnimationFrame(tick);
  const delta=Math.max(0,Math.min(.25,(now-last)/1000));last=now;
  if(!started||!pad.hidden||paused||document.hidden)return;
  if(game&&state.round==='play'){
   rest+=delta;
   if(rest>=O.DT){
    while(rest>=O.DT){O.step(game);rest-=O.DT}
    state=O.view(game,0);changed=true;
    if(state.round==='end')conclude();
   }
  }
  if(changed)render(Math.max(delta,game?O.DT:1/15));
 }
 requestAnimationFrame(tick);
 function canInput(){
  return started&&!state?.paused&&state?.round==='play'&&pad.hidden&&!mode&&!state.people[state.id].caught;
 }
 function walk(x,y){
  if(!canInput())return;
  resetKeys();input({type:'walk',x,y});
  const el=$('#clickSpot'),[px,py]=scene.project(x,y);
  el.style.left=px+'px';el.style.top=py+'px';el.className='';void el.offsetWidth;el.className='pop';note(520,0,.055);
 }
 function guide(){
  if(!canInput())return;
  if(!state.id){
   if(state.scanCd<=0){input({type:'scan'});note(440);note(880,.12)}
   return;
  }
  if(state.goal<0)return;
  const [x,y]=O.posts[state.goal];walk(x,y);
 }
 function action(id=-1){
  if(!canInput()||state.exposed||state.cd>0&&!state.people[state.id].acting)return;
  resetKeys();input({type:'use',id});note(350);
 }
 function hit(x,y){
  let best=.98,which=-1;
  for(const a of state.people){
   if(a.out||!a.id||a.checked||a.caught)continue;
   const [u,v]=scene.project(a.x,a.y,1.13),d=scene.scale;
   const score=Math.hypot((x-u)/d,(y-v)/d*.81);
   if(score<best){best=score;which=a.id}
  }
  return which;
 }
 function localPoint(e){
  const rect=field.getBoundingClientRect();
  return {x:e.clientX-rect.left,y:e.clientY-rect.top};
 }
 field.addEventListener('pointermove',e=>{
  if(canInput()&&!state.id){pointer=localPoint(e);changed=true}
 });
 field.addEventListener('pointerleave',()=>{pointer=null;changed=true});
 field.addEventListener('pointerdown',e=>{
  if(e.button!==0||!canInput())return;
  const {x,y}=localPoint(e),p=scene.world(x,y),d=scene.scale;
  if(state.id===0){
   const marker=e.target.closest('[data-target]');
   const which=marker?Number(marker.dataset.target):hit(x,y);
   if(which>0)return action(which);
  }else{
   const job=O.posts[state.goal];
   if(job){
    const tag=$('#goalPin .flag')?.getBoundingClientRect();
    const [cx,cy]=scene.project(job[0]<15?1.55:28.45,job[1],1.12);
    if(Math.hypot(p.x-job[0],p.y-job[1])<1.65||Math.hypot(x-cx,y-cy)<d*1.48||tag&&e.clientX>=tag.left&&e.clientX<=tag.right&&e.clientY>=tag.top&&e.clientY<=tag.bottom)return guide();
   }
  }
  if(p.x>=0&&p.x<=30&&p.y>=0&&p.y<=16)walk(p.x,p.y);
 });
 const dirs={KeyA:[-1,0],KeyD:[1,0],KeyS:[0,1],KeyW:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
 function axis(){
   let x=0,y=0;
   for(const k of keys){x+=dirs[k][0];y+=dirs[k][1]}
   input({type:'axis',x,y});
 }
 const actions={
   staff:()=>solo('staff'),chief:()=>solo('chief'),home:()=>stop(),restore,help,room:()=>room(),pause,
   replay:()=>solo(role),resume:()=>{paused=false;last=performance.now();dismiss()},
   guide,use:()=>action(),track:el=>action(Number(el.dataset.index)),audio:()=>{sound=!sound;set('office-sound',sound?'1':'0');soundUI();note(784)},
   pad:()=>notes(true),back:()=>notes(false),
   copy:copyInvite,create:()=>connect('create'),join:()=>joinBox(),start:()=>send({op:'start'}),
   again:()=>send({op:'again'}),select:el=>send({op:'chief',index:Number(el.dataset.index)})
 };
 document.addEventListener('click',e=>{
   const el=e.target.closest('button[data-act]');
   if(!el||el.disabled)return;
   if(el.dataset.act!=='audio')note(396,0,.07);
   actions[el.dataset.act]?.(el);el.blur();
 });
 document.addEventListener('keydown',e=>{
   if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return;
   if(e.key==='Escape'){
    e.preventDefault();if(e.repeat)return;
    if(!pad.hidden)notes(false);
    else if(mode==='pause')actions.resume();
    else if(['room','help','fail','error','load'].includes(mode))stop();
    else if(!mode)pause();
    return;
   }
   if(!pad.hidden)return;
   if(e.target instanceof HTMLInputElement){
    if(e.key==='Enter'&&mode==='room'&&!e.repeat)$('#dialog [data-act=create]').click();
    return;
   }
   if(e.code==='KeyB'){e.preventDefault();if(!e.repeat)notes(true);return}
   if(!canInput())return;
   if(dirs[e.code]){
    e.preventDefault();if(!e.repeat){keys.add(e.code);axis()}
   }else if(e.code==='Space'){e.preventDefault();if(!e.repeat)action()}
   else if(e.code==='KeyQ'&&!state.id){e.preventDefault();if(!e.repeat)guide()}
 });
 document.addEventListener('keyup',e=>{if(keys.delete(e.code)&&canInput())axis()});
 function blur(){
  resetKeys();
  if(game&&started&&pad.hidden&&!mode)pause();
 }
 window.addEventListener('blur',blur);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)blur()});
 window.addEventListener('pagehide',()=>{if(ws)stop(true)});
 const code=new URLSearchParams(location.search).get('room');
 if(/^\d{4}$/.test(code||'')){room(code);history.replaceState(null,'',location.pathname)}
 else if(window.seatScreen){
  room();
  $('#nameInput').value='回放';
  connect('create');
 }
 else if(savedSeat()?.ticket)restore();
})();
