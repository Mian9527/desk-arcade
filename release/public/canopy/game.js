'use strict';
(()=>{
  const R=window.Canopy,$=id=>document.getElementById(id);
  const painter=window.CanopyPaint($('scene'),R);
  const {p,error}=R.read(k=>localStorage.getItem(k));
  globalThis.window?.ArcadeSolo?.track?.('action',()=>state);
  let state=null,view='',audio,frame=0,last=0,bank=0;
  const keys=new Set(),touch=new Map();
  let fly=false,aim=null;
  const pad=[...document.querySelectorAll('[data-pad]')];
  const warning=text=>{$('notice').textContent=text;$('notice').hidden=false};
  if(error)warning('本机存档读取异常，已保留可用进度');
  function write(){
    if(!R.save((k,v)=>localStorage.setItem(k,v),p))warning('无法保存到本机，仅本页有效');
  }
  function checkpoint(){
    if(state?.level&&state.phase==='run'){R.record(p,state);write()}
  }
  function unlock(){
    if(!p.sound)return;
    try{
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{}
  }
  const sounds={start:[392,523,784],bounce:[260,390],pick:[523,659],post:[659,880,1046],fly:[784,932],
    cap:[330,660,990],gold:[988,1319],fall:[294,196,130],win:[523,659,784,1046,1319],lose:[392,349,294,196]};
  function play(id){
    if(!p.sound||!audio)return;
    try{
      sounds[id]?.forEach((freq,i)=>{
        const o=audio.createOscillator(),g=audio.createGain();
        const at=audio.currentTime+i*(id==='bounce'?.037:.085);
        o.type=id==='gold'?'sine':'triangle';o.frequency.value=freq;
        g.gain.setValueAtTime(.001,at);
        g.gain.exponentialRampToValueAtTime(id==='bounce'?.038:.105,at+.008);
        g.gain.exponentialRampToValueAtTime(.001,at+.17);
        o.connect(g).connect(audio.destination);o.start(at);o.stop(at+.18);
      });
    }catch{}
  }
  function soundLabel(){
    $('audio').textContent=p.sound?'音效开':'音效关';
    $('audio').setAttribute('aria-pressed',String(p.sound));
  }
  function clear(){
    keys.clear();touch.clear();fly=false;aim=null;
    for(const b of pad)b.removeAttribute('data-on');
  }
  function show(next){
    cancelAnimationFrame(frame);clear();
    view=next;$('app').dataset.view=view;
    const playing=view==='play',modal=!playing&&view!=='home';
    $('veil').hidden=!modal;
    $('home').hidden=!!state;
    $('forest').hidden=!!state;
    $('hud').hidden=$('scene').hidden=$('controls').hidden=!state;
    $('pause').hidden=!playing;
    document.querySelector('nav').inert=modal;
    $('home').inert=$('controls').inert=modal;
    window.ArcadeSolo?.active(playing);
    if(playing){
      document.activeElement?.closest('#app')?.blur();
      bank=0;last=performance.now();painter.resize();render(0);
      frame=requestAnimationFrame(loop);
    }
  }
  function menu(){
    checkpoint();state=null;
    $('routeNote').textContent=p.run?'续投第 '+p.run.level+' 路 · 选关':'15 条邮路 · 自动续存';
    $('best').textContent='★ 速递最高 '+p.best+' 分　·　长邮 '+p.medals.reduce((a,b)=>a+b,0)+'/45 星';
    show('home');
  }
  function button(text,fn,cls=''){
    const b=document.createElement('button');
    b.textContent=text;b.className=cls;b.addEventListener('click',fn);
    return b;
  }
  function sheet(name,title,subtitle,lines,buttons){
    show(name);
    $('headline').textContent=title;$('seal').textContent=subtitle;
    $('info').replaceChildren();
    for(const line of lines){
      const el=document.createElement('p');el.textContent=line;$('info').append(el);
    }
    $('actions').replaceChildren(...buttons.map(([text,action],i)=>button(text,action,i?'':'primary')));
    $('veil').scrollTop=0;
  }
  function map(){
    sheet('map','森林长邮','五片林区　·　每条邮路自动保存',['依次解锁。准时送完得一星，零失误、剩余至少 20 秒各加一星。'],[['回到首页',menu]]);
    if(p.run)$('info').prepend(button('继续第 '+p.run.level+' 路　·　剩 '+Math.ceil(p.run.left/R.HZ)+' 秒',()=>begin({...p.run}),'resume'));
    R.forests.forEach(([name],i)=>{
      const row=document.createElement('div');row.className='row';
      const title=document.createElement('span');title.textContent=name;row.append(title);
      for(let j=1;j<=3;j++){
        const n=i*3+j;
        const b=button(String(n),()=>select(n)),stars=document.createElement('small');
        b.disabled=n>1&&!p.medals[n-2];
        stars.textContent=b.disabled?'未开':p.run?.level===n?'续投':'★'.repeat(p.medals[n-1])+'☆'.repeat(3-p.medals[n-1]);
        b.append(stars);row.append(b);
      }
      $('info').append(row);
    });
  }
  function select(n){
    if(p.run?.level===n){begin({...p.run});return}
    const [name,hint]=R.forests[Math.floor((n-1)/3)],m=R.mission(n);
    sheet('brief',name+' · 第 '+n+' 路',m.limit+' 秒　/　收集 '+m.goal+' 枚邮戳',
      [hint+'。','落上信封取件，落到邮筒投递。轻信一戳，重件两戳。',...(p.run?['出发会替换第 '+p.run.level+' 路未完的进度，已获星级保留。']:[])],
      [[p.run?'替换并出发':'开始投递',()=>fresh(n)],['返回选路',map]]);
  }
  function help(){
    if(view==='play')pause();
    sheet('help','邮差手册','单人　·　自动弹跳',[
      '按住 ← → 或 A D 移动，也可按住屏幕下方方向键。落到信封所在树枝即取件，再落到同色邮筒枝。每次送达后，上方会长出新岔路。',
      '青色轻信得 1 戳，红色重件得 2 戳，少弹一些，多走两层。每跳按一次空格、↑ 或振翅键，提前按会在接近顶点时再跳，还能抵消横风。',
      '也可按住画面横向拖动，带信时按下同时振翅。下落时脚下的白点标出正对的落点。',
      '每戳 200 分，8 秒内连送有加分，通关每剩 1 秒加 10 分。落在花蜜枝加 25 分，集 3 滴加 2 秒。',
      '雨后树枝下垂，金菇可弹射。躲开蜂兵，留意摇枝。跌落或撞蜂回到最近收发点，扣 3 秒、断连送，随后有 4 秒保护。',
      'P 或 Esc 暂停。短局只记通关最高分，长邮可续投当前一路。'
    ],[[state?'返回暂停':'知道了',state?paused:menu]]);
    window.ArcadeSolo?.guide?.('#headline');
  }
  function fresh(level){
    begin(R.create(level,level?level*173+8:Math.floor(Math.random()*4294967296)));
  }
  function begin(s){
    state=s;unlock();play('start');show('play');checkpoint();
  }
  function pause(){
    if(view!=='play')return;
    checkpoint();paused();
  }
  function paused(){
    sheet('pause','稍作停留',state.level?'长邮 · 第 '+state.level+' 路':'限时速递',
      [R.forests[R.zone(state)][1]+'。',state.level?'继续投递可从此处起跳。重新开始会覆盖本路进度。':'回首页会结束本次速递。'],
      [['继续投递',()=>{unlock();show('play')}],['重新开始',()=>fresh(state.level)],['回到首页',menu],['查看玩法',help]]);
  }
  function finish(){
    const s=state,won=s.phase==='won',level=s.level;
    R.record(p,s);write();
    const title=won?(level===15?'全林通邮！':'投递成功！'):'末班已过';
    const buttons=[];
    if(won&&level&&level<15)buttons.push(['下一路',()=>{state=null;select(level+1)}]);
    buttons.push([won?'再送一趟':'重新挑战',()=>fresh(level)]);
    if(level)buttons.push(['选路',()=>{state=null;map()}]);
    buttons.push(['回到首页',menu]);
    sheet('end',title,(level?'第 '+level+' 路':'限时速递')+'　·　'+s.score+' 分',
      ['送达 '+s.sent+' 封　邮戳 '+s.stamps+'/'+R.mission(level).goal+'　失误 '+s.miss+' 次',
        won?'余时 '+Math.ceil(s.left/R.HZ)+' 秒　'+(level?'本路 '+'★'.repeat(R.stars(s))+'☆'.repeat(3-R.stars(s)):'最高 '+p.best+' 分'):'试试重件路线，起跳后按振翅，一次送达可得 2 戳。'],buttons);
  }
  function set(id,text){if($(id).textContent!==text)$(id).textContent=text}
  function render(dt){
    const s=state;
    painter.draw(s,dt);
    set('time',String(Math.ceil(s.left/R.HZ)));$('time').toggleAttribute('data-low',s.left<=10*R.HZ);
    set('stamps',s.stamps+'/'+R.mission(s.level).goal);
    set('score',s.score+' 分');
    set('place',(s.level?s.level+' · ':'')+R.forests[R.zone(s)][0]);
    set('task',s.bag?(s.bag===2?'重件 +2':'轻信 +1')+'　落到邮筒枝　·　'+(s.flap===2?'落枝充能':s.flap?'即将振翅':'可振翅'):'左右选件　·　落到信封枝自动收件');
    pad[2].toggleAttribute('data-used',!!s.flap);
  }
  function loop(now){
    if(view!=='play')return;
    const elapsed=(now-last)/1000;last=now;
    if(elapsed>.65){pause();return}
    const dt=Math.max(0,Math.min(.15,elapsed));bank+=dt*R.HZ;
    const pressed=[...touch.values()];
    const dir=Number(keys.has('KeyD')||keys.has('ArrowRight')||pressed.includes('right'))-
      Number(keys.has('KeyA')||keys.has('ArrowLeft')||pressed.includes('left'));
    while(bank>=1&&state.phase==='run'){
      const move=dir||(aim?Math.max(-1,Math.min(1,(aim.x-state.x)/22)):0);
      for(const e of R.step(state,move,fly)){painter.effect(e,state);play(e.kind)}
      bank--;fly=false;
      if(state.tick%R.HZ===0)checkpoint();
    }
    render(dt);
    if(state.phase!=='run')finish();
    else frame=requestAnimationFrame(loop);
  }
  function blocked(e){
    return e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||
      e.target?.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog,button,a,[role="dialog"]')||
      document.querySelector('dialog[open],[aria-modal="true"]');
  }
  window.addEventListener('keydown',e=>{
    if(view!=='play'||blocked(e))return;
    const k=e.code;
    if(k==='KeyP'||k==='Escape'){if(!e.repeat)pause();return}
    if(!['KeyA','KeyD','ArrowLeft','ArrowRight','Space','ArrowUp','KeyW'].includes(k))return;
    e.preventDefault();
    if(e.repeat)return;
    keys.add(k);
    if(['Space','ArrowUp','KeyW'].includes(k))fly=true;
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  const scene=$('scene');
  function point(e){
    const box=scene.getBoundingClientRect();
    const zoom=Math.min(box.width/480,box.height/570);
    aim={id:e.pointerId,x:240+(e.clientX-box.left-box.width/2)/zoom};
  }
  scene.addEventListener('pointerdown',e=>{
    if(view!=='play'||e.button!==0||aim)return;
    e.preventDefault();scene.setPointerCapture(e.pointerId);point(e);
    if(state.bag)fly=true;
  });
  scene.addEventListener('pointermove',e=>{if(aim?.id===e.pointerId)point(e)});
  for(const ev of ['pointerup','pointercancel','lostpointercapture']){
    scene.addEventListener(ev,e=>{if(aim?.id===e.pointerId)aim=null});
  }
  scene.addEventListener('contextmenu',e=>e.preventDefault());
  for(const b of pad){
    b.addEventListener('pointerdown',e=>{
      if(view!=='play'||e.button!==0)return;
      e.preventDefault();b.setPointerCapture(e.pointerId);
      touch.set(e.pointerId,b.dataset.pad);b.toggleAttribute('data-on',true);
      if(b.dataset.pad==='fly')fly=true;
    });
    const release=e=>{
      touch.delete(e.pointerId);
      if(![...touch.values()].includes(b.dataset.pad))b.removeAttribute('data-on');
    };
    for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,release);
    b.addEventListener('contextmenu',e=>e.preventDefault());
  }
  $('quick').addEventListener('click',()=>fresh(0));
  $('journey').addEventListener('click',map);
  $('pause').addEventListener('click',pause);
  $('guide').addEventListener('click',help);
  $('audio').addEventListener('click',()=>{
    p.sound=!p.sound;soundLabel();write();unlock();play('pick');$('audio').blur();
  });
  for(const event of ['arcade-pause','blur','pagehide'])window.addEventListener(event,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('resize',()=>{if(state){painter.resize();render(0)}});
  soundLabel();menu();
})();
