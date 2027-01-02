'use strict';
(()=>{
  const C=Chess,$=id=>document.getElementById(id),sheet=$('sheet');
  const titles={puzzle:'战术残局',quick:'一分钟快棋',classic:'完整对局'};
  const names=['','兵','马','象','车','后','王'],levels=['同屏双人','入门','进阶','高手'];
  const color=s=>s>0?'白':'黑', piece=p=>color(p)+names[Math.abs(p)];
  const key=mode=>'chess.'+mode;
  let error='';
  function read(k){
    try{return localStorage.getItem(key(k))}catch{warn();return null}
  }
  function put(k,v){
    try{localStorage.setItem(key(k),v)}catch{warn()}
  }
  function warn(){error='本机存储不可用或已满，离开页面可能丢失进度。';$('storage').textContent=error}
  function load(k){
    const raw=read(k);
    if(raw)try{
      const match=Match.load(raw);
      if(match.mode===k)return match;
    }catch{}
    if(raw)$('storage').textContent='旧存档异常，已跳过。可开始新局。';
    return null;
  }
  const slots={};
  for(const mode in titles)slots[mode]=load(mode);
  const solved=new Set(C.puzzles.map((_,i)=>i).filter(i=>read('solved.'+i)==='1'));
  let wins=Number(read('wins'))||0;
  if(!Number.isSafeInteger(wins)||wins<0)wins=0;
  let sound=read('sound')!=='off',audio;
  function unlock(){
    if(!sound)return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{}
  }
  function note(hz,duration=.12,delay=0,gain=.09){
    if(!sound||!audio)return;
    const start=audio.currentTime+delay,osc=audio.createOscillator(),env=audio.createGain();
    osc.type='sine';
    osc.frequency.setValueAtTime(hz,start);
    osc.frequency.exponentialRampToValueAtTime(hz*.87,start+duration);
    env.gain.setValueAtTime(.0001,start);
    env.gain.exponentialRampToValueAtTime(gain,start+.004);
    env.gain.exponentialRampToValueAtTime(.0001,start+duration);
    osc.connect(env).connect(audio.destination);
    osc.start(start);osc.stop(start+duration+.01);
  }
  document.addEventListener('pointerdown',unlock,{passive:true});
  document.addEventListener('keydown',unlock);
  function soundLabel(){$('sound').setAttribute('aria-pressed',String(sound));if(!$('sound').ariaLabel)$('sound').textContent=sound?'音效开':'音效关'}
  $('sound').onclick=()=>{sound=!sound;put('sound',sound?'on':'off');soundLabel();unlock();note(660)};
  soundLabel();

  globalThis.window?.ArcadeSolo?.track?.('board',()=>game);
  let game=null,preview=new Match(),cursor=0,paused=false,flipped=false,selected=-1,tip='',last=0;
  let task,worker,token=0,setupMode=null,prefs={level:2,time:0,side:1},id=0;
  const board=$('board'),cells=[];
  $('carvings').innerHTML=Wood.symbols;
  for(let i=0;i<64;i++){
    const cell=document.createElement('button');
    cell.className='cell';
    cell.onclick=()=>tap(index(i));
    board.append(cell);cells.push(cell);
  }
  const index=i=>flipped?i^7:i^56;
  const current=()=>game&&!paused&&!game.over&&cursor===game.ply;
  function store(){
    if(!game)return;
    slots[game.mode]=game;
    put(game.mode,game.save());
  }
  function stop(){
    token++;clearTimeout(task);worker?.terminate();worker=null;
    window.ArcadeSolo?.active(false);
  }
  function modal(title,html,choices){
    if(sheet.open)sheet.close();
    $('heading').textContent=title;$('body').innerHTML=html;$('answers').replaceChildren();
    for(const [label,fn] of choices){
      const button=document.createElement('button');
      button.innerHTML=label;
      button.onclick=()=>{sheet.close();fn?.()};
      $('answers').append(button);
    }
    sheet.showModal();sheet.scrollTop=0;
  }
  const unfinished=mode=>slots[mode]&&!slots[mode].over;
  function menu(){
    stop();store();game=null;setupMode=null;paused=false;cursor=0;tip='';selected=-1;
    $('menu').hidden=false;$('live').hidden=true;document.body.classList.add('menu');
    preview=new Match();flipped=false;
    const choices=[
      ['puzzle',2,'九道原创残局 · 一到三步将死'],
      ['quick',4,'双方各 60 秒 · 每步加 1 秒'],
      ['classic',6,'不限时或慢棋 · 电脑 / 同屏双人']
    ];
    $('menu').innerHTML=`<small>深海棋室　 /　${solved.size} 题已解　·　对电脑 ${wins} 胜</small>
      <h2>选择棋局</h2><p>白方先行。将军并封住对手所有解围的路，即为将死。</p>`+
      choices.map(([mode,p,desc])=>`<button class="choice" data-act="${mode}" aria-label="${titles[mode]}">${Wood.icon(p)}<span><b>${titles[mode]}</b><small>${unfinished(mode)?'有未完棋局 · 可继续':desc}</small></span><em>›</em></button>`).join('')+
      '<small>开局后点选棋子　·　B 随手记　·　本机自动保存</small>';
    if(window.BoardEntry)$('menu').dispatchEvent(new Event('boardmenu'));
    paint();window.scrollTo(0,0);
  }
  function segment(label,k,options){
    return `<small>${label}</small><div class="segment">`+options.map(([v,t])=>
      `<button data-k="${k}" data-v="${v}" aria-pressed="${prefs[k]===v}">${t}</button>`).join('')+'</div>';
  }
  function setup(mode){
    setupMode=mode;
    $('menu').classList.remove('boardCard');
    const prior=slots[mode],puzzle=mode==='puzzle',p=C.puzzles[id];
    preview=new Match({...prefs,mode,id});flipped=preview.options.side<0;
    let body=`<div class="row"><small>${puzzle?'已解 '+solved.size+' / 9':'本机对弈'}</small></div><h2>${titles[mode]}</h2>`;
    if(prior&&(!prior.over||!window.CabinetChoice?.viewport.matches)){
      const desc=prior.problem?.title??(levels[prior.options.level]+' · 第 '+prior.last.g.full+' 回合');
      body+=`<button class="full" data-act="resume">${prior.over?'复盘上局':'继续对局'}　·　${desc}</button>`;
    }
    if(puzzle){
      body+='<div class="grid">'+C.puzzles.map((v,i)=>`<button class="${i===id?'current':''}" data-id="${i}">${i+1} ${v.title}<small>${v.limit} 步杀${solved.has(i)?'　已解':''}</small></button>`).join('')+'</div>'+
        `<p>${color(preview.options.side)}方先行，限己方 ${p.limit} 步将死。对手会尽力拖延，任何必胜路线均可过关。</p>`;
    }else{
      body+=`<p>${mode==='quick'?'双方各一分钟，每走一步加一秒。':'选择棋钟或自由思考，随时暂停并续玩。'}</p>`+
        segment('对手','level',levels.map((v,i)=>[i,v]))+
        (prefs.level?segment('执子','side',[[1,'白方先手'],[-1,'黑方后手']]):'')+
        (mode==='classic'?segment('双方各自用时','time',[[0,'不限时'],[180,'3 分 + 2 秒'],[600,'10 分 + 5 秒']]):'');
    }
    $('menu').innerHTML=body+`<button class="primary full" data-act="go">${puzzle?'挑战「'+p.title+'」':'开始对局'}</button>`;
    paint();
  }
  $('menu').onclick=e=>{
    const el=e.target.closest('button');if(!el)return;
    const {act,k,v}=el.dataset;
    if(k){prefs[k]=+v;setup(setupMode);return}
    if(el.dataset.id!==undefined){id=+el.dataset.id;setup('puzzle');return}
    if(act in titles){
      if(act==='puzzle')id=Math.max(0,C.puzzles.findIndex((_,i)=>!solved.has(i)));
      setup(act);
    }
    if(act==='resume')enter(slots[setupMode]);
    if(act==='go'){
      const begin=()=>enter(new Match(preview.options));
      if(unfinished(setupMode))modal('开始新局？','<p>将替换此模式的未完棋局。其他模式进度保留。</p>',[['取消'],['开始新局',begin]]);
      else begin();
    }
  };
  function enter(next){
    stop();game=next;cursor=game.ply;paused=false;selected=-1;tip='';
    flipped=game.options.side<0;
    document.body.classList.remove('menu');$('menu').hidden=true;$('live').hidden=false;
    last=performance.now();store();render();window.scrollTo(0,0);run();
  }
  function run(){
    if(!current())return;
    window.ArcadeSolo?.active(true);
    if(!game.auto)return;
    const stamp=++token;
    const reply=code=>{
      if(stamp!==token||!current())return;
      worker?.terminate();worker=null;
      commit(code);
    };
    const {g,legal}=game.last;
    task=setTimeout(()=>{
      if(stamp!==token||!current())return;
      if(game.problem){reply(game.hint());return}
      const history=game.frames.slice(-101).map(v=>v.key);
      const fallback=()=>{
        if(stamp!==token||!current())return;
        reply(Brain.choose(g,Math.min(game.options.level,2),history)||C.coord(legal[0]));
      };
      try{
        worker=new Worker('worker.js');
        worker.onmessage=e=>reply(e.data);
        worker.onerror=fallback;
        worker.postMessage({g,level:game.options.level,history});
      }catch{fallback()}
    },game.problem?530:game.options.time?205:450);
  }
  function tick(){
    if(!current())return false;
    const now=performance.now(),elapsed=Math.floor(now-last);last+=elapsed;
    game.tick(elapsed);
    if(game.over){finish();return false}
    return true;
  }
  function pause(){
    if(!current()||!tick())return;
    paused=true;selected=-1;
    stop();store();
    if(sheet.open)sheet.close();
    render();
  }
  function resume(){
    paused=false;cursor=game.ply;last=performance.now();render();run();
  }
  function finish(){
    stop();selected=-1;
    if(sheet.open)sheet.close();
    if(game.over.winner===game.options.side){
      if(game.problem){solved.add(game.options.id);put('solved.'+game.options.id,'1')}
      else if(game.options.level){wins++;put('wins',String(wins))}
    }
    note(440,.34);note(game.over.winner?659:523,.48,.15);
    store();render();
  }
  function commit(code){
    if(!tick()||!game.play(code))return;
    cursor=game.ply;selected=-1;tip='';
    note(game.last.move.capture?302:506,.09);note(884,.055,.012,.04);
    if(game.over){finish();return}
    if(C.check(game.last.g))note(720,.25,.1);
    store();render();glide();run();
  }
  function glide(){
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    const {a,b,castle}=game.last.move;
    const slide=(from,to)=>{
      const x=index(from),y=index(to),svg=cells[y].querySelector('svg');
      if(!svg?.animate)return;
      const dx=((x&7)-(y&7))*cells[y].clientWidth,dy=((x>>3)-(y>>3))*cells[y].clientHeight;
      const motion=svg.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'translate(0,0)'}],
        {duration:170,easing:'cubic-bezier(.18,.72,.23,1)'});
      cells[y].classList.add('moving');
      motion.onfinish=()=>cells[y].classList.remove('moving');
    };
    slide(a,b);
    if(castle)slide(a+(b>a?3:-4),(a+b)/2);
  }
  function tap(i){
    if(!current()||game.auto||sheet.open)return;
    const {g,legal}=game.last;
    const possible=legal.filter(m=>m.a===selected&&m.b===i);
    if(possible.length===1){commit(C.coord(possible[0]));return}
    if(possible.length>1){
      modal('兵的升变','<p>选择升变棋子，棋钟继续计时。</p>',possible.map(m=>[Wood.icon(g.side*m.p)+names[m.p],()=>commit(C.coord(m))]));
      return;
    }
    if(g.board[i]*g.side<=0){
      $('message').textContent=selected<0?'请先选择'+color(g.side)+'方棋子。':
        '所选棋子不能走到 '+C.sq(i)+'。请选择标记格或换子。';
      return;
    }
    selected=i!==selected?i:-1;
    paint();message();
  }

  function paint(){
    const match=game||preview,frame=match.frames[cursor],{g,move,legal}=frame;
    const danger=C.check(g)?g.board.indexOf(g.side*6):-1;
    const playable=current()&&!game.auto;
    $('veil').hidden=!paused||cursor!==match.ply;
    const focus=cells.indexOf(document.activeElement);
    const focusIndex=focus>=0?focus:index(selected>=0?selected:g.board.findIndex(p=>p*g.side>0));
    cells.forEach((cell,j)=>{
      const i=index(j),p=g.board[i],xy=C.sq(i),m=legal.find(v=>v.a===selected&&v.b===i);
      cell.className=['cell',((i&7)+(i>>3))%2?'pale':'green',i===selected?'selected':'',i===danger?'danger':'',
        move&&(move.a===i||move.b===i)?'last':'',m?'target':'',m?.capture?'take':''].join(' ');
      cell.tabIndex=j===focusIndex?0:-1;cell.disabled=!playable;
      cell.setAttribute('aria-label',xy+' '+(p?piece(p):'空格')+(m?' 可走':''));
      cell.innerHTML=(p?Wood.icon(p):'')+(j%8===0?'<small class="rank">'+xy[1]+'</small>':'')+
        (j>=56?'<small class="file">'+xy[0]+'</small>':'');
    });
    for(const s of [1,-1]){
      const player=$((s<0)!==flipped?'upper':'lower'),{level,side}=match.options;
      player.className='player'+(s<0?' dark':'')+(g.side===s?' on':'');
      const who=!game?'':!level?' · 玩家 '+(s===1?'一':'二'):s===side?' · 你':match.problem?' · 守方':' · 电脑 '+levels[level];
      player.querySelector('b').textContent=color(s)+'方'+who;
      player.querySelector('span').innerHTML=match.frames.slice(1,cursor+1).filter(f=>f.g.side===-s&&f.move.capture)
        .map(f=>Wood.icon(-s*f.move.capture)).join('');
    }
    clocks();
  }
  function clocks(){
    const match=game||preview;
    for(const s of [1,-1]){
      const tm=$((s<0)!==flipped?'upper':'lower').querySelector('time');
      const left=(cursor===match.ply?match.clocks:match.frames[cursor].clocks)[s===1?0:1];
      const seconds=Math.ceil(left/1000);
      tm.textContent=!match.options.time?'':seconds<=10?(Math.ceil(left/100)/10).toFixed(1):
        String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
      tm.className=seconds<=10?'low':'';
    }
  }
  function message(){
    const {g,legal,move}=game.frames[cursor],result=game.over,problem=game.problem;
    const lastMove=move?piece(-g.side*Math.abs(game.frames[cursor-1].g.board[move.a]))+' '+C.sq(move.a)+' → '+C.sq(move.b)+
      (move.pass?'　吃过路兵':move.castle?'　王车易位':move.p?'　升'+names[move.p]:''):'';
    let title=color(g.side)+'方行棋',msg=lastMove||'点击棋子查看合法落点，再点落点走棋。';
    if(cursor!==game.ply){
      title='复盘 · '+(cursor?'第 '+cursor+' 手':'初始局面');
      msg=(lastMove||'尚未走棋')+'　·　'+color(g.side)+'方走';
    }else if(result){
      title=problem?(result.winner===game.options.side?'挑战成功':'再试一次'):result.winner?color(result.winner)+'方获胜':'和棋';
      msg=result.reason+(lastMove?'　·　'+lastMove:'');
    }else if(paused){
      title='对局暂停';msg='进度已保留。继续后才会走棋或计时。';
    }else{
      if(game.auto)title='电脑思考中';
      if(C.check(g))title+=' · 被将军';
      if(selected>=0){
        const choices=legal.filter(m=>m.a===selected);
        msg=piece(g.board[selected])+' '+C.sq(selected)+'　'+(choices.length?'圆点可走，金环可吃。':'此子暂无合法走法。');
        if(choices.some(m=>m.castle))msg='王可横移两格，与车易位。';
        if(choices.some(m=>m.pass))msg='可斜进至经过格，吃过路兵。';
      }
      if(problem&&!game.auto)msg='还可走 '+game.left+' 步。'+(tip||'请将死对方。');
    }
    $('turn').textContent=title;$('message').textContent=msg;
  }
  function render(){
    paint();message();
    const review=cursor!==game.ply,{mode,problem,over,options}=game;
    $('label').textContent=titles[mode]+'　/　'+(problem?problem.title:levels[options.level]);
    $('pause').hidden=!!over||review;$('pause').textContent=paused?'继续':'暂停';
    const action=(id,t,disabled=false,primary=false)=>`<button data-act="${id}" ${disabled?'disabled':''} class="${primary?'primary':''}">${t}</button>`;
    let html;
    if(review)html=action('return',over?'返回结算':'回到对局',false,true);
    else if(over){
      html=action('again',problem?'重新挑战':'再来一局',false,true);
      if(problem)html+=action('next',options.id===C.puzzles.length-1?'选题':'下一题');
    }else if(paused)html=action('return','继续对局',false,true)+action('again','重开');
    else html=action('undo','悔棋',game.ply<game.undoCount)+
      (problem?action('hint','提示',game.auto)+action('again','重试'):action('resign','认输')+action('again','重开'));
    $('actions').innerHTML=html;
    $('count').textContent=cursor+' / '+game.ply+' 手';
    const log=$('history');
    const entries=[];
    game.frames.forEach(({g,san},i)=>{
      if(!i)return;
      if(g.side===-1||i===1)entries.push('<small>'+(g.side===-1?g.full:g.full-1)+'.</small>');
      if(i===1&&g.side===1)entries.push('<small>…</small>');
      entries.push(`<button data-ply="${i}" class="${i===cursor?'here':''}">${san}</button>`);
    });
    log.innerHTML=entries.join('')||'<p>落子后可点棋谱回看。</p>';
    const here=log.querySelector('.here');
    log.scrollTop=here?here.offsetTop-log.offsetTop-log.clientHeight/2:0;
    for(const b of $('review').children)b.disabled=['first','prev'].includes(b.dataset.step)?!cursor:cursor===game.ply;
  }
  function inspect(i){
    if(!game||i<0||i>game.ply||i===cursor)return;
    if(current())pause();
    cursor=i;selected=-1;render();
  }
  $('history').onclick=e=>{const b=e.target.closest('button');if(b)inspect(+b.dataset.ply)};
  $('review').onclick=e=>{
    const step=e.target.dataset.step;
    if(step)inspect(({first:0,prev:cursor-1,next:cursor+1,last:game.ply})[step]);
  };
  $('flip').onclick=()=>{flipped=!flipped;paint()};
  $('pause').onclick=()=>paused?resume():pause();
  function leave(done){
    pause();
    if(game.over){done();return}
    modal('离开对局？','<p>本局将暂停。'+(error||'可在原模式中继续对局。')+'</p>',[['取消'],['离开',done]]);
  }
  $('home').onclick=()=>leave(menu);
  $('parentLink').onclick=e=>{
    if(!game&&!setupMode)return;
    e.preventDefault();
    if(!game)menu();
    else leave(()=>location.assign($('parentLink').href));
  };
  $('actions').onclick=e=>{
    const act=e.target.dataset.act;
    if(act==='return')resume();
    if(act==='undo'&&tick()&&game.undo()){
      stop();cursor=game.ply;selected=-1;tip='';last=performance.now();store();render();run();
    }
    if(act==='hint'){
      const m=game.hint();
      tip=tip&&m?'试试 '+m.slice(0,2)+' → '+m.slice(2,4)+(m[4]?'，升'+names[' pnbrqk'.indexOf(m[4])]:'')+'。':game.problem.tip;
      message();
    }
    if(act==='resign'){
      pause();if(game.over)return;
      modal('确认认输？','<p>本局将结束，可查看棋谱复盘。</p>',[['取消'],['认输',()=>{game.resign();paused=false;finish()}]]);
    }
    if(act==='again'){
      const restart=()=>enter(new Match(game.options));
      if(game.problem||game.over)restart();
      else{pause();modal('重开对局？','<p>保留对手和时限，清除本盘棋谱。</p>',[['取消'],['重新开始',restart]])}
    }
    if(act==='next'){
      const i=game.options.id+1;
      if(i===C.puzzles.length){menu();setup('puzzle')}
      else enter(new Match({mode:'puzzle',id:i}));
    }
  };
  $('rules').onclick=()=>{
    pause();
    const tips=['兵向前一步，首次可直进两格。斜前一格吃子，到底线必须升为后、车、象或马。',
      '马走两格再转一格，可以跃过其他棋子。','象沿斜线走任意格，不能越子。','车沿横线或直线走任意格。','后可沿横、直、斜线滑行。','王向任意方向走一格，不能进入受攻格。'];
    modal('棋室手册','<p>白先黑后，轮流走一手。王受到攻击叫将军，必须移王、挡住或吃掉攻击者。无路解围即将死，无合法着法但未被将军则逼和。</p>'+
      tips.map((t,i)=>'<div class="guide">'+Wood.icon(i+1)+t+'</div>').join('')+
      '<p><b>王车易位</b>　己方王和参与易位的车都未动过且中间无子，王不在将军中，也不经过或落在受攻格。点王后横移两格，车会自动跟到王的另一侧。</p>'+
      '<p><b>吃过路兵</b>　对方兵刚走两格，落在己兵旁边，紧接的一手可斜进其经过格，吃掉该兵。</p>'+
      '<p><b>休闲裁决</b>　同一方走棋、棋位和可走权相同三次，或连续 50 回合未动兵且无吃子，自动和棋。双裸王、仅余一马或一象对王、只余同色格象和王也判和。超时判负，对方只剩王时判和。其余特殊死局不自动识别。</p>'+
      '<p><b>棋钟与悔棋</b>　加秒在落子后生效。电脑局悔棋回到自己的上一步，同屏回退一手，恢复当时双方用时。离开页面、复盘或按 Esc 暂停，点继续恢复。</p>'+
      '<p><b>读谱</b>　K 王、Q 后、R 车、B 象、N 马。×（x）吃子，+ 将军，# 将死，O-O 短易位，O-O-O 长易位。方向键移动焦点，回车选子或落子。</p>'+
      '<p><b>残局</b>　每题只计自己的步数。如果守方有办法拖过上限，这次挑战就结束。第一次提示给思路，再点一次看走法。</p>',[['知道了']]);
    window.ArcadeSolo?.guide?.('#heading');
  };
  board.addEventListener('keydown',e=>{
    if(!current()||sheet.open)return;
    const i=cells.indexOf(e.target),d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8}[e.key];
    if(i<0||!d)return;
    e.preventDefault();
    if(!cells[i+d]||(Math.abs(d)===1&&((i+d)>>3)!==(i>>3)))return;
    cells[i].tabIndex=-1;cells[i+d].tabIndex=0;cells[i+d].focus();
  });
  window.addEventListener('keydown',e=>{
    if(!game||e.defaultPrevented||e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||document.querySelector('dialog[open]')||
       e.target.closest?.('input,textarea,select,#arcade-chat,[contenteditable=true]'))return;
    if(e.key==='Escape'&&current()){e.preventDefault();pause()}
  });
  for(const event of ['arcade-pause','blur','pagehide'])window.addEventListener(event,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  let savedAt=0;
  setInterval(()=>{
    if(current()&&game.options.time&&tick()){
      clocks();
      if(performance.now()-savedAt>2000){savedAt=performance.now();store()}
    }
  },100);
  const modeFor=({time})=>time==='60'?'quick':'classic';
  window.BoardSolo={
    pending:opts=>unfinished(modeFor(opts))&&slots[modeFor(opts)].options.level,
    resume:opts=>enter(slots[modeFor(opts)]),
    puzzle:()=>{
      id=Math.max(0,C.puzzles.findIndex((_,i)=>!solved.has(i)));
      setup('puzzle');
    },
    start:opts=>{
      const mode=modeFor(opts);
      const begin=()=>enter(new Match({mode,level:+opts.level,side:+opts.side,time:+opts.time}));
      if(unfinished(mode))modal('开始新局？','<p>将替换此模式的未完棋局。其他模式进度保留。</p>',[['取消'],['开始新局',begin]]);
      else begin();
    }
  };
  menu();
})();
