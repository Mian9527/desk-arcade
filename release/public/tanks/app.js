'use strict';
(()=>{
 const $=s=>document.querySelector(s),U=ToyWorld,A=TankArt;
 const menu=$('#menu'),overlay=$('#overlay'),panel=$('#panel'),wait=$('#wait'),nav=$('#nav'),game=$('#game'),world=$('#world'),pad=$('#pad');
 const get=(k,def='',session=false)=>{try{return (session?sessionStorage:localStorage).getItem(k)??def}catch{return def}};
 const set=(k,v,session=false)=>{try{(session?sessionStorage:localStorage).setItem(k,v)}catch{}};
 const safe=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
 const key='toy-tanks.';
 let playerName=get(key+'name')||'车手'+(1000+Math.floor(Math.random()*9000)),ticket=get(key+'id','',true);
 let muted=get(key+'sound','off')!=='on',ctx;
 let room=null,frame=null,screen='',opts={mode:'free',map:0,difficulty:1},code=new URLSearchParams(location.search).get('room')||'';
 let ws,online=false,disconnected=false,sending=false,toastId,connectId,once=true,rt=0,anim=0,prev=0,feed=[],match='',endMatch='';
 const paths={
  team:'M10 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8zM2 21q0-7 8-7t8 7M16 3a4 4 0 0 1 0 8m3 3q4 1 4 6',
  back:'M21 12H3l8 8M3 12l8-8',right:'M8 5l7 7-7 7',
  note:'M19 13v7H4V5h7m-3 11 1-4 10-10 3 3-10 10z',
  sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q6 7 0 14',mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
  door:'M12 4h8v16h-8m-9-8h12l-5-5m5 5-5 5',bot:'M5 8h14q2 0 2 2v8q0 2-2 2H5q-2 0-2-2v-8q0-2 2-2zm7-5v5M8 13v2m8-2v2M3 13H1m20 0h2',
  book:'M12 6Q6 3 2 5v15q5-2 10 1 5-3 10-1V5q-4-2-10 1v15M6 9h2m-2 4h2m8-4h2m-2 4h2',close:'M5 5l14 14M5 19 19 5',
  menu:'M4 5h16M4 12h16M4 19h16',dash:'M3 6h4m-6 5h6m-4 5h4M9 4l7 8-7 8M15 4l7 8-7 8',copy:'M9 9h12v12H9zM4 15H3V3h12v2',
  go:'M6 4l14 8-14 8z',again:'M4 6a9 9 0 1 1-1 10M4 2v6h6'
 };
 const ic=n=>'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[n]+'"/></svg>';
 const btn=(id,t,cl='',extra='')=>'<button type="button" data-do="'+id+'" class="'+cl+'" '+extra+'>'+t+'</button>';
 const row=html=>'<div class="row">'+html+'</div>';
 const label=(name,html)=>'<label>'+name+html+'</label>';
 const lengthName=s=>[...s].length>7?[...s].slice(0,6).join('')+'…':s;
 const teamName=id=>id===0?'蓝队':'橙队';
 const pname=i=>room.members[i]?.name||U.bots[i];
 const color=i=>U.cars[i].a;
 for(const el of document.querySelectorAll('[data-icon]'))el.outerHTML=ic(el.dataset.icon);
 function message(s,ms=2400){
   clearTimeout(toastId);$('#toast').textContent=s;$('#toast').hidden=false;
   toastId=setTimeout(()=>$('#toast').hidden=true,ms);
 }
 function soundIcon(){
   for(const el of document.querySelectorAll('[data-do="sound"]')){
     el.innerHTML=ic(muted?'mute':'sound');el.title=muted?'开启音效':'关闭音效';el.setAttribute('aria-label',el.title);
   }
 }
 function beep(kind){
   if(muted||!pad.hidden||document.hidden)return;
   try{
     ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume();
     const seq={click:[500],fire:[310],hit:[173],pop:[184,92],loot:[572,835],win:[392,523,659,784,1046],lose:[392,330,261],dash:[224,500],go:[662,882]}[kind]||[442];
     seq.forEach((v,i)=>{
       const t=ctx.currentTime+i*.094,o=ctx.createOscillator(),g=ctx.createGain();
       o.type=kind==='pop'?'sawtooth':'triangle';o.frequency.setValueAtTime(v,t);
       o.frequency.exponentialRampToValueAtTime(v*(kind==='fire'||kind==='hit'||kind==='pop'?.26:1.07),t+.106);
       g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(kind==='pop'?.08:.145,t+.009);
       g.gain.exponentialRampToValueAtTime(.0001,t+.19);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.21);
     });
   }catch{}
 }
 function show(s){
   menu.hidden=nav.hidden=s!=='home';wait.hidden=s!=='wait';game.hidden=s!=='game';$('#bg').hidden=s==='game';
   if(s!=='wait')wait.innerHTML='';
 }
 function close(){
   screen='';overlay.hidden=true;panel.innerHTML='';menu.inert=nav.inert=wait.inert=false;game.inert=false;
 }
 function dialog(id,title,body,large=false,cancel=true){
   resetControls();screen=id;overlay.hidden=false;menu.inert=nav.inert=wait.inert=game.inert=true;
   panel.className=large?'large':'';
   panel.innerHTML='<div class="sheetHeading">'+(cancel?btn('close',ic('close'),'close','aria-label="关闭"'):'')+'<h2 id="heading">'+title+'</h2></div>'+body;
   panel.scrollTop=0;soundIcon();A.drawIcons(panel);
 }
 function pick(k,title,names,options,enabled=true){
   return '<div><label>'+title+'</label><div class="pick" style="margin-top:7px">'+Object.entries(names).map(([i,n])=>btn('set-'+k+'-'+i,n,String(options[k])===i?'chosen':'',(enabled?'':'disabled ')+'aria-pressed="'+(String(options[k])===i)+'"')).join('')+'</div></div>';
 }
 function settings(o,host=true){
   return '<div class="settings">'+pick('mode','模式',U.modes,o,host)+pick('map','地图',U.maps.map(m=>m.name),o,host)+pick('difficulty','电脑难度',U.levels,o,host)+'</div>';
 }
 function joining(kind){
   const solo=kind==='solo',join=kind==='join';
   dialog(kind,solo?'单人练习':join?'加入房间':'创建房间',
     label('昵称','<input name="nickname" aria-label="昵称" autocomplete="off" maxlength="12" placeholder="1 到 12 个字" value="'+safe(playerName)+'">')+
     (join?label('四位房号','<input name="code" aria-label="四位房号" inputmode="numeric" autocomplete="off" placeholder="请输入房号" maxlength="4" value="'+safe(code)+'">'):settings(opts))+
     btn('confirm',ic(join?'door':solo?'go':'team')+(join?'加入房间':solo?'开始练习':'创建房间'),'yellow confirm'));
 }
 function confirm(){
   if(sending)return;
   const name=$('[name=nickname]').value.trim();
   if(!name)return message('先输入昵称');
   if(screen==='join'){
     code=$('[name=code]').value.trim();if(!/^\d{4}$/.test(code))return message('请输入四位房号');
   }
   playerName=name;
   sending=send(screen,{name,code,...opts});
 }
 function lobby(){
   close();show('wait');
   const {opts:o,code:id,members,host,you}=room,duo=o.mode==='duo';
   const people=members.filter(v=>v.human).length;
   const seats=members.map((m,i)=>{
     const name=m.human?m.name:'电脑补位';
     const html='<div class="pno">P'+(i+1)+(duo?'<em style="color:'+(i%2?'#ffbd7c':'#8deaff')+'">'+teamName(i%2)+'</em>':'')+'</div>'+
       '<canvas width="224" height="188" data-car="'+i+'"></canvas><b>'+safe(name)+'</b><small>'+
       (m.human?(!m.online?'重连中':(m.host?'房主':'已就位')+(i===you?' · 我':'')):'点击换座')+'</small>';
     return m.human?'<div class="seat '+(i===you?'me':'')+'" style="--color:'+color(i)+'">'+html+'</div>':
       btn('seat-'+i,html,'seat free','aria-label="换到 '+(i+1)+' 号位" style="--color:'+color(i)+'"');
   }).join('');
   wait.innerHTML='<div class="lobby"><div class="head"><h2>准备出发　'+people+' / 4</h2><div class="invite">房号 <strong class="roomcode">'+id+'</strong>'+btn('copy',ic('copy')+'复制邀请')+'</div></div>'+
     '<div class="seats">'+seats+'</div>'+settings(o,host)+
     '<div class="sectionbar">'+btn('leave',ic('back')+'离开房间')+(host?btn('launch',ic('go')+'开始对战','yellow'): '<b class="gold">等待房主开始</b>')+'</div></div>';
   A.drawIcons(wait);
 }
 function invite(){
   const url=location.origin+'/tanks/?room='+room.code;
   const fallback=()=>{
     const el=document.createElement('textarea');el.style.cssText='position:fixed;opacity:0;left:0;top:0';el.value=url;
     document.body.append(el);el.select();let copied=false;
     try{copied=document.execCommand('copy')}catch{}el.remove();
     if(copied)message('邀请链接已复制');
     else{
       dialog('invite','邀请好友',label('房号 '+room.code,'<input readonly aria-label="邀请链接" value="'+url+'">')+row(btn('close','返回房间')));
       panel.querySelector('input').select();
     }
   };
   if(!navigator.clipboard?.writeText)return fallback();
   navigator.clipboard.writeText(url).then(()=>message('邀请链接已复制'),fallback);
 }
 function help(){
   const tip=(t,body)=>'<div><b>'+t+'</b><p>'+body+'</p></div>';
   const cards=U.items.map((b,i)=>'<div class="card"><canvas data-item="'+i+'" width="100" height="100"></canvas>'+tip(b.name,b.hint)+'</div>').join('');
   dialog('help','玩法与道具','<div class="details" data-manual>'+
     tip('电脑','WASD 或方向键移动，鼠标瞄准，按住左键开火。按住空格可自动瞄准射击。Shift 或右键冲刺。')+
     tip('触屏','左摇杆移动，右摇杆瞄准并开火。按住右摇杆中心可自动瞄准。')+
     tip('计分','90 秒内混战先得 10 分、组队先得 14 分获胜。击破一辆敌车得 1 分。平分加时 15 秒。')+
     tip('地形','打碎木箱有机会掉落道具。水面上能通过彩弹。进入草丛隐身，开火或靠近对手会暴露。')+
     '</div><div class="tips">'+cards+tip('随手记','按 B 收起，Esc 返回。单人暂停，联机对局继续。')+'</div>'+row(btn('close','知道了','yellow')),true);
 }
 function pause(){
   if(!room||!frame||frame.phase==='end')return;
   if(room.solo&&!frame.paused)send('pause',{paused:true});
   resetControls();sendInput();
   dialog('pause',room.solo?'已暂停':'对局菜单',
     '<p style="text-align:center">'+U.maps[room.opts.map].hint+'</p>'+
     '<p style="text-align:center">移动 WASD　开火 左键　自动瞄准 空格　冲刺 Shift</p>'+
     (room.solo?'':'<p class="gold" style="text-align:center">联机对局仍在进行</p>')+
     row(btn('sound','','small')+btn('leave','退出本局')+btn('resume','继续对战','yellow')));
 }
 function resume(){
   if(screen==='pause'&&room?.solo)send('pause',{paused:false});
   close();resetControls();
 }
 function result(){
   const f=frame,duo=room.opts.mode==='duo',winner=f.winner,won=winner===U.team(room.you,room.opts.mode);
   if(endMatch===match)return;
   endMatch=match;beep(won?'win':'lose');
   const title=winner===-1?'平局':duo?teamName(winner)+'获胜':won?'你是冠军':pname(winner)+' 获胜';
   const body='<div class="board"><div class="result top"><span></span><span>车手</span><span>击破</span><span>阵亡</span><span>伤害</span></div>'+
     f.rank.map((i,j)=>{
       const p=f.players[i];
       return '<div class="result '+(i===room.you?'me':'')+'" style="--color:'+color(i)+'"><strong>'+(duo?(i%2?'橙':'蓝'):j+1)+'</strong><b>'+safe(pname(i))+(i===room.you?' · 我':'')+'</b><strong>'+p.k+'</strong><span>'+p.d+'</span><span>'+p.dmg+'</span></div>';
     }).join('')+'</div>';
   dialog('end',safe(title),(duo?'<h2 class="gold">'+f.score[0]+'　∶　'+f.score[1]+'</h2>':'')+body+
     row(btn('leave','返回主页')+(room.host?(!room.solo?btn('again','回到房间'):'')+btn('instant',ic('again')+'再来一局','yellow'):'<span class="gold">等房主开局</span>')),true,false);
 }
 function receiveRoom(r){
   sending=false;const wasHost=room?.host;
   room=r;opts={...r.opts};playerName=r.members[r.you].name;set(key+'name',playerName);
   if(location.search)history.replaceState(null,'',location.pathname);
   if(!r.playing){frame=null;match='';endMatch='';lobby();return}
   const stamp=r.code+'-'+r.match;
   if(stamp!==match){
     frame=null;match=stamp;endMatch='';close();feed=[];prev=0;A.reset();resetControls();
     $('#feed').innerHTML='';$('#pickup').hidden=true;show('game');
   }
   if(wasHost!==r.host&&frame?.phase==='end'){endMatch='';result()}
 }
 function frameArrived(f){
   if(!room?.playing)return;
   if(frame?.phase==='ready'&&f.phase==='fight')beep('go');
   frame=f;if(pad.hidden&&!document.hidden)A.events(f,room.you,e=>{
     if(e.type==='pop'){
       const source=safe(lengthName(pname(e.by))),dest=safe(lengthName(pname(e.seat)));
       feed.push({time:performance.now()+2500,body:'<div><b style="color:'+color(e.by)+'">'+source+'</b>击破<b style="color:'+color(e.seat)+'">'+dest+'</b></div>'});
       if(feed.length>3)feed.shift();beep('pop');
     }
     if(e.seat===room.you)beep(e.type);
   });
   if(f.phase==='end')result();
   else if(f.paused&&!screen)pause();
   else if(!f.paused&&screen==='pause'&&room.solo)close();
   refresh();
 }
 function send(op,data={}){
   if(ws?.readyState!==1||(!online&&op!=='hello')){
     if(!['input','ping'].includes(op))message('正在重连，请稍候');
     return false;
   }
   ws.send(JSON.stringify({op,...data}));return true;
 }
 function connect(){
   if(disconnected||ws&&ws.readyState<2)return;
   clearTimeout(connectId);
   const s=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/tanks/play');
   window.ArcadeChat?.attach(s);
   s.onopen=()=>send('hello',{key:ticket});
   s.onmessage=e=>{
     if(ws!==s)return;
     const m=JSON.parse(e.data);
     switch(m.type){
       case 'user':
         online=true;$('#connection').hidden=true;ticket=m.key;set(key+'id',ticket,true);break;
       case 'home':
         room=frame=null;match=endMatch='';resetControls();close();show('home');sending=false;
         if(once&&/^\d{4}$/.test(code))joining('join');once=false;
         if(location.search)history.replaceState(null,'',location.pathname);
         break;
       case 'room':once=false;receiveRoom(m);break;
       case 'frame':frameArrived(m);break;
       case 'error':sending=false;message(m.message);break;
       case 'pong':rt=Math.round(performance.now()-m.stamp);break;
     }
   };
   s.onclose=ev=>{
     if(ws!==s)return;
     online=false;sending=false;resetControls();$('#connection').hidden=false;
     if(ev.code===4001){
       disconnected=true;$('#connection').textContent='当前车位已在另一页打开，请刷新进入新车位';set(key+'id','',true);return;
     }
     $('#connection').textContent='正在重连…';connectId=setTimeout(connect,1050);
   };
 }
 function notes(on){
   if(on&&room?.solo&&frame?.phase!=='end'&&!screen)pause();
   pad.hidden=!on;$('#app').hidden=on;resetControls();
   if(on)sendInput();
   document.title=on?'随手记':'坦克大战';
   $('link[rel=icon]').href=on?'data:,':'bolt.svg';
   if(on){$('textarea').value=get('hall-notes');$('textarea').focus()}
   else{$('textarea').blur();prev=0;refresh()}
 }
 $('textarea').oninput=()=>set('hall-notes',$('textarea').value);
 function action(a){
   if(a==='back'){notes(false);return}
   if(a==='notes'){notes(true);return}
   if(a==='sound'){muted=!muted;set(key+'sound',muted?'off':'on');soundIcon();beep('click');return}
   beep('click');
   if(['create','solo','join'].includes(a))return joining(a);
   if(a==='help')return help();
   if(a==='confirm')return confirm();
   if(a==='close'||a==='resume')return resume();
   if(a==='copy')return invite();
   if(a==='pause')return pause();
   if(a==='launch')return send('start');
   if(a==='leave')return send('leave');
   if(a==='instant'||a==='again')return send('again',{instant:a==='instant'});
   if(a.startsWith('seat-'))return send('seat',{i:Number(a.slice(-1))});
   if(a.startsWith('set-')){
     const [,field,value]=a.split('-');
     opts[field]=field==='mode'?value:Number(value);
     if(room)return send('options',opts);
     playerName=$('[name=nickname]').value;
     const y=panel.scrollTop;joining(screen);panel.scrollTop=y;
   }
 }
 document.addEventListener('click',ev=>{
   const el=ev.target.closest('[data-do]');if(el&&!el.disabled)action(el.dataset.do);
 });
 const keys=new Set();
 let pointer=null,mouseDown=false,dash=false,joystick={},aimStick={},aim=null,lastHUD='',lastPacket=0;
 function controlsEnabled(){return !!(online&&room?.playing&&frame&&frame.phase!=='end'&&!screen&&!frame.paused&&pad.hidden&&!document.hidden)}
 function resetControls(){
   keys.clear();pointer=null;mouseDown=false;dash=false;joystick={};aimStick={};aim=null;
   for(const el of document.querySelectorAll('.joy span'))el.style.transform='';
 }
 function localPoint(e,r){
   const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
   return getComputedStyle($('#app')).getPropertyValue('--turned').trim()==='1'?{x:y,y:1-x}:{x,y};
 }
 window.addEventListener('resize',resetControls);
 function mouse(e){
   if(!controlsEnabled()||e.pointerType==='touch')return;
   const pos=localPoint(e,world.getBoundingClientRect());pointer={x:pos.x*U.W,y:pos.y*U.H};
 }
 world.onpointerdown=e=>{
   if(!controlsEnabled()||e.pointerType==='touch')return;
   e.preventDefault();mouse(e);world.setPointerCapture(e.pointerId);
   if(e.button===0)mouseDown=true;else if(e.button===2)dash=true;
   flush();
 };
 world.onpointermove=mouse;world.oncontextmenu=e=>e.preventDefault();
 window.addEventListener('pointerup',e=>{if(e.button===0&&e.pointerType!=='touch'){mouseDown=false;flush()}});
 world.onlostpointercapture=()=>mouseDown=false;
 for(const id of ['left','right']){
   const stick=$('#'+id);
   let pressed=null;
   function drag(e){
     if(e.pointerId!==pressed)return;
     const box=stick.getBoundingClientRect(),pos=localPoint(e,box),r=box.width*.31,x=(pos.x-.5)/.31,y=(pos.y-.5)/.31;
     const mag=Math.hypot(x,y),fac=Math.max(1,mag),v={x:x/fac,y:y/fac,held:true};
     if(id==='left')joystick=v;else aimStick=v;
     stick.firstElementChild.style.transform='translate('+v.x*r+'px,'+v.y*r+'px)';
   }
   stick.onpointerdown=e=>{
     if(!controlsEnabled())return;
     e.preventDefault();pressed=e.pointerId;stick.setPointerCapture(e.pointerId);drag(e);flush();
   };
   stick.onpointermove=drag;
   stick.onlostpointercapture=stick.onpointerup=stick.onpointercancel=e=>{
     if(e.pointerId!==pressed)return;pressed=null;stick.firstElementChild.style.transform='';
     if(id==='left')joystick={};else aimStick={};flush();
   };
 }
 function boost(e){if(controlsEnabled()){e.preventDefault();dash=true;flush()}}
 $('#dash').onpointerdown=boost;$('#boost').onpointerdown=boost;
 document.addEventListener('keydown',e=>{
   if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
   if(!pad.hidden){if(e.key==='Escape')notes(false);return}
   if(e.key==='Escape'&&!e.repeat){
     if(screen&&screen!=='end')resume();else if(controlsEnabled())pause();return;
   }
   if(e.target.tagName==='INPUT'){
     if(!e.repeat&&e.key==='Enter'&&['create','join','solo'].includes(screen))confirm();return;
   }
   if(e.code==='KeyB'&&!e.repeat){e.preventDefault();notes(true);return}
   if(!controlsEnabled()||!['Space','KeyA','KeyS','KeyD','KeyW','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight'].includes(e.code))return;
   e.preventDefault();if(e.repeat)return;
   keys.add(e.code);if(e.code.startsWith('Shift'))dash=true;
   flush();
 });
 document.addEventListener('keyup',e=>{if(keys.delete(e.code))flush()});
 function input(){
   const p=frame.players[room.you];
   const down=(k,b)=>Number(keys.has(k)||keys.has(b));
   const x=joystick.x||down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),y=joystick.y||down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
   const stick=!!aimStick.held,auto=keys.has('Space')||stick&&Math.hypot(aimStick.x,aimStick.y)<.35;
   aim=auto?null:stick?Math.atan2(aimStick.y,aimStick.x):pointer?U.angle(p,pointer):null;
   return {x,y,a:aim??(x||y?Math.atan2(y,x):p.a),auto,shoot:mouseDown||stick,dash};
 }
 function sendInput(){
   if(!room?.playing||!frame||frame.phase==='end'||!online)return;
   const data=controlsEnabled()?input():{x:0,y:0,a:frame.players[room.you].a};
   send('input',{...data,match:room.match});dash=false;lastPacket=performance.now();
 }
 function flush(){if(controlsEnabled()&&performance.now()-lastPacket>=18)sendInput()}
 setInterval(()=>{if(controlsEnabled()&&performance.now()-lastPacket>=29)sendInput()},16);
 setInterval(()=>{if(online&&room)send('ping',{stamp:performance.now()})},3400);
 function refresh(){if(!anim&&pad.hidden&&!document.hidden&&room?.playing&&frame)anim=requestAnimationFrame(render)}
 function hud(f){
   const mode=room.opts.mode,me=room.you,p=f.players[me],time=Math.ceil(f.time);
   const hot=f.phase==='ready',count=Math.max(1,Math.ceil(f.count));
   const feedHTML=feed.filter(k=>k.time>performance.now()).map(k=>k.body).join('');
   const hash=[match,f.phase,count,time,feedHTML,p.hp,Math.ceil(p.back),Math.ceil(p.cd*10),p.power,Math.ceil(p.buff),p.shell,Math.ceil(p.shield),Math.ceil(p.boost),p.hidden,rt,...f.score,...f.players.map(p=>p.k+(p.bot?'c':'h'))].join('/');
   if(hash===lastHUD)return;
   lastHUD=hash;
   $('#time').textContent=(f.extra?'+':'')+String(Math.floor(time/60)).padStart(2,'0')+':'+String(time%60).padStart(2,'0');
   $('#time').className=time<=10?'urgent':'';
   $('#limit').textContent='目标 '+U.target(mode)+' 分';
   $('#matchtype').innerHTML=(mode==='duo'?'<strong style="color:#82e4ff">蓝 '+f.score[0]+'</strong><strong style="color:#ffc479">橙 '+f.score[1]+'</strong>':U.maps[room.opts.map].name)+
     '<small>'+(room.solo?'单人练习':room.code+' · '+rt+' ms')+'</small>';
   $('#center').innerHTML=hot?count+'<small>'+(matchMedia('(pointer:coarse)').matches?'左摇杆移动 · 右摇杆开火':'WASD 移动 · 左键开火 · 空格自动瞄准 · Shift 冲刺')+'</small>':
     p.back>0&&f.phase==='fight'?'<small>'+Math.ceil(p.back)+' 秒后复活</small>':'';
   $('#feed').innerHTML=feedHTML;
   const loot=[];
   if(p.buff)loot.push(U.items[p.power].name+' '+Math.ceil(p.buff)+'s');
   if(p.shield)loot.push('盾 × '+p.shell);
   if(p.boost)loot.push('加速');if(p.hidden)loot.push('隐身');
   $('#pickup').hidden=!p.hp||!loot.length;$('#pickup').textContent=loot.join('　');
   $('#roster').innerHTML=f.players.map((v,i)=>'<div class="profile '+(i===me?'self':'')+'" style="--color:'+color(i)+'"><span class="tag"></span><b>'+
     (i===me?'我 · ':'')+safe(pname(i))+'</b>'+(v.bot?'<i>AI</i>':'')+'<strong>'+v.k+'</strong></div>').join('');
   $('#dash span').textContent=p.cd?p.cd.toFixed(1):'冲刺';
   $('#dash b').style.transform='scaleX('+p.cd/3.5+')';$('#boost').disabled=p.cd>0;
 }
 function render(ms){
   anim=0;if(!pad.hidden||document.hidden||!frame||!room?.playing)return;
   const dt=prev?Math.min(.09,(ms-prev)/1000):.017;prev=ms;
   if(controlsEnabled())input();
   A.draw(room,frame,aim,dt);hud(frame);
   if(!frame.paused&&frame.phase!=='end')refresh();
 }
 function hidden(){
   resetControls();
   if(room?.solo&&frame?.phase!=='end'&&!screen)pause();
   else sendInput();
 }
 window.addEventListener('blur',hidden);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)hidden();else refresh()});
 window.addEventListener('pagehide',()=>{disconnected=true;ws?.close()});
 window.addEventListener('pageshow',e=>{if(e.persisted){disconnected=false;connect();refresh()}});
 soundIcon();connect();
})();
