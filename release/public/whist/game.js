'use strict';
(() => {
  const W = window.Whist;
  const $ = id => document.getElementById(id);
  const app = $('app'), sheet = $('sheet');
  const book = W.notebook(() => window.localStorage), data = book.state;
  const suits = ['♠','♥','♣','♦'], flowers = ['黑桃','红心','梅花','方块'];
  const values = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
  const names = ['你','西 · 灯塔','北 · 白帆','东 · 海岬'];
  const ports = ['启航','浅湾','晨雾','顺风','浮标','礁石','归雁','潮汐','月桥','沙洲','逆风','暗流','远岛','海峡','风暴','灯火'];
  const index = () => W.charts.indexOf(g.seed);
  const number = i => String(i+1).padStart(2,'0');
  const glyph = c => suits[W.suit(c)];
  const value = c => values[W.rank(c)-2];
  const title = c => flowers[W.suit(c)] + value(c);
  const ink = c => W.suit(c)%2 ? 'red' : 'black';
  const mark = c => '<b class="tag '+ink(c)+'">'+glyph(c)+value(c)+'</b>';
  const btn = (op, label, style = '', id = '') =>
    '<button data-op="'+op+'" class="'+style+'" data-id="'+id+'">'+label+'</button>';
  const ongoing = game => game && game.phase !== 'end';
  const nextPort = (after = -1) => {
    for (let n = 1; n <= ports.length; n++) {
      const i = (after + n) % ports.length;
      if (data.best[i] < 7) return i;
    }
    return (after + 1) % ports.length;
  };
  globalThis.window?.ArcadeSolo?.track?.('table',()=>g);
  let g = null, playing = false, timer, hint, ctx, modal = '', pending, cursor = null;
  globalThis.ArcadeTable?.watch(() => {
    if (!g) return;
    const { voids } = W.view(g, 0);
    return {
      state: g, engine: W, names,
      scores: names.map((_, i) => g.tricks[i % 2]), scoreUnit: '墩',
      info: i => [i === 2 ? '搭档' : '', voids[i].length ? '缺' + voids[i].map(s => suits[s]).join('') : ''].filter(Boolean).join(' · ')
    };
  });
  function unlock() {
    try {
      ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch {}
  }
  function sound(notes, type = 'sine') {
    if (!ctx || !data.sound) return;
    notes.forEach((freq, i) => {
      const start = ctx.currentTime + i * .085;
      const o = ctx.createOscillator(), gain = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, start);
      o.frequency.exponentialRampToValueAtTime(freq * .97, start + .14);
      gain.gain.setValueAtTime(.0001, start);
      gain.gain.exponentialRampToValueAtTime(.07, start + .009);
      gain.gain.exponentialRampToValueAtTime(.0001, start + .21);
      o.connect(gain).connect(ctx.destination);
      o.start(start);
      o.stop(start + .22);
    });
  }
  function notice() {
    $('notice').hidden = !book.warning;
    $('notice').textContent = book.warning;
    $('sound').textContent = data.sound ? '音效开' : '音效关';
    $('sound').setAttribute('aria-pressed', data.sound);
  }
  function save() { book.save(); notice(); }
  function active(on) {
    clearTimeout(timer);
    playing = on;
    $('pause').hidden = !on;
    window.ArcadeSolo?.active(on);
  }
  function close() {
    if (sheet.open) sheet.close();
    app.inert = false;
    modal = '';
  }
  function show(kind, heading, html, buttons) {
    active(false);
    if (modal === 'paused') close();
    modal = kind;
    sheet.className = kind;
    sheet.innerHTML = '<div class="frame"><h2 id="heading">'+heading+'</h2><section>'+html+'</section><footer>'+buttons+'</footer></div>';
    if (kind === 'paused') {
      // A modal dialog would steal focus from the shared chat's shadow input.
      if (sheet.open) sheet.close();
      app.inert = true;
      sheet.open = true;
    } else {
      if (!sheet.open) sheet.showModal();
      sheet.querySelector('footer button')?.focus({preventScroll:true});
    }
    sheet.querySelector('section').scrollTop = 0;
  }
  function menu() {
    active(false);
    close();
    g = hint = cursor = null;
    notice();
    const s = data.short, l = data.long;
    const i = ongoing(s) ? W.charts.indexOf(s.seed) : nextPort();
    app.className = 'home';
    $('returnLink').classList.add('hallReturn');
    app.innerHTML = `
      <section class="poster">
        <div class="horizon"></div>
        <div class="intro">
          <div class="eyebrow">✦　落 日 航 线　✦</div>
          <h1>惠斯特</h1>
          <p class="subtitle">四人 <b>2 对 2</b>　你与电脑搭档</p>
          <p class="pitch">有花跟花，缺门可出将。<br>与白帆合力，拿下第七墩。</p>
          <div class="routes">
            ${btn('short','<span>'+(ongoing(s)?'继续残局':'四墩残局')+'</span><small>第 '+number(i)+' 关 · '+ports[i]+'</small><i>›</i>','primary',i)}
            ${btn('long','<span>'+(ongoing(l)?'继续五分赛':'开始五分赛')+'</span><small>'+(ongoing(l)?'我方 '+l.total.join(' ∶ ')+' 对方':'完整多副 · 自动保存')+'</small><i>›</i>','line')}
          </div>
          <div class="links">${btn('map','残局航图　'+data.best.filter(n=>n>=7).length+'/16')}${btn('help','新手教学')}</div>
        </div>
        <div class="caption">五分赛胜场　<b>${data.wins}</b></div>
      </section>`;
  }
  function map() {
    show('map','残局航图', '<p>拿到 7 墩点亮航标。每关保留我方最高墩数。</p><div class="ports">'+
      ports.map((p,i) => btn('port','<em>'+number(i)+'</em>'+p+'<small>'+(ongoing(data.short) && data.short.seed === W.charts[i]?'进行中':data.best[i]?data.best[i]+' 墩':'未出航')+'</small>',data.best[i]>=7?'lit':'',i)).join('')+'</div>',
      btn('back','返回'));
  }
  function begin(mode, i) {
    g = W.start(mode, mode === 'short' ? W.charts[i] : Math.floor(Math.random()*4294967296));
    data[mode] = g;
    hint = cursor = null;
    save();
    sound([330,494,660]);
    resume('deal');
  }
  function resume(effect = 'resume') {
    close();
    if (!g) return menu();
    if (g.phase === 'end' || g.phase === 'deal') { desk(); result(); return; }
    active(true);
    desk(effect);
    schedule();
  }
  function pause() {
    if (!playing) return;
    active(false);
    const overlay = document.querySelector('dialog[open]:not(#sheet)');
    if (overlay) {
      overlay.addEventListener('close', pauseSheet, {once:true});
      return;
    }
    pauseSheet();
  }
  function pauseSheet() {
    show('paused','已暂停', '<p>'+label()+'　·　第 '+(g.history.length+1)+' 墩</p><p>我方 '+g.tricks[0]+' 墩　对方 '+g.tricks[1]+' 墩</p>',
      btn('resume','继续打牌','primary')+btn('restart',g.mode==='short'?'重打本关':'重开五分赛')+btn('home','回主菜单'));
  }
  function confirmNew(mode,i) {
    pending = { mode,i };
    show('confirm',mode==='short'?'重新出航？':'重开五分赛？',
      '<p>会替换当前'+(mode==='short'?'残局进度，已点亮的航标保留。':'五分赛整场进度，重新洗牌，双方从零分开始。')+'</p>',
      btn('back','取消')+btn('replace','确定开始','primary'));
  }
  function label() {
    return g.mode === 'short' ? '残局 '+number(index())+' · '+ports[index()] : '五分赛 · 第 '+(g.scores.length + (['end','deal'].includes(g.phase)?0:1))+' 副';
  }
  function face(c) { return window.SeatCard(W,c); }
  function seat(p,voids) {
    const turn = W.turn(g) === p;
    return `<div class="seat s${p} ${turn?'thinking':''} ${p===2?'mate':''}">
      <div class="flag"><i></i></div>
      <strong>${names[p]}</strong><small>${p===2?'你的搭档':'对手'}${g.dealer===p?' · 庄':''}</small>
      <div class="backs" role="img" aria-label="剩余 ${g.hands[p].length} 张">${'<i></i>'.repeat(g.hands[p].length)}</div>
      <div class="void">${voids[p].length?'缺 '+voids[p].map(s=>suits[s]).join(''):''}</div>
    </div>`;
  }
  function prompt(moves) {
    const p = W.turn(g), lead = g.table[0], top = W.ahead(g);
    if (hint) return '建议 '+mark(hint.card)+' '+hint.why;
    if (g.phase === 'trick') return names[top]+' 赢墩，'+(top%2?'对方':'我方')+' +1 墩';
    if (p < 0) return '本副结束';
    if (p !== 0) return names[p]+' 正在出牌…';
    if (lead === undefined) return '你领出 · 点任意一张手牌'+(g.mode==='short' && g.tricks.every(n=>n<7)?'，还需 '+(7-g.tricks[0])+' 墩':'');
    return (W.suit(moves[0])===W.suit(lead) ? '请跟 '+glyph(lead)+flowers[W.suit(lead)] : '缺'+flowers[W.suit(lead)]+'，可出将或垫牌')+' · '+(top===2?'搭档':'对方')+'领先';
  }
  function desk(effect = '') {
    const player = W.turn(g)===0;
    const moves = player ? W.legal(g.hands[0], g.table) : [];
    const top = W.winningIndex(g.table,g.trump);
    const history = g.history, last = history.at(-1);
    const v = W.view(g,0);
    const cards = [0,1,2,3].map(i => {
      const c = g.table[i] ?? g.front?.[(g.leader+i)%4]?.[0];
      if(c==null)return '';
      const p = (g.leader+i)%4;
      return `<div class="card laid p${p} ${ink(c)} ${i>=g.table.length?'previous-play':i===top?'high':''} ${effect==='play'&&i===g.table.length-1?'fresh':''}" role="img" aria-label="${names[p]}出${title(c)}">${face(c)}<em>${i===top?(g.phase==='trick'?'赢墩':'领先'):i===0&&g.table.length?'领出':''}</em></div>`;
    }).join('');
    const hand = g.hands[0].map(c => {
      const can = moves.includes(c);
      const isTrump = W.suit(c)===g.trump;
      return `<button class="card ${ink(c)} ${hint?.card===c?'suggest':''} ${isTrump?'isTrump':''}" data-op="card" data-id="${c}" aria-label="${title(c)}${isTrump?' 将牌':''}" ${can?'':'disabled'}>${face(c)}</button>`;
    }).join('');
    const leadText = g.table.length
      ? ['你','西','北','东'][g.leader] + '首引 ' + glyph(g.table[0]) + value(g.table[0])
      : last && W.turn(g) >= 0 ? names[last.winner] + ' 赢上墩' : '';
    const exposed = ![...g.table,...history.flatMap(t=>t.cards)].includes(g.face);
    app.className = 'game';
    $('returnLink').classList.remove('hallReturn');
    app.innerHTML = `
      <div class="status">
        <div><strong>${label()}</strong><small>${g.mode==='long'?'总分　'+g.total.join(' ∶ '):'最后四墩 · 争七'}</small></div>
        <div class="score"><span>我方</span><b>${g.tricks[0]}</b><div class="track"><small>第 ${Math.min(13,history.length+1)} / 13 墩</small><div>${Array.from({length:13},(_,i)=>'<i class="'+(!history[i]?'':history[i].winner%2?'them':'us')+'"></i>').join('')}</div></div><b>${g.tricks[1]}</b><span>对方</span></div>
        <div class="flip ${effect==='deal'?'reveal':''}"><div><strong>将 · ${flowers[g.trump]}</strong><small>${['你','西','北','东'][g.dealer]}庄翻牌${exposed?'':' · 已出'}</small></div><span class="turned" aria-label="明将${title(g.face)}">${face(g.face)}</span></div>
      </div>
      <section class="felt">
        <div class="compass"></div>
        <div class="lead">${g.table.length?['你','西','北','东'][g.leader]+'领 '+glyph(g.table[0]):'第 '+Math.min(13,history.length+1)+' 墩'}</div>
        ${[1,2,3].map(p=>seat(p,v.voids)).join('')}
        <div class="cross">${cards||'<div class="signal">'+(last?names[last.winner]+' 收墩':names[g.leader]+'先领出')+'</div>'}</div>
        <div class="last">${last?'上墩 · '+names[last.winner]+' 赢':'✦ 标记将牌'}</div>
        <div class="you">南 · 你${g.dealer===0?' · 庄':''}</div>
      </section>
      <div class="bar">
        <div>${btn('review','牌谱')}${btn('speed', data.fast?'恢复常速':'快速')}</div>
        <strong role="status">${leadText ? leadText + ' · ' : ''}${prompt(moves)}</strong>
        <div>${player?btn('hint',hint?'收起提示':'提示','tip'):btn('skip','跳到我','tip')}</div>
      </div>
      <div class="hand ${player?'ready':''} ${g.hands[0].length>7?'many':''} ${effect==='deal'?'new':''}">${hand}</div>`;
  }
  function review() {
    const v = W.view(g,0);
    const gaps = v.voids.map((ss,p) => ss.length ? names[p]+' 缺 '+ss.map(s=>suits[s]).join('') : '').filter(Boolean);
    const rows = v.history.map((t,i) => '<div class="row"><small>'+number(i)+'</small>'+
      t.cards.map((c,j) => '<div class="'+((t.leader+j)%4===t.winner?'won':'')+'">'+['你','西','北','东'][(t.leader+j)%4]+mark(c)+'</div>').join('')+'</div>');
    show('review','本副牌谱', '<p>庄家翻出 '+mark(g.face)+'　按出牌顺序，金框为赢家。</p><p>'+(gaps.join('　')||'目前没有已知缺门。')+'</p>'+
      (rows.reverse().join('')||'<p>还没有收完的墩。</p>'),btn('back',ongoing(g)&&g.phase!=='deal'?'继续打牌':'返回结算','primary'));
  }
  function result() {
    globalThis.ArcadeShowdown?.solo(g,W,names);
    const short = g.mode==='short', end = g.phase==='end';
    const win = end ? g.total[0]>g.total[1] : g.tricks[0]>6;
    const next = nextPort(index());
    const heading = short ? (win?'航标点亮':'惜败 · 再试一次') : end ? (win?'五分赛胜利':'五分赛落败') : (win?'我方拿下本副':'对方拿下本副');
    const gain = W.points(g.tricks);
    let detail = short?'<p>本关最高 '+data.best[index()]+' 墩　·　航标 '+data.best.filter(n=>n>=7).length+' / 16</p>':
      '<h3>总分　'+g.total.join(' ∶ ')+'</h3>'+g.scores.map((t,i)=>'<div class="lineitem">第 '+(i+1)+' 副<span>'+t.join(' ∶ ')+' 墩</span><span>'+(t[0]>6?'我方':'对方')+' +'+Math.max(...W.points(t))+'</span></div>').join('');
    show('result',heading,'<p>'+label()+'</p><div class="tally">我方 <b>'+g.tricks[0]+'</b> ∶ <b>'+g.tricks[1]+'</b> 对方</div><p>超六墩计分 · '+(gain[0]?'我方':'对方')+' +'+Math.max(...gain)+' 分</p>'+detail,
      (short ? (win?btn('port','下一关 · '+ports[next],'primary',next):'')+btn('retry','重打本关',win?'':'primary') :
        end?btn('long','再来一场','primary'):btn('next','下一副','primary'))+btn('review','牌谱')+btn('home','回主菜单'));
  }
  function schedule() {
    clearTimeout(timer);
    if (!playing || W.turn(g)===0) return;
    const ms = g.phase==='trick' ? 1350 : 630;
    timer = setTimeout(() => advance(), data.fast ? Math.round(ms*.38) : ms);
  }
  function advance(card, skip = false) {
    if (!playing) return;
    clearTimeout(timer);
    hint = cursor = null;
    do {
      if (!W.act(g,card)) { schedule(); return; }
      card = undefined;
    } while (skip && W.turn(g)!==0 && ['play','trick'].includes(g.phase));
    if (g.phase==='end') {
      if (g.mode==='short') data.best[index()] = Math.max(data.best[index()],g.tricks[0]);
      else if (g.total[0]>g.total[1]) data.wins++;
    }
    save();
    desk(g.table.length?'play':g.history.length?'':'deal');
    if (g.phase==='end'||g.phase==='deal') {
      sound(g.tricks[0]>6?[392,494,587,784]:[392,330,262]);
      result();
    } else {
      if (g.phase==='trick') sound(W.ahead(g)%2?[330,220]:[523,784]);
      else sound([g.table.length ? 240+45*g.table.length : 450],'triangle');
      schedule();
    }
  }
  function back() {
    if (modal==='paused' || modal==='result') return;
    if (modal==='confirm') { if (g) pauseSheet(); else map(); return; }
    resume();
  }
  function command(op,id) {
    switch (op) {
      case 'sound': data.sound=!data.sound; save(); sound([494,660]); break;
      case 'help': show('help','新手教学',$('tutorial').innerHTML,btn('back','知道了','primary'));window.ArcadeSolo?.guide?.('#heading');break;
      case 'map': map(); break;
      case 'short': case 'long':
        if (ongoing(data[op])) { g=data[op]; resume(); }
        else begin(op,id);
        break;
      case 'port':
        if (ongoing(data.short)) {
          if (data.short.seed===W.charts[id]) { g=data.short; resume(); }
          else confirmNew('short',id);
        } else begin('short',id);
        break;
      case 'replace': begin(pending.mode,pending.i); break;
      case 'restart': confirmNew(g.mode,index()); break;
      case 'retry': begin('short',index()); break;
      case 'home': menu(); break;
      case 'pause': pause(); break;
      case 'resume': resume(); break;
      case 'back': back(); break;
      case 'next': active(true); close(); advance(); break;
      case 'review': review(); break;
      case 'card': if (playing && W.turn(g)===0) advance(id); break;
      case 'skip': if (playing && W.turn(g)!==0) advance(undefined,true); break;
      case 'speed': data.fast=!data.fast; save(); desk(); schedule(); break;
      case 'hint':
        if (playing && W.turn(g)===0) {
          hint=hint?null:W.choose(W.view(g));
          cursor=hint?.card ?? null;
          desk();
        }
        break;
    }
  }
  document.addEventListener('click',e => {
    const b = e.target.closest?.('button[data-op]');
    if (!b || b.disabled || (modal && !sheet.contains(b)) || (!app.contains(b) && !sheet.contains(b) && !b.closest('body > header'))) return;
    unlock();
    command(b.dataset.op, Number(b.dataset.id));
  });
  sheet.addEventListener('cancel',e=>{ e.preventDefault(); back(); });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) pause(); });
  window.addEventListener('keydown',e => {
    if (!playing || modal || e.defaultPrevented || e.isComposing || e.repeat || e.altKey || e.ctrlKey || e.metaKey ||
      document.querySelector('dialog[open]') || e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog')) return;
    if (e.key==='Escape') { e.preventDefault(); pause(); return; }
    const key=e.key, p=W.turn(g);
    if (p===0 && (key==='ArrowLeft'||key==='ArrowRight')) {
      e.preventDefault();
      const list=W.legal(g.hands[0],g.table);
      const i=list.indexOf(cursor), dir=key==='ArrowRight'?1:-1;
      cursor=list[i<0?(dir>0?0:list.length-1):(i+dir+list.length)%list.length];
      app.querySelector('.hand [data-id="'+cursor+'"]').focus({preventScroll:true});
    }
    if ((key==='Enter'||e.code==='Space') && !e.target.closest?.('a,button')) {
      e.preventDefault();
      unlock();
      if (p!==0) advance(undefined,true);
      else advance(cursor ?? W.legal(g.hands[0],g.table)[0]);
    }
  });
  menu();
})();
