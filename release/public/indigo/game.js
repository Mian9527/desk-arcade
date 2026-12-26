'use strict';

// 工位只负责把选择交给规则引擎。布色、占缸、可交付状态始终从同一个局面读取。
(() => {
  const $ = id => document.getElementById(id);
  const home = $('home'), play = $('play'), guide = $('guide');
  const modes = [...home.querySelectorAll('[data-mode]')];
  const seats = [$('first'), $('second')];
  const orders = [...$('orders').children], vats = [...$('vats').children];
  const tools = [...play.querySelectorAll('[data-action]')];
  const colorName = id => Indigo.colorOf(id).name;
  const vatName = id => Indigo.VAT_NAMES[id];
  const dialogOpen = () => Boolean(document.querySelector('dialog[open]'));
  let mode = 'solo', game, names, marked, nextBot, confirmed;
  let lastPress;
  let soundOn = true, audio;

  function computerTurn() {
    return game && game.mode === 'solo' && game.turn === 1 && game.winner === null;
  }

  function playerTurn() {
    return game && game.winner === null && !computerTurn() && !dialogOpen() && !document.hidden;
  }

  // 每次操作只触发一个短音效，静音和不支持 Web Audio 时也可以照常染布。
  function effect(type) {
    if (!soundOn || !window.AudioContext) return;
    try {
      audio ||= new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const time = audio.currentTime;
      const [from, to, length] = {
        dip:[420,105,.19], lift:[160,510,.16], dry:[340,480,.1],
        stay:[165,90,.12], rinse:[580,130,.24], submit:[640,980,.22], select:[390,300,.08]
      }[type];
      const tone = audio.createOscillator(), volume = audio.createGain();
      tone.type = type === 'stay' ? 'triangle' : 'sine';
      tone.frequency.setValueAtTime(from,time);
      tone.frequency.exponentialRampToValueAtTime(to,time+length);
      volume.gain.setValueAtTime(0,time);
      volume.gain.linearRampToValueAtTime(.065,time+.012);
      volume.gain.exponentialRampToValueAtTime(.0001,time+length);
      tone.connect(volume).connect(audio.destination);
      tone.start(time);
      tone.stop(time+length);
    } catch { soundOn = false; paintSound(); }
  }

  function paintSound() {
    $('sound').setAttribute('aria-pressed',String(soundOn));
    $('sound').textContent = soundOn ? '音效开' : '音效关';
  }

  function cloth(id) {
    const c = Indigo.colorOf(id);
    return '<i class="cloth ' + c.pattern + '" style="--dye:' + c.hex + '" aria-hidden="true"></i>';
  }

  function detail(move) {
    switch (move.action.type) {
      case 'dip': return '入' + vatName(move.vat);
      case 'stay': return '驻' + vatName(move.vat);
      case 'lift': return '出缸得' + colorName(move.color);
      case 'dry': return '晾干' + colorName(move.color);
      case 'rinse': return '漂洗回素白';
      case 'submit': return '交' + colorName(move.before) + ' +' + move.points + ' 分';
    }
  }

  function paintSeats() {
    game.players.forEach((p,i) => {
      const label = p.vat ? (p.stayed ? '驻' + vatName(p.vat) : vatName(p.vat) + '内') : p.wet ? '湿布' : '干布';
      const current = game.turn === i && game.winner === null;
      seats[i].classList.toggle('current', current);
      seats[i].querySelector('.scoreboard').innerHTML =
        '<div><b>' + names[i] + '</b><strong>' + game.scores[i] + '<small> 分</small></strong></div>' +
        '<p>' + cloth(p.color) + colorName(p.color) + ' · ' + label + '</p>';
    });
  }

  function markedOrder() {
    return game.market.find(o => o.id === marked[game.turn]);
  }

  function deliverable() {
    const match = o => o && Indigo.can(game,{type:'submit',orderId:o.id});
    return match(markedOrder()) ? markedOrder() : game.market.find(match);
  }

  function paintOrders(locked) {
    const p = game.players[game.turn];
    game.market.forEach((order,i) => {
      const button = orders[i];
      const ready = !locked && Indigo.can(game,{type:'submit',orderId:order.id});
      const selected = order === markedOrder();
      const steps = order.steps.map((vat,n) => {
        const done = order.steps.slice(0,n+1).every((id,j) => p.dyes[j] === id);
        return '<span class="step ' + vat + (done ? ' done' : '') + '">' + vatName(vat) + '</span>';
      }).join('<i aria-hidden="true">→</i>');
      const name = colorName(order.color);
      const verb = ready ? '交单' : selected ? '已标记' : '标记';
      button.disabled = locked;
      button.dataset.id = order.id;
      button.classList.toggle('ready',ready);
      button.classList.toggle('marked',selected);
      button.setAttribute('aria-label',name + '，' + order.points + ' 分，' +
        Indigo.recipeText(order.steps) + '，' + (verb === '已标记' ? '取消标记' : verb));
      button.title = ready ? '交付这张订单' : (selected ? '取消标记' : '标记这张订单') + '，不耗回合';
      button.innerHTML = cloth(order.color) + '<span class="ticket">' +
        '<span class="ink">' + name + '<b>' + order.points + '分</b></span>' +
        '<span class="steps">' + steps + '</span></span>' +
        (ready || selected ? '<span class="flag">' + verb + '</span>' : '');
    });
  }

  function paintVats(locked) {
    const p = game.players[game.turn], chosen = markedOrder();
    vats.forEach(button => {
      const id = button.dataset.vat;
      const occupant = game.vats[id].occupant;
      const {action,color,reason} = Indigo.vatChoice(game,id);
      const own = occupant === game.turn;
      let note;
      if (game.winner !== null) note = '已结束';
      else if (color) note = (own ? '出缸' : '入缸') + ' · ' + colorName(color);
      else if (occupant !== null) note = names[occupant] + '占用';
      else if (p.vat) note = '先出缸';
      else if (p.color === 'muddy') note = '先漂洗';
      else note = '先晾布';
      const risk = action.type === 'dip' && color === 'muddy';
      const next = !reason && chosen && (own || (chosen.steps[p.dyes.length] === id &&
        p.dyes.every((v,n) => chosen.steps[n] === v)));
      button.disabled = locked || Boolean(reason);
      button.classList.toggle('risk',risk);
      button.classList.toggle('next',Boolean(next));
      button.title = reason || note;
      button.setAttribute('aria-label',vatName(id) + '，' + note);
      const tag = occupant === null ? '' : '<span class="soaking">' + cloth(game.players[occupant].color) +
        '<b>' + names[occupant] + '</b></span>';
      button.querySelector('.mark').innerHTML = tag + '<b class="vatName">' + vatName(id) +
        '</b><span class="verb">' + note + '</span>';
    });
  }

  function toolAction(type) {
    return type === 'submit' ? {type,orderId:deliverable()?.id} : {type};
  }

  function paint() {
    const bot = computerTurn(), locked = bot || game.winner !== null;
    paintSeats();
    paintOrders(locked);
    paintVats(locked);
    for (const button of tools) {
      const action = toolAction(button.dataset.action);
      const reason = Indigo.why(game,action);
      button.disabled = locked || Boolean(reason);
      button.title = action.type === 'submit' && !action.orderId ? '需要与订单同色的干布' : reason;
      button.classList.toggle('primaryAction',!button.disabled && (action.type === 'dry' ||
        action.type === 'submit' || (action.type === 'rinse' && game.players[game.turn].color === 'muddy')));
    }
    $('reopen').hidden = game.winner === null;
    $('whose').textContent = game.winner !== null ? names[game.winner] + '获胜' : '轮到' + names[game.turn];
    $('hint').textContent = game.winner !== null ? game.scores.join(' ∶ ') :
      bot ? '电脑正在挑选工序…' : Indigo.advice(game,game.turn,marked[game.turn]);
    const latest = game.log.slice(-2).map(m => names[m.seat] + ' · ' + detail(m));
    $('recent').textContent = latest.join('　 /　 ') || '点布样标记订单，点染缸开始染色';
    $('history').disabled = !game.log.length;
  }

  function cancelBot() {
    clearTimeout(nextBot);
    nextBot = null;
  }

  function queueBot() {
    if (!computerTurn() || nextBot || document.hidden || dialogOpen()) return;
    nextBot = setTimeout(() => {
      nextBot = null;
      if (computerTurn() && !document.hidden && !dialogOpen()) playAction(Indigo.bot(game));
    },750);
  }

  // 动画只解释刚完成的动作，关闭动效或切换页面也不会阻塞回合。
  function feedback(move, orderSlot) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const who = seats[move.seat];
    const sample = who.querySelector('.cloth');
    if (orderSlot >= 0) {
      orders[orderSlot].animate([{opacity:.2,transform:'translateY(-16px)'},{}],{duration:320});
      who.querySelector('strong').animate([{scale:1},{scale:1.4,color:'#fff'},{scale:1}],{duration:500});
      return;
    }
    if (!move.vat) {
      sample.animate([{scale:1.6,opacity:.3},{}],{duration:320});
      return;
    }
    const vat = vats.find(b => b.dataset.vat === move.vat);
    vat.animate([{translate:'0 0'},{translate:'0 4px'},{translate:'0 0'}],{duration:230});
    if (move.action.type === 'stay') return;
    const tank = vat.getBoundingClientRect(), hand = sample.getBoundingClientRect();
    const patch = sample.cloneNode();
    patch.classList.add('transfer');
    play.append(patch);
    const atHand = {left:hand.left+hand.width/2+'px',top:hand.top+hand.height/2+'px',scale:.35,opacity:0};
    const atVat = {left:tank.left+tank.width/2+'px',top:tank.top+tank.height*.27+'px',scale:.85,opacity:0};
    const arc = {top:Math.min(hand.top,tank.top)-patch.offsetHeight*.6+'px',opacity:1,scale:1,rotate:'-12deg'};
    const path = [atHand,arc,atVat];
    const flight = patch.animate(move.action.type === 'dip' ? path : path.reverse(),{duration:360,easing:'ease-in-out'});
    flight.onfinish = flight.oncancel = () => patch.remove();
  }

  function playAction(action) {
    if (!Indigo.can(game,action)) return;
    const index = game.market.findIndex(o => o.id === action.orderId);
    Indigo.act(game,action);
    if (action.type === 'submit') {
      marked = marked.map(id => id === action.orderId ? null : id);
      marked[game.log.at(-1).seat] = null;
    }
    paint();
    effect(action.type);
    if (game.winner !== null) finish();
    else queueBot();
    feedback(game.log.at(-1),index);
  }

  function ask(title, text, accept, callback) {
    $('askTitle').textContent = title;
    $('askText').textContent = text;
    $('accept').textContent = accept;
    confirmed = callback;
    $('confirm').showModal();
  }

  function request(action) {
    if (!playerTurn() || !Indigo.can(game,action)) return;
    const p = game.players[game.turn];
    if (action.type === 'dip' && Indigo.vatChoice(game,action.vat).color === 'muddy') {
      ask('这一步会染浊','再入' + vatName(action.vat) + '会得到浊褐，无法交单，只能漂洗。','仍要入缸',() => playAction(action));
    } else if (action.type === 'rinse' && p.color !== 'muddy') {
      ask('洗回素白？','漂洗会洗掉这匹布的' + colorName(p.color) + '色，消耗一回合。','确认漂洗',() => playAction(action));
    } else playAction(action);
  }

  function openBook() {
    $('entries').innerHTML = game.log.map((m,i) => '<li><span>' + (i+1) + '　' + names[m.seat] + '　' +
      detail(m) + '</span><b>' + m.scores.join(' ∶ ') + '</b></li>').reverse().join('');
    $('book').showModal();
    $('entries').scrollTop = 0;
  }

  function finish() {
    const winner = game.winner;
    $('medal').replaceChildren(seats[winner].querySelector('img').cloneNode());
    $('winner').textContent = names[winner] + '获胜';
    $('finalScore').textContent = names[0] + ' ' + game.scores[0] + ' ∶ ' + game.scores[1] + ' ' + names[1];
    $('totals').textContent = '共 ' + game.log.length + ' 手　·　' + game.discard.length + ' 份订单';
    $('result').showModal();
    window.ArcadeSolo?.active(false);
  }

  function showBoard(visible) {
    home.hidden = $('return').hidden = visible;
    play.hidden = $('history').hidden = $('back').hidden = document.querySelector('.brand').hidden = !visible;
    document.body.classList.toggle('inGame',visible);
    window.ArcadeSolo?.active(visible);
  }

  function start() {
    cancelBot();
    $('result').close();
    game = Indigo.start({mode});
    marked = [null,null];
    names = mode === 'solo' ? ['你','电脑'] : ['甲方','乙方'];
    lastPress = null;
    showBoard(true);
    paint();
    effect('select');
    vats[0].focus({preventScroll:true});
  }

  function menu() {
    cancelBot();
    play.querySelectorAll('.transfer').forEach(el => el.remove());
    $('result').close();
    showBoard(false);
    game = null;
    $('start').focus({preventScroll:true});
  }

  for (const b of modes) b.onclick = () => {
    mode = b.dataset.mode;
    for (const item of modes) {
      item.setAttribute('aria-pressed',String(item === b));
      item.classList.toggle('sel',item === b);
    }
    effect('select');
  };
  // 防止同屏交接时一次双击让两人连续操作；电脑交还回合时首击立即生效。
  play.addEventListener('click',event => {
    if (mode !== 'hotseat' || !playerTurn()) return;
    const button = event.target.closest('button');
    if (!button || !event.detail) return;
    if (lastPress?.button === button && event.timeStamp - lastPress.time < 260) {
      event.stopPropagation();
      return;
    }
    lastPress = {button,time:event.timeStamp};
  },true);
  for (const btn of vats) btn.onclick = () => request(Indigo.vatChoice(game,btn.dataset.vat).action);
  for (const btn of tools) btn.onclick = () => request(toolAction(btn.dataset.action));
  for (const btn of orders) btn.onclick = () => {
    if (!playerTurn()) return;
    const orderId = btn.dataset.id;
    const action = {type:'submit',orderId};
    if (Indigo.can(game,action)) request(action);
    else {
      marked[game.turn] = marked[game.turn] === orderId ? null : orderId;
      paint();
      effect('select');
    }
  };

  $('start').onclick = $('replay').onclick = start;
  $('back').onclick = () => {
    if (!game.log.length || game.winner !== null) menu();
    else ask('返回菜单？','当前对局会结束，未交的布和得分不会保留。','返回菜单',menu);
  };
  $('menu').onclick = menu;
  $('reopen').onclick = () => $('result').showModal();
  $('history').onclick = $('review').onclick = openBook;
  $('closeBook').onclick = () => $('book').close();
  $('cancel').onclick = () => $('confirm').close();
  $('accept').onclick = () => {
    const callback = confirmed;
    confirmed = null;
    $('confirm').close();
    callback?.();
  };
  $('confirm').addEventListener('close',() => { confirmed = null; });
  $('rules').onclick = () => {
    guide.showModal();
    window.ArcadeSolo?.guide('#guideTitle','#guideClose');
  };
  $('guideClose').onclick = () => guide.close();
  $('sound').onclick = () => {
    soundOn = !soundOn;
    paintSound();
    if (soundOn) effect('select');
  };

  window.addEventListener('keydown',event => {
    if (!playerTurn() || event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey ||
        event.target.closest?.('#arcade-chat, input, textarea, select, [contenteditable=true]')) return;
    const shortcut = {Digit1:vats[0],Digit2:vats[1],Digit3:vats[2],KeyD:tools[0],KeyQ:tools[1],KeyR:tools[2],KeyJ:tools[3]};
    const button = shortcut[event.code];
    if (!button || button.disabled) return;
    event.preventDefault();
    button.click();
  });
  window.addEventListener('arcade-pause',cancelBot);
  window.addEventListener('pageshow',queueBot);
  document.addEventListener('visibilitychange',() => document.hidden ? cancelBot() : queueBot());
  document.addEventListener('close',queueBot,true);
  window.ArcadeSolo?.track('board',() => {
    if (!game) return null;
    const m = game.log.at(-1);
    return {mode:game.mode, scores:game.scores, turn:game.turn, winner:game.winner,
      over:game.winner !== null, moves:game.log.length,
      last:m && {seat:m.seat,action:m.action.type,piece:m.vat,to:m.color}};
  });
})();
