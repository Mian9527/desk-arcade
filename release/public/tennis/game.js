'use strict';
(()=>{
  const T=Tennis,$=id=>document.getElementById(id),canvas=$('court'),view=stadium(canvas,T);
  const panel=$('panel'),cache=new Map();
  const read=key=>{
    if(!cache.has(key)){
      try{cache.set(key,localStorage.getItem('tennis.'+key))}
      catch{$('warning').hidden=false}
    }
    return cache.get(key);
  };
  function write(key,value){
    cache.set(key,value);
    try{
      if(value==null)localStorage.removeItem('tennis.'+key);
      else localStorage.setItem('tennis.'+key,value);
    }catch{$('warning').hidden=false}
  }
  const stat=key=>Math.max(0,Math.min(999999,Number(read(key))|0));
  let sound=read('sound')!=='off',music;
  function unlock(){
    if(!sound)return;
    try{
      music??=new (window.AudioContext||window.webkitAudioContext)();
      if(music.state==='suspended')music.resume().catch(()=>{});
    }catch{}
  }
  function tone(freq,end,duration=.13,delay=0,volume=.07){
    if(!sound||!music)return;
    try{
      const t=music.currentTime+delay,o=music.createOscillator(),g=music.createGain();
      o.type='triangle';o.frequency.setValueAtTime(freq,t);
      o.frequency.exponentialRampToValueAtTime(end,t+duration);
      g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
      o.connect(g).connect(music.destination);o.start(t);o.stop(t+duration);
    }catch{}
  }
  const soundText=()=>$('sound').textContent=sound?'音效 开':'音效 关';
  $('sound').onclick=()=>{sound=!sound;write('sound',sound?'on':'off');soundText();unlock();tone(480,720)};
  soundText();
  globalThis.window?.ArcadeSolo?.track?.('sport',()=>m);
  let court=0,level=0,m=null,active=false,clock=0,last=0,debt=0,finishAt=0;
  function choose(id,n){
    [...$(id).children].forEach((el,i)=>{
      el.setAttribute('aria-pressed',String(i===n));
      el.onclick=()=>{if(id==='courts')court=i;else level=i;choose(id,i)};
    });
  }
  choose('courts',court);choose('levels',level);
  const keys=new Set(),pending=[null,null],touches=new Map(),stick={x:0,y:0};
  let mouse=null,stickId=null,walk=null;
  const moves=[['KeyA','KeyD','KeyW','KeyS'],['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']];
  const shots=[['KeyF','KeyG','KeyH'],['KeyJ','KeyK','KeyL']];
  const kinds=['drive','drop','lob'];
  const names={drive:'平击',drop:'放短',lob:'挑高',volley:'凌空截击',serve:'发球'};
  const solo=()=>T.computer(m);
  const who=i=>i===0?(solo()?'你':'一号'):solo()?T.courts[m.court].rival:'二号';
  function zero(){
    keys.clear();pending.fill(null);touches.clear();stick.x=stick.y=0;
    stickId=mouse=walk=null;
    $('stick').firstElementChild.style.transform='';
    document.querySelectorAll('.pressed').forEach(el=>el.classList.remove('pressed'));
  }
  function running(on){
    active=on;zero();last=performance.now();debt=0;
    if(on)canvas.focus({preventScroll:true});
    window.ArcadeSolo?.active(on);
  }
  function popup(top,title,body,actions){
    const box=$('content');
    box.innerHTML='<div class="eyebrow">'+top+'</div><h2 id="headline">'+title+'</h2>'+body;
    actions.forEach(([name,fn,cls],i)=>{
      const btn=document.createElement('button');btn.innerHTML=name;
      btn.className=cls??(i?'':'hot');
      btn.onclick=()=>{panel.close();fn()};
      box.append(btn);
    });
    if(!panel.open)panel.showModal();
    box.querySelector('button').focus({preventScroll:true});
  }
  panel.addEventListener('cancel',e=>{e.preventDefault();if(!m)panel.close()});
  function home(){
    running(false);m=null;
    $('match').hidden=true;$('pause').hidden=true;$('home').hidden=false;
    const saved=T.restore(read('cup'));
    $('resume').hidden=!saved;
    if(saved)$('resume').innerHTML='继续杯赛 <small>第 '+(saved.court+1)+' 站 · '+saved.games.join(' ∶ ')+'</small>';
    $('record').textContent='快赛胜场 '+stat('wins')+'　 /　 夺杯 '+stat('cups')+'　 /　 最长回合 '+stat('best')+' 拍';
  }
  function controls(){
    const k=(name,label)=>'<div>'+label+'<kbd>'+name+'</kbd></div>';
    $('keys').innerHTML=solo()?'<h3>近端 · 你的球拍</h3>'+k('W A S D','移动 / 瞄准')+
      k('J / 空格','发球 / 平击')+k('K','稳发 / 放短')+k('L','挑高')+
      '<p>按住击球自动追球，同时按左右选边。向前压到网前可截击。</p>':
      '<h3>一号 · 近端</h3>'+k('W A S D','移动 / 瞄准')+k('F　G　H','平击 / 短 / 高')+
      '<h3 class="second">二号 · 远端</h3>'+k('方向键','移动 / 瞄准')+k('J　K　L','平击 / 短 / 高')+
      '<p>按住击球自动追球，左右选边。放短键可稳发。</p>';
    $('touch').hidden=!solo();
  }
  function instructions(back){
    popup('场边指导','三拍上手',
    '<p><b>① 看圈发球</b>　亮圈在斜对面发球区内时按 J 或空格，红圈出界。K 稳发，连续失误两次丢分。接发必须等落地，系统会帮你等。</p>'+
    '<p><b>② 按住挥拍</b>　方向键或 WASD 移动。按住 J 自动追球，配合左右打向两边。K 放短，L 挑高。回球后按前进上网，抢在落地前平击就是截击。长回合双方会减速。二跳前没接到就失分。</p>'+
    '<p><b>③ 调动对手</b>　底线对手怕短球，网前对手怕挑高。鼠标点己方跑位，按住对方场地瞄准，左键平击、右键短球、中键挑高。手机用摇杆和击球键。</p>'+
    '<p><b>同屏</b>　一号 WASD ＋ F/G/H，二号方向键 ＋ J/K/L，依次为平击、放短、挑高。双方按画面方向移动。</p>'+
    '<p><b>赛制</b>　抢七先到 7 分且领先 2 分，首分后每两分换发。短盘每局 15、30、40，平分后净胜两分。先赢 3 局，2 比 2 抢七。杯赛连闯三站，输球可重试本站，每分保存。Esc 暂停。</p>',
    [[back?'返回暂停':'知道了',back?pauseMenu:()=>{}]]);
    window.ArcadeSolo?.guide?.('#headline');
  }
  function pauseMenu(){
    popup('比赛暂停','歇一拍', '<p>'+(m.mode==='cup'?'杯赛已记录到上一次得分或发球失误。':'手动继续后从当前球路恢复。')+'</p>',
      [['继续比赛',()=>running(true)],['查看玩法',()=>instructions(true)],['重新开始',restart],['返回菜单',home]]);
  }
  function pause(){
    if(!active)return;
    running(false);pauseMenu();
  }
  function restart(){start(T.create(m.mode,m.court,m.level))}
  function saveCup(){if(m.mode==='cup'&&m.winner===null)write('cup',T.save(m))}
  function start(match){
    unlock();m=match;clock=0;finishAt=0;
    $('home').hidden=true;$('match').hidden=false;$('pause').hidden=false;
    $('call').hidden=true;
    const place=T.courts[m.court];
    $('venue').textContent=place.name;$('surface').textContent=place.note+'　/　'+(m.mode==='cup'||m.mode==='set'?'先赢 3 局':'净胜 2 分');
    $('format').textContent=m.mode==='cup'?'巡回杯　/　0'+(m.court+1)+'　共三站':solo()?'抢七快赛　/　'+['新秀','高手','王牌'][m.level]:'同屏双人　/　'+(m.tie?'抢七':'短盘');
    $('coach').textContent=solo()?'对手 · '+place.rival+'　'+place.style:'每分后松开按键，留意发球方。箭头标记表示已准备挥拍。';
    $('compact').innerHTML=solo()?'<b>'+place.name+' · '+place.note+'</b>按住击球自动追球，左右瞄准。回球时向前推可上网截击。每分后松开重新按。<br>'+place.rival+' · '+place.style:
      '<b>共用键盘</b>一号 WASD ＋ F/G/H，二号方向键 ＋ J/K/L。按住自动追球，左右选边。';
    controls();saveCup();running(true);tone(440,660);
    score();indicator();view.draw(m,clock,[],[{},{}]);
    window.scrollTo(0,0);
  }
  $('quick').onclick=()=>start(T.create('quick',court,level));
  $('resume').onclick=()=>{const saved=T.restore(read('cup'));if(saved)start(saved)};
  $('cup').onclick=()=>{
    const saved=T.restore(read('cup'));
    popup('三场地杯赛','从柳岸到海湾',
      '<p>01　柳岸草场　·　低弹快滑<br>02　陶山红土　·　高弹慢速<br>03　海湾硬地　·　快球抢网</p><p>每站先拿 3 局，2 比 2 抢七。每分自动保存，输球可重试本站。</p>'+
      (saved?'<p>已有第 '+(saved.court+1)+' 站的进度。重新出发将覆盖存档。</p>':''),
      [...(saved?[['继续杯赛',()=>start(saved)]]:[]),[saved?'覆盖存档并重新出发':'开始第一站',()=>start(T.create('cup'))],['返回菜单',home]]);
  };
  $('duo').onclick=()=>popup('同屏双人　/　共用键盘','选择赛制',
    '<p><b>近端一号</b>　WASD 移动，F / G / H 击球<br><b>远端二号</b>　方向键移动，J / K / L 击球</p><p>三键依次是平击、放短和挑高。按住自动追球，左右选边。首键发球，第二键稳发。</p>',
    [['抢七决胜 <small>先到 7 分</small>',()=>start(T.create('duo',court)),'choice hot'],
      ['短盘对决 <small>先赢 3 局</small>',()=>start(T.create('set',court)),'choice'],['返回菜单',home]]);
  $('help').onclick=()=>{if(!m)instructions(false);else if(active){running(false);instructions(true)}};
  $('pause').onclick=pause;
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  window.addEventListener('pagehide',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  function result(){
    const cup=m.mode==='cup',win=m.winner===0,more=cup&&win&&m.court<2;
    const finish=cup&&win&&!more;
    const score=m.mode==='quick'||m.mode==='duo'?m.points.join(' ∶ '):m.games.join(' ∶ ')+(m.tie?'（抢七 '+m.points.join(' ∶ ')+'）':'');
    popup(T.courts[m.court].name+'　/　'+score,finish?'三站全胜，捧杯！':more?'晋级下一站':solo()?(win?'赢下比赛！':'惜败，再战一场'):who(m.winner)+'获胜',
      '<p>总得分　'+m.won.join(' ∶ ')+'　　最长回合　'+m.best+' 拍</p>'+
      (more?'<p>下一站 · '+T.courts[m.court+1].name+'　'+T.courts[m.court+1].note+'</p>':''),
      [[more?'进入下一站':cup&&!win?'重试本站':'再来一场',()=>more?start(T.restore(read('cup'))):finish?start(T.create('cup')):restart()],['返回菜单',home]]);
  }
  function score(){
    const pts=T.label(m);
    $('near').textContent=(T.server(m)===0?'● ':'')+who(0);
    $('far').textContent=who(1)+(T.server(m)===1?' ●':'');
    $('a').textContent=pts[0];$('b').textContent=pts[1];
    const set=m.mode==='cup'||m.mode==='set';
    $('gamesa').textContent=set?m.games[0]+' 局':'';
    $('gamesb').textContent=set?m.games[1]+' 局':'';
    $('stage').textContent=(m.mode==='cup'?'第 '+(m.court+1)+' 站':T.courts[m.court].name)+' · '+(m.tie?'抢七':'短盘');
    $('state').textContent=T.situation(m);
    $('count').textContent=m.rally+' 拍　最佳 '+m.best;
    if(m.phase==='serve')$('action').textContent=who(m.server)+' · '+(m.faults?'二发':'一发')+'　'+T.courts[m.court].note;
  }
  function indicator(){
    const h=$('hint');
    if(m.phase!=='serve'){if(h.textContent)h.textContent='';return}
    const cpu=solo()&&m.server===1,ok=T.serveAim(m).ok;
    const s=cpu?'对方发球 · 按住击球，左右选边':(m.faults?'二发 · ':'')+
        (!ok?'红圈出界 · 等待或稳发':solo()?($('touch').offsetWidth?'点击球发球 · 放短稳发':'J 发球 · K 稳发 · 按住接球'):m.server?'二号发球 · J 平击 / K 稳发':'一号发球 · F 平击 / G 稳发');
    if(h.textContent!==s)h.textContent=s;
    h.classList.toggle('out',!cpu&&!ok);
  }
  function handle(e){
    if(e.type==='bounce'){tone(195,70,.11,0,.05);return}
    if(e.type==='hit'){
      pending[e.i]=null;
      $('action').textContent=who(e.i)+' · '+names[e.kind]+'　'+e.speed+' km/h';
      tone(e.kind==='drop'?470:320,90,.15,0,.14);tone(1280,390,.045,0,.03);
    }
    if(e.type==='ready')$('call').hidden=true;
    if(e.type==='fault'||e.type==='point'){
      zero();saveCup();
      $('call').hidden=false;
      $('call').textContent=e.type==='fault'?e.reason+' · 二发':e.reason+'　'+who(e.i)+(e.game?'拿下！':'得分');
      if(e.type==='point'){
        if(m.best>stat('best'))write('best',String(m.best));
        tone(494,494,.2);tone(740,740,.24,.1);
      }else tone(220,110,.27);
      if(m.phase==='end'){
        running(false);$('pause').hidden=true;finishAt=performance.now()+750;
        if(m.winner===0&&m.mode==='quick')write('wins',String(stat('wins')+1));
        if(m.mode==='cup'){
          if(m.winner===0&&m.court===2){write('cup',null);write('cups',String(stat('cups')+1))}
          else write('cup',T.save(T.create('cup',m.court+(m.winner===0?1:0))));
        }
        [523,659,784,1047].forEach((n,i)=>tone(n,n,.34,.25+i*.105));
      }
    }
    score();
  }
  function buffer(i,hit){
    const a=input(i);
    pending[i]={hit,aim:i===0&&mouse?mouse.aim:a.x,end:clock+.45};
  }
  function blocked(e){
    return e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('#arcade-chat,input,select,textarea,dialog,[contenteditable=true]')||document.querySelector('dialog[open],[aria-modal="true"]:not([hidden])');
  }
  window.addEventListener('keydown',e=>{
    if(!active||blocked(e))return;
    const k=e.code;
    if(k==='Escape'){e.preventDefault();pause();return}
    if(k==='Space'&&e.target.closest?.('button,a'))return;
    if(!moves.flat().includes(k)&&!shots.flat().includes(k)&&k!=='Space')return;
    e.preventDefault();if(e.repeat)return;
    keys.add(k);unlock();
    const i=solo()||shots[0].includes(k)||k==='Space'?0:1;
    const kind=k==='Space'?'drive':kinds[shots.flat().indexOf(k)%3];
    if(kind)buffer(i,kind);
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  function capture(el,e){
    e.preventDefault();el.setPointerCapture(e.pointerId);unlock();
  }
  for(const el of document.querySelectorAll('[data-hit]')){
    el.onpointerdown=e=>{
      if(!active)return;
      capture(el,e);touches.set(e.pointerId,el.dataset.hit);
      buffer(0,el.dataset.hit);el.classList.add('pressed');
    };
    el.onlostpointercapture=e=>{touches.delete(e.pointerId);el.classList.remove('pressed')};
  }
  function drag(e){
    if(stickId!==e.pointerId)return;
    const r=$('stick').getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
    const len=Math.max(24,Math.hypot(x,y));
    stick.x=Math.abs(x)<7?0:x/len;stick.y=Math.abs(y)<7?0:y/len;
    $('stick').firstElementChild.style.transform='translate('+stick.x*23+'px,'+stick.y*23+'px)';
  }
  $('stick').onpointerdown=e=>{if(active){capture($('stick'),e);stickId=e.pointerId;drag(e)}};
  $('stick').onpointermove=drag;
  $('stick').onlostpointercapture=e=>{if(stickId===e.pointerId){stickId=null;stick.x=stick.y=0;$('stick').firstElementChild.style.transform=''}};
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    if(!active||!solo())return;
    capture(canvas,e);
    const pos=view.world(e);
    if(pos.y>0&&m.phase==='play'&&e.button===0){walk=pos;return}
    const hit=e.button===2?'drop':e.button===1?'lob':'drive';
    walk=null;mouse={hit,aim:pos.x/3.55,id:e.pointerId};buffer(0,hit);
  };
  canvas.onpointermove=e=>{
    if(mouse?.id===e.pointerId){
      mouse.aim=view.world(e).x/3.55;
      if(pending[0])pending[0].aim=mouse.aim;
    }
  };
  canvas.onlostpointercapture=e=>{if(mouse?.id===e.pointerId)mouse=null};
  function input(i){
    if(i&&solo())return {};
    const held=j=>Number(keys.has(moves[i][j])||solo()&&keys.has(moves[1][j]));
    const x=held(1)-held(0)||(!i?stick.x:0),y=held(3)-held(2)||(!i?stick.y:0);
    let hit=kinds.find((_,n)=>keys.has(shots[i][n])||solo()&&keys.has(shots[1][n]));
    if(!i)hit=mouse?.hit||[...touches.values()].at(-1)||hit||(keys.has('Space')?'drive':null);
    let aim=!i&&mouse?mouse.aim:x;
    if(pending[i]?.end>clock){
      if(!hit&&!x)aim=pending[i].aim;
      hit=pending[i].hit;
    }
    return {x,y,hit,aim,to:!i?walk:null};
  }
  function animate(now){
    if(active){
      debt+=Math.max(0,Math.min((now-last)/1000,.08));last=now;
      const inputs=[input(0),input(1)],events=[];
      while(active&&debt>=T.dt){
        debt-=T.dt;clock+=T.dt;
        T.step(m,inputs);
        for(const e of m.events.splice(0)){handle(e);events.push(e)}
      }
      indicator();view.draw(m,clock,events,inputs);
    }else if(finishAt&&now>=finishAt){finishAt=0;result()}
    requestAnimationFrame(animate);
  }
  home();requestAnimationFrame(animate);
})();
