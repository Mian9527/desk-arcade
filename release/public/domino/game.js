'use strict';
(() => {
  const E = window.Domino;
  const $ = id => document.getElementById(id);
  const game = $('game'), panel = $('panel'), shell = $('shell');
  const btn = (key, label, cls = '', attrs = '') =>
    `<button class="${cls}" data-do="${key}" ${attrs}>${label}</button>`;
  const name = seat => seat ? '阿帆' : '你';
  const difficulty = level => level === 'sharp' ? '高手' : '轻松';
  const modeName = s => s.mode === 'league' ? '百点积分赛' : '单盘快打';
  globalThis.window?.ArcadeSolo?.track?.('table',()=>s);
  let s = null, selected = '', timer, context, failed = false, fresh = false;

  function unavailable() {
    failed = true;
    $('warning').textContent = '本机存储受限，当前进度仅在本页保留。';
  }
  function read(key) {
    try { return localStorage.getItem('domino.' + key); }
    catch { unavailable(); return null; }
  }
  function write(key, value) {
    try {
      if (value === null) localStorage.removeItem('domino.' + key);
      else localStorage.setItem('domino.' + key, value);
    } catch { unavailable(); }
  }
  const raw = read('league');
  let saved = E.decode(raw);
  if (raw !== null && (!saved || saved.mode !== 'league' || E.over(saved))) {
    saved = null;
    $('warning').textContent = '积分赛存档无效，可以重新开赛。';
  }
  let sound = read('sound') !== 'off';
  let level = read('level') === 'easy' ? 'easy' : 'sharp';
  let record = [0,0,0];
  try {
    const values = JSON.parse(read('record'));
    if (Array.isArray(values) && values.length === 3 &&
      values.every(n => Number.isSafeInteger(n) && n >= 0)) record = values;
  } catch {}
  function save() {
    if (s.mode === 'league') {
      saved = E.over(s) ? null : s;
      write('league', saved ? E.encode(saved) : null);
      if (!failed) $('warning').textContent = '';
    }
  }
  function updateAudio() {
    $('audio').textContent = sound ? '音效开' : '音效关';
    $('audio').setAttribute('aria-pressed', String(sound));
  }
  function play(kind) {
    if (!sound) return;
    try {
      context ||= new (window.AudioContext || window.webkitAudioContext)();
      if (context.state === 'suspended') context.resume().catch(()=>{});
      const notes = {
        win:[392,494,587,784], loss:[392,330,247], tie:[392,392],
        deal:[330,494,659], draw:[277,349], choose:[624], put:[740,460], pass:[220]
      }[kind];
      notes.forEach((f,i) => {
        const short = kind === 'put', o = context.createOscillator(), volume = context.createGain();
        const t = context.currentTime + i * (short ? .035 : .095);
        o.type = 'triangle';
        o.frequency.setValueAtTime(f,t);
        if (short) o.frequency.exponentialRampToValueAtTime(f/2,t+.06);
        volume.gain.setValueAtTime(.001,t);
        volume.gain.linearRampToValueAtTime(.12,t+.006);
        volume.gain.exponentialRampToValueAtTime(.001,t+(short ? .08 : .23));
        o.connect(volume).connect(context.destination);
        o.start(t); o.stop(t+.25);
      });
    } catch {}
  }

  const dots = ['', '5', '19', '159', '1379', '13579', '134679'];
  function half(n) {
    return `<i class="half n${n}">${[...dots[n]].map(d => '<b class="d'+d+'"></b>').join('')}</i>`;
  }
  function tile(t, cls = '') {
    return `<span class="tile ${cls}" aria-hidden="true">${half(t[0])}${half(t[1])}</span>`;
  }
  const label = t => t[0]+' · '+t[1];
  function activity() {
    clearTimeout(timer);
    if (!s || s.result || panel.open || document.hidden) {
      window.ArcadeSolo?.active(false);
      return;
    }
    window.ArcadeSolo?.active(true);
    if (s.turn === 1) timer = setTimeout(() => {
      if (s && !s.result && !panel.open && !document.hidden && s.turn === 1) move(E.choose(E.view(s)));
    }, s.log.at(-1) === 'D' ? 485 : 950);
  }

  function home() {
    s = null;
    selected = '';
    $('pause').hidden = true;
    activity();
    game.innerHTML = `<section class="poster">
      <div class="picture"><img src="/art/domino-cover.webp" alt=""></div>
      <div class="choices">
       <div class="eyebrow">日落码头　 /　 06 号桌</div>
       <h1>双六接龙</h1>
       <p class="intro">双人对战 · 你与电脑各拿 7 张<br>对上点数，接在任一端。先出完就赢！</p>
       <div class="levels"><img src="sailor.svg" alt="">对手 · 阿帆
        <div>${['easy','sharp'].map(l=>btn(l,difficulty(l),'', 'aria-pressed="'+(l===level)+'"')).join('')}</div>
       </div>
       <div class="launch">
       ${saved ? btn('resume',`继续积分赛 <small>第 ${saved.round} 盘 · ${saved.scores.join(' ∶ ')} · ${difficulty(saved.level)}</small>`,'hot') : ''}
       ${btn('single','单盘快打 <small>一盘定胜负</small>', saved ? 'cool' : 'hot')}
       ${btn('league',(saved?'重开积分赛':'百点积分赛')+' <small>先得 100 分 · 自动存档</small>',saved?'plain':'cool')}
       </div>
       <div class="record">本机战绩　<b>${record[0]}</b> 胜　<b>${record[1]}</b> 负　<b>${record[2]}</b> 平</div>
      </div>
    </section>`;
  }

  function begin(state) {
    s = state;
    selected = '';
    fresh = false;
    save();
    play('deal');
    render();
  }

  function move(action) {
    if (!E.act(s,action)) return;
    selected = '';
    fresh = true;
    save();
    if (s.result) {
      const i = s.result.winner === -1 ? 2 : s.result.winner;
      if (E.over(s)) { record[i]++; write('record',JSON.stringify(record)); }
      play(['win','loss','tie'][i]);
    } else play(action === 'P' ? 'pass' : action === 'D' ? 'draw' : 'put');
    render();
  }

  function chain() {
    if (!s.chain.length) return `<div class="empty"><strong>从任意一张开始</strong><span>首张落桌后，两端都能接牌</span></div>`;
    const last = s.log.at(-1)[0];
    let html = '';
    for (let i=0; i<s.chain.length; i+=7) {
      const reverse = (i/7)%2 === 1;
      const row = s.chain.slice(i,i+7);
      html += `<div class="row ${reverse?'back':''} ${s.chain.length<=7?'center':''} ${i+7<s.chain.length?'bend':''}">`;
      html += row.map((t,j) => {
        const first = i+j === 0, end = i+j === s.chain.length-1;
        const latest = (first && last === 'L') || (end && last === 'R');
        const edge = (first?' start':'')+(end?' finish':'');
        return tile(t,'flat'+edge+(latest ? ' latest'+(fresh?' land':'') : ''));
      }).join('') + '</div>';
    }
    return `<div class="chain" role="img" aria-label="从左端到右端 ${s.chain.map(label).join('，')}">${html}</div>`;
  }

  function history() {
    if (!s.log.length) return name(s.starter) + '先手';
    const last = s.log.at(-1);
    const who = name(s.result || last === 'D' ? s.turn : 1-s.turn);
    if (last === 'D') {
      let count = 1;
      while (s.log.at(-count-1) === 'D') ++count;
      return who + '抽了 ' + count + ' 张' + (s.turn ? '' : '　新牌 '+label(s.hands[0].at(-1)));
    }
    if (last === 'P') return who + '无牌可接，停一手';
    return who + (s.chain.length===1?'首出 ':last[0]==='L'?'接左端 ':'接右端 ') + label(last.slice(1));
  }

  function controls(legal) {
    const [a,b] = E.ends(s.chain);
    const forced = ['D','P'].includes(legal[0]);
    const edge = (side,n) => {
      if (!n) return '<span></span>';
      const can = !s.turn && selected && legal.includes(side+selected);
      return btn(side,(side==='L'?'← 左端 ':'右端 → ')+`<b>${n}</b>`, 'cap '+side, can?'':'disabled');
    };
    let prompt;
    if (s.turn) prompt = '<strong class="thinking">阿帆思考中…</strong>';
    else if (forced) prompt = btn('force',legal[0]==='D'?'无牌可接 · 抽一张':'牌池已空 · 停一手','hot force');
    else if (selected) prompt = `<strong>选接哪一端</strong>　${btn('cancel','取消','cancel')}`;
    else prompt = '<strong>' + (a ? '轮到你 · 点亮牌接龙' : '你先手 · 点任意牌') + '</strong>';
    return `<div class="controls">${edge('L',a)}<div aria-live="polite">${prompt}</div>${edge('R',b)}</div>`;
  }

  function hand(legal) {
    const cards = s.hands[0];
    return `<div class="tray"><div class="caption"><strong>你的手牌　${cards.length} 张</strong>
      <span>余 ${E.points(cards)} 点</span></div>
      <div class="hand ${cards.length>10?'many':''}">${cards.map((t,i) => {
        const can = s.turn === 0 && legal.some(m=>m.slice(1)===t);
        const recent = !s.turn && i === cards.length-1 && s.log.at(-1) === 'D';
        const cls = 'card'+(selected===t?' chosen':'')+(recent && fresh?' drawn':'');
        return btn('card',tile(t)+(i<10?'<kbd>'+((i+1)%10)+'</kbd>':''),cls,
          `data-tile="${t}" aria-label="出牌 ${label(t)}" aria-pressed="${t===selected}" ${can?'':'disabled'}`);
      }).join('')}</div></div>`;
  }

  function settlement() {
    const {winner,blocked,gain,sums} = s.result;
    const done = E.over(s);
    const title = winner < 0 ? '平局' : (winner ? '阿帆' : '你') + (done && s.mode==='league'?'赢得积分赛！':'赢了这盘！');
    return `<div class="result">
      <div><h2>${title}</h2>
      <p>${blocked?'封局 · 比剩余点数':name(winner)+'出完手牌'}　${winner<0?'同点，不计分':name(winner)+' +'+gain+' 分'}</p></div>
      <div class="remaining">${s.hands.map((h,i)=>`<div><span>${name(i)} · ${sums[i]} 点</span>
        <div aria-label="${h.map(label).join('，')}">${h.map(t=>tile(t)).join('') || '已出完'}</div></div>`).join('')}</div>
      <div class="actions">${done?btn('again',s.mode==='league'?'再赛一场':'再来一盘','hot'):btn('next','下一盘','hot')}${btn('menu','主菜单')}</div>
    </div>`;
  }

  function render() {
    $('feedback').textContent = '';
    const legal = E.legal(s);
    const count = s.hands[1].length;
    $('pause').hidden = !!s.result;
    game.innerHTML = `<section class="table">
     <div class="scorebar">
      <div class="player"><img src="sailor.svg" alt=""><div><strong>阿帆 · ${difficulty(s.level)}</strong><span>电脑　${count} 张</span></div>
      <div class="backs" aria-hidden="true">${'<i></i>'.repeat(count)}</div></div>
      <div class="score"><span>${modeName(s)}${s.mode==='league'?'　·　第 '+s.round+' 盘':''}</span>
      <strong>你 <b>${s.scores[0]}</b> ∶ <b>${s.scores[1]}</b> 阿帆</strong></div>
      <div class="stock"><i></i>牌池 <b>${s.stock.length}</b></div>
     </div>
     <div class="felt"><div class="log" role="status">${history()}</div>${chain()}</div>
     ${s.result ? settlement() : controls(legal)+hand(legal)}
    </section>
    <div class="help">${s.mode==='league'?(failed?'本页暂存':'积分赛自动存档')+'　·　先到 100 分':'单盘快打　·　先出完获胜'}<span>数字键出牌　← → 选端　空格抽牌或停手　Esc 暂停</span></div>`;
    fresh = false;
    activity();
  }

  function select(t) {
    if (s.turn || !t) return;
    const moves = E.legal(s).filter(m=>m.slice(1)===t);
    if (moves.length===1) return move(moves[0]);
    if (!moves.length) {
      const feedback = $('feedback');
      feedback.textContent = '这张牌接不上，请按桌面提示操作。';
      clearTimeout(feedbackTimer);
      feedbackTimer = setTimeout(() => { feedback.textContent = ''; }, 1800);
      return;
    }
    selected = selected === t ? '' : t;
    play('choose');
    render();
  }

  function modal(kind, title, body, actions) {
    if (panel.open) dismiss();
    panel.dataset.kind = kind;
    panel.innerHTML = `<h2 id="heading">${title}</h2><div class="copy">${body}</div><div class="actions">${actions}</div>`;
    if (kind === 'paused') {
      shell.inert = true;
      panel.open = true;
    } else panel.showModal();
    activity();
  }
  function dismiss() {
    if (panel.dataset.kind === 'paused') {
      panel.open = false;
      shell.inert = false;
    } else panel.close();
  }
  function pause() {
    if (!s || s.result || panel.open) return;
    modal('paused','对局已暂停',`<p>${modeName(s)}　·　第 ${s.round} 盘　·　你 ${s.scores.join(' ∶ ')} 阿帆</p>
      <p>${s.mode==='single'?'回主菜单将结束本盘。':failed?'本赛仅在本页暂存。':'进度已保存在本机。'}</p>`,
      btn('play','继续对局','hot') + btn('rules','玩法教学') + btn('restart','重新开始') + btn('menu','主菜单'));
  }
  let fromPause = false, feedbackTimer;
  function rules() {
    fromPause = panel.open && panel.dataset.kind === 'paused';
    modal('rules','玩法教学',`
      <div class="demo">${tile('24','flat')}${tile('46','flat latest')}${tile('60','flat')}</div>
      <p>相邻数字要相同。上图左端是 2，右端是 0。空白算 0，只接空白。对子也照常接，不分叉。</p>
      <h3>发牌与接龙</h3><p>双六共 28 张，双方各拿 7 张，余下 14 张进牌池。首盘随机先手，之后轮流先手。首张任出，之后交替出一张。</p>
      <p>点亮牌直接出，自动翻向。两端都能接时，再点左端或右端。链条折返时按箭头看，蓝端为左，黄端为右。</p>
      <h3>抽牌与封局</h3><p>能出必出。无牌可接时逐张抽，抽到能接为止。牌池空了仍不能接就停一手。连续两人停手即封局。</p>
      <h3>如何得分</h3><p>先出完的人获胜，拿到对方手牌的全部点数。封局时手牌总点少的一方赢得差额，同点算平。单盘立即结算，积分赛累计先到 100 分获胜，每步自动保存。战绩按整场统计。</p>
      <p>轻松的阿帆随机选牌，高手会留后路。试试把两端都留成你手中最多的数字。</p>
      <p>数字 1 至 9、0 选前十张，方向键左右选端，空格抽牌或停手。Esc 取消选牌或暂停。B 打开随手记。</p>`,
      btn('back','知道了','hot'));
    window.ArcadeSolo?.guide?.('#heading');
  }

  const parent = document.querySelector('header a');
  function askLeave(kind) {
    const impact = s.mode === 'single' ? '离开后本盘结束，无法继续。'
      : failed ? '进度仅在本页保留，离开页面可能丢失进度。' : '进度已保存在本机，可继续积分赛。';
    modal(kind,kind === 'exit' ? '返回上一级？' : '回主菜单？',impact,
      btn('back','取消','hot') + btn(kind,'确认离开','danger'));
  }
  parent.addEventListener('click', e => {
    if (!s || s.result || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    askLeave('exit');
  });

  function action(key, t) {
    if (key==='sound') {
      sound=!sound; write('sound',sound?'on':'off'); updateAudio(); play('choose'); return;
    }
    if (key==='rules') return rules();
    if (key==='pause') return pause();
    if (key==='menu' && s && !s.result) return askLeave('leave');
    if (key==='exit') return location.assign(parent.href);
    if (key==='leave' || key==='menu') { dismiss(); return home(); }
    if (key==='back') {
      const kind = panel.dataset.kind;
      dismiss();
      if (kind==='exit' || (kind==='rules' && !fromPause)) return activity();
      pause();
      if (panel.open) panel.querySelector('[data-do="'+(kind==='rules'?'rules':kind==='leave'?'menu':'restart')+'"]').focus();
      return;
    }
    if (key==='play') { dismiss(); return activity(); }
    if (key==='restart' || (key==='league' && saved)) {
      const league = !s || s.mode==='league';
      return modal('restart',league?'重开积分赛？':'重开本盘？',
        league?'当前积分和牌局将被新比赛替换。':'本盘将重新洗牌发牌。',
        btn('confirm','确认重开','hot') + btn('back','取消'));
    }
    if (key==='confirm') { dismiss(); return begin(E.start(s?.mode || 'league',s?.level || level)); }
    if (panel.open) return;
    if (!s) {
      if (key==='easy' || key==='sharp') {
        level=key;
        write('level',level);
        for (const b of game.querySelectorAll('.levels button')) {
          b.setAttribute('aria-pressed',String(b.dataset.do===level));
        }
        play('choose');
        return;
      }
      if (key==='resume' && saved) return begin(saved);
      if (key==='single' || key==='league') return begin(E.start(key,level));
      return;
    }
    if (s.result) {
      if (key==='next') begin(E.next(s));
      if (key==='again') begin(E.start(s.mode,s.level));
      return;
    }
    if (s.turn) return;
    if (key==='card') select(t);
    if (key==='cancel') { selected=''; render(); }
    if (key==='L' || key==='R') move(key+selected);
    if (key==='force' && ['D','P'].includes(E.legal(s)[0])) move(E.legal(s)[0]);
  }

  for (const root of [shell,panel]) root.addEventListener('click', e => {
    const b = e.target.closest('button[data-do]');
    if (b && !b.disabled) action(b.dataset.do, b.dataset.tile);
  });
  panel.addEventListener('cancel', e => { e.preventDefault(); action('back'); });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) pause(); });
  window.addEventListener('keydown', e => {
    if (!s || s.result || e.defaultPrevented || e.isComposing || e.repeat || e.ctrlKey ||
        e.metaKey || e.altKey || e.shiftKey || document.querySelector('dialog[open]') ||
        e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable],dialog')) return;
    if (e.key==='Escape') { e.preventDefault(); action(selected?'cancel':'pause'); return; }
    if (s.turn) return;
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); select(s.hands[0][(+e.key+9)%10]); }
    else if (selected && ['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault(); action(e.key==='ArrowLeft'?'L':'R');
    } else if (e.code==='Space' && !e.target.closest?.('button,a') && ['D','P'].includes(E.legal(s)[0])) {
      e.preventDefault(); action('force');
    }
  });
  updateAudio();
  home();
})();
