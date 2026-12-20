'use strict';
(()=>{
 const E=FogGame,B=E.book,A=HarborPlates,$=s=>document.querySelector(s);
 const names={speech:'对话',narration:'旁白',thought:'心声',record:'现场记录'};
 const voices=[['沈砚','现场笔记','yan','Q'],['沈汐','留声片段','xi','W'],['陆遥','台里连线','lu','E']];
 const selected=$('#echoes'),num=n=>String(n).padStart(2,'0');
 let ui;
 E.install=controller=>{ui=controller};
 E.lineText=row=>row.kind==='speech'?'“'+row.text+'”':row.text;
 function speaker(row){
   return names[row.kind]+(row.source&&names[row.kind]!==row.source?' · '+row.source:'');
 }
 E.renderLog=lines=>lines.map(row=>`<p class="harborLine" data-kind="${row.kind}"><b>${speaker(row)}</b><br>${E.lineText(row).replaceAll('\n','<br>')}</p>`).join('');
 // Preview only the joins. Subtitles follow the exact same timeline in silent mode.
 let playback;
 E.stopTape=()=>{
   if(!playback)return;
   const {button,reset,timers,track,label}=playback;
   playback=null;
   timers.forEach(clearTimeout);
   ui.sound.stopCue();
   button.textContent='▶ 试放';
   button.setAttribute('aria-pressed','false');
   track.forEach(s=>s.classList.remove('playing'));
   label.textContent=reset;
 };
 document.addEventListener('click',e=>{
   const button=e.target.closest('[data-reel]');
   if(!button)return;
   if(playback)return E.stopTape();
   const r=ui.getRun(),id=button.dataset.reel,q=B.reels[id];
   const draft=r.id===id?r.draft:q.answer;
   const beats=HarborTape.timeline(q,draft);
   if(!beats.length)return;
   const bench=button.closest('.editBay'),label=bench.querySelector('[role=status]');
   const track=bench.querySelectorAll('.cutTrack span');
   const silent=$('#audio').getAttribute('aria-pressed')!=='true';
   button.textContent='■ 停止';
   button.setAttribute('aria-pressed','true');
   const timers=[];
   playback={button,track,label,reset:label.textContent,timers};
   for(const beat of beats){
     timers.push(setTimeout(()=>{
       track.forEach((s,i)=>s.classList.toggle('playing',i===beat.index));
       const cue=beat.expected?'应接':beat.broken?'跳音':beat.end?'收尾':'第 '+(beat.index+1)+' 段';
       label.textContent=(silent?'静音预演 · ':'')+cue+' · '+beat.cue;
       if(!silent)ui.sound.cue(beat.cue);
     },beat.at));
   }
   timers.push(setTimeout(E.stopTape,beats.at(-1).at+750));
 });
 window.addEventListener('blur',E.stopTape);
 E.plate=(r,id)=>{
   if(/^tape\d+$/.test(id)&&r.bag.includes(id)){
     const key='splice'+id.slice(4),q=B.reels[key];
     return FogPuzzles.tapeControls(q,q.answer,key);
   }
   const card=A.index.get(id);
   if(!card||B.tasks[id]&&!r.journal.some(j=>j.id===id))return '';
   return A.render(card);
 };
 const summary=r=>`全篇 ${E.status(r).percent}%　调查 ${r.journal.filter(j=>B.tasks[j.id]).length} / ${Object.keys(B.tasks).length}　家书 ${B.letters.filter(k=>r.bag.includes(k)).length} / 7　修复 ${r.journal.filter(j=>B.reels[j.id]).length} / 9`;
 E.menu=previous=>{
   const r=previous?.run;
   $('#start span').innerHTML=r?`${r.id==='end'?'回顾结局':'继续故事'}<small>${B.chapterName(E.chapter(r))}　${E.status(r).percent}%</small>`:'拆开来信';
 };
 E.readingHelp='<p class="footnote">空格推进，数字键选择，V 隐藏对话框。调查时按 Q、W、E 切换线索，J 打开手记，H 查看提示。按 B 切到随手记，Esc 返回。</p>';
 const inline=matchMedia('(orientation:portrait),(max-width:960px),(max-height:580px)');
 function positionVoices(){
   const puzzle=$('#puzzle');
   if(inline.matches&&puzzle&&!selected.hidden)puzzle.before(selected);
   else if(selected.parentElement!==$('#play'))$('#play').append(selected);
 }
 inline.addEventListener('change',positionVoices);
 function showVoices(r,q){
   selected.innerHTML=`<div class="voiceKeys">${voices.map(([name,label,src,key],i)=>
     `<button data-voice="${i}" aria-pressed="${r.role===i}" aria-label="${name} · ${label}"><img src="${src}.webp" alt=""><span>${name}<small>${label}</small></span><kbd>${key}</kbd></button>`).join('')}</div>
     <p aria-live="polite">${q.voices[r.role]}</p>`;
 }
 function change(i){
   const r=ui.getRun();
   if(!r||!E.selectRole(r,i))return;
   ui.sound.fx('click');showVoices(r,B.tasks[r.id]||B.reels[r.id]);ui.autosave();
   $('#scroll').focus({preventScroll:true});
 }
 selected.onclick=e=>{
   const el=e.target.closest('[data-voice]');
   if(el)change(Number(el.dataset.voice));
 };
 E.hotkey=e=>{
   const i=['KeyQ','KeyW','KeyE'].indexOf(e.code);
   if(selected.hidden||i<0)return false;
   e.preventDefault();change(i);return true;
 };
 function showAlbum(run,back){
   const items=A.unlocked(run);
   const groups=['全部','沿岸','调查','家书','人物','同行','结局'];
   function library(filter='全部',ch='',scroll=0){
     ui.dialog('雾港图册 · '+items.length+' / '+A.cards.length,`<div class="albumTools">
       <select aria-label="档案种类" id="albumGroup">${groups.map(g=>`<option>${g}</option>`).join('')}</select>
       <select aria-label="图册章节" id="albumChapter"><option value="">全部章节</option>${B.chapters.slice(0,E.chapter(run)).map((name,i)=>`<option value="${i+1}">${num(i+1)}　${name}</option>`).join('')}</select>
       </div><div id="prints"></div><p class="footnote">图册跟随当前路线。调查通过后才显示证物图。不同的同行选择和结局各有留影。</p>`,back);
     const group=$('#albumGroup'),chapter=$('#albumChapter');
     group.value=filter;chapter.value=ch;
     group.onchange=()=>library(group.value,'');
     chapter.onchange=()=>library(filter,chapter.value);
     const frames=items.filter(c=>(filter==='全部'||filter===c.group)&&(!ch||Number(ch)===c.ch));
     $('#prints').innerHTML=frames.map((c,i)=>`<button data-photo="${i}">${A.render(c)}<span>${c.name}</span></button>`).join('')||'<p>还没有这一类留影。</p>';
     $('#sheet').scrollTop=scroll;
     $('#prints').onclick=e=>{
       const hit=e.target.closest('[data-photo]');
       if(!hit)return;
       const top=$('#sheet').scrollTop;
       function show(i){
         const c=frames[i];
         const file=B.records[c.id]||Object.values(B.records).find(f=>f.plate===c.id);
         const caption=file?.body||B.pages[c.id]?.place||'';
         ui.dialog(c.name,A.render(c)+`<div class="row albumMove"><button id="older" class="slim" ${i===0?'disabled':''}>上一张</button><small>${i+1} / ${frames.length}</small>
           <button id="newer" class="slim" ${i+1===frames.length?'disabled':''}>下一张</button></div><p class="letterBody">${caption}</p>`,()=>library(filter,ch,top));
         $('#older').onclick=()=>show(i-1);$('#newer').onclick=()=>show(i+1);
       }
       show(+hit.dataset.photo);
     };
   }
   library();
 }
 E.contents=(r,{dialog,ask,start,contents,closeModal})=>{
   const ch=r?E.chapter(r):1,done=r?.id==='end',recent=r?.journal.findLast(j=>j.get.length);
   const now=r?(done?'已抵达结局 · '+E.ending(r).name:B.chapterName(ch)+'　'+B.pages[r.id].name):'妹妹失踪的第三天，你收到了她的信。';
   dialog('章节目录',`<div class="tideBook"><p>${now}</p><small>${r?summary(r):'十章故事　65 项调查　9 件可选委托　5 个结局'}</small>
     <div class="shelf">${B.chapters.map((name,i)=>`<button data-volume="${i+1}" ${ch===i+1?'aria-current="step"':''} ${i>=ch?'disabled':''}>
       <i>${num(i+1)}</i><span>${name}</span><small>${i+1<ch||done?'✓':i+1===ch&&r?E.status(r).progress+'%':''}</small></button>`).join('')}</div>
     <div class="row">${r?'<button id="restart" class="slim">重新开始</button><button id="album" class="slim">雾港图册</button>':''}
       <button id="resume" class="primary">${r?done?'回到结局':'继续':'拆开来信'}</button></div>
     ${recent?`<h3>最近的线索</h3><p>${B.records[recent.get.at(-1)].body.replaceAll('\n','<br>')}</p>`:''}
     <p class="footnote">从已抵达的章节开头重读，会回退自动存档，三个手动位置不变。尝试解题和查看提示都不会扣除剧情时间。</p>${E.readingHelp}</div>`);
   $('#resume').onclick=()=>ui.getRun()?closeModal():start(r);
   if(!r){$('[data-volume="1"]').onclick=()=>start();return}
   $('#album').onclick=()=>showAlbum(r,contents);
   $('#restart').onclick=()=>ask('从头开始？','替换本次自动进度，保留所有手动存档。','开始',()=>start(),contents);
   for(const b of document.querySelectorAll('[data-volume]:enabled'))b.onclick=()=>{
     const n=Number(b.dataset.volume);
     if(r.id===B.starts[n-1]&&!r.beat)return $('#resume').click();
     const copy=E.rewind(r,n);
     if(copy)ask('从章首重读？',B.chapterName(n)+'。自动进度将回退，之后的选择和图册会随新路线变化。手动存档保留。','重读',()=>start(copy),contents);
   };
 };
 function chapterReport(r){
   const ch=E.chapter(r),log=r.journal.filter(j=>B.pages[j.id].chapter===ch);
   const choices=log.filter(j=>j.choice&&(j.id==='owner'+ch||(ch===1?['start','dock','decide','seal'].includes(j.id):B.picks[ch].some(p=>p.from===j.id))));
   const cases=log.filter(j=>B.tasks[j.id]);
   return `<div class="logReceipt"><h3>本章决定</h3>${choices.map(j=>`<p>${j.choice}</p>`).join('')}
   ${r.bag.includes('tape'+ch)?`<h3>声音失物处</h3><p>${B.records['tape'+ch].name}　已交还</p>`:''}
   <h3>已核对　${cases.length} / ${B.counts[ch-1]}</h3><div>${cases.map(j=>`<span>✓ ${B.tasks[j.id].title}</span>`).join('')}</div></div>`;
 }
 E.settlement=r=>{
   const final=E.ending(r);
   return `<section class="harborEnd">${A.render(A.index.get(final.id))}<small>雾港来信　·　全篇完</small>
     <h3>${final.name}</h3><p>${summary(r)}</p><p>手记 ${r.bag.length} 条　阅读 ${Math.max(1,Math.ceil(r.elapsed/60000))} 分钟</p>
     <div><button id="againEnding" class="primary">重读结局</button><button id="storyHistory" class="slim">全部回看</button>
     <button id="gallery" class="slim">雾港图册</button><button id="toChapter" class="slim">章节重玩</button>
     <button data-do="slots" class="slim">保存进度</button><button data-do="home" class="slim">返回主菜单</button></div>
     <details><summary>其他去向的线索</summary><p>第十章，原带交给谁、在哪里开门，有四种搭配。若想等到另一封来信，把原带留给新站，在新码头开门，也要在第九章留一分钟给当事人。此前怎样回信、保管留言和记录试音同样重要。</p></details></section>`;
 };
 E.onRender=(r,v)=>{
   const row=v.lines[r.beat],ch=E.chapter(r);
   const page=$('#page');
   selected.hidden=!v.q;
   if(row){
     $('#tools').dataset.kind=row.kind;
     $('#speaker strong').textContent=row.kind==='speech'?row.name:names[row.kind];
     $('#speaker span').textContent=row.kind==='speech'?'对话':row.source===names[row.kind]?'':row.source;
   }
   if(v.q){
     $('.heading').textContent=v.q.board==='splice'?'声音失物处 · 第'+B.number(ch-1)+'件委托':'第'+B.number(ch)+'章调查　'+num(v.q.ordinal)+' / '+num(B.counts[ch-1]);
     showVoices(r,v.q);
   }
   positionVoices();
   if(v.style==='report'){
     page.insertAdjacentHTML('afterbegin',A.render(A.index.get(B.starts[ch-1])));
     page.insertAdjacentHTML('beforeend',chapterReport(r));
   }
   if(v.style==='letter')page.insertAdjacentHTML('afterbegin',A.render(A.index.get(v.id)));
   if(v.id==='end'){
     $('.heading').hidden=true;
     $('#againEnding').onclick=ui.readEnding;$('#storyHistory').onclick=()=>ui.history();
     $('#gallery').onclick=()=>showAlbum(r);$('#toChapter').onclick=ui.contents;
     page.insertAdjacentHTML('beforeend',chapterReport(r));
   }
 };
})();
