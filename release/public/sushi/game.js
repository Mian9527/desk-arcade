'use strict';
(() => {
  const { Round, foods, menu, profile, upgrades, buy, cost, markets, invitations, plan, strategies, crowns,
    expansion, expand, judge, position, readTiming, centerWindow, recommendLead } = window.Sushi;
  const { cat, food, dish, icon } = window.SushiArt;
  const $ = selector => document.querySelector(selector);
  const button = action => $(`[data-do="${action}"]`);
  const glyph = name => '<i>' + icon(name) + '</i>';
  const text = (selector, value) => {
    const element = $(selector);
    if (element.textContent !== String(value)) element.textContent = value;
  };
  const store = 'sushi.save.v1';
  let player = profile(), sound = true;
  globalThis.window?.ArcadeSolo?.track?.('action',()=>round);
  let round, state = 'home', panel, frame, last, previousFocus, bookOrigin;
  let trial, receipt, strategy = 0;
  let resultReady = 0, resultPress = null;
  const kit = new window.SushiKit();
  const tone = kit.tone.bind(kit);
  const melody = kit.melody.bind(kit);
  const kitchen = $('#kitchen');
  const overlay = $('#overlay');
  const seats = $('#seats');
  const bins = $('#bins');

  function savingError() { text('#save', '存档不可用 · 仅本页有效'); }
  try {
    const data = JSON.parse(localStorage.getItem(store));
    player = profile(data);
    sound = data?.sound !== false;
  } catch { savingError(); }
  function save() {
    try {
      localStorage.setItem(store, JSON.stringify({ ...player, sound }));
      text('#save', '进度保存在本机');
    } catch { savingError(); }
  }
  function soundLabel() {
    kit.enabled = sound;
    if (!sound) kit.clear();
    button('sound').innerHTML = glyph(sound ? 'sound' : 'mute') + '<span>音效</span>';
    button('sound').setAttribute('aria-pressed', String(sound));
    button('sound').title = sound ? '关闭音效' : '开启音效';
  }
  function active(value) {
    window.ArcadeSolo?.active(value);
    kitchen.classList.toggle('frozen', !value);
    if (!value) {
      cancelAnimationFrame(frame);
      kit.clear();
    }
  }
  function dismiss() {
    overlay.hidden = true;
    panel = null;
    $('nav').inert = kitchen.inert = $('#home').inert = false;
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    previousFocus = null;
  }
  function modal(name, title, content, actions) {
    if (!panel) previousFocus = document.activeElement;
    panel = name;
    overlay.dataset.panel = name;
    text('#modalTitle', title);
    $('#detail').innerHTML = content;
    $('#detail').scrollTop = 0;
    $('#actions').innerHTML = actions.map(([key, label, color = '']) =>
      `<button class="choice ${color}" data-do="${key}">${label}</button>`).join('');
    $('nav').inert = kitchen.inert = $('#home').inert = true;
    overlay.hidden = false;
    ($('#detail [data-focus]') || $('#actions button')).focus({ preventScroll: true });
  }
  function records() {
    text('#day', '第 ' + player.day + ' 天 · 每天 60 秒');
    const rank = crowns(player);
    if (rank) {
      $('.eyebrow').innerHTML = glyph('crown') + '四街名店 · ' + rank + ' 冠';
      $('#home').classList.add('champion');
    }
    text('#balance', player.coins);
    for (const key of ['lunch', 'shop', 'combo']) text('#' + key + 'Record', player[key]);
  }
  function trophy() {
    const rank = crowns(player);
    const medals = markets.map(m => `<span class="${player.goldWins[m.id] > rank ? 'claimed' : ''}">${m.name} ${player.goldWins[m.id]}</span>`).join('');
    return `<div class="trophy"><strong>${glyph('crown')} 四街巡回 · ${rank} 冠</strong>
      <div>${medals}</div><small>四街的金章场各成功一次，赢得一冠。额外胜场保留到下一轮。</small></div>`;
  }
  function home() {
    dismiss();
    state = 'home';
    round = null;
    active(false);
    kitchen.hidden = button('pause').hidden = true;
    button('practice').hidden = false;
    $('#home').hidden = false;
    text('#keys', 'B 随手记');
    records();
  }
  function book(tab = 0) {
    const scroll = panel === 'book' && $('#detail [aria-pressed="true"]')?.dataset.tab === String(tab) ? $('#detail').scrollTop : 0;
    if (panel !== 'book') bookOrigin = panel;
    const unlocked = menu.filter(d => d.unlock <= player.plates);
    const rows = upgrades.map(([name, desc], i) => {
      const level = player.levels[i], price = cost(level);
      return `<div class="buy"><div>${name} · ${level}/3<small>${desc}</small></div>
        <button data-buy="${i}" ${player.coins < price ? 'disabled' : ''} aria-label="升级${name}">${level < 3 ? glyph('coin') + price : '已满级'}</button></div>`;
    }).join('');
    const dishes = menu.map(d => {
      const open = d.unlock <= player.plates;
      return `<div class="entry ${open ? '' : 'locked'}">${dish(d.id)}${d.name}<span>${open ? d.items.map(food).join('') : '累计 ' + d.unlock + ' 盘'}</span></div>`;
    }).join('');
    const stalls = markets.map(m => {
      const level = player.stalls[m.id], price = expansion[level];
      const seals = player.seals[m.id], eligible = price && seals >= price.seals && player.coins >= price.coins;
      const label = !price ? '满级' : seals < price.seals ? '需 ' + price.seals + ' 章' : glyph('coin') + price.coins;
      return `<div class="buy stall">${dish(m.special.id)}<div>${m.name} · ${level}/3　${seals} 章
        <small>${m.perk}<br>${level ? '招牌' : '首级解锁'} · ${m.dish}</small></div>
        <button data-expand="${m.id}" ${eligible ? '' : 'disabled'} aria-label="扩建${m.name}">${label}</button></div>`;
    }).join('');
    const signatures = markets.map(m => `<div class="entry ${player.stalls[m.id] ? '' : 'locked'}">
      ${dish(m.special.id)}${m.dish}<span>${player.stalls[m.id] ? m.items.map(food).join('') : '扩建' + m.name}</span></div>`).join('');
    const tabs = ['店铺升级','街区摊位','食谱'].map((label, i) =>
      `<button data-tab="${i}" aria-pressed="${tab === i}" ${tab === i ? 'data-focus' : ''}>${label}</button>`).join('');
    const pages = [
      '<p>每级效果叠加，午市和小店都生效。</p>' + rows + '<br>最佳双拍连段　×' + player.chain,
      '<p>第 3 天起可接委托。印章永久保留，仅消耗小鱼币。摊位加成只在对应街区生效，招牌菜每级多赚 2 枚币。</p>' + stalls + trophy(),
      '<em>常规食谱 ' + unlocked.length + '/10　累计出餐 ' + player.plates + ' 盘</em>' + dishes + '<br><em>街区限定</em>' + signatures
    ];
    modal('book', '小店手账 · ' + player.coins + ' 枚小鱼币',
      '<div class="tabs">' + tabs + '</div>' + pages[tab],
      [['close', '返回', 'teal']]);
    $('#detail').scrollTop = scroll;
  }
  function chooseDay(choice = 0) {
    const open = invitations(player.day);
    if (!open.length) return start('shop');
    const usual = plan('shop', player, -1, false, choice);
    strategy = usual.strategy;
    const planning = player.day >= 7 ? `<div class="planning">
      <div class="tabs">${strategies.map((s,i) =>
        `<button data-strategy="${i}" aria-pressed="${i === strategy}" ${s.fee > player.coins ? 'disabled' : ''}>
          ${s.name}<small>${i === 0 ? '不花币' : s.fee + ' 币 · ' + (s.plates > 0 ? '+' : '') + s.plates + ' 盘'}</small></button>`).join('')}</div>
      <small>余额 ${player.coins} 币 · 结算时扣费，宣传过关额外返 100 币。下方已计入目标变化。</small>
    </div>` : '';
    const options = open.map((id, index) => {
      const m = markets[id], seals = player.seals[id];
      const offer = hard => {
        const p = plan('shop', player, id, hard, strategy);
        return `<button class="offer" data-market="${id}" data-master="${Number(hard)}" ${!hard && !index ? 'data-focus' : ''}>
          <span>${hard ? '金章场' : '接委托'} <b>+${p.stamps} 章 · ${p.reward} 币</b></span>
          <small>${p.brief}</small></button>`;
      };
      const p = plan('shop', player, id, false, strategy);
      return `<div class="district m${id}"><div class="districtTop">${cat(m.cat)}
        <div>${m.name} · ${m.event}<small>${p.goal} 盘 · ${p.bpm} BPM　${seals} 章</small></div></div>
        ${offer(false)}${seals >= 2 ? offer(true) : '<small>累计 2 章开放金章场</small>'}
        ${player.stalls[id] ? '<small>摊位 ' + player.stalls[id] + ' 级 · ' + m.dish + '</small>' : ''}
        ${player.records[id] ? '<small>最佳' + m.label + ' ' + player.records[id] + '</small>' : ''}</div>`;
    }).join('');
    modal('offers', '第 ' + player.day + ' 天 · 街区邀请',
      '<p>选一张委托，或照常营业 60 秒。出餐达标并保住口碑就能过关，完成委托再领印章和奖金。</p>' +
      planning + '<div class="districts">' + options + '</div>' + (player.seals.some(n => n >= 2) ? trophy() : ''),
      [['ordinary', '照常开店 · ' + usual.goal + ' 盘', 'teal'], ['stalls', '摊位'], ['close', '返回']]);
  }
  function rules() {
    if (state === 'playing') pause();
    modal('rules', '猫师傅的料理课', `
      <p><em>① 看黄框订单</em>　按图从左到右点食材，或按数字 1–5。两行配方先上后下。选错直接点正确食材替换，也能点撤回或按退格键。</p>
      <div class="entry">${dish(0)}鲑鱼握<span>${food(0)} 1　→　${food(1)} 2</span></div>
      <p><em>② 成形 → 上菜</em>　按两次空格或点两次猫掌。每拍穿过中心一次，绿区合拍 +25 分和 1 币，金区正中再 +15 分。负数表示按早，正数表示按晚。同一拍只计一次。</p>
      <p><em>③ 双拍连段</em>　两次都合拍，每连续一盘多加 20 分，最多加 100 分。上菜结算拍数，攒满 6 拍进入 10 秒双倍期，期间暂停蓄力。</p>
      <p><em>④ 各桌独立备餐</em>　点客人或按 Q / W / E 切换，保留半成品。上菜后自动选最急的客人，合盘时优先选配对桌。客人等不及会断连击、清空蓄力并扣一颗心。</p>
      <p><em>⑤ 经营小店</em>　第 3 天起可接街区委托。花见桥先在两桌分别成形，再连上两盘。海风港优先选来得及的快送，按你的出餐速度给快离开的客人预留时间。枫叶亭的金牌客人每 4 单来一位。过关并完成委托可集章扩建，解锁当地招牌菜。</p>
      <p><em>⑥ 打烊结算</em>　时间到时达标且还有心即可获胜，另奖 15 枚币。小店过关进入下一天。第 7 天起可雇帮厨分担 3 盘，或多做 3 盘争取宣传奖。胜负都扣所选费用，保留本局收入和食谱进度。主动中止不结算。</p>
      <p>Esc 或 P 暂停，B 打开随手记。离开页面会自动暂停。</p>`,
      [['close', '知道了', 'teal']]);
    window.ArcadeSolo?.guide?.('#modalTitle');
  }
  function pause() {
    if (state !== 'playing' && state !== 'paused') return;
    state = 'paused';
    active(false);
    modal('pause', '小憩一下', '<p>剩余 ' + Math.ceil(round.remaining) + ' 秒，已上 ' + round.served + ' 盘。重开或返回菜单将放弃本局收益。</p>' +
      (round.market < 0 ? '' : '<p><em>' + markets[round.market].event + '</em>　' + round.plan.brief + '，已完成 ' + round.progress + '。</p>') +
      (round.plan.strategy ? '<p>' + round.strategy.name + ' · 结算时扣 ' + round.strategy.fee + ' 币。</p>' : ''),
      [['resume', '继续', 'teal'], ['rules', '规则'], ['restart', '重开'], ['home', '菜单']]);
  }
  function result() {
    state = 'result';
    active(false);
    resultPress = null;
    resultReady = performance.now() + 500;
    const won = round.end === 'win';
    const next = won && round.mode === 'shop';
    const record = round.score > player[round.mode];
    const rank = crowns(player);
    player = round.settle();
    const champion = crowns(player) > rank;
    save();
    melody(champion ? [523, 659, 784, 1047, 784, 1047, 1319] : won ? [523, 659, 784, 1047] : [392, 330, 262]);
    const mission = round.market < 0 ? '' : `<p><em>${markets[round.market].name} · ${round.plan.label}
        ${round.progress}/${round.plan.target}</em>　${round.award ? '+' + round.plan.stamps + ' 章 · 奖金 ' + round.award + ' 币' :
        round.completed ? '未过关，未发章' : '委托未完成'}</p>`;
    const preview = ({ 2: ' · 第 3 天有街区邀请', 3: ' · 街区邀请已送达', 7: ' · 可雇帮厨或做宣传' })[player.day] || '';
    receipt = [champion ? '四街巡回 · 第 ' + crowns(player) + ' 冠！' : won ? '满载而归！' : round.end === 'empty' ? '口碑耗尽，提前打烊' : '打烊了，差一点达标',
      `<div class="receipt">${champion ? icon('crown') : cat(won ? 1 : 2, won ? 'happy' : 'sad')}
        <b>${round.score} 分</b>${record ? '<em>刷新本机最高分！</em><br>' : ''}
        出餐 ${round.served} / ${round.goal} 盘　最高连击 ${round.best}<br>
        合拍 ${round.hits}/${round.served * 2}　正中 ${round.centers}　双倍 ${round.feverCount} 次<br>
        双拍 ${round.perfect} 盘　最长双拍连段 ×${round.longest}
        ${mission}<div class="income">${glyph('coin')} 净收入 ${round.earnings >= 0 ? '+' : ''}${round.earnings} 币</div>
        <small>出餐 +${round.coins}${won ? ' · 达标 +15' : ''}${round.award ? ' · 委托 +' + round.award : ''}
          ${round.plan.strategy ? ' · ' + round.strategy.name + ' −' + round.strategy.fee : ''}${won && round.strategy.bonus ? ' · 宣传奖 +' + round.strategy.bonus : ''}</small>
        <p>${next ? '已解锁第 ' + player.day + ' 天' + preview : '累计出餐 ' + player.plates + ' 盘'}</p>
        ${round.award && round.plan.master ? trophy() : ''}</div>`,
      [[next ? 'shop' : 'restart', next ? '下一天' : '再来一局', 'red'], ['book', '升级'],
       ...(round.mode === 'shop' && round.day >= 3 && !won ? [['shop', '换摊']] : []), ['home', '菜单']]];
    modal('result', ...receipt);
  }
  function closePanel() {
    if (panel === 'practice') {
      trial = null;
      active(false);
    }
    if (panel === 'book' && bookOrigin === 'offers') return chooseDay(strategy);
    if (state === 'paused') pause();
    else if (state === 'result') modal('result', ...receipt);
    else dismiss();
  }
  function notice(message) {
    const span = document.createElement('span');
    span.textContent = message;
    $('#notice').replaceChildren(span);
  }
  function setupMeter(el, period) {
    const width = .12 + player.levels[2] * .02;
    el.style.setProperty('--green', (200 * width / period) + '%');
    el.style.setProperty('--gold', (200 * centerWindow / period) + '%');
    el.className = 'meter';
  }
  function meterFrame(el, time, period, used) {
    const index = Math.round(time / period);
    const offset = Math.abs(time - index * period);
    const inside = offset <= .12 + player.levels[2] * .02;
    el.querySelector('.pulse').style.left = position(time, period) * 100 + '%';
    el.classList.toggle('in', inside && used !== index);
    el.classList.toggle('spent', inside && used === index);
    el.classList.toggle('center', offset <= centerWindow && used !== index);
  }
  function flash(el, className) {
    el.classList.remove('strike', 'oops', 'burst');
    void el.offsetWidth;
    el.classList.add(className);
  }
  function showTap(label, tap, prefix = '') {
    label.textContent = prefix + readTiming(tap);
    label.className = tap.grade;
    flash(label, tap.hit ? 'strike' : 'oops');
    const el = trial ? $('.trial .meter') : $('#meter');
    el.querySelector('.mark')?.remove();
    const mark = document.createElement('i');
    mark.className = 'mark ' + tap.grade;
    mark.style.left = position(tap.time, (trial || round).period) * 100 + '%';
    el.append(mark);
  }
  // Forgive short event-queue stalls. Ignore epoch-based or stale platform timestamps.
  function eventLag(timestamp, now) {
    const delta = now - timestamp;
    return delta >= 0 && delta <= 120 ? delta / 1000 : 0;
  }
  function practice(bpm = 84) {
    active(false);
    trial = { bpm, period: 60 / bpm, origin: performance.now(), total: 0, hits: 0, chain: 0, samples: [] };
    modal('practice', '猫掌试拍台', `
      <p>圆点经过金区时按空格或拍猫掌。负数是早了，正数是晚了。试拍不计入店铺成绩。</p>
      <div class="tabs">${[84,104,124].map(n => '<button data-tempo="' + n + '" aria-pressed="' + (n === bpm) + '">' + n + ' BPM</button>').join('')}</div>
      <div class="rhythm trial">
        <div><span id="trialCount">合拍 0 / 0</span><span id="trialChain">连中 ×0</span></div>
        <div class="meter"><div class="zone"></div><b class="pulse"></b></div>
        <strong id="trialGrade" aria-live="polite">听鼓点，看金区</strong>
      </div>
      <button class="choice teal" data-do="tap" data-focus>${glyph('paw')} <span>拍一下</span> <kbd>空格</kbd></button>
      <div class="latency"><button data-shift="-10">−10</button><span id="offset"></span><button data-shift="10">+10</button>
      <button data-shift="0">自动</button></div>
      <button class="calibrate" data-do="sync" disabled>听鼓声试拍 6 次，获取校准建议</button>
      <small>${sound ? '默认补偿设备输出延迟。手动校准时只听鼓声，不看圆点。' : '音效已关闭，当前可看圆点练习。'}</small>`,
      [['close','完成','teal']]);
    setupMeter($('.trial .meter'), trial.period);
    offsetLabel();
    trial.origin = performance.now();
    trialFrame();
  }
  // Manual offsets are absolute. Never add device compensation a second time.
  function audioLead() { return player.manual ? player.lead : kit.outputDelay; }
  function offsetLabel() {
    button('sync').hidden = !sound;
    button('sync').disabled = true;
    text('[data-do="sync"]', '听鼓声试拍 6 次，获取校准建议');
    trial.samples = [];
    trial.lead = audioLead();
    text('#offset', (player.manual ? '手动' : '自动') + (trial.lead >= 0 ? '提前 ' : '延后 ') + Math.abs(trial.lead) + ' ms');
    $('[data-shift="-10"]').disabled = trial.lead <= -100;
    $('[data-shift="10"]').disabled = trial.lead >= 200;
  }
  function trialFrame() {
    if (!trial || trial.paused) return;
    const time = (performance.now() - trial.origin) / 1000;
    if (trial.lead !== audioLead()) offsetLabel();
    kit.schedule(time, trial.period, trial.lead, false);
    meterFrame($('.trial .meter'), time, trial.period, trial.used);
    frame = requestAnimationFrame(trialFrame);
  }
  function tapPractice(timestamp) {
    if (!trial) return;
    if (trial.paused) {
      trial.origin += performance.now() - trial.pausedAt;
      trial.paused = false;
      text('[data-do="tap"] span', '拍一下');
      return trialFrame();
    }
    const now = performance.now();
    const time = Math.max(0, (now - trial.origin) / 1000 - eventLag(timestamp, now));
    const tap = judge(time, trial.period, .12 + player.levels[2] * .02, trial.used);
    if (tap.hit) {
      trial.used = tap.index;
      trial.hits++;
    }
    trial.total++;
    trial.chain = tap.hit ? trial.chain + 1 : 0;
    if (sound && tap.index !== trial.samples.at(-1)?.index) {
      trial.samples.push(tap);
      if (trial.samples.length > 6) trial.samples.shift();
      const lead = recommendLead(trial.samples, trial.lead);
      const sync = button('sync');
      sync.disabled = lead == null || lead === trial.lead;
      sync.textContent = trial.samples.length < 6 ? '听鼓声试拍 · ' + trial.samples.length + ' / 6' :
        lead == null ? '拍点有些分散，再试几拍' : lead === trial.lead ? '当前时差无需调整' :
        '应用建议 · 鼓声' + (lead > 0 ? '提前 ' : '延后 ') + Math.abs(lead) + ' ms';
    }
    text('#trialCount', '合拍 ' + trial.hits + ' / ' + trial.total);
    text('#trialChain', '连中 ×' + trial.chain);
    showTap($('#trialGrade'), tap);
    kit.feedback({ tap });
    flash(button('tap'), 'burst');
  }
  function start(mode, market = -1, master = false, choice = 0) {
    kit.clear();
    round = new Round(mode, player, Math.random, market, master, choice);
    for (const seat of seats.children) {
      seat.classList.remove('thanks');
      delete seat.dataset.order;
    }
    $('#home').hidden = true;
    button('practice').hidden = true;
    kitchen.hidden = button('pause').hidden = false;
    kitchen.dataset.market = round.market;
    $('#mission').hidden = round.market < 0;
    $('#notice').replaceChildren();
    $('#flights').replaceChildren();
    text('#mode', mode === 'shop' ? '第 ' + round.day + ' 天' : '午市挑战');
    text('#keys', 'Q W E 换单　·　1–5 选料　·　空格 成形 / 上菜　·　Esc 暂停');
    setupMeter($('#meter'), round.period);
    text('#bpm', round.plan.bpm + ' BPM');
    text('#judgement', '金区正中 · 绿区合拍');
    $('#judgement').className = '';
    $('#heat').innerHTML = '<i></i>'.repeat(6);
    $('#meter .mark')?.remove();
    refresh();
    paintRound();
    resume();
  }
  function resume() {
    dismiss();
    state = 'playing';
    kit.wake();
    active(true);
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function refresh() {
    round.guests.forEach((guest, i) => {
      const seat = seats.children[i];
      const picked = i === round.selected && !!guest;
      seat.disabled = !guest;
      seat.classList.toggle('chosen', picked);
      seat.classList.toggle('vip', !!guest?.vip);
      seat.setAttribute('aria-pressed', String(picked));
      if (!guest) {
        const served = seat.classList.contains('thanks');
        if (!served) seat.replaceChildren();
        delete seat.dataset.order;
        seat.setAttribute('aria-label', 'QWE'[i] + ' 桌，' + (served ? '已上菜，好吃！' : '等候入座'));
        return;
      }
      seat.classList.remove('thanks');
      const d = guest.recipe;
      if (seat.dataset.order !== String(guest.id)) {
        seat.dataset.order = String(guest.id);
        const parts = d.items.map(id => `<span>${food(id)}<kbd>${id+1}</kbd></span>`).join('');
        seat.setAttribute('aria-label', 'QWE'[i] + ' 桌，' + (guest.vip ? '金牌客人，' : '') + d.name + '，' + d.items.map(x => foods[x]).join('，'));
        seat.innerHTML = `<div class="order"><strong><kbd>${'QWE'[i]}</kbd>${dish(d.id)}${d.name}<b></b></strong>
          <div class="recipe">${parts}</div><div class="wait"><b></b></div></div>
          <div class="cat">${cat(guest.cat)}</div>`;
      }
      const items = picked ? round.items : guest.board?.items || [];
      const shaped = picked ? round.shapeTap : guest.board?.shapeTap;
      const tag = seat.querySelector('strong b');
      tag.classList.remove('express');
      tag.textContent = shaped ? (shaped.hit ? '合拍成形' : '已成形') : picked ? '制作中' : items.length ? '暂存 ' + items.length : '';
      tag.classList.toggle('prepared', !!shaped);
      const next = items.findIndex((item, j) => item !== d.items[j]);
      seat.querySelectorAll('.recipe span').forEach((el, j) => {
        el.classList.toggle('done', items[j] === d.items[j]);
        el.classList.toggle('next', picked && j === (next < 0 ? items.length : next));
      });
    });
    text('#goal', round.served + ' / ' + round.goal);
    $('#goal').classList.toggle('met', round.served >= round.goal);
    text('#score', round.score);
    text('#comboName', round.chain ? '双拍 ×' + round.chain + ' · 连击' : '连击');
    text('#combo', '×' + round.combo);
    $('#lives').innerHTML = '♥'.repeat(round.lives) + '<span>' + '♥'.repeat(3 - round.lives) + '</span>';
    const items = round.items;
    const next = round.recipe?.items[items.length - (round.correct ? 0 : 1)];
    const ready = round.guest && round.correct && next == null;
    $('#mix').innerHTML = round.shaped ? dish(round.recipe.id) :
      (round.recipe?.items || []).map((id, j) => items[j] == null ? '<span class="slot ghost">' + food(id) + '<kbd>' + (id+1) + '</kbd></span>' :
        `<span class="slot filled ${id === items[j] ? '' : 'error'}">${food(items[j])}</span>`).join('');
    [...bins.children].forEach((b, i) => {
      b.disabled = next == null;
      b.classList.toggle('suggest', !b.disabled && i === next && (round.count < 6 || !round.correct));
    });
    button('undo').disabled = !items.length || round.shaped;
    button('action').disabled = !ready;
    button('action').classList.toggle('ready', !!ready);
    text('#act', round.shaped ? '上菜' : '成形');
    text('#hint', !round.guest ? '等候入座' : !round.correct ? '改点 ' + (next+1) + ' ' + foods[next] + ' 可替换' :
      ready ? round.shaped ? (round.gold ? '下一拍上菜' : '合拍上菜还有奖') : '圆点进绿区，按成形' :
      round.count < 6 ? '下一份 · ' + (next+1) + ' ' + foods[next] : '依次选料 · ' + round.recipe.name);
    if (round.market === 1) {
      if (round.hasPair) {
        const nextSeat = round.guests.findIndex(g => g && round.pair.ids.includes(g.id));
        text('#hint', '合盘 · ' + 'QWE'[nextSeat] + ' 桌上菜');
      } else if (round.shaped && round.prepared.length === 1 && round.guests.filter(Boolean).length > 1) text('#hint', '换桌再成形一份');
      else if (round.shaped && round.prepared.length >= 2) text('#hint', '连上两盘可合盘');
    }
    paintCharge();
  }
  function advance(timestamp) {
    const now = performance.now();
    const stamp = now - eventLag(timestamp, now) * 1000;
    const until = Math.max(last, stamp);
    const lives = round.lives, serial = round.serial;
    round.advance((until - last) / 1000);
    last = until;
    if (lives !== round.lives) { notice('客人离开了　♥ −1'); melody([294, 196]); }
    if (lives !== round.lives || serial !== round.serial) refresh();
    if (round.end) { text('#clock', Math.ceil(round.remaining) + ' 秒'); result(); return false; }
    return { pressed: round.time - (until - stamp) / 1000 };
  }
  function tick() {
    if (state !== 'playing' || !advance()) return;
    paintRound();
    frame = requestAnimationFrame(tick);
  }
  function paintCharge() {
    const hot = round.fever;
    const charge = round.charge;
    kitchen.classList.toggle('hot', hot);
    text('#charge', hot ? '双倍 ' + Math.ceil(round.feverEnd - round.time) + ' 秒' : '踩拍 ' + charge + '/6');
    const fill = hot ? Math.ceil((round.feverEnd - round.time) * 6 / (10 + (round.market === 0 ? round.plan.level : 0))) : charge;
    const heat = $('#heat');
    const key = fill + ':' + (!hot && round.gold);
    if (key === heat.dataset.state) return;
    heat.dataset.state = key;
    [...heat.children].forEach((el, i) => el.className = i < fill ? 'lit' : !hot && round.gold && i === fill ? 'pending' : '');
  }
  function paintMission() {
    const p = round.plan;
    if (p.market < 0) return;
    let task;
    if (p.market === 0) task = p.master ? '双拍且至少一次正中' : '两拍都合拍';
    if (p.market === 1) {
      if (round.pair && !round.hasPair) {
        round.pair = null;
        refresh();
      }
      task = round.hasPair ? '再上一盘 · ' + (round.pair.until - round.time).toFixed(1) + ' 秒' :
        round.prepared.length >= 2 ? p.limit + ' 秒内连上两盘' : '先成形两盘 ' + round.prepared.length + '/2';
    }
    if (p.market === 2) {
      const left = round.fastTime(round.guest);
      task = left > 0 ? '本桌剩 ' + left.toFixed(1) + ' 秒' : '本桌按普通单结算';
      if (round.guest && round.guest.until - round.time <= round.rushGuard && left <= 0) task = '先救急 · 普通单';
      round.guests.forEach((g, i) => {
        if (!g || i === round.selected || g.board) return;
        const tag = seats.children[i].querySelector('strong b');
        const seconds = Math.ceil(round.fastTime(g));
        const eligible = seconds > 0 && !round.completed;
        const label = eligible ? '快送 ' + seconds + 's' : '';
        if (tag.textContent !== label) tag.textContent = label;
        tag.classList.toggle('express', eligible);
      });
    }
    if (p.market === 3) task = p.master ? '金牌客双拍' : '金牌客合拍一次';
    const remaining = round.goal - round.served;
    const reminder = remaining > 0 ? '委托达成 · 还差 ' + remaining + ' 盘' : '已达标 · 守住口碑';
    text('#mission', (p.master ? '金章 · ' : '') + p.label + ' ' + round.progress + '/' + p.target + '　' +
      (round.completed ? reminder : task));
    $('#mission').classList.toggle('complete', round.completed);
  }
  function paintRound() {
    text('#clock', Math.ceil(round.remaining) + ' 秒');
    $('#clock').classList.toggle('low', round.remaining < 11);
    if (state === 'playing') kit.schedule(round.time, round.period, audioLead(), round.fever, round.market);
    meterFrame($('#meter'), round.time, round.period, round.lastHit);
    button('action').classList.toggle('ontime', round.onBeat);
    paintCharge();
    paintMission();
    round.guests.forEach((g, i) => {
      if (!g) return;
      const seat = seats.children[i], bar = seat.querySelector('.wait b');
      const left = g.until - round.time;
      bar.style.transform = 'scaleX(' + left / g.patience + ')';
      if (left < 5 && !bar.classList.contains('rush')) {
        bar.classList.add('rush');
        seat.querySelector('.cat').innerHTML = cat(g.cat, 'sad');
      }
    });
  }
  function deliver(out) {
    const plate = document.createElement('span');
    plate.className = 'delivery plate';
    plate.style.left = 'calc(50% - 3.75cqw)';
    plate.style.setProperty('--to', (out.slot - 1) * 30 + 'cqw');
    plate.innerHTML = dish(out.recipe.id);
    $('#flights').append(plate);
    setTimeout(() => plate.remove(), 900);
    const label = round.served === round.goal ? '出餐达标！' : out.entered ? '双倍开席！' : out.advanced ? round.plan.label + ' +1' :
      out.hits === 2 ? '双拍 ×' + round.chain : out.hits ? '合拍！' : '好吃！';
    notice((out.unlock ? '解锁 ' + out.unlock.name : label) + ' +' + out.points + (round.fever && !out.entered ? '　双倍' : ''));
    flash($('#score'), 'burst');
    if (out.advanced) flash($('#mission'), 'burst');
  }
  function play(key, i, timestamp) {
    if (state !== 'playing') return;
    const input = advance(timestamp);
    if (!input) return;
    if (key === 'seat') {
      if (!round.select(i)) return;
      tone(392);
    } else if (key === 'food') {
      if (!round.add(i)) return;
      flash(bins.children[i], round.correct ? 'strike' : 'oops');
      tone(round.correct ? [330, 392, 440, 523, 587][i] : 147, .13, .055, 0, 'triangle');
    } else if (key === 'undo') {
      if (!round.undo()) return;
      tone(247);
    } else if (key === 'action') {
      const customer = round.guest?.cat;
      const out = round.action(input.pressed);
      if (!out) return;
      if (out.tap) {
        showTap($('#judgement'), out.tap, out.type === 'serve' ? '上菜 · ' : '成形 · ');
        kit.feedback(out);
        flash(button('action'), out.tap.hit ? 'burst' : 'strike');
      }
      if (out.type === 'serve') {
        if (!round.guests[out.slot]) {
          const seat = seats.children[out.slot];
          seat.classList.add('thanks');
          seat.innerHTML = '<div class="cat">' + cat(customer, 'happy') + '</div>';
        }
        deliver(out);
      }
      else if (out.type !== 'shape') { notice(out.type === 'more' ? '还差食材哦' : '点正确食材替换'); tone(165); }
    }
    refresh();
  }
  document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));
  bins.innerHTML = foods.map((name, i) => `<button data-food="${i}">${food(i)}<span><kbd>${i+1}</kbd>${name}</span></button>`).join('');
  seats.innerHTML = [0,1,2].map(i => `<button class="seat" data-seat="${i}"></button>`).join('');
  $('#belt').innerHTML = [0, 1, 4, 2, 3, 6, 8, 7].map((id, i) =>
    `<span class="plate" style="--rim:${i%2 ? '#69b8d4' : '#ff694e'}">${dish(id)}</span>`).join('').repeat(2);
  function pressed(b, timestamp) {
    kit.wake();
    if (b.dataset.do === 'tap') return tapPractice(timestamp);
    if (b.dataset.food != null) return play('food', +b.dataset.food, timestamp);
    if (b.dataset.seat != null) return play('seat', +b.dataset.seat, timestamp);
    play(b.dataset.do, null, timestamp);
  }
  const fastControls = '[data-food],[data-seat],[data-do="action"],[data-do="undo"],[data-do="tap"]';
  // Judge at finger/key down. Keep keyboard activation and accessibility clicks intact.
  $('main').addEventListener('pointerdown', e => {
    // A final ingredient tap may land where the animated receipt will appear.
    if (panel === 'result') {
      resultPress = performance.now() >= resultReady ? e.target.closest('#actions button') : null;
    }
    const b = e.target.closest(fastControls);
    if (!b || b.disabled || e.button !== 0 || e.ctrlKey) return;
    pressed(b, e.timeStamp);
  });
  $('main').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (panel === 'result' && (performance.now() < resultReady ||
        (e.detail && window.PointerEvent && b !== resultPress))) return;
    const key = b.dataset.do;
    if (b.matches(fastControls)) {
      if (!e.detail || !window.PointerEvent) pressed(b, e.timeStamp);
      return;
    }
    if (key === 'sound') { sound = !sound; save(); soundLabel(); }
    kit.wake();
    if (b.dataset.strategy != null) {
      chooseDay(+b.dataset.strategy);
      $('[data-strategy="' + strategy + '"]').focus({ preventScroll: true });
      return;
    }
    if (b.dataset.market != null) return start('shop', +b.dataset.market, b.dataset.master === '1', strategy);
    if (b.dataset.tab != null) return book(+b.dataset.tab);
    if (b.dataset.tempo != null) return practice(+b.dataset.tempo);
    if (b.dataset.shift != null || key === 'sync') {
      const shift = +b.dataset.shift;
      player.manual = key === 'sync' || !!shift;
      player.lead = key === 'sync' ? recommendLead(trial.samples, trial.lead) ?? trial.lead :
        shift ? Math.max(-100, Math.min(200, trial.lead + shift)) : 0;
      kit.clear();
      offsetLabel();
      save();
      return;
    }
    if (b.dataset.buy != null) {
      if (buy(player, +b.dataset.buy)) { save(); records(); melody([523, 784, 1047]); book(); }
      return;
    }
    if (b.dataset.expand != null) {
      if (expand(player, +b.dataset.expand)) { save(); records(); melody([523, 784, 1047, 1319]); book(1); }
      return;
    }
    tone(523);
    if (key === 'shop') chooseDay();
    else if (key === 'ordinary') start('shop', -1, false, strategy);
    else if (key === 'lunch') start('lunch');
    else if (key === 'restart') {
      if (player.coins < round.strategy.fee) chooseDay();
      else start(round.mode, round.market, round.plan.master, round.plan.strategy);
    }
    else if (key === 'practice') practice();
    else if (key === 'stalls') book(1);
    else if (key === 'home') home();
    else if (key === 'rules') rules();
    else if (key === 'book') book();
    else if (key === 'pause') pause();
    else if (key === 'resume') resume();
    else if (key === 'close') closePanel();
  });
  window.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey ||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable]')) return;
    const key = e.code;
    if (key === 'KeyB') return;
    if (panel === 'result' && (key === 'Enter' || key === 'Space') &&
        (e.repeat || performance.now() < resultReady)) { e.preventDefault(); return; }
    if (panel && key === 'Space' && e.repeat) { e.preventDefault(); return; }
    if (panel === 'practice' && key === 'Space') {
      e.preventDefault();
      if (!e.repeat) { kit.wake(); tapPractice(e.timeStamp); }
      return;
    }
    if (panel && key === 'Escape') {
      e.preventDefault();
      if (e.repeat || panel === 'result') return;
      if (panel === 'pause') resume();
      else closePanel();
      return;
    }
    if (state !== 'playing') return;
    const digit = /^(?:Digit|Numpad)([1-5])$/.exec(key);
    const seat = ['KeyQ', 'KeyW', 'KeyE'].indexOf(key);
    if (!digit && seat < 0 && !['Space','Backspace','Escape','KeyP'].includes(key)) return;
    e.preventDefault();
    if (e.repeat) return;
    kit.wake();
    if (digit) play('food', Number(digit[1])-1, e.timeStamp);
    else if (seat >= 0) play('seat', seat, e.timeStamp);
    else if (key === 'Space') play('action', null, e.timeStamp);
    else if (key === 'Backspace') play('undo');
    else pause();
  });
  function autoPause() {
    if (state === 'playing') pause();
    if (trial && !trial.paused) {
      active(false);
      trial.pausedAt = performance.now();
      trial.paused = true;
      text('[data-do="tap"] span', '继续试拍');
    }
  }
  window.addEventListener('arcade-pause', autoPause);
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
  soundLabel();
  home();
})();
