'use strict';
(() => {
  const E=window.Cribbage, $=id=>document.getElementById(id);
  const app=$('app'), panel=$('panel');
  const names=['你','电脑'], levels=['学徒','熟手','领航员'];
  const missions=['出牌得 3 分','手牌达 8 分','手牌有顺子'];
  const ranks=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
  const suits=['黑桃','红桃','梅花','方块'];
  const label=c=>suits[E.suit(c)]+ranks[E.rank(c)-1];
  const paths=[
    'M12 1C10 5 1 9 1 15C1 21 8 22 11 18L8 23H16L13 18C16 22 23 21 23 15C23 9 14 5 12 1Z',
    'M12 23C9 18 0 13 1 7C2 1 9 0 12 5C15 0 22 1 23 7C24 13 15 18 12 23Z',
    'M12 1A6 6 0 0 0 7 10A5.6 5.6 0 1 0 11 18L8 23H16L13 18A5.6 5.6 0 1 0 17 10A6 6 0 0 0 12 1Z',
    'M12 0 22 12 12 24 2 12Z'
  ];
  const pip=c=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="'+paths[E.suit(c)]+'"/></svg>';
  const courts=[
    'M12 5a3 3 0 1 0 0 .1M12 5v17M7 9h10M2 13q1 8 10 9 9-1 10-9M1 17l1-4 4 2m12 0 4-2 1 4',
    'M12 20Q0 17 2 7q7 1 10 13Q5 9 12 1q7 8 0 19 3-12 10-13 2 10-10 13ZM6 23h12',
    'M4 18 1 5l6 6 5-9 5 9 6-6-3 13ZM5 22h14M12 11v4'
  ];
  function face(c) {
    const n=E.rank(c), small='<b>'+ranks[n-1]+pip(c)+'</b>';
    const icon=n<11?pip(c):'<svg viewBox="0 0 24 24"><path d="'+courts[n-11]+'" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.65"/></svg>';
    return small+'<i>'+icon+'</i>'+small;
  }
  function card(c,cls='',index,disabled=false) {
    const tag=index===undefined?'span':'button';
    const attr=tag==='button'?' data-do="card" data-n="'+index+'" data-key="'+(index+1)+'" aria-pressed="'+selected.includes(c)+'" '+(disabled?'disabled':''):' role="img"';
    return '<'+tag+attr+' aria-label="'+label(c)+'" class="card '+(E.suit(c)%2?'red ':'')+cls+'">'+face(c)+'</'+tag+'>';
  }
  const back='<span class="card back"><img alt="" src="mark.svg"></span>';
  const backs=n=>'<div class="backs">'+back.repeat(n)+'</div>';
  const inline=c=>'<span class="tiny '+(E.suit(c)%2?'red':'')+'">'+ranks[E.rank(c)-1]+pip(c)+'</span>';
  const btn=(a,t,n='',cls='',extra='')=>'<button data-do="'+a+'" data-n="'+n+'" class="'+cls+'" '+extra+'>'+t+'</button>';
  const line=t=>'<div class="ornament"><span>'+t+'</span></div>';
  const type=g=>g===31?'快速分段赛':'完整航程';
  const goalName=g=>type(g)+' · '+g+' 分';
  globalThis.window?.ArcadeSolo?.track?.('table',()=>s);
  let s=null,level=1,selected=[],mission=0,focus=-1,timer,noticeTimer,audio,unavailable=false;
  const cache=new Map();
  function get(k) {
    if (!cache.has(k)) {
      try {cache.set(k,localStorage.getItem('cribbage.'+k))} catch {unavailable=true}
    }
    return cache.get(k);
  }
  function put(k,v) {
    cache.set(k,v);
    try {localStorage.setItem('cribbage.'+k,v)}
    catch {if (!unavailable) toast('无法写入本机，仅在本页保留进度');unavailable=true}
  }
  function toast(t) {
    $('status').textContent=t;
    clearTimeout(noticeTimer);
    noticeTimer=setTimeout(()=>$('status').textContent='',3200);
  }
  function stats(g,l) {
    const raw=get('stats.'+g+'.'+l);
    const a=raw && /^(\d{1,8},){2}\d{1,8}$/.test(raw)?raw.split(',').map(Number):[0,0,0];
    return a[0]<=a[1]?a:[0,0,0];
  }
  let sound=get('sound')!=='0';
  function soundLabel() {
    $('sound').textContent=sound?'音效开':'音效关';
    $('sound').setAttribute('aria-pressed',String(sound));
  }
  soundLabel();
  function tone(notes) {
    if (!sound) return;
    try {
      audio ||= new AudioContext();
      if (audio.state==='suspended') audio.resume().catch(()=>{});
      notes.forEach((hz,i)=>{
        const at=audio.currentTime+i*.084, osc=audio.createOscillator(), amp=audio.createGain();
        osc.type='triangle';
        osc.frequency.setValueAtTime(hz,at);
        osc.frequency.exponentialRampToValueAtTime(hz*.96,at+.18);
        amp.gain.setValueAtTime(.0001,at);
        amp.gain.exponentialRampToValueAtTime(.09,at+.007);
        amp.gain.exponentialRampToValueAtTime(.0001,at+.22);
        osc.connect(amp).connect(audio.destination);
        osc.start(at); osc.stop(at+.23);
      });
    } catch {}
  }
  const slots={31:E.restore(get('game.31')),121:E.restore(get('game.121'))};
  for (const g of [31,121]) if (slots[g]?.goal!==g) slots[g]=null;
  function active(on) {window.ArcadeSolo?.active(on)}
  function menu() {
    clearTimeout(timer); active(false); s=null;
    $('pause').hidden=true;
    const mode=g=>{
      const slot=slots[g], resume=slot && slot.phase!=='done';
      const [wins,total,best]=stats(g,level);
      return '<div class="mode">'+btn('new','<strong>'+goalName(g)+'</strong><small>'+(g===31?'一段决胜 · 熟悉出牌与数牌':'四段折返 · 每副自选挑战')+'</small><em>›</em>',g,g===31?'start quick':'start','aria-label="'+goalName(g)+'"')+
        '<div class="sub"><span>'+levels[level]+'　'+wins+' 胜 / '+total+' 局'+(g===121?'　最高 '+best+' 枚章':'')+'</span>'+
        (resume?btn('resume','续玩 '+slot.score.join(' ∶ ')+' ›',g,'link'):slot?btn('review','上局复盘 ›',g,'link'):'')+'</div></div>';
    };
    app.innerHTML='<section class="home"><div class="art"></div><div class="intro">'+line('双人牌戏　·　本机对弈')+
      '<h1>克里比奇</h1><p>六张留四，凑十五，抢三十一。<br>把最后一枚木钉，送到终点。</p>'+
      '<div class="choices" aria-label="电脑难度">'+levels.map((v,i)=>btn('level',v,i,i===level?'chosen':'','aria-pressed="'+(i===level)+'"')).join('')+'</div>'+
      mode(31)+mode(121)+btn('learn','初次上桌？　试试数牌例题 →','','lesson')+
      (unavailable?'<p>本机存储受限，本次进度仅在当前页面有效。</p>':'')+'</div></section>';
  }
  function persist() {
    slots[s.goal]=s;
    put('game.'+s.goal,E.save(s));
  }
  function start(g) {
    const a=new Uint32Array(1);
    window.crypto.getRandomValues(a);
    s=E.start(g,level,a[0]||1);
    selected=[]; mission=0; focus=-1; persist();
    tone([330,440,660]); render();
  }
  function advance(action) {
    const prev=s.log.length;
    if (!E.step(s,action)) return;
    selected=[]; focus=-1;
    if (s.phase==='discard') mission=0;
    persist();
    const last=s.log.at(-1);
    if (s.phase==='done') {
      globalThis.ArcadeShowdown?.solo(s,E,names);
      if (!s.practice) {
        const [wins,total,best]=stats(s.goal,s.level);
        put('stats.'+s.goal+'.'+s.level,[wins+(s.winner===0?1:0),total+1,Math.max(best,s.medals)].join(','));
      }
      tone(s.winner===0?[392,494,587,784]:[392,330,262]);
    } else tone(prev!==s.log.length && last.n?[523,784]:[230]);
    render();
  }
  function board() {
    return '<section class="board" aria-label="木钉走分盘">'+s.score.map((v,p)=>{
      const base=s.goal===31?0:Math.floor(Math.max(0,Math.min(v,120)-1)/30)*30, reverse=base%60!==0;
      const end=s.goal===31 || base===90;
      return '<div class="lane side'+p+'"><strong>'+names[p]+' <b>'+v+'</b></strong><div class="row '+(reverse?'reverse':'')+'"><small>'+base+'</small>'+
      Array.from({length:32},(_,i)=>{
        const score=i+base, current=v===score, old=s.prev[p]===score && !current;
        return '<i class="'+(current?'now':old?'old':'')+(i===31&&!end?' void':'')+'"></i>';
      }).join('')+'<small>'+(base+(end?31:30))+'</small></div><span>差 '+(s.goal-v)+' 分</span></div>';
    }).join('')+'</section>';
  }
  function info(e) {
    const name=names[e.p];
    if (e.label==='发牌') return name+'坐庄';
    if (e.label==='入底') return '你送底 '+e.cards.map(inline).join('')+(e.challenge>=0?' · '+missions[e.challenge]:'');
    if (e.label==='翻牌') return '翻开 '+inline(e.cards[0])+(e.n?' '+name+'坐庄':'');
    if (e.label==='出牌') return name+'出 '+inline(e.cards.at(-1))+'　共 '+E.sum(e.cards);
    if (e.label==='收尾') return name+'收尾';
    return name+(e.label==='停叫'?'停叫':'的'+e.label);
  }
  function summary(e) {
    return '<span>'+info(e)+(e.medal!==undefined?' · 获章':'')+'</span><b class="side'+e.p+'">'+(e.n?'+'+e.n:'')+'</b>';
  }
  function details(e,action,idx) {
    return e.groups.length?e.groups.map((g,i)=>btn(action,'<span>'+g.label+'　'+g.cards.map(inline).join('')+'</span><b>+'+g.n+'</b>',i,'detail '+(i===idx?'chosen':''))).join(''):'<p class="none">这一手没有得分组合</p>';
  }
  function highlighted(e,idx) {
    return '<div class="cards reveal">'+e.cards.map((c,i)=>card(c,(e.show && i===4?'starter ':'')+(idx<0?'':e.groups[idx].cards.includes(c)?'lit':'dim'))).join('')+'</div>';
  }
  function journal() {
    const last=s.log.at(-1);
    const entries=s.log.map((e,i)=>({e,i})).filter(x=>x.e.round===s.round).reverse().slice(0,6);
    return '<aside><div class="shelf"><strong>'+(last.show?'计分明细':'本副牌谱')+'</strong>'+btn('log','复盘 ›','','link')+'</div>'+
      (last.show?'<div class="total">'+summary(last)+'</div><small>点选组合，高亮对应牌</small><div class="breakdown">'+details(last,'focus',focus)+'</div>':
      entries.map(({e,i})=>btn('event',summary(e),i,'entry')).join(''))+
      '<div class="tools">'+btn('hint','提示')+btn('undo','撤销练习','','',s.actions.length?'':'disabled')+'</div></aside>';
  }

  function desk() {
    const last=s.log.at(-1), count=s.phase==='count', discard=s.phase==='discard', peg=s.phase==='peg', flip=s.phase==='flip';
    const legal=E.legal(s);
    const mine=peg && s.turn===0, called=mine && !legal.length;
    let msg='',control='';
    if (discard) {
      msg=s.dealer?'电脑坐庄，别送它好牌':'你坐庄，底牌也归你计分';
      control=btn('confirm','送入底牌　'+selected.length+' / 2','','hot',selected.length===2?'':'disabled');
    } else if (flip) {
      msg='底牌已扣好，翻到 J 则庄家得 2 分';
      control=btn('next','翻明牌','','hot');
    } else if (count) {
      msg=(s.count===0?'闲家先数':s.count===1?'庄家再数':'最后数底')+' · '+names[last.p]+'得 '+last.n+' 分';
      control=btn('next',['数庄家手牌','数底牌','下一副'][s.count],'','hot');
    } else if (s.phase==='reset') {
      msg=E.sum(s.trail)===31?'正好 31，本段结束':'最后一张得 1 分，本段结束';
      control=btn('next',s.played.length===8?'开始数牌':'从零接着出','','hot');
    } else {
      msg=called?'没有可出的牌，请停叫':mine?(s.passed[1]?'电脑已停叫，你继续出':'轮到你，点一张牌打出'):'电脑正在思考…';
      if (called) control=btn('go','停叫','','hot');
      else if (mine) control='<small>还可加 '+(31-E.sum(s.trail))+' 点</small>';
    }
    const zone=count?'<div class="countzone"><div>'+names[last.p]+'的'+last.label+'　·　右侧为明牌</div>'+highlighted(last,focus)+'</div>':
      '<div class="opponent">' + (window.SeatPlays?.(s,1,E,false)||'') + '<span>电脑 · '+levels[s.level]+'　'+(s.dealer?'庄家':'闲家')+'</span>'+backs(s.hands[1].length)+'<span>底牌归'+names[s.dealer]+'　'+s.crib.length+' 张</span></div>'+
      '<div class="middle">'+(discard?
        '<div class="pick"><div class="slots">'+[0,1].map(i=>selected[i]===undefined?'<span class="hole">底</span>':btn('card',card(selected[i]),s.hands[0].indexOf(selected[i]),'picked')).join('')+'</div><div><strong>六张留四</strong><p>从下方选两张放入底牌<br>再次点选可收回</p></div></div>':
        '<div class="cut">'+(flip?back:card(s.cut))+'<small>明牌</small></div><div class="trail">'+
          (flip?'<p>闲家先出 · 每段最多 31 点</p>':s.trail.map((c,i)=>'<div class="owned side'+s.owners[i]+'">'+card(c,last.groups.some(g=>g.cards.includes(c))?'lit':'')+'<small>'+names[s.owners[i]]+'</small></div>').join('') || '<p>从零开始累加</p>')+
        '</div><div class="meter"><strong>'+E.sum(s.trail)+'</strong><small>累计 / 31</small></div>')+'</div>';
    const sub=s.goal===121 && discard?'<div class="missions"><small>选挑战</small>'+missions.map((m,i)=>btn('mission',m,i,i===mission?'chosen':'','aria-pressed="'+(i===mission)+'"')).join('')+'</div>':
      '<div class="feedback">'+(last.groups.length?names[last.p]+'　'+last.groups.map(g=>g.label+' +'+g.n).join('　'):last.label==='停叫'?names[last.p]+'停叫':discard?'A 算 1 点 · J、Q、K 都算 10 点':'')+'</div>';
    return '<section class="felt">'+zone+
      '<div class="prompt" aria-live="polite"><strong>'+msg+'</strong>'+control+'</div>'+
      (count?'<div class="countnote">每种凑成 15 的组合都得 2 分，同一张牌可重复参与不同组合。</div>':
        '<div class="hand cards">' + (window.SeatPlays?.(s,0,E,true)||'') + ''+s.hands[0].map((c,i)=>card(c,selected.includes(c)?'selected':'',i,!discard && (!mine || !legal.includes(c)))).join('')+
        (!s.hands[0].length?'<p>你的牌已出完</p>':'')+'</div>'+sub)+'</section>';
  }
  function render() {
    clearTimeout(timer);
    const done=s.phase==='done';
    $('pause').hidden=done;
    active(!done && !panel.open && !document.hidden);
    const head='<div class="meta"><b>'+goalName(s.goal)+'</b><span>第 '+s.round+' 副　'+names[s.dealer]+'坐庄</span>'+
      (s.goal===121?'<span>航章 × '+s.medals+(s.challenge>=0?'　'+missions[s.challenge]+(s.hit?' ✓':''):'')+'</span>':'')+
      '<span>'+(s.practice?'练习局':'')+(unavailable?' · 仅本页保存':'')+'</span></div>';
    const last=s.log.at(-1);
    app.innerHTML='<div class="match">'+head+board()+(done?
      '<section class="finish">'+line(s.practice?'练习结束 · 不计纪录':'终点到达')+'<h2>'+(s.winner?'电脑先到终点':'你赢了')+'</h2><strong class="score">'+s.score.join('　∶　')+'</strong><p>第 '+s.round+' 副　'+names[last.p]+'凭'+last.groups.map(g=>g.label).join('、')+'抵达终点。'+(s.goal===121?'　本局收集 '+s.medals+' 枚航章。':'')+'</p><div class="actions">'+btn('again','再来一局','','hot')+btn('log','整局复盘')+btn('menu','主菜单')+'</div></section>':
      '<div class="play">'+desk()+journal()+'</div>')+'</div>';
    if (!panel.open && !document.hidden && s.phase==='peg' && s.turn===1) timer=setTimeout(()=>advance('next'),s.log.at(-1).n?1350:820);
  }
  function modal(title,body,footer='',kind='normal') {
    clearTimeout(timer); active(false);
    // Pause stays below the shared chat and notebook and never takes their focus.
    if (panel.dataset.kind==='pause' && panel.open) dismiss(false);
    panel.dataset.kind=kind;
    panel.innerHTML='<div class="shelf"><h2 id="heading">'+title+'</h2>'+btn('close','×','','cross','aria-label="关闭"')+'</div><div class="body">'+body+'</div><div class="actions">'+footer+'</div>';
    if (kind==='pause') {
      app.inert=true;
      document.querySelector('.bar').inert=true;
      panel.open=true;
    } else if (!panel.open) panel.showModal();
    panel.querySelector('.body').scrollTop=0;
  }
  function dismiss(redraw=true) {
    if (panel.dataset.kind==='pause') {
      panel.open=false;
      app.inert=false;
      document.querySelector('.bar').inert=false;
    } else panel.close();
    if (s && redraw) render();
  }
  function pause() {
    if (!s || s.phase==='done' || panel.open) return;
    modal('已暂停','<p>'+goalName(s.goal)+'　·　第 '+s.round+' 副</p><p>你 '+s.score[0]+'　∶　'+s.score[1]+' 电脑</p><p>'+(unavailable?'存储受限，关闭本页将丢失进度。':'进度已保存在本机，可从主菜单续玩。')+'</p>',
      btn('close','继续对局','','hot')+btn('rules','玩法教学')+btn('menu','主菜单'),'pause');
  }
  function rules() {
    modal('玩法教学',`
      <h3 data-manual>先到终点就赢</h3>
      <p>你用珊瑚红钉，电脑用玻璃蓝钉。亮钉是当前分，暗钉标上一次的位置。短赛走到 31，完整赛每过 30 孔换方向，走到 121。两边独立换段。任何一步到线即胜，不等另一方数牌。</p>
      <h3>一　留四张，送两张</h3>
      <p>随机定首庄，以后轮换。各发六张，各扣两张组成庄家的底。自己坐庄可送一对，电脑坐庄就要小心。翻一张共用明牌，翻到 J，庄家立即得 2 分。</p>
      <h3>二　交替出牌，不超过 31</h3>
      <p>闲家先出。A 是 1，J、Q、K 都是 10 点，其余按牌面。刚好 15 或 31 得 2 分。末尾连续同点级的两、三、四张分别得 2、6、12 分，J 和 Q 不算一对。末尾不重复且连续的最长顺子按长度得分，至少三张，可乱序，A 只作小牌。例：4、6、5 同时得十五和三连，共 5 分。</p>
      <p>能出必出，不能出才停叫。另一方继续出到不能出为止，最后出牌者得 1 分，刚好 31 只算 2 分。归零后由最后出牌者的对手先出，没牌就让有牌的一方出。八张出完同样算最后一张。</p>
      <h3>三　拿回手牌，加上明牌一起数</h3>
      <p>闲家手牌 → 庄家手牌 → 庄家底牌。每组十五、每对各得 2 分。只数最长顺子，每种选牌分别算，例如 3、4、4、5 有两条三连。四张手牌同花得 4，明牌也同花得 5，底牌必须五张同花才得分。手里或底里有与明牌同花色的 J，配将加 1。</p>
      <h3>完整航程与练习</h3>
      <p>每副送底前自选一个目标。出牌得分只计累加阶段，手牌目标只计自己的四张加明牌。达成得一枚航章，不加比赛分。学徒按牌序出牌，熟手算手牌均分，领航员还会估底牌、终点距离和反击。撤销会将整局转为练习，不计本机纪录。</p>
      <p>数字键 1 至 6 从左选牌，回车确认或继续，Esc 暂停或返回。B 打开随手记。短赛、完整赛各自动保留一局。</p>
    `,btn('learn','试做例题','','hot')+btn('close','返回'));
  }
  const quiz=[
    {cards:[3,18,30],q:'依次打出 4、6、5。最后出 5 的人此刻得几分？双方都还有牌。',a:[2,3,5],right:2,why:'三张相加正好 15 得 2 分，末尾 4、6、5 不重复且连续再得 3 分。'},
    {cards:[17,30,43,10,4],q:'右边的黑桃 5 是明牌。三张 5 和黑桃 J 作为手牌，能数几分？',a:[20,28,29],right:2,why:'四张 5 中任选三张有 4 组十五，J 配任一张 5 又有 4 组十五，共 16 分。另有 6 对得 12 分，配将再加 1。'},
    {cards:[0,2,6,8,25],q:'庄家底牌为四张黑桃，明牌是红桃 K。仅同花一项得几分？',a:[0,4,5],right:0,why:'底牌要连明牌在内五张同花，手牌才可以单算四张同花。'}
  ];
  function learn(i=0,choice=-1) {
    const q=quiz[i];
    modal('试做例题　'+(i+1)+' / 3','<p>'+q.q+'</p><div class="cards example">'+q.cards.map(c=>card(c)).join('')+'</div><div class="actions">'+q.a.map((v,j)=>btn('answer',v+' 分',i*3+j,j===choice?'chosen':'')).join('')+'</div>'+
      (choice<0?'':'<p>'+(choice===q.right?'答对了！':'应得 '+q.a[q.right]+' 分。')+q.why+'</p>'),
      (choice<0?'':i===2?btn('close','完成','','hot'):btn('learn','下一题',i+1,'hot'))+btn('rules','查看规则'));
  }

  function hint() {
    let body='';
    if (s.phase==='discard') {
      const list=E.recommend(s,0).slice(0,3);
      body='<p>按 46 张未知明牌逐张试算，列出留牌的平均分。推荐顺序还考虑底牌潜力与终点距离，底牌不计入均分。</p>'+
        list.map(o=>'<div class="detail"><span>送底　'+o.drop.map(inline).join('')+'</span><b>均分 '+o.avg.toFixed(2)+'</b></div>').join('')+
        '<p>'+(s.dealer?'对手坐庄，慎送 5、对子或两张相加为 15 的牌。':'自己坐庄，给底牌留一对或两张相邻的牌也有机会。')+'</p>';
    } else if (s.phase==='peg' && !s.turn) {
      const c=E.choose(s,0,2);
      body=c==='go'?'所有余牌都会超过 31，停叫即可。':'<p>建议出 '+inline(c)+'，累计到 '+E.sum(s.trail.concat(c))+' 点。</p><p>综合考虑当下得分和对方能接出的牌。尽量别留 5 点给对手，任何十点牌都能接成十五。</p>';
    } else body='点开本副牌谱查看计分过程。数牌时点明细，可以逐组检查每一分的来源。';
    modal('牌桌提示',body,btn('close','回到牌桌','','hot'));
  }
  let history,position;
  function log(game) {
    history=game;
    let html='';
    for (let i=game.log.length-1;i>=0;i--) {
      const e=game.log[i];
      if (i===game.log.length-1 || game.log[i+1].round!==e.round) html+='<h3>第 '+e.round+' 副　'+e.scores.join(' ∶ ')+'</h3>';
      html+=btn('event',summary(e),i,'entry');
    }
    modal('整局复盘',html,btn('close','返回','','hot'));
  }
  function eventView(i,idx=-1) {
    position=i;
    const e=history.log[i];
    modal('第 '+e.round+' 副　'+e.scores.join(' ∶ '),'<div class="total">'+summary(e)+'</div>'+
      (e.cards.length?highlighted(e,idx):'')+
      (e.n?details(e,'inspect',idx):'<p>本步无得分</p>'),
      (i>0?btn('event','上一步',i-1):'')+btn('backlog','牌谱')+(i+1<history.log.length?btn('event','下一步',i+1):''));
  }
  function act(action,n) {
    switch(action) {
      case 'sound': sound=!sound;put('sound',sound?'1':'0');soundLabel();tone([660]);break;
      case 'rules': rules();break;
      case 'learn': learn(n);break;
      case 'answer': learn(Math.floor(n/3),n%3);break;
      case 'close': dismiss();break;
      case 'level': level=n; menu();tone([392+n*70]);break;
      case 'new':
        if (slots[n] && slots[n].phase!=='done') {
          modal('替换未完成的对局？','<p>'+goalName(n)+' 尚有一局，比分 '+slots[n].score.join(' ∶ ')+'。新开将覆盖这局进度。</p>',btn('resume','继续原局',n,'hot')+btn('replace','开新局',n));
        } else start(n);
        break;
      case 'replace': dismiss(false); start(n); break;
      case 'resume':
        if (panel.open) dismiss(false);
        s=slots[n]; level=s.level; selected=[]; mission=0; focus=-1;render(); break;
      case 'card': {
        const c=s.hands[0][n];
        if (s.phase==='discard') {
          if (selected.includes(c)) selected=selected.filter(v=>v!==c);
          else if (selected.length<2) selected.push(c);
          else {toast('先点一下已选的牌收回');break}
          tone([320+selected.length*100]); render();
        } else if (s.phase==='peg' && s.turn===0) advance(c);
        break;
      }
      case 'mission': mission=n;render();break;
      case 'confirm': if (selected.length===2) advance([...selected,s.goal===31?-1:mission]);break;
      case 'next': advance('next');break;
      case 'go': advance('go');break;
      case 'pause': pause();break;
      case 'menu': if (panel.open) dismiss(false); menu();break;
      case 'again': start(s.goal);break;
      case 'hint': hint();break;
      case 'undo':
        if (!s.practice) {
          modal('进入撤销练习？','<p>回到上一次选底或出牌之前。之后可反复撤销，这一局不计入本机纪录。</p>',btn('rewind','确认撤销','','hot')+btn('close','取消'));break;
        }
        rewind();break;
      case 'rewind':dismiss(false);rewind();break;
      case 'focus': {
        const y=app.querySelector('.breakdown').scrollTop;
        focus=focus===n?-1:n;
        render();
        app.querySelector('.breakdown').scrollTop=y;
        break;
      }
      case 'log':log(s);break;
      case 'review':log(slots[n]);break;
      case 'backlog':log(history);break;
      case 'event':if (!panel.open) history=s;eventView(n);break;
      case 'inspect':eventView(position,n);break;
    }
  }
  function rewind() {
    const old=E.undo(s);
    if (old) {
      s=old; selected=[]; mission=0; focus=-1;
      persist();render();tone([330,220]);
    } else toast('已到第一副起点');
  }
  function click(e) {
    const b=e.target.closest('button[data-do]');
    if (b && !b.disabled) act(b.dataset.do,Number(b.dataset.n||0));
  }
  for (const el of [app,panel,document.querySelector('.bar')]) el.addEventListener('click',click);
  panel.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if (document.hidden) pause()});
  window.addEventListener('keydown',e=>{
    if (e.defaultPrevented || e.isComposing || e.repeat || e.ctrlKey || e.metaKey || e.altKey ||
        !s || s.phase==='done' || e.target.closest?.('input,textarea,select,[contenteditable],#arcade-chat')) return;
    if (panel.open) {
      if (panel.dataset.kind==='pause' && e.key==='Escape') {e.preventDefault();dismiss()}
      return;
    }
    if (e.target.closest?.('dialog')) return;
    if (e.key==='Escape') {e.preventDefault();pause();return}
    if (/^[1-6]$/.test(e.key)) {
      const b=app.querySelectorAll('.hand button')[Number(e.key)-1];
      if (b && !b.disabled) {e.preventDefault();b.click()}
    }
    if (e.key==='Enter' && !e.target.closest?.('a,button')) {
      e.preventDefault();app.querySelector('.prompt button:not(:disabled)')?.click();
    }
  });
  menu();
})();
