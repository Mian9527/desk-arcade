'use strict';
(()=>{
  const E=window.Shangyou;
  const $=id=>document.getElementById(id);
  const app=$('app'), veil=$('veil'), sheet=$('sheet');
  const names=['你','阿棠','小满','江伯','海棠','一帆'];
  const title=(i,n)=>i===0?'上游':i===n-1?'下游':'一二三四五六'[i]+'游';
  const team=i=>i%2?'潮队':'舟队';
  const key='shangyou.table.v1';
  const intro={
    classic:'4 人各自为战　·　每人 13 或 14 张<br>五张起顺，两对起连，四同炸弹。上游独得 1 分，下游下局进贡。',
    lane:'3 人弄堂自定桌　·　每人 18 张<br>三张起顺，同花顺压杂顺，三对起连，双王封顶。前两名得 2、1 分，下游下局进贡。',
    hai:'6 人隔座组队　·　每人 27 张<br>三副牌，双怪百搭，只出 1、2、3 或 5 张。上游队抓尾得 1、3、6 分，最多三人进贡。'
  };
  const btn=(id,text,cls='',disabled=false)=>`<button data-do="${id}" class="${cls}" ${disabled?'disabled':''}>${text}</button>`;
  function notice(msg){$('notice').hidden=false;$('notice').textContent=msg}
  function get(k){
    try{return localStorage.getItem(k)}catch{notice('无法读取本地存档，本页仍可游玩');return null}
  }
  function set(k,v){
    try{localStorage.setItem(k,v)}catch{notice('无法写入本地存档，当前进度仅本页有效')}
  }
  const raw=get(key);
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>s);
  globalThis.ArcadeTable?.watch(()=>({state:s,engine:E,names,info:i=>{
    const place=s.places.indexOf(i);
    if(place>=0) return title(place,s.hands.length);
    return i!==0&&s.mode==='hai'?team(i):'';
  }}));
  let s=E.restore(raw), mode=s?.mode||'classic', revolt=s?.revolt||false;
  if(raw!==null && !s) notice('存档已损坏，已忽略，可重新开桌');
  let sound=get('shangyou.sound')!=='off', fast=false, sort=0, screen='menu', panel='', timer, ac;
  let selection=[], choices=[], cursor=0, pending=null;
  const live=()=>screen==='play' && !panel;
  const mine=()=>live() && s.turn===0;
  const active=()=>window.ArcadeSolo?.active(live()&&!document.hidden);
  function audioLabel(){$('audio').textContent=sound?'音效开':'音效关'}
  function tone(kind){
    if(!sound) return;
    try{
      ac??=new AudioContext();
      if(ac.state==='suspended') ac.resume();
      const notes={start:[330,495,660],take:[540],give:[440,550,880],win:[392,494,587,784],end:[440,392,330],pass:[206],play:[352,528],flip:[220,330,440,880]};
      (notes[kind]||notes.take).forEach((hz,i)=>{
        const at=ac.currentTime+i*.073,o=ac.createOscillator(),g=ac.createGain();
        o.type='triangle';o.frequency.value=hz;
        g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.067,at+.01);
        g.gain.exponentialRampToValueAtTime(.0001,at+.19);
        o.connect(g).connect(ac.destination);o.start(at);o.stop(at+.2);
      });
    }catch{}
  }
  function close(){
    panel='';veil.hidden=true;app.inert=false;document.querySelector('header').inert=false;
    $('pause').hidden=screen!=='play';
    active();
  }
  function popup(kind,heading,body){
    clearTimeout(timer);panel=kind;active();
    veil.hidden=false;app.inert=true;document.querySelector('header').inert=true;
    sheet.innerHTML=`<div class="sheethead"><h2 id="heading">${heading}</h2>${btn('back','返回')}</div>${body}`;
    sheet.focus();sheet.scrollTop=0;
  }
  function menu(){
    clearTimeout(timer);screen='menu';close();
    app.innerHTML=`<section class="home">
      <div class="poster"><div><small>江 上 牌 社　／　壹</small><h1>争上游</h1><p>抢头游，留一手好牌给下一阵潮。</p></div></div>
      <div class="setup">
        <small>选 一 桌　·　单 人 对 电 脑</small>
        <div class="modes">${Object.keys(E.tables).map(m=>btn(m,E.tables[m].name+'<span>'+E.tables[m].n+' 人</span>',mode===m?'chosen':'')).join('')}</div>
        <p class="brief">${intro[mode]}</p>
        ${mode==='hai'?'<p class="fixed">庄方抓尾升级 · 无革命</p>':btn('revolt','自定桌规　四同革命　'+(revolt?'开　●':'关　○'),'switch')}
        <div class="row">${btn('quick','快速一局','primary')}${btn('long','长线 · '+E.tables[mode].rounds+' 局','cream')}</div>
        ${s?btn('resume',`${s.stage==='end'?'查看结算':'继续牌局'} · ${E.tables[s.mode].name}　${s.round}/${E.limit(s)}`,'wide'):''}
        <div class="row slim">${btn('rules','新手教学与桌规')}<small>自动保存一桌</small></div>
      </div></section>`;
  }
  function rules(){
    const m=screen==='menu'?mode:s.mode;
    const local=m!=='hai';
    popup('rules',E.tables[m].name,`<div class="copy">
      <p class="gold">${intro[m]}</p>
      <h3 data-manual>先试一手</h3>
      <p>点牌选中，再点撤回。试按「提示」挑一组，再按可换一种。点「出牌」或按回车确认。跟不上或想留牌可以「不要」，同一圈再轮到你仍可跟。</p>
      <p>${local?'首局拿 ♠3 的先出，第一手要带上它。比如 ♠3、♥3 一起出，下一家可以出一对 4，不能拿一张 A 跟。':'首局随机坐庄。你和小满、海棠同属舟队。伙伴已占先时可以让牌，敌队只剩一张就尽量别领单张。'}</p>
      <h3>抢到领牌权</h3>
      <p>按座号轮转，跳过已走完的人。其余在场者都过，最后出牌者自由领牌。若已走完，顺延至下一位。打到只剩一家有牌，按出完先后定名次。后续局由上游领出任意一手。</p>
      ${local?`<h3>同型同长才比大小</h3>
      <p>3 最小，依次到 A、2、小王、大王。花色不分高低。单、对、三张都不带牌。顺子、连对、连三只能从 3 连到 A，连三最少两组，如 444555。炸弹是四张同点，能盖普通牌，炸弹之间比点。</p>
      <p>${m==='lane'?'弄堂桌是自定组合。345 可出，3344 不够，334455 可以。同长度同花顺能盖任何杂顺，同花顺之间比最高点。双王一起出可压炸弹。':'例如 34567、3344。顺子不分花色，双王只能分开打。'}</p>
      <h3>进贡与可选革命</h3>
      <p>下局下游自动进贡最大一张，上游任选一张还贡。四同革命为自定选项，本桌${(screen==='menu'?revolt:s.revolt)?'开启':'关闭'}。开启后每打出炸弹立即翻转 3 至 2 的强弱，再炸恢复。王、牌型等级和组连范围不变。新局恢复正序。</p>`:`
      <h3>大小怪都是百搭</h3>
      <p>单张从大到小为大王、小王、将牌、A 至 2（跳过将牌）。对和三张要同点。多张时王可补缺，全王组合按小王点。自动取最强牌型，如 3334 加王作四带一。</p>
      <p>五张从小到大为杂顺、同花、三带对、四带一、同花顺、五同。顺子 A2345 最小，10JQKA 最大，将牌按原点，王尽量补低。比如 3456 加王取 23456。同花逐张比，王补在最低位。带牌只比主体。五同也不能压单张。</p>
      <h3>争头游，还要抓尾</h3>
      <p>从末名往前数，连续几名敌队就抓几人，抓 0、1、2、3 人，头游队分别得 0、1、3、6 分，另一队 0 分。双方都从 2 起级。庄方拿头游且抓到人升一级。下局头游坐庄，按新庄方等级定将牌。</p>
      <p>被抓者各进贡最大一张给头游队最先走完的同等人数，按名次依次顺座找最近未收贡者。收贡人各自任选一张还给原主。本桌打完全部名次。</p>`}
      <h3>结算与操作</h3><p>快速一局可在局末续成长线。长线满 ${E.tables[m].rounds} 局比总分，同分并列。积分只作家庭娱乐。按 H 提示，P 不要，Esc 暂停，B 随手记。切走页面自动暂停，手动继续。每一步都在本机保存，新开桌将替换原存档。</p>
      </div>${btn('back','知道了','primary wide')}`);
  }
  function pause(){
    if(!live()) return;
    popup('pause','牌局已暂停',`<p>第 ${s.round} 局 · ${E.tables[s.mode].name}</p>
      ${btn('back','继续游戏','primary wide')}${btn('restart','重新开桌','wide')}${btn('menu','保存并回菜单','wide')}`);
  }
  function begin(m,long,flip){
    s=E.create(m,long,flip);sort=0;tone('start');enter();
  }
  function ask(m,long,flip){
    pending=()=>begin(m,long,flip);
    if(!s || s.stage==='end' && s.round===E.limit(s)) return pending();
    popup('confirm','重新开桌？','<p>将替换已保存的整桌进度和分数。</p>'+btn('yes','确认重开','primary wide')+btn('back','保留原局','wide'));
  }
  function card(c,small=false){
    const r=E.rank(c), joker=r>14;
    const cls='card '+((joker?r===16:E.suit(c)%2)?'red ':'')+(joker?'joker ':'')+
      (r===s.level && s.mode==='hai'?'trump ':'')+(selection.includes(c)?'picked':'');
    const content=window.SeatCard(E,c);
    return small?`<span class="${cls}">${content}</span>`:
      `<button data-card="${c}" aria-label="${E.label(c)}" aria-pressed="${selection.includes(c)}" class="${cls}">${content}</button>`;
  }
  function sorted(){
    const h=s.hands[0].slice(), count=r=>h.filter(c=>E.rank(c)===r).length;
    const power=c=>{const w=E.weight(c,s.level);return s.reverse&&w<=15?17-w:w};
    return h.sort((a,b)=>(sort===1?count(E.rank(b))-count(E.rank(a)):sort===2?E.suit(a)-E.suit(b):0)||
      power(a)-power(b)||a-b);
  }
  function row(cards,small=false){
    return `<div class="cards ${small?'mini':''}" style="--n:${cards.length}">${cards.map(c=>card(c,small)).join('')}</div>`;
  }
  const narrow=window.matchMedia?.('(max-width: 480px)');
  function hand(){
    const h=sorted(), lines=Math.ceil(h.length/(narrow?.matches?10:15));
    const size=Math.ceil(h.length/lines);
    $('hand').innerHTML=E.range(lines).map(i=>row(h.slice(i*size,(i+1)*size))).join('');
  }
  narrow?.addEventListener('change',()=>{if(screen==='play'){hand();feedback()}});
  function seat(i){
    const n=s.hands.length,p=s.places.indexOf(i);
    const info=s.log.findLast(ev=>ev.seat===i);
    const last=p>=0?title(p,n):s.turn===i?'行动中':info?(info.play?.type||'不要'):'待出牌';
    return `<div class="seat ${s.turn===i?'current':''} ${p>=0?'gone':''}">${!globalThis.ArcadeTable&&window.SeatPlays?.(s,i,E,false)||''}
      <div><b>${i+1} ${names[i]}</b> <small>${n===6?team(i):s.totals[i]+'分'}</small></div>
      <div><strong>${s.hands[i].length}</strong> 张 <span>${last}</span></div></div>`;
  }
  function tradeText(t){
    return names[t.from]+' 贡 '+E.label(t.gift)+' 给 '+names[t.to]+(t.back===undefined?' · 待还贡':'　还 '+E.label(t.back));
  }
  function eventText(e){
    return names[e.seat]+' '+(e.play?e.play.type+' '+e.play.cards.map(E.label).join(' '):'不要')+
      (e.place?' · 第'+e.place+'名':'')+(e.reverse===undefined?'':e.reverse?' · 革命':' · 恢复')+(e.clear?' · 收牌':'');
  }
  function log(){
    popup('log','本局牌谱','<div class="copy">'+s.trade.map(t=>'<p>'+tradeText(t)+'</p>').join('')+
      (s.log.length?s.log.slice().reverse().map(e=>'<p>'+eventText(e)+'</p>').join(''):'<p>等待第一手</p>')+'</div>');
  }

  function board(){
    const n=s.hands.length, hai=n===6;
    const info=hai?'将 '+E.face(s.level)+' · '+names[s.lead]+'庄 · 舟 '+s.totals[0]+' 潮 '+s.totals[1]:
      s.reverse?'革命中 · 3 最大，王除外':s.revolt?'正序 · 四同革命':'正序 · 3 至大王';
    const shared=!!globalThis.ArcadeTable;
    const trade=s.trade.find(t=>t.back===undefined);
    const lead=trade?'等待还贡':s.first?'首手带 ♠3':'自由领出';
    const top=s.top, h=s.hands[0];
    app.innerHTML=`<section class="game ${h.length>15?'double':''}">
      <div class="meta"><span>${E.tables[s.mode].name}　${s.round} / ${E.limit(s)} 局</span><b>${info}</b>
        <div>${btn('log','牌谱')}${btn('speed',fast?'极速':'常速')}</div></div>
      <div class="seats">${E.range(n-1).map(i=>seat(i+1)).join('')}</div>
      <section class="pool">
        <small>${top?names[s.owner]+' 领先 <span>'+top.type+' '+top.cards.length+' 张</span>':lead}</small>
        ${top?(shared?'':row(top.cards,true)):`<div class="seal">${trade?'贡':s.first?'♠':'潮'}</div>`}
        <div class="trail">${trade?tradeText(trade):!s.log.length&&s.trade.length?s.trade.map(tradeText).join('　'):''}</div>
      </section>
      <div class="status">${!shared&&window.SeatPlays?.(s,0,E,true)||''}<span>① 你　${hai?'舟队':s.totals[0]+'分'} · ${h.length}张</span>
        <b id="tip" role="status"></b>${btn('sort',['理牌 · 点数','理牌 · 张数','理牌 · 花色'][sort])}</div>
      <div id="hand"></div>
      <div id="actions" class="row">
        ${h.length?btn('reset','撤选')+btn('hint','提示')+btn('pass','不要','cream')+btn('play',trade?'还贡':'出牌','primary'):
        '<strong>你已拿到'+title(s.places.indexOf(0),n)+'</strong>'}
        ${s.turn!==0?btn('skip',h.length?'跳到我':'看结算',h.length?'':'primary'):''}
      </div></section>`;
    hand();feedback();
  }
  function feedback(){
    if(!s.hands[0].length){$('tip').textContent='等待其余玩家定名次';return}
    const yourTurn=s.turn===0;
    const bad=yourTurn?E.check(s,selection):'';
    const picked=E.read(selection,s.mode,s.level);
    const message=!yourTurn?names[s.turn]+(s.stage==='give'?' 正在还贡':' 正在出牌'):
      s.stage==='give'?selection.length===1?'已选 '+E.label(selection[0]):'选一张还贡':
      selection.length?bad||picked.type+' · 可以出牌':!choices.length?'没有能压的牌，请点不要':
      s.first?'轮到你 · 首手带 ♠3':s.top?'轮到你 · 跟牌或不要':'轮到你 · 自由领牌';
    $('tip').textContent=message;
    for(const [k,blocked] of Object.entries({play:!selection.length||bad,pass:!s.top,hint:!choices.length,reset:!selection.length})){
      app.querySelector('[data-do="'+k+'"]').disabled=!yourTurn||!!blocked;
    }
    for(const b of $('hand').querySelectorAll('button')){
      const on=selection.includes(Number(b.dataset.card));
      b.disabled=!yourTurn;b.classList.toggle('picked',on);b.setAttribute('aria-pressed',on);
    }
  }
  function results(){
    globalThis.ArcadeShowdown?.solo(s,E,names);
    const n=s.hands.length,hai=n===6,r=s.results.at(-1),done=s.round===E.limit(s);
    const best=Math.max(...s.totals);
    const leaders=E.range(hai?2:n).filter(i=>s.totals[i]===best);
    const heading=done?(leaders.length>1?'并列第一 · '+leaders.map(i=>hai?team(i):names[i]).join('、'):
      leaders[0]===0?hai?'舟队胜出':'你赢了':(hai?team(leaders[0]):names[leaders[0]])+'胜出'):
      names[r.places[0]]+' 拿下上游';
    app.innerHTML=`<section class="result">
      <small>${E.tables[s.mode].name}　·　第 ${s.round} / ${E.limit(s)} 局${done?'　终场':''}</small>
      <h2>${heading}</h2>
      <table><thead><tr><th>名次</th><th>牌手</th><th>本局</th><th>累计</th></tr></thead>
      <tbody>${r.places.map((i,p)=>`<tr class="${i===0?'gold':''}"><td>${title(p,n)}</td><td>${names[i]} ${hai?team(i):''}</td><td>+${r.points[i]}</td><td>${s.totals[i]}</td></tr>`).join('')}</tbody></table>
      <p>${hai?team(r.places[0])+'抓尾 '+r.exchanges.length+' 人 · '+(r.promote?'庄方升级':'未升级')+' · 同队共享分数':
      s.mode==='lane'?'上游 +2，二游 +1，下游 +0':'上游 +1，其他人 +0'}</p>
      ${!done||!s.long?'<p>续局 · '+(r.exchanges.map(([a,b])=>names[a]+'向'+names[b]+'进贡').join('，')||'无人进贡')+'，'+names[r.places[0]]+'先出</p>':''}
      ${s.round>1?`<details><summary>逐局积分</summary><table><thead><tr><th>局</th>${E.range(hai?2:n).map(i=>'<th>'+(hai?team(i):names[i])+'</th>').join('')}</tr></thead><tbody>${s.results.map((x,j)=>'<tr><td>'+(j+1)+'</td>'+x.points.slice(0,hai?2:n).map(p=>'<td>+'+p+'</td>').join('')+'</tr>').join('')}</tbody></table></details>`:''}
      <div class="row">${btn('menu','回菜单')}${btn('log','牌谱')}${btn('restart','再来一桌','cream')}
        ${!done?btn('next','下一局','primary'):!s.long?btn('extend','续成长线','primary'):''}</div>
      </section>`;
  }
  function save(){set(key,E.save(s))}
  function schedule(){
    clearTimeout(timer);
    if(live() && s.turn!==0) timer=setTimeout(()=>move(E.bot(E.view(s))),fast?155:650);
  }
  function enter(){
    clearTimeout(timer);screen=s.stage==='end'?'end':'play';close();save();
    selection=[];choices=[];cursor=0;
    if(screen==='end') results();
    else {
      if(s.turn===0) choices=E.suggestions(E.view(s));
      board();schedule();
      if(document.hidden) pause();
    }
  }
  function move(cards,skip=false){
    const giving=s.stage==='give',rev=s.reverse;
    if(!E.act(s,cards)) return;
    if(skip) while(s.stage!=='end' && s.turn!==0) E.act(s,E.bot(E.view(s)));
    tone(s.stage==='end'?(s.results.at(-1).points[0]?'win':'end'):giving?'give':
      s.reverse!==rev?'flip':cards.length?'play':'pass');
    enter();
  }
  function command(id){
    if(id==='back'){
      close();schedule();return;
    }
    if(id==='sound'){sound=!sound;set('shangyou.sound',sound?'on':'off');audioLabel();tone('take');return}
    if(id==='rules') return rules();
    if(id==='menu'){mode=s.mode;revolt=s.revolt;menu();return}
    if(id==='pause') return pause();
    if(id==='yes') return pending();
    if(id==='restart') return ask(s.mode,s.long,s.revolt);
    if(id==='log') return log();
    if(screen==='menu'){
      if(Object.hasOwn(E.tables,id)){mode=id;menu()}
      if(id==='revolt'){revolt=!revolt;menu()}
      if(id==='quick'||id==='long') ask(mode,id==='long',revolt);
      if(id==='resume'){tone('take');enter()}
      return;
    }
    if(id==='next'||id==='extend'){
      if(id==='extend') s.long=true;
      if(E.next(s)){tone('start');enter()}
      return;
    }
    if(!live()) return;
    if(id==='speed'){fast=!fast;app.querySelector('[data-do="speed"]').textContent=fast?'极速':'常速';schedule()}
    if(id==='sort'){sort=(sort+1)%3;board();return}
    if(id==='skip' && s.turn!==0){clearTimeout(timer);move(E.bot(E.view(s)),true);return}
    if(!mine()) return;
    if(id==='pass' && s.top) return move([]);
    if(id==='play' && selection.length && !E.check(s,selection)) return move(selection);
    if(id==='hint' && choices.length){
      selection=choices[cursor++%choices.length].cards.slice();tone('take');
    }
    if(id==='reset') selection=[];
    feedback();
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('button');
    if(!b || b.disabled || ![app,veil,document.querySelector('header')].some(el=>el.contains(b))) return;
    if(b.dataset.do){
      if(e.detail && b.dataset.do==='hint') b.blur();
      return command(b.dataset.do);
    }
    if(b.dataset.card!==undefined && mine()){
      const c=Number(b.dataset.card);
      if(selection.includes(c)) selection=selection.filter(x=>x!==c);
      else selection=s.stage==='give'?[c]:selection.concat(c);
      tone('take');feedback();
      if(e.detail) b.blur();
    }
  });
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.repeat||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||panel||
       !live()||e.target.closest?.('#arcade-chat,dialog,input,textarea,select,[contenteditable]')) return;
    if(e.key==='Enter' && e.target.closest?.('button,a')) return;
    const id={Escape:'pause',KeyH:'hint',KeyP:'pass',Enter:'play'}[e.code];
    if(id){e.preventDefault();command(id)}
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()});
  audioLabel();menu();
})();
