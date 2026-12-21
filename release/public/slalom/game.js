'use strict';
(()=>{
  const E=window.Slalom,$=id=>document.getElementById(id);
  const render=window.SnowScene($('snow'));
  const set=(id,text)=>{$(id).textContent=text};
  const show=(id,on)=>{$(id).hidden=!on};
  const sec=t=>t.toFixed(2)+' 秒';
  function clock(t){
    const ticks=Math.round(t*100);
    return Math.floor(ticks/6000)+':'+(ticks%6000/100).toFixed(2).padStart(5,'0');
  }
  const delta=t=>Math.abs(t)<.005?'持平':(t>0?'慢 ':'快 ')+sec(Math.abs(t));
  function warn(msg){set('storage',msg);show('storage',true)}
  const profile=E.openSave(()=>window.localStorage),save=profile.save;
  if(profile.bad)warn('已跳过损坏的存档内容');
  if(!profile.readable)warn('无法读取存档，本次仅在内存中保存');
  function persist(){
    if(!profile.write())warn('本机无法写入，进度仅在本页保留');
    else show('storage',false);
  }

  let audio,wind;
  function unlock(){
    if(!save.sound)return;
    try{
      if(!audio){
        audio=new (window.AudioContext||window.webkitAudioContext)();
        const source=audio.createBufferSource(),buffer=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
        const samples=buffer.getChannelData(0);
        for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
        source.buffer=buffer;source.loop=true;
        const filter=audio.createBiquadFilter();
        filter.frequency.value=690;
        wind=audio.createGain();wind.gain.value=0;
        source.connect(filter).connect(wind).connect(audio.destination);source.start();
      }
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{audio=null;wind=null}
  }
  function tone(f,d=.13,delay=0,type='sine'){
    if(!audio||!save.sound)return;
    const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+delay;
    o.type=type;o.frequency.value=f;
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.115,t+.012);
    g.gain.exponentialRampToValueAtTime(.0001,t+d);
    o.connect(g).connect(audio.destination);o.start(t);o.stop(t+d+.01);
  }
  function volume(v){
    if(wind)wind.gain.setTargetAtTime(save.sound?v:0,audio.currentTime,.05);
  }
  function soundLabel(){
    set('sound',save.sound?'音效 开':'音效 关');
    $('sound').setAttribute('aria-pressed',save.sound);
  }
  $('sound').onclick=()=>{
    save.sound=!save.sound;soundLabel();persist();unlock();volume(0);tone(740);
    $('sound').blur();
  };
  soundLabel();

  globalThis.window?.ArcadeSolo?.track?.('sport',()=>s);
  let phase='home',s,first,ghost,count,acc,lastFrame,flash=0,animation;
  const keys=new Set(),pointers=new Map(),pads=Array.from(document.querySelectorAll('[data-input]'));
  const mapping={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'tuck',KeyW:'tuck',ArrowDown:'brake',KeyS:'brake',Space:'brake'};
  function held(action){
    for(const k of keys)if(mapping[k]===action)return true;
    for(const a of pointers.values())if(a===action)return true;
    return false;
  }
  function stance(){return held('brake')?-1:held('tuck')?1:0}
  function refreshPads(){for(const el of pads)el.classList.toggle('held',held(el.dataset.input))}
  const racing=()=>phase==='race'||phase==='count';
  function clear(){keys.clear();pointers.clear();refreshPads()}
  function state(next){
    clear();phase=next;
    cancelAnimationFrame(animation);
    window.ArcadeSolo?.active(next==='race');
    if(!racing())volume(0);
    show('pause',racing());show('home',next==='home');
    show('snow',next!=='home');show('race',racing());
  }
  function hideCard(){
    show('shade',false);
    for(const el of document.querySelectorAll('main>header,#home,#race'))el.inert=false;
  }
  function card(kicker,title,items,actions){
    const focusOutside=document.activeElement?.closest?.('#arcade-chat,dialog');
    set('eyebrow',kicker);set('heading',title);
    $('body').replaceChildren();$('actions').replaceChildren();
    for(const item of items){
      if(typeof item!=='string'){$('body').append(item);continue}
      const el=document.createElement('p');el.textContent=item;$('body').append(el);
    }
    actions.forEach(([label,fn],i)=>{
      const b=document.createElement('button');b.textContent=label;
      if(!i)b.className='primary';
      b.onclick=fn;$('actions').append(b);
    });
    for(const el of document.querySelectorAll('main>header,#home,#race'))el.inert=true;
    show('shade',true);$('shade').scrollTop=0;
    if(!focusOutside)$('card').focus({preventScroll:true});
  }
  function home(){
    hideCard();state('home');
    const h=save.hill,info=E.hills[h],track=E.course(h);
    const short=E.replay(track,save.best[E.key(track)]),pair=E.cupRuns(save,h);
    set('hill',info.name);set('difficulty',info.rank);set('desc',info.tip);
    set('shortrecord',short?'最佳 '+sec(E.total(short)):'12 门 · '+track.length+' 米');
    set('longrecord',pair?'最佳 '+sec(E.score(pair).t):'30 + 32 门 · 自动保存');
    set('ghost','个人轨迹　'+(save.ghost?'开':'关'));
    $('ghost').setAttribute('aria-pressed',save.ghost);
    const a=save.tour;
    show('resume',!!a);
    if(a)set('resume','继续杯赛 · '+E.hills[a.hill].name+' · 第 '+a.round+' 轮'+(a.current?'　'+Math.floor(a.current.length/E.hz)+' 秒':''));
  }
  $('prev').onclick=()=>{save.hill=(save.hill+2)%3;persist();home()};
  $('next').onclick=()=>{save.hill=(save.hill+1)%3;persist();home()};
  $('ghost').onclick=()=>{save.ghost=!save.ghost;persist();home()};

  function snapshot(){
    if(s?.track.round&&!s.done){
      save.tour={hill:s.track.hill,round:s.track.round,current:s.inputs,first:first?.inputs??null};
      persist();
    }
  }
  function enter(){
    hideCard();unlock();state('count');
    document.activeElement?.blur();
    count=2.099;acc=0;lastFrame=performance.now();flash=0;
    $('callout').className='big';$('callout').style.color='';set('callout','3');
    tone(440);draw();animation=requestAnimationFrame(frame);
  }
  function launch(h,round,inputs='',roundOne=null){
    first=roundOne;
    const track=E.course(h,round);
    s=E.replay(track,inputs);
    ghost=E.replay(track,save.best[E.key(track)]);
    save.hill=h;
    snapshot();enter();
  }
  function resume(){
    const a=save.tour;
    launch(a.hill,a.round,a.current,a.round===2?E.replay(E.course(a.hill,1),a.first):null);
  }
  $('resume').onclick=resume;
  $('quick').onclick=()=>launch(save.hill,0);
  $('cup').onclick=()=>{
    if(!save.tour)return launch(save.hill,1);
    const a=save.tour;
    card('两轮杯赛','已有未完赛程',[
      E.hills[a.hill].name+'第 '+a.round+' 轮尚未结束。新开杯赛会替换这份进度，保留个人最佳成绩。'
    ],[['继续杯赛',resume],['新开 · '+E.hills[save.hill].name,()=>launch(save.hill,1)],['返回',home]]);
  };
  function restart(){launch(s.track.hill,s.track.round,'',first)}
  function pause(){
    if(!racing())return;
    state('paused');snapshot();
    pausedCard();
  }
  function pausedCard(){
    card(E.hills[s.track.hill].name+'　/　'+label(),'已暂停',[
      '已滑过 '+s.results.length+' / '+s.track.gates.length+' 门　用时 '+sec(s.raw)+'　罚时 +'+s.penalty+' 秒',
      s.track.round?'返回菜单后可继续本轮。重滑只会重置本轮。':'短局返回菜单后将结束本次计时。'
    ],[['继续滑行',enter],['重滑本轮',restart],['滑雪教学',help],['返回菜单',home]]);
  }
  function help(){
    const inGame=racing()||phase==='paused';
    if(racing())pause();
    const back=()=>{
      if(!inGame)return home();
      pausedCard();
    };
    card('滑雪教学　/　1 人','提前换刃，切入下一弯',[
      '自动下滑。按住 ← → 或 A / D 压刃，松手回正。也可按住屏幕下方按钮。惯性会带你继续侧滑，抵达目标前就要松手或反压。',
      '看上方横条，把白针移进绿门。雪板中心过线才算通过。金色在下一弯一侧，切中会加速，连续切弯可延长加速。碰杆罚 1 秒，漏门罚 3 秒。',
      '直线按 ↑ / W 收身提速，转向会变钝。急弯按 ↓ / S 或空格刹车。陡坡加速，蓝冰打滑，粉雪减速却更好转向。靠近边界会减速。',
      '短局在铜牌线内完赛即胜。杯赛两轮用时与罚时相加，首轮失利仍可追回。杯赛会自动保存。紫线是本机同赛道最佳轨迹，赛后拖动滑条逐门对比。',
      'P 或 Esc 暂停，切走页面也会暂停。点「继续滑行」重新倒数。'
    ],[['知道了',back]]);
    window.ArcadeSolo?.guide?.('#heading');
  }
  $('help').onclick=help;$('pause').onclick=pause;

  function graph(){
    const wrap=document.createElement('div'),canvas=document.createElement('canvas');
    canvas.width=920;canvas.height=190;canvas.setAttribute('aria-label','从左至右为起点到终点的滑行轨迹');
    const range=document.createElement('input'),readout=document.createElement('small');
    range.type='range';range.min=1;range.max=s.results.length;range.value=s.results.length;
    range.setAttribute('aria-label','选择对比门号');
    const c=canvas.getContext('2d'),X=d=>10+900*d/s.track.length,Y=x=>95+7*x;
    function path(run,col){
      c.strokeStyle=col;c.lineWidth=5;c.beginPath();
      run.path.forEach((p,i)=>c.lineTo(X(i*2),Y(p.x)));c.stroke();
    }
    function paint(){
      const idx=Number(range.value)-1;
      c.clearRect(0,0,920,190);
      s.track.gates.forEach((g,i)=>{
        c.fillStyle=i===idx?'#ffdb4633':'#ffffff0d';c.fillRect(X(g.d)-9,0,18,190);
        c.fillStyle=i===idx?'#ffdb46':'#8faabe';c.fillRect(X(g.d)-4,Y(g.x-g.w),8,14*g.w);
      });
      if(ghost)path(ghost,'#cd82ff');path(s,'#62f7df');
      const hit=s.results[idx],old=ghost?.results[idx];
      c.fillStyle='#ffdb46';c.beginPath();c.arc(X(s.track.gates[idx].d),Y(hit.x),8,0,7);c.fill();
      readout.textContent='第 '+(idx+1)+' 门 · '+hit.kind+' · '+sec(hit.t)+(old?' · 比原最佳'+delta(hit.t-old.t):'');
    }
    range.oninput=paint;paint();
    wrap.append(ghost?'青线 本次　紫线 原最佳　·　拖动逐门对比':'青线 本次　·　拖动查看各门成绩',canvas,range,readout);
    return wrap;
  }
  const label=()=>s.track.round?'杯赛第 '+s.track.round+' 轮':'短局计时';
  function finish(){
    state('finish');
    const {hill,round}=s.track,record=E.record(save,s);
    const runs=first?[first,s]:[s],score=E.score(runs);
    let cupBest=false;
    if(round===1)save.tour={hill,round:2,first:s.inputs,current:''};
    if(round===2)cupBest=E.finishCup(save,first,s);
    persist();
    const details=['滑行 '+sec(s.raw)+'　罚时 +'+s.penalty+' 秒　切弯 '+s.results.filter(v=>v.kind==='切弯').length+' 次',
      '碰杆 '+s.results.filter(v=>v.cost===1).length+' 次　漏门 '+s.results.filter(v=>v.cost===3).length+' 次'+
      (ghost?'　比原最佳'+delta(E.total(s)-E.total(ghost)):''),graph()];
    if(round===1){
      const left=score.limits[2]+E.course(hill,2).limits[2]-score.t;
      details.unshift(left<E.course(hill,2).length/32?'已超出追赶范围，可重滑首轮或继续挑战个人纪录。':'第二轮用时含罚时不超过 '+sec(left)+' 可获铜牌。');
    }else{
      if(first)details.unshift('第一轮 '+sec(E.total(first))+'　第二轮 '+sec(E.total(s))+(cupBest?'　杯赛新纪录':''));
      details.push('金牌 '+score.limits[0]+' 秒　银牌 '+score.limits[1]+' 秒　铜牌 '+score.limits[2]+' 秒');
    }
    const title=(round===1?'首轮完赛':score.title)+'　'+sec(score.t);
    const actions=round===1?[['开始第二轮',resume],['重滑首轮',restart]]:[['再来一局',()=>launch(hill,round?1:0)]];
    card(E.hills[hill].name+'　/　'+label()+(record?'　·　本轮新纪录':''),title,details,[...actions,['返回菜单',home]]);
    (round===1||score.won?[523,659,784,1047]:[392,330,262]).forEach((n,i)=>tone(n,.25,i*.115));
  }
  function announce(text,color){
    set('callout',text);$('callout').style.color=color;flash=.84;
  }
  function tick(){
    const hit=E.step(s,Number(held('right'))-Number(held('left')),stance());
    if(hit){
      if(hit.cost){tone(140,.26,0,'triangle');announce(hit.kind+'  +'+hit.cost+' 秒','#ff897b')}
      else if(s.combo){
        tone(784);tone(988+Math.min(6,s.combo)*40,.18,.075);
        announce('切弯加速'+(s.combo>1?' ×'+s.combo:''),'#ffdc3a');
      }else{tone(660);announce('通过','#96ffed')}
    }
    if(s.done){draw();finish()}
    else if(s.track.round&&(hit||s.tick%180===0))snapshot();
  }
  function draw(){
    const track=s.track,n=s.results.length,g=track.gates[n],part=track.sections[s.section];
    const st=stance();
    render(s,save.ghost?ghost:null,st,s.tick/E.hz);
    set('mode',label()+'　+'+s.penalty+' 秒');
    set('timer',clock(E.total(s)));
    const limit=first?E.score([first,s]).limits[2]-E.total(first):track.limits[2];
    set('target',(first?'铜牌剩余 ':track.round?'本轮参考 ':'铜牌 ')+sec(Math.max(0,limit)));
    set('surface',E.snow[part.type].name+'　'+part.slope+'°');
    set('velocity',Math.round(s.speed*3.6));
    set('stance',Math.abs(s.x)>10?'边雪减速':s.boost?'切弯加速':st<0?'刹车':st>0?'收身':Math.abs(s.lean)>.2?(s.lean<0?'左压刃':'右压刃'):'滑行');
    set('gate',g?'门 '+(n+1)+' / '+track.gates.length:'终点');
    set('range',Math.ceil((g?.d??track.length)-s.d)+' m');
    $('pin').style.left=((s.x+12)/24*100)+'%';
    show('window',!!g);
    if(g){
      $('window').style.left=((g.x-g.w+12)/24*100)+'%';
      $('window').style.width=g.w/12*100+'%';
      $('cut').style.left=g.side>0?'64.5%':'3.5%';
    }
    const next=track.sections[s.section+1];
    const split=n&&ghost&&save.ghost?'比最佳'+delta(s.results[n-1].t-ghost.results[n-1].t):g?'白针入绿门 · 金区加速':'全速冲线';
    set('split',next&&next.d-s.d<23?Math.ceil(next.d-s.d)+' 米后 · '+E.snow[next.type].name+' '+next.slope+'°':split);
    $('progress').firstElementChild.style.width=s.d/track.length*100+'%';
  }
  function frame(now){
    if(!racing())return;
    const dt=Math.min(.1,Math.max(0,(now-lastFrame)/1000));lastFrame=now;
    if(phase==='count'){
      const prev=Math.ceil(count/.7);
      count-=dt;
      if(count<=0){
        phase='race';window.ArcadeSolo?.active(true);
        $('callout').className='';announce('出发！','#ffde4a');tone(880,.25);
      }else if(prev!==Math.ceil(count/.7)){set('callout',Math.ceil(count/.7));tone(440)}
    }else{
      acc+=dt*E.hz;
      while(acc>=1&&racing()){acc--;tick()}
      if(!racing())return;
      flash-=dt;
      if(flash<=0)set('callout','');
      volume(.038+.125*Math.abs(s.lean)+s.speed*.002+(stance()<0?.12:0));
    }
    draw();animation=requestAnimationFrame(frame);
  }

  for(const el of pads){
    el.addEventListener('pointerdown',e=>{
      if(!racing()||e.button!==0)return;
      e.preventDefault();el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,el.dataset.input);refreshPads();
    });
    const up=e=>{pointers.delete(e.pointerId);refreshPads()};
    for(const event of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(event,up);
    el.oncontextmenu=e=>e.preventDefault();
  }
  window.addEventListener('keydown',e=>{
    if(!racing()||e.defaultPrevented||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||
      e.target.closest?.('#arcade-chat,textarea,input,select,button,a,[contenteditable],dialog,[role=dialog]')||
      document.querySelector('dialog[open]'))return;
    if(['KeyP','Escape'].includes(e.code)){
      if(!e.repeat){e.preventDefault();pause()}
      return;
    }
    if(!mapping[e.code])return;
    e.preventDefault();keys.add(e.code);refreshPads();
  });
  window.addEventListener('keyup',e=>{if(keys.delete(e.code))refreshPads()});
  for(const event of ['arcade-pause','blur','pagehide'])window.addEventListener(event,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('resize',()=>{if(s&&!$('snow').hidden)draw()});
  home();
})();
