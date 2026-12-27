'use strict';
(()=>{
  const $=q=>document.querySelector(q),R=Lander,save=ArcadeKit.store('lander');
  const draw=lunarScene($('#sky')),held=new Map(),digits=[...document.querySelectorAll('#info b')];
  const keys={KeyA:-1,ArrowLeft:-1,ArrowRight:1,KeyD:1,Space:0,ArrowUp:0};
  const buttons=[...document.querySelectorAll('[data-key]')];
  let best=R.record(save.get('best',{}),{}),sound=save.get('sound',true);
  let s,trail,phase='home',last,carry,frame;
  const tone=(hz,len=.08)=>ArcadeKit.beep(hz,len,'sine',.05,sound);
  const num=i=>String(i+1).padStart(2,'0');
  ArcadeSolo.track('action',()=>s&&({phase,level:s.index+1,time:s.tick/60,remaining:s.fuel/60,
    distance:s.y,speed:s.v,score:s.score,result:s.result,won:s.score>0,moves:[{x:s.x,y:s.y}]}));
  function menu(list){
    switchPhase('home');
    $('#home').hidden=false;$('#play').hidden=true;
    $('#back').hidden=$('#missions').hidden=!list;
    $('#hall').hidden=$('#intro').hidden=list;
    $('#best').textContent='已着陆 '+Object.keys(best).length+' / 12　·　总分 '+Object.values(best).reduce((a,b)=>a+b,0);
    $('#missions').replaceChildren(...R.missions.map(([name],i)=>{
      const b=document.createElement('button');
      b.className='btn';
      b.textContent=num(i)+' '+name;
      const detail=document.createElement('small');
      detail.textContent=best[i]?best[i]+' 分':'待着陆';
      b.append(detail);b.onclick=()=>start(i);
      return b;
    }));
    if(s)(list?$('#missions').children[s.index]:$('#choose')).focus();
  }
  function switchPhase(next){
    cancelAnimationFrame(frame);
    phase=next;
    if(next!=='flying')held.clear();
    ArcadeSolo.active(next==='flying');
    $('#pause').disabled=!['flying','paused'].includes(next);
    $('#pause').textContent=next==='paused'?'继续':'暂停';
    $('#brief').hidden=!['paused','end'].includes(next);
    $('#coast').disabled=next!=='ready';
    for(const b of buttons){
      b.disabled=!$('#brief').hidden;
      b.classList.remove('firing');
    }
    if(next==='flying'){
      last=performance.now();carry=0;
      frame=requestAnimationFrame(loop);
    }
    if(!$('#brief').hidden){
      $('#brief h2').textContent=next==='paused'?'飞行暂停':s.result;
      $('#brief p').textContent=next==='paused'?'恢复后重新按住推进':s.score?
        s.score+' 分 · 最佳 '+best[s.index]+' 分':({
          '落速过大':'提早点火，给反推留出距离。','横速过大':'向漂移反方向斜推刹车。',
          '倾角过大':'提前松开倾斜键，让机身回正。','偏离平台':'让虚线准星对准灯带中心。',
          '飞离航区':'缩短点火时间，留意横向漂移。'
        })[s.result];
      $('#next').hidden=!s.score||s.index===11;
      $('#again').textContent=next==='paused'?'继续飞行':'再来一局';
      $('#again').focus({preventScroll:true});
    }
  }
  function start(i){
    s=R.start(i);trail=[[s.x,s.y]];
    $('#home').hidden=$('#hall').hidden=true;
    $('#play').hidden=$('#back').hidden=false;
    $('#title').textContent=num(i)+' · '+s.name;
    switchPhase('ready');
    [s.hLimit,s.vLimit,s.aLimit].forEach((v,i)=>digits[i+1].nextElementSibling.textContent='≤ '+v+(i===2?'°':' m/s'));
    tone(495);paint();$('#sky').focus({preventScroll:true});
  }
  function paint(){
    draw(s,trail);
    $('#clock').textContent=(s.tick/60).toFixed(1)+' s';
    [s.y,s.vx,s.v,s.angle,s.fuel/60].forEach((n,i)=>{
      digits[i].textContent=n.toFixed(i===3?0:1)+['m','','','°','s'][i];
      const max=[Infinity,s.hLimit,s.vLimit,s.aLimit,Infinity][i];
      digits[i].className=Math.abs(n)>max||(i===4&&n<1)?'bad':'good';
    });
    const braking=s.v**2/(2*(s.index?3.58:1.38));
    const tip=s.result?'实线为本次航迹 · 速度单位 m/s':!s.index?'训练艇已对准平台，按住主推进或空格直到触地':
      phase==='ready'?'点击滑行开始，靠近平台再反推 · 左右倾会同时点火':
      !s.fuel?'燃料耗尽 · 只能滑行':s.v<0?'正在上升，松开推进':
      s.y>braking+3?'滑行接近 · 虚线预测断推落点':
      Math.abs(s.vx)>s.hLimit?(s.vx>0?'向左斜推，减小横速':'向右斜推，减小横速'):
      s.v>s.vLimit?'主推进刹车 · 注意落速':'保持机身直立，短按控制落速';
    if($('#hint').textContent!==tip)$('#hint').textContent=tip;
  }
  function loop(now){
    carry+=Math.min(120,now-last)*.045;
    last=now;
    const input=[...held.values()];
    const tilt=Number(input.includes(1))-Number(input.includes(-1));
    while(carry>=1&&!s.result){
      R.step(s,tilt,input.length>0);carry--;
      if(s.tick%4===0||s.result)trail.push([s.x,s.y]);
    }
    paint();
    if(!s.result){frame=requestAnimationFrame(loop);return}
    if(s.score){best=R.record(best,s);save.set('best',best)}
    tone(s.score?880:120,.45);switchPhase('end');
  }
  function update(source,dir){
    if(!['ready','flying'].includes(phase))return;
    if(dir===undefined)held.delete(source);
    else{
      if(phase==='ready')switchPhase('flying');
      if(!held.size)tone(s.fuel?240:90);
      held.set(source,dir);
    }
    for(const b of buttons)b.classList.toggle('firing',[...held.values()].includes(+b.dataset.key));
  }
  for(const b of buttons){
    b.onpointerdown=e=>{
      if(e.button!==0)return;
      b.setPointerCapture(e.pointerId);update(e.pointerId,+b.dataset.key);
    };
    b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>update(e.pointerId);
    b.oncontextmenu=e=>e.preventDefault();
  }
  function pause(){if(phase==='flying')switchPhase('paused')}
  function toggle(){
    if(phase==='paused'){switchPhase('flying');$('#sky').focus()}
    else pause();
  }
  addEventListener('arcade-pause',pause);
  addEventListener('blur',pause);
  addEventListener('keydown',e=>{
    if(phase==='home'||document.querySelector('dialog[open]')||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable]'))return;
    if(e.code==='KeyP'){if(!e.repeat)toggle();return}
    if(phase==='paused'||phase==='end')return;
    if(e.code==='Enter'&&phase==='ready'&&e.target===$('#sky')){$('#coast').click();return}
    if(e.code in keys){
      e.preventDefault();if(!e.repeat)update(e.code,keys[e.code]);
    }
  });
  addEventListener('keyup',e=>update(e.code));
  new ResizeObserver(()=>{if(phase!=='home')paint()}).observe($('#sky'));
  $('#sky').tabIndex=-1;
  $('#guideBtn').onclick=()=>{pause();$('#guide').showModal();ArcadeSolo.guide('#guideTitle','#guideClose')};
  $('#guideClose').onclick=()=>$('#guide').close();
  $('#sound').onclick=()=>{sound=!sound;save.set('sound',sound);tone(660);soundLabel()};
  function soundLabel(){$('#sound').textContent=sound?'音效开':'音效关'}
  $('#back').onclick=()=>menu(phase!=='home');
  $('#choose').onclick=$('#menu').onclick=()=>menu(true);
  $('#begin').onclick=()=>start(0);
  $('#coast').onclick=()=>switchPhase('flying');
  $('#pause').onclick=toggle;
  $('#again').onclick=()=>phase==='paused'?toggle():start(s.index);
  $('#retry').onclick=()=>start(s.index);
  $('#next').onclick=()=>start(s.index+1);
  soundLabel();menu(false);
})();
