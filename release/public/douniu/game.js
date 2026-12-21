'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const D = Douniu, store = ArcadeKit.store('douniu');
  const signed = n => n > 0 ? '+' + n : String(n);
  let sound = store.get('sound', true), audio, master;
  let s, rounds = 8, picked = [], opened = 0, timer, auto = false;
  ArcadeKit.deck($('deck'));

  // 短噪声模拟纸牌摩擦，低音落桌与和弦分开混音。
  function unlock() {
    if (!sound || !window.AudioContext) return;
    if (!audio) {
      try { audio = new AudioContext(); } catch { return; }
      master = audio.createGain();
      master.connect(audio.destination);
    }
    master.gain.value = .6;
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  }
  function note(freq, duration, delay = 0, volume = .13) {
    if (!sound || !audio) return;
    const start = audio.currentTime + delay, gain = audio.createGain();
    let source;
    if (freq) {
      source = audio.createOscillator();
      source.type = 'triangle';
      source.frequency.value = freq;
    } else {
      source = audio.createBufferSource();
      source.buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
      const data = source.buffer.getChannelData(0);
      for (let i = 1; i < data.length; i++) data[i] = data[i-1] * .75 + Math.random() * .5 - .25;
    }
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + .007);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    source.connect(gain).connect(master);
    source.start(start);
    source.stop(start + duration);
  }
  function flourish(win) {
    (win ? [392,494,587,784,988] : [330,294,220]).forEach((f,i) => note(f,.47,i*.095));
  }
  function action(label, fn, primary = false) {
    const b = document.createElement('button');
    b.textContent = label;
    b.className = primary ? 'primary' : '';
    b.onclick = () => { unlock(); fn(); };
    $('buttons').append(b);
  }
  const back = '<span class="back"><svg><use href="#bull"/></svg></span>';
  const face = c => ArcadeKit.cardSvg(c.s * 13 + (c.r === 14 ? 0 : c.r - 1));
  function seats() {
    $('round').textContent = '第 ' + s.hand + ' / ' + s.rounds + ' 局';
    $('rivals').innerHTML = s.players.slice(1).map((p,j) => {
      const i = j + 1, visible = i <= opened, banker = i === s.banker;
      const status = visible ? p.hand.name + ' ×' + p.hand.mult :
        s.phase === 'bid' ? ['稳健','冒险','进取'][j] :
        banker ? '庄家 ×' + s.rate : p.stake ? '下注 ×' + p.stake : p.bid ? '抢 ' + p.bid + ' 倍' : '不抢';
      const score = p.chips - (opened === 3 ? 0 : p.delta);
      return '<div class="seat seat' + i + (banker ? ' banker' : '') + '">' +
        '<div class="identity"><i>' + ['♣','♥','♠'][j] + '</i><b>' + p.name + '</b>　' + score + ' 分</div>' +
        '<div class="fan' + (visible && i === opened ? ' fresh' : '') + '">' + p.cards.map(c => visible ? face(c) : back).join('') + '</div>' +
        '<div class="tag">' + status + (visible && (!banker || opened === 3) ? '　' + signed(p.delta) : '') + '</div></div>';
    }).join('');
    const me = s.players[0];
    $('self').textContent = (s.banker === 0 ? '庄家 ×' + s.rate : '你') + '　' +
      (me.chips - (opened === 3 ? 0 : me.delta)) + ' 分' + (me.stake ? '　下注 ×' + me.stake : '') +
      (opened === 3 ? '　' + me.hand.name + ' ×' + me.hand.mult : '');
  }

  function drawHand() {
    $('hand').replaceChildren();
    const group = s.phase === 'group', peek = s.phase === 'peek';
    s.players[0].cards.forEach((c,i) => {
      const hidden = peek && i === 4;
      const b = document.createElement('button');
      b.className = 'card';
      b.style.setProperty('--i', i);
      b.disabled = !group && !hidden;
      b.setAttribute('aria-label', hidden ? '向右拖动揭牌' : D.cardText(c));
      b.innerHTML = face(c);
      if (hidden) {
        b.classList.add('peek');
        b.insertAdjacentHTML('beforeend', back);
        let origin, distance = 0;
        b.onpointerdown = e => {
          if (origin !== undefined) return;
          unlock();
          b.setPointerCapture(e.pointerId);
          origin = e.clientX;
          note(0,.18);
        };
        b.onpointermove = e => {
          if (!b.hasPointerCapture(e.pointerId)) return;
          distance = Math.max(0, Math.min(1, (e.clientX - origin) / b.clientWidth));
          b.lastChild.style.transform = 'translateX(' + distance*100 + '%)';
        };
        b.onpointerup = e => {
          if (!b.hasPointerCapture(e.pointerId)) return;
          if (distance > .55 || Math.abs(e.clientX - origin) < 4) reveal();
          else b.onpointercancel();
        };
        b.onpointercancel = () => {
          origin = undefined;
          distance = 0;
          b.lastChild.style.transform = '';
        };
        b.onclick = e => { if (!e.detail) reveal(); };
      } else if (group) {
        b.onclick = () => {
          auto = false;
          if (picked.includes(i)) picked = picked.filter(x => x !== i);
          else if (picked.length < 3) picked.push(i);
          else return;
          note(410 + picked.length * 95,.12);
          selection();
        };
      }
      $('hand').append(b);
    });
    if (s.phase === 'bid') for (let i=0;i<4;i++) note(0,.17,i*.085,.32);
  }

  function reveal() {
    if (!D.flip(s)) return;
    note(0,.25,0,.4);
    note(659,.22,.09);
    render();
  }
  function selection() {
    const cards = s.players[0].cards;
    [...$('hand').children].forEach((el,i) => el.setAttribute('aria-pressed', picked.includes(i)));
    const total = picked.reduce((v,i) => v + D.point(cards[i]), 0);
    const valid = picked.length === 3 && total % 10 === 0;
    $('phase').textContent = auto || valid ? D.evaluate(cards).name :
      picked.length ? '合计 ' + total + ' 点' : '选三张组牛';
    $('hint').textContent = auto || valid ? '已组好，亮牌与对手比大小' :
      picked.length === 3 ? '点数没有凑成整十，点选中的牌可以换牌' : '选三张凑 10、20 或 30 点，A 算 1 点';
    $('buttons').replaceChildren();
    action('自动组牛', () => {
      picked = D.evaluate(cards).triple || [];
      auto = true;
      note(523,.16); note(784,.2,.08);
      selection();
    });
    action(auto || valid ? '亮牌' : '没牛 / 特殊牌', showdown, true);
    $('buttons').lastChild.disabled = !!picked.length && !valid;
  }
  function showdown() {
    if (!D.score(s,picked)) {
      $('hint').textContent = '还有能凑成整十的组合，再找找或点自动组牛。';
      note(180,.2);
      return;
    }
    $('buttons').replaceChildren();
    $('hint').textContent = '逐家亮牌中…';
    $('phase').textContent = s.players[0].hand.name;
    for (const el of $('hand').children) el.disabled = true;
    function next() {
      opened++;
      seats();
      note(0,.18,0,.28);
      note(250 + 45 * opened,.18);
      if (opened < 3) timer = setTimeout(next, 570);
      else {
        const delta = s.players[0].delta;
        $('phase').textContent = signed(delta) + ' 分';
        $('phase').className = delta > 0 ? 'won' : 'lost';
        $('hint').textContent = s.results.map(r => s.players[r.seat].name + ' 对庄 ' + signed(r.delta)).join('　');
        flourish(delta > 0);
        action(s.phase === 'over' ? '查看排名' : '下一局', () => {
          if (s.phase === 'over') return ranking();
          D.openRound(s);
          begin();
        }, true);
      }
    }
    timer = setTimeout(next, 350);
  }
  function render() {
    seats();
    if (s.phase !== 'stake') drawHand();
    $('buttons').replaceChildren();
    if (s.phase === 'bid') {
      $('phase').textContent = '看四张 · 抢庄';
      $('hint').textContent = '最高倍坐庄，同倍随机选庄';
      for (const n of [0,1,2,3,4]) action(n ? n + ' 倍' : '不抢', () => {
        D.bid(s,n);
        note(145,.35); note(587,.32,.1);
        render();
      }, n === 4);
    } else if (s.phase === 'stake') {
      $('phase').textContent = s.players[s.banker].name + '坐庄 ×' + s.rate;
      $('hint').textContent = s.banker ? '选择下注倍数，再看第五张' : '你对战三家，发牌后查看各家倍数';
      for (const n of s.banker ? [1,2,3] : [0]) action(n ? n + ' 倍' : '发第五张', () => {
        D.stake(s,n);
        note(0,.25,0,.4); note(320,.18,.09);
        render();
      }, !n || n === 3);
    } else if (s.phase === 'peek') {
      $('phase').textContent = '最后一张';
      $('hint').textContent = '按住第五张向右慢慢拖，或点击翻牌';
      action('直接翻牌',reveal,true);
    } else selection();
  }
  function begin() {
    picked = [];
    opened = 0;
    auto = false;
    $('phase').className = '';
    render();
  }
  function start() {
    unlock();
    s = D.tournament(rounds);
    $('home').hidden = true;
    $('play').hidden = $('record').hidden = false;
    $('exit').textContent = '‹ 离开牌桌';
    window.ArcadeSolo?.active(true);
    begin();
  }
  function home() {
    clearTimeout(timer);
    s = null;
    $('play').hidden = $('record').hidden = true;
    $('home').hidden = false;
    $('exit').textContent = '‹ 返回街机厅';
    window.ArcadeSolo?.active(false);
  }
  function ranking() {
    const list = [...s.players].sort((a,b) => b.chips - a.chips);
    $('ranking').innerHTML = list.map(p => '<p>第 ' + (list.findIndex(q => q.chips === p.chips)+1) +
      ' 名　' + p.name + '　' + signed(p.chips) + ' 分</p>').join('');
    $('final').showModal();
    if (list[0].chips === s.players[0].chips) flourish(true);
  }
  $('record').onclick = () => {
    $('history').innerHTML = s.history.slice(0,opened === 3 ? s.hand : s.hand-1).map((h,i) =>
      '<p>' + (i+1) + '　' + h.banker + '坐庄 ×' + h.rate + '　' + h.type + '　' + signed(h.delta) + ' 分</p>').join('') || '还没有结算的牌局';
    $('log').showModal();
  };
  for (const id of ['short','long']) $(id).onclick = () => {
    rounds = id === 'short' ? 8 : 16;
    $('short').setAttribute('aria-pressed', rounds === 8);
    $('long').setAttribute('aria-pressed', rounds === 16);
    unlock(); note(480,.15);
  };
  $('start').onclick = start;
  $('restart').onclick = () => { $('final').close(); start(); };
  $('menu').onclick = () => { $('final').close(); home(); };
  $('exit').onclick = e => { if (s) { e.preventDefault(); $('leave').showModal(); } };
  $('backHome').onclick = home;
  $('guideBtn').onclick = () => {
    $('guide').showModal();
    window.ArcadeSolo?.guide?.('#guideTitle','#guideClose');
  };
  $('guideClose').onclick = () => $('guide').close();
  function soundLabel() { $('soundBtn').textContent = sound ? '音效开' : '音效关'; }
  $('soundBtn').onclick = () => {
    sound = !sound;
    store.set('sound',sound);
    if (master) master.gain.value = sound ? .6 : 0;
    unlock(); note(660,.18); soundLabel();
  };
  soundLabel();
  window.ArcadeSolo?.track?.('cards', () => s && ({
    mode: '斗牛抢庄', status: s.phase === 'over' ? 'over' : 'playing', chips: s.players[0].chips,
    hands: s.players.map(p => p.cards.length), bet: s.players[0].stake, multiplier: s.rate || 1
  }));
})();
