'use strict';

(() => {
  const F = window.GlideFlight;
  const $ = id => document.getElementById(id);
  const scene = window.GlideScene($('sky'));
  const prefix = 'glide.v1.';
  let persistent=true;
  function read(key) {
    try { return JSON.parse(localStorage.getItem(prefix + key)); }
    catch { return null; }
  }
  function write(key,value) {
    try {
      if (value == null) localStorage.removeItem(prefix + key);
      else localStorage.setItem(prefix + key, JSON.stringify(value));
    } catch { persistent=false;$('storage').hidden = false; }
  }
  function clock(seconds) {
    const n = Math.round(seconds*100);
    const two = i => String(i).padStart(2,'0');
    return two(Math.floor(n/6000))+':'+two(Math.floor(n/100)%60)+'.'+two(n%100);
  }
  const distance = n => (n/1000).toFixed(2)+' km';
  const modeLabel = m => m==='race'?'短程计时':'长途远征';
  let saved=F.restore(read('trip')), mode=saved?'trip':'race', readingInFlight=false;
  let raceBest=read('time'), high=read('points'), farthest=read('distance');
  if(!Number.isFinite(raceBest)||raceBest<=0) raceBest=null;
  if(!Number.isFinite(high)||high<0) high=0;
  if(!Number.isFinite(farthest)||farthest<0) farthest=0;
  const paints=['初阳','晴空','琥珀','暮星','碧潮','星轨'];
  // Low four bits: valley badges. High four bits: ridge distinctions.
  let album=read('album'), paint=read('paint'), selected=0;
  if(!Number.isInteger(album)||album<0||album>255)album=0;
  if(!Number.isInteger(paint)||paint<0||paint>=paints.length||!unlocked(paint))paint=0;
  globalThis.window?.ArcadeSolo?.track?.('action',()=>s);
  let s=F.create(), view, previous, last=null, lag=0, animation=0, flash=0, swoopUntil=0;
  let sound=read('sound')!==false, ac, output, wind, filter, stereo, warning=false;
  let drag=null, thrust=null;
  const keys=new Set();
  const input={x:0,y:0,boost:false};
  const stick=$('stick');

  function unlocked(i) {
    if(!i)return true;
    if(i===5)return (album&240)===240;
    return !!(album&(1<<(i-1)));
  }
  function badge(event) {
    const bit=1<<event.valley, before=album;
    album|=bit;
    if(event.ridge)album|=bit<<4;
    if(album===before)return '';
    write('album',album);
    if((album&240)===240)return '解锁星轨';
    if(!(before&bit))return '解锁'+paints[event.valley+1];
    return '获得金章';
  }
  function preview(i) {
    selected=i;
    const available=unlocked(i);
    const gold=F.regions.filter((v,k)=>album&(16<<k)).length;
    const count=F.regions.filter((v,k)=>album&(1<<k)).length;
    label('tag','远征徽章 '+count+' / 4　·　金章 '+gold+' / 4');
    label('headline','机翼涂装 · '+paints[i]);
    const requirement=i===5?'在四地的险峰线上分别完成一次目标':
      i?'完成「'+F.regions[i-1]+'」的任一航段目标':'';
    label('message',available?'已拥有。涂装只改变外观，飞行性能相同。':requirement+'即可解锁。');
    for(let j=0;j<paints.length;j++){
      const swatch=$('paint'+j);
      swatch.setAttribute('aria-pressed',String(j===i));
      swatch.classList.toggle('locked',!unlocked(j));
      const earned=j>0&&j<5&&(album&(16<<(j-1)));
      label('paint'+j,paints[j]+(earned?' ★':''));
      swatch.setAttribute('aria-label',paints[j]+(earned?'，金章':unlocked(j)?'，已拥有':'，未解锁'));
    }
    $('go').disabled=!available;
    label('go',!available?'尚未解锁':i===paint?'已装备，返回':'装备并返回');
    scene.preview($('sample'),selected);
  }

  function audio() {
    if(!sound || !window.AudioContext) return;
    try {
      if (!ac) {
        ac=new AudioContext();
        output=ac.createGain();output.connect(ac.destination);
        const buffer=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);
        const samples=buffer.getChannelData(0);
        for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
        const noise=ac.createBufferSource();
        noise.buffer=buffer; noise.loop=true;
        wind=ac.createGain();wind.gain.value=0;
        filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=460;
        noise.connect(filter).connect(wind);
        stereo=ac.createStereoPanner?.();
        if(stereo)wind.connect(stereo).connect(output);
        else wind.connect(output);
        noise.start();
      }
      if(ac.state==='suspended') ac.resume().catch(()=>{});
    } catch { ac=null;wind=null;output=null;stereo=null; }
  }
  function chime(notes,volume=.065) {
    if(!sound||!ac) return;
    notes.forEach((freq,i)=>{
      const o=ac.createOscillator(), gain=ac.createGain(), at=ac.currentTime+i*.082;
      o.frequency.value=freq;
      gain.gain.setValueAtTime(.0001,at);
      gain.gain.exponentialRampToValueAtTime(volume,at+.012);
      gain.gain.exponentialRampToValueAtTime(.0001,at+.37);
      o.connect(gain).connect(output);
      o.start(at);o.stop(at+.38);
    });
  }
  function soundButton() {
    $('audio').setAttribute('aria-pressed',String(sound));
    $('audio').title=sound?'关闭音效':'开启音效';
    $('mute').textContent=$('audio').title;
    if(output)output.gain.setTargetAtTime(sound?1:0,ac.currentTime,.02);
    if(!sound&&wind) wind.gain.setTargetAtTime(0,ac.currentTime,.03);
  }
  $('audio').onclick=$('mute').onclick=()=>{
    sound=!sound;write('sound',sound);soundButton();audio();chime([523,784]);
    $('audio').blur();
  };
  function select(m) {
    mode=m;
    const trip=m==='trip';
    $('race').setAttribute('aria-pressed',String(!trip));
    $('trip').setAttribute('aria-pressed',String(trip));
    $('record').textContent=trip ?
      '最高分　'+(high?high.toLocaleString():'暂无')+(saved?'　·　上次飞至 '+distance(saved.z):
        farthest?'　·　最远 '+distance(farthest):'　·　完成目标获得救援风羽') :
      '最佳用时　'+(raceBest?clock(raceBest)+'　·　'+F.medal(raceBest):'暂无　·　穿环减时');
    $('start').textContent=trip&&saved?'继续远征':'开始飞行';
    $('fresh').hidden=!trip||!saved;
  }
  function clear() {
    keys.clear();drag=null;thrust=null;stick.hidden=true;
    input.x=input.y=0;input.boost=false;
    $('burst').classList.remove('pressed');
  }
  function show(next) {
    clear();view=next;
    // Shared chat and notes can initiate a pause while acquiring focus.
    if(document.activeElement?.closest?.('#game'))document.activeElement.blur();
    $('game').dataset.view=next;
    $('home').hidden=next!=='home';
    $('hud').hidden=next!=='fly';
    $('overlay').hidden=next==='home'||next==='fly';
    $('pause').hidden=next!=='fly';
    $('logbook').hidden=$('help').hidden=$('back').hidden=next!=='home';
    $('audio').hidden=!$('overlay').hidden;
    window.ArcadeSolo?.active(next==='fly');
    if(next!=='fly'&&wind)wind.gain.setTargetAtTime(0,ac.currentTime,.04);
    last=null;lag=0;
    render();
  }
  function save() {
    if(s.mode==='trip'&&s.state==='flying'){
      saved={...s};write('trip',saved);
    }
  }
  function keepRecords(run=s) {
    if(run?.mode!=='trip')return;
    if(F.score(run)>high)write('points',high=F.score(run));
    if(run.z>farthest)write('distance',farthest=run.z);
  }
  function home() {
    keepRecords();
    s=F.create();select(mode);show('home');
  }
  function begin(resume=false) {
    audio();
    s=resume&&saved&&mode==='trip'?{...saved}:F.create(mode,Date.now());
    flash=0;swoopUntil=0;warning=false;scene.celebrate(null);save();
    $('game').dataset.mode=mode;
    $('mission').hidden=mode!=='trip';
    show('fly');chime([392,523,784]);
  }
  function panel(next,title,tag,msg,go,stats=[]) {
    $('panel').scrollTop=0;
    $('tag').textContent=tag;
    $('headline').textContent=title;
    $('message').textContent=msg;
    $('message').hidden=!msg;
    $('rules').hidden=next!=='rules';
    $('fleet').hidden=next!=='hangar';
    $('options').hidden=$('approach').hidden=next!=='paused';
    if(next!=='paused')$('plans').hidden=true;
    $('go').disabled=false;
    $('stats').replaceChildren();
    for (const [key,value] of stats) {
      const el=document.createElement('div'),v=document.createElement('b');
      el.textContent=key;v.textContent=value;el.append(v);$('stats').append(el);
    }
    $('go').textContent=go;
    $('retry').hidden=next!=='paused';
    $('leave').hidden=next==='rules';
    $('leave').textContent=next==='confirm'?'取消':'主菜单';
    show(next);
  }
  function direction(path){
    const angle=Math.atan2(path.y-path.h.y,path.h.x-path.x);
    return ['→','↘','↓','↙','←','↖','↑','↗'][(Math.round(angle*4/Math.PI)+8)%8];
  }
  function pauseCard() {
    const path=F.aim(s);
    const aim=path.ratio<=1?'已对准':direction(path)+' 调整方向';
    const leg=F.leg(s);
    const line=leg?leg.name+' · '+leg.weather+' · '+leg.stage+'　':'';
    $('approach').textContent=line+'下一环　'+Math.ceil(path.g.z-s.z)+' m　·　'+aim;
    const left=F.forecast(s,'wind');
    $('plans').hidden=!left;
    if(left){
      const plan=route=>{
        const {title,goal}=F.nextTask(s,route);
        const card=F.forecast(s,route);
        return (route==='wind'?'← 顺风':'→ 险峰')+' · '+(card.braid?'换位弯':card.name)+
          ' · '+card.weather+'　'+title+' ×'+goal;
      };
      label('planTitle','下一段 · '+left.stage+(left.toSummit?'　再过 '+left.toSummit+' 段冲顶':'　双接力'));
      label('planWind',plan('wind'));
      label('planRidge',plan('ridge'));
    }
    panel('paused','飞行暂停',modeLabel(mode),
      mode==='trip'?tripSummary()+(persistent?' 已保存，可从主菜单续飞。':' 仅本页可续飞，请勿刷新。'):
        '继续时保持当前速度与方向。','继续飞行',
      [['航程',distance(s.z)],['穿环',s.hits],['升力',Math.ceil(s.lift)]]);
  }
  function pause() {
    if(view!=='fly') return;
    save();
    pauseCard();
  }
  function tripSummary() {
    return '完成 '+s.tasks+' 个目标，风羽救援 '+s.rescues+' 次，飞越 '+s.ridges+' 段险峰。'+
      (s.relays?'接力成功 '+s.relays+' 次。':'');
  }
  function confirmReset() {
    previous=view;
    panel('confirm','重新出发？','长途远征','开始新航程会覆盖上一次的远征存档。','开始新航程');
  }
  function finish() {
    const race=mode==='race', won=s.state==='won';
    const value=race?F.result(s):F.score(s);
    const best=race?(won&&(!raceBest||value<raceBest)):value>high;
    if(!race){keepRecords();saved=null;write('trip',null);}
    if(best&&race)write('time',raceBest=value);
    const why=s.state==='sea'?'触及云海，提前抬升或借绿环爬升。':'升力耗尽，少用冲刺，多穿绿环。';
    const msg=won?'飞行 '+clock(s.time)+'，穿环共减 '+s.bonus.toFixed(2)+' 秒。'+
      (best?'':' 距个人最佳 '+(value-raceBest).toFixed(2)+' 秒。'):
      why+' 飞行 '+distance(s.z)+'。'+(race?'':tripSummary());
    panel('done',won?clock(value):race?'未能完赛':value.toLocaleString()+' 分',
      modeLabel(mode)+(won?'　·　'+F.medal(value):'')+(best?'　·　新纪录':won?'':'　·　航程结束'),msg,'再飞一次',
      [['穿环',s.next?s.hits+'/'+s.next:'0'],['精准',s.perfect],['最高连穿',s.best]]);
    chime(won||best?[523,659,784,1047]:[392,294,196]);
  }
  function primary() {
    switch(view){
      case 'home': begin(true);break;
      case 'rules':cancel();break;
      case 'hangar':
        if(unlocked(selected)){
          paint=selected;write('paint',paint);home();
        }
        break;
      case 'paused':audio();show('fly');break;
      case 'confirm':keepRecords(saved);begin();break;
      case 'done':begin();break;
    }
  }
  function cancel() {
    if((view==='confirm'&&previous==='paused')||(view==='rules'&&readingInFlight)){
      readingInFlight=false;
      pauseCard();
    } else home();
  }
  $('race').onclick=()=>select('race');
  $('trip').onclick=()=>select('trip');
  $('start').onclick=$('go').onclick=primary;
  $('fresh').onclick=confirmReset;
  $('pause').onclick=pause;
  $('leave').onclick=cancel;
  $('retry').onclick=()=>mode==='trip'?confirmReset():begin();
  $('help').onclick=$('manual').onclick=()=>{
    readingInFlight=view==='paused';
    panel('rules','飞行规则','云海滑翔','',readingInFlight?'返回暂停':'知道了');
    window.ArcadeSolo?.guide?.('#headline','#go');
  };
  $('logbook').onclick=()=>{
    panel('hangar','机翼涂装','远征徽章','选择涂装','装备并返回');
    preview(paint);
  };
  for(let i=0;i<paints.length;i++)$('paint'+i).onclick=()=>preview(i);
  window.addEventListener('blur',pause);
  window.addEventListener('arcade-pause',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.addEventListener('pagehide',pause);
  const controls=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','Space'];
  // Integrate the previous input up to each event as well as each frame.
  // Otherwise a quick press and release between two frames vanishes completely.
  function syncInput(e) {
    if(view==='fly' && last!==null && e.timeStamp>last && e.timeStamp-last<=150)
      advanceTo(e.timeStamp);
    return view==='fly';
  }
  window.addEventListener('keydown',e=>{
    if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented||
        e.target.closest?.('#arcade-chat,dialog,textarea,input,select,[contenteditable]'))return;
    const key=e.code;
    if (view==='fly'&&controls.includes(key)){
      e.preventDefault();
      if(!e.repeat&&syncInput(e))keys.add(key);
      return;
    }
    if(e.repeat) return;
    if(key==='Escape'||key==='KeyP') {
      if(view==='fly')pause();
      else if(view==='paused')primary();
      else if(key==='Escape'&&view!=='home')cancel();
    } else if(key==='Enter'&&!e.target.closest?.('button,a')&&view!=='confirm') primary();
  });
  window.addEventListener('keyup',e=>{
    if(keys.has(e.code)){syncInput(e);keys.delete(e.code);}
  });
  $('sky').addEventListener('pointerdown',e=>{
    if(view!=='fly'||drag||e.button!==0)return;
    e.preventDefault();$('sky').setPointerCapture(e.pointerId);
    const radius=F.clamp(Math.min(innerWidth,innerHeight)*.073,44,68);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,radius};
    stick.hidden=false;stick.style.left=drag.x+'px';stick.style.top=drag.y+'px';
    stick.firstElementChild.style.transform='none';
  });
  $('sky').addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id||!syncInput(e))return;
    // Float the centre along with long swipes. Reversing direction no
    // longer means dragging back through the entire distance travelled.
    const r=drag.radius;
    drag.x=F.clamp(drag.x,e.clientX-r,e.clientX+r);
    drag.y=F.clamp(drag.y,e.clientY-r,e.clientY+r);
    const curve=v=>{
      const u=Math.max(0,(Math.abs(v)-3)/(r-3));
      return Math.sign(v)*u*(.63+.37*u);
    };
    drag.dx=curve(e.clientX-drag.x);
    drag.dy=curve(drag.y-e.clientY);
    stick.style.left=drag.x+'px';stick.style.top=drag.y+'px';
    const scale=32/Math.max(1,Math.hypot(drag.dx,drag.dy));
    stick.firstElementChild.style.transform='translate('+drag.dx*scale+'px,'+(-drag.dy*scale)+'px)';
  });
  $('burst').addEventListener('pointerdown',e=>{
    if(view!=='fly'||thrust!==null||e.button!==0||!syncInput(e))return;
    e.preventDefault();thrust=e.pointerId;$('burst').setPointerCapture(thrust);
  });
  for(const kind of ['pointerup','pointercancel','lostpointercapture']){
    window.addEventListener(kind,e=>{
      if(e.pointerId!==drag?.id && e.pointerId!==thrust)return;
      syncInput(e);
      if(e.pointerId===drag?.id){drag=null;stick.hidden=true;}
      if(e.pointerId===thrust)thrust=null;
    });
  }
  function steer() {
    const held=(a,b)=>Number(keys.has(a)||keys.has(b));
    input.x=held('ArrowRight','KeyD')-held('ArrowLeft','KeyA')+(drag?.dx||0);
    input.y=held('ArrowUp','KeyW')-held('ArrowDown','KeyS')+(drag?.dy||0);
    input.boost=keys.has('Space')||thrust!==null;
  }
  function passed(e) {
    if(s.state!=='flying'){finish();return;}
    save();
    const prize=e.task?badge(e):'';
    if(e.rescue) {
      $('flash').textContent='风羽救援 · 继续飞行';
      scene.celebrate('lift');flash=s.time+1.65;
      chime([330,494,659,988]);return;
    }
    const miss=e.type==='miss';
    if(!miss)scene.celebrate(e.type);
    const kind={lift:'热气流',gold:'疾风',blue:'穿环',finish:'越岭',kite:'追风环'};
    $('flash').textContent=miss?'错过光环':(e.perfect?'精准 · ':'')+kind[e.type]+
      (mode==='race'?'  −'+e.bonus.toFixed(2)+' s':'  +'+e.points);
    if(e.route){
      const valley=F.regions[F.region(s)], leg=F.leg(s);
      $('flash').textContent=leg?leg.stage+' · '+leg.name+' · '+leg.weather:valley+' · '+F.routeNames[e.route]+'线';
    }
    if(s.chain)$('flash').textContent='接力 '+s.chain+' / 3　+'+e.points;
    if(e.relay)$('flash').textContent='接力成功　+1,200　升力 +12';
    if(e.task) $('flash').textContent=(prize||'目标达成')+'　+1,500';
    if(e.relay && e.task)$('flash').textContent=(prize||'目标达成')+' · 接力　+2,700';
    flash=s.time+(e.route||e.task||e.relay?1.5:1.05);
    const f=392*Math.pow(2,Math.min(12,s.combo)/12);
    chime(e.relay?[494,659,831,988,1319]:e.task?[523,659,784,1047]:
      s.chain?[494,659,s.chain===1?740:831]:e.route?[392,523,659,784]:
      miss?[233,196]:e.perfect||e.type==='gold'?[f,f*1.5,f*2]:[f,f*1.5]);
  }
  function label(id,text) {
    if($(id).textContent!==String(text)) $(id).textContent=text;
  }
  let displayedPass;
  function previewPass(path) {
    const left=F.forecast(s,'wind'), right=F.forecast(s,'ridge');
    if(displayedPass!==left){
      displayedPass=left;
      $('fork').dataset.forecast=String(!!left);
      const trace=card=>card.profile.map(([t,y])=>(120*t).toFixed(1)+','+((140-y)/5).toFixed(1)).join(' ');
      if(left){
        $('leftProfile').setAttribute('points',trace(left));
        $('rightProfile').setAttribute('points',trace(right));
      }
    }
    label('leftName','← 顺风 · '+(left?.braid?'换位弯':left?left.name:'宽环'));
    label('rightName','险峰 · '+(right?.braid?'换位弯':right?right.name:'环分双倍')+' →');
    label('leftInfo',left?left.stage+' · '+left.weather+' · 宽环':'');
    label('rightInfo',right?right.stage+' · '+right.weather+' · 双倍':'');
    const aligned=path.g.choice && path.ratio<=1;
    $('leftPass').classList.toggle('target',aligned && path.h.type==='lift');
    $('rightPass').classList.toggle('target',aligned && path.h.type==='gold');
  }
  function gauges(path) {
    const race=mode==='race', sector=Math.floor(s.next/F.gates);
    const {g,h,ratio}=path;
    const ready=s.dive>=F.diveDepth;
    const danger=s.y<22||s.lift<18;
    const leg=F.leg(s);
    label('mode',race?modeLabel(mode):(leg?leg.stage:'远征')+' · '+F.routeNames[s.route]);
    if(!race){
      const {title,goal}=F.task(s);
      label('objective',s.route==='classic'?'下一段开启目标':
        s.progress>=goal?(s.guard?'✓ 风羽护航':'✓ 风羽已使用'):title+' '+s.progress+'/'+goal);
      $('feather').classList.toggle('full',s.guard);
      $('feather').setAttribute('aria-label',s.guard?'风羽已备':'暂无风羽');
    }
    label('clock',race?clock(s.time):F.score(s).toLocaleString());
    label('bonus',race?'穿环减时 −'+s.bonus.toFixed(2)+' s':clock(s.time));
    label('speed',Math.round(s.speed*3.6));
    label('alt',Math.ceil(s.y));
    const liftLabel=s.turbo>0?'免费冲刺 '+(Math.ceil(s.turbo*10)/10).toFixed(1)+'s':
      s.draft>0?'热气流':s.boosting?'冲刺':input.boost&&s.lift<=5?'冲刺暂止':'';
    label('energy','升力 '+Math.ceil(s.lift)+(liftLabel?' · '+liftLabel:''));
    $('dive').hidden=s.dive<1 && s.time>=swoopUntil;
    $('dive').classList.toggle('ready',ready);
    label('action',s.time<swoopUntil?'掠风  +1.1 秒':ready?'↑ 拉起掠风':'俯冲 '+Math.floor(s.dive)+' / '+F.diveDepth+' m');
    $('charge').style.width=(s.time<swoopUntil?100:ready?100*s.pull/F.pullWindow:100*s.dive/F.diveDepth)+'%';
    label('region',F.regions[F.region(s)]+(race?'':' '+(sector+1)));
    label('distance',race?Math.ceil(F.length-s.z)+' m':distance(s.z));
    $('progress').style.width=100*F.clamp(race?s.z/F.length:(s.z-40)/(F.gates*F.spacing)-sector,0,1)+'%';
    $('fuel').style.width=s.lift+'%';
    $('fuel').style.background=s.lift<24?'#ff7051':'#6aefd8';
    label('streak','穿环 '+s.hits+(race?'/20':'')+'　连穿 '+s.combo+'　×'+Math.min(5,1+Math.floor(s.combo/3)));
    $('flash').hidden=s.time>=flash;
    const arrow=direction(path);
    const aligned=g.choice?(h.type==='gold'?'险峰线':'顺风线'):
      g.link===s.chain+1 && h.mark?'接力对准':ratio<=.42?'精准航线':'已对准';
    label('call',(ratio<=1?aligned:arrow+' 调整')+'　'+Math.ceil(g.z-s.z)+' m');
    const choose=!race && s.route!=='classic' && s.next%F.gates>=17 && !g.link &&
      (g.choice || (!danger&&!ready));
    $('fork').hidden=!choose;
    if(choose)previewPass(path);
    const rise=F.conditions(s).rise;
    const relay=g.link===s.chain+1;
    const flag=relay && g.holes.find(q=>q.mark);
    const aimFor=flag && g.holes.length>1 ? (flag.type==='gold'?'金环':'绿环') : '带旗环';
    const tip=s.y<22?'高度过低，向上抬升！':ready?'↑ 现在拉起，掠风加速！':s.lift<18?'升力不足，瞄准光环！':
      s.y>152?'接近限高，向下俯冲':Math.abs(s.x)>130?(s.x>0?'← 向左返回航道':'向右返回航道 →'):
      g.turn && relay?'换位接力 '+s.chain+'/3 · 跟随'+aimFor+'换边':
      g.turn?'换位弯 · 跟随同色光环换边':
      relay?'接力 '+s.chain+'/3 · 瞄准'+aimFor+'，连穿三旗补升力':
      g.drift?'追风环 · 对准星标，预判移动位置':
      g.holes.length>1?'分叉任选　绿色续航 · 金色加速':
      h.type==='lift'?'绿环补充升力，穿过后自动抬升':
      h.type==='finish'?(race?'终点线 · 全力冲刺':'越岭后进入下一片山谷'):
      s.time<6?'方向键或拖动飞行 · 菱形预示松手后的落点':
      h.type==='gold'?'金环赠送冲刺':s.time<10?'俯冲 15 米后拉起，触发掠风':
      race&&s.time<14?'按住空格或冲刺键，消耗升力加速':
      Math.abs(rise)>2.5?(rise>0?'上升气流 ↑':'下沉气流 ↓'):
      Math.abs(s.wind)>2?'侧风 '+(s.wind>0?'→ ':'← ')+Math.round(Math.abs(s.wind))+' m/s':
      leg?leg.name+' · '+leg.weather+(leg.stage==='休整'?' · 补足升力':''):'';
    $('hint').hidden=choose||!tip;label('hint',tip);
    $('burst').classList.toggle('pressed',s.boosting);
    if(danger&&!warning)chime([294,220]);warning=danger;
    if(wind&&sound){
      const airspeed=Math.hypot(s.speed,s.vy,s.vx-s.wind);
      wind.gain.setTargetAtTime(.03+airspeed*.0011,ac.currentTime,.12);
      filter.frequency.setTargetAtTime(airspeed*10+(s.boosting?380:0)+Math.max(-s.vy,0)*6,ac.currentTime,.09);
      if(stereo)stereo.pan.setTargetAtTime(F.clamp((s.wind-s.vx)*.008,-.42,.42),ac.currentTime,.1);
    }
  }
  function render() {
    const homeView=view==='home'||(view==='rules'&&!readingInFlight)||view==='hangar'||(view==='confirm'&&previous==='home');
    const path=homeView||s.state!=='flying'?null:F.aim(s);
    if(view==='fly')gauges(path);
    scene.draw(s,animation,homeView,path,paint);
  }
  function advanceTo(now) {
    if(last!==null && now<=last)return;
    const dt=last===null?0:Math.min(.12,(now-last)/1000);
    last=now;animation+=dt;
    if(view==='fly'){
      steer();lag+=dt;
      while(lag+1e-10>=F.step&&view==='fly'){
        lag-=F.step;
        const before=s.swoops, charged=s.dive>=F.diveDepth;
        const e=F.tick(s,input);
        if(s.swoops>before) {
          swoopUntil=s.time+1.1;
          chime([523,698,1047],.045);
        } else if(!charged && s.dive>=F.diveDepth)chime([880],.035);
        if(e)passed(e);
      }
    }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if(document.hidden||!['home','fly'].includes(view))return;
    if(view==='home'&&last!==null&&now-last<33)return;
    advanceTo(now);
    if(view==='home'||view==='fly')render();
  }
  function resize() {
    scene.resize(innerWidth,innerHeight,devicePixelRatio||1);
    if(view)render();
  }
  window.addEventListener('resize',resize);
  resize();soundButton();home();requestAnimationFrame(frame);
})();
