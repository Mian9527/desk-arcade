'use strict';
(() => {
  const D=window.Dots, $=id=>document.getElementById(id);
  const board=$('board'), modal=$('modal'), names=['','见习','熟手','棋师'];
  const colors=['#99afac','#e65439','#0088a3','#8a8a7a'];
  const symbols={
    back:'M20 12H4m7-7-7 7 7 7', go:'M4 12h16m-7-7 7 7-7 7',
    book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    wheel:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v22M1 12h22M4 4l16 16M4 20 20 4M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    board:'M4 4h16v16H4zM4 12h16M12 4v16M3 4h2M3 20h2M19 4h2M19 20h2M11 12h2',
    pair:'M11 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M1 20q0-6 6-6t6 6M14 5a4 4 0 0 1 0 7M16 14q6 0 6 6',
    bulb:'M9 17q0-2-2-4a7 7 0 1 1 10 0q-2 2-2 4zM10 21h4M12 17v-6m-2-2 2 2 2-2',
    cup:'M6 3h12q0 12-6 12T6 3M6 5H2q0 7 6 7M18 5h4q0 7-6 7M12 15v5M7 21h10',
    star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',ring:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
    sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
    mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m-6 0 6-6',
    close:'M5 5l14 14M5 19 19 5',pause:'M8 4v16M16 4v16',undo:'M9 4 3 10l6 6M4 10h10q7 0 7 9'
  };
  function icon(id) {
    return '<svg class="icon" viewBox="0 0 24 24" fill="'+(id==='star'?'currentColor':'none')+'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+symbols[id]+'"/></svg>';
  }
  document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
  const btn=(action,label,cls='',disabled=false)=>'<button data-action="'+action+'" class="'+cls+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
  const text=(id,str)=>$(id).textContent=str;
  const memory=new Map();
  function load(key) {
    try {
      if (!memory.has(key)) memory.set(key,localStorage.getItem('dots.'+key));
      const raw=memory.get(key);
      return raw && raw.length<50000 ? JSON.parse(raw) : null;
    } catch { $('warning').hidden=false; return null; }
  }
  function save(key,data) {
    const raw=JSON.stringify(data);
    memory.set(key,raw);
    try {localStorage.setItem('dots.'+key,raw);} catch { $('warning').hidden=false; }
  }
  const savedStats=load('stats');
  const stats={};
  for (const k of ['won','games','best','solved']) stats[k]=savedStats?.[k];
  for (const k of ['won','games','best','solved']) if (!Number.isSafeInteger(stats[k]) || stats[k]<0 || stats[k]>10000000) stats[k]=0;
  stats.best=Math.min(8,stats.best);
  stats.won=Math.min(stats.won,stats.games);
  stats.solved&=63;
  let sound=load('sound')!==false, audio;
  function soundIcon() {
    $('audio').innerHTML=icon(sound?'sound':'mute');
    $('audio').title=sound?'关闭音效':'开启音效';
    $('audio').setAttribute('aria-pressed',sound);
  }
  function prepareAudio() {
    if (!sound) return;
    try {
      audio ||= new AudioContext();
      if (audio.state==='suspended') audio.resume().catch(()=>{});
    } catch {}
  }
  function tone(...notes) {
    if (!audio || !sound) return;
    try {
      notes.forEach((freq,j)=>{
        const t=audio.currentTime+j*.088, o=audio.createOscillator(), amp=audio.createGain();
        o.type='triangle'; o.frequency.value=freq;
        amp.gain.setValueAtTime(.001,t); amp.gain.linearRampToValueAtTime(.13,t+.009);
        amp.gain.exponentialRampToValueAtTime(.0001,t+.23);
        o.connect(amp); amp.connect(audio.destination); o.start(t); o.stop(t+.24);
      });
    } catch {}
  }
  globalThis.window?.ArcadeSolo?.track?.('puzzle',()=>game);
  let game=null,past=[],phase='menu',timer=null,selected=-1,hint=null,reading=null;
  let goal=0,setup,confirmAction,helpResume=false,drag=null;
  const slot=s=>s.cfg.mode==='cup'?'tour':'table';
  const local=s=>s.cfg.mode==='local';
  function restore(key) {
    const raw=load(key);
    if (!raw) return null;
    try {
      const data=D.restore(raw);
      return slot(data.s)===key ? data : null;
    } catch {return null;}
  }
  function persist() {
    if (game) save(slot(game),{v:1,game:D.record(game),past});
  }
  function showMenu() {
    change('menu');
    $('menu').hidden=$('lobby').hidden=false;
    $('match').hidden=$('home').hidden=true;
    const table=restore('table'),tour=restore('tour');
    $('resume').hidden=!table;
    text('resume',table?.s.left?'继续对局':'上局复盘');
    text('record','人机战绩　'+stats.games+' 局 · '+stats.won+' 胜');
    text('solved','已解 '+D.puzzles.filter((_,i)=>stats.solved & (1<<i)).length+' / 6 题');
    text('stage',tour && (tour.s.left || tour.past.length<3) ? '续赛 · 第 '+(tour.past.length+1)+' 站' : '四站选路 · 最高 '+stats.best+' 分');
  }
  function change(next) {
    clearTimeout(timer);
    phase=next; hint=null; selected=-1; drag=null;
    window.ArcadeSolo?.active(next==='play');
  }
  function popup(title,body) {
    $('sheet').innerHTML='<div class="sheetHeading"><h2 id="dialogtitle">'+title+'</h2><button data-action="close" class="close" aria-label="关闭">'+icon('close')+'</button></div>'+body;
    if (!modal.open) modal.showModal();
  }
  function close() {
    modal.close();
    if (helpResume && phase==='pause' && document.hasFocus() && !document.hidden) run();
    helpResume=false;
  }
  function help() {
    helpResume=phase==='play';
    pause();
    popup('怎样下点格棋',
      '<p>两人轮流画一条边，只能连接横向或纵向相邻的两点。已经画过的边不能重画。</p>'+
      '<svg class="demo" viewBox="0 0 300 100" aria-hidden="true"><rect x="160" y="12" width="128" height="70" fill="#ffddc3"/><path stroke="#0088a3" fill="none" stroke-width="5" d="M12 12h100v70H12zM160 12h128v70H160z"/><path d="M62 12v70" stroke="#dc4935" stroke-dasharray="6 4" stroke-width="4"/><path stroke="#dc4935" stroke-width="6" d="M224 12v70"/><path d="M122 47h26m-9-9 9 9-9 9" stroke="#173750" stroke-width="3" fill="none"/><g fill="#173750">'+[12,62,112,160,224,288].map(x=>[12,82].map(y=>'<circle cx="'+x+'" cy="'+y+'" r="5"/>').join('')).join('')+'</g><text x="173" y="56" fill="#ae3322" font-size="24">+1　 +1</text></svg>'+
      '<p>谁画出第四条边，谁就占领这格，得 1 分并必须继续。补上两格共用的最后一边可同时得 2 分。边的颜色不影响归属，灰色实线为预置边。</p>'+
      '<h3 data-manual>胜负与策略</h3><p>所有格子填满后，格多者胜，相同则和局。残局另按目标判定。开局尽量别画出第三边。若不得不送分，找短链送出。有时让出最后两格，就能逼对方先打开下一条长链。</p>'+
      '<h3>操作</h3><p>点虚线，或按住滑动预览后松手落笔。方向键选边，回车或空格落笔。按 H 提示、U 撤销、Esc 暂停。边上的白点表示最新一笔。每笔自动保存，普通对局和杯赛分别留一份。</p>'+btn('close','知道了','primary wide'));
  }
  function configure(mode) {
    setup={...D.quick,mode,w:5,h:5,level:2};
    options();
  }
  function options() {
    const row=(title,key,values,labels)=>'<h3>'+title+'</h3><div class="options">'+values.map((v,i)=>'<button data-action="set" data-key="'+key+'" data-n="'+v+'" aria-pressed="'+(setup[key]===v)+'">'+labels[i]+'</button>').join('')+'</div>';
    popup(local({cfg:setup})?'同屏双人':'自由对弈',
      row('棋盘 · 方格数','w',[2,3,4,5,6,8],[2,3,4,5,6,8].map(n=>n+'×'+n))+
      (setup.mode==='local'?'':row('电脑棋力','level',[1,2,3],names.slice(1)))+
      row('谁先落笔','first',[1,2],setup.mode==='local'?['红星','蓝环']:['我方','电脑'])+
      '<p>'+setup.w**2+' 个方格 · '+2*setup.w*(setup.w+1)+' 条边'+(setup.mode==='local'?' · 同一设备轮流下棋。':['',' · 见习偶尔会送出第三边。',' · 熟手留意短链，优先双收。',' · 棋师会尝试弃格控局，最后 14 边精算。'][setup.level])+'</p>'+
      btn('launch','开始对局','primary wide'));
  }
  function puzzles() {
    popup('残局工坊','<p>红星先行，对阵棋师。即使无法获胜，拿到最优分数也算解开。</p>'+D.puzzles.map((p,i)=>{
      const target=D.target(D.create({mode:'puzzle',id:i}));
      return btn('puzzle'+i,'<span>0'+(i+1)+'　'+p.name+'</span><small>'+((stats.solved>>i)&1?'已解 · ':'')+'目标 '+target+' 格</small>','item');
    }).join(''));
  }
  function cupMenu() {
    const saved=restore('tour');
    if (!saved) return crossroads([]);
    const {s,past:rounds}=saved;
    popup('海风杯赛','<p>第 '+(rounds.length+1)+' 站 · '+s.cfg.name+' · '+(s.left?'还剩 '+s.left+' 条边':'已完赛')+'</p>'+
      '<p>累计 '+D.points(s.left?rounds:[...rounds,D.record(s)])+' 分，历史最高 '+stats.best+' 分。</p>'+
      btn('tour',s.left?'继续杯赛':'查看赛果','primary wide')+btn('newcup','重新选路','wide'));
  }
  function crossroads(rounds) {
    const round=rounds.length;
    const choice=D.routes[round].map((cfg,path)=>{
      const s=D.create({mode:'cup',round,path});
      const points=Array.from({length:(s.w+1)*(s.h+1)},(_,j)=>'<circle cx="'+(j%(s.w+1))+'" cy="'+Math.floor(j/(s.w+1))+'" r=".11" fill="#173750"/>').join('');
      const ink=s.edges.map((e,i)=>s.lines[i]?'<path d="M'+e.x+' '+e.y+(e.v?'v1':'h1')+'" stroke="#e65439" stroke-width=".21"/>':'').join('');
      return btn('route'+path,'<svg viewBox="-.3 -.3 '+(s.w+.6)+' '+(s.h+.6)+'">'+ink+points+'</svg><span>'+cfg.name+'　'+cfg.w+' × '+cfg.h+'<small>'+names[cfg.level]+' · '+(cfg.first===1?'你':'电脑')+'先手</small></span>'+icon('go'),'item');
    }).join('');
    popup('海风杯 · 第 '+(round+1)+' 站','<p>四站各选一张棋盘，胜 2 分、和 1 分、负 0 分，累计 5 分夺杯。红线标出预置边，选定后本轮不可换场。</p><h3>当前 '+D.points(rounds)+' 分　·　选择航线</h3>'+choice);
    confirmAction=path=>start({mode:'cup',round,path},rounds);
  }
  function confirm(title,desc,fn) {
    confirmAction=fn;
    popup(title,'<p>'+desc+'</p>'+btn('confirm','确定','primary wide')+btn('close','取消','wide'));
  }
  function newTable(cfg) {
    if (restore('table')?.s.left) return confirm('开始新对局？','将替换未完成的普通对局，杯赛进度不受影响。',()=>start(cfg));
    start(cfg);
  }
  function start(cfg,rounds=[]) {
    enter({s:D.create(cfg),past:rounds});
  }
  function enter(data) {
    if (!data) return;
    modal.close(); helpResume=false;
    game=data.s; past=data.past;
    goal=game.cfg.mode==='puzzle'?D.target(game):0;
    $('menu').hidden=$('lobby').hidden=true;
    $('match').hidden=$('home').hidden=false;
    persist();
    if (game.left) run(); else result(false);
  }
  function midpoint(e) {return [100*e.x+(e.v?0:50),100*e.y+(e.v?50:0)];}
  function edge(e,color,width,extra='') {
    return '<path d="M'+e.x*100+' '+e.y*100+(e.v?'v100':'h100')+'" stroke="'+color+'" stroke-width="'+width+'" '+extra+'/>';
  }
  function circle(x,y,r,fill) {return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>';}
  function mark(p,x,y,animate) {
    return '<g transform="translate('+x+' '+y+')"><g class="'+(animate?'stamp':'')+'">'+
      (p===1?'<path d="M0-29L9-10 30-8 15 7 18 27 0 17-18 27-15 7-30-8-9-10Z" fill="#e65439" stroke="#e65439" stroke-width="3" stroke-linejoin="round"/>':'<circle r="22" fill="none" stroke="#0088a3" stroke-width="11"/>')+'</g></g>';
  }
  function draw(s,flash) {
    board.setAttribute('viewBox','-37 -37 '+(s.w*100+74)+' '+(s.h*100+74));
    board.classList.toggle('live',human());
    let svg='',pop='';
    s.owners.forEach((p,c)=>{
      if (!p) return;
      const x=c%s.w*100,y=Math.floor(c/s.w)*100, fresh=flash?.won.includes(c);
      svg+='<rect x="'+x+'" y="'+y+'" width="100" height="100" fill="'+['','#ffd6b9','#bfeae5','#ddd9c6'][p]+'"/>';
      if (p!==3) svg+=mark(p,x+50,y+50,fresh);
      if (fresh) pop+='<text x="'+(x+50)+'" y="'+(y+50)+'" class="puff" font-size="44" text-anchor="middle" fill="'+colors[p]+'">+1</text>';
    });
    svg+='<g id="previewCells"></g>';
    s.edges.forEach((e,i)=>{
      const p=s.lines[i];
      svg+=p?edge(e,colors[p],11):edge(e,colors[0],3.5,'stroke-dasharray="7 6"');
    });
    svg+='<g id="guide"></g><g id="preview"></g>';
    for (let y=0;y<=s.h;y++) for(let x=0;x<=s.w;x++) {
      svg+=circle(x*100,y*100,10,'#173750')+circle(x*100-2,y*100-2,3,'#55768c');
    }
    const last=s.history.at(-1);
    if (last!==undefined) {
      const [x,y]=midpoint(s.edges[last]);
      svg+=circle(x,y,8,colors[s.lines[last]])+circle(x,y,4.6,'#fff9e4');
    }
    board.innerHTML=svg+pop;
    if (human()) preview(selected);
  }
  function preview(i) {
    selected=i;
    let line='',cells='';
    if (D.gain(game,i)>=0) {
      const e=game.edges[i], color=colors[game.turn];
      for (const c of e.near) if (game.gaps[c]===1) {
        cells+='<rect x="'+c%game.w*100+'" y="'+Math.floor(c/game.w)*100+'" width="100" height="100" fill="'+color+'" opacity=".24"/>';
      }
      const [x,y]=midpoint(e),dx=e.v?0:50,dy=e.v?50:0;
      line=edge(e,'#ffce43',22,'opacity=".85"')+edge(e,color,8,'stroke-dasharray="10 5"')+
        circle(x-dx,y-dy,15,color)+circle(x+dx,y+dy,15,color);
    }
    $('previewCells').innerHTML=cells;
    $('preview').innerHTML=line;
  }
  function label(s,p) {return p===1?(local(s)?'红星':'你'):(local(s)?'蓝环':'电脑');}
  function explain(s,rec) {
    const k=D.gain(s,rec.i);
    if (rec.reason==='exact') {
      const future=(s.gaps.filter(Boolean).length+rec.value)/2;
      return (k?'先收 '+k+' 格。':s.gaps.includes(1)?'暂时放弃得分，交出回合。':'试试高亮的边。')+
        '双方最优时，当前方还能得 '+future+' 格。';
    }
    return {safe:'这里不会送出第三条边，暂时不给对手得分机会。',capture:'补完高亮边，可得 '+k+' 格并继续。',handout:'让对手收下 '+rec.cost+' 格，迫使对方打开下一条链。',open:'已无安全边，考虑打开这组 '+rec.cost+' 格的链或环。'}[rec.reason];
  }
  function panel(s,flash) {
    const c=s.cfg, cup=c.mode==='cup', puzzle=c.mode==='puzzle';
    text('mode',cup?'海风杯 '+(c.round+1)+'/4 · '+c.name:puzzle?c.name:local(s)?'同屏双人':'人机对弈');
    text('size',s.w+' × '+s.h);
    for (let p=1;p<=2;p++) {
      text('score'+p,s.scores[p]);
      text('name'+p,label(s,p)+(p===2&&!local(s)?' · '+names[c.level]:''));
      $('seat'+p).classList.toggle('on',s.left>0 && s.turn===p);
    }
    text('info',(cup?'赛前 '+D.points(past)+' 分':puzzle?'目标 '+goal+' 格':'共 '+s.cells.length+' 格')+'　·　还剩 '+s.left+' 条边');
    const title=phase==='pause'?'已暂停':phase==='over'?'终局':phase==='review'?'逐步复盘':
      (flash?.won.length ? label(s,s.turn)+'再画一笔':human()?'轮到'+label(s,s.turn)+'了':'电脑正在思考…');
    text('turn',title);
    const calm=D.free(s).filter(i=>D.safe(s,i)).length;
    let msg=puzzle?c.tip:!s.history.length?'在两点之间画一条线。封住一格得 1 分，得分后继续。':
      flash?.won.length?'刚刚'+(flash.won.length===2?'一笔双收！':'拿下 1 格。')+'能继续连下去吗？':
      s.gaps.includes(1)?'有格子只差一条边，看看能不能连续得分。':
      calm?'还剩 '+calm+' 条安全边。尽量别替对方画出第三边。':'没有安全边了。试着先送出最短的链。';
    if (phase==='pause') msg='棋局保留在本机。准备好后继续。';
    if (phase==='over') msg='进入复盘可逐步查看最后 14 条边的最优得分。';
    text('advice',msg);
    $('review').hidden=phase!=='review';
    $('actions').hidden=phase!=='play';
    if (phase==='play') {
      const canUndo=local(game)?s.history.length>0:s.lines.includes(1);
      $('actions').innerHTML=btn('hint',icon('bulb')+'提示','',!human())+btn('undo',icon('undo')+'撤销','',!canUndo)+btn('pause',icon('pause')+'暂停');
    }
    $('veil').hidden=phase==='play'||phase==='review';
  }
  function human(){return phase==='play' && game.left && (local(game) || game.turn===1);}
  function run(flash) {
    change('play');
    panel(game,flash); draw(game,flash);
    if (!human()) timer=setTimeout(()=>{
      if (phase==='play' && !human()) play(D.choose(game).i);
    },flash?.won.length?720:570);
  }
  function play(i) {
    const made=D.move(game,i);
    if (!made) return;
    persist();
    if (made.won.length===2) tone(523,659,784,1047);
    else if (made.won.length) tone(587,784);
    else tone(made.actor===1?349:293);
    if (game.left) run(made); else result(true,made);
  }
  function pause() {
    if (phase!=='play') return;
    change('pause');
    draw(game); panel(game);
    $('message').innerHTML='<h2>歇一会儿</h2><p>已下 '+game.history.length+' 笔</p>'+
      btn('play','继续对局','primary')+btn('restart','重新开始')+btn('menu','主菜单');
  }
  function result(fresh,flash) {
    change('over');
    const c=game.cfg, win=D.outcome(game), puzzle=c.mode==='puzzle', cup=c.mode==='cup';
    const score=game.scores[1]+' ∶ '+game.scores[2],total=cup?D.points([...past,D.record(game)]):0;
    let title=puzzle?(win===1?'解开啦！':'还差 '+(goal-game.scores[1])+' 格'):win===0?'平分秋色':label(game,win)+'获胜！';
    let desc=puzzle?'红星拿下 '+game.scores[1]+' 格 · 目标 '+goal+' 格':score;
    let again=btn('restart','再来一局','primary');
    if (cup) {
      desc+='　·　累计 '+total+' 分';
      if (c.round===3) {
        desc=title+' '+desc;
        title=total>=5?'海风杯冠军':'四站完赛';
        again=btn('newcup','再战杯赛','primary');
      } else again=btn('advance','选择下一站','primary');
    } else if(puzzle) {
      again=win===1?btn('puzzles','选下一题','primary'):btn('restart','再试一次','primary');
    }
    if (fresh) {
      if (puzzle && win===1) stats.solved|=1<<c.id;
      if (cup && c.round===3) stats.best=Math.max(stats.best,total);
      if (c.mode==='single') {stats.games++; if(win===1) stats.won++;}
      save('stats',stats);
      if (win===1 || local(game)) tone(392,523,659,784,1047);
    }
    draw(game,flash); panel(game);
    $('message').innerHTML='<h2>'+title+'</h2><p>'+desc+'</p>'+again+btn('review','复盘')+btn('menu','主菜单');
  }
  function review(n) {
    change('review');
    reading=D.replay(game.cfg,game.history.slice(0,n));
    draw(reading); panel(reading);
    $('slider').max=game.history.length;
    $('slider').value=n;
    $('prev').disabled=n===0;
    $('next').disabled=n===game.history.length;
    text('step',n+' / '+game.history.length);
    const actor=label(reading,reading.turn);
    if (!reading.left) text('advice','终局 · '+reading.scores[1]+' ∶ '+reading.scores[2]+'。白点标出最后一笔。');
    else if (reading.left<=14) {
      const v=D.solve(reading), actual=v.values.find(e=>e.i===game.history[n]);
      const max=(reading.gaps.filter(Boolean).length+v.value)/2,loss=(v.value-actual.value)/2;
      text('advice',actor+'下一笔若最优，余下可得 '+max+' 格。'+(loss?'实际少得 '+loss+' 格。金色为推荐，深色虚线为实战。':'实战选择最优，已用金色标出。'));
      $('preview').innerHTML=edge(reading.edges[loss?v.values[0].i:actual.i],'#fdbf28',14)+
        (loss?edge(reading.edges[actual.i],'#173750',8,'stroke-dasharray="10 6"'):'');
    } else {
      const paths=D.chains(reading);
      text('advice','下一笔轮到'+actor+'。安全边 '+D.free(reading).filter(i=>D.safe(reading,i)).length+' 条，链与环共 '+paths.length+' 组。');
    }
  }
  function advice() {
    if (!human()) return;
    hint ||= D.choose(game,3);
    const group=D.chains(game).find(p=>p.edges.includes(hint.i));
    $('guide').innerHTML=(group?group.edges.map(i=>edge(game.edges[i],'#f6b431',8,'opacity=".4"')).join(''):'')+
      edge(game.edges[hint.i],'#ffce43',19);
    preview(hint.i);
    text('advice',explain(game,hint));
    board.focus({preventScroll:true});
  }
  function undo() {
    if (phase!=='play') return;
    const prev=D.undo(game);
    if (prev===game) return;
    game=prev;persist();run();
    text('advice','已退回到上一笔落下之前。');
  }
  function restart() {
    const again=()=>start(game.cfg,past);
    if (game.left && game.history.length) confirm('重新开始？','将从本局的初始棋盘重下。',again);
    else again();
  }
  document.addEventListener('click',ev=>{
    const b=ev.target.closest?.('button[data-action]');
    if (!b || b.disabled) return;
    const a=b.dataset.action;
    if (a==='audio') {
      sound=!sound;save('sound',sound);soundIcon();
      if (sound) {prepareAudio();tone(523,784);}
      return;
    }
    prepareAudio();
    if (a==='menu') showMenu();
    else if (a==='help') help();
    else if (a==='close') close();
    else if (a==='confirm') confirmAction();
    else if (a==='single'||a==='local') configure(a);
    else if (a==='set') {
      setup[b.dataset.key]=Number(b.dataset.n);
      setup.h=setup.w;options();
      $('sheet').querySelector('[data-key="'+b.dataset.key+'"][aria-pressed=true]')?.focus();
    }
    else if (a==='quick') newTable(D.quick);
    else if (a==='launch') newTable(setup);
    else if (a==='resume') {
      enter(restore('table'));
      if (phase==='over') review(Math.max(0,game.history.length-10));
    }
    else if (a==='puzzles') puzzles();
    else if (a.startsWith('puzzle')) newTable({mode:'puzzle',id:Number(a.slice(6))});
    else if (a==='cup') cupMenu();
    else if (a==='tour') enter(restore('tour'));
    else if (a==='newcup') crossroads([]);
    else if (a==='advance') crossroads([...past,D.record(game)]);
    else if (a.startsWith('route')) confirmAction(Number(a.slice(5)));
    else if (a==='play') run();
    else if (a==='pause') pause();
    else if (a==='restart') restart();
    else if (a==='undo') undo();
    else if (a==='hint') advice();
    else if (a==='review') review(Math.max(0,game.history.length-10));
    else if (a==='prev') review(reading.history.length-1);
    else if (a==='next') review(reading.history.length+1);
    else if (a==='exit') result(false);
  });
  modal.addEventListener('cancel',ev=>{ev.preventDefault();close();});
  $('slider').addEventListener('input',()=>review(Number($('slider').value)));
  function hit(ev) {
    const matrix=board.getScreenCTM();
    if (!matrix) return -1;
    const p=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(matrix.inverse());
    let nearest=-1,dist=Infinity;
    game.edges.forEach((e,i)=>{
      const [x,y]=midpoint(e),dx=Math.abs(p.x-x),dy=Math.abs(p.y-y);
      const along=e.v?dy:dx, across=e.v?dx:dy;
      if (along>48 || across>31) return;
      const d=across+along*.15;
      if (d<dist) {nearest=i;dist=d;}
    });
    return game.lines[nearest]===0?nearest:-1;
  }
  board.addEventListener('pointerdown',ev=>{
    if (!human() || ev.button!==0 || !ev.isPrimary) return;
    ev.preventDefault();
    prepareAudio();board.focus({preventScroll:true});
    drag=ev.pointerId;
    board.setPointerCapture(drag);
    preview(hit(ev));
  });
  board.addEventListener('pointermove',ev=>{
    if (!human() || !ev.isPrimary || (drag===null && ev.pointerType!=='mouse')) return;
    const i=hit(ev);
    if (i!==selected) preview(i);
  });
  board.addEventListener('pointerleave',()=>{if (human() && drag===null) preview(hint?.i??-1);});
  board.addEventListener('pointercancel',()=>{drag=null;if (human()) preview(-1);});
  board.addEventListener('pointerup',ev=>{
    if (!human() || drag!==ev.pointerId) return;
    drag=null;
    const i=hit(ev);
    if (i>=0) play(i); else preview(-1);
  });
  function navigate(key) {
    const ids=D.free(game);
    if (selected===-1) return preview(ids[0]);
    const [x,y]=midpoint(game.edges[selected]);
    const horiz=key==='ArrowLeft'||key==='ArrowRight',dir=key==='ArrowLeft'||key==='ArrowUp'?-1:1;
    let next=-1,cost=Infinity;
    for(const i of ids) {
      const [a,b]=midpoint(game.edges[i]),forward=dir*(horiz?a-x:b-y),side=Math.abs(horiz?b-y:a-x);
      if (forward<=0) continue;
      const d=forward+side*1.3;
      if (d<cost) {cost=d;next=i;}
    }
    if (next>=0) preview(next);
  }
  window.addEventListener('keydown',ev=>{
    if (ev.isComposing || ev.ctrlKey || ev.metaKey || ev.altKey || modal.open ||
      ev.target.closest?.('#arcade-chat,dialog,input,textarea,select,[contenteditable=true]')) return;
    const key=ev.key;
    if (ev.code==='KeyB' || (ev.repeat && !key.startsWith('Arrow'))) return;
    if (key==='Escape') {
      if (phase==='play') pause();
      else if (phase==='pause') run();
      else if (phase==='review') result(false);
      return;
    }
    if (phase==='review' && ['ArrowLeft','ArrowRight'].includes(key)) {
      ev.preventDefault();
      review(Math.max(0,Math.min(game.history.length,reading.history.length+(key==='ArrowLeft'?-1:1))));
      return;
    }
    if (phase!=='play') return;
    if (ev.code==='KeyU') return undo();
    if (!human()) return;
    if (ev.code==='KeyH') return advice();
    if (key.startsWith('Arrow')) {
      ev.preventDefault();board.focus({preventScroll:true});navigate(key);
    } else if ((key==='Enter'||key===' ') && !ev.target.closest?.('button,a')) {
      ev.preventDefault();prepareAudio();
      if (selected>=0) play(selected); else preview(D.free(game)[0]);
    }
  });
  function interrupt() {helpResume=false;pause();}
  window.addEventListener('arcade-pause',interrupt);
  window.addEventListener('blur',interrupt);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) interrupt();});
  soundIcon();showMenu();
})();
