'use strict';
(()=>{
 const E=RelayGame,B=E.book,D=RelayDevices;
 const $=s=>document.querySelector(s),rail=$('#rail'),workspace=$('#workspace'),desk=$('#desk'),mission=$('#mission');
 let ui,last='',local={from:-1},notice,commitTitle='';
 const readingPage=()=>['brief','cast'].includes(desk.dataset.task);
 function hasMore(){
   return !workspace.hidden&&readingPage()&&desk.scrollHeight-desk.clientHeight-desk.scrollTop>9;
 }
 function showAction(){
   const key=$('[data-commit]');
   const label=hasMore()?'向下阅读':commitTitle;
   if(key.textContent!==label)key.textContent=label;
   key.classList.toggle('more',hasMore());
 }
 const stepName=i=>B.roles[i].name;
 const stamp=r=>'00:'+String(B.nodes[r.step].minute).padStart(2,'0');
 const commitLabels={brief:'认识三个人',cast:'接起求救电话',tune:'保存铃声',plan:'告诉徐允书',wire:'接通',news:'查看旧底片',film:'告诉白夏景',gate:'发给总机',route:'通知队伍',amend:'回到总机',mix:'播放口信',end:'查看记录'};
 function message(text,problem=false){
   clearTimeout(notice);
   const el=$('#deviceNote');
   if(!el){ui.alertBar(text);return}
   el.hidden=false;el.textContent=text;el.classList.toggle('problem',problem);
   if(problem)ui.sound.fx('wrong');
   notice=setTimeout(()=>el.hidden=true,4100);
 }
 function refresh(){
   const top=desk.scrollTop;
   ui.update();desk.scrollTop=top;
 }
 function transfer(i){
   const r=ui.getRun();
   if(!r)return;
   if(E.handoff(r)===i)return $('#next').click();
   if(!E.switchTo(r,i))return;
   ui.sound.fx('switch');ui.update();
 }
 function send(){
   const r=ui.getRun();if(!r)return;
   if(hasMore()){
     desk.scrollTop+=Math.max(66,desk.clientHeight-52);showAction();return;
   }
   if(r.id==='standby')return transfer(B.nodes[r.step].who);
   if(r.id==='end')return $('#readback').click();
   if(r.id==='record')return transfer(r.clips[0]===-1?1:2);
   const error=E.reason(r);
   if(error)return message(error,true);
   const i=r.focus;
   if(E.commit(r)){ui.sound.fx(r.focus===i?'page':'switch');ui.update()}
 }
 function recordTones(){
   const r=ui.getRun();
   if(r?.id==='tune'&&!E.clear(r.draft[0]))return message('还听不清，先沿着信号增强的方向移动调谐条。',true);
   const holder=r?.id==='tune'?'.pulseRead .morse':'.sampleLine .morse';
   const el=$(holder);if(!el)return;
   el.classList.remove('playing');void el.offsetWidth;el.classList.add('playing');
   if(!ui.sound.pulse([0,0,1]))message('正在用波形重播。点上方声音按钮可开启铃声。');
 }
 function change(act,n){
   const r=ui.getRun();if(!r)return;
   let d=r.draft.slice();
   switch(act){
     case 'play':return recordTones();
     case 'tone':
       if(!E.clear(d[0]))return message('信号还不清晰，移动滑块再试。',true);
       if(d.length>=4)return message('三声已录，点退一格可以修改。');
       d.push(n);ui.sound.pulse([n]);break;
     case 'undo':if(d.length>1)d.pop();break;
     case 'select':d=[n];break;
     case 'from':local.from=local.from===n?-1:n;break;
     case 'to':
       if(local.from<0){
         const j=d.indexOf(n);if(j===-1)return message('先点左边要接出的那一路。');
         local.from=j;d[j]=-1;
       }else{
         d=d.map(x=>x===n?-1:x);d[local.from]=n;local.from=-1;
       }break;
     case 'door':
       if(d[0]<95)return message('先拖动遮板，露出整张底片。');
       d[1]=n;break;
     case 'walk':{
       const j=d.indexOf(n);
       if(j!==-1)d=d.slice(0,j+1);
       else if(d.at(-1)===5)return message('已到三号门。点先前的地点可以退回。');
       else if(!E.cost(d.at(-1),n))return message('这两个地点不相邻，请沿图上的线走。');
       else d.push(n);
       break;
     }
     case 'record':
       if(r.clips[n]!==-1)return message('这一段已经录好。');
       return transfer(n+1);
     case 'queue':d=d.includes(n)?d.filter(k=>k!==n):[...d,n];break;
     case 'reset':d=E.initial(r.id);local.from=-1;break;
     case 'replay':return ui.start(E.rewind(r));
     case 'main':return ui.leave();
     default:return;
   }
   if(!E.update(r,d))return;
   if(act!=='tone')ui.sound.fx('click');
   refresh();
   if(act==='to'&&!E.reason(r))message('两条线都对上了，可以接通。');
   if(act==='walk'&&E.minutes(d)>3)message('已经超过三分钟了。点走过的地点退回。');
 }
 function sliding(el){
   const r=ui.getRun();if(!r)return;
   const n=Number(el.value);
   const draft=r.draft.slice();draft[0]=n;
   if(r.id==='film'&&n<95)draft.splice(1);
   if(!E.update(r,draft))return;
   if(r.id==='tune')$('.crt').innerHTML=D.scope(n);
   else{
     const holder=el.closest('.comparison,.enlarger');
     holder?.style.setProperty('--slide',n+'%');
     if($('.cause span'))$('.cause span').textContent=n<95?'':r.id==='news'?'现在缺的是后门的位置。':'还得让白师傅别往回走。';
   }
   if($('#deviceNote'))$('#deviceNote').hidden=true;
   el.setAttribute('aria-valuetext',r.id==='tune'?n+'，'+(E.clear(n)?'信号清晰':'有干扰'):n+'%');
 }
 function helper(){
   const r=ui.getRun(),h=D.help[r?.id];if(!h)return;
   const hint=local.hint||0;
   ui.dialog('操作提示','<p>'+h.slice(0,hint+1).join('</p><p>')+'</p><div class="row">'+
     (hint+1<h.length?'<button class="slim" id="solve">查看具体做法</button>':'')+'<button class="primary" id="backToTask">返回现场</button></div>');
   $('#backToTask').onclick=ui.closeModal;
   if($('#solve'))$('#solve').onclick=()=>{local.hint=hint+1;helper()};
 }
 E.install=controller=>{
   ui=controller;
   rail.innerHTML=B.roles.map((p,i)=>`<button data-role="${i}" style="--lead:${p.color}" title="${p.job} · ${['Q','W','E'][i]}">
    <img src="${p.image}.webp" alt=""><span><b>${p.year}</b><strong>${p.name}</strong></span><i></i>
   </button>`).join('');
   rail.onclick=e=>{const el=e.target.closest('[data-role]');if(el)transfer(+el.dataset.role)};
   desk.onclick=e=>{
     const el=e.target.closest('[data-action]');if(!el)return;
     change(el.dataset.action,Number(el.dataset.index));
   };
   desk.onscroll=showAction;
   new ResizeObserver(showAction).observe(desk);
   desk.onkeydown=e=>{
     if(!e.target.matches('input[type=range]')||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
     if(E.hotkey(e))return;
     if(e.key==='Enter'){e.preventDefault();e.stopPropagation();send()}
     else if(e.code==='KeyJ'){e.preventDefault();$('#journal').click()}
     else if(e.key==='Escape'){e.preventDefault();ui.leave()}
   };
   desk.oninput=e=>{if(e.target.matches('input[type=range]'))sliding(e.target)};
   desk.onchange=e=>{
     if(!e.target.matches('input[type=range]'))return;
     sliding(e.target);const clear=E.clear(Number(e.target.value));refresh();
     const el=desk.querySelector('input');el?.focus({preventScroll:true});
     if(clear&&ui.getRun().id==='tune')recordTones();
   };
   $('[data-save]').onclick=()=>ui.slots();$('[data-commit]').onclick=send;
   $('[data-journal]').onclick=()=>$('#journal').click();
   $('[data-guide]').onclick=()=>$('#chapter').click();
   $('[data-help]').onclick=helper;
   mission.onclick=()=>$('#chapter').click();
   $('#deviceNote').onclick=()=>$('#deviceNote').hidden=true;
 };
 E.menu=previous=>{
   const r=previous?.run;
   clearTimeout(notice);last='';
   document.body.classList.remove('onDesk','prologue','offDuty');
   $('#start span').innerHTML=!r?'开始试玩':['brief','cast'].includes(r.step)?'继续了解前情':r.id==='end'?'回顾结局':'继续救援<small>'+B.roles[r.focus].year+'　'+E.status(r).percent+'%</small>';
 };
 E.hotkey=e=>{
   const index=['KeyQ','KeyW','KeyE'].indexOf(e.code);
   if(index>=0&&!rail.hidden&&!document.body.classList.contains('unframed')){e.preventDefault();transfer(index);return true}
   if(workspace.hidden)return false;
   if(e.key==='Enter'&&!e.target.closest('button,input')){e.preventDefault();send();return true}
   if(e.code==='KeyH'&&!$('[data-help]').hidden){e.preventDefault();helper();return true}
   return false;
 };
 E.onRender=(r,v)=>{
   const prologue=['brief','cast'].includes(r.step),offDuty=['end','outro'].includes(r.step);
   const who=B.roles[r.role];
   const key=r.step+'-'+v.id+'-'+r.focus;
   const changed=last!==key;last=key;
   if(changed){local={from:-1};desk.scrollTop=0}
   document.body.classList.toggle('prologue',prologue);
   document.body.classList.toggle('onDesk',v.desk);
   document.body.classList.toggle('offDuty',offDuty);
   document.body.style.setProperty('--lead',who.color);
   document.body.dataset.era=who.year;
   rail.hidden=prologue||offDuty;
   workspace.hidden=!v.desk;
   mission.hidden=prologue||offDuty||v.desk;
   $('#deviceNote').hidden=true;
   mission.innerHTML=`<time>${who.year} · ${stamp(r)}</time><span>${v.goal}</span>`;
   rail.querySelectorAll('[data-role]').forEach((el,i)=>{
     const p=B.roles[i],next=i!==r.role&&E.available(r,i);
     el.setAttribute('aria-pressed',String(r.role===i));el.toggleAttribute('data-call',next);
     const answered=r.step==='record'&&i>0&&r.clips[i-1]!==-1;
     el.toggleAttribute('data-done',answered);el.querySelector('i').textContent=next?'接入':answered?'✓':'';
     el.setAttribute('aria-label',p.year+' 年 · '+p.name+' · '+p.job+(next?' · 待接入':''));
   });
   if(!v.desk)return;
   const header=prologue||offDuty||v.id==='standby'?'':`<header class="taskHead">
     <div><time>${who.year}　${stamp(r)}</time><span>${who.name}</span></div>
     <h2>${v.name}</h2><p>${v.goal}</p></header>`;
   desk.dataset.task=v.id;
   desk.innerHTML=header+D.content(r,local);
   commitTitle=v.id==='standby'?'回到'+stepName(B.nodes[r.step].who):v.id==='record'?'接通'+stepName(r.clips[0]<0?1:2):commitLabels[v.id]||'继续';
   $('[data-help]').hidden=!D.help[v.id];
   $('[data-journal]').hidden=prologue||offDuty;
   $('[data-guide]').hidden=prologue;
   $('[data-save]').hidden=prologue;
   if(changed){desk.scrollTop=0;desk.focus({preventScroll:true})}
   showAction();
 };
 E.contents=(r,{dialog,ask,start,contents})=>{
   const who=r&&B.roles[B.nodes[r.id==='standby'?r.step:r.id].who];
   const label=!r||['brief','cast'].includes(r.step)?B.mission:r.id==='end'?'已收线':
     who.year+' 年 · '+who.name+'　'+stamp(r)+'<br>'+B.nodes[r.id==='standby'?r.step:r.id].goal;
   const recent=r?.bag.length>2?B.records[r.bag.at(-1)]:null;
   dialog('前情与进度',`<div class="caseBook"><h3>${r?.id==='end'?'本次救援':'当前任务'}</h3><p>${label}</p>
    ${recent?`<h3>刚刚发生的事</h3><p>${recent.body}</p>`:''}
    <h3>月岭山线事故</h3>${B.intro.map(t=>`<p>${t}</p>`).join('')}
    <h3>红电话</h3><p>${B.rule}</p>
    ${B.roles.map(p=>`<p><b style="color:${p.color}">${p.year}　${p.name}</b>　${p.motive}</p>`).join('')}
    <p>点人物或按 Q、W、E 切换，点“接入”回到当前任务。阅读和试错不扣时间。按 J 查记录，按 H 查看设备提示。</p>
    <div class="row">${r?'<button class="slim" id="restart">重新开始</button>':''}
    <button class="primary" id="resume">${r?'继续':'从头开始'}</button></div></div>`);
   $('#resume').onclick=()=>{if(ui.getRun())ui.closeModal();else start(r)};
   if(r)$('#restart').onclick=()=>ask('重新开始？','会从两页前情开始。手动存档保留。','重新开始',()=>start(),contents);
 };
 E.chatTheme=`:host{--aqua:#8cf2dd;--ink:#f8f8ff}#pane,#open{background:#071325ed;border-color:#8baad466;border-radius:3px}#send,#new,#log .mine p{background:#95ecdf;color:#111927}#grip strong{font-size:14px}`;
})();
