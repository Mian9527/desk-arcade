'use strict';
(()=>{
  const E=Cavern, $=id=>document.getElementById(id);
  const paint=CavernPaint(document.querySelector('canvas'));
  const stages=[0,3,7], keys=new Set(), fingers=new Map();
  const buttons=Array.from($('controls').querySelectorAll('button'));
  const keyboard={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',
    KeyW:'up',ArrowUp:'up',KeyS:'brake',ArrowDown:'brake',Space:'brake'};
  let store;
  try{store=window.localStorage}catch{}
  const data=E.read(store);
  globalThis.window?.ArcadeSolo?.track?.('action',()=>state);
  let state, view, shortIndex=0, last=0, residue=0, flash=0, lastSave=0;
  let audio, motor, volume;
  for(let i=0;i<44;i++){
    const dust=document.createElement('i');
    dust.style.left=(38+Math.random()*62)+'%';
    dust.style.top=Math.random()*110+'%';
    dust.style.animationDelay=-Math.random()*9+'s';
    $('dust').append(dust);
  }
  function persist(){$('warn').hidden=E.write(store,data)}
  function checkpoint(){
    if(state&&!state.l.short&&data.run&&['ready','flying'].includes(state.phase)){
      data.run.flight=E.snapshot(state);persist();lastSave=state.time;
    }
  }
  function unlock(){
    if(!data.sound)return;
    try{
      if(!audio){
        audio=new (window.AudioContext||window.webkitAudioContext)();
        motor=audio.createOscillator();volume=audio.createGain();
        motor.type='triangle';motor.frequency.value=55;volume.gain.value=0;
        motor.connect(volume);volume.connect(audio.destination);motor.start();
      }
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{}
  }
  function engineSound(power){
    if(!volume)return;
    volume.gain.setTargetAtTime(data.sound?power*.066:0,audio.currentTime,.04);
    motor.frequency.setTargetAtTime(54+power*58,audio.currentTime,.05);
  }
  function play(notes,kind='sine'){
    if(!audio||!data.sound)return;
    notes.forEach((n,i)=>{
      const a=audio.createOscillator(), gain=audio.createGain(),t=audio.currentTime+i*.085;
      a.type=kind;a.frequency.value=n;gain.gain.setValueAtTime(.084,t);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.27);
      a.connect(gain);gain.connect(audio.destination);a.start(t);a.stop(t+.28);
    });
  }
  function soundText(){
    $('audio').textContent='音效 '+(data.sound?'开':'关');
    $('audio').setAttribute('aria-pressed',String(data.sound));
  }
  function updateInput(){
    const down=new Set([...Array.from(keys,k=>keyboard[k]),...fingers.values()]);
    for(const b of buttons)b.classList.toggle('on',down.has(b.dataset.key));
    return Object.fromEntries(Array.from(down,k=>[k,true]));
  }
  let input={};
  function screen(next){
    view=next;
    keys.clear();fingers.clear();input=updateInput();
    const active=next==='play', home=next==='home';
    $('home').hidden=!home;
    $('flight').hidden=!state;
    $('app').classList.toggle('play',!!state);
    $('pause').hidden=!active;
    $('overlay').hidden=active||home;
    document.querySelector('nav').inert=!active&&!home;
    $('controls').inert=!active;
    window.ArcadeSolo?.active(active);
    if(!active)engineSound(0);
    if(active){
      document.activeElement?.blur();
      residue=0;last=performance.now();
      render(0);
    }
  }
  function panel(name,tag,title,body,choices){
    screen(name);
    $('tag').textContent=tag;$('title').textContent=title;
    $('details').innerHTML=body;
    $('choices').replaceChildren();
    for(const [label,fn] of choices){
      const b=document.createElement('button');
      b.textContent=label;
      if(!$('choices').childElementCount)b.className='primary';
      b.addEventListener('click',()=>{unlock();fn()});
      $('choices').append(b);
    }
    $('overlay').scrollTop=0;
    if(!document.activeElement?.closest('#arcade-chat,dialog,input,textarea,select,[contenteditable]')){
      $('overlay').querySelector('article').focus({preventScroll:true});
    }
  }
  function home(){
    state=null;
    screen('home');
    $('records').hidden=!data.best[0];
    $('best').textContent=data.best[0]?'前哨最佳 '+data.best[0]+' 分 · 三条航线':'一段航程 · 至少救出 1 人';
    const j=data.run;
    $('longtext').innerHTML=j?'继续远征<small>第 '+(j.i+1)+' / 9 段 · '+E.names[j.i]+'</small>':
      '深井远征<small>九段航程 · '+(data.record?'通关最佳 '+data.record+' 分':'自动存档')+'</small>';
  }
  function start(l,kit=0,restored=null){
    state=restored||E.create(l,kit);
    $('mission').textContent=l.short?'快救 '+(shortIndex+1)+' / 3':'远征 '+(l.i+1)+' / 9';
    $('sector').textContent=l.name;
    flash=0;$('flash').textContent='';
    checkpoint();
    screen('play');
    play([330,494]);
  }
  function quick(n){
    shortIndex=n;
    start(E.level(stages[n],false,true));
  }
  function records(){
    const rows=stages.map((i,n)=>{
      const score=data.best[n];
      const status=score?score+' 分':data.best[n-1]?'可挑战':'通过上一航线解锁';
      return '<p>'+E.names[i]+'　<strong>'+status+'</strong></p>';
    }).join('');
    const routes=stages.flatMap((i,n)=>n===0||data.best[n-1]?[[E.names[i],()=>quick(n)]]:[]);
    panel('records','快速救援　/　本机最佳','选择航线',rows+
      '<small>救回两人并保住全部机体，可获完美救援评价。</small>',[...routes,['返回菜单',home]]);
  }
  function route(){
    state=null;
    const j=data.run;
    const chart=E.names.map((_,i)=>'<i class="'+(i<j.i?'done':i===j.i?'now':'')+'">'+(i+1)+'</i>').join('');
    panel('route','深井远征　/　已救 '+j.saved+' 人　'+j.total+' 分',
      '第 '+(j.i+1)+' 段 · '+E.names[j.i],
      '<div class="chart">'+chart+'</div>选择航道<div class="options" id="route"></div>'+
      '<p id="hazards"></p>选择机载设备<div class="options" id="kit"></div><p id="desc"></p>'+
      '<small>每段整备时加满燃料、修复机体。失败可重试本段。</small>',
      [['出发',()=>{j.flight=null;start(E.level(j.i,j.deep),j.kit)}],['返回菜单',home],
        ...(j.i?[['重置远征',reset]]:[])]);
    function update(){
      const l=E.level(j.i,j.deep);
      const info=[l.deep?'两人都要救，额外奖励 400 分':'救出 1 人即可，第二人加分'];
      if(l.winds.length)info.push(l.winds[0].force>0?'下压气流':'上涌气流');
      if(l.gates.length)info.push(l.gates.length+' 道升降闸');
      $('hazards').textContent=info.join(' · ');
      $('desc').textContent=['更快平息吊舱摆动，适合带人转向。','额外 40% 燃料，可长时间悬停等闸。','多承受 2 次撞击，机身加重、升力减弱。'][j.kit];
      for(const id of ['route','kit'])Array.from($(id).children).forEach((b,i)=>{
        b.setAttribute('aria-pressed',String((id==='route'?Number(j.deep):j.kit)===i));
      });
      persist();
    }
    for(const [id,names] of [['route',['主航道 · 1 人','支线 · 2 人']],['kit',E.kits]]){
      names.forEach((n,i)=>{
        const b=document.createElement('button');b.textContent=n;
        b.addEventListener('click',()=>{if(id==='kit')j.kit=i;else j.deep=!!i;update();play([390])});
        $(id).append(b);
      });
    }
    update();
  }
  function reset(){
    panel('reset','远征存档','从第一段重新出发？','本次远征的进度和积分将被清除，保留通关纪录。',
      [['保留进度',expedition],['确认重置',()=>{data.run=E.journey();route()}]]);
  }
  function expedition(){
    const j=data.run??=E.journey();
    const l=E.level(j.i,j.deep), restored=E.restore(l,j.kit,j.flight);
    if(!restored){route();return}
    panel('continue','航程记录　/　第 '+(j.i+1)+' 段',l.name,
      '<p>'+(l.deep?'支线':'主航道')+' · '+E.kits[j.kit]+' · 已救 '+E.count(restored)+' / '+l.need+' 人</p>'+
      '<p>燃料剩余 '+Math.ceil(restored.fuel)+'　机体 '+restored.hp+'　累计 '+j.total+' 分</p>',
      [['继续飞行',()=>start(l,j.kit,restored)],['重选本段',()=>{j.flight=null;route()}],['返回菜单',home]]);
  }
  function retry(){start(state.l,state.kit)}
  function pause(){
    if(view!=='play')return;
    checkpoint();
    panel('paused',state.l.name+'　/　'+state.time.toFixed(1)+' 秒','飞行暂停',
      '<p>已救 '+E.count(state)+' 人 · 剩余燃料 '+Math.ceil(state.fuel)+' · 机体 '+state.hp+'</p>'+
      (state.l.short?'快速救援退出后不保留本局。':'已记录当前位置，返回菜单后可继续。'),
      [['继续飞行',()=>screen('play')],['重飞本段',retry],['飞行手册',guide],['返回菜单',home]]);
  }
  function guide(){
    if(view==='play')pause();
    panel('guide','地底救援队　/　操作','飞行手册',
      '<p><strong>起飞</strong>　按住 W 或 ↑ 约 0.8 秒，再按住 D 向右。A / D 或 ← / → 分别点燃对侧喷口，倾斜后靠惯性滑行。双喷口同时按也能上升，松开就下降。</p>'+
      '<p><strong>接人</strong>　缓速穿过黄色虚线区，吊索自动接人。多载一人多得 500 分，机体更重。按住空格 / S 收索悬停，同时按方向可慢速微调，耗油较快。</p>'+
      '<p><strong>通行</strong>　绿十字补 10 燃料，顺箭头判断气流。等闸门升起后从下方通过。撞击会损伤机体，机体或燃料耗尽即失败。</p>'+
      '<p><strong>着陆</strong>　飞到右端绿灯上方，短按稳索刹车，再松手缓降。保持机身水平、吊舱平稳。越快、余油和机体越多，得分越高。</p>'+
      '<small>也可按住屏幕按钮，支持双指。P / Esc 暂停，B 随手记。</small>',
      [[state?'返回暂停':'知道了',()=>{if(state){view='play';pause()}else home()}]]);
    window.ArcadeSolo?.guide?.('#title');
  }
  function finish(){
    const s=state,win=s.phase==='won',n=E.count(s),points=E.score(s);
    const summary='<div id="metrics"><span><small>登舱</small>'+n+' 人</span><span><small>用时</small>'+s.time.toFixed(1)+' 秒</span><span><small>余油</small>'+Math.ceil(s.fuel)+'</span><span><small>机体</small>'+s.hp+'</span></div>';
    if(!win){
      if(!s.l.short){data.run.flight=null;persist()}
      panel('result',s.l.name+'　/　救援中止',s.reason,summary+
        (s.reason==='燃料耗尽'?'悬停耗油较快，途中可拾取绿色补给。':
        s.reason.includes('吊舱')?'收索后再越过岩脊，留足吊舱的空间。':
        s.reason==='着陆过猛'?'到绿灯上方先按稳索刹车，再松手。':'提前松开喷口，按稳索缓冲惯性。'),
        [['重飞本段',retry],...(!s.l.short?[['重选本段',route]]:[]),['返回菜单',home]]);
      return;
    }
    let desc,options,title=n===2&&s.hp===(s.kit===2?5:3)?'完美救援':'安全着陆';
    if(s.l.short){
      const record=points>data.best[shortIndex];
      data.best[shortIndex]=Math.max(data.best[shortIndex],points);
      desc=(record?'新纪录！':'本航线最佳 '+data.best[shortIndex]+' 分')+'　'+(n===2?'全员获救':'下次试试双人救援');
      options=[[shortIndex===2?'再战前哨':'挑战下一航线',()=>quick((shortIndex+1)%3)],['重飞本段',retry]];
    }else{
      const j=E.advance(data.run,s);
      desc='累计救出 '+j.saved+' 人 · '+j.total+' 分';
      if(j.i===9){
        data.record=Math.max(data.record,j.total);
        title='九段远征完成';desc+=' · 最佳 '+data.record+' 分';
        data.run=null;options=[['再启远征',expedition]];
      }else{
        data.run=j;options=[['下一航段',route]];
      }
    }
    persist();
    panel('result',s.l.name+'　/　+'+points+' 分',title,summary+desc,[...options,['返回菜单',home]]);
  }
  function prompt(s){
    if(s.phase==='ready')return '按住 W 或上升约 0.8 秒，再向右飞入黄色虚线区';
    if(s.fuel<5)return '燃料告急！'+(s.can?'尽快着陆':'绿色十字可补充燃料');
    if(s.x>900){
      if(E.count(s)<s.l.need)return '← 人数不足，向左返回黄色救援区';
      if(Math.abs(s.x-E.end)>60)return s.x<E.end?'向右对准绿灯':'向左对准绿灯';
      return E.safe(s)?'已对准停机坪 · 松开按键缓降':'按住稳索减速，平稳后松手';
    }
    if(s.brake)return '稳索中 · 同时按方向可慢速微调，耗油较快';
    if(Math.abs(s.swing)>.44)return '吊舱摆动过大 · 按住稳索';
    if(E.count(s)>=s.l.need)return '人数达标 · 可加救或飞往右端绿灯，稳索后松手降落';
    return '穿过黄色虚线区自动接人 · 松手下降，按稳索刹车';
  }
  function render(elapsed){
    const s=state;
    paint.draw(s,s.time,elapsed);
    $('load').textContent=E.count(s)+' / '+s.l.need+' 人';
    $('hp').textContent='◆'.repeat(s.hp)+'◇'.repeat((s.kit===2?5:3)-s.hp);
    $('fuel').textContent=Math.ceil(s.fuel)+' / '+s.capacity;
    const bar=$('tank').firstElementChild;
    bar.style.width=100*s.fuel/s.capacity+'%';
    bar.style.background=s.fuel<8?'#ff6a4b':'';
    const m=E.limits(s);
    $('velocity').textContent=Math.round(Math.abs(s.vx))+' / '+Math.round(Math.abs(s.vy));
    $('velocity').style.color=Math.abs(s.vx)>m.vx||Math.abs(s.vy)>m.vy?'#ff9964':'';
    $('swing').textContent=Math.round(Math.abs(s.swing)*180/Math.PI)+'°';
    $('swing').style.color=Math.abs(s.swing)>m.swing?'#ff9964':'';
    $('prompt').textContent=prompt(s);
    if(flash<=s.time)$('flash').textContent='';
  }
  function event(msg){
    const good=msg==='rescue'||msg==='fuel';
    if(msg==='won'){play([330,415,494,660,830]);return}
    if(msg==='lost'){play([196,147,98],'triangle');return}
    if(msg==='尚有人待救')return;
    if(good)play(msg==='rescue'?[523,784,1046]:[660,988]);
    else play([140,81],'triangle');
    paint.burst(state,good?'#80ffe2':'#ff893e');
    $('flash').textContent=msg==='rescue'?'矿工登舱 · 载重增加':msg==='fuel'?'补给入舱':msg+' · 机体 −1';
    flash=state.time+1.25;
  }
  function frame(now){
    if(view==='play'){
      const elapsed=Math.min(.1,Math.max(0,(now-last)/1000));
      last=now;residue+=elapsed;
      while(residue>=E.dt){
        E.step(state,input);
        residue-=E.dt;
      }
      for(const msg of state.events.splice(0))event(msg);
      render(elapsed);
      engineSound(state.phase==='flying'?state.jet:0);
      if(['lost','won'].includes(state.phase))finish();
      else if(state.time-lastSave>=2)checkpoint();
    }
    requestAnimationFrame(frame);
  }
  function busy(e){
    return e.isComposing||e.ctrlKey||e.altKey||e.metaKey||document.querySelector('dialog[open]')||
      e.target.closest?.('#arcade-chat,input,textarea,select,button,a,[contenteditable]');
  }
  window.addEventListener('keydown',e=>{
    if(busy(e))return;
    if(e.code==='Escape'||e.code==='KeyP'){
      if(e.repeat)return;
      if(view==='play')pause();
      else if(view==='paused')screen('play');
      return;
    }
    if(view!=='play'||!keyboard[e.code])return;
    e.preventDefault();
    if(e.repeat)return;
    unlock();keys.add(e.code);input=updateInput();
  });
  window.addEventListener('keyup',e=>{if(keys.delete(e.code))input=updateInput()});
  for(const b of buttons){
    b.addEventListener('pointerdown',e=>{
      if(view!=='play'||e.button!==0)return;
      e.preventDefault();unlock();
      b.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId,b.dataset.key);input=updateInput();
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture']){
      b.addEventListener(type,e=>{if(fingers.delete(e.pointerId))input=updateInput()});
    }
    b.addEventListener('contextmenu',e=>e.preventDefault());
  }
  for(const type of ['blur','arcade-pause','pagehide'])window.addEventListener(type,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  $('audio').addEventListener('click',()=>{
    data.sound=!data.sound;soundText();persist();unlock();engineSound(0);play([640]);
    $('audio').blur();
  });
  $('guide').addEventListener('click',guide);
  $('pause').addEventListener('click',pause);
  $('records').addEventListener('click',records);
  $('quick').addEventListener('click',()=>{unlock();quick(0)});
  $('long').addEventListener('click',()=>{unlock();expedition()});
  soundText();home();
  requestAnimationFrame(frame);
})();
