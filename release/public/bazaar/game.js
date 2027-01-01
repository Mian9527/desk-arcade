'use strict';
(() => {
  const g=window.Bazaar, $=sel=>document.querySelector(sel);
  const root=$('#root'), sheet=$('#sheet'), flash=$('#flash');
  globalThis.window?.ArcadeSolo?.track?.('strategy',()=>state);
  let state=null, draft, modal='', bots=[0,1], audio, timer, warning='', cursor=0, pendingPause=false;
  const key=long=>long?'bazaar.seasons':'bazaar.quick';
  function read(k) { try {return localStorage.getItem(k);} catch {warning='浏览器限制了本机存档';return null;} }
  function write(k,v) {
    try {if(v===null) localStorage.removeItem(k); else localStorage.setItem(k,v);return true;}
    catch {warning='存档写入失败，本次进度仅在当前页面';return false;}
  }
  let sound=read('bazaar.sound')!=='off';
  function chime(kind='tap') {
    if(!sound) return;
    try {
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended') audio.resume();
      const tune={tap:[657],weave:[392,523,784],finish:[392,493,587,784,988],start:[294,392,440]}[kind];
      tune.forEach((hz,n)=>{
        const t=audio.currentTime+n*.095, osc=audio.createOscillator(), amp=audio.createGain();
        osc.frequency.value=hz; osc.type=n%2?'triangle':'sine';
        amp.gain.setValueAtTime(.0001,t);
        amp.gain.exponentialRampToValueAtTime(.07,t+.008);
        amp.gain.exponentialRampToValueAtTime(.0001,t+(kind==='tap' ? .15 : .52));
        osc.connect(amp);amp.connect(audio.destination);osc.start(t);osc.stop(t+.55);
      });
    } catch {sound=false;showSound();}
  }
  function showSound() {
    $('#sound').textContent='音效 '+(sound?'开':'关');
    $('#sound').setAttribute('aria-pressed',String(sound));
  }
  function load(long) {
    const raw=read(key(long));
    if(!raw) return null;
    try {
      const s=g.decode(raw);
      if(s.long!==long || s.phase==='over') throw Error();
      return g.advance(s);
    } catch {warning='发现损坏的存档，已忽略。可重新开市';return null;}
  }
  function record(long) {
    let arr;
    try {arr=JSON.parse(read(key(long)+'.record'));} catch {}
    return Array.isArray(arr)&&arr.length===3&&arr.every(n=>Number.isSafeInteger(n)&&n>=0&&n<1e7)?arr:[0,0,0];
  }
  function save() {
    if(state.phase==='over') {
      const [high,wins,games]=record(state.long);
      write(key(state.long)+'.record',JSON.stringify([Math.max(high,state.players[0].total),wins+Number(g.winners(state).includes(0)),games+1]));
      write(key(state.long),null);
    } else write(key(state.long),g.encode(state));
  }
  function note(message) {
    clearTimeout(timer); flash.textContent=message;flash.hidden=false;
    timer=setTimeout(()=>flash.hidden=true,2700);
  }
  const svg=id=>`<svg aria-hidden="true"><use href="#${id}"/></svg>`;
  const silk=c=>`<i class="skein c${c}">${svg('skein')}</i>`;
  const stock=a=>a.map((x,i)=>`<span>${silk(i)}${g.colors[i]} <b>${x}</b></span>`).join('');
  const short=a=>a.map((x,i)=>x?g.colors[i]+x:'').filter(Boolean).join(' ');
  const cost=id=>short(g.cost(id));
  const name=i=>g.who(state,i);
  const scoreline=(a,bonus)=>a.map((x,i)=>{
    if(!x) return '';
    if(i===4&&bonus) return bonus.map((n,j)=>n?g.techs[j][0]+' +'+n:'').filter(Boolean).join('　');
    return g.parts[i]+' +'+x;
  }).filter(Boolean).join('　')||'尚未得分';
  const skills=p=>p.tech.map((x,i)=>x?g.techs[i][0]+' '+['','Ⅰ','Ⅱ'][x]:'').filter(Boolean).join(' · ')||'未研习';
  const seal=(n)=>`<i class="seal">${n}</i>`;
  const chosen=on=>`aria-pressed="${on}"`;
  const action=(cmd,text,cls='',label='')=>`<button class="${cls}" data-act="${cmd}" ${label?`aria-label="${label}"`:''}>${text}</button>`;
  const season=s=>s.long?['春市','秋市','岁市'][s.season]:'一季小局';
  const formats=['一季小局','三季锦标赛'];
  function mode(long) {
    const s=load(long), [high,wins,games]=record(long);
    return `<section class="mode">
      ${action('new:'+Number(long),`<b>${formats[+long]}</b><span>${long?'十八轮 · 技艺传承与市令变换':'六轮 · 一幅锦定胜负'}</span><em>›</em>`,long?'jade':'vermilion',formats[+long])}
      ${s?action('continue:'+Number(long),'续玩 · '+(s.version===1?'旧规 · ':'')+(long?season(s)+' · ':'')+(s.phase==='vow'?'立志':'第 '+(s.round+1)+' 轮'),'resume'):''}
      <small>${games?'本机最高 '+high+' 分　登顶 '+wins+' / '+games:'本机暂无战绩'}</small>
    </section>`;
  }
  function menu() {
    const modes=mode(false)+mode(true);
    root.innerHTML=`<article class="home">
      <div class="painting"></div>
      <div class="intro">
       <div class="eyebrow">东 市　◆　丝 帛 之 争</div>
       <h1>锦市行会</h1>
       <p>三家织坊，共争一席。<br>揽丝抢单，织出满城身价最高的锦。</p>
       <div class="modes">${modes}</div>
       <div class="against"><small>同场掌柜</small> ${bots.map((b,i)=>action('opponent:'+i,g.rivals[b][0]+'  ⇄')).join('')}</div>
       <div class="helpers">${action('rules','初来东市 · 读玩法')}<span>单人对两家电脑 · 每手自动存档</span></div>
       ${warning?`<p class="warning">${warning}</p>`:''}
      </div>
    </article>`;
  }
  function board(a,next=-1,edges=[]) {
    return `<div class="board">${Array.from({length:6},(_,i)=>{
      const n=i===a.length?next:a[i]??-1;
      if(n===-1) return `<div class="blank"><span>${'壹贰叁肆伍陆'[i]}</span></div>`;
      return `<div class="cloth c${g.byColor(n)} ${i===a.length?'ghost':''} ${edges.includes(i)?'edge':''}">
        ${svg('motif'+n%3)}<strong>${g.face(n)}</strong>${i===a.length?'<small>试织</small>':edges.includes(i)?'<small>相连</small>':''}
      </div>`;
    }).join('')}</div>`;
  }
  function standings(s,q) {
    const before=g.seat(s,0),after=g.seat(s,0,q.votes);
    const estimate='席位预估 +'+before+(before!==after?' → +'+after:'')+' 分';
    return s.players.map((p,i)=>`<button class="player p${i}" data-act="player:${i}">
      ${seal(name(i)[0])}<span><b>${i?name(i):'我的织坊'}</b><small>${i?g.rivals[s.bots[i-1]][1]:estimate}</small></span>
      <span><strong>${p.total}</strong> 分<small>${p.votes} 票</small></span></button>`).join('');
  }
  function contracts(s,q) {
    return s.orders.map((id,i)=>{
      const [label,goal,bonus,calc]=g.orders[id], owner=s.owners[i], enabled=q?.choices.includes(i);
      const progress=Math.min(goal,calc(q.board));
      const copy=s.version!==1 && q.tech[4] && owner>0;
      let detail=enabled?(q.move[4]===i?'本手接单':'可改接此单'):'试织进度 '+progress+' / '+goal;
      if(owner>=0) detail=name(owner)+' 已接';
      if(copy && progress<goal) detail=name(owner)+' · 官样 '+progress+'/'+goal;
      if(copy && q.matched.includes(i)) detail='仿单 · 官样 +'+2*q.tech[4];
      return `<button data-act="order:${i}" class="contract ${owner>=0?'closed':''}" ${chosen(q?.move[4]===i)} ${enabled?'':'disabled'}>
       <span><b>${label}</b><small>${detail}</small></span>
       <strong>+${bonus}</strong></button>`;
    }).join('');
  }
  function market(s,l) {
    return s.lots.map((pair,i)=>`<button data-act="lot:${i}" ${chosen(l===i)} ${s.taken[i]===-1?'':'disabled'}>
      <span>${pair.map(silk).join('')}</span><small>${s.taken[i]===-1?pair.map(c=>g.colors[c]).join(' + '):name(s.taken[i])}</small></button>`).join('');
  }
  function workshops(s,k,u) {
    let more='';
    const book=g.techBook(s), lv=s.players[0].tech;
    if(k===1) more=`<div class="extras">${g.colors.map((c,i)=>`<button data-act="sub:${i}" ${chosen(i===u)}>${c} ×2</button>`).join('')}</div>`;
    if(k===3) more=`<div class="extras">${book.map(([t,d],i)=>`<button data-act="sub:${i}" title="${d}" ${chosen(i===u)} ${lv[i]===2?'disabled':''}>${t}${['',' Ⅰ',' Ⅱ'][lv[i]]}</button>`).join('')}</div><small>升至 ${lv[u]+1} 级 · ${book[u][1]}（每级）</small>`;
    return `<div class="shops">${g.stations.map(([n,d],i)=>{
      const lock=s.used[i];
      if(lock===-2) d='停工';
      else if(lock!==-1) d=name(lock);
      else if(!g.open(s,i)) d='已满';
      else if(i===4&&g.event(s)===8) d='得 2 分';
      return `<button data-act="shop:${i}" ${chosen(i===k)} ${g.open(s,i)?'':'disabled'}><b>${n}</b><small>${d}</small></button>`;
    }).join('')}</div>${more}`;
  }
  function patterns(q,supply) {
    const id=q.move[3];
    return `<div class="recipes">${Array.from({length:9},(_,i)=>{
      const enough=g.fits(supply,i);
      const missing=short(g.cost(i).map((c,j)=>Math.max(c-supply[j],0)));
      return `<button class="c${g.byColor(i)}" data-act="pattern:${i}" ${chosen(i===id)} ${enough?'':'disabled'}>
       ${svg('motif'+i%3)}<span><b>${g.face(i)}</b><small>${enough?cost(i):'缺 '+missing}</small></span></button>`;
    }).join('')}</div>`;
  }
  function timeline(s) {
    return s.events.map((id,i)=>`<div class="${Math.floor(s.round/2)===i?'now':''}">
      <b>${i*2+1}–${i*2+2}　${g.festivals[id][0]}</b><small>${g.festivals[id][1]}</small></div>`).join('');
  }
  function line(r) {
    const extra=r.k===1?'·'+g.colors[r.u]:r.k===3?'·'+g.techs[r.u][0]:'';
    return `${name(r.player)}　${g.stations[r.k][0]}${extra}　${r.id===-1?'留丝':g.face(r.id)}${r.order===-1?'':' · 接单'}　+${g.sum(r.points)} 分`;
  }
  function table() {
    const s=state, p=s.players[0], [l,k,u,id,o]=draft;
    const supply=g.acquire(s,l,k,u).silk, q=g.project(s,l,k,u,id,o);
    draft=q.move;
    const next=s.log.slice(-2).reverse();
    const order=q.move[4], gain=order===-1?'':' · '+g.orders[s.orders[order]][0];
    const nextTurn=s.round<5?g.turnOrder(s,s.round+1).indexOf(0)+1:0;
    const position=nextTurn===1?'下轮先手':nextTurn?'下轮第 '+nextTurn+' 手':'本季末轮';
    const vow=s.long?g.vowScore({...p,board:q.board,votes:p.votes+q.votes}):0;
    root.innerHTML=`<article class="table">
    <section class="ribbon">
     <div class="turn"><small>${season(s)}　·　第 ${s.round+1} / 6 轮</small><b>${s.step===0?'你先手':'你第 '+(s.step+1)+' 手'}　${position}</b></div>
     ${timeline(s)}
    </section>
    <aside class="ledger">
     <h2>行会榜 <small>季末按票分席 · 6 / 3 / 0</small></h2>
     ${standings(s,q)}
     <h2>悬赏订单 <small>每单另得 ${1+q.tech[4]} 票</small></h2>
     <div class="orders">${contracts(s,q)}</div>
     <small>${q.choices.length>1?'同时达标，点订单切换本手接单':'先达先得 · 每手至多一单'}</small>
     <section class="recent"><h2>市井见闻</h2>
     ${next.length?next.map(r=>`<small>${line(r)}</small>`).join(''):'<small>试织不耗丝，可以随意更换。选定后点「落梭」。</small>'}</section>
    </aside>
    <section class="loom">
     <h2>我的锦卷 ${action('player:0','查账 ›')}</h2>
     <div class="inventory">${stock(p.silk)}</div>
     <div class="frame">${board(p.board,id,q.edges)}</div>
     <p class="tip">左、上同色或同纹 +2，完全相同不计。<br>一行集齐三色或三纹，再得 3 分。</p>
     <div class="abilities">${action('tech','织机 '+g.levels(p)+' / '+2*(s.season+1)+' ›')}<span>${skills(p)}</span></div>
     ${s.long?`<small>${g.vows[p.vow].join(' · ')}　试织 +${vow}</small>`:''}
    </section>
    <section class="work">
     <h2>${seal('壹')}取丝 <small>选一盘，余丝可留</small>${action('hint','掌柜支招')}</h2>
     <div class="lots">${market(s,l)}</div>
     <h2>${seal('贰')}占工位 <small>街摊不限，其余每轮限一家</small></h2>
     ${workshops(s,k,u)}
     <h2>${seal('叁')}挑锦样 <small>按行顺织</small><button data-act="hold" ${chosen(id===-1)}>留丝不织 +1 票</button></h2>
     <div class="inventory"><small>可用</small>${stock(supply)}</div>
     ${patterns(q,supply)}
    </section>
    <section class="commit">
      <div aria-live="polite"><h2>${id===-1?'留丝':g.face(id)}${gain} <strong>+${q.score} 分 · +${q.votes} 票</strong></h2>
      <small>${scoreline(q.points,q.bonus)}</small><small>余丝　${short(q.silk)||'无'}</small></div>
      ${action('play',id===-1?'确认留丝':'落梭','vermilion')}
    </section>
    </article>${warning?`<p class="warning">${warning}</p>`:''}`;
  }

  function award(scores) {
    return `<div class="payout">${scores.map((r,i)=>`<section>
      <h3>${name(i)} · 季得 ${g.sum(r.points)} 分 <span>累计 ${r.total}</span></h3>
      <small>${scoreline(r.points)}</small></section>`).join('')}</div>`;
  }
  function choose() {
    const s=state;
    root.innerHTML=`<article class="paper">
      <div class="eyebrow">三季锦标赛　◆　第 ${s.season+1} 季</div>
      <h1>${season(s)}立志</h1>
      ${s.season?'<h2>上季结算</h2>'+award(s.awards.at(-1)):''}
      <p>每季六轮。总分与织机技艺传至下一季，锦卷、丝料与票数重新起算。</p>
      <div class="ribbon">${timeline(s)}</div>
      <p>本季悬赏　${s.orders.map(i=>g.orders[i][0]).join('　·　')}</p>
      <h2>选一份志向，季末另计分</h2>
      <div class="vows">${g.vows.map(([n,d],i)=>action('vow:'+i,`<b>${n}</b><small>${d}</small>`)).join('')}</div>
      <small>${s.bots.map((b,i)=>name(i+1)+' · '+g.vows[s.players[i+1].vow][0]).join('　　　')}</small>
    </article>`;
  }
  function results() {
    const s=state, win=g.winners(s);
    const title=win.includes(0)?win.length>1?'并列魁首':'锦市夺魁':'来季再会';
    root.innerHTML=`<article class="paper results">
      <div class="eyebrow">${formats[+s.long]}　◆　封榜</div>
      <h1>${title}</h1>
      <p>${win.map(name).join('、')}以 ${s.players[win[0]].total} 分登顶。本机最高 ${record(s.long)[0]} 分。</p>
      <div class="podium">${s.players.map((p,i)=>`<section><h2>${name(i)} <strong>${p.total} 分</strong></h2>${board(p.board)}<small>${p.scores.join(' + ')} 分　·　本季 ${p.votes} 票</small></section>`).join('')}</div>
      <div class="row">${action('again','再开一局','vermilion')}${action('review','逐手复盘')}${action('menu','回主菜单')}</div>
      ${s.awards.map((a,i)=>`<details ${i===s.season?'open':''}><summary>第 ${i+1} 季 · 计分明细</summary>${award(a)}</details>`).reverse().join('')}
      ${warning?`<p class="warning">${warning}</p>`:''}
    </article>`;
  }
  function active() {
    window.ArcadeSolo?.active(!!state&&state.phase!=='over'&&!sheet.open&&!pendingPause&&!document.hidden);
  }
  function render() {
    $('#pause').hidden=!state||state.phase==='over';
    $('#review').hidden=!state?.log.length;
    if(!state) menu();
    else if(state.phase==='over') results();
    else if(state.phase==='vow') choose();
    else table();
    active();
  }
  function prepare() {
    g.advance(state);
    if(state.phase==='play') {
      const l=state.taken.indexOf(-1), k=g.open(state,0)?0:4;
      draft=[l,k,0,-1,-1]; adapt(true);
    }
    render();
  }
  function adapt(force=false) {
    const [l,k,u,old]=draft, a=g.acquire(state,l,k,u);
    if(force||(old!==-1&&!g.fits(a.silk,old))) {
      let high=-1;
      draft[3]=-1;
      for(let i=0;i<9;i++) if(g.fits(a.silk,i)) {
        const v=g.project(state,l,k,u,i,-1,a).score;
        if(v>high) {high=v;draft[3]=i;}
      }
    }
  }
  function launch(long) {
    state=g.create(Math.floor(Math.random()*2**32),long,bots);
    save();prepare();chime('start');window.scrollTo(0,0);
  }
  function show(kind,title,body) {
    modal=kind;
    sheet.innerHTML=`<div class="heading"><h2 id="sheettitle">${title}</h2>${action('close','关闭')}</div>${body}`;
    // Shared chat announces a pause as its input gains focus. Keep typing available.
    if(kind==='pause' && document.activeElement?.id==='arcade-chat') {
      root.inert=true;$('.top').inert=true;
      sheet.className='chatpause';sheet.open=true;
    } else if(!sheet.open) sheet.showModal();
    sheet.scrollTop=0;active();
  }
  function close() {
    if(sheet.open) sheet.close();
    root.inert=false;$('.top').inert=false;sheet.className='';
    modal='';active();
  }
  function pause() {
    if(!state||state.phase==='over'||modal==='pause') return;
    // Keep the shared notes dialog on top until it is dismissed.
    const notes=document.querySelector('dialog[open]:not(#sheet)');
    if(notes) {
      if(!pendingPause) {
        pendingPause=true;active();
        notes.addEventListener('close',()=>{pendingPause=false;pause();},{once:true});
      }
      return;
    }
    show('pause','歇市片刻',`<p>${formats[+state.long]} · 第 ${state.season+1} 季 · 第 ${state.round+1} 轮</p>
      <p>${warning||'已在本机自动保存至最近一次确认。'}</p>
      <div class="row">${action('close','继续对局','vermilion')}${action('menu','回主菜单')}<a href="/">回街机厅</a></div>`);
  }
  const glossary=()=>g.techBook(state).map(([n,d])=>`<p><b>${n}</b>　${d}。</p>`).join('');
  function guide() {
    const classic=state?.version===1;
    show('rules','东市行规',`<div class="guide">
     <h3 data-manual>首手试织</h3>
     <p>和两家电脑比总分。点一盘丝 → 选锦院 → 挑一张可织的牡丹 → 点「落梭」。每手已试排一套，可自由更换。「掌柜支招」会按选中的丝盘重排工位和锦样，确认前都不扣料。</p>
     <p>每季六轮，每轮三家各动一次，三家各先手两次。${classic?'本局沿用旧规。':'若本轮最后行动，下轮又先手，就能连走两手。'}电脑自动行动。点行会榜查看锦卷、得分和行动顺序。</p>
     <h3>织一幅锦</h3>
     <p>起手朱、碧、金各 2 束。每轮取一盘两束，抢一处工位。街摊可共用，其余先到先得。每轮重新开市。</p>
     <p>一格用底色两束，再添纹丝一束（牡丹用朱，云鹤用碧，如意用金）。例如碧·牡丹耗碧 2、朱 1。灰牌显示缺料。留丝不织可多得 1 票，空位顺延，余丝季末清空。</p>
     <h3>怎样拿高分</h3>
     ${board([0,3,6,1,4,7])}
     <p>每格 3 分。由左到右织满上排，再织下排。与左边、上边各有一项相同（色或纹）就各得 2 分，完全相同不计。每排三色齐或三纹齐算巧配，加 3 分，两项都齐也只算一次。上图共 18 + 14 + 6 = 38 分。</p>
     <p>达标自动接一单，得标示分数和 1 票，同时满足多单可点选切换。锦样不消耗。「锦样各异」需五种不同牌，「复样成双」${classic?'需两次重复，可同款':'需两对同款，四张同款也算两对'}。每两轮换一道市令。</p>
     ${classic?'':'<p>「双色各二」需两种底色各有两格，「双纹各二」看纹样。官样按自己首次达标的订单数给分，哪怕已被抢走。先达标再学官样不会补分。</p>'}
     <p>季末按票排席得 6、3、0 分。并列平分所占席位分，向下取整，无票不得分。总分并列共同登顶。三季赛每季再选一个志向，季末考核，累计三季决胜。</p>
     <h3>机坊 · 即刻生效，层层相加</h3>
     <p>每项最多两级，总等级上限随季次为 2、4、6。长局继承等级。以下是每级效果。</p>${glossary()}
     <h3>操作</h3><p>可直接点击或触摸，也可用 Tab 选控件、空格或回车确认。Esc 暂停或关闭弹窗。B 打开随手记。两种模式各自保留一局，回主菜单可换对手。</p>
     ${action('close','知道了','vermilion')}</div>`);
  }
  function review(n) {
    const s=state, all=s.log;
    if(!all.length) return;

    const r=all[n],last=r.round===5&&(n+1)%18===0;
    show('review','逐手复盘 · '+(n+1)+' / '+all.length,`<div class="row">
      <button data-act="seek:0" ${n?'':'disabled'}>首手</button>
      <button data-act="seek:${n-1}" ${n?'':'disabled'}>上一手</button>
      <button data-act="seek:${n+1}" ${n===all.length-1?'disabled':''}>下一手</button>
      <button data-act="seek:${all.length-1}" ${n===all.length-1?'disabled':''}>末手</button></div>
      <p>第 ${r.season+1} 季 · 第 ${r.round+1} 轮 · ${g.festivals[r.event][0]}</p>
      <h3>${line(r)}</h3>${board(r.board)}
      <p>取丝 ${r.lot.map(c=>g.colors[c]).join('、')}　余丝 ${short(r.silk)||'无'}　得 ${r.votes} 票</p>
      <p>${r.order===-1?'未接单':'接单 · '+g.orders[r.order][0]}　落梭后累计 ${r.total} 分</p>
      <p>${scoreline(r.points,r.bonus)}</p>${last?award(s.awards[r.season]):''}`);
  }
  function player(i) {
    const p=state.players[i];
    show('player',name(i)+' · 累计 '+p.total+' 分',`<p>${i?g.rivals[state.bots[i-1]][1]:'本季得分'}　${g.sum(p.points)} 分 · ${p.votes} 票</p>
      ${board(p.board)}<p>${scoreline(p.points)}</p>
      <p>织机　${skills(p)}</p><p>余丝　${short(p.silk)||'无'}</p>
      ${state.long?'<p>志向　'+g.vows[p.vow].join(' · ')+'</p>':''}
      <h3>订单进度</h3>${state.orders.map((id,j)=>{
        const [label,need,,fn]=g.orders[id];
        return `<p>${label}　${state.owners[j]===-1?Math.min(fn(p.board),need)+' / '+need:name(state.owners[j])+' 已接'}</p>`;
      }).join('')}
      <h3>本季行动顺序</h3>
      ${Array.from({length:6},(_,r)=>`<p>${r===state.round?'本轮':'第 '+(r+1)+' 轮'}　${g.turnOrder(state,r).map(name).join(' → ')}</p>`).join('')}`);
  }
  function hint() {
    draft=g.suggest(state,-1,draft[0]);
    const q=g.preview(state,draft), [,k,u,id,o]=draft;
    const lead=k===3?'研习'+g.techs[u][0]:g.stations[k][0];
    let reason=id===-1?'留丝争票':'试织'+g.face(id);
    if(o!==-1) reason='先接「'+g.orders[state.orders[o]][0]+'」';
    else if(q.bonus[4]) reason='官样达标 +'+q.bonus[4];
    else if(q.row) reason=(q.lines===2&&state.version!==1?'三色三纹齐':'凑齐巧配')+'，行奖 +'+(3+q.bonus[1]);
    else if(g.seat(state,0,q.votes)>g.seat(state,0)) reason='当前可提高席位分';
    else if(q.edges.length) reason='接上 '+q.edges.length+' 条邻边';
    note(lead+' · '+reason);
  }
  let nextAllowed=0;
  function interact(cmd,btn) {
    const [a,b]=cmd.split(':'), n=Number(b);
    if(a==='sound') {sound=!sound;write('bazaar.sound',sound?'on':'off');showSound();chime();return;}
    if(!['play','new','start','again'].includes(a)) chime();
    switch(a) {
      case 'rules': guide();return;
      case 'close': close();return;
      case 'pause': pause();return;
      case 'menu': state=null;close();render();window.scrollTo(0,0);return;
      case 'review': review(state.log.length-1);return;
      case 'seek': review(n);sheet.querySelectorAll('[data-act^="seek:"]')[cursor]?.focus();return;
      case 'player': player(n);return;
      case 'tech': show('tech','织机谱',`<p>机坊一次研习一级，即刻生效，同项最多两级，每级效果叠加。总上限每季增加两级。</p>${glossary()}`);return;
      case 'opponent':
        show('bots','选择同场掌柜',g.rivals.map(([t,d],i)=>`<button class="player" data-act="bot:${n*10+i}" ${chosen(i===bots[n])} ${bots[1-n]===i?'disabled':''}>${seal(t[0])}<span>${t}<small>${d}</small></span></button>`).join(''));return;
      case 'bot': bots[Math.floor(n/10)]=n%10;close();menu();return;
      case 'new':
        if(load(!!n)) show('replace','已有未完对局',`<p>重新开市会覆盖「${formats[n]}」的进度。</p><div class="row">${action('continue:'+n,'续玩','vermilion')}${action('start:'+n,'覆盖并新开')}</div>`);
        else launch(!!n);
        return;
      case 'start': close();launch(!!n);return;
      case 'again': launch(state.long);return;
      case 'continue':
        close();state=load(!!n);
        if(!state) {menu();note('未找到有效进度');return;}
        bots=state.bots.slice();prepare();window.scrollTo(0,0);return;
      case 'vow': g.chooseVow(state,n);g.advance(state);save();prepare();window.scrollTo(0,0);return;
      case 'lot': draft[0]=n;adapt();break;
      case 'shop': draft[1]=n;draft[2]=g.options(state,n)[0];adapt();break;
      case 'sub': draft[2]=n;adapt();break;
      case 'pattern': draft[3]=n;break;
      case 'hold': if(draft[3]===-1) adapt(true);else draft[3]=-1;break;
      case 'order': draft[4]=n;break;
      case 'hint': hint();break;
      case 'play': {
        if(performance.now()<nextAllowed) return;
        nextAllowed=performance.now()+450;
        const q=g.play(state,draft);
        g.advance(state);save();prepare();
        chime(state.phase==='play'?'weave':'finish');
        note('本手 +'+q.score+' 分，+'+q.votes+' 票'+(q.row?' · 巧配！':''));
        window.scrollTo(0,0);return;
      }
      default: return;
    }
    table();
    if(btn) root.querySelector(`[data-act="${cmd}"]`)?.focus({preventScroll:true});
  }
  document.addEventListener('click',e=>{
    const btn=e.target.closest?.('button[data-act]');
    if(!btn || btn.disabled || (!root.contains(btn)&&!sheet.contains(btn)&&!btn.closest('.top'))) return;
    if(btn.dataset.act.startsWith('seek:')) cursor=Array.from(btn.parentElement.children).indexOf(btn);
    interact(btn.dataset.act,e.detail===0);
  });
  sheet.addEventListener('cancel',e=>{e.preventDefault();close();});
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.repeat||e.isComposing||e.key!=='Escape'||e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable=true]')) return;
    if(sheet.open) {
      if(sheet.className==='chatpause') close();
      return;
    }
    pause();
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause();});
  showSound();render();
})();
