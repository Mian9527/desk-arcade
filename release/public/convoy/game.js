'use strict';
(() => {
  const E=window.Convoy, A=window.ConvoyArt, {icon}=A;
  const main=document.getElementById('game'), sheet=document.getElementById('sheet');
  const away=document.getElementById('away');
  const modes={short:'单程速递',tour:'六港周游',free:'无尽远航'};
  const finished=s=>['won','late','sunk'].includes(s.phase);
  const port=i=>E.ports[i][0];
  const signed=n=>n>0?'+'+n:String(n);
  const coins=n=>icon('gold')+n;
  const schoolNames=['蒸汽','护盾','连携','货舱'];
  const schoolName=id=>schoolNames[E.school(id)]||'奇遇';
  const btn=(key,label,i=0,cls='',disabled=false,title='')=>
    `<button type="button" data-act="${key}" data-i="${i}" class="${cls}" ${disabled?'disabled':''} ${title?'title="'+title+'"':''}>${label}</button>`;
  globalThis.window?.ArcadeSolo?.track?.('strategy',()=>state);
  let timer, audio, state, log, tab=0, page=0, modal='', active=null, failed=false;
  function notify(text) {
    const el=document.getElementById('toast');
    clearTimeout(timer);
    el.textContent=text;
    el.classList.add('show');
    timer=setTimeout(()=>el.classList.remove('show'),2400);
  }
  function read(k) {
    try {return JSON.parse(localStorage.getItem('convoy.'+k));} catch { return null; }
  }
  function write(k,value) {
    try {localStorage.setItem('convoy.'+k,JSON.stringify(value));}
    catch {failed=true; notify('无法写入本地存档，关闭页面会丢失进度');}
  }
  let sound=read('sound')!==false;
  const atlas={events:{},wins:[0,0,0,0],captured:[0,0,0],flags:E.seasons.map(()=>false),combo:0,burst:0};
  const history=read('atlas');
  for(const id of Object.keys(E.stories)) {
    const rank=history?.events?.[id];
    if(rank===1||rank===2) atlas.events[id]=rank;
  }
  for(const i of [0,1,2,3]) if(Number.isSafeInteger(history?.wins?.[i])) atlas.wins[i]=history.wins[i];
  for(const i of [0,1,2]) if(Number.isSafeInteger(history?.captured?.[i])) atlas.captured[i]=history.captured[i];
  atlas.flags=atlas.flags.map((_,i)=>history?.flags?.[i]===true);
  for(const key of ['combo','burst']) if(Number.isSafeInteger(history?.[key])) atlas[key]=history[key];
  const discovered=()=>Object.keys(atlas.events).length+'/'+Object.keys(E.stories).length;
  function recordArrival() {
    const e=state.receipt.event;
    if(!e) return;
    atlas.events[e.id]=Math.max(atlas.events[e.id]||0,e.resolved?2:1);
    atlas.combo=Math.max(atlas.combo,e.combo);
    atlas.burst=Math.max(atlas.burst,e.burst);
    if(e.captured!=null) atlas.captured[e.captured]++;
    if(state.phase==='won') atlas.wins[state.ship]++;
    if(state.phase==='won' && state.season!=null) atlas.flags[state.season]=true;
    write('atlas',atlas);
  }
  const records=read('records');
  const best={};
  for(const m in modes) best[m]=Number.isSafeInteger(records?.[m])?records[m]:0;
  log=read('save');
  state=E.restore(log);
  let menu=true;
  function tone(kind) {
    if(!sound) return;
    try {
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
      const notes=({depart:[294,440,587],win:[392,494,587,784],hit:[164,110],play:[392,523],buy:[659,784]})[kind]||[440];
      notes.forEach((hz,i)=>{
        const osc=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime+.085*i;
        osc.type=kind==='hit'?'triangle':'sine';
        osc.frequency.value=hz;
        gain.gain.setValueAtTime(.0001,t);
        gain.gain.exponentialRampToValueAtTime(.078,t+.015);
        gain.gain.exponentialRampToValueAtTime(.0001,t+.22);
        osc.connect(gain).connect(audio.destination);
        osc.start(t); osc.stop(t+.23);
      });
    } catch { /* silent play is always available */ }
  }
  function presence() {
    const next=!!(!menu && !modal && !finished(state) && !document.hidden);
    if(next!==active) window.ArcadeSolo?.active(next);
    active=next;
  }
  function nav() {
    return `<nav><a href="/">‹ 回街机厅</a>
      <div class="tools">${btn('rules','航行规则')}${btn('sound',sound?'音效 · 开':'音效 · 关')}
      ${menu?'':btn('pause',finished(state)?'菜单':'Ⅱ 暂停')}</div></nav>`;
  }
  function titleScreen() {
    const saved=state && (!finished(state)||state.phase==='won');
    return `<div class="intro">
      <div class="poster"></div>
      <div class="shell">${nav()}
      <section class="opening">
        <div class="kicker">${icon('wheel')} 雾潮群岛航运社</div>
        <h1>蒸汽商队</h1>
        <p>选一艘船，追一封海上来信。下一港会遇见谁？</p>
        <div class="modes">
        ${saved?btn('resume',`<span>${state.phase==='won'?'上次结算 · 可续航':'继续航行'}<small>${modes[state.mode]} · ${port(state.port)} · 已完成 ${state.legs} 段</small></span><b>›</b>`,0,'gold'):''}
        ${btn('start',`${icon('sail')}<span>单程速递<small>一程送达 · 约 2–4 分钟</small></span><b>›</b>`,0,saved?'':'gold')}
        ${btn('start',`${icon('chart')}<span>六港周游<small>九段内环航 · 通关可续航</small></span><b>›</b>`,1)}
        </div>
        ${btn('atlas',icon('compass')+' 航海图鉴　'+discovered(),0,'atlaslink')}
        <div class="records">${icon('rep')} 最高航分　单程 ${best.short}　周游 ${best.tour}　远航 ${best.free}</div>
      </section></div></div>`;
  }
  function header() {
    const s=state;
    const ship=E.vessel(s), count=Object.keys(s.relics||{}).length;
    const brand=`<span>${ship?ship.name+' ⌄':'蒸汽商队'}<small>${modes[s.mode]} · ${s.mode==='tour'?s.legs+'/9 段':s.legs+' 段已达'}</small></span>`;
    return `<header>
      ${ship?btn('fleet',A.vessel(s.ship)+brand,0,'brand',false,'查看船型、航海日志和珍宝'):'<div class="brand">'+icon('wheel')+brand+'</div>'}
      <div class="stats">
        <span>${icon('gold')}<span>金币</span><b>${s.gold}</b></span>
        <span class="${s.hull<5?'red':''}">${icon('hull')}<span>船体</span><b>${s.hull}/${E.maxHull(s)}</b></span>
        <span>${icon('fuel')}<span>燃料</span><b>${s.fuel}/9</b></span>
        <span>${icon('rep')}<span>声望</span><b>${s.rep}</b></span>
      </div><div class="tools">${count?btn('fleet',icon('chest')+count,0,'loot',false,'船上珍宝'):''}${btn('deck',`牌组 · ${s.deck.length}`)}</div></header>`;
  }
  function seaMap() {
    const s=state;
    return `<div class="map">
      ${A.sea(s).replace('<svg ','<svg preserveAspectRatio="none" ')}
      ${E.ports.map(([name,x,y],i)=>{
        const here=i===s.port, dest=i===s.to, echo=E.incident(s,i)?.kind==='echo';
        const hunter=E.captains[E.route(s,i).hunter];
        return `<button type="button" class="pin ${here?'here':dest?'dest':''}" style="left:${x}%;top:${y}%" data-act="select" data-i="${i}" ${here?'disabled':''}>
          ${echo?'<b class="echo">'+icon('mail')+'回信</b>':''}${hunter?'<b class="wanted">'+icon(hunter.icon)+'悬赏</b>':''}
          ${A.island(i)}<span>${s.visited.includes(i)?'✓ ':''}${name}</span>
          <small>${here?'停泊中':icon('fuel')+E.route(s,i).fuel+' '+E.hazards[s.weather[i]][0]}</small></button>`;
      }).join('')}
      <div class="mapname">雾潮群岛</div>
      <div class="maphint">点港口改航线</div>
    </div>`;
  }
  function cabin() {
    const s=state, hold=s.hold.flatMap((n,i)=>Array(n).fill(i));
    const missing=2-s.hold[s.port], cost=missing*E.quote(s,s.port).buy;
    const reason=hold.length+missing>E.capacity(s)?'请先腾出货位':s.gold<cost?'金币不足':'';
    return `<section class="cabin">
      ${A.porthole()}<div class="bay"><div>货舱 <b>${hold.length}/${E.capacity(s)}</b></div>
      <div class="slots">${Array.from({length:E.capacity(s)},(_,i)=>`<span class="slot ${i<hold.length?'filled':''}" title="${E.goods[hold[i]]||'空位'}">${i<hold.length?icon(hold[i]):'·'}</span>`).join('')}</div></div>
      <div class="contract">${icon(s.port)}<span>${E.insured(s)?'委托就绪':'本港委托'} · ${E.goods[s.port]} ${Math.min(2,s.hold[s.port])}/2
      ${s.v>=2&&missing>0?btn('supply',reason||'补齐 '+missing+' 箱 · '+cost+' 金',0,'stock',!!reason):
        '<small>'+(E.insured(s)?'到港自动售出 2 箱，另得 '+E.route(s).pay+' 金、'+E.route(s).rep+' 声望':'带足 2 箱赚声望，否则只调港')+'</small>'}</span></div>
    </section>`;
  }
  function market() {
    const s=state;
    return `<div class="market"><div class="tr labels"><span>货物</span><span>持有</span><span>买入</span><span>卖出</span><span>到港价</span></div>
      ${E.goods.map((name,i)=>{
        const q=E.quote(s,i),locked=s.mode==='short'&&i===0&&s.hold[i]<=2;
        return `<div class="tr ${i===s.port?'special':q.wanted?'wantedrow':''}">
        <span>${icon(i)}${name}</span><b>${s.hold[i]}</b>
        ${btn('buy','买 '+q.buy,i,'buy',s.gold<q.buy||E.total(s)>=E.capacity(s),'花 '+q.buy+' 金买一箱'+name)}
        ${btn('sell','卖 '+q.sell,i,'sell',!s.hold[i]||locked,locked?'速递货物已预留':'卖一箱'+name+'，收入 '+q.sell+' 金')}
        <span>${q.there}<small class="${q.profit>0?'green':'red'}">${signed(q.profit)}</small></span></div>`;
      }).join('')}
      <p class="caption">${s.v>=2?'<b class="green">'+port(s.to)+'急购'+E.goods[s.routes[s.to].wanted]+'</b> · ':''}到港价锁定，彩色数字为每箱差价。${s.mode==='short'?'结算前自动卖出余货。':'余货到港后可自行卖出。'}</p>
    </div>`;
  }
  function effect(id) {
    const [, ,move,block,extra]=E.cardData(id,menu?null:state);
    return [move?'前进 '+move:'',block?'护盾 +'+block:'',extra].filter(Boolean).join(' · ');
  }
  function listing(id,action,i,disabled) {
    const c=E.cardData(id,state);
    const lead=state.v>=2 && action==='remove';
    return `<div class="listing">${icon(c[5])}<div>${c[0]} · ${c[1]} 汽${state.v>=3?' · '+schoolName(id):''}<small>${effect(id)}</small></div>
    ${lead?btn('lead',i===state.lead?'首发':'设首发',i,i===state.lead?'selected':'',i===state.lead):''}
    ${action?btn(action,action==='remove'?(E.lockedCard(state,i)?'船牌':'拆 10'):'购 20',i,'',disabled):''}</div>`;
  }
  function yard() {
    const s=state;
    return `<div class="yard">
    ${E.upgrades.map(([name,desc],i)=>`<div class="listing">${icon(['copper','shield','fire'][i])}
      <div>${name} · ${s.mods[i]}/2<small>${desc}</small></div>
      ${btn('upgrade',s.mods[i]>=2?'已满':coins(E.upgradeCost(s,i)),i,'',s.mods[i]>=2||s.gold<E.upgradeCost(s,i))}</div>`).join('')}
      <div class="catalog">港口新牌 · 每张 20 金 ${s.v>=2?btn('library','按流派制牌 ›'):''}</div>
      ${s.offer.map((id,i)=>listing(id,'recruit',i,s.gold<20||s.deck.length>=24)).join('')}
    </div>`;
  }
  function fleetBar() {
    const s=state;
    if(s.v===1) return btn('refit',s.deck.length>22?'精简至 22 张可升级旧船':'启用新航线 · 保留旧牌组并加入 2 张船牌',0,'legacy',s.deck.length>22);
    const legacy=s.v===2?btn('changes','旧版航程 · 查看新牌规与远航潮汐 ›',0,'legacy'):'';
    if(!E.canRefit(s)) return legacy;
    return `${legacy}<div class="fleetbar"><b>选船</b>
      ${E.ships.map((ship,i)=>btn('ship',icon(ship.icon)+ship.name,i,i===s.ship?'selected':'',false,E.vessel(s,i).trait)).join('')}
      ${btn('fleet','<span>'+E.ships[s.ship].style+' · 首发「'+E.cards[E.signature(s)][0]+'」<small>'+E.vessel(s).trait+'</small></span> ›',0,'trait')}
      </div>`;
  }
  function seasonBanner(upcoming=false) {
    if(state.v<2) return '';
    const season=E.seasons[upcoming?E.nextSeason(state):state.season];
    if(!season) return '';
    const sea=E.offshore(state,upcoming);
    return `<div class="season">${icon(season.icon)}<b>${upcoming?'下一航季 · ':''}${season.name}${sea?' · 海况 '+sea.level+' 级':''}</b>${season.rule}${sea?.overheat?'<strong>过热生效</strong>':''}</div>`;
  }
  function tideBar() {
    const s=state, f=s.fight, sea=E.offshore(s), flow=E.current(s);
    if(!flow) return '';
    const missed=E.tideMissed(s);
    const held=Math.min(sea.drag,f?.moved||0);
    const note=f?.passed?'破潮成功 · 本回合畅行':missed?'已错过 · 本回合减速 '+sea.drag:
      (held?'暂扣 '+held+' / '+sea.drag+' 海里':'暂扣前 '+sea.drag+' 海里')+'，破潮返还并加 '+sea.cover+' 盾';
    return `<div class="tides ${f?.passed?'clear':missed?'missed':''}">
      <b>${icon(flow.icon)}${f?.passed?'✓ ':''}${flow.name} · ${flow.text}</b>
      <span>${note}</span>
      <div>${btn('tides','潮汐表 · 下轮'+E.current(s,1).name+' ›')}
      ${s.phase==='dock'?btn('locker','备牌舱 '+(s.locker?.length||0)+'/4 ›'):''}
      ${f?btn('reserves',f.rescue?'已支援 · '+E.cards[f.rescue][0]:icon('fuel')+'支援 · 1 油',0,'rescue',!!f.rescue||!s.fuel,'每航段可从四种流派中选一张牌立即打出，仍需蒸汽'):''}</div>
    </div>`;
  }
  function tideTable() {
    const s=state, f=s.fight, sea=E.offshore(s);
    if(!sea) return '';
    const now=E.current(s);
    const phases=s.routes[s.to].currents.map((index,i)=>{
      const c=E.currents[index];
      return `<li class="${c===now?'present':''}">${icon(c.icon)}<b>${i+1} · ${c.name}</b><span>${c.text}</span>${c===now?f?'当前':'首轮':''}</li>`;
    }).join('');
    return `<h3>${port(s.to)} · 海况 ${sea.level} 级</h3>
      <ol class="tidelist">${phases}</ol>
      <h3>${f?.rescue?'支援已用 · '+E.cards[f.rescue][0]:'本航线支援 · 任选一张'}</h3>
      <div class="watch">${E.reserves(s).map(id=>`<span>${icon(E.cards[id][5])}${E.cards[id][0]} · ${E.cards[id][1]} 汽<small>${schoolName(id)} · ${effect(id)}</small></span>`).join('')}</div>
      <p>每段一次，额外花 1 燃料。上面列出原始耗汽，实战中会受过热、接力和零费次数影响。</p>
      <p>每回合换一条，按顺序循环。逆流暂扣本回合前 ${sea.drag} 海里的出牌推进。达成条件时全额返还，另加 ${sea.cover} 护盾。未破潮时暂扣的推进在回合末消失。</p>
      <p>潮汐看实际付汽、牌面流派和减速前的推进。蓝色奇遇不计流派。回合结束的 1 海里永远有效。</p>
      ${sea.overheat?`<p class="heat">过热 · 上回合打过的同名牌，作为本回合第一张会多耗 1 汽。先出其他牌可避开。${f&&!f.played&&f.spent.length?'上回合已用「'+[...new Set(f.spent)].map(id=>E.cardData(id,s)[0]).join('、')+'」。':''}</p>`:''}
      ${s.phase==='dock'?`<p>首发「${E.cards[E.signature(s)][0]}」。可免费换首发，或把暂时用不到的牌存入备牌舱。</p>
        <div class="row">${btn('deck','调整首发')}${btn('locker','打开备牌舱')}</div>`:''}`;
  }
  function reserves() {
    const s=state;
    const options=E.reserves(s).map((id,i)=>{
      const p=E.preview(s,id,true), c=E.cards[id];
      return btn('assist',`${icon(c[5])}<span>${schoolName(id)} · ${c[0]}　${p.cost} 汽${p.heated?'（过热）':p.taxed?'（加费）':''}
        <small>${liveText(p,id)}</small></span><b>${p.reason|| (p.passes?'可破潮 ›':'打出 ›')}</b>`,i,'support'+(p.passes?' selected':''),!!p.reason);
    }).join('');
    return `<p>每段限用一次。花 1 燃料立即打出一张临时牌，照常消耗蒸汽并参与连携。支援油费不触发点火，可随时关闭返回。</p>
      <p class="green">${E.current(s).name} · ${E.current(s).text}　剩 ${s.fight.steam} 汽</p>${options}`;
  }
  function locker() {
    const s=state, stock=s.locker||[], lead=E.signature(s);
    const row=(id,i,stored)=>{
      const c=E.cards[id];
      return `<div class="listing">${icon(c[5])}<div>${c[0]} · ${schoolName(id)} · ${c[1]} 汽
        ${!stored&&s.lead===i?'<b class="green">首发</b>':''}<small>${effect(id)}</small></div>
        ${stored?btn('swap','换首发',i,'',lead===id)+btn('equip','入组',i,'',s.deck.length>=24):
          btn('stow','存入',i,'',stock.length>=4||s.deck.length<=6)}</div>`;
    };
    return `<p>免费存放 4 张牌。备牌不参与抽牌，计入定制同名上限。「换首发」和当前首发「${E.cards[lead][0]}」互换位置，即使只剩 6 张也能换。</p>
      <h3>备牌 ${stock.length}/4　·　首轮${E.current(s).name}，${E.current(s).text}</h3>
      ${stock.map((id,i)=>row(id,i,true)).join('')||'<p>备牌舱空着，点下方的「存入」暂存一张牌。</p>'}
      ${btn('deck','前往牌组 · 设置首发 ›',0,'legacy')}
      <h3>出航牌组 · ${s.deck.length}/24</h3>
      ${s.deck.map((id,i)=>row(id,i,false)).join('')}`;
  }
  function blueprints() {
    const s=state, editing=!menu&&s?.v>=2&&s.phase==='dock';
    const ids=Object.keys(E.cards).filter(id=>E.school(id)===page);
    const price=editing?E.recipe(s,ids[0]).price:0;
    const details=ids.map(id=>{
      const [name,cost]=E.cardData(id,menu?null:s);
      const item=editing?E.recipe(s,id):null;
      const display=editing?` <small>已有 ${item.count} 张</small>`:'';
      return `<div class="listing">${icon(E.cards[id][5])}<div>${name} · ${cost} 汽${display}<small>${effect(id)}</small></div>
        ${editing?btn('craft',item.disabled||'造 '+price,item.index,'',!!item.disabled):''}</div>`;
    }).join('');
    return `<div class="categories">${E.ships.map((v,i)=>btn('school',v.style,i,page===i?'selected':'')).join('')}</div>
      <p>${E.vessel(menu?null:s,page).tip}</p>
      ${editing?`<div class="craftnote">${coins(s.gold)}　${s.made?'本港已定制，下次靠港可再制牌':'定制一张 '+price+' 金，每次靠港限一张'}<small>每次定制后涨 8 金，最高 68 金。同名牌已有两张时不可定制。</small></div>`:''}
      ${details}${editing?btn('deck','回牌组 · 指定首发',0,'legacy'):''}`;
  }
  function dock() {
    const s=state, r=E.route(s), repair=E.repairQuote(s);
    const story=E.incident(s);
    const aid=s.gold<5&&s.fuel===0&&E.total(s)===0;
    return `${fleetBar()}${seasonBanner()}${tideBar()}<div class="goal"><span>${E.target(s)}</span>
      <small>${s.mode==='short'?'已装 2 箱 · 可另购货物冲高分':'已访 '+s.visited.length+'/6 港 · 勾选为已访'}</small></div>
    <div class="dock">
    <div class="left panel">${seaMap()}${cabin()}
      <section class="sail">
      <div><h2>${port(s.port)} → ${port(s.to)}</h2>
      <small>${E.hazards[r.hazard][0]} · ${r.miles} 海里 · 消耗 ${r.fuel} 燃料</small></div>
      ${story?btn('forecast',`${icon(story.kind==='echo'?'mail':'lens')}<span>${story.name}<small>${r.hunter!=null?'悬赏 · '+E.captains[r.hunter].name:atlas.events[story.key]?'看事件与条件':'新见闻 · 预览'} ›</small></span>`,0,'lookout'):''}
      ${btn('depart',E.obstacle(s)||(E.insured(s)?'载货出航 ›':'调港出航 ›'),0,'gold',!!E.obstacle(s))}</section></div>
    <aside class="panel shop">
      <div class="tabs">${btn('tab',port(s.port)+' · 市集',0,tab?'':'selected')}${btn('tab','船坞改造',1,tab?'selected':'')}</div>
      ${tab?yard():market()}
      <div class="supply">
        ${aid?btn('aid','救济燃料 +1 / −2 声望'):btn('fuel',icon('fuel')+'加油 +1　'+coins(5),0,'',s.gold<5||s.fuel>=9)}
        ${btn('repair',icon('hull')+(repair.remaining?'修复 +4 '+coins(repair.cost)+(E.offshore(s)?' · 余'+repair.remaining:''):'本港修复已用完'),0,'',!repair.available,E.offshore(s)?'本港剩余 '+repair.remaining+' 次，每次涨 8 金':'')}
      </div>
    </aside></div>`;
  }
  function bonusText(b) {
    return b.gold+' 金'+(b.rep?'、'+b.rep+' 声望':'')+(b.fuel?'、'+b.fuel+' 燃料':'');
  }
  function prizeText(prize,oil=prize?.fuel) {
    if(!prize) return '';
    const {gold,rep,relic,next}=prize;
    const fuel=prize.fuel?(oil?oil+' 燃料':'燃料已满'):'';
    return [gold&&gold+' 金',rep&&rep+' 声望',fuel,relic&&'「'+E.relics[relic][0]+'」',next&&'后续来信'].filter(Boolean).join(' · ');
  }
  function choiceLabel(o) {
    const {goal,load,variety,space,oil,cost,shield,steam,draw,repair,threat,prize}=o;
    const terms=[load&&'带 '+load+' 箱',variety&&'带 '+variety+' 种货',space&&'空位 ≥'+space,
      oil&&'花 '+oil+' 油',cost&&'花 '+cost+' 金',threat&&'敌方攻击 '+signed(threat)].filter(Boolean);
    const perks=[shield&&'首回合盾 +'+shield,steam&&'首回合汽 +'+steam,draw&&'首回合多抽 '+draw,repair&&'修复 '+repair].filter(Boolean);
    const objective=goal?E.objective({order:o}).text:'';
    const notes=[...terms,...perks].join(' · ');
    return `<strong>${o.name} <em>${o.miles} 海里</em></strong>
      ${notes?'<small>'+notes+'</small>':''}
      ${objective?'<b class="challenge">'+objective+'</b>':''}
      ${prize?'<span class="prize">'+(goal?'达成':'抵港')+'得 '+prizeText(prize)+'</span>':''}
      ${prize?.relic?'<small>'+E.relics[prize.relic][1]+' · 3 航段</small>':''}
      ${!o.choice?'<small>按原计划航行。<br>不额外消耗燃料或金币。</small>':''}
      ${o.reason?'<small class="red">'+o.reason+'</small>':''}`;
  }
  function encounter(story,preview=false) {
    const s=state, hazard=s.weather[s.to], boss=E.captains[E.route(s).hunter];
    const choices=story.choices.map((_,i)=>{
      const o=E.option(s,i);
      const body=choiceLabel(o);
      return preview?`<div class="plan">${body}</div>`:btn('choose',body,i,'plan',!!o.reason);
    }).join('');
    const lead=`<div class="kicker">${story.kind==='echo'?'故人回信':'航路见闻'} · ${port(s.to)}</div>
       <h2>${story.name}</h2><p>${story.text}</p>
       <div class="predictions"><b>${E.hazards[hazard][0]}</b> · 前四回合攻击 ${E.forecast(s).join(' → ')}<small>${s.relics?.keel?'鲸骨舵已抵消破防附加效果':E.hazards[hazard][1]}。选项中的攻击变化持续整段。</small></div>
       ${boss?`<div class="bounty">${icon(boss.icon)} 悬赏「${boss.name}」 · ${boss.hint}<small>预报已含追击 +3。达成后立即解除追击，抵港另得 24 金和 1 声望。</small></div>`:''}`;
    if(preview) return `<article>${lead}${tideTable()}${choices}<p>可在出航前调整货物与补给。挑战失败仍可正常交货。</p></article>`;
    return `<section class="panel encounter">
      <div class="panorama">${A.scene(story.art,hazard,story.kind==='echo')}<div class="story">${lead}</div></div>
      ${seasonBanner()}${tideBar()}<div class="plans">${choices}</div><div class="footnote">选一项继续 · 挑战失败仍可正常交货，已花的资源不返还。</div></section>`;
  }
  function event() {
    const s=state, {hazard,miles}=E.route(s);
    if(E.incident(s)) return encounter(E.incident(s));
    const b=E.detours[hazard];
    const choices=[
      ['沿航标前行','航程不变',miles],
      [b.name,'抵港得 '+bonusText(b),miles+b.extra],
      ['提前升压','花 1 燃料，抄近 4 海里',miles-4]
    ];
    return `<section class="panel event">
      <div class="vista">${A.threat(hazard)}
      <div class="story"><div class="kicker">驶向 ${port(s.to)}</div>
      <h2>${['暴风眼','红翼空盗','尖牙礁群'][hazard]}</h2>
      <p>${E.hazards[hazard][1]}。<br>选择这次穿越的方式。</p></div></div>
      <div class="choices">${choices.map(([name,desc,n],i)=>btn('choose',`${icon(['sail','gold','fire'][i])}<span>${name} · ${n} 海里<small>${desc}</small></span>`,i,i===0?'gold':'',i===2&&!s.fuel)).join('')}</div></section>`;
  }
  function liveText(p,id) {
    const parts=[(p.move||p.travel)&&'前进 '+p.travel,p.block&&'盾 '+signed(p.block),p.drawCount&&'抽 '+p.drawCount,
      p.steam&&'汽 +'+p.steam,p.oil&&'油 '+signed(-p.oil),p.gold&&'金 '+signed(p.gold),p.repair&&(p.repair<0?'船体 −2':'修复 '+p.repair),
      p.bonusCargo!=null&&E.goods[p.bonusCargo]+' +1',id==='ink'&&'敌方攻击 −2',id==='lifeboat'&&'抵港声望 +1',
      p.bank&&'下回合汽 +'+p.bank,p.reserve&&'下回合盾 +'+p.reserve];
    return parts.filter(Boolean).join(' · ');
  }
  function card(id,i,live) {
    const s=state, c=E.cardData(id,s);
    const p=live?E.preview(s,id):null;
    const disabled=live?!!p.reason:s.deck.length>=24;
    const family=E.school(id);
    const tag=live?(p.reason||[p.passes?'破潮':'',p.bonus].filter(Boolean).join(' · ')):(family===s.ship?'本船流派':'');
    const special=live && p.cost!==c[1];
    const detail=live?liveText(p,id)||effect(id):effect(id);
    const flair=live&&!disabled&&(p.bonus||p.refund||p.rang||p.discount);
    const tip=live&&[p.heated?'过热 +1 汽':p.taxed?'零费加收 1 汽':'',
      p.move>p.travel?(E.tideMissed(s)?'减速 ':'暂扣 ')+(p.move-p.travel):'',dynamicTip(id)].filter(Boolean).join(' · ');
    const badge=E.isFind(id)?'限本回合':s.v>=3?schoolName(id):'';
    return btn(live?'play':'reward',`<span class="cost ${special?p.discount?'free':'charged':''}">${live?p.cost:c[1]}</span>
      <span class="drawing">${icon(c[5])}</span>${badge?'<span class="findtag">'+badge+'</span>':''}<strong>${c[0]}</strong>
      <span class="desc">${detail}${tip?'<small>'+tip+'</small>':''}</span>
      <small>${tag} ${live?'〔 '+(i+1)+' 〕':'加入牌组'}</small>`,
      i,'card art-'+c[5]+' school'+family+(flair?' glowing':'')+(E.isFind(id)?' find':'')+(p?.passes?' breaking':''),disabled,effect(id));
  }
  function dynamicTip(id) {
    if(state.v>=3) {
      const f=state.fight;
      const hint={wake:'消耗接力提速',rudder:'消耗接力加盾',tailwind:'消耗接力，满层免费',
        jet:'本轮还可借 '+(6-f.borrowed)+' 盾',relay:'有接力多抽 1 张',barter:'带 3 种货多抽 1 张'};
      if(hint[id]) return hint[id];
    }
    return ({wake:'连出越多越远',jet:'护盾越高越远',vent:'余汽越多越远',piston:'用尽蒸汽加盾',
      boil:'余汽转护盾',plow:'盾 ≥5 时加速',press:'可转化 4 护盾',relay:'连出多抽 1 张',
      rudder:'连出增盾',tailwind:'第 4 张起免费',barter:'货物 ≥3 种返汽',echo:'重复上一张推进，限 8',
      chute:'会打破无伤',ink:'持续至抵港',drift:'需要 1 个空位'})[id];
  }
  function mission(s) {
    const f=s.fight,o=f.order;
    if(!o) return '';
    const task=E.objective(f);
    const failed=task?.timed && !task.met;
    const label=task?(failed?'未达成':task.met&&!task.timed?'已达成':task.text)+
      (o.goal==='clean'?'':` · ${task.value}/${task.limit}`):o.name;
    const reward=prizeText(o.prize);
    const trait=E.vessel(s).trait;
    const chain=s.v>=3?`<b>接力 ${f.link}/3 · 零费 ${Math.min(2,f.freePlays)}/2</b>`:'';
    return `<div class="mission">
      <span class="${failed?'red':'green'}">${icon(task?'rep':'compass')} ${label}${reward?' · '+reward:''}</span>
      <span>${trait} <b>已出 ${f.played} 张</b>${chain}</span>
    </div>`;
  }
  function battle() {
    const s=state, f=s.fight, p=E.projection(s), last=f.last;
    const ready=f.left<=1, n=Math.min(E.inHand(f),f.draw.length+f.bin.length);
    const hasMove=f.hand.some(id=>E.playable(s,id));
    const boss=E.bounty(s);
    const info=ready?'即将靠岸，本回合免受攻击': p.damage?
      '船体 −'+p.damage+(p.loss?' · 金币 −'+p.loss:'')+(p.setback?' · 倒退 '+p.setback:''):'防御成功，无损伤';
    return `<section class="combat">
      <div class="vista panel hazard${f.hazard} ${s.v>=2?'newbattle':''}">
        ${s.v>=2?'<div class="shiptrack" style="--position:'+Math.round(100*(f.miles-f.left)/f.miles)+'%">'+A.vessel(s.ship)+'</div>':''}
        <div id="feedback" aria-live="polite"></div><div class="story"><div class="kicker">第 ${f.turn} 回合 · ${port(s.to)}</div>
        <h2>剩 ${f.left} <small>/ ${f.miles} 海里</small></h2>
        <progress value="${f.miles-f.left}" max="${f.miles}"></progress>
        <p>${last?(last.damage?'上回合船体 −'+last.damage+(last.setback?'，逆风 −'+last.setback+' 海里':'')+(last.loss?'，金币 −'+last.loss:''):'上回合安全通过'):'点击手牌推进或防守'}</p></div>
        <div class="enemy">${A.threat(f.hazard)}
          <div><b>${E.hazards[f.hazard][0]} · 攻击 ${E.danger(s)}</b>
          ${boss?`<small class="${boss.caught?'green':'red'}">${icon(boss.icon)}${boss.name} ${boss.caught?'已击退 · 悬赏到手':'追击 +3'} </small>
            ${boss.caught?'':`<small>${boss.hint}可击退</small>`}`:''}
          <small>${s.relics?.keel?'鲸骨舵 · 免疫破防附加效果':E.hazards[f.hazard][1]}</small>
          <small>下回合攻击 ${E.danger(s,1)}</small></div></div>
      </div>
      ${seasonBanner()}${tideBar()}${mission(s)}
      <div class="helm">
        <div class="meters">${icon('fire')} 蒸汽 <b>${f.steam}</b> ${icon('shield')} 护盾 <b>${f.block}</b></div>
        ${btn('redraw',f.redrawn?'已换牌':'换牌 '+n+' 张 · '+(E.redrawCost(s)?'1 油':'免费'),0,'redraw',!n||s.fuel<E.redrawCost(s)||f.redrawn,'每段限一次，替换常规手牌，保留蓝色奇遇牌')}
        <div class="forecast"><b class="${ready||!p.damage?'green':'red'}">${info}</b>
        <small>回合结束先前进 1 海里，到港可免伤</small></div>
        ${btn('end',ready?'安全进港 ›':'结束回合 ＋1',0,ready||!hasMove?'gold':'')}
      </div>
      <div class="hand">${f.hand.map((id,i)=>card(id,i,true)).join('')||'<p>本回合已出完所有手牌</p>'}</div>
      <p class="caption">${f.hand.some(E.isFind)?'蓝色奇遇牌仅限本回合使用，换牌时保留。':hasMove?'左上角为蒸汽消耗 · 数字键出牌':'暂无可用牌'}　空格结束回合 · 手牌与护盾清空、蒸汽重置　抽牌堆 ${f.draw.length} / 弃牌 ${f.bin.length+f.used.length}</p>
    </section>`;
  }
  function receipt() {
    const s=state, r=s.receipt;
    const ev=r.event;
    let recap='';
    if(ev) {
      const st=E.stories[ev.id], o=st.choices[ev.choice];
      const result=ev.test&&!ev.test.met?'挑战未达成':ev.prize?prizeText(ev.prize,ev.oil):'顺利抵港';
      recap=`<div class="recap">
        <b>${st.name} · ${o.name}</b>　${result}${ev.test?.met?' · 航分 +25':''}
        ${ev.captured!=null?'<small>击退「'+E.captains[ev.captured].name+'」 · 悬赏 +24 金、+1 声望</small>':''}
        ${ev.find?'<small>海上奇遇 · '+E.finds[ev.find][0]+(ev.find==='lifeboat'?' · 声望 +1':'')+'</small>':''}
        ${ev.level?'<small>海况 '+ev.level+' 级 · 破潮 '+ev.tides+'/'+r.turns+' 回合'+(ev.rescue?' · 支援「'+E.cards[ev.rescue][0]+'」':' · 未用支援')+'</small>':''}
        ${ev.prize?.next?'<small>下张海图留意回信「'+E.stories[ev.prize.next].name+'」</small>':''}
        <small>单回合最高 · 连出 ${ev.combo} 张　护盾 ${ev.peak}　推进 ${ev.burst} 海里</small></div>`;
    }
    return `<p>${port(r.from)} → ${port(s.port)} · ${r.turns} 回合</p>
      <p>${r.rep?'货款 +'+r.sale+' 金　酬劳 +'+r.pay+' 金　声望 +'+r.rep:'调港完成 · 本程没有交付委托'}${r.extra?'　余货 +'+r.extra+' 金':''}</p>${r.bonus?'<p>'+r.bonus.name+' · 获得 '+bonusText(r.bonus)+'</p>':''}${recap}`;
  }
  function reward() {
    const s=state;
    return `<section class="panel centered">
      <div class="kicker">靠岸补给</div><h2>抵达${port(s.port)}</h2>
      ${receipt()}${seasonBanner()}<h3>${s.deck.length>=24?'牌组已满，请选择补给':'挑一张新牌，或选择一次补给'}</h3>
      <div class="hand">${s.reward.map((id,i)=>card(id,i,false)).join('')}</div>
      <div class="row">${btn('reward',icon('tools')+'船体 +5',3,'',s.hull===E.maxHull(s))}${btn('reward',icon('fuel')+'燃料 +3',4,'',s.fuel===9)}
      ${s.v>=2?btn('reroll',s.rerolled?'已换一批':'换一批 · 6 金',0,'',s.rerolled||s.gold<6||s.deck.length>=24):''}
      ${btn('reward','跳过',5)}</div>
    </section>`;
  }
  function result() {
    const s=state, win=s.phase==='won';
    return `<section class="panel centered finish">
      ${icon(win?'rep':'wheel')}<div class="kicker">${modes[s.mode]} · 航海日志</div>
      <h2>${win?(s.mode==='short'?'准时交货':'环航成功'):s.phase==='sunk'?'船体破损，救援返航':'九段航期已满'}</h2>
      ${s.phase==='sunk'?'<p>航向'+port(s.to)+'时遭遇'+E.hazards[s.fight.hazard][0]+'，距港 '+s.fight.left+' 海里。</p>':receipt()}
      <p>完成 ${s.legs} 段 · 到过 ${s.visited.length} 港 · 声望 ${s.rep}</p>
      <div class="score">${E.score(s)} <small>航分</small></div>
      <p>本机最佳 ${best[s.mode]} · 保护船体、积累金币与声望可得高分</p>
      ${win&&s.season!=null?'<p class="green">已收录「'+E.seasons[s.season].name+'」航旗</p>':''}
      ${win?seasonBanner(true):''}
      <div class="row">${win?btn('continue','保留商船 · 无尽远航',0,'gold'):''}
      ${btn('restart','全新海图',0,win?'':'gold')}${log.v>=2?btn('retry','同图再试'):''}${btn('home','主菜单')}</div>
      ${btn('atlas',icon('compass')+' 航海图鉴　'+discovered(),0,'atlaslink')}
    </section>`;
  }
  function draw() {
    const phase=state?.phase;
    const content={dock,event,battle,reward,won:result,sunk:result,late:result};
    main.innerHTML=menu?titleScreen():`<div class="shell play">${nav()}${header()}${content[phase]()}</div>`;
    presence();
  }
  function rules() {
    const tuned=menu||state.v>=3;
    return `<article>
      <h3 data-manual>选船决定你的起手牌</h3>
      <p>第一次出发前可以自由换船。每艘船带两张船牌，换船会重置首发。停靠时在「牌组」里点「设首发」，每航段起手必得这张牌。点船名看特性、珍宝与最近的航海日志。可以混搭其他流派。</p>
      <p>靠港奖励有一张本船流派牌，可花 6 金重抽一次。船坞的随机新牌每张 20 金，也可到制牌室指定一张进阶牌。首次定制 28 金，每次涨 8 金，最高 68 金。每次停靠只能定制一张。</p>
      <h3>01　先选目的港，再装货</h3>
      <p>点海图上的岛屿查看燃料、风险与新报价。点市集的买或卖，每次交易一箱。本港特产用金色标出。带本港特产 2 箱出航，靠岸后自动售出这两箱，另得委托酬金与 2 声望。最远航线可得 3 声望。其余货物可留待下一港。</p>
      <p>每个目的港会临时急购一种货物，市集用绿色标出。留意差价，在到港后卖出。货舱里的「补齐」可一键买够委托需要的两箱特产。</p>
      <p>每条航线都有独立事件，点出航旁的望远镜可提前查看。挑战目标在战斗中实时显示，达成并靠岸可得额外奖励和 25 航分。带信封的后续事件只在下一张海图出现。珍宝在之后 3 个航段生效，重复获得会刷新期限。</p>
      <h3>02　手牌就是船员的指令</h3>
      ${tuned?`<p>每回合前两张标价 0 汽的常规牌免费，从第三张起每张加收 1 汽。蓝色奇遇和满接力减免的「乘风追击」不占名额。过热另算，左上角显示实际消耗。</p>
      <p>每出一张牌积累 1 层接力，上限 3 层。「尾流编队」「交错转舵」「乘风追击」按当前层数结算，随后清空接力，自身不叠层。「回流涡轮」按当前护盾值提速，同一回合只借高出已借数的部分，合计限 6 点。</p>`:''}
      <p>第二回合会遇到一张随机的蓝色奇遇牌。它可以触发连携和船上特性，换牌时保留，回合结束后消失。可以不使用。</p>
      <p>标有悬赏的航线多走 4 海里，敌人攻击 +3，海图已计入。按敌人旁的提示完成一次连携、推进或护盾目标，立即解除整段追击。抵港另得 24 金和 1 声望。走遍六港后，返航茶雾港也会遇到追兵。</p>
      <p>每回合抽 4 张，上限 7 张。点击或按数字键出牌，消耗左上角标明的蒸汽。前进缩短航程，护盾抵消攻击。空格或「结束回合」先前进 1 海里，到港即免伤。否则结算攻击，破防还会触发灾害。船体归零则失败。航段越多，敌人越强。第 6 回合起攻击还会逐渐增强。</p>
      <p>每航段可花 1 燃料换牌一次，弃掉剩余常规手牌，按按钮所示张数重抽。回合结束清空手牌与护盾，蒸汽恢复至 3。抽牌堆用尽会重新洗入之前回合的弃牌。每次靠港可选新牌或补给，船坞能买牌和升级，点「牌组」可拆牌。牌组范围 6–24 张。</p>
      <h3>03　选择你的航期</h3>
      <p>单程速递已预留两箱红茶，任选一港送达即胜，所有余货一并卖出。六港周游需在 9 段内到过全部港口，带着至少 12 声望回茶雾港。可空船调港，但不赚声望。油尽时可卖货加油，不足 5 金且空舱时可用救济。每次通关后可保留装备与牌组继续无尽远航，重置本轮声望和足迹，无航段上限。</p>
      <p>无尽远航共有六个航季，每完成一轮环航就更换规则。六季全部经历后才会重复。每季首次通关可在航海图鉴中点亮一面航旗。</p>
      ${tuned?offshoreRules():''}
      <p>每次操作后自动存入本机。Esc 暂停或返回。开始新局会覆盖旧航程。结算后「同图再试」从该局初始海图重新起航，可试不同打法。图鉴与纪录会保留。</p></article>`;
  }
  function offshoreRules() {
    return `<h3>04　远航潮汐</h3>
      <p>进入无尽远航后，每 6 段海况提升一级，最高 6 级。航程和攻击随海况增强，每六季重新排期。每条航线有 2–4 条潮汐条件，逐回合循环。点「潮汐表」查看顺序，选港时可比较首轮条件。每回合暂扣前 2–6 海里，打出标有「破潮」的牌即可取回，额外得 3–4 护盾。手牌显示破潮与减速后的实际收益。</p>
      <p>每段可花 1 燃料呼叫一次支援，从四个流派中立即出一张牌，仍需支付蒸汽。另有独立的换牌机会。海况 2 级起六组支援船队轮值，各目的港的支援组合不同。停靠时能把 4 张常规牌免费存在备牌舱，也可交换首发。</p>
      <p>海况 1–2 级每港可修 3 次，3 级起限 2 次。首次 8 金，再修每次涨 8 金。4 级起，首张牌若与上一回合任一出牌同名，过热多耗 1 汽。先出别的牌即可冷却。</p>`;
  }
  function fleet() {
    const s=state, change=E.canRefit(s);
    const vessels=change?E.ships.map((_,i)=>i):[s.ship];
    const list=vessels.map(i=>{
      const v=E.vessel(s,i), chosen=i===s.ship;
      const body=`<div>${A.vessel(i)}<b>${v.name} · ${v.style}</b>
        <small>${v.trait}</small>
        <small>船牌「${E.cards[v.signature][0]}」 · ${effect(v.signature)}</small>
        <small>搭配「${E.cards[v.support][0]}」 · ${effect(v.support)}</small></div>`;
      return change?btn('ship',body,i,'model '+(chosen?'selected':'')):`<div class="model">${body}<p>${v.tip}</p></div>`;
    }).join('');
    const trinkets=Object.entries(s.relics).map(([k,n])=>{
      const [title,text,pic]=E.relics[k];
      return `<div class="listing">${icon(pic)}<div>${title} · 余 ${n} 段<small>${text}</small></div></div>`;
    }).join('');
    const journal=s.logbook.slice().reverse().map(e=>`<div class="listing">${icon(e.resolved?'rep':'mail')}
      <div>${port(e.to)} · ${E.stories[e.id].name}<small>${E.stories[e.id].choices[e.choice].name} · ${e.test&&!e.test.met?'挑战未达成':prizeText(e.prize,e.oil)||'抵港'}</small></div></div>`).join('');
    return `${change?'<p>首次出航前可随时改选，出航后锁定。首发牌每段起手必得。</p>':''}
      <div class="${change?'models':''}">${list}</div>
      <p>当前首发「${E.cards[E.signature(s)][0]}」 · 停泊后可在牌组中重新指定。</p>
      <h3>船上珍宝</h3>${trinkets||'<p>完成沿途委托，珍宝会在接下来的 3 段旅途中助你一臂之力。</p>'}
      ${journal?'<h3>最近航程</h3>'+journal:''}`;
  }
  function collection() {
    const all=Object.values(E.stories);
    const count=all.filter(e=>atlas.events[e.key]===2).length;
    return `<p>发现 ${discovered()}　完成分支 ${count}　最佳连出 ${atlas.combo} 张　单回合最远 ${atlas.burst} 海里</p>
      ${btn('library',icon('chart')+' 查看四种流派与 '+Object.keys(E.cards).length+' 张常规牌',0,'legacy')}
      <div class="fleetwins">${E.ships.map((v,i)=>`<span>${A.vessel(i)}${v.name}<small>通关 ${atlas.wins[i]} 次</small></span>`).join('')}</div>
      <h3>悬赏记录</h3>
      <div class="fleetwins">${E.captains.map((c,i)=>`<span>${icon(c.icon)} ${c.name}<small>击退 ${atlas.captured[i]} 次</small></span>`).join('')}</div>
      <h3>无尽远航 · 航旗 ${atlas.flags.filter(Boolean).length}/6</h3>
      <div class="stamps">${E.seasons.map((season,i)=>`<div class="stamp rank${atlas.flags[i]?2:0}">${icon(season.icon)} ${season.name}${atlas.flags[i]?' ✓':''}</div>`).join('')}</div>
      <p>靠岸可点亮事件，选一条支线并达成要求可得星标。回信只在完成前篇后出现。</p>
      ${['open','echo'].map(kind=>`<h3>${kind==='open'?'群岛见闻':'故人回信'}</h3><div class="stamps">${all.filter(e=>e.kind===kind).map(e=>{
        const rank=atlas.events[e.key];
        const previous=kind==='echo'?all.find(st=>st.choices.some(c=>c.prize?.next===e.key)):null;
        return `<div class="stamp rank${rank||0}">${icon(rank===2?'rep':rank?'compass':'mail')}<span>${rank?e.name:previous?'待回信':e.name}
          ${previous?'<small>前篇 · '+previous.name+'</small>':''}</span></div>`;
      }).join('')}</div>`).join('')}`;
  }
  function show(kind) {
    const s=state;
    const title={library:!menu&&s?.v>=2&&s.phase==='dock'?'制牌室':'卡牌图册',fleet:E.canRefit(s||{})?'选择商船':'船长室',atlas:'航海图鉴',forecast:'航路情报',rules:'航行规则',deck:'商队牌组',pause:'航行暂停',confirm:'放弃当前航程？',empty:'未装满委托货物',tides:'远航潮汐表',reserves:'呼叫支援',locker:'备牌舱',changes:'启用潮汐与新牌规？'}[kind];
    let body;
    if(kind==='rules') body=(!menu&&s.v===1?'<p class="legacy">当前是旧版航程，按原规则继续。停靠后可启用新航线，或从主菜单开启新版。</p>':'')+rules();
    if(kind==='library') body=blueprints();
    if(kind==='fleet') body=fleet();
    if(kind==='atlas') body=collection();
    if(kind==='forecast') body=encounter(E.incident(s),true);
    if(kind==='tides') body=tideTable();
    if(kind==='locker') body=locker();
    if(kind==='reserves') body=reserves();
    if(kind==='changes') body=`<p>保留海图、货物和所有牌。红隼号点火加盾，飞燕号前三张各不相同时多抽一张。涡轮每轮最多借 6 盾，编队、转舵和追击共享 3 层接力。每回合第三张起的零费常规牌各收 1 汽。海图、货舱与抽牌效果也有调整。</p>
      ${offshoreRules()}<p>当前航程一旦启用就会自动存档，无法切回。也可关闭并按旧规则继续。</p>
      <div class="row">${btn('close','沿用旧规则')}${btn('retune','启用并保存',0,'gold')}</div>`;
    if(kind==='deck') {
      const edit=s.phase==='dock';
      const focus=s.v>=2?`<p>${E.vessel(s).tip}</p>${E.ships.map((v,i)=>v.style+' '+s.deck.filter(id=>E.school(id)===i).length).join('　')}`:'';
      body=`${focus}<p>${s.deck.length}/24 张 · ${edit?'拆除每张 10 金，至少保留 6 张':'停泊后可拆牌'}</p>
        ${s.v>=2&&edit?btn('library','制牌室 · 按流派定制 ›',0,'legacy'):''}
        ${E.offshore(s)&&edit?btn('locker','备牌舱 · '+(s.locker?.length||0)+'/4　免费调配 ›',0,'legacy'):''}
        ${s.v>=2?'<p>首发「'+E.cards[E.signature(s)][0]+'」 · 每段起手必得，停泊可换。</p>':''}
        ${s.deck.map((id,i)=>listing(id,edit?'remove':'',i,s.deck.length<=6||s.gold<10||E.lockedCard(s,i))).join('')}`;
    }
    if(kind==='pause') body=`<p>${failed?'存储不可用，进度仅在本页保留。':'航程已保存在本机。'}</p>
      <div class="stack">${btn('close','继续航行',0,'gold')}${btn('rules','航行规则')}${btn('restart','重新开始')}${btn('home','返回主菜单')}</div>`;
    if(kind==='confirm') body=`<p>新局将覆盖当前存档，本机最高航分会保留。</p>
      <div class="row">${btn('close','取消')}${btn('new','确认新局',nextMode,'gold')}</div>`;
    if(kind==='empty') body=`<p>需要 2 箱${E.goods[s.port]}才能赚取委托酬金和声望。仍要消耗一段航程调港吗？</p>
      <div class="row">${btn('close','返回备货',0,'gold')}${btn('sail','确认调港')}</div>`;
    modal=kind;
    sheet.innerHTML=`<div class="dialogbar"><h2 id="dialog-title">${title}</h2>${btn('close',previousModal?'‹ 返回':'关闭 ×')}</div>${body}`;
    if(!sheet.open) sheet.showModal();
    sheet.scrollTop=0;
    presence();
  }
  let nextMode=0, previousModal='';
  function close() {
    if(sheet.open) sheet.close();
    main.inert=false;
    away.hidden=true;
    modal=''; previousModal='';
  }
  function start(i,seed=Date.now()>>>0,version=3) {
    close();
    log={v:version,mode:i?'tour':'short',seed,moves:[]};
    state=E.create(log.mode,log.seed,version);
    write('save',log);
    menu=false; tab=0;
    draw(); window.scrollTo(0,0);
  }
  function dispatch(key,i=0) {
    if(key==='sound') {sound=!sound; write('sound',sound);}
    if(key!=='play'&&key!=='end'&&key!=='assist') tone(key);
    if(key==='close') {
      if(previousModal) {
        const back=previousModal;
        previousModal='';
        show(back);
      } else {close();presence();}
      return;
    }
    if(modal==='pause'&&(key==='rules'||key==='restart')) previousModal='pause';
    if(modal==='atlas'&&key==='library') previousModal='atlas';
    if(key==='library'||key==='school') {page=key==='library'?(state?.ship??0):i;show('library');return;}
    if(['rules','deck','fleet','atlas','forecast','reserves','tides','locker','changes'].includes(key)) {show(key); return;}
    if(key==='retry'&&state&&finished(state)) {start(Number(log.mode==='tour'),log.seed,log.v);return;}
    if(key==='pause') {
      if(finished(state)) key='home';
      else {show('pause');return;}
    }
    if(key==='start'||key==='restart') {
      nextMode=key==='start'?i:Number(log.mode==='tour');
      if(state&&!finished(state)) {show('confirm');return;}
      start(nextMode); return;
    }
    if(key==='new') {start(i);return;}
    if(key==='home'||key==='resume') {
      close();menu=key==='home';draw();window.scrollTo(0,0);return;
    }
    if(key==='tab'||key==='sound') {
      if(key==='tab') tab=i;
      draw();return;
    }
    if(menu) return;
    if(key==='depart'&&!E.insured(state)) {show('empty');return;}
    if(key==='sail') {close();key='depart';}
    const before=state.phase, hp=state.hull;
    const played=key==='play'?state.fight.hand[i]:key==='assist'?E.reserves(state)[i]:null;
    const preview=played?E.preview(state,played,key==='assist'):null;
    const combo=preview?.passes?'破潮！':preview?.bonus;
    const hunting=played&&E.bounty(state)?.caught===false;
    const distance=state.fight?.left, guard=state.fight?.block;
    if(!E.act(state,key,i)) return;
    log.moves.push([key,i]);
    write('save',log);
    if(key==='ship'&&modal==='fleet'||key==='assist'||key==='retune') close();
    if(before==='battle'&&!state.fight) recordArrival();
    if(finished(state)) {
      best[state.mode]=Math.max(best[state.mode],E.score(state));
      write('records',best);
      tone(state.phase==='won'?'win':'hit');
    } else if(key==='end'||played) tone(state.hull<hp?'hit':combo?'depart':'play');
    if(before!==state.phase) {tab=0; window.scrollTo(0,0);}
    draw();
    if(played) {
      const f=state.fight;
      const msg=[hunting&&E.bounty(state).caught?'击退追兵！':combo||E.cardData(played)[0]];
      if(f.left<distance) msg.push('前进 '+(distance-f.left));
      if(f.block>guard) msg.push('护盾 +'+(f.block-guard));
      if(state.hull>hp) msg.push('船体 +'+(state.hull-hp));
      document.getElementById('feedback').textContent=msg.join(' · ');
    }
    if(key==='remove'||key==='lead') {
      const scroll=sheet.scrollTop;
      show('deck'); sheet.scrollTop=scroll;
    }
    if(['stow','equip','swap'].includes(key)) {
      const scroll=sheet.scrollTop;
      show('locker'); sheet.scrollTop=scroll;
    }
    if(key==='retune') notify('已启用新牌规与远航潮汐');
    if(key==='craft') {
      show('deck');
      sheet.scrollTop=sheet.scrollHeight;
    }
    if(key==='recruit') notify('新牌已加入牌组');
    if(key==='upgrade') notify(E.upgrades[i][0]+'完成');
  }
  document.addEventListener('click',e=>{
    const el=e.target.closest?.('button[data-act]');
    if(!el||el.disabled||!(main.contains(el)||sheet.contains(el)||away.contains(el))) return;
    dispatch(el.dataset.act,Number(el.dataset.i));
  });
  function pause() {
    if(menu||modal||finished(state)) return;
    // A chat input or the global notes dialog can hold focus when this fires.
    // Only inert the game so we never cover those controls or move their cursor.
    modal='away';
    main.inert=true;
    away.hidden=false;
    presence();
  }
  window.addEventListener('blur',pause);
  window.addEventListener('arcade-pause',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause();presence();});
  window.addEventListener('pagehide',()=>{window.ArcadeSolo?.active(false); active=false;});
  window.addEventListener('pageshow',presence);
  sheet.addEventListener('cancel',e=>{e.preventDefault();dispatch('close');});
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.isComposing||e.repeat||menu) return;
    const t=e.composedPath()[0];
    if(modal) {
      if(modal==='away'&&e.key==='Escape'&&(t===document.body||away.contains(t))) dispatch('close');
      return;
    }
    if(t!==document.body&&!main.contains(t)||t.isContentEditable||t.matches?.('input,textarea,select')) return;
    if(e.key==='Escape') {dispatch('pause');return;}
    if(state.phase!=='battle') return;
    if(/^[1-7]$/.test(e.key)) dispatch('play',Number(e.key)-1);
    if(e.code==='Space'&&!t.closest?.('button,a')) {e.preventDefault();dispatch('end');}
  });
  draw();
})();
