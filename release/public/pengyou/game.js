'use strict';
(()=>{
  const E=window.Friends, Bot=window.PengyouBot;
  const {tables,range,label,suits,ranks,suit,rank,face,lane,value,points,total}=E;
  const $=s=>document.querySelector(s), app=$('#app'), sheet=$('#sheet');
  const key='pengyou.v1.', slots={}, damaged=new Set();
  let blocked=false;
  function read(k) {
    try {return localStorage.getItem(key+k);} catch {blocked=true;return null;}
  }
  function save(k,s) {
    try {localStorage.setItem(key+k,s);} catch {blocked=true;}
  }
  for(const k of Object.keys(tables)) {
    const raw=read(k);
    if(raw!==null) try {
      const loaded=E.unpack(raw);
      if(loaded.options.mode!==k) throw Error();
      slots[k]=loaded;
    } catch {damaged.add(k);}
  }
  let mode=Object.hasOwn(tables,read('last'))?read('last'):'quick', n=5, humans=1, drop=false;
  let sound=read('sound')!=='off',fast=read('speed')==='fast',sort=0, audio;
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>g);
  let g=null, paused=false, viewer=-1, selected=[], calls=[], message='', job, toastTimer;
  let lastStamp='', flash='', cursor=0;
  const names=['你','青岚','照水','阿满','松风','小棠'];
  const seat=p=>p===1 && g.options.humans===2?'玩家二':p===0 && g.options.humans===2?'玩家一':names[p];
  const signed=x=>x>0?'+'+x:String(x);
  const describe=(f,k)=>'第'+k+'张 '+label(f);
  const compact=cards=>E.groups(cards).map(s=>label(s[0])+(s.length>1?'×'+s.length:'')).join(' ');
  const btn=(op,text,cls='',val='',disabled=false)=>'<button type="button" data-do="'+op+'" class="'+cls+'" data-v="'+val+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
  const opt=(val,text,on)=>'<option value="'+val+'" '+(on?'selected':'')+'>'+text+'</option>';
  const pick=(a,b)=>a===b?'picked':'';
  const human=()=>g && g.turn<g.options.humans;
  const gameOn=()=>g && !g.result && !paused && !sheet.open;
  const role=p=>p===g.dealer?'庄':g.team.includes(p)?'友':g.phase==='play' || g.result ?
    g.calls.some(c=>c.p<0) && !g.result?'待定':'闲':'';
  globalThis.ArcadeTable?.watch(()=>({
    state:g,engine:E,names:seat,me:viewer,humans,
    scores:g?.bank,scoreUnit:'分',info:i=>i===g.dealer?'':role(i)
  }));
  const level=(l,r=g.rule)=>r.red?l+' 分':ranks[l]||'过 A';
  const trickName=f=>f.len>1?(f.width===3?'连三':'拖拉机')+' · '+f.len+' 组':['','单张','对子','三张'][f.width];
  function ping(name='tap') {
    if(!sound)return;
    try {
      audio ||= new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended') audio.resume();
      const notes={tap:[510],play:[392,587],friend:[523,659,784,1046],win:[392,523,659,784,1046],lose:[440,392,294],deal:[330,493,659]};
      notes[name].forEach((hz,i)=>{
        const t=audio.currentTime+i*0.085,osc=audio.createOscillator(),a=audio.createGain();
        osc.type='sine';osc.frequency.value=hz;
        a.gain.setValueAtTime(.001,t);a.gain.exponentialRampToValueAtTime(.065,t+.008);
        a.gain.exponentialRampToValueAtTime(.0001,t+(name==='tap'?.09:.38));
        osc.connect(a).connect(audio.destination);osc.start(t);osc.stop(t+.4);
      });
    }catch{}
  }
  function toast(text) {
    clearTimeout(toastTimer);
    $('#notice').hidden=false;$('#notice').textContent=text;
    toastTimer=setTimeout(()=>$('#notice').hidden=true,2600);
  }
  function sync() {
    slots[mode]=g;
    save(mode,E.pack(g));save('last',mode);
  }
  function menu() {
    const rule=tables[mode], old=slots[mode], count=rule.hands[n-5], kitty=(rule.short?60:54*rule.packs)-n*count;
    const canDrop=!rule.short && !rule.red;
    return '<section class="landing"><div class="scene" aria-hidden="true"><i></i><i></i><i></i></div>'+
      '<div class="intro"><div class="eyebrow">灯 影 水 乡　 /　 暗 队 升 级</div><h1>找朋友</h1>'+
      '<p>叫一张牌，等一个人。末墩翻底，小心队友最后才现身。</p>'+
      '<div class="modes">'+Object.entries(tables).map(([k,r])=>btn('mode',r.name,pick(mode,k),k)).join('')+'</div>'+
      '<div class="pref">'+btn('n','五人',pick(n,5),5)+btn('n','六人',pick(n,6),6,!!rule.red)+
      '<span></span>'+btn('humans','单人对电脑',pick(humans,1),1)+btn('humans','双人同屏',pick(humans,2),2)+'</div>'+
      '<article><strong>'+rule.packs+' 副 · 每人 '+count+' 张 · 底 '+kitty+' 张 · 叫 '+(n-4)+' 友</strong>'+
      '<p>'+rule.note+'</p><div class="mini">'+(canDrop?btn('drop',drop?'败方降 1 级':'败方不降级',drop?'picked':'')+'　先过 A 胜':rule.red?'累计 30 分胜':'一局决胜 · 起手必有 2')+'</div></article>'+
      '<div class="start">'+btn('new',rule.short?'开始短局':'开始连局','gold')+
      (old?btn('continue',old.result?'查看结算':'继续游戏','resume'):'')+'</div>'+
      (old?'<p class="mini">本桌存档　'+old.n+' 人 · '+old.options.humans+' 位真人 · 第 '+old.base.round+' 局</p>':'')+
      (damaged.has(mode)?'<p class="warn">本桌存档损坏，已隔离。开新桌将覆盖它。</p>':'')+
      '<p class="mini">本机分桌保存　·　家庭娱乐积分　·　新手可点「玩法」</p></div></section>';
  }
  function start(game) {
    g=game;mode=g.options.mode;n=g.n;humans=g.options.humans;drop=g.options.drop;
    viewer=humans===1?0:-1;paused=false;selected=[];message=flash=lastStamp='';cursor=0;
    sync();ping('deal');render();
  }
  function show(title,body,buttons=btn('close','知道了','gold')) {
    clearTimeout(job);window.ArcadeSolo?.active(false);
    sheet.innerHTML='<h2 id="title">'+title+'</h2><div class="scroll">'+body+'</div><footer>'+buttons+'</footer>';
    sheet.showModal();
  }
  function ask(title,text,action) {
    show(title,'<p>'+text+'</p>',btn('close','取消')+btn(action,'确认','gold'));
  }
  function pause() {
    if(!g||g.result||paused)return;
    if(sheet.open)sheet.close();
    paused=true;viewer=-1;render();
  }
  function formCall() {
    const opts=range(52).filter(f=>E.callable(g,f)).reverse();
    return '<div class="callbox">'+calls.map(({f,k},i)=>'<div>信物 '+(i+1)+
      ' <select aria-label="第'+(i+1)+'个张次" data-field="k" data-i="'+i+'">'+range(g.rule.packs).map(j=>opt(j+1,'第 '+(j+1)+' 张',k===j+1)).join('')+'</select> '+
      '<select aria-label="第'+(i+1)+'张副牌" data-field="f" data-i="'+i+'">'+opts.map(c=>opt(c,label(c),f===c)).join('')+'</select></div>').join('')+'</div>';
  }
  function bidding(a,p) {
    if(!a)return '过';
    return g.rule.auction?'叫 '+a:suits[a%10]+ranks[g.rule.red?0:g.base.levels[p]]+' ×'+Math.floor(a/10);
  }
  function status() {
    const busy=g.phase==='bid', teamScore=g.bank.reduce((s,x,p)=>s+(g.team.includes(p)?0:x),0);
    return '<div class="status"><div><b>'+g.rule.name+'</b>　'+g.n+' 人 · 第 '+g.base.round+' 局</div>'+
      '<div>'+(busy || g.trump<0?(g.rule.auction?'竞标 '+(g.bid||'未开叫'):'亮主 '+(g.dealer<0?'待定':suits[g.trump]+' ×'+g.bid)):
      '<em>'+suits[g.trump]+' 主</em>　打 '+ranks[g.level]+' · '+seat(g.dealer)+'庄')+'</div>'+
      '<div>闲分'+(g.calls.some(c=>c.p<0)?'暂计':'')+' <b>'+teamScore+'</b> / '+(g.rule.auction && busy?200-(g.bid||120):g.target)+(g.rule.draw?' 平 · 120 胜':' 胜')+'</div></div>';
  }
  function people() {
    return '<div class="people">'+range(g.n).map(p=>{
      const r=role(p);
      return '<div class="person '+(g.turn===p?'turn ':'')+(g.team.includes(p)?'ally':'')+'">' + (p===Math.max(0,viewer)?'':window.SeatPlays?.(g,p,E,false)||'') + '<i>'+('一二三四五六'[p])+'</i>'+
        '<div><strong>'+seat(p)+'</strong> <small>'+r+'</small><span>'+g.hands[p].length+'张 · '+g.bank[p]+'分</span></div></div>';
    }).join('')+'</div>';
  }
  function signals() {
    if (g.phase!=='play')return '';
    return '<div class="signals">'+(g.calls.length?g.calls.map(c=>'<span class="'+(c.p!==-1?'lit':'')+'">'+
      describe(c.f,c.k)+'　'+(c.p===-1?'已见 '+c.seen:seat(c.p)+(c.p===g.dealer?' 自中':' ✓'))+'</span>').join(''):'<span>独庄 · '+seat(g.dealer)+' 一人守底</span>')+'</div>';
  }
  function cloth() {
    const last=g.history.at(-1);
    let body='';
    if (g.phase==='play') {
      const leader=g.trick.length?E.leading(g):null;
      body='<div class="spread">'+g.trick.map(({p,cards})=>'<div class="played '+(p===leader?'high':'')+'"><small>'+seat(p)+(p===leader?' ◆':'')+'</small>'+
        E.groups(cards).map(set=>'<b class="'+ink(set[0])+'">'+label(set[0])+(set.length>1?'×'+set.length:'')+'</b>').join('')+'</div>').join('')+
        (!g.trick.length?'<div class="medal">第 '+(g.history.length+1)+' 墩　·　'+seat(g.turn)+' 领出</div>':'')+'</div>';
    } else {
      const caption={bid:'争 庄',trump:'定 主',bury:'换 底',call:'邀 友'}[g.phase];
      body='<div class="prelude"><div class="medal">'+caption+'</div><p>'+
        (g.phase==='bid'?(g.bids.slice(-g.n).map(b=>seat(b.p)+' '+bidding(b.a,b.p)).join('　')||'你可以先叫牌，或让下一家试试') :
        g.phase==='trump'?seat(g.dealer)+' 选择主花色':g.phase==='bury'?seat(g.dealer)+' 拿起了 '+g.count+' 张底牌':
        seat(g.dealer)+' 可以叫 '+g.slots+' 位朋友，或一人守底')+'</p></div>';
    }
    return '<div class="cloth">'+signals()+body+'<div class="ticker">'+(flash || (last?'上墩 '+seat(last.winner)+' 收 '+last.score+' 分':'5 值 5 分　·　10 和 K 各值 10 分'))+'</div></div>';
  }
  const ink=c=>[1,3].includes(suit(c)) || face(c)===53?'red':'black';
  function isTrump(c) {
    if (g.phase==='bid') return suit(c)===4 || rank(c)===(g.rule.red?0:g.base.levels[viewer]) || (g.rule.red && face(c)===16);
    return lane(g,c)===4;
  }
  function sorted() {
    const score=c=>sort===1?rank(c)*5+suit(c):sort===2?100*points(c)+face(c):
      (isTrump(c)?500:suit(c)*45)+value(g,c)*2;
    return g.hands[viewer].slice().sort((a,b)=>score(b)-score(a)||face(a)-face(b));
  }
  function selectable(c,r) {
    if(!human() || !['bury','play'].includes(g.phase))return false;
    if(selected.includes(c))return true;
    if(g.phase==='bury') return selected.length<g.count;
    if(!r)return !selected.length || lane(g,c)===lane(g,selected[0]);
    if(selected.length>=r.count)return false;
    if(r.same.length<r.count)return r.same.includes(c) ||
      selected.filter(x=>!r.same.includes(x)).length<r.count-r.same.length;
    if(!r.same.includes(c))return false;
    if(!r.full || r.width===1)return true;
    return patternsFor(r).some(set=>[...selected,c].every(x=>set.filter(v=>face(v)===face(x)).length>=[...selected,c].filter(v=>face(v)===face(x)).length));
  }
  function patternsFor(r) {return E.patterns(g,r.same,r.width,r.len);}
  function hand() {
    if(viewer<0)return '';
    const cards=sorted(), r=g.phase==='play' && human()?E.need(g):null;
    const per=window.innerWidth<540?10:window.innerWidth<850?14:window.innerWidth<1150?18:21;
    const rows=Math.ceil(cards.length/per), cols=Math.ceil(cards.length/rows);
    const fixed= !human() || !['bury','play'].includes(g.phase);
    return '<div class="hand">'+range(rows).map(i=>'<div class="row">'+cards.slice(i*cols,i*cols+cols).map(c=>{
      const chosen=selected.includes(c), active=selectable(c,r);
      const trump=isTrump(c);
      return '<button data-do="card" data-v="'+c+'" aria-label="'+label(c)+(trump?' 主牌':'')+(points(c)?' '+points(c)+'分':'')+'" aria-pressed="'+chosen+'" '+
        (active?'':'disabled')+' class="card '+ink(c)+(chosen?' raised':'')+(trump?' trump':'')+(!fixed && !active?' dim':'')+'">'+window.SeatCard(E,c)+
        (points(c)?'<small>'+points(c)+'</small>':'')+'</button>';
    }).join('')+'</div>').join('')+'</div>';
  }
  function explain() {
    if(g.phase==='bid')return g.rule.auction?'叫高 5 分会让闲家少抓 5 分即可赢。':'用自己的 '+level(g.rule.red?0:g.base.levels[g.turn],{red:false})+' 亮主，张数更多才可反主。';
    if(g.phase==='trump')return '选一门长花色做主，随后拿底。';
    if(g.phase==='bury')return '选 '+g.count+' 张扣回，已选 '+selected.length+' 张 · '+total(selected)+' 分。留住主牌，尽量少埋分。';
    if(g.phase==='call')return '已推荐副牌，可改花色点数和第几张。自己打中不加人。';
    const r=E.need(g);
    if(!r) return '你领出。可选单张、同牌成组或连续多组。';
    return '跟 '+(r.lane===4?'主牌':suits[r.lane])+' '+trickName(r)+'，共 '+r.count+' 张。'+
      (r.same.length<r.count?(r.same.length?'跟尽 '+r.same.length+' 张，其余任垫。':'已缺门，可垫牌或用同型主牌毙。'):
      r.full?'有同型必须跟。':'先跟足 '+r.triples+' 组三张、'+r.pairs+' 对。');
  }
  function controls() {
    if(!human())return '<div class="moves"><span>'+seat(g.turn)+' 思考中…</span>'+btn('skip','跳到我')+'</div>';
    const phase=g.phase;
    let keys='';
    if(phase==='bid') {
      const opts=E.choices(g);
      keys=opts.map(a=>btn('act',(g.rule.auction?'':g.bid?'反主 ':'亮主 ')+bidding(a,g.turn),'gold',a)).join('')+btn('act',opts.length?'不叫':'过牌','',0);
    } else if(phase==='trump') keys=suits.map((s,i)=>btn('act',s+' 主','gold',i)).join('');
    else if(phase==='call')keys=formCall()+btn('call','确认叫友','gold')+btn('solo','独庄');
    else keys=btn('clear','清空','',0,!selected.length)+btn('confirm',phase==='bury'?'确认扣底':'出牌','gold',0,!!E.problem(g,selected));
    const issue=selected.length && phase!=='bury'?E.problem(g,selected):'';
    return '<div class="explain" role="status">'+(message || issue || explain())+'</div><div class="moves">'+keys+btn('hint','提示','hint')+'</div>';
  }
  function journal() {
    return '<h3>叫牌记录</h3><p>'+g.bids.map(b=>seat(b.p)+' '+bidding(b.a,b.p)).join('　')+'</p>'+
      (g.phase!=='bid' && g.trump>=0?'<p>'+seat(g.dealer)+' 定庄 · '+suits[g.trump]+' 为主 · 打 '+ranks[g.level]+'</p>':'')+
      (g.bottom.length && (g.result || viewer===g.dealer)?'<p>底牌　'+compact(g.bottom)+' · '+total(g.bottom)+' 分</p>':'')+
      '<h3>各家进度</h3><p>'+g.base.levels.map((l,p)=>seat(p)+'　'+level(l)+'　收 '+g.bank[p]+' 分').join('<br>')+'</p>'+
      g.history.map((h,i)=>'<h3>第 '+(i+1)+' 墩　'+seat(h.winner)+' 收 '+h.score+' 分</h3><p>'+h.trick.map(t=>seat(t.p)+'　'+compact(t.cards)).join('<br>')+'</p>').reverse().join('');
  }
  function finish() {
    const names=range(g.n).map(seat);
    globalThis.ArcadeShowdown?.solo(g,E,names);
    const r=g.result, final=g.rule.short || r.champs.length;
    const headline=r.champs.length?r.champs.map(seat).join('、')+' 夺冠':r.draw?'双方打平':humans===2?(r.defending?'闲方胜':'庄方胜'):r.winners.includes(0)?'你赢了':'惜败';
    const last=g.history.at(-1), ran=g.team.includes(last.winner);
    return '<section class="result"><div class="eyebrow">'+g.rule.name+'　/　第 '+g.base.round+' 局</div><h2>'+headline+'</h2>'+
      '<p>'+(r.draw?'平局 · 保级':(r.defending?'闲家胜':'庄家胜')+' · '+(g.rule.red?r.gain+' 档 × 亮主系数 '+r.raises:r.gain?'升 '+r.gain+' 级':'换庄不升级'))+
      (!r.draw && !r.defending && r.bonus>1 && !g.rule.red?'（含少人 ×'+r.bonus+'）':'')+'</p>'+
      '<div class="ledger"><div>闲家收分<b>'+r.raw+'</b></div><div>'+(ran?'守底':'抠底 ×'+r.mult)+'<b>+'+r.extra+'</b></div><div>闲家总分<b>'+r.score+'</b></div></div>'+
      '<p>'+seat(last.winner)+' 赢末墩 · 底 '+r.bottom+' 分　'+compact(g.bottom)+'</p>'+
      '<p>'+(g.calls.length?g.calls.map(c=>describe(c.f,c.k)+' → '+(c.p<0?'未出现':seat(c.p))).join('　'):'明独庄')+'　'+
      (g.team.length===1?'独庄':'庄方 '+g.team.length+' 人')+'</p>'+
      '<div class="ranking">'+range(g.n).map(p=>'<div class="'+(r.winners.includes(p)?'won':'')+'"><b>'+seat(p)+' · '+role(p)+'</b><span>收 '+g.bank[p]+' 分</span>'+
        '<span>'+level(g.base.levels[p])+' → '+level(r.levels[p])+'</span><strong>'+signed(r.levels[p]-g.base.levels[p])+'</strong></div>').join('')+'</div>'+
      '<p class="mini">'+(g.rule.red?'身份分 · 庄 '+(g.team.length===1?8:4)+'，其余 2　/　先到 30 分胜':
      g.rule.short?'短局完赛 · 升级只作本局评价':'闲家 '+g.target+(g.rule.draw?' 起平，120 起胜':' 起胜')+' · '+(drop?'败方降一级':'败方保级'))+
      (final?'':'　/　下局 '+seat(r.starter)+' 先叫')+'</p><div class="moves">'+btn('another',final?'再来一桌':'下一局','gold')+btn('journal','牌谱')+btn('menu','主菜单')+'</div></section>';
  }
  function board() {
    if(g.result)return finish();
    if(paused)return '<section class="screen"><h2>已暂停</h2><p>第 '+g.base.round+' 局 · '+(blocked?'本次进度仅在内存中':'进度已存到本机')+'</p><div class="moves">'+
      btn('resume','继续游戏','gold')+btn('restart','重新开桌')+btn('menu','主菜单')+'</div></section>';
    if(human() && viewer!==g.turn)return '<section class="screen"><h2>请交给'+seat(g.turn)+'</h2><p>确认旁边的人看不到你的牌后，再翻开手牌。</p>'+btn('reveal','查看手牌','gold')+'</section>';
    return '<section class="board">'+status()+people()+cloth()+
      '<div class="tools">'+(window.SeatPlays?.(g,Math.max(0,viewer),E,true)||'')+(viewer>=0?'<b>'+seat(viewer)+' · '+role(viewer)+'　'+level(g.base.levels[viewer])+'</b>':'')+
      btn('journal','牌谱')+btn('speed',fast?'快速':'常速')+(viewer>=0?btn('sort','理牌 · '+['按门','点数','分牌'][sort]):'')+'</div>'+
      hand()+controls()+'</section>';
  }
  function render() {
    clearTimeout(job);
    $('#audio').textContent=sound?'音效开':'音效关';
    $('#pause').hidden=!g || paused || !!g.result;
    window.ArcadeSolo?.active(!!gameOn());
    if(g && !g.result && human() && viewer===g.turn && lastStamp!==g.log.length) {
      lastStamp=g.log.length;
      if(g.phase==='call') calls=Bot.hint(g);
    }
    app.innerHTML=(g?board():menu())+(blocked?'<aside class="warn">本机存储不可用，本次进度仅保留到刷新前。</aside>':'');
    if(gameOn() && !human()) {
      const delay=g.phase==='play' && !g.trick.length && g.history.length?1000:490;
      job=setTimeout(()=>advance(Bot.hint(g)),fast?Math.floor(delay/4):delay);
    }
  }
  function advance(action,skip=false) {
    const allies=g.team.length, prev=g.phase, old=g.turn, history=g.history.length;
    try {E.act(g,action);} catch(err) {toast(err.message);return false;}
    selected=[];message='';cursor=0;
    if(humans===2 && old!==g.turn)viewer=-1;
    if(g.team.length>allies && prev==='play') {
      flash=seat(old)+' 现身为友！此前所收分数归庄方。';
    } else if(history!==g.history.length || prev!=='play')flash='';
    if(!skip) {
      sync();
      ping(g.result?g.result.winners.includes(0)?'win':'lose':flash?'friend':prev==='play'?'play':'tap');
      render();
    }
    return true;
  }
  function select(c) {
    if(selected.includes(c))selected=selected.filter(x=>x!==c);
    else selected.push(c);
    message='';ping();render();
  }
  function leaveNote() {
    return '本局尚未结束。'+(blocked?'进度仅在内存中，离开页面后可能丢失。':'已保存到本机，可从本桌继续。');
  }
  function returnToMenu() {
    g=null;paused=false;viewer=-1;
  }
  function action(op,v,el) {
    if(sheet.open) {
      if(!sheet.contains(el))return;
      sheet.close();
      if(op==='close')return render();
    }
    switch(op) {
      case 'audio':sound=!sound;save('sound',sound?'on':'off');ping();break;
      case 'help':show('找朋友 · 玩法',$('#rules').innerHTML);
        window.ArcadeSolo?.guide?.('#title');return;
      case 'journal':return show('牌谱 · 只记已见的牌',journal());
      case 'pause':return pause();
      case 'resume':paused=false;viewer=humans===1?0:-1;break;
      case 'reveal':viewer=g.turn;break;
      case 'leave':return location.assign($('header a').href);
      case 'menu':
        if(!g.result)return ask('离开牌桌？',leaveNote(),'toMenu');
        returnToMenu();break;
      case 'toMenu':returnToMenu();break;
      case 'mode':mode=v;if(tables[v].red)n=5;break;
      case 'drop':drop=!drop;break;
      case 'humans':humans=+v;break;
      case 'n':n=+v;break;
      case 'new':
        if(slots[mode] && (!slots[mode].result || (!slots[mode].rule.short && !slots[mode].result.champs.length)))
          return ask('新开一桌？','会覆盖「'+tables[mode].name+'」的本机进度，其他桌保留。','fresh');
        return action('fresh');
      case 'restart':return ask('重新开桌？','将重新洗牌，级别和积分从头开始。','fresh');
      case 'fresh':
        damaged.delete(mode);
        return start(E.make({mode,n,humans,drop:drop && !tables[mode].red && !tables[mode].short}));
      case 'continue':return start(slots[mode]);
      case 'another':return start(g.rule.short || g.result.champs.length?E.make({mode,n,humans,drop}):E.next(g));
      case 'sort':sort=(sort+1)%3;break;
      case 'speed':fast=!fast;save('speed',fast?'fast':'normal');break;
      case 'skip':
        clearTimeout(job);
        for(let i=0;i<240 && !human() && !g.result;i++) if(!advance(Bot.hint(g),true))break;
        sync();ping('play');break;
      case 'act':return advance(+v);
      case 'card':return select(+v);
      case 'clear':selected=[];message='';break;
      case 'confirm':return advance(selected);
      case 'call':return advance(calls);
      case 'solo':return ask('独自守底？','本局不叫朋友，所有其他人都来抓你的分。','alone');
      case 'alone':return advance([]);
      case 'hint': {
        const a=Bot.hint(g);
        if(g.phase==='call') {calls=a;message='优先找自己没拿过的副牌大张。';}
        else if(g.phase==='bid')message='建议：'+bidding(a,g.turn)+'　·　长门和大王有利于守底。';
        else if(g.phase==='trump')message='建议选 '+suits[a]+' 做主。';
        else {
          selected=a;
          message=(g.phase==='bury'?'建议扣下 ':'建议出 ')+compact(a)+'，共 '+total(a)+' 分。可调整后确认。';
        }
        break;
      }
      default:return;
    }
    render();
  }
  document.addEventListener('click',e=>{
    // The shared table guards the live board. Pause and handoff replace it.
    if(g && !g.result && (paused || (human() && viewer!==g.turn)) &&
      !e.defaultPrevented && e.button===0 && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey &&
      e.target.closest?.('header a[href="./"]')) {
      e.preventDefault();
      return ask('离开牌桌？',leaveNote(),'leave');
    }
    const el=e.target.closest?.('button[data-do]');
    if(!el || el.disabled || !(app.contains(el)||sheet.contains(el)||el.closest('header')))return;
    action(el.dataset.do,el.dataset.v,el);
  });
  app.addEventListener('change',e=>{
    const el=e.target;
    if(el.matches('select[data-field]')) {
      calls[+el.dataset.i][el.dataset.field]=+el.value;
      message='';app.querySelector('.explain').textContent=explain();
    }
  });
  sheet.addEventListener('cancel',e=>{e.preventDefault();sheet.close();render();});
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.addEventListener('keydown',e=>{
    if(!gameOn() || e.repeat || e.isComposing || e.altKey || e.ctrlKey || e.metaKey ||
      document.querySelector('dialog[open]') || e.target.closest?.('#arcade-chat,input,textarea,select,dialog,[contenteditable]'))return;
    if(e.key==='Escape'){e.preventDefault();pause();return;}
    if(!human() || viewer!==g.turn)return;
    if(e.code==='KeyH'){e.preventDefault();action('hint');return;}
    if(e.key==='Enter' && !e.target.closest?.('button,a') && selected.length && !E.problem(g,selected)) {
      e.preventDefault();action('confirm');return;
    }
    if(['ArrowLeft','ArrowRight'].includes(e.key)) {
      const cards=[...app.querySelectorAll('.card:not(:disabled)')];
      if(!cards.length)return;
      e.preventDefault();cursor=(cards.indexOf(document.activeElement)+(e.key==='ArrowRight'?1:-1)+cards.length)%cards.length;
      cards[cursor].focus();
    }
  });
  let width=window.innerWidth;
  window.addEventListener('resize',()=>{if(width!==window.innerWidth && g && !sheet.open){width=window.innerWidth;render();}});
  render();
})();
