'use strict';
(() => {
  const E=Darts,B=DartBoard,$=id=>document.getElementById(id);
  const panel=$('panel'),board=$('board');
  const titles={quick:'一轮速投',clock:'绕盘训练',match:'301 / 501',cup:'酒馆杯赛'};
  const memory=new Map();
  function read(k){
    if(memory.has(k))return memory.get(k);
    try{return localStorage.getItem('darts.'+k);}
    catch{$('warning').hidden=false;return null;}
  }
  function store(k,v){
    memory.set(k,v);
    try{
      if(v===null)localStorage.removeItem('darts.'+k);
      else localStorage.setItem('darts.'+k,v);
    }catch{$('warning').hidden=false;}
  }
  function readStats(){
    try{return E.stats(JSON.parse(read('stats')));}
    catch{return E.stats();}
  }
  const stats=readStats();
  const saved=mode=>E.restore(read(mode),mode);
  const save=()=>store(g.mode,g.phase==='end'?null:JSON.stringify(g));
  let sound=read('sound')!=='off',ac;
  const icon=k=>`<svg aria-hidden="true"><use href="#${k}"></use></svg>`;
  function audioLabel(){
    $('audio').innerHTML=icon(sound?'sound':'mute')+(sound?'音效开':'音效关');
    $('audio').setAttribute('aria-pressed',String(sound));
  }
  function unlock(){
    if(!sound)return;
    try{ac??=new AudioContext();if(ac.state==='suspended')ac.resume().catch(()=>{});}catch{}
  }
  function tone(hz,end,duration,gain,delay=0,wave='sine'){
    if(!sound||!ac)return;
    const at=ac.currentTime+delay,o=ac.createOscillator(),v=ac.createGain();
    o.type=wave;o.frequency.setValueAtTime(hz,at);o.frequency.exponentialRampToValueAtTime(end,at+duration);
    v.gain.setValueAtTime(.0001,at);v.gain.exponentialRampToValueAtTime(gain,at+.007);
    v.gain.exponentialRampToValueAtTime(.0001,at+duration);
    o.connect(v);v.connect(ac.destination);o.start(at);o.stop(at+duration);
  }
  function impact(){
    tone(248,62,.14,.35,0,'triangle');tone(1520,350,.045,.065,0,'triangle');
    if(g.bust){tone(195,98,.34,.13,.1);return;}
    const p=g.shots.at(-1),h=E.hit(p);
    if(g.phase!=='play'&&g.phase!=='turn'){
      if(E.won(g))[392,494,587,784].forEach((n,i)=>tone(n,n,.42,.115,.11+i*.103));
      else tone(264,132,.47,.12,.13);
    }else if(g.mode==='clock'?p.gain:h.n===25||h.score>=50)tone(810,955,.3,.09,.09);
  }
  $('audio').onclick=()=>{
    sound=!sound;store('sound',sound?'on':'off');audioLabel();unlock();tone(600,750,.12,.09);
  };
  globalThis.window?.ArcadeSolo?.track?.('sport',()=>g);
  let g=null,page='home',prior='home',pending=null;
  let config={points:301,vs:'cpu',level:1};
  let center={x:0,y:0},hold=null,flight=null,now=0,stamp=0,cpuAt=0,lastLift=null;
  let lastCenter=center;
  let routes=[],line=0;
  const keys=new Set();
  const cpu=()=>g?.player===1&&g.vs==='cpu';
  const human=()=>page==='play'&&g.phase==='play'&&!cpu()&&!flight;
  const rule=t=>`<div class="rule">${t}</div>`;
  const btn=(action,label,cls='ghost')=>{
    const title=titles[action];
    return `<button class="${cls}" data-act="${action}"${title?' aria-label="'+title+'"':''}>${label}</button>`;
  };
  const row=(...items)=>`<div class="row">${items.join('')}</div>`;
  const homeBtn=()=>btn('home','主菜单');
  function switchTo(name){
    page=name;
    keys.clear();hold=flight=null;
    $('pause').hidden=page!=='play';
    document.body.classList.toggle('play',page==='play');
    window.ArcadeSolo?.active(page==='play');
    $('toast').hidden=$('call').hidden=true;
    stamp=0;
  }
  function home(){
    switchTo('home');g=null;
    const desc=[
      '三镖冲分 · 最佳 '+stats.quick+' 分',
      '依次命中 1 至 20 和牛眼',
      '独练、同屏或电脑 · 双倍收尾',
      '三站挑战 · 自选对手与开局规则'
    ];
    panel.innerHTML=rule('英 式 酒 馆')+'<h1>飞镖</h1>'+
      E.modes.map((m,i)=>btn(m,icon(m)+`<strong>${titles[m]}<small>${saved(m)?'有存档 · 继续或重开':desc[i]}</small></strong>`,i?'menu':'menu primary')).join('')+
      '<footer>'+btn('help','玩法教学','')+btn('stats','本机战绩','')+'</footer>';
    redraw();
  }
  function tutorial(){
    prior=page;switchTo('help');
    panel.innerHTML=rule('新手课堂')+'<h2>第一镖</h2>'+
      `<div class="copy">
      <p><strong>瞄准</strong>　先试顶部的红色窄环 T20。金色虚线圈是建议点，白十字是准星，小亮点是预计落点。</p>
      <p><strong>出手</strong>　移到目标按住，力度条到中间绿区松手。约 0.68 秒居中，错过可等它回摆。轻了偏低，重了偏高。留意亮点左右晃动，按住仍能移动微调。</p>
      <p><strong>触控与键盘</strong>　触屏直接按住镖盘拖动，松手投出。方向键移动，Shift 慢移，空格按住再松开。Esc 暂停。</p>
      <p><strong>读盘</strong>　数字对应扇区，外窄环 D 双倍，内窄环 T 三倍。外牛 25，内牛 50，可作双倍。盘外 0 分。</p>
      <p><strong>减分赛</strong>　每轮最多三镖，恰好减到零且最后一镖为双倍才赢。负分、剩 1 或非双倍清零都算爆分，整轮作废。剩 40 打 D20。可点「换线」试其他双倍收尾。</p></div>`+
      row(btn('back','知道了','primary'));
    window.ArcadeSolo?.guide?.('#panel>h2');
    redraw();
  }
  function records(){
    switchTo('stats');
    const entries=[['累计投镖',stats.darts],['牛眼命中',stats.bulls],['速投轮数',stats.rounds],
      ['速投最佳',stats.quick+' 分'],['绕盘完成',stats.runs],['绕盘最少',stats.clock?stats.clock+' 镖':'—'],
      ['最高单轮',stats.high+' 分'],['最高结镖',stats.out+' 分'],['减分赛胜局',stats.wins+' / '+stats.legs],['酒馆夺杯',stats.cups]];
    panel.innerHTML=rule('个人纪录')+'<h2>本机战绩</h2><dl>'+
      entries.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')+
      '</dl><p>统计第一位玩家，减分赛含独练和杯赛。</p>'+row(homeBtn());
    redraw();
  }
  function start(mode){
    pending=saved(mode);
    if(!pending)return fresh(mode);
    switchTo('resume');
    panel.innerHTML=rule('已自动保存')+`<h2>${titles[mode]}</h2><p>${summary(pending)}</p>
      <p>重新开始将替换本模式的进度。</p>`+row(btn('fresh','重新开始'),btn('resume','继续游戏','primary'))+row(homeBtn());
  }
  function fresh(mode){
    if(mode==='match')return setup();
    newGame(mode);
  }
  function setup(){
    switchTo('setup');g=null;
    const group=(key,title,labels,values)=>`<div class="group"><h3>${title}</h3>`+
      row(...labels.map((label,i)=>`<button class="option" data-act="${key}:${values[i]}" aria-pressed="${values[i]===config[key]}">${label}</button>`))+'</div>';
    panel.innerHTML=rule('双倍收尾')+'<h2>减分赛</h2>'+
      group('points','起始分数',['301','501'],[301,501])+
      group('vs','对战方式',['单人独练','同屏轮流','挑战电脑'],['solo','local','cpu'])+
      (config.vs==='cpu'?group('level','电脑水平',E.rivals,[0,1,2]):'')+
      '<p>每轮最多三镖。先以双倍区正好清零者胜。<br>爆分退回本轮开始的分数。</p>'+
      row(homeBtn(),btn('start','开始比赛','primary'));redraw();
  }
  function resetAim(){lastCenter=center={x:0,y:0};lastLift=null;}
  function newGame(mode){
    g=E.create(mode,config);resetAim();save();showGame();
  }
  function summary(v){
    if(v.mode==='cup')return `第 ${v.stage+1} 站 · ${E.stops[v.stage]} · ${v.wins.join(' 比 ')}`;
    if(v.mode==='clock')return '下一靶 '+(v.target===21?'牛眼':v.target)+' · 已投 '+v.throws[0]+' 镖';
    if(v.mode==='quick')return '已投 '+v.shots.length+' 镖 · '+E.sum(v)+' 分';
    return v.points+' · 第 '+v.turn+' 轮 · 剩余 '+v.left.slice(0,v.vs==='solo'?1:2).join(' / ');
  }
  function route(){
    switchTo('route');
    const names=E.names[g.stage];
    panel.innerHTML=rule('酒馆杯赛 · 第 '+(g.stage+1)+' / 3 站')+
      `<h2>${E.stops[g.stage]}</h2>
      <p>301 → 501 → 501 三局两胜<br>本站 ${[301,501,501][g.stage]} 分 · ${g.stage===2?'三局两胜，逐局换先':'一局定胜负'} · ${g.stage===1?'对方':'你'}先手</p>
      <div class="group"><h3>挑选一位对手</h3>
      ${btn('regular',icon('quick')+'<strong>'+names[0]+' · 常规开局<small>直接计分，擅攻 T20，冲分快</small></strong>','route')}
      ${btn('double',icon('clock')+'<strong>'+names[1]+' · 双倍开局<small>双方先中双倍才计分，擅长双倍，冲分较慢</small></strong>','route')}</div>
      <p>都需双倍收尾。双倍开局的首个双倍也计分。<br>每过一站对手都会变强。整届${g.retry?'还可重赛一次':'已用完重赛机会'}。</p>`+row(homeBtn());
    redraw();
  }
  function name(i){
    if(g.vs==='local')return '玩家'+(i?'二':'一');
    if(i===0)return '你';
    return g.mode==='cup'?E.names[g.stage][Number(g.gate)]:'电脑 · '+E.rivals[g.level];
  }
  function shotList(){
    return '<div class="shots">'+[0,1,2].map(i=>{
      const p=g.shots[i];
      if(!p)return `<span class="${i===g.shots.length&&g.phase==='play'?'next':''}"><b>—</b><small>第 ${i+1} 镖</small></span>`;
      const h=E.hit(p);
      const v=g.mode==='clock'?(p.gain?'命中':'未中'):h.score+' 分';
      return `<span class="${i===g.shots.length-1?'last':''}"><b>${h.code}</b><small>${v}</small></span>`;
    }).join('')+'</div>';
  }
  function scoreboard(){
    if(g.mode==='quick')return `<div class="score"><div class="on">本轮得分<b>${E.sum(g)}</b><small>三镖总分 · 最高 180</small></div></div>`;
    if(g.mode==='clock')return `<div class="score"><div class="on">下一靶<b>${g.target===21?'牛眼':g.target}</b></div><div>累计镖数<b>${g.throws[0]}</b></div></div>`;
    return '<div class="score">'+g.left.slice(0,g.vs==='solo'?1:2).map((value,i)=>
      `<div class="${g.player===i?'on':''}">${name(i)}<b>${value}</b><small>${g.open[i]?'剩余分数':'等待双倍开局'} · ${g.throws[i]} 镖</small></div>`).join('')+'</div>';
  }
  function tip(){
    if(g.bust)return '<span class="bad">爆分 · 还原至 '+g.start+' 分</span>';
    if(g.mode==='clock')return '依次打 1 至 20，再打任意牛眼';
    if(g.phase==='turn')return '本轮得分　'+E.sum(g);
    if(g.mode==='quick')return '瞄准 T20 · 红色内窄环得 60 分';
    const label=!g.open[g.player]?'开局':E.checkout(g.left[g.player],3-g.shots.length).length?'结镖':'建议';
    return label+'　'+(routes[line]||E.plan(g)).join(' → ')+(routes.length>1?btn('line','换线','swap'):'');
  }
  function gamePanel(){
    line=0;
    routes=human()&&g.total&&g.open[g.player]?E.routes(g.left[g.player],3-g.shots.length):[];
    const t=g.mode==='cup'?E.stops[g.stage]+' '+g.wins.join('∶'):g.total?g.total+' 减分赛':titles[g.mode];
    const round=g.mode==='quick'?'三镖挑战':'第 '+g.turn+' 轮';
    let html=rule(t+' · '+round)+scoreboard()+shotList()+'<div class="tip">'+tip()+'</div>';
    if(g.phase==='turn'){
      html+='<p>'+name(g.player)+'本轮结束</p>'+row(btn('next',g.vs==='solo'?'下一轮':'换手 · '+name(1-g.player),'primary'));
    }else if(cpu()){
      html+='<p>'+name(1)+' 正在瞄准…</p>';
      cpuAt=now+860;
    }else{
      html+=`<p id="readout"></p><div id="power"><span id="pin"></span></div>
      <p>轻 · 偏低　　 <span class="good">绿区松手</span> 　　重 · 偏高</p>
      <button class="primary" id="fire">按住投镖</button>
      <p>在镖盘上按住，约 0.68 秒松手<br>方向键移动，空格蓄力，松开出镖</p>`;
    }
    panel.innerHTML=html;
    if($('fire'))wire($('fire'),false);
    $('call').hidden=g.mode!=='cup'&&g.mode!=='match';
    $('call').textContent=name(g.player)+' · '+(g.gate?'双倍开局':'常规开局')+' · 双倍收尾';
    $('toast').hidden=!g.shots.length;
    if(g.shots.length){
      const p=g.shots.at(-1),h=E.hit(p);
      const result=g.bust?'爆分':g.mode==='clock'?(p.gain?'命中':'未中'):!p.gain&&h.score?'未开局':h.score+' 分';
      $('toast').textContent=(h.score?h.code:'盘外')+' · '+result+(lastLift===null?'':Math.abs(lastLift)<=4?' · 力度准':lastLift>0?' · 偏重':' · 偏轻');
    }
  }
  function result(){
    switchTo('result');
    let heading=E.won(g)?'清零获胜':'对手获胜',detail='',score='';
    if(g.mode==='quick'){
      score=E.sum(g);
      heading=score===180?'满分三镖':score>=100?'破百好手':score>=60?'稳稳上靶':'再练一轮';
      detail='本机最佳 '+stats.quick+' 分 · 挑战三支 T20';
    }else if(g.mode==='clock'){
      heading='绕盘完成';score=g.throws[0];
      detail='共用镖数 · 最佳 '+stats.clock+' 镖 · 理想 21 镖';
    }else{
      if(g.vs==='local')heading=name(g.player)+'胜';
      score=g.throws[g.player];
      detail=name(g.player)+'用镖数 · '+g.start+' 分结镖';
      if(g.mode==='cup'){
        heading=({advance:'晋级下一站',retry:'本站失利',leg:name(g.player)+'赢下一局',end:E.won(g)?'捧起酒馆杯':'止步本站'})[g.phase];
        detail+='<br>'+E.stops[g.stage]+' · 局数 '+g.wins.join(' 比 ');
        if(g.phase==='retry')detail+='<br>可重赛本站一次，重新选择对手。';
      }
    }
    const action=({advance:'前往下一站',retry:'重赛本站',leg:'下一局'})[g.phase];
    panel.innerHTML=rule(titles[g.mode])+`<h2>${heading}</h2><div class="result">${score}</div><p>${detail}</p>`+
      shotList()+row(homeBtn(),action?btn('next',action,'primary'):btn('again',g.mode==='cup'?'再战一届':'再来一局','primary'))+
      (g.mode==='match'?row(btn('setup','更换赛制','')):'');
    redraw();
  }
  function showGame(){
    if(g.phase==='route')return route();
    if(!['turn','play'].includes(g.phase))return result();
    switchTo('play');gamePanel();redraw();
  }
  function pause(){
    if(page!=='play')return;
    switchTo('pause');save();
    panel.innerHTML=rule(titles[g.mode])+'<h2>已暂停</h2><p>'+summary(g)+'</p><p>进度已留在本机，未落盘的投镖不计。</p>'+
      row(btn('continue','继续游戏','primary'))+row(btn('help','玩法教学'),homeBtn());
    redraw();
  }
  $('pause').onclick=pause;
  panel.addEventListener('click',e=>{
    const action=e.target.closest('button')?.dataset.act;
    if(!action)return;
    unlock();tone(420,260,.06,.08);
    if(E.modes.includes(action))return start(action);
    if(action.includes(':')){
      const [k,v]=action.split(':');config[k]=k==='vs'?v:Number(v);setup();return;
    }
    switch(action){
      case 'home':home();break;
      case 'stats':records();break;
      case 'help':tutorial();break;
      case 'back':if(prior==='pause'){page='play';pause();}else home();break;
      case 'fresh':fresh(pending.mode);break;
      case 'resume':
        g=pending;
        if(g.mode==='match')config={points:g.points,vs:g.vs,level:g.level};
        resetAim();showGame();break;
      case 'start':newGame('match');break;
      case 'setup':setup();break;
      case 'line':
        if(human()&&!hold&&routes.length>1){
          line=(line+1)%routes.length;
          panel.querySelector('.tip').innerHTML=tip();
        }
        break;
      case 'again':newGame(g.mode);break;
      case 'regular':case 'double':E.choose(g,action==='double');save();resetAim();showGame();break;
      case 'continue':showGame();break;
      case 'next':E.next(g);save();if(g.vs!=='solo')resetAim();else lastLift=null;showGame();break;
    }
  });
  function aimAt(p){
    center={x:E.clamp(p.x,-206,206),y:E.clamp(p.y,-206,206)};
  }
  function charge(id,touch){
    if(!human()||hold)return;
    unlock();hold={id,touch,at:now};
    $('toast').hidden=true;
  }
  function launch(p){
    flight={p,at:now,f:0};
    hold=null;keys.clear();$('toast').hidden=true;
    tone(880,145,.18,.065,0,'triangle');
  }
  function release(id){
    if(!human()||!hold||hold.id!==id)return;
    const p=E.throwPoint(center,now,now-hold.at);
    lastCenter=center;
    lastLift=p.lift;launch(p);
  }
  function wire(el,aim){
    el.addEventListener('contextmenu',e=>e.preventDefault());
    el.addEventListener('pointerdown',e=>{
      if(!human()||hold||e.button!==0||!e.isPrimary)return;
      e.preventDefault();
      if(aim)aimAt(B.coords(e));
      else if(Math.hypot(center.x,center.y)>180)center=lastCenter;
      el.setPointerCapture(e.pointerId);charge(e.pointerId,aim&&e.pointerType!=='mouse');
    });
    if(aim)el.addEventListener('pointermove',e=>{
      if(!human()||!e.isPrimary||hold&&hold.id!==e.pointerId)return;
      if(hold||e.pointerType==='mouse')aimAt(B.coords(e));
    });
    el.addEventListener('pointerup',e=>release(e.pointerId));
    for(const ev of ['pointercancel','lostpointercapture'])
      el.addEventListener(ev,e=>{if(hold?.id===e.pointerId)hold=null;});
  }
  wire(board,true);
  const arrows=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];
  function ignored(e){
    return e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog')||document.querySelector('dialog[open]')||e.isComposing||e.ctrlKey||e.metaKey||e.altKey;
  }
  window.addEventListener('keydown',e=>{
    if(ignored(e)||page!=='play')return;
    if(e.code==='Escape'){e.preventDefault();pause();return;}
    if(!human())return;
    if(e.code==='Space'&&!e.target.closest?.('a,button:not(#fire)')){
      e.preventDefault();if(!e.repeat)charge('key',false);
    }else if(arrows.includes(e.code)||e.key==='Shift'){
      e.preventDefault();keys.add(e.code);
    }
  });
  window.addEventListener('keyup',e=>{
    keys.delete(e.code);
    if(e.code==='Space'&&hold?.id==='key'){
      if(ignored(e))hold=null;
      else{e.preventDefault();release('key');}
    }
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  function cursor(){
    const actual=E.throwPoint(center,now,hold?now-hold.at:680);
    const h=E.hit(actual);
    const msg=(hold?'预计落点':'当前瞄准')+'　'+(h.score?h.code+' · '+h.score+' 分':'盘外');
    if($('readout').textContent!==msg)$('readout').textContent=msg;
    $('pin').style.left=(hold?actual.power*100:0)+'%';
    if($('pin').hidden!==!hold)$('pin').hidden=!hold;
    return {center,actual,held:!!hold,route:routes[line]};
  }
  function redraw(){
    B.resize();
    B.render(g,human()?cursor():null,flight,hold?.touch);
  }
  function tick(t){
    requestAnimationFrame(tick);
    if(page!=='play'||g.phase!=='play')return;
    const dt=stamp?Math.min(60,t-stamp):0;stamp=t;now+=dt;
    if(flight){
      flight.f=Math.min(1,(now-flight.at)/225);
      if(flight.f>=1){
        if(cpu())E.playCPU(g);else E.dart(g,flight.p);
        flight=null;
        E.record(stats,g);store('stats',JSON.stringify(stats));save();impact();showGame();return;
      }
    }else if(cpu()){
      if(now>=cpuAt)launch(E.computer(g));else return;
    }else if(keys.size){
      const v=(keys.has('ShiftLeft')||keys.has('ShiftRight') ? .027 : .14)*dt;
      aimAt({x:center.x+(keys.has('ArrowRight')-keys.has('ArrowLeft'))*v,
        y:center.y+(keys.has('ArrowDown')-keys.has('ArrowUp'))*v});
    }
    B.render(g,human()?cursor():null,flight,hold?.touch);
  }
  new ResizeObserver(redraw).observe(board);
  audioLabel();home();requestAnimationFrame(tick);
})();
