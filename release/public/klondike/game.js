'use strict';
(() => {
  const E=window.Klondike, Art=window.KlondikeArt;
  const $=id=>document.getElementById(id);
  const board=$('board'), sheet=$('sheet'), ghost=$('ghost');
  const names=['黑桃','红桃','梅花','方块'];
  const cardName=c=>names[E.suit(c)]+['','A',2,3,4,5,6,7,8,9,10,'J','Q','K'][E.rank(c)];
  const modeName={short:'短局残局',full:'完整接龙',daily:'每日挑战',free:'随机洗牌'};
  const pad=n=>String(n).padStart(2,'0');
  const duration=n=>pad(Math.floor(n/60))+'∶'+pad(n%60);
  const drawName=d=>d===1?'翻一张':'翻三张';
  const date=()=>{const t=new Date();return [t.getFullYear(),pad(t.getMonth()+1),pad(t.getDate())].join('-')};
  const stamp=spec=>spec.mode==='daily'?spec.date:spec.mode==='free'?'随机':('#'+pad(spec.id+1));
  const label=s=>modeName[s.mode]+' '+stamp(s)+' · '+drawName(s.draw);
  const recordKey=s=>s.mode==='daily'?s.date:s.mode+'-'+s.draw+'-'+s.id;
  const slot=s=>s.mode==='daily'?'daily':s.mode+s.draw;
  const backup=new Map();
  let writable=true;
  function read(k) {
    if(backup.has(k))return backup.get(k);
    try{return localStorage.getItem('klondike.v1.'+k)}catch{return null}
  }
  function write(k,val) {
    backup.set(k,val);
    try {
      if(val===null)localStorage.removeItem('klondike.v1.'+k);
      else localStorage.setItem('klondike.v1.'+k,val);
    } catch {writable=false;$('warning').hidden=false}
  }
  function records() {
    const blank={wins:0,losses:0,best:0,clears:{},days:0,streak:0,last:''};
    try {
      const data=JSON.parse(read('records'));
      if(!data||!['wins','losses','best','days','streak'].every(k=>Number.isSafeInteger(data[k])&&data[k]>=0)||
        !data.clears||typeof data.clears!=='object'||Array.isArray(data.clears)||
        !Object.values(data.clears).every(n=>Number.isSafeInteger(n)&&n>=0)||
        typeof data.last!=='string'||(data.last&&!/^\d{4}-\d\d-\d\d$/.test(data.last)))return blank;
      return data;
    } catch{return blank}
  }
  const stats=records(), cleared=s=>Object.hasOwn(stats.clears,recordKey(s));
  let draw=read('draw')==='3'?3:1, sound=read('audio')!=='off';
  let game=null, playing=false, selected=null, pointer=null, plan=null, advice=null, dead=false;
  let context, dismiss=null, autoTimer=null, ending=false, suppressClick=false;
  const svg=id=>`<svg viewBox="0 0 120 170" aria-hidden="true"><use href="#card${id}"/></svg>`;
  const icon=i=>`<svg viewBox="-50 -50 100 100" aria-hidden="true">${Art.pip(i,0,0,95,'#f6e8bb')}</svg>`;
  function strip(c,ratio) {
    const suit=E.suit(c), ink=suit%2?'#b32935':'#152e3a', label=cardName(c).slice(2);
    const h=ratio*120;
    const size=Math.min(29,h*.96);
    return `<svg viewBox="0 0 120 170" aria-hidden="true">
      <rect x=".5" y=".5" width="119" height="169" rx="8" fill="#fff9e9" stroke="#c6b996"/>
      <text x="7" y="${h/2+.34*size}" font-family="Georgia,serif" font-weight="bold" font-size="${size}" fill="${ink}">${label}</text>
      ${Art.pip(suit,11+size*(label==='10'?1.45:1.15),h/2,.82*size)}
      <path d="M77 ${h/2}H100" stroke="#d3b779" stroke-width=".85"/>
      ${Art.star(104,h/2,3.4)}
    </svg>`;
  }
  $('deck').innerHTML='<defs>'+Art.repeat(53,i=>`<g id="card${i}">${Art.face(i)}</g>`)+'</defs>';
  $('hero').innerHTML=`<svg viewBox="0 0 820 710">
    <defs>
      <filter id="lift" x="-60%" y="-60%" width="220%" height="240%"><feDropShadow dx="2" dy="6" stdDeviation="5" flood-color="#001811" flood-opacity=".63"/></filter>
      <radialGradient id="sun"><stop stop-color="#f2c979" stop-opacity=".28"/><stop offset="1" stop-color="#f2c979" stop-opacity="0"/></radialGradient>
    </defs>
    <g transform="translate(410 360)"><circle r="395" fill="url(#sun)"/>
      <g fill="none" stroke="#e7c074" opacity=".68">
        <circle r="300"/><circle r="307"/><circle r="264"/>
        ${Art.repeat(72,j=>`<path transform="rotate(${j*5})" d="M0 -267 L11 -286 0 -297 -11 -286Z M0 -315 V${j%3?-328:-345}"/>`)}
      </g>
    </g>
    ${[[52,-33],[12,-18],[0,29],[36,16],[24,-2]].map(([id,angle])=>`<g transform="translate(410 797) rotate(${angle}) scale(2.56) translate(-60 -259)" filter="url(#lift)"><use href="#card${id}"/></g>`).join('')}
    <g transform="translate(413 589)">
      ${Art.repeat(2,j=>`<g transform="scale(${j?1:-1} 1)" fill="#12604b" stroke="#d5ae68" stroke-width="2">
        <path fill="none" d="M0 0 Q113 45 226 -18"/>
        ${Art.repeat(5,n=>`<path transform="translate(${n*39+20} ${n<3?13:13-(n-2)*8}) rotate(${-6*n}) scale(${1-n*.1})" d="M0 0Q0-36 48-48Q42-7 0 0 Q31 1 58 34 Q16 39 0 0Z"/>`)}
      </g>`)}
      ${Art.rose(0,1,5.6)}${Art.rose(66,7,2.6)}${Art.rose(-66,7,2.6)}
    </g>
    ${[[139,121,18],[224,87,10],[645,129,24],[95,508,14],[721,495,10],[411,52,19]].map(p=>Art.star(...p)).join('')}
  </svg>`;
  function tone(kind='tap') {
    if(!sound)return;
    try {
      context??=new AudioContext();
      if(context.state==='suspended')context.resume();
      const notes={tap:[392],flip:[392,493.88],home:[659.25,783.99],win:[523.25,659.25,783.99,1046.5],back:[370,277]}[kind];
      notes.forEach((freq,i)=>{
        const start=context.currentTime+i*(kind==='win'?.115:.053);
        const osc=context.createOscillator(), gain=context.createGain();
        osc.type=kind==='flip'?'triangle':'sine';
        osc.frequency.value=freq;
        gain.gain.setValueAtTime(.0001,start);
        gain.gain.exponentialRampToValueAtTime(.066,start+.009);
        gain.gain.exponentialRampToValueAtTime(.0001,start+(kind==='win'?.52:.16));
        osc.connect(gain).connect(context.destination);
        osc.start(start); osc.stop(start+.56);
      });
    }catch{}
  }
  function audioLabel() {
    $('audio').textContent=sound?'音效 开':'音效 关';
    $('audio').setAttribute('aria-pressed',String(sound));
  }
  $('audio').onclick=()=>{sound=!sound;write('audio',sound?'on':'off');audioLabel();tone('flip')};
  function save() {
    if(game&&!ending)write('run.'+slot(game.spec),E.encode(game));
  }
  function saved(spec) {
    const g=E.decode(read('run.'+slot(spec)));
    if(!g || slot(g.spec)!==slot(spec) || (spec.mode==='daily'&&g.spec.date!==spec.date))return null;
    return g;
  }
  function active(value) {
    playing=value;
    if(!value){
      clearTimeout(autoTimer);autoTimer=null;
      clearPointer();save();
    }
    window.ArcadeSolo?.active(value);
  }
  function modal(title,html,actions,kicker='纸牌接龙',cancel) {
    active(false);
    $('heading').textContent=title;
    $('copy').innerHTML=html;
    $('kicker').textContent=kicker;
    $('actions').replaceChildren();
    dismiss=cancel||actions[0][1];
    for(const [text,fn] of actions){
      const b=document.createElement('button');
      if(!$('actions').childElementCount)b.className='gold';
      b.textContent=text;
      b.onclick=()=>{sheet.close();fn()};
      $('actions').append(b);
    }
    if(!sheet.open)sheet.showModal();
    sheet.scrollTop=0;
  }
  sheet.addEventListener('cancel',e=>{e.preventDefault();sheet.close();dismiss?.()});
  function refresh() {
    for(const b of $('switch').children)b.setAttribute('aria-pressed',String(+b.dataset.draw===draw));
    for(const mode of ['short','full','daily']) {
      const spec=mode==='daily'?E.daily(date()):{mode,draw};
      const run=saved(spec);
      const subtitle=mode==='daily' ? spec.date.slice(5)+' · '+drawName(spec.draw)+(run?' · 续玩':cleared(spec)?' · 已通关':'') :
        run?'续玩 '+stamp(run.spec)+' · '+run.moves.length+' 步':mode==='short'?'从中途开始 · 12 题':'从发牌开始 · 40 题';
      $(mode).querySelector('small').textContent=subtitle;
    }
    $('free').textContent=saved({mode:'free',draw})?'续玩随机局':'随机洗牌';
  }
  function lobby() {
    active(false);game=null;ending=false;selected=null;
    $('play').hidden=$('menu').hidden=$('caption').hidden=true;
    $('lobby').hidden=$('hall').hidden=false;
    board.replaceChildren();refresh();
  }
  function resume() {
    if(!game)return;
    active(true);render();
  }
  function start(g) {
    game=g;ending=false;selected=advice=null;
    $('play').hidden=$('menu').hidden=$('caption').hidden=false;
    $('lobby').hidden=$('hall').hidden=true;
    $('round').textContent=label(g.spec);
    tone('flip');resume();save();
  }
  function choose(spec) {
    const current=saved(spec);
    if(!current)return start(E.create(spec));
    if(current.spec.id===spec.id)return start(current);
    modal('换到 '+stamp(spec)+'？','<p>将替换这一组中 '+stamp(current.spec)+' 的进度。其他题组的存档和通关记录都会保留。</p>',
      [['继续旧局',()=>start(current)],['换题',()=>start(E.create(spec))],['返回题册',book]],label(spec),book);
  }
  function next(mode) {
    const spec={mode,draw};
    const run=saved(spec);
    if(run)return start(run);
    let id=0;
    while(id<E.size(mode,draw)&&cleared({...spec,id}))id++;
    start(E.create({...spec,id:id%E.size(mode,draw)}));
  }
  const random=()=>({mode:'free',draw,id:1+Math.floor(Math.random()*4294967295)});
  for(const b of $('switch').children)b.onclick=()=>{
    draw=+b.dataset.draw;write('draw',String(draw));tone();refresh();
  };
  $('short').onclick=()=>next('short');
  $('full').onclick=()=>next('full');
  $('daily').onclick=()=>choose(E.daily(date()));
  $('free').onclick=()=>{const spec=random();start(saved(spec)||E.create(spec))};
  $('menu').onclick=lobby;
  function book() {
    const grid=mode=>{
      const run=saved({mode,draw});
      return '<p><strong>'+modeName[mode]+'</strong></p><div class="problems">'+
        Art.repeat(E.size(mode,draw),id=>`<button class="${id===run?.spec.id?'gold':cleared({mode,draw,id})?'cleared':''}" data-mode="${mode}" data-id="${id}">${pad(id+1)}</button>`)+'</div>';
    };
    modal('精选题册',`<p>每题均有通关解。金底为续玩，金边为已完成。两种翻牌方式各有独立题组，回主菜单切换。</p>${grid('short')}${grid('full')}`,[['返回',refresh]],drawName(draw));
    for(const b of $('copy').querySelectorAll('button'))b.onclick=()=>{
      sheet.close();choose({mode:b.dataset.mode,draw,id:+b.dataset.id});
    };
  }
  $('book').onclick=book;
  function rules() {
    modal('接龙入门',`
      <p><strong>目标</strong>　右上四格各收一种花色，从 A、2 一直排到 K，收齐 52 张即胜。</p>
      <div class="sample">${svg(9)} ← ${svg(21)} ← ${svg(7)}</div>
      <p><strong>七列</strong>　红黑交替，下一张小一点。上图中，黑桃 10 能接红桃 9，红桃 9 能接黑桃 8。可整叠搬走，露出的暗牌自动翻开。空列只接 K 或 K 开头的一叠。</p>
      <p><strong>翻牌</strong>　点左上牌背，每次翻一张或三张，只能动弃牌顶张。翻尽点环箭头按原序重发，次数不限。翻三张时，取走一张会改变下一轮的可用牌。</p>
      <p><strong>出牌</strong>　拖动或点牌再点目标，再点选中牌可快捷移牌，优先安全回收。回收堆顶也能移回桌面。收尾按钮点亮代表已验证能直接收齐。</p>
      <p><strong>快捷键</strong>　空格翻牌，1–7 选列顶，W 选弃牌。Tab 和回车可选整叠。H 提示，U 撤销，A 收尾，Esc 暂停。</p>
      <p><strong>计分</strong>　从开局算起，每多回收一张 +15，揭暗牌 +10，每步 −1，重发另扣 10，提示 −5，撤销另扣 2。收尾照常计步。用时不影响得分。</p>
      <p>精选题与每日局有解，提示优先走已验证路线，偏离后只提供建议。随机局不保证有解。暂停可认输。每种模式和翻法各续存一局，每日挑战按本机日期轮换。</p>`,
      [[game?'继续游戏':'知道了',game?resume:refresh]]);
    window.ArcadeSolo?.guide?.('#heading');
  }
  $('rules').onclick=rules;
  $('journal').onclick=()=>{
    const tally=(m,d)=>Art.repeat(E.size(m,d),id=>cleared({mode:m,draw:d,id})?'✓':'').length;
    modal('本机战绩',`<p>累计通关 <strong>${stats.wins}</strong> 局　认输 ${stats.losses} 局</p>
      <p>最高游戏分 <strong>${stats.best}</strong></p>
      <p>翻一张　残局 ${tally('short',1)} / 12　完整 ${tally('full',1)} / 40</p>
      <p>翻三张　残局 ${tally('short',3)} / 12　完整 ${tally('full',3)} / 40</p>
      <p>每日通关 <strong>${stats.days}</strong> 天　最近连胜 <strong>${stats.streak}</strong> 天</p>
      <p>重复解题只累计局数，每题保留最高分。重开不计认输。</p>`,
      [[game?'继续游戏':'返回',game?resume:refresh]]);
  };
  function setTip(str) {
    $('tip').textContent=str;
  }
  function defaultTip() {
    if(plan)return '余牌已核验可全部回收，点击「自动收尾」完成。';
    if(dead)return '已无可用移牌。可撤销，或在暂停中认输。';
    if(game.spec.mode==='short'&&game.spec.id===0&&game.spec.draw===1){
      const opening=game.moves.join('');
      if(!opening)return '先点弃牌区的红桃 9，再点第 1 列的黑桃 10。';
      if(opening==='w1')return '把第 7 列的黑桃 8 接到红桃 9 下，露出暗牌。';
    }
    return '点牌再点目标，或拖动整叠。回收区按花色从 A 排到 K。';
  }
  function marks() {
    board.querySelectorAll('.mark,.target').forEach(el=>el.classList.remove('mark','target'));
    const highlight=(k,i,style)=>{
      const p=$('pile'+k);
      if(!p)return;
      const node=i===undefined?p.querySelector('.tile:last-of-type')||p.querySelector('button'):p.querySelector('[data-at="'+i+'"]');
      node?.classList.add(style);
    };
    if(selected){
      highlight(selected.k,selected.i,'mark');
      for(const t of E.options(game.state,selected.k,selected.i))highlight(t.to,undefined,'target');
    }else if(advice==='.'){
      $('stock').querySelector('button').classList.add('mark');
    }else if(advice){
      const t=E.transfer(game.state,advice[0],advice[1]);
      if(t){highlight(t.from,t.at,'mark');highlight(t.to,undefined,'target')}
    }
  }
  function render(land='') {
    if(!game||ending)return;
    const s=game.state;
    plan=autoTimer===null?E.finish(s):null;
    dead=!plan&&!autoTimer&&E.stuck(s);
    $('undo').disabled=!game.moves.length||autoTimer!==null;
    $('hint').disabled=!!plan||dead||autoTimer!==null;
    $('auto').disabled=!plan||autoTimer!==null;
    $('progress').textContent=E.banked(s)+'/52';
    $('score').textContent=E.score(game);
    $('steps').textContent=game.moves.length+' 步';
    $('time').textContent=duration(game.seconds);
    setTip(autoTimer!==null?'正在回收余牌…':defaultTip());
    const w=board.clientWidth,h=board.clientHeight;
    const tall=h>w;
    const gap=Math.max(4,Math.min(w*.018,h*.025));
    const cw=Math.floor(Math.min((w-gap*6)/7,h*.252)), ch=cw*17/12;
    const pitch=Math.min((w-cw)/6,cw*1.31);
    const x=(w-cw-6*pitch)/2;
    const space=Math.max(0,h-2*ch);
    const row=ch+Math.min(space*.18,Math.max(gap*1.38,w*.021));
    const available=h-row-ch-2;
    for(const el of [board,ghost]){
      el.style.setProperty('--cw',cw+'px');el.style.setProperty('--ch',ch+'px');
    }
    const pile=(id,k,col,y,content,extra=0)=>`<div class="pile" id="${id}" data-pile="${k}" style="top:${y}px;left:${x+pitch*col}px;height:${ch+extra}px">${content}</div>`;
    const tile=(k,i,y=0,dx=0,covered=false,stripRatio=0)=>{
      const c=covered?52:s[k][i];
      const face=stripRatio&&!covered?strip(c,stripRatio):svg(c);
      const pos=`style="top:${y}px;left:${dx}px"`;
      if(covered)return `<div class="tile covered" ${pos}>${face}</div>`;
      const dest=E.bases.includes(k)?'回收区':k==='w'?'弃牌区':'第 '+k+' 列';
      const count=E.tabs.includes(k)&&i<s[k].length-1?' 起的 '+(s[k].length-i)+' 张':'';
      return `<button class="tile${land===k&&i===s[k].length-1?' land':''}" data-at="${i}" ${pos} aria-label="${dest} ${cardName(c)}${count}">${face}</button>`;
    };
    const stock=s.stock.length, canDeal=stock||s.w.length;
    let html=pile('stock','stock',0,0,stock?
      `<button class="tile${land==='stock'?' land':''}" aria-label="${drawName(s.draw)}，余 ${stock} 张">${svg(52)}</button><div class="badge">${stock}</div>`:
      `<button class="slot" ${canDeal?'':'disabled'} aria-label="${canDeal?'重发':'已翻完'}">${canDeal?'↻<small>重发</small>':'—'}</button>`);
    let waste='<div class="slot"><small>弃牌</small></div>';
    const n=Math.min(s.draw,s.w.length);
    for(let i=0;i<n;i++){
      const at=s.w.length-n+i, dx=i*.33*cw;
      waste+=i===n-1?tile('w',at,0,dx):`<div class="reserve" style="left:${dx}px">${svg(s.w[at])}</div>`;
    }
    html+=pile('pilew','w',1,0,waste);
    for(const [i,k] of [...E.bases].entries()){
      html+=pile('pile'+k,k,3+i,0,s[k].length?tile(k,s[k].length-1):
        `<button class="slot" aria-label="${names[i]}回收区">${icon(i)}<small>A</small></button>`);
    }
    for(const k of E.tabs){
      const dark=s.down[k-1], face=Math.max(0,s[k].length-1-dark);
      const darkStep=Math.min(tall?Math.max(13,cw*.18):cw*.148,available/(dark+face*2.4||1));
      const lightStep=Math.min(Math.max(tall?34:22,cw*.31),(available-dark*darkStep)/(face||1));
      let content='', y=0;
      for(let i=0;i<s[k].length;i++){
        content+=tile(k,i,y,0,i<dark,i<s[k].length-1?lightStep/cw:0);
        if(i<s[k].length-1)y+=i<dark?darkStep:lightStep;
      }
      if(!content)content=`<button class="slot" aria-label="第 ${k} 列空位，只接 K">K</button>`;
      html+=pile('pile'+k,k,k-1,row,content,y);
    }
    board.innerHTML=html;
    marks();
  }
  function commit(code,automatic=false) {
    if(!playing||(!automatic&&autoTimer!==null)||!E.play(game,code))return false;
    selected=advice=null;
    const home=code!=='.'&&E.bases.includes(code[1]);
    if(E.won(game.state)){complete(true);return true}
    if(!automatic||game.moves.length%4===0)tone(home?'home':code==='.'?'flip':'tap');
    render(code==='.'?(game.state.w.length?'w':'stock'):code[1]);save();
    return true;
  }
  function undo() {
    if(playing&&autoTimer===null&&E.undo(game)){
      selected=advice=null;tone('back');render();save();
    }
  }
  function hint() {
    if(!playing||autoTimer!==null||plan||dead)return;
    const h=E.hint(game);
    selected=null;advice=h?.code||null;marks();
    if(!h||h.back){
      setTip('暂时找不到推进办法。试试撤销，换一条路线。');return;
    }
    game.hints++;save();$('score').textContent=E.score(game);
    const prefix=h.proof?'参考解 · ':'建议 · ';
    const s=game.state;
    if(h.code==='.')return setTip(prefix+(s.stock.length?'点左上牌堆，'+drawName(s.draw)+'。':'点左上环箭头，重发弃牌。'));
    const t=E.transfer(s,h.code[0],h.code[1]);
    const dest=E.bases.includes(t.to)?names[E.suit(t.card)]+'回收区':'第 '+t.to+' 列';
    setTip(prefix+'把'+cardName(t.card)+(t.count>1?'开始的 '+t.count+' 张':'')+'移到'+dest+'。');
  }
  function finish() {
    if(!playing||autoTimer!==null||!plan)return;
    const line=plan.slice(), delay=Math.min(105,Math.ceil(3000/line.length));
    const advance=()=>{
      if(!playing)return;
      if(!commit(line.shift(),true)||!line.length){
        clearTimeout(autoTimer);autoTimer=null;
        if(playing)render();
      }else autoTimer=setTimeout(advance,delay);
    };
    autoTimer=setTimeout(advance,30);
  }
  function complete(win) {
    ending=true;active(false);
    const spec=game.spec, points=E.score(game), k=recordKey(spec);
    if(win){$('progress').textContent='52/52';$('score').textContent=points;$('steps').textContent=game.moves.length+' 步'}
    write('run.'+slot(spec),null);
    const previous=stats.clears[k];
    if(win){
      stats.wins++;
      if(spec.mode==='daily'&&!cleared(spec)){
        stats.days++;
        stats.streak=Date.parse(spec.date)-Date.parse(stats.last)===86400000?stats.streak+1:1;
        stats.last=spec.date;
      }
      if(spec.mode!=='free')stats.clears[k]=Math.max(previous||0,points);
      stats.best=Math.max(stats.best,points);
      tone('win');
    }else{stats.losses++;tone('back')}
    write('records',JSON.stringify(stats));
    const actions=[['再玩本局',()=>start(E.create(spec))],['主菜单',lobby]];
    if(spec.mode==='free')actions.unshift(['重新洗牌',()=>start(E.create(random()))]);
    if(win&&['short','full'].includes(spec.mode))actions.unshift(['下一题',()=>start(E.create({...spec,id:(spec.id+1)%E.size(spec.mode,spec.draw)}))]);
    const result=win?`<div class="result">${points} 分</div><p>四种花色全部收齐。${previous!==undefined?'本题最佳 '+stats.clears[k]+' 分。':''}</p>`:
      `<p>本局已认输，回收了 ${E.banked(game.state)} 张。重玩时可尝试保留搭桥的低点牌。</p>`;
    modal(win?'接龙成功':'本局结束',result+`<p>${game.moves.length} 步　${duration(game.seconds)}　提示 ${game.hints} 次　撤销 ${game.undos} 次</p>`,actions,label(spec),lobby);
  }
  function pause() {
    if(!playing)return;
    modal('已暂停','<p>已回收 '+E.banked(game.state)+' 张，共 '+game.moves.length+' 步。'+(writable?'进度已保存在本机。':'本机存储不可用，请勿刷新页面。')+'</p>',
      [['继续游戏',resume],['主菜单',lobby],['认输',()=>modal('确认认输？','<p>本局会计入认输次数，结束后不可撤销。</p>',[['继续游戏',resume],['确认认输',()=>complete(false)]])]],label(game.spec));
  }
  $('pause').onclick=pause;
  $('restart').onclick=()=>{
    const spec=game.spec;
    const actions=[['重开本局',()=>start(E.create(spec))],['取消',resume]];
    if(spec.mode==='free')actions.unshift(['重新洗牌',()=>start(E.create(random()))]);
    modal('重新开始？','<p>本局当前进度将被替换，战绩保留。</p>',actions,label(spec),resume);
  };
  $('undo').onclick=undo;
  $('hint').onclick=hint;
  $('auto').onclick=finish;
  function pick(k,i) {
    if(!playing||autoTimer!==null)return;
    advice=null;
    const s=game.state;
    if(k==='stock'){
      if(!commit('.')){selected=null;marks();setTip('牌堆已经翻完。')}
      return;
    }
    if(selected){
      const t=E.transfer(s,selected.k,k,selected.i);
      if(t){commit(t.code);return}
      if(k===selected.k&&i===selected.i){
        const choices=E.options(s,k,i);
        const best=choices.find(t=>E.bases.includes(t.to)&&E.safe(s,t.card))||
          choices.find(t=>E.tabs.includes(t.to)&&s[t.to].length)||choices[0];
        if(best){commit(best.code);return}
        selected=null;marks();setTip('这张牌暂时没有可用位置。');return;
      }
    }
    if(!Number.isInteger(i)||i<0){
      selected=null;marks();setTip(E.tabs.includes(k)?'空列只能放 K 或以 K 开头的牌叠。':'回收区按同一花色从 A 开始。');return;
    }
    const valid=E.options(s,k,i);
    selected={k,i};marks();
    setTip(cardName(s[k][i])+' · '+(valid.length?'选择亮起的位置，或再点一次快捷移动。':'暂时无法移动，试试别的牌。'));
  }
  board.addEventListener('click',e=>{
    if(suppressClick&&e.detail)return;
    const pile=e.target.closest('[data-pile]'), b=e.target.closest('button');
    if(!pile||(!b&&!selected)){selected=advice=null;marks();setTip(defaultTip());return}
    const k=pile.dataset.pile;
    if(k==='w'&&!b)return;
    const keyboard=e.detail===0;
    pick(k,Number(b?.dataset.at));
    if(keyboard&&playing&&!b?.isConnected){
      const p=k==='stock'?$('stock'):$('pile'+k);
      p?.querySelector('button:last-of-type')?.focus({preventScroll:true});
    }
  });
  function clearPointer() {
    if(pointer&&board.hasPointerCapture(pointer.id))board.releasePointerCapture(pointer.id);
    pointer=null;
    board.querySelectorAll('.dragging').forEach(el=>el.classList.remove('dragging'));
    ghost.hidden=true;ghost.replaceChildren();
  }
  board.addEventListener('pointerdown',e=>{
    suppressClick=false;
    if(!playing||autoTimer!==null||!e.isPrimary||e.button!==0)return;
    const b=e.target.closest('button[data-at]');
    if(!b)return;
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,b,k:b.parentElement.dataset.pile,i:+b.dataset.at,drag:false};
  });
  board.addEventListener('pointermove',e=>{
    const p=pointer;
    if(!p||p.id!==e.pointerId||!playing)return;
    if(!p.drag){
      if(Math.hypot(e.clientX-p.x,e.clientY-p.y)<6)return;
      if(!p.b.isConnected){clearPointer();return}
      p.drag=true;
      board.setPointerCapture(p.id);
      selected={k:p.k,i:p.i};advice=null;marks();
      const rect=p.b.getBoundingClientRect();
      p.dx=p.x-rect.left;p.dy=p.y-rect.top;
      for(let b=p.b;b;b=b.nextElementSibling){
        const copy=document.createElement('div');
        copy.className='tile';
        copy.innerHTML=b.innerHTML;
        copy.style.top=(b.getBoundingClientRect().top-rect.top)+'px';
        ghost.append(copy);
        b.classList.add('dragging');
      }
      ghost.hidden=false;
    }
    ghost.style.transform='translate('+(e.clientX-p.dx)+'px,'+(e.clientY-p.dy)+'px)';
  });
  window.addEventListener('pointerup',e=>{
    const p=pointer;
    if(!p||p.id!==e.pointerId)return;
    if(!p.drag){clearPointer();return}
    const to=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-pile]')?.dataset.pile;
    suppressClick=true;clearPointer();selected=null;
    const t=to&&to!=='stock'&&E.transfer(game.state,p.k,to,p.i);
    if(t)commit(t.code);
    else{marks();setTip('这里接不上。要红黑交替、点数递减，空列用 K。')}
  });
  window.addEventListener('pointercancel',()=>{
    clearPointer();selected=null;
    if(playing){marks();setTip(defaultTip())}
  });
  window.addEventListener('keydown',e=>{
    if(!playing||sheet.open||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||
       e.target.closest?.('#arcade-chat,dialog,input,textarea,select,[contenteditable=true]'))return;
    const key=e.key.toLowerCase();
    if(key==='escape'){
      if(selected||advice){selected=advice=null;clearPointer();marks();setTip(defaultTip())}
      else pause();
      e.preventDefault();return;
    }
    if(autoTimer!==null||pointer)return;
    if(key===' '){commit('.')}
    else if(key==='u')undo();
    else if(key==='h')hint();
    else if(key==='a')finish();
    else if(/^[1-7w]$/.test(key))pick(key,game.state[key].length-1);
    else return;
    e.preventDefault();
  });
  // A modal here would steal focus from chat or cover the shared memo.
  window.addEventListener('arcade-pause',()=>{
    if(!playing)return;
    active(false);
    $('play').inert=true;
    $('menu').parentElement.inert=true;
    $('away').hidden=false;
  });
  $('backtoplay').onclick=()=>{
    $('away').hidden=true;
    $('play').inert=false;
    $('menu').parentElement.inert=false;
    resume();
  };
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('resize',()=>{clearPointer();if(playing)render()});
  setInterval(()=>{
    if(playing){game.seconds++;$('time').textContent=duration(game.seconds);if(game.seconds%10===0)save()}
    else if(!game&&!sheet.open&&$('daily').dataset.day!==date()){
      $('daily').dataset.day=date();refresh();
    }
  },1000);
  audioLabel();lobby();
})();
