'use strict';
(() => {
  const G=Ganma, $=id=>document.getElementById(id), root=$('root'), veil=$('veil');
  const seats=[0,1,2,3], nums='一二三四五六七八九';
  const seed=()=>Math.floor(Math.random()*4294967296);
  const signed=n=>n>0?'+'+n:String(n);
  const btn=(act,label,cls='',disabled=false,accessible='')=>`<button data-act="${act}" class="${cls}" ${accessible?`aria-label="${accessible}" `:''}${disabled?'disabled':''}>${label}</button>`;
  const active=on=>window.ArcadeSolo?.active(on);
  const warn=msg=>{$('warning').hidden=false;$('warning').textContent=msg};
  function load(key){
    try{return localStorage.getItem('ganma.'+key)}catch{warn('存储不可用，进度只在本页有效。')}
  }
  function write(key,value){
    try{localStorage.setItem('ganma.'+key,value)}catch{warn('保存失败，关闭本页前请留意进度。')}
  }
  const slots={};
  for(const l of [1,8]){
    const raw=load(l);
    if(raw!=null){
      const m=G.restore(raw);
      if(m?.limit===l)slots[l]=m;else warn('有一份牌局存档损坏，已跳过。可重新开局。');
    }
  }
  let sound=load('sound')!=='0',ac;
  function audio(freq=520){
    if(!sound)return;
    try{
      ac??=new AudioContext();
      if(ac.state==='suspended')ac.resume().catch(()=>{});
      for(const [delay,f,v] of [[0,freq,.07],[.026,freq*1.54,.036]]){
        const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+delay;
        o.type='sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.72,t+.08);
        g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+.17);
        o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.18);
      }
    }catch{}
  }
  function soundText(){$('sound').textContent=sound?'音效开':'音效关'}
  soundText();
  globalThis.window?.ArcadeSolo?.track?.('tiles',()=>m);
  globalThis.ArcadeTable?.watch(()=>({state:m?.round,engine:G,names:name,label:t=>G.names[t],me:viewer,scores:m?.totals,humans:m?.humans}));
  let mode='nc',human=1,m=null,timer,screen='menu',overlay='',viewer=0;
  let pick=-1,tip='',sorted=false,fast=false,confirmLimit=1,guideBack='';
  function name(i){return i<m.humans?(m.humans===1?'你':'玩家'+nums[i]):['','阿棠','小渔','砚舟'][i]}
  function live(){return screen==='game'&&!overlay}
  function hide(){
    overlay='';veil.hidden=true;veil.innerHTML='';root.inert=false;
    $('pause').hidden=screen!=='game';
  }
  function panel(kind,body){
    clearTimeout(timer);active(false);overlay=kind;root.inert=true;
    $('pause').hidden=true;veil.hidden=false;
    veil.innerHTML=`<div class="sheet ${kind}" role="dialog" aria-label="牌桌选项">${body}</div>`;
    veil.scrollTop=0;
  }
  function menu(){
    clearTimeout(timer);screen='menu';active(false);hide();
    const rule=G.rules[mode];
    root.innerHTML=`<div class="lobby">
      <div class="painting"><div class="brand"><small>赣 江 晨 光　 ·　四 人 桌</small>
      <h1>江西麻将</h1><p>白鹭临江，四座听风</p></div></div>
      <section class="book">
        <div class="kicker">赣 地 牌 谱 <span>家庭积分</span></div>
        <div class="variants">${Object.entries(G.rules).map(([k,r])=>btn('city'+k,`<b>${r.city}</b>${r.tag}`,mode===k?'chosen':'')).join('')}</div>
        <p class="desc">${rule.desc}</p>
        <div class="players">${[1,2,4].map(n=>btn('human'+n,n===1?'单人对电脑':nums[n-1]+'人同屏',human===n?'chosen':'')).join('')}</div>
        <p class="desc">${human} 位玩家 · ${4-human} 位电脑　${human===1?'首局你先打':'轮流传屏看牌'}</p>
        ${btn('new1','快速开局 <span>单局</span>','start gold')}
        ${btn('new8','八局联赛 <span>累计排名</span>','start')}
        ${[1,8].map(l=>{
          const x=slots[l];if(!x)return '';
          const done=x.round.result&&x.records.length+1===l;
          return btn('resume'+l,`${done?'查看战绩':'继续'+(l===1?'单局':'联赛')} <span>${G.rules[x.rule].city} · ${x.humans}人 · ${x.records.length+1}/${l}</span>`,'start saved');
        }).join('')}
        <p class="foot">点两次手牌打出　·　金边精牌可百搭</p>
      </section></div>`;
  }
  function save(){slots[m.limit]=m;write(m.limit,G.save(m))}
  function begin(l){
    m=G.create(seed(),mode,human,l);save();enter();
  }
  function enter(){
    mode=m.rule;human=m.humans;viewer=m.humans>1?-1:0;
    screen='game';pick=-1;tip='';hide();render();
  }
  function pause(){
    if(!live())return;
    root.innerHTML='';
    panel('paused',`<small>${G.rules[m.rule].city}　·　第 ${m.records.length+1} 局</small>
      <h2>暂歇一会</h2><p>本局已暂停，返回后手动继续。</p><div class="line">
      ${btn('back','继续游戏','gold')}${btn('guide','玩法')}${btn('new'+m.limit,'重新开始')}${btn('home','回到菜单')}</div>`);
  }
  function request(l){
    if(!slots[l] || (slots[l].round.result && slots[l].records.length+1===l))return begin(l);
    confirmLimit=l;
    panel('confirm',`<h2>重新开始${l===1?'单局':'八局联赛'}？</h2><p>会替换原来的${l===1?'短局':'联赛'}进度，另一模式不受影响。</p>
      <div class="line">${btn('cancel','保留进度')}${btn('replace','确认重开','gold')}</div>`);
  }

  function tile(t,lg=false,extra=''){
    const v=G.value(t,m.round.j);
    const color=t===31?'red':t===32||t>=18&&t<27?'green':'blue';
    const mark=v&&lg?`<small>${v===2?'正':'副'}</small>`:'';
    return `<span class="tile mj-stone ${lg?'lg':''} ${color} ${v?'jing':''} ${extra}" role="img" aria-label="${G.names[t]}" title="${G.names[t]}">${window.MJTiles.face(G.names[t])}${mark}</span>`;
  }
  const concealed=(i,kind)=>!m.round.result&&i!==viewer&&kind==='暗杠';
  const actionText=([i,k,t])=>name(i)+' '+k+(concealed(i,k)?'':' '+G.names[t]);
  const melds=(p,i)=>p.melds.map(x=>`<span class="group" title="${x.kind}">${x.tiles.map(t=>concealed(i,x.kind)?'<span class="tile mj-stone back" aria-label="牌背"></span>':tile(t)).join('')}</span>`).join('');
  function seat(i,pos){
    const r=m.round,p=r.players[i];
    const last=r.log.at(-1);
    return `<div class="seat pos${pos} ${r.actor===i?'on':''}">
      <div class="id"><b>${name(i)}</b>${r.dealer===i?'<em>庄</em>':''}<span>${signed(m.totals[i])}</span></div>
     ${pos!==0?`<div class="backs" role="img" aria-label="手牌${p.hand.length}张">${'<i class="mj-stone back"></i>'.repeat(p.hand.length)}</div>`:''}
      <div class="melds">${melds(p,i)}</div>
      <div class="river">${(p.lastOut?.length?'<span class="seat-discard" data-front="'+pos+'" aria-label="最近出牌">'+ p.lastOut.map(t=>tile(t)).join('')+'</span>':'')}${p.river.map((t,k)=>tile(t,false,last?.[0]===i && last[1]==='打' && k===p.river.length-1?'new':'')).join('')}</div>
    </div>`;
  }
  function compass(){
    const r=m.round,last=r.log.at(-1),low=r.lower[0];
    return `<div class="compass">
      <div class="indicators"><div class="pair">${tile(r.j,true)}${tile(G.next(r.j),true)}</div>
      <div class="under">${r.opening?'下翻 '+G.names[low]+' / '+G.names[G.next(low)]+'　'+signed(r.opening.delta[viewer]):'下 · 左 · 右　终局揭晓'}</div></div>
      <div class="count"><small>余牌</small><b>${r.wall.length}</b><small>骰 ${r.dice.join(' · ')}</small></div>
      <div class="latest">${last&&!concealed(last[0],last[1])?tile(last[2],true,'drop'):'<div class="seal">赣</div>'}<div>${last?actionText(last):'庄家先行'}</div></div>
    </div>`;
  }
  function label(a){
    if(a.startsWith('吃'))return '吃 '+a.slice(1).split(',').map(t=>G.names[t]).join('');
    if(a.length>2)return a.slice(0,2)+' '+G.names[a.slice(2)];
    return a;
  }
  function ordered(){
    const r=m.round,arr=r.players[viewer].hand.slice();
    const draw=r.turn===viewer && r.phase==='play' && r.draw!==null?arr.pop():null;
    arr.sort((a,b)=>(sorted?G.value(b,r.j)-G.value(a,r.j):0)||a-b);
    if(draw!==null)arr.push(draw);
    return arr;
  }
  function tray(){
    const r=m.round,mine=r.actor===viewer,arr=ordered(),opts=mine?G.legal(r):[];
    const playing=mine&&r.phase==='play',chosen=playing&&pick>=0;
    let msg=mine?(playing?(r.draw===null?'已成组，请打出一张':'轮到你 · 选一张，再点一次打出'):`${name(r.turn)}${r.pending.rob?' 补杠 ':' 打出 '}${G.names[r.pending.t]}，请响应`):name(r.actor)+' 正在思考…';
    if(chosen){
      const v=G.view(r),rest=arr.slice(),t=rest.splice(pick,1)[0];
      const waits=G.waits({...v,seen:v.seen.concat(t)},rest);
      msg='打 '+G.names[t]+'　'+(waits.length?'听 '+(waits.length>12?waits.length+' 种':waits.map(x=>G.names[x.t]).join(' ')):'尚未听牌');
    }
    return `<div class="tray">
      <div class="actions"><div class="status" role="status">${tip?'<b>'+tip+'</b> ':''}${msg}</div>
      <div class="line">${btn('sort',sorted?'花色理牌':'精牌靠左')}${btn('hint','提示','',!mine)}
      ${opts.filter(a=>!a.startsWith('打')).map(a=>btn('go'+a,label(a),a==='胡'?'gold':a==='过'?'':'jade')).join('')}
      ${playing?btn('discard','出牌','gold',!chosen):''}</div></div>
      <div class="hand">${arr.map((t,k)=>{
        const drawn=playing&&r.draw!==null&&k===arr.length-1;
        const jing=G.value(t,r.j);
        const label=G.names[t]+(jing===2?' 正精':jing?' 副精':'')+(drawn?' 新摸':'')+(pick===k?' 已选':'');
        return btn('tile'+k,tile(t,true),`card ${pick===k?'picked':''} ${drawn?'drawn':''}`,!playing,label);
      }).join('')}</div>
    </div>`;
  }
  function render(){
    clearTimeout(timer);
    if(m.round.result)return result();
    if(overlay)return;
    const r=m.round;
    if(m.humans>1 && (viewer<0||r.actor<m.humans&&viewer!==r.actor)){
      root.innerHTML='';
      if(r.actor<m.humans){
        panel('handoff',`<small>同屏交接　·　第 ${m.records.length+1} 局</small>
          <h2>请交给${name(r.actor)}</h2><p>其他人移开视线后再看牌。</p>${btn('take','查看手牌','gold')}`);
        return;
      }
      root.innerHTML='<div class="thinking">电脑行牌中…</div>';
    }else{
      const rule=G.rules[r.rule];
      root.innerHTML=`<div class="game">
        <div class="strip"><strong>${rule.city} · ${rule.tag}</strong><span>第 ${m.records.length+1} / ${m.limit} 局</span>
          ${btn('log','牌谱')}${btn('speed',fast?'快放中':'加速')}</div>
        <div class="felt">${seats.map(pos=>seat((viewer+pos)%4,pos)).join('')}${compass()}</div>
        ${tray()}</div>`;
    }
    active(true);
    if(r.actor>=m.humans)timer=setTimeout(()=>{
      if(!live())return;
      act(G.advice(G.view(r)).action);
    },fast?140:r.phase==='claim'?340:660);
  }
  function act(a){
    if(!G.legal(m.round).includes(a))return;
    const humanTurn=m.round.actor<m.humans;
    G.play(m,a);
    if(humanTurn && m.humans>1 && m.round.actor!==viewer)viewer=-1;
    pick=-1;tip='';save();audio(a==='胡'?990:a==='过'?260:460);render();
  }

  function row(label,values,head=false){
    return `<tr ${head?'class="total"':''}><th>${label}</th>${values.map(x=>'<td>'+(typeof x==='number'?signed(x):x)+'</td>').join('')}</tr>`;
  }
  function ledger(){
    return `<table>${row('座次',seats.map(name))}${m.records.map((x,i)=>row('第 '+(i+1)+' 局',x.delta)).join('')}${m.round.result?row('本局',m.round.result.delta):''}${row('累计',m.totals,true)}</table>`;
  }
  function result(){
    globalThis.ArcadeShowdown?.solo(m.round,G,name,{tiles:true,label:t=>G.names[t],me:Math.max(0,viewer)});
    screen='end';hide();active(false);
    const r=m.round,x=r.result,p=r.players[x.winner],last=m.records.length+1===m.limit;
    const top=seats.filter(i=>m.totals[i]===Math.max(...m.totals));
    const title=p?name(x.winner)+(x.from<0?'自摸':x.rob?'抢杠胡':'胡牌'):'流局';
    const status=last?(top.length===4?'全桌平分':top.map(name).join('、')+(top.length>1?'并列':'')+'获胜'):'下局庄家 · '+name(p?x.winner:r.dealer);
    root.innerHTML=`<div class="summary">
      <small>${G.rules[r.rule].city}　·　第 ${m.records.length+1} / ${m.limit} 局　·　庄家 ${name(r.dealer)}</small>
      <h2>${title}　<span>${status}</span></h2>
      ${p?`<div class="winning">${melds(p)}${p.hand.slice(0,-1).sort((a,b)=>a-b).map(t=>tile(t)).join('')}${tile(x.tile,false,'new')}</div>
      <p>${x.from>=0?name(x.from)+'出牌 · ':''}${x.tags.join('　')}</p>`:'<p>已到海底，结算精牌与杠分。</p>'}
      <div class="line">${last?btn('new'+m.limit,m.limit===1?'再来一局':'重开联赛','gold'):btn('again','下一局','gold')}${btn('home','回到菜单')}</div>
      <table>${row('各项净分',seats.map(name))}${x.rows.map(y=>row(y.name+(y.t!==undefined?' · '+G.names[y.t]:''),y.delta)).join('')}${row('本局合计',x.delta,true)}</table>
      <details open><summary>精杠明细 · 每家原分 → 加成后</summary>
        ${x.rows.filter(y=>y.points).map(y=>`<p><b>${y.name} ${y.t!==undefined?G.names[y.t]+' / '+G.names[G.next(y.t)]:''}</b>　
        ${seats.map(i=>name(i)+' '+(y.raw?y.raw[i]+(y.raw[i]>=5?'冲关':'')+(y.solo&&y.raw[i]?'霸王':'')+'→':'')+y.points[i]).join('　')}</p>`).join('')}
      </details>
      ${m.limit>1?'<details open><summary>联赛计分</summary>'+ledger()+'</details>':''}
      <details><summary>终局摊牌</summary>${seats.map(i=>`<div class="reveal">${name(i)} ${melds(r.players[i])}${r.players[i].hand.slice().sort((a,b)=>a-b).map(t=>tile(t)).join('')}</div>`).join('')}</details>
    </div>`;
  }
  function close(){
    const old=overlay;hide();
    if(old==='guide'&&guideBack==='paused'||old==='confirm'&&screen==='game')return pause();
    if(screen==='game')render();else if(screen==='menu')menu();else result();
  }
  function click(a){
    if(a==='sound'){sound=!sound;write('sound',sound?'1':'0');soundText();audio();return}
    if(a==='guide' && (!overlay||overlay==='paused')){
      guideBack=overlay;
      if(live())root.innerHTML='';
      panel('guide',`<div class="line"><h2>牌桌小册</h2>${btn('back',screen==='game'&&!guideBack?'继续游戏':'返回','gold')}</div>`+$('help').innerHTML);
      return;
    }
    if(a==='back'||a==='cancel')return close();
    if(a==='home')return menu();
    if(a==='replace')return begin(confirmLimit);
    if(a.startsWith('new'))return request(+a.slice(3));
    if(a==='take'){viewer=m.round.actor;hide();render();return}
    if(overlay)return;
    if(a.startsWith('city')){mode=a.slice(4);menu();return}
    if(a.startsWith('human')){human=+a.slice(5);menu();return}
    if(a.startsWith('resume')){m=slots[+a.slice(6)];enter();return}
    if(a==='again'){G.again(m,seed());save();enter();return}
    if(!live())return;
    if(a==='pause')return pause();
    const r=m.round;
    if(a==='log'){
      root.innerHTML='';
      panel('log',`<div class="line"><h2>本桌牌谱</h2>${btn('back','继续游戏','gold')}</div>${ledger()}
        <p>${G.rules[m.rule].desc}</p>
        <p>骰 ${r.dice.join(' · ')}　正精 ${G.names[r.j]}　副精 ${G.names[G.next(r.j)]}
        ${r.opening?'下翻 '+G.names[r.lower[0]]+' / '+G.names[G.next(r.lower[0])]+'　本人 '+signed(r.opening.delta[viewer]):'下 · 左 · 右　终局揭晓'}</p>
        <ol>${r.log.map(entry=>'<li>'+actionText(entry)+'</li>').reverse().join('')||'尚未出牌'}</ol>`);
      return;
    }
    if(a==='speed'){fast=!fast;render();return}
    if(a==='sort'){pick=-1;tip='';sorted=!sorted;render();return}
    if(r.actor!==viewer)return;
    if(a.startsWith('go'))return act(a.slice(2));
    if(a==='hint'){
      const suggestion=G.advice(G.view(r)),d=suggestion.action;
      if(d.startsWith('打'))pick=ordered().indexOf(+d.slice(1));
      tip=(d.startsWith('打')?'建议打'+G.names[d.slice(1)]:'建议'+label(d))+' · '+suggestion.why;
    }
    if(a==='discard'&&pick>=0)return act('打'+ordered()[pick]);
    if(a.startsWith('tile')){
      const k=+a.slice(4);
      if(k===pick)return act('打'+ordered()[k]);
      pick=k;tip='';audio(680);
    }
    render();
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-act]');
    if(b&&!b.disabled)click(b.dataset.act);
  });
  window.addEventListener('keydown',e=>{
    if(!live() || e.repeat || e.defaultPrevented || e.isComposing || e.altKey||e.metaKey||e.ctrlKey||
       e.target.closest?.('#arcade-chat,dialog,input,textarea,select,[contenteditable],a')||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){e.preventDefault();pause();return}
    if(m.round.actor!==viewer)return;
    if(e.code==='KeyH'){e.preventDefault();click('hint');return}
    if(m.round.phase!=='play')return;
    if(e.key==='Enter'&&!e.target.closest?.('button')&&pick>=0){e.preventDefault();click('discard')}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      const n=ordered().length;
      pick=pick<0?(e.key==='ArrowLeft'?n-1:0):(pick+n+(e.key==='ArrowLeft'?-1:1))%n;
      tip='';render();
    }
  });
  for(const event of ['arcade-pause','blur','pagehide'])window.addEventListener(event,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  menu();
})();
