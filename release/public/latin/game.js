'use strict';
(() => {
  const L = Latin;
  const $ = id => document.getElementById(id);
  const key = 'latin-v1';
  const db = {sound:true, last:'', tab:0, saves:{}, records:{}};
  const two = n => String(n).padStart(2,'0');
  const time = ms => two(Math.floor(ms/60000))+':'+two(Math.floor(ms/1000)%60);
  const today = () => {
    const now = new Date();
    return 'd'+now.getFullYear()+'-'+two(now.getMonth()+1)+'-'+two(now.getDate());
  };
  function warn(message) {
    $('warning').textContent = message;
    $('warning').hidden = false;
  }
  function load() {
    let raw;
    try {raw = localStorage.getItem(key)} catch {
      warn('无法读取存档，本页仍可游玩。'); return;
    }
    if (!raw) return;
    try {
      const data = JSON.parse(raw);
      db.sound = data.sound!==false;
      if ([0,1,2,3].includes(data.tab)) db.tab = data.tab;
      for (const [id,r] of Object.entries(data.records)) {
        if ((id==='quick' || L.spec(id)) && r && typeof r.perfect==='boolean' &&
            Number.isSafeInteger(r.wins) && r.wins>0 && Number.isFinite(r.best) && r.best>=0)
          db.records[id] = r;
      }
      for (const [id,s] of Object.entries(data.saves)) {
        if (L.spec(id) && s?.key===id && Array.isArray(s.history) && s.history.length<=100)
          db.saves[id] = s;
        else warn('已跳过损坏的进度。');
      }
      if (typeof data.last==='string' && Object.hasOwn(db.saves,data.last)) db.last = data.last;
    } catch {warn('存档格式异常，已跳过无效数据。')}
  }
  function persist() {
    try {localStorage.setItem(key,JSON.stringify(db))}
    catch {warn('本机写入失败。进度暂存于本页，请勿刷新。')}
  }
  globalThis.window?.ArcadeSolo?.track?.('puzzle',()=>g);
  let g, running=false, pencil=false, hint=null, stamp=0, audio;
  const dialog = $('modal');
  let cancel;
  function enableAudio() {
    if (!db.sound) return;
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audio ||= new Context();
      if (audio.state==='suspended') audio.resume().catch(()=>{});
    } catch {}
  }
  function chime(...tones) {
    if (!db.sound || !audio) return;
    try {
      tones.forEach((hz,n) => {
        const t = audio.currentTime+n*.085;
        const osc = audio.createOscillator(), gain = audio.createGain();
        osc.type = hz<200 ? 'triangle' : 'sine';
        osc.frequency.value = hz;
        gain.gain.setValueAtTime(.001,t);
        gain.gain.exponentialRampToValueAtTime(.095,t+.009);
        gain.gain.exponentialRampToValueAtTime(.001,t+.22);
        osc.connect(gain).connect(audio.destination);
        osc.start(t); osc.stop(t+.23);
      });
    } catch {}
  }
  function button(label,fn) {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = label;
    el.addEventListener('click',fn);
    return el;
  }
  function pop(title,lines,options,onCancel) {
    cancel = onCancel;
    $('heading').textContent = title;
    $('copy').replaceChildren(...lines.map(t => {
      const p = document.createElement('p'); p.textContent = t; return p;
    }));
    $('options').replaceChildren(...options.map(([label,fn],n) => {
      const b = button(label,()=>{dialog.close(); fn()});
      if (!n) b.className = 'mint';
      return b;
    }));
    dialog.showModal();
    $('options').firstElementChild.focus();
  }
  dialog.addEventListener('cancel',e=>{
    e.preventDefault();
    if (cancel) {dialog.close(); cancel()}
  });
  function active(on) {
    running = on;
    window.ArcadeSolo?.active(on);
    if (on) stamp = performance.now();
  }
  function tick() {
    if (!running) return;
    const now = performance.now();
    g.elapsed += Math.max(0,now-stamp);
    stamp = now;
    $('clock').textContent = time(g.elapsed);
  }
  function save() {
    if (!g || L.status(g)!=='playing') return;
    tick();
    db.last = g.key;
    db.saves[g.key] = L.save(g);
    persist();
  }
  function halt() {
    if (!running) return;
    save();
    active(false);
  }
  function screen(id) {
    for (const name of ['home','library','play','rest']) $(name).hidden = name!==id;
    window.scrollTo(0,0);
  }
  function home() {
    halt(); active(false);
    g = null;
    screen('home');
    const id = db.last && Object.hasOwn(db.saves,db.last) ? db.last : Object.keys(db.saves).at(-1);
    $('resume').hidden = !id;
    if (id) {
      $('resume').querySelector('span').textContent = L.spec(id).name;
      $('resume').onclick = ()=>start(id);
    }
    const quick = Object.keys(db.saves).find(x=>x.startsWith('q'));
    $('quick').querySelector('span').textContent = quick ? '续玩或换题' : '每行只缺一个数';
    const records = Object.keys(db.records);
    const books = records.filter(x=>x.startsWith('p'));
    $('book').querySelector('span').textContent = '已完成 '+books.length+' / 48';
    const day = today();
    $('daily').querySelector('span').textContent = day.slice(6)+' · '+
      (db.saves[day] ? '续玩' : db.records[day] ? '已完成' : '今日新题');
    const record = db.records.quick;
    $('log').textContent = '尾盘最佳 '+(record ? time(record.best) : '--:--')+
      '　·　每日完成 '+records.filter(x=>x.startsWith('d')).length+' 天　·　★ '+
      books.filter(x=>db.records[x].perfect).length+' / 48';
  }
  function library(level=db.tab) {
    halt(); active(false); g=null;
    screen('library');
    db.tab = level;
    persist();
    $('tabs').replaceChildren(...L.levels.map((name,i)=>{
      const el = button(name,()=>library(i));
      el.setAttribute('aria-pressed',i===level);
      return el;
    }));
    $('description').textContent = [
      '找出行、列和宫里缺的数。每一题都能靠唯一候选解开。',
      '同一行能放某个数的位置，可能只剩一个。列和宫也一样。',
      '留意某个数能落在哪几格，沿着相邻宫反复排除。',
      '当候选僵持时，试着假设一个数字，看看哪条路会走不通。'
    ][level];
    $('pages').replaceChildren(...Array.from({length:12},(_,i)=>{
      const id='p'+(level*12+i), r=db.records[id], s=db.saves[id];
      const b = button('',()=>start(id));
      const title = document.createElement('b'), stat = document.createElement('small');
      title.textContent = two(i+1);
      if (r) b.className = r.perfect ? 'perfect' : 'cleared';
      stat.textContent = s ? '◷ 续玩' : r ? (r.perfect?'★ ':'✓ ')+time(r.best) : '挑战';
      b.append(title,stat);
      return b;
    }));
  }
  function begin() {
    screen('play');
    active(true);
    tick();
    squares[g.selected].focus({preventScroll:true});
  }
  function start(id,fresh=false) {
    const saved = !fresh && db.saves[id];
    g = saved && L.restore(saved);
    if (!g) {
      if (saved) warn('这题的存档损坏，已重新生成原题。');
      g = L.create(id);
    }
    pencil=false; hint=null;
    if (id.startsWith('p')) db.tab = Math.floor(Number(id.slice(1))/12);
    $('title').textContent = L.spec(id).name;
    $('channel').textContent = id[0]==='p' ? '分级题册' : id[0]==='d' ? '本地日期' : '单人速解';
    render();
    message(id[0]==='q' ? '每行只差一格。看选中行缺哪个数，按下数字就能填入。' :
      '选空格再按数字。数字键角标是剩余个数，打开笔记可试记候选。');
    begin(); save(); chime(440,660);
  }
  function newQuick() {
    const old = Object.keys(db.saves).find(x=>x.startsWith('q'));
    if (old) delete db.saves[old];
    start('q'+Math.floor(Math.random()*4294967296),true);
  }
  function quickMenu() {
    const old = Object.keys(db.saves).find(x=>x.startsWith('q'));
    if (!old) {newQuick(); return}
    pop('还有一盘尾盘',['换题会清除这盘的进度。'],[
      ['继续尾盘',()=>start(old)],['换一道新题',newQuick],['返回菜单',home]
    ],home);
  }
  function paused() {
    // Keep focus with chat or the shared notes dialog on automatic pauses.
    $('shelf').hidden = g.key[0]!=='p';
    $('summary').textContent = L.spec(g.key).name+'　·　'+time(g.elapsed)+'　·　剩 '+remaining()+' 格';
    screen('rest');
  }
  function pause() {
    if (!running) return;
    halt(); paused();
  }
  function restart() {
    halt();
    pop('重开本题？',['保留原题，清空本局填写、笔记和用时。历史纪录会保留。'],
      [['确认重开',()=>start(g.key,true)],['返回暂停',paused]],paused);
  }
  function help() {
    const playing = running;
    halt();
    const back = playing ? paused : ()=>{};
    pop('玩法教学',[
      '每行、每列、每个粗线框出的 3×3 宫，都要填齐 1 到 9，各用一次。比如一行有 1、2、3、4、6、7、8、9，空格就填 5。',
      '点空格再按数字。深色是题面，青色是你填的。点已有数字可找同数。错填不落盘，累计三次就失败。',
      '笔记模式下点数字可增删小字，不扣机会。「列出候选」会按当前盘面重算全部笔记，填对后自动划掉相关候选。擦除、笔记和填数能撤销 100 步，失误和提示次数保留。',
      '「分步提示」先指路，再解释，可选代填。题册零失误且没用提示得 ★。每日题按本地日期换题。进度保存在本机。',
      '方向键选格，1–9 填写，N 切笔记，删除键擦除，Z 撤销，H 提示，Esc 暂停，B 随手记。'
    ],[[playing?'返回暂停':'知道了',back]],back);
    window.ArcadeSolo?.guide?.('#heading');
  }
  const remaining = () => g.grid.filter(d=>!d).length;
  function finish() {
    tick(); active(false);
    const won = L.status(g)==='won', id = g.key, type=id[0];
    const recordKey = type==='q' ? 'quick' : id;
    const old = db.records[recordKey];
    delete db.saves[id];
    const perfect = !g.mistakes && !g.hints;
    const lines = [L.spec(id).name+'　·　'+time(g.elapsed)+'　·　失误 '+g.mistakes+'　·　提示 '+g.hints];
    if (won) {
      db.records[recordKey] = {wins:(old?.wins||0)+1,best:Math.min(old?.best??Infinity,g.elapsed),
        perfect:perfect||!!old?.perfect};
      lines.push((perfect?'★ 零失误，独立解出！':'九行、九列、九宫全部正确！')+
        (old && old.best<=g.elapsed ? '　最佳 '+time(old.best) : '　新纪录'));
      chime(523,659,784,1047);
    } else {
      lines.push('三次机会已用完。还差 '+remaining()+' 格，'+L.where(g.selected)+' 应填 '+g.solution[g.selected]+'。');
      chime(330,247,165);
    }
    persist();
    const options=[];
    if (won && type==='p') {
      const n = +id.slice(1);
      const next = Array.from({length:47},(_,i)=>'p'+((n+i+1)%48)).find(k=>!db.records[k]);
      if (next) options.push(['下一道未完成题',()=>start(next)]);
      else lines.push('48 题全部点亮！可重玩收集满星。');
    }
    if (won && type==='q') options.push(['再来一盘',newQuick]);
    options.push(['重玩本题',()=>start(id,true)]);
    if (type!=='q') options.push(['分级题册',()=>library()]);
    options.push(['返回菜单',home]);
    pop(won?'解题成功':'挑战失败',lines,options,home);
  }
  function message(content,bad=false,title='') {
    const feed = $('feed');
    feed.classList.toggle('bad',bad);
    feed.replaceChildren();
    if (title) {
      const strong=document.createElement('strong');
      strong.textContent = title+'　';
      feed.append(strong);
    }
    feed.append(content);
  }
  const squares = Array.from({length:81},(_,i)=>{
    const el = button('',()=>select(i));
    $('board').append(el);
    return el;
  });
  const keys = L.digits.map(d=>{
    const el=button(d,()=>action(pencil?'note':'write',d));
    el.append(document.createElement('small'));
    $('digits').append(el);
    return el;
  });
  function render() {
    const selected = g.selected;
    const match = g.grid[selected];
    squares.forEach((el,i)=>{
      const d=g.grid[i], marks=g.notes[i];
      el.className='square';
      if (d && !g.puzzle[i]) el.classList.add('user');
      if (L.peers[selected].includes(i)) el.classList.add('peer');
      if (match && match===d) el.classList.add('match');
      if (hint?.area.includes(i)) el.classList.add('area');
      if (i===selected) el.classList.add('current',pencil?'noting':'writing');
      el.tabIndex = i===selected ? 0 : -1;
      const state = d+'-'+marks+'-'+(marks?match:0);
      if (el.dataset.state===state) return;
      el.dataset.state=state;
      el.textContent=d||'';
      let label=d ? (g.puzzle[i]?'题面 ':'已填 ')+d : '空格';
      if (marks) {
        const span=document.createElement('span');
        span.className='marks';
        label='候选 ';
        for (const digit of L.digits) {
          const mark=document.createElement('i');
          if (marks & L.bit(digit)) {
            mark.textContent=digit; label+=digit+' ';
            if (digit===match) mark.className='on';
          }
          span.append(mark);
        }
        el.append(span);
      }
      el.setAttribute('aria-label',L.where(i)+' '+label);
    });
    keys.forEach((el,i)=>{
      const n=9-g.grid.filter(x=>x===i+1).length;
      el.lastElementChild.textContent=n||'✓';
      el.classList.toggle('done',!n);
      el.classList.toggle('marked',!!(g.notes[selected]&L.bit(i+1)));
      el.setAttribute('aria-label',`${i+1}，还剩 ${n} 个`);
    });
    $('position').textContent = (pencil?'笔记':'填数')+' · '+L.where(selected);
    $('left').textContent='剩 '+remaining()+' 格';
    $('bar').style.width = (100-100*remaining()/g.puzzle.filter(x=>!x).length)+'%';
    $('lives').textContent='♥'.repeat(3-g.mistakes)+'♡'.repeat(g.mistakes);
    $('lives').setAttribute('aria-label','剩余 '+(3-g.mistakes)+' 次机会');
    $('pencil').setAttribute('aria-pressed',pencil);
    $('undo').disabled=!g.history.length;
    $('hint').textContent = !hint ? '分步提示' : hint.explained ? '填入 '+hint.d : '查看解释';
  }
  function select(i,focus=false) {
    if (!running) return;
    hint=null;
    g.selected=i;
    render();
    if (focus) squares[i].focus({preventScroll:true});
    message(g.grid[i] ? '已点亮所有 '+g.grid[i]+'。'+(g.puzzle[i]?'题面不可修改。':'按擦除可清空这格。') :
      pencil ? '按数字切换候选，关闭笔记后正式填数。' : '点数字填入。角标显示该数字还需填几次。');
  }
  function togglePencil() {
    if (!running) return;
    hint=null;
    pencil=!pencil;
    message(pencil?'笔记开启。点数字增删候选，冲突不扣机会。':'笔记关闭。现在按数字将正式填入。');
    chime(pencil?880:587); render();
  }
  function animate(i,wrong) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    squares[i].animate?.(wrong ?
      [{transform:'translateX(-3px)',background:'#ff8d7b'},{transform:'translateX(3px)'},{transform:'none'}] :
      [{background:'#69efcc',transform:'scale(.85)'},{transform:'scale(1)'}],
      {duration:wrong?260:370,iterations:wrong?2:1});
  }
  function action(kind,d) {
    if (!running) return;
    hint=null;
    const i=g.selected;
    const result=L.move(g,kind,d);
    const info = {
      undo:'已撤销一步，相关笔记也已还原。',erase:'已擦除，可用「列出候选」重算笔记。',
      auto:'已按行、列和宫重算所有空格的候选。',same:'全部候选已经列好。',
      conflict:'这个候选与行、列或宫冲突，不扣机会。',note:'已调整候选笔记。',
      fixed:'这是题面数字，请选择空格。',filled:'这格已经填好，可先擦除。',empty:'没有可操作的内容。'
    };
    if (result==='wrong') {
      const j=L.peers[i].find(j=>g.grid[j]===d);
      message((j===undefined ? '填 '+d+' 会使后面无解。' : L.where(j)+' 已经有 '+d+'。')+'还剩 '+(3-g.mistakes)+' 次机会。',true);
      animate(i,true); chime(165,123);
    } else if (result==='write') {
      const cleared=L.units.filter(a=>a.includes(i)&&a.every(j=>g.grid[j]));
      if (cleared.length) {
        const names = ['行','列','宫'].filter((_,n)=>L.units[n*9+[L.row,L.col,L.box][n](i)].every(j=>g.grid[j]));
        message(names.join('、')+'完成！已选中下一个空格。');
        for (const j of new Set(cleared.flat())) animate(j,false);
        chime(523,784,988);
      } else {
        message('正确！已选中下一个空格。');
        animate(i,false); chime(440+d*35);
      }
    } else {
      message(info[result]||'请选择空格。');
      if (result===kind) chime(523);
    }
    render();
    if (L.status(g)!=='playing') finish();
    else if (result===kind || result==='wrong') save();
  }
  function guide() {
    if (!running) return;
    if (!hint) {
      hint=L.reason(g.grid,g.selected);
      g.hints++;
      g.selected=hint.i; pencil=false;
      message(hint.clue,false,'① '+hint.title);
      save();
    } else if (!hint.explained) {
      hint.explained=true;
      message(hint.why,false,'② '+hint.title);
    } else {action('write',hint.d);return}
    chime(784); render();
  }
  load();
  const soundLabel = () => {
    $('sound').textContent=db.sound?'音效开':'音效关';
    $('sound').setAttribute('aria-pressed',db.sound);
  };
  soundLabel();
  $('sound').onclick=()=>{
    db.sound=!db.sound; soundLabel(); persist();
    if (db.sound) {enableAudio();chime(659,880)}
  };
  $('book').onclick=()=>library();
  $('back').onclick=home;
  $('daily').onclick=()=>start(today());
  $('quick').onclick=quickMenu;
  $('help').onclick=help;
  $('restart').onclick=restart;
  $('pause').onclick=pause;
  $('continue').onclick=begin;
  $('shelf').onclick=()=>library();
  $('again').onclick=restart;
  $('exit').onclick=home;
  $('leave').onclick=home;
  $('hint').onclick=guide;
  $('pencil').onclick=togglePencil;
  for (const kind of ['undo','erase','auto']) $(kind).onclick=()=>action(kind);
  document.addEventListener('pointerdown',e=>{
    if (e.target.closest('main,header,dialog')) enableAudio();
  });
  document.addEventListener('keydown',e=>{
    if (!running || document.hidden || document.querySelector('dialog[open]') ||
        e.defaultPrevented || e.isComposing || e.altKey || e.metaKey || e.ctrlKey ||
        e.target.closest('#arcade-chat,input,textarea,select,[contenteditable],[role="dialog"]')) return;
    const k=e.key.toLowerCase(), i=g.selected;
    const arrows={arrowup:[-1,0],arrowdown:[1,0],arrowleft:[0,-1],arrowright:[0,1]};
    if (Object.hasOwn(arrows,k)) {
      const [dr,dc]=arrows[k];
      e.preventDefault();
      select((L.row(i)+dr+9)%9*9+(L.col(i)+dc+9)%9,true);
      return;
    }
    const cmds={escape:pause,n:togglePencil,z:()=>action('undo'),h:guide,
      backspace:()=>action('erase'),delete:()=>action('erase')};
    const digit=/^[1-9]$/.test(k);
    if (!digit && !Object.hasOwn(cmds,k)) return;
    e.preventDefault();
    if (e.repeat) return;
    enableAudio();
    if (digit) action(pencil?'note':'write',Number(k));
    else cmds[k]();
  });
  for (const event of ['arcade-pause','blur','pagehide']) window.addEventListener(event,pause);
  document.addEventListener('visibilitychange',()=>{if (document.hidden) pause()});
  setInterval(tick,300);
  setInterval(()=>{if (running) save()},10000);
  home();
})();
