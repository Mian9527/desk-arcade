'use strict';
(()=>{
  const E=Chao, $=id=>document.getElementById(id), app=$('app'), sheet=$('sheet');
  const names=['南 · 你','东 · 石桥','北 · 阿荷','西 · 清风'], team=['南北','东西'];
  const phase={call:'亮主',fry:'炒底',bury:'打底',play:'出牌'};
  const prefix='chao.v1.', slots=['quick','long'];
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>g);
  globalThis.ArcadeTable?.watch(()=>({state:g,engine:E,names,scores:i=>E.ranks[g.levels[i%2]]+' 级',scoreUnit:'级'}));
  let g=null,region='river',swap=false,practice=false,selection=[],rankSort=false,fast=false,sound=true;
  let clock,hold=false,queued=null,note='',audio,modal='',confirmAction,blocked=false;
  const saved={};
  function notice(msg){$('notice').hidden=false;$('notice').textContent=msg}
  function read(key){try{return localStorage.getItem(prefix+key)}catch{blocked=true;return null}}
  function write(key,raw){
    try{localStorage.setItem(prefix+key,raw)}catch{blocked=true}
    if(blocked)notice('本机存储不可用，进度仅本页有效');
  }
  sound=read('sound')!=='off';
  for(const k of slots){
    const raw=read(k);
    saved[k]=E.decode(raw);
    if(raw&&!saved[k])notice('有一桌存档损坏，已跳过，可重新开局');
  }
  if(blocked)notice('本机存储不可用，进度仅本页有效');
  function save(){
    if(!g||practice)return;
    const k=g.long?'long':'quick';
    saved[k]=g;
    write(k,E.encode(g));
  }
  function chime(...tones){
    if(!sound)return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      tones.forEach((freq,i)=>{
        const t=audio.currentTime+i*.095,o=audio.createOscillator(),a=audio.createGain();
        o.type='sine';o.frequency.value=freq;o.connect(a);a.connect(audio.destination);
        a.gain.setValueAtTime(.001,t);a.gain.exponentialRampToValueAtTime(.066,t+.01);
        a.gain.exponentialRampToValueAtTime(.0001,t+.24);o.start(t);o.stop(t+.25);
      });
    }catch{}
  }
  const btn=(op,text,cls='',disabled=false)=>'<button data-op="'+op+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
  const active=()=>!!g&&!modal&&(hold||!g.result);
  const side=p=>p%2?'对方':'我方';
  const trump=()=>!g.bid&&!g.lit?'待定':E.faces[g.trump]||'无主';
  const lead=()=>g.table.length?E.shape(g,g.table[0].cards):null;
  const moveName=()=>g.phase==='call'&&g.bid?'反主':phase[g.phase];
  const waiting=()=>!hold&&!g.turn&&!g.result;
  function toolbar(){
    $('sound').textContent=sound?'音效开':'音效关';
    $('pause').hidden=!g||!!g.result&&!hold;
    window.ArcadeSolo?.active(active());
  }
  function menu(){
    clearTimeout(clock);g=null;hold=false;practice=false;toolbar();
    const river=region==='river';
    app.className='menu';
    app.innerHTML='<section class="poster"><div><span>江 南 水 巷　／　双 副</span><h1>炒地皮</h1><p>四人对家　·　单人对三位电脑</p></div></section>'+
      '<section class="lobby"><div class="eyebrow">水 巷 夜 局　 /　选 桌</div><h2>今夜打哪一桌？</h2>'+
      '<div class="tabs">'+Object.entries(E.regions).map(([k,r])=>btn(k,r.name,region===k?'on':'')).join('')+'</div>'+
      '<div class="intro"><b>'+(river?'80 分上台　·　40 分一级':'120 分上台　·　60 分一级')+'</b><p>'+
      (river?'红桃 5 压大王。集齐同花 5、10、K，可一手调主或抠底。':'四王同炒可指定主花或无主。无红五常主、五十K。计分移植至双副。')+'</p></div>'+
      '<label><input type="checkbox" id="swap" '+(swap?'checked':'')+'> 炒底就换庄 <small>自定桌规 · 默认只换主换底</small></label>'+
      '<div class="starts">'+btn('quick','一副定胜负','primary')+btn('long','从 2 打过 A','jade')+'</div>'+
      slots.map(k=>{
        const s=saved[k];
        if(!s||s.result?.over)return '';
        return btn('load'+k,'继续'+(s.long?'长线':'短局')+'　'+E.regions[s.region].name+' · 第 '+s.round+' 副 · '+(s.result?'已结算':phase[s.phase])+' ›','resume');
      }).join('')+
      '<div class="learn">'+btn('practice','连炒练习','outline')+'<small>固定牌例 · 用大王对抢回底牌<br>不占存档，可反复试打</small></div></section>';
  }
  function launch(state,lesson=false){
    g=state;practice=lesson;region=g.region;swap=g.swap;hold=false;selection=[];queued=null;note='';
    chime(392,494,587);save();render();
  }
  function start(k){
    const action=()=>{
      if(k==='practice'){
        let seed=900;
        const deck=E.shuffle(()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
        launch(E.create({deck,swap:true}),true);
      }else launch(E.create({region,swap,long:k==='long'}));
    };
    if(k!=='practice'&&saved[k]&&!saved[k].result?.over)confirm('另开一桌会替换当前'+(k==='long'?'长线':'短局')+'进度。',action);
    else action();
  }
  function card(c,hand=false,dim=false){
    const r=E.rank(c),s=E.suit(c),t=E.group(g,c)===4;
    const sel=selection.includes(c);
    const cls='card'+([0,2].includes(s)||r===16?' rouge':'')+(t?' trump':'')+(sel&&hand?' picked':'')+(dim?' dim':'');
    const fresh=hand&&g.phase==='bury'&&g.turn===0&&g.hands[0].slice(-8).includes(c);
    const title=E.label(c)+(t?' 主牌':'')+(E.value(c)?' '+E.value(c)+' 分':'')+(fresh?' 新取底牌':'');
    const body=window.SeatCard(E,c)+(fresh?'<u>底</u>':'');
    return hand?'<button data-card="'+c+'" aria-label="'+title+'" title="'+title+'" aria-pressed="'+sel+'" class="'+cls+'">'+body+'</button>':
      '<span class="'+cls+'" title="'+title+'">'+body+'</span>';
  }
  const spread=cs=>'<div class="spread '+(cs.length>5?'many':'')+'">'+E.sorted(g,cs).map(c=>card(c)).join('')+'</div>';
  function hand(){
    const cards=E.sorted(g,g.hands[0],rankSort), l=lead();
    const must=waiting()&&l&&l.n!==3&&E.of(g,cards,l.m).length>=l.n;
    const per=innerWidth<600?11:innerWidth<940?17:26;
    const rows=Math.ceil(cards.length/per),count=Math.ceil(cards.length/rows);
    let out='';
    for(let i=0;i<cards.length;i+=count){
      out+='<div class="row">'+cards.slice(i,i+count).map(c=>card(c,true,must&&E.group(g,c)!==l.m)).join('')+'</div>';
    }
    return out;
  }
  function role(p){
    if(!g.bid&&!g.lit&&g.round===1)return p===2?'搭档':side(p);
    return g.dealer===p?'庄家':g.dealer%2===p%2?'庄伴':'闲家';
  }
  function seat(p,table,best){
    const play=table.find(t=>t.p===p), turn=!hold&&g.turn===p;
    return '<div class="seat s'+p+(turn?' now':'')+(best===p?' best':'')+'"><div class="name"><b>'+names[p]+'</b> '+role(p)+'　'+g.hands[p].length+' 张'+
      (best===p?' <strong>'+(hold?'收墩':'领先')+'</strong>':'')+'</div>'+
      (play?spread(play.cards):!hold&&g.front?.[p]?spread(g.front[p]):'<div class="empty">'+(turn?(p?'思考中…':'轮到你'):'')+'</div>')+'</div>';
  }
  function field(){
    const last=g.history.at(-1),table=hold?last.table:g.table;
    const best=table.length?E.winner(g,table):-1;
    if(g.phase==='play'||hold){
      const txt=hold?side(best)+'收 '+last.score+' 分':table.length?E.shape(g,table[0].cards).type+' · '+E.points(table.flatMap(t=>t.cards))+' 分':'第 '+(g.history.length+1)+' 墩';
      return '<section class="felt"><div class="seal">'+txt+'</div>'+[2,3,1,0].map(p=>seat(p,table,best)).join('')+'</section>';
    }
    const lines=g.log.slice(-5).map(x=>'<li>'+names[x.p]+'　<b>'+x.text+'</b></li>').join('');
    return '<section class="felt auction"><div><div class="backs"><i></i><i></i><i></i></div><h2>'+names[g.turn]+' · '+moveName()+'</h2><p>'+
      (g.phase==='bury'?'已收底牌，留 25 张':g.bid?'当前 '+g.bid.text:'先亮级牌定主')+'</p></div><ol>'+(lines||'<li>南北同队　东西同队</li><li>25 张手牌　8 张底牌</li><li>先亮单级，留对再炒</li>')+'</ol></section>';
  }
  function prompt(){
    if(hold)return names[g.history.at(-1).win]+' 收墩';
    if(g.turn)return names[g.turn]+' 正在'+moveName();
    if(note)return note;
    if(g.phase==='bury')return '打底 '+selection.length+' / 8　已选 '+E.points(selection)+' 分'+(practice?' · 留住大王对，点提示':'');
    if(g.phase==='play'){
      const l=lead();
      if(!l)return selection.length?(E.shape(g,selection)?.type||E.check(g,g.hands[0],selection,null)):'你领出 · 可单出、出对、连对'+(g.region==='river'?'或同花五十K':'');
      const err=E.check(g,g.hands[0],selection,l);
      const m=l.m===4?'主牌':E.faces[l.m];
      const have=E.of(g,g.hands[0],l.m).length;
      return '跟 '+m+' '+l.type+' · '+(selection.length===l.n?(err||'可出牌'):l.n===3?'同组优先':!have?'缺门，可垫或毙':have<l.n?'全跟再垫':'先跟同门')+'　'+selection.length+'/'+l.n;
    }
    if(practice&&g.phase==='call'&&!g.bid)return '第一步 · 点亮主 ♦2';
    if(practice&&g.phase==='fry'&&g.bid.power===6&&E.bids(g,g.hands[0]).some(o=>o.power===7))return '对手用小王对改主，亮大王对炒回来';
    return E.bids(g,g.hands[0]).length?(g.phase==='fry'?'炒底可改主并重拿八张':'点下方按钮直接'+moveName()):'没有可'+moveName()+'的牌，请过';
  }
  function controls(){
    if(!waiting())return btn('skip',hold?'收墩 ›':'跳到我 ›','primary');
    if(g.phase==='call'||g.phase==='fry')return E.bids(g,g.hands[0]).map((o,i)=>
      btn('bid'+(i+1),moveName()+' '+o.text,queued===i+1?'primary':'jade')).join('')+btn('bid0','过',queued===0?'primary':'');
    return btn('clear','重选','',!selection.length)+btn('go',g.phase==='bury'?'打底':'出牌','primary',!!E.check(g,g.hands[0],selection,lead()));
  }
  function dock(){
    return '<div class="line"><span role="status">'+prompt()+'</span>'+btn('sort',rankSort?'按花色':'按点数')+'</div>'+
      '<div class="hand">'+hand()+'</div><div class="actions">'+(waiting()?btn('hint','提示','hint'):'')+controls()+'</div>';
  }
  function scoreboard(){
    const r=E.regions[g.region];
    return '<div class="score"><div><b>'+(practice?'连炒练习':r.name)+'</b><small>'+(g.long?'第 '+g.round+' 副':'一副定胜负')+' · '+(g.swap?'炒底换庄':'炒底不换庄')+'</small></div>'+
      '<div><b>打 '+E.ranks[g.level]+'　'+trump()+'</b><small>南北 '+E.ranks[g.levels[0]]+'　东西 '+E.ranks[g.levels[1]]+'</small></div>'+
      '<div><b>闲分 '+g.score+' / '+r.target+'</b><small>'+(!g.bid&&!g.lit&&g.round===1?'首副争庄':names[g.dealer]+' 坐庄')+'</small></div>'+
      '<div>'+btn('log','牌谱')+btn('fast',fast?'快放中':'加速')+'</div></div>';
  }
  function result(){
    globalThis.ArcadeShowdown?.solo(g,E,names);
    const r=g.result,t=g.history.at(-1),special=r.levels[r.team]>14;
    app.className='finish';
    app.innerHTML='<section class="paper"><div class="eyebrow">'+E.regions[g.region].name+'　 /　第 '+g.round+' 副　'+(g.long&&r.over?'全场结束':'')+'</div>'+
      '<h1>'+(r.over?(r.team?'对方获胜':'我方获胜！'):side(r.team)+'赢下本副')+'</h1><h3>'+team[r.team]+' '+(r.takeover?'上台':'守庄')+' · '+(r.rise?'升 '+r.rise+' 级':'换庄不升级')+'</h3>'+
      '<p>末墩由 '+names[t.win]+' 用'+E.shape(g,t.table.find(x=>x.p===t.win).cards).type+(r.times?'抠底':'守底')+'</p>'+spread(g.bottom)+
      '<div class="sum">闲方 '+g.score+' ＋ 底 '+r.base+' × '+r.times+' ＝ <b>'+r.total+'</b> 分</div><p>上台线 '+E.regions[g.region].target+' · '+
      team[r.team]+' 从 '+E.ranks[g.levels[r.team]]+' '+(special?'升过 A':'到 '+E.ranks[r.levels[r.team]])+
      (r.over?'':' · 下副 '+names[r.dealer]+' 坐庄')+'</p>'+
      '<div class="actions">'+btn('menu','回选桌')+btn('log','牌谱')+btn(r.over?'restart':'next',r.over?'再来一局':'下一副','primary')+'</div></section>';
  }
  function render(){
    clearTimeout(clock);toolbar();
    if(g.result&&!hold){result();return}
    app.className='board';
    app.innerHTML=scoreboard()+field()+'<section id="dock">'+dock()+'</section>';
    schedule();
  }
  function schedule(){
    clearTimeout(clock);
    if(!active()||waiting())return;
    clock=setTimeout(step,hold?(fast?390:1400):(fast?110:g.phase==='play'?610:510));
  }
  function apply(move){
    const n=g.history.length;
    E.act(g,move);selection=[];queued=null;note='';hold=n!==g.history.length;
    if(g.result)chime(...(g.result.team?[392,330,262]:[392,494,587,784]));
    else if(hold)chime(g.history.at(-1).win%2?330:660,494);
    else chime(Array.isArray(move)?440:move?784:294);
    save();
  }
  function step(){
    if(!active())return;
    if(hold)hold=false;
    else if(g.turn)apply(E.recommend(E.view(g)));
    render();
  }
  function popup(kind,title,body,buttons){
    clearTimeout(clock);modal=kind;toolbar();
    sheet.innerHTML='<h2 id="heading">'+title+'</h2>'+body+'<div class="actions">'+buttons+'</div>';
    if(!sheet.open)sheet.showModal();
    sheet.scrollTop=0;
  }
  function pause(){
    if(active())popup('pause','牌局已暂停','<p>'+(practice?'练习不写入存档':blocked?'本页保留当前进度':'当前进度已自动保存')+'</p>',
      btn('menu','回选桌')+btn('restart','重新开局')+btn('close','继续游戏','primary'));
  }
  function close(){
    sheet.close();modal='';toolbar();schedule();
  }
  function confirm(text,action){
    confirmAction=action;
    popup('confirm','重新开局','<p>'+text+'</p>',btn('close','取消')+btn('yes','确定重开','primary'));
  }
  function log(){
    const rows=g.history.map((t,i)=>'<article><b>第 '+(i+1)+' 墩 · '+names[t.win]+' 收 '+t.score+' 分</b><br>'+
      t.table.map(x=>names[x.p]+'　'+x.cards.map(E.label).join(' ')).join('<br>')+'</article>').reverse().join('');
    popup('log','牌谱 · '+E.regions[g.region].name,'<p>打 '+E.ranks[g.level]+'　'+trump()+'　'+(g.swap?'炒底换庄':'炒底不换庄')+'</p>'+
      '<article>'+g.log.map(x=>names[x.p]+'　'+x.text).join('<br>')+'</article>'+rows,btn('close',active()?'继续游戏':'返回','primary'));
  }
  function toggle(c,key=false){
    if(!active()||!waiting()||!['play','bury'].includes(g.phase))return;
    const max=g.phase==='bury'?8:lead()?.n||25;
    if(selection.includes(c))selection=selection.filter(x=>x!==c);
    else if(max===1)selection=[c];
    else if(selection.length<max)selection.push(c);
    else{note='已选满，点已选牌可撤下';$('dock').innerHTML=dock();return}
    note='';chime(selection.includes(c)?587:392);$('dock').innerHTML=dock();
    if(key)app.querySelector('[data-card="'+c+'"]')?.focus({preventScroll:true});
  }
  function operate(op){
    if(op==='sound'){sound=!sound;write('sound',sound?'on':'off');toolbar();chime(523,659);return}
    if(op==='help'){
      popup('help','炒地皮 · 玩法',$('guide').innerHTML,btn('close','知道了','primary'));window.ArcadeSolo?.guide?.('#heading');return;
    }
    if(op==='close'){close();return}
    if(op==='yes'){close();confirmAction();return}
    if(op==='menu'){if(modal)close();menu();return}
    if(op==='restart'){
      const k=practice?'practice':g.long?'long':'quick';
      if(modal)close();
      if(practice&&!g.result)confirm('回到练习发牌时？',()=>start(k));else start(k);
      return;
    }
    if(!g){
      if(Object.hasOwn(E.regions,op)){region=op;menu()}
      else if(op.startsWith('load'))launch(saved[op.slice(4)]);
      else start(op);
      return;
    }
    if(op==='pause'){pause();return}
    if(op==='log'){log();return}
    if(op==='next'){launch(E.advance(g));return}
    if(!active())return;
    if(op==='fast'){fast=!fast;render();return}
    if(op==='sort'){rankSort=!rankSort;$('dock').innerHTML=dock();return}
    if(op==='skip'){
      if(hold)hold=false;
      else while(g.turn&&!hold&&!g.result)apply(E.recommend(E.view(g)));
      render();return;
    }
    if(!waiting())return;
    if(op==='hint'){
      const move=E.recommend(E.view(g));
      if(Array.isArray(move)){
        selection=move;note=g.phase==='bury'?'建议打底 · '+E.points(selection)+' 分，保留强主和对子':'已选合法牌 · '+selection.map(E.label).join(' ');
      }else{
        queued=move;
        note='建议'+(move?moveName()+' '+E.bids(g,g.hands[0])[move-1].text:'过，保留机会');
      }
      chime(523,659);
    }else if(op==='clear'){selection=[];note=''}
    else if(op.startsWith('bid')){apply(Number(op.slice(3)));render();return}
    else if(op==='go'){
      if(queued!==null){apply(queued);render();return}
      if(!['play','bury'].includes(g.phase))return;
      note=E.check(g,g.hands[0],selection,lead());
      if(!note){apply(selection);render();return}
    }
    $('dock').innerHTML=dock();
  }
  for(const root of [app,sheet,document.querySelector('header')])root.addEventListener('click',ev=>{
    const b=ev.target.closest('button');
    if(!b||b.disabled)return;
    if(b.dataset.op)operate(b.dataset.op);
    else if(b.dataset.card)toggle(Number(b.dataset.card),ev.detail===0);
  });
  app.addEventListener('change',e=>{if(e.target.id==='swap')swap=e.target.checked});
  sheet.addEventListener('cancel',e=>{e.preventDefault();close()});
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('resize',()=>{if($('dock'))$('dock').innerHTML=dock()});
  window.addEventListener('keydown',e=>{
    if(!active()||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.repeat||
      e.target.closest?.('#arcade-chat,input,textarea,select,dialog,[contenteditable]')||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){e.preventDefault();pause();return}
    if(!waiting())return;
    if(e.code==='KeyH'){e.preventDefault();operate('hint')}
    if(e.key==='Enter'&&!e.target.closest?.('button[data-op]')){e.preventDefault();operate('go')}
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      const cs=[...app.querySelectorAll('[data-card]')];
      if(!cs.length)return;
      e.preventDefault();
      const idx=cs.indexOf(document.activeElement);
      cs[idx===-1?0:(idx+cs.length+(e.key==='ArrowRight'?1:-1))%cs.length].focus();
    }
  });
  menu();
})();
