'use strict';
(() => {
  const E=window.Dgg;
  const $=id=>document.getElementById(id);
  const app=$('app'), panel=$('panel');
  const names=['你','栗子','小满','青团','阿竹'];
  const titles={team:'叫腿',solo:'明独打',hide:'暗独打',call:'改叫',show:'明牌',keep:'不明牌',reveal:'亮腿',pass:'不出'};
  const roleNames={random:'随机身份',lord:'地主叫腿',leg:'我当暗腿',self:'地主自摸'};
  const keys=[1,5];
  const signed=n=>n>0?'+'+n:String(n);
  const seed=()=>Math.floor(Math.random()*4294967296);
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>s);
  globalThis.ArcadeTable?.watch(()=>({state:s,engine:E,names:names}));
  let table='heart', bonus=false, festival=false, role='random', s=null, selected=[], grouped=false;
  let timer, stopped=false, sound=true, fast=false, audio, hint=-1, notice='', page='', pending;
  const slots={};
  function warn(msg) {
    $('warning').hidden=false;
    $('warning').textContent=msg;
  }
  function store(key,value) {
    try { localStorage.setItem('dgg.'+key,value); }
    catch { warn('无法写入本机，进度仅在当前页面保留。'); }
  }
  try {
    sound=localStorage.getItem('dgg.sound')!=='off';
    for (const k of keys) {
      const raw=localStorage.getItem('dgg.game'+k);
      if (raw===null) continue;
      const data=E.load(raw);
      if (data?.config.limit===k) slots[k]=data;
      else warn('有损坏的牌局已跳过，可重新开桌。');
    }
  } catch { warn('无法读取本机存档，可以继续游玩。'); }
  function persist() {
    slots[s.config.limit]=s;
    store('game'+s.config.limit,E.save(s));
  }
  function tone(seq) {
    if (!sound) return;
    try {
      audio ||= new AudioContext();
      if (audio.state==='suspended') audio.resume();
      seq.forEach((freq,i)=>{
        const osc=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime+i*.075;
        osc.type='sine';
        osc.frequency.setValueAtTime(freq,t);
        gain.gain.setValueAtTime(.001,t);
        gain.gain.exponentialRampToValueAtTime(.085,t+.012);
        gain.gain.exponentialRampToValueAtTime(.001,t+.23);
        osc.connect(gain).connect(audio.destination);
        osc.start(t); osc.stop(t+.24);
      });
    } catch {}
  }
  function button(id,text,cls='',disabled=false) {
    return `<button data-act="${id}" class="${cls}" ${disabled?'disabled':''}>${text}</button>`;
  }
  const pick=(id,label,on)=>`<button data-act="${id}" aria-pressed="${on}">${label}</button>`;
  function active() {
    const playing=!!s && !s.result && !stopped;
    $('pause').hidden=!playing;
    window.ArcadeSolo?.active(playing);
  }
  function menu() {
    clearTimeout(timer);
    panel.close();
    stopped=false;
    s=null;
    active();
    const mark=E.tables[table].mark;
    const intro='三副牌，五个人。谁是藏在桌上的同伴？';
    app.innerHTML=`<div class="lobby">
      <section class="art"><div class="caption"><small>皖西 · 六安</small>
      <h1>逮狗腿</h1><p>${intro}</p></div></section>
      <section class="setup"><small>月下茶局　/　单人对四位电脑</small>
      <p class="entry-intro">皖西 · 六安　${intro}</p><h2>挑一桌坐下</h2>
      <div class="tabs">${Object.entries(E.tables).map(([k,t])=>pick(k,E.suit(t.mark)+' '+t.name,k===table)).join('')}</div>
      <p class="desc">${E.tables[table].desc}</p>
      <div class="tabs extras">${pick('bonus','主动亮腿 ×2 · '+(bonus?'开':'关'),bonus)}
      ${pick('festival','喜牌与天赦 · '+(festival?'开':'关'),festival)}</div>
      <small class="note">自定家规 · ${festival?'每道喜另结 4 分，无炸地主直接胜':'可选喜牌另计分、无炸天赦'}</small>
      <h3>短局身份</h3><div class="tabs roles">${Object.entries(roleNames).map(([k,n])=>pick(k,n,k===role)).join('')}</div>
      <p class="desc">${role==='random'?'随机定地主，★'+E.label(mark)+' 在谁手里，谁就知道自己的秘密。':role==='self'?'练习地主拿到星牌时的选择。':role==='lord'?'你先出牌，留心谁在给你让路。':'星牌在你手中，护送地主或自己先走。'}</p>
      <div class="starts">${button('new1','开一局','gold')}${button('new5','五局轮庄','jade')}</div>
      <p class="fine">两种进度分开保存 · 轮庄从你做地主开始，正常随机发牌</p>
      ${keys.filter(k=>slots[k]).map(k=>{
        const g=slots[k];
        return button('load'+k,(g.result?'查看结算':'继续牌局')+'　'+E.tables[g.config.table].name+' · '+(k===1?'短局':'第 '+g.config.round+' / 5 局')+'　›','resume');
      }).join('')}</section></div>`;
  }
  function begin(g) {
    panel.close();
    clearTimeout(timer);
    s=g;
    selected=[]; hint=-1; stopped=false; notice='';
    persist();
    tone([392,523,659]);
    render();
    if (document.hidden) pause();
  }
  function ask(g) {
    pending=g;
    modal('replace','重新发牌？','<p>将替换这份进度。五局赛中重开本局会保留前几局的总分。</p>',button('confirm','确认重开','gold')+button('cancel','保留原局'));
  }
  function symbol(c) {
    if (s.called!==null) return E.face(c)===s.called?'✦':'';
    return c===s.mark?'★':'';
  }
  function card(c,tiny=false) {
    const r=E.rank(c), suit=E.suit(c), badge=symbol(c), red=suit==='♥'||suit==='♦'||r===14;
    const cls='card'+(red?' red':'')+(badge?' marked':'');
    const body=`${window.SeatCard(E,c)}${badge?'<i>'+badge+'</i>':''}`;
    if (tiny) return `<span class="${cls}">${body}</span>`;
    return `<button class="${cls}" data-act="card" data-id="${c}" aria-label="${badge?'身份牌 ':''}${E.label(c)}" aria-pressed="${selected.includes(c)}" ${s.phase!=='play'?'disabled':''}>${body}</button>`;
  }
  const mini=cards=>`<div class="mini">${E.sort(cards).map(c=>card(c,true)).join('')}</div>`;
  function identity(i) {
    if (s.phase==='bid' && i!==s.lord) return '待定';
    if (i===s.lord) return (s.revealed||i===0) && s.solo?'独打':'地主';
    if (s.revealed || i===0) return i===s.leg?(s.revealed?'明腿':'暗腿'):'平民';
    return '未明';
  }
  function target() {
    if (s.solo && !s.revealed && s.lord===0) return '暗独打 · ★'+E.label(s.mark)+' 单出无敌';
    if (s.revealed && s.solo) return '一打四 · ★'+E.label(s.mark)+' 单出无敌';
    return s.called!==null?'改叫 ✦'+E.label(s.called)+' · 地主外第三张':'星牌 ★'+E.label(s.mark);
  }
  function moveName(m) {
    if (!m) return '等候';
    if (m.combo) return m.combo.type+' '+(m.combo.type==='王炸'?m.combo.n+'王':E.ranks[m.combo.high]);
    if (m.action==='hide' && m.i!==0 && !s.revealed) return '叫腿';
    return titles[m.action];
  }
  function seat(i) {
    const m=s.history.findLast(a=>a.i===i);
    return `<div class="seat seat${i} ${s.turn===i?'turn':''}">${window.SeatPlays?.(s,i,E,false)||''}
      <div class="animal"><i></i></div>
      <div><b>${names[i]} <em>${identity(i)}</em></b>
      <span class="count ${s.hands[i].length<=5?'low':''}">${s.hands[i].length} 张${s.open.includes(i)?' · 明':''}</span>
      <small>${s.turn===i?'思考中…':moveName(m)}</small></div></div>`;
  }
  function tableView() {
    const last=s.history.at(-1);
    const combo=s.top?.combo;
    let center;
    if (s.phase==='bid') center='<strong>等地主定局</strong><p>七张底牌已归地主</p>';
    else if (s.phase==='open') center=`<strong>明牌选择 · ${s.open.length+1} / 5</strong><p>明牌会公开整手牌，每方最多翻倍一次</p>`;
    else if (combo) center=`<strong>${names[s.owner]} · ${combo.type}　<small>${s.passes} 家过</small></strong>${mini(s.top.cards)}`;
    else center=`<strong>${names[s.turn]}领出</strong><p>${last?.clear?'四家都过，重新领牌':'任意合法牌型都能领出'}</p>`;
    return `<section class="felt">
      <div class="meta"><span>${E.tables[s.config.table].name}${s.config.festival?' · 喜牌':''} · ${s.config.limit===1?'短局':s.config.round+' / 5 局 · '+signed(s.config.totals[0])+' 分'}</span>
      <b>${target()}</b><span>${s.config.bonus?'可亮腿':'随牌亮'}${s.config.table==='diamond'?' · 炸 ×'+2**s.boost:''}</span></div>
      <div class="seats">${[4,3,2,1].map(seat).join('')}</div>
      <div class="center">${center}</div>
      <div class="trail">${s.history.slice(-3).map(m=>names[m.i]+' '+moveName(m)).join('　›　')||'地主先行　·　逆时针出牌'}</div>
    </section>`;
  }
  function message() {
    if (notice) return notice;
    if (s.phase==='bid') {
      if (s.turn!==0) return '等地主叫牌';
      if (!s.hands[0].includes(s.mark)) return '星牌在别家，叫他一起打';
      if (s.config.table==='diamond') return '暗独打藏住身份，明独打输赢都翻倍';
      return E.alternative(s.hands[0])===null?'没有可叫的对子，只能独打':'改叫可找一位队友，独打可单出星牌压一切';
    }
    if (s.phase==='open') return s.turn===0?'建议先不明牌，保留手牌秘密':'等各家决定是否明牌';
    if (selected.length) {
      const c=E.shape(selected,E.view(s,0).wild);
      if (!c) return '这 '+selected.length+' 张还不成牌型';
      if (!E.beats(c,s.top?.combo)) return c.type+' · 压不过桌面';
      const expose=!s.revealed && selected.includes(s.target);
      return c.type+' · '+c.n+' 张'+(s.turn===0?' 可出':' 已预选')+(expose?' · 会亮明身份':'');
    }
    if (s.turn!==0) return '等'+names[s.turn]+'出牌，可先选牌';
    if (s.top && !E.options(s.hands[0],s.top.combo,E.view(s,0).wild).length) return '手里没有更大的牌，点「不出」';
    if (s.top) {
      const partner=s.leg===0 && s.owner===s.lord || s.revealed &&
        (s.lord===0 ? s.owner===s.leg : s.leg!==0 && s.owner!==s.lord && s.owner!==s.leg);
      if (partner) return '同伴'+names[s.owner]+'在领牌，可以让过';
      return s.top.combo.power?'只有更强的炸弹或天下第一能压住':'跟 '+s.top.combo.n+' 张'+s.top.combo.type+'，或用炸弹';
    }
    return '你领出 · 点牌选择，或点提示配牌';
  }
  function controls() {
    const mine=s.turn===0;
    if (s.phase!=='play' && !mine) return '<small>请稍候…</small>';
    if (s.phase==='bid') return E.bids(s).map((b,i)=>button(b,titles[b]+(b==='call'?' '+E.label(E.alternative(s.hands[0])):''),i===0?'gold':'')).join('');
    if (s.phase==='open') return button('keep','不明牌','gold')+button('show','明牌 ×2');
    return (E.canReveal(s,0)?button('reveal','亮腿 ×2','jade'):'')+button('reset','清选','',!selected.length)+button('hint','提示','',!mine)+button('pass','不出','',!mine||!s.top)+button('play','出牌','gold',!mine||!E.legal(s,selected));
  }
  function handView() {
    $('msg').textContent=message();
    $('moves').innerHTML=controls();
    $('hand').innerHTML=E.sort(s.hands[0],grouped).map(c=>card(c)).join('');
  }
  function render() {
    clearTimeout(timer);
    active();
    if (s.result) return end();
    app.innerHTML=`<div class="game">${tableView()}
      <section class="rack">${window.SeatPlays?.(s,0,E,true)||''}
      <div class="row"><b>你 · ${identity(0)} <em>${s.hands[0].length} 张${s.open.includes(0)?' · 明':''}</em></b>
      <div>${button('speed',fast?'快放中':'加速')}${button('history','牌谱'+(s.open.some(i=>i>=0)?' · 明牌':''))}${button('sort',grouped?'按点数':'按张数')}</div></div>
      <div class="actions"><div role="status" id="msg"></div><div id="moves"></div></div>
      <div id="hand"></div></section></div>`;
    handView();
    if (s.turn!==0 && !stopped) timer=setTimeout(()=>{
      if (!stopped && s && !s.result && s.turn!==0) move(E.bot(E.view(s,s.turn)));
    },fast?130:s.phase==='play'?540:380);
  }
  function move(action) {
    const revealed=s.revealed;
    const me=s.turn===0;
    if (!E.act(s,action)) {
      $('msg').textContent=action==='pass'?'领出时不能不出，请先选牌':
        selected.length?message():'请先选牌，再按回车出牌';
      return;
    }
    if (me && action!=='reveal') selected=[];
    hint=-1;
    notice='';
    if (!revealed && s.revealed && !s.result) {
      notice=s.solo?'独打揭晓！':names[s.leg]+'亮明身份，与'+names[s.lord]+'同队';
      if (s.turn===0 && !me) notice+=' · 轮到你';
      tone([494,659,988]);
    } else if (action!=='pass') tone(s.history.at(-1).combo?.power?[165,247,330]:[me?660:330]);
    persist();
    render();
    if (s.result) tone(playerWon()?[523,659,784,1046]:[392,330,294]);
  }
  function playerWon() {return s.result.won===(s.leg===0 || s.lord===0);}
  function end() {
    globalThis.ArcadeShowdown?.solo(s,E,names);
    const r=s.result, win=playerWon(), long=s.config.limit===5, last=long && s.config.round===5;
    const order=E.seats.slice().sort((a,b)=>r.totals[b]-r.totals[a]);
    const place=r.totals.filter(v=>v>r.totals[0]).length+1;
    app.innerHTML=`<section class="paper result">
      <small>${E.tables[s.config.table].name} · ${long?'五局轮庄 '+s.config.round+' / 5':'短局结算'}</small>
      <h2>${win?'你方获胜':'惜败'}　${signed(r.delta[0])} 分</h2>
      <p>${r.pardon?'天赦 · 地主无炸直接胜':names[r.winner]+'先出完'} · ${names[s.lord]}做地主，${s.solo?titles[s.bid]:names[s.leg]+'是狗腿'}。${last?'五局总排名第 '+place+' 名':''}</p>
      <table><thead><tr><th>座位</th><th>身份</th><th>余牌</th><th>本局</th><th>累计</th></tr></thead><tbody>
      ${order.map(i=>`<tr class="${i===0?'mine':''}"><td>${names[i]}</td><td>${identity(i)}</td><td>${s.hands[i].length}</td><td>${signed(r.delta[i])}</td><td>${signed(r.totals[i])}</td></tr>`).join('')}
      </tbody></table>
      <p>${s.solo?'地主 4，平民各 1':'地主和狗腿各 3，平民各 2'} · 胜加负减<br>
      明牌 ×${2**r.openSides}　独打 ×${r.soloFactor}　亮腿 ×${s.early?2:1}　炸弹 ×${2**s.boost}　合计 ×${r.factor}</p>
      ${s.config.festival?'<p>另计喜牌（已计入本局）<br>'+E.seats.map(i=>names[i]+r.luckyCount[i]+' 喜 '+signed(r.extra[i])).join('　')+'</p>':''}
      <div class="starts">${button('again',last?'再赛五局':long?'下一局':'再来一局','gold')}${button('history','复盘')}${button('menu','回菜单')}</div></section>`;
  }
  function modal(type,title,body,actions) {
    page=type;
    if (s && !s.result) {stopped=true;clearTimeout(timer);active();}
    panel.innerHTML=`<h2 id="heading">${title}</h2><div class="scroll">${body}</div><footer>${actions}</footer>`;
    if (!panel.open) panel.showModal();
  }
  function pause() {
    if (!s || s.result || stopped) return;
    modal('pause','茶歇中','<p>牌局已暂停。回菜单后可从原来的位置继续。</p>',
      button('go','继续游戏','gold')+button('restart','重开本局')+button('menu','回菜单'));
  }
  function resume() {
    panel.close();
    stopped=false;
    if (s && !s.result) render();
  }
  function closeButton() {return button('go',s&&!s.result?'继续游戏':'返回','gold');}
  function history() {
    const open=E.seats.filter(i=>s.result || s.open.includes(i));
    const moves=s.history.slice().reverse().map(m=>`<li><b>${names[m.i]} · ${moveName(m)}</b> ${m.combo?m.action.map(c=>symbol(c)+E.label(c)).join(' '):''}${m.clear?'　收轮':''}</li>`).join('');
    modal('history','牌谱 · 近手在前',`<p>${s.result?'终局余牌':open.length?'已公开的手牌':'还没有人明牌'}</p>
      ${open.map(i=>`<h3>${names[i]} · ${identity(i)}</h3>${mini(s.hands[i])}`).join('')}
      <h3>本局行动</h3><ol>${moves}</ol>`,closeButton());
  }
  function rules() {
    modal('rules','五人一桌，认准星牌',`
      <h3>第一局怎么打</h3>
      <p>试试「我当暗腿」。你和地主同队，另外三位是平民。选「不明牌」保密。点「提示」可轮换配牌，再点「出牌」。地主快走完时，试着点「不出」让他领牌。任意一家先出完，全队就赢。</p>
      <h3>发牌与身份</h3>
      <p>三副共 162 张，各取 31 张，地主收 7 张底牌后先领。短局随机或按练习身份发，五局赛按座次轮流做地主。每桌只有一张带 ★ 的八是配牌。配牌在别人手上，地主叫腿，持牌者为暗腿。</p>
      <p><b>红心八桌</b>　地主自摸星牌可独打，或从恰有两张的同花同点牌中改叫最高点（排除 8、2、王，同点依 ♦ ♣ ♥ ♠）。桌上三张同名牌都标 ✦，地主之外拿第三张者才是狗腿。无对子可叫就独打。炸弹不翻倍。</p>
      <p><b>方块八桌</b>　地主自摸可明独打，或表面叫腿、实际暗独打。五张起的炸弹和所有王炸各翻倍一次，最多两次。</p>
      <h3>什么时候亮明</h3>
      <p>先由地主起依次选择明牌，明牌会在牌谱中公开全部手牌。明牌露出身份牌，或打出含身份牌的任意牌型，都会揭晓身份。其余情况到结算才公开。配牌在地主手里独打时，可单出「天下第一」压任何牌，合打仍算 8。</p>
      <p>自定家规「主动亮腿翻倍」开启后，暗腿可在轮到自己出牌时，先点「亮腿」公开身份，仍能正常出牌。主动亮腿整局 ×2。随牌亮、明牌露出身份不另算亮腿倍数。</p>
      <h3>跟牌速查</h3>
      <p>逆时针轮流，座位从你到右边栗子，再到小满、青团、阿竹。跟牌要同型同张数，主点更大。可过牌，再轮到仍能跟。连续四家不出，最后出牌的人重新领出。</p>
      <p>3 到 K，再到 A、2、小王、大王。单张、对子、三张、三带一对（比三张）。仅 4 到 K 能连。连对至少三对，三顺至少两组三张。蝴蝶用三顺带等组数的连续对子，两段不重叠，只比三顺。例如 444 555 带 77 88。不出单顺。</p>
      <p>四张起同点为炸弹，压普通牌，先比张数再比点。三小王、三大王、任意四、五、六王分别压过 5、6、8、10、12 张炸弹，低于再多一张的炸弹。三同王只作王炸。</p>
      <h3>家庭积分 · 胜加负减</h3>
      <p>组队各方总分 6，地主和腿各 3，平民各 2。独打基础地主 4 对每家 1，明独打双方 ×2，暗独打仅地主胜时双方 ×2。每个阵营有人明牌 ×2，双方都有 ×4。各项相乘。五局按累计积分排位。</p>
      <p>自定「喜牌与天赦」按拿底后的起手牌计算。地主没有普通炸弹和王炸，叫牌后立即判地主方胜。七张同点起一喜，同点同色五张起一喜，各多一张多一喜，可叠加。三小王一喜，三大王两喜，四至六王只按王数计喜。每喜另从其余四家各得 1 分，独立于胜负和倍数。</p>
      <p>两桌取材自六安流传的不同玩法。平分办法、封顶、同点改叫顺序、蝴蝶限制和练习发牌采用本厅约定。只计娱乐积分。</p>
      <p>键盘用 Tab 和空格选牌。H 提示，P 不出，回车出牌，Esc 暂停，B 随手记。离开页面会暂停，回来手动继续。</p>`,closeButton());
    window.ArcadeSolo?.guide?.('#heading');
  }
  function action(id,el) {
    if (id==='sound') {
      sound=!sound;
      store('sound',sound?'on':'off');
      $('sound').textContent=sound?'音效开':'音效关';
      tone([523,784]);return;
    }
    if (id==='rules') return rules();
    if (id==='go') return resume();
    if (id==='menu') return menu();
    if (id==='confirm') return begin(pending);
    if (id==='cancel') {
      panel.close();
      if (s) {stopped=false;pause();}
      return;
    }
    if (!s) {
      if (id in E.tables) table=id;
      if (id in roleNames) role=id;
      if (id==='bonus') bonus=!bonus;
      if (id==='festival') festival=!festival;
      if (id.startsWith('load')) return begin(slots[Number(id.at(-1))]);
      if (id.startsWith('new')) {
        const limit=Number(id.at(-1));
        const g=E.deal({seed:seed(),table,role:limit===5?'random':role,limit,bonus,festival});
        const old=slots[limit];
        return old && (!old.result || old.config.round<limit)?ask(g):begin(g);
      }
      return menu();
    }
    if (id==='restart') return ask(E.deal({...s.config,seed:seed()}));
    if (id==='history') return history();
    if (id==='pause') return pause();
    if (id==='again') return begin(E.next(s,seed())||E.deal({...s.config,round:1,totals:[0,0,0,0,0],seed:seed()}));
    if (stopped || s.result) return;
    notice='';
    if (id==='speed') {fast=!fast;render();return;}
    if (id==='sort') {grouped=!grouped;el.textContent=grouped?'按点数':'按张数';}
    if (id==='card') {
      const c=Number(el.dataset.id);
      selected=selected.includes(c)?selected.filter(a=>a!==c):selected.concat(c);
      hint=-1;
      tone([selected.includes(c)?784:440]);
      el.setAttribute('aria-pressed',String(selected.includes(c)));
      $('msg').textContent=message();
      $('moves').innerHTML=controls();
      return;
    }
    if (id==='reset') {selected=[];hint=-1;}
    if (s.turn===0) {
      if (id==='hint') {
        const choices=E.choices(E.view(s,0));
        if (!choices.length) {notice='没有能压的牌，点「不出」';}
        else {
          hint=(hint+1)%choices.length;
          selected=choices[hint].cards;
          notice=choices[hint].combo.type+' · 提示 '+(hint+1)+' / '+choices.length+
            (!s.revealed && selected.includes(s.target)?' · 会亮明身份':'　再点换一组');
        }
      } else if (id==='play') return move(selected);
      else if (Object.hasOwn(titles,id)) return move(id);
    }
    handView();
  }
  document.addEventListener('click',e=>{
    const el=e.target.closest('button[data-act]');
    if (el && !el.disabled && (!panel.open || panel.contains(el))) action(el.dataset.act,el);
  });
  panel.addEventListener('cancel',e=>{
    e.preventDefault();
    if (page==='replace') action('cancel');
    else if (page!=='pause') resume();
  });
  window.addEventListener('keydown',e=>{
    if (!s || s.result || stopped || e.isComposing || e.repeat || e.altKey || e.ctrlKey || e.metaKey ||
        document.querySelector('dialog[open]') || e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable]')) return;
    if (e.code==='Escape') return pause();
    if (s.turn!==0 || s.phase!=='play') return;
    if (e.code==='Enter' && e.target.closest?.('button,a')) return;
    const id={KeyH:'hint',KeyP:'pass',Enter:'play'}[e.code];
    if (id) {e.preventDefault();action(id);}
  });
  for (const key of ['blur','arcade-pause','pagehide']) window.addEventListener(key,pause);
  document.addEventListener('visibilitychange',()=>{if (document.hidden) pause();});
  $('sound').textContent=sound?'音效开':'音效关';
  menu();
})();
