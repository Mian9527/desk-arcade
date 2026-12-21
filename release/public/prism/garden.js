'use strict';

(() => {
  const $=id=>document.getElementById(id);
  const {names,stages,trace,solve,unlocked}=Prism;
  const {flower,optic,gate,lamp,rock,bud}=PrismArt;
  const pad=n=>String(n).padStart(2,'0');
  const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n);
  const chapters=['镜畔晨曦','分光溪谷','染色温室','共鸣花海','月下秘境','星门水榭','双生藤廊','霜雪温室','冰火回廊','极光圣殿',
    '虹彩工坊','四季风塔','夜兰禁苑','晨昏花廊','星冠秘境'];
  const themes=['#2a7879','#4a6295','#956790','#456bb1','#544d91','#705e98','#3d806e','#396d99','#874f79','#4463a3',
    '#9c536b','#297c85','#66418d','#71579a','#8e5f5c'];
  const lessons=[
    '光从太阳门进入，就从另一扇太阳门沿原方向射出。点击光门查看配对。',
    '光门是双向的。两束光可以同时从两端进入，彼此互不干扰。',
    '太阳门和月亮门各自成对。试着从白花倒推三种颜色的来路。',
    '同一扇门可以接收不同方向的光。注意每条支路的出口。',
    '相同编号的镜子会一起转动，只算一步。改变一侧时，留意另一侧。',
    '白花需要三原色。先看同号镜分别控制哪条路线。',
    '联动镜可以分隔在光门两端。让每一支光都走对方向。',
    '三组联动镜共用这座星盘。调整之前，先追踪两端的光束。',
    '雪花标记的镜子要照到红光才能转动。先把晶石调红，转好镜子再调回绿。',
    '冰封的镜面仍能反光。让红光经过每一条需要调整的支路。',
    '别急着恢复花朵的颜色。先让红光抵达最远的冰封镜。',
    '没有调色晶石，也能把红光暂时借给蓝光的路线。',
    '光门可以传递红光。留意中途改变颜色的晶石。',
    '同号冰封镜只要有一面照到红光，整组就能转动。',
    '试着先完成解冻，再把三种光送进白花。点击花心可检查缺少的颜色。',
    '花朵有时需要暂时熄灭。检查光门能把红光送到哪里。',
    '同一扇光门可以从不同方向使用。分别追踪两朵需要混色的花。',
    '两朵白花各需三种颜色。先看哪些调色晶石可以暂时提供红光。',
    '用月亮门把红光引向冰封镜，转好镜面再恢复两端的支路。',
    '每条支路都有用。注意同号镜的联动，先让红光穿过需要调整的冰封镜。',
    '选色棱镜只让标出的原色沿白线反射，其余颜色直行。点击换色，把白光拆成红、绿、蓝。',
    '光里没有选中的颜色时，整束光直行。想想青花需要哪两种原色。',
    '两束白光从不同方向进入。先追踪通往白花的光，再看哪里能分出黄色。',
    '先把红光借给冰封的镜子。带斜线的棱镜负责分色，六角晶石会改变整束光。',
    '风轮把所有来光送向金色箭头。点击一次顺时针转 90°，也能把光原路送回。',
    '一只风轮能把不同来向的光送到同一朵花。留意光门入口和出口。',
    '红光可以暂时改变风向。先让红光走到远处，再逐段锁定风轮。',
    '试着从白花倒推。转动冰封风轮之前，看看红光下一步会去哪里。',
    '带禁光标记的夜兰要一直沉睡。照到它的操作会被退回，不扣步。暂时切断来光再转风轮。',
    '有些风轮需要红光才能转。先为红光安排安全的出口，再给下游解冻。',
    '光门两头都能入光。沿上方的光路倒推，找出哪种颜色会惊醒夜兰。',
    '两株夜兰守在转角。风轮只能顺时针转，试着先让危险的支路变暗。',
    '白昼与月夜共用一套元件。点上方按钮或按 T 免费切换，两个时段同时开花才算过关。',
    '昼夜光源和花色都会变化。任意一景的红光都能解冻风轮，转动会同时影响两景。',
    '明暗交替的灯依旧挡光。点花心追溯两景的来光，找到可以共用的那段光路。',
    '夜兰在白昼和月夜都怕光。切换时段，检查哪一束光挡住了风轮。',
    '日光和月光共用联动镜。先让远处的风轮解冻，再处理分到各朵花的颜色。',
    '两组联动镜控制着跨过光门的路线。留心哪一景可以先借到红光。',
    '两端的夜兰都会拦下错误转向。分色棱镜可以临时让某段光路停下来。',
    '白光从两端轮流进入。两景共用风轮和分色棱镜，每一步都要避开塔顶的夜兰。'
  ];
  const storage='prism.garden.v1';
  const data={stars:[],moves:[],saves:[],index:0,record:0,random:null,trail:[],days:{},sound:true};
  const uint=n=>Number.isSafeInteger(n)&&n>=0;
  const gradeOf=n=>uint(n)&&n<=3?n:0;
  function today() {
    const date=new Date();
    return Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
  }
  function dateLabel(day) {
    const d=new Date(day*86400000);
    return (d.getUTCMonth()+1)+' 月 '+d.getUTCDate()+' 日';
  }
  try {
    const stored=JSON.parse(localStorage.getItem(storage));
    if (stored) {
      for (const key of ['stars','moves','saves']) if (Array.isArray(stored[key])) data[key]=stored[key].slice(0,stages.length);
      data.stars=data.stars.map(gradeOf);
      data.moves=data.moves.map(x=>uint(x)?x:0);
      if (uint(stored.index) && stored.index<stages.length) data.index=stored.index;
      // Completed earlier campaigns can continue directly into the next chapter.
      if ([20,40].includes(data.stars.length) && data.stars.every(Boolean) && !data.saves[data.index]) data.index=data.stars.length;
      if (uint(stored.record)) data.record=stored.record;
      if (uint(stored.random?.seed) && uint(stored.random?.round)) data.random=stored.random;
      if (Array.isArray(stored.trail)) data.trail=stored.trail.slice(-16).filter(PrismWild.valid);
      const day=today();
      for (let d=day-6;d<=day;d++) {
        const past=stored.days?.[d];
        if (past) data.days[d]={stars:gradeOf(past.stars),best:uint(past.best)?past.best:0,save:past.save};
      }
      data.sound=stored.sound!==false;
    }
  } catch { /* A blocked or broken save never prevents opening the garden. */ }
  function save() {
    try { localStorage.setItem(storage,JSON.stringify(data)); $('warning').hidden=true; }
    catch { $('warning').hidden=false; }
  }

  globalThis.window?.ArcadeSolo?.track?.('puzzle',()=>game);
  let game,mode,level,round,seed,day,highlight,selected,review,view,dialogClose,resultPanel,context,phase=0;
  const active=value=>window.ArcadeSolo?.active(value);
  function chime(notes) {
    if (!data.sound || !window.AudioContext) return;
    try {
      context ??= new AudioContext();
      if (context.state==='suspended') context.resume();
      notes.forEach((frequency,i)=>{
        const start=context.currentTime+i*.098;
        const wave=context.createOscillator(), gain=context.createGain();
        wave.type='sine';
        wave.frequency.value=frequency;
        gain.gain.setValueAtTime(.001,start);
        gain.gain.exponentialRampToValueAtTime(.092,start+.013);
        gain.gain.exponentialRampToValueAtTime(.0001,start+.54);
        wave.connect(gain).connect(context.destination);
        wave.start(start);
        wave.stop(start+.55);
      });
    } catch { /* Optional sound. */ }
  }


  const labels={dye:'调色晶石',split:'分光棱镜',mirror:'反射镜',filter:'选色棱镜',vane:'风轮'};
  const colorOf=t=>phase?t.night:t.color;
  const gateName=t=>t.pair==='U'?'太阳门':'月亮门';
  const channelNames=mask=>[1,2,4].filter(c=>mask&c).map(c=>names[c]).join('、');
  function describe(f,hit) {
    const color=colorOf(f);
    if (hit===color) return names[color]+'花已盛开。再点一次，查看全部光路。';
    const missing=color&~hit, excess=hit&~color;
    return names[color]+'花需要'+channelNames(color)+'光。'+
      (missing?'还缺'+channelNames(missing)+'光。':'')+
      (excess?'移开多余的'+channelNames(excess)+'光。':'');
  }
  function instruction() {
    const t=game.board.tiles[selected];
    if (t?.kind==='flower') return describe(t,view.received[t.i]);
    if (t?.kind==='light') return colorOf(t)?'正在追踪向'+ '右下左上'[t.d]+'发出的'+names[colorOf(t)]+'光。再点一次光源，查看全部光路。':
      '这盏灯只在'+(phase?'白昼':'月夜')+'发光。它在休眠时仍会挡光。';
    if (t?.kind==='bud') return '夜兰需要全程避光。红色虚线会标出惊醒它的路线，操作自动退回，不消耗步数。';
    if (t?.kind==='gate') return gateName(t)+'与虚线另一端相连，光的颜色和方向保持不变。再点一次取消标记。';
    if (review) {
      const k=game.history[review.history.length-1], p=game.board.pieces[k];
      return p ? '刚刚转动了'+(p.link?p.link+' 号联动镜':labels[p.kind])+'。拖动进度条可回看每一步。':'初始光路。点下一步，回看你的解法。';
    }
    if (game.board.lesson) return game.board.lesson;
    if (mode==='random' && level==null) return '步数用完前点亮全部花朵。撤销可退回一步。';
    if (level>=20) return lessons[level-20];
    if (level<4) return '点击圆盘里的反射镜，让光线拐弯，照亮同色花朵。';
    if (level<8) return '菱形棱镜把光分成两束。一束直行，另一束沿镜面反射。';
    if (level<12) return '点击六角晶石切换红、绿、蓝。穿过它的光会直接变成晶石的颜色。';
    return ['花朵可以混光。把红光和绿光同时送到花心，调出黄色。','红光和蓝光相遇在花心，会调出紫色。','蓝光和绿光可以调出青色。光在路上交叉时互不干扰。'][level-12] ||
      '红＋绿＝黄，红＋蓝＝紫，绿＋蓝＝青。三色齐聚就能调出白光。';
  }
  function inspect(i) {
    selected=selected===i?null:i;
    draw();
  }
  function build() {
    const {w,h,tiles,flowers,dual}=game.board;
    const chapter=mode==='random'?[4,5,6,7,10,11,12,13][data.random.pick?.family]??4:Math.floor(level/4);
    $('play').style.setProperty('--tint',themes[chapter]);
    $('play').style.setProperty('--ratio',w/h);
    $('play').classList.toggle('dual',dual);
    $('cycle').hidden=!dual;
    $('board').style.setProperty('--w',w);
    $('board').style.setProperty('--h',h);
    for (const id of ['bed','beams']) $(id).setAttribute('viewBox',`0 0 ${w*100} ${h*100}`);
    $('bed').innerHTML=PrismArt.backdrop(w,h);
    $('cells').replaceChildren();
    for (const t of tiles) {
      const canInspect=['gate','flower','light','bud'].includes(t.kind);
      const cell=document.createElement(t.k!=null||canInspect?'button':'div');
      cell.className='tile';
      if (t.k!=null) {
        cell.onclick=()=>rotate(t.k);
        cell.dataset.optic='true';
      }
      if (canInspect) cell.onclick=()=>inspect(t.i);
      if (t.kind==='bud') {
        cell.innerHTML=bud;
        cell.title='夜兰 · 需要全程避光';
        cell.setAttribute('aria-label',cell.title);
      }
      if (t.kind==='#') { cell.innerHTML=rock; cell.title='岩石挡住了光'; }
      $('cells').append(cell);
    }
    $('goals').replaceChildren();
    for (const f of flowers) {
      const button=document.createElement('button');
      button.className='goal';
      button.onclick=()=>inspect(f.i);
      $('goals').append(button);
    }
  }
  function draw(message,turnedAxis) {
    const {board,state,history,par,limit}=review||game;
    const selectedTile=board.tiles[selected], hinted=board.pieces[highlight];
    const last=review?board.pieces[history.at(-1)]:null;
    view=trace(board,state,true,phase);
    const {received}=view;
    $('play').classList.toggle('dusk',!!phase);
    if (board.dual) for (const [j,id] of ['dawn','dusk'].entries()) {
      $(id).setAttribute('aria-pressed',String(j===phase));
      $(id).textContent=(j?'☾ 月夜 ':'☀ 白昼 ')+view.counts[j]+'/'+board.flowers.length;
    }
    $('beams').innerHTML=PrismArt.rays(board,view,selected);
    $('chapter').textContent=review?'光路复盘':mode==='random'?'随机挑战 · '+round+' 连胜':mode==='daily'?
      '每日花阵 · '+dateLabel(day):pad(level+1)+' / '+stages.length+'　'+chapters[Math.floor(level/4)];
    $('title').textContent=board.lesson?board.title:mode==='random' && level==null?'第 '+(round+1)+' 庭':board.title;
    $('steps').textContent=review?history.length+' / '+game.history.length+' 步':mode==='random'?'剩余 '+(limit-history.length)+' 步':'已用 '+history.length+' 步';
    $('par').textContent='最优 '+par+' 步';
    $('goalTitle').textContent='已开 '+view.lit+' / '+board.flowers.length+'　·　'+(['flower','light'].includes(selectedTile?.kind)?'再点取消追光':'点花追光');
    $('tip').textContent=message||instruction();
    $('undo').disabled=!history.length;
    $('hint').disabled=mode==='random' && game.hints>0;
    $('hint').textContent=mode==='random'?(game.hints?'已提示':'✧ 提示 1'):'✧ 提示';
    for (const p of board.pieces) {
      const cell=$('cells').children[p.i],val=state[p.k], hit=received[p.i];
      const locked=!unlocked(board.axes[p.axis],view.power);
      const facing=p.kind==='vane'?'向'+'右下左上'[val]:p.kind==='filter'?'反射'+names[1<<val]+'光 · '+(p.back?'左上到右下':'左下到右上'):
        p.kind==='dye'?names[1<<val]+'色':val?'左上到右下':'左下到右上';
      const label=(p.link?p.link+' 号联动 · ':'')+labels[p.kind]+' · '+facing+
        (p.ice?locked?' · 冰封，需要红光':' · 已解冻':'');
      const key=[val,locked,hit].join('/');
      if (cell.dataset.art!==key) {
        cell.innerHTML=optic(p.kind,val,{link:p.link,ice:p.ice,locked,turn:turnedAxis===p.axis,hit,back:p.back});
        cell.dataset.art=key;
      }
      cell.classList.toggle('marked',hinted?.axis===p.axis || last?.axis===p.axis);
      cell.classList.toggle('bond',p.link!=null && p.link===selectedTile?.link);
      cell.classList.toggle('locked',locked);
      cell.title=label;
      cell.setAttribute('aria-label',`第${1+Math.floor(p.i/board.w)}行第${1+p.i%board.w}列，${label}`);
    }
    for (const light of board.lights) {
      const cell=$('cells').children[light.i],color=colorOf(light);
      if (cell.dataset.color!==String(color)) {
        cell.dataset.color=String(color);
        cell.innerHTML=lamp(color,light.d);
        cell.title=color?names[color]+'光 · 向'+'右下左上'[light.d]+' · 点击追光':'休眠中的光源 · 仍会挡光';
        cell.setAttribute('aria-label',cell.title);
      }
      cell.setAttribute('aria-pressed',String(selected===light.i));
    }
    for (const t of board.buds) {
      const cell=$('cells').children[t.i];
      cell.classList.remove('alert');
      cell.setAttribute('aria-pressed',String(selected===t.i));
    }
    for (const g of board.gates) {
      const cell=$('cells').children[g.i], hit=received[g.i];
      if (cell.dataset.hit!==String(hit)) cell.innerHTML=gate(g.pair,hit);
      cell.dataset.hit=String(hit);
      cell.title=gateName(g)+' · 点击查看出口';
      cell.setAttribute('aria-label',cell.title);
      cell.setAttribute('aria-pressed',String(selected===g.i));
      cell.classList.toggle('bond',g.pair===selectedTile?.pair);
    }
    for (const [index,f] of board.flowers.entries()) {
      const color=colorOf(f),hit=received[f.i],lit=hit===color,cell=$('cells').children[f.i],goal=$('goals').children[index];
      const active=String(selected===f.i);
      if (cell.dataset.lit!==String(lit) || cell.dataset.color!==String(color)) cell.innerHTML=flower(color,lit);
      cell.dataset.lit=String(lit);
      cell.dataset.color=String(color);
      cell.title=describe(f,hit);
      cell.setAttribute('aria-label',cell.title);
      cell.setAttribute('aria-pressed',active);
      goal.setAttribute('aria-pressed',active);
      goal.setAttribute('aria-label',cell.title);
      if (goal.dataset.hit!==hit+'/'+color) {
        goal.innerHTML=flower(color,lit,true)+'<span>'+names[color]+(lit?' ✓':'')+'</span>';
        goal.classList.toggle('done',lit);
        goal.classList.toggle('partial',!!hit&&!lit);
        goal.dataset.hit=hit+'/'+color;
      }
    }
  }

  function switchPhase(next) {
    if (!game?.board.dual || !$('overlay').hidden || phase===next) return;
    phase=next;
    draw();
    snapshot();
    chime(phase?[659,493]:[523,784]);
  }

  function snapshot() {
    if (!game || game.status!=='playing' || review) return;
    const record={history:game.history.slice(),hints:game.hints,highlight,phase};
    if (mode==='random') data.random={seed,round,difficulty:data.random.difficulty,varied:!!data.random.varied,pick:data.random.pick,...record};
    else if (mode==='daily') data.days[day].save=record;
    else data.saves[level]=record;
    save();
  }
  function restore(record) {
    if (!Array.isArray(record?.history)) return;
    for (const k of record.history) {
      if (!Prism.turn(game,k) || game.status!=='playing') { Prism.restart(game); return; }
    }
    if (uint(record.hints)) game.hints=record.hints;
    if (game.board.dual && record.phase===1) phase=1;
    if (uint(record.highlight) && game.board.pieces[record.highlight]) highlight=record.highlight;
  }
  const drawPlan=(round,avoid)=>PrismWild.plan(Math.floor(Math.random()*4294967296),round,data.trail,avoid);
  function nextRandom(streak,pick=drawPlan(streak)) {
    data.random={seed:pick.seed,round:streak,difficulty:streak,pick};
  }
  function reviewControls(on) {
    $('review').hidden=!on;
    $('pause').hidden=$('home').hidden=$('controls').hidden=on;
    $('play').classList.toggle('replaying',on);
  }
  function start(index,calendar=today()) {
    closePanel();
    selected=highlight=review=resultPanel=null;
    phase=0;
    mode=index==null?'random':index==='daily'?'daily':'story';
    if (mode==='random') {
      if (!data.random) nextRandom(0);
      ({seed,round}=data.random);
      const {pick}=data.random;
      const difficulty=uint(data.random.difficulty)?data.random.difficulty:round;
      const generate=data.random.varied?Prism.streak:Prism.challenge;
      // The first two versions stored only their seed. Preserve the exact board
      // until that run ends, then move on to the new theme rotation.
      const puzzle=PrismWild.valid(pick)?PrismWild.generate(pick,difficulty):generate(seed,difficulty);
      if (PrismWild.valid(pick)) {
        const last=data.trail.at(-1);
        if (!last || last.seed!==pick.seed || last.family!==pick.family || last.source!==pick.source) {
          data.trail.push(pick);
          if (data.trail.length>16) data.trail.splice(0,8);
        }
      }
      level=puzzle.index;
      game=Prism.create(puzzle,true);
      restore(data.random);
    } else if (mode==='daily') {
      day=calendar;
      data.days[day]??={};
      for (const d of Object.keys(data.days)) if (Number(d)<day-6) delete data.days[d];
      const puzzle=Prism.daily(day);
      level=puzzle.index;
      game=Prism.create(puzzle);
      restore(data.days[day].save);
    } else {
      data.index=level=index;
      game=Prism.create(Prism.campaign(index));
      restore(data.saves[index]);
    }
    $('menu').hidden=true;
    $('play').hidden=false;
    reviewControls(false);
    document.body.classList.add('playing');
    build();
    draw(highlight!=null?'点击金框中的元件一次。':null);
    snapshot();
    active(true);
    chime([440,660]);
    window.scrollTo(0,0);
  }
  function home() {
    closePanel();
    game=review=resultPanel=null;
    active(false);
    $('menu').hidden=false;
    $('play').hidden=$('pause').hidden=true;
    document.body.classList.remove('playing');
    const done=data.stars.filter(Boolean).length;
    $('begin').firstElementChild.textContent=data.saves[data.index]||done?'继续花园':'进入花园';
    $('begin').lastElementChild.textContent=pad(data.index+1)+' · '+stages[data.index][0];
    $('choose').lastElementChild.textContent=done+' / '+stages.length+'　✦ '+data.stars.reduce((a,b)=>a+b,0);
    const record=data.days[today()];
    $('daily').lastElementChild.textContent=record?.stars?stars(record.stars)+' · '+record.best+' 步':record?.save?'继续今日花阵':dateLabel(today());
    $('random').lastElementChild.textContent=(data.random?data.random.round+' 连胜 · ':'')+'最佳 '+data.record+' 连胜';
    window.scrollTo(0,0);
  }
  function closePanel() {
    $('overlay').hidden=true;
    $('play').inert=$('menu').inert=document.querySelector('header').inert=false;
    dialogClose=null;
  }
  function panel(title,body,buttons,onEscape,wide=false,focus=true) {
    active(false);
    $('overlay').classList.remove('settled');
    $('heading').textContent=title;
    $('content').innerHTML=body;
    $('buttons').replaceChildren();
    for (const [text,action] of buttons) {
      const button=document.createElement('button');
      button.textContent=text;
      button.onclick=action;
      if (!$('buttons').children.length) button.className='primary';
      $('buttons').append(button);
    }
    dialogClose=onEscape;
    $('overlay').hidden=false;
    $('play').inert=$('menu').inert=document.querySelector('header').inert=true;
    const pane=$('overlay').firstElementChild;
    pane.classList.toggle('wide',wide);
    pane.scrollTop=0;
    if (focus) $('buttons').firstElementChild.focus({preventScroll:true});
  }
  function resume() {
    closePanel();
    if (game?.status==='playing') active(true);
  }
  function pause(automatic=false) {
    if (game?.status!=='playing' || !$('overlay').hidden) return;
    panel('花园小憩','<p>棋局已保留，随时可以继续。</p>',[['继续游戏',resume],['关卡图鉴',()=>levels(Math.floor((level??data.index)/20))],['返回花园',home]],resume,false,!automatic);
  }
  function levels(page=Math.floor(data.index/20)) {
    const startIndex=page*20;
    const cards=Array.from({length:5},(_,row)=>{
      const offset=startIndex+row*4, chapter=offset/4;
      const cleared=data.stars.slice(offset,offset+4).filter(Boolean).length;
      const buttons=stages.slice(offset,offset+4).map(([name],j)=>{
        const i=offset+j;
        return `<button data-index="${i}" class="${i===data.index?'current':''}">
          <b>${pad(i+1)}${data.saves[i]?' · 续':''}</b>${name}
          <small>${stars(data.stars[i]||0)}${data.moves[i]?' '+data.moves[i]+'步':''}</small>
        </button>`;
      }).join('');
      return `<div class="levels"><div class="collection">${flower([1,4,2,5,3,6,2,4,1,7,3,6,5,4,7][chapter],cleared===4,true)}
        <strong>${chapters[chapter]}</strong><small>${cleared} / 4</small></div>${buttons}</div>`;
    }).join('');
    panel('关卡图鉴',`<div class="pages">
        <button data-page="0" aria-pressed="${page===0}">初见篇<span>01 — 20</span></button>
        <button data-page="1" aria-pressed="${page===1}">进阶篇<span>21 — 40</span></button>
        <button data-page="2" aria-pressed="${page===2}">大师篇<span>41 — 60</span></button>
      </div>${cards}`,[['返回花园',home]],home,true);
    for (const el of $('content').querySelectorAll('[data-page]')) el.onclick=()=>levels(Number(el.dataset.page));
    for (const el of $('content').querySelectorAll('[data-index]')) el.onclick=()=>start(Number(el.dataset.index));
  }
  function rules() {
    panel('花园手册',`<div class="rules">
      <div class="rule">${flower(5,false)}<span>让所有花同时收到指定的光。点光源追踪去向，点花朵追溯来路、检查缺色和杂色。</span></div>
      <div class="rule">${optic('mirror',0)}<span><b>反射镜</b>　点击转向，光沿白色镜面拐直角。花朵、光源和岩石挡光。</span></div>
      <div class="rule">${optic('split',1)}<span><b>分光棱镜</b>　一路直行，一路反射。点击改变反射方向。</span></div>
      <div class="rule">${optic('dye',2)}<span><b>调色晶石</b>　红 → 绿 → 蓝循环。光穿过后变成选中的颜色。</span></div>
      <div class="rule">${gate('U',0)}<span><b>光门</b>　太阳通太阳，月亮通月亮。穿过光门时方向和颜色不变。点门查看配对。</span></div>
      <div class="rule">${optic('mirror',1,{link:1})}<span><b>联动镜</b>　同编号的镜子同时转动，只算一步。</span></div>
      <div class="rule">${optic('split',0,{ice:true,locked:true})}<span><b>冰封镜</b>　仍能反光，只有照到红光时才能转动。同号镜中任意一面见红光即可解冻整组。</span></div>
      <div class="rule">${optic('filter',0)}<span><b>选色棱镜</b>　点击切换要反射的原色。其余颜色直行。白光遇到选红的棱镜，红光反射，青光直行。</span></div>
      <div class="rule">${optic('vane',0)}<span><b>风轮</b>　把所有来光送向箭头方向，点击顺时针转 90°。雪花风轮同样需要红光解冻。</span></div>
      <div class="rule">${bud}<span><b>夜兰</b>　每一步都要避光。危险操作自动退回，红色虚线显示原因，不计步数。</span></div>
      <div class="rule">${lamp(0,0)}<span><b>晨昏双景</b>　免费切换昼夜，旋转影响两景。两景都开花才算过关，任一景有红光就能解冻。休眠的灯仍挡光。</span></div>
      <p>光束交叉互不干扰，只在花心混色。红绿成黄，红蓝成紫，绿蓝成青，三色成白。</p>
      <p><b>主线与每日花阵</b>　通关、最优步数、未用提示各得一星。每日花阵按本机日期变换进阶关卡，独立存档，保留最近七天的成绩。</p>
      <p><b>随机挑战</b>　八种主题轮流出现。胜利后可选下一庭的主题。每局限最优步数加三步，有一次提示。撤销退回步数，失败或重玩结束连胜。最佳纪录为 ${data.record} 连胜。</p>
      <p>点按元件，或用方向键选中、回车或空格旋转。T 切换昼夜，Z 撤销，H 提示，R 重玩，Esc 暂停。</p>
    </div>`,[['知道了',resume]],resume,true);
    window.ArcadeSolo?.guide?.('#heading');
  }

  function seek(step) {
    const end=Math.max(0,Math.min(game.history.length,step));
    review=Prism.create(game,mode==='random');
    for (const k of game.history.slice(0,end)) Prism.turn(review,k);
    $('timeline').value=String(end);
    $('prev').disabled=end===0;
    $('next').disabled=end===game.history.length;
    draw();
  }
  function replay() {
    closePanel();
    reviewControls(true);
    selected=highlight=null;
    $('timeline').max=String(game.history.length);
    seek(game.history.length);
    $('timeline').focus({preventScroll:true});
  }
  function exitReplay() {
    review=null;
    selected=null;
    reviewControls(false);
    draw();
    panel(...resultPanel);
  }
  function recentDays() {
    const week=Array.from({length:7},(_,i)=>{
      const d=day-6+i, count=data.days[d]?.stars||0;
      return `<div class="${count?'earned':''}"><span>${i===6?'今天':new Date(d*86400000).getUTCDate()+'日'}</span>
        <b>${count?'★'.repeat(count):'·'}</b></div>`;
    });
    return '<div class="week">'+week.join('')+'</div>';
  }
  function finish() {
    const won=game.status==='won', count=game.history.length;
    const summary=`<p>已用 ${count} 步　·　最优 ${game.par} 步</p>`;
    let title,body,buttons;
    if (mode==='random') {
      const {difficulty,varied,pick}=data.random;
      data.random=null;
      if (won) {
        data.record=Math.max(round+1,data.record);
        nextRandom(round+1);
        title='花开不息';
        const next=data.random.pick, alternate=drawPlan(round+1,next.family);
        body=`<div class="stars">${round+1} 连胜</div>${summary}<p>本机最佳 ${data.record} 连胜</p>
          <p>下一庭 · ${PrismWild.families[next.family][0]}</p>`;
        buttons=[['下一庭',()=>start()]];
        if (alternate.family!==next.family) buttons.push(['改走 · '+PrismWild.families[alternate.family][0],()=>{
          nextRandom(round+1,alternate); start();
        }]);
      } else {
        title='步数已用尽';
        body=summary+`<p>本次 ${round} 连胜 · 最佳 ${data.record} 连胜</p>`;
        buttons=[['重试本局',()=>{ data.random={seed,round:0,difficulty,varied,pick}; start(); }],['换一局',()=>start()]];
      }
    } else {
      const n=Prism.grade(game);
      const details=(count===game.par?'✓ 最优步数':'◇ 试试更少步数')+'　'+(game.hints?'◇ 试试不用提示':'✓ 未用提示');
      body=`<div class="stars">${stars(n)}</div>${summary}<p>${details}</p>`;
      if (mode==='daily') {
        const record=data.days[day];
        record.stars=Math.max(n,record.stars||0);
        record.best=Math.min(count,record.best||Infinity);
        record.save=null;
        title='今日花阵盛开';
        body+='<p>'+dateLabel(day)+' · 最佳 '+record.best+' 步</p>'+recentDays();
        buttons=[['再试一次',()=>start('daily',day)],['进阶篇',()=>levels(1)]];
      } else {
        data.stars[level]=Math.max(n,data.stars[level]||0);
        data.moves[level]=Math.min(count,data.moves[level]||Infinity);
        data.saves[level]=null;
        const all=data.stars.filter(Boolean).length===stages.length;
        const next=level+1<stages.length?level+1:data.stars.findIndex(x=>!x);
        data.index=next<0?0:next;
        const cleared=Array.from({length:4},(_,j)=>data.stars[level-level%4+j]).every(Boolean);
        title=all?'满园盛放':cleared?'本章盛放':'花朵盛开';
        body+='<p>本关最佳 '+data.moves[level]+' 步</p>';
        if (level===19) body+='<p>下一站，穿越星门水榭。</p>';
        if (level===39) body+='<p>大师篇开启，下一站是虹彩工坊。</p>';
        buttons=[next>=0?['下一关',()=>start(next)]:['每日花阵',()=>start('daily')],
          ['重玩',()=>start(level)],['关卡图鉴',()=>levels(Math.floor(level/20))]];
      }
    }
    if (won) {
      const bouquet=game.board.flowers.map(f=>flower(colorOf(f),true,true)).join('');
      body='<div class="bouquet" aria-hidden="true">'+bouquet+'</div>'+body;
    }
    buttons.push(['光路复盘',replay],['返回花园',home]);
    resultPanel=[title,body,buttons,home];
    panel(...resultPanel);
    if (won) $('overlay').classList.add('settled');
    save();
    chime(won?[523,659,784,1047]:[392,330,247]);
  }
  function rotate(k) {
    if (!$('overlay').hidden || !game) return;
    const p=game.board.pieces[k], axis=game.board.axes[p.axis];
    if (review) {
      selected=p.link?p.i:null;
      draw('复盘中不能改变光路。拖动进度条回看你的操作。');
      return;
    }
    if (!unlocked(axis,view.power)) {
      selected=p.i;
      draw(p.link?'这组镜子已冰封。让红光照到任意一面同号镜，再试一次。':'这面镜子已冰封。先让红光照到镜面，雪花变成火焰后就能转动。');
      chime([370,311]);
      return;
    }
    const before=view.counts[0]+(view.counts[1]||0);
    if (!Prism.turn(game,k)) {
      const stop=game.blocked;
      if (!stop) return;
      phase=stop.phase;
      selected=null;
      const when=game.board.dual?(phase?'月夜':'白昼')+'的':'';
      draw('这一步会惊醒'+when+'夜兰，已退回，不扣步。沿红色虚线找出要先切断的来光。');
      const trial=trace(game.board,stop.state,true,phase);
      $('beams').innerHTML+=PrismArt.warning(game.board,trial,stop.i);
      $('cells').children[stop.i].classList.add('alert');
      snapshot();
      chime([349,262]);
      return;
    }
    highlight=null;
    if (!['flower','light'].includes(game.board.tiles[selected]?.kind)) selected=p.link?p.i:null;
    if (game.status!=='playing') selected=null;
    draw(null,p.axis);
    if (game.status!=='playing') { finish(); return; }
    snapshot();
    chime(view.counts[0]+(view.counts[1]||0)>before?[659,988]:p.link?[440,660]:[440+game.state[k]*110]);
  }
  function undo() {
    const p=game.board.pieces[game.history.at(-1)];
    if (!Prism.undo(game)) return;
    selected=highlight=null;
    draw(null,p.axis);
    snapshot();
    chime([330]);
  }
  function hint() {
    if (mode==='random' && game.hints) return;
    const solution=solve(game.board,game.state);
    selected=null;
    if (!solution || solution.distance>game.limit-game.history.length) {
      draw('先撤销一步再试。此次没有消耗提示。');
      return;
    }
    const {hint:p,distance}=solution;
    game.hints++;
    highlight=p.k;
    const next=(game.state[p.k]+1)%p.n;
    const action=p.link?'点击金框内任一面 '+p.link+' 号镜':p.kind==='dye'?'把金框中的晶石调成'+names[1<<next]+'色':
      p.kind==='filter'?'把金框中的棱镜调到反射'+names[1<<next]+'光':p.kind==='vane'?'把金框中的风轮转向'+'右下左上'[next]:
      '点击金框中的'+labels[p.kind]+'一次';
    draw(action+'。当前至少还需 '+distance+' 步。');
    snapshot();
    chime([784]);
  }
  function reset() {
    const choices=[
      ['继续游戏',resume],['确认重玩',()=>{
        if (mode==='random') round=0;
        Prism.restart(game);
        phase=0;
        selected=highlight=null;
        resume();
        draw();
        snapshot();
      }]
    ];
    if (mode==='random') choices.push(['换一局',()=>{ nextRandom(0); start(); }]);
    panel('重新开始？',mode==='random'?'<p>重玩或换一局都会结束当前连胜。</p>':'<p>本关会回到初始摆法，最佳纪录保留。</p>',choices,resume);
  }
  function updateSound() {
    $('sound').setAttribute('aria-pressed',String(data.sound));
    $('sound').querySelector('span').textContent='音效'+(data.sound?'开':'关');
    $('sound').setAttribute('aria-label',data.sound?'关闭音效':'开启音效');
  }
  $('sound').onclick=()=>{ data.sound=!data.sound; updateSound(); save(); chime([659,988]); };
  $('begin').onclick=()=>start(data.index);
  $('choose').onclick=()=>levels();
  $('advanced').onclick=()=>levels(1);
  $('master').onclick=()=>levels(2);
  $('dawn').onclick=()=>switchPhase(0);
  $('dusk').onclick=()=>switchPhase(1);
  $('daily').onclick=()=>start('daily');
  $('timeline').oninput=e=>seek(Number(e.target.value));
  $('prev').onclick=()=>seek(review.history.length-1);
  $('next').onclick=()=>seek(review.history.length+1);
  $('exit').onclick=exitReplay;
  $('random').onclick=()=>start();
  $('help').onclick=rules;
  $('pause').onclick=()=>pause();
  $('home').onclick=home;
  $('reset').onclick=reset;
  $('hint').onclick=hint;
  $('undo').onclick=undo;
  window.addEventListener('blur',()=>pause(true));
  window.addEventListener('arcade-pause',()=>pause(true));
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) pause(true);
    else if (!game && $('overlay').hidden) home();
  });
  window.addEventListener('keydown',e=>{
    if (review && e.target===$('timeline') && e.key==='Escape' && $('overlay').hidden) {
      e.preventDefault(); exitReplay(); return;
    }
    if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.repeat ||
        e.target.closest?.('input,select,textarea,[contenteditable],#arcade-chat,dialog')) return;
    if (!$('overlay').hidden) {
      if (e.key==='Escape') { e.preventDefault(); dialogClose?.(); }
      return;
    }
    if (e.code==='KeyT' && game?.board.dual) {
      e.preventDefault(); switchPhase(1-phase); return;
    }
    if (review) {
      if (e.key==='Escape') { e.preventDefault(); exitReplay(); }
      else if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
        e.preventDefault();
        seek(review.history.length+(e.key==='ArrowLeft'?-1:1));
      }
      return;
    }
    if (!game || game.status!=='playing') return;
    const action={KeyZ:undo,KeyH:hint,KeyR:reset,Escape:()=>pause()}[e.code];
    if (action) { e.preventDefault(); action(); return; }
    const dir=['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].indexOf(e.key);
    if (dir<0) return;
    e.preventDefault();
    const {w,pieces}=game.board;
    const cells=$('cells').children;
    const current=pieces.find(p=>cells[p.i]===document.activeElement);
    if (!current) { cells[pieces[0].i].focus(); return; }
    function rank({i}) {
      const x=i%w-current.i%w,y=Math.floor(i/w)-Math.floor(current.i/w);
      const ahead=Prism.dx[dir]*x+Prism.dy[dir]*y;
      return ahead>0 ? ahead+2*Math.abs(Prism.dx[dir]*y-Prism.dy[dir]*x) : Infinity;
    }
    const best=pieces.slice().sort((a,b)=>rank(a)-rank(b))[0];
    if (rank(best)<Infinity) cells[best.i].focus();
  });
  for (let i=0;i<38;i++) {
    const dot=document.createElement('i');
    dot.style.cssText=`left:${Math.random()*100}%;top:${Math.random()*100}%;animation-delay:-${Math.random()*12}s`;
    $('fireflies').append(dot);
  }
  $('palette').innerHTML=PrismArt.defs;
  updateSound();
  home();
})();
