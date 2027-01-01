'use strict';
(()=>{
 const E=window.Zipai,{tables,names,letters,show,red,points}=E;
 const $=id=>document.getElementById(id),main=$('game'),panel=$('panel');
 const key='zipai.match.v1',pref='zipai.preferences.v1';
 globalThis.window?.ArcadeSolo?.track?.('tokens',()=>state);
 let state=null,stored=null,table='gui',bonus=false,sound=true,speed=false,order=0;
 let page='menu',timer,selected=-1,hint=-1,ctx,modal='',copy=0;
 const signed=v=>v>0?'+'+v:String(v);
 const btn=(a,label,cls='',data='',disabled=false)=>`<button data-act="${a}" class="${cls}" data-n="${data}" ${disabled?'disabled':''}>${label}</button>`;
 const status=t=>{$('storage').textContent=t};
 try{
  const raw=localStorage.getItem(key);
  stored=E.load(raw);
  if(raw&&!stored)status('进度损坏，已跳过。可重新开局。');
  const opts=JSON.parse(localStorage.getItem(pref));
  if(Array.isArray(opts)){
   sound=opts[0]!==false;speed=opts[1]===true;
   order=[0,1,2].includes(opts[2])?opts[2]:0;
  }
 }catch{status('未能读取本地记录，仍可开局。')}
 function remember(){
  try{localStorage.setItem(pref,JSON.stringify([sound,speed,order]))}catch{status('设置仅在本页保留')}
 }
 function persist(){
  if(state.length!==6)return;
  const data=E.save(state);
  stored=state;
  try{
   localStorage.setItem(key,data);
   if(localStorage.getItem(key)!==data)throw Error();
   status('');
  }catch{status('存档写入失败，进度仅在本页保留')}
 }
 function music(type){
  if(!sound)return;
  try{
   ctx??=new (window.AudioContext||window.webkitAudioContext)();
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   const notes=type==='胡'?[392,494,587,784]:type==='输'?[392,330,294]:
    type==='摸'?[450]:type==='打'?[205,155]:type==='选'?[620]:[440,659];
   notes.forEach((f,i)=>{
    const t=ctx.currentTime+i*(type==='打'?.037:.095);
    const osc=ctx.createOscillator(),amp=ctx.createGain();
    osc.type='triangle';osc.frequency.value=f;
    amp.gain.setValueAtTime(.001,t);amp.gain.exponentialRampToValueAtTime(.09,t+.007);
    amp.gain.exponentialRampToValueAtTime(.0001,t+(notes.length>2?.52:.155));
    osc.connect(amp);amp.connect(ctx.destination);osc.start(t);osc.stop(t+.6);
   });
  }catch{}
 }
 function soundLabel(){$('sound').textContent='音效 '+(sound?'开':'关')}
 function activate(value){
  window.ArcadeSolo?.active(value);
  $('pause').hidden=page!=='play';
 }
 const round=s=>s.previous.length+1;
 const caption=s=>s.length===1?'单局':`第 ${round(s)} / 6 局`;
 const details=t=>`${t.min} 胡起 · ${t.desc}`;
 const special=t=>t.both?'可碰打牌，坎可接打牌开舵。起手可三拢、五坎。':'只碰翻牌，只接翻牌开舵。过碰后再成此刻不计胡。';
 function menu(){
  clearTimeout(timer);page='menu';activate(false);state=null;
  const t=tables[table];
  document.body.className='lobby';
  main.innerHTML=`<section class="hero">
    <div class="kicker">桂 柳 两 地　/　三 人 桌</div>
    <h1>广西字牌</h1>
    <p class="lead">你坐庄，迎战阿漓与柳叔。凑齐七比，翻醒计分。</p>
    <div class="tabs">${Object.entries(tables).map(([id,r])=>btn('table',r.title,id===table?'on':'',id)).join('')}</div>
    <div class="desc"><strong>${details(t)}</strong><p>${special(t)}</p></div>
    ${btn('bonus',`<i>${bonus?'✓':'＋'}</i> 自定红碰加倍 <small>小红 2 胡　大红 6 胡</small>`,bonus?'toggle on':'toggle')}
    <div class="start">${btn('quick','单局开桌　›','primary')}${btn('long','六局联赛')}</div>
    ${stored?btn('resume',`${stored.result&&round(stored)===6?'查看联赛成绩':'继续联赛'} · ${tables[stored.table].title}　${caption(stored)}　${signed(stored.totals[0])} 分`,'resume'):''}
    <small>民间玩法选编　·　仅娱乐积分　·　单局不覆盖联赛</small>
   </section>`;
 }
 function tile(c,cls=''){
  return `<span class="tile ${red(c)?'red':''} ${cls}"><b>${letters[c]}</b><i>${c>=10?'大':'小'}</i></span>`;
 }
 function groups(list,hide=false){
  return list.map(g=>{
   const secret=hide&&!['吃','碰','开舵'].includes(g.kind);
   const cards=secret?(g.kind==='过扫'?letters[g.cards[0]]+'◇◇':'◇'.repeat(g.cards.length)):
    g.cards.map(c=>`<b class="${red(c)?'red':''}">${letters[c]}</b>`).join('');
   return `<span class="meld ${secret?'covered':''}"><small>${secret?'暗':g.kind+' '+g.hu}</small>${cards}</span>`;
  }).join('');
 }
 function seat(i){
  const p=state.players[i];
  return `<article class="seat ${state.turn===i?'turn':''}">
   <div class="identity"><span class="seal">${i===1?'漓':'柳'}</span><span><strong>${names[i]}${state.dealer===i?' · 庄':''}</strong>
   <small>散牌 ${p.hand.length}　${signed(state.totals[i])} 分</small></span></div>
   <div class="melds">${groups(p.groups,true)||'<small>尚未成比</small>'}</div>
  </article>`;
 }
 function label(a){
  if(a.type==='打')return '打 '+letters[a.c];
  if(a.type==='吃')return a.groups.map((g,i)=>(i?'比 ':'吃 ')+show(g.cards)).join(' · ')+`（${points(a.groups)}胡）`;
  if(a.type==='碰')return '碰 '+show(a.groups[0].cards)+'（'+a.groups[0].hu+'胡）';
  if(a.type==='胡')return '胡牌 · '+state.pending.hu+' 胡';
  return a.type;
 }
 const sorts=['大小','同点','红黑'];
 function render(){
  clearTimeout(timer);
  const s=state,t=tables[s.table],p=s.players[0],o=s.offer;
  const options=E.actions(s),manual=!s.turn&&['打','接','胡'].includes(s.phase);
  const discard=manual&&s.phase==='打';
  let prompt,controls='';
  if(discard){
   prompt=selected<0?'轮到你出牌 · 选一张散牌':`已选 ${letters[options[selected].c]} · 再点一次打出`;
   controls=btn('move',selected<0?'出牌':label(options[selected]),'primary',selected,selected<0);
  }else if(manual){
   prompt=s.phase==='胡'?'已成牌 · 有胡必胡':s.queue[0].kind==='碰'?'有对子，可以碰':'选一种吃法 · 同字须一起下比';
   controls=options.map((a,i)=>btn('move',label(a),a.type==='过'?'':hint===i?'primary picked':'primary',i)).join('');
  }else{
   prompt=names[s.turn]+({打:'正在选牌',接:'正在考虑',定:' · '+options[0].type,摸:'即将翻牌',胡:'已成牌'}[s.phase]);
  }
  const loose=p.hand.slice().sort((a,b)=>order===0?a-b:order===1?a%10-b%10||a-b:Number(red(b))-Number(red(a))||a-b);
  const hand=loose.map((c,i)=>{
   const k=options.findIndex(a=>a.c===c);
   const duplicate=i-loose.indexOf(c),raised=discard&&selected===k&&duplicate===copy;
   return `<button class="piece ${raised?'raised':''}" data-act="select" data-n="${k}" data-copy="${duplicate}" aria-pressed="${raised}" aria-label="${letters[c]}" ${discard?'':'disabled'}>${tile(c)}</button>`;
  }).join('');
  const shown=o||s.last;
  const display=o?names[o.from]+(o.draw?'翻牌':'打出'):shown?shown.taken||'上张 · 已过':'庄家挡底';
  let advice='';
  if(manual&&hint>=0)advice='建议'+label(options[hint])+(discard?'，尽量保留成比与对子。':options[hint].type==='过'?'，留住手上的搭子。':'，优先成比。');
  if(discard&&selected>=0){
   const v=E.view(s);
   const outs=E.waits({...p,hand:E.remove(p.hand,[options[selected].c])},t,s.bonus,v.seen);
   if(outs.length)advice='打出后可自摸胡　'+outs.map(c=>letters[c]).join('、')+'（未扣暗牌）';
  }
  main.innerHTML=`<section class="board">
    <div class="boardhead"><strong>${t.title}　${caption(s)}</strong><span>${t.min} 胡起 · ${t.step} 胡一${t.unit}${s.bonus?' · 红碰':''}</span>
    ${btn('speed',speed?'快放':'常速')}${btn('log','牌谱')}</div>
    <div class="seats">${seat(2)}${seat(1)}</div>
    <div class="center">
     <div class="deck"><div class="back"></div>余 ${s.deck.length} 张</div>
     <div class="focus">${tile(shown?shown.c:s.face,o?'fresh':'')}<small>${display}</small></div>
     <div class="news" aria-live="polite">${s.log.slice(0,3).map(m=>`<div>${m}</div>`).join('')}</div>
    </div>
    <div class="river"><small>牌河</small>${s.river.map(x=>`<span class="${red(x.c)?'red':''}">${letters[x.c]}</span>`).join('')||'<small>翻牌不入手，没人接就入河</small>'}</div>
    <div class="own"><div><strong>你${s.dealer===0?' · 庄':''}　${points(p.groups)} 胡</strong><small>${signed(s.totals[0])} 分　散牌 ${p.hand.length}</small></div><div class="melds">${groups(p.groups)||'<small>锁定的牌组会放在这里</small>'}</div>
    ${btn('sort','理牌 · '+sorts[order])}</div>
    <div class="hand">${hand||'<small>已无散牌</small>'}</div>
    <div class="command"><div role="status"><strong>${prompt}</strong><small>${advice||(manual?'可点提示，按 H 也能查看建议':'系统自动翻牌与处理必行动作')}</small></div>
     <div class="actions">${manual&&options.length>1?btn('hint','提示'):''}${controls}</div></div>
   </section>`;
  if(page==='play'&&!manual)timer=setTimeout(()=>{
   if(page==='play'&&!document.hidden)move(E.choose(E.view(s)));
  },speed?260:s.phase==='摸'?650:980);
 }
 function play(){
  page='play';document.body.className='playing';
  if(document.hidden)return pause();
  activate(true);render();
 }
 function move(index){
  const action=E.actions(state)[index];
  if(!action)return;
  E.step(state,index);selected=hint=-1;copy=0;persist();
  music(state.result?(state.result.who===0?'胡':'输'):action.type);
  if(state.result)settle();
  else render();
 }
 function settle(){
  page='result';activate(false);document.body.className='playing';
  const s=state,r=s.result,t=tables[s.table],final=round(s)===s.length;
  const title=r.who<0?'流局':r.who===0?'你胡牌了':names[r.who]+'胡牌';
  const champion=names.filter((_,i)=>s.totals[i]===Math.max(...s.totals)).join('、');
  const source=r.special|| (r.self?'自摸':r.payer!==null?names[r.payer]+'点炮':'接翻牌');
  main.innerHTML=`<section class="sheet">
   <div class="kicker">${t.title}　/　${caption(s)}</div>
   <h2>${title}</h2>
   ${r.who<0?'<p>底牌用尽，三家积分不变。</p>':`
    <strong>${source}${r.last?' · 海底':''}${s.offer?' · 胡 '+letters[s.offer.c]:''}　${r.hu} 胡　红 ${r.reds} / 黑 ${r.groups.flatMap(g=>g.cards).length-r.reds}</strong>
    <div class="melds">${groups(r.groups)}</div>
    <p>${r.base} ${t.unit} × ${r.factor} ＋ 奖励 ${r.extra} ＋ 醒 ${r.unit-r.base*r.factor-r.extra} ＝ 每份 ${r.unit} 分</p>
    <small>${r.flips.map(f=>`翻 ${letters[f.c]} → ${show(f.targets)} 中 ${f.hits} 张`).join('　')||'无牌可翻醒'}　·　${r.payer===null?'其余两家各计一份':'点炮者计两份'}</small>`}
   <div class="scores">${names.map((n,i)=>`<div><span>${n}</span><b>${signed(r.delta[i])}</b><small>累计 ${signed(s.totals[i])} 分</small></div>`).join('')}</div>
   ${s.length===6&&final?'<h3>联赛结束 · '+champion+' 夺魁</h3>':''}
   <div class="actions">${btn('menu','回到菜单')}${btn('log','看牌谱')}${btn(final?'again':'next',final?s.length===1?'再来一局':'再赛六局':'下一局　›','primary')}</div>
  </section>`;
 }
 function launch(s){
  state=s;selected=hint=-1;copy=0;persist();
  if(s.result)settle();else play();
 }
 const guide=`
 <p>你对两位电脑，顺序是你 → 阿漓 → 柳叔。80 张牌，每字四张。庄家 21 张，亮末张挡底，闲家各 20 张。首局你做庄，之后胡家坐庄，流局换下家。联赛六局比总分。</p>
 <h3>第一手怎么打</h3>
 <p>点选一张，再点它或点出牌。先留对子和能得胡的搭子。以后轮到谁就自动翻一张，不直接拿进手。无人接就入河，下家再翻。吃碰成功要再打出一张。</p>
 <div class="sample">${[1,6,9,17,17,7].map(c=>tile(c)).join('')}</div>
 <p>同大小连三张、同大小二七十、同点两大一小或两小一大，都能成一比。上家打或翻的牌、自己翻的牌能吃。吃小七手上另有小七，必须让余七也成比一起亮出，如用五六七和二七十。凑不齐就不能吃。</p>
 <h3>接牌先后</h3>
 <p>先强制扫、扫穿，再胡、开舵、碰、吃。同等机会翻牌者先，再按座次。可碰也可吃时，先过碰，再等吃的机会。打过或能吃碰却放过的字，不能再吃碰，仍可胡。吃碰要留一张能打的散牌。</p>
 <p>起手三张锁成坎，四张为扫穿。对子自翻第三张强制扫，过碰再扫称过扫，亮一张，计 0 胡。坎或扫自翻第四张扫穿，别家翻第四张开舵。碰后只要翻出第四张就开舵。第二组起四张免打，起手每多一组四张补一张。</p>
 <h3>七比成牌 · 有胡必胡</h3>
 <p>打牌与翻牌均可胡。平常须七组，若有四张组，七组中必须有且只有一个对子作将。达门槛才成牌，自动择最高胡数。胡时可以不开舵。</p>
 <p>小 / 大字计胡　碰 1 / 3，坎、扫、一二三、二七十 3 / 6，开舵 6 / 9，扫穿 9 / 12。其他组 0 胡。二七十及贰柒拾是红字，自定红碰开启才将其碰分加倍。过碰后胡成的同字刻为 0 胡。</p>
 <h3>地方选桌 · 民间规则选编</h3>
 ${Object.values(tables).map(t=>`<p><b>${t.title}</b>　${details(t)}。<br>${special(t)}</p>`).join('')}
 <p>门槛起一份，每满一档再加一份。桂林自摸加一子，天胡、地胡、三拢或五坎另加一子。三拢或五坎指起手三个四张组或五个三张组，可直接胡。柳州自摸、天胡、地胡、海底任一项使基础舵数翻倍，不叠加。</p>
 <p>庄起手成牌是天胡，闲家胡庄首打是地胡。摸尽底牌为海底。胡后翻一张，同大小下一点是下醒，上一点是上醒，一十循环。每中一张加一份，单字中四张续翻。海底不翻。点炮者负两份，地胡和其他胡法则另两家各负一份。</p>
 <p>快捷键　← → 选牌，回车打出，H 提示，R 理牌，P 暂停。点牌谱查看经过。</p>`;
 function close(){if(panel.open)panel.close();modal=''}
 function popup(kind,title,content,buttons){
  clearTimeout(timer);modal=kind;
  if(page==='play'){page='paused';activate(false)}
  panel.innerHTML=`<h2 id="heading">${title}</h2><div class="text">${content}</div><div class="actions">${buttons}</div>`;
  if(!panel.open)panel.showModal();
  panel.querySelector('.text').scrollTop=0;
 }
 function pause(){
  if(page!=='play'&&page!=='paused')return;
  popup('pause','牌局暂停',`<p>${tables[state.table].title}　${caption(state)} · ${state.length===6?'联赛进度自动保留':'单局离桌后结束'}</p>`,
   btn('menu','回到菜单')+btn('restart','重新开局')+btn('continue','继续游戏','primary'));
 }
 function confirmExit(back){
  const effect=state.length===6?'联赛可从本页菜单继续，离开页面后只能恢复已保存的进度。':'离开后本局结束，无法继续。';
  popup(back?'back':'leave',back?'返回上一级？':'回到菜单？','<p>本局尚未结束。'+effect+'</p>',
   btn('dismiss','取消')+btn(back?'back':'leave','确认离开'));
 }
 function dismiss(){
  const was=modal;close();
  if(page==='paused'){
   if(was==='back'||was==='pause'||was==='guide'||was==='log')play();
   else pause();
  }
 }
 function select(k,duplicate){
  if(k<0)return;
  if(k===selected&&duplicate===copy)return move(k);
  selected=k;copy=duplicate;hint=-1;render();
 }
 function handle(a,n,duplicate=0){
  const k=Number(n);
  if(a==='sound'){sound=!sound;soundLabel();remember();music('选');return}
  if(a!=='move')music('选');
  switch(a){
   case 'table':table=n;menu();break;
   case 'bonus':bonus=!bonus;menu();break;
   case 'quick':launch(E.start(table,1,bonus));break;
   case 'long':
    if(stored&&!(stored.result&&round(stored)===6))popup('new','重开联赛？','<p>新联赛将覆盖原来的六局进度。</p>',btn('dismiss','取消')+btn('new','确认开赛','primary'));
    else launch(E.start(table,6,bonus));break;
   case 'new':close();launch(E.start(table,6,bonus));break;
   case 'resume':launch(stored);break;
   case 'select':select(k,duplicate);break;
   case 'move':move(k);break;
   case 'hint':hint=E.choose(E.view(state));if(state.phase==='打'){selected=hint;copy=0}render();break;
   case 'speed':speed=!speed;remember();render();break;
   case 'sort':order=(order+1)%3;remember();render();break;
   case 'guide':popup('guide','从出一张牌开始',guide,btn('dismiss',page==='paused'?'继续游戏':'知道了','primary'));window.ArcadeSolo?.guide?.('#heading');break;
   case 'log':popup('log','本局牌谱',`<p>挡底 ${letters[state.face]}　·　你已过手或打过 ${show(state.players[0].stale)||'无'}</p>`+
    state.log.map((m,i)=>`<div>${state.log.length-i}　${m}</div>`).join(''),btn('dismiss',page==='paused'?'继续游戏':'返回','primary'));break;
   case 'pause':pause();break;
   case 'continue':close();play();break;
   case 'dismiss':dismiss();break;
   case 'restart':popup('restart','重新开局？','<p>将重新洗牌，'+(state.length===6?'本次联赛积分和进度清零。':'放弃本局。')+'</p>',btn('dismiss','取消')+btn('again','确认重开','primary'));break;
   case 'again':close();launch(E.start(state.table,state.length,state.bonus));break;
   case 'next':launch(E.next(state));break;
   case 'menu':if(page==='paused')confirmExit(false);else menu();break;
   case 'leave':close();menu();break;
   case 'back':location.assign(document.querySelector('header a').href);break;
  }
 }
 function click(e){
  const b=e.target.closest('button[data-act]');
  if(!b&&page==='play'&&e.target.closest('a[href]')&&!e.defaultPrevented&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){
   e.preventDefault();confirmExit(true);return;
  }
  if(!b||b.disabled)return;
  handle(b.dataset.act,b.dataset.n,Number(b.dataset.copy||0));
 }
 for(const el of [document.querySelector('header'),main,panel])el.addEventListener('click',click);
 panel.addEventListener('cancel',e=>{e.preventDefault();if(modal!=='pause')dismiss()});
 window.addEventListener('keydown',e=>{
  if(page!=='play'||e.isComposing||e.repeat||e.ctrlKey||e.metaKey||e.altKey||
   e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable],dialog')||document.querySelector('dialog[open]'))return;
  const discard=!state.turn&&state.phase==='打';
  if(e.code==='KeyP')pause();
  else if(e.code==='KeyR')handle('sort');
  else if(e.code==='KeyH'&&!state.turn&&['打','接'].includes(state.phase))handle('hint');
  else if(discard&&['ArrowLeft','ArrowRight'].includes(e.code)){
   const keys=[...new Set([...main.querySelectorAll('.piece')].map(b=>Number(b.dataset.n)))];
   const focusIndex=selected<0?0:(keys.indexOf(selected)+(e.code==='ArrowLeft'?-1:1)+keys.length)%keys.length;
   selected=keys[focusIndex];hint=-1;copy=0;render();
  }else if(discard&&e.code==='Enter'&&selected>=0&&!e.target.closest?.('a,button'))move(selected);
  else return;
  e.preventDefault();
 });
 window.addEventListener('arcade-pause',()=>{if(page==='play')pause()});
 window.addEventListener('blur',()=>{if(page==='play')pause()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&page==='play')pause()});
 soundLabel();menu();
})();
