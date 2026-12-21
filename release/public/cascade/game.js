'use strict';
(() => {
  const C=Cascade, $=id=>document.getElementById(id);
  const sheet=$('sheet'), field=$('field');
  let storage;
  try{storage=window.localStorage}catch{}
  const profile=C.read(storage);
  globalThis.window?.ArcadeSolo?.track?.('puzzle',()=>state);
  let state,dir=1,swapped=false,mode='home',busy=false,token=0,hover=-1;
  let audio,backAction,feedback='';
  function warn(message){
    $('warning').hidden=false;
    $('warning').textContent=message;
  }
  if(profile.warning)warn('存档异常，已忽略不可用的记录');
  function save(){
    if(!C.write(storage,profile))warn('本机未能保存，进度仅在本页有效');
  }
  function soundLabel(){
    $('audio').textContent=profile.sound?'音效开':'音效关';
  }
  function note(freq,delay=0,length=.17,volume=.055){
    if(!profile.sound)return;
    try{
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const now=audio.currentTime+delay;
      const osc=audio.createOscillator(),gain=audio.createGain();
      osc.type='sine';
      osc.frequency.setValueAtTime(freq,now);
      osc.frequency.exponentialRampToValueAtTime(freq*.97,now+length);
      gain.gain.setValueAtTime(.0001,now);
      gain.gain.exponentialRampToValueAtTime(volume,now+.008);
      gain.gain.exponentialRampToValueAtTime(.0001,now+length);
      osc.connect(gain).connect(audio.destination);
      osc.start(now);osc.stop(now+length+.01);
    }catch{}
  }
  function chime(n){
    const f=[330,392,494,587,659,784,988,1175][Math.min(7,n-1)];
    note(f,0,.4);note(f*2.02,.03,.23,.023);note(f*1.5,.09,.32,.04);
  }
  $('audio').onclick=()=>{profile.sound=!profile.sound;soundLabel();save();note(660)};
  const point=C.cells.map(({x,y})=>[56*x,56*y]);
  const hex='M-24 -46Q-27 -46 -29 -42L-52 -4Q-54 0 -52 4L-29 42Q-27 46 -24 46H24Q27 46 29 42L52 4Q54 0 52 -4L29 -42Q27 -46 24 -46Z';
  const glazes=[
    ['#ffbe7e','#fc5a39','#a91f32','M0 13Q-17-7 0-28Q17-7 0 13M-4 16Q-29 17-29-10Q-12-4-4 16M4 16Q29 17 29-10Q12-4 4 16M-23 19H23Q0 29-23 19'],
    ['#98ffdf','#18b9a4','#00616c','M-17 12Q-34-19 23-24Q28 17-10 18L-20 27L-24 23L12-15Z'],
    ['#fff7ad','#ffbc2e','#c6540e','M0-28L5-16H-5ZM0 28L5 16H-5ZM28 0L16 5V-5ZM-28 0L-16 5V-5ZM20-20L15-9L9-15ZM-20-20L-15-9L-9-15ZM20 20L15 9L9 15ZM-20 20L-15 9L-9 15ZM-12 0A12 12 0 1 0 12 0A12 12 0 1 0-12 0'],
    ['#9beaff','#3689ec','#263c97','M-29 8C-10 3-14-26 9-22Q24-19 22-5Q14-16 5-6Q-2 5 23 4Q7 16-6 7Q-16 3-29 8M-27 16Q-14 7 1 14Q13 21 28 10Q16 28-2 21Q-14 15-27 16'],
    ['#f4c9ff','#b275e9','#652779','M0-30L7-9L28 0L7 9L0 30L-7 9L-28 0L-7-9ZM18-26L20-20L26-18L20-16L18-10L16-16L10-18L16-20Z']
  ];
  const translate=(x,y)=>'translate('+x+' '+y+')';
  const use=(id,x=0,y=0,scale=1)=>'<use href="#'+id+'" transform="'+translate(x,y)+' scale('+scale+')"/>';
  function defs(){
    return '<defs><linearGradient id="rim" x2=".2" y2="1"><stop stop-color="#ffe598"/><stop offset=".45" stop-color="#a56336"/><stop offset=".7" stop-color="#f8af55"/><stop offset="1" stop-color="#6d3927"/></linearGradient>'+
    '<radialGradient id="pit"><stop stop-color="#1c4750"/><stop offset="1" stop-color="#081924"/></radialGradient>'+
    '<g id="slot"><path d="'+hex+'" fill="#061721" stroke="#376067" stroke-width="2"/><path d="'+hex+'" transform="scale(.87)" fill="#102c37" stroke="#04141e" stroke-width="3"/><path d="M0-7L4 0L0 7L-4 0Z" fill="#386069"/></g>'+
    glazes.map(([a,b,c,d],i)=>'<linearGradient id="g'+i+'" x2=".25" y2="1"><stop stop-color="'+a+'"/><stop offset=".47" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></linearGradient>'+
      '<g id="gem'+(i+1)+'"><path d="'+hex+'" fill="#030e16" transform="translate(0 3)"/><path d="'+hex+'" stroke="#40232a" fill="url(#rim)"/>'+
      '<path d="'+hex+'" transform="translate(0 -3) scale(.9)" fill="url(#g'+i+')" stroke="'+a+'" stroke-width="2"/>'+
      '<path d="'+hex+'" transform="translate(0 -3) scale(.77)" fill="none" stroke="#fff4bf" opacity=".54"/>'+
      '<path d="M-41-8L-22-40H21L30-26Q-13-32-41-8" fill="white" opacity=".34"/>'+
      '<path d="'+d+'" transform="translate(0 -1)" fill="'+(i===2?'#9c410b':'#fff9d3')+'"/></g>').join('')+'</defs>';
  }
  const ring=Array.from({length:6},(_,i)=>'<g transform="rotate('+60*i+')"><path d="M-189-336H189M-178-329H178" stroke="#ffbf66" opacity=".7"/><path d="M-46-336L-16-344L0-338L16-344L46-336L16-328L0-334L-16-328Z" fill="#ffd387"/><circle cx="-190" cy="-329" r="7" fill="url(#rim)"/></g>').join('');
  field.innerHTML=defs()+'<g id="wheel"><path d="M-200-346H200L400 0L200 346H-200L-400 0Z" fill="url(#pit)" stroke="url(#rim)" stroke-width="8" stroke-linejoin="round"/>'+ring+
    point.map(([x,y])=>use('slot',x,y)).join('')+'</g><g id="tiles"></g><g id="effects"></g>';
  const tiles=$('tiles'),effects=$('effects'),wheel=$('wheel');
  function paint(board){
    tiles.innerHTML=board.map((c,i)=>c?use('gem'+c,...point[i]):'').join('');
    effects.innerHTML='';
    wheel.removeAttribute('transform');
  }
  function gem(c){
    return '<svg viewBox="-56 -54 112 108" role="img" aria-label="'+C.colors[c]+'">'+use('gem'+c)+'</svg>';
  }
  function pattern(recipe){
    const line=[[10,28],[26,19],[42,10]],tri=[[15,25],[31,25],[23,11]];
    const dots=recipe==='line'?line:recipe==='tri'?tri:[...line,...tri.map(([x,y])=>[x+39,y])];
    return '<svg viewBox="0 0 '+(recipe==='both'?84:52)+' 38" aria-hidden="true">'+dots.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="7" fill="#7eeace"/>').join('')+'</svg>'+C.recipes[recipe];
  }
  const lanes=C.columns.map((col,i)=>{
    const btn=document.createElement('button');
    btn.innerHTML='<span>'+(i+1)+'</span>';
    btn.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')aim(i)});
    btn.addEventListener('pointerleave',()=>{if(hover===i)aim(-1)});
    btn.addEventListener('focus',()=>{if(btn.matches(':focus-visible'))aim(i)});
    btn.addEventListener('blur',()=>{if(hover===i)aim(-1)});
    btn.onclick=()=>launch(i);
    $('lanes').append(btn);
    return btn;
  });
  function ready(){return mode==='playing'&&!busy&&!sheet.open}
  function aim(i){
    hover=i;
    if(!ready())return;
    effects.innerHTML='';
    lanes.forEach((b,k)=>b.classList.toggle('picked',k===i));
    const p=C.preview(state,i,swapped);
    if(p){
      const [x,y]=point[p.pos];
      effects.innerHTML='<path d="M'+x+' -378V'+y+'" stroke="#ffe7a4" stroke-width="4" stroke-dasharray="6 14" opacity=".7"/><g opacity=".64">'+use('gem'+p.board[p.pos],x,y)+'</g>'+
        p.ids.map(j=>'<path d="'+hex+'" transform="'+translate(...point[j])+'" fill="none" stroke="#fffbb3" stroke-width="5"/>').join('');
    }
    $('hint').textContent=p&&p.ids.length?'第 '+(i+1)+' 列可烧成 '+p.ids.length+' 枚　·　点按投釉':feedback;
  }
  function updateStats(){
    const {cfg,history,level,fired,best,score}=state;
    $('name').textContent=(level>=0?(level+1)+' · ':'')+cfg.title;
    $('recipe').innerHTML=pattern(cfg.recipe);
    $('fired').textContent=fired+'/'+cfg.target;
    $('left').textContent=cfg.limit-history.length;
    $('chain').textContent=best+(cfg.chain>1?'/2':'');
    $('score').textContent=score;
    $('progress').style.width=Math.min(100,fired/cfg.target*100)+'%';
    $('mission').textContent=cfg.chain>1?'烧够枚数，并在一手内连续烧成至少两轮。':'在余手用完前烧够枚数。提前三手完成可得三星。';
  }
  function render(){
    const {queue,swaps,cfg,board}=state;
    $('game').removeAttribute('aria-busy');
    updateStats();
    paint(board);
    const q=queue.slice();
    if(swapped)[q[0],q[1]]=[q[1],q[0]];
    $('current').innerHTML=gem(q[0]);
    $('queue').innerHTML=q.slice(1,4).map(gem).join('');
    $('swap').textContent=swapped?'取消换釉':'换下一枚 · '+swaps;
    $('swap').disabled=!swaps;
    $('swap').setAttribute('aria-pressed',String(swapped));
    $('turnLabel').textContent='烧成后转 '+(60*cfg.turn)+'°';
    $('cw').setAttribute('aria-pressed',String(dir===1));
    $('ccw').setAttribute('aria-pressed',String(dir===-1));
    $('undo').disabled=!state.history.length;
    let lit=0;
    lanes.forEach((btn,i)=>{
      const p=C.preview(state,i,swapped);
      if(p?.ids.length)lit++;
      btn.disabled=!p;
      btn.classList.toggle('lit',!!p?.ids.length);
      btn.setAttribute('aria-label','第'+(i+1)+'列'+(!p?'已满':p.ids.length?'可烧成'+p.ids.length+'枚':'投釉'));
      btn.querySelector('span').textContent=p?i+1:'×';
    });
    if(!lit && ready())feedback=swaps?'暂不能烧成 · 试试换釉或铺垫下一手':'暂不能烧成 · 给下一枚留好位置';
    $('burst').hidden=true;
    if(ready())aim(hover);
  }
  function tween(id,ms,draw){
    return new Promise(resolve=>{
      const start=performance.now();
      const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      function tick(now){
        if(id!==token){resolve(false);return}
        const t=reduced?1:Math.min(1,(now-start)/ms);
        draw(t);
        if(t===1)resolve(true);
        else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }
  const ease=t=>1-(1-t)**3;
  async function animate(result,id){
    const {drop,frames}=result;
    effects.innerHTML='';
    const [x,y]=point[drop.pos];
    const falling=use('gem'+drop.board[drop.pos]);
    if(!await tween(id,190,t=>{effects.innerHTML='<g transform="'+translate(x,-395+(395+y)*t*t)+'">'+falling+'</g>'}))return;
    note(206,0,.12);
    paint(drop.board);
    for(const [n,frame] of frames.entries()){
      const {before,ids,turn,moves,board,shapes}=frame;
      const text=shapes.length>1?'双纹':shapes[0]==='line'?'一线':'三角';
      $('burst').textContent=(n?n+1+' 连火':text)+'  +'+(ids.length*100*(n+1)+(shapes.length-1)*150);
      $('burst').hidden=false;
      chime(n+1);
      if(!await tween(id,295,t=>{
        effects.innerHTML=ids.map(i=>'<g transform="'+translate(...point[i])+ '" opacity="'+(1-t*t)+'"><path d="'+hex+'" stroke="#ffe48a" stroke-width="5" fill="#fff5ad" fill-opacity="'+(1-t)+'" transform="scale('+(1+.36*t)+')"/>'+
          [0,60,120,180,240,300].map(r=>'<circle transform="rotate('+r+')" cy="'+(34+58*ease(t))+'" r="'+(7-5*t)+'" fill="#fff69d"/>').join('')+'</g>').join('');
        $('burst').style.transform='translate(-50%,-'+(45+25*t)+'%)';
      }))return;
      $('burst').hidden=true;
      effects.innerHTML='';
      if(!await tween(id,280+70*Math.abs(turn),t=>{
        const angle=turn*60*(.5-.5*Math.cos(t*Math.PI));
        wheel.setAttribute('transform','rotate('+angle+')');
        tiles.innerHTML='<g transform="rotate('+angle+')">'+moves.map(m=>'<g transform="'+translate(...point[m.start])+' rotate('+(-angle)+')">'+use('gem'+before[m.start])+'</g>').join('')+'</g>';
      }))return;
      wheel.removeAttribute('transform');
      if(!await tween(id,190,t=>{
        tiles.innerHTML=moves.map(m=>{
          const [a,b]=point[m.mid],end=point[m.end][1];
          return use('gem'+before[m.start],a,b+(end-b)*t*t);
        }).join('');
      }))return;
      paint(board);
    }
    if(id!==token)return;
    busy=false;
    finishTurn();
  }
  function persist(){
    if(state.level>=0){
      profile.run=state.status==='playing'?{level:state.level,history:state.history}:null;
      if(state.status==='won')profile.stars[state.level]=Math.max(profile.stars[state.level],C.stars(state));
    }else if(state.status==='won'){
      const slot=-1-state.level;
      profile.records[slot]=Math.max(state.score,profile.records[slot]);
    }
    save();
  }
  function launch(i){
    if(!ready())return;
    const res=C.play(state,i,dir,swapped);
    if(!res){note(110);$('hint').textContent='这一列已满，换一列试试';return}
    busy=true;
    $('game').setAttribute('aria-busy','true');
    note(410,0,.09);
    state=res.state;
    swapped=false;
    persist();
    const count=res.frames.reduce((v,f)=>v+f.ids.length,0);
    feedback=count?'烧成 '+count+' 枚　·　'+res.frames.length+' 连火　·　继续投釉':'金色列可立即烧成 · 点列或按 1–7';
    $('hint').textContent=count?'窑火升温…':'彩釉入窑…';
    animate(res,++token);
  }
  function finishTurn(){
    if(state.status!=='playing'){end();return}
    render();
  }
  function setMode(value){
    mode=value;
    $('pause').hidden=value!=='playing';
    window.ArcadeSolo?.active(value==='playing');
  }
  function close(){
    if(sheet.open)sheet.close();
    backAction=null;
  }
  function show(title,html,actions,onBack){
    $('heading').textContent=title;
    $('details').innerHTML=html;
    $('buttons').replaceChildren();
    for(const [label,action,style] of actions){
      const btn=document.createElement('button');
      btn.textContent=label;
      btn.className=style||'';
      btn.onclick=action;
      $('buttons').append(btn);
    }
    backAction=onBack;
    if(!sheet.open)sheet.showModal();
    sheet.scrollTop=0;
    $('buttons').firstChild.focus({preventScroll:true});
  }
  sheet.addEventListener('cancel',e=>{e.preventDefault();backAction?.()});
  const cleared=()=>profile.stars.filter(Boolean).length;
  function home(){
    close();token++;busy=false;
    setMode('home');
    $('menu').hidden=false;
    $('game').hidden=true;
    $('tourLabel').innerHTML=(profile.run?'继续窑旅':'窑区之旅')+'<small>'+
      (profile.run?'第 '+(profile.run.level+1)+' 关 · 已投 '+profile.run.history.length+' 手':'五大窑区 · '+cleared()+' / 30 关')+'</small>';
    $('record').textContent='快单 '+profile.records[0]+' 分　挑战 '+profile.records[1]+' 分';
  }
  function start(s){
    close();token++;busy=false;dir=s.history.at(-1)?.[1]??1;swapped=false;hover=-1;
    state=s;
    $('menu').hidden=true;
    $('game').hidden=false;
    setMode('playing');
    feedback=s.cfg.chain>1?'点金色列投釉 · 需一手连烧两轮':'点金色列试试 · 同色三枚成纹';
    if(s.history.length)feedback='已续窑 · 选择一列投釉';
    persist();
    render();
    note(494);note(659,.085);
  }
  function random(level){
    start(C.order(level,Math.floor(Math.random()*4294967295)+1));
  }
  function resumeRun(){
    const r=profile.run;
    if(r)start(C.replay(r.level,C.seeds[r.level],r.history));
    else if(cleared()===30)map();
    else start(C.make(cleared()));
  }
  function map(){
    const total=profile.stars.reduce((s,v)=>s+v,0);
    show('窑区图册 · '+total+' / 90 星',C.zones.map((z,i)=>
      '<div class="zone"><b>'+z+'</b><div>'+profile.stars.slice(i*6,i*6+6).map((v,j)=>{
        const n=i*6+j;
        return '<button data-level="'+n+'" '+(n>cleared()?'disabled':'')+'>'+(n+1)+'<small>'+(v?'★'.repeat(v):n===profile.run?.level?'续玩':n>cleared()?'未开':'开窑')+'</small></button>';
      }).join('')+'</div></div>').join(''),[['返回',home]],home);
    $('details').querySelectorAll('[data-level]').forEach(btn=>btn.onclick=()=>{
      const n=Number(btn.dataset.level);
      if(profile.run?.level===n){resumeRun();return}
      if(profile.run?.history.length){
        show('另开一窑','会替换第 '+(profile.run.level+1)+' 关的未完进度。已得星数保留。',[['返回图册',map],['确定开窑',()=>start(C.make(n)),'hot']],map);
      }else start(C.make(n));
    });
  }
  function restart(){start(C.make(state.level,state.seed))}
  function end(){
    setMode('end');
    render();
    const won=state.status==='won',long=state.level>=0;
    $('hint').textContent=won?'订单已交付':'订单未完成';
    const actions=[];
    if(won&&long&&state.level<29)actions.push(['下一关',()=>start(C.make(state.level+1)),'hot']);
    if(!long)actions.push(['换一单',()=>random(state.level),won?'hot':'']);
    actions.push(['重开本局',restart,won?'':'hot']);
    if(long)actions.push(['窑区图册',()=>{home();map()}]);
    actions.push(['回主菜单',home]);
    const title=won?(long&&state.level===29?'五窑圆满':'出窑大吉'):state.board.includes(0)?'余手用尽':'窑架已满';
    const tips=won?(long?'图册已记录本关最佳星数。':'本机最佳 '+profile.records[-state.level-1]+' 分'):
      state.best<state.cfg.chain&&state.cfg.chain>1?'还需一手两轮。试试在烧制前反转方向。':'看下一枚来料，先把同色两枚靠在一起。';
    show(title,(won?'<div class="stars">'+'★'.repeat(C.stars(state))+'☆'.repeat(3-C.stars(state))+'</div>':'')+
      '<p>'+state.cfg.title+' · <b>'+state.score+' 分</b></p><p>烧成 '+state.fired+' / '+state.cfg.target+' 枚　最高 '+state.best+' 连火<br>用了 '+state.history.length+' / '+state.cfg.limit+' 手</p>'+tips,actions,home);
    (won?[523,659,784,1047]:[392,330,262]).forEach((v,i)=>note(v,i*.1,.32));
  }
  function resume(){
    close();setMode('playing');render();note(554);
  }
  function pause(){
    if(mode!=='playing')return;
    token++;busy=false;
    if(state.status!=='playing'){end();return}
    setMode('paused');render();
    pauseMenu();
  }
  function pauseMenu(){
    show('暂时封窑','<p>'+state.cfg.title+'　·　还剩 '+(state.cfg.limit-state.history.length)+' 手</p>'+
      (state.level<0?'快单和挑战回主菜单后结束。':'窑旅自动保留当前手顺。'),
      [['继续游戏',resume,'hot'],['玩法',guide],['重开',askRestart],['回主菜单',home]],resume);
  }
  function askRestart(){
    if(mode==='playing')pause();
    if(mode!=='paused')return;
    show('重开本局','使用相同盘面和来料，从第一手重新开始。',[['取消',pauseMenu],['确认重开',restart,'hot']],pauseMenu);
  }
  function guide(){
    if(mode==='playing')pause();
    if(mode==='end')return;
    const back=mode==='paused'?pauseMenu:home;
    show('烧窑手册',
      '<p><b>一 · 选列投釉</b>　点列或按 1–7，让本手彩釉滑到底。金色列可立即烧成，灰叉表示已满。可不限时思考。</p>'+
      '<p><b>二 · 三枚成纹</b>　同色三枚紧邻成直线（竖或斜）或最小三角。只烧掉图样内的枚数，重叠只算一次。窑区有指定图样，留意订单。</p>'+
      '<p><b>三 · 转窑连火</b>　落子前选左转或右转。每烧成一轮，窑架按所选方向转 60° 或 120°，余釉下落再成纹就是连火。同一手第二轮起分数翻倍、三倍……</p>'+
      '<p><b>四 · 交单</b>　余手内烧够目标枚数。最高连火标有 /2 时还须一手烧成两轮。提前一手得二星，提前三手或达三连得三星。余手耗尽或满架仍未达标就失败。</p>'+
      '<p>换釉只换前两枚，投出才扣次数。可随时撤回未结算的一手。窑旅逐手保存，快单和挑战独立计分。</p>'+
      '<p>Q / E 左右转 · 空格换釉 · Z 撤回 · P 暂停 · B 随手记</p>',[['知道了',back,'hot']],back);
    window.ArcadeSolo?.guide?.('#heading');
  }
  function rotate(d){
    if(!ready())return;
    dir=d;note(d===1?554:440);
    feedback='烧成后'+(dir===1?'顺时针':'逆时针')+'转 '+state.cfg.turn*60+'°';
    render();
  }
  function swap(){
    if(!ready()||!state.swaps)return;
    swapped=!swapped;
    feedback=swapped?'已换到下一枚 · 投釉后扣一次':'已恢复原来料';
    note(660);render();
  }
  function undo(){
    if(!ready()||!state.history.length)return;
    state=C.undo(state);swapped=false;feedback='已撤回一手';
    persist();render();note(294);
  }
  $('quick').onclick=()=>random(-1);
  $('challenge').onclick=()=>random(-2);
  $('tour').onclick=resumeRun;
  $('map').onclick=map;
  $('guide').onclick=guide;
  $('retry').onclick=askRestart;
  $('pause').onclick=pause;
  $('swap').onclick=swap;
  $('undo').onclick=undo;
  $('ccw').onclick=()=>rotate(-1);
  $('cw').onclick=()=>rotate(1);
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('keydown',e=>{
    if(mode!=='playing'||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.defaultPrevented||
      document.querySelector('dialog[open]')||e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable], [role="dialog"]'))return;
    const digit=/^(Digit|Numpad)([1-7])$/.exec(e.code);
    const keys={KeyQ:()=>rotate(-1),KeyE:()=>rotate(1),Space:swap,KeyZ:undo,KeyP:pause,Escape:pause};
    const action=digit?()=>launch(Number(digit[2])-1):keys[e.code];
    if(!action)return;
    e.preventDefault();
    if(!e.repeat)action();
  });
  soundLabel();home();
})();
