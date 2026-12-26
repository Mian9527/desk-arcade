'use strict';
(()=>{
  const E=window.Wsk, $=s=>document.querySelector(s), main=$('main'), panel=$('#panel'), veil=$('#veil');
  const names=['你','阿岚','小满','青禾'], tags=['我','岚','满','禾'], place=['头游','二游','三游','末游'];
  const team=i=>i%2?'对方':'我方';
  const info={
    gf:['王可配炸','下家接风','末游转分','单顺至少五张，连对至少两对。三带任意两张，飞机用两组以上连续三张，每组带两张。带牌不含主点，三张不能单出。王可单出、同级成对，或补同点炸弹（至少一张实牌）。四王最大。','末游手里剩的分给对方，已抓的分给头游。'],
    ss:['连三抢跑','搭档接风','名次转分','三张、连三（两组起）。带王桌的王只能单出或同级成对。去王桌另可连对（两对起）。无单顺、无带牌。','头游与二游同队，从对方转来 100 分。与三游同队转来 50 分。其余不转。末游手分作废。'],
    fz:['去王 26 张','搭档接风','末分作废','可出三张、三带一对、连对与连三（均两组起）。不打单顺，没有大小王。','只比抓分，末游手分作废。可选双抓扣分，头两名同队，另一队另扣 100 分。']
  };
  const btn=(action,t,cls='',disabled=false)=>`<button data-action="${action}" class="${cls}" ${disabled?'disabled':''}>${t}</button>`;
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>s);
  globalThis.ArcadeTable?.watch(()=>({state:s,engine:E,names:names}));
  let s=null,o=E.options(),active=false,modal='',chosen=[],sort=0,hint=-1,reason='',advice=null,auto=false,fast=false,timer,audio;
  const prefix='wsk.v1.', slot=long=>long?'league':'quick';
  function warn(msg){$('#warning').textContent=msg}
  function read(k){try{return localStorage.getItem(prefix+k)}catch{warn('浏览器未开放存储，进度仅本页有效。');return null}}
  function write(k,v){
    try{localStorage.setItem(prefix+k,v)}
    catch{warn('保存失败，请保留本页。重新打开可能回到旧进度。')}
  }
  let sound=read('sound')!=='off';
  $('#sound').textContent=sound?'音效开':'音效关';
  const slots=[false,true].map(long=>{
    const raw=read(slot(long)), data=E.decode(raw);
    if(raw!==null&&(!data||data.o.long!==long)){warn('一个存档已损坏，已跳过。可重新开局。');return null}
    return data;
  });
  function save(){slots[+o.long]=s;write(slot(o.long),E.encode(s))}
  function tone(kind='tap'){
    if(!sound)return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const notes={play:[395,590],pass:[240],take:[525,660,790],boom:[146,294,587,880],win:[523,659,784,1046],lose:[440,392,330],tap:[680]}[kind];
      notes.forEach((freq,i)=>{
        const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+i*.074;
        osc.type='triangle';osc.frequency.value=freq;
        gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.095,t+.009);
        gain.gain.exponentialRampToValueAtTime(.0001,t+(kind==='tap'?.07:.31));
        osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+.33);
      });
    }catch{}
  }
  function live(on){
    active=on;clearTimeout(timer);window.ArcadeSolo?.active(on);
    $('#pause').hidden=!s||!!s.result;
  }
  const wind=()=>o.wind==='mate'?'搭档':'下家';
  const desk=()=>E.tables[o.id].name;
  const mode=()=>o.long?'千分赛':'一局定胜负';
  function config(){
    return `${E.size(o)} 张 / 人 · ${wind()}接风 · 正牌${o.high?'比花色':'同大'}${o.double?' · 双抓扣分':''}`;
  }
  function menu(){
    s=null;o={...o};live(false);auto=false;hide();
    const row=info[o.id], saved=slots[+o.long];
    main.innerHTML=`<section class="menu">
      <article><div class="eyebrow">江上牌会　◆　四人对家</div>
      <h1>五十<span>K</span></h1>
      <p class="intro">三位电脑同桌，你和小满搭档，对阵阿岚和青禾。<br>5 值 5 分，10 和 K 各值 10 分。赢下这一轮，拿走桌上所有分。</p>
      <div class="tabs">${Object.keys(E.tables).map(id=>btn(id,E.tables[id].name,o.id===id?'on':'')).join('')}</div>
      <section class="desc"><b>${[row[0],wind()+'接风',row[2]].join('　·　')}</b>
      <p>${row[4]}</p>
      ${btn('config',config()+'　›','link')}</section>
      <div class="tabs modes">${btn('short',slots[0]&&!slots[0].result?.done?'单局抢分 · 可续':'单局抢分',o.long?'':'on')}${btn('long',slots[1]&&!slots[1].result?.done?'千分赛 · 可续':'千分赛',o.long?'on':'')}</div>
      <div class="start">${btn('start',o.long?'开启千分赛':'开始游戏','gold')}${saved?btn('resume',saved.result?.done?'查看上局':'继续游戏','continue'):''}</div>
      <small>${saved?'已存 '+E.tables[saved.o.id].name+' · 第 '+saved.round+' 局 · '+(saved.result?.done?'已完赛':saved.result?'局间休息':'对局中'):o.long?'每局结算后，累计先达 1000 分获胜。':'两副牌共 200 分，单局与千分赛各有一个自动存档。'}</small>
      </article></section>`;
  }
  function show(id,title,content,foot=''){
    live(false);modal=id;veil.hidden=false;
    main.inert=true;$('header').inert=true;
    panel.innerHTML=`<h2 id="title">${title}</h2>${content}<footer>${foot||btn('close',id==='history'&&s&&!s.result?'返回暂停页':'知道了','gold')}</footer>`;
    panel.scrollTop=0;
    if(!document.querySelector('dialog[open]')&&!$('#arcade-chat')?.matches(':focus-within'))panel.focus({preventScroll:true});
  }
  function hide(){veil.hidden=true;modal='';main.inert=false;$('header').inert=false;panel.innerHTML=''}
  function configure(){
    const toggle=(k,t,on,off)=>btn(k,t+'　'+(o[k]?on:off),'setting');
    show('config',desk()+' · 自定桌规',`<p>地方资料存在多个版本。下列开关用于约定这一桌，开局后固定。</p>
      ${btn('wind','接风人　'+wind(),'setting')}
      ${toggle('high','正五十K','黑桃 ＞ 红桃 ＞ 梅花 ＞ 方块','同大，不互压')}
      ${o.id==='ss'?toggle('bare','牌组','去王 26 张，可连对','带王 27 张，无连对'):''}
      ${o.id==='fz'?toggle('double','双抓','负方扣 100 分','不额外扣分'):''}
      <p>点击切换。选择其他地区会恢复该地预设。</p>`,btn('default','恢复预设')+btn('close','就这样玩','gold'));
  }
  function rules(){
    show('rules','江上牌谱',`<b>${desk()}　·　${mode()}</b><p>${config()}</p>
      <h3>先学一轮</h3><p>固定对家，按你 → 阿岚 → 小满 → 青禾循环。首局先发到${o.id==='gf'?'黑桃':'红桃'} 3 的人领出任意合法牌，以后头游先出。比如有人出一对 5，你能出一对 6，或用炸弹，也能过。有人加牌后，过牌者又能跟。</p>
      <p>其他在场者全过，最后出牌人收走本轮所有分，再领出。5 记 5 分，10、K 各 10 分。收分者已经走完，由${wind()}接风，搭档已走则顺延给下一家。</p>
      <h3>怎样压牌</h3><p>基础牌为单张和对子。普通牌同型同长度才比大小，比较主牌最高点。3 最小，依次到 A、2${E.size(o)===27?'、小王、大王':''}。连牌最高到 A。</p>
      <p>${info[o.id][3]}</p>
      <p>从小到大为普通牌 ＜ 杂色 5、10、K（副）＜ 同花色 5、10、K（正）＜ 四张起同点炸。正牌${o.high?'按 ♠ ＞ ♥ ＞ ♣ ＞ ♦ 比大小':'之间不能互压'}，副牌之间不能互压。同点炸先比张数，再比点数。</p>
      <h3>走完与计分</h3><p>按走完先后排游次。第三人走完立即收桌分，余下一人末游。${info[o.id][4]} ${o.double?'本桌启用双抓。':''} 分高者胜，同分看头游。千分赛每局结算后比累计分，任一方达到 1000 分即完赛。</p>
      <h3>操作与配合</h3><p>点牌选中，再点取消。点「提示」轮看可出组合，手动可换花色或带牌。点「理牌」切换点数、同点成组和分牌优先。搭档领先时可以过，等下轮接应。</p>
      <p>H 提示，P 过牌，回车出牌，Esc 暂停。B 随手记。可以加速或托管，暂停会停下托管。</p>
      <small>据同城游地方玩法介绍整理的家庭积分版。固定对家、第三人收尾、同分裁定等按本桌约定，未采用叫牌、找朋友与彩头。</small>`);
    window.ArcadeSolo?.guide?.('#title');
  }
  function pause(){
    if(!s||s.result||!active)return;
    auto=false;paused();
  }
  function paused(){
    show('pause','暂歇片刻',`<p>${desk()} · ${mode()} · 第 ${s.round} 局</p><p>${config()}</p><p>牌桌已停，点击继续才会恢复。</p>`,
      btn('continue','继续游戏','gold')+btn('restart','重新开局')+btn('menu','返回菜单'));
  }
  function close(){
    if(modal==='pause')return;
    if(modal==='rules'&&s&&!s.result){hide();render();return}
    if(s&&!s.result){paused();return}
    hide();if(!s)menu();
  }
  function launch(game){
    s=game;o=s.o;auto=false;chosen=[];sort=0;hint=-1;reason='';advice=null;
    hide();save();render();
  }
  function fresh(){
    if(s||slots[+o.long]&&!slots[+o.long].result?.done){
      show('confirm','重新开局？',`<p>会替换${mode()}的存档${o.long?'，累计分清零':''}。另一模式的进度会保留。</p>`,btn('close','取消')+btn('yes','确认重开','gold'));
    }else launch(E.start(o));
  }
  const cardName=c=>E.ranks[E.rank(c)]+(E.rank(c)>12?'王':E.suits[E.suit(c)]);
  function card(c,inHand){
    const r=E.rank(c),t=E.suit(c),red=r===14||r<13&&t%2===0,selected=chosen.includes(c),tag=inHand?'button':'span';
    return `<${tag} class="card${red?' red':''}${selected&&inHand?' up':''}${E.point(c)?' score':''}" ${inHand?`data-card="${c}" aria-label="${cardName(c)}" aria-pressed="${selected}"`:''}>
      ${window.SeatCard(E,c)}</${tag}>`;
  }
  function sorted(){
    const h=[...s.hands[0]], count=c=>h.filter(x=>E.rank(x)===E.rank(c)).length;
    if(sort===1)return h.sort((x,y)=>count(y)-count(x)||E.byRank(x,y));
    if(sort===2)return h.sort((x,y)=>Number(!!E.point(y))-Number(!!E.point(x))||(E.point(x)?E.suit(x)-E.suit(y):0)||E.byRank(x,y));
    return h;
  }
  function seat(p){
    const n=s.hands[p].length;
    return `<div class="seat ${p%2?'rival':''} ${s.turn===p?'turn':''}">${window.SeatPlays?.(s,p,E,false)||''}<i>${tags[p]}</i><div><b>${names[p]} · ${p===2?'搭档':team(p)}</b><small>${n?n+' 张':place[s.order.indexOf(p)]}　抓 ${s.bank[p]} 分</small></div></div>`;
  }
  function note(t){
    return `${names[t.w]} 收 ${t.points} 分${t.wind===null?'':' · '+names[t.wind]+'接风'}`;
  }
  function history(){
    show('history','收分记录',`<p>${desk()}　共 ${s.tricks.length} 轮已收分</p>
      ${[...s.tricks].reverse().map((t,i)=>`<div class="line"><small>第 ${s.tricks.length-i} 轮 · ${t.move.name}</small><b>${note(t)}</b></div>`).join('')||'还没有人收分。'}`);
  }
  const myTurn=()=>s&&s.turn===0&&!auto&&!s.result;
  function hand(){
    const h=sorted(),mine=myTurn(),m=E.read(chosen,o),can=E.beats(m,s.target);
    const text=!h.length?place[s.order.indexOf(0)]+' · 等待结算':!mine?auto?'电脑托管中':'可提前选牌':
      chosen.length?(!m?'不成牌型':can?m.name+' · '+E.value(chosen)+' 分':'压不住，请换牌'):
        !s.target?'自由领出':!advice.moves.length?'没有能压过的牌，请过牌':advice.why||'跟 '+s.target.name+' 或出炸弹';
    $('#controls').innerHTML=`<div class="handtop">${window.SeatPlays?.(s,0,E,true)||''}${btn('sort','理牌 · '+['点数','成组','分牌'][sort])}<b aria-live="polite">${reason||text}</b><span>你 · ${h.length} 张 · 抓 ${s.bank[0]} 分</span></div>
      <div class="hand">${h.map(c=>card(c,true)).join('')||'<strong>已走完 · '+place[s.order.indexOf(0)]+'</strong>'}</div>
      <div class="actions">${btn('clear','清空','',!chosen.length)}${btn('hint',hint<0?'提示':'换一组','',!mine||!advice?.moves.length)}
      ${btn('pass','过牌','',!mine||!s.target)}${btn('play','出牌','gold',!mine||!can)}</div>`;
  }
  function table(){
    const t=s.target, last=s.last, prev=s.tricks.at(-1), sums=[s.bank[0]+s.bank[2],s.bank[1]+s.bank[3]];
    const recent=last?.trick?note(prev):!last?'首家领牌':names[last.p]+(last.move?' 出 '+last.move.name:' 过牌')+(s.passes?' · 连过 '+s.passes+' 家':'');
    main.innerHTML=`<section class="board">
      <div class="ledger"><div><b>${desk()} · 第 ${s.round} 局</b><small>${o.long?'千分赛累计 '+s.total.join(' ∶ ')+' 分':'单局　'+wind()+'接风'}</small></div>
        <strong>抓分　我方 ${sums[0]}　<span>对方 ${sums[1]}</span></strong>
        <div>${btn('history','记录')}${btn('fast',fast?'常速':'加速')}${btn('auto',auto?'接管':'托管',auto?'on':'',!s.hands[0].length)}</div>
      </div>
      <div class="felt">
        <div class="seats">${[3,2,1].map(seat).join('')}</div>
        <div class="center">
          <p class="pot">桌分 <b>${s.pot}</b>　${t?names[s.lead]+' · '+t.name:'新一轮'}</p>
          <div class="played ${t?.power?'burst':''}">${t?t.cards.map(c=>card(c,false)).join(''):'<div class="empty">◆　'+names[s.turn]+'领出　◆</div>'}</div>
          <div class="call"><b>${s.turn===0?'轮到你了':names[s.turn]+'行动中'}</b>　${recent}</div>
        </div>
        <div class="ribbon"><span>5 记 5 分　10 / K 记 10 分</span><span>${prev?'上轮 · '+note(prev):'普通牌 ＜ 副 ＜ 正 ＜ 同点炸'}</span></div>
      </div><section id="controls"></section></section>`;
    hand();
  }
  function finish(){
    globalThis.ArcadeShowdown?.solo(s,E,names);
    const r=s.result;
    const pair=(label,v,cls='')=>`<div class="pair ${cls}"><span>${label}</span><b>${v[0]}</b><b>${v[1]}</b></div>`;
    const win=r.done?r.champ:r.win;
    main.innerHTML=`<article class="result">
      <div class="eyebrow">${desk()}　·　第 ${s.round} 局　·　${o.long?'千分赛':'单局'}</div>
      <h2>${win?'对方':'我方'}${o.long&&r.done?'赢得千分赛':'本局胜出'}</h2>
      <div class="ranks">${s.order.map((p,i)=>`<div class="${p%2?'rival':''}"><small>${place[i]}</small><b>${names[p]}</b>抓 ${s.bank[p]} 分</div>`).join('')}</div>
      ${pair('分数明细（分）',['我方','对方'])}${pair('牌面抓分',r.bank)}
      ${r.changes.map(c=>pair(c.label,[0,1].map(i=>c.team===i?(c.n>0?'+':'')+c.n:'—'))).join('')}
      ${pair('本局得分',r.gain,'sum')}${o.long?pair('累计 / 1000',r.total,'sum'):''}
      <p>末游手分 ${r.rest} 分${o.id==='gf'?'归'+team(1-s.order[3]%2)+'，已抓分归头游'+(s.order[0]%2===s.order[3]%2?'（同队）':''):'作废'}。${team(r.win)}赢本局。${r.gain[0]===r.gain[1]?'同分由头游决胜。':''}</p>
      <footer>${btn('menu','返回菜单')}${btn('history','收分记录')}${r.done?btn('again',o.long?'再赛一次':'再来一局','gold'):btn('next','下一局','gold')}</footer>
    </article>`;
  }
  function render(){
    live(!s.result);
    if(s.result){auto=false;finish();return}
    advice=s.turn===0?E.advise(E.view(s)):null;
    table();
    if(document.hidden||document.querySelector('dialog[open]')){pause();return}
    if(!myTurn())timer=setTimeout(()=>{
      if(!active)return;
      const a=advice||E.advise(E.view(s));
      act(a.pick);
    },fast?165:s.last?.trick?940:630);
  }
  function act(cards){
    const p=s.turn;
    if(!E.play(s,cards)){reason='出牌无效，请检查牌型和大小';hand();return}
    if(!p)chosen=[];
    reason='';hint=-1;
    tone(s.result?((s.result.done?s.result.champ:s.result.win)?'lose':'win'):
      s.last.trick?'take':!cards.length?'pass':s.target.power?'boom':'play');
    save();render();
  }
  function command(k){
    if(k==='sound'){
      sound=!sound;write('sound',sound?'on':'off');$('#sound').textContent=sound?'音效开':'音效关';tone();return;
    }
    if(!['play','pass'].includes(k))tone();
    if(k==='rules'){auto=false;rules();return}
    if(k==='pause'){pause();return}
    if(k==='close'){close();return}
    if(k==='menu'&&s&&!s.result){
      show('leave','离开牌桌？','<p>返回菜单将中断本局，未出手的选牌会清除。可从最近一次成功保存的进度继续。</p>',
        btn('close','取消','gold')+btn('leave','确认离开'));
      return;
    }
    if(k==='menu'||k==='leave'&&modal==='leave'){menu();return}
    if(k==='continue'){hide();render();return}
    if(k==='restart'||k==='start'){fresh();return}
    if(k==='yes'||k==='again'){launch(E.start(o));return}
    if(k==='next'){launch(E.next(s));return}
    if(k==='history'){auto=false;history();return}
    if(!s){
      if(k==='resume'&&slots[+o.long]){launch(slots[+o.long]);return}
      if(k==='config'){configure();return}
      if(['wind','high','bare','double','default'].includes(k)){
        if(k==='default')o=E.options(o.id,o.long);
        else if(k==='wind')o.wind=o.wind==='mate'?'next':'mate';
        else o[k]=!o[k];
        configure();return;
      }
      if(Object.hasOwn(E.tables,k))o=E.options(k,o.long);
      // A finished or saved game's settings must not be mutated by menu edits.
      if(k==='short'||k==='long')o={...o,long:k==='long'};
      menu();return;
    }
    if(!active)return;
    if(k==='fast'){fast=!fast;table();return}
    if(k==='auto'){auto=!auto;chosen=[];reason='';hint=-1;render();return}
    if(k==='clear'){chosen=[];reason='';hint=-1;hand();return}
    if(k==='sort'){sort=(sort+1)%3;hand();return}
    if(!myTurn())return;
    if(k==='pass'&&!s.target){reason='领出时不能过牌';hand();return}
    if(k==='play'&&!chosen.length){reason='请先选牌';hand();return}
    if(k==='pass'&&s.target)act([]);
    if(k==='play'&&chosen.length)act(chosen);
    if(k==='hint'&&advice.moves.length){
      hint=(hint+1)%advice.moves.length;
      const m=advice.moves[hint];chosen=[...m.cards];
      reason=m.name+' '+(hint+1)+'/'+advice.moves.length+(advice.why?' · 建议过牌':'');
      hand();
    }
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b||b.disabled||modal&&!panel.contains(b))return;
    if(b.dataset.card!==undefined&&active){
      const c=Number(b.dataset.card);
      chosen=chosen.includes(c)?chosen.filter(x=>x!==c):[...chosen,c];hint=-1;reason='';
      tone();hand();
      if(e.detail===0)document.querySelector('[data-card="'+c+'"]')?.focus({preventScroll:true});
    }else if(b.dataset.action)command(b.dataset.action);
  });
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.repeat||e.ctrlKey||e.metaKey||e.altKey||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog,[role=dialog]')||document.querySelector('dialog[open]')||modal||!active)return;
    if(e.code==='Enter'&&e.target.closest?.('button,a'))return;
    const action={KeyH:'hint',KeyP:'pass',Enter:'play',Escape:'pause'}[e.code];
    if(action){e.preventDefault();command(action)}
  });
  window.addEventListener('blur',pause);
  window.addEventListener('arcade-pause',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  menu();
})();
