'use strict';
(() => {
  const E=Qilu, $=id=>document.getElementById(id);
  const {seats,names,label}=E;
  const home=$('home'),board=$('play'),shade=$('shade'),panel=shade.firstElementChild;
  const key='qilu.table.v1.';
  const button=(action,text,cls='')=>`<button class="${cls}" data-do="${action}">${text}</button>`;
  const signed=n=>n>0?'+'+n:String(n);
  const warning=msg=>$('warning').textContent=msg;
  function read(k){
    try{return localStorage.getItem(key+k)}catch{warning('无法读取本机存档，仍可游玩。');return null}
  }
  function write(k,v){
    try{localStorage.setItem(key+k,v)}catch{warning('本机拒绝写入，离开页面后本次进度将丢失。')}
  }
  const saves={};
  for(const n of [1,8]){
    const s=read(n);
    if(s){
      saves[n]=E.restore(s);
      if(!saves[n])warning('已忽略损坏的'+n+'局存档，可重新开局。');
    }
  }
  globalThis.window?.ArcadeSolo?.track?.('tiles',()=>g);
  globalThis.ArcadeTable?.watch(()=>({state:g,engine:E,names:names}));
  let g=null,city='ji',opts={ji:{},qing:{},yan:{}},mode='home',overlay='',timer;
  let selected=-1,msg='',suggestion=-1,moves=[],tidy=true,fast=false;
  let sound=read('sound')!=='off',audio;
  function chime(notes=[620],length=.09){
    if(!sound)return;
    try{
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended')audio.resume();
      notes.forEach((freq,i)=>{
        const t=audio.currentTime+.085*i,o=audio.createOscillator(),amp=audio.createGain();
        o.type='triangle';o.frequency.setValueAtTime(freq,t);
        o.frequency.exponentialRampToValueAtTime(freq*.91,t+length);
        amp.gain.setValueAtTime(.0001,t);amp.gain.linearRampToValueAtTime(.12,t+.006);
        amp.gain.exponentialRampToValueAtTime(.0001,t+length);
        o.connect(amp).connect(audio.destination);o.start(t);o.stop(t+length);
      });
    }catch{}
  }
  function status(){
    window.ArcadeSolo?.active(mode==='play'&&!overlay);
    $('pause').hidden=mode!=='play';
    $('sound').textContent=sound?'音效开':'音效关';
    $('brand').textContent=g?g.r.name+' · 第 '+(g.history.length+Number(!g.result))+' / '+g.total+' 局':'齐鲁牌社';
    home.hidden=mode!=='home';board.hidden=mode==='home';
    shade.hidden=!overlay;
    home.inert=board.inert=document.querySelector('header').inert=!!overlay;
  }
  const desc={
    ji:'二五八将 · 补花 · 三口承包',
    qing:'扣听 · 飘胡 · 翻混',
    yan:'明暗楼 · 杠留尾 · 胡家坐庄'
  };
  function summary(r){
    return (r.flowers?'144 张，自动补花':'136 张，无花')+'。'+(r.eyes?'普通胡必须用二、五、八作将。':'普通胡任意对子作将。')+
      ({ji:'余牌至少 16 张可亮手明楼，只许自摸，胜分翻倍。点炮包三份。',
        qing:'首次出牌可扣听，锁牌暗手，胜分翻倍。'+(r.wild?'翻牌的下一张为混，有混仅自摸。':'无混牌。')+(r.float?'带飘摸到底。':'留尾 14 张，四杠荒庄。')+'点炮付一份。',
        yan:'暗楼可接炮，明楼亮手只自摸，得失均翻倍。点炮付两份。'}[r.city]);
  }
  function menu(){
    clearTimeout(timer);mode='home';g=null;overlay='';status();
    const r=E.rules(city,opts[city]);
    const options={ji:[],qing:[['wild','带混'],['float','带飘'],['eyes','二五八将']],yan:[['flowers','补花'],['eyes','二五八将']]}[city];
    home.innerHTML=`<div class="welcome">
      <div class="kicker">山 海 之 间　 /　四 人 桌</div>
      <h1>山东麻将</h1><p>一人对三家电脑　·　家庭娱乐积分</p>
      <div class="cities">${Object.keys(E.cities).map(c=>button('city-'+c,`<b>${E.cities[c].name}</b><small>${desc[c]}</small>`,city===c?'on':'')).join('')}</div>
      <div class="choices">${options.length?options.map(([k,l])=>button('opt-'+k,(r[k]?'✓ ':'○ ')+l,r[k]?'on':'')).join(''):'<span>泉城茶桌　 /　七墩留尾</span>'}</div>
      <div class="summary">${summary(r)}</div>
      <div class="start">${button('new-1','开一局','gold')+button('new-8','八局联赛')}</div>
      <div class="saves">${[1,8].map(n=>{
        const s=saves[n];
        if(!s)return '';
        const done=s.history.length===n;
        return button('load-'+n,(done?'看战报':'继续')+' · '+s.r.name+(n===1?'单局':'联赛 '+Math.min(n,s.history.length+1)+'/8'));
      }).join('')||'单局与联赛独立自动存档'}</div>
      <small>民间玩法选编　·　分值与部分细节采用本作桌规</small>
    </div>`;
  }
  function popup(type,title,content,controls){
    clearTimeout(timer);overlay=type;status();
    panel.innerHTML=`<h2 id="title">${title}</h2>${content}<footer>${controls}</footer>`;
    panel.scrollTop=0;panel.focus({preventScroll:true});
  }
  function help(){
    const r=g?.r||E.rules(city,opts[city]);
    popup('help','山东麻将 · 玩法',`<p class="accent">${r.name}桌　${summary(r)}</p>
    <h3>凑四组，留一对</h3>
    <div class="demo">${[0,1,2,12,13,14,27,27,27,19,19,19,7,7].map((t,i)=>face(t,[3,6,9,12].includes(i)?'gap':'')).join('')}</div>
    <p>同门连号三张叫顺子，三张相同叫刻子。字牌不连号。上图是两顺两刻配八万将。四张同牌开杠也算一组，杠后从尾补摸。七对、十三幺另胡，不限将。</p>
    <p>你先坐庄，自动摸牌。点一张预览，再点同张或“打出”，点“取消选牌”可收回选择。右端分开的牌是新摸牌。键盘 ← → 选牌，回车打出，H 提示，空格过，Esc 暂停。报听须另点按钮，锁牌后只能摸打或胡。听口按已见牌估算，余张包含别人手里和牌尾。</p>
    <p>只有下家可吃。各家都可碰或杠。胡优先，其次碰杠，最后吃，同级从下家起截胡。碰后摸到第四张可补杠，别人可抢胡。未报听也能胡。</p>
    <h3>三地桌规</h3>
    <p><b>济南</b>　144 张，七墩留尾。二五八将。明楼须余墙至少 16 张，亮手、自摸翻倍。点炮付三份，抢杠按自摸分摊。同一家供给赢家三组时由其包三份。庄胜连庄，否则轮庄。</p>
    <p><b>青岛</b>　136 张。首次出牌可扣听，不亮手，胡牌翻倍。混（会牌）按万筒条各自九回一、东南西北与中发白各自循环。翻牌不摸。混只在手里百搭，不可吃碰杠或接混，手中有混只许自摸。四混自摸成满混。放过接炮，在自己再出牌前不能接炮。</p>
    <p>带飘摸到底，关掉则连翻牌共留 14 张，第四杠补摸未胡即荒庄。两种均将可摸的最后四张各分一张，只可自摸或过。飘胡指碰碰胡。点炮付一份，庄胜或荒庄连庄，否则轮庄。</p>
    <p><b>烟台</b>　默认 136 张，留 14 张，每明杠再留 2 张、暗杠 4 张。暗楼即不亮手，可接炮。明楼亮手限自摸，得失翻倍。点炮付两份。赢家接庄，荒庄有杠轮庄、无杠连庄。</p>
    <h3>本作积分约定</h3>
    <p>自摸三家各付一份，抢补杠除济南外算点炮。每份先加再乘，只计赢家的花杠。平胡 1，碰碰胡或七对 2，七对每组实四张再翻倍。十三幺青岛 2、其余 8，满混 8。清一色或字一色青岛加 2、其余加 5，混一色仅济南、烟台加 2，混牌不定色。花每张 1，明杠 1、暗杠 2，济南字杠另加 1。未副露首摸自摸加 5。</p>
    <p>杠开、花开、四副大吊车、平胡暗一条龙、烟台门清自摸、海底捞分别 ×2。海底按济南末摸、青岛分张前一摸、烟台末四摸。荒庄零分，济南或青岛下局翻倍，连荒最高 ×8。联赛八局总分最高获胜，可并列。</p>
    <p>各地民间版本有别。这里用家庭积分简化结算，不含跑分、扭牌、多响、吃吐限制。可选项仅影响新局。</p>`,button('back','知道了','gold'));
    window.ArcadeSolo?.guide?.('#title');
  }
  function face(t,cls=''){
    if(t<0)return '<span class="tile mj-stone back"></span>';
    const content=window.MJTiles.face(label(t));
    return `<span role="img" title="${label(t)}" aria-label="${label(t)}" class="tile mj-stone ${cls} ${t===g?.wild?'joker':''}">${content}</span>`;
  }
  const faces=tiles=>tiles.map(t=>face(t)).join('');
  function sets(p,hide){
    return p.melds.map(m=>`<span title="${m.kind}" class="set">${faces(hide&&m.kind==='暗杠'?[-1,-1,-1,-1]:m.tiles)}</span>`).join('');
  }
  function seat(i){
    const p=g.p[i],open=p.locked&&g.r.city!=='qing';
    const recent=p.river;
    const mark=g.last&&!g.last.rob&&g.last.from===i;
    const backs=Array(p.hand.length).fill(-1);
    return `<section class="seat seat${i} ${g.actor===i?'turn':''}">
      <div class="name"><b>${'东南西北'[(i+4-g.dealer)%4]}　${names[i]}</b>${i===g.dealer?'<em>庄</em>':''}
      ${p.locked?'<em>'+g.r.lock+'</em>':''}${p.flowers.length?'<small title="'+p.flowers.map(label).join(' ')+'">花'+p.flowers.length+'</small>':''}
      <span>${signed(g.scores[i])}</span></div>
      ${i?`<div class="backs ${open?'reveal':''}">${faces(open?E.sorted(p.hand):backs)}${sets(p,true)}</div>`:''}
      <div class="river">${(p.lastOut?.length?'<span class="seat-discard" data-front="'+i+'" aria-label="最近出牌">'+ p.lastOut.map(t=>face(t)).join('')+'</span>':'')}${recent.map((t,j)=>face(t,mark&&j===recent.length-1?'fresh':'')).join('')}</div>
    </section>`;
  }
  function handTiles(){
    const h=g.p[0].hand.slice();
    const drawn=g.actor===0&&g.phase==='play'&&g.drawn>=0?h.pop():-1;
    const list=tidy?E.sorted(h):h;
    if(drawn>=0)list.push(drawn);
    return list;
  }
  function hand(){
    const list=handTiles();
    return list.map((t,i)=>{
      const enabled=moves.some(x=>x.k==='打'&&x.t===t);
      const draw=g.drawn>=0&&g.actor===0&&i===list.length-1;
      return `<button class="card ${selected===i?'chosen':''} ${draw?'draw':''}" data-do="tile-${i}" aria-label="${label(t)}${draw?' 新摸':''}" ${enabled?'':'disabled'}>${face(t)}</button>`;
    }).join('');
  }
  function waitText(h){
    const v=E.view(g,0),arr=E.outs(v,h);
    if(!arr.length)return '';
    const self=h.includes(g.wild)||(g.p[0].locked&&g.r.city!=='qing');
    return (self?'限自摸 · ':'')+'听 '+arr.map(x=>label(x.t)+'×'+x.n).join('　');
  }
  function controls(){
    const t=handTiles()[selected];
    const play=moves.findIndex(x=>x.k==='打'&&x.t===t);
    const extra=moves.map((x,i)=>{
      if(x.k==='打'||(x.k===g.r.lock&&x.t!==t))return '';
      const txt=x.k==='吃'?'吃 '+label(x.start)+'–'+label(x.start+2):x.k==='过'?'过':x.k+' '+label(x.t);
      return button('move-'+i,txt,(suggestion===i?'suggest ':'')+(['自摸','胡'].includes(x.k)?'gold':''));
    }).join('');
    let tip=msg;
    if(t!=null){
      const wait=waitText(E.without(g.p[0].hand,t));
      tip+=(tip?'　':'')+'选中 '+label(t)+(wait?'　'+wait:'');
    }else if(!tip){
      if(g.phase==='claim'&&g.actor===0)tip=names[g.last.from]+(g.last.rob?'要补杠 ':'打出 ')+label(g.last.t)+'，是否响应？';
      else if(g.actor===0)tip=g.split?'末四张 · 分张只可自摸或过':g.p[0].locked?'已'+g.r.lock+' · 只能摸打或胡牌':'点牌预览听口，再点同张打出。'+(moves.some(x=>x.k===g.r.lock)?' 可报'+g.r.lock+'！':'');
      else tip=waitText(g.p[0].hand)||names[g.actor]+' 正在看牌…';
    }
    return `<div class="notice" role="status">${tip}</div>
      <div class="actions">${button('sort',tidy?'摸牌序':'理牌')}
      ${moves.length?button('hint','提示'):''}${selected>=0?button('clear','取消选牌'):''}${extra}
      ${moves.some(x=>x.k==='打')?`<button class="gold" data-do="move-${play}" ${play<0?'disabled':''}>打出${play<0?'':' '+label(t)}</button>`:''}</div>
      <div class="hand">${hand()}</div>`;
  }
  function render(){
    status();
    moves=g.actor===0?E.legal(g):[];
    board.innerHTML=`<div class="bar">
      ${button('record','牌河 · 记录')}
      <span>${g.r.eyes?'二五八将':'任意将'} · ${g.r.lock}${g.r.city==='qing'?(g.r.float?' · 带飘':' · 留尾'):''}${g.multi>1?' · ×'+g.multi:''}</span>
      ${button('speed',fast?'快速':'常速')}
      </div>
      <div class="felt">
      ${seats.map(seat).join('')}
      <div class="center">
       <div class="compass"><small>可摸</small><b>${E.left(g)}</b><small>留 ${E.reserve(g)+(g.indicator>=0?1:0)}</small></div>
       <div class="event">${g.wild>=0?`<div class="indicator">翻 ${face(g.indicator)}　混 ${face(g.wild)}</div>`:''}
       <strong>${g.log[0]}</strong><small>${g.split?'末四分张':g.actor===0?'轮到你':names[g.actor]+' 行动中'}</small></div>
      </div></div>
      <div class="rack">${sets(g.p[0],false)}${faces(g.p[0].flowers)}</div>
      <div id="controls">${controls()}</div>`;
  }
  function record(){
    popup('record','牌河与记录',g.p.map((p,i)=>`<h3>${names[i]}　·　${p.river.length} 张</h3>
      <div class="demo">${faces(p.river)||'尚未弃牌'}</div><div class="demo">${sets(p,i!==0)}${faces(p.flowers)}</div>`).join('')+
      '<h3>最近行动</h3><p>'+g.log.join('　 /　 ')+'</p>',button('back','回到牌桌','gold'));
  }
  function end(){
    globalThis.ArcadeShowdown?.solo(g,E,names,{tiles:true});
    mode='end';
    const b=g.result,a=b.winner,done=g.history.length===g.total;
    const first=seats.filter(i=>g.scores[i]===Math.max(...g.scores));
    const head=a<0?b.how:(a===0?'你赢了':names[a]+'胡牌')+' · '+b.how+' '+label(b.tile);
    const text=a<0?'<p>无人胡牌，本局零分。</p>':`<div class="demo win">${sets(g.p[a],false)}${faces(E.sorted(b.hand.slice(0,-1)))}${face(b.tile,'gap fresh')}</div>
      <p>${b.items.map(([k,n])=>k+' '+n).join(' ＋ ')}　${b.times.map(([k,n])=>k+' ×'+n).join('　')}</p>
      <p class="accent">每份 ${b.unit} 分　·　${b.reason.join('，')}</p>`;
    popup('end',head,text+`<table><thead><tr><th>得分（分）</th>${names.map(n=>'<th>'+n+'</th>').join('')}</tr></thead><tbody>
      ${g.history.map((x,i)=>`<tr><td>${i===g.history.length-1?'本局':i+1} · ${x.how}</td>${x.delta.map(n=>'<td>'+signed(n)+'</td>').join('')}</tr>`).join('')}
      <tr class="accent"><th>累计（分）</th>${g.scores.map(n=>'<th>'+signed(n)+'</th>').join('')}</tr></tbody></table>
      ${done&&g.total>1?'<h3>联赛冠军　'+first.map(i=>names[i]).join('、')+'</h3>':''}`,
      button('menu','返回选桌')+button(done?'again':'next',done?'再来一场':'下一局','gold'));
  }
  function loop(){
    clearTimeout(timer);
    if(overlay||mode!=='play')return;
    if(g.result){board.replaceChildren();return end()}
    render();
    if(g.actor!==0)timer=setTimeout(()=>{
      if(!overlay&&mode==='play')act(E.advice(E.view(g),E.legal(g)).index);
    },fast?185:600);
  }
  function sync(){
    saves[g.total]=g;write(g.total,E.encode(g));
    selected=suggestion=-1;msg='';overlay='';mode='play';
    loop();
  }
  function act(index){
    if(!Number.isInteger(index)||!E.legal(g)[index])return;
    const k=E.legal(g)[index].k;
    E.step(g,index);
    if(g.result)chime(g.result.winner===0?[523,659,784,1046]:[494,392,330],.24);
    else if(k!=='过')chime(k==='打'?[405]:[540,760]);
    sync();
  }
  function start(n,r){
    g=E.game(r.city,n,crypto.getRandomValues(new Uint32Array(1))[0],r);
    tidy=true;chime([392,523,659],.13);sync();
  }
  function pause(){
    if(mode!=='play'||overlay)return;
    popup('pause','牌局已暂停','<p>'+summary(g.r)+'</p><p>进度自动保存在这台设备上。返回选桌可切换桌规。</p>',
      button('leave','返回选桌')+button('restart','重新开局')+button('resume','继续游戏','gold'));
  }
  function back(){
    if(overlay==='end')return;
    if(overlay==='help'){
      overlay='';
      if(mode==='play')loop();
      else status();
      document.querySelector('[data-do="help"]').focus({preventScroll:true});
      return;
    }
    if(overlay==='pause'||overlay==='record'){overlay='';loop();return}
    overlay='';
    if(mode==='home')menu();
    else pause();
  }
  function refresh(){
    $('controls').innerHTML=controls();
  }
  function select(i){
    const t=handTiles()[i],index=moves.findIndex(x=>x.k==='打'&&x.t===t);
    if(index<0)return;
    if(selected===i)return act(index);
    suggestion=-1;msg='';selected=i;chime([850],.045);refresh();
  }
  function dispatch(cmd){
    const [k,x]=cmd.split('-'),n=Number(x);
    if(k==='sound'){sound=!sound;write('sound',sound?'on':'off');chime();status();return}
    if(k==='help')return help();
    if(k==='pause')return pause();
    if(k==='back'||k==='resume')return back();
    if(k==='leave')return popup('leave','返回选桌？','<p>当前牌局将暂停。可从选桌页继续已保存的进度。</p>',
      button('back','取消')+button('menu','确认返回','gold'));
    if(k==='menu')return menu();
    if(k==='city'){city=x;menu();return}
    if(k==='opt'){opts[city][x]=!E.rules(city,opts[city])[x];menu();return}
    if(k==='load'){g=saves[n];city=g.r.city;opts[city]={...g.r};sync();return}
    if(k==='restart'||(k==='new'&&saves[n]&&saves[n].history.length<n)){
      const target=k==='restart'?g.total:n;
      return popup('confirm','重新开局？','<p>将替换原有的'+(target===8?'八局联赛':'单局')+'进度。</p>',
        button('back','取消')+button(k==='restart'?'again':'start-'+n,'确认重开','gold'));
    }
    if(k==='new'||k==='start')return start(n,E.rules(city,opts[city]));
    if(k==='again')return start(g.total,g.r);
    if(k==='next'){E.next(g);sync();return}
    if(mode!=='play'||overlay)return;
    if(k==='record')return record();
    if(k==='speed'){fast=!fast;loop();return}
    if(k==='sort'||k==='clear'){if(k==='sort')tidy=!tidy;selected=suggestion=-1;msg='';refresh();return}
    if(!moves.length)return;
    if(k==='tile')return select(n);
    if(k==='move')return act(n);
    if(k==='hint'){
      const h=E.advice(E.view(g),moves),m=moves[h.index];
      suggestion=h.index;
      selected=['打',g.r.lock].includes(m.k)?handTiles().lastIndexOf(m.t):-1;
      msg='建议'+m.k+' · '+h.why;refresh();
    }
  }
  document.querySelector('main').addEventListener('click',e=>{
    const b=e.target.closest('button[data-do]');
    if(!b||b.disabled||overlay&&!panel.contains(b))return;
    b.blur();dispatch(b.dataset.do);
  });
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!e.defaultPrevented&&!e.repeat&&['leave','confirm','record','pause'].includes(overlay)&&panel.contains(e.target)){
      e.preventDefault();return back();
    }
    if(e.defaultPrevented||e.repeat||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||
      e.target.closest?.('#arcade-chat,input,textarea,select,button,a,[contenteditable],dialog')||document.querySelector('dialog[open]'))return;
    if(overlay||mode!=='play')return;
    if(e.key==='Escape')return pause();
    if(!moves.length)return;
    const list=handTiles();
    const choices=list.map((t,i)=>moves.some(x=>x.k==='打'&&x.t===t)?i:-1).filter(i=>i>=0);
    if(e.code==='KeyH')dispatch('hint');
    else if(e.code==='Space'){
      const pass=moves.findIndex(x=>x.k==='过');
      if(pass<0){
        e.preventDefault();
        msg='当前不能过，请选择手牌或其他可用操作。';refresh();return;
      }
      act(pass);
    }else if(e.key==='Enter'){
      if(selected>=0)select(selected);
      else{msg=choices.length?'请先选择要打出的牌。':'请点击可用的操作按钮。';refresh()}
    }
    else if(choices.length&&['ArrowRight','ArrowLeft'].includes(e.key)){
      const j=choices.indexOf(selected),dir=e.key==='ArrowRight'?1:-1;
      const i=choices[(j<0?(dir===1?0:choices.length-1):(j+dir+choices.length)%choices.length)];
      if(i!==selected)select(i);
    }else return;
    e.preventDefault();
  });
  for(const type of ['arcade-pause','blur','pagehide'])window.addEventListener(type,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  menu();
})();
