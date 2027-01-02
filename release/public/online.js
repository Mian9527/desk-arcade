'use strict';
(()=>{
  const $=id=>document.getElementById(id),slug=location.pathname.split('/')[1];
  const base='/'+slug+'/',ticketKey='online-seat:'+slug;
  const intent=new URLSearchParams(location.search).get('room');
  let socket,info,room,retry,away=false,pending=false,toast,seat,closing=false;
  const gameTitle=document.title;
  try{seat=JSON.parse(sessionStorage.getItem(ticketKey))}catch{}
  if(intent&&intent!==seat?.code)seat=null;
  const entry=window.ArcadeRoomEntry;
  entry.decorate();
  const getFace=entry.facePicker(document.querySelector('.faceBtn'));
  let prefs={},draft;
  let launch=entry.take(),invite=entry.valid(intent)?intent:'';
  if(invite)launch=null;
  if(seat)invite='';
  $('nick').value=launch?.name||entry.nickname();
  if(launch)$('entry').hidden=true;
  function remember(next){
    seat=next;
    try{
      if(next)sessionStorage.setItem(ticketKey,JSON.stringify(next));
      else sessionStorage.removeItem(ticketKey);
    }catch{}
  }
  function node(tag,text,cls){
    const el=document.createElement(tag);
    if(text!==undefined)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  }
  function button(text,fn,cls){
    const b=node('button',text,cls);
    b.type='button';b.onclick=fn;
    return b;
  }
  function notice(s){
    const box=$('notice');
    box.textContent=s;box.hidden=!s;
    clearTimeout(toast);toast=setTimeout(()=>box.hidden=true,3200);
  }
  function modal(title,text,buttons=[]){
    $('caption').textContent=title;$('message').textContent=text;
    const d=$('dialog');
    $('buttons').replaceChildren(...[['返回'],...buttons].map(([label,fn,cls],i)=>
      button(label,()=>{d.close();fn?.()},i?cls:'primary')));
    if(!d.open)d.showModal();
  }
  function send(op,fields={}){
    if(socket?.readyState!==1){notice('正在重新连接…');return false}
    window.ArcadeRoom.send(socket,{op,rev:room?.rev,...fields});return true;
  }
  function enter(op,code){
    if(pending||room||seat)return;
    const name=$('nick').value.trim();
    if(!name){notice('请先输入昵称');$('nick').focus();return}
    try{localStorage.setItem('arcade-online-name',name)}catch{}
    let opts;
    if(op==='create'){
      opts=prefs;
      const size=Number($('entry').dataset.boardSize);
      if(slug==='weiqi'&&[9,13,19].includes(size))opts={...prefs,n:size};
      if(slug==='gomoku'&&[9,15].includes(size)){
        const {exact,swap}=$('entry').dataset;
        opts={...prefs,n:size,exact:exact==='1',swap:swap==='1'};
      }
      const {wrap,mode,draw}=$('entry').dataset;
      if(slug==='klondike'&&['short','full'].includes(mode)&&['1','3'].includes(draw))
        opts={...prefs,mode,draw:Number(draw)};
      if(slug==='cribbage'&&['31','121'].includes(mode))opts={...prefs,mode};
      if(slug==='snake'&&(wrap==='0'||wrap==='1'))opts={...prefs,wrap:Number(wrap)};
      if(slug==='rainbow'&&(mode==='0'||mode==='100'))opts={...prefs,mode};
      if(slug==='douniu'){
        const rounds=Number($('entry').dataset.rounds);
        if(rounds===8||rounds===16)opts={...prefs,rounds};
      }
    }
    pending=send(op,{name,code,face:getFace(),opts});
  }
  function launchFromMenu(){
    const {code}=launch;
    launch=null;
    enter(code?'join':'create',code);
  }
  function joinBox(code){
    if(pending||seat||room)return;
    entry.join({name:$('nick').value,code,submit(name,value){
      $('nick').value=name;enter('join',value);
    }});
  }
  $('join').onclick=()=>joinBox();
  $('entry').onsubmit=e=>{e.preventDefault();enter('create')};
  $('copy').onclick=async()=>{
    const input=$('invite');
    input.value=location.origin+base+'?room='+room.code;
    let ok=false;
    try{await navigator.clipboard.writeText(input.value);ok=true}catch{
      input.hidden=false;input.select();
      try{ok=document.execCommand('copy')}catch{}
    }
    input.hidden=ok;
    notice(ok?'邀请链接已复制':'请复制选中的邀请链接');
  };
  function reset(reason){
    window.ArcadeRender?.stop?.();
    room=null;pending=false;remember(null);
    if(closing&&['spy','captain','highrise'].includes(slug)){
      away=true;clearTimeout(retry);location.replace(base);return;
    }
    closing=false;
    $('dialog').close();$('roomSettings').close();$('connection').hidden=true;
    $('gate').hidden=$('entry').hidden=false;
    $('lobby').hidden=$('match').hidden=$('menu').hidden=true;
    $('roomNumber').textContent='';$('back').classList.add('hallReturn');$('back').textContent='‹ 返回街机厅';$('invite').hidden=true;
    if(!$('sheet'))$('field').replaceChildren();
    $('rack').replaceChildren();$('moves').replaceChildren();
    document.title=gameTitle;
    history.replaceState(null,'',base+'?online=1');
    if(reason)notice(reason);
  }
  function leave(){
    if(socket?.readyState===1){closing=true;send('leave')}
    else reset();
  }
  function matchCaption(spec,m){
    if(!m.game)return '';
    const roomLabel='房间 '+m.code;
    const mode=spec?.options?.mode;
    if(spec?.kind!=='tiles'||mode?.[0]!=='地方桌规')return roomLabel;
    const selected=mode[1].find(([key])=>key===m.opts?.mode);
    return selected?roomLabel+' · '+selected[1]+' · 单局':roomLabel;
  }
  function renderRules(){
    const options=Object.entries(info?.options||{}).filter(([k])=>room&&relevant(k))
      .map(([k,[label,choices]])=>label+'：'+choices.find(([v])=>v===room.opts[k])?.[1]);
    const rules=$('onlineRules');
    if(rules){
      const timed=info?.realtime||info?.cooperative||info?.kind==='race'||info?.kind==='turnGuess';
      const leaving=timed
        ?'联机中打开菜单不会暂停游戏。断线超过 30 秒或主动离开，本局结束。'
        :(info?.kind==='planes'?'':'每步不限时，')+'开启托管后由电脑代走。中途离席或超时未回座由电脑接手。';
      const reconnect=(info?.min?'':'两名真人即可开局。')+'原标签页刷新可在 30 秒内回座。'+leaving;
      rules.replaceChildren();
      if(!info){rules.append(node('li','正在连接…'));return}
      for(const [title,text] of [['玩法规则',info?.help],['联机与回座',reconnect]]){
        if(!text)continue;
        const item=node('li');
        item.append(node('strong',title),text);
        rules.append(item);
      }
    }
    $('guideOptions')?.remove();
    if(options.length){
      const settings=node('p',options.join(' · '));
      settings.id='guideOptions';
      $('guideClose').before(settings);
    }
  }
  $('guideClose').onclick=()=>$('guide').close();
  function help(){
    if(['captain','spy','pawpark','highrise','rail'].includes(slug))return window.ArcadeRender.guide();
    renderRules();
    $('guide').showModal();
    window.ArcadeSolo.guide('#guideTitle','#guideClose');
  }
  function menu(){
    if(!room)return;
    const playing=room.game?.phase==='play';
    const choices=[['查看玩法',help]];
    if(playing&&info.kind!=='turnGuess'&&room.count===2&&!info.cooperative)choices.push(['认输并结束本局',()=>modal('确认认输？','本局将对所有玩家结束。',[['确认认输',()=>send('resign'),'danger']])]);
    if(playing&&room.host&&room.users.length>1){
      choices.push(['移出玩家',()=>{
        const targets=room.users.filter(u=>u.seat!==room.me);
        modal('移出玩家','',targets.map(u=>[u.name+(u.online?'':' · 离线'),()=>confirmKick(u)]));
      }]);
    }
    choices.push(['离开房间',leave,'danger']);
    modal('房间 '+room.code,playing?
      (info.kind==='captain'?'离开后对局继续，存活的舰由电脑接手。':room.game.turn===-1||info.kind==='turnGuess'?'离开后本局结束。':'离开后由电脑接手，不能再次入座。'):'离开后将释放你的座位。',choices);
  }
  $('rules').onclick=help;$('menu').onclick=menu;
  function back(e){if(room){e.preventDefault();room.game?menu():leave()}}
  $('back').onclick=back;
  $('quit').onclick=leave;
  for(const [id,op] of [['start','start'],['again','again'],['lounge','lobby']])
    $(id).onclick=()=>send(op);
  const user=i=>room.users.find(u=>u.seat===i);
  const name=i=>user(i)?.name||room.finalNames?.[i]||'电脑 '+(i+1);
  const mine=()=>user(room.me);
  $('auto').onclick=()=>send('auto',{on:!mine().auto});
  const pointScore=[
    'pdk','qianfen','redten','fiftyone','shangyou','zhengfen','zhaojia','wakeng',
    'sandayi','gongzhu','daban','dgg','baohuang','shuangkou','doudizhu','cribbage',
    'gin','eights','domino','shisanzhang','sihuse','dazi','zipai','paohuzi',
    'tavli','feiqi','rainbow','yacht','dongma','hebei','qilu','jinma',
    'zhongyuan','hainan','guangxi','hefei','northwest','ximah','yunma','guima',
    'ganma','fuma','tianma','beima','nanjing','shangma','hangma','wuhan',
    'changma','twmah','hkmah','guangma','mcr'
  ].includes(slug);
  // The final team array repeats each result on both partners. Mid-hand
  // 五十K uses each seat's individual captures instead.
  function teamResult(g){
    const hai=slug==='shangyou'&&room.opts.mode==='hai';
    const pair=slug==='gongzhu'&&room.opts.mode==='team';
    if(!hai&&!pair&&slug!=='wsk'&&slug!=='gouji')return;
    const scores=g.scores;
    if(scores?.length!==(pair||slug==='wsk'?4:6)||scores.some((n,i)=>!Number.isFinite(n)||n!==scores[i%2]))return;
    const sides=pair?['1、3 号位','2、4 号位']:hai?['舟队','潮队']:['红队','蓝队'];
    const rows=sides.map((side,i)=>side+(slug==='wsk'?'抓':'得')+' '+scores[i]+' 分');
    return pair?rows:[rows.join(' · ')];
  }
  function seatScore(g,i){
    const value=g.scores[i],unit=g.benches?.[i]?.scoreUnit;
    if(pointScore)return value+' 分';
    if(slug==='wsk'||slug==='paoyao')return '抓 '+value+' 分';
    if(slug==='tianjiu')return value+(g.phase==='end'?' 分':' 栋');
    if(slug==='douniu')return '累计 '+value+' 分';
    if(slug==='oware')return value+' 粒';
    if(slug==='reversi'||slug==='ur')return value+' 子';
    if(slug==='douqi')return '吃 '+value+' 只';
    if(slug==='pawpark')return value+' 只';
    if(slug==='holdem')return (g.phase==='end'?'本手 '+(value>0?'+':''):'持有 ')+value+' 筹码';
    if(slug==='whist'&&unit==='墩')return value+' 墩';
    if((slug==='chudi'||slug==='hearts')&&unit==='罚分')return '罚分 '+value;
    if(slug==='zhajinhua')return '持有 '+value;
    if(slug==='pengyou'&&unit==='分')return value+' 分';
    if(slug!=='guandan'&&(unit!=='级'||!['chao','tractor','pengyou'].includes(slug)))return value;
    const level=slug==='pengyou'?value+2:value;
    if(level>14)return slug==='chao'?'升过 A':'过 A';
    return (({11:'J',12:'Q',13:'K',14:'A'})[level]??level)+' 级';
  }
  function person(i,playing,teamScore=false){
    const u=user(i),g=room.game,bot=!u&&i<room.count&&!!(playing||room.opts.fill||room.count===info.max&&info.max>2);
    const el=node('div',undefined,'person'+(u?.seat===room.me?' mine':'')+(g?.turn===i?' current':'')+
      (!u&&!bot?' empty':u&&!u.online?' off':''));
    const badge=node('i',i+1),line=node('div');
    const color=g?.board?.kind==='flight'?AirMap.colors[g.board.g.teams[i].color]:null;
    if(color)badge.style.setProperty('--color',color);
    const departed=g?.phase==='end'&&['coop','race','turnGuess'].includes(info.kind)||
      slug==='spy'||(slug==='captain'&&g?.scores?.[i]===0);
    const former=room.finalNames?.[i];
    line.append(node('b',(u?u.name:former?former+' · 已离开':departed?'已离开':bot?'电脑补位':'等待加入')+(i===room.me?' · 我':'')));
    const award=slug==='paoyao'?g?.benches?.[i]?.starGain:null;
    let detail=g?.details?.[i];
    if(slug==='guandan'&&g?.scores?.[i]!=null&&detail?.endsWith(' · '+seatScore(g,i)))
      detail=detail.slice(0,detail.lastIndexOf(' · '));
    if((slug==='douniu'||slug==='rainbow')&&detail)detail=detail.replace(/([+-]\d+| 0)$/,'$1 分');
    const extra=[u&&!u.online?'重连中':u?.host?'房主':'',u?.auto?'托管':'',detail,
      award==null?'':'本局 +'+award+' 星'].filter(Boolean).join(' · ');
    if(extra)line.append(node('small',extra));
    el.append(badge,line);
    if(g?.scores?.[i]!=null&&!teamScore)el.append(node('span',seatScore(g,i),'score'));
    else if(u&&!playing&&u.online)el.append(node('em','已就位'));
    return el;
  }
  function relevant(k,opts=room.opts){
    return slug!=='feiqi'||['fill','size','rounds','preset'].includes(k)||opts.preset==='custom';
  }
  function renderSettings(){
    $('options').replaceChildren();
    for(const [key,[label,choices]] of Object.entries(info.options||{})){
      if(!relevant(key,draft))continue;
      const wrap=node('label',label),select=node('select');
      select.id='option-'+key;
      const available=choices.filter(([v])=>{
        if(room&&key==='mode'&&info.modeSeats)return info.modeSeats[v]>=room.users.length;
        return key!=='fill'||!room||!v||v>room.users.length;
      });
      if(!available.some(([v])=>v===draft[key]))draft[key]=available.find(([v])=>v===0)?.[0]??available[0][0];
      available.forEach(([value,text],index)=>select.add(new Option(text,index,false,draft[key]===value)));
      select.onchange=()=>{
        draft[key]=available[select.selectedIndex][0];
        if(key==='preset'){renderSettings();$('option-preset').focus()}
      };
      wrap.append(select);$('options').append(wrap);
    }
  }
  $('prefs').onclick=$('setup').onclick=()=>{
    draft={...(room?.opts||prefs)};
    renderSettings();$('roomSettings').showModal();
  };
  $('closeSettings').onclick=()=>$('roomSettings').close();
  $('settings').onsubmit=e=>{
    e.preventDefault();
    if(room&&(!room.host||room.game||!send('settings',{opts:draft})))return;
    prefs=draft;
    try{localStorage.setItem('arcade-options:'+slug,JSON.stringify(prefs))}catch{}
    $('roomSettings').close();
  };
  function confirmKick(u){
    if(!room?.host||!u||u.seat===room.me||room.game?.phase==='end')return;
    if(!room.users.some(v=>v.seat===u.seat&&v.name===u.name))return notice('座位已变化，请重新选择');
    const {code,rev}=room;
    const impact=!room.game?'':slug==='yacht'?
      (room.users.length===2?'仅剩一人，本局将提前结束。':'其余玩家将继续本局。'):
      (slug==='captain'||slug==='spy'?'移出后按离席规则处理。':
        room.game.turn===-1||info.kind==='turnGuess'?'本局将结束。':'该座位将由电脑接手。');
    modal('移出玩家','确定将「'+u.name+'」移出房间？'+impact,[
      ['确认移出',()=>send('kick',{code,rev,seat:u.seat,name:u.name}),'danger']
    ]);
  }
  function chair(i){
    const u=user(i),bot=!u&&i<room.count&&(!!info.modeSeats||room.opts.fill||room.count===info.max&&info.max>2);
    const el=node('div',undefined,u?'chair':'chair empty');
    if(u)el.append(entry.avatar(u.face));
    else{
      const icon=node('i');
      icon.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(bot?'M4 7h16v13H4zM8 12v2m8-2v2M12 7V3m-2 0h4M1 12v4m22-4v4M10 17h4':'M12 4v16M4 12h16')+'"/></svg>';
      el.append(icon);
    }
    el.append(node('b',u?.name||(bot?'电脑补位':'空位')),node('small',!u?'':!u.online?'重连中':u.host?'房主':i===room.me?'我':'已就位'));
    if(room.host&&u&&i!==room.me){
      const remove=button('移出',()=>confirmKick(u),'kickSeat');
      remove.setAttribute('aria-label','移出 '+u.name);
      el.append(remove);
    }
    return el;
  }
  // Only replace the dialog when the entire option set is covered.
  const directKeys={klondike:['mode','draw'],cribbage:['mode'],gomoku:['n','exact','swap'],weiqi:['n'],douniu:['rounds'],zhajinhua:['fill'],snake:['mode','wrap'],rainbow:['mode']}[slug];
  function directRoomChoice(){
    return directKeys && window.CabinetChoice?.viewport.matches &&
      Object.keys(info?.options||{}).length===directKeys.length && directKeys.every(k=>info.options[k]);
  }
  function syncSettings(){
    const direct=directRoomChoice();
    $('prefs').hidden=!!direct||!Object.keys(prefs).length;
    if(direct)$('roomSettings').close();
  }
  if(directKeys)window.addEventListener('DOMContentLoaded',()=>{
    function update(){
      syncSettings();
      if(room&&!room.game)lobby();
    }
    window.CabinetChoice?.viewport.addEventListener('change',update);
    update();
  });
  function lobby(){
    $('roomCode').textContent=room.code;
    const capacity=info.modeSeats?.[room.opts.mode]??info.max;
    $('chairs').replaceChildren(...Array.from({length:capacity},(_,i)=>chair(i)));
    $('chairs').style.setProperty('--cols',capacity<=4?capacity:capacity<=6?3:capacity<=8?4:5);
    const summary=Object.entries(info.options||{}).filter(([k])=>relevant(k))
      .map(([k,[label,choices]])=>node('span',choices.find(([v])=>v===room.opts[k])?.[1]||label));
    $('conditions').replaceChildren(...summary);
    $('hostActions').hidden=!room.host;
    const direct=directRoomChoice();
    $('setup').hidden=!!direct||!summary.length;
    if(direct&&room.host){
      $('conditions').replaceChildren();
      for(const key of directKeys){
        const [label,options]=info.options[key],selected=room.opts[key];
        const choices=options.filter(([v])=>key!=='fill'||!v||v===selected||v>=room.users.length);
        const anchor=node('span');
        anchor.hidden=true;
        $('conditions').append(anchor);
        window.CabinetChoice.mount(anchor,{
          label,choices:choices.map(([n,text])=>[String(n),text]),value:String(selected),
          choose:value=>{
            const choice=choices.find(([v])=>String(v)===value);
            if(choice&&room?.host&&!room.game)send('settings',{opts:{[key]:choice[0]}});
          }
        });
      }
    }
    if(!room.host)$('roomSettings').close();
    $('start').disabled=!room.ready||!room.host;
    const labels=slug==='rally'?{wait:'等待车手'}:window.ArcadeRender?.lobbyLabels||{};
    if(slug==='rally')$('setup').textContent='赛道设置';
    $('start').textContent=room.ready?(labels.start||'开始游戏'):room.users.length<(info.min??2)?(labels.wait||window.ArcadeRender?.waitingLabel||({planes:'等待对手',probe:'等待探索者',accord:'等待特工',colorcode:'等待玩家',yacht:'等待玩家'})[slug]||'等待牌友'):'等待重连';
    $('ready').hidden=room.host;$('ready').textContent=labels.guest||'等待房主开局';
  }
  function submit(op,data){
    if(!room?.game?.acting||mine().auto||pending)return;
    pending=send(op,data);
  }
  function act(index){
    const values=Object.fromEntries([...$('fields').querySelectorAll('input')].map(input=>[input.name,+input.value]));
    submit('act',{index,values});
  }
  function flight(g,can,changed){
    const {g:state,motion}=g.board;
    if(!$('board').querySelector('#pieces')||!state.rolls)AirMap.terrain(state);
    if(changed&&motion?.steps&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
      AirMap.animate(state,motion,Math.min(720,230+motion.steps.length*65));
    }else AirMap.draw(state,can&&!!state.die);
    $('board').onclick=e=>{
      const el=e.target.closest('[data-id]');
      if(!el||!can)return;
      const i=g.actions.findIndex(a=>a.to===+el.dataset.id);
      if(i>=0)act(i);
    };
    $('prompt').textContent=can?(state.die?`掷出 ${state.die} 点，选择亮起的飞机。`:'轮到你掷骰了。'):'等待对方行动…';
    g.actions.forEach((a,i)=>{
      const m=Feiqi.moves(state).find(v=>v.id===a.to);
      if(m&&$('moves').children[i])$('moves').children[i].onpointerenter=()=>AirMap.preview(state,m);
    });
  }
  function draw(prev){
    const g=room.game,ended=g.phase==='end',can=g.acting&&!mine().auto;
    const changed=!!prev?.game&&prev.rev!==room.rev;
    const turn=g.turn,tone=ended?'本局结束':turn===-1?info.cooperative?'协作中':'同场竞赛':mine().auto?'电脑托管中':can?'轮到你了':turn==null?'等待暗选':name(turn)+' 的回合';
    $('turn').textContent=tone;
    document.title=(can&&turn!==-1?'轮到你了 · ':'')+gameTitle;
    const teams=ended&&teamResult(g);
    $('players').replaceChildren(...Array.from({length:room.count},(_,i)=>person(i,true,!!teams)));
    $('auto').hidden=ended||turn===-1||info.kind==='turnGuess';
    $('auto').textContent=mine().auto?'取消托管':'托管';
    $('auto').setAttribute('aria-pressed',mine().auto);
    $('console').hidden=ended;$('result').hidden=!ended;
    if(ended){
      $('finish').textContent=g.finish;
      if(teams)for(const row of teams)$('finish').append(node('br'),node('span',row));
      $('again').hidden=$('lounge').hidden=!room.host;
      $('again').disabled=!room.ready;
      $('wait').textContent=!room.host?'等待房主再开一局或返回房间。':room.ready?'':
        room.users.some(u=>!u.online)?'有玩家掉线，请等待重连或返回房间。':'有玩家已离开，请返回房间等待新玩家。';
    }
    $('status').textContent=g.status;
    $('table').textContent=g.table||'';$('table').hidden=!g.table;
    $('prompt').textContent=can?'请选择操作。':turn>=0&&user(turn)&&!user(turn).online?'对方掉线，保留座位 30 秒。':'等待对方行动…';
    $('board').toggleAttribute('hidden',g.board?.kind!=='flight');
    $('field').hidden=$('rack').hidden=true;
    $('clear').hidden=true;
    const moves=$('moves');
    moves.replaceChildren();
    if(can&&g.board?.kind!=='grid'&&!g.hand)g.actions.forEach((a,i)=>{
      const b=button(a.label,()=>act(i),g.actions.length===1||a.kind==='primary'?'primary':'');
      b.dataset.index=i;moves.append(b);
    });
    $('hint').hidden=!can||g.hint==null||g.actions.length<=1;
    $('hint').onclick=()=>{
      const b=moves.querySelector(`[data-index="${g.hint}"]`);
      if(b){b.classList.add('best');b.focus();b.onpointerenter?.()}
    };
    $('fields').replaceChildren(...(can?g.fields||[]:[]).map(([key,title,min,max,value,step])=>{
      const label=node('label'),input=node('input'),display=node('span');
      Object.assign(input,{name:key,type:'range',min,max,value,step:step||1});
      input.oninput=()=>display.textContent=title+' · '+input.value;
      input.oninput();label.append(display,input);return label;
    }));
    if(g.board?.kind==='flight')flight(g,can,changed);
    else window.ArcadeRender?.({$,node,button,g,room,can,changed,prev,act,submit,name,notice,send,confirmKick});
    window.ArcadeShowdown?.online(room,name);

  }
  function receive(m){
    if(m.type==='pulse'||m.type==='replay'){
      if(room?.game&&room.rev===m.rev)window.ArcadeRender?.receive?.(m);
      return;
    }
    if(m.type==='live'){
      if(room?.game&&room.rev===m.rev&&room.game.phase==='play'){
        room.game=m.game;
        window.ArcadeRender?.tick?.(m.game);
      }
      return;
    }
    if(m.type==='info'){
      info=m;$('create').disabled=$('join').disabled=false;
      if(!['captain','spy','pawpark','highrise','rail'].includes(slug)&&$('guide').open)renderRules();
      let saved;
      try{saved=JSON.parse(localStorage.getItem('arcade-options:'+slug))}catch{}
      for(const [key,[,choices]] of Object.entries(m.options||{})){
        prefs[key]=choices.find(([v])=>v===saved?.[key])?.[0]??choices[0][0];
      }
      syncSettings();
      if(!seat)$('connection').hidden=true;
      if(launch&&!seat)launchFromMenu();
      else if(invite){joinBox(invite);invite=''}
      return;
    }
    if(m.type==='gone'){
      if(launch&&seat&&!room){remember(null);$('connection').hidden=true;launchFromMenu()}
      else reset(m.reason);
      return;
    }
    if(m.type==='error'){pending=false;notice(m.message);if(!room)$('entry').hidden=false;else if(!room.game)lobby();return}
    if(m.type!=='room'||closing)return;
    launch=null;
    const prev=room;
    if(!prev||m.game?.phase!==prev.game?.phase)$('dialog').close();
    if(m.ticket)remember({code:m.code,ticket:m.ticket});
    room=m;pending=false;
    $('entry').hidden=true;$('connection').hidden=true;
    // Leaving the shared table restores the header above settlement details.
    const sameMenu=m.game?.phase==='end'&&window.ArcadeTable?.network&&
      !$('back').hidden&&$('back').onclick===back&&$('menu').onclick===menu;
    $('menu').hidden=!m.game||!!sameMenu;
    if(m.game)$('roomSettings').close();
    $('back').classList.remove('hallReturn');$('back').textContent=m.game?'‹ 菜单':'‹ 离开';
    $('roomNumber').textContent=matchCaption(info,m);
    $('gate').hidden=$('lobby').hidden=!!m.game;
    $('match').hidden=!m.game;
    if(!prev&&!window.seatScreen)history.replaceState(null,'',base+'?room='+m.code);
    if(!m.game)window.ArcadeShowdown?.close();
    if(m.game)draw(prev);
    else{window.ArcadeRender?.stop?.();document.title=gameTitle;lobby()}
  }
  function connect(){
    if(away||socket&&socket.readyState<2)return;
    clearTimeout(retry);
    const ws=socket=window.ArcadeRoom.open();
    window.ArcadeChat?.attach(ws);
    ws.onopen=()=>{
      if(socket!==ws)return;
      send('info');
      if(seat)send('resume',{ticket:seat.ticket});
    };
    ws.onmessage=e=>{if(socket===ws)receive(window.ArcadeRoom.read(e))};
    ws.onclose=()=>{
      if(socket!==ws||away)return;
      window.ArcadeRender?.stop?.();
      pending=false;if(closing)reset();
      if(!room&&!launch)$('entry').hidden=false;
      $('connection').hidden=false;$('connection').textContent='连接中断，正在重连…';
      $('create').disabled=$('join').disabled=true;
      retry=setTimeout(connect,1000);
    };
  }
  window.addEventListener('pagehide',()=>{away=true;clearTimeout(retry);socket?.close()});
  window.addEventListener('pageshow',e=>{if(e.persisted){away=false;connect()}});
  window.addEventListener('keydown',e=>{
    if(e.isComposing||e.repeat||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||
       e.target.closest?.('input,textarea,select,#arcade-chat,dialog')||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'&&room?.game){e.preventDefault();menu();return}
    if(!room?.game||!room.game.acting||mine().auto)return;
    if(e.code==='KeyH'&&!$('hint').hidden)$('hint').click();
    if(slug==='feiqi'){
      const i=room.game.actions.findIndex(a=>a.to===Number(e.key)-1);
      if(i>=0)act(i);
      if(e.code==='Space'&&room.game.actions.length===1&&!e.target.closest('button')){e.preventDefault();act(0)}
    }
  });
  connect();
})();
