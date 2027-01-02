'use strict';
(() => {
  const E=window.Gomoku, B=window.JadeBoard;
  const $=id=>document.getElementById(id);
  const key='gomoku.records.v1';
  let data=E.blank();
  try { data=E.load(localStorage.getItem(key)); } catch { $('storage').hidden=false; }
  globalThis.window?.ArcadeSolo?.track?.('board',()=>game);
  let game=null, phase='menu', timer, audio, dismiss, cursor=null, hint=null, note='';
  let reviewFrom, step=0;
  const colour=c=>c===1?'黑':'白';
  const mode=g=>({solo:'人机对弈',pair:'同屏双人',run:'连胜挑战',puzzle:'解题训练'})[g.kind];
  const rule=g=>g.n+' 路 · '+(g.exact?'精确五连':'自由五子');
  const action=(text,fn,style='')=>({text,fn,style});
  const primary=(text,fn)=>action(text,fn,'primary');
  const click=(id,fn)=>$(id).addEventListener('click',fn);
  function save() {
    try { localStorage.setItem(key,JSON.stringify(data)); $('storage').hidden=true; }
    catch { $('storage').hidden=false; }
  }
  function saveGame() {
    const record=E.pack(game);
    if (game.kind==='run') {
      data.run.match=record;
      if (hint==null) delete data.run.hint;
      else data.run.hint=hint;
    }
    else if (game.kind==='puzzle') data.lesson=record;
    else data.match=record;
    save();
  }
  function unlock() {
    if (!data.sound) return;
    try {
      if (!audio) audio=new AudioContext();
      if (audio.state==='suspended') audio.resume().catch(()=>{});
    } catch { /* Audio is optional. */ }
  }
  function tone(freq,delay=0,length=.19) {
    if (!data.sound || !audio || audio.state!=='running') return;
    const at=audio.currentTime+delay;
    for (const [ratio,volume] of [[1,.115],[2.37,.035],[3.82,.01]]) {
      const osc=audio.createOscillator(), gain=audio.createGain();
      osc.frequency.setValueAtTime(freq*ratio,at);
      gain.gain.setValueAtTime(.0001,at);
      gain.gain.exponentialRampToValueAtTime(volume,at+.004);
      gain.gain.exponentialRampToValueAtTime(.0001,at+length/ratio);
      osc.connect(gain).connect(audio.destination);
      osc.start(at);osc.stop(at+length);
    }
  }
  function soundButton() {
    $('audio').textContent=data.sound?'音效开':'音效关';
    $('audio').setAttribute('aria-pressed',String(data.sound));
  }
  click('audio',()=>{data.sound=!data.sound;unlock();tone(620);soundButton();save();});
  $('shell').addEventListener('pointerdown',unlock);
  $('shade').addEventListener('pointerdown',unlock);
  function state(next) {
    clearTimeout(timer);
    phase=next;
    window.ArcadeSolo?.active(next==='play');
    $('menu').hidden=$('hall').hidden=next!=='menu';
    $('table').hidden=$('home').hidden=next==='menu';
    $('pause').hidden=next!=='play';
    $('replay').hidden=next!=='review';
    $('actions').hidden=next==='review';
  }
  function hide() {
    $('shade').hidden=true;
    $('shell').inert=false;
    dismiss=null;
  }
  function button(text,fn,style='') {
    const el=document.createElement('button');
    el.className=style;el.textContent=text;
    el.addEventListener('click',fn);
    return el;
  }
  function sheet(title,html,actions,back) {
    $('shell').inert=true;
    $('heading').textContent=title;
    $('details').innerHTML=html;
    $('buttons').replaceChildren(...actions.map(a=>button(a.text,a.fn,a.style)));
    dismiss=back;
    $('shade').hidden=false;
    $('sheet').scrollTop=0;
    if (document.activeElement?.id!=='arcade-chat' && !document.querySelector('dialog[open]'))
      $('buttons').firstElementChild?.focus({preventScroll:true});
  }
  function home() {
    state('menu');hide();game=null;
    if(window.BoardEntry)$('menu').querySelector('.welcome').dispatchEvent(new Event('boardmenu'));
    $('resume').hidden=!data.match;
    if (data.match) $('resume').textContent='继续对局　'+mode(data.match)+' · 第 '+(data.match.moves.length+1)+' 手';
    $('wins').textContent='人机胜局　'+data.wins+'　·　最高连胜　'+data.best;
    $('last').hidden=!data.last;
    $('runStat').textContent=data.run?'续战 · '+data.run.wins+' 连胜':'登山问弈';
    $('lessonStat').textContent='已解 '+data.solved.length+' / '+E.puzzles.length;
    window.scrollTo(0,0);
  }
  function start(g) {
    game=g;cursor=hint=null;note='';
    if (g.kind==='run' && data.run.hint!=null) {
      hint=data.run.hint;
      note=inspect(g,hint,E.turn(g));
    }
    saveGame();
    window.scrollTo(0,0);
    resume();
  }
  function begin(options) {
    const old=options.kind==='puzzle'?data.lesson:data.match;
    const launch=()=>start(E.create(options));
    if (old) sheet('另开一局？','<p>现有的'+mode(old)+'将被替换。其他模式的进度会保留。</p>',
      [primary('继续原局',()=>start(E.restore(old))),action('另开一局',launch),action('取消',home)],home);
    else launch();
  }
  click('normal',()=>begin({}));
  click('short',()=>begin({n:9,level:0}));
  click('resume',()=>start(E.restore(data.match)));
  function confirmHome() {
    if (!game || game.result) return home();
    const cancel=phase==='review'?()=>{hide();$('home').focus();}:phase==='pause'?pause:resume;
    if (phase==='play') state('pause');
    const info=$('storage').hidden?'本局已保存，稍后可继续。':'当前无法保存，离开可能丢失进度。';
    sheet('回棋室？','<p>将离开当前对局。'+info+'</p>',
      [primary('取消',cancel),action('确认返回',home)],cancel);
  }
  click('home',confirmHome);
  click('setup',()=>{
    const config={kind:'solo',n:15,exact:false,human:1,swap:false,level:1};
    function render() {
      sheet('自选对局','',[primary('开局',()=>begin(config)),action('返回',home)],home);
      function row(field,values,names) {
        const group=document.createElement('div');group.className='group';
        values.forEach((value,i)=>{
          const b=button(names[i],()=>{
            config[field]=value;
            if (field==='kind') config.human=1;
            render();
            $('details').querySelector('[data-field="'+field+'"] .selected')?.focus({preventScroll:true});
          },config[field]===value?'selected':'');
          b.setAttribute('aria-pressed',String(config[field]===value));
          group.dataset.field=field;group.append(b);
        });
        $('details').append(group);
      }
      row('kind',['solo','pair'],['对电脑','同屏双人']);
      row('n',[15,9],['15 路','9 路']);
      row('exact',[false,true],['自由五子','精确五连']);
      row('swap',[false,true],['固定执色','首手交换']);
      if (config.kind==='solo') {
        row('human',[1,2],config.swap?['我先落黑','我后选色']:['我执黑','我执白']);
        row('level',[0,1,2],E.levels);
      }
      const p=document.createElement('p');
      p.textContent=(config.exact?'恰好五子才赢，长连可下但不赢。':'连五或更长都赢。')+
        (config.swap?'首手后，后手可选择换到黑方。':'黑先白后，双方均无禁手。');
      $('details').append(p);
    }
    render();
  });
  function lessons() {
    const list=[];
    if (data.lesson) list.push(primary('继续 · '+E.puzzles[data.lesson.puzzle].name,()=>start(E.restore(data.lesson))));
    list.push(action('返回',home));
    sheet('解题训练','<p>你执黑，在限定的黑棋手数内击败电脑。可以试不同解法，点「落点分析」查看线索。</p><div class="grid"></div>',list,home);
    E.puzzles.forEach((q,i)=>{
      const b=button((i+1)+' '+q.name,()=>{
        if (data.lesson?.puzzle===i) start(E.restore(data.lesson));
        else begin({kind:'puzzle',puzzle:i});
      });
      const s=document.createElement('span');s.textContent=q.limit+' 手'+(data.solved.includes(i)?' · 已解':'');
      b.append(s);
      $('details').querySelector('.grid').append(b);
    });
  }
  click('training',lessons);
  function routes() {
    const r=data.run;
    if (r?.match) {start(E.restore(r.match));return;}
    const wins=r?.wins||0, ink=r?.ink??3;
    const options=E.routes(wins).map(o=>action(
      (o.route?'险峰':'缓坡')+'　'+o.layout+' · 执'+colour(o.human)+' · '+E.levels[o.level],()=>{
        if (!data.run) data.run={wins:0,ink:3,match:null};
        start(E.create(o));
      },'route'));
    options.push(action('回棋室',home));
    sheet('连胜挑战 · 第 '+(wins+1)+' 局','<p><strong>'+wins+' 连胜　·　余墨 '+ink+' / 5</strong></p>'+
      '<p>每局择一路，胜后继续登山。每次悔棋或分析消耗一滴墨，赢棋补墨。和棋重选，落败或认输结束连胜。</p>'+
      '<p>空枰从空盘开始，其他开局双方各有两子。黑先，无禁手。</p>',options,home);
    E.routes(wins).forEach((o,i)=>{
      const s=document.createElement('span');
      s.textContent=rule(o)+'　胜补 '+o.reward+' 滴墨';
      const item=$('buttons').children[i];
      item.append(s);
      item.append(B.preview(o));
    });
  }
  click('challenge',routes);
  function rules() {
    const back=phase==='menu'?hide:phase==='review'?hide:pause;
    if (phase==='play') state('pause');
    sheet('落子入门',
      '<p><strong>先连五子</strong>　黑先白后，轮流在空交点落一子。横、竖或斜向连成一线就能赢。满盘无人获胜为和棋。</p>'+
      '<p><strong>长连</strong>　自由五子连五或更长都赢。精确五连只认恰好五子，六子以上可下但不算赢。两种玩法均无禁手。</p>'+
      '<p><strong>首手交换</strong>　先手摆一颗黑子，后手决定是否接管黑棋。无论换不换，下一颗都下白子。</p>'+
      '<p><strong>找胜点</strong>　冲四只差一处成五，必须及时堵住。活三再下一步能成两头都通的活四。试着在交叉处同时造出两处威胁。</p>'+
      '<p>红点标记末手，青菱标记建议。方向键移动，回车落子，Esc 暂停，B 打开随手记。离开棋室自动保存，复盘只看不改。</p>',
      [primary('知道了',back)],back);
    window.ArcadeSolo?.guide?.('#heading');
  }
  click('help',rules);
  function pause() {
    if (!['play','pause'].includes(phase)) return;
    state('pause');
    sheet('棋局暂停','<p>'+mode(game)+' · '+rule(game)+'　已落 '+game.moves.length+' 手</p>',
      [primary('继续对弈',resume),action('查看玩法',rules),action('回棋室',confirmHome)],resume);
  }
  click('pause',pause);
  for (const type of ['arcade-pause','blur']) window.addEventListener(type,()=>{if (phase==='play') pause();});
  document.addEventListener('visibilitychange',()=>{if (document.hidden && phase==='play') pause();});
  function resume() {
    hide();state('play');
    if (document.hidden) {pause();return;}
    update();
  }
  function exchange(yes) {
    if (phase!=='play' || !E.decide(game,yes)) return;
    hide();saveGame();
    note=yes?'双方已交换，原先手下白棋。':'保留原色，由后手下白棋。';
    update();
  }
  function update() {
    clearTimeout(timer);
    if (game.result) {settle();return;}
    render();
    if (E.computer(game)) {
      timer=setTimeout(()=>{
        if (phase!=='play' || !E.computer(game)) return;
        if (E.pending(game)) exchange(E.takeBlack(game));
        else move(E.choose(game));
      },430);
    } else if (E.pending(game)) {
      sheet('后手选色','<p>黑子落在 '+E.coord(game.moves[0],game.n)+'。接管黑棋则由原先手下白子，保留白棋则由你立刻落子。</p>',
        [primary('保留白棋',()=>exchange(false)),action('接管黑棋',()=>exchange(true)),action('暂停',pause)],pause);
    }
  }
  function move(p) {
    if (!E.play(game,p)) return;
    cursor=hint=null;note='';
    tone(E.turn(game)===2?355:495);
    if (!game.result) saveGame();
    update();
  }
  function mine() {
    return phase==='play' && !E.computer(game) && !E.pending(game) && !game.result;
  }
  function place(p) {
    if (!mine() || p===null) return;
    if (game.board[p]) {
      note=E.coord(p,game.n)+' 已有棋子，请选择空交点。';
      message();return;
    }
    move(p);
  }

  function outcome(g) {
    const r=g.result;
    if (r.resign) return '已认输';
    if (r.limit) return '手数用尽';
    if (!r.winner) return '和棋';
    if (g.kind==='pair') return colour(r.winner)+'方胜';
    return r.winner===E.player(g) ? (g.kind==='puzzle'?'破题成功':'你赢了') :
      (g.kind==='puzzle'?'白棋成五':'电脑获胜');
  }
  function settle() {
    state('end');
    E.finish(data,game);save();
    const won=game.result.winner===E.player(game);
    const good=won||game.kind==='pair';
    for (const [i,hz] of (good?[440,554,660,880]:[440,330,294]).entries()) tone(hz,.12+i*.11,.5);
    render();resultSheet();
  }
  function resultSheet() {
    const g=game, r=g.result;
    let summary=r.limit?'未在限定手数内取胜。':r.resign?'本局主动认输。':
      r.winner?colour(r.winner)+'棋从 '+E.coord(r.line[0],g.n)+' 到 '+E.coord(r.line.at(-1),g.n)+
        ' 连成 '+r.line.length+' 子。':'棋盘已满，本局和棋。';
    const choices=[];
    if (g.kind==='run') {
      summary+=data.run?' 当前 '+data.run.wins+' 连胜，余墨 '+data.run.ink+' 滴。':' 本次连胜 '+g.stage+' 局，最佳 '+data.best+' 局。';
      choices.push(primary(data.run?'选择下一局':'重新挑战',routes));
    } else if (g.kind==='puzzle') {
      if (r.winner===1 && g.puzzle+1<E.puzzles.length)
        choices.push(primary('下一题',()=>start(E.create({kind:'puzzle',puzzle:g.puzzle+1}))));
      else choices.push(primary('选题',lessons));
      choices.push(action('重试本题',()=>start(E.create(g))));
    } else choices.push(primary('再来一局',()=>start(E.create(g))));
    choices.push(action('复盘',review),action('回棋室',home));
    sheet(outcome(g),'<p>'+summary+'</p><p>'+rule(g)+' · 共 '+g.moves.length+' 手</p>',choices,review);
  }
  function inspect(g,p,c) {
    const atk=E.analyze(g,p,c), def=E.analyze(g,p,3-c);
    return E.coord(p,g.n)+'　'+colour(c)+'方'+E.label(atk)+' · 对手若下可'+E.label(def);
  }
  function advice() {
    if (!mine() || hint!=null || !spend()) return;
    const g=game;
    const q=g.kind==='puzzle'?E.puzzles[g.puzzle]:null;
    hint=q && g.moves.length===g.seed.length ? q.answer : E.choose(g,2);
    note=inspect(g,hint,E.turn(g));
    if (q && g.moves.length===g.seed.length) note+='。'+q.clue;
    if (g.kind==='run') saveGame();
    cursor=null;render();
  }
  function spend() {
    if (game.kind!=='run') return true;
    if (!data.run.ink) return false;
    data.run.ink--;save();return true;
  }
  click('hint',advice);
  click('undo',()=>{
    if (phase!=='play') return;
    const prev=E.previous(game);
    if (!prev || !spend()) return;
    game=prev;hint=cursor=null;note='已退回上次选择。';
    tone(270);saveGame();update();
  });
  click('reset',()=>{
    if (phase!=='play') return;
    state('pause');
    const run=game.kind==='run';
    sheet(run?'结束本次挑战？':'重新开局？',run?
      '<p>认输将终止连胜，最高纪录会保留。</p>':'<p>当前棋谱将被替换，开局和规则保持不变。</p>',
      [primary('继续对弈',resume),action(run?'确认认输':'确认重开',()=>{
        if (run) {
          game.result={winner:3-E.player(game),resign:true,line:[]};
          settle();
        } else start(E.create(game));
      })],resume);
  });
  function review() {
    reviewFrom=phase;
    state('review');hide();step=game.moves.length;
    $('history').max=step;
    $('history').min=game.seed.length;
    $('leave').textContent=reviewFrom==='menu'?'回棋室':game.result?'返回结算':'继续对弈';
    render();
  }
  function leave() {
    if (reviewFrom==='menu') home();
    else if (game.result) {state('end');render();resultSheet();}
    else resume();
  }
  function seek(i) {
    step=Math.max(game.seed.length,Math.min(game.moves.length,i));
    render();
  }
  click('review',review);
  click('last',()=>{game=E.restore(data.last);review();});
  click('leave',leave);
  click('first',()=>seek(game.seed.length));
  click('back',()=>seek(step-1));
  click('next',()=>seek(step+1));
  click('end',()=>seek(game.moves.length));
  $('history').addEventListener('input',()=>seek(Number($('history').value)));

  function message() {
    const g=game;
    let text;
    if (phase==='review') {
      if (step===g.seed.length) text=g.seed.length?'预置局面，从黑棋开始。':'空盘开局，黑棋先行。';
      else {
        const board=g.board.slice();
        for (let i=step-1;i<g.moves.length;i++) board[g.moves[i]]=0;
        text=inspect({...g,board},g.moves[step-1],(step-1)%2+1);
        if (step===1 && g.decision!==null) text+=g.decision?'。后手换到黑方。':'。后手保留白方。';
      }
    } else if (g.result) text=outcome(g);
    else if (E.computer(g)) text=E.pending(g)?'电脑正在选择是否交换。':'电脑正在思考……';
    else if (cursor!=null && !g.board[cursor] && hint!=null && g.kind!=='run' && cursor!==hint)
      text=inspect(g,cursor,E.turn(g));
    else if (note) text=note;
    else if (g.kind==='puzzle') text='执黑，在限定手数内连五。分析可查看线索。';
    else if (g.swap && !g.moves.length) text='落下第一子，随后由后手决定是否交换。';
    else if (!g.moves.length) text='点击任意交点落子。中腹有更多方向可以延伸。';
    else text=g.exact?'恰好五子才赢，六子及以上可下但不赢。':'红点为最后一手。五子或以上连成一线即胜。';
    $('message').textContent=text;
  }
  function paint() {
    B.draw(game,phase==='review'?step:game.moves.length,mine()?cursor:null,mine()?hint:null);
  }
  function render() {
    const g=game, run=g.kind==='run', puzzle=g.kind==='puzzle', replay=phase==='review';
    const t=replay?step:g.moves.length, c=t%2+1;
    const ended=g.result && t===g.moves.length;
    $('mode').textContent=puzzle?'棋题 · '+E.puzzles[g.puzzle].name:mode(g);
    $('rule').textContent=rule(g);
    for (const side of [1,2]) {
      const el=$(side===1?'black':'white');
      el.classList.toggle('current',side===c&&!ended);
      const human=E.player(g)===side;
      el.querySelector('b').textContent=colour(side)+' · '+(g.kind==='pair'?(human?'甲方':'乙方'):
        (human?'你':puzzle?'电脑':E.levels[g.level]));
    }
    $('turn').textContent=replay?'复盘 · '+(ended?outcome(g):'第 '+t+' 手'):
      ended?outcome(g):E.pending(g)?'后手选色':E.computer(g)?'电脑思考中':'轮到'+colour(c)+'棋';
    $('count').textContent='已落 '+t+' 手'+(replay?' / '+g.moves.length:'');
    $('recent').textContent=t?'末手 '+colour(3-c)+' '+E.coord(g.moves[t-1],g.n):'尚未落子';
    $('special').textContent=run?'第 '+(g.stage+1)+' 局 · '+g.layout+(!replay&&!ended?' · 余墨 '+data.run.ink+' / 5':''):
      puzzle?'已用黑棋 '+Math.ceil((t-g.seed.length)/2)+' / '+E.puzzles[g.puzzle].limit+' 手':
      g.swap?(g.decision===null || t===0?'首手交换':g.decision?'已交换执色':'保留原色'):'';
    if (replay) {
      $('history').value=step;
      $('back').disabled=$('first').disabled=step<=g.seed.length;
      $('end').disabled=$('next').disabled=step>=g.moves.length;
    } else {
      const dry=run && !ended && !data.run.ink;
      $('undo').disabled=dry||!E.previous(g);
      $('hint').disabled=dry||!mine()||hint!=null;
      $('review').disabled=g.moves.length===g.seed.length;
      $('reset').textContent=run?'认输':puzzle?'重试本题':'重新开局';
      $('hint').textContent=hint!=null?'已标落点':run?'分析 · 1 墨':'落点分析';
      $('undo').textContent=run?'悔棋 · 1 墨':'悔棋';
    }
    $('guide').textContent=replay?'左右键逐手查看 · Esc 退出复盘':
      hint!=null && !run?'移动到空位比较攻守 · 青菱为建议点':'点击交点落子 · 方向键移动，回车确认';
    paint();message();
  }
  $('board').addEventListener('click',e=>{if (mine()) place(B.hit(e,game.n));});
  $('board').addEventListener('pointermove',e=>{
    if (!mine() || e.pointerType==='touch') return;
    const p=B.hit(e,game.n);
    if (p!==cursor) {cursor=p;paint();message();}
  });
  $('board').addEventListener('pointerleave',()=>{
    if (mine()) {cursor=null;paint();message();}
  });
  window.addEventListener('keydown',e=>{
    if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey ||
        e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable],dialog')) return;
    if (!$('shade').hidden) {
      if (e.key==='Escape' && !e.repeat && dismiss) {e.preventDefault();dismiss();}
      return;
    }
    if (e.key==='Escape' && !e.repeat) {
      if (phase==='play') pause();
      else if (phase==='review') leave();
      return;
    }
    if (phase==='review' && ['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault();seek(step+(e.key==='ArrowLeft'?-1:1));return;
    }
    if (!mine()) return;
    const n=game.n;
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();$('board').focus({preventScroll:true});
      if (cursor===null) cursor=Math.floor(n*n/2);
      else if (e.key==='ArrowLeft' && cursor%n) cursor--;
      else if (e.key==='ArrowRight' && cursor%n<n-1) cursor++;
      else if (e.key==='ArrowUp' && cursor>=n) cursor-=n;
      else if (e.key==='ArrowDown' && cursor<n*(n-1)) cursor+=n;
      paint();message();
    } else if (e.key==='Enter' && !e.repeat && !e.target.closest?.('button,a')) {
      e.preventDefault();unlock();place(cursor??Math.floor(n*n/2));
    }
  });
  window.BoardSolo={
    pending:()=>data.match?.kind==='solo',resume:()=>start(E.restore(data.match)),
    start:v=>begin({kind:'solo',n:+v.n,exact:v.exact==='1',swap:v.swap==='1',human:+v.side,level:+v.level}),
    training:lessons,challenge:routes,setSound:on=>{data.sound=on;soundButton()}
  };
  soundButton();home();
})();
