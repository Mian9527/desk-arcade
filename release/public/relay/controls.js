'use strict';
(()=>{
 const E=RelayGame,B=E.book,D=RelayDevices;
 const $=s=>document.querySelector(s),rail=$('#rail'),workspace=$('#workspace'),desk=$('#desk'),mission=$('#mission');
 let ui,last='',lastRun,local={from:-1},notice,commitTitle='';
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
 const cues={
   speech:['对话','M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z M8 9h8 M8 12.5h5'],
   narration:['旁白','M3 5q4-2 9 1 5-3 9-1v14q-4-2-9 1-5-3-9-1Z M12 6v14'],
   thought:['心声','M8 16a4 4 0 0 1-3.5-7A5 5 0 0 1 13 5a5.5 5.5 0 1 1 4 10q-4 3-9 1Z M8 19h.5 M5 21h.3'],
   record:['现场记录','M8 3h8v4H8z M8 5H5v16h14V5h-3 M9 12h6 M9 16h4']
 };
 function cue(kind){
   const [label,path]=cues[kind];
   return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>${label}`;
 }
 E.lineText=row=>row.kind==='speech'?'“'+row.text+'”':row.text;
 E.renderLog=lines=>lines.map(row=>
   `<p class="logLine" data-kind="${row.kind}"><b>${cue(row.kind)}</b>${row.source?`<strong>${row.source}</strong>`:''}<br>${E.lineText(row).replaceAll('\n','<br>')}</p>`
 ).join('');
 const stamp=r=>{
   const t=B.nodes[r.step].minute;
   return [Math.floor(t/60),t%60].map(n=>String(n).padStart(2,'0')).join(':');
 };
 const commitLabels={brief:'认识三个人',cast:'接起求救电话',tune:'保存铃声',plan:'告诉徐允书',wire:'接通',news:'查看旧底片',film:'告诉白夏景',gate:'发给总机',route:'通知队伍',amend:'回到总机',mix:'播放口信'};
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
   const grid=desk.querySelector('.boardScroll');
   const left=grid?.scrollLeft,y=grid?.scrollTop;
   ui.update();desk.scrollTop=top;
   if(grid)desk.querySelector('.boardScroll')?.scrollTo(left,y);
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
   if(r.id==='finish')return ui.readEnding();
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
   if(act.startsWith('board-')&&B.tasks[r.id]){
     const edited=RelayBoard.act(B.tasks[r.id],d,local,act.slice(6),n);
     if(typeof edited==='string')return message(edited,true);
     const keyboard=desk.contains(document.activeElement)&&document.activeElement.matches(':focus-visible');
     if(!E.update(r,edited,B.tasks[r.id].kind==='code'?local.tries:undefined))return;
     ui.sound.fx('click');refresh();
     if(keyboard)desk.querySelector('[data-action="'+act+'"][data-index="'+n+'"]')?.focus({preventScroll:true});
     return;
   }
   switch(act){
     case 'inspect':{
       const v=E.view(r);
       if(v.plate)ui.dialog(v.name,`<img class="fullFrame" src="${v.plate.file}.webp" alt="${v.plate.alt}">`);
       return;
     }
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
     case 'volumes':return $('#chapter').click();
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
   const r=ui.getRun(),p=B.tasks[r?.id],h=p?[p.hint,RelayInquiry.solution(p)]:D.help[r?.id];if(!h)return;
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
   $('[data-history]').onclick=()=>$('#readback').click();
   $('[data-guide]').onclick=()=>$('#chapter').click();
   $('[data-help]').onclick=helper;
   mission.onclick=()=>$('#chapter').click();
   $('#deviceNote').onclick=()=>$('#deviceNote').hidden=true;
 };
 E.menu=previous=>{
   const r=previous?.run;
   clearTimeout(notice);last='';
   document.body.classList.remove('onDesk','prologue','offDuty');
   const title=!r?'接起电话':['brief','cast'].includes(r.step)?'继续前情':r.id==='finish'?'回顾结局':'继续故事';
   const progress=r&&E.progress(r);
   $('#start span').innerHTML=title+(r?`<small>${progress.task?'第 '+(E.status(r).part+1)+' 章':progress.rescue} · ${progress.overall}</small>`:'');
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
   const prologue=['brief','cast'].includes(r.step),offDuty=!!B.nodes[r.step].summary||['end','outro'].includes(r.step);
   const who=B.roles[r.role];
   const key=r.step+'-'+v.id+'-'+r.focus;
   const changed=last!==key||lastRun!==r;last=key;lastRun=r;
   if(changed){local={from:-1,tries:r.tries};desk.scrollTop=0}
   document.body.classList.toggle('prologue',prologue);
   document.body.classList.toggle('onDesk',v.desk);
   document.body.classList.toggle('offDuty',offDuty);
   document.body.style.setProperty('--lead',who.color);
   if(!v.desk){
     const row=v.lines[r.beat],speaker=B.callers.find(p=>p.name===row.name);
     $('#tools').dataset.kind=row.kind;
     $('#tools').style.setProperty('--speaker',speaker?.color||who.color);
     $('#lineKind').innerHTML=cue(row.kind);
   }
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
   const header=prologue||offDuty||v.id==='standby'?'':`<header class="taskHead frameTitle">${progressLine(r)}${D.plate(r)}
     <div><time>${who.year}　${stamp(r)}</time><span>${who.name}</span></div>
     <h2>${v.name}</h2><p>${v.goal}</p></header>`;
   desk.dataset.task=v.id;
   desk.innerHTML=header+D.content(r,local);
   commitTitle=B.tasks[v.id]?(E.reason(r)?'核对':'收下线索'):v.id==='finish'?'重读结局':v.id==='end'?'接起电话':offDuty?'下一章':
     v.id==='standby'?'回到'+stepName(B.nodes[r.step].who):v.id==='record'?'接通'+stepName(r.clips[0]<0?1:2):commitLabels[v.id]||'继续';
   $('[data-help]').hidden=!D.help[v.id]&&!B.tasks[v.id];
   $('[data-journal]').hidden=prologue;
   $('[data-history]').hidden=v.id!=='finish';
   $('[data-guide]').hidden=prologue||!!B.nodes[r.step].summary;
   $('[data-save]').hidden=prologue;
   if(changed){desk.scrollTop=0;desk.focus({preventScroll:true})}
   showAction();
 };
 function openAlbum(r,back){
   const frames=E.album(r);
   const parts=[...new Set(frames.map(f=>f.part))];
   function grid(part,top=0){
     const options=parts.map(n=>`<option value="${n}" ${n===part?'selected':''}>${n<0?'开场 · 月岭山线事故':B.chapters[n]}</option>`).join('');
     const pictures=frames.map((f,i)=>f.part!==part?'':`<button data-photo="${i}">
       <img loading="lazy" decoding="async" src="${f.file}.webp" alt=""><span>${f.name}</span></button>`).join('');
     ui.dialog('回线相册',`<select aria-label="相册章节" id="albumPart">${options}</select>
       <div class="contactSheet">${pictures}</div>`,back);
     $('#sheet').scrollTop=top;
     $('#albumPart').onchange=e=>grid(Number(e.target.value));
     $('.contactSheet').onclick=e=>{
       const el=e.target.closest('[data-photo]');
       if(el)show(Number(el.dataset.photo),$('#sheet').scrollTop);
     };
   }
   function show(i,top){
     const f=frames[i];
     ui.dialog(f.name,`<img class="fullFrame" src="${f.file}.webp" alt="${f.alt}">
       <div class="row albumBar"><button class="slim" id="prevPhoto" ${!i?'disabled':''}>上一张</button><span>${i+1} / ${frames.length}</span>
       <button class="slim" id="nextPhoto" ${i+1===frames.length?'disabled':''}>下一张</button></div>`,()=>grid(f.part,top));
     const move=j=>show(j,frames[j].part===f.part?top:0);
     $('#prevPhoto').onclick=()=>move(i-1);
     $('#nextPhoto').onclick=()=>move(i+1);
   }
   grid(parts.at(-1));
 }
 function progressLine(r){
   const {overall,rescue,task}=E.progress(r);
   return `<small class="storyProgress">${[overall,rescue,task].filter(Boolean).map(t=>'<span>'+t+'</span>').join('')}</small>`;
 }
 // Only offer chapters represented in the current save. Keep the filter and
 // reading position while drilling into a result, never across a new run.
 E.archive=(title,entries,open)=>{
   const notes=title==='手记',part=j=>B.nodes[j.id]?.part??-1;
   const parts=[...new Set(entries.map(part))].sort((a,b)=>a-b);
   const options=parts.map(n=>`<option value="${n}">${n<0?'开场救援':B.chapters[n]}</option>`).join('');
   let selected='',query='',reverse=false;
   function list(top=0){
     ui.dialog(title+' · '+entries.length,`<div class="archiveTools">
       <select aria-label="筛选章节" id="archivePart"><option value="">全部章节</option>${options}</select>
       <button id="archiveOrder" class="slim"></button>
       <input id="archiveQuery" type="search" aria-label="搜索${title}" placeholder="搜索标题、人物或正文" autocomplete="off">
       <small role="status" id="archiveCount"></small></div><div class="files archiveRows"></div>`);
     const picker=$('#archivePart'),search=$('#archiveQuery'),order=$('#archiveOrder'),rows=$('.archiveRows');
     picker.value=selected;search.value=query;
     function filter(){
       const term=query.trim().toLowerCase();
       const results=entries.filter(j=>(selected===''||part(j)===Number(selected))&&
         (!term||[j.name,j.body,j.type,j.text,j.choice,B.scenes[j.art],B.nodes[j.id]?.summary?'章末小结':''].join(' ').toLowerCase().includes(term)));
       if(reverse)results.reverse();
       order.textContent=reverse?'最早在前':'最近在前';
       $('#archiveCount').textContent=results.length?'共 '+results.length+' 条':'没有匹配的内容';
       rows.innerHTML=results.map((j,i)=>{
         const n=part(j),label=n<0?'开场':'第'+(n+1)+'章';
         return notes?`<button data-file="${j.id}"><small>${j.type}</small><span>${j.name}</span></button>`:
           `<button data-log="${i}"><small>${label}</small><span>${j.name}</span><small>${B.nodes[j.id]?.summary?'章末小结':B.scenes[j.art]}</small></button>`;
       }).join('');
       rows.querySelectorAll('button').forEach((button,i)=>button.onclick=()=>{
         const savedTop=$('#sheet').scrollTop;
         open(results,i,()=>list(savedTop));
       });
       $('#sheet').scrollTop=0;
     }
     picker.onchange=()=>{selected=picker.value;filter()};
     search.oninput=()=>{query=search.value;filter()};
     order.onclick=()=>{reverse=!reverse;filter()};
     filter();$('#sheet').scrollTop=top;
   }
   list();
 };
 E.readingHelp=`<p class="footnote">点画面继续阅读，点选项作答。随手记与街机厅共用，仅保存在当前浏览器。</p>
   <details><summary>键盘快捷键</summary><p>空格继续，数字键选择，V 隐藏对话，B 打开随手记，Esc 返回。</p></details>`;
 E.contents=(r,{dialog,ask,start,contents})=>{
   const who=r&&B.roles[B.nodes[r.id==='standby'?r.step:r.id].who];
   const label=!r||['brief','cast'].includes(r.step)?B.mission:r.id==='finish'?B.finale(r).title:
     who.year+' 年 · '+who.name+'　'+stamp(r)+'<br>'+B.nodes[r.id==='standby'?r.step:r.id].goal;
   const recent=r?.bag.length>2?B.records[r.bag.at(-1)]:null;
   const current=r?E.status(r).part:0;
   dialog('章节目录',`<div class="caseBook"><h3>${r?.id==='finish'?'结局':'当前任务'}</h3><p>${label}</p>
    ${r?progressLine(r):''}
    <div class="volumeList">${B.titles.map((t,i)=>`<button data-volume="${i}" ${i===current?'aria-current="step"':''} ${i>current?'disabled':''}><i>${String(i+1).padStart(2,'0')}</i>${t}</button>`).join('')}</div>
    <div class="row">${r?'<button class="slim" id="restart">重新开始</button><button class="slim" id="album">回线相册</button>':''}
    <button class="primary" id="resume">${r?'继续':'从头开始'}</button></div>
    ${recent?`<h3>刚刚发生的事</h3><p>${recent.body}</p>`:''}
    <h3>月岭山线事故</h3>${B.intro.map(t=>`<p>${t}</p>`).join('')}
    <h3>红电话</h3><p>${B.rule}</p>
    ${B.roles.map(p=>`<p><b style="color:${p.color}">${p.year}　${p.name}</b>　${p.motive}</p>`).join('')}
    <p>点头像切换人物，点「接入」回到当前任务。点「手记」查线索，点「提示」查看操作方法。阅读和试错不扣时间。</p>
    <details><summary>键盘快捷键</summary><p>Q、W、E 切换人物，J 查手记，H 查看提示，B 打开随手记，Esc 返回。</p></details>
    </div>`);
   document.querySelectorAll('[data-volume]:enabled').forEach(button=>button.onclick=()=>{
     const i=Number(button.dataset.volume);
     if(!r)return start();
     const step=B.chapterStart(i);
     if(r.step===step&&r.id===step&&!r.beat)return $('#resume').click();
     const copy=E.rewind(r,step);
     if(!copy)return;
     ask('从本章开头重读？',B.chapters[i]+'。自动进度将退回本章开头，手动存档保留。','重读',()=>start(copy),contents);
   });
   if($('#album'))$('#album').onclick=()=>openAlbum(r,contents);
   $('#resume').onclick=()=>{if(ui.getRun())ui.closeModal();else start(r)};
   if(r)$('#restart').onclick=()=>ask('重新开始？','会从两页前情开始。手动存档保留。','重新开始',()=>start(),contents);
 };
 E.chatTheme=`:host{--aqua:#8cf2dd;--ink:#f8f8ff}#pane,#open{background:#071325ed;border-color:#8baad466;border-radius:3px}#send,#new,#log .mine p{background:#95ecdf;color:#111927}#grip strong{font-size:14px}`;
})();
