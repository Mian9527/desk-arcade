'use strict';
(() => {
  const G=window.FiftyOne, $=id=>document.getElementById(id);
  const app=$('app'), panel=$('panel'), names=['你','青岚','阿渡','竹舟'];
  const flowers=['黑桃','红桃','梅花','方块'];
  const opts={players:4,mode:'plain',goal:500};
  globalThis.window?.ArcadeSolo?.track?.('cards',()=>s);
  globalThis.ArcadeTable?.watch(()=>({state:s,engine:G,names:names,scores:s.initial}));
  let s=null, slot='', paused=false, timer, ctx, muted=false, order=0, pending=null;
  let give=[], take=null, hint='';
  const warn=why=>{
    $('warning').textContent=why==='corrupt'?'有一份本机存档损坏，已跳过。':'浏览器无法读写记录，最新进度可能只在本页保留。';
  };
  const store=G.records(()=>localStorage,warn);
  const slots={quick:store.read('quick'),match:store.read('match')};
  try {muted=localStorage.getItem('fiftyone.sound')==='off';} catch {warn('read');}
  function soundLabel() {
    $('sound').textContent=muted?'音效关':'音效开';
    $('sound').setAttribute('aria-pressed',String(!muted));
  }
  function unlock(){
    if(muted) return;
    try {
      ctx??=new (window.AudioContext||window.webkitAudioContext)();
      if(ctx.state==='suspended') ctx.resume().catch(()=>{});
    } catch {}
  }
  function play(kind) {
    if(!ctx||muted) return;
    const notes=({win:[392,494,587,784],end:[494,440,330],start:[330,494,660],call:[294,294,588],
      top:[392,784],draw:[550],discard:[410,300],one:[494,740],all:[440,660],select:[720]})[kind]||[350];
    notes.forEach((f,i)=>{
      const t=ctx.currentTime+i*.078, o=ctx.createOscillator(), a=ctx.createGain();
      o.type=kind==='discard'?'triangle':'sine';
      o.frequency.setValueAtTime(f,t);
      a.gain.setValueAtTime(0,t);
      a.gain.linearRampToValueAtTime(.055,t+.008);
      a.gain.exponentialRampToValueAtTime(.0001,t+.19);
      o.connect(a);a.connect(ctx.destination);o.start(t);o.stop(t+.22);
    });
  }
  const btn=(action,text,cls='',disabled=false,attrs='')=>
    '<button data-act="'+action+'" class="'+cls+'" '+(disabled?'disabled ':'')+attrs+'>'+text+'</button>';
  const choose=(k,x,title)=>btn(k+'-'+x,title,opts[k]===x?'chosen':'',false,'aria-pressed="'+(opts[k]===x)+'"');
  const modeName=p=>G.presets[p.options.mode].name;
  const goalName=p=>p.options.goal?p.options.goal+' 分赛':'一局定胜负';
  const tag=p=>modeName(p)+' · '+p.options.players+' 人 · '+goalName(p);
  const plus=n=>'+'+n;
  function save(){
    slots[slot]=s;
    store.write(slot,s);
  }
  function resetChoice(){give=[];take=null;hint='';}
  function home(){
    clearTimeout(timer);
    window.ArcadeSolo?.active(false);
    s=null;paused=false;resetChoice();
    $('pause').hidden=true;
    const resume=Object.entries(slots).map(([k,p])=>p&&!p.result?.over?
      btn('load-'+k,'续玩'+(k==='quick'?'短局':'长赛')+'　'+tag(p)+' · 第 '+p.round+' 局 ›','resume'):'').join('');
    app.innerHTML='<section class="lobby"><div class="poster"><div class="stamp">闽北<br>南平</div><div><small>武 夷 山 下　·　九 曲 溪 畔</small><h1>福建五十一</h1><p>五张同花，摸换之间，敢不敢顶？</p></div></div>'+
      '<div class="setup"><div class="chapter">开 桌 选 规</div><h2>挑一桌，试试手气</h2>'+
      '<div class="modes">'+Object.entries(G.presets).map(([k,r])=>choose('mode',k,r.name)).join('')+'</div>'+
      '<p class="rule">'+G.presets[opts.mode].text+'</p>'+
      '<div class="row"><span>座次</span>'+choose('players',3,'三人')+choose('players',4,'四人')+'</div>'+
      '<div class="row"><span>长赛</span>'+choose('goal',500,'500 分')+choose('goal',1000,'1000 分')+'</div>'+
      '<div class="starts">'+btn('new-quick','开始短局','gold')+btn('new-match','开启长赛')+'</div>'+resume+
      '<div class="caption">单人对 '+(opts.players-1)+' 位电脑 · 本机自动保存</div></div></section>';
  }
  function popup(title,body,fn=null,confirmLabel='确认重开') {
    pending=fn;
    panel.innerHTML='<h2 id="heading">'+title+'</h2><div class="copy">'+body+'</div><footer>'+
      btn('close',fn?'取消':'知道了')+(fn?btn('confirm',confirmLabel,'gold'):'')+'</footer>';
    panel.showModal();
  }
  function enter(p,k) {
    slot=k;s=p;paused=false;resetChoice();save();play('start');paint();
    if(document.hidden) pause();
  }
  function fresh(k,options) {
    const launch=()=>enter(G.start({...options,goal:k==='quick'?0:options.goal}),k);
    if(slots[k]&&!slots[k].result?.over)
      popup('重新开桌？','这会替换当前'+(k==='quick'?'短局':'长赛')+'进度，另一模式不受影响。',launch);
    else launch();
  }
  function pause(){
    if(!s || paused || s.result) return;
    paused=true;paint();
  }
  const myCards=()=>s.hands[0].slice().sort(order===0?G.bySuit:order===1?(a,b)=>G.value(b)-G.value(a)||G.bySuit(a,b):()=>0);
  const cardName=c=>c>=52?G.label(c):flowers[G.suit(c)]+G.ranks[G.rank(c)];
  const cardsText=a=>a.map(G.label).join(' ');
  function card(c,zone,selected,locked,newCard) {
    const content=window.SeatCard(G,c);
    const cls='card suit'+(c===53?5:G.suit(c))+(selected?' picked':'')+(newCard?' fresh':'');
    if(locked) return '<div class="'+cls+'" aria-label="'+cardName(c)+'">'+content+'</div>';
    return btn(zone+'-'+c,content,cls,false,'aria-label="'+(zone==='hand'?'手牌':'桌牌')+cardName(c)+'" aria-pressed="'+selected+'"');
  }
  function describe(hand) {
    const t=G.tally(hand,G.presets[s.options.mode]);
    if(t.bomb) return '四条 · 明算 204 分';
    if(t.clear) return '五十一 · 明算 102 分';
    if(t.points) return flowers[t.suit]+'同花 '+t.points+' 点';
    return flowers[t.suit]+' '+t.count+' 张 · '+t.pips+' 点候选 · 杂花 0 分';
  }
  function eventText(e) {
    const who=names[e.i]+'　';
    if(e.type==='discard') return who+(e.clear?'清桌后':'')+'弃 '+cardsText(e.give);
    if(e.take) return who+'交 '+cardsText(e.give)+'　取 '+cardsText(e.take);
    return who+({draw:'摸了一张',call:'敲牌暗算',pass:'不顶',top:'顶牌'})[e.type];
  }
  function showLog(){
    popup('本局牌路','<p>先手 · '+names[s.starter]+'　最新行动在上</p>'+
      s.events.slice().reverse().map(e=>'<div class="record">'+eventText(e)+'</div>').join(''));
  }
  function move(m) {
    if(!G.move(s,m)) return;
    resetChoice();
    save();
    play(s.result?(s.result.top.includes(0)&&s.result.top.length===1?'win':'end'):m.type);
    paint(true);
  }
  function paint(changed=false) {
    clearTimeout(timer);
    const active=!paused&&!s.result;
    $('pause').hidden=!active;
    window.ArcadeSolo?.active(active);
    if(s.result) return summary();
    if(paused){
      app.innerHTML='<section class="sheet pause"><div class="chapter">中 场 歇 息</div><h2>牌局暂停</h2><p>'+tag(s)+' · 第 '+s.round+' 局</p>'+
        btn('resume','继续游戏','gold')+btn('restart','重新开局')+btn('home','返回菜单')+'</section>';
      return;
    }
    board(changed);
    if(s.turn!==0) {
      timer=setTimeout(()=>{
        if(s && !paused && !s.result && s.turn!==0 && !document.hidden) move(G.suggest(G.view(s)));
      },s.phase==='discard'?360:780);
    }
  }
  function selection() {
    if(s.phase==='discard') return {type:'discard',give:give[0]};
    if(take!==null) return {type:'one',take,give:give[0]};
    return {type:'all',give};
  }
  function prompt(v) {
    if(s.turn) return names[s.turn]+(s.phase==='answer'?' 正在考虑是否顶牌…':' 正在出牌…');
    if(s.phase==='answer') return names[s.caller]+' 已敲牌 · '+s.challengers.length+' 家顶牌。顶赢收下参与者手分，输则记零。';
    if(s.phase==='discard') return (s.moves.length?'已摸 '+G.label(s.hands[0].at(-1)):'你是先手')+'，选一张手牌弃出'+
      (v.left===0?'，弃后结算':s.table.length===5?'，原五张桌牌将被清走':'');
    if(v.forced) return G.canCall(v)?'连续两圈无人摸牌，本回合须摸牌或敲牌。':'连续两圈无人摸牌，本回合请先摸牌。';
    if(G.legal(v,selection())) return take===null?'点「整换」交出所选手牌，取回全部桌牌。':'点「单换」交出 '+G.label(give[0])+'，取回 '+G.label(take)+'。';
    if(take!==null) return '已选 '+G.label(take)+'，再选一张手牌单换。';
    if(give.length) return v.table.length===5?'再选一张桌牌单换，或点「选整手」。':'再选 '+(v.table.length-give.length)+' 张手牌整换。';
    if(G.canCall(v)) return '现在可以敲牌。若继续摸换，须等下轮才能再敲。';
    const t=G.tally(v.hand,v.rule);
    if(t.points && v.rule.high) return '还差 '+(42-t.points)+' 点才可敲牌。换掉小牌或继续摸。';
    if(v.table.length===5) return '点一张桌牌和一张手牌单换，或整手换、摸牌。';
    return '摸一张，或选 '+v.table.length+' 张手牌换走全部桌牌。';
  }
  function controls(v) {
    if(s.turn) return '<span class="thinking">◆　◆　◆</span>';
    if(s.phase==='answer') return btn('pass','不顶 · 保留手分')+btn('top','顶牌','gold');
    if(s.phase==='discard') return btn('commit','弃牌'+(give.length?'　'+G.label(give[0]):''),'gold',!give.length);
    const five=v.table.length===5;
    return btn('draw','摸牌','gold')+
      btn('commit',five&&give.length!==5?'单换':'整换 '+give.length+'/'+v.table.length,'',!G.legal(v,selection()))+
      (five?btn('whole',give.length===5?'取消整手':'选整手','',v.forced):'')+
      btn('call','敲牌','accent',!G.canCall(v));
  }
  function board(changed){
    const v=G.view(s), lock=s.turn!==0||s.phase==='answer', e=s.events.at(-1);
    const swap=!lock&&s.phase==='play'&&!v.forced;
    const rivals=s.hands.slice(1).map((h,j)=>{
      const i=j+1;
      const status=i===s.caller?'已敲牌':s.challengers.includes(i)?'已顶':s.turn===i?'行动中':h.length+' 张';
      return '<div class="rival '+(i===s.turn?'turn':'')+'">' + (window.SeatPlays?.(s,i,G,false)||'') + '<b>'+names[i]+'</b><small>'+s.initial[i]+' 分 · '+status+'</small><div class="backs">'+
        h.map(()=>'<i></i>').join('')+'</div></div>';
    }).reverse().join('');
    const table=s.table.map(c=>card(c,'desk',take===c||(give.length===s.table.length&&swap&&take===null),!(swap&&s.table.length===5),changed&&e?.give?.includes(c))).join('');
    const hand=myCards().map(c=>card(c,'hand',give.includes(c),lock||s.phase==='play'&&v.forced,
      changed&&e?.i===0&&(e.type==='draw'?s.hands[0].at(-1)===c:e.take?.includes(c)))).join('');
    const preview=!lock && G.legal(v,selection())?'确认后　'+describe(G.preview(v,selection())):'';
    app.innerHTML='<section class="board"><div class="meta"><b>'+modeName(s)+'　'+goalName(s)+'</b><span>第 '+s.round+' 局</span>'+btn('log','牌路')+'</div>'+
      '<div class="rivals">'+rivals+'</div>'+
      '<div class="felt"><div class="ticker">'+(e?eventText(e):'你先手 · 逆时针行牌')+'</div>'+
      '<div class="market"><div class="stack"><i>'+s.stock.length+'</i><small>牌堆</small></div><div class="cards">'+table+
      '<i class="market-slot"></i>'.repeat(5-s.table.length)+'</div></div>'+
      '<div class="instruction" role="status">'+(hint||prompt(v))+'</div></div>'+
      '<div class="mine">' + (window.SeatPlays?.(s,0,G,true)||'') + '<b>你　'+s.initial[0]+' 分</b><span>'+describe(s.hands[0])+'</span>'+
      btn('sort',['按花色','按点数','原顺序'][order])+'</div>'+
      '<div class="hand cards">'+hand+'</div><div class="preview">'+(preview||(!lock&&give.length?'已选 '+give.length+' 张':''))+'</div>'+
      '<div class="actions">'+controls(v)+btn('hint','提示','',!!s.turn)+'</div></section>';
  }
  function summary(){
    globalThis.ArcadeShowdown?.solo(s,G,names);
    const r=s.result, mine=r.top.includes(0), drawn=r.top.length>1;
    const title=r.over?(drawn?'平局':mine?'你赢了':names[r.top[0]]+'获胜'):(drawn?'并列领先':mine?'你暂时领先':names[r.top[0]]+'领先');
    const why=r.reason==='empty'?'牌堆耗尽 · 各记手分':names[s.caller]+(r.reason==='clear'?
      (r.earned[s.caller]===204?' 四条明算 · 204 分':' 五十一明算 · 102 分'):' 敲牌暗算');
    const detail=r.winner!==null?names[r.winner]+' 比点胜出，收下 '+[s.caller,...s.challengers].map(i=>r.raw[i]).join(' + ')+' = '+r.earned[r.winner]+' 分':
      r.reason==='call'?'无人顶牌，各记手分。':r.reason==='clear'?'其他人各记手分。':'';
    const rows=s.hands.map((h,i)=>{
      const role=i===s.caller?(r.reason==='call'?'敲牌':'明算'):s.challengers.includes(i)?'顶牌':r.reason==='call'?'不顶':'';
      return '<div class="score '+(r.top.includes(i)?'lead':'')+'"><b>'+names[i]+'<small>'+role+'</small></b>'+
        '<div class="spread">'+h.slice().sort(G.bySuit).map(c=>'<span class="suit'+G.suit(c)+'">'+G.label(c)+'</span>').join('')+
        '</div><span>'+r.raw[i]+'</span><strong>'+plus(r.earned[i])+'</strong><b>'+r.total[i]+'</b></div>';
    }).join('');
    app.innerHTML='<section class="sheet result"><div class="chapter">'+tag(s)+'　·　第 '+s.round+' 局</div><h2>'+title+'</h2>'+
      '<p>'+why+'</p><div class="score labels"><span>牌友</span><span>亮牌</span><span>手分</span><span>本局</span><span>累计</span></div>'+rows+
      '<p>'+detail+'</p>'+(s.options.goal&&drawn&&Math.max(...r.total)>=s.options.goal?'<p>到达目标仍并列，继续加赛。</p>':'')+
      '<footer>'+btn('home','返回菜单')+btn('log','牌路')+btn('next',r.over?'再来一局':'下一局','gold')+'</footer></section>';
  }
  function suggest(){
    resetChoice();
    const v=G.view(s), m=G.suggest(v);
    if(m.type==='discard') give=[m.give];
    if(m.type==='one') {give=[m.give];take=m.take;}
    if(m.type==='all') give=m.give;
    hint=({discard:m.type==='discard'?'建议弃 '+G.label(m.give)+'，确认前可看下方预览。':'',draw:v.forced?'连续两圈无人摸牌，建议摸牌。':'桌面提升有限，建议摸牌。',
      top:'手分较高，可以顶牌争取更多分。',pass:'建议不顶，保住现有手分。',call:'建议敲牌，别留给对手补牌机会。',
      one:'建议单换，已选好两张牌。',all:'建议整换，已选好要交出的牌。'})[m.type];
    play('select');board(false);
  }
  function act(action) {
    const [kind,x]=action.split('-');
    if(kind==='sound'){
      muted=!muted;unlock();play('select');soundLabel();
      try {localStorage.setItem('fiftyone.sound',muted?'off':'on');} catch {warn('write');}
      return;
    }
    if(kind==='close'||kind==='confirm'){
      const fn=pending;pending=null;panel.close();
      if(kind==='confirm') fn?.();
      return;
    }
    if(kind==='help') {pause();popup('五十一 · 桌边小册',$('guide').innerHTML);window.ArcadeSolo?.guide?.('#heading');return;}
    if(kind==='home') return home();
    if(!s) {
      if(kind==='new') return fresh(x,opts);
      if(kind==='load') return enter(slots[x],x);
      if(['players','mode','goal'].includes(kind)){
        opts[kind]=kind==='mode'?x:Number(x);play('select');home();
      }
      return;
    }
    if(kind==='log') {pause();showLog();return;}
    if(kind==='pause') return pause();
    if(kind==='resume'){paused=false;paint();return;}
    if(kind==='restart') return fresh(slot,s.options);
    if(kind==='next') return enter(s.result.over?G.start(s.options):G.next(s),slot);
    if(paused||s.result) return;
    if(kind==='sort'){order=(order+1)%3;play('select');board(false);return;}
    if(s.turn!==0) return;
    if(kind==='hint') return suggest();
    if(kind==='commit') return move(selection());
    if(['draw','top','pass','call'].includes(kind)) return move({type:kind});
    const v=G.view(s);
    if(v.phase==='answer'||v.phase==='play'&&v.forced) return;
    const c=Number(x);
    hint='';
    if(kind==='whole'){
      give=give.length===5?[]:v.hand.slice();take=null;
    } else if(kind==='desk'&&v.phase==='play'&&v.table.length===5&&v.table.includes(c)){
      take=take===c?null:c;if(give.length===5) give=[];
    } else if(kind==='hand'&&v.hand.includes(c)){
      const max=s.phase==='discard'||v.table.length===5?1:v.table.length;
      if(give.length>max) give=[];
      if(give.includes(c)) give=give.filter(k=>k!==c);
      else {if(give.length===max) give.shift();give.push(c);}
    } else return;
    play('select');board(false);
  }
  document.addEventListener('click',e=>{
    // The shared exit guard handles a mounted board. Pausing replaces it with a sheet.
    if(paused&&s&&!s.result&&!e.defaultPrevented&&e.button===0&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){
      const link=e.target.closest?.('header a[href="./"]');
      if(link&&!link.hasAttribute('download')&&(!link.target||link.target==='_self')){
        e.preventDefault();
        if(!panel.open) popup('离开牌桌？','本局尚未结束。返回上一级会离开牌桌，未确认的选牌和未保存的进度会丢失。',
          ()=>window.location.assign(link.href),'确认离开');
        return;
      }
    }
    const b=e.target.closest?.('button[data-act]');
    if(!b||b.disabled||(panel.open&&!panel.contains(b))) return;
    unlock();act(b.dataset.act);
  });
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.repeat||!s||s.result||paused||
      document.querySelector('dialog[open]')||e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable]')) return;
    if(e.code==='Space'&&e.target.closest?.('button,a')) return;
    let action=({Escape:'pause',KeyH:'hint',KeyS:'sort',KeyD:'draw',Space:'commit'})[e.code];
    if(/^[1-6]$/.test(e.code.replace(/^Digit/,''))){
      const c=(e.shiftKey?s.table:myCards())[Number(e.code.at(-1))-1];
      if(c!==undefined) action=(e.shiftKey?'desk-':'hand-')+c;
    }
    if(!action) return;
    e.preventDefault();unlock();act(action);
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause();});
  soundLabel();home();
})();
