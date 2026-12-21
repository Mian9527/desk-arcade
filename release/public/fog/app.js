'use strict';
(()=>{
 const $=s=>document.querySelector(s);
 const E=window.RelayGame||window.FogGame,B=E.book,sound=window.FogSound;
 const question=id=>B.tasks[id]||B.reels?.[id];
 const title=document.title,slug=E.slug||'fog',saveType=E.saveType||'fog-letters';
 const favicon=$('link[rel=icon]').getAttribute('href');
 const paths={
   phone:'M5 3h4l2 5-3 2a12 12 0 006 6l2-3 5 2v4q0 2-3 2A17 17 0 013 6q0-3 2-3z',
   eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
   back:'m11 5-7 7 7 7 M4 12h16',next:'M4 12h16m-7-7 7 7-7 7',book:'M3 5q4-2 9 1 5-3 9-1v15q-4-2-9 0-5-2-9 0zM12 6v14',
   letter:'M3 5h18v14H3zM3 6l9 7 9-7M3 18l6-7m6 0 6 7',
   save:'M4 3h13l4 4v14H4zM8 3v6h8V3M8 21v-7h9v7',
   note:'M13 5H4v16h16v-9M17 3l4 4-10 10-5 1 1-5zM15 5l4 4',
   history:'M3 5v6h6M3 11a9 9 0 1 1 2 7M12 7v6l4 2',
   folder:'M3 6h6l2 2h10v12H3zM3 11h18',hint:'M9 21h6m-6-4c0-3-4-4-4-8a7 7 0 1 1 14 0c0 4-4 5-4 8h-6zM12 17v-5m-2-2 2 2 2-2',
   mute:'M4 9v6h4l5 4V5L8 9zM16 10l5 5m0-5-5 5',
   volume:'M3 9v6h4l5 4V5L7 9zM16 8q4 4 0 8m3-11q7 7 0 14',
   gear:'M9 5 10 2h4l1 3 2 1 3-.5 2 3-2 2v3l2 2-2 3-3-.5-2 1-1 3h-4l-1-3-2-1-3 .5-2-3 2-2v-3l-2-2 2-3 3 .5zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
   close:'M5 5l14 14M5 19 19 5',pin:'M12 22s8-8 8-13a8 8 0 0 0-16 0c0 5 8 13 8 13zM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
   lock:'M5 10h14v10H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v2',
   clip:'M17 8 9 16a2 2 0 0 1-3-3l9-9a4 4 0 0 1 6 6L11 20a6 6 0 0 1-9-8l8-8',
   check:'M4 13l5 5L20 6'
 };
 const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
 document.querySelectorAll('[data-icon]').forEach(x=>x.innerHTML=icon(x.dataset.icon));
 const home=$('#home'),play=$('#play'),page=$('#page'),scroll=$('#scroll'),modal=$('#modal'),sheet=$('#sheet'),next=$('#next'),pad=$('#pad'),note=$('#pad textarea');
 const key=E.saveKey||'fog-harbor-v1-',fallback=new Map();
 function raw(name){if(fallback.has(name))return fallback.get(name);try{return localStorage.getItem(name)}catch{return null}}
 function store(name,data){
   try{localStorage.setItem(name,data);fallback.delete(name);return true}
   catch{fallback.set(name,data);return false}
 }
 function parsed(k){
   try{return JSON.parse(raw(key+k))}catch{return null}
 }
 const config=parsed('style')||{};
 let theme=['paper','night'].includes(config.theme)?config.theme:'paper';
 let font=['song','sans'].includes(config.font)?config.font:(slug==='relay'?'sans':'song');
 let size=['small','normal','big','huge'].includes(config.size)?config.size:'normal';
 let air=config.air==='wide'?'wide':'normal',motion=config.motion!==false;
 let speed=['slow','standard','fast','instant'].includes(config.speed)?config.speed:'standard';
 let audio=false,run=null,playing=false,ws=null,away=false,again,ticking=0,notice,activeScene='',lastSeen='',version=0,returnFn,unwritable=false,conflict=false;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const prose=text=>text.split('\n\n').map(t=>'<p>'+t.replaceAll('\n','<br>')+'</p>').join('');
 const minute=t=>Math.max(1,Math.ceil(t/60000));
 function alertBar(msg){
   clearTimeout(notice);
   const el=$('#toast');el.textContent=msg;el.hidden=false;
   notice=setTimeout(()=>el.hidden=true,3200);
 }
 function style(){
   document.body.classList.toggle('dark',theme==='night');
   document.body.classList.toggle('still',!motion);
   document.body.classList.toggle('sans',font==='sans');
   document.documentElement.style.setProperty('--a',{small:.9,normal:1,big:1.16,huge:1.32}[size]);
   document.documentElement.style.setProperty('--lh',air==='wide'?2.25:1.96);
   store(key+'style',JSON.stringify({theme,font,size,air,motion,speed}));
   rain();syncButton();
 }
 const inStory=()=>playing&&run?.id!==(E.finalId||'end')&&!document.hidden&&pad.hidden&&!away;
 function clock(){
   const time=Date.now();
   if(run&&ticking>0)run.elapsed+=Math.max(0,Math.min(120000,time-ticking));
   ticking=inStory()&&!modal.open?time:0;
 }
 const createFile=r=>({type:saveType,date:Date.now(),game:E.save(r)});
 function decode(o){
   if(o?.type!==saveType||!Number.isSafeInteger(o.date)||o.date<=0||o.date>8640000000000000)return null;
   const data=E.restore(o.game);
   return data?{run:data,date:o.date}:null;
 }
 const getSlot=n=>decode(parsed(n));
 function writeSlot(n){
   if(!run)return false;
   clock();
   const ok=store(key+n,JSON.stringify(createFile(run)));
   if(!ok&&!unwritable){unwritable=true;alertBar('浏览器不能保存，请在离开前导出进度。')}
   return ok;
 }
 function autosave(){if(playing&&run&&!conflict)writeSlot(0)}
 function saveConflict(){
   if(!playing){drawStart();return}
   conflict=true;
   alertBar('另一个标签页在存档。当前进度已保留在本页，可手动另存。');
 }
 window.addEventListener('storage',e=>{if(e.key===key+0)saveConflict()});
 function drawStart(){
   E.menu(getSlot(0));
 }
 function setView(on){
   E.stopTape?.();
   playing=on;
   document.body.classList.toggle('reading',on);
   home.hidden=on;play.hidden=!on;
   $('#menu').hidden=!on;$('#hall').hidden=on;
   clearTimers();autoplay(false);hideUI(false);
   if(on)render();
   else{document.body.classList.remove('novel','paperView');drawStart();scene('cover')}
   clock();presence();rain();
 }
 function start(current){
   closeModal();conflict=false;
   run=current||E.begin();setView(true);autosave();
 }
 function leave(){
   autosave();closeModal();setView(false);run=null;
 }
 function go(dest){
   if(!playing||modal.open||!pad.hidden||!run)return;
   E.stopTape?.();
   const puzzle=!!question(run.id);
   const error=E.check(run)||E.errorFor?.(run,dest);
   if(error){
     if(E.rememberAttempt?.(run)){showQuestion();autosave()}
     if(puzzle)warn(error);else alertBar(error);
     sound.fx('wrong');return;
   }
   const former=run.role;
   if(!E.advance(run,dest))return;
   sound.fx(former!==run.role?'switch':puzzle?'open':'page');
   render();autosave();presence();
 }
 function showQuestion(){
   E.stopTape?.();
   const q=question(run.id);
   $('#puzzle').innerHTML=FogPuzzles.render(q,run.draft,run);
   syncButton();
 }
 function warn(text){
   const msg=$('.warning');
   msg.textContent=text;msg.hidden=false;
   if(msg.getBoundingClientRect().bottom>scroll.getBoundingClientRect().bottom)scroll.scrollTop=scroll.scrollHeight;
   syncButton();
 }

 const stage=$('#stage'),cast=$('#cast'),answers=$('#answers'),speaker=$('#speaker'),marks=$('#marks');
 let auto=false,typeLoop=0,autoTimer=0,full='',typing=false,current=null,complete=false;
 const isNovel=()=>document.body.classList.contains('novel')&&playing;
 const atLast=()=>current&&run.beat+1>=current.lines.length;
 function available(){
   if(!isNovel()||complete&&atLast())return run.bag;
   return run.bag.filter(k=>!current.get.includes(k)||run.journal.some(j=>j.get?.includes(k)));
 }
 function clearTimers(){
   cancelAnimationFrame(typeLoop);clearTimeout(autoTimer);typing=false;
 }
 function autoplay(value){
   auto=!!value;
   $('#auto').setAttribute('aria-pressed',String(auto));
   $('#auto').textContent=auto?'停止':'自动';
   clearTimeout(autoTimer);
   if(auto&&complete)schedule();
 }
 function schedule(){
   clearTimeout(autoTimer);
   if(!auto||!isNovel()||!complete||!pad.hidden||modal.open||away||document.hidden)return;
   if(atLast()&&(current.options.length!==1||current.stop||current.options[0][1]!=='继续')){
     autoplay(false);return;
   }
   autoTimer=setTimeout(()=>{
     if(!playing||!auto||!pad.hidden||modal.open||away||document.hidden)return;
     if(document.activeElement?.closest('#arcade-chat,textarea,input'))return autoplay(false);
     turn();
   },Math.max(1300,full.length*63+480));
 }
 function hideUI(on){
   document.body.classList.toggle('unframed',!!on);
   if(on)autoplay(false);
   if(!on&&playing)scroll.focus({preventScroll:true});
 }
 function paintCast(stageInfo){
   const nextSet=new Set(stageInfo.people.map(c=>c.src));
   for(const el of [...cast.children])if(!nextSet.has(el.dataset.src))el.remove();
   cast.dataset.count=stageInfo.people.length;
   for(const person of stageInfo.people){
     let el=cast.querySelector('[data-src="'+person.src+'"]');
     if(!el){
       el=new Image();el.alt='';el.draggable=false;
       el.dataset.src=person.src;el.src=person.src+'.webp';cast.append(el);
     }
     el.className=person.side+(person.dim?' dim':'')+(person.remote?' memory':'')+(person.flip?' flip':'');
   }
 }
 function finishLine(){
   if(!isNovel()||complete)return;
   clearTimers();complete=true;
   const el=$('#words');el.textContent=full;
   page.classList.add('done');
   $('#journal b').textContent=available().length||'';
   if(atLast()){
     if(current.options.length!==1&&run.id!=='end'){
       next.hidden=true;answers.hidden=false;
     }
     marks.hidden=!current.get.length;
   }
   syncButton();schedule();
 }
 function showLine(v,instant=false){
   const row=v.lines[run.beat];
   full=E.lineText?.(row)??row.text;
   $('#speaker strong').textContent=row.name||(v.narrator??'沈砚');
   speaker.classList.toggle('narrated',!row.name);
   $('#speaker span').textContent=v.channel||'';
   answers.hidden=marks.hidden=true;
   page.className='script';
   page.innerHTML='<div id="words" class="prose"></div>';
   scroll.scrollTop=0;
   const el=$('#words');
   const delay={instant:0,fast:14,standard:32,slow:62}[speed];
   if(instant||!delay||reduce.matches){finishLine();return}
   const begin=performance.now();
   let count=0;typing=true;
   const draw=now=>{
     const until=Math.max(1,Math.floor((now-begin)/delay)+1);
     if(until>=full.length){finishLine();return}
     if(until!==count){el.textContent=full.slice(0,until);count=until}
     typeLoop=requestAnimationFrame(draw);
   };
   draw(begin);
 }
 function render(instant=false){
   clearTimers();complete=false;
   const v=current=E.view(run),s=E.status(run);
   const novel=v.lines.length>run.beat;
   const staging=E.direction.setting(run,v);
   document.body.classList.toggle('novel',novel);
   document.body.classList.toggle('paperView',!novel);
   stage.hidden=speaker.hidden=$('#auto').hidden=$('#clear').hidden=!novel;
   $('#chapter span').textContent=v.chapter||'第一章 · '+B.chapters[0];
   const progress=s.progress??s.percent;
   $('.meter b').style.width=progress+'%';
   $('.meter').setAttribute('aria-valuenow',progress);
   $('#location').innerHTML=icon('pin')+(staging.place||B.scenes[v.art]);
   $('#readback').disabled=!run.journal.length&&!run.beat;
   $('#hint').hidden=!v.q;
   next.hidden=!novel&&v.options.length!==1;
   next.dataset.to=v.options[0]?.[0]||'';
   next.dataset.label=novel&&!atLast()?'继续':run.id==='end'?'读完':v.options[0]?.[1]||'继续';
   const rewards=v.get.map(k=>`<button data-file="${k}">${icon('clip')}${E.records[k].name}</button>`).join('');
   const choices=v.options.length>1?v.options.map(([to,label],i)=>`<button data-go="${to}"><span>0${i+1}</span>${label}${icon('next')}</button>`).join(''):'';
   scene(staging.art);
   $('#journal b').textContent=available().length||'';
   if(novel){
     paintCast(staging);
     marks.innerHTML=rewards;
     answers.innerHTML=choices;
     answers.scrollTop=0;
     showLine(v,instant);
   }else{
     autoplay(false);cast.replaceChildren();answers.replaceChildren();
     const end=v.id==='end'?(v.finish||E.settlement?.(run)||''):'';
     page.className=v.style||'';
     page.innerHTML=`<h2 class="heading">${v.name}</h2><div class="prose">${run.id==='end'?'':prose(v.text)}</div>${rewards?'<div class="rewards">'+rewards+'</div>':''}${v.q?'<div id="puzzle" class="puzzle"></div>':''}${choices?'<div class="actions">'+choices+'</div>':''}${end}`;
     if(v.q)showQuestion();
     scroll.scrollTop=0;
     void page.offsetWidth;page.classList.add('entering');
   }
   scroll.focus({preventScroll:true});
   syncButton();
   E.onRender?.(run,v);
 }
 function turn(){
   if(!playing||modal.open||!pad.hidden)return;
   if(document.body.classList.contains('unframed'))return hideUI(false);
   if(typing)return finishLine();
   if(next.hidden)return;
   syncButton();
   if(next.dataset.down){
     scroll.scrollTop+=Math.max(64,scroll.clientHeight-50);syncButton();schedule();
   }else if(isNovel()&&(!atLast()||run.id==='end')){
     run.beat++;render();autosave();
   }else go(next.dataset.to);
 }
 function takeStep(){
   if(auto)autoplay(false);
   turn();
 }
 stage.addEventListener('click',e=>{
   if(!playing)return;
   if(document.body.classList.contains('unframed'))return hideUI(false);
   const b=e.target.closest('[data-go]');
   if(b&&complete&&atLast())return go(b.dataset.go);
   if(!e.target.closest('#answers'))takeStep();
 });
 marks.onclick=e=>{const b=e.target.closest('[data-file]');if(b)record(b.dataset.file)};
 $('#auto').onclick=()=>{autoplay(!auto);scroll.focus({preventScroll:true})};
 $('#clear').onclick=()=>hideUI(true);
 scroll.addEventListener('click',e=>{
   if(isNovel()&&!e.target.closest('button')&&!String(window.getSelection()))takeStep();
 });
 function syncButton(){
   if(!playing||next.hidden)return;
   const lower=!typing&&scroll.scrollHeight-scroll.clientHeight-scroll.scrollTop>12;
   const text=lower?'下翻':next.dataset.label;
   const which=(lower?'down':'next')+next.dataset.label;
   if(next.dataset.which!==which){
     next.dataset.which=which;next.dataset.down=lower?'yes':'';
     next.innerHTML='<span class="stepLabel"><span></span></span><i class="'+(lower?'down':'')+'">'+icon('next')+'</i>';
     next.firstElementChild.dataset.measure=next.dataset.label;
     next.firstElementChild.firstElementChild.textContent=text;
   }
 }
 scroll.onscroll=syncButton;
 new ResizeObserver(syncButton).observe(scroll);
 new ResizeObserver(syncButton).observe(page);
 next.onclick=takeStep;
 $('#menu').onclick=leave;
 $('#start').onclick=()=>start(getSlot(0)?.run);
 page.onclick=e=>{
   const b=e.target.closest('button');
   if(!b||!playing)return;
   const d=b.dataset,q=question(run.id);
   if(d.go)return go(d.go);
   if(d.file)return record(d.file);
   if(d.do==='slots')return slots();
   if(d.do==='home')return leave();
   if(!q)return;
   let ok=true;
   if(d.do==='reset'){run.draft=E.initial(q);if(run.tries)run.tries=[]}
   else if(d.dial!==undefined)ok=E.pick(run,+d.dial,(run.draft[d.dial]+10+Number(d.dir))%10);
   else if(d.row!==undefined)ok=E.pick(run,+d.row,+d.pick);
   else if(d.pick!==undefined)ok=E.pick(run,+d.pick);
   else return;
   if(!ok){warn(q.board==='route'?B.P.routeError(q,[...run.draft,+d.pick]):'已选满。再点一次选中的条目即可取消。');return}
   sound.fx('click');
   const index=Array.from($('#puzzle').querySelectorAll('button')).indexOf(b);
   const top=scroll.scrollTop;
   showQuestion();scroll.scrollTop=top;
   if(!e.detail)$('#puzzle').querySelectorAll('button')[index]?.focus({preventScroll:true});
   syncButton();autosave();
 };

 function dialog(title,html,back){
   E.stopTape?.();
   autoplay(false);if(typing)finishLine();hideUI(false);
   $('#modalHead').textContent=title;
   returnFn=back;$('#up').hidden=!back;
   sheet.innerHTML=html;sheet.scrollTop=0;
   if(!modal.open)modal.showModal();
   $('#close').focus({preventScroll:true});clock();
 }
 function closeModal(){
   E.stopTape?.();
   if(modal.open)modal.close();
   returnFn=null;clock();
 }
 $('#close').onclick=closeModal;$('#up').onclick=()=>returnFn?.();
 modal.oncancel=e=>{e.preventDefault();if(returnFn)returnFn();else closeModal()};
 modal.addEventListener('click',e=>{
   if(e.target!==modal)return;
   const r=modal.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal();
 });
 function ask(title,text,action,yes,back){
   dialog(title,`<p>${text}</p><div class="row"><button class="slim" id="no">取消</button><button class="primary" id="yes">${action}</button></div>`,back);
   $('#no').onclick=()=>back?back():closeModal();$('#yes').onclick=yes;
 }
 function settings(){
   const group=(title,name,current,opts)=>`<div class="row"><label>${title}</label>${opts.map(([k,label])=>`<button data-pref="${name}" data-value="${k}" aria-pressed="${k===current}">${label}</button>`).join('')}</div>`;
   dialog('阅读设置',`<div class="settings">
     ${group('字速','speed',speed,[['slow','慢'],['standard','中'],['fast','快'],['instant','即显']])}
     ${group('字体','font',font,[['song','宋体'],['sans','黑体']])}
     ${group('字号','size',size,[['small','小'],['normal','中'],['big','大'],['huge','特大']])}
     ${group('行距','air',air,[['normal','标准'],['wide','宽松']])}
     ${group('纸张','theme',theme,[['paper','暖白'],['night','夜读']])}
     ${group(E.weather||'雨景','motion',motion?'on':'off',[['on','动态'],['off','静止']])}
     <div class="prose sample">${E.sample||'雾气落在纸上，字迹一点点深了。'}</div></div>
     ${E.readingHelp||'<p class="footnote">点击画面或按空格继续，数字键选择，V 隐藏对话。B 打开随手记，Esc 返回。</p>'}`);
   sheet.querySelectorAll('[data-pref]').forEach(btn=>btn.onclick=()=>{
     const {pref,value}=btn.dataset;
     if(pref==='speed')speed=value;
     if(pref==='font')font=value;
     if(pref==='size')size=value;
     if(pref==='air')air=value;
     if(pref==='theme')theme=value;
     if(pref==='motion')motion=value==='on';
     style();settings();
   });
 }
 $('#prefs').onclick=settings;
 function contents(){
   const saved=run||getSlot(0)?.run;
   E.contents(saved,{dialog,ask,playing,start,closeModal,contents});
 }
 $('#contents').onclick=$('#chapter').onclick=contents;
 function record(k,back){
   if(!run||!available().includes(k))return;
   const f=E.records[k];
   const picture=E.illustration?.(run,f.plate||k);
   dialog(f.name,`${picture?`<img class="logFrame" src="${picture.file}.webp" alt="${picture.alt}">`:E.plate?.(run,f.plate||k)||''}<div class="prose filetext">${prose(f.body)}</div>`,back);
 }
 // Only offer chapters represented in the current save. Keep the filter and
 // reading position while drilling into a result, never across a new run.
 function archive(title,entries,open){
   const notes=title==='手记',part=j=>B.nodes?(B.nodes[j.id]?.part??-1):((notes?j:B.pages[j.id]).chapter-1);
   const summary=j=>B.nodes?B.nodes[j.id]?.summary:B.pages[j.id]?.style==='report';
   const parts=[...new Set(entries.map(part))].sort((a,b)=>a-b);
   const options=parts.map(n=>`<option value="${n}">${n<0?'开场救援':B.chapters[n]}</option>`).join('');
   let selected='',query='',reverse=false;
   function list(top=0){
     dialog(title+' · '+entries.length,`<div class="archiveTools">
       <select aria-label="筛选章节" id="archivePart"><option value="">全部章节</option>${options}</select>
       <button id="archiveOrder" class="slim"></button>
       <input id="archiveQuery" type="search" aria-label="搜索${title}" placeholder="搜索标题、人物或正文" autocomplete="off">
       <small role="status" id="archiveCount"></small></div><div class="files archiveRows"></div>`);
     const picker=$('#archivePart'),search=$('#archiveQuery'),order=$('#archiveOrder'),rows=$('.archiveRows');
     picker.value=selected;search.value=query;
     function filter(){
       const term=query.trim().toLowerCase();
       const results=entries.filter(j=>(selected===''||part(j)===Number(selected))&&
         (!term||[j.name,j.body,j.type,j.text,B.pages?.[j.id]?.place,j.lines?.map(l=>l.source).join(" "),j.choice,B.scenes[j.art],summary(j)?'章末小结':''].join(' ').toLowerCase().includes(term)));
       if(reverse)results.reverse();
       order.textContent=reverse?'最早在前':'最近在前';
       $('#archiveCount').textContent=results.length?'共 '+results.length+' 条':'没有匹配的内容';
       rows.innerHTML=results.map((j,i)=>{
         const n=part(j),label=n<0?'开场':'第'+(n+1)+'章';
         return notes?`<button data-file="${j.id}"><small>${j.type}</small><span>${j.name}</span></button>`:
           `<button data-log="${i}"><small>${label}</small><span>${j.name}</span><small>${summary(j)?'章末小结':B.scenes[j.art]}</small></button>`;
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
 }
 function files(){
   const keys=available().slice().reverse();
   archive('手记',keys.map(key=>({id:key,...B.records[key]})),(rows,i,back)=>record(rows[i].id,back));
 }
 function history(ending=false){
   const logs=run.journal.slice().reverse();
   if(isNovel()&&run.beat+Number(complete)>0){
     const lines=current.lines.slice(0,run.beat+Number(complete));
     logs.unshift({...current,name:'本段 · '+current.name,lines,text:NovelLines.transcript(lines),choice:''});
   }
   const entry=(rows,i,back)=>{
     const j=rows[i];
     const picture=E.illustration?.(run,j.id);
     const content=j.lines&&E.renderLog?E.renderLog(j.lines):prose(j.text);
     dialog(j.name,`${picture?`<img class="logFrame" src="${picture.file}.webp" alt="${picture.alt}">`:E.plate?.(run,j.id)||''}<div class="prose filetext">${content}</div>${j.choice?'<p class="footnote">当时选择　'+j.choice+'</p>':''}
      ${ending?'<div class="row"><button class="slim" id="allLogs">全部回看</button><button class="primary" id="toEnding">返回结算</button></div>':
       `<div class="row"><button class="slim" id="before" ${i===rows.length-1?'disabled':''}>上一页</button><button class="slim" id="later" ${!i?'disabled':''}>下一页</button></div>`}`,back);
     if(ending){$('#allLogs').onclick=()=>history();$('#toEnding').onclick=closeModal;return}
     $('#before').onclick=()=>entry(rows,i+1,back);$('#later').onclick=()=>entry(rows,i-1,back);
   };
   if(ending)return entry(logs,0,closeModal);
   archive('回看',logs,entry);
 }
 $('#journal').onclick=files;$('#readback').onclick=()=>history();
 function hints(){
   const q=question(run.id);if(!q)return;
   const n=run.help[run.id]||0;
   dialog('提示',`<h3>${q.title}</h3>${n?`<ol class="hints">${q.hints.slice(0,n).map(t=>'<li>'+t+'</li>').join('')}</ol>`:'<p>提示会逐条展开，最后一条会给出解法。</p>'}
    <div class="row"><button class="slim" id="again">回去试试</button>${n<q.hints.length?`<button class="primary" id="more">${n===q.hints.length-1?'查看解法':n?'下一条提示':'第一条提示'}</button>`:''}</div>`);
   $('#again').onclick=closeModal;
   if($('#more'))$('#more').onclick=()=>{E.hint(run);autosave();hints()};
 }
 $('#hint').onclick=hints;
 function dateTag(t){
   const d=new Date(t),pad=x=>String(x).padStart(2,'0');
   return pad(d.getMonth()+1)+'/'+pad(d.getDate())+'　'+pad(d.getHours())+':'+pad(d.getMinutes());
 }
 function slots(msg=''){
   autosave();
   const saved=[0,1,2,3].map(getSlot);
   const hasCurrent=!!(run||saved[0]);
   dialog('存档管理',`<div class="slots">${saved.map((o,i)=>`<div class="slot"><div><h4>${i?'存档 '+i:'自动存档'}${o?'　'+E.status(o.run).percent+'%':''}</h4>
     <small>${o?dateTag(o.date)+'　'+minute(o.run.elapsed)+' 分钟':'空'}</small></div>
     ${o?`<button data-load="${i}" class="primary">读取</button>`:''}
     ${i&&hasCurrent?`<button data-write="${i}">${o?'覆盖':'保存'}</button>`:''}
    </div>`).join('')}</div>
    <div class="row"><button id="export" class="slim" ${hasCurrent?'':'disabled'}>导出进度</button><button id="import" class="slim">导入进度</button></div>
    <p class="footnote">${msg||(conflict?'其他页面正在存档。当前页面暂停自动保存，可另存或导出。':unwritable?'当前浏览器不能写入本地存档，离开前请导出。':'进度只保存在当前浏览器。换设备时导出文件，在另一台设备上导入。')}</p>`);
   sheet.querySelectorAll('[data-load]').forEach(b=>b.onclick=()=>{
     const i=Number(b.dataset.load),load=()=>start(saved[i].run);
     if(i&&saved[0]||conflict)ask('读取存档','当前的自动进度会被替换，手动存档不变。','读取',load,slots);
     else load();
   });
   sheet.querySelectorAll('[data-write]').forEach(b=>b.onclick=()=>{
     const i=Number(b.dataset.write),write=()=>{
       const ok=store(key+i,JSON.stringify(createFile(run||saved[0].run)));
       slots(ok?'已写入存档 '+i+'。':'未能写入浏览器，请导出进度文件。');
     };
     if(saved[i])ask('覆盖存档 '+i,'该位置的原有进度会被替换。','确认覆盖',write,slots);
     else write();
   });
   $('#export').onclick=()=>{
     const file=JSON.stringify(createFile(run||saved[0].run));
     const url=URL.createObjectURL(new Blob([file],{type:'application/json'}));
     const a=document.createElement('a');a.href=url;a.download=title+'-'+Date.now()+'.json';
     document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
   };
   $('#import').onclick=()=>$('#upload').click();
 }
 $('#saves').onclick=$('#storage').onclick=()=>slots();
 $('#upload').onchange=async e=>{
   const f=e.target.files[0];e.target.value='';
   if(!f)return;
   let incoming=null;
   try{if(f.size>0&&f.size<=64000)incoming=decode(JSON.parse(await f.text()))}catch{}
   if(!incoming)return slots('文件无效或版本不兼容。原进度未改变。');
   ask('导入进度','进度 '+E.status(incoming.run).percent+'%。确认后替换自动存档，手动存档不变。','导入',()=>start(incoming.run),slots);
 };


 function memo(open){
   if(open){
     autoplay(false);hideUI(false);autosave();closeModal();
     note.value=raw('hall-notes')||'';
   }
   pad.hidden=!open;
   $('#game').hidden=open;
   $('link[rel=icon]').href=open?'data:,':favicon;
   document.title=open?'随手记':title;
   if(open)note.focus({preventScroll:true});else note.blur();
   clock();presence();rain();updateSound();
 }
 note.oninput=()=>store('hall-notes',note.value);
 $('#return').onclick=()=>memo(false);$('#memo').onclick=()=>memo(true);
 document.addEventListener('keydown',e=>{
   if(e.isComposing||e.altKey||e.metaKey||e.ctrlKey||e.repeat)return;
   if(!pad.hidden){
     if(e.key==='Escape'){e.preventDefault();memo(false)}
     return;
   }
   if(e.target.closest('input,textarea,#arcade-chat'))return;
   if(e.code==='KeyB'){e.preventDefault();memo(true);return}
   if(modal.open)return;
   if(!playing)return;
   const v=current;
   if(isNovel()&&(e.code==='KeyV'||document.body.classList.contains('unframed')&&['Escape','Enter',' '].includes(e.key))){
     e.preventDefault();hideUI(!document.body.classList.contains('unframed'));return;
   }
   if(E.hotkey?.(e))return;
   if(e.key==='Escape'){e.preventDefault();leave();return}
   if(e.code==='KeyJ'){e.preventDefault();files();return}
   if(e.code==='KeyH'&&v.q){e.preventDefault();hints();return}
   if(e.key===' '||e.key==='Enter'){
     if(e.target.closest('button,a'))return;
     e.preventDefault();
     if(!next.hidden)takeStep();
     else scroll.scrollTop+=Math.max(80,scroll.clientHeight-48);
     return;
   }
   if((!isNovel()||complete&&atLast())&&!v.q&&v.options.length>1&&/^[1-9]$/.test(e.key)){
     const opt=v.options[+e.key-1];
     if(opt){e.preventDefault();go(opt[0])}
   }
 });
 // Loading a new set cancels late decodes from the preceding one.
 const backdrop=$('#scene'),canvas=$('#rain'),ctx=canvas.getContext('2d');
 const exterior=new Set(E.direction.rain);
 function scene(art){
   if(activeScene===art)return;
   activeScene=art;
   const token=++version;
   if(art==='cover'&&E.responsiveCover){
     backdrop.style.backgroundImage='';rain();sound.scene(true);return;
   }
   const image=new Image();
   image.onload=()=>{
     if(token!==version)return;
     backdrop.style.backgroundImage='url("'+art+'.webp")';
     backdrop.classList.remove('change');void backdrop.offsetWidth;
     backdrop.classList.add('change');
   };
   image.src=art+'.webp';rain();sound.scene(exterior.has(art));
 }
 let frame=0;
 function rain(){
   cancelAnimationFrame(frame);
   if(!ctx)return;
   const w=canvas.clientWidth,h=canvas.clientHeight;
   canvas.width=w;canvas.height=h;
   if(!w||!h||reduce.matches||document.hidden||!motion||!exterior.has(activeScene)||!pad.hidden||away)return;
   const snow=E.weather==='雪景';
   const drops=Array.from({length:Math.min(195,Math.round(w*h/6100))},()=>[Math.random()*(w+h*.3),Math.random()*h,9+15*Math.random(),260+250*Math.random()]);
   let t=0;
   function draw(ts){
     frame=requestAnimationFrame(draw);
     if(ts-t<33)return;
     const dt=Math.min(.065,(ts-t)/1000);t=ts;
     ctx.clearRect(0,0,w,h);ctx.beginPath();
     for(const d of drops){
       d[1]+=d[3]*dt*(snow?.22:1);
       if(d[1]>h+24){d[0]=Math.random()*(w+h*.3);d[1]=-24}
       const x=d[0]-d[1]*.28;
       if(snow){const px=x+10*Math.sin(d[1]*.02);ctx.moveTo(px,d[1]);ctx.arc(px,d[1],d[2]/13,0,Math.PI*2)}
       else{ctx.moveTo(x,d[1]);ctx.lineTo(x-d[2]*.28,d[1]+d[2])}
     }
     if(snow){ctx.fillStyle='#e4f6ffd9';ctx.fill()}
     else{ctx.lineWidth=.86;ctx.strokeStyle='rgba(201,230,243,.32)';ctx.stroke()}
   }
   frame=requestAnimationFrame(draw);
 }
 new ResizeObserver(rain).observe(canvas);
 reduce.addEventListener?.('change',rain);
 function updateSound(){
   E.stopTape?.();
   const on=audio&&!document.hidden&&pad.hidden&&!away;
   const enabled=sound.enable(on);sound.scene(exterior.has(activeScene));
   if(on&&!enabled){audio=false;alertBar('当前浏览器未能启用声音')}
   $('#audio').innerHTML=icon(audio?'volume':'mute');
   $('#audio').setAttribute('aria-pressed',String(audio));
   $('#audio').title=audio?'静音':'开启环境声';
 }
 $('#audio').onclick=()=>{audio=!audio;updateSound()};
 // The public channel can reconnect without sending the story, choices or files.
 function recordProgress(){
   if(lastSeen===true&&run&&ws?.readyState===1){
     ws.send(JSON.stringify({op:'journal',data:{chapter:run.id,beat:run.beat,tries:run.tries?.length,journal:run.journal?.length,elapsed:Math.floor(run.elapsed)}}));
   }
 }
 setInterval(recordProgress,3000);
 function presence(){
   if(ws?.readyState!==WebSocket.OPEN)return;
   const active=!!inStory();
   if(lastSeen===active)return;
   if(!active)recordProgress();
   lastSeen=active;ws.send(JSON.stringify({op:'state',active}));recordProgress();
 }
 function connect(){
   if(away||ws||!/^https?:$/.test(location.protocol))return;
   try{
     const socket=ws=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/'+slug+'/play');
     window.ArcadeChat?.attach(socket);
     socket.addEventListener('open',()=>{lastSeen='';presence()});
     socket.addEventListener('close',()=>{
       if(socket!==ws)return;
       ws=null;if(!away)again=setTimeout(connect,3400);
     });
   }catch{ws=null}
 }
 function decorateChat(){
   const root=$('#arcade-chat')?.shadowRoot;
   if(!root)return;
   const css=document.createElement('style');
   css.textContent=`:host{--ink:#e9e8d9;--muted:#abc3c1;--aqua:#ecd19a;--line:#d5c4a531}
     #pane,#open{background:linear-gradient(140deg,#0c242bd9,#0a2029e8);border:1px solid #e7d2ad42;border-radius:7px;box-shadow:0 5px 20px #03132432;backdrop-filter:blur(12px)}
     #open{border-radius:6px}
     #pane nav,#text,#alias{background:#07191d88;border-radius:4px}
     nav button,#send{border-radius:4px}
     nav button[aria-pressed=true]{background:#294448;box-shadow:0 0 0 1px #f7d6913d}
     #send,#new,#log .mine p{background:#ebdbb5;color:#183236}
     :host(:not([data-large])) #pane{height:clamp(185px,25dvh,246px)}
     @media(orientation:portrait){:host(:not([data-large])) #pane{height:190px}}
     @media(max-width:670px),(max-height:610px){:host(:not([data-large])) #pane{height:146px;padding:5px;gap:4px}}
     `;
   if(E.chatTheme)css.textContent+=E.chatTheme;
   root.append(css);
   const host=$('#arcade-chat'),grip=root.querySelector('#grip');
   grip?.addEventListener('pointermove',e=>{if(e.buttons===1)host.dataset.moved=''});
   grip?.addEventListener('dblclick',()=>delete host.dataset.moved);
   root.addEventListener('focusin',()=>autoplay(false));
 }
 document.addEventListener('visibilitychange',()=>{
   clock();if(document.hidden){autoplay(false);autosave()}
   presence();rain();updateSound();
 });
 window.addEventListener('pagehide',()=>{
   away=true;clock();autosave();presence();clearTimeout(again);
   ws?.close();ws=null;rain();updateSound();
 });
 window.addEventListener('pageshow',e=>{
   if(!e.persisted)return;
   away=false;connect();clock();rain();updateSound();syncButton();
 });
 E.install?.({dialog,ask,closeModal,slots,start,leave,alertBar,sound,contents,files,history,autosave,readEnding:()=>history(true),
   update(){autoplay(false);render();autosave();presence()},getRun:()=>playing?run:null});
 decorateChat();style();setView(false);connect();
})();
