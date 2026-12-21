'use strict';
(() => {
  const F = window.Forge;
  const $ = id => document.getElementById(id);
  const canvas = document.querySelector('.machine canvas');
  const paint = window.ForgePaint(canvas);
  const names = {rush:'炉心挑战',endless:'无尽熔炼'};
  const items = [
    ['mark','弱点','首珠先打金色标记'],
    ['hammer','震击','震伤闪电标记矿石'],
    ['plus','扩容','下轮多发 1 颗'],
    ['split','分裂','散射 4 颗'],
    ['bomb','爆破','炸伤周围矿石'],
    ['magnet','磁铁','引导全部弹珠'],
    ['rotor','转轮','反弹并震伤周围']
  ];
  const memory = new Map();
  const prefix = 'ricochet.v1.';
  function read(key) {
    if(memory.has(key))return memory.get(key);
    try{return localStorage.getItem(prefix+key);}catch{$('storage').hidden=false;return null;}
  }
  function write(key,value) {
    memory.set(key,value);
    try{
      if(value===null)localStorage.removeItem(prefix+key);
      else localStorage.setItem(prefix+key,value);
    }catch{$('storage').hidden=false;}
  }
  const saved = mode => F.restore(read('run.'+mode),mode);
  const record = mode => Math.max(0,Number(read('best.'+mode))||0);
  const number = n => n.toLocaleString('zh-CN');
  let sound = read('sound')!=='off', audio, output, noise;
  let lastTone=-1, lastWall=-1, lastSmash=-1;
  function unlock() {
    if(!sound)return;
    try{
      if(!audio){
        audio=new (window.AudioContext||window.webkitAudioContext)();
        output=audio.createGain();
        const limiter=audio.createDynamicsCompressor();
        limiter.threshold.value=-15;limiter.ratio.value=6;
        output.connect(limiter).connect(audio.destination);
        noise=audio.createBuffer(1,Math.ceil(.28*audio.sampleRate),audio.sampleRate);
        const data=noise.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      }
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{}
  }
  function tone(freq,duration=.1,type='sine',gain=.05,end=freq,delay=0) {
    if(!sound||!output||audio.state!=='running')return;
    const now=audio.currentTime+delay;
    const osc=audio.createOscillator(), volume=audio.createGain();
    osc.type=type;
    osc.frequency.setValueAtTime(freq,now);
    osc.frequency.exponentialRampToValueAtTime(end,now+duration);
    volume.gain.setValueAtTime(.0001,now);
    volume.gain.exponentialRampToValueAtTime(gain,now+.005);
    volume.gain.exponentialRampToValueAtTime(.0001,now+duration);
    osc.connect(volume).connect(output);osc.start(now);osc.stop(now+duration);
  }
  function crunch(hz,duration,gain){
    if(!noise||!sound||audio.state!=='running')return;
    const now=audio.currentTime;
    const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),volume=audio.createGain();
    src.buffer=noise;filter.type='lowpass';
    filter.frequency.setValueAtTime(hz,now);
    filter.frequency.exponentialRampToValueAtTime(180,now+duration);
    volume.gain.setValueAtTime(gain,now);
    volume.gain.exponentialRampToValueAtTime(.0001,now+duration);
    src.connect(filter).connect(volume).connect(output);
    src.start(now);src.stop(now+duration);
  }
  // Play at most one transient of each family per frame, even in dense late volleys.
  function soundtrack(batch){
    if(!sound||!audio||audio.state!=='running'||!batch.length)return;
    const now=audio.currentTime;
    const kinds=new Set(batch.map(e=>e.type));
    if(kinds.has('clear')||kinds.has('shock')||kinds.has('bomb')){
      const core=kinds.has('clear');
      tone(core?128:180,core ? .56 : .32,'triangle',.34,37);
      crunch(2800,.27,.34);
      if(core)chime(true);
      else if(kinds.has('shock'))tone(720,.24,'sine',.09,210);
      lastSmash=now;
    }else if(kinds.has('crit')){
      tone(247,.2,'triangle',.22,90);
      tone(1320,.17,'sine',.075,990);
      crunch(4400,.1,.18);lastSmash=now;
    }else if(kinds.has('break')&&now-lastSmash>.085){
      tone(151,.12,'triangle',.16,68);crunch(4800,.12,.13);lastSmash=now;
    }
    if(kinds.has('hot'))[392,523,784].forEach((f,i)=>tone(f,.23,'triangle',.12,f,i*.052));
    else if(['plus','split','magnet','rotor'].some(k=>kinds.has(k)))tone(550,.16,'sine',.065,1100);
    if(kinds.has('hit')||kinds.has('break')){
      if(now-lastTone<.048)return;
      lastTone=now;
      const pitch=[330,392,440,494,587,659,784,880][Math.floor(g.combo/5)%8];
      tone(pitch,.086,'triangle',.105,pitch*.95);
      tone(pitch*2.73,.05,'sine',.033);
    }else if(kinds.has('wall')&&now-lastWall>.15){
      tone(220,.056,'triangle',.055,130);lastWall=now;
    }
  }
  function chime(success) {
    (success?[392,494,587,784]:[294,220,147]).forEach((n,i)=>tone(n,.4,'triangle',.12,n,i*.095));
  }
  function showSound() {
    $('audio').querySelector('use').setAttribute('href',sound?'#speaker':'#mute');
    $('audio').setAttribute('aria-pressed',String(sound));
    $('audio').title=sound?'关闭音效':'开启音效';
  }
  $('audio').onclick=()=>{
    sound=!sound;write('sound',sound?'on':'off');showSound();unlock();
    if(output)output.gain.value=sound?1:0;
    tone(700);
  };
  showSound();
  const button=$('chatBtn');
  if(button.getAttribute('aria-expanded')==='true')button.click();
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  if(!media.matches)for(let i=0;i<38;i++){
    const dot=document.createElement('i');
    dot.style.left=Math.random()*98+'%';dot.style.animationDuration=4+Math.random()*8+'s';
    dot.style.animationDelay=-Math.random()*12+'s';document.querySelector('.embers').append(dot);
  }
  function item(parent,[kind,name,info],action) {
    const row=document.createElement(action?'button':'div');
    row.className='item';row.append(paint.icon(kind));
    const title=document.createElement('b');title.textContent=name;
    if(action){
      const wrap=document.createElement('span');wrap.append(title,info);row.append(wrap);
      row.onclick=action;
    }else row.append(title,info);
    parent.append(row);
  }
  for(const entry of items)item($('legend'),entry);
  globalThis.window?.ArcadeSolo?.track?.('action',()=>g);
  let g=null, overlay='', active=false, pointer=null, direction=0, speed=1;
  let last=0, debt=0, animation=0, beforeRecord=0, cancelling=false, freeze=0;
  function setActive(value) {
    if(active!==value || !g)window.ArcadeSolo?.active(value);
    active=value;
    direction=0;pointer=null;debt=0;last=0;
    cancelAnimationFrame(animation);
    if(value)animation=requestAnimationFrame(loop);
  }
  function toggleUI(playing) {
    document.body.classList.toggle('playing',playing);
    $('home').hidden=playing;
    for(const id of ['brand','play','pauseBtn'])$(id).hidden=!playing;
  }
  function hideDialog() {
    overlay='';$('overlay').hidden=true;
    document.querySelector('main').inert=false;
    document.querySelector('header').inert=false;
  }
  function dialog(type,tag,heading,msg,options) {
    setActive(false);
    overlay=type;$('overlay').hidden=false;
    document.querySelector('main').inert=true;
    document.querySelector('header').inert=true;
    $('tag').textContent=tag;$('heading').textContent=heading;
    $('message').textContent=msg;
    $('options').replaceChildren();
    for(const [label,action,primary] of options) {
      const el=document.createElement('button');
      if(primary)el.className='primary';
      el.textContent=label;el.onclick=action;$('options').append(el);
    }
    if(document.activeElement?.id!=='arcade-chat')$('options').firstElementChild?.focus({preventScroll:true});
    document.querySelector('article').scrollTop=0;
  }
  function home() {
    g=null;setActive(false);hideDialog();toggleUI(false);paint.reset();
    for(const mode of Object.keys(names)) {
      const data=saved(mode),score=record(mode);
      const tag=$(mode).querySelector('.record');
      tag.replaceChildren();
      if(data)tag.append('续玩 · '+data.turn+' 轮');
      if(score){
        const el=document.createElement('small');el.textContent='最高 '+number(score);tag.append(el);
      }
      $(mode).onclick=()=>choose(mode);
    }
  }
  function choose(mode) {
    const data=saved(mode);
    if(!data)return start(F.create(mode));
    dialog('choose',names[mode],'继续上次进度？',
      '第 '+data.stage+' 炉 · 第 '+data.round+' 轮 · '+number(data.score)+' 分',
      [['继续游戏',()=>start(data),true],['重新开局',()=>confirmNew(mode,()=>choose(mode))],['返回',home]]);
  }
  function confirmNew(mode,cancel) {
    dialog('confirm',names[mode],'重新开局？','本模式的进度将被替换，最高分会保留。',
      [['保留进度',cancel,true],['重新开局',()=>start(F.create(mode))]]);
  }
  function start(data) {
    unlock();g=data;beforeRecord=record(g.mode);toggleUI(true);paint.reset();freeze=0;
    enterRound();
  }
  function store() {
    if(g.score>record(g.mode))write('best.'+g.mode,String(g.score));
    write('run.'+g.mode,F.save(g));
  }
  function enterRound() {
    store();hud();paint.draw(g,0,false);
    if(g.phase==='draft'){
      dialog('draft','熔炉改造 · 三选一',g.round===1?'炉心熔毁，进入第 '+g.stage+' 炉':'选择一项升级',
        g.stage===4&&g.round===1?'已解锁余震锻锤，可在后续升级中选取。':'本局持续生效，数值按当前炉次显示。',[]);
      for(const key of g.offers){
        const [name,kind]=F.perks[key];
        item($('options'),[kind,name+'  Lv.'+(g.perks[key]+1),F.description(g,key)],()=>{
          if(!F.upgrade(g,key))return;
          unlock();tone(520,.18,'triangle',.1,950);enterRound();
        });
      }
      if(document.activeElement?.id!=='arcade-chat')$('options').firstElementChild.focus({preventScroll:true});
    }else if(g.phase==='won'||g.phase==='lost'){
      const win=g.phase==='won';
      if(!win)chime(false);
      dialog('end',names[g.mode]+' · '+(g.score>beforeRecord?'新纪录':'本局结束'),
        win?'炉心熔毁！':'矿石越过警戒线','',
        [['再来一局',()=>start(F.create(g.mode)),true],['主菜单',home]]);
      const score=document.createElement('strong');
      score.textContent=number(g.score)+' 分';
      $('message').append(score,document.createElement('br'),
        '第 '+g.stage+' 炉 · 共 '+g.turn+' 轮 · 最高 '+g.best+' 连击');
    }else resume();
  }
  function resume() {
    hideDialog();unlock();
    canvas.focus({preventScroll:true});
    setActive(true);
    if(document.hidden)pause();
  }
  function pausedMenu() {
    dialog('pause',names[g.mode]+' · 第 '+g.stage+' 炉 · 第 '+g.round+' 轮','已暂停',
      g.phase==='flight'?'继续可恢复弹射。离开后从本轮发射前继续。':'本轮进度已保留。',
      [['继续游戏',resume,true],['玩法规则',rules],['重新开局',()=>confirmNew(g.mode,pausedMenu)],['主菜单',home]]);
  }
  function pause(){
    // If a page is hidden during the core burst, commit the win before suspending.
    if(g?.cleared){
      freeze=0;
      F.tick(g);
      enterRound();
    }else if(active)pausedMenu();
  }
  function closeRules() { if(g)pausedMenu();else home(); }
  function rules() {
    dialog('rules','操作手册','玩法规则','',[['知道了',closeRules,true]]);
    window.ArcadeSolo?.guide?.('#heading');
    const add=value=>{const el=document.createElement('p');el.textContent=value;$('message').append(el);};
    add('在棋盘上按住拖动，沿虚线方向松开发射。移到发射器下方松开可取消。也可用 ← → 微调，空格发射，R 召回，Esc 暂停。');
    add('矿石数字代表耐久。利用侧墙和顶壁反弹，首颗落地的位置决定下一轮发射点。召回会立即结束本轮，飞行后段自动加速。');
    add('瞄准金色准星，让首珠先打中标记目标，额外削减矿石一半或炉心 15% 的最大耐久。借墙反弹同样有效。');
    add('钢珠飞行时，再按空格或点「震击」。青色标记表示震击范围内的矿石，按钮数字是能打到的块数。每块只受一次震击。开炉和炉心出现时各充满一次，空放不消耗。');
    add('每轮结束矿石下移一格，越过橙色警戒线就会失败。第 8 轮出现炉心，击碎即过关。无尽模式保留升级并进入下一炉。');
    for(const entry of items)item($('message'),entry);
    add('每轮连击重新计数，每 10 击得分倍率加一，最多 5 倍。过载后本轮后续直击伤害 +1，门槛随炉次提高。弹仓上限 60 颗，满仓后的扩容道具改为分裂。');
    add('每炉第 4、7 轮前和击碎炉心后可升级。第 4 炉解锁余震锻锤。强磁线圈只引导弹仓钢珠，最多升到 3 级。分裂珠按原角度飞行。拾取棋盘上的磁铁可让全部弹珠追踪前方矿石 2.5 秒。');
    add('每个模式单独自动保存到当前浏览器。弹射中退出可从该轮开始重试。');
  }
  $('guide').onclick=()=>g?.cleared?pause():rules();$('pauseBtn').onclick=pause;
  function hud() {
    $('modeName').textContent=names[g.mode];
    $('roundCaption').textContent=g.mode==='endless'?'第 '+g.stage+' 炉':'当前轮次';
    $('round').textContent=String(g.round).padStart(2,'0')+' 轮';
    $('ammo').textContent='×'+g.ammo;
    $('upgrades').textContent=Object.entries(g.perks).filter(([,n])=>n)
      .map(([k,n])=>F.perks[k][0]+' ×'+n).join('　')||'第 4、7 轮前可升级';
    $('target').textContent=g.round>=8?'击碎橙色炉心，抢在底排越线前过关。':
      '守住警戒线，距离炉心出现还有 '+(8-g.round)+' 轮。';
    flightHud();
  }
  function flightHud() {
    const flying=g.phase==='flight',need=F.target(g);
    $('score').textContent=number(g.score);
    $('score').classList.toggle('long',g.score>=1000000);
    $('combo').textContent='×'+g.combo;
    $('fill').style.width=(flying?Math.min(100,g.combo/need*100):0)+'%';
    $('heatText').textContent=!flying?'本轮 '+need+' 连击触发过载':g.combo>=need?'已过载 · 直击伤害 +1':'再命中 '+(need-g.combo)+' 次过载';
    $('charge').textContent=g.spent?(g.round<8?'震击 · 第 8 轮充能':'震击 · 下一炉充能'):'震击就绪 · 伤害 '+F.shockDamage(g);
    $('charge').classList.toggle('spent',g.spent);
    $('shoot').disabled=flying&&(g.spent||g.cleared);
    if(!flying||g.spent||!g.time||g.cleared)$('shoot').textContent=!flying?'发射':g.cleared?'熔毁':g.spent?'已震击':'震击';
    $('shoot').classList.toggle('charged',flying&&!g.spent&&!g.cleared);
    $('recall').disabled=!flying||g.cleared;
  }
  function shoot() {
    if(!active)return;
    if(g.phase==='flight'){
      if(g.spent||g.cleared)return;
      if(F.shock(g)){events();flightHud();}
      else paint.effect({type:'miss',x:F.W/2,y:F.BASE-62});
      canvas.focus({preventScroll:true});
      return;
    }
    if(!F.fire(g,g.angle))return;
    pointer=null;direction=0;
    freeze=0;
    unlock();tone(260,.16,'triangle',.19,68);crunch(1950,.09,.13);flightHud();
    canvas.focus({preventScroll:true});
  }
  function recall() {
    if(!active||g.cleared||!F.recall(g))return;
    freeze=0;
    enterRound();
  }
  $('shoot').onclick=shoot;$('recall').onclick=recall;
  $('speed').onclick=()=>{
    speed=speed===1?2:speed===2?3:1;
    $('speed').textContent=speed+'× 速度';canvas.focus({preventScroll:true});
  };
  function events() {
    soundtrack(g.events);
    for(const e of g.events){
      paint.effect(e);
      if(!media.matches){
        if(e.type==='clear')freeze=.5;
        else if(['crit','shock','bomb'].includes(e.type))freeze=Math.max(freeze,.045/speed);
      }
    }
    g.events.length=0;
  }
  function loop(now) {
    if(!active)return;
    const dt=last?Math.min(.06,(now-last)/1000):0;last=now;
    if(freeze>0)freeze=Math.max(0,freeze-dt);
    else if(g.phase==='flight'){
      // Speed up the tail, keeping the opening at normal speed for timed shocks.
      const rate=Math.min(3,speed*(g.time>3?2:1));
      debt+=dt*rate;
      while(debt>=F.STEP&&g.phase==='flight'){
        F.tick(g);debt-=F.STEP;
        if(g.cleared){debt=0;break;}
      }
      const dirty=g.events.some(e=>e.type!=='wall');
      if(g.events.length)events();
      if(g.phase!=='flight'){enterRound();return;}
      if(dirty)flightHud();
    }else if(direction)g.angle=F.clamp(g.angle+direction*dt,-F.LIMIT,F.LIMIT);
    const near=g.phase==='flight'&&!g.spent&&!g.cleared?F.shockTargets(g):null;
    if(near){
      const label=near.size?'震击 ×'+near.size:'震击';
      if($('shoot').textContent!==label)$('shoot').textContent=label;
    }
    paint.draw(g,dt,pointer!==null && (cancelling ? 'cancel' : true),near);
    animation=requestAnimationFrame(loop);
  }
  function aim(e) {
    const box=canvas.getBoundingClientRect();
    const x=(e.clientX-box.left)/box.width*F.W;
    const y=(e.clientY-box.top)/box.height*F.H;
    cancelling=y>F.BASE;
    if(cancelling)return false;
    g.angle=F.clamp(Math.atan2(x-g.origin,Math.max(1,F.BASE-y)),-F.LIMIT,F.LIMIT);
    return true;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!active||g.phase!=='aim'||pointer!==null||e.button!==0)return;
    unlock();pointer=e.pointerId;direction=0;
    canvas.setPointerCapture(pointer);aim(e);
  });
  canvas.addEventListener('pointermove',e=>{if(pointer===e.pointerId)aim(e);});
  canvas.addEventListener('pointerup',e=>{
    if(pointer!==e.pointerId)return;
    pointer=null;if(aim(e))shoot();
  });
  for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
    if(e.pointerId===pointer)pointer=null;
  });
  function ignore(e) {
    return e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||
      e.composedPath().some(el=>el.id==='arcade-chat'||el.isContentEditable||
      ['INPUT','TEXTAREA','SELECT'].includes(el.tagName));
  }
  window.addEventListener('keydown',e=>{
    if(ignore(e))return;
    if(e.code==='Escape'&&!e.repeat){
      if(active)pause();
      else if(overlay==='pause')resume();
      else if(overlay==='rules')closeRules();
      else if(overlay==='choose')home();
      return;
    }
    if(!active||pointer!==null||e.target.closest?.('button,a'))return;
    if(e.code==='KeyR'&&!e.repeat)recall();
    else if(e.code==='Space'){
      e.preventDefault();if(!e.repeat)shoot();
    }else if(['ArrowLeft','ArrowRight'].includes(e.code)&&g.phase==='aim'){
      e.preventDefault();
      direction=(e.code==='ArrowLeft'?-1:1)*(e.shiftKey ? .28 : 1);
      if(!e.repeat)g.angle=F.clamp(g.angle+direction*.016,-F.LIMIT,F.LIMIT);
    }
  });
  window.addEventListener('keyup',e=>{if(e.code==='ArrowLeft'||e.code==='ArrowRight')direction=0;});
  window.addEventListener('blur',pause);
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('pagehide',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  home();
})();
