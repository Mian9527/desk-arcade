'use strict';
(() => {
  const E = window.Morris;
  const $ = id => document.getElementById(id);
  const panel = $('panel'), grid = $('grid'), book = $('book');
  const sides = ['','象牙','铸铜'], skins = ['','ivory','bronze'], ranks = ['侍从','骑士','领主'];
  const phases = {drop:'布子',move:'移子',fly:'飞子',take:'提子'};
  const prefix = 'morris.v1.';
  function read(k) {
    try {
      const raw = localStorage.getItem(prefix+k);
      if (raw && raw.length < 24000) return JSON.parse(raw);
    } catch { $('notice').textContent = '存档不可读，已忽略'; }
  }
  function save(k,obj) {
    try { localStorage.setItem(prefix+k,JSON.stringify(obj)); }
    catch { $('notice').textContent = '浏览器禁止写入，进度只在本页有效'; }
  }
  const slots = new Map();
  const pendingTakes = new WeakMap();
  for (let id = -1; id < E.puzzles.length; id++) {
    try {
      const raw = read('slot'+id);
      if (!raw || raw.id !== id) continue;
      const saved = E.restore(raw), pos = saved.states.at(-1);
      if (pos.pending && saved.human && saved.human !== pos.turn && E.targets(pos).includes(raw.aiTake))
        pendingTakes.set(pos,[-2,raw.aiTake]);
      slots.set(id,saved);
    } catch { $('notice').textContent = '已跳过损坏的棋谱'; }
  }
  const stats = read('record');
  const safe = v => Number.isSafeInteger(v) && v >= 0 && v <= 999999 ? v : 0;
  let played = safe(stats?.played), wins = Math.min(played,safe(stats?.wins));
  const best = E.puzzles.map((p,i) => {
    const n = safe(stats?.best?.[i]);
    return n <= p.limit ? n : 0;
  });
  let sound = read('sound') !== false, audio;
  function chime(notes) {
    if (!sound || !window.AudioContext) return;
    try {
      audio ||= new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(()=>{});
      notes.forEach((freq,i) => {
        const t = audio.currentTime+i*.095;
        for (const [rate,vol,duration] of [[1,.12,.3],[2.72,.04,.11],[5.1,.013,.055]]) {
          const o = audio.createOscillator(), g = audio.createGain();
          o.type = rate === 1 ? 'triangle' : 'sine';
          o.frequency.setValueAtTime(freq*rate,t);
          o.frequency.exponentialRampToValueAtTime(freq*rate*.93,t+.08);
          g.gain.setValueAtTime(.0001,t);
          g.gain.exponentialRampToValueAtTime(vol,t+.005);
          g.gain.exponentialRampToValueAtTime(.0001,t+duration);
          o.connect(g).connect(audio.destination);
          o.start(t); o.stop(t+duration+.01);
        }
      });
    } catch {}
  }
  const preview = E.initial();
  [0,1,2,5,8,12,15,19,22].forEach(i => preview.board[i]=1);
  [3,6,9,11,14,16,18,21].forEach(i => preview.board[i]=2);
  preview.last = {rows:[E.lines[0]],to:1};
  globalThis.window?.ArcadeSolo?.track?.('board',()=>game&&({...game.states.at(-1),moves:game.actions}));
  let page = 'home', game, selected = -1, hint = null, tip = '', timer, review = 0, back, config = {human:1,level:1};
  let suspended = null;
  const state = () => game.states.at(-1);
  const robot = () => game.human && game.human !== state().turn;
  const action = (key,label,cls='',off=false) => '<button data-act="'+key+'" class="'+cls+'"'+(off?' disabled':'')+'>'+label+'</button>';
  const choice = (key,title,sub,cls='') => action(key,'<span>'+title+'<small>'+sub+'</small></span><i>›</i>',cls);
  const row = (...parts) => '<div class="row">'+parts.join('')+'</div>';
  const heading = (top,title) => '<div class="kicker">'+top+'</div><h2>'+title+'</h2>';
  const title = g => g.id === -1 ? (g.human ? '常规棋 · '+ranks[g.level] : '同屏双人') : E.puzzles[g.id].name;
  const cells = E.points.map(([x,y],i) => {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.style.gridArea = (y+1)+' / '+(x+1);
    cell.addEventListener('click',() => select(i));
    cell.addEventListener('pointerenter',() => previewMill(i));
    cell.addEventListener('focus',() => previewMill(i));
    cell.addEventListener('pointerleave',clearPreview);
    cell.addEventListener('blur',clearPreview);
    grid.append(cell);
    return cell;
  });
  for (let n=0;n<7;n++) for (const axis of [0,1]) {
    const mark = document.createElement('span');
    mark.className = 'coord';
    mark.textContent = axis ? 7-n : 'ABCDEFG'[n];
    const pos = (84+n*100)/7.68+'%';
    mark.style.left = axis ? '5.85%' : pos;
    mark.style.top = axis ? pos : '94.15%';
    $('stone').append(mark);
  }
  function showLine(mill,cls) {
    const line = document.createElementNS('http://www.w3.org/2000/svg','line');
    [0,2].forEach((ix,j) => {
      const [x,y] = E.points[mill[ix]];
      line.setAttribute('x'+(j+1),84+100*x);
      line.setAttribute('y'+(j+1),84+100*y);
    });
    if (cls) line.setAttribute('class',cls);
    $('beams').append(line);
  }
  function clearPreview() {
    for (const line of [...$('beams').children]) if (line.getAttribute('class')==='future') line.remove();
  }
  function previewMill(i) {
    clearPreview();
    if (page !== 'play' || robot() || state().pending) return;
    const s=state();
    const a=E.legal(s).find(([from,to]) => to===i && (from<0 || from===selected));
    if (a) for (const mill of E.step(s,a).last.rows) showLine(mill,'future');
  }
  function board(s,animate = false) {
    const interactive = page === 'play' && !robot();
    const mode = E.phase(s), moves = interactive ? E.legal(s) : [];
    const focus = cells.indexOf(document.activeElement);
    let first = -1;
    for (let i=0;i<24;i++) {
      const cell = cells[i], c = s.board[i], cls = [skins[c]];
      const to = moves.some(([a,b]) => (a < 0 || selected === a) && b === i);
      const from = moves.some(([a]) => a === i);
      if (to) cls.push(mode === 'take' ? 'victim' : mode === 'drop' ? 'drop' : 'empty');
      if (from && selected < 0) cls.push('ready');
      if (s.last?.to === i) cls.push('last',animate ? 'arrive' : '');
      if (s.last?.from === i) cls.push('origin');
      if (s.last?.take === i) cls.push('removed');
      if (i === selected) cls.push('chosen');
      if (hint?.[1] === i) cls.push('hint');
      cell.className = cls.join(' ');
      cell.disabled = !interactive;
      const label = E.names[i]+' '+(sides[c] || '空位')+(to ? mode === 'take' ? ' 可提' : ' 可落子' : from ? ' 可移' : '')+
        (i===selected?' 已选中':'')+(hint?.[1]===i?' 推荐':'')+
        (s.last?.take===i?' 刚被提子':'')+(s.last?.from===i?' 上手起点':'');
      cell.setAttribute('aria-label',label);
      cell.title = label;
      if ((to || from) && first === -1) first = i;
      cell.tabIndex = -1;
    }
    if (interactive && first !== -1) cells[hint?.[1] ?? (focus < 0 ? first : focus)].tabIndex = 0;
    const beams = $('beams');
    beams.replaceChildren();
    for (const c of [1,2]) for (const mill of E.mills(s.board,c)) {
      showLine(mill,s.last?.rows.includes(mill) ? '' : 'old');
    }
    if (hint) previewMill(hint[1]);
    $('curtain').hidden = page !== 'paused';
    $('caption').textContent = page === 'play' ? '方向键选点　回车确认　H 提示　Z 悔棋　B 随手记' :
      page === 'review' ? '左右方向键逐步复盘　Esc 返回' : '三层方环　·　二十四点　·　连三成磨';
  }
  function ledger(s) {
    return '<div class="sides">'+[1,2].map(c => '<div class="'+(!s.result && s.turn === c ? 'turn':'')+'"><i class="icon '+skins[c]+'"></i><b>'+sides[c]+(game.human ? c===game.human?' · 你':' · 电脑':'')+'</b><small>手中 '+s.stock[c]+'　盘上 '+E.count(s,c)+'</small></div>').join('')+'</div>';
  }
  function notation(s) {
    const m = s.last;
    return m ? sides[m.side]+' '+(m.from<0?'布于 ':E.names[m.from]+' → ')+E.names[m.to]+
      (m.rows.length === 2?' · 双磨':m.rows.length?' · 成磨':'')+(m.take<0?'':' · 提 '+E.names[m.take]) : '起始局面';
  }
  function playPanel(s) {
    const p = E.puzzles[s.id], phase = E.phase(s);
    const label = p ? '剩余 '+(p.limit-Math.ceil(s.ply/2))+' 手' : '第 '+(s.ply+1)+' 手';
    let guide = {drop:'点青色空位布子，沿线连三即可提子。',move:'先选自己的棋子，再沿线走到相邻空点。',fly:'仅剩三子，可选一子飞到任意空位。',take:'请提走一枚红环标出的敌子。磨外优先。'}[phase];
    if (phase === 'take' && E.targets(s).length === E.count(s,3-s.turn))
      guide = E.mills(s.board,3-s.turn).length ? '敌子全在磨中，这次可任选一枚提走。' : '点红环标出的任意一枚敌子，完成提子。';
    if (selected >= 0) guide = '已选 '+E.names[selected]+'，点青光空位移动，再点此子取消。';
    if (robot()) guide = '电脑正在斟酌'+phases[phase]+'…';
    if (phase === 'take' && s.last.rows.length === 2) guide = '双磨！本手仍只提一子。'+guide;
    return heading(title(game)+' · '+label,sides[s.turn]+(robot()?'电脑':'方')+' · '+phases[phase])+
      (p ? '<p>'+p.goal+'</p>' : '')+ledger(s)+
      '<div class="message" role="status"><strong>'+notation(s)+'</strong><p>'+(tip || guide)+'</p></div>'+
      (s.quiet >= 30 ? '<small>未提子 '+s.quiet+' / 50 手</small>' : '')+
      row(action('undo','悔棋','',E.undoIndex(game)<0),action('hint','提示','',!!robot()),action('pause','暂停'))+
      row(action('replay','复盘','',!s.ply && !s.pending),action('restart','重开'),action('leave',p?'选关':'主菜单'));
  }
  function render(animate = false) {
    const menu = ['home','list','setup'].includes(page);
    const s = menu ? preview : page === 'review' ? game.states[review] : state();
    document.body.dataset.page = page;
    board(s,animate);
    const last = slots.get(-1);
    const open = last && !last.states.at(-1).result;
    const stars = best.filter(Boolean).length;
    let html;
    if (page === 'home') {
      html = '<div class="kicker">暮色石堡</div><h1>九子棋</h1><p>三子连线，提去一敌。封住对手的退路。</p><div class="stack">'+
        (open ? choice('resume','继续对局',title(last)+' · 第 '+(last.states.at(-1).ply+1)+' 手','gold') : '')+
        choice('setup','常规棋','完整对局 · 三档电脑 · 自动续存',open?'':'gold')+
        choice('list','破阵挑战','短局 · 一至两手解局 · 已破 '+stars+' / '+best.length)+
        choice('local','同屏双人','轮流执子 · 象牙先行')+'</div>'+
        (last && !open ? action('history','上局复盘'):'')+
        '<div class="ranking"><span>人机胜局 <b>'+wins+'</b></span><span>人机完局 <b>'+played+'</b></span></div>';
    } else if (page === 'setup') {
      const tabs = (name,items) => '<div class="tabs">'+items.map(([value,label])=>'<button data-act="'+name+value+'" aria-pressed="'+(config[name]===value)+'">'+label+'</button>').join('')+'</div>';
      html = heading('九枚手子 · 无时限',config.human?'常规棋':'同屏双人')+
        (config.human ? '<div class="label">选择对手</div>'+tabs('level',[[0,'侍从'],[1,'骑士'],[2,'领主']])+
        '<p>'+['走法多变，适合熟悉棋盘。','兼顾攻守，预判下一手反击。','深入推演，争夺枢纽与连磨。'][config.level]+'</p>'+
        '<div class="label">选择阵营</div>'+tabs('human',[[1,'象牙先手'],[2,'铸铜后手']]) :
        '<p>象牙先行，两人共用棋盘。每次成磨，先提子再换手。</p>')+
        '<p>'+(open?'开局会替换未完的'+title(last)+'。':'布子抢交点，移子造双磨。')+'</p>'+
        action('begin',open?'替换并开局':'开始对局','gold');
    } else if (page === 'list') {
      html = heading('已破 '+stars+' / '+best.length,'破阵挑战')+'<p>执象牙先行，限手达成目标。各关独立存档。</p><div class="levels">'+
        E.puzzles.map((p,i)=>{
          const saved = slots.get(i);
          const status = saved && !saved.states.at(-1).result ? '续局' : best[i] ? '已破 · '+best[i]+' 手' : p.limit+' 手';
          return action('p'+i,'<span><b>0'+(i+1)+'</b>'+p.name+'</span><small>'+status+'</small>');
        }).join('')+'</div>';
    } else if (page === 'play') html = playPanel(s);
    else if (page === 'paused') html = heading(title(game),'棋局暂停')+'<p>第 '+(s.ply+1)+' 手 · '+sides[s.turn]+phases[E.phase(s)]+'</p>'+action('continue','继续对局','gold')+action('leave',game.id<0?'主菜单':'选关');
    else if (page === 'restart') html = heading(title(game),'重新开局？')+'<p>当前棋谱将被替换，已获纪录保留。</p>'+action('again','确认重开','gold')+action('continue','取消');
    else if (page === 'review') html = heading(title(game),'棋谱复盘')+ledger(s)+'<div class="message"><strong>'+notation(s)+'</strong><p>'+
      (review?'第 '+(s.ply+Number(s.pending))+' 手':'开局')+(s.pending?' · 待提子':s.result?' · '+s.result.reason:'')+'　记录 '+review+' / '+game.actions.length+'</p></div>'+
      row(action('first','开局','',!review),action('prev','上一步','',!review),action('next','下一步','',review===game.actions.length),action('last','终点','',review===game.actions.length))+action('back','结束复盘','gold');
    else if (page === 'over') {
      const p = E.puzzles[s.id], win = s.result.winner;
      const msg = p ? win===1?'破阵成功':'再试一局' : win?sides[win]+'方获胜':'和棋';
      html = heading(title(game),msg)+'<p>'+(p?p.goal:s.result.reason)+' · '+(p?Math.ceil(s.ply/2):s.ply)+' 手</p>'+ledger(s)+
        '<p>'+notation(s)+'</p>'+(p && win===1 && s.id+1<best.length ? action('p'+(s.id+1),'下一阵','gold'):'')+
        action('again','再来一局',!p || win!==1?'gold':'')+row(action('replay','复盘'),action('leave',p?'选关':'主菜单'));
    }
    panel.innerHTML = html;
    if(window.BoardEntry){
      panel.classList.toggle('boardCard',page==='home'&&CabinetChoice.viewport.matches);
      if(page==='home')panel.dispatchEvent(new Event('boardmenu'));
    }
  }

  function change(next,animate = false) {
    clearTimeout(timer);
    if (page === 'play' && ['paused','review','restart'].includes(next) && !robot())
      suspended = {position:state(),selected,hint,tip};
    page = next === 'play' && (document.hidden || book.open) ? 'paused' : next;
    selected = -1;
    hint = null;
    tip = '';
    if (page === 'play' && suspended?.position === state()) ({selected,hint,tip} = suspended);
    if (!['paused','review','restart'].includes(page)) suspended = null;
    window.ArcadeSolo?.active(page === 'play');
    render(animate);
    if (page === 'play' && robot()) {
      const expected = state();
      timer = setTimeout(() => {
        if (page !== 'play' || !robot() || state() !== expected || document.hidden || book.open) return;
        const capture = pendingTakes.get(expected);
        if (capture) commit(capture);
        else commit(...E.plan(expected,game.level));
      },expected.pending ? 840 : 580);
    }
  }
  function snapshot() {
    slots.set(game.id,game);
    const saved = E.record(game), take = pendingTakes.get(state());
    if (take && state().pending && robot()) saved.aiTake = take[1];
    save('slot'+game.id,saved);
  }
  function start(id,human=1,level=1) {
    game = E.restore({id,human,level,actions:[]});
    snapshot();
    change('play');
  }
  function commit(move,take) {
    const s = E.play(game,move);
    if (s.pending && take) pendingTakes.set(s,take);
    snapshot();
    if (s.result) {
      const success = s.result.winner && (!game.human || s.result.winner === game.human);
      if (game.id >= 0 && success) {
        best[game.id] = Math.min(best[game.id] || 9,Math.ceil(s.ply/2));
      } else if (game.id === -1 && game.human) {
        played++;
        if (success) wins++;
      }
      save('record',{played,wins,best});
      chime(success ? [294,370,440,588] : [294,247,196]);
      change('over',true);
    } else {
      chime(s.pending ? [392,494,588] : move[0] === -2 ? [220,147] : [s.last.side===1?304:206]);
      change('play',move[0] !== -2);
    }
  }
  function select(i) {
    if (page !== 'play' || robot()) return;
    const s = state(), mode = E.phase(s), moves = E.legal(s);
    hint = null;
    tip = '';
    const a = moves.find(([from,to]) => (from < 0 || from === selected) && to === i);
    if (a) return commit(a);
    if (mode === 'take') tip = s.board[i]===3-s.turn ? '此子在磨内受保护，先提磨外的子。' : '点红环标出的敌子，完成提子。';
    else if (mode === 'drop') tip = '这里已有棋子，请点空位。';
    else if (s.board[i]===s.turn) {
      if (moves.some(([from]) => from === i)) selected = selected === i ? -1 : i;
      else tip = '这枚棋子没有出路，请选另一枚。';
    } else tip = selected<0 ? '先点选自己的棋子。':'只能走到青光标出的空点。';
    render();
  }
  function suggest(keyboard=false) {
    if (page !== 'play' || robot()) return;
    const s = state();
    hint = game.id < 0 ? E.choose(s,2) : E.puzzleHint(s);
    if (!hint) {
      selected = -1;
      tip = '当前走法无法保证在限手内破阵，建议悔棋后换一路。';
      return render();
    }
    const [a,b] = hint;
    selected = a >= 0 ? a : -1;
    const next=E.step(s,hint);
    const blocked=E.lines.some(row=>row.includes(b) && row.every(i=>i===b || s.board[i]===3-s.turn));
    const threats=E.lines.filter(row=>row.includes(b) && row.filter(i=>next.board[i]===s.turn).length===2 && row.some(i=>!next.board[i])).length;
    const reason = next.result?.winner===s.turn ? '完成目标' :
      a===-2 ? '削减敌方棋力' : next.last.rows.length===2 ? '一子双磨' :
      next.pending ? '连三成磨' : threats===2 ? '留下两路成磨机会' :
      blocked ? '封住对面的连线' : threats ? '构筑二连' :
      E.links[b].length>=3 ? '抢占交点' : '调整阵形';
    tip = (a === -2?'建议提走 ':a === -1?'建议布于 ':'已选 '+E.names[a]+'，点 ')+E.names[b]+'，'+reason+'。';
    render();
    if (keyboard) cells[b].focus({preventScroll:true});
  }
  function pause() {
    if (page === 'play') change('paused');
  }
  const exit = $('exit'), parentLink = $('parent');
  let resumeOnCancel, toEntry;
  function requestLeave(entry) {
    resumeOnCancel = page === 'play';
    toEntry = entry;
    pause();
    $('exitText').textContent = '棋局将中断并返回'+(entry?'游戏入口':game.id<0?'主菜单':'选关页')+
      '。未保存的进度可能丢失。';
    exit.showModal();
  }
  function stay() {
    exit.close();
    if (resumeOnCancel) change('play');
  }
  $('stay').addEventListener('click',stay);
  exit.addEventListener('cancel',e=>{e.preventDefault();stay();});
  $('confirmLeave').addEventListener('click',()=>{
    exit.close();
    if (toEntry) window.location.assign(parentLink.href);
    else change(game.id<0?'home':'list');
  });
  parentLink.addEventListener('click',e=>{
    if (page === 'setup' || page === 'list') {
      e.preventDefault();
      change('home');
      window.scrollTo(0,0);
    } else if (page !== 'home' && !state().result) {
      e.preventDefault();
      requestLeave(true);
    }
  });
  function dispatch(k,keyboard=false) {
    if (book.open) return;
    if (k === 'home') return change('home');
    if (k === 'list') return change('list');
    if (k === 'setup' || k === 'local') {
      config.human = k === 'local' ? 0 : 1;
      return change('setup');
    }
    if (/^(level|human)[012]$/.test(k)) {
      config[k.slice(0,-1)] = Number(k.at(-1));
      render();
      panel.querySelector('[data-act="'+k+'"]').focus({preventScroll:true});
      return;
    }
    if (/^p[0-6]$/.test(k)) {
      const id = Number(k[1]), old = slots.get(id);
      if (!old || old.states.at(-1).result) return start(id);
      game = old;
      return change('play');
    }
    if (k === 'begin') return start(-1,config.human,config.level);
    if (k === 'resume' || k === 'history') {
      game = slots.get(-1);
      if (k === 'resume') return change('play');
    }
    if (k === 'pause') return pause();
    if (k === 'continue') return change('play');
    if (k === 'restart') return change('restart');
    if (k === 'again') return start(game.id,game.human,game.level);
    if (k === 'hint') return suggest(keyboard);
    if (k === 'leave') return !state().result ? requestLeave(false) : change(game.id<0?'home':'list');
    if (k === 'undo' && page === 'play' && E.undo(game)) {
      snapshot();
      chime([262,196]);
      return change('play');
    }
    if (k === 'replay' || k === 'history') {
      back = page;
      review = game.actions.length;
      return change('review');
    }
    if (page === 'review') {
      if (k === 'back') return change(back);
      review = Math.min(game.actions.length,Math.max(0,({first:0,prev:review-1,next:review+1,last:game.actions.length})[k] ?? review));
      render();
      panel.querySelector('[data-act="'+k+'"]:enabled')?.focus({preventScroll:true});
    }
  }
  panel.addEventListener('click',e=>{
    const b = e.target.closest('button[data-act]');
    if (b) {
      const before = page;
      chime([330]);
      dispatch(b.dataset.act,e.detail===0);
      if (before !== page) window.scrollTo(0,0);
    }
  });
  $('guide').addEventListener('click',()=>{
    pause();
    book.showModal();
    window.ArcadeSolo?.guide?.('#booktitle','#closebook');
  });
  $('closebook').addEventListener('click',()=>book.close());
  const updateSound = () => {
    $('sound').setAttribute('aria-pressed',String(sound));
    $('sound').textContent = sound?'音效开':'音效关';
    $('sound').setAttribute('aria-label',sound?'关闭音效':'开启音效');
  };
  $('sound').addEventListener('click',()=>{
    sound = !sound;
    updateSound();
    save('sound',sound);
    chime([330,494]);
  });
  window.addEventListener('keydown',e=>{
    if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || exit.open || book.open ||
      e.target.closest?.('#arcade-chat,input,select,textarea,dialog,[contenteditable=true]')) return;
    if (page === 'review' && ['ArrowRight','ArrowLeft','Escape'].includes(e.key)) {
      e.preventDefault();
      return dispatch(e.key==='Escape'?'back':e.key==='ArrowRight'?'next':'prev');
    }
    if (page !== 'play') return;
    const vec = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if (vec && !robot()) {
      e.preventDefault();
      const origin = cells.indexOf(document.activeElement);
      if (origin < 0) return cells.find(c=>c.tabIndex===0)?.focus();
      const [x,y] = E.points[origin];
      const [dx,dy] = vec;
      let next = -1, cost = Infinity;
      E.points.forEach(([u,v],i)=>{
        const d = (u-x)*dx+(v-y)*dy, off = Math.abs((u-x)*dy-(v-y)*dx);
        if (d>0 && d+off*3<cost) { cost=d+off*3; next=i; }
      });
      if (next >= 0) {
        cells[origin].tabIndex = -1;
        cells[next].tabIndex = 0;
        cells[next].focus();
      }
      return;
    }
    if (e.repeat) return;
    if (e.key === 'Escape') {
      if (selected >= 0 || hint) { selected=-1; hint=null; tip=''; render(); }
      else pause();
    } else if (e.code==='KeyZ') dispatch('undo');
    else if (e.code==='KeyH') suggest(true);
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause();});
  window.BoardSolo={
    pending:()=>slots.get(-1)?.human&&!slots.get(-1).states.at(-1).result,
    resume:()=>dispatch('resume'),list:()=>change('list'),
    start:v=>{
      const old=slots.get(-1);
      if(old&&!old.states.at(-1).result&&!window.confirm('开始新局将替换未完成的常规棋，继续吗？'))return;
      start(-1,+v.side,+v.level);
    },
    setSound:on=>{sound=on;updateSound()}
  };
  updateSound();
  change('home');
})();
