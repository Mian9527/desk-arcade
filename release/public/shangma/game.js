'use strict';
(()=>{
  const E=window.Shangma,$=id=>document.getElementById(id);
  const stage=$('stage'), sheet=$('sheet'), key='shangma.table.1.';
  const {names,modes}=E,seats=names.map((_,i)=>i);
  const signed=n=>n>0?'+'+n:String(n), name=t=>E.tiles[t];
  const btn=(cmd,text,css='',disabled=false)=>`<button data-do="${cmd}" class="${css}" ${disabled?'disabled':''}>${text}</button>`;
  const label={knock:'敲听',win:'胡牌',out:'打出',chi:'吃',pong:'碰',kong:'明杠',hidden:'暗杠',add:'补杠',pass:'过'};
  const desc={
    knock:'先敲听再胡，敲后锁手。门清、清一色翻番，无花果底 10，单份最高 128 分。',
    pure:'主攻清一色、混一色、碰碰胡。八花和乱风向可特别成牌，三口承包可选。',
    wild:'翻一张定百搭，手中百搭能补顺子、刻子或对子。只收自摸，四百搭直接胡。'
  };
  let g,mode='knock',bao=true,playing=false,timer,fast=false,sorted=true,sel=-1,hint='',ctx;
  const warn=()=>$('notice').textContent='本机存储受限，本页可继续。离开前请注意保存状态。';
  function read(k){try{return localStorage.getItem(key+k)}catch{warn()}}
  function write(k,v){try{localStorage.setItem(key+k,v)}catch{warn()}}
  const saves={};
  for(const n of [1,8]){
    const raw=read(n);
    if(raw==null)continue;
    const s=E.load(raw);
    if(s?.length===n)saves[n]=s;
    else $('notice').textContent='已忽略异常牌谱，可以另开新桌。';
  }
  let audio=read('sound')!=='off';
  function sound(){
    $('sound').textContent='音效 '+(audio?'开':'关');
    $('sound').setAttribute('aria-pressed',String(audio));
  }
  function note(freq=610){
    if(!audio)return;
    try{
      ctx??=new (window.AudioContext||window.webkitAudioContext)();
      if(ctx.state==='suspended')ctx.resume();
      const o=ctx.createOscillator(),v=ctx.createGain(),t=ctx.currentTime;
      o.type='triangle';o.frequency.value=freq;
      v.gain.setValueAtTime(.09,t);v.gain.exponentialRampToValueAtTime(.001,t+.16);
      o.connect(v).connect(ctx.destination);o.start();o.stop(t+.17);
    }catch{}
  }
  const positions=['','4','17','048','0268','02468','023568','0123458','01235678','012345678'];
  function picture(t){
    if(t<9)return '<b>'+'一二三四五六七八九'[t]+'</b><b class="red">萬</b>';
    if(t>=27)return '<strong>'+('東南西北中發白'[t-27])+'</strong>';
    const n=t%9+1;
    let content='';
    if(n===1&&t===18)content='<path fill="#146952" d="M10 14Q43 3 43 43L54 56L41 52L52 82L27 60Q5 59 14 29L23 21Z"/><circle fill="#cb3933" cx="27" cy="18" r="10"/><circle cx="28" cy="17" r="3"/><path fill="#ffdfa3" d="M22 33Q40 39 33 56Q17 44 22 33"/>';
    else for(const ch of positions[n]){
      const k=+ch, x=n===2?32:k%3*20+12;
      const y=n===2?(k===1?25:65):Math.floor(k/3)*29+16;
      const color=(t<18?['#bc3131','#0a7665','#143855']:['#0a7665','#143855','#bd3535'])[k===4||n===1?0:k%3===0?1:2];
      if(t<18)content+=`<g transform="translate(${x} ${y}) scale(${n===1?2.55:n===2?1.66:1})"><circle r="10" fill="${color}"/><circle r="6.5" fill="none" stroke="#fff5cd" stroke-width="1.5"/><circle r="2.3" fill="#ffe8ad"/></g>`;
      else content+=`<path stroke="${color}" stroke-width="7" stroke-linecap="round" d="M${x} ${y-9}v18"/><path stroke="${color}" stroke-width="4" d="M${x-6} ${y}h12"/>`;
    }
    return `<svg aria-hidden="true" viewBox="0 0 64 90">${content}</svg>`;
  }
  const faces=Array.from({length:34},(_,t)=>picture(t));
  function tile(t,cls=''){
    return `<span role="img" class="tile ${cls}" title="${name(t)}" aria-label="${name(t)}">${faces[t]}</span>`;
  }

  function active(enabled){
    clearTimeout(timer);window.ArcadeSolo?.active(enabled);
    $('pause').hidden=!playing;
  }
  function home(){
    sheet.close();g=null;playing=false;active(false);
    stage.innerHTML=`<section class="welcome"><div class="art"><img src="cover.svg" alt="浦江夜色与上海牌桌"></div>
      <div class="intro"><div class="kicker">海 上 夜 局　 ◆　 四 人 桌</div>
      <h1>上海麻将</h1><p>一人对三家电脑　·　家庭娱乐积分</p>
      <div class="tabs">${Object.entries(modes).map(([m,text])=>btn(m,text,m===mode?'chosen':'')).join('')}</div>
      <div class="desc">${desc[mode]}</div>
      <div class="choice">${mode==='pure'?btn('bao','三口承包 '+(bao?'开':'关')):'中、发、白作花'}${btn('guide','看本桌规则 ›','link')}</div>
      <div class="starts">${btn('new1','一局快打','gold')}${btn('new8','八局巡桌')}</div>
      <div class="saved">${[1,8].map(n=>{
        const s=saves[n];return s?btn('load'+n,(s.result?'看结算':'继续')+' · '+modes[s.mode]+' '+s.round+'/'+n):'';
      }).join('')}</div>
      <small>短局和八局分别自动保存　·　民间桌规选编</small></div></section>`;
  }
  function open(title,body,controls=btn('back',playing?'继续游戏':'知道了','gold')){
    active(false);
    sheet.innerHTML=`<h2 id="heading">${title}</h2>${body}<div class="foot">${controls}</div>`;
    if(!sheet.open)sheet.showModal();
    sheet.scrollTop=0;
  }
  function guide(){
    const rules={
      knock:'敲听需打出一张后有听口。敲后只可摸打，能胡必胡，摸到可补杠的牌须补杠。成胡以花数加 1 为底，没花改底 10。清一色两番，混一色、碰碰胡、门清、大吊车和补摸胡各一番。每份封顶 128。',
      pure:'中发白当字牌。清一色、混碰、大吊车、杠开各 10，清碰 20。全字成型 40，乱风向 20。天胡 100，闲家尚未出牌便成型 80，八花自摸 60，多项就高。其他须混一色或碰碰胡，底 2 加花数，满八花记 10，未满门清翻倍，接炮至少一花。开三口承包后，双方中一人吃碰杠另一家三次即互包。自摸每位承包家独付五份，接炮每位承包家另付一份。',
      wild:'按指示牌同门下一张定百搭，九回一、北回东，花牌翻东。手中百搭补任意牌，吃碰杠按本牌。底 1 加花、百搭张数和门清 1 分。门清、无百搭、跑百搭、大吊车、杠开各一番，四百搭独计两番，最多三番。跑百搭指有百搭且摸入任何牌都能成组。'
    };
    open(modes[mode]+' · 家庭桌规',`<h3>四组一对</h3>
      <div class="example">${[0,1,2,12,13,14,24,25,26,27,27,27,5,5].map(t=>tile(t)).join('')}</div>
      <p>同门三连、三张相同或开杠各算一组，另留一对。上家打牌可吃，各家可碰杠。胡优先，其次碰杠，再吃，同级截胡。吃碰不可打回原牌，吃头尾也不能换吃，仅剩一张除外。</p>
      <h3>${modes[mode]}</h3><p>${desc[mode]} ${rules[mode]}</p>
      <p>共 144 张，春夏秋冬梅兰竹菊作花，敲麻和百搭另将中发白作花。摸花、杠均从尾部补摸，补摸胡按杠开。风刻计一花，箭刻两花，明杠再加一花。暗杠通常加两花，清混碰数牌暗杠加一花。门清允许暗杠。</p>
      <p>每番翻倍。无承包时自摸各付一份，接炮由放铳者付一份，抢补杠每份乘三。清混碰和百搭桌荒庄后下一局翻倍，赢家接庄，荒庄连庄。八局累计积分高者胜。提示只看自己的手牌和桌上明牌。</p>
      <p>点牌预览，再点一次或回车打出。敲听需点按钮。方向键换牌，H 提示，空格过，Esc 暂停，B 随手记。牌河显示末十二张，明牌簿可看全部。</p>`);
    window.ArcadeSolo?.guide?.('#heading');
  }
  function pause(){
    if(playing&&!sheet.open)open('歇一歇',`<p>${modes[g.mode]} · 第 ${g.round} 局。已停在当前行动。</p>`,
      btn('home','返回选桌')+btn('retry','重新开桌')+btn('back','继续游戏','gold'));
  }
  const hand=()=>sorted?E.sorted(g.p[0].h):g.p[0].h;
  const setText=(p,i)=>p.m.map(m=>{
    const group=m.kind==='chi'?E.sorted(m.a).map(name).join(''):name(m.a[0]);
    return `<span class="meld">${label[m.kind]}${i&&m.kind==='hidden'&&!g.result?'':group}</span>`;
  }).join('');
  function seat(i){
    const p=g.p[i],partner=i&&g.bao&&E.liable(g,0).includes(i);
    return `<section class="seat ${E.actor(g)===i?'lit':''}">
      <div class="caption"><b>${names[i]}${i===g.dealer?'<em>庄</em>':''}${p.ready?'<em>听</em>':''}</b><span>${signed(g.total[i])} 分</span></div>
      <div class="sub">✿ ${p.f.length}　手牌 ${p.h.length} 张 ${partner?'· 互包':''}</div>
      <div class="melds">${setText(p,i)}</div>
      <div class="river">${p.river.slice(-12).map(t=>tile(t)).join('')||'<small>尚未出牌</small>'}</div></section>`;
  }
  function details(){
    open('明牌簿',seats.map(i=>{
      const p=g.p[i];
      return `<h3>${names[i]} · 花 ${p.f.length}</h3><p>${p.f.map(name).join(' ')||'暂无花牌'}</p><div class="melds">${setText(p,i)}</div>
        <div class="river">${p.river.map(t=>tile(t)).join('')||'尚未出牌'}</div>`;
    }).join(''));
  }
  const moveName=a=>a.k==='pass'?'过':label[a.k]+' '+(a.take&&a.k==='chi'?a.take.map(name).join('、'):name(a.t));
  function show(){
    sheet.close();
    if(g.result)return finish();
    playing=true;active(true);
    const actor=E.actor(g),p=g.p[0],mine=!actor,list=mine?E.legal(g):[],h=hand(),t=h[sel];
    const own=mine&&g.phase==='play';
    const discard=list.findIndex(a=>a.k==='out'&&a.t===t);
    const extra=list.map((m,index)=>m.k==='out'||(m.k==='knock'&&m.t!==t)?'':btn('act'+index,moveName(m),m.k==='win'||m.k==='knock'?'gold':'jade')).join('');
    const wait=list.find(a=>a.k==='knock'&&a.t===t);
    const message=!mine?names[actor]+' 正在看牌…':!own?names[g.at]+(g.phase==='rob'?' 补杠 ':' 打出 ')+name(g.tile):t!=null?'选中 '+name(t):p.ready?'敲听 · 摸打':g.draw!==-1?'摸到 '+name(g.draw):'副露后请出牌';
    const info=wait?'可敲听 · '+wait.list.map(name).join(' '):list.some(a=>a.k==='knock')?'选有金边的手牌可敲听':own?'点牌预览，再点一次打出':'胡优先于碰杠和吃';
    const last=g.log[0],special=g.w>=0?'翻 '+name(g.indicator)+' · 百搭 '+name(g.w):g.bao?'三口承包':'';
    stage.innerHTML=`<section class="game">
      <div class="bar"><b>${modes[mode]}　${g.round}/${g.length} 局　${special}${g.huang?' ×2':''}</b><div>${btn('speed',fast?'快速':'常速')}${btn('book','明牌簿')}</div></div>
      <div class="felt"><div class="opponents">${[3,2,1].map(seat).join('')}</div>
      <div class="center"><div class="wall"><small>余牌</small><strong>${g.wall.length}</strong></div>
      <div class="focus">${last?(last.t>=0?tile(last.t):'')+'<b>'+names[last.i]+' '+last.label+'</b>':'<b>浦江听潮</b>'}</div>
      <div class="news">${g.log.slice(1,4).map(x=>'<div>'+names[x.i]+' '+x.label+' '+(name(x.t)||'')+'</div>').join('')}</div></div>${seat(0)}</div>
      <div class="commands"><div role="status"><b>${message}</b><small>${hint||info}</small></div>
      <div class="buttons">${btn('sort',sorted?'摸牌序':'理牌')}${btn('hint','提示','',!mine)}${extra}${own&&list.some(a=>a.k==='out')?btn('act'+discard,'打出','gold',discard<0):''}</div></div>
      <div class="rack">${h.map((v,i)=>{
        const can=list.some(a=>a.k==='knock'&&a.t===v),draw=own&&v===g.draw&&i===h.lastIndexOf(v);
        const tag=(v===g.w?'百搭':can?'敲':draw?'摸':'')+name(v);
        return `<button data-do="pick${i}" aria-label="${tag}" class="piece ${sel===i?'selected':''} ${can?'fresh':''}" ${own&&list.some(a=>a.k==='out'&&a.t===v)?'':'disabled'}>${tile(v,v===g.w?'wild':'')}<small>${tag}</small></button>`;
      }).join('')}</div><div class="keys">← → 选牌　回车打出　H 提示　Esc 暂停　B 随手记</div></section>`;
    if(!mine)timer=setTimeout(()=>move(E.choose(E.view(g))),fast?180:630);
    else if(p.ready&&list.length===1&&list[0].k==='out')timer=setTimeout(()=>move(list[0]),fast?220:690);
  }
  function finish(){
    playing=false;active(false);
    const {winner:i,kind,t,delta,sc,from}=g.result,over=g.round===g.length,top=Math.max(...g.total);
    const who=names.filter((_,j)=>g.total[j]===top).join('、');
    const head=i<0?'荒庄':names[i]+' · '+({self:'自摸',ron:'接炮',rob:'抢杠胡'})[kind]+' '+name(t);
    stage.innerHTML=`<section class="sheet"><div class="kicker">${modes[mode]}　·　第 ${g.round} / ${g.length} 局</div>
    <h2>${head}</h2><p>${over?'最高分 · '+who:'下一庄 · '+names[i<0?g.dealer:i]}</p>
    <div class="scores">${seats.map(j=>`<div class="${g.total[j]===top?'lead':''}">${names[j]} <b>${signed(delta[j])}</b><small>累计 ${g.total[j]}</small></div>`).join('')}</div>
    <div class="foot">${btn('home','选桌')}${over?btn('again','再来一场','gold'):btn('next','下一局','gold')}</div>
    ${sc?`<div class="bill"><h3>${kind==='self'?'自摸':names[from]+' 供牌'}　${sc.special.join(' · ')}</h3>
    <div class="example">${E.sorted(g.p[i].h.concat(kind==='self'?[]:[t])).map(v=>tile(v)).join('')}</div><div class="melds">${setText(g.p[i],i)}</div>
    <p>花 ${g.p[i].f.length}　牌型花 ${sc.hard}　底 ${sc.base} 分　${sc.fan.map(([l,n])=>l+' '+n+'番').join('　')}</p>
    <p>计 ${sc.n} 番 ×${2**sc.n}　${sc.rob===3?'抢杠 ×3':''} ${g.huang?'荒庄 ×2':''}　每份 ${sc.pay} 分${sc.raw>sc.pay?'（封顶）':''}</p>
    ${seats.filter(j=>delta[j]<0).map(j=>`<div class="entry">${names[j]} → ${names[i]}<b>${-delta[j]/sc.pay} 份　${-delta[j]} 分</b></div>`).join('')}</div>`:'本局不计分'}</section>`;
    window.scrollTo(0,0);
  }
  function commit(){
    saves[g.length]=g;write(g.length,E.save(g));sel=-1;hint='';show();
  }
  function move(m){if(!m||sheet.open||g.result)return;E.act(g,m);note(g.result?960:m.k==='out'?410:720);commit()}
  function select(i,confirm=false){
    if(E.actor(g)!==0||g.phase!=='play')return;
    const m=E.legal(g).find(a=>a.k==='out'&&a.t===hand()[i]);
    if(!m)return;
    if(confirm&&sel===i)return move(m);
    hint='';sel=i;note();show();
  }
  const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
  function respond(a){
    if(a==='guide')return guide();
    if(a==='pause')return pause();
    if(a==='sound'){audio=!audio;write('sound',audio?'on':'off');sound();note();return}
    if(a==='home')return home();
    if(a==='back'){sheet.close();if(playing)show();return}
    if(Object.hasOwn(modes,a)){mode=a;home();return}
    if(a==='bao'){bao=!bao;home();return}
    if(a==='retry'||a.startsWith('new')){
      const n=a==='retry'?g.length:+a.slice(3);
      if(saves[n]&&(!saves[n].result||saves[n].round<n))return open('另开新桌？','<p>将替换原有的'+n+'局进度。</p>',btn('back','取消')+btn('start'+n,'确认新开','gold'));
      a='start'+n;
    }
    if(a==='again')a='start'+g.length;
    if(a.startsWith('start')){g=E.create(mode,+a.slice(5),seed(),bao);commit();window.scrollTo(0,0);return}
    if(a.startsWith('load')){g=saves[+a.slice(4)];mode=g.mode;if(mode==='pure')bao=g.bao;sel=-1;hint='';show();return}
    if(a==='next'){g=E.next(g,seed());commit();return}
    if(!playing)return;
    if(a==='book')return details();
    if(a==='speed'){fast=!fast;show();return}
    if(a==='sort'){sorted=!sorted;sel=-1;hint='';show();return}
    if(E.actor(g)!==0)return;
    if(a.startsWith('pick'))return select(+a.slice(4),true);
    if(a.startsWith('act'))return move(E.legal(g)[+a.slice(3)]);
    if(a==='hint'){
      const m=E.choose(E.view(g));
      hint='建议'+moveName(m);sel=['knock','out'].includes(m.k)?hand().lastIndexOf(m.t):-1;
      show();
    }
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('button');
    if(b&&!b.disabled&&(!sheet.open||sheet.contains(b)))respond(b.dataset.do||b.id);
  });
  window.addEventListener('keydown',e=>{
    if(!playing||sheet.open||e.repeat||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog')||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape')return pause();
    if(E.actor(g)!==0)return;
    if(e.code==='KeyH')respond('hint');
    else if(e.target.closest?.('button,a')&&['Enter',' '].includes(e.key))return;
    else if(e.code==='Space')move(E.legal(g).find(m=>m.k==='pass'));
    else if(e.key==='Enter'&&sel>=0)select(sel,true);
    else if(['ArrowRight','ArrowLeft'].includes(e.key)){
      const h=hand(),dir=e.key==='ArrowRight'?1:-1;
      const start=sel<0?(dir===1?-1:0):sel;
      const choices=E.legal(g).filter(m=>m.k==='out');
      for(let n=1;n<=h.length;n++){
        const i=(start+dir*n+h.length)%h.length;
        if(choices.some(m=>m.t===h[i])){select(i);break}
      }
    }else return;
    e.preventDefault();
  });
  for(const event of ['blur','arcade-pause','pagehide'])window.addEventListener(event,pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  sheet.addEventListener('cancel',e=>{e.preventDefault();if(!playing)sheet.close()});
  sound();home();
})();
