'use strict';
function lanternStore(open,engine) {
  const prefix='lantern.v1.';
  const state={long:null,sound:true,records:{},warning:''};
  function read(key){
    try{return open().getItem(prefix+key);}
    catch{state.warning='浏览器禁用存档，本次进度仅保留到页面关闭。';return null;}
  }
  function write(key,value){
    try{
      if(value===null)open().removeItem(prefix+key);
      else open().setItem(prefix+key,JSON.stringify(value));
      if(key==='street')state.warning='';
    }catch{state.warning='无法写入本机，最新进度仅保留到页面关闭。';}
  }
  state.sound=read('sound')!=='false';
  const data=read('street');
  if(data!==null){
    const s=engine.restore(data);
    if(s)state.long=s.save;
    else state.warning='本机巡游存档损坏，已忽略，可重新开局。';
  }
  try{
    const scores=JSON.parse(read('scores'));
    for(const key of ['short1','short2','long1','long2']){
      const n=scores?.[key];
      if(Number.isInteger(n)&&n>0&&n<100000000)state.records[key]=n;
    }
  }catch{state.warning='最高分记录损坏，已忽略。';}
  return {
    state,
    sound(on){state.sound=on;write('sound',on);},
    save(c){state.long=c;write('street',c);},
    record(s){
      const k=s.mode+s.count;
      if((state.records[k]||0)>=s.score)return;
      state.records[k]=s.score;write('scores',state.records);
    }
  };
}
if(typeof module!=='undefined')module.exports=lanternStore;
else (() => {
  const $=id=>document.getElementById(id);
  const store=lanternStore(()=>localStorage,Lantern);
  const prefs=store.state;
  const canvas=$('street'),paint=lanternPainter(canvas);
  const bindings=[
    ['1P','WASD','J','K','L','I'],
    ['2P','方向键',',','.','/',';']
  ];
  const labels=['移动','舞狮','腾跃','击鼓','抛球'];
  const moves=['attack','leap','drum','ball'];
  const maps=[
    ['KeyA','KeyD','KeyW','KeyS','KeyJ','KeyK','KeyL','KeyI'],
    ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Comma','Period','Slash','Semicolon']
  ];
  const alt={Numpad1:'Comma',Numpad2:'Period',Numpad3:'Slash',Numpad5:'Semicolon'};
  for(const root of document.querySelectorAll('.bindings')){
    for(const [player,...keys] of bindings){
      const line=document.createElement('div');line.className='binding';
      const b=document.createElement('b');b.textContent=player;line.append(b);
      keys.forEach((key,i)=>{
        const k=document.createElement('kbd');k.textContent=key;
        line.append(k,labels[i]);
      });
      root.append(line);
    }
  }
  let audio;
  function wake(){
    if(!prefs.sound)return;
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(Audio&&!audio)audio=new Audio();
      if(audio?.state==='suspended')audio.resume().catch(()=>{});
    }catch{audio=null;}
  }
  function note(freq,to,duration,vol=.04,type='sine',delay=0){
    if(!prefs.sound||!audio||audio.state!=='running')return;
    const t=audio.currentTime+delay;
    const o=audio.createOscillator(),g=audio.createGain();
    o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(to,t+duration);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.007);
    g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+duration+.01);
  }
  function playAudio(){
    if(s.phase==='play'&&s.tick%40===0)note(154,65,.16,.08);
    const events=new Set(s.events.map(e=>e.kind));
    for(const kind of events){
      switch(kind){
        case 'drum':note(215,47,.31,.25);break;
        case 'counter':note(900,550,.49,.085,'triangle');note(1580,1100,.41,.04);break;
        case 'hit':note(315,57,.11,.085,'triangle');break;
        case 'swipe':note(172,55,.09,.025,'sawtooth');break;
        case 'leap':note(232,810,.26,.04);break;
        case 'land':case 'break':note(115,37,.26,.14,'triangle');break;
        case 'catch':case 'lamp':note(784,784,.16);note(1175,1175,.27,.04,'sine',.09);break;
        case 'ouch':note(148,41,.24,.055,'sawtooth');break;
        case 'throw':note(770,330,.22);break;
        case 'warn':note(360,310,.15,.023,'square');break;
        case 'win':case 'lost':
          (kind==='win'?[392,494,587,784,988]:[370,294,247,185]).forEach((n,i)=>note(n,n,.38,.063,'triangle',i*.105));
      }
    }
  }
  globalThis.window?.ArcadeSolo?.track?.('action',()=>s);
  let s=null,screen='home',count=1,acc=0,last=0,mouse=null;
  const held=new Set(),taps=new Set(),points=new Map();
  function clearInputs(){
    held.clear();taps.clear();mouse=null;points.clear();
    for(const b of document.querySelectorAll('.held'))b.classList.remove('held');
    for(const i of document.querySelectorAll('.stick i'))i.style.transform='';
    acc=0;last=0;
  }
  function pad(id){
    const root=document.createElement('div');root.className='pad';
    const stick=document.createElement('div');stick.className='stick';
    const thumb=document.createElement('i');thumb.textContent=(id+1)+'P';stick.append(thumb);
    const keys=document.createElement('div');keys.className='keys';
    function aim(e){
      const r=stick.getBoundingClientRect();
      const x=(e.clientX-r.left-r.width*.5)/(r.width*.27);
      const y=(e.clientY-r.top-r.height*.5)/(r.height*.27);
      const n=Math.max(1,Math.hypot(x,y));
      thumb.style.transform='translate('+(x/n*50)+'%,'+(y/n*50)+'%)';
      points.set(e.pointerId,{id,x:x/n,y:y/n,thumb});
    }
    stick.addEventListener('pointerdown',e=>{
      if(screen!=='play')return;
      e.preventDefault();stick.setPointerCapture(e.pointerId);aim(e);
    });
    stick.addEventListener('pointermove',e=>{
      if(points.get(e.pointerId)?.thumb===thumb)aim(e);
    });
    for(const j of [3,2,1,0]){
      const b=document.createElement('button');b.textContent=labels[j+1];b.tabIndex=-1;
      b.addEventListener('pointerdown',e=>{
        if(screen!=='play')return;
        e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('held');
        points.set(e.pointerId,{id,button:b,move:moves[j]});taps.add(maps[id][4+j]);
      });
      keys.append(b);
    }
    root.append(stick,keys);return root;
  }
  function mouseAim(e){
    const r=canvas.getBoundingClientRect();
    mouse={id:e.pointerId,drum:e.button===2,x:(e.clientX-r.left)*1120/r.width,y:(e.clientY-r.top)*630/r.height};
  }
  canvas.addEventListener('pointerdown',e=>{
    if(screen!=='play'||e.pointerType==='touch')return;
    e.preventDefault();canvas.setPointerCapture(e.pointerId);mouseAim(e);
    taps.add(e.button===2?'KeyL':'KeyJ');
  });
  canvas.addEventListener('pointermove',e=>{
    if(mouse?.id===e.pointerId&&!mouse.drum)mouseAim(e);
  });
  $('game').addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('pointermove',e=>{
    if(e.pointerType!=='touch')document.body.classList.remove('keyboard');
  });
  function release(e){
    const q=points.get(e.pointerId);
    if(q?.thumb)q.thumb.style.transform='';
    q?.button?.classList.remove('held');
    points.delete(e.pointerId);
    if(mouse?.id===e.pointerId)mouse=null;
  }
  for(const k of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(k,release);
  function input(p){
    const id=p.id,m=maps[id],on=j=>held.has(m[j])||taps.has(m[j]);
    const a={x:Number(on(1))-Number(on(0)),y:Number(on(3))-Number(on(2))};
    moves.forEach((k,j)=>a[k]=on(j+4));
    for(const q of points.values())if(q.id===id){
      if(q.move)a[q.move]=true;
      else {a.x=q.x;a.y=q.y;}
    }
    if(id===0&&mouse){
      if(mouse.drum)a.drum=true;
      else{
        a.attack=true;
        a.x=Math.abs(mouse.x-p.x)>41?Math.sign(mouse.x-p.x):0;
        a.y=Math.abs(mouse.y+33-p.y)>19?Math.sign(mouse.y+33-p.y):0;
      }
    }
    return a;
  }
  function state(next){
    screen=next;clearInputs();
    window.ArcadeSolo?.active(next==='play');
    $('home').hidden=!!s;$('game').hidden=!s;
    $('overlay').hidden=['home','play'].includes(next);
    $('pause').hidden=next!=='play';
    $('guide').hidden=!$('overlay').hidden;
    $('home').inert=$('game').inert=!$('overlay').hidden;
    if(document.activeElement instanceof HTMLButtonElement)document.activeElement.blur();
  }
  function choosePeople(n){
    count=n;
    $('one').setAttribute('aria-pressed',String(n===1));
    $('two').setAttribute('aria-pressed',String(n===2));
    const scores=prefs.records;
    $('records').textContent='最高分　短街 '+(scores['short'+n]||'—')+'　巡游 '+(scores['long'+n]||'—');
  }
  function home(){
    s=null;state('home');choosePeople(count);
    const saved=prefs.long;
    $('load').hidden=!saved;
    if(saved)$('slot').textContent=saved.count+'人 · '+Lantern.streets[saved.stage].name+' · 第'+(saved.wave+1)+'波';
    $('notice').textContent=prefs.warning;
  }
  function resume(){
    wake();state('play');
    paint.draw(s,[]);
  }
  function start(game){
    s=game;count=s.count;paint.reset();
    $('pads').replaceChildren(...s.players.map(p=>pad(p.id)));
    if(s.mode==='long')store.save(s.save);
    resume();
  }
  function fresh(mode){start(Lantern.create(mode,count,Date.now()));}
  function panel(name,kicker,title,message,items){
    state(name);
    $('kicker').textContent=kicker;$('heading').textContent=title;
    $('message').textContent=message;
    $('lesson').hidden=name!=='help';
    const actions=$('actions');actions.replaceChildren();
    actions.className=name==='gift'?'gifts':'';
    for(const [label,fn,hint] of items){
      const b=document.createElement('button');b.textContent=label;
      if(!actions.childElementCount&&name!=='gift')b.className='primary';
      if(hint){const small=document.createElement('small');small.textContent=hint;b.append(small);}
      b.addEventListener('click',fn);actions.append(b);
    }
    actions.closest('.card').scrollTop=0;
  }
  function locationText(){
    return (s.mode==='short'?'短街挑战':'五街巡游')+'　·　'+Lantern.streets[s.stage].name+'　第'+(s.wave+1)+'波';
  }
  function savedText(){
    if(s.mode==='short')return '';
    return '\n'+(prefs.warning||'已保存本波起点，回菜单后可继续巡游。');
  }
  function retry(){
    if(s.mode==='long')start(Lantern.restore(s.save));
    else fresh('short');
  }
  function pause(){
    if(screen!=='play')return;
    showPause();
  }
  function showPause(){
    const perks=s.perks.map(k=>Lantern.gifts[k][0]).join('、');
    panel('pause',locationText(),'巡游暂停',s.score+' 分　·　已收 '+s.lamps+' 盏'+(perks?'\n彩头　'+perks:'')+savedText(),[
      ['继续游戏',resume],['玩法教学',help],[s.mode==='short'?'重新挑战':'重试本波',retry],['返回菜单',home]
    ]);
  }
  function closeHelp(){
    if(!s)return home();
    showPause();
  }
  function help(){
    panel('help','狮队手册','玩法教学','',[['知道了',closeHelp]]);
    window.ArcadeSolo?.guide?.('#heading');
  }
  function finish(){
    if(s.phase==='gift'){
      const items=Lantern.choices(s).map(k=>[Lantern.gifts[k][0],()=>{
        if(Lantern.choose(s,k))start(s);
      },Lantern.gifts[k][1]]);
      panel('gift',Lantern.streets[s.stage].name+'　·　全街灯明','选一份彩头',
        '下一街 · '+Lantern.streets[s.stage+1].name+'　　全队共享，持续到终点',items);
      return;
    }
    const win=s.phase==='won';
    store.record(s);
    if(win&&s.mode==='long')store.save(null);
    const title=win?(s.mode==='short'?'短街告捷':'五街灯火通明'):s.time<=0?'更鼓已尽':'狮队力竭';
    const message=s.score+' 分　·　收灯 '+s.lamps+' 盏　·　最高 '+s.peak+' 连击\n反震 '+s.parries+' 次　·　接彩 '+s.catches+' 次'+
      (win?'\n'+(prefs.warning||'纸影散尽，灯火沿街亮到了天明。'):'\n金色预警时击鼓，靠近绣球落点接彩。'+savedText());
    panel('result',locationText(),title,message,[
      [win?'再来一局':s.mode==='short'?'重新挑战':'重试本波',win?()=>fresh(s.mode):retry],
      ['返回菜单',home]
    ]);
  }
  function toggleSound(){
    $('sound').textContent='音效 '+(prefs.sound?'开':'关');
    $('sound').setAttribute('aria-pressed',String(prefs.sound));
  }
  $('sound').addEventListener('click',()=>{
    store.sound(!prefs.sound);toggleSound();wake();note(587,784,.16);
    $('notice').textContent=prefs.warning;
  });
  $('one').addEventListener('click',()=>choosePeople(1));
  $('two').addEventListener('click',()=>choosePeople(2));
  $('short').addEventListener('click',()=>fresh('short'));
  $('long').addEventListener('click',()=>{
    if(!prefs.long)return fresh('long');
    panel('overwrite','五街巡游','重新巡游？','开始新巡游将覆盖现有长线进度。',[
      ['继续原巡游',()=>start(Lantern.restore(prefs.long))],['覆盖并开始',()=>fresh('long')],['取消',home]
    ]);
  });
  $('load').addEventListener('click',()=>start(Lantern.restore(prefs.long)));
  $('guide').addEventListener('click',help);
  $('pause').addEventListener('click',pause);
  const blocked=e=>e.isComposing||e.metaKey||e.altKey||e.ctrlKey||e.target.closest?.('#arcade-chat,dialog,input,select,textarea,[contenteditable]')||document.querySelector('dialog[open]');
  window.addEventListener('keydown',e=>{
    if(blocked(e)||e.code==='KeyB')return;
    if(e.code==='Escape'&&!e.repeat){
      if(screen==='play')pause();
      else if(screen==='pause')resume();
      else if(screen==='help')closeHelp();
      else if(screen==='overwrite')home();
      return;
    }
    if(screen!=='play')return;
    const key=alt[e.code]||e.code;
    if(!maps.slice(0,count).some(m=>m.includes(key)))return;
    e.preventDefault();
    if(e.repeat)return;
    if(!matchMedia('(pointer:coarse)').matches)document.body.classList.add('keyboard');
    held.add(key);taps.add(key);
  });
  window.addEventListener('keyup',e=>held.delete(alt[e.code]||e.code));
  for(const k of ['blur','arcade-pause','pagehide'])window.addEventListener(k,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  document.addEventListener('focusin',e=>{
    if(e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable]'))pause();
  });
  function frame(t){
    if(screen==='play'){
      if(last)acc+=Math.min(100,t-last);
      last=t;
      let inputs=s.players.map(input);
      while(acc>=1000/60){
        acc-=1000/60;
        const old=s.save;
        Lantern.step(s,inputs);taps.clear();paint.effects(s);playAudio();
        if(old!==s.save&&s.mode==='long')store.save(s.save);
        if(!['play','scroll'].includes(s.phase)){
          paint.draw(s,inputs);finish();break;
        }
        inputs=s.players.map(input);
      }
      if(screen==='play')paint.draw(s,inputs);
    }
    requestAnimationFrame(frame);
  }
  home();toggleSound();requestAnimationFrame(frame);
})();
