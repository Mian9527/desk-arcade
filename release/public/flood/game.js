'use strict';
(()=>{
 const E=window.FloodEngine,online=window.FloodOnline,K=window.ArcadeKit,A=window.ArcadeSolo;
 const $=id=>document.getElementById(id),storage=K.store('flood'),saveKey='save.v1';
 let rounds=6,s,p,unit='bus',undo=[],locked=false,sound=storage.get('sound',true),pending=null;
 const map=FloodMap($('map'),$('sites'),select);
 const units={bus:'巴士',boat:'冲锋舟',work:'工程队',gate:'东闸'};
 const gates=['关闭','开 1 格','开 2 格'];
 let practice=false,course=null,previewCase=null;
 const L=window.FloodLesson;
 function lesson(){
  if(!practice||!s||s.done||s.round>3)return null;
  const target=course.recommended.plan;
  const alternative=course.cases.find(c=>Object.keys(c.plan).every(k=>c.plan[k]===p[k]));
  if(alternative&&alternative!==course.recommended)return {
   title:L.rounds[s.round-1].title,job:'',text:alternative.why,focus:'#commit'
  };
  const tip=L.next(s.round,p,unit,target);
  if(tip.job&&Object.keys(target).some(k=>p[k]&&p[k]!==target[k])){
   const h=E.step(s,p).history.at(-1);
   return {title:tip.title,job:'',focus:'#lessonHelp',text:h.lost?L.whyLost(h)+'。可调闸、改道或抢修。':
    '这是另一种解法。看下轮来水和剩余建材，再决定是否执行。点「方案推演」可比较其他路线。'};
  }
  return tip;
 }
 function showCase(item){
  previewCase=item;
  const {plan,h,why,orders}=item;
  for(const [i,b] of [...$('examples').children].entries())b.setAttribute('aria-pressed',course.cases[i]===item);
  $('caseWater').textContent=s.water+' → '+h.water;
  $('caseBasin').textContent=s.basin+' → '+h.basin;
  $('casePower').textContent=h.power?'有电':'停电';
  $('casePower').classList.toggle('negative',!h.power);
  $('caseSaved').textContent=h.saved+' 人';
  $('caseOrders').textContent=orders;
  $('caseWhy').textContent=why;
  $('caseWhy').classList.toggle('negative',!!h.lost);
  // Render a disposable projection. Previewing never edits the player's
  // orders, undo stack, save or the current round.
  render(plan,true);
 }
 function discuss(){
  if(!practice||locked||!course||s.done)return;
  $('lessonIndex').textContent='白鹭镇 · 第 '+s.round+' 轮'+(s.round<=3?'教学':'推演');
  $('situation').textContent=course.title;
  $('principle').textContent=course.principle;
  $('afterAction').textContent=course.recap;
  $('examples').replaceChildren(...course.cases.map(item=>{
   const b=document.createElement('button');
   b.textContent=item.label;b.onclick=()=>showCase(item);
   return b;
  }));
  $('lessonBoard').showModal();$('lessonBoard').scrollTop=0;
  pause();showCase(course.cases[0]);
 }
 $('lessonHelp').onclick=discuss;
 $('manualPlan').onclick=()=>$('lessonBoard').close();
 $('copyCase').onclick=()=>{
  const next={...previewCase.plan};
  $('lessonBoard').close();
  if(Object.keys(p).some(k=>p[k]!==next[k]))change(next);
 };
 $('lessonBoard').addEventListener('close',()=>{previewCase=null;if(s&&!$('play').hidden)render()});
 $('think').onclick=()=>$('trialWarning').close();
 $('tryIt').onclick=()=>{$('trialWarning').close();execute(true)};
 function teach(){
  for(const e of document.querySelectorAll('.next-step'))e.classList.remove('next-step');
  $('coach').hidden=!practice;
  if(!practice)return;
  $('leaveLesson').disabled=$('lessonHelp').disabled=locked;
  const step=lesson();
  if(!step){
   $('lessonTitle').textContent='自由试玩 · 不覆盖存档';
   $('lessonText').textContent=s.done?E.grade(s):
    s.round===4?'下轮来水 +6。考虑提前筑堤，或把建材留给洪峰时抽水。':
    s.round===5?'第二次洪峰到达。蓄水每轮排 1 格，蓄满 4 格也会断电。':
    '最后一轮。'+(s.saved<32?'再救 '+(32-s.saved)+' 人就达标。':'已达标，尽量多接人并保住供电。');
   return;
  }
  $('lessonTitle').textContent='教学 '+s.round+' / 3 · '+step.title;
  $('lessonText').textContent=locked?'正在执行计划，观察队伍的行动路线。':step.text;
  if(locked)return;
  document.querySelector(step.focus)?.classList.add('next-step');
  if(step.site)$('sites').querySelector('[data-site='+step.site+']')?.classList.add('next-step');
 }
 let audio,ambient;
 function listen(){
  if(!sound)return;
  try{
   if(!audio){
    audio=new AudioContext();
    const buffer=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate);
    const d=buffer.getChannelData(0);
    let a=0;
    for(let i=0;i<d.length;i++){a=.89*a+.11*(Math.random()*2-1);d[i]=a}
    const src=audio.createBufferSource();src.buffer=buffer;src.loop=true;
    ambient=audio.createGain();ambient.gain.value=0;src.connect(ambient);ambient.connect(audio.destination);src.start();
   }
   audio.resume();
  }catch{}
 }
 function ping(f){K.beep(f,.09,'sine',.045,sound)}
 function pause(){
  const flag=$('play').hidden||document.hidden||!!document.querySelector('dialog[open]');
  map.pause(flag&&!($('lessonBoard').open&&!document.hidden));
  if(ambient)ambient.gain.setTargetAtTime(flag||!sound?0:.012*(E.forecast(s)[0]||1),audio.currentTime,.15);
 }
 function setSound(){
  $('soundBtn').textContent=sound?'音效开':'音效关';
  $('soundBtn').setAttribute('aria-pressed',sound);
  pause();
 }
 $('soundBtn').onclick=()=>{sound=!sound;storage.set('sound',sound);listen();setSound();ping(490)};
 $('guideBtn').onclick=()=>{
  $('guide').showModal();A.guide('#guideTitle','#guideClose');pause();
 };
 $('guideClose').onclick=()=>$('guide').close();
 $('pauseBtn').onclick=()=>{$('pauseDialog').showModal();pause()};
 $('continue').onclick=()=>$('pauseDialog').close();
 for(const d of document.querySelectorAll('dialog'))d.addEventListener('close',pause);
 document.addEventListener('visibilitychange',pause);
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('play').hidden&&!document.querySelector('dialog[open]')&&!locked&&!online)$('pauseBtn').click();
 });
 function load(){
  try{
   const saved=storage.get(saveKey,null);
   if(!saved||saved.history.length>=saved.rounds)return null;
   const state=E.retry(saved,saved.history.length+1);
   E.step(state,saved.plan);
   return {state,plan:saved.plan};
  }catch{return null}
 }
 function save(){
  if(!online&&!practice)storage.set(saveKey,s.done?null:{rounds:s.rounds,history:s.history,plan:p});
 }
 function display(on){
  $('home').hidden=on;$('play').hidden=!on;$('pauseBtn').hidden=!on;
  const link=document.querySelector('header a');
  if(link)link.hidden=on;
  if(!online)A.active(on&&!practice&&!s.done);
  if(on)listen();
  pause();
 }
 function home(){
  $('result').close();$('pauseDialog').close();$('trained').close();
  practice=false;
  $('toast').classList.remove('on');
  display(false);
  pending=load();$('resume').hidden=!pending;
  if(pending)$('resume').textContent='继续救援 · 第 '+pending.state.round+' / '+pending.state.rounds+' 轮 · 已救 '+pending.state.saved+' 人';
 }
 function begin(state,plan=E.blank(),training=false){
  $('result').close();$('pauseDialog').close();$('trained').close();
  practice=training;
  $('restart').textContent=practice?'从头学起':'重新开始';
  $('backHome').textContent=practice?'退出试玩':'保存并返回菜单';
  $('again').textContent=practice?'重新试玩':'再来一局';
  s=state;p=plan;locked=false;undo=[];unit=s.busy?'boat':'bus';
  course=practice?L.build(s):null;
  display(true);render();save();ping(520);
  if(lesson())discuss();
 }
 for(const b of document.querySelectorAll('[data-rounds]'))b.onclick=()=>{
  rounds=Number(b.dataset.rounds);
  for(const el of document.querySelectorAll('[data-rounds]')){
   el.classList.toggle('sel',el===b);el.setAttribute('aria-pressed',el===b);
  }
  $('mode').textContent=rounds===6?'巴士每轮出发，适合初次指挥。':'巴士隔轮出发，第 6、8 轮有居民集结。';
 };
 $('start').onclick=()=>begin(E.create(rounds));
 $('tutorial').onclick=()=>begin(E.create(6),E.blank(),true);
 $('leaveLesson').onclick=$('lessonMenu').onclick=home;
 $('takeOver').onclick=()=>$('trained').close();
 $('retryLesson').onclick=()=>begin(E.retry(s,3),E.blank(),true);
 $('resume').onclick=()=>begin(pending.state,pending.plan);
 $('restart').onclick=$('again').onclick=()=>begin(E.create(s.rounds),E.blank(),practice);
 $('backHome').onclick=$('menu').onclick=home;
 function change(next){
  if(online){online.send(next,false);return}
  if(practice)$('toast').classList.remove('on');
  undo.push(p);p=next;render();save();
 }
 function choose(value){
  if(locked||s.done)return;
  const next={...p,[unit]:p[unit]===value?E.blank()[unit]:value};
  const {errors}=E.preview(s,next);
  if(errors[unit]){K.toast(errors[unit]);ping(155);return}
  const cancelled=[];
  for(const k of ['bus','boat'])if(errors[k]){cancelled.push(units[k]);next[k]=''}
  ping(590);change(next);
  if(cancelled.length)K.toast('路线改变，已撤回'+cancelled.join('、'));
 }
 function select(id){
  if(locked||s.done)return;
  if(online&&$('units').querySelector('[data-unit="'+id+'"]')?.classList.contains('team-owned'))return;
  if(id==='base'){K.toast('安置点 · 已救 '+s.saved+' 人，目标 32 人');return}
  if(id==='power'){if(online&&document.querySelector('[data-unit=work]').classList.contains('team-owned'))return;unit='work';render();K.toast('筑堤提高停电水位，抢修保本轮供电');return}
  if(Object.hasOwn(units,id)){unit=id;render();ping(390);return}
  if(unit==='gate'||unit==='work'){
   if(online&&!['bus','boat'].some(k=>!document.querySelector('[data-unit='+k+']').classList.contains('team-owned'))){K.toast('请由运输队员安排撤离');return}
   const r=E.preview(s,p).routes;
   unit=!r.bus[id]?'bus':'boat';
   render();
  }
  choose(id);
 }
 for(const b of document.querySelectorAll('[data-unit]'))b.onclick=()=>select(b.dataset.unit);
 $('undo').onclick=()=>{
  if(online){online.send(E.blank(),false);return}
  p=undo.pop()||E.blank();save();render();ping(310);
 };
 function hint(v,t){
  const last=s.history.at(-1);
  const risk=t.lost-s.lost;
  const impact='预计救出 '+(t.saved-s.saved)+' 人'+(risk?'，'+risk+' 人将失联':'')+(!v.power?'，医院停电':'');
  if(s.done)return E.grade(s);
  if(practice)return impact+(s.round<=3?'。亮框是建议，可自行改派。':'。可重新推演其他方案。');
  if(s.saved+s.lost===40)return v.power?'撤离行动结束，继续守住医院供电。':'警报！用东闸或工程队恢复医院供电。';
  const advice=unit==='gate'?'圩区蓄水达 2 格，巴士让路给冲锋舟。':
   unit==='work'?'剩 '+s.stock+' 份建材。每项耗 1 份，抽水降 2 格。':
   unit==='bus'&&s.busy?(online?'本轮巴士返程，可确认队友的方案。':'本轮巴士返程，请调度冲锋舟。'):
   online&&unit==='boat'&&s.round===1?'船一次接 4 人。老码头只能走水路。':
   online&&unit==='bus'&&s.round===1?'巴士一次接 8 人。下轮来水可能淹没校门。':
   !p.bus&&!p.boat&&s.round===1?'点金框小学派巴士，再选冲锋舟去老码头。':
   p.bus&&!p.boat&&E.ready(s,'dock')?'冲锋舟还能接走码头居民。':
   s.rounds===10&&s.round===E.assembly.dock?'老码头又有 4 人集结，冲锋舟可接。':
   s.rounds===10&&s.round===E.assembly.farm?'东圩村又有 4 人集结，注意蓄水高度。':
   last&&!p.bus&&!p.boat?'上轮救出 '+last.saved+' 人，失联 '+last.lost+' 人。':'再次点选可取消。';
  return advice+' '+impact;
 }
 function render(pendingPlan=p,comparing=false){
  const p=pendingPlan;
  const v=E.preview(s,p),t=s.done?s:E.step(s,p);
  if(s.done){
   Object.assign(v,{water:s.water,basin:s.basin,power:s.power});
   v.wet.farm=s.basin>=2;v.wet.school=s.water>=4;v.wet.hospital=s.water>=5;
  }
  const [now,next]=E.forecast(s),peak=s.rounds===6?5:8;
  const town=document.createElement('span');town.textContent='白鹭镇 · ';
  $('round').replaceChildren(town,s.round+' / '+s.rounds+' 轮');
  $('score').textContent='获救 '+s.saved+'/40'+(s.lost?' · 失联 '+s.lost:'');
  $('river').textContent='河位 '+s.water+' → '+v.water;
  $('pool').textContent='蓄水 '+s.basin+' → '+v.basin+'/4';
  $('grid').textContent=v.power?'医院有电':'医院停电';
  $('grid').classList.toggle('alert',!v.power);
  $('weather').textContent=s.done?'救援结束':'来水 +'+now+(next?'　下轮 +'+next:'　最后一轮')+(s.round<peak?'　预计第 '+peak+' 轮再迎洪峰':s.round===peak?'　二次洪峰':'');
  for(const b of document.querySelectorAll('[data-unit]')){
   const k=b.dataset.unit;
   b.setAttribute('aria-pressed',unit===k);
   b.querySelector('small').textContent=k==='work'?E.works[p.work]||'建材 × '+s.stock:
    k==='gate'?gates[p.gate]:k==='bus'&&s.busy?'返程中':E.places[p[k]]||'待命';
   b.disabled=locked||b.classList.contains('team-owned');
  }
  const list=unit==='work'?E.works:unit==='gate'?gates:E.places;
  const focus=document.activeElement?.dataset.option;
  $('choices').replaceChildren();
  for(const [id,name] of Object.entries(list)){
   const value=unit==='gate'?Number(id):id;
   const reason=E.preview(s,{...p,[unit]:value}).errors[unit];
   const b=document.createElement('button');
   b.dataset.option=id;b.textContent=name;b.classList.toggle('blocked',!!reason);
   b.setAttribute('aria-pressed',p[unit]===value);b.title=reason||name;
   b.setAttribute('aria-label',reason?name+'，'+reason:name);
   b.disabled=locked;b.onclick=()=>choose(value);$('choices').append(b);
   if(focus===id)b.focus({preventScroll:true});
  }
  $('hint').textContent=hint(v,t);$('hint').classList.toggle('alert',t.lost>s.lost||!v.power);
  if(!online)$('undo').disabled=locked||(!undo.length&&!Object.values(p).some(Boolean));
  $('commit').disabled=locked||s.done;$('pauseBtn').disabled=locked;
  $('sites').inert=locked;
  map.show({s,v,p,unit,board:comparing?$('lessonBoard'):null});
  if(comparing){
   $('lessonTitle').textContent='方案推演 · '+previewCase.label;
   $('lessonText').textContent=previewCase.orders;
   $('hint').textContent='预计救出 '+(t.saved-s.saved)+' 人，失联 '+(t.lost-s.lost)+' 人。尚未执行。';
   for(const btn of document.querySelectorAll('.next-step'))btn.classList.remove('next-step');
  }else teach();
 }
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 async function execute(accepted=false){
  if(locked||s.done)return;
  if(online){online.send(p,true);return}
  const warning=practice&&s.round<=3&&!accepted&&L.risk(s,p);
  if(warning){
   $('riskText').textContent=warning;
   $('trialWarning').showModal();pause();return;
  }
  const next=E.step(s,p);
  locked=true;render();
  const fast=matchMedia('(prefers-reduced-motion: reduce)').matches;
  for(const k of ['work','gate','bus','boat']){
   if(!p[k])continue;
   const ms=fast?40:k==='bus'||k==='boat'?1050:380;
   $('hint').textContent=units[k]+' · '+(E.places[p[k]]||E.works[p[k]]||gates[p[k]]);
   map.move(k,ms);ping(k==='boat'?680:340);await wait(ms);
  }
  map.stop();s=next;p=E.blank();undo=[];locked=false;save();
  course=practice&&!s.done?L.build(s):null;
  unit=s.busy?'boat':'bus';render();pause();ping(s.history.at(-1).lost?130:740);
  if(s.done)finish();
  else if(lesson())discuss();
  else if(practice&&s.round===4){
   $('trainedTitle').textContent='教学完成 · 已救出 '+s.saved+' 人';
   $('roundThree').textContent=course.recap;
   const remaining=40-s.saved-s.lost;
   const goal=s.lost>8?'本次已无法达标，可重试第 3 轮或继续练习。':
    s.saved>=32?'已达标，还有 '+remaining+' 人待接。':'再接回 '+(32-s.saved)+' 人就能达标。';
   $('nextGoal').textContent=goal+'还剩 '+s.stock+' 份建材。第 5 轮来水 +6，别忘了给东圩留出蓄水空间。';
   $('trained').showModal();pause();
  }
 }
 $('commit').onclick=()=>execute();
 function finish(){
  A.active(false);$('grade').textContent=E.grade(s);
  $('summary').textContent='获救 '+s.saved+' / 40 人 · 失联 '+s.lost+' 人 · 医院停电 '+s.outages+' 轮。点击任一轮重新指挥。';
  $('records').replaceChildren();
  for(const h of s.history){
   const b=document.createElement('button'),p=h.plan;
   b.textContent='第 '+h.round+' 轮　河位 '+h.water+' · 蓄水 '+h.basin+' · 救出 '+h.saved+' 人'+(!h.power?' · 停电':'')+(h.lost?' · 失联 '+h.lost:'');
   const d=document.createElement('div');d.className='gold';
   d.textContent=[gates[p.gate],E.works[p.work],p.bus&&'巴士 → '+E.places[p.bus],p.boat&&'舟 → '+E.places[p.boat]].filter(Boolean).join('　');
   b.append(d);b.onclick=()=>begin(E.retry(s,h.round),E.blank(),practice);$('records').append(b);
   if(h.lost){
    const cause=document.createElement('span');cause.className='lostCause';cause.textContent=L.whyLost(h);b.append(cause);
   }
  }
  $('result').showModal();pause();
 }
 $('result').oncancel=e=>{e.preventDefault();home()};
 window.FloodUI={sync(state,plan=E.blank(),disabled=false){
  if(!online)return;
  if(s&&state.round===s.round+1&&state.history.length===s.history.length+1){
   const last=state.history.at(-1);
   map.replay(last.plan);ping(last.lost?130:740);
  }
  s=state;p=plan;locked=disabled||s.done;
  display(true);render();
 }};
 if(!online){
  window.ArcadeSolo.track('strategy',()=>{
   if(practice||!s)return null;
   const last=s.history.at(-1);
   return {round:s.round,mode:s.rounds,score:s.saved,points:s.lost,status:s.power?'on':'off',
    remaining:40-s.lost-s.saved,resources:s.stock,done:s.done,won:s.done&&s.saved>=32,history:s.history,
    last:last&&{move:{action:last.plan.work||'wait',from:last.plan.bus||'base',to:last.plan.boat||'base',
      a:last.water,b:last.basin,x:last.plan.gate,captured:last.saved}}};
  });
  home();
  const requested=new URL(location.href);
  if(requested.searchParams.get('tutorial')==='1'){
   requested.searchParams.delete('tutorial');
   if(location.protocol!=='file:')history.replaceState(history.state,'',requested);
   $('tutorial').click();
  }
 }
 setSound();
})();
