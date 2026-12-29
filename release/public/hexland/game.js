'use strict';
(() => {
  const online = typeof IslandRoom !== 'undefined';
  const root = online ? IslandRoom : document;
  const H = window.Hexland, $ = id => root.getElementById(id);
  let me = 0, connection;
  const acting = () => s.turn === me && (!online || connection?.can);
  function move(op, ...args) {
    if (!online) return H[op](s,...args);
    if (!acting() || args.includes(null)) return false;
    if (op === 'build' && args.length === 1) args.push(0);
    if (op === 'play') while (args.length < 3) args.push(-1);
    connection.submit('answer',{data:[op,...args]});
    return true;
  }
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
  const name = i => i === me ? '你' : online ? connection.name(i).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;') : info(i)[0];
  const pips = n => H.PIPS[n] || 0;
  let lesson;
  window.ArcadeSolo?.track?.('strategy', () => lesson ? null : s);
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
    if (online) return;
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
    if (lesson) {
      lesson = s = mode = null;
      const url = new URL(location.href);
      url.searchParams.delete('tutorial');
      if (url.protocol !== 'file:') window.history.replaceState(window.history.state, '', url);
    }
    screen = 'menu';
    active(false);
    const saved = saves.get(target), resumed = saved && !saved.result;
    const opt = (act, v, t, choice) => '<button class="' + (v === choice ? 'sel' : '') + '" data-act="' + act + '" data-val="' + v + '" aria-pressed="' + (choice === v) + '">' + t + '</button>';
    // 菜单每次重新创建，首帧就采用封面布局，避免观察尺寸时再次改变高度。
    app.innerHTML = `<section id="home" data-launch-scene>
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
          ${button('learn', '新手教学 · 跟着建营地', 'choice')}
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

  const lessons = [
    ['点金圈，放第一座营地', '你用红色，先到 8 分就赢。营地值 1 分。选三块地交界的角，以后三块地都能给你材料。'],
    ['点金色虚线，修第一条栈道', '红色小屋就是你的营地。栈道是路，要从小屋旁边接出去。开局这条路免费。'],
    ['再点金圈，放第二座营地', '黄色是电脑，它已放好两座。你的新营地会立刻从旁边三块地各收一份材料。'],
    ['点虚线，修第二条免费路', '你已有 2 分。看看材料栏，刚收到云木、星麦、熔砂各 1 份。开局后再修路就要花材料了。'],
    ['点「掷骰」，看哪块地发材料', '两颗骰子加起来是几，数字相同的地就出产。只有挨着它的小屋才能收到。教学里的点数固定。'],
    ['掷出 6，收到了浮鱼', '第一座小屋挨着蓝色的 6。现在点「栈道」，准备花 1 云木和 1 熔砂，把路再接长一段。'],
    ['点虚线，接长第一条路', '两座营地不能紧挨着。再修这一段，中间就能空出一个路口，路尽头就能建新营地。'],
    ['点「结束回合」，让电脑掷骰', '修路不加分。现在还剩星麦和浮鱼，建营地还缺云木和熔砂。别人掷骰时，你也能收材料。'],
    ['电脑掷出 11，你也拿到云木', '第二座小屋挨着绿色的 11。现在只差熔砂了。再点「掷骰」，看看能不能凑齐。'],
    ['掷出 9，熔砂也有了', '点「营地」。建一座需要云木、熔砂、星麦、浮鱼各 1 份，正好凑齐。'],
    ['点路尽头的金圈，建新营地', '这里连着你的路，和原来的小屋隔了一个路口。落下小屋再得 1 分。'],
    ['第三座营地建好了！', '你已拿到 3 分。正式局可以继续修路建营地，也能用 3 晶石和 2 星麦把小屋升成星港，再加 1 分，产量翻倍。']
  ];
  function teach() {
    const {index, total, next} = lesson;
    const [title, text] = lessons[index];
    const labels = {roll:'掷骰',road:'栈道',camp:'营地',end:'结束回合'};
    const onMap = next && !labels[next.action];
    app.innerHTML = `<section class="lesson">
      <div class="board">${board()}</div>
      <div class="coach panel">
        <div class="lessonHead"><b>新手教学 · ${next ? (index+1)+' / '+total : '完成'}</b>${button('menu','退出教学')}</div>
        <progress max="${total}" value="${index}" aria-label="教学进度"></progress>
        <div aria-live="polite"><h2>${title}</h2><p>${text}</p></div>
        <div class="lessonStats"><b>你 · ${H.vp(s,0)} 分</b><span>${s.dice ? s.diceFaces.join(' + ')+' = '+s.dice : '目标 8 分'}</span></div>
        <div class="stores">${inventory()}</div>
        <div class="lessonFoot">${!next ? button('menu','去单人菜单','primary')+button('learn','再练一次') :
          onMap ? '<span role="status">在地图上操作</span>' : button(next.action,labels[next.action],'primary')}</div>
      </div></section>`;
    if (onMap) {
      const goal = app.querySelector('[data-act="'+next.action+'"][data-val="'+next.value+'"]');
      goal.classList.add('goal');
      goal.setAttribute('aria-label',title);
      goal.setAttribute('role','button');
      goal.setAttribute('tabindex','0');
      // 扩大触摸范围，虚线的空隙也能点到。
      const hit = goal.cloneNode(false);
      hit.setAttribute('class','lessonHit');
      hit.removeAttribute('tabindex');
      hit.removeAttribute('role');
      hit.removeAttribute('aria-label');
      hit.setAttribute('aria-hidden','true');
      goal.before(hit);
      if (next.action === 'vertex') {
        const tiles = s.verts[next.value].hexes;
        app.querySelectorAll('.hex').forEach((hex,i)=>hex.classList.toggle('distant',!tiles.includes(i)));
      }
    }
    app.querySelector('.goal,.lessonFoot .primary')?.focus({preventScroll:true});
  }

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
    const vb = [-209, -196, 418, 392];
    const hexes = s.hexes.map((h, i) => {
      const cx = R * SQ3 * (h.q + h.r / 2), cy = R * 1.5 * h.r;
      const picking = acting() && (s.phase === 'robber' || mode === 'knight') && i !== s.robber;
      const dots = h.res < 0 ? '' : '<g class="dot">' + Array.from({length: pips(h.num)}, (_, k) =>
        '<circle cx="' + (cx - (pips(h.num) - 1) * 3 + k * 6).toFixed(1) + '" cy="' + (cy + 17).toFixed(1) + '" r="1.7"/>').join('') + '</g>';
      const active = s.phase !== 'roll' && s.dice === h.num && i !== s.robber;
      const title = (h.res < 0 ? '荒原' : resNames[h.res] + ' · ' + h.num + ' 点') + (i === s.robber ? ' · 盗匪停产' : '');
      return '<g class="hex' + (active ? ' producing' : '') + (h.num === 6 || h.num === 8 ? ' rich' : '') + (i === s.robber ? ' robber' : '') + (picking ? ' can' : '') + '" data-act="hex" data-val="' + i + '">' +
        '<title>' + title + '</title><polygon class="land" points="' + hexPoints(cx, cy, R - 1) + '" fill="' + (h.res < 0 ? '#8a8478' : resColor[h.res]) + '"/>' +
        '<polygon class="relief" points="' + hexPoints(cx, cy, R - 3) + '" fill="url(#light)"/>' +
        '<polygon class="inset" points="' + hexPoints(cx, cy, R - 6) + '"/>' +
        icon(h.res, cx, cy - 3) +
        (h.res < 0 ? '' : '<circle cx="' + cx.toFixed(1) + '" cy="' + (cy + 4).toFixed(1) + '" r="11" fill="#fbf4e2" stroke="#0b2a38" stroke-width="1.5"/><text class="num" x="' + cx.toFixed(1) + '" y="' + (cy + 8).toFixed(1) + '">' + h.num + '</text>') +
        dots +
        (i === s.robber ? '<g class="rob" transform="translate(' + (cx + (h.res < 0 ? 0 : 23)).toFixed(1) + ' ' + (cy - 4).toFixed(1) + ') scale(.82)"><path d="M0-15 11-4 7 12H-7L-11-4Z" fill="#2a2440" stroke="#fbf4e2" stroke-width="2"/><circle cx="-4" cy="-2" r="2" fill="#fbf4e2"/><circle cx="4" cy="-2" r="2" fill="#fbf4e2"/></g>' : '') +
        '</g>';
    }).join('');
    const roads = s.edges.map((e, i) => {
      const a = s.verts[e.a], b = s.verts[e.b];
      const setupRoad = s.phase === 'setup' && s.setup.need === 'road' && s.roads[i] === -1 &&
        (s.edges[i].a === s.lastCamp || s.edges[i].b === s.lastCamp);
      const can = lesson ? lesson.next?.action === 'edge' && lesson.next.value === i :
        acting() && (mode === 'road' ? H.canRoad(s, me, i) : setupRoad);
      const owner = s.roads[i];
      return '<line class="' + (owner >= 0 ? 'road' : 'edge' + (can ? ' can' : '')) + '" x1="' + (a.x * R).toFixed(1) + '" y1="' + (a.y * R).toFixed(1) +
        '" x2="' + (b.x * R).toFixed(1) + '" y2="' + (b.y * R).toFixed(1) + '"' + (owner >= 0 ? ' stroke="' + seatColor[owner] + '"' : '') +
        (owner >= 0 ? '' : ' data-act="edge" data-val="' + i + '"') + '/>';
    }).join('');
    const builds = s.verts.map((v, i) => {
      const b = s.builds[i];
      const x = (v.x * R).toFixed(1), y = (v.y * R).toFixed(1);
      const can = lesson ? lesson.next?.action === 'vertex' && lesson.next.value === i :
        acting() && (mode === 'camp' ? H.canCamp(s, me, i) : mode === 'port' ? H.canPort(s, me, i) :
        s.phase === 'setup' && s.setup.need === 'camp' && H.freeVertex(s, i));
      const mark = b.owner < 0 ? '' : b.level === 2
        ? '<path class="port" d="M' + x + ' ' + (y - 13) + 'l9 6v9l-9 6-9-6v-9Z" fill="' + seatColor[b.owner] + '"/><circle cx="' + x + '" cy="' + (v.y * R - 2).toFixed(1) + '" r="3" fill="#0b2a38"/>'
        : '<path class="camp" d="M' + x + ' ' + (y - 9) + 'l8 8h-3v7h-10v-7h-3Z" fill="' + seatColor[b.owner] + '"/>';
      return mark + '<circle class="spot' + (can ? ' can' : '') + '" cx="' + x + '" cy="' + y + '" r="11"' +
        (can ? ' data-act="vertex" data-val="' + i + '" tabindex="0" role="button" aria-label="位置 ' + (i+1) + ' ' +
          v.hexes.map(h => s.hexes[h]).filter(h => h.res >= 0).map(h => resNames[h.res] + h.num).join(' ') + '"' : '') + '/>';
    }).join('');
    return `<svg viewBox="${vb.join(' ')}" role="group" aria-label="星屿版图">
      <defs><linearGradient id="light" x2="0" y2="1"><stop stop-color="#ffffff" stop-opacity=".24"/>
        <stop offset=".52" stop-color="#fff" stop-opacity=".02"/><stop offset="1" stop-color="#07162c" stop-opacity=".26"/></linearGradient></defs>
      <g class="compass" transform="translate(166 -148)">
        <circle r="24"/><circle r="20" stroke-dasharray="1 4"/>
        <path d="M0-28 5-5 26 0 5 5 0 28-5 5-26 0-5-5Z"/><path d="M0-28 5-5 0 0-5-5Z" fill="currentColor"/>
        <text y="-32" text-anchor="middle">N</text>
      </g>${hexes}${roads}${builds}</svg>`;

  }

  function seatRow(p) {
    const on = s.turn === p;
    const b = s.builds.filter(x => x.owner === p);
    const pts = H.vp(s, p);
    const camps = b.filter(x => x.level === 1).length;
    const cards = p !== me ? '' : s.dev[me].hand.map((c,k) => c ? '<span class="badge2">' + devNames[k] + ' ×' + c + '</span>' : '').join('');
    const honor = (s.longest === p ? '<span class="badge2">最长栈道</span>' : '') + (s.largest === p ? '<span class="badge2">最强巡卫</span>' : '');
    return `<div class="seat ${on ? 'on' : ''}" style="--player:${seatColor[p]}">
      <i class="pip" style="background:var(--player)"></i>
      <b>${name(p)} <small>${!online && p ? info(p)[1] : '巡卫 ' + s.dev[p].knights}</small></b>
      <small>营地 ${camps}　星港 ${b.length-camps}　手牌 ${H.handTotal(s,p)}</small>
      <span class="pts">${pts} / ${s.target}</span>
      <div class="track"><i style="width:${Math.min(100,100*pts/s.target)}%"></i></div>
      ${cards || honor ? '<div class="res">'+cards+honor+'</div>' : ''}
    </div>`;
  }

  function inventory() {
    const last = s.log.at(-1);
    return s.hands[me].map((amount,r) => {
      const gain = last?.type === 'produce' ? last.gains[me][r] : 0;
      return `<div class="supply ${gain ? 'gain' : ''}">
        <svg class="p${r}" viewBox="-13 -13 26 26" aria-hidden="true">${icon(r,0,13)}</svg>
        <span>${resNames[r]}</span><b>${amount}</b>${gain ? '<em>+' + gain + '</em>' : ''}
      </div>`;
    }).join('');
  }

  function costs(key) {
    if (key === 'road' && s.freeRoads) return '';
    const cost = H.COST[key];
    if (!cost) return '';
    return '<small class="cost">' + cost.map((count,i) => !count ? '' :
      '<span class="' + (s.hands[me][i] < count ? 'short' : '') + '" title="' + resNames[i] + ' ×' + count +
      '"><i class="pip p' + i + '"></i>' + count + '</span>').join('') + '</small>';
  }

  function phaseText() {
    if (s.result) return '';
    if (s.phase === 'setup') {
      const who = name(s.turn);
      return acting() ? (s.setup.need === 'camp' ? '开局 · 点发亮的顶点放营地' : '开局 · 点营地旁的边修栈道')
        : who + ' 正在放置开局建筑…';
    }
    if (online && !connection.can && s.turn === me) return '托管中';
    if (s.phase === 'discard' && online && !acting()) return name(s.turn) + ' 正在弃牌…';
    if (s.phase === 'discard') return '掷出 7 · 你需要弃掉 ' + s.discard + ' 张';
    if (s.phase === 'robber' && !acting()) return name(s.turn) + ' 正在移动盗匪…';
    if (s.phase === 'robber') return '掷出 7 · 点一块地放置盗匪';
    if (s.phase === 'roll') return acting() ? '轮到你 · 先掷骰' : name(s.turn) + ' 正在掷骰…';
    if (!acting()) return name(s.turn) + ' 行动中…';
    if (mode === 'knight') return '巡卫 · 点一块地放置盗匪（再点「巡卫」可取消）';
    if (mode) return {road: '点发亮的边修栈道', camp: '点发亮的顶点建营地', port: '点自己的营地升级星港'}[mode];
    return '你的行动阶段 · 可建设、兑换或结束回合';
  }

  function controls() {
    if (s.phase === 'roll' && acting()) return button('roll', '掷骰', 'primary');
    if (s.phase !== 'main' || !acting()) return '';
    const can = c => s.hands[me].every((x, i) => x >= c[i]);
    const road = s.edges.some((_, i) => H.canRoad(s, me, i));
    const actionButton = (act, text, enabled, val = '', selected = false) =>
      '<button data-act="' + act + '" data-val="' + val + '" class="' +
      (enabled ? 'can' : '') + (selected ? ' on' : '') + '"' +
      (act === 'mode' || act === 'dev' && val === DEV.knight ? ' aria-pressed="' + selected + '"' : '') +
      (enabled ? '' : ' disabled') + '>' + text + costs(act === 'mode' ? val : act) + '</button>';
    const buttons = [
      actionButton('mode', s.freeRoads ? '栈道（免费 ' + s.freeRoads + '）' : '栈道',
        road && (s.freeRoads || can(H.COST.road)), 'road', mode === 'road'),
      actionButton('mode', '营地', can(H.COST.camp) && s.verts.some((_, i) => H.canCamp(s, me, i)), 'camp', mode === 'camp'),
      actionButton('mode', '星港', can(H.COST.port) && s.verts.some((_, i) => H.canPort(s, me, i)), 'port', mode === 'port'),
      actionButton('card', '星图', can(H.COST.card) && s.deck.length),
      actionButton('bank', '兑换', s.hands[me].some(x => x >= 4))
    ];
    for (const kind of [DEV.knight, DEV.road, DEV.plenty, DEV.monopoly]) {
      if (!s.dev[me].hand[kind]) continue;
      const available = !s.played && s.dev[me].hand[kind] > s.bought[kind] && (kind !== DEV.road || road);
      buttons.push(actionButton('dev', devNames[kind], available, kind, kind === DEV.knight && mode === 'knight'));
    }
    return buttons.join('') + button('end', '结束回合', 'primary');
  }

  function table() {
    const dice = s.dice && s.phase !== 'roll' ? '<span class="dice" aria-label="掷出 ' + s.dice + ' 点"><b>' + s.diceFaces.join('</b><b>') + '</b><strong>= ' + s.dice + '</strong></span>' : '';
    app.innerHTML = `<section id="play">
      <div class="hud panel">
        <h2 class="gameTitle">星屿拓荒</h2>
        <div class="stats"><div class="stat"><small>${n} 人 · 目标 ${s.target} 分</small><b>${progress(s)}</b></div></div>
        <div class="row">${button('log', '记录')}${online ? '' : button('speed', speed === 1 ? '常速' : '快速')}${online ? '' : button('restart', '重开')}${online ? '' : button('menu', '返回菜单')}</div>
      </div>
      <div class="desk">
      <div class="board">${board()}</div>
      <div class="side">
          <div class="turn" role="status"><i class="pip" style="background:${seatColor[s.turn]}"></i><span>${phaseText()}</span>${dice}</div>
        <div class="stores">${inventory()}</div>
        <div class="seats">${Array.from({length: s.n}, (_, p) => seatRow(p)).join('')}</div>
        <div class="panel"><div class="acts">${controls()}</div></div>
        ${s.phase === 'setup' ? `<div class="fieldGuide"><b>选址指南</b>
          <span>红色的 6 和 8 更常掷出。数字下方的点越多，产出机会越高。</span>
          <span>第二座营地会立即获得相邻地块的资源。</span></div>` : ''}
      </div>
      </div>
    </section>`;
    for (const el of app.querySelectorAll('.edge.can,.hex.can')) {
      el.setAttribute('tabindex','0');
      el.setAttribute('role','button');
      el.setAttribute('aria-label',el.querySelector('title')?.textContent || '栈道位置 ' + (+el.dataset.val + 1));
    }
  }

  function results() {
    const win = s.result.winner === me;
    const rows = s.result.points.map((p, i) => `<tr class="${i === s.result.winner ? 'won' : ''}"><th>${name(i)}</th><td>${p} 分</td></tr>`).join('');
    app.innerHTML = `<section class="receipt panel">
      ${badge}<div class="eyebrow">${n} 人　 /　 目标 ${target} 分　 /　 ${progress(s)}</div>
      <h2>${win ? '你赢了！' : name(s.result.winner) + ' 获胜'}</h2>
      <p>${win ? '星屿归你了。' : '下次抢点数更高的地块试试。'}</p>
      <table><thead><tr><th>玩家</th><th>得分</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="launch">${online ? '' : button('again', '再来一局', 'primary')}${online ? '' : button('menu', '返回菜单')}</div>
      <div>${button('log', '本局记录', 'link')}</div>
    </section>`;
  }

  function render() {
    screen = s.result ? 'result' : 'live';
    active(!s.result);
    if (s.result) { results(); return; }
    table();
    if (s.phase === 'discard' && (!online || acting()) && modal !== 'discard') { discardPanel(); return; }
    if (!online && !acting()) timer = setTimeout(() => {
      if (screen === 'live' && !modal && !document.hidden && H.step(s)) afterMove();
    }, 700 / speed);
  }
  function afterMove() {
    if (online) return;
    if (mode !== 'road' || !s.freeRoads || !s.edges.some((_, i) => H.canRoad(s, me, i))) mode = null;
    const e = s.log.at(-1);
    if (s.result) tone(s.result.winner === me ? [392, 523, 659, 784, 1046] : [392, 330, 262], .3);
    else if (e?.type === 'roll') tone([300, 420], .09);
    else if (e?.type === 'produce') tone([523, 659], .09);
    else tone([440], .07);
    saves.save(s);
    render();
  }

  // ── 交互 ──────────────────────────────────────────────────
  function pickRes(title, body, onPick, minimum = 0) {
    const grid = resNames.map((t, i) => '<button data-act="pickres" data-val="' + i + '"' + (s.hands[me][i] < minimum ? ' disabled' : '') + '><b class="p' + i + '"></b>' + t + '<small>手中 ' + s.hands[me][i] + '</small></button>').join('');
    show('pick', title, body + '<div class="picks">' + grid + '</div>' + button('close', '取消'));
    pending = onPick;
  }
  function bank() {
    pickRes('银行兑换 · 4 换 1', '<p>先选你要交出的 4 张资源。</p>', give => {
      const grid = resNames.map((t, i) => i === give ? '' : '<button data-act="pickres" data-val="' + i + '"><b class="p' + i + '"></b>' + t + '</button>').join('');
      show('pick', '换成什么', '<p>交出 4 份' + resNames[give] + '，换回 1 份。</p><div class="picks">' + grid + '</div>' + button('close', '取消'));
      pending = get => {
        hide();
        if (move('trade', give, get)) afterMove();
        else render();
      };
    }, 4);
  }
  function discardPanel() {
    const need = s.discard, have = s.hands[me].reduce((a, b) => a + b, 0);
    const used = r => discardPicks.filter(x => x === r).length;
    const full = discardPicks.length >= need;
    // 已选满或该种资源已选完的按钮直接禁用，避免选超过持有量后确认无反应。
    const grid = resNames.map((t, i) => '<button data-act="drop" data-val="' + i + '" ' +
      (full || used(i) >= s.hands[me][i] ? 'disabled' : '') + '><b class="p' + i + '"></b>' + t + '<small>手中 ' + s.hands[me][i] + '</small></button>').join('');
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
    if (!online && action === 'learn') {
      lesson = H.tutorial();
      s = lesson.state;
      screen = 'lesson';
      active(false);
      return teach();
    }
    if (lesson) {
      if (lesson.choose(action,v)) {
        tone([440,660]);
        teach();
      } else {
        const hint = app.querySelector('.lessonFoot span');
        if (hint) hint.textContent = lesson.next.action === 'edge' ? '点金色虚线的中间，路就修在这里。' : '点发光的金圈，别点地块中间的数字。';
      }
      return;
    }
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
      if (discardPicks.length < s.discard && used < s.hands[me][v]) discardPicks.push(v);
      return discardPanel();
    }
    if (action === 'resetDrops' && modal === 'discard') { discardPicks = []; return discardPanel(); }
    if (action === 'dropok' && modal === 'discard') {
      if (move('discard', discardPicks)) { discardPicks = []; hide(); return afterMove(); }
      return discardPanel();
    }
    if (!acting() || s.phase === 'discard') return;
    if (action === 'roll' && move('roll')) return afterMove();
    if (action === 'end' && move('end')) { mode = null; return afterMove(); }
    if (action === 'mode') { mode = mode === v ? null : v; return render(); }
    if (action === 'card' && move('build', BUILD.card)) return afterMove();
    if (action === 'bank') return bank();
    if (action === 'dev') {
      if (v === DEV.knight) { mode = mode === 'knight' ? null : 'knight'; return render(); }
      if (v === DEV.road && move('play', DEV.road)) { mode = 'road'; return afterMove(); }
      if (v === DEV.plenty) return pickRes('丰饶 · 任取两份', '<p>先选第一份。</p>', a =>
        pickRes('丰饶 · 再选一份', '<p>已选 ' + resNames[a] + '。</p>', b => {
          hide();
          if (move('play', DEV.plenty, a, b)) afterMove(); else render();
        }));
      if (v === DEV.monopoly) return pickRes('独占 · 选一种资源', '<p>收走所有人手里的这一种。</p>', r => {
        hide();
        if (move('play', DEV.monopoly, r)) afterMove(); else render();
      });
    }
    if (action === 'vertex') {
      if (s.phase === 'setup' && s.setup.need === 'camp' && move('place', v)) return afterMove();
      if (mode === 'camp' && move('build', BUILD.camp, v)) { mode = null; return afterMove(); }
      if (mode === 'port' && move('build', BUILD.port, v)) { mode = null; return afterMove(); }
    }
    if (action === 'edge') {
      if (s.phase === 'setup' && s.setup.need === 'road' && move('link', v)) return afterMove();
      if (mode === 'road' && move('build', BUILD.road, v)) { mode = s.freeRoads > 0 ? 'road' : null; return afterMove(); }
    }
    if (action === 'hex' && s.phase === 'robber' && move('rob', v, pickVictim(v))) return afterMove();
    if (action === 'hex' && mode === 'knight') {
      const victim = pickVictim(v);
      if (victim !== null && move('play', DEV.knight, v, victim)) { mode = null; return afterMove(); }
    }
  }
  // 移动盗匪时若只有一个可抢的对手就直接选他，多个则询问。
  function pickVictim(hex) {
    const targets = H.victimsAt(s, hex, me);
    if (targets.length === 0) return -1;
    if (targets.length === 1) return targets[0];
    const grid = targets.map(p => '<button data-act="victim" data-val="' + p + '">' + name(p) + '<small>手牌 ' + s.hands[p].reduce((a, b) => a + b, 0) + '</small></button>').join('');
    show('victim', '抢谁的资源', '<p>这块地挨着多位对手。</p><div class="picks">' + grid + '</div>' + button('close', '取消'));
    pending = p => {
      hide();
      const ok = mode === 'knight' ? move('play', DEV.knight, hex, p) : move('rob', hex, p);
      mode = null;
      if (ok) afterMove(); else render();
    };
    return null;
  }

  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled || modal && !sheet.contains(b)) return;
    // data-val 可能是数字（顶点、边、地块、牌种），也可能是文字（建设模式），按内容判断。
    const val = b.dataset.val;
    act(b.dataset.act, val === undefined || val === '' ? undefined : /^-?\d+$/.test(val) ? Number(val) : val);
  });
  sheet.addEventListener('cancel', e => { e.preventDefault(); closePanel(); });
  root.addEventListener('keydown', e => {
    if (lesson && !modal && !e.repeat && !e.defaultPrevented) {
      if (e.key === 'Escape') return menu();
      if (e.target.matches('.goal') && ['Enter',' '].includes(e.key)) {
        e.preventDefault();
        act(e.target.dataset.act, Number(e.target.dataset.val));
      }
      return;
    }
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.repeat ||
        screen !== 'live' || modal || document.querySelector('dialog[open]') ||
        e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],a,[role="dialog"]')) return;
    if (['Enter',' '].includes(e.key) && e.target.matches('.spot.can,.edge.can,.hex.can')) {
      e.preventDefault();
      act(e.target.dataset.act, Number(e.target.dataset.val));
    }
    if (!online && e.key === 'Escape') { e.preventDefault(); pause(); }
  });
  function away() {
    if (screen !== 'live') return;
    const notes = document.querySelector('dialog[open]:not(#sheet)');
    if (notes) {
      active(false);
      notes.addEventListener('close', pause, {once: true});
    } else pause();
  }
  if (online) {
    window.ArcadeRender = ctx => {
      const next = ctx.g.island;
      if (!next) return;
      if (!connection || connection.g.step !== ctx.g.step || connection.can !== ctx.can || ctx.g.phase === 'end') {
        hide();
        discardPicks = [];
        pending = null;
        mode = next.freeRoads && ctx.can ? 'road' : null;
        if (connection) tone(next.result ? [392,523,659] : [440],.08);
      }
      connection = ctx;
      me = ctx.room.me;
      s = next;
      n = s.n;
      target = s.target;
      if (ctx.g.phase === 'end' && !s.result) {
        screen = 'result';
        app.textContent = ctx.g.finish;
        return;
      }
      render();
    };
    window.ArcadeRender.stop = () => { hide(); connection = null; screen = ''; };
    return;
  }
  window.addEventListener('arcade-pause', away);
  window.addEventListener('blur', away);
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  if (window.location && new URL(window.location.href).searchParams.get('tutorial') === '1') act('learn');
  else menu();
})();
