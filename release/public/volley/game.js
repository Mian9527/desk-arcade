'use strict';
(()=>{
const V=window.Volley,$=id=>document.getElementById(id);
const canvas=document.querySelector('canvas'),court=window.VolleyCourt.create(canvas),panel=$('panel');
const keys=new Set(),taps=[{},{}],pointers=new Map(),decks=[...document.querySelectorAll('.deck')];
const maps=[
 {left:'KeyA',right:'KeyD',up:'KeyW',down:'KeyS',attack:'KeyK',swap:'KeyL',pass:'KeyJ',alt:'Space'},
 {left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown',attack:'Period',swap:'Slash',pass:'Comma'}
];
const hints=['J','K','L','逗号','句号','斜杠'];
globalThis.window?.ArcadeSolo?.track?.('sport',()=>g);
let g=null,playing=false,last=0,acc=0,audio,escapeAction=null,data=V.fresh(),storage,runTo;
const buffered=[null,null];
const setText=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=v};
function notice(){ $('notice').hidden=false;setText('notice','本机无法保存，进度仅在本页保留') }
try{
 storage=window.localStorage;
 const raw=storage.getItem(V.KEY);data=V.restore(raw);
 if(raw!==null){
  let broken=false;
  try{const parsed=JSON.parse(raw);broken=!parsed||typeof parsed!=='object'||!!parsed.tour&&!data.tour}catch{broken=true}
  if(broken){$('notice').hidden=false;setText('notice','存档有损坏，已保留可读取的记录')}
 }
}catch{notice()}
function persist(){if(!V.save(storage,data))notice()}
function unlock(){
 if(!data.sound)return;
 try{
  audio??=new (window.AudioContext||window.webkitAudioContext)();
  if(audio.state==='suspended')audio.resume().catch(()=>{});
 }catch{}
}
function tone(f,length=.12,type='sine',delay=0,fall=.7){
 if(!audio||!data.sound)return;
 try{
  const osc=audio.createOscillator(),env=audio.createGain(),t=audio.currentTime+delay;
  osc.type=type;osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(f*fall,t+length);
  env.gain.setValueAtTime(.0001,t);env.gain.exponentialRampToValueAtTime(.115,t+.008);env.gain.exponentialRampToValueAtTime(.0001,t+length);
  osc.connect(env);env.connect(audio.destination);osc.start(t);osc.stop(t+length+.01);
 }catch{}
}
function soundLabel(){setText('sound','音效 '+(data.sound?'开':'关'));$('sound').setAttribute('aria-pressed',String(data.sound))}
$('sound').onclick=()=>{data.sound=!data.sound;soundLabel();persist();unlock();tone(720);$('sound').blur()};
function resetInput(){
 keys.clear();pointers.clear();taps[0]={};taps[1]={};runTo=null;buffered.fill(null);
 for(const node of document.querySelectorAll('.pressed'))node.classList.remove('pressed');
 for(const node of document.querySelectorAll('.stick i'))node.style.transform='';
}
function active(on){
 playing=on;last=performance.now();acc=0;resetInput();
 window.ArcadeSolo?.active(on);
 $('pause').hidden=!on;
}
function dismiss(){if(panel.open)panel.close();escapeAction=null}
function modal(tag,title,html,actions,cancel){
 active(false);
 setText('tag',tag);setText('heading',title);
 $('copy').innerHTML=html;$('actions').replaceChildren();
 actions.forEach(([label,fn],i)=>{
  const button=document.createElement('button');button.textContent=label;
  if(!i)button.classList.add('hot');
  button.onclick=()=>{unlock();fn()};$('actions').append(button);
 });
 escapeAction=cancel;
 if(!panel.open)panel.showModal();
 panel.scrollTop=0;$('actions').firstElementChild.focus({preventScroll:true});
}
panel.addEventListener('cancel',e=>{e.preventDefault();escapeAction?.()});
function home(){
 dismiss();active(false);g=null;
 $('play').hidden=true;$('home').hidden=false;
 const t=data.tour;
 setText('route',t?'续玩 · 第 '+(t.stage+1)+' 站 '+V.beaches[t.stage][0]+(t.reward?' · 待强化':' · '+t.score.join(' ∶ ')):'1 人 · 六站夺冠 · 自动存档');
 $('records').innerHTML='<span>单人胜局 <b>'+data.wins+'</b></span><span>最长触球 <b>'+data.best+'</b></span><span>金杯 <b>'+data.cups+'</b></span>';
}
function showGame(match){
 dismiss();g=match;court.reset();$('home').hidden=true;$('play').hidden=false;
 const duo=g.mode==='duo',venue=V.beaches[g.stage];
 setText('right',duo?'蓝鲸　2P':venue[1]+'　电脑');
 setText('where',g.mode==='tour'?('第 '+(g.stage+1)+' 站 · ')+venue[0]:duo?'同屏双人':'闪电快赛');
 decks[1].hidden=!duo;$('guide').hidden=duo;
 unlock();tone(480,.15,'sine',0,1.6);
 active(true);hud();court.draw(g);
}
function tourMenu(){
 const t=data.tour||V.tour();
 if(t.reward){upgrade();return}
 const place=V.beaches[t.stage];
 const route=V.beaches.map(([name],i)=>i<t.stage?'✓ '+name:i===t.stage?'<b>◆ '+name+'</b>':name).join('　');
 modal('海滩巡回赛　/　'+(t.stage+1)+' · 6',place[0]+'　对战'+place[1],
  '<p>'+route+'</p><p><b>球探笔记</b>　'+place[2]+'。</p><p>先得 7 分晋级，每站获胜选一次强化。失利可重试本站，保留强化。每分自动保存。</p><p>'+V.perks.map(([n],i)=>n+' × '+t.skills[i]).join('　')+'</p>',
  [[t.score.some(Boolean)?'继续本站　'+t.score.join(' ∶ '):'开始本站',()=>{
   data.tour=t;persist();showGame(V.start('tour',t));
  }],['返回菜单',home]],home);
}
function upgrade(){
 const t=data.tour;
 const choices=V.perks.flatMap(([name,info],i)=>t.skills[i]>=3?[]:[[name+'　'+info,()=>{
  if(V.train(t,i)){persist();tourMenu()}
 }]]);
 modal('晋级奖励　/　三选一，单项最多三级','下一站 · '+V.beaches[t.stage][0],
  '<p>选择一项全队强化，本次巡回赛持续生效。</p><p>'+V.perks.map(([n],i)=>n+' × '+t.skills[i]).join('　')+'</p>',
  [...choices,['稍后再选',home]],home);
}
function results(){
 const win=g.winner===0,duo=g.mode==='duo',tour=g.mode==='tour',cup=tour&&win&&!data.tour;
 const title=duo?(win?'浪花 · 1P 获胜':'蓝鲸 · 2P 获胜'):cup?'六站全胜，捧杯！':win?'浪花队获胜！':'对手拿下比赛';
 const next=tour&&win&&!cup?['选择强化',upgrade]:tour?cup?['新一轮巡回赛',tourMenu]:['重试本站',tourMenu]:['再来一局',()=>showGame(V.restart(g))];
 modal(V.beaches[g.stage][0]+'　/　'+g.reason,title,
  '<div class="score">'+g.score.join(' ∶ ')+'</div><p>本场最长 '+g.longest+' 次触球</p><p><b>浪花队</b>　垫传 '+g.stats[0]+'　重扣 '+g.stats[1]+'　拦网 '+g.stats[2]+'</p><p>'+
  (cup?'金杯已入账。新巡回赛将从椰风湾重新出发。':win?'变换落点，试试把下一球打向边线。':'拉开空当，等对方前排起跳，用轻吊越过拦网。')+'</p>',
  [next,['返回菜单',home]],home);
}
function resume(){
 if(!g||g.phase==='end'||document.hidden)return;
 dismiss();active(true);document.activeElement?.blur();
}
function restart(){
 const match=V.restart(g);
 if(g.mode==='tour'){
  data.tour={...V.tour(),stage:g.stage,skills:g.skills.slice()};persist();
 }
 showGame(match);
}
function paused(){
 if(!g||g.phase==='end')return;
 modal('比赛暂停　/　'+V.beaches[g.stage][0],g.score.join(' ∶ '),
  '<p>手动继续后恢复比赛。'+(g.mode==='tour'?'返回菜单保留最近一分的比分，重开只重置本站比分。':'返回菜单会结束本场快赛。')+'</p>',
  [['继续比赛',resume],['玩法教学',()=>help(true)],['重开本局',restart],['返回菜单',home]],null);
}
function pause(){
 if(!playing)return;
 // Solo opens its notes dialog just before it tells the game to pause.
 const other=document.querySelector('dialog[open]');
 if(other&&other!==panel){
  active(false);
  other.addEventListener('close',()=>{if(g&&!playing&&!panel.open)paused()},{once:true});
 }else paused();
}
function help(inMatch){
 const back=inMatch?paused:home;
 modal('双人一队　/　触屏可按住操作','三步打出重扣',
  '<ol><li><b>发球</b>　左队用 WASD 选对面准星。按 J 稳发，指针进入绿区按 K 强发。每分后先松键。</li>'+
  '<li><b>垫传</b>　黄圈是落点。按住 J 垫球，队友会托起。带 1P 标记的人由你控制，L 切人。没人操控的队友会自己击球。</li>'+
  '<li><b>扣或吊</b>　队内传球时用方向瞄准，第三触按住 K 重扣，J 网前轻吊。前两触用 K 可直接快攻。</li></ol>'+
  '<p>来球时方向改为跑位，松手自动追球。对面托球时靠网按住 K 拦截。长回合自动追球变慢，主动跑更快。</p>'+
  '<p><b>2P</b>　方向键移动，逗号垫传、句号扣拦、斜杠切人。触屏使用各自摇杆和按钮。单人也能点球场选位置。</p>'+
  '<p>球落地或触网，对方得分并发球。快赛和双人先得 5 分，巡回赛先得 7 分，平局下一球决胜。</p>',
  [[inMatch?'返回暂停':'知道了',back]],back);
 window.ArcadeSolo?.guide?.('#heading');
}
$('quick').onclick=()=>showGame(V.start());
$('duo').onclick=()=>showGame(V.start('duo'));
$('tour').onclick=tourMenu;
$('help').onclick=()=>help(playing);
$('pause').onclick=pause;
window.addEventListener('arcade-pause',pause);
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function isText(e){
 return e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||
 !!e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog')||!!document.querySelector('dialog[open],[aria-modal="true"]:not([hidden])');
}
window.addEventListener('keydown',e=>{
 if(!playing||isText(e))return;
 if(e.code==='Escape'){e.preventDefault();pause();return}
 if(e.target.closest?.('a,button')&&e.code==='Space')return;
 for(let s=0;s<(g.mode==='duo'?2:1);s++){
  const cmd=Object.keys(maps[s]).find(k=>maps[s][k]===e.code);
  if(!cmd)continue;
  e.preventDefault();
  if(!e.repeat){
   keys.add(e.code);taps[s][cmd==='alt'?'pass':cmd]=true;
   unlock();
  }
 }
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function pointerDown(node,side,cmd){
 node.addEventListener('contextmenu',e=>e.preventDefault());
 node.addEventListener('pointerdown',e=>{
  if(!playing||e.button!==0)return;
  e.preventDefault();unlock();
  node.setPointerCapture(e.pointerId);
  const p={node,side,cmd};
  pointers.set(e.pointerId,p);
  if(cmd==='stick'||cmd==='court')position(e,p);
  else{taps[side][cmd]=true;node.classList.add('pressed')}
 });
 node.addEventListener('pointermove',e=>{
  const p=pointers.get(e.pointerId);if(p)position(e,p);
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(name,e=>{
  const p=pointers.get(e.pointerId);if(!p)return;
  pointers.delete(e.pointerId);
  if(p.cmd==='stick')node.firstElementChild.style.transform='';
  if(![...pointers.values()].some(q=>q.node===node))node.classList.remove('pressed');
 });
}
function position(e,p){
 const r=p.node.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
 if(p.cmd==='stick'){
  const dx=x-r.width/2,dy=y-r.height/2,d=Math.hypot(dx,dy),max=r.width*.34;
  p.x=d<r.width*.11?0:dx/d;p.y=d<r.width*.11?0:dy/d;
  p.node.firstElementChild.style.transform='translate('+p.x*max+'px,'+p.y*max+'px)';
 }else if(p.cmd==='court'&&g.mode!=='duo'){
  const pos=window.VolleyCourt.pick(x*1080/r.width,y*562/r.height);
  p.aim=p.move=null;
  const action=pos.x>=500?'aim':'move';p[action]=pos;taps[0][action]=pos;
 }
}
pointerDown(canvas,0,'court');
decks.forEach((d,s)=>{
 pointerDown(d.querySelector('.stick'),s,'stick');
 d.querySelectorAll('[data-act]').forEach(b=>pointerDown(b,s,b.dataset.act));
});
function controls(s){
 const m=maps[s],a=taps[s];taps[s]={};
 const down=k=>!!a[k]||keys.has(m[k]);
 const c={pass:down('pass')||keys.has(m.alt),attack:down('attack'),swap:a.swap,
  x:Number(down('right'))-Number(down('left')),y:Number(down('down'))-Number(down('up')),move:a.move,aim:a.aim};
 for(const p of pointers.values()){
  if(p.side!==s)continue;
  if(p.cmd==='stick'){c.x=p.x;c.y=p.y}
  else if(p.cmd==='court'){c.aim=p.aim;c.move=p.move}
  else if(p.cmd!=='swap')c[p.cmd]=true;
 }
 if(!s){
  if(c.x||c.y||c.swap||runTo?.serial!==g.serial)runTo=null;
  if(c.move&&g.phase==='live')runTo={serial:g.serial,position:c.move};
  if(runTo)c.move=runTo.position;
 }
 // A quick tap just before contact counts even after keyup, only on this flight.
 if(g.phase==='live'&&g.ball.side===s){
  if(c.attack||c.pass)buffered[s]={serial:g.serial,end:g.time+.22,key:c.attack?'attack':'pass'};
  else if(buffered[s]?.serial===g.serial&&buffered[s].end>=g.time)c[buffered[s].key]=true;
 }
 return c;
}
function hud(){
 setText('a',g.score[0]);setText('b',g.score[1]);
 const b=g.ball,duo=g.mode==='duo',s=b.side;
 const match=Math.max(...g.score)===g.goal-1;
 setText('rule',(match?g.score[0]===g.score[1]?'决胜分':'赛点':'先到 '+g.goal+' 分')+' · '+(g.server===0?'浪花':duo?'蓝鲸':V.beaches[g.stage][1])+'发球');
 let call='',tip='';
 const human=duo||!s,name=(s+1)+'P',j=hints[s*3],k=hints[s*3+1];
 if(g.phase==='serve'){
  call=human?name+' 发球　'+j+' 稳发 / '+k+' 强发':'对方发球';
  tip=human?g.waitRelease[s]?'松开动作键再发球':(s?'方向键':'WASD')+' 瞄准 · 绿区强发更快':'看准黄圈，按住 J 垫球';
 }else if(g.phase==='point'||g.phase==='end'){
  call=g.reason+'　'+(g.server===0?'浪花':duo?'蓝鲸':V.beaches[g.stage][1])+' +1';
  tip='本回合 '+g.hits+' 次触球 · 松开按键准备下一分';
 }else if(!human){
  call=b.build?'对手组织进攻':'准备防守';
  tip=b.kind==='set'?'靠网按住 K 拦网，或退后按住 J 救球':'留意对方空当，来球按住 J';
 }else{
  const auto=g.selected[s]!==b.id;
  call=name+'　'+(auto?'队友接应':b.kind==='set'?'扣球机会':b.kind==='pass'?'第二触':'迎球');
  tip=auto?hints[s*3+2]+' 切人接管 · '+(b.build?'方向瞄准对方空当':'自动补位，准备下一触'):
   b.kind==='set'?k+' 重扣 / '+j+' 轻吊 · 方向瞄准':b.kind==='pass'?j+' 托给队友 / '+k+' 快攻':'按住 '+j+' 垫球 / '+k+' 快攻 · 方向跑位';
 }
 setText('call',call);setText('tip',tip);
}
function events(){
 for(const e of g.events){
  if(e.type==='hit'){
   court.pop(e);tone(({pass:310,set:470,smash:165,serve:270,drop:560,strike:230,block:190})[e.kind],.135,'triangle',0,.28);
   if(e.kind==='smash'||e.quality)tone(120,.19,'sine',.02,.3);
  }else{
   V.checkpoint(data,g);persist();
   const melody=g.phase==='end'?[395,498,592,790]:[515,690];
   if(e.s===1&&g.mode!=='duo')melody.reverse();
   melody.forEach((f,i)=>tone(f,.19,'sine',i*.09,.98));
  }
 }
 g.events.length=0;
}
function frame(now){
 if(playing){
  const dt=Math.max(0,Math.min(.08,(now-last)/1000));last=now;acc+=dt;
  while(acc>=V.DT&&g.phase!=='end'){
   V.tick(g,[controls(0),controls(1)]);events();acc-=V.DT;
  }
  court.draw(g,dt);hud();
  if(g.phase==='end')results();
 }
 requestAnimationFrame(frame);
}
soundLabel();home();requestAnimationFrame(frame);
})();
