'use strict';
(()=>{
  const E=window.Draughts,M=window.DraughtsMatch,$=s=>document.querySelector(s);
  const grid=$('#grid'),panel=$('#panel'),sheet=$('#sheet');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const tone=s=>s==='r'?'红方':'白方';
  const nameOf=p=>p==='.'?'空格':tone(p.toLowerCase())+(E.king(p)?'王':'兵');
  const tag=(a,label,cls='btn',extra='')=>`<button class="${cls}" data-do="${a}" ${extra}>${label}</button>`;
  const link=(a,t)=>tag(a,t,'link');
  const route=(a,t,info='',cls='')=>tag(a,`<b>${t}</b><small>${info}</small>`,'route '+cls,`aria-label="${t}" aria-description="${info}"`);
  const title=(t,a='menu',back='主菜单')=>`<div class="titlebar"><h2>${t}</h2>${link(a,back)}</div>`;
  const cards=t=>'<div class="stack">'+t+'</div>';
  const row=t=>'<div class="row">'+t+'</div>';
  const bar=t=>'<div class="bar">'+t+'</div>';
  const primary=(a,t)=>tag(a,t,'btn primary');
  const green=(a,t)=>tag(a,t,'btn green');
  const hero='<div class="hero" aria-hidden="true"><i class="piece"></i><i class="piece red king"></i></div>';
  let store=null,warning=false,writeFailed=false,noticeTimer;
  try{store=window.localStorage;}catch{}
  function notify(t,ms=2400){
    clearTimeout(noticeTimer);$('#notice').textContent=t;$('#notice').hidden=false;
    noticeTimer=setTimeout(()=>$('#notice').hidden=true,ms);
  }
  function load(slot,decode){
    const v=M.read(store,slot,decode);
    if(v===false) warning=true;
    return v||null;
  }
  const stats=load('records',M.records)||M.records();
  const league=load('league',M.season)||M.season([]);
  const slots={};
  for(const mode of ['solo','duo','rush','problem']) slots[mode]=load(mode,v=>M.restore(v,mode));
  function save(key,value){
    if(!M.write(store,key,value)&&!writeFailed){writeFailed=true;notify('无法写入本机，当前进度仅在本页有效。',4500);}
  }
  if(warning) notify(store?'部分存档无法读取，已隔离异常内容。':'未能访问本机存储，进度仅在本页有效。',4500);
  const saveStats=()=>save('records',stats);
  function persist(){
    if(game.cfg.mode==='league'){
      league.stage=league.games.filter(M.result).length;
      league.score=league.games.filter(M.result).reduce((sum,g)=>sum+M.points(g),0);
      if(league.stage===5) stats.league=Math.max(stats.league,league.score);
      save('league',league.games.map(M.pack));
    } else save(game.cfg.mode,M.pack(game));
    if(M.result(game)==='r'&&game.cfg.limit) {
      stats[game.cfg.mode]|=1<<game.cfg.id;
      if(game.cfg.mode==='rush'&&!game.assisted)stats.clean|=1<<game.cfg.id;
    }
    saveStats();
  }
  let audio;
  function soundButton(){ $('#sound').setAttribute('aria-pressed',String(!stats.muted)); $('#sound').textContent=stats.muted?'音效关':'音效开'; }
  function awaken(){
    if(stats.muted)return;
    try{audio??=new AudioContext();if(audio.state==='suspended') audio.resume().catch(()=>{});}catch{}
  }
  function pluck(freq,life=.12,delay=0,volume=.09){
    if(stats.muted||!audio)return;
    try{
      const t=audio.currentTime+delay,osc=audio.createOscillator(),amp=audio.createGain();
      osc.type='sine';osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(freq*.82,t+life);
      amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(volume,t+.004);
      amp.gain.exponentialRampToValueAtTime(.0001,t+life);
      osc.connect(amp);amp.connect(audio.destination);osc.start(t);osc.stop(t+life);
    }catch{}
  }
  function landing(m,n){
    pluck(245+n*28,.095);pluck(760+n*40,.06,.006,.035);
    if(m.taken.length) pluck(420+n*77,.16,.035,.055);
    if(m.crown&&n===m.path.length-1) [600,800,1200].forEach((f,i)=>pluck(f,.32,.06+i*.08,.056));
  }
  globalThis.window?.ArcadeSolo?.track?.('board',()=>game&&({...game.states.at(-1),moves:game.log}));
  let game=null,view='menu',flipped=false,locked=false,paused=false,epoch=0,aiTimer,reviewAt=0;
  let seat='r',level=1,hint=null,confirmAction=null,menuBoard=E.start;
  let worker=null,pending=null,localOnly=typeof window.Worker!=='function';
  let tiles=[],focusIndex=E.idx('c3');
  const inPlay=()=>view==='play'&&!M.result(game);
  const mine=()=>inPlay()&&!locked&&!paused&&M.human(game);
  function activity(){window.ArcadeSolo?.active(inPlay()&&!paused);}
  function abortSearch(){
    if(!pending)return;
    clearTimeout(pending.timeout);pending=null;
    worker?.terminate();worker=null;
  }
  function search(guide,done){
    if(game.cfg.limit||localOnly){done(M.recommend(game,guide));return;}
    const job={game,token:epoch};
    pending=job;
    const valid=()=>pending===job&&epoch===job.token&&game===job.game&&inPlay()&&!paused;
    function fallback(e){
      e?.preventDefault?.();
      if(!valid())return;
      abortSearch();localOnly=true;
      done(M.recommend(game,guide));
    }
    try{
      worker??=new window.Worker('engine.js');
      worker.onerror=worker.onmessageerror=fallback;
      worker.onmessage=({data})=>{
        if(!valid())return;
        const move=Array.isArray(data)&&M.options(game).find(m=>E.same(m.path,data));
        if(!move){fallback();return;}
        clearTimeout(job.timeout);pending=null;
        worker.onmessage=worker.onerror=worker.onmessageerror=null;
        done(move);
      };
      job.timeout=setTimeout(fallback,6000);
      worker.postMessage(M.searchRequest(game,guide));
      if(guide)playPanel();
    }catch{fallback();}
  }
  function cancel(){
    epoch++;clearTimeout(aiTimer);abortSearch();locked=false;hint=null;
    for(const anim of grid.getAnimations({subtree:true})) anim.cancel();
  }
  function buildBoard(flip){
    flipped=flip;grid.replaceChildren();tiles=[];
    $('#files').innerHTML=[...(flip?'hgfedcba':'abcdefgh')].map(c=>'<span>'+c+'</span>').join('');
    $('#ranks').innerHTML=[...(flip?'12345678':'87654321')].map(c=>'<span>'+c+'</span>').join('');
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      const i=E.idx('abcdefgh'[flip?7-x:x]+(flip?1+y:8-y));
      const el=document.createElement(i<0?'div':'button');
      if(i>=0){tiles[i]=el;el.dataset.i=i;el.tabIndex=-1;}
      el.className=i<0?'tile':'tile dark';
      grid.append(el);
    }
  }
  function visible(){
    if(view==='review')return game.states[reviewAt].board;
    if(view!=='play')return menuBoard;
    const s=M.current(game);
    return game.part.length>1?E.partial(s.board,M.options(game)[0],game.part.length-1):s.board;
  }
  function draw(board=visible(),anim=false){
    const interactive=!anim&&mine(),part=interactive?game.part:[];
    const routes=interactive?M.options(game):[];
    const prev=view==='review'?game.log[reviewAt-1]:view==='play'?game.log.at(-1):null;
    if(interactive&&routes.length&&!part.length&&!routes.some(m=>m.path[0]===focusIndex)&&!grid.contains(document.activeElement)) focusIndex=routes[0].path[0];
    for(let i=0;i<32;i++){
      const tile=tiles[i],p=board[i],dest=part.length&&routes.some(m=>m.path[part.length]===i);
      const pick=interactive&&part.length<2&&M.current(game).legal.some(m=>m.path[0]===i);
      const chosen=part.at(-1)===i;
      const suggest=interactive&&hint&&hint.path[part.length]===i;
      tile.className='tile dark'+(prev?.path.includes(i)&&!anim?' last':'')+(pick?' pick':'')+(dest?' dest':'')+(chosen?' chosen':'')+(suggest?' hint':'');
      tile.tabIndex=interactive&&i===focusIndex?0:-1;
      tile.setAttribute('aria-disabled',String(!interactive));
      tile.setAttribute('aria-label',E.names[i]+' '+nameOf(p)+(chosen?' 已选':dest?' 可落子':pick?' 可走':''));
      tile.innerHTML=p==='.'?'':`<i class="piece ${E.owns(p,'r')?'red':''} ${E.king(p)?'king':''}"></i>`;
    }
  }
  function screen(name,html,board=E.start,flip=false){
    cancel();view=name;paused=false;menuBoard=board;activity();
    panel.className='paper';panel.innerHTML=html;
    if(name==='menu'&&window.BoardEntry){
      panel.classList.toggle('gdyEntry',CabinetChoice.viewport.matches);
      panel.dispatchEvent(new Event('boardmenu'));
    }
    if(flipped!==flip) buildBoard(flip);
    draw();
  }
  const openSlot=mode=>slots[mode]&&!M.result(slots[mode]);
  const completed=k=>stats[k].toString(2).replace(/0/g,'').length;
  function menu(){
    const long=league.games.length?league.stage===5?'已完赛 · '+league.score+' 分':'第 '+(league.stage+1)+' 轮 · '+league.score+' 分':'五轮积分赛';
    screen('menu',hero+'<div class="ribbon">英式经典 · 8 × 8</div><h1>西洋跳棋</h1><p class="center">斜行一步，有吃必跳。吃光或困住对手。</p>'+
      cards(route('rush','短局挑战',openSlot('rush')?'继续 · '+slots.rush.cfg.title:'2 至 3 手 · 不限时','primary')+
      route('league','樱木联赛',long,'green')+
      row(tag('solo','人机对弈'+(openSlot('solo')?' · 续':''))+tag('duo','同屏双人'+(openSlot('duo')?' · 续':'')))+
      route('problem','残局棋谱',completed('problem')+' / '+M.problems.length+' 题'))+
      '<div class="records"><span>最佳连跳<strong>'+stats.chain+'</strong></span><span>联赛最高<strong>'+stats.league+'</strong></span>'+link('levels','短局选关 '+completed('rush')+'/3')+'</div>');
  }
  function savedButtons(mode){
    const g=slots[mode];if(!g||M.result(g))return '';
    return route('resume-'+mode,'继续对局',g.cfg.title+' · '+g.log.length+' 手','green');
  }
  function solo(){
    const pick=(a,t,on)=>tag(a,t,'btn','aria-pressed="'+on+'"');
    screen('solo',title('人机对弈')+'<p>标准十二子开局，红方先行。</p>'+cards(savedButtons('solo'))+
      '<h3>电脑棋力</h3><div class="tracks">'+M.levels.map((t,i)=>pick('level-'+i,t,i===level)).join('')+
      '</div><p class="explain">'+M.strengths[level]+'</p><h3>执子</h3>'+row(pick('seat-r','珊瑚红 · 先',seat==='r')+pick('seat-w','象牙白 · 后',seat==='w'))+
      cards(primary('new-solo-'+(level+(seat==='w'?4:0)),'开始新局')),E.start,seat==='w');
  }
  function duo(){
    screen('duo',hero+title('同屏双人')+'<p>两人共用棋盘，红方先走。棋盘方向固定，可在回合间手动翻转。</p>'+cards(savedButtons('duo')+primary('new-duo-0','双人开局')));
  }
  function collection(mode,advanced=false){
    const list=mode==='rush'?M.rushes:M.problems;
    const start=advanced?8:0;
    screen(mode,title(M.modes[mode])+'<p>执红，限定手数内取胜。一次连跳算一手，白方会尽力防守。</p>'+
      (mode==='rush'?'<div class="turn"><b>金冠 '+completed('clean')+' / 3</b><p>单关不用悔棋和提示获胜，即可摘冠。</p></div>':'')+
      cards(savedButtons(mode)+(mode==='problem'?row(tag('basic','基础八题','btn','aria-pressed="'+!advanced+'"')+
        tag('advanced','进阶四题','btn','aria-pressed="'+advanced+'"')):'')+
        '<div class="tracks">'+list.slice(start,start+8).map(([t,n],offset)=>{
        const i=start+offset;
        const badge=mode==='rush'&&(stats.clean&(1<<i))?' · 金冠':stats[mode]&(1<<i)?' · 已解':'';
        return tag('new-'+mode+'-'+i,t+'<small>'+n+' 手'+badge+'</small>');
      }).join('')+'</div>'),E.layout(list[start][2]));
  }
  function leagueMenu(){
    const i=league.stage,over=i===5,g=league.games[i],last=league.games.at(-1);
    const board=over?M.current(last).board:g?M.current(g).board:M.setup('league',i*2).board;
    const {earned,goal}=M.standings(league.score,i);
    let info=title('樱木联赛')+bar('<b>'+(over?(earned?earned+'得主':'赛季结束'):'第 '+(i+1)+' / 5 轮')+'</b><span class="score">'+league.score+' 分</span>')+
      '<p>'+M.medals.map(([min,award])=>min+' 分'+award).join('，')+'。和棋 1 分，负 0 分。</p>'+
      (goal?'<p class="accent">'+goal+'</p>':'');
    if(!over){
      const [name,rival,,lv,,tip]=M.rounds[i];
      info+='<div class="turn"><b>'+name+' · 对阵'+rival+'</b><p>'+tip+'</p></div>';
      info+=g?cards(green('resume-league','继续比赛 · '+tone(g.cfg.seat))):cards(
        route('new-league-'+(i*2),'执红先手',M.levels[lv]+' · 胜 3 分','green')+
        route('new-league-'+(i*2+1),'执白后手',M.levels[lv+1]+' · 胜 5 分','primary'));
    }
    if(i)info+='<div class="rule">'+league.games.slice(0,i).map((v,n)=>bar('<span>'+v.cfg.title+' · '+tone(v.cfg.seat)+'</span>'+'<span>+'+M.points(v)+' 分</span>')).join('')+'</div>';
    if(league.games.length)info+=cards(tag('season','重开联赛'));
    screen('league',info,board,g?.cfg.seat==='w');
  }
  function start(mode,id){
    const g=M.create(mode,id);
    if(mode==='league') league.games.push(g);else slots[mode]=g;
    game=g;persist();enter(g);
  }
  function enter(g){
    game=g;cancel();paused=false;view='play';focusIndex=E.idx('c3');
    if(flipped!==(g.cfg.seat==='w'))buildBoard(!flipped);
    activity();refresh();
    if(document.hidden)pause();
  }
  function counts(b){
    return bar(['w','r'].map(s=>{
      const team=[...b].filter(p=>E.owns(p,s));
      return '<span class="legend '+(s==='r'?'red':'')+'">'+tone(s)+' '+team.length+' · 王 '+team.filter(E.king).length+'</span>';
    }).join(''));
  }
  function log(n){
    return '<div class="log">'+game.log.slice(Math.max(0,n-3),n).map((m,i)=>{const j=Math.max(0,n-3)+i;
      return '<span><i>'+(j+1)+'.</i><b class="'+(j%2?'':'accent')+'">'+E.notation(m)+'</b></span>';
    }).join('')+'</div>';
  }
  function resultText(){
    const r=M.result(game),s=M.current(game),c=game.cfg;
    if(r==='limit')return ['手数用尽','白方仍有路可走，再试一条路线。'];
    if(r==='draw')return ['和棋',s.reason==='repeat'?'相同局面、相同走方出现三次。':'双方各走四十手，无吃子或兵的移动。'];
    const why=[...s.board].some(p=>E.owns(p,s.side))?'已困住对手':'已吃光对手';
    return [c.seat==='both'?tone(r)+'胜':r===c.seat?c.limit?'挑战成功':'你赢了':'电脑获胜',tone(r)+why+'。'];
  }
  function finish(){
    const c=game.cfg,[headline,why]=resultText(),k=c.mode;
    let actions='';
    if(k==='league') actions=primary('league',league.stage===5?'查看总成绩':'下一轮选边');
    else{
      const list=k==='rush'?M.rushes:M.problems;
      if(c.limit&&M.result(game)==='r'&&c.id+1<list.length) actions+=primary('new-'+k+'-'+(c.id+1),k==='rush'?'下一关':'下一题');
      actions+=row(green('retry',c.limit?'再试一次':'再来一局')+tag(k,c.limit?'选题':'对局设置'));
    }
    panel.className='paper';
    const turn=M.turningPoint(game);
    if(turn!==null)actions=primary('rewind','退回第 '+(turn/2+1)+' 手')+actions;
    const insight=!c.limit?'':turn===null?c.tip:'第 '+(turn/2+1)+' 手走了 '+E.notation(game.log[turn])+'，之后已无法保证限步获胜。';
    panel.innerHTML=hero+'<div class="ribbon">'+M.modes[k]+' · '+c.title+'</div><h2 class="center">'+headline+'</h2><p class="center">'+why+'</p>'+
      '<div class="turn">'+bar('<b>共 '+game.log.length+' 手</b><span>本局最高 '+bestChain()+' 连跳</span>')+
      (insight?'<p>'+insight+'</p>':'')+
      (k==='league'?'<p>本轮 +'+M.points(game)+' 分，累计 '+league.score+' 分。</p>':'')+
      (k==='rush'&&M.result(game)==='r'&&!game.assisted?'<p>独立攻克，摘得金冠！已收集 '+completed('clean')+' / 3。</p>':
        game.assisted?'<p>本局使用过提示或悔棋。</p>':'')+'</div>'+cards(actions+row(tag('review','复盘')+tag('menu','主菜单')));
  }
  function bestChain(){
    return game.log.reduce((max,m,j)=>game.cfg.seat==='both'||game.cfg.seat===game.states[j].side?Math.max(max,m.taken.length):max,0);
  }
  function playPanel(feedback){
    if(M.result(game)&&!locked){finish();return;}
    const c=game.cfg,t=M.current(game),part=game.part,n=game.log.length;
    const turn=locked?'落子中…':!M.human(game)?'电脑思考中…':tone(t.side)+'走棋';
    let text=part.length>1?'继续用同一枚棋子跳吃，点金色落点。':part.length?'点金色落点，再点选中的棋子可取消。':t.legal[0]?.taken.length?'有吃必跳，选择金圈内的棋子。':'选金圈内的棋子，沿斜线走一格。';
    if(hint)text='建议 '+E.notation(hint);
    if(!M.human(game)||locked)text=c.limit?'白方将尽力阻止你。':c.seat==='both'?'请轮流走棋。':'你执'+tone(c.seat)+'，可随时暂停。';
    const status=c.limit?'红方余 '+Math.max(0,c.limit-Math.ceil(n/2))+' 手':c.mode==='league'?'第 '+((c.id>>1)+1)+' 轮 · '+M.levels[c.level]:'第 '+(n+1)+' 手';
    const canUndo=!locked&&(part.length>1||n>=(c.seat==='both'||!M.human(game)?1:2));
    panel.className='paper playing';
    panel.innerHTML=title(c.title,'pause','暂停')+counts(visible())+
      '<div class="turn" role="status">'+bar('<b>'+turn+'</b><span>'+status+'</span>')+(feedback?'<p class="move-error">'+feedback+'</p>':'<p>'+text+'</p>')+'</div>'+
      '<p>'+(c.limit?(hint?c.tip:c.theme)+(c.mode==='rush'&&!game.assisted?' 不用提示和悔棋可摘冠。':''):c.seat==='both'?'红方向数字增大的方向进攻，白方相反。':'你执'+tone(c.seat)+'。'+(c.mode==='league'?c.tip:'吃光或困住对手即可取胜。'))+'</p>'+
      log(n)+cards(row(tag('undo','悔棋','btn',canUndo?'':'disabled')+tag('hint',mine()&&pending?'思考中':'提示','btn',mine()&&!pending?'':'disabled')+tag('review','复盘','btn',n&&!locked?'':'disabled')))+
      '<div class="rule">'+bar(link('flip','翻转棋盘')+link(c.mode==='league'?'league':'restart',c.mode==='league'?'联赛进度':'重新开局')+link('menu',writeFailed?'返回菜单':'存档返回'))+'</div>';
    if(feedback){
      // A new turn or screen replaces this node, so its timer cannot change the next message.
      const line=$('#panel .move-error');
      setTimeout(()=>{if(line.isConnected){line.className='';line.textContent=text;}},1600);
    }
  }
  function refresh(feedback){
    draw();playPanel(feedback);activity();
    clearTimeout(aiTimer);
    if(!paused&&inPlay()&&!locked&&!M.human(game)){
      const token=epoch,background=!game.cfg.limit&&!localOnly;
      let choice=null,ready=false;
      function play(m){
        if(token!==epoch||paused||!inPlay()||document.hidden||M.human(game))return;
        const b=M.current(game).board;
        M.commit(game,m);afterMove(b,m,1,m.path.length-1,false);
      }
      // Overlap computation with the short thinking beat. A paused, reviewed
      // or rewound game must never receive an earlier search result.
      if(background)search(false,m=>{choice=m;if(ready)play(m);});
      aiTimer=setTimeout(()=>{
        if(token!==epoch||paused||!inPlay()||document.hidden)return;
        ready=true;
        if(choice)play(choice);
        else if(!background)play(M.recommend(game));
      },470);
    }
  }
  async function afterMove(b,m,from,end,byHuman){
    locked=true;
    const token=++epoch,complete=end===m.path.length-1;
    if(complete||!byHuman)hint=null;
    if(byHuman) stats.chain=Math.max(stats.chain,complete?m.taken.length:Math.min(m.taken.length,end));
    persist();playPanel();activity();
    for(let n=from;n<=end;n++){
      draw(n===1?b:E.partial(b,m,n-1),true);
      const start=tiles[m.path[n-1]],dest=tiles[m.path[n]],piece=start.firstElementChild;
      const a=start.getBoundingClientRect(),z=dest.getBoundingClientRect();
      const dx=z.left-a.left,dy=z.top-a.top,jump=m.taken.length>0;
      const ms=motion.matches?0:jump?305:208;
      if(ms&&piece){
        start.classList.add('flying');
        const fly=piece.animate([
          {transform:'translate(0,0)'},
          {transform:`translate(${dx*.5}px,${dy*.5-a.height*(jump?.45:.1)}px) scale(${jump?1.18:1.04})`,offset:.49},
          {transform:`translate(${dx}px,${dy}px)`}
        ],{duration:ms,easing:'ease-in-out',fill:'forwards'});
        if(jump) tiles[m.taken[n-1]].firstElementChild?.animate([{opacity:1,scale:1},{opacity:0,scale:.42}],{duration:ms*.45,delay:ms*.45,fill:'forwards'});
        await fly.finished.catch(()=>{});
        if(token!==epoch)return;
      }
      draw(E.partial(b,m,n),true);landing(m,n);
      if(m.crown&&n===m.path.length-1&&ms){
        const coin=dest.firstElementChild;
        coin.classList.add('coronation');
        const rise=coin.animate([{transform:'scale(1)'},{transform:'scale(1.06,.96)',offset:.62},{transform:'none'}],{duration:450,easing:'ease-out'});
        await rise.finished.catch(()=>{});
        if(token!==epoch)return;
      }
    }
    locked=false;refresh();
    if(M.result(game)){
      const won=M.result(game)===game.cfg.seat||game.cfg.seat==='both';
      (won?[494,622,740,988]:[440,370,294]).forEach((v,i)=>pluck(v,.42,.15*i,.06));
    }
  }
  function select(i){
    if(!mine())return;
    abortSearch();
    focusIndex=i;
    const b=M.current(game).board,n=game.part.length;
    const m=M.options(game).find(x=>x.path[n]===i);
    if(n===1&&!m&&!M.current(game).legal.some(move=>move.path[0]===i)){
      playPanel('这里不能落子，请点金色落点。');
      return;
    }
    if(hint&&hint.path[n]!==i)hint=null;
    let feedback;
    if(!M.tap(game,i)){
      feedback=n>1?'连跳尚未结束，请点金色落点。':M.current(game).legal[0].taken.length?'有吃必跳，请先选金圈中的棋子。':'请选金圈中的棋子。';
    }else if(n&&m){afterMove(b,m,n,n,true);return;}
    else pluck(480,.064,0,.044);
    persist();refresh(feedback);
  }
  function review(g,at){
    game=g;reviewAt=Math.max(0,Math.min(at,g.log.length));const c=g.cfg;
    const back=()=>M.result(g)?'查看结算':'继续对局';
    const step=(a,t,on)=>tag(a,t,'btn',on?'':'disabled');
    screen('review',title('棋局复盘','return',back())+
      '<p>'+c.title+' · '+reviewAt+' / '+g.log.length+' 手</p><div class="turn">'+
      counts(g.states[reviewAt].board)+'</div>'+
      '<p>'+(reviewAt? tone(g.states[reviewAt-1].side)+'　'+E.notation(g.log[reviewAt-1]):'开局阵形')+'</p>'+
      log(reviewAt)+cards(row(step('first','开局',reviewAt)+step('prev','上手',reviewAt)+step('next','下手',reviewAt<g.log.length)+step('last','终局',reviewAt<g.log.length))+
      green('return',back())+row(tag('flip','翻转棋盘')+tag(c.mode==='league'?'league':'menu',c.mode==='league'?'联赛进度':'主菜单'))),g.states[reviewAt].board,view==='review'||view==='play'?flipped:c.seat==='w');
  }
  function modal(t,html,actions){
    sheet.innerHTML='<h2 id="dialogTitle">'+t+'</h2>'+html+cards(actions);
    if(!sheet.open) sheet.showModal();
  }
  function suspend(){
    cancel();paused=true;activity();draw();playPanel();
  }
  function pause(){
    if(!inPlay()||paused)return;
    suspend();
    // The shared notes dialog and chat retain focus when they request a pause.
    panel.innerHTML=hero+'<h2 class="center">对局暂停</h2><p class="center">'+game.cfg.title+' · 已走 '+game.log.length+' 手。'+(writeFailed?'当前进度仅在本页有效。':'进度已保存在本机。')+'</p>'+
      cards(primary('close','继续对局')+row(tag('help','玩法帮助')+tag('menu','主菜单')));
  }
  let keepPaused=false;
  function help(){
    keepPaused=paused;
    if(inPlay()&&!paused) suspend();
    modal('玩法帮助',`
      <h3>吃光或困住对手</h3><p>只用深色格。红方先手，朝第 8 行前进，白方朝第 1 行。选金圈中的棋子，再点金色圆点。兵每次向前斜走一格。</p>
      <h3>有吃必跳</h3><p>相邻斜格是对手、再后一格空着，就要跳过并吃掉它。兵只能向前跳。可选任意合法分支，无须挑最长路线。跳后若还能吃，必须用同一子接着跳。</p>
      <h3>升王与和棋</h3><p>兵到对方底线立即叠冠，本手结束。王能向前或向后斜走一格、隔一子跳吃。轮到某方却无路可走，该方负。同一方走的同一局面三次出现，或双方各四十手都没吃子也没动兵，即和棋。</p>
      <h3>短局与联赛</h3><p>短局、残局按红方手数计，一串连跳算一手。提示会标出整手路线，失手后可退回关键手练习。短局不用提示和悔棋可摘冠。联赛每轮选边，执白面对更强的对手，胜得 5 分，执红胜得 3 分。各模式分别自动存档，联赛可回看历轮。最佳连跳只计本机玩家。</p>
      <h3>操作</h3><p>点棋子再点落点，走前再点一次棋子取消。用 Tab 进入棋盘，左右同行移动，上下斜移，回车或空格确认。U 悔棋，H 提示，Esc 暂停，B 随手记。复盘用左右键翻阅。连跳中悔棋先退一跳，完整回合则退回上次自己的决定。</p>`,
      green('close',paused?'继续对局':'回到棋桌'));
    window.ArcadeSolo?.guide?.('#dialogTitle');
  }
  function close(){
    if(sheet.open)sheet.close();
    confirmAction=null;
    if(keepPaused){keepPaused=false;return;}
    if(paused){paused=false;refresh();}
  }
  function confirm(t,info,fn){
    keepPaused=paused;
    if(inPlay()&&!paused)suspend();
    confirmAction=fn;
    modal(t,'<p>'+info+'</p>',row(tag('close','取消')+primary('yes','确认')));
  }
  function leave(next){
    if(!inPlay()&&!(view==='review'&&!M.result(game)))return next();
    confirm('离开当前对局',writeFailed?'当前进度未能保存，离开可能丢失进度。':'当前对局将暂停，稍后可从对应模式继续。',next);
  }
  const backLink=$('.rail a');
  backLink.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||view==='menu')return;
    e.preventDefault();
    leave(()=>window.location.assign(backLink.href));
  });
  function action(a){
    const [cmd,key,v]=a.split('-');
    if(cmd==='close'){close();return;}
    if(cmd==='help'){help();return;}
    if(cmd==='yes'){
      const run=confirmAction;confirmAction=null;keepPaused=false;sheet.close();paused=false;run?.();return;
    }
    if(cmd==='menu'){leave(menu);return;}
    if(cmd==='pause'){pause();return;}
    if(cmd==='resume'){enter(key==='league'?league.games.at(-1):slots[key]);return;}
    if(cmd==='reviewSlot'){review(slots[key],0);return;}
    if(cmd==='round'){review(league.games[+key],0);return;}
    if(cmd==='league'){leave(leagueMenu);return;}
    if(cmd==='season'){
      confirm('重开联赛','本赛季全部棋谱和积分将被替换，最高分保留。',()=>{
        Object.assign(league,M.season([]));save('league',[]);leagueMenu();
      });return;
    }
    if(cmd==='rush'&&view==='menu'){
      if(openSlot('rush'))enter(slots.rush);
      else {
        const i=M.rushes.findIndex((_,j)=>!(stats.rush&(1<<j)));
        start('rush',Math.max(0,i));
      }
      return;
    }
    if(cmd==='levels'){collection('rush');return;}
    if(cmd==='advanced'||cmd==='basic'){collection('problem',cmd==='advanced');return;}
    if(cmd==='problem'||cmd==='rush'){collection(cmd,cmd==='problem'&&slots.problem?.cfg.id>=8);return;}
    if(cmd==='solo'){solo();return;}
    if(cmd==='level'){level=+key;solo();return;}
    if(cmd==='seat'){seat=key;solo();return;}
    if(cmd==='duo'){duo();return;}
    if(cmd==='new'){
      if(openSlot(key)&&slots[key].cfg.id===+v&&key==='problem'){enter(slots[key]);return;}
      if(openSlot(key)) confirm('开始新局','将替换该模式尚未下完的对局。',()=>start(key,+v));
      else start(key,+v);
      return;
    }
    if(cmd==='rewind'){
      if(sheet.open)sheet.close();
      if(M.retryTurn(game)){persist();enter(game);}
      else close();
      return;
    }
    if(cmd==='retry'){start(game.cfg.mode,game.cfg.id);return;}
    if(cmd==='restart'){confirm('重新开局','从本局起点重来，替换当前棋谱。',()=>start(game.cfg.mode,game.cfg.id));return;}
    if(cmd==='flip'&&!locked){buildBoard(!flipped);draw();return;}
    if(cmd==='review'&&game.log.length&&!locked){review(game,game.log.length);return;}
    if(view==='review'){
      if(cmd==='return')enter(game);
      else if(['first','prev','next','last'].includes(cmd))review(game,({first:0,prev:reviewAt-1,next:reviewAt+1,last:game.log.length})[cmd]);
      return;
    }
    if(!inPlay()||paused||locked)return;
    if(cmd==='undo'){
      if(M.undo(game)){cancel();persist();refresh();pluck(320);}
      else notify('还没有可以撤回的走法。');
    }
    if(cmd==='hint'&&mine()&&!pending)search(true,move=>{
      hint=move;
      if(hint&&game.part.length===1&&hint.path[0]!==game.part[0])game.part=[];
      game.assisted=true;persist();refresh();
      if(!hint) {
        const point=M.turningPoint(game);
        if(point!==null) {
          suspend();
          modal('换条路线','<p>沿这条路线，白方能撑过手数上限。可以退回第 '+(point/2+1)+' 手重新选择。</p>',
            row(tag('close','留在原处')+primary('rewind','退回关键手')));
        }
      }
    });
  }
  for(const el of [panel,sheet])el.addEventListener('click',e=>{
    const btn=e.target.closest('button[data-do]');
    if(btn&&!btn.disabled){awaken();action(btn.dataset.do);}
  });
  sheet.addEventListener('cancel',e=>{e.preventDefault();close();});
  $('#sound').addEventListener('click',()=>{stats.muted=!stats.muted;soundButton();saveStats();awaken();pluck(640);});
  $('#help').addEventListener('click',help);
  grid.addEventListener('click',e=>{
    const tile=e.target.closest('[data-i]');
    if(!tile)return;
    awaken();
    if(view==='menu')notify('选择一种玩法即可开局。');
    else select(+tile.dataset.i);
  });
  grid.addEventListener('keydown',e=>{
    if(!mine()||!e.key.startsWith('Arrow')||e.altKey||e.metaKey||e.ctrlKey)return;
    const i=+e.target.dataset.i;if(!Number.isInteger(i))return;
    const direction=flipped?-1:1;
    const d=({ArrowUp:4,ArrowDown:-4,ArrowLeft:-1,ArrowRight:1})[e.key]*direction;
    const j=i+d;
    e.preventDefault();
    if(!tiles[j]||Math.abs(d)===1&&(i>>2)!==(j>>2))return;
    tiles[i].tabIndex=-1;focusIndex=j;tiles[j].tabIndex=0;tiles[j].focus();
  });
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.repeat||e.ctrlKey||e.metaKey||e.altKey||sheet.open||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog')||document.querySelector('dialog[open]'))return;
    const a=view==='review'?({ArrowLeft:'prev',ArrowRight:'next'})[e.key]:inPlay()?({KeyU:'undo',KeyH:'hint',Escape:'pause'})[e.code]:null;
    if(a){e.preventDefault();action(a);}
  });
  window.addEventListener('arcade-pause',pause);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.BoardSolo={
    pending:()=>openSlot('solo'),resume:()=>enter(slots.solo),
    start:({level,side})=>action('new-solo-'+(+level+(side==='2'?4:0))),
    rush:()=>action('rush'),levels:()=>collection('rush'),league:leagueMenu,problem:()=>action('problem'),
    setSound:on=>{stats.muted=!on;soundButton()}
  };
  soundButton();buildBoard(false);menu();
})();
