'use strict';
(() => {
  const E=RedTen, $=q=>document.querySelector(q), app=$('#app'), sheet=$('#sheet');
  const names=['你','阿桃','松果','霜白'], icons=['','fox','owl','hare'];
  const suits=['♥','♦','♣','♠'], faces={11:'J',12:'Q',13:'K',14:'A',15:'2',16:'小王',17:'大王'};
  const face=r=>faces[r]||String(r), point=c=>face(E.rank(c));
  const suit=c=>c===64?'☆':c===68?'★':suits[c%4];
  const label=c=>suit(c)+point(c), signed=n=>n>0?'+'+n:String(n);
  const btn=(id,label,cls='',disabled=false)=>`<button class="${cls}" data-do="${id}" ${disabled?'disabled':''}>${label}</button>`;
  const key='redten.table.v1', prefs='redten.settings.v1';
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>s);
  globalThis.ArcadeTable?.watch(()=>({state:s,engine:E,names:names}));
  let s,table='fast',flat=false,sound=true,quick=false,grouped=false,ctx;
  let playing=false,selected=[],timer,hintIndex=0,message='',panel='',inMenu=true;
  const rules={
    fast:['10 张 · ♥6 开','红十单张最大，揪炮锁牌','少了 3、4、5。红十 ＞ 2 ＞ A 至 6。首手须带 ♥6，有三张或四张 6 可免。起手独揽四张 10，直接按明打独家头游结算。','独家第 1 / 2 / 3 / 4 名分别得 +9 / +4 / +1 / −9。独家胜时只扣还没走掉的人，每人扣剩余人数那么多分。独家落末，另三家各得 3。'],
    slow:['13 张 · ♥2 开','3 最大，单份 3 分','无王。3 ＞ 2 ＞ A 至 4，单红十当普通 10。单龙和双龙从 4 到 A。三张 3 是最大炮。','独家第 1 / 2 / 3 / 4 名分别得 +27 / +12 / +3 / −27。独家胜时只扣未走者，每人扣剩余人数乘 3 分。独家落末，另三家各得 9。'],
    yan:['13 张 · ♥3 开','抢叉、勾与四四毙','无王。2 ＞ A 至 3，红十单出当 10。续局由上局头游开。单牌落桌，别家同点对子可抢叉，仅余下的同点单牌能勾；勾后直接领出。44A 为最大炮。双黑十可反制双红十，此后按普通对十接。','参照家庭分表，独家头游得 9，落末扣 9，对面均摊，居中和。明打 ×2，对面顶牌再 ×2。被揪的独家可选择投降，按暗打落末结算。'],
    jia:['14 / 13 张 · ♥3 开','带双王，双方红十合亮','54 张，轮换两家各多发一张。红十 ＞ 大王 ＞ 小王 ＞ 2 ＞ A 至 3。无双龙。单龙可从 A23、234 起，也能以 QKA 收尾，不能绕圈。双王合出叫旗杆，仅双红十能压。','独家头游得 9，落末扣 9，对面均摊，居中和局。两红十都同意才公开，明打输赢均 ×2。']
  };
  function warn(msg){$('#notice').hidden=false;$('#notice').textContent=msg;}
  function write(k,val){
    try{localStorage.setItem(k,val);}catch{warn('浏览器拒绝保存，当前进度只保留到离开页面。');}
  }
  function load(){
    try{
      const p=JSON.parse(localStorage.getItem(prefs)||'{}');
      sound=p?.sound!==false;quick=p?.quick===true;grouped=p?.grouped===true;
    }catch{warn('偏好设置不可读，已使用默认设置。');}
    try{
      const raw=localStorage.getItem(key);
      if(raw!==null){s=E.restore(raw);table=s.t;flat=s.flat;}
    }catch{warn('本机存档损坏或不可读，可重新开局。');}
  }
  function settings(){
    $('[data-do="sound"]').textContent=sound?'音效开':'音效关';
    write(prefs,JSON.stringify({sound,quick,grouped}));
  }
  function tones(notes){
    if(!sound)return;
    try{
      ctx??=new AudioContext();
      if(ctx.state==='suspended') ctx.resume().catch(()=>{});
      notes.forEach((hz,i)=>{
        const o=ctx.createOscillator(),g=ctx.createGain(),at=ctx.currentTime+i*.092;
        o.type='triangle';o.frequency.value=hz;
        g.gain.setValueAtTime(.001,at);g.gain.exponentialRampToValueAtTime(.09,at+.009);
        g.gain.exponentialRampToValueAtTime(.001,at+.23);
        o.connect(g).connect(ctx.destination);o.start(at);o.stop(at+.25);
      });
    }catch{}
  }
  const round=()=>`${E.tables[s.t].name} · 第 ${s.history.length+Number(s.phase!=='end')} / ${s.limit} 局`;
  function active(on){
    clearTimeout(timer);playing=on;
    window.ArcadeSolo?.active(on);
    $('[data-do="pause"]').hidden=!on;
  }
  function close(){panel='';sheet.close();}
  function menu(){
    active(false);close();inMenu=true;
    const resume=s && (s.phase!=='end'||s.history.length<s.limit);
    app.innerHTML=`<section class="lodge">
      <div class="poster">
        <div class="eyebrow">松岭小馆　✦　四人桌</div>
        <h1>红十<sup>♥<br>♦</sup></h1>
        <p>两张红十认同伴，落在一手就独战三家。<br>抢头游，也要护送队友出完牌。</p>
        ${resume?btn('resume','继续上局　'+round(),'resume'):''}
      </div>
      <div class="tickets">
        ${Object.entries(E.tables).map(([id,t])=>`<button data-do="pick-${id}" aria-pressed="${id===table}"><b>${t.name}</b><span>${rules[id][0]}</span><small>${rules[id][1]}</small></button>`).join('')}
      </div>
      <div class="launch">
        <div><strong>${E.tables[table].name}</strong>　${btn('detail','看桌规','link')}<br>
        ${btn('flat',flat?'☑ 自定 · 亮暗同分':'☐ 自定 · 亮暗同分','link')}</div>
        ${btn('six','六局联赛','dark')}${btn('one','快速开局','gold')}
      </div>
      <footer>单人对三位电脑　·　仅本机娱乐积分　·　每步自动保存</footer>
    </section>`;
  }
  function modal(id,title,body,buttons){
    active(false);panel=id;
    sheet.innerHTML=`<h2 id="heading">${title}</h2><article>${body}</article><div class="foot">${buttons}</div>`;
    if(!sheet.open)sheet.showModal();
    sheet.scrollTop=0;
  }
  let helpSource,helpPaused;
  function dismissHelp(){
    if(panel!=='help')return;
    if(helpPaused){
      pause();
      sheet.querySelector('[data-do="help"]').focus();
    }else{
      close();
      if(!inMenu && s.phase!=='end'){active(true);render();}
      helpSource?.focus();
    }
  }
  function help(source){
    helpSource=source;
    helpPaused=panel==='pause';
    const t=inMenu?table:s.t, r=rules[t];
    modal('help',E.tables[t].name+' · '+r[0],`
      <h3>先认阵营</h3>
      <p>♥10 和 ♦10 是同伴，另一边也成队。双红十在一家就一打三。先跑光全队立即结算；两队各两人时，先跑光的一队还得拿到头游才赢。</p>
      <h3>开局与身份</h3><p>${r[2]}</p>
      <p>${t==='jia'?'持红十者各自暗选是否亮十，只有合亮才揭示身份。':'从首出者下家起依次决定。持红十可以亮十，没红十可用同点三张或四张揪牌，任一发起即公开阵营。'+(t==='fast'?'揪牌亮出的整组牌必须一起出。':'')}暗打时留意谁打出红十。</p>
      <h3>怎么压牌</h3>
      <p>从你向右逆时针轮流出。点手牌选中或撤下，再点出牌。相同牌型、相同张数比点数，单龙至少三连（如 789）${t==='jia'?'':'，双龙至少三连对（如 778899），2 不入龙'}。红十可当 10 组牌。可以过，有新牌后还能再跟。</p>
      <p>三张同点叫炮，压单、对和单龙。四张同点叫轰，压炮${t==='jia'?'':'和双龙'}。同类比点数。双红十压所有普通牌和炸弹。${t==='yan'?'注意双黑十、叉与勾的例外。':''}没人接时由最后出牌者领出，若已走则下家接风${['fast','slow'].includes(t)?'，明打交给最近的队友':''}。</p>
      <h3>家庭积分</h3><p>两人同队拿头游与二游各得两份，头游与三游各得一份，头游与末游全桌和局。输方对扣。每份 ${E.tables[t].unit} 分。${r[3]}${['fast','slow'].includes(t)?'亮或揪的发起方赢 ×2，输 ×4。':''}${(inMenu?flat:s.flat)?'本桌已自定亮暗同分，所有倍率固定 ×1。':''}</p>
      <p>六局联赛累计积分最高者胜，可并列。每局重新洗牌，单局与联赛共用一个存档位。</p>
      <h3>小窍门</h3><p>小单牌先探路，留炮拦截对手收尾。队友快走时不妨让一手。点提示可轮看合法选择。键盘用 Tab 和空格选牌，H 提示，P 过，Esc 暂停。暂停后须手动继续。</p>
      <small>各地有不同打法。本馆取四人常见版本，分歧处按上文约定，非统一竞赛规则。</small>`,
      btn('dismiss-help','知道了','gold'));
    window.ArcadeSolo?.guide?.('#heading',dismissHelp);
    sheet.querySelector('.arcade-guide-close')?.focus();
  }
  function pause(){
    if(inMenu || s.phase==='end')return;
    modal('pause','牌局暂停',`<p>${round()}　·　累计 ${signed(s.total[0])} 分</p><p>手牌已收好，等你回来出牌。</p>
      ${btn('quick',quick?'节奏 · 快':'节奏 · 标准')} ${btn('help','玩法')} ${btn('restart','重新开赛')}`,
      btn('leave','返回选桌')+btn('resume','继续对局','gold'));
  }
  function request(n){
    if(s && (s.phase!=='end'||s.history.length<s.limit)){
      modal('confirm','另开新局？','<p>当前存档将被替换，联赛积分也会重新计算。</p>',
        btn(inMenu?'menu':'pause','取消')+btn('start-'+n,'确认重开','gold'));
    }else start(n);
  }
  function start(n){
    s=E.start(table,n,undefined,flat);
    write(key,E.save(s));tones([330,440,660]);enter();
  }
  function enter(){
    close();inMenu=false;table=s.t;flat=s.flat;
    selected=[];hintIndex=0;message='';
    active(s.phase!=='end');
    render();
  }
  const isHot=c=>c===68 || c<64 && c%4<2;
  const mini=c=>`<span class="tile ${isHot(c)?'hot':''}">${window.SeatCard(E,c)}</span>`;
  function card(c,hand){
    const on=hand && selected.includes(c), tag=hand?'button':'span';
    return `<${tag} class="card ${isHot(c)?'hot':''} ${E.red(c)?'special':''} ${on?'up':''}"
      ${hand?'data-do="card-'+c+'" aria-pressed="'+on+'"':''} aria-label="${label(c)}">
      ${window.SeatCard(E,c)}
    </${tag}>`;
  }
  function sorted(){
    const h=s.hands[0], count=c=>h.filter(x=>E.rank(c)===E.rank(x)).length;
    return h.slice().sort((a,b)=>(grouped?count(b)-count(a):0) ||
      E.power(s.t,a,!grouped)-E.power(s.t,b,!grouped)||a-b);
  }
  function identity(i){
    const hits=s.seen.map((x,k)=>x===i?label(40+k):'').join('');
    if(hits) return hits;
    return s.seen.every(x=>x!==null)?'无红十':'身份未明';
  }
  function seat(i){
    const rank=s.order.indexOf(i)+1;
    return `<div class="seat seat${i} ${s.turn===i?'lit':''}">${window.SeatPlays?.(s,i,E,false)||''}
      <svg aria-hidden="true"><use href="friends.svg#${icons[i]}"/></svg>
      <div><strong>${names[i]}</strong>　${rank?'第 '+rank+' 名':s.hands[i].length+' 张'}
      <small>${identity(i)} · ${signed(s.total[i])}</small></div>
      <span>${s.turn===i?'思考中…':s.last[i]}</span></div>`;
  }
  function callText(){
    if(s.phase==='call')return '决定亮暗';
    if(s.history.at(-1)?.reason==='四十齐聚' && s.phase==='end')return '四十齐聚';
    if(!s.call)return '暗打';
    return names[s.call.by]+s.call.kind+(s.call.cards?' '+point(s.call.cards[0])+'×'+s.call.cards.length:'')+(s.raised?' · 已顶':'');
  }
  function status(v){
    if(s.turn!==0)return names[s.turn]+' 正在'+(s.phase==='call'?'决定亮暗':s.phase==='raise'?'考虑顶牌':'思考')+'…';
    if(v.phase==='call')return v.hand.some(E.red)?s.t==='jia'?'两张都同意才亮，是否亮十？':'亮十会公开双方阵营，是否亮十？':
      E.moves(v).length>1?'可揪出两张红十，公开阵营':'没有可亮或可揪的牌，点略过';
    if(v.phase==='raise')return '对方已叫明，可顶牌再翻倍'+(s.flat?'（同分桌除外）':'');
    if(v.phase==='叉')return '可抢叉！选两张同点牌，或让过';
    if(v.phase==='勾')return '可勾！选最后一张同点牌抢回领出';
    if(v.must)return '你先出，首手必须带 ♥6';
    if(v.top)return E.moves(v).length===1?'没有能压的牌，请过牌':'轮到你 · 跟同型大牌或用特殊牌';
    return (s.wind===0?'接风成功':'轮到你')+' · 自由领出';
  }
  function controls(){
    const v=E.view(s,0),mine=s.turn===0,call=['call','raise'].includes(s.phase);
    const legal=mine && !call && E.check(v,selected);
    const note=message || (selected.length && mine && !call ? legal?'已选 '+legal.kind+' · '+selected.length+' 张':
      v.must && !selected.includes(24)?'首手须带 ♥6':v.lock && selected.some(c=>v.lock.includes(c))?'揪出的牌必须整组出':'所选牌型或大小不符，试试提示':status(v));
    $('#tip').textContent=note;
    $('#actions').innerHTML=call?
      (mine?E.moves(v).map(a=>btn('say-'+a,a.startsWith('揪')?'揪牌 · '+face(+a.slice(1)):a,a==='略过'?'':'gold')).join(''):'') :
      btn('clear','撤选','',!selected.length)+btn('hint','提示','',!mine)+
      btn('pass',v.phase==='play'?'过牌':'让过','',!mine||!s.top)+
      btn('play',v.phase==='play'?'出牌':v.phase+'牌','gold',!legal);
    for(const el of document.querySelectorAll('#hand button')){
      el.disabled=!mine || call;
      const pick=selected.includes(Number(el.dataset.do.slice(5)));
      el.classList.toggle('up',pick);el.setAttribute('aria-pressed',String(pick));
    }
  }
  function render(){
    clearTimeout(timer);
    if(s.phase==='end'){end();return;}
    if(!playing)return;
    const v=E.view(s,0),h=sorted(),reds=v.seen.filter(i=>i===0).length;
    const top=s.top, prev=s.log.filter(a=>a.cards.length).at(-1);
    app.innerHTML=`<section class="game">
      <div class="ribbon"><b>${round()}</b><span>${callText()}${s.flat?' · 同分':''}</span>${btn('log','牌谱')}</div>
      <div class="felt">
        ${seat(1)}${seat(2)}${seat(3)}
        <div class="trick">
          <strong>${top?names[top.by]+' · '+top.kind:s.phase==='call'?'亮十 / 揪牌':s.phase==='raise'?'顶牌时刻':names[s.turn]+(s.wind!==null?'接风':'领出')}</strong>
          ${top?`<div class="spread size${Math.min(10,top.cards.length)}">${top.cards.map(c=>card(c,false)).join('')}</div>`:
           prev?`<p>上一手 · ${names[prev.by]} ${prev.kind}</p><div>${prev.cards.map(mini).join('')}</div>`:
           `<div class="crest">♥<i>♦</i></div><p>${names[s.first]}先出 · 逆时针</p>`}
        </div>
      </div>
      <div class="tray">
        <div class="mine">${window.SeatPlays?.(s,0,E,true)||''}<b>你 · ${reds===2?'双红十独打':reds?'红十方':'无红十方'}　${signed(s.total[0])} 分</b>
        <span>${h.length?h.length+' 张':'第 '+(s.order.indexOf(0)+1)+' 名'}　${btn('sort',grouped?'按大小':'理牌','link')}</span></div>
        <div id="hand" class="spread count${h.length}">${h.map(c=>card(c,true)).join('')||'<strong>已出完 · 观战中</strong>'}</div>
        <div id="tip" role="status"></div><div id="actions"></div>
      </div></section>`;
    controls();
    if(s.turn!==0){
      const a=E.advice(E.view(s));
      const skip=(s.phase==='叉'||s.phase==='勾') && !a.length;
      timer=setTimeout(()=>{if(playing)act(a);},skip?0:quick?220:s.phase==='call'?480:920);
    }
  }
  function act(a){
    clearTimeout(timer);
    E.step(s,a);
    if(s.phase!=='end' && s.turn!==0 && (s.phase==='叉'||s.phase==='勾') && !E.advice(E.view(s)).length) E.step(s,[]);
    selected=[];message='';hintIndex=0;
    write(key,E.save(s));
    tones(s.phase==='end'?(s.history.at(-1).delta[0]>0?[392,494,587,784]:[440,392,330]):
      typeof a==='string'?[523,659]:a.length>1?[392,587]:a.length?[493]:[220]);
    render();
  }
  function hint(){
    if(s.turn!==0 || ['call','raise'].includes(s.phase))return;
    const v=E.view(s),best=E.advice(v);
    const options=[best,...E.moves(v).filter(a=>a.length && String(a)!==String(best))];
    const k=hintIndex++%options.length;
    selected=options[k].slice();
    message=(selected.length?'建议 · '+E.check(v,selected).kind:'建议让过，保留手牌')+(options.length>1?'　'+(k+1)+' / '+options.length:'');
    controls();
  }
  function log(){
    modal('log','本局牌谱',`<p>${callText()} · ${names[s.first]}先出</p>${s.log.slice().reverse().map(m=>
      `<p class="row">${names[m.by]}　${m.kind}　${m.cards.map(mini).join('')}</p>`).join('')||'还未出牌'}`,
      btn(s.phase==='end'?'result':'resume',s.phase==='end'?'返回结算':'继续对局','gold'));
  }
  function end(){
    globalThis.ArcadeShowdown?.solo(s,E,names);
    active(false);inMenu=false;
    const r=s.history.at(-1),more=s.history.length<s.limit,solo=s.owners[0]===s.owners[1];
    const winners=names.filter((_,i)=>s.total[i]===Math.max(...s.total));
    const outcome=r.winner===null?'和局':s.owners.includes(0)===r.winner?'胜利':r.delta[0]===0?'队负 · 免扣':'落败';
    app.innerHTML=`<section class="result"><div class="eyebrow">${round()}　·　${callText()}</div>
      <h2>${outcome}　${signed(r.delta[0])} 分</h2>
      <p>${solo?names[s.owners[0]]+'独战三家':'双人搭档'}　·　${r.reason}</p>
      <p>${r.base} 份 × ${r.unit} 分 × ${r.factor} 倍 ${solo?' · 独家合计对方得失，先走者免扣':''}</p>
      <table><thead><tr><th>座位</th><th>阵营</th><th>名次</th><th>本局（分）</th><th>累计（分）</th></tr></thead><tbody>
      ${names.map((name,i)=>`<tr><th>${name}</th><td>${identity(i)}</td><td>${r.order.indexOf(i)+1||'余 '+s.hands[i].length+' 张'}</td><td>${signed(r.delta[i])}</td><td>${signed(s.total[i])}</td></tr>`).join('')}
      </tbody></table>
      ${s.limit>1?`<h3>${more?'当前领先':'联赛冠军'} · ${winners.join('、')}</h3><small>你的分局　${s.history.map(x=>signed(x.delta[0])).join('　')}</small>`:''}
      <div class="foot">${btn('menu','返回选桌')+btn('log','牌谱')+btn(more?'next':'start-'+s.limit,more?'下一局':s.limit===1?'再来一局':'再赛六局','gold')}</div>
    </section>`;
  }
  function dispatch(id,source){
    if(id==='sound'){sound=!sound;settings();tones([523]);return;}
    if(id==='help'){help(source);return;}
    if(id==='dismiss-help'){dismissHelp();return;}
    if(id==='leave'){
      modal('leave','返回选桌？','<p>本局尚未结束。返回后可从上次保存的进度继续，当前选牌将清除。</p>',
        btn('pause','取消')+btn('menu','确认返回','gold'));
      sheet.querySelector('[data-do="pause"]').focus();
      return;
    }
    if(id==='menu'){menu();return;}
    if(id==='pause'){pause();return;}
    if(id==='resume'){enter();return;}
    if(id==='result'){close();end();return;}
    if(id==='quick'){quick=!quick;settings();pause();return;}
    if(id==='restart'){request(s.limit);return;}
    if(id.startsWith('start-')){start(Number(id.slice(6)));return;}
    if(id==='log'){log();return;}
    if(inMenu){
      if(id.startsWith('pick-')){table=id.slice(5);tones([392]);menu();}
      if(id==='flat'){flat=!flat;menu();}
      if(id==='one'||id==='six')request(id==='six'?6:1);
      if(id==='detail')help(source);
      return;
    }
    if(id==='next'){act('next');enter();return;}
    if(!playing)return;
    if(id==='sort'){
      grouped=!grouped;settings();
      $('#hand').innerHTML=sorted().map(c=>card(c,true)).join('')||'<strong>已出完 · 观战中</strong>';
      controls();
    }
    if(id.startsWith('card-') && s.turn===0 && !['call','raise'].includes(s.phase)){
      const c=Number(id.slice(5));
      if(selected.includes(c))selected=selected.filter(x=>x!==c);
      else selected.push(c);
      tones([selected.includes(c)?650:410]);
      hintIndex=0;message='';controls();
    }
    if(id==='clear'){selected=[];message='';hintIndex=0;controls();}
    if(s.turn!==0)return;
    if(id.startsWith('say-'))act(id.slice(4));
    else if(id==='hint')hint();
    else if(id==='pass'){
      if(s.top)act([]);
      else if(s.phase==='play'){message='领出不能过牌，请选牌或点提示';controls();}
    }
    else if(id==='play' && E.check(E.view(s),selected))act(sorted().filter(c=>selected.includes(c)));
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-do]');
    if(b && !b.disabled && (!sheet.open || sheet.contains(b))) dispatch(b.dataset.do,b);
  });
  sheet.addEventListener('cancel',e=>{
    e.preventDefault();
    if(panel==='help')dismissHelp();
    else if(inMenu)menu();
    else if(s.phase==='end'){close();end();}
    else pause();
  });
  document.addEventListener('keydown',e=>{
    if(!playing || e.defaultPrevented || e.isComposing || e.repeat || e.ctrlKey || e.metaKey || e.altKey ||
       e.target.closest?.('#arcade-chat,input,select,textarea,dialog,[contenteditable]') || $('dialog[open]'))return;
    const action={KeyH:'hint',KeyP:'pass',Escape:'pause'}[e.code];
    if(action){e.preventDefault();dispatch(action);}
  });
  function freeze(){
    if(!playing)return;
    // Solo opens its notes dialog before emitting arcade-pause. Keep notes on top.
    const memo=$('dialog[open]:not(#sheet)');
    if(!memo){pause();return;}
    active(false);
    memo.addEventListener('close',()=>{if(!playing && !inMenu && !sheet.open)pause();},{once:true});
  }
  window.addEventListener('arcade-pause',freeze);
  window.addEventListener('blur',freeze);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)freeze();});
  load();settings();menu();
})();
