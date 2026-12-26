'use strict';
(() => {
  const E=window.Bao, {names,titles,seats,label,describe}=E;
  const $=id=>document.getElementById(id);
  const scene=$('scene'), shade=$('shade'), sheet=$('sheet');
  const key='baohuang.save.v1';
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>game);
  globalThis.ArcadeTable?.watch(()=>({state:game,engine:E,names:E.names,info:i=>E.view(game,0).roles[i]}));
  let game,playing=false,mode='home',overlay='',timer,fast=false,sortMode=0;
  let picked=[],hint=0,notice='',ctx,sound=true,config={table:'qd',kill:5,bonus:false};
  const signed=n=>n>0?'+'+n:String(n);
  const table=c=>c.table==='qd'?'青岛':'潍坊';
  const button=(act,text,kind='',off=false)=>'<button data-do="'+act+'" class="'+kind+'"'+(off?' disabled':'')+'>'+text+'</button>';
  function warn(msg) { $('warning').textContent=msg;$('warning').hidden=false; }
  function save() {
    try {
      if (!game || (game.phase==='done' && game.round===game.config.rounds)) localStorage.removeItem(key);
      else localStorage.setItem(key,E.save(game));
      $('warning').hidden=true;
    } catch { warn('无法写入存档 · 本页可继续，刷新可能丢失进度'); }
  }
  function restore() {
    try {
      sound=localStorage.getItem('baohuang.sound')!=='off';
      const raw=localStorage.getItem(key);
      if (raw!==null) {
        try { game=E.load(raw);config={...game.config}; }
        catch { warn('存档损坏，已忽略。可以开始新局'); }
      }
    } catch { warn('浏览器未开放存储 · 进度仅本页有效'); }
    $('sound').textContent=sound?'音效开':'音效关';
  }
  function tone(type) {
    if (!sound) return;
    try {
      ctx ||= new AudioContext();
      if (ctx.state==='suspended') ctx.resume().catch(()=>{});
      const melody={play:[392,587],pass:[220],tap:[659],win:[392,494,587,784],loss:[392,330,262],deal:[330,494,659]}[type];
      melody.forEach((hz,i)=>{
        const osc=ctx.createOscillator(),env=ctx.createGain(),at=ctx.currentTime+i*.086;
        osc.type=type==='pass'?'triangle':'sine';
        osc.frequency.setValueAtTime(hz,at);
        env.gain.setValueAtTime(.0001,at);
        env.gain.exponentialRampToValueAtTime(type==='pass'?.02:.045,at+.012);
        env.gain.exponentialRampToValueAtTime(.0001,at+.23);
        osc.connect(env).connect(ctx.destination);osc.start(at);osc.stop(at+.24);
      });
    } catch {}
  }
  function activity(on) {
    clearTimeout(timer);playing=on;
    window.ArcadeSolo?.active(on);
    $('pause').hidden=mode!=='table';
    document.querySelector('header>a')?.classList.toggle('hallReturn',mode==='home');
  }
  function canResume() { return game && (game.phase!=='done' || game.round<game.config.rounds); }
  function home() {
    mode='home';activity(false);
    const wf=config.table==='wf';
    scene.innerHTML=`<section class="hero">
      <div class="art"></div>
      <div class="intro">
        <div class="overline">齐 鲁 牌 局 <i></i> 五 人 桌</div>
        <h1>保皇<small>山<br>东</small></h1>
        <p class="slogan">一张暗牌，谁为你护驾？</p>
        <div class="switch">${button('qd','青岛 · 暗保',!wf?'on':'')}${button('wf','潍坊 · 憋三',wf?'on':'')}</div>
        <div class="brief">${wf?'41 张起手 · 同花三张点侍卫，留 3 收尾。被闷倒排，联赛交闷贡和落贡。':'每人 33 张 · 皇印大王和侍印小王联手。两票革命逼亮身份，联赛按名次进还贡。'}</div>
        ${wf?`<div class="settings"><span>自定</span>${button('kill',config.kill+' 张 2 灭老花')}${button('bonus',config.bonus?'闷三转 1 分':'闷三只排名')}</div>`:''}
        <div class="start">${button('one','快速一局','prime')}${button('five','五局联赛','light')}</div>
        ${canResume()?button('resume','继续对局　·　'+table(game.config)+' '+game.round+' / '+game.config.rounds+'　›','resume'):''}
        <div class="foot">单人对四位电脑　·　家庭积分　·　自动存档</div>
      </div>
    </section>`;
  }
  function dialog(id,title,content) {
    overlay=id;activity(false);
    shade.hidden=false; scene.inert=true;document.querySelector('header').inert=true;
    sheet.innerHTML='<div class="dialoghead"><h2 id="heading">'+title+'</h2>'+button('close','返回')+'</div>'+content;
    sheet.scrollTop=0;
    sheet.focus({preventScroll:true});
  }
  function dismiss() {
    shade.hidden=true;scene.inert=false;document.querySelector('header').inert=false;overlay='';
  }
  function pause() {
    if (mode!=='table') return;
    dialog('pause','牌局暂停',`<p>第 ${game.round} 局 · ${table(game.config)}桌　手牌已遮住</p><div class="choices">
      ${button('close','继续游戏','prime')}${button('restart','重新开局')}${button('home','回到菜单')}</div>`);
  }
  function close() {
    dismiss();
    // Keep the result behind the sheet without replaying showdown.
    if (mode==='table') refresh();
    else if (mode==='home') home();
  }
  function resetInput() { picked=[];hint=0;notice=''; }
  function begin(rounds) {
    dismiss();game=E.create({...config,rounds});resetInput();tone('deal');refresh();
  }
  function apply(action) {
    E.step(game,action);resetInput();tone(action?.length===0?'pass':'play');refresh();
  }
  function refresh() {
    clearTimeout(timer);
    // Never animate a secret vote or use the hidden guard seat as an indicator.
    while (game.phase!=='done' && game.phase!=='play' && game.turn!==0) E.auto(game);
    save();
    if (game.phase==='done') {result();return;}
    mode='table';activity(true);
    if (document.hidden) {pause();return;}
    draw();
    if (game.turn!==0) timer=setTimeout(()=>{
      if (!playing) return;
      const actor=game.turn;
      E.auto(game);
      if (!fast) tone(game.last[actor]==='过'?'pass':'play');
      refresh();
    },fast?115:game.top?530:690);
  }
  function jump() {
    clearTimeout(timer);
    while (game.phase==='play' && game.turn!==0) E.auto(game);
    refresh();
  }
  function badge(role) {
    const style=['独保','皇帝','待登基'].includes(role)?'gold':role==='侍卫'?'red':role==='革命党'?'jade':'';
    return '<em class="'+style+'">'+role+'</em>';
  }
  function status(i) {
    const pos=game.out.indexOf(i), trapped=game.traps.findIndex(t=>t[0]===i);
    return pos>=0?titles[pos]:trapped>=0?'被闷 · '+titles[4-trapped]:game.hands[i].length+' 张';
  }
  function seat(i) {
    const last=game.last[i];
    return `<div class="seat s${i} ${game.turn===i?'current':''}">${window.SeatPlays?.(game,i,E,false)||''}
      <div class="coin">${['','✿','♣','◈','♠'][i]}</div>
      <div class="identity"><b>${names[i]}</b> ${badge(E.publicRole(game,i,0))}<div>${status(i)} <small>${signed(game.total[i])} 分</small></div></div>
      <div class="last ${last==='过'?'muted':''}">${last||'—'}</div>
    </div>`;
  }
  const mark=n=>n===18?'老花':n===17?'大王':n===16?'小王':label(n);
  function center(v) {
    let head,body='';
    if (v.phase==='call') {
      head='请登基 · 点名侍卫';
      body='选同花三张，第四张就是老花';
    } else if (v.phase==='protect') {
      head=v.roles[0]==='独保'?'独保 · 一人对四家':'你是侍卫 · 保护'+names[game.emperor];
      body='明保亮身份，输赢翻倍';
    } else if (v.phase==='vote') {
      head='暗保 · 是否响应革命？';body='两票逼出侍卫，输赢翻倍';
    } else if (v.top) {
      head=names[v.top.by]+' 出了 '+v.top.cards.length+' 张';
      body='<div class="pile">'+Object.entries(E.grouped(v.top.cards)).map(([n,num])=>
        '<span class="mini"><span class="played-face">'+window.SeatCard(E,+n,game)+'</span><small>'+(n==='18'?'老花':'')+'×'+num+'</small></span>').join('')+'</div>';
    } else {
      head=(game.turn===0?'请你':names[game.turn])+'领出';
      body='同点成套，大小王可加挂';
    }
    return `<section class="center"><small>第 ${game.trick} 轮　·　${game.open?'明保 ×2':game.phase==='play'?'暗保 ×1':'定身份'}</small>
      <h3>${head}</h3><div>${body}</div></section>`;
  }
  function stack(r,count,selected,can,usable) {
    const ids=game.hands[0].filter(c=>E.rank(c,game.special)===r);
    const stamp=ids.includes(212)?'皇':!game.wf && ids.includes(208)?'侍':r===18?'侍':'';
    const picture=ids.every(id=>E.face(id)===E.face(ids[0]))?E.face(ids[0]):mark(r);
    const name=mark(r)+(stamp?'（'+stamp+'印）':'');
    const locked=!can || (r===3 && game.hands[0].length>1);
    return `<div class="stack ${selected?'selected':''} ${r>=16?'wild':''} ${usable?'usable':''}">
      <button class="paper" data-do="pick:${r}" aria-label="${name} 共 ${count} 张，已选 ${selected}" ${locked?'disabled':''}>
        ${Cards.picture(picture)}${stamp?'<i>'+stamp+'</i>':''}
        <b>${selected?selected+' / '+count:'× '+count}</b>
      </button>
      <div class="tune">${button('minus:'+r,'−','',locked||!selected)}${button('plus:'+r,'＋','',locked||selected===count)}</div>
    </div>`;
  }
  function hand(v,can,moves) {
    const selected=E.grouped(picked), counts=E.grouped(v.hand);
    const ranks=Object.keys(counts).map(Number);
    if (sortMode===1) ranks.reverse();
    if (sortMode===2) ranks.sort((a,b)=>counts[b]-counts[a]||a-b);
    const usable=new Set(moves.flat());
    return ranks.map(r=>stack(r,counts[r],selected[r]||0,can,usable.has(r))).join('');
  }
  function actions(v,moves) {
    if (v.phase==='call') return v.calls.map(c=>{
      const solo=game.hands[0].filter(id=>id>=c && id<c+4).length===4;
      return button('call:'+c,E.face(c)+(solo?' 独保':' 叫保'),'prime');
    }).join('')+button('yield',v.must?'必须登基':'让位','',v.must);
    if (v.phase==='protect') return button('no','暗保')+button('yes','明保 ×2','prime');
    if (v.phase==='vote') return button('no','静观')+button('yes','响应革命','prime');
    if (game.turn!==0) return button('jump',v.gone.includes(0)?'快进到结算':'跳到我','light');
    return button('clear','清空','',!picked.length)+button('hint','提示','',!moves.length)+
      button('pass',moves.length?'过牌':'要不起',moves.length?'':'prime',!v.top)+
      button('play',picked.length?'出牌 '+picked.length:'出牌','prime',!picked.length || !!E.error(v,picked));
  }
  function tip(v,moves) {
    if (notice) return notice;
    if (game.turn!==0) return v.gone.includes(0)?'你已定名次，可快进看结算':names[game.turn]+'正在考虑…';
    if (v.phase==='call') return v.must?'已让一圈，有组必叫':'叫保后看第四张在谁手里';
    if (v.phase==='vote') return '你是革命党 · 单票也会亮出自己';
    if (v.phase==='protect') return '暗保仍可能被革命党逼亮';
    if (!moves.length) return '没有能压过的组合，点「要不起」';
    if (picked.length) return E.error(v,picked)||'已选 '+describe(picked);
    if (v.hand.length===1 && game.wf) return '守住了！领出最后的 3';
    return v.top?'轮到你 · 跟 '+v.top.cards.length+' 张，或过牌':'轮到你 · 点牌选一摞，＋ / − 调数量';
  }
  function draw() {
    const v=E.view(game,0),can=v.phase==='play' && game.turn===0;
    const moves=can?E.plays(v):[];
    const last=game.trick===1 && !game.top && v.phase==='play'
      ? (game.revolt.length>=2?'革命成功 · ':'')+(game.open?names[game.guard]+'明保':'侍卫身份隐藏')
      : game.log.at(-1);
    scene.innerHTML=`<div class="game">
      <div class="bar"><b>${table(game.config)} · ${game.round} / ${game.config.rounds} 局</b>
        <span>${game.wf?'憋三 · '+game.config.kill+' 张 2 灭老花'+(game.config.bonus?' · 闷转 1 分':''):'标记小王'}${game.called>=0?' · 点 '+E.face(game.called):''}</span>
        <div>${button('log','牌谱')}${button('speed',fast?'极速':'常速')}</div></div>
      <div class="felt">${[1,2,3,4].map(seat).join('')}${center(v)}
        <div class="ticker">${last}</div>
      </div>
      <div class="dock">
        <div class="player">${window.SeatPlays?.(game,0,E,true)||''}<div><b>你</b> ${badge(v.roles[0])}　${status(0)}　${signed(game.total[0])} 分</div>
          ${button('sort','理牌 · '+['升序','降序','张数'][sortMode])}</div>
        <div class="hand">${hand(v,can,moves)}</div>
        <div class="controls"><span role="status">${tip(v,moves)}</span><div>${actions(v,moves)}</div></div>
      </div>
    </div>`;
  }
  function change(op,n) {
    const v=E.view(game,0);
    const count=picked.filter(k=>k===n).length, stock=v.hand.filter(k=>k===n).length;
    const left=picked.filter(k=>k!==n && (n>=16 || k>=16));
    let amount=count+(op==='plus'?1:-1);
    if (op==='pick') {
      amount=count?0:stock;
      if (!count && v.top) {
        const options=E.options(v).filter(a=>a.includes(n) && left.every(k=>a.filter(x=>x===k).length>=left.filter(x=>x===k).length));
        amount=options.length?options[0].filter(k=>k===n).length:Math.min(stock,Math.max(1,v.top.cards.length-left.length));
      }
    }
    picked=left.concat(Array(Math.max(0,Math.min(stock,amount))).fill(n)).sort((a,b)=>a-b);
    hint=0;notice='';tone('tap');draw();
  }
  function result() {
    globalThis.ArcadeShowdown?.solo(game,E,E.names,{hands:game.hands.map(hand=>hand.map(E.face)),
      label:c=>typeof c==='string'?c:window.SeatCardLabel(E,c,game)});
    mode='result';activity(false);
    const s=game,over=s.round===s.config.rounds, champ=seats.filter(i=>s.total[i]===Math.max(...s.total));
    const side=s.unit>0?'保皇成功':s.unit<0?'革命党胜':'两派握和';
    const mine=s.base[0]>0?'本局获胜':s.base[0]<0?'本局惜败':'本局和棋';
    const scoring=s.emperor===s.guard?'独保第 '+(s.order.indexOf(s.emperor)+1)+' 名，皇帝底分 '+signed(s.unit*4):
      '6 − 皇帝第 '+(s.order.indexOf(s.emperor)+1)+' − 侍卫第 '+(s.order.indexOf(s.guard)+1)+' ＝ '+signed(s.unit);
    const debts=s.debts.map(([a,b,t])=>names[a]+' → '+names[b]+' '+t);
    scene.innerHTML=`<article class="results">
      <div class="overline">${table(s.config)}　·　第 ${s.round} 局　/　${side}</div>
      <h2>${mine} <span>${signed(s.delta[0])}</span></h2>
      ${over && s.config.rounds>1?'<h3>联赛夺魁　'+champ.map(i=>names[i]).join('、')+'</h3>':''}
      <p>${scoring}　·　${s.open?'明保 ×2':'暗保 ×1'}</p>
      <table><thead><tr><th>名次</th><th>牌友</th><th>身份</th><th>阵营分</th><th>闷分</th><th>本局</th><th>累计</th></tr></thead>
      <tbody>${s.order.map((i,k)=>`<tr class="${i===0?'me':''}"><td>${titles[k]}${s.traps.some(t=>t[0]===i)?'·闷':''}</td><td>${names[i]}</td><td>${badge(E.role(s,i))}</td><td>${signed(s.base[i])}</td><td>${signed(s.delta[i]-s.base[i])}</td><td>${signed(s.delta[i])}</td><td>${signed(s.total[i])}</td></tr>`).join('')}</tbody></table>
      ${!over?'<p>下局进贡　'+(debts.join('，')||'和局免贡')+'</p>':''}
      <div class="choices">${button('home','返回菜单')}${button('log','牌谱')}${button(over?'again':'next',over?'再来一场':'下一局','prime')}</div>
    </article>`;
  }
  function act(raw) {
    const [a,num]=raw.split(':'),n=Number(num);
    if (a==='sound') {
      sound=!sound;$('sound').textContent=sound?'音效开':'音效关';
      try {localStorage.setItem('baohuang.sound',sound?'on':'off');} catch {warn('无法保存音效偏好');}
      tone('tap');return;
    }
    if (a==='rules') return dialog('rules','牌桌指南',$('guide').innerHTML);
    if (a==='log') {
      const counts=E.grouped(game.played);
      const tally=[15,16,17,...(game.wf?[18]:[])].map(n=>mark(n)+' '+(counts[n]||0)+' / '+(n===15?16:n===18?1:4)).join('　');
      const totals=game.ledger.map((row,k)=>'<p>第 '+(k+1)+' 局　'+row.map((x,i)=>names[i]+signed(x)).join('　')+'</p>').join('');
      return dialog('log','本局牌谱 · 最近在前','<div class="copy"><h3>公开出牌</h3><p>'+tally+'</p>'+
        (totals?'<h3>各局积分</h3>'+totals:'')+'</div><ol>'+game.log.slice().reverse().map(t=>'<li>'+t+'</li>').join('')+'</ol>');
    }
    if (a==='pause') return pause();
    if (a==='close') return close();
    if (a==='home') {dismiss();resetInput();return home();}
    if (a==='resume') {resetInput();return refresh();}
    if (a==='one' || a==='five' || a==='restart') {
      const rounds=a==='restart'?game.config.rounds:a==='one'?1:5;
      if (a==='restart') config={...game.config};
      if (canResume()) return dialog('confirm','重新开局？','<p>将替换当前存档和联赛积分。</p>'+button('new:'+rounds,'确认新开','prime'));
      return begin(rounds);
    }
    if (a==='new') return begin(n);
    if (a==='again') { config={...game.config};return begin(game.config.rounds); }
    if (a==='next') {E.step(game,'next');resetInput();tone('deal');return refresh();}
    if (mode==='home') {
      if (a==='kill') config.kill=config.kill===5?4:5;
      if (a==='bonus') config.bonus=!config.bonus;
      if (a==='qd' || a==='wf') config.table=a;
      return home();
    }
    if (!playing) return;
    if (a==='speed') {fast=!fast;return refresh();}
    if (a==='sort') {sortMode=(sortMode+1)%3;return draw();}
    if (a==='jump') return jump();
    if (game.turn!==0) return;
    if (a==='call' || a==='yield') return apply(a==='yield'?-1:n);
    if (a==='yes' || a==='no') return apply(a==='yes');
    if (game.phase!=='play') return;
    if (['pick','plus','minus'].includes(a)) return change(a,n);
    const v=E.view(game,0);
    if (a==='hint') {
      const options=E.options(v);
      if (options.length) {
        const index=hint++%options.length;
        picked=options[index];notice='方案 '+(index+1)+' / '+options.length+'　'+describe(picked);
        tone('tap');
      } else notice='没有可跟的牌';
    }
    if (a==='clear') resetInput();
    if (a==='play' || a==='pass') {
      const cards=a==='pass'?[]:picked;
      notice=a==='play' && !cards.length?'请先点选手牌':E.error(v,cards);
      if (!notice) return apply(cards);
    }
    draw();
  }
  document.addEventListener('click',e=>{
    const btn=e.target.closest?.('button[data-do]');
    if (!btn || btn.disabled || (overlay && !sheet.contains(btn))) return;
    act(btn.dataset.do);
  });
  window.addEventListener('keydown',e=>{
    if (e.defaultPrevented || e.isComposing || e.repeat || e.ctrlKey || e.metaKey || e.altKey ||
        e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable],dialog') || document.querySelector('dialog[open]')) return;
    if (e.key==='Escape') {
      if (overlay) close();else if (playing) pause();
      return;
    }
    if (!playing || overlay || game.phase!=='play' || game.turn!==0 || e.target.closest?.('button,a')) return;
    const action={KeyH:'hint',Enter:'play',Space:'pass'}[e.code];
    if (action) {e.preventDefault();act(action);}
  });
  function away() {if (mode==='table' && overlay!=='pause') pause();}
  window.addEventListener('arcade-pause',away);
  window.addEventListener('blur',away);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)away();});
  restore();home();
})();
