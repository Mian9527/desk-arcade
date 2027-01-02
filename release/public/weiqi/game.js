'use strict';
(() => {
  const E=window.Weiqi, paint=window.WeiqiPaint, $=id=>document.getElementById(id);
  const canvas=$('board'), modal=$('modal'), colors=['','黑','白'];
  const titles={9:'九路入门',13:'十三路对弈',19:'十九路长局'};
  const modes=['同屏双人','我执黑','我执白'];
  const mobile=()=>matchMedia('(pointer:coarse)').matches;
  const key=n=>'board'+n, cache=new Map();
  function read(name) {
    if (cache.has(name)) return cache.get(name);
    try {return localStorage.getItem('weiqi.'+name);}
    catch { $('notice').hidden=false; return null; }
  }
  function write(name,value) {
    cache.set(name,value);
    try {localStorage.setItem('weiqi.'+name,value);}
    catch { $('notice').hidden=false; }
  }
  function counter(name,limit=999999) {
    const n=Number(read(name));
    return Number.isInteger(n)&&n>=0&&n<=limit ? n : 0;
  }
  let sound=read('sound')!=='off', audio;
  function audioOn() {
    if (!sound) return;
    try {
      audio ||= new AudioContext();
      if (audio.state==='suspended') audio.resume().catch(()=>{});
    } catch {}
  }
  document.addEventListener('pointerdown',audioOn);
  function chime(type) {
    if (!sound || !audio) return;
    try {
      const tones=type==='win'?[392,494,587,784]:type==='take'?[940,663,495]:type==='pass'?[330]:type==='no'?[167]:[835,1588,2372];
      tones.forEach((hz,i)=>{
        const osc=audio.createOscillator(),amp=audio.createGain();
        const click=type==='move', t=audio.currentTime+(click?0:i*(type==='win'?.14:.057));
        osc.type=click?'triangle':'sine';
        osc.frequency.setValueAtTime(hz,t);
        osc.frequency.exponentialRampToValueAtTime(hz*(click?.55:.95),t+.06);
        amp.gain.setValueAtTime(.0001,t);
        amp.gain.exponentialRampToValueAtTime(.12/(click?i+1:1),t+.003);
        amp.gain.exponentialRampToValueAtTime(.0001,t+(click?.083:.35));
        osc.connect(amp).connect(audio.destination);
        osc.start(t);
        osc.stop(t+.4);
      });
    } catch {}
  }
  function soundLabel() {
    $('sound').setAttribute('aria-pressed',String(sound));
    if (!$('sound').ariaLabel) $('sound').textContent='音效 '+(sound?'开':'关');
  }
  $('sound').onclick=()=>{
    sound=!sound;
    write('sound',sound?'on':'off');
    soundLabel();
    audioOn();
    chime('move');
  };
  globalThis.window?.ArcadeSolo?.track?.('board',()=>g);
  let side=1,g=null,lesson=null,won=false,review=null,paused=false,job=null;
  let note='',cursor=-1,hint=-1,selected=-1,block=null,ripple=null;
  const training=()=>lesson!==null, looking=()=>review!==null;
  const over=()=>g?.phase==='done'||g?.phase==='resigned';
  const bot=()=>!!(g && !training() && !looking() && g.phase==='play' && g.human && g.turn!==g.human);
  const locked=()=>!g||paused||modal.open;
  const turnCount=(game,until=game.moves.length)=>game.moves.slice(0,until).filter(m=>m!==E.RESUME).length;
  const loadGame=n=>E.restore(read(key(n)),n);
  const save=()=>{if(g&&!training()) write(key(g.n),E.serialize(g));};
  const say=(id,value)=>{$(id).textContent=value;};
  const desc=game=>modes[game.human]+' · '+turnCount(game)+' 手';
  function clear() {
    note='';cursor=hint=selected=-1;block=ripple=null;
  }
  function playing() {
    window.ArcadeSolo?.active(!!g&&!paused&&!modal.open&&!over()&&!looking()&&!won);
  }
  function stop() {
    clearTimeout(job);
    job=null;
  }
  function schedule() {
    stop();
    playing();
    if (!locked() && bot()) job=setTimeout(()=>{
      if (!locked() && bot()) submit(E.suggest(g,1.35).point);
    },450);
  }
  function add(container,label,action,cls='',disabled=false) {
    const button=document.createElement('button');
    button.textContent=label;
    button.className=cls;
    button.disabled=disabled;
    button.onclick=action;
    container.append(button);
    return button;
  }
  function close() {
    if (modal.open) modal.close();
    schedule();
  }
  function popup(title,lines,buttons) {
    stop();
    say('heading',title);
    $('content').replaceChildren();
    for (const line of lines) {
      const p=document.createElement('p');
      p.textContent=line;
      $('content').append(p);
    }
    $('buttons').replaceChildren();
    for (const [label,action,cls] of buttons) add($('buttons'),label,()=>{
      modal.close();
      action();
    },cls);
    if (!modal.open) modal.showModal();
    playing();
  }
  modal.addEventListener('cancel',e=>{e.preventDefault();close();});
  $('help').onclick=()=>{
    popup('围棋入门',[
      '目标是让己方活子与围住的空点之和更多。黑先白后，轮流在空交叉点落一子。初学可从九路的角部星位起步，再向两边围地。',
      '上下左右相邻的同色子连成一块。邻接的空点叫气，斜线不连。点任意棋子，青点显示该块所有的气。只剩一气叫打吃。',
      '先提掉对方无气的整块棋，再看自己是否有气。禁自杀，落子不能重现本局任何旧棋形，不计轮到谁。遇劫可先在别处制造威胁，待局面改变后再找机会提回。',
      '停一手不受同形限制。双方连续停手进入数子，点整块棋标记或撤销死子。电脑局由你判断，双人局请协商。有争议就继续对弈，实战提净再数。',
      '中国数子式面积计分。移除死子后，活子和仅接触己方的连通空点各计 1 分，双方相邻的空点为公气，双方均不计。提子不另加分。各路数白贴 7 目半，按总分差报告胜负。',
      '触屏先点选再点同一处确认。键盘用方向键选点、回车落子、Esc 暂停，复盘用左右键。每种路数自动保存最近一盘，悔棋会撤回双方最近一轮，同屏只退一手。'
    ],[['知道了',close,'primary full']]);
    window.ArcadeSolo?.guide?.('#heading');
  };
  function menu() {
    stop();clear();
    g=null;lesson=review=null;won=paused=false;
    document.body.classList.remove('play','rest');
    $('menu').hidden=false;
    $('table').hidden=$('pause').hidden=$('home').hidden=true;
    playing();
    const mask=counter('solved',63);
    say('record','人机胜局 '+counter('wins')+' / '+counter('games')+'　·　习题 '+mask.toString(2).replaceAll('0','').length+' / 6');
    window.BoardEntry?.render();
    window.scrollTo(0,0);
  }
  function enter(game,index=null) {
    g=game;lesson=index;won=paused=false;review=null;
    clear();
    document.body.classList.add('play');
    $('menu').hidden=true;
    $('table').hidden=$('home').hidden=false;
    if (!training()) save();
    render();
    window.scrollTo(0,0);
  }
  function start(n,human) {
    const old=loadGame(n);
    const fresh=()=>enter(E.create(n,human));
    if (!old) return fresh();
    if (window.BoardEntry && window.CabinetChoice.viewport.matches) {
      if (old.winner) return fresh();
      return popup('另开新局？',['将替换'+titles[n]+'的未完棋局。'],[['取消',close],['确认开局',fresh,'primary full']]);
    }
    popup('已有'+titles[n]+'棋谱',[desc(old)+'。另开新局会替换这份本机棋谱。'],[
      [old.winner?'查看终局':'继续上局',()=>enter(old),'primary full'],['另开新局',fresh],['取消',close]
    ]);
  }
  document.querySelectorAll('[data-side]').forEach(el=>{
    el.onclick=()=>{
      side=Number(el.dataset.side);
      for(const opt of document.querySelectorAll('[data-side]')) opt.setAttribute('aria-pressed',String(opt===el));
    };
  });
  document.querySelectorAll('[data-size]').forEach(el=>{el.onclick=()=>start(Number(el.dataset.size),side);});
  function confirmLeave(leave) {
    const impact=training()?'离开后需要重新挑战本题。':
      !$('notice').hidden?'本机存储不可用，离开页面会丢失当前进度。':'回到菜单后可选择对应路数继续。';
    popup('离开当前对局？',['本局尚未结束。'+impact],[
      ['取消',close,'primary'],['确认离开',leave]
    ]);
  }
  function returnToMenu() {
    if (over()||won) menu();
    else confirmLeave(menu);
  }
  $('home').onclick=returnToMenu;
  $('back').onclick=e=>{
    if (!g||over()||won||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey) return;
    e.preventDefault();
    confirmLeave(()=>location.assign($('back').href));
  };
  $('saved').onclick=()=>{
    const slots=E.sizes.map(loadGame).filter(Boolean);
    popup('续局与复盘',[slots.length?'每种路数保留最近一盘，进入后可逐手复盘。':'暂无本机棋谱。选择一种路数开局后会自动保存。'],[
      ...slots.map(game=>[titles[game.n]+' · '+desc(game)+(game.winner?' · 已完':' · 续局'),()=>enter(game),'full']),
      ['返回',close,'full']
    ]);
  };
  const teach=i=>enter(E.puzzle(i),i);
  function chooseLesson() {
    const mask=counter('solved',63);
    popup('吃子与救子',['每题执黑走一手。点棋子看气，红圈标出目标。'],[
      ...E.lessons.map((l,i)=>[(mask&(1<<i)?'已解 ':i+1+'　')+l.title,()=>teach(i)]),
      ['返回',close,'full']
    ]);
  }
  $('learn').onclick=chooseLesson;
  function pause() {
    if (!g||paused||over()||won) return;
    ripple=null;
    paused=true;
    stop();
    render();
  }
  function unpause() { paused=false;render(); }
  $('pause').onclick=pause;
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});

  function animate(p,caught) {
    if (typeof requestAnimationFrame!=='function'||matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const effect={p,caught,fraction:0};
    const start=performance.now();
    ripple=effect;
    function tick(t) {
      if (ripple!==effect) return;
      effect.fraction=Math.max(0,(t-start)/330);
      if (effect.fraction>=1) ripple=null;
      else requestAnimationFrame(tick);
      draw();
    }
    requestAnimationFrame(tick);
  }
  function draw() {
    if (!g) return;
    const map=!looking()&&['count','done'].includes(g.phase) ? E.score(g).map : null;
    paint.draw(canvas,g,{frame:review??g.moves.length,cursor,hint,block,map,ripple,
      target:training()&&!won?E.lessons[lesson].target:null,
      canPlay:!looking()&&!won&&g.phase==='play'&&!bot()});
  }
  const countInfo=s=>'黑　'+s.stones[1]+' 子 ＋ '+s.empty[1]+' 空 ＝ '+s.black+
    '\n白　'+s.stones[2]+' 子 ＋ '+s.empty[2]+' 空 ＋ 7.5 ＝ '+s.white+
    '\n公气 '+s.empty[0]+'　·　标记死子 '+g.dead.size;
  const result=()=>colors[g.winner]+(g.phase==='resigned'?'中盘胜':'胜 '+E.score(g).margin+' 目');
  function render() {
    if (!g) return;
    schedule();
    document.body.classList.toggle('rest',paused);
    $('pause').hidden=paused||over()||won;
    $('players').hidden=training()||looking()||paused||['done','count'].includes(g.phase);
    $('slider').hidden=!looking()||paused;
    $('count').hidden=true;
    const frame=review??g.moves.length;
    say('mode',training()?'一手题 · '+(lesson+1)+' / 6':titles[g.n]+' · '+(looking()?'复盘':modes[g.human]));
    say('step',training()?'执黑':turnCount(g,frame)+' 手');
    say('one',g.human===2?'电脑 · 黑':g.human===1?'我方 · 黑':'黑方');
    say('two',g.human===1?'电脑 · 白':g.human===2?'我方 · 白':'白方');
    say('bc','提 '+g.taken[1]+' 子');
    say('wc','提 '+g.taken[2]+' 子');
    $('black').parentNode.classList.toggle('current',g.turn===1&&!over());
    $('white').parentNode.classList.toggle('current',g.turn===2&&!over());
    const actions=$('actions');
    actions.replaceChildren();
    const act=(...args)=>add(actions,...args);
    let title='',text='',guide='面积计分 · 白贴 7 目半 · 全局同形禁着';
    const inspect=()=>{clear();review=g.moves.length;render();};
    if (paused) {
      title='已暂停';
      text='棋盘已收起，回来后可接着下。';
      act('继续',unpause,'primary full');
      act('返回主菜单',returnToMenu,'full');
      guide='';
    } else if (looking()) {
      title=frame===0?'开局':g.moves[frame-1]===E.RESUME?'恢复对弈':colors[turnCount(g,frame)%2?1:2]+' · '+E.coordinate(g.n,g.moves[frame-1]);
      text=note||('第 '+turnCount(g,frame)+' 手，共 '+turnCount(g)+' 手。拖动进度条回看局面。');
      $('slider').max=g.moves.length;
      $('slider').value=frame;
      act('上一步',()=>seek(frame-1),'',frame===0);
      act('下一步',()=>seek(frame+1),'',frame===g.moves.length);
      act('回到开局',()=>seek(0));
      act('回到末手',()=>seek(g.moves.length));
      act('退出复盘',()=>{clear();review=null;render();},'primary full');
      guide='点棋子看气 · 左右方向键逐手回放';
    } else if (training()) {
      const l=E.lessons[lesson];
      title=won?'解对了':l.title;
      text=won ? E.coordinate(9,l.answer)+' · '+l.detail : note||l.goal+'。';
      if (won) {
        act(lesson<5?'下一题':'回到题册',lesson<5?()=>teach(lesson+1):chooseLesson,'primary full');
        act('再试一次',()=>teach(lesson));
        act('回主菜单',menu);
      } else {
        confirmPoint(act);
        act('提示',showHint);
        act('选择题目',chooseLesson);
      }
      guide=won?'通过的题目已在题册标记。':'红圈是目标 · 点棋子看气 · '+l.goal;
    } else if (over()) {
      title=result();
      text=g.phase==='resigned'?colors[3-g.winner]+'方认输。':'面积计分完成，已扣除标记的死子。';
      if (g.phase==='done') {
        $('count').hidden=false;
        say('count',countInfo(E.score(g)));
      }
      act('再来一局',()=>start(g.n,g.human),'primary full');
      act('复盘',inspect,'',!g.moves.length);
      act('返回主菜单',menu);
    } else if (g.phase==='count') {
      const s=E.score(g);
      $('count').hidden=false;
      say('count',countInfo(s));
      title='数子 · '+colors[s.winner]+'领先 '+s.margin+' 目';
      text='点击棋块标记或撤销死子。叉号为死子，方点为归属。边界未封住时可继续下。';
      act('确认结算',()=>end(false),'primary full');
      act('继续对弈',()=>{E.resume(g);save();clear();render();});
      act('复盘',inspect);
      guide=g.human?'请代双方核实死活，电脑不自动判死。':'请双方核实死活后再确认结算。';
    } else {
      title=bot()?'电脑思考中…':colors[g.turn]+'方落子';
      text=note||(g.passes?'对方已停一手。再停一手进入数子。':!g.moves.length?'黑先。试试角部星位，向两边围地。':'点棋子看气，点空的交叉点落子。');
      if (mobile()&&!g.moves.length&&!bot()) text='轻点预选，再点同一处落子。试试角部星位。';
      confirmPoint(act);
      act('提示',showHint,'',bot());
      act('悔棋',()=>{g=E.undo(g);save();clear();render();},'',bot()||g.moves.length<(g.human?2:1));
      act('停一手',()=>submit(E.PASS),'',bot());
      act('复盘',inspect,'',!g.moves.length);
      act('认输',()=>popup('确认认输？',['本局将以'+colors[3-g.turn]+'方中盘胜结束。'],[
        ['取消',close],['确认认输',()=>end(true),'primary']
      ]),'full',bot());
    }
    say('status',title);
    say('turnNote',text);
    say('guide',guide);
    draw();
  }
  function confirmPoint(act) {
    if (selected>=0) act('落子 '+E.coordinate(g.n,selected),()=>submit(selected),'primary full');
  }
  function seek(i) {
    clear();review=Math.max(0,Math.min(g.moves.length,i));
    render();
  }
  $('slider').oninput=e=>seek(Number(e.target.value));
  function end(resign) {
    if (!E.finish(g,resign)) return;
    clear();
    save();
    if (g.human) {
      write('games',String(counter('games')+1));
      if (g.winner===g.human) write('wins',String(counter('wins')+1));
    }
    chime(g.human&&g.winner!==g.human?'pass':'win');
    render();
  }
  function showHint() {
    if (locked()||bot()||looking()||won||g.phase!=='play') return;
    clear();
    if (training()) {
      hint=E.lessons[lesson].answer;
      note='试试青圈处的 '+E.coordinate(g.n,hint)+'，留意目标棋块的气。';
    } else {
      const m=E.suggest(g);
      hint=m.point;
      note=E.coordinate(g.n,hint)+' · '+m.reason+'。';
    }
    render();
  }
  function submit(p) {
    if (locked()||looking()||won||g.phase!=='play') return;
    clear();
    if (training()) {
      const r=E.attempt(g,p);
      if (r.error||!E.solved(lesson,r.board)) {
        note=r.error||'还差一步。点红圈里的棋子数一数气，再试一次。';
        chime('no');
      } else {
        E.play(g,p);
        animate(p,r.caught);
        won=true;
        write('solved',String(counter('solved',63)|(1<<lesson)));
        chime('win');
      }
    } else {
      const side=g.turn;
      const r=E.play(g,p);
      if (r.error) {
        note=r.error;
        chime('no');
      } else {
        chime(p===E.PASS?'pass':r.caught.length?'take':'move');
        note=colors[side]+' · '+E.coordinate(g.n,p);
        if (p===E.PASS) note+='。再停一手进入数子。';
        else {
          animate(p,r.caught);
          if (r.caught.length) note+='，提 '+r.caught.length+' 子';
          const danger=E.neighbors(g.n)[p].some(i=>g.board[i]===g.turn&&E.group(g.board,i,E.neighbors(g.n)).air.size===1);
          note+=danger?'，打吃！':r.own.air.size===1?'，这块棋只剩一气。':'。点棋子可查看气。';
        }
        save();
      }
    }
    render();
  }
  function pick(p,touch) {
    if (locked()||p<0||bot()||won) return;
    const b=g.frames[review??g.moves.length];
    if (!looking()&&g.phase==='count') {
      if (E.mark(g,p)) { clear();save();chime('move');render(); }
      return;
    }
    if (b[p]) {
      clear();
      block=E.group(b,p,E.neighbors(g.n));
      note=colors[b[p]]+'棋 '+block.stones.length+' 子 · '+block.air.size+' 气'+(block.air.size===1?'，正被打吃！':'，青点标出气的位置。');
      if (!looking()&&over()) return draw();
      render();
    } else if (looking()||over()) {
      clear();render();
    } else if (touch&&selected!==p) {
      clear();
      selected=cursor=p;
      note='已选 '+E.coordinate(g.n,p)+'，再点同一点落子。';
      render();
    } else submit(p);
  }
  let pointer=null;
  canvas.addEventListener('pointerdown',e=>{
    if (locked()||bot()||!e.isPrimary||e.button!==0) return;
    pointer=e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    canvas.focus({preventScroll:true});
  });
  canvas.addEventListener('pointermove',e=>{
    if (locked()||bot()||!e.isPrimary||won||(e.pointerType==='touch'&&pointer===null)) return;
    const p=paint.point(canvas,g.n,e);
    if (p!==cursor) {cursor=p;draw();}
  });
  canvas.addEventListener('pointerup',e=>{
    if (pointer!==e.pointerId) return;
    pointer=null;
    if (!locked()) pick(paint.point(canvas,g.n,e),e.pointerType==='touch'||(!e.pointerType&&mobile()));
  });
  canvas.addEventListener('pointercancel',()=>{pointer=null;cursor=selected;draw();});
  canvas.addEventListener('pointerleave',()=>{if(pointer===null){cursor=selected;draw();}});
  window.addEventListener('keydown',e=>{
    if (!g||modal.open||e.defaultPrevented||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||
      e.target.closest?.('#arcade-chat,dialog,input,select,textarea,[contenteditable=true]')) return;
    if (e.key==='Escape'&&!e.repeat) {
      if (paused) unpause();
      else if (looking()) {review=null;clear();render();}
      else pause();
      return;
    }
    if (locked()||bot()||won) return;
    if (looking()) {
      if (e.key==='ArrowLeft'||e.key==='ArrowRight') {
        e.preventDefault();seek(review+(e.key==='ArrowLeft'?-1:1));
      }
      return;
    }
    if (over()) return;
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      canvas.focus({preventScroll:true});
      const n=g.n;
      if (cursor<0) cursor=hint>=0?hint:(n*n-1)/2;
      else {
        if (e.key==='ArrowLeft'&&cursor%n) cursor--;
        if (e.key==='ArrowRight'&&cursor%n<n-1) cursor++;
        if (e.key==='ArrowUp'&&cursor>=n) cursor-=n;
        if (e.key==='ArrowDown'&&cursor<n*(n-1)) cursor+=n;
      }
      if (selected!==-1) {selected=-1;note='';render();}
      canvas.setAttribute('aria-label',E.coordinate(n,cursor)+'，'+(g.board[cursor]?colors[g.board[cursor]]+'棋':'空点')+'，回车选择');
      draw();
    } else if (e.key==='Enter'&&!e.repeat&&e.target===canvas&&cursor>=0) {
      e.preventDefault();audioOn();
      const p=cursor;
      pick(p,false);
      cursor=p;draw();
    }
  });
  paint.bowl($('black'),1);
  paint.bowl($('white'),2);
  window.BoardSolo={
    pending:({n})=>{const old=loadGame(+n);return old&&old.human&&!old.winner},
    resume:({n})=>enter(loadGame(+n)),
    start:({n,side})=>start(+n,+side),learn:chooseLesson
  };
  soundLabel();
  menu();
})();
