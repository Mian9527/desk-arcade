'use strict';
(() => {
  const E=Tianma, $=id=>document.getElementById(id), app=$('app');
  const names=['你','柳姨','阿津','海叔'];
  const verbs={open:'明杠',closed:'暗杠',pong:'碰',add:'加杠',drop:'打',pass:'过',win:'自摸和'};
  const key='tianma.v1.';
  const sessions={};
  globalThis.window?.ArcadeSolo?.track?.('tiles',()=>state);
  globalThis.ArcadeTable?.watch(()=>({state:state,engine:E,names:names}));
  let state,mode='menu',table='jin',limit=1,back='menu',answer,sorted=false;
  let timer,selected=-1,tip='',sound=true,fast=false,audio,storageFailed=false;
  function warn(msg){$('warning').textContent=msg}
  function unavailable(){
    storageFailed=true;
    warn('无法读写本地存档，本页内仍可续玩。');
  }
  try {
    sound=localStorage.getItem(key+'sound')!=='off';
    fast=localStorage.getItem(key+'speed')==='fast';
    for(const n of [1,8]) {
      const raw=localStorage.getItem(key+n);
      if(raw===null) continue;
      const s=E.decode(raw);
      if(s?.limit===n) sessions[n]=s;
      else warn('已忽略损坏的 '+n+' 盘存档，可重新开桌。');
    }
  } catch {unavailable()}
  function write(k,value) {
    try {localStorage.setItem(key+k,value)}
    catch {unavailable()}
  }
  function save(){
    sessions[state.limit]=state;
    write(state.limit,E.encode(state));
  }
  function chime(kind) {
    if(!sound) return;
    try {
      audio ||= new AudioContext();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
      const notes=kind==='win'?[392,494,587,784]:kind==='draw'?[335]:kind==='select'?[660]:kind==='drop'?[250,153]:[440,587];
      notes.forEach((hz,i)=>{
        const o=audio.createOscillator(),g=audio.createGain();
        const at=audio.currentTime+i*(kind==='drop'?.038:.105);
        o.type=kind==='drop'?'triangle':'sine';
        o.frequency.setValueAtTime(hz,at);
        o.frequency.exponentialRampToValueAtTime(hz*(kind==='drop'?.43:1),at+.08);
        g.gain.setValueAtTime(.001,at);
        g.gain.exponentialRampToValueAtTime(.085,at+.007);
        g.gain.exponentialRampToValueAtTime(.001,at+(kind==='win'?.45:.135));
        o.connect(g).connect(audio.destination); o.start(at); o.stop(at+.5);
      });
    } catch {}
  }
  const num=v=>v>0?'+'+v:String(v);
  const btn=(act,title,cls='',off=false,label='')=>'<button data-do="'+act+'" class="'+cls+'"'+(label?' aria-label="'+label+'"':'')+(off?' disabled':'')+'>'+title+'</button>';
  const handNo=s=>s.history.length+Number(s.phase!=='over');
  const round=s=>'第 '+handNo(s)+' / '+s.limit+' 盘';
  function face(t,w=false) {
    const inner=window.MJTiles.face(E.name(t));
    return '<span class="face mj-stone ' +(w?' wild':'')+'" role="img" aria-label="'+E.name(t)+(w?' 混儿':'')+'">'+inner+'</span>';
  }
  const line=(cards,w=[])=>cards.map(t=>face(t,w.includes(t))).join('');
  function menu() {
    const saved=[1,8].map(n=>sessions[n]).filter(Boolean);
    return '<div class="landing"><section class="hero"><div class="intro">'+
      '<div class="eyebrow">海河牌社　/　四人自摸</div><h1>天津麻将</h1>'+
      '<p>翻混儿，等五万。今夜谁能捉条龙？</p></div></section>'+
      '<section class="setup"><div class="sect"><b>选张桌子</b><span>你 ＋ 三位电脑牌友</span></div>'+
      '<div class="tabs">'+Object.entries(E.tables).map(([id,r])=>btn('rule:'+id,r.name,table===id?'chosen':'')).join('')+'</div>'+
      '<p class="detail">'+E.tables[table].detail+'</p>'+
      '<div class="launch">'+btn('new:1','开一盘','gold')+btn('new:8','八盘联赛','ice')+'</div>'+
      '<p class="muted">四副一将 · 只碰杠不吃 · 本地自动续存</p>'+
      (saved.length?'<div class="saved">'+saved.map(s=>btn('load:'+s.limit,'<span>'+E.tables[s.rule].name+'　'+round(s)+'</span><b>'+(s.phase==='over'?'查看结算':'继续对局')+' ›</b>')).join('')+'</div>':'')+'</section></div>';
  }
  function header() {
    $('sound').textContent=sound?'音效开':'音效关';
    $('speed').textContent=fast?'快速':'常速';
    $('speed').hidden=$('pause').hidden=mode!=='game';
    $('help').hidden=mode==='ask';
    $('help').textContent=mode==='rules'?'返回':'玩法';
  }
  function show(next) {
    clearTimeout(timer);
    mode=next;
    header();
    window.ArcadeSolo?.active(mode==='game');
    if(mode==='game') {renderBoard(); schedule(); return}
    if(mode==='menu') app.innerHTML=menu();
    if(mode==='rules') {
      app.innerHTML=$('rules').innerHTML;
      app.querySelector('.sample').innerHTML=line([0,1,2,3,4,5,6,7,8,10,10,10,27,27]);
      app.querySelector('.variants').innerHTML=Object.values(E.tables).map(r=>'<p><b>'+r.name+'</b>　'+r.detail+'</p>').join('');
      window.ArcadeSolo?.guide?.('#app article>h2');
    }
    if(mode==='over') app.innerHTML=results();
    if(mode==='pause') app.innerHTML='<section class="card"><div class="eyebrow">'+E.tables[state.rule].name+'　/　'+round(state)+'</div><h2>歇一会儿</h2><p>'+
      (storageFailed?'进度暂留在本页':'本桌已自动保存')+'</p>'+btn('resume','继续游戏','gold')+btn('restart','重新开桌')+btn('menu','回到菜单')+'</section>';
    if(mode==='ask') app.innerHTML='<section class="card"><h2>重新洗牌？</h2><p>将覆盖原有的 '+limit+' 盘进度，积分从零开始。</p>'+btn('confirm','确认开桌','gold')+btn('cancel','保留原桌')+'</section>';
    window.scrollTo(0,0);
  }
  function schedule() {
    const s=state;
    if(s.turn===0&&s.phase!=='take') return;
    const ms=s.phase==='take'?260:s.phase==='claim'?400:570;
    timer=setTimeout(()=>{
      if(mode!=='game'||s!==state) return;
      if(document.hidden) return pause();
      play(s.phase==='take'?'draw':E.advise(E.view(s)));
    },fast?Math.round(ms*.29):ms);
  }
  function play(move) {
    E.step(state,move);
    selected=-1;tip='';sorted=false;
    save();
    chime(move.split(':')[0]);
    show(state.phase==='over'?'over':'game');
  }
  function order() {
    const hand=state.seats[0].hand.slice();
    // take() appends the physical draw. Stable sorting keeps it last among equals.
    const drawn=state.turn===0&&state.phase==='play'&&['draw','kong'].includes(state.from);
    const top=drawn?hand.at(-1):null;
    if(drawn&&!sorted) hand.pop();
    const weight=t=>sorted&&state.wild.includes(t)?t-40:t;
    hand.sort((a,b)=>weight(a)-weight(b));
    if(drawn&&!sorted) hand.push(top);
    return {hand,drawIndex:drawn?hand.lastIndexOf(top):-1};
  }
  function melds(p) {
    return p.melds.map(m=>'<span class="meld">'+verbs[m.kind]+' '+E.name(m.tile)+'</span>').join('');
  }
  function seat(i) {
    const s=state,p=s.seats[i],active=s.turn===i;
    const latest=s.log[0];
    return '<div class="seat'+(active?' active':'')+'"><div class="who"><b>'+
      (s.dealer===i?'<em>庄</em>':'')+names[i]+'</b><span>'+num(s.totals[i])+' 分</span>'+
      '<small>'+p.hand.length+' 张</small></div><div class="flow"><div class="melds">'+(p.barred?'<span class="meld">小相公</span>':'')+melds(p)+'</div>'+
      '<div class="river">'+(p.lastOut?.length?'<span class="seat-discard" data-front="'+i+'" aria-label="最近出牌">'+ p.lastOut.map(t=>face(t)).join('')+'</span>':'')+''+(p.river.map((t,j)=>'<span class="chip mj-stone' +(latest?.kind==='drop'&&latest.by===i&&j===p.river.length-1?' hot':'')+'" role="img" aria-label="'+E.name(t)+'">'+window.MJTiles.face(E.name(t))+'</span>').join('')||'<span class="blank">尚未出牌</span>')+'</div></div></div>';
  }
  function prompt(v,hand) {
    const s=state, i=s.turn;
    if(i||s.phase==='take') return names[i]+(s.phase==='take'?' 摸牌中…':s.phase==='claim'?' 正在考虑碰杠…':' 正在选牌…');
    if(s.phase==='claim') return (tip?tip+'　':'')+names[s.last.by]+'打出'+E.name(s.last.tile)+'，可选择响应。';
    const win=E.outcome(s);
    if(win?.legal) return win.factors.join(' · ')+'，可和 '+win.points+' 番！';
    if(hand.every(t=>s.wild.includes(t))) return '仅剩混儿且不能和，须打混，本盘算小相公。';
    if(s.seats[0].barred) return '小相公 · 本盘只能继续出牌或开杠，不能和牌。';
    const prefix=win?win.reason+'。':'';
    if(selected>=0) {
      const t=hand[selected], choices=E.waits(v,t);
      let str=(tip||'拟打')+' '+E.name(t)+'　';
      if(!choices.length) return prefix+str+'未听，优先保留对子和连张。';
      const count=choices.reduce((a,r)=>a+r.left,0);
      return str+'听 '+choices.length+' 种 / 未见 '+count+' 张　'+choices.map(r=>E.name(r.tile)+r.points+'番').join('、');
    }
    return prefix+(tip|| (s.from==='pong'?'碰后请出一张。':'点牌预览听口，再点一次出牌。金角混儿不可打。'));
  }
  function renderBoard() {
    const s=state, own=!s.turn&&s.phase!=='take', v=own?E.view(s):null;
    const {hand,drawIndex}=order(), a=v?.choices||[], last=s.log[0];
    const center=last?'<div class="latest">'+face(last.tile)+'<div><small>'+names[last.by]+' · '+verbs[last.kind]+'</small><b>'+E.name(last.tile)+'</b></div></div>':
      '<div class="latest">'+face(s.flip)+'<div><small>翻牌</small><b>'+E.name(s.flip)+'</b></div></div>';
    let actions='';
    if(own) {
      actions+=btn('hint','提示','quiet');
      actions+=a.filter(x=>!x.startsWith('drop:')).map(x=>{
        const [kind,t]=x.split(':');
        return btn('move:'+x,verbs[kind]+(t===undefined?'':' '+E.name(+t)),kind==='win'?'win':kind==='pass'?'':'ice');
      }).join('');
      if(s.phase==='play') actions+=btn('discard','出牌','gold',selected<0);
    } else actions+='<span class="thinking">等待牌友</span>';
    app.innerHTML='<section class="board"><div class="strip"><b>'+E.tables[s.rule].name+'　'+round(s)+'</b><span>'+E.tables[s.rule].min+' 番起和　·　活墙 <b>'+s.wall.length+'</b>　底 '+s.reserve.length+'</span></div>'+
      '<div class="felt"><div class="rivers">'+[1,2,3,0].map(seat).join('')+'</div>'+
      '<aside><div class="mixed"><small>混儿 · 首张为翻牌</small><div>'+line(s.wild)+'</div></div>'+
      center+'<div class="history">'+s.log.slice(1,4).map(o=>'<span>'+names[o.by]+' '+verbs[o.kind]+' '+E.name(o.tile)+'</span>').join('')+'</div></aside></div>'+
      '<div class="rack"><div class="control"><b>'+(own?(s.phase==='claim'?'可碰杠':'轮到你'):'牌局中')+'</b><div>'+btn('sort','理牌')+actions+'</div></div>'+
      '<div class="prompt" aria-live="polite">'+prompt(v,hand)+'</div>'+
      '<div class="hand">'+hand.map((t,j)=>{
        const w=s.wild.includes(t),fresh=j===drawIndex;
        const label=E.name(t)+(w?' 混儿':'')+(fresh?' 新摸':'')+(selected===j?' 已选中':'');
        return btn('tile:'+j,face(t,w),'tile'+(fresh?' drawn':'')+(selected===j?' selected':''),!a.includes('drop:'+t),label);
      }).join('')+'</div></div></section>';
  }
  function results(){
    globalThis.ArcadeShowdown?.solo(state,E,names,{tiles:true});
    const s=state,r=s.result,win=r.winner,p=s.seats[win],done=s.history.length===s.limit;
    const high=Math.max(...s.totals),leaders=names.filter((_,i)=>s.totals[i]===high);
    let recap='';
    if(p) {
      const h=r.handScore;
      recap='<div class="summary"><b>'+h.factors.join('　')+' ＝ '+h.points+' 番</b>'+
        '<p>自摸 '+E.name(p.hand.at(-1))+' · 每家给 '+r.points+' 分　/　混儿 '+s.wild.map(E.name).join('、')+'</p>'+
        '<div class="sample">'+line(p.hand,s.wild)+'</div><div class="melds">'+melds(p)+'</div>'+
        '<div class="splits">代入混儿后　'+h.groups.map(g=>'<span>'+g.map(E.name).join('')+'</span>').join('')+'</div></div>';
    }
    return '<section class="settle"><div class="eyebrow">'+E.tables[s.rule].name+'　/　'+round(s)+'</div><h2>'+
      (p?names[win]+'自摸和':'荒牌')+'</h2>'+recap+
      '<table><thead><tr><th>牌友</th><th>和分</th><th>杠净分</th><th>本盘分</th><th>累计分</th></tr></thead><tbody>'+
      names.map((n,i)=>'<tr><td>'+(r.dealer===i?'庄 · ':'')+n+'</td><td>'+num(r.main[i])+'</td><td>'+num(r.side[i])+'</td><td>'+num(r.delta[i])+'</td><td>'+num(s.totals[i])+'</td></tr>').join('')+'</tbody></table>'+
      '<p class="muted">'+(r.cancel?'黄庄黄杠，本盘杠分取消。':r.kongs.some(Boolean)?'每家应付的杠分　'+s.seats.map((seat,i)=>seat.melds.filter(m=>m.kind!=='pong').map(m=>names[i]+verbs[m.kind]+E.name(m.tile)+' '+(m.kind==='closed'?2:1)).join('、')).filter(Boolean).join(' · '):'本盘无人开杠')+'</p>'+
      '<h3>'+(done?(leaders.length===4?'全桌平分':leaders.join('、')+(leaders.length>1?'并列':'')+(s.limit===1?'本盘领先':'联赛夺冠')):names[r.next]+(r.next===r.dealer?'连庄':'接庄'))+'</h3>'+
      (s.history.length>1?'<details><summary>逐盘积分</summary>'+s.history.map((x,i)=>'<p>'+(i+1)+' · '+(names[x.winner]||'荒牌')+'　'+x.delta.map((d,j)=>names[j]+num(d)).join('　')+'</p>').join('')+'</details>':'')+
      '<div class="launch">'+(done?btn('again','再来一桌','gold'):btn('next','下一盘','gold'))+btn('menu','回到菜单')+'</div></section>';
  }
  function pause() {if(mode==='game') show('pause')}
  function fresh() {
    selected=-1; tip=''; sorted=false;
    state=E.start(table,limit);
    save();chime('start');show('game');
  }
  function request(n) {
    limit=n;
    answer=mode;
    if(sessions[n]) show('ask');
    else fresh();
  }
  function confirmLeave(link) {
    const dialog=$('leave');
    if(dialog.open) return;
    dialog.querySelector('p').textContent=storageFailed&&link
      ?'离开本页将丢失未保存的进度。'
      :'离开将中断当前对局，可从单人菜单继续。';
    dialog.returnValue='';
    dialog.onclose=()=>{
      if(dialog.returnValue!=='leave') return;
      if(link) location.assign(link.href);
      else show('menu');
    };
    dialog.showModal();
  }
  function act(token) {
    const [kind,arg]=token.split(':');
    if(kind==='sound') {
      sound=!sound;write('sound',sound?'on':'off');header();chime('select');return;
    }
    if(kind==='help'||kind==='back') {
      if(mode==='rules') {show(back); $('help').focus({preventScroll:true})}
      else if(mode!=='ask') {back=mode;show('rules')}
      return;
    }
    if(kind==='menu') return mode==='pause'?confirmLeave():show('menu');
    if(mode==='menu') {
      if(kind==='rule'){table=arg;app.innerHTML=menu();chime('select')}
      if(kind==='new') request(+arg);
      if(kind==='load'){
        state=sessions[arg]; table=state.rule;limit=state.limit;
        selected=-1;tip='';sorted=false;
        show(state.phase==='over'?'over':'game');
      }
      return;
    }
    if(mode==='ask') return kind==='confirm'?fresh():show(answer);
    if(mode==='pause') {
      if(kind==='resume') show('game');
      if(kind==='restart'){table=state.rule;request(state.limit)}
      return;
    }
    if(mode==='over'){
      if(kind==='next'&&E.actions(state).includes('next')) play('next');
      if(kind==='again'){table=state.rule;limit=state.limit;fresh()}
      return;
    }
    if(mode!=='game') return;
    if(kind==='speed') {fast=!fast;write('speed',fast?'fast':'normal');header();return}
    if(kind==='pause') return pause();
    if(kind==='sort'){sorted=true;selected=-1;tip='';renderBoard();return}
    if(state.turn||state.phase==='take') return;
    const {hand}=order(), v=E.view(state);
    if(kind==='move'){
      const m=token.slice(5);
      if(v.choices.includes(m)) play(m);
      else app.querySelector('.prompt').textContent='当前不能'+verbs[arg]+'，请按可用操作继续。';
    } else if(kind==='discard'||kind==='tile'&&selected===+arg) {
      if(selected<0) {
        app.querySelector('.prompt').textContent=state.phase==='claim'?'请先选择碰、杠或过。':'请先选一张可打的牌。';
        return;
      }
      const m='drop:'+hand[selected];
      if(v.choices.includes(m)) play(m);
    } else if(kind==='tile'&&v.choices.includes('drop:'+hand[arg])){
      selected=+arg;tip='';chime('select');renderBoard();
    } else if(kind==='hint'){
      const [move,t]=E.advise(v).split(':');
      selected=move==='drop'?hand.indexOf(+t):-1;
      tip='建议'+verbs[move]+(t&&move!=='drop'?E.name(+t):'');
      chime('select');renderBoard();
    }
  }
  document.addEventListener('click',e=>{
    // The shared table guards its live board. Pause replaces that board.
    if((mode==='pause'||mode==='ask'&&answer==='pause')&&!e.defaultPrevented&&
       !e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey&&e.button===0) {
      const link=e.target.closest?.('header a');
      if(link){e.preventDefault();confirmLeave(link);return}
    }
    const b=e.target.closest?.('button[data-do]');
    if(b&&(app.contains(b)||b.closest('header')===document.querySelector('body > header'))) act(b.dataset.do);
  });
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.repeat||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||
      e.target.closest?.('#arcade-chat,dialog,input,select,textarea,[contenteditable],a,summary')||document.querySelector('dialog[open]')) return;
    if(mode!=='game'||(e.target.closest?.('button')&&['Space','Enter'].includes(e.code))) return;
    if(e.code==='Escape'){e.preventDefault();pause();return}
    if(state.turn||state.phase==='take') return;
    if(['ArrowLeft','ArrowRight'].includes(e.code)) {
      if(state.phase!=='play') return;
      const {hand}=order(),d=e.code==='ArrowLeft'?-1:1;
      if(selected<0) selected=d===1?-1:0;
      for(let i=0;i<hand.length;i++) {
        selected=(selected+hand.length+d)%hand.length;
        if(E.actions(state).includes('drop:'+hand[selected])) break;
      }
      if(!E.actions(state).includes('drop:'+hand[selected])) selected=-1;
      tip='';e.preventDefault();renderBoard();return;
    }
    const action={KeyH:'hint',KeyW:'move:win',KeyP:'move:pong',Space:'move:pass',Enter:'discard'}[e.code];
    if(action){e.preventDefault();act(action)}
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()});
  show('menu');
})();
