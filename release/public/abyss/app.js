'use strict';

(() => {
  const E = window.Abyss;
  const V = E.voyage;
  const $ = id => document.getElementById(id);
  const query = name => document.querySelector('[data-do="'+name+'"]');
  const icon = (id, cls = 'line') => '<svg aria-hidden="true" class="'+cls+'"><use href="icons.svg#'+id+'"/></svg>';
  const scene = kind => '<span class="painting" data-art="'+kind+'" aria-hidden="true"></span>';
  const key = 'abyss.v1';
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch { $('warning').hidden = false; }
  const profile = E.validProfile(saved?.profile) ? saved.profile : E.blank();
  profile.medals ||= [];
  globalThis.window?.ArcadeSolo?.track?.('puzzle',()=>run);
  let run = E.validRun(saved?.run) ? saved.run : null;
  let mode = run?.mode || 'short', sound = saved?.sound !== false;
  let playing = false, modal = '', tool = 'move', tip = null, cursor = null, previousFocus;
  let soundContext, activity;
  let branch = 0, paths, signals, progress;
  const labels = {short:'浅海快探',deep:'无尽深潜'};
  const guide = {
    move:'点击相邻雾格探索，可斜走。已知航线自动寻路，每格耗氧 1。',
    scan:'点击任意雾格，安全揭开并读取数字。探测不耗氧，宝藏需驶入打捞。',
    mark:'点击雾格循环标记暗礁、宝藏或清除。暗礁标记会阻止航行。'
  };

  function persist() {
    try {
      localStorage.setItem(key,JSON.stringify({profile,run:run?.status === 'playing' ? run : null,sound}));
    } catch { $('warning').hidden = false; }
  }
  function active() {
    const on = playing && !modal && run?.status === 'playing';
    if (on !== activity) {
      activity = on;
      window.ArcadeSolo?.active(on);
    }
  }
  function beep(name) {
    if (!sound || !window.AudioContext) return;
    try {
      const ctx = soundContext ||= new AudioContext();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const tones = {move:[294],mark:[420],scan:[890,665],gold:[523,659,784,1047],air:[440,660,880],hit:[145,88],lost:[247,196,123,82],dock:[392,523,659,784],dive:[523,392,294],start:[390,587],
        shield:[990,660,990],site:[587,880],complete:[523,784,1047,1319,1568]}[name] || [520];
      tones.forEach((frequency,i) => {
        const osc = ctx.createOscillator(), amp = ctx.createGain(), time = ctx.currentTime + i*.09;
        osc.type = name === 'hit' ? 'triangle' : 'sine';
        osc.frequency.value = frequency;
        amp.gain.setValueAtTime(.001,time);
        amp.gain.exponentialRampToValueAtTime(.067,time + .015);
        amp.gain.exponentialRampToValueAtTime(.001,time + .36);
        osc.connect(amp).connect(ctx.destination);
        osc.start(time);
        osc.stop(time+.38);
      });
    } catch { /* Audio output is optional. */ }
  }
  function showSound() {
    const text = '音效'+(sound?'开':'关');
    $('sound').innerHTML = icon(sound?'sound':'quiet')+'<span class="wide">'+text+'</span>';
    $('sound').setAttribute('aria-label',text);
    $('sound').title = '切换音效';
  }
  function button(name,text,main = false) {
    return '<button data-do="'+name+'" class="'+(main?'primary':'secondary')+'">'+text+'</button>';
  }
  const buttons = (...items) => '<div class="dialogButtons">'+items.join('')+'</div>';
  function panel(name,title,html,large = false) {
    if (!modal) previousFocus = document.activeElement;
    modal = name;
    $('panel').classList.toggle('large',large);
    $('panelTitle').textContent = title;
    $('body').innerHTML = html;
    $('close').hidden = name === 'result';
    $('veil').hidden = false;
    $('panel').scrollTop = 0;
    for (const el of document.querySelectorAll('header,main')) el.inert = true;
    active();
    ($('body').querySelector('.primary') || $('close')).focus({preventScroll:true});
  }
  function dismiss() {
    modal = '';
    $('veil').hidden = true;
    for (const el of document.querySelectorAll('header,main')) el.inert = false;
    if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
    active();
  }
  function closePanel() {
    if (modal === 'result') home();
    else if (modal === 'restart') pause();
    else dismiss();
  }
  function menu() {
    for (const name of ['short','deep']) query(name).setAttribute('aria-pressed',mode === name);
    $('launch').innerHTML = (run?'新探险':'开始探险')+icon('go');
    $('resume').hidden = !run;
    if (run) $('resume').textContent = '继续上次 · '+labels[run.mode]+' 第 '+run.layer+' 层 · 氧气 '+run.oxygen;
    $('records').innerHTML = ['快探最佳','深潜最佳','最深完成'].map((n,i) =>
      '<span>'+n+'<b>'+(i===2?profile.depth+' 层':profile.best[i]+' 贝')+'</b></span>').join('');
  }
  function screen(on) {
    playing = on;
    $('home').hidden = on;
    $('play').hidden = !on;
    $('pause').hidden = !on;
    document.body.classList.toggle('playing',on);
    dismiss();
    window.scrollTo(0,0);
  }
  function home() {
    if (run?.status !== 'playing') run = null;
    persist();
    screen(false);
    menu();
  }
  function enter(newGame) {
    if (newGame) run = E.start(mode,profile);
    else mode = run.mode;
    tip = cursor = null;
    tool = 'move';
    screen(true);
    $('message').textContent = run.dive && run.layer>1 ? V.missions[run.dive.kind].goal+'。点任务栏查看详情。' :
      '▲ 和 ◆ 是周围八格中未揭开的暗礁数和宝藏数。先探索 ▲0 旁的雾格。';
    draw();
    persist();
    beep('start');
  }
  function pause() {
    if (!playing || run.status !== 'playing') return;
    panel('pause','航程暂停','<p>'+labels[mode]+' · 第 '+run.layer+' 层 · 已打捞 '+run.haul.length+' 件</p>'+
      '<p>本次航程已保留，回主菜单后可继续。</p>'+
      buttons(button('home','主菜单'),button('restart','重新开始'),button('close','继续航行',true)));
  }
  function confirmRestart(inGame) {
    panel(inGame?'restart':'replace','开始新探险？','<p>将放弃未结算的 '+run.haul.length+' 件宝藏和上次进度。图鉴与改装会保留。</p>'+
      buttons(button('close','取消'),button('new','重新开始',true)));
  }
  function help() {
    panel('help','声呐航行指南',
      '<h3>01　找出宝藏，回到中央母港</h3>'+
      '<p>浅海快探带回 2 件即可获胜。深潜首层打捞 2 件，此后按任务栏要求完成航行。每层有 5 件宝藏，达标后可以继续搜寻，也能回港结算或下潜。</p>'+
      '<h3 data-manual>深潜　选航线，探遗迹</h3>'+
      '<p>点任务栏查看目标。每次下潜先选航线，再选补给。常规任务会轮换，每 5 层进入遗迹。完成遗迹后继续下潜，可获得抵挡一次触礁的护盾，最多保留一面。</p>'+
      '<p>☆ 是可选目标。达标后离开本层时满足它，多得 '+V.starValue+' 贝。安全结算才会点亮图鉴里的勋章。</p>'+
      '<p>'+Object.values(V.seas).map(s=>'<b>'+s.name+'</b> · '+s.effect).join('<br>')+'。</p><p>镜潮和断层从第 11 层起陆续出现。只有断层限制斜走，声呐范围仍是周围八格。</p>'+
      '<h3>02　只数未揭开的邻格</h3>'+
      '<p>通常看周围八格，包含斜角。折光海域改看上下左右各两格，不含斜角。<b class="risk">▲ 是暗礁</b>，<b class="loot">◆ 是宝藏</b>。揭开后相关数字自动扣除，标记不改变数字。短横线表示范围内已全部揭开。</p>'+
      '<p>例如 <b class="risk">▲0</b> <b class="loot">◆1</b> 旁只剩一个雾格，它一定有宝藏。若还有三个雾格，三个都可安全探索。每层有两次推理提示。提示中的「相减」指从大范围的数字扣除小范围的数字，推断剩下的雾格。</p>'+
      '<h3>03　计划返程</h3>'+
      '<p>点击亮边雾格探索。远航会在已知水域中自动选耗氧较少的路线。每步耗氧 1，橙色热泉格耗氧 2。触礁停在礁前，耐久 −1，额外耗氧 4。气泡泉首次驶入补氧 6，可超过上限。</p>'+
      '<p>远程探测任意雾格，无需耗氧。标记依次为暗礁、宝藏、清除。右键可快速标记。方向键选格，空格执行，F 标记，R 探测，Esc 暂停。</p>'+
      '<h3>04　收益与风险</h3>'+
      '<p>母港可提前结算，带回全部货物，每完成一层另得 30 贝币和航线奖金。下潜补满氧气和探测，耐久继承。耐久归零或港外氧气耗尽会丢失整趟藏品和奖金，仅获货值的四分之一。改装在下次新探险生效。</p>'+
      buttons(button('close','明白了',true)),true);
  }
  function book() {
    const count = profile.book.filter(Boolean).length;
    const list = E.relics.map(([title],i) =>
      '<button data-do="relic" data-id="'+i+'" class="'+(profile.book[i]?'':'locked')+'">'+icon('r'+i)+(profile.book[i]?title:'未发现')+'</button>').join('');
    const medals = Object.entries(V.medals).map(([kind,[name,text]]) =>
      '<div class="medal '+(profile.medals.includes(kind)?'lit':'')+'">'+icon(V.missions[kind].icon)+
      '<span>'+name+'<small>'+text+'</small></span></div>').join('');
    const gear = E.gear.map(([title,info,costs],i) => {
      const lv = profile.levels[i], cost = costs[lv];
      return '<div class="gear"><div>'+title+'　'+lv+' / '+costs.length+'<small>'+info+'</small></div>'+
      '<button data-do="buy" data-id="'+i+'" '+(!cost || cost>profile.coins?'disabled':'')+'>'+(cost?'升级 · '+cost+' 贝':'已满级')+'</button></div>';
    }).join('');
    panel('book','图鉴与改装','<div class="row"><strong>'+profile.coins+' 贝币</strong><span>达标返航 '+profile.wins+' 次</span></div>'+
      gear+'<p>改装在下一次新探险生效。</p><h3>沉海珍藏　'+count+' / '+E.relics.length+'</h3>'+
      '<div class="collection">'+list+'</div><p id="note">选择藏品查看记录。带回母港结算后才会点亮图鉴。</p>'+
      '<h3>深潜勋章　'+profile.medals.length+' / '+Object.keys(V.medals).length+'</h3><div class="medals">'+medals+'</div>'+
      buttons(button('close','返回',true)),true);
  }
  function specimen(i) {
    const [name,note,value,layer] = E.relics[i];
    $('note').textContent = profile.book[i]? name+' · '+profile.book[i]+' 件 · 基础价值 '+value+' 贝。'+note :
      '未发现 · 从第 '+layer+' 层起可打捞。';
    $('body').querySelectorAll('.collection button').forEach((b,j)=> b.classList.toggle('chosen',j === i));
  }
  function brief() {
    const d = run.dive, m = V.missions[d.kind], sea = V.seas[d.sea];
    const medal = V.medal(run);
    const nextRuin = 5-run.layer%5;
    panel('brief',m.name+' · 第 '+run.layer+' 层',
      scene(d.kind)+
      '<div class="briefDetail">'+icon(m.icon)+'<strong>'+progress.text+'</strong></div>'+
      '<p>'+m.detail+'</p><h3>'+icon(d.sea)+' '+sea.name+'海况</h3><p>'+sea.effect+'。'+
      (d.sea==='cross'?'斜角不计入声呐，但仍可斜走。':d.sea==='heat'?'橙色波纹标出热泉，自动寻路会比较路线耗氧。':'声呐统计周围八格。')+'</p>'+
      '<h3>☆ '+medal.name+' · 额外 '+V.starValue+' 贝</h3>'+
      '<p>'+medal.text+'。可选目标，离开本层时判定。安全结算后留下勋章。</p>'+
      '<h3>本层达标奖励 · '+(30+V.reward(d))+' 贝</h3>'+
      '<p>回港结算时领取。'+(m.ruin?'继续下潜获得一面护盾。':'还有 '+nextRuin+' 层抵达遗迹。')+
      (d.shield?'当前有一面护盾，最多保留一面。':'')+'</p>'+
      buttons(button('close','继续航行',true)));
  }
  function selectBranch(index) {
    branch = index;
    const p = V.plans(run)[branch];
    $('body').querySelectorAll('[data-do="branch"]').forEach((b,i)=>b.setAttribute('aria-pressed',i===branch));
    $('planText').innerHTML = V.missions[p.kind].detail+'<br><strong>☆ 可选 · '+V.medals[p.kind][1]+'，额外 '+V.starValue+' 贝</strong>';
  }
  function chooseKit() {
    const options = V.plans(run), ruin = V.missions[options[0].kind].ruin;
    panel('dive','第 '+(run.layer+1)+' 层 · '+(ruin?'遗迹挑战':'选择航线'),
      '<p class="atStake">现在返航可得 <strong>'+E.payout(run).gain+' 贝</strong>。下潜将携带全部藏品与奖金继续冒险。'+
      (run.dive && V.missions[run.dive.kind].ruin?'下层获得一面护盾。':'')+'</p>'+
      '<div class="branches">'+options.map((p,i) => {
        const m = V.missions[p.kind], sea = V.seas[p.sea];
        return '<button data-do="branch" data-id="'+i+'" class="branch">'+scene(p.kind)+'<span class="row"><b>'+icon(m.icon)+' '+m.name+'</b>'+
          '<strong>+'+(30+V.reward(p))+' 贝</strong></span><span>'+m.goal+'</span><small>'+icon(p.sea)+' '+sea.name+' · '+sea.effect+'</small></button>';
      }).join('')+'</div><p id="planText"></p>'+
      '<h3>选择补给后出发 · 耐久 '+run.hull+'/'+run.maxHull+'</h3>'+
      '<div class="kits">'+E.kits.map(([title,desc],i) =>
        '<button class="secondary" data-do="kit" data-id="'+i+'"><strong>'+title+'</strong>'+desc+'</button>').join('')+'</div>'+
      buttons(button('close','暂不下潜')),true);
    selectBranch(0);
  }
  function result(reason) {
    const {gain,fresh,record,cleared,bonus,medals} = E.settle(run,profile);
    const lost = run.status === 'lost';
    persist();
    panel('result',lost?'紧急救援':record?'刷新航行纪录':run.status === 'won'?'满载而归':'提前返航',
      '<div class="result">+'+gain+' 贝币</div><p>'+labels[mode]+' · 第 '+run.layer+' 层 · 航行 '+run.steps+' 格</p>'+
      (lost?'<p>'+reason+'，救援队抢救出四分之一货值。本航程的藏品遗失。</p>':
        '<p>带回 '+run.haul.length+' 件藏品，货值 '+run.value+' 贝。完成 '+cleared+' 层，奖励 '+cleared*30+' 贝。'+(bonus?'航线奖金 '+bonus+' 贝。':'')+'</p>')+
      (fresh.length?'<h3>首次发现</h3><p>'+fresh.map(i=>E.relics[i][0]).join('、')+'</p>':'')+
      (medals.length?'<h3>进阶目标达成 '+medals.length+' 次</h3><p>'+[...new Set(medals)].map(id=>V.medals[id][0]).join('、')+'</p>':'')+
      buttons(button('home','主菜单'),button('new','再来一次',true)));
  }

  const tiles = E.cells.map(i => {
    const el = document.createElement('button');
    el.className = 'cell';
    el.tabIndex = i === E.PORT ? 0 : -1;
    el.dataset.cell = i;
    $('board').append(el);
    return el;
  });
  const count = (symbol,n,cls) => '<span class="'+(n?cls:'zero')+'"><i>'+symbol+'</i>'+n+'</span>';
  function tileInfo(c) {
    if (!c.open) return ['未知海域','标记暗礁','标记宝藏'][c.mark];
    if (c.taken) return c.type === 'air'?'已使用气泡泉':'已打捞';
    return {port:'母港',sea:'安全海域',air:'气泡泉',reef:'暗礁',gold:'宝藏'}[c.type];
  }
  function siteAt(i) {
    const d = run.dive, n = d ? d.sites.indexOf(i) : -1;
    if (n<0) return null;
    const done = d.done.includes(i), id = n+1;
    switch (d.kind) {
      case 'beacon': return {icon:'beacon',name:done?'已点亮':'灯塔',done};
      case 'rescue': return {icon:'pod',name:done?'已救出':'救生舱',done,locked:d.carrying};
      case 'temple': return {icon:n<2?'bell':'vault',name:(n<2?'古钟 '+id:'王庭宝库'),
        tag:n<2?id:'',done,locked:n>d.done.length};
      case 'whale': {
        const here = n===d.turn && d.done.length<3;
        return {icon:here?'whale':'ring',tag:id,name:here?'白鲸':done?'已留影':'水纹 '+id,
          done:done || d.done.length===3,locked:!here};
      }
    }
  }
  function updateBrief() {
    const d = run.dive;
    $('brief').hidden = $('track').hidden = $('legendExtra').hidden = !d;
    $('play').dataset.sea = d?.sea || '';
    $('play').dataset.kind = d?.kind || '';
    if (!d) return;
    const m = V.missions[d.kind], sea = V.seas[d.sea];
    const current = (run.layer-1)%5;
    $('track').innerHTML = Array.from({length:5},(_,i) =>
      '<i class="'+(i<current?'past':i===current?'current':'')+'">'+(i===4?icon('vault'):'')+'</i>').join('');
    $('track').setAttribute('aria-label',m.ruin?'遗迹层':'还有 '+(4-current)+' 层进入遗迹');
    $('brief').classList.toggle('met',progress.ready);
    $('brief').classList.toggle('ruin',!!m.ruin);
    $('art').dataset.art = d.kind;
    $('briefTitle').innerHTML = icon(m.icon)+' '+m.name;
    $('briefReward').innerHTML = (progress.ready?'✓ 已达标':'+'+(30+V.reward(d))+' 贝')+' '+icon('help');
    $('progress').textContent = progress.text;
    $('condition').innerHTML = icon(d.sea)+' '+sea.name+' · '+sea.effect;
    const medal = V.medal(run);
    $('star').className = medal.met?'lit':medal.locked?'missed':'';
    const task = d.kind==='survey' ? '先标后探命中 '+Math.min(3,run.map.filter(t=>t.precise).length)+'/3' : medal.text;
    $('star').textContent = (medal.met?'★ ':'☆ ')+task+(medal.locked?' · 本层错过':' · +'+V.starValue+' 贝');
    const legend = {glow:'流萤',beacon:'灯塔',rescue:'救生舱',temple:'古钟',whale:'鲸影',
      signal:'候选格',eye:'候选格',survey:'已测绘',bays:'双湾'};
    $('legendExtra').innerHTML = icon(m.signals?'ring':m.icon)+' '+legend[d.kind];
  }
  function instructions() {
    if (tool==='mark') return guide.mark;
    if (tool==='scan') {
      if (V.emergency(run)) return '应急探测消耗 2 氧气，至少保留 1 氧气。先标礁再探测，命中返还 1 次。';
      if (run.dive?.sea==='mirror') return '探测也会照亮母港对面的格子，例如 A1 与 I7。只扣一次探测。';
      return run.dive?.sea==='pulse'?'选择雾格，探测还会揭开相邻的上下左右四格。':guide.scan;
    }
    const d = run.dive;
    if (d?.carrying) return '已接上幸存者。送回母港可补氧 5。';
    if (progress.ready) {
      if (run.pos===E.PORT) return '已达标。可以结算、继续探索'+(mode==='deep'?'或下潜。':'。');
      const extra = d && V.medal(run);
      return extra && !extra.met && !extra.locked ? '本层已达标。现在返航，或继续挑战进阶目标。' : '已达标，可返回母港或继续打捞。';
    }
    if (!d) return guide.move;
    switch (d.kind) {
      case 'whale': if (d.done.length<2) return '停在鲸影上拍照。每次航行后换位，点击潜艇可耗氧 1 等候。'; break;
      case 'survey': if (run.map.filter(c=>c.sampled).length<3) return '先标礁再探测，猜对返还探测。撞礁不计，已露出的礁也可取样。'; break;
      case 'signal': case 'eye': if (signals.length) return '环纹是目标可能位置。距离按横纵格数相加，移动可缩小范围。'; break;
      case 'rescue': if (d.done.length<2) return '驶入任意救生舱接人，送回母港后再出发。'; break;
      case 'beacon': if (d.done.length<2) return '驶入灯塔，周围八格会被照亮。顺序不限。'; break;
      case 'temple': if (d.done.length<3) return '先敲两口古钟，再到宝库。每次敲钟补氧 3 并照亮周围八格。'; break;
      case 'bays': return '每湾首次打捞奖励探测 1 次。中央 E 列的宝藏只增加货值。';
    }
    if (d.sea==='fault') return '断层只能横竖航行，声呐仍探测周围八格。';
    return d.sea==='heat'?'自动寻路优先省氧。橙色热泉格耗氧 2，其他格耗氧 1。':guide.move;
  }
  function draw() {
    progress = V.progress(run);
    paths = E.routes(run);
    signals = V.candidates(run);
    const homePath = paths[E.PORT], back = E.oxygenCost(run,homePath);
    const docked = run.pos === E.PORT, ready = progress.ready, d = run.dive;
    updateBrief();
    $('area').textContent = (d?V.missions[d.kind].area:E.regions[(run.layer-1)%E.regions.length])+' · '+(run.layer*180)+' m';
    $('depth').textContent = labels[mode]+'　'+(mode==='deep'?'第 '+run.layer+' 层':'单层');
    $('oxygen').textContent = run.oxygen+' / '+run.capacity;
    $('level').style.width = Math.min(100,run.oxygen*100/run.capacity)+'%';
    $('oxygen').closest('section').classList.toggle('low',run.oxygen <= back+5);
    $('hull').innerHTML = (d?.shield?'<span class="guard" aria-label="护盾可用">'+icon('shield')+'</span> ':'')+'耐久 '+'♥'.repeat(run.hull)+'♡'.repeat(run.maxHull-run.hull);
    $('target').textContent = d ? '剩余宝藏 '+(5-run.found)+' 件' : '打捞 '+run.found+' / '+run.quota+(ready?' ✓':'');
    $('cargo').textContent = '货值 '+run.value+' 贝';
    $('return').textContent = docked ? (ready?'结算返航':'提前结算') : '返回母港 · 耗氧 '+back;
    $('dive').hidden = !(docked && ready && mode === 'deep');
    $('return').className = !docked || (ready && mode === 'short')?'primary':'secondary';
    $('charges').textContent = V.emergency(run)?'应急探测':'探测 '+run.scans;
    $('hints').textContent = '推理提示 '+run.hints;
    query('hint').disabled = !run.hints || tip != null;
    query('scan').disabled = !run.scans && !V.emergency(run);
    for (const name of ['move','mark','scan']) query(name).setAttribute('aria-pressed',name === tool);
    $('instruction').textContent = instructions();
    for (const i of E.cells) {
      const c = run.map[i], el = tiles[i], here = i === run.pos;
      const type = c.taken ? 'sea' : c.type;
      const site = siteAt(i), hot = V.cost(run,i)===2;
      let html = '', cls = 'cell ', description = E.coord(i)+' '+(site?.name || tileInfo(c));
      if (!c.open) {
        cls += 'fog flag'+c.mark;
        if (c.mark) html = icon(c.mark === 1?'mark':'gold');
        if (paths[i]) cls += ' reachable';
      } else {
        cls += 'known '+type;
        if (site) cls += ' site'+(site.done?' visited':site.locked?' locked':' active');
        if (here) {
          cls += ' here';
          description += ' 潜艇位置';
          html = icon('sub','boat');
        } else if (site) html = icon(site.icon);
        else if (type !== 'sea') html = icon(c.sampled?'survey':type);
        if (type !== 'reef') {
          const {hidden,reef,gold} = E.clue(run,i);
          html += hidden.length ? '<span class="numbers">'+count('▲',reef,'risk')+count('◆',gold,'loot')+'</span>' :
            (html?'':'<span class="quiet">–</span>');
          description += ' 周围未知 '+hidden.length+' 暗礁 '+reef+' 宝藏 '+gold;
        }
      }
      if (site?.tag || site?.done || c.sampled) html += '<span class="siteTag">'+(site?.done || c.sampled?'✓':site.tag)+'</span>';
      if (hot) { cls+=' hot'; description+=' 热泉耗氧 2'; }
      if (signals.includes(i)) {
        cls += signals.length===1?' echo pinpoint':' echo';
        description += signals.length===1?' 测距目标':' 可能是测距目标';
      }
      el.className = cls+(tip === i?' tip':'');
      el.setAttribute('aria-label',description);
      if (el.dataset.content !== html) { el.innerHTML = html; el.dataset.content = html; }
    }
    highlight(cursor);
  }
  function highlight(i) {
    cursor = i;
    for (const el of tiles) el.classList.remove('aim','path','adjacent','echoArea');
    const back = E.oxygenCost(run,paths[E.PORT]);
    const remaining = E.forecast(run,paths[E.PORT]);
    let report = run.pos === E.PORT ? '母港 E4 · '+(progress.ready?'本层目标已达成':'探索亮边雾格') :
      E.coord(run.pos)+' · 返航需氧 '+back+(remaining===null?' · 氧气不足':' · 余量 '+remaining);
    let detail = remaining<=5 && run.pos !== E.PORT ? '氧气紧张，尽快返航或寻找气泡泉。' :
      run.dive?.sea==='cross'?'十字声呐只看上下左右各两格。':'数字只统计周围八格中的雾格。';
    if (i != null) {
      const c = run.map[i];
      tiles[i].classList.add('aim');
      if (c.open && c.type !== 'reef') {
        const {hidden,reef,gold} = E.clue(run,i);
        hidden.forEach(j => tiles[j].classList.add('adjacent'));
        detail = '附近 '+hidden.length+' 雾格 · ▲ '+reef+' 暗礁 · ◆ '+gold+' 宝藏';
      }
      const path = paths[i];
      if (tool==='scan' && !c.open) {
        const extra = V.echoArea(run,i).filter(j=>!run.map[j].open);
        extra.forEach(j=>tiles[j].classList.add('echoArea'));
        if (extra.length) detail = '同时照亮 '+extra.map(E.coord).join('、')+'。';
      }
      if (path && tool === 'move') {
        path.forEach(j => tiles[j].classList.add('path'));
        if (path.length) {
          const trip = E.passage(run,path);
          if (!trip || trip.remaining===null) detail = trip ? '抵达后无法直接返航，留意气泡泉。' : '氧气不足';
          else if (!c.open) detail = '若安全抵达，扣除返航用氧后余 '+trip.remaining+'。';
        }
      }
      const wait = i===run.pos && run.dive?.kind==='whale' && run.dive.done.length<3;
      const site = siteAt(i);
      if (site && !path && tool==='move') detail = '先探索亮边雾格，接通前往这里的航线。';
      else if (site?.locked && !site.done) detail = run.dive.kind==='whale'?'白鲸会游到此处，留意任务栏坐标。':
        run.dive.kind==='rescue'?'先把舱内幸存者送回母港。':'按顺序激活古钟才能解锁这里。';
      report = E.coord(i)+' · '+(site?.name || tileInfo(c))+' · '+(tool === 'move' ?
        (wait?'等候耗氧 1':path?'耗氧 '+E.oxygenCost(run,path):'不可直达') : tool === 'mark'?'标记模式':V.emergency(run)?'应急耗氧 2':'远程探测');
    }
    $('readout').innerHTML = report+'<br> '+detail;
  }
  function execute(action,i) {
    const path = action === 'move' ? paths[i] : null;
    const event = E.act(run,action,i,branch);
    $('message').textContent = event.text;
    if (!event.ok) return;
    tip = null;
    cursor = null;
    if (action === 'scan' || action === 'dive') tool = 'move';
    beep(event.sound);
    if (run.status !== 'playing') {
      result(event.text);
      return;
    }
    persist();
    draw();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (action==='dive') {
      $('chart').animate([{opacity:.35,transform:'translateY(-10px)'},{opacity:1,transform:'none'}],{duration:390});
    } else if (action === 'scan' || ['gold','air','site','complete','shield'].includes(event.sound)) {
      tiles[i].animate([{boxShadow:'0 0 0 0 #7bfff7',filter:'brightness(2)'},{boxShadow:'0 0 0 4em #7bfff700',filter:'brightness(1)'}],{duration:570});
    } else if (event.sound === 'hit') {
      $('board').animate([0,-5,6,-3,0].map(x=>({transform:'translateX('+x+'px)'})),{duration:270});
    } else if (path) {
      path.forEach((j,n) => tiles[j].animate([{filter:'brightness(1.8)'},{filter:'brightness(1)'}],{duration:280,delay:n*48}));
    }
  }
  function command(name,i) {
    switch (name) {
      case 'short': case 'deep': mode = name; menu(); beep(); break;
      case 'start': run ? confirmRestart(false) : enter(true); break;
      case 'new': enter(true); break;
      case 'resume': enter(false); break;
      case 'home': home(); break;
      case 'sound': sound = !sound; showSound(); persist(); beep(); break;
      case 'close': closePanel(); break;
      case 'pause': pause(); break;
      case 'restart': confirmRestart(true); break;
      case 'help': help(); break;
      case 'brief': brief(); break;
      case 'branch': selectBranch(i); beep(); break;
      case 'book': book(); break;
      case 'relic': specimen(i); break;
      case 'buy': if (E.buy(profile,i)) { persist(); beep('gold'); book(); } break;
      case 'move': case 'mark': case 'scan': tool = name === tool?'move':name; draw(); break;
      case 'hint': {
        if (!run.hints || tip != null) break;
        const h = E.hint(run);
        tip = h.i;
        if (tip != null) { run.hints--; persist(); }
        cursor = null;
        $('message').textContent = h.text;
        draw();
        break;
      }
      case 'return':
        if (run.pos !== E.PORT) execute('move',E.PORT);
        else panel('dock','确认结算返航？','<p>本次共打捞 '+run.haul.length+' 件，货值 '+run.value+' 贝。含奖励可得 <strong>'+E.payout(run).gain+' 贝</strong>。'+
          (!progress.ready?'本层尚未达标，无法获得本层奖金。':'')+'结算后本次航程结束。</p>'+
          buttons(button('close','继续探索'),button('dock','结算返航',true)));
        break;
      case 'dock': execute('dock'); break;
      case 'dive': chooseKit(); break;
      case 'kit': dismiss(); execute('dive',i); break;
    }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.disabled || !b.closest('header,main,#veil') || (modal && !b.closest('#veil'))) return;
    if (b.dataset.cell !== undefined) execute(tool,Number(b.dataset.cell));
    else command(b.dataset.do,Number(b.dataset.id));
  });
  $('board').addEventListener('pointerover', e => {
    const el = e.target.closest('.cell');
    if (el && e.pointerType === 'mouse' && !modal) highlight(Number(el.dataset.cell));
  });
  $('board').addEventListener('pointerleave', () => { if (playing && !modal) highlight(null); });
  $('board').addEventListener('contextmenu', e => {
    const el = e.target.closest('.cell');
    if (!el || modal) return;
    e.preventDefault();
    execute('mark',Number(el.dataset.cell));
  });
  window.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey ||
        e.composedPath().some(el => el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
    if (e.target !== document.body && !e.target.closest('header,main,#veil')) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') {
      if (e.repeat) return;
      if (modal) closePanel(); else if (playing) pause();
      return;
    }
    if (modal || !playing) return;
    const focused = document.activeElement.closest('.cell');
    const at = cursor ?? (focused ? Number(focused.dataset.cell) : run.pos);
    const dx = Number(k==='arrowright') - Number(k==='arrowleft');
    const dy = Number(k==='arrowdown') - Number(k==='arrowup');
    if (dx || dy) {
      e.preventDefault();
      const next = at + dx + dy*E.W;
      if (tiles[next] && E.neighbors(at).includes(next)) {
        highlight(next);
        tiles[next].focus({preventScroll:true});
      }
    } else if ([' ','f','r'].includes(k)) {
      if (k === ' ' && !focused && e.target.closest('button,a')) return;
      e.preventDefault();
      if (!e.repeat) execute(k==='f'?'mark':k==='r'?'scan':tool,at);
    }
  });
  function autoPause() { if (playing && !modal) pause(); }
  window.addEventListener('blur',autoPause);
  window.addEventListener('arcade-pause',autoPause);
  document.addEventListener('visibilitychange',() => { if (document.hidden) autoPause(); });
  window.addEventListener('pagehide',autoPause);
  for (let i=0; i<30; i++) {
    const bubble = document.createElement('i');
    const size = 2+Math.random()*8;
    Object.assign(bubble.style,{width:size+'px',height:size+'px',left:Math.random()*98+'%',animationDuration:(12+Math.random()*26)+'s',animationDelay:-Math.random()*34+'s'});
    $('motes').append(bubble);
  }
  menu();
  showSound();
  active();
})();
