'use strict';
(() => {
  const $=id=>document.getElementById(id), db=ArcadeKit.store('clockbot');
  const {levels,start,step,edit,record}=Clockbot;
  const commands={F:['↑','前进'],L:['↶','左转'],R:['↷','右转'],B:['☼','点灯'],A:['A','调用'],X:['⟳','循环']};
  const errors={edge:'前方没有路，检查转向',empty:'请先给 A 行填入指令',short:'程序结束，还有灯未点亮',limit:'已达 128 步，检查循环',win:'灯塔全部亮起'};
  let n=db.get('level',0),sound=db.get('sound',true),s,timer,row,i,color,history;
  if(!Number.isInteger(n)||!levels[n])n=0;
  const best=(j=n)=>{
    const b=db.get('best'+j,0), [main,sub]=levels[j].caps;
    return Number.isInteger(b)&&b>0&&b<=main+sub?b:0;
  };
  const tone=(f,d=.06)=>ArcadeKit.beep(f,d,'sine',.035,sound);
  const caption=()=>{ $('audio').textContent=sound?'音效开':'音效关' };
  $('audio').onclick=()=>{sound=!sound;db.set('sound',sound);caption();tone(600)};
  function stop(){clearInterval(timer);timer=null}
  function choose(){
    $('levels').innerHTML=levels.map((l,j)=>`<button aria-label="第${j+1}关 ${l.name}" aria-pressed="${j===n}" class="${best(j)?'done':''}">${j+1}</button>`).join('');
    $('best').textContent=(n+1)+' · '+levels[n].name+'　'+(best()?'最佳 '+best()+' 槽':'尚未通关');
    db.set('level',n);
  }
  $('levels').onclick=e=>{
    if(e.target.tagName!=='BUTTON')return;
    n=[...$('levels').children].indexOf(e.target);choose();$('levels').children[n].focus();
  };
  function menu(){
    stop();$('win').close();$('home').hidden=false;$('play').hidden=$('back').hidden=true;
    document.querySelector('.hallReturn').hidden=false;
    ArcadeSolo.active(false);choose();$('start').focus();
  }
  function launch(){
    stop();$('win').close();
    $('play').hidden=$('back').hidden=false;$('home').hidden=true;
    document.querySelector('.hallReturn').hidden=true;
    const l=levels[n];
    try{s=start(n,db.get('draft'+n,[[],[]]))}catch{s=start(n)}
    history=[];row=0;i=-1;color='';
    $('hint').textContent=l.hint;
    $('title').textContent=String(n+1).padStart(2,'0')+' · '+l.name;
    $('colors').hidden=!l.color;
    $('keys').innerHTML=Object.entries(commands).filter(([k])=>k==='A'?l.caps[1]:k==='X'?l.loop:true)
      .map(([k,[icon,name]])=>`<button data-op="${k}"><b>${icon}</b>${name}</button>`).join('');
    $('slots').innerHTML=l.caps.map((cap,r)=>cap?`<div><button data-r="${r}" data-i="-1">${r?'A':'主'}</button>`+
      Array.from({length:cap},(_,j)=>`<button data-r="${r}" data-i="${j}"></button>`).join('')+'</div>':'').join('');
    db.set('level',n);ArcadeSolo.active(true);show();$('keys').firstChild.focus({preventScroll:true});scrollTo(0,0);
  }
  function show(msg='',prev){
    const l=levels[n],pos=drawIsland($('world'),s,prev);
    $('lamps').textContent='灯塔 '+s.lit.length+' / '+l.total;
    $('steps').textContent='步数 '+s.steps+' / 128';
    $('used').textContent=s.p.flat().length+' / '+(l.caps[0]+l.caps[1])+' 槽';
    for(const b of $('slots').querySelectorAll('button')){
      const r=+b.dataset.r,j=+b.dataset.i,code=s.p[r][j];
      b.disabled=!!timer;
      b.setAttribute('aria-pressed',r===row&&(j<0||j===(i<0?s.p[row].length:i)));
      if(j<0)continue;
      const c=code?.length===2?code[0]:'';
      b.dataset.c=c;
      b.textContent=code?(c==='r'?'红':c==='c'?'青':'')+commands[code.at(-1)][1]:'·';
      b.setAttribute('aria-label',(r?'A':'主')+'行第'+(j+1)+'槽 '+(code?b.textContent:'空'));
      b.classList.toggle('pointer',!!s.steps&&s.row===r&&s.i===j);
    }
    for(const b of $('colors').children){b.disabled=!!timer;b.setAttribute('aria-pressed',b.dataset.c===color)}
    for(const b of $('keys').children)b.disabled=!!timer||!!row&&'AX'.includes(b.dataset.op);
    $('undo').disabled=!!timer||!history.length;
    $('del').disabled=!!timer||!s.p[row].length;
    $('run').textContent=timer?'暂停':s.end?'再运行':s.steps?'继续':'运行';
    $('step').disabled=!!timer;
    $('status').textContent=msg||errors[s.end]||((s.skip?'已跳过 · ':'')+pos+(s.steps?'　下条 '+(s.row?'A':'主')+(s.i+1):''));
  }
  function update(p){
    stop();s=start(n,p);db.set('draft'+n,p);i=-1;color='';show();tone(480);
  }
  function write(op){
    if(timer)return;
    const j=i<0?s.p[row].length-(op===null?1:0):i;
    try{
      const p=edit(n,s.p,row,j,op===null?null:color+op);
      history.push(s.p);if(history.length>80)history.shift();
      update(p);
    }catch(e){show(e.message);tone(145)}
  }
  $('slots').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const r=+b.dataset.r,j=+b.dataset.i;
    i=r===row&&i===j||j>=s.p[r].length?-1:j;row=r;
    show(i<0?'向'+(row?'A':'主')+'行末尾添加':'请选择替换指令，或删除此槽');
  };
  $('keys').onclick=e=>{const b=e.target.closest('button');if(b)write(b.dataset.op)};
  $('colors').onclick=e=>{if(e.target.matches('button')){color=e.target.dataset.c;show(color?'下一条只在'+e.target.textContent+'上执行':'下一条无条件执行')}};
  $('undo').onclick=()=>{if(history.length)update(history.pop())};
  $('del').onclick=()=>write(null);
  $('reset').onclick=()=>update(s.p);
  $('restart').onclick=()=>{history.push(s.p);row=0;update([[],[]])};
  function tick(){
    if(s.end)s=start(n,s.p);
    if(!s.p[0].length){stop();show('请在主行填入指令');return}
    const prev={x:s.x,y:s.y},lit=s.lit.length;
    step(s);
    if(s.end)stop();
    show('',prev);
    tone(s.lit.length>lit?880:s.end?140:s.skip?240:360,.09);
    if(s.end==='win'){
      const b=record(s,best());db.set('best'+n,b);
      $('win').querySelector('h2').textContent=levels[n].name+' · 完成';
      $('win').querySelector('p').textContent=s.steps+' 步 · 占用 '+s.p.flat().length+' 槽 · 最佳 '+b+' 槽';
      $('next').hidden=n===levels.length-1;
      ArcadeSolo.active(false);
      $('win').showModal();
    }
  }
  function pause(){if(timer){stop();show()}}
  $('run').onclick=()=>{if(timer)return pause();timer=setInterval(tick,570);tick()};
  $('step').onclick=tick;
  $('back').onclick=$('menu').onclick=menu;
  $('start').onclick=launch;
  $('win').oncancel=menu;
  $('again').onclick=()=>{$('win').close();$('restart').click();ArcadeSolo.active(true)};
  $('next').onclick=()=>{n++;launch()};
  $('help').onclick=()=>{pause();$('guide').showModal();ArcadeSolo.guide('#guideTitle','#guideClose')};
  $('guideClose').onclick=()=>$('guide').close();
  window.addEventListener('arcade-pause',pause);
  document.addEventListener('keydown',e=>{
    if($('play').hidden||document.querySelector('dialog[open]')||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable]'))return;
    const k=e.key.toLowerCase(),op={arrowup:'F',arrowleft:'L',arrowright:'R',d:'B',a:'A',x:'X'}[k];
    const button=op?$('keys').querySelector('[data-op="'+op+'"]'):$({' ':'run',s:'step',z:'undo',backspace:'del'}[k]);
    if(button){e.preventDefault();if(!e.repeat)button.click()}
  });
  ArcadeSolo.track('strategy',()=>s&&({
    level:n+1,status:s.end==='win'?'won':s.end||(timer?'running':s.steps?'paused':'editing'),
    step:s.steps,moves:s.p.flat().length,progress:s.lit.length,remaining:levels[n].total-s.lit.length,
    last:{x:s.x,y:s.y,side:s.d,a:s.row,b:s.i}
  }));
  choose();caption();
})();
