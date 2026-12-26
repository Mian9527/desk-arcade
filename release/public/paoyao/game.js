'use strict';
(()=>{
  const E=window.Paoyao,$=id=>document.getElementById(id),app=$('app'),sheet=$('sheet');
  const names=['你','阿岩','小桦','冬青'],teams=['我方','对方'],suits=['♠','♥','♣','♦','✦'];
  const button=(doit,label,cls='',off=false)=>`<button data-do="${doit}" class="${cls}" ${off?'disabled':''}>${label}</button>`;
  const storage='paoyao.v1.';
  function read(k){
    try{return localStorage.getItem(storage+k)}
    catch{$('notice').textContent='存档不可读';return null}
  }
  function write(k,v){
    try{localStorage.setItem(storage+k,v)}
    catch{$('notice').textContent='未能保存'}
  }
  const slots={};
  for(const goal of [1,6]){
    const raw=read(goal),s=E.restore(raw);
    if(s?.goal===goal)slots[goal]=s;
    else if(raw)$('notice').textContent='存档已损坏';
  }
  let key=read('table')==='forest'?'forest':'river',sound=read('sound')!=='off',fast=read('speed')==='fast';
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>s);
  globalThis.ArcadeTable?.watch(()=>({state:s,engine:E,names,
    scores:i=>s.score[i%2],scoreUnit:'分',
    info:i=>['头游','二游','三游'][s.order.indexOf(i)]||(i===2?'搭档':'')
  }));
  let audio,timer,s=null,screen='menu',overlay='',selected=[],sort=0,choice=-1,why='',suggestion=null,practice=false;
  const active=()=>screen==='table'&&!overlay;
  const over=state=>Math.max(...state.tally)>=state.goal;
  function sync(){
    clearTimeout(timer);
    $('pause').hidden=screen!=='table';
    $('pause').disabled=!!overlay;
    $('sound').textContent='音效'+(sound?'开':'关');
    window.ArcadeSolo?.active(active());
    if(active()&&s.turn!==0){
      const wait=fast?260:s.hands[0].length?790:510;
      timer=setTimeout(()=>{
        if(!active()||s.turn===0)return;
        const a=E.advise(E.view(s));
        act(a.pass?[]:a.moves[0].cards);
      },wait);
    }
  }
  function note(seq){
    if(!sound)return;
    try{
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      seq.forEach((hz,i)=>{
        const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.085;
        o.type='triangle';o.frequency.value=hz;
        g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.09,t+.008);
        g.gain.exponentialRampToValueAtTime(.001,t+.21);
        o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.23);
      });
    }catch{sound=false;$('sound').textContent='音效关'}
  }
  function card(c,click=false,example=false){
    const r=E.rank(c),z=E.suit(c),red=z===1||z===3||r===14,tag=click?'button':'span';
    const on=(example?trial:selected).includes(c),p=E.points([c]);
    const label=E.ranks[r]+(r>=13?'王':'');
    return `<${tag} class="card ${red?'red':''} ${on&&click?'chosen':''}" ${click?`data-do="${example?'try':'card'}-${c}" ${!example&&s.turn!==0?'disabled':''} aria-pressed="${on}" aria-label="${suits[z]}${label}${p?' '+p+'分':''}"`:''}>
      ${window.SeatCard(E,c)}${p?`<small>+${p}</small>`:''}</${tag}>`;
  }
  const moveName=m=>m?m.name+(m.kind==='run'?' · '+m.length+' 连':''):'过';
  const labelCards=m=>m?m.cards.slice().sort((a,b)=>E.rank(a)-E.rank(b)).map(c=>E.ranks[E.rank(c)]).join(' '):'';
  function menu(){
    s=null;screen='menu';resetPanel();sync();
    const saved=[6,1].filter(g=>slots[g]&&!over(slots[g]));
    app.innerHTML=`<section class="poster"><div class="picture"></div>
      <div class="intro">
        <div class="eyebrow">✦　黑龙江 · 东北牌局　✦</div>
        <h1>刨幺</h1>
        <p class="tagline">双副四人　对家搭档　抢头游</p>
        <div class="switch">${Object.entries(E.tables).map(([k,t])=>button('table-'+k,t.name,k===key?'current':'')).join('')}</div>
        <p class="brief">${E.tables[key].summary}</p>
        <div class="starts">${button('new-1','来一局','primary')}${button('new-6','六星长赛','warm')}</div>
        <p class="caption">单人对战三位电脑 · 长赛先得 6 星胜</p>
        ${saved.map(g=>{
          const q=slots[g];
          return button('load-'+g,'继续'+(g===1?'短局':'长赛')+'　'+E.tables[q.key].name+'　'+(g===1?'第 '+q.round+' 轮':q.tally.join(' ∶ ')+' ★')+'　›','resume');
        }).join('')}
        ${button('rules','新手练习 · 牌型速查　↗','link')}
      </div></section>`;
  }
  function resetPanel(){
    overlay='';sheet.hidden=true;sheet.innerHTML='';app.inert=false;
  }
  function panel(kind,title,content,back='close',backLabel='返回'){
    overlay=kind;sheet.hidden=false;app.inert=true;
    sheet.innerHTML=`<section class="page" role="region" aria-label="${title}"><div class="heading"><h2>${title}</h2>${button(back,backLabel)}</div>${content}</section>`;
    sheet.querySelector('.page').scrollTop=0;
    sync();
  }
  function pause(){
    if(!active())return;
    panel('pause','炉边歇一会',`
      <p>${E.tables[s.key].name}　·　第 ${s.history.length+1} 局　·　第 ${s.round} 轮</p>
      <p>本局抓分　我方 ${s.score[0]} 分　对方 ${s.score[1]} 分</p>
      <div class="stacks">${button('close','继续对局','primary')}${button('rules','查看玩法')}${button('restart','重开'+(s.goal===6?'长赛':'本局'))}${button('leave','回到菜单')}</div>`,'close','继续');
  }
  function confirmNew(goal){
    if(slots[goal]&&!over(slots[goal])){
      panel('confirm','重新发牌？',`<p>将替换${goal===6?'六星长赛的全部局数与星数':'短局的进度'}。另一个模式的存档会保留。</p>${button('begin-'+goal,'确定重开','primary')}`,s?'backpause':'close','取消');
    }else begin(E.start(key,goal));
  }
  function begin(state){
    s=state;key=s.key;sort=0;screen=s.result?'result':'table';resetPanel();
    note([392,523,659]);refresh(true);
  }
  function act(cs){
    if(!E.play(s,cs))return;
    if(s.result){screen='result';note(s.result.winner===0?[440,554,659,880]:[392,330,247])}
    else if(s.log.at(-1).take)note([392,587]);
    else note(s.top?.power&&cs.length?[165,330,659]:cs.length?[440]:[220]);
    refresh(false);
  }
  function refresh(deal){
    selected=[];choice=-1;why='';suggestion=null;
    slots[s.goal]=s;write(s.goal,E.save(s));
    if(s.result)result();
    else {
      if(s.turn===0)suggestion=E.advise(E.view(s));
      table(deal);
    }
    sync();
  }
  function teamBox(i){
    const target=s.result?(s.result.winner===i?'本局胜方':'本局负方'):s.locked?(s.locked.winner===i?'胜局已定':'追到 25 分'):s.order[0]%2===i?'扛旗 90 分':'满 140 分';
    return `<div class="team t${i}"><div>${teams[i]}<small>${target}</small></div>${s.result?`<b>${s.score[i]}</b>`:''}</div>`;
  }
  function seat(p){
    const i=s.order.indexOf(p),last=s.log.findLast(e=>e.p===p&&e.round===s.round);
    const info=i>=0?['头游','二游','三游'][i]:s.turn===p?'出牌中':last?moveName(last.a):p===2?'搭档':'对手';
    return `<div class="seat seat${p} ${s.turn===p?'turn':''}">${window.SeatPlays?.(s,p,E,false)||''}
      <span class="portrait">${['','山','桦','冬'][p]}</span>
      <div><b>${names[p]}${p===2?' · 友':''}</b><small>${info}</small></div>
      <strong>${s.hands[p].length}<small>张</small></strong></div>`;
  }
  function recent(){
    const e=s.log.at(-1);
    if(!e)return (s.history.length?'接续上局':'标记 ♥3 在手')+' · '+names[s.opener]+'先出';
    if(e.take)return names[e.take.p]+' 收 '+e.take.points+' 分'+(e.take.lead!==e.take.p?' · '+names[e.take.lead]+'接风':' · 再领一轮');
    return names[e.p]+(e.a?' 出了'+moveName(e.a):' 过牌')+(s.order.includes(e.p)&&e.a?' · 已出完':'');
  }
  function table(deal){
    const m=s.top;
    app.innerHTML=`<section class="board">
      <div class="score">${teamBox(0)}<div class="mode"><b>${E.tables[s.key].name}</b>
      <small>${s.goal===1?'单局':'累计 '+s.tally.join(' ∶ ')+' 星 / 6'} · 第 ${s.round} 轮</small></div>${teamBox(1)}</div>
      <section class="felt">${seat(2)}${seat(1)}${seat(3)}
        <div class="center">
          <div class="pot">桌分 <b>${s.pot}</b>　${m?names[s.owner]+' · '+moveName(m):names[s.turn]+'领出'}</div>
          ${m?`<div class="pile ${m.power?'blast':''} ${m.cards.length>8?'many':''}">${m.cards.slice().sort((a,b)=>E.rank(a)-E.rank(b)).map(c=>card(c)).join('')}</div>`:'<div class="empty">✦</div>'}
          <div class="recent" aria-live="polite">${recent()}</div>
        </div>
      </section>
      <div class="tools">${window.SeatPlays?.(s,0,E,true)||''}<b>${s.locked?'追雪 · '+teams[s.locked.winner]+'已胜':s.hands[0].length?'手牌 '+s.hands[0].length+' 张':s.order[0]===0?'你是头游':'你已出完'}</b>
        ${button('log','牌谱')}${button('speed',fast?'快速':'常速')}${button('sort',['理牌 · 小到大','理牌 · 大到小','理牌 · 成组'][sort])}</div>
      <div id="hand" class="${deal?'dealing':''}"></div>
      <div id="feedback" role="status"></div>
      <div class="actions">${button('clear','撤选','',true)}${button('hint','提示','',s.turn!==0||!suggestion?.moves.length)}${button('pass','过牌','',s.turn!==0||!s.top)}${button('play','出牌','primary',true)}</div>
    </section>`;
    drawHand();
  }
  function ordered(){
    const h=s.hands[0].slice(), count=E.ranks.map((_,i)=>h.filter(c=>E.rank(c)===i).length);
    function priority(r){
      if(sort!==2)return 0;
      if((r===1||r===11)&&count[1]>=2&&count[11])return -10;
      if(r>=13&&count[13]+count[14]>=2)return -9;
      return -count[r];
    }
    return h.sort((a,b)=>priority(E.rank(a))-priority(E.rank(b))||(sort===1?-1:1)*(E.strength(E.rank(a),s.key)-E.strength(E.rank(b),s.key))||a-b);
  }
  function drawHand(){
    const h=ordered(),hand=$('hand');
    hand.innerHTML=h.length?h.map(c=>card(c,true)).join(''):'<p>你的牌已出完，看看搭档怎么打。可点速度按钮加快对局。</p>';
    feedback();
  }
  function feedback(){
    const m=E.classify(selected,s.key),ok=E.beats(m,s.top),your=s.turn===0;
    app.querySelector('[data-do="play"]').disabled=!your||!ok;
    app.querySelector('[data-do="clear"]').disabled=!selected.length;
    let msg=your?(s.top?'请压过'+moveName(s.top)+'，或过牌':'你领出 · 点牌选择，或试试提示'):'等'+names[s.turn]+'出牌';
    if(your&&!selected.length&&!suggestion.moves.length)msg='没有能压过的牌，请过牌';
    else if(selected.length)msg=!m?'这 '+selected.length+' 张没组成牌型':!ok?moveName(m)+' · 压不过桌面':moveName(m)+' · '+selected.length+' 张'+(why?'　'+why:'');
    if(!selected.length&&why)msg=why;
    $('feedback').textContent=msg;
    $('feedback').className=selected.length&&!ok?'warn':your?'gold':'';
  }
  function hint(){
    if(!suggestion?.moves.length)return;
    const {moves,pass}=suggestion;
    choice=(choice+1)%(moves.length+Number(pass));
    selected=pass&&!choice?[]:moves[choice-Number(pass)].cards.slice();
    why=!choice?(pass?'建议过牌 · ':'')+suggestion.why:'方案 '+(choice+1-Number(pass))+' / '+moves.length;
    drawHand();
  }
  function history(){
    panel('history','本局牌谱',`<p>从最近一手往前看 · 只记录已出明牌</p>
      ${s.log.slice().reverse().map(e=>`${e.take?`<div class="receipt">${names[e.take.p]} 收 ${e.take.points} 分 · ${names[e.take.lead]}领出</div>`:''}
      <div class="record"><small>轮 ${e.round}</small><b>${names[e.p]}</b><span>${moveName(e.a)}　${labelCards(e.a)}</span></div>`).join('')||'刚刚发牌'}`,'close',s.result?'回到结算':'继续对局');
  }
  function result(){
    globalThis.ArcadeShowdown?.solo(s,E,names);
    const r=s.result,finished=over(s),winner=teams[r.winner];
    const banks=s.log.filter(e=>e.take?.points);
    app.innerHTML=`<section class="end page">
      <div class="eyebrow">${E.tables[s.key].name}　/　第 ${s.history.length+1} 局　${s.goal===6&&finished?' · 长赛结束':''}</div>
      <h2>${r.winner===0?'我方胜出':'对方胜出'}</h2>
      <p class="gold">${r.reason}　·　${r.grade}　${winner} +${r.award} ★</p>
      <div class="score">${teamBox(0)}<div class="mode">本局抓分${s.goal===6?'<br>累计 '+s.tally.join(' ∶ ')+' 星':''}</div>${teamBox(1)}</div>
      <p>出完顺序　${s.order.map(p=>names[p]).join(' → ')||'尚无人出完'}</p>
      <p>败方抓 ${s.score[1-r.winner]} 分　·　${r.award===4?'零分大雪':r.award===2?'不足 25 分小雪':'已达 25 分'}</p>
      <p>未收桌分 ${s.pot}　·　剩余手牌分 ${200-s.score[0]-s.score[1]-s.pot}　·　均不计入</p>
      <details><summary>逐轮抓分明细</summary>${banks.map(({round,take:t})=>`<span class="chip">第 ${round} 轮 · ${names[t.p]} +${t.points} 分</span>`).join('')||'无人抓分'}</details>
      <div class="endbuttons">${button('home','菜单')}${button('log','牌谱')}${button('next',finished?s.goal===1?'再来一局':'再开长赛':'下一局','primary')}</div>
    </section>`;
  }

  const demo=[1,14,11,24,2];
  let trial=[];
  function rules(){
    const paused=overlay==='pause';
    if(!paused&&overlay)return;
    trial=[];practice=true;
    panel('rules','林场牌课',`
      <h3>先试一手 · 用小幺压过四个 K</h3>
      <div id="demo"></div><p id="lesson" role="status">点两张 4 和一张 A。幺只要一个 A，多出来的可留着。</p>
      <h3 data-manual>四人两队，先拿一条胜路</h3>
      <p>你和对面的“小桦”搭档，左右为对手。两副牌每人 27 张，逆时针轮流出。5 值 5 分，10 和 K 各值 10 分，共 200 分。最后无人跟的那家收走本轮所有分牌，再领出。搭档出光且无人跟，你来接风。</p>
      <p>① 抓满 140 分。② 全桌第一个出完叫头游，这一队只需抓够 90 分，先出完再补分也行。③ 同队两人都走光叫双飞，能直接获胜。</p>
      <h3>${E.tables[key].name}　·　本桌速查</h3>
      <p>${key==='river'?'4 到 A，再到 2、3、小王、大王。龙限单龙与双龙，从 4 到 A。':'3 到 A，再到 2、小王、大王。龙从 3 到 A，可三重或更高。'}</p>
      <p>单张跟单张，对子跟对子。龙至少连续三个点，每点等张，如 567 或 556677。跟龙要同重、长度不少且最高点更大。过牌后有人加压，轮到你仍能跟。</p>
      <p>三张起的同点牌叫炸弹，几张就叫几路。同路比点数。三路能压单、对、单龙，双龙至少四路，往上每重再加一路。幺与王炸按下表所处的整路计算门槛。</p>
      <p>一张 A 配两张 4 是小幺，三张 4 是中幺，四张 4 是老幺，五张起是老老幺，4 越多越大。</p>
      <div class="ladder">从弱到强<br>${key==='river'?'三路 ‹ 双小王 ‹ 四路 ‹ 大小王 ‹ 小幺 ‹ 五路 ‹ 双大王 ‹ 两小一大 ‹ 六路 ‹ 中幺 ‹ 两大一小 ‹ 七路 ‹ 八路 ‹ 四王 ‹ 老幺 ‹ 老老幺':'三路 ‹ 双小王 = 大小王 ‹ 四路 ‹ 双大王 ‹ 小幺 ‹ 五路 ‹ 任意三王 ‹ 六路 ‹ 中幺 ‹ 七路 ‹ 四王 ‹ 八路 ‹ 老幺 ‹ 老老幺'}</div>
      <h3>雪分与续局</h3>
      <p>${key==='river'?'松江桌先锁定胜者。败方不足 25 分时继续追雪，直到任一队双飞或败方抓到 25 分，不能反超。':'林海桌一旦胜出立即判断雪分。'}败方 0 分为大雪，胜方拿 4 星。败方 5 至 20 分为小雪，胜方拿 2 星。其余拿 1 星。长赛先到 6 星获胜。</p>
      <p>本馆约定按出牌即时判断出完，未收的桌分不入账。首局以第一副的红桃 3 定先手，不限首张。续局上局头游先出，无头游则从原先手下一位起找首位赢家。</p>
      <h3>两种东北民间组合</h3>
      <p>${E.tables.river.name}　${E.tables.river.summary}</p><p>${E.tables.forest.name}　${E.tables.forest.summary}</p>
      <p>桌名为本馆自拟，各地约定有别。松江桌用分级王炸，林海桌三王同级。龙的比较口径、王炸压龙门槛、追雪终点按本馆约定。</p>
      <h3>手边操作</h3>
      <p>点牌抬起，再点撤下。理牌切换升序、降序与成组。提示可循环选牌，遇到搭档领跑会建议过牌。电脑只看自己的手牌、各家余量与桌面明牌。</p>
      <p>H 提示　P 过牌　回车出牌　Esc 暂停　B 随手记。短局和长赛在本机分别自动存档。仅供家庭娱乐。</p>
    `,paused?'backpause':'close','返回');
    drawTrial();
  }
  function drawTrial(){
    $('demo').innerHTML=demo.map(c=>card(c,true,true)).join('');
    const m=E.classify(trial,key);
    if(trial.length)$('lesson').textContent=m?.kind==='yao'?'漂亮！小幺是四路头，四个 K 也能压。':trial.length>=3?'试试只留两张 4 和一张 A。':'已选 '+trial.length+' 张 · 再凑成 A44';
    else $('lesson').textContent='点两张 4 和一张 A。幺只要一个 A，多出来的可留着。';
  }
  function click(action){
    const [cmd,arg]=action.split('-');
    if(cmd==='sound'){
      sound=!sound;write('sound',sound?'on':'off');$('sound').textContent=sound?'音效开':'音效关';note([523,659]);return;
    }
    if(cmd==='rules'){rules();return}
    if(cmd==='try'&&practice){
      trial=trial.includes(+arg)?trial.filter(c=>c!==+arg):[...trial,+arg];drawTrial();note([523]);return;
    }
    if(cmd==='close'||cmd==='backpause'){
      practice=false;resetPanel();if(cmd==='backpause')pause();else sync();return;
    }
    if(cmd==='leave'&&overlay==='pause'){
      panel('leave','离开牌桌？',`<p>本局尚未结束。回到菜单后可继续已保存的进度，当前选牌会取消。</p>${button('home','确认离开','primary')}`,'backpause','取消');
      return;
    }
    if(cmd==='home'){menu();return}
    if(cmd==='restart'){confirmNew(s.goal);return}
    if(cmd==='begin'){begin(E.start(key,+arg));return}
    if(overlay)return;
    if(cmd==='table'){key=arg;write('table',key);menu();return}
    if(cmd==='new'){confirmNew(+arg);return}
    if(cmd==='load'){begin(slots[+arg]);return}
    if(cmd==='next'){begin(over(s)?E.start(key,s.goal):E.next(s));return}
    if(cmd==='log'){history();return}
    if(!active())return;
    if(cmd==='pause'){pause();return}
    if(cmd==='speed'){fast=!fast;write('speed',fast?'fast':'slow');table(false);sync();return}
    if(cmd==='sort'){sort=(sort+1)%3;table(false);return}
    if(s.turn!==0)return;
    if(cmd==='hint'){hint();note([587]);return}
    if(cmd==='clear'||cmd==='card'){
      why='';choice=-1;
      selected=cmd==='clear'?[]:selected.includes(+arg)?selected.filter(c=>c!==+arg):[...selected,+arg];
      drawHand();note([cmd==='clear'?330:495]);return;
    }
    if(cmd==='play'&&selected.length)act(selected);
    if(cmd==='pass'&&s.top)act([]);
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('button[data-do]');
    if(!b||b.disabled||!b.closest('#app,#sheet,.nav'))return;
    click(b.dataset.do);
    if(b.dataset.do.startsWith('card-')||b.dataset.do.startsWith('try-')){
      if(!e.detail)document.querySelector('[data-do="'+b.dataset.do+'"]')?.focus({preventScroll:true});
    }
  });
  window.addEventListener('keydown',e=>{
    if(!active()||e.defaultPrevented||e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||
      e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable],dialog,[role="dialog"]')||document.querySelector('dialog[open],[aria-modal="true"]:not([hidden])'))return;
    if(e.code==='Enter'&&e.target.closest?.('button,a'))return;
    const action={KeyH:'hint',KeyP:'pass',Enter:'play',Escape:'pause'}[e.code];
    if(action){e.preventDefault();click(action)}
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  menu();
})();
