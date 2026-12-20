'use strict';
(() => {
  const E=Beima, $=id=>document.getElementById(id);
  const names=['你','小梨','老杜','阿岚'], winds='东南西北';
  const seats=[0,1,2,3], signed=x=>x>0?'+'+x:String(x);
  const button=(a,label,cls='',off=false)=>`<button data-act="${a}" class="${cls}" ${off?'disabled':''}>${label}</button>`;
  const key='beima.series.v1';
  let s, saved, mode=0, modal='', timer, sound=true,fast=false,audio,selected=-1,arranged=true,tip='',back='';
  function warn(msg) {
    $('warning').hidden=false;$('warning').textContent=msg;
  }
  function read() {
    try{
      sound=localStorage.getItem('beima.sound')!=='off';
      fast=localStorage.getItem('beima.speed')==='fast';
      const raw=localStorage.getItem(key);
      if(raw!==null) {
        saved=E.restore(raw);
        if(saved?.total!==8){saved=null;warn('长赛存档损坏，仍可新开一桌。')}
        if(saved)mode=saved.mode;
      }
    }catch{warn('无法读取本地记录，本次可在页面内续玩。')}
  }
  function store(k,value) {
    try {
      localStorage.setItem(k,value);
      if(k===key)$('warning').hidden=true;
    }catch{warn('设备拒绝保存，进度只保留到本页关闭。')}
  }
  function persist() {
    if(s.total===8) {saved=s;store(key,E.save(s))}
  }
  function tone(type) {
    if(!sound)return;
    try {
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const notes=type==='win'?[392,494,587,784]:type==='lose'?[392,330,247]:type==='call'?[523,659]:[type==='hit'?260:720];
      notes.forEach((freq,i)=>{
        const t=audio.currentTime+i*.12,o=audio.createOscillator(),g=audio.createGain();
        o.type='triangle';o.frequency.setValueAtTime(freq,t);
        if(type==='hit')o.frequency.exponentialRampToValueAtTime(100,t+.065);
        g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.12,t+.006);
        g.gain.exponentialRampToValueAtTime(.001,t+(notes.length>1?.33:.09));
        o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.35);
      });
    }catch{}
  }
  function bar() {
    $('sound').textContent=sound?'音效开':'音效关';
    $('fast').textContent=fast?'快进':'常速';
    $('pause').hidden=!s||!!modal||s.phase==='end';
  }
  function showLayer(kind,title,content) {
    clearTimeout(timer);modal=kind;bar();window.ArcadeSolo?.active(false);
    $('layer').hidden=false;
    $('layer').innerHTML=`<section role="dialog" aria-label="${title}" class="panel ${kind}"><h2>${title}</h2>${content}</section>`;
    $('layer').firstElementChild.scrollTop=0;
  }
  function closeLayer() {
    $('layer').hidden=true;$('layer').innerHTML='';modal='';bar();
  }
  function menu() {
    clearTimeout(timer);s=null;closeLayer();window.ArcadeSolo?.active(false);
    const t=E.tables[mode];
    $('main').innerHTML=`<section class="home">
      <div class="scene"><img src="cover.svg" alt=""><div class="brand"><small>胡同夜话　·　四人桌</small>
      <h1>北京麻将</h1><p>一人对三家电脑　/　家庭娱乐积分</p></div></div>
      <div class="lobby">
      <div class="rules">${E.tables.map((r,i)=>button('mode'+i,`<small>${r.tag}</small>${r.name}`,mode===i?'chosen':'')).join('')}</div>
      <p class="info">${t.info}　<span>庄家收付翻倍</span></p>
      <div class="row">${button('quick','开一局','main')}${button('series','八局赛','accent')}
      ${saved?button('resume',`${saved.phase==='end'&&saved.round===8?'查看战绩':'继续八局赛'} · ${saved.round}/8`):''}${button('help','新手教学')}</div>
      <footer>八局赛自动存档，短局单独玩。${saved?'已存 · '+E.tables[saved.mode].name:'各桌为玩法选编，计分按本桌约定。'}</footer>
      </div></section>`;
  }
  function help() {
    back=modal;
    showLayer('help','入席指南',`
      <h3>先凑四组，再留一对</h3>
      <div class="demo">${[0,1,2,11,12,13,22,22,22,27,27,27,31,31].map(t=>tile(t)).join('')}</div>
      <p>四人用 136 张无花牌。你坐东，首局做庄，多拿一张先出，依东南西北轮流摸打。三张同花色连续数牌是顺子，三张相同是刻子。东南西北中发白不能排顺子。四张相同可杠作一组。</p>
      <p>点一下选牌，看听口，再点同牌或按「打出」。左右键选牌，回车确认，H 提示，空格过牌，Esc 暂停。理牌切换花色与摸入顺序。提示只用自己的牌和桌面已知信息。</p>
      <h3>有人出牌时</h3>
      <p>吃只限上家（你能吃阿岚的牌），碰、明杠可接任意一家。胡优先，其次碰杠，最后吃；多人胡按出牌者下家起截胡。吃碰后直接打，不能立刻胡或杠。自己摸牌可暗杠或把碰补成杠，补杠能被抢胡。杠从另留的 14 张补牌。最后一打只可胡，无人胡就荒庄。</p>
      ${E.tables.map((t,i)=>`<h3>${i===mode?'◆ ':''}${t.name}</h3><p>${t.info}</p>`).join('')}
      <p>混儿桌发完牌翻一张，取同门下一张为百搭，九回一、北回东、白回中。混儿只在手里配牌，不能打或吃碰杠。摸牌后四混在手直接胡。无副露可凑七对，四张相同作两对。</p>
      <p>捉五魁桌要求最后一张是非混五万，手里实有四、六万并能抽出四五六成组，或七对钓五万。除混外只听五万（按牌型，不扣他家明牌）。暗杠不算开门。</p>
      <h3>本桌积分 · 家庭约定</h3>
      <p>底分 1。自摸、杠上花、抢补杠各 ×2。混儿桌另计素胡（无混）、门清、大对胡（全刻杠）、捉五魁各 ×2，清一色 ×4。七对优先替代门清与大对胡，×2，天然四同每组再 ×2。四混单计 ×20。吃碰提荒庄的下一局上楼 ×2。</p>
      <p>各倍相乘再加赢家杠分（明杠或补杠每组 1、暗杠 2），作为每家一份。庄家胡每份再翻倍，庄家输只翻庄家份。自摸三家各付；接炮按预设，抢杠按点炮。例：素牌桌闲家自摸，庄家付 4，另两家各付 2。</p>
      <p>荒庄不计分。庄胡或荒庄连庄，否则下家接庄。八局赛按八次结算累计，最高分获胜，可并列。切出会暂停，需手动继续。短局离开菜单即结束。</p>
      <div class="row">${button('return','知道了','main')}</div>`);
    window.ArcadeSolo?.guide?.('#layer .help>h2');
  }
  // Figures are drawn locally so ranks and suits don't depend on Mahjong fonts.
  const layouts=[[],[[18,25]],[[18,13],[18,37]],[[9,10],[18,25],[27,40]],
    [[9,12],[27,12],[9,38],[27,38]]];
  layouts[5]=[...layouts[4],[18,25]];
  layouts[6]=[9,25,41].flatMap(y=>[[10,y],[26,y]]);
  layouts[7]=[[7,7],[18,12],[29,17],[10,29],[26,29],[10,42],[26,42]];
  layouts[8]=[7,19,31,43].flatMap(y=>[[10,y],[26,y]]);
  layouts[9]=[10,25,40].flatMap(y=>[[7,y],[18,y],[29,y]]);
  function face(t) {
    const n=t%9+1;
    if(t<9)return `<b>${E.name(t)[0]}</b><b class="red">万</b>`;
    if(t>=27)return `<b class="honor ${t===31?'red':t===32?'green':t===33?'white':''}">${E.name(t)}</b>`;
    const pips=layouts[n].map(([x,y],i)=>{
      const color=n===1||n===5&&i===4||n>=6&&y<18?'#bc3225':(i+y)%3===1?'#143c68':'#0e7357';
      const r=n===1?14:n<5?7:n<7?6:5;
      return t<18?`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/><circle cx="${x}" cy="${y}" r="${r*.55}" stroke="#fff5d6" fill="none" stroke-width="1.5"/>`:
        `<rect x="${x-r*.55}" y="${y-r}" width="${r*1.1}" height="${r*2}" rx="2" fill="${color}"/><path d="M${x-r*.7} ${y}h${r*1.4}" stroke="#0d3743" stroke-width="2"/>`;
    }).join('');
    return `<svg viewBox="0 0 36 50" aria-hidden="true">${pips}</svg>`;
  }
  const faces=Array.from({length:34},(_,i)=>face(i));
  function tile(t,cls='',wild=false) {
    if(t<0)return '<span class="tile back"></span>';
    return `<span class="tile ${cls}" title="${E.name(t)}" aria-label="${E.name(t)}">${faces[t]}${wild?'<i>混</i>':''}</span>`;
  }
  function melds(m) {
    return m.map(a=>`<span class="group"><small>${a.type}</small>${(a.tiles.length?a.tiles:[-1,-1,-1,-1]).map(t=>tile(t)).join('')}</span>`).join('');
  }
  function hand(v) {
    const h=v.hand.slice();
    if(v.drawn!==null)h.pop();
    const list=arranged?E.sorted(h,v.wild):h;
    if(v.drawn!==null)list.push(v.drawn);
    return list;
  }
  function caption(i) {
    return `<div class="label ${s.turn===i?'lit':''}"><b>${winds[i]}</b>${names[i]}${i===s.dealer?'<em>庄</em>':''}<strong>${signed(s.scores[i])}</strong></div>`;
  }
  function river(v,i) {
    return `<div class="river">${v.players[i].river.map((t,j)=>tile(t,i===s.turn && s.pending && !s.pending.rob && j===v.players[i].river.length-1?'fresh':'')).join('')}</div>`;
  }
  function rival(v,i) {
    const p=v.players[i];
    return `<div class="rival">${caption(i)}<div class="concealed" role="img" aria-label="${p.length} 张手牌">${tile(-1).repeat(p.length)}</div><div class="melds">${melds(p.melds)}</div>${river(v,i)}</div>`;
  }
  function actionLabel(a) {
    const t=+a.slice(1);
    if(a==='w')return s.pending?(s.pending.rob?'抢杠胡':'胡牌'):'自摸胡';
    if(a==='-')return '过';
    if(a==='p')return '碰';
    if(a==='g')return '明杠';
    if(a[0]==='c')return '吃 '+[t%9+1,t%9+2,t%9+3].join('')+E.name(t)[1];
    return ({d:'打',u:'补杠',k:'暗杠'})[a[0]]+E.name(t);
  }
  function preview(v,list) {
    const t=list[selected];
    const h=selected<0?v.hand:E.without(v.hand,[t]);
    if(h.length%3!==1)return '';
    const w=E.waits(h,v.melds,v.wild);
    if(!w.length)return selected>=0?'打出后暂未听牌':'';
    const only=E.tables[v.mode].strict&&(v.melds.some(a=>a.type!=='暗杠')||h.filter(x=>x===v.wild).length>=3);
    return (only?'只自摸 · ':'')+'听 '+(w.length>7?w.length+' 种牌':w.map(E.name).join('、'));
  }
  function render() {
    clearTimeout(timer);
    if(!s)return menu();
    closeLayer();
    const v=E.view(s,0), list=hand(v), actions=E.options(v), play=v.turn===0 && v.phase==='play';
    const act=play||actions.some(a=>a!=='-'),event=s.event;
    const focus=s.pending?.tile??event.tile;
    const status=play?(v.drawn===null?'吃碰后请出牌':'轮到你了'):act?'要接这张牌吗？':s.phase==='claim'?'等待应牌':names[s.turn]+' 思考中';
    const detail=tip||preview(v,list)||(play?'点牌选中，再点打出':act?'胡优先于碰杠，碰杠优先于吃':'下家小梨 · 对家老杜 · 上家阿岚');
    const call=actions.filter(a=>a[0]!=='d').map(a=>button('move'+a,actionLabel(a),a==='w'?'main':a==='-'?'':'accent')).join('');
    $('main').innerHTML=`<section class="table">
      <div class="strap"><strong>${E.tables[mode].name}</strong><span>第 ${s.round} / ${s.total} 局 ${s.up?' · 上楼':''}</span><span>余 ${v.left} 张</span>
      ${v.wild>=0?`<span>翻 ${E.name(v.indicator)}　<strong>混 ${E.name(v.wild)}</strong></span>`:''}</div>
      <div class="others">${[3,2,1].map(i=>rival(v,i)).join('')}</div>
      <div class="middle"><div class="event">${names[event.seat]} · ${event.text}${focus===undefined?'':tile(focus,'fly')}<strong>${focus===undefined?'':E.name(focus)}</strong></div>
      <div class="own">${river(v,0)}</div></div>
      <div class="mine">${caption(0)}<div class="melds">${melds(v.melds)}</div><span>${s.total===8?'八局赛':'短局'}</span></div>
      <div class="message" aria-live="polite"><strong>${status}</strong><span>${detail}</span></div>
      <div class="hand">${list.map((t,i)=>`<button data-act="pick${i}" class="piece ${i===selected?'picked':''} ${v.drawn!==null && i===list.length-1?'drawn':''}" aria-label="${E.name(t)}${t===v.wild?' 混儿':''}" ${actions.includes('d'+t)?'':'disabled'}>${tile(t,'',t===v.wild)}</button>`).join('')}</div>
      <div class="row controls">${button('sort',arranged?'原序':'理牌')}${button('hint','提示','',!act)}${act?call:''}${play?button('discard',selected<0?'打出':'打出 '+E.name(list[selected]),'main',selected<0):''}</div>
      </section>`;
    if(s.phase==='end')return end();
    window.ArcadeSolo?.active(true);
    if(!act)timer=setTimeout(()=>advance(),fast?100:s.phase==='claim'?430:560);
  }
  function advance(a) {
    if(modal||!s||s.phase==='end')return;
    const move=s.phase==='claim'?E.respond(s,a):a||E.advise(E.view(s,s.turn));
    E.step(s,move);
    selected=-1;tip='';persist();
    if(s.phase==='end')tone(s.result.winner===0?'win':'lose');
    else if(s.pending)tone('hit');
    else if(s.kong||s.drawn===null)tone('call');
    render();
  }
  function end() {
    const r=s.result, win=r.winner, done=s.round===s.total, draw=win===null;
    const lead=seats.filter(i=>s.scores[i]===Math.max(...s.scores));
    let title=draw?'荒庄':names[win]+(r.from===null?'自摸':'胡牌');
    let detail='<p>牌墙摸完，无人胡牌，本局不计分。</p>';
    if(!draw) {
      const p=s.players[win], h=E.sorted(r.from===null?p.hand.slice(0,-1):p.hand,s.wild);
      detail=`<p>${r.from===null?'自摸':names[r.from]+'点炮 · '+(r.pack?'包三家':'点炮份翻倍')}　胡 ${E.name(r.tile)}</p>
      <div class="reveal">${melds(p.melds)}${h.map(t=>tile(t,'',t===s.wild)).join('')}${tile(r.tile,'fresh',r.tile===s.wild)}</div>
      <p>底 1　${r.bonus.map(([k,n])=>k+' ×'+n).join('　')||'平胡'}　= ${r.base}　杠分 +${r.extra}</p>
      <p>庄家份翻倍后　${seats.filter(i=>i!==win).map(i=>names[i]+' '+r.parts[i]).join('　')}${r.pack?'（点炮者代付）':''}</p>`;
    }
    const rank=seats.slice().sort((a,b)=>s.scores[b]-s.scores[a]);
    showLayer('score',title,`<small>第 ${s.round} / ${s.total} 局 · ${E.tables[mode].name}</small>${detail}
      <table><thead><tr><th>座次</th><th>本局</th><th>总分</th></tr></thead><tbody>
      ${rank.map(i=>`<tr class="${i===0?'you':''}"><td>${names[i]}${s.dealer===i?' · 庄':''}</td><td>${signed(r.delta[i])}</td><td>${signed(s.scores[i])}</td></tr>`).join('')}</tbody></table>
      <h3>${done?(lead.length===4?'全桌平局':lead.map(i=>names[i]).join('、')+(lead.length>1?' 并列第一':' 获胜')):'下一局 · '+(draw||win===s.dealer?names[s.dealer]+'连庄':names[(s.dealer+1)%4]+'接庄')+(draw&&E.tables[mode].strict?' · 上楼':'')}</h3>
      <div class="row">${button(done?'again':'next',done?(s.total===1?'再来一局':'再战八局'):'下一局','main')}${button('menu','回菜单')}</div>`);
  }
  function pause() {
    if(!s||s.phase==='end'||modal && modal!=='help')return;
    showLayer('paused','暂歇一会儿',`<p>${E.tables[mode].name} · 第 ${s.round} 局</p><p>${s.total===8?'回菜单保留八局赛进度。':'短局回菜单后结束。'}</p>
      <div class="row">${button('continue','继续对局','main')}${button('restart','重新开桌')}${button('help','玩法')}${button('menu','回菜单')}</div>`);
  }
  function confirmNew(total) {
    showLayer('confirm','重新开桌？',`<p>${total===8?'会覆盖原八局赛进度。':'会结束当前短局。'}</p>
      <div class="row">${button('new'+total,'确认开桌','main')}${button('cancel','先等等')}</div>`);
  }
  function begin(total) {
    s=E.start(mode,total);selected=-1;tip='';arranged=true;persist();render();
  }
  function input(a) {
    if(a==='sound') {sound=!sound;store('beima.sound',sound?'on':'off');bar();tone('tap');return}
    if(a==='fast') {fast=!fast;store('beima.speed',fast?'fast':'slow');bar();return}
    if(a==='help')return help();
    if(a==='return') {
      if(back==='paused'){modal='';return pause()}
      return render();
    }
    if(a==='menu')return menu();
    if(a==='cancel'){if(!s)return menu();modal='';return pause()}
    if(a==='continue')return render();
    if(a==='pause')return pause();
    if(a.startsWith('mode')){mode=+a.slice(4);return menu()}
    if(a==='resume'){s=saved;mode=s.mode;tip='';selected=-1;return render()}
    if(a==='quick')return begin(1);
    if(a==='series')return saved?confirmNew(8):begin(8);
    if(a==='restart')return confirmNew(s.total);
    if(a.startsWith('new'))return begin(+a.slice(3));
    if(a==='again')return s.total===8?confirmNew(8):begin(1);
    if(a==='next'){E.step(s,'next');persist();return render()}
    if(!s||modal)return;
    const v=E.view(s,0), list=hand(v), opts=E.options(v);
    if(a==='sort'){arranged=!arranged;selected=-1;tip='';return render()}
    if(a==='hint') {
      const x=E.advise(v);
      if(!x)return;
      tip='建议'+actionLabel(x);
      if(x[0]==='d'){selected=list.indexOf(+x.slice(1));tip+=' · '+preview(v,list)}
      else if(x==='-')tip+='，保留现有搭子';
      else if(x==='w')tip+='，这手已成牌';
      return render();
    }
    if(a.startsWith('pick')) {
      const k=+a.slice(4);
      if(!opts.includes('d'+list[k]))return;
      if(selected===k)return advance('d'+list[k]);
      selected=k;tip='';return render();
    }
    if(a==='discard'&&selected>=0)return advance('d'+list[selected]);
    if(a.startsWith('move')&&opts.includes(a.slice(4)))return advance(a.slice(4));
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-act]');
    if(!b||b.disabled||modal&&!$('layer').contains(b))return;
    if(b.dataset.act!=='sound')tone('tap');
    input(b.dataset.act);
  });
  document.addEventListener('keydown',e=>{
    if(!s||modal||e.defaultPrevented||e.repeat||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||
      document.querySelector('dialog[open]')||e.target.closest('#arcade-chat,input,textarea,select,[contenteditable],dialog,[role="dialog"]'))return;
    const v=E.view(s,0),opts=E.options(v),list=hand(v);
    if(e.key==='Escape')pause();
    else if(e.code==='KeyH'&&opts.some(x=>x!=='-'))input('hint');
    else if(e.target.closest('button,a')&&[' ','Enter'].includes(e.key))return;
    else if(e.key===' '&&opts.includes('-')&&opts.length>1)advance('-');
    else if(e.key==='Enter'&&selected>=0)input('discard');
    else if(['ArrowLeft','ArrowRight'].includes(e.key)) {
      const d=e.key==='ArrowLeft'?-1:1;
      let k=selected<0?(d===1?-1:0):selected;
      for(let i=0;i<list.length;i++){
        k=(k+list.length+d)%list.length;
        if(opts.includes('d'+list[k])){selected=k;tip='';render();break}
      }
    } else return;
    e.preventDefault();
  });
  function away() {
    if(s&&s.phase!=='end'&&!modal)pause();
    else if(modal==='help'&&s)back='paused';
  }
  window.addEventListener('blur',away);
  window.addEventListener('arcade-pause',away);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)away()});
  read();menu();
})();
