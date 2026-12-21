'use strict';
(() => {
  const H = window.Hexland, $ = id => document.getElementById(id);
  const app = $('app'), sheet = $('sheet');
  const RES = H.RES, {BUILD, DEV} = H;
  const resNames = ['晶石', '云木', '星麦', '浮鱼', '熔砂'];
  const resColor = ['#7d8fd6', '#3f8f5f', '#e3b23c', '#3d9bb5', '#c9764a'];
  const devNames = ['巡卫', '急行', '丰饶', '独占', '星辉'];
  const seatColor = ['#e2624a', '#ffd76a', '#7fd1c2', '#c39bf0'];
  const rivals = [
    ['赤狐', '抢点', '优先抢点数高的地块，营地连成片。'],
    ['棕熊', '均衡', '讲究资源种类齐全，哪样都不缺。'],
    ['白鸮', '扩张', '爱修栈道抢位置，星港升得慢。']
  ];
  const button = (act, title, cls = '', val = '') =>
    '<button data-act="' + act + '" class="' + cls + '" data-val="' + val + '">' + title + '</button>';
  const badge = '<img class="badge" src="wing.svg" alt="">';
  const info = i => rivals[(s.style + i - 1) % 3];
  const name = i => i ? info(i)[0] : '你';
  const pips = n => H.PIPS[n] || 0;
  window.ArcadeSolo?.track?.('strategy', () => s);
  let s, screen, modal = '', timer, audio, mode = null, pending = null, discardPicks = [];
  let n = 3, style = 0, target = 10, speed = 1;
  const saves = window.HexlandStore(H, () => localStorage, warn);
  const {read, write} = saves;
  function warn(t) {
    $('warning').hidden = false;
    $('warning').textContent = t;
  }
  if (read('last')) target = Number(read('last')) || 10;
  function defaults() {
    const saved = saves.get(target);
    if (saved) { n = saved.n; style = saved.style; }
  }
  defaults();
  let sound = read('sound') !== '0';
  function soundLabel() { $('sound').setAttribute('aria-pressed', String(sound)); $('sound').textContent = sound ? '音效开' : '音效关'; }
  soundLabel();
  function unlock() {
    if (!sound) return;
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch { sound = false; soundLabel(); }
  }
  function tone(notes, length = .12) {
    if (!audio || !sound || audio.state !== 'running') return;
    notes.forEach((freq, i) => {
      const t = audio.currentTime + i * .082, voice = audio.createOscillator(), gain = audio.createGain();
      voice.type = 'triangle';
      voice.frequency.setValueAtTime(freq, t);
      voice.frequency.exponentialRampToValueAtTime(freq * .94, t + length);
      gain.gain.setValueAtTime(.001, t);
      gain.gain.linearRampToValueAtTime(.085, t + .008);
      gain.gain.exponentialRampToValueAtTime(.001, t + length);
      voice.connect(gain).connect(audio.destination);
      voice.start(t); voice.stop(t + length + .01);
    });
  }

  function active(on) {
    clearTimeout(timer);
    window.ArcadeSolo?.active(on);
    $('pause').hidden = screen !== 'live';
  }
  function hide() {
    modal = '';
    if (sheet.open) sheet.close();
  }
  function show(kind, title, body) {
    active(false);
    modal = kind;
    sheet.classList.toggle('manual', kind === 'help');
    sheet.innerHTML = '<h2 id="heading">' + title + '</h2>' + body;
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
    if (kind !== 'help') sheet.querySelector('button:not(:disabled)')?.focus({preventScroll: true});
  }
  let guideFromPause = false;
  function closePanel() {
    if (modal === 'help') {
      hide();
      if (guideFromPause) {
        pause();
        sheet.querySelector('[data-act="help"]')?.focus();
      } else if (screen === 'live') render();
      return;
    }
    const last = modal;
    hide();
    if (screen === 'live' && last === 'confirm') pause();
    else if (screen === 'live') render();
  }
  const progress = state => state.phase === 'setup' ? '开局放置' : '第 ' + state.round + ' 回合';
  function pause() {
    if (screen !== 'live' || modal) return;
    show('pause', '已暂停', `<p>${n} 人 · 目标 ${target} 分 · ${progress(s)}</p>
      <div class="stack">${button('resume', '继续游戏', 'primary')}${button('help', '玩法')}${button('restart', '重新开局')}${button('menu', '返回菜单')}</div>`);
  }

  function menu() {
    hide();
    screen = 'menu';
    active(false);
    const saved = saves.get(target), resumed = saved && !saved.result;
    const opt = (act, v, t, choice) => '<button class="' + (v === choice ? 'sel' : '') + '" data-act="' + act + '" data-val="' + v + '" aria-pressed="' + (choice === v) + '">' + t + '</button>';
    app.innerHTML = `<section id="home">
      <img class="cover" src="/art/hexland-cover.webp" alt="星屿拓荒封面">
      <div class="menu">
        <p class="eyebrow">原创桌游 · 版图策略</p>
        <h1>星屿拓荒</h1>
        <p class="tagline">掷骰收资源，修栈道、建营地，<b>先到目标分</b>。</p>
        <div class="seg">${[8, 10, 12].map(x => opt('target', x, x + ' 分<small>' + (x === 8 ? '快局' : x === 10 ? '标准' : '长局') + '</small>', target)).join('')}</div>
        <div class="line"><b>牌桌</b><div class="seg">${[2, 3, 4].map(x => opt('size', x, x + ' 人', n)).join('')}</div></div>
        <div class="line"><b>${n === 2 ? '对手' : '首位对手'}</b><div class="seg">${rivals.map(([who], x) => opt('style', x, who, style)).join('')}</div></div>
        <div class="blurb muted"><strong>${rivals[style][1]}</strong>　${rivals[style][2]}</div>
        <div class="actions">
          ${button('new', '开始游戏', 'primary')}
          ${resumed ? button('load', '继续游戏', 'choice') : ''}
        </div>
        ${saved ? '<div class="record">' + ((resumed ? '存档' : '上场') + ' · ' + saved.n + ' 人 · ' + progress(saved)) + '</div>' : ''}
      </div>
    </section>`;
  }

  function enter(state) {
    hide();
    s = state;
    n = s.n; style = s.style; target = s.target;
    screen = s.result ? 'result' : 'live';
    mode = pending = null;
    discardPicks = [];
    saves.save(s);
    tone([392, 523, 659]);
    render();
  }
  function fresh() { enter(H.start({n, style, target})); }

  // ── 版图绘制 ───────────────────────────────────────────────
  const SQ3 = Math.sqrt(3);
  function hexPoints(cx, cy, r) {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 180 * (60 * i - 30);
      pts.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1));
    }
    return pts.join(' ');
  }
  function icon(res, cx, cy) {
    if (res < 0) return '';
    const c = '#ffffffd9';
    const shapes = [
      '<path d="M0-9 6-2 3 8H-3L-6-2Z" fill="' + c + '"/>',
      '<path d="M-7 7 0-9 7 7Z" fill="' + c + '"/><path d="M0-9V7" stroke="#2c6a47" stroke-width="1.5"/>',
      '<path d="M0 8V-2M0-2C-5-8-9-4-8 0M0-2C5-8 9-4 8 0" stroke="' + c + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
      '<path d="M-8 0Q0-8 8 0Q0 8-8 0ZM8 0 12-4V4Z" fill="' + c + '"/>',
      '<path d="M-8 7Q-2-9 2 0Q6-7 9 7Z" fill="' + c + '"/>'
    ];
    return '<g class="icon" transform="translate(' + cx.toFixed(1) + ' ' + (cy - 13).toFixed(1) + ')">' + shapes[res] + '</g>';
  }
  function board() {
    const R = 44;
    const vb = [-260, -230, 520, 460];
    const hexes = s.hexes.map((h, i) => {
      const cx = R * SQ3 * (h.q + h.r / 2), cy = R * 1.5 * h.r;
      const picking = s.turn === 0 && (s.phase === 'robber' || mode === 'knight') && i !== s.robber;
      const dots = h.res < 0 ? '' : '<g class="dot">' + Array.from({length: pips(h.num)}, (_, k) =>
        '<circle cx="' + (cx - (pips(h.num) - 1) * 3 + k * 6).toFixed(1) + '" cy="' + (cy + 17).toFixed(1) + '" r="1.7"/>').join('') + '</g>';
      return '<g class="hex' + (i === s.robber ? ' robber' : '') + (picking ? ' can' : '') + '" data-act="hex" data-val="' + i + '">' +
        '<polygon class="land" points="' + hexPoints(cx, cy, R - 1) + '" fill="' + (h.res < 0 ? '#8a8478' : resColor[h.res]) + '"/>' +
        icon(h.res, cx, cy) +
        (h.res < 0 ? '' : '<circle cx="' + cx.toFixed(1) + '" cy="' + (cy + 4).toFixed(1) + '" r="11" fill="#fbf4e2" stroke="#0b2a38" stroke-width="1.5"/><text class="num" x="' + cx.toFixed(1) + '" y="' + (cy + 8).toFixed(1) + '">' + h.num + '</text>') +
        dots +
        (i === s.robber ? '<g class="rob" transform="translate(' + cx.toFixed(1) + ' ' + (cy - 4).toFixed(1) + ')"><path d="M0-15 11-4 7 12H-7L-11-4Z" fill="#2a2440" stroke="#fbf4e2" stroke-width="2"/><circle cx="-4" cy="-2" r="2" fill="#fbf4e2"/><circle cx="4" cy="-2" r="2" fill="#fbf4e2"/></g>' : '') +
        '</g>';
    }).join('');
    const roads = s.edges.map((e, i) => {
      const a = s.verts[e.a], b = s.verts[e.b];
      const setupRoad = s.phase === 'setup' && s.setup.need === 'road' && s.roads[i] === -1 &&
        (s.edges[i].a === s.lastCamp || s.edges[i].b === s.lastCamp);
      const can = s.turn === 0 && (mode === 'road' ? H.canRoad(s, 0, i) : setupRoad);
      const owner = s.roads[i];
      return '<line class="' + (owner >= 0 ? 'road' : 'edge' + (can ? ' can' : '')) + '" x1="' + (a.x * R).toFixed(1) + '" y1="' + (a.y * R).toFixed(1) +
        '" x2="' + (b.x * R).toFixed(1) + '" y2="' + (b.y * R).toFixed(1) + '"' + (owner >= 0 ? ' stroke="' + seatColor[owner] + '"' : '') +
        (owner >= 0 ? '' : ' data-act="edge" data-val="' + i + '"') + '/>';
    }).join('');
    const builds = s.verts.map((v, i) => {
      const b = s.builds[i];
      const x = (v.x * R).toFixed(1), y = (v.y * R).toFixed(1);
      const can = s.turn === 0 && (mode === 'camp' ? H.canCamp(s, 0, i) : mode === 'port' ? H.canPort(s, 0, i) :
        s.phase === 'setup' && s.setup.need === 'camp' && H.freeVertex(s, i));
      const mark = b.owner < 0 ? '' : b.level === 2
        ? '<path class="port" d="M' + x + ' ' + (y - 13) + 'l9 6v9l-9 6-9-6v-9Z" fill="' + seatColor[b.owner] + '"/><circle cx="' + x + '" cy="' + (v.y * R - 2).toFixed(1) + '" r="3" fill="#0b2a38"/>'
        : '<path class="camp" d="M' + x + ' ' + (y - 9) + 'l8 8h-3v7h-10v-7h-3Z" fill="' + seatColor[b.owner] + '"/>';
      return mark + '<circle class="spot' + (can ? ' can' : '') + '" cx="' + x + '" cy="' + y + '" r="11"' +
        (can ? ' data-act="vertex" data-val="' + i + '"' : '') + '/>';
    }).join('');
    return '<svg viewBox="' + vb.join(' ') + '" role="img" aria-label="星屿版图">' + hexes + roads + builds + '</svg>';
  }

  function seatRow(p) {
    const on = s.turn === p;
    const b = s.builds.filter(x => x.owner === p);
    const pts = H.vp(s, p);
    // 只公开对手的手牌总数，不泄露具体资源。
    const res = p === 0
      ? s.hands[0].map((c, r) => '<span><i class="pip p' + r + '"></i>' + resNames[r] + '<i>' + c + '</i></span>').join('')
      : '<span>手牌 ' + s.hands[p].reduce((a, b) => a + b, 0) + ' 张</span>';
    const cards = p === 0 ? s.dev[0].hand.map((c, k) => c ? '<span class="badge2">' + devNames[k] + (k < 4 ? ' ' + c : '') + '</span>' : '').join('') : '';
    const honor = (s.longest === p ? '<span class="badge2">最长栈道</span>' : '') + (s.largest === p ? '<span class="badge2">最强巡卫</span>' : '');
    return `<div class="seat ${on ? 'on' : ''}">
      <i class="pip" style="background:${seatColor[p]}"></i>
      <b>${name(p)} <small>${p ? info(p)[1] + ' · ' : ''}营地 ${b.filter(x => x.level === 1).length} · 星港 ${b.filter(x => x.level === 2).length}${p ? '' : ' · 巡卫 ' + s.dev[0].knights}</small></b>
      <span class="pts">${pts} / ${s.target}</span>
      <div class="res">${res}${cards}${honor}</div>
    </div>`;
  }

  function phaseText() {
    if (s.result) return '';
    if (s.phase === 'setup') {
      const who = name(s.turn);
      return s.turn === 0 ? (s.setup.need === 'camp' ? '开局 · 点发亮的顶点放营地' : '开局 · 点营地旁的边修栈道')
        : who + ' 正在放置开局建筑…';
    }
    if (s.phase === 'discard') return '掷出 7 · 你需要弃掉 ' + s.discard + ' 张';
    if (s.phase === 'robber' && s.turn) return name(s.turn) + ' 正在移动盗匪…';
    if (s.phase === 'robber') return '掷出 7 · 点一块地放置盗匪';
    if (s.phase === 'roll') return s.turn === 0 ? '轮到你 · 先掷骰' : name(s.turn) + ' 正在掷骰…';
    if (s.turn) return name(s.turn) + ' 行动中…';
    if (mode === 'knight') return '巡卫 · 点一块地放置盗匪（再点「巡卫」可取消）';
    if (mode) return {road: '点发亮的边修栈道', camp: '点发亮的顶点建营地', port: '点自己的营地升级星港'}[mode];
    return '你的行动阶段 · 可建设、兑换或结束回合';
  }

  function controls() {
    if (s.phase === 'roll' && s.turn === 0) return button('roll', '掷骰', 'primary');
    if (s.phase !== 'main' || s.turn) return '';
    const can = c => s.hands[0].every((x, i) => x >= c[i]);
    const road = s.edges.some((_, i) => H.canRoad(s, 0, i));
    const actionButton = (act, text, enabled, val = '', selected = false) =>
      '<button data-act="' + act + '" data-val="' + val + '" class="' +
      (enabled ? 'can' : '') + (selected ? ' on' : '') + '"' +
      (act === 'mode' || act === 'dev' && val === DEV.knight ? ' aria-pressed="' + selected + '"' : '') +
      (enabled ? '' : ' disabled') + '>' + text + '</button>';
    const buttons = [
      actionButton('mode', s.freeRoads ? '栈道（免费 ' + s.freeRoads + '）' : '栈道',
        road && (s.freeRoads || can(H.COST.road)), 'road', mode === 'road'),
      actionButton('mode', '营地', can(H.COST.camp) && s.verts.some((_, i) => H.canCamp(s, 0, i)), 'camp', mode === 'camp'),
      actionButton('mode', '星港', can(H.COST.port) && s.verts.some((_, i) => H.canPort(s, 0, i)), 'port', mode === 'port'),
      actionButton('card', '星图', can(H.COST.card) && s.deck.length),
      actionButton('bank', '兑换', s.hands[0].some(x => x >= 4))
    ];
    for (const kind of [DEV.knight, DEV.road, DEV.plenty, DEV.monopoly]) {
      if (!s.dev[0].hand[kind]) continue;
      const available = !s.played && !s.bought[kind] && (kind !== DEV.road || road);
      buttons.push(actionButton('dev', devNames[kind], available, kind, kind === DEV.knight && mode === 'knight'));
    }
    return buttons.join('') + button('end', '结束回合', 'primary');
  }

  function table() {
    const dice = s.dice ? '<span class="dice" aria-label="掷出 ' + s.dice + ' 点"><b>' + s.diceFaces.join('</b><b>') + '</b></span>' : '';
    app.innerHTML = `<section id="play">
      <div class="hud panel">
        <h2 class="gameTitle">星屿拓荒</h2>
        <div class="stats"><div class="stat"><small>${n} 人 · 目标 ${s.target} 分</small><b>${progress(s)}</b></div></div>
        <div class="row">${button('log', '记录')}${button('speed', speed === 1 ? '常速' : '快速')}${button('restart', '重开')}${button('menu', '返回菜单')}</div>
      </div>
      <div class="desk">
      <div class="board">${board()}</div>
      <div class="side">
          <div class="turn"><i class="pip" style="background:${seatColor[s.turn]}"></i><span>${phaseText()}</span>${dice}</div>
        <div class="seats">${Array.from({length: s.n}, (_, p) => seatRow(p)).join('')}</div>
        <div class="panel"><h3>行动</h3><div class="acts">${controls()}</div></div>
      </div>
      </div>
      <p class="muted tips">点发亮的地块、顶点或边行动　　再点一次按钮可取消　　Esc 暂停</p>
    </section>`;
  }

  function results() {
    const win = s.result.winner === 0;
    const rows = s.result.points.map((p, i) => `<tr class="${i === s.result.winner ? 'won' : ''}"><th>${name(i)}</th><td>${p} 分</td></tr>`).join('');
    app.innerHTML = `<section class="receipt panel">
      ${badge}<div class="eyebrow">${n} 人　 /　 目标 ${target} 分　 /　 ${progress(s)}</div>
      <h2>${win ? '你赢了！' : name(s.result.winner) + ' 获胜'}</h2>
      <p>${win ? '星屿归你了。' : '下次抢点数更高的地块试试。'}</p>
      <table><thead><tr><th>玩家</th><th>得分</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="launch">${button('again', '再来一局', 'primary')}${button('menu', '返回菜单')}</div>
      <div>${button('log', '本局记录', 'link')}</div>
    </section>`;
  }

  function render() {
    screen = s.result ? 'result' : 'live';
    active(!s.result);
    if (s.result) { results(); return; }
    table();
    if (s.phase === 'discard' && modal !== 'discard') { discardPanel(); return; }
    if (s.turn) timer = setTimeout(() => {
      if (screen === 'live' && !modal && !document.hidden && H.step(s)) afterMove();
    }, 700 / speed);
  }
  function afterMove() {
    if (mode !== 'road' || !s.freeRoads || !s.edges.some((_, i) => H.canRoad(s, 0, i))) mode = null;
    const e = s.log.at(-1);
    if (s.result) tone(s.result.winner === 0 ? [392, 523, 659, 784, 1046] : [392, 330, 262], .3);
    else if (e?.type === 'roll') tone([300, 420], .09);
    else if (e?.type === 'produce') tone([523, 659], .09);
    else tone([440], .07);
    saves.save(s);
    render();
  }

  // ── 交互 ──────────────────────────────────────────────────
  function pickRes(title, body, onPick, minimum = 0) {
    const grid = resNames.map((t, i) => '<button data-act="pickres" data-val="' + i + '"' + (s.hands[0][i] < minimum ? ' disabled' : '') + '><b class="p' + i + '"></b>' + t + '<small>手中 ' + s.hands[0][i] + '</small></button>').join('');
    show('pick', title, body + '<div class="picks">' + grid + '</div>' + button('close', '取消'));
    pending = onPick;
  }
  function bank() {
    pickRes('银行兑换 · 4 换 1', '<p>先选你要交出的 4 张资源。</p>', give => {
      const grid = resNames.map((t, i) => i === give ? '' : '<button data-act="pickres" data-val="' + i + '"><b class="p' + i + '"></b>' + t + '</button>').join('');
      show('pick', '换成什么', '<p>交出 4 份' + resNames[give] + '，换回 1 份。</p><div class="picks">' + grid + '</div>' + button('close', '取消'));
      pending = get => {
        hide();
        if (H.trade(s, give, get)) afterMove();
        else render();
      };
    }, 4);
  }
  function discardPanel() {
    const need = s.discard, have = s.hands[0].reduce((a, b) => a + b, 0);
    const used = r => discardPicks.filter(x => x === r).length;
    const full = discardPicks.length >= need;
    // 已选满或该种资源已选完的按钮直接禁用，避免选超过持有量后确认无反应。
    const grid = resNames.map((t, i) => '<button data-act="drop" data-val="' + i + '" ' +
      (full || used(i) >= s.hands[0][i] ? 'disabled' : '') + '><b class="p' + i + '"></b>' + t + '<small>手中 ' + s.hands[0][i] + '</small></button>').join('');
    const chosen = discardPicks.map(r => '<i class="pip p' + r + '"></i>').join('');
    const ready = discardPicks.length === need;
    show('discard', '掷出 7 · 弃掉 ' + need + ' 张', '<p>你手里有 ' + have + ' 张，超过 7 张要弃掉一半。已选 ' + discardPicks.length + ' / ' + need + '：' + (chosen || '无') + '</p><div class="picks">' + grid + '</div>' +
      '<button data-act="dropok" class="primary" data-val=""' + (ready ? '' : ' disabled') + '>确认弃牌</button>' + button('resetDrops', '重新选择'));
  }
  function history() {
    const text = e => {
      if (e.type === 'roll') return name(e.seat) + ' 掷出 ' + e.dice;
      if (e.type === 'produce') return '产出：' + e.gains.map((g, p) => name(p) + ' +' + g.reduce((a, b) => a + b, 0)).join('，');
      if (e.type === 'camp') return name(e.seat) + (e.setup ? ' 开局放营地' : ' 建营地');
      if (e.type === 'road') return name(e.seat) + (e.setup ? ' 开局修栈道' : ' 修栈道');
      if (e.type === 'port') return name(e.seat) + ' 升级星港';
      if (e.type === 'card') return name(e.seat) + ' 买了星图';
      if (e.type === 'rob') return name(e.seat) + ' 移动盗匪' + (e.victim >= 0 ? '，抢了 ' + name(e.victim) + ' 一张' : '');
      if (e.type === 'discard') return name(e.seat) + ' 弃牌';
      if (e.type === 'trade') return name(e.seat) + ' 用 4 ' + resNames[e.give] + ' 换 1 ' + resNames[e.get];
      if (e.type === 'knight') return name(e.seat) + ' 打出巡卫';
      if (e.type === 'roadcard') return name(e.seat) + ' 打出急行';
      if (e.type === 'plenty') return name(e.seat) + ' 打出丰饶';
      if (e.type === 'monopoly') return name(e.seat) + ' 打出独占，收走 ' + e.got + ' 份' + resNames[e.res];
      if (e.type === 'end') return name(e.seat) + ' 结束回合';
      return e.type;
    };
    const log = s.log.slice(-60).map(e => '<li>' + text(e) + '</li>').reverse().join('');
    show('log', '本局记录', button('close', '返回') + '<ol reversed>' + (log || '<li>暂无记录</li>') + '</ol>');
  }

  function act(action, v) {
    unlock();
    if (action === 'sound') {
      sound = !sound;
      soundLabel();
      write('sound', sound ? '1' : '0');
      unlock(); tone([660, 880]);
      return;
    }
    if (action === 'help') {
      guideFromPause = modal === 'pause';
      show('help', '星屿拓荒 · 玩法', $('guide').innerHTML + button('close', '知道了', 'primary'));
      window.ArcadeSolo?.guide?.('#heading', '[data-act="close"]');
      sheet.querySelector('.arcade-guide-close')?.focus({preventScroll: true});
      sheet.scrollTop = 0;
      return;
    }
    if (action === 'close' || action === 'resume') return closePanel();
    if (action === 'pause') return pause();
    if (action === 'menu') return menu();
    if (action === 'log') return history();
    if (action === 'restart' || action === 'new') {
      if (action === 'new' && (!saves.has(target) || saves.get(target).result)) return fresh();
      return show('confirm', '重新开局？', '<p>本次会替换「' + target + ' 分」这一局的存档。另一种目标分不受影响。</p><div class="launch">' + button('close', '取消') + button('replace', '确认开局', 'primary') + '</div>');
    }
    if (action === 'replace' || action === 'again') return fresh();
    if (screen === 'menu') {
      if (action === 'load') return enter(saves.get(target));
      if (action === 'size') n = v;
      if (action === 'style') style = v;
      if (action === 'target') { target = v; defaults(); }
      tone([440], .055);
      menu();
      app.querySelector('[data-act="' + action + '"][data-val="' + v + '"]')?.focus({preventScroll:true});
      return;
    }
    if (screen !== 'live') return;
    if (action === 'speed') { speed = speed === 1 ? 3 : 1; return render(); }
    if (action === 'victim' && modal === 'victim' && pending) return pending(v);
    if (action === 'pickres' && modal === 'pick' && pending) return pending(v);
    if (action === 'drop' && modal === 'discard') {
      const used = discardPicks.filter(r => r === v).length;
      if (discardPicks.length < s.discard && used < s.hands[0][v]) discardPicks.push(v);
      return discardPanel();
    }
    if (action === 'resetDrops' && modal === 'discard') { discardPicks = []; return discardPanel(); }
    if (action === 'dropok' && modal === 'discard') {
      if (H.discard(s, discardPicks)) { discardPicks = []; hide(); return afterMove(); }
      return discardPanel();
    }
    if (s.turn || s.phase === 'discard') return;
    if (action === 'roll' && H.roll(s)) return afterMove();
    if (action === 'end' && H.end(s)) { mode = null; return afterMove(); }
    if (action === 'mode') { mode = mode === v ? null : v; return render(); }
    if (action === 'card' && H.build(s, BUILD.card)) return afterMove();
    if (action === 'bank') return bank();
    if (action === 'dev') {
      if (v === DEV.knight) { mode = mode === 'knight' ? null : 'knight'; return render(); }
      if (v === DEV.road && H.play(s, DEV.road)) { mode = 'road'; return afterMove(); }
      if (v === DEV.plenty) return pickRes('丰饶 · 任取两份', '<p>先选第一份。</p>', a =>
        pickRes('丰饶 · 再选一份', '<p>已选 ' + resNames[a] + '。</p>', b => {
          hide();
          if (H.play(s, DEV.plenty, a, b)) afterMove(); else render();
        }));
      if (v === DEV.monopoly) return pickRes('独占 · 选一种资源', '<p>收走所有人手里的这一种。</p>', r => {
        hide();
        if (H.play(s, DEV.monopoly, r)) afterMove(); else render();
      });
    }
    if (action === 'vertex') {
      if (s.phase === 'setup' && s.setup.need === 'camp' && H.place(s, v)) return afterMove();
      if (mode === 'camp' && H.build(s, BUILD.camp, v)) { mode = null; return afterMove(); }
      if (mode === 'port' && H.build(s, BUILD.port, v)) { mode = null; return afterMove(); }
    }
    if (action === 'edge') {
      if (s.phase === 'setup' && s.setup.need === 'road' && H.link(s, v)) return afterMove();
      if (mode === 'road' && H.build(s, BUILD.road, v)) { mode = s.freeRoads > 0 ? 'road' : null; return afterMove(); }
    }
    if (action === 'hex' && s.phase === 'robber' && H.rob(s, v, pickVictim(v))) return afterMove();
    if (action === 'hex' && mode === 'knight') {
      const victim = pickVictim(v);
      if (victim !== null && H.play(s, DEV.knight, v, victim)) { mode = null; return afterMove(); }
    }
  }
  // 移动盗匪时若只有一个可抢的对手就直接选他，多个则询问。
  function pickVictim(hex) {
    const targets = H.victimsAt(s, hex, 0);
    if (targets.length === 0) return -1;
    if (targets.length === 1) return targets[0];
    const grid = targets.map(p => '<button data-act="victim" data-val="' + p + '">' + name(p) + '<small>手牌 ' + s.hands[p].reduce((a, b) => a + b, 0) + '</small></button>').join('');
    show('victim', '抢谁的资源', '<p>这块地挨着多位对手。</p><div class="picks">' + grid + '</div>' + button('close', '取消'));
    pending = p => {
      hide();
      const ok = mode === 'knight' ? H.play(s, DEV.knight, hex, p) : H.rob(s, hex, p);
      mode = null;
      if (ok) afterMove(); else render();
    };
    return null;
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled || modal && !sheet.contains(b)) return;
    // data-val 可能是数字（顶点、边、地块、牌种），也可能是文字（建设模式），按内容判断。
    const val = b.dataset.val;
    act(b.dataset.act, val === undefined || val === '' ? undefined : /^-?\d+$/.test(val) ? Number(val) : val);
  });
  sheet.addEventListener('cancel', e => { e.preventDefault(); closePanel(); });
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.repeat ||
        screen !== 'live' || modal || document.querySelector('dialog[open]') ||
        e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],a,[role="dialog"]')) return;
    if (e.key === 'Escape') { e.preventDefault(); pause(); }
  });
  function away() {
    if (screen !== 'live') return;
    const notes = document.querySelector('dialog[open]:not(#sheet)');
    if (notes) {
      active(false);
      notes.addEventListener('close', pause, {once: true});
    } else pause();
  }
  window.addEventListener('arcade-pause', away);
  window.addEventListener('blur', away);
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  menu();
})();
