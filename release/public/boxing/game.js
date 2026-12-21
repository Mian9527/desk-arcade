'use strict';
(()=>{
  const E=window.Boxing,R=window.BoxingRing,$=id=>document.getElementById(id);
  const store=E.storage(()=>localStorage,()=>{$('warning').hidden=false});
  const profile=store.load();
  let audio;
  function save(){store.save(profile)}
  function unlock(){
    if(!profile.sound)return;
    try{
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{}
  }
  function tone(hz,to,duration,volume=.1,type='sine',delay=0){
    if(!profile.sound||!audio||audio.state!=='running')return;
    const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime+delay;
    osc.type=type;
    osc.frequency.setValueAtTime(hz,now);osc.frequency.exponentialRampToValueAtTime(to,now+duration);
    gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(volume,now+.005);
    gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
    osc.connect(gain);gain.connect(audio.destination);osc.start(now);osc.stop(now+duration+.01);
  }
  function bell(){
    [692,1041,1459,2100].forEach((f,i)=>tone(f,f*.99,.9,.13/(i+1)));
  }
  function soundText(){$('sound').textContent=profile.sound?'音效 开':'音效 关'}
  soundText();
  $('sound').onclick=()=>{
    profile.sound=!profile.sound;unlock();tone(530,850,.16);save();soundText();$('sound').blur();
  };
  globalThis.window?.ArcadeSolo?.track?.('sport',()=>s);
  let screen='home',selected=0,portrait=0,s,fx=[],intro=0,feedback='',until=0;
  let last=0,carry=0,queue=null,frame=0;
  let tapDir=0,tapTicks=0,guardTicks=0;
  const held=new Map(),pads=[...document.querySelectorAll('.pad button')];
  function resetInput(){
    held.clear();queue=null;tapTicks=guardTicks=0;
    for(const el of pads)el.classList.remove('down');
  }
  function show(next){
    screen=next;resetInput();carry=0;last=performance.now();
    const poster=['home','pick','career'].includes(next);
    $('poster').hidden=!poster;$('match').hidden=poster;
    $('pause').hidden=next!=='play';$('help').hidden=next==='play';
    $('shade').hidden=true;
    $('match').inert=$('poster').inert=document.querySelector('header').inert=false;
    window.ArcadeSolo?.active(next==='play');
  }
  const btn=(id,text,style='')=>'<button data-do="'+id+'" class="'+style+'">'+text+'</button>';
  const row=(...items)=>'<div class="row">'+items.join('')+'</div>';
  const tag=text=>'<div class="tag">'+text+'</div>';
  const stats=()=>'<div class="stats">耐久 <em>'+profile.training[0]+'</em>　回气 <em>'+profile.training[1]+'</em>　反击 <em>'+profile.training[2]+'</em>　/ 各 4 级</div>';
  function home(){
    show('home');portrait=0;
    $('bill').innerHTML=tag('夜港拳馆　 /　 单人对电脑')+
      '<h1>拳台<span>十二响</span></h1><p>蓝角陆鸣，今晚由你出拳。看准拳路，闪过再打。</p>'+
      row(btn('quick','快速陪练','primary'),btn('career',profile.stage===12?'冠军之路':profile.stage||profile.corner?'继续生涯':'十二响生涯','second'))+
      row(btn('pick','更换陪练　›','ghost'),'<span>对手 · '+E.rivals[selected].name+'　40 秒</span>')+
      '<div class="record"><span>陪练胜场<b>'+profile.quick+'</b></span><span>生涯最佳<b>'+profile.best+'/12</b></span><span>夺冠<b>'+profile.crowns+'</b></span></div>';
  }
  function pick(){
    show('pick');portrait=selected+1;
    const r=E.rivals[selected];
    $('bill').innerHTML=tag('自由陪练　 /　 0'+portrait+'　·　06')+
      '<h2>'+r.title+' · '+r.name+'</h2><p>'+r.tip+'</p>'+
      row(btn('prev','‹　上一位'),btn('next','下一位　›'))+
      '<div class="stats">单回合 40 秒　 /　 基础能力　 /　 不影响生涯</div>'+
      row(btn('quick','开始陪练','primary'),btn('home','返回主菜单','ghost'));
  }
  function career(){
    show('career');
    const n=profile.stage,r=E.rivals[n%6],c=profile.corner;
    portrait=n===12?0:n%6+1;
    const steps='<div class="steps">'+Array.from({length:12},(_,i)=>'<i class="'+(i<n?'won':i===n?'here':'')+'">'+(i+1)+'</i>').join('')+'</div>';
    $('bill').innerHTML=tag(n===12?'十二战全胜　 /　 夜港金腰带':(n<6?'新秀巡回赛':'精英再战 · 更快更强')+'　 /　 第 '+(n+1)+' 场')+
      '<h2>'+(n===12?'十二响冠军':r.title+' · '+r.name)+'</h2>'+steps+
      '<p>'+(n===12?'金腰带已到手。开启新赛季会重置训练，保留最佳成绩和夺冠次数。':r.tip)+'</p>'+stats()+
      (n===12?'':'<p>每场 3 回合，每回合 32 秒。胜场解锁训练，落败可再战。每回合结束自动保存。</p>')+
      (c?'<h3>已保存 · '+E.totals(c).join(' 比 ')+'　耐久 '+c.hp.join(' / ')+'</h3>':'')+
      row(n===12?btn('season','新赛季','primary'):profile.award?btn('train','选择训练','primary'):btn('fight',c?'续打第 '+(c.cards.length+1)+' 回合':'上台挑战','primary'),btn('home','返回主菜单','ghost'));
    if(profile.award)train();
  }
  function modal(kicker,title,content){
    $('shade').hidden=false;
    $('match').inert=$('poster').inert=document.querySelector('header').inert=true;
    $('panel').innerHTML=tag(kicker)+'<h2 id="heading">'+title+'</h2>'+content;
    $('panel').scrollTop=0;
    // A round can finish or the window can blur while the player is typing.
    if(!external())$('panel').querySelector('button:enabled')?.focus({preventScroll:true});
  }
  function train(){
    modal('生涯　 /　 胜场奖励','选择一项训练',
      '<p>本赛季永久生效。每项最多 4 级。</p>'+
      ['耐久上限 +6','体力回复每秒 +3.9','反击伤害 +2'].map((text,i)=>
        '<button class="up" data-do="up'+i+'" '+(profile.training[i]>=4?'disabled':'')+'>'+text+'<b>'+profile.training[i]+'/4</b></button>').join('')+
      row(btn('home','稍后选择','ghost')));
  }
  function help(){
    modal('拳馆手册　 /　 蓝角是你','先看距离，再出拳',
      '<p><b>A / D 或 ← →</b>　后撤 / 前进。走到“刺拳距离”按 J，贴近到“近身”再按 K。手机可按住方向，另一指点拳。</p>'+
      '<p><b>J 刺拳</b>　快，伤害 7，耗 12。<b>K 摆拳</b>　慢，伤害 15，耗 23。出拳中途无法取消，别抢在对方蓄力时硬拼。</p>'+
      '<p><b>按住空格格挡</b>　挡下伤害。对方提示条快满时再按可精准格挡。<b>L 闪身</b>　耗 18，避开约 0.35 秒内的拳。</p>'+
      '<p><b>反击 +6</b>　精准格挡、闪过或引诱对手近距离打空后，趁提示亮起出拳。黄条是体力，停手放下格挡可恢复。防御耗尽会破防。</p>'+
      '<p><b>判分</b>　彩条耐久归零立即落败。每回合伤害高者得 10 分，另一方 9 分，差 20 以上得 8 分，同伤害各 10 分。生涯局间各恢复 16 耐久，最终比总分，平局可再打。</p>'+
      '<p>P / Esc 暂停，B 随手记。暂停后手动继续。</p>'+row(btn('close','明白了','primary')));
    window.ArcadeSolo?.guide?.('#heading');
  }
  function pause(){
    if(screen!=='play')return;
    show('paused');pausedMenu();
  }
  function pausedMenu(){
    modal('已暂停　 /　 第 '+(s.cards.length+1)+' 回合','回到拳角',
      '<p>'+E.rivals[s.level%6].tip+'</p><p>'+(s.career?'返回菜单会保留已完成的回合。整场重打将从第一回合开始。':'本场为单回合陪练。')+'</p>'+
      row(btn('resume','继续比赛','primary'),btn('restart','整场重打'),btn('guide','玩法'),btn('home','返回主菜单','ghost')));
  }
  function launch(level,career){
    s=E.bout(level,career,profile);
    fx=[];intro=64;feedback='蓝角是你';until=45;
    show('play');paint();
  }
  function end(){
    E.record(profile,s);save();bell();
    show('bell');
    $('help').hidden=true;
    $('match').inert=true;
    $('tell').hidden=true;
    $('go').textContent=s.ko?'击倒！':'回合结束';
    $('go').hidden=false;
    setTimeout(scorecard,s.ko?850:550);
  }
  function scorecard(){
    const rest=s.phase==='rest',win=s.winner===0,draw=s.winner===2;
    show(rest?'rest':'end');
    if(win)[392,494,587,784].forEach((n,i)=>tone(n,n,.4,.1,'triangle',.17*i));
    const title=rest?'回合结束':draw?'平局':(s.ko?'击倒':'判分')+(win?'获胜':'落败');
    const [p,b]=s.fighters;
    const table='<table><thead><tr><th>回合</th><th>伤害 · 你 / 对手</th><th>判分</th></tr></thead><tbody>'+
      s.cards.map((pair,i)=>'<tr><td>'+(i+1)+'</td><td>'+pair.join(' / ')+'</td><td>'+(s.ko&&i===s.cards.length-1?'击倒':E.judge(pair).join(' ∶ '))+'</td></tr>').join('')+'</tbody></table>';
    const note=rest?'双方恢复 16 耐久并回满体力。下回合耐久 '+profile.corner.hp.join(' / ')+'。':
      win&&s.career?profile.stage===12?'十二声钟响，夜港金腰带归你！':'本场胜利已保存，可选择一次训练。':win?'漂亮！试试换个风格的对手。':E.rivals[s.level%6].tip;
    modal((s.career?'生涯第 '+(s.level+1)+' 场':'自由陪练')+'　 /　 '+E.rivals[s.level%6].name,title,
      table+'<h3>'+(s.ko?'耐久 '+p.hp+' ∶ '+b.hp:'总分 '+E.totals(s).join(' ∶ '))+'</h3><p>本回合命中 '+p.hits+' 拳，其中反击 '+p.counters+' 拳。</p><p>'+note+'</p>'+
      row(rest?btn('fight','下一回合','primary'):s.career&&win?btn('career',profile.stage===12?'领取金腰带':'胜场训练','primary'):btn(s.career?'fight':'quick','再战一场','primary'),
        !s.career?btn('pick','更换陪练'):'',btn('home','返回主菜单','ghost')));
  }
  function closeHelp(){
    if(screen==='paused')return pausedMenu();
    $('shade').hidden=true;$('poster').inert=document.querySelector('header').inert=false;
  }
  const actions={
    home,pick,career,train,guide:help,close:closeHelp,
    next(){selected=(selected+1)%6;pick()},
    prev(){selected=(selected+5)%6;pick()},
    season(){E.reset(profile);save();career()},
    quick(){launch(selected,false)},
    fight(){launch(profile.stage,true)},
    restart(){if(s.career){profile.corner=null;save()}launch(s.level,s.career)},
    resume(){show('play');intro=45;paint()}
  };
  document.querySelector('main').addEventListener('click',e=>{
    const id=e.target.closest('[data-do]')?.dataset.do;
    if(!id)return;
    unlock();tone(400,630,.075,.05);
    if(id.startsWith('up')){
      if(E.train(profile,Number(id.slice(2)))){save();career()}
    }else actions[id]();
  });
  $('pause').onclick=pause;
  $('help').onclick=help;
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  const otherControls='#arcade-chat,input,textarea,select,[contenteditable],[role=textbox],[role=dialog],dialog';
  function external(target){
    return document.hidden||document.querySelector('dialog[open]')||
      target?.closest?.(otherControls)||document.activeElement?.closest?.(otherControls);
  }
  // Both chat controls and the message field retarget focus to the shadow host.
  // Release buffered actions without opening a menu or moving focus out of chat.
  document.addEventListener('focusin',e=>{
    if(screen==='play'&&external(e.target))resetInput();
  });
  const keys={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyJ:'jab',KeyK:'hook',KeyL:'slip',Space:'guard'};
  function press(token,key){
    if(screen!=='play'||held.has(token))return;
    held.set(token,key);
    if(key==='left'||key==='right'){tapDir=key==='left'?-1:1;tapTicks=5}
    if(key==='guard')guardTicks=5;
    if(E.moves[key]&&intro<9)queue={move:key,ticks:s.fighters[0].act==='slip'?30:10};
    syncPad();
  }
  function release(token){if(held.delete(token))syncPad()}
  const down=k=>[...held.values()].includes(k);
  function syncPad(){for(const b of pads)b.classList.toggle('down',down(b.dataset.key))}
  window.addEventListener('keydown',e=>{
    if(screen!=='play'||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||
      e.isComposing||e.keyCode===229||external(e.target))return;
    if(e.target.closest?.('a,button')&&e.code==='Space')return;
    if(e.code==='KeyP'||e.code==='Escape'){if(!e.repeat)pause();e.preventDefault();return}
    if(!keys[e.code])return;
    e.preventDefault();
    if(!e.repeat){unlock();press(e.code,keys[e.code])}
  });
  window.addEventListener('keyup',e=>release(e.code));
  for(const b of pads){
    b.addEventListener('pointerdown',e=>{
      if(e.button!==0||screen!=='play'||document.querySelector('dialog[open]'))return;
      e.preventDefault();unlock();b.setPointerCapture(e.pointerId);
      press(e.pointerId,b.dataset.key);
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,e=>release(e.pointerId));
    b.addEventListener('contextmenu',e=>e.preventDefault());
  }
  function message(text,ticks=38){feedback=text;until=s.tick+ticks}
  function event(e){
    const type=e.type,me=e.i===0,f=s.fighters[e.i];
    if(type==='tired'){if(me)message('体力不足 · 停手');return}
    if(E.moves[type]){
      tone(type==='hook'?114:267,66,.14,.064,'triangle');
      return;
    }
    let label={parry:'精准挡',block:'格挡',break:'破防',miss:'落空',evade:'闪过'}[type];
    let x=f.x+(me?41:-41),color=me?'#55f2e8':'#ff7c62';
    if(e.value){
      label=(type==='counter'?'反击 ':type==='crush'?'破防 ':'')+'−'+e.value;
      x=s.fighters[1-e.i].x+(me?-37:37);
      tone(e.value>12?150:216,38,.26,.28,'triangle');tone(96,40,.18,.17);
      message((me?'命中 ':'受击 ')+label);
    }else if(type==='miss'||type==='evade'){
      tone(465,80,.21,.078,'triangle');if(me)message(label);
    }else{
      tone(480,123,.095,.09,'square');if(me)message(label);
    }
    if(type==='break'&&s.events.some(x=>x.type==='crush'))return;
    fx.push({label,x,y:185,age:0,color});
  }
  function tick(){
    if(intro){if(!--intro)bell();return}
    const p=s.fighters[0];
    const input={dir:tapTicks?tapDir:Number(down('right'))-Number(down('left')),guard:guardTicks>0||down('guard')};
    if(!s.freeze){if(tapTicks)tapTicks--;if(guardTicks)guardTicks--}
    if(queue&&!s.freeze){
      if(p.act==='idle'||p.act==='guard'||p.age+1>=p.length){input.move=queue.move;queue=null}
      else if(--queue.ticks<=0)queue=null;
    }
    fx=fx.filter(e=>++e.age<26);
    E.step(s,input);
    s.events.forEach(event);
    if(s.phase!=='fight'){paint();end()}
  }
  function paint(){
    R.render($('scene'),s,fx);
    const [p,b]=s.fighters,d=b.x-p.x;
    const text=(id,str)=>{if($(id).textContent!==String(str))$(id).textContent=str};
    text('enemy',E.rivals[s.level%6].name+' · 电脑');
    text('life',p.hp);text('otherlife',b.hp);
    for(const [id,num] of [['hp',p.hp/p.max],['energy',p.energy/100],['enemyhp',b.hp/b.max],['enemyenergy',b.energy/100]]){
      $(id).style.transform='scaleX('+num+')';
    }
    text('time',Math.ceil(s.time/60));
    text('round',s.career?'回合 '+(s.cards.length+Number(s.phase==='fight'))+'/3':'陪练 1/1');
    text('score','伤害 '+p.points+' ∶ '+b.points);
    text('range',d>295?'太远 · 前进':d>222?'刺拳距离':'近身 · 可摆拳');
    text('feedback',p.act==='break'?'破防！':p.counter?'反击！ J / K':until>s.tick?feedback:p.energy<18?'停手回气':p.act==='guard'?'格挡中':'黄条为体力');
    $('go').hidden=!intro&&screen!=='bell';
    if(intro)text('go',intro>20?'第 '+(s.cards.length+1)+' 回合':'开打！');
    $('tell').hidden=!!intro||b.wind<=b.age||screen==='bell';
    if(!$('tell').hidden){
      $('tell').classList.toggle('heavy',b.act==='hook');
      $('tell').firstElementChild.textContent=b.act==='hook'?'摆拳 · 闪身 / 后撤':'刺拳 · 格挡 / 闪身';
      $('tell').lastElementChild.style.transform='scaleX('+((b.age+1)/b.wind)+')';
    }
  }
  function loop(now){
    const elapsed=Math.max(0,now-last);last=now;
    if(screen==='play'){
      if(elapsed>800)pause();
      else{
        carry+=Math.min(elapsed,100);
        if(carry>=1000/60){
          while(carry>=1000/60&&screen==='play'){carry-=1000/60;tick()}
          if(screen==='play')paint();
        }
      }
    }else if(!$('poster').hidden&&(now-frame>=33)){
      R.portrait($('portrait'),portrait,now*.04);frame=now;
    }
    requestAnimationFrame(loop);
  }
  window.addEventListener('resize',()=>{if(s&&!$('match').hidden)paint()});
  home();requestAnimationFrame(loop);
})();
