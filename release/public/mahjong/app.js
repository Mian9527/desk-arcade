'use strict';
(()=>{
  const R=window.Mahjong,T=window.MJTable,{tile,avatar,esc}=window.MJTiles;
  const $=s=>document.querySelector(s),D=$('#modal'),nick=$('#nick'),btn=T.button;
  const redIcon='<span class="redIcon" title="红中癞子">'+window.MJTiles.face('红中')+'</span>';
  $('.redOption .redIcon').outerHTML=redIcon;
  const icon=name=>'<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
  const read=(k,temp=false)=>{try{return (temp?sessionStorage:localStorage).getItem('mahjong-'+k)}catch{return ''}};
  const save=(k,v,temp=false)=>{try{(temp?sessionStorage:localStorage).setItem('mahjong-'+k,v)}catch{}};
  const invitation=new URLSearchParams(location.search).get('room');
  let prefs={mode:read('mode')==='flow'?'flow':'battle',red:read('red')==='1'};
  let face=ArcadePortraits.valid(Number(read('face')))?Number(read('face')):0,fast=read('fast')==='1',sound=read('sound')!=='0';
  let state=null,socket,joining,away=false,retry,sel=[],pending=false,toastTimer,audio;
  const me=()=>state.game.players[state.me];
  const directChoices=window.CabinetChoice;
  function modes(before,value,choose){
    directChoices.mount(before,{label:'游戏玩法',choices:Object.entries(R.modes),value,choose});
  }
  const auto=()=>!!state.users.find(u=>u.seat===state.me)?.auto;
  function notice(text){
    const t=$('#toast');
    clearTimeout(toastTimer);
    t.textContent=text;t.hidden=false;
    if(D.open)D.append(t);else document.body.append(t);
    toastTimer=setTimeout(()=>t.hidden=true,2300);
  }
  function tone(kind){
    if(!sound||!window.AudioContext)return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const notes={tile:[540,360],turn:[440,659],win:[440,554,659,880],choose:[475],swap:[349,440,523]};
      const tap=kind==='tile'||kind==='choose';
      const length=tap?.105:.38;
      (notes[kind]||notes.choose).forEach((hz,n)=>{
        const o=audio.createOscillator(),v=audio.createGain();
        const at=audio.currentTime+n*(tap?.028:.1);
        o.type='sine';
        o.frequency.setValueAtTime(hz,at);
        if(tap)o.frequency.exponentialRampToValueAtTime(hz*.76,at+.08);
        v.gain.setValueAtTime(.0001,at);
        v.gain.linearRampToValueAtTime(tap?.099:.138,at+(tap?.006:.015));
        v.gain.exponentialRampToValueAtTime(.0001,at+length);
        o.connect(v);v.connect(audio.destination);o.start(at);o.stop(at+length+.01);
      });
    }catch{}
  }
  function modal(title,html,kind=''){
    if(D.contains($('#toast')))document.body.append($('#toast'));
    D.className=kind;
    D.innerHTML='<header><h2>'+title+'</h2>'+btn('close',icon('close'),'close','aria-label="关闭"')+'</header>'+html;
    if(!D.open)D.showModal();
    D.scrollTop=0;
  }
  D.addEventListener('close',()=>{if(D.contains($('#toast')))document.body.append($('#toast'))});
  D.addEventListener('click',e=>{
    if(e.target!==D)return;
    const r=D.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)D.close();
  });
  function rules(){
    modal('四川麻将 · 玩法','<label class="motionRow" data-manual>牌面动效<select aria-label="牌面动效" id="motion">'+window.MJMotion.options()+'</select></label><div class="rules">'+
      '<p><b>血战到底</b>　胡牌后退场，其余人继续，直到三家胡牌或摸完牌墙。</p>'+
      '<p><b>血流成河</b>　胡后锁定手牌，能多次接炮和自摸。继续摸打时只能打刚摸的牌，可杠但不能改变听口。</p>'+
      '<p><b>换三张</b>　庄家 14 张，其他人 13 张。各选三张同花色牌，四家确认后统一随机顺时针、逆时针或对家交换，再选一门定缺。</p>'+
      '<p><b>红中癞子</b>　默认用万、筒、条共 108 张。开启后另加 4 张红中，胡牌时可代替任意非缺门的牌。不能换走或用于碰杠，打出的红中不能接。</p>'+
      '<p><b>出牌</b>　庄家先出，向右逆时针摸打。先打完缺门牌，不能碰、杠或胡缺门。点牌再点「出牌」，也可双击或选好后右键出牌。可碰、杠，不能吃。</p>'+
      '<p><b>胡牌</b>　四组顺子或刻子加一对将，或七对。胡优先于碰杠，支持一炮多响。过胡后，下一次摸牌前只能胡更高分的牌。</p>'+
      '<p><b>计分</b>　平胡 1 分，每番翻倍，四番封顶 16 分。对对胡、每根、自摸、抢杠胡、杠上花、杠上炮、海底各加一番。清一色、七对、金钩钓各加两番，龙七对三番含首根。癞子不算根。</p>'+
      '<p><b>结算</b>　点炮者付分，自摸由其他在场玩家各付一份。直杠由出牌者付 2 分，暗杠每家 2 分，补杠每家 1 分，可抢补杠。牌墙摸完，未听或花猪退杠分，花猪赔每个非花猪 16 分，其余未胡未听者按听牌者最大牌型赔分。首胡者下局坐庄，无人胡则轮庄。</p></div><button class="manualDone" data-do="close">知道了</button>','wide');
  }
  function home(){
    $('#face').innerHTML=avatar(face);
    $('#red').checked=prefs.red;
    directChoices.mount($('#solo'),{
      label:'红中癞子',choices:[[false,'关闭'],[true,'开启']],value:prefs.red,
      choose:red=>preferences({red})
    });
    for(const el of document.querySelectorAll('#modes button'))el.setAttribute('aria-pressed',String(el.dataset.mode===prefs.mode));
    modes($('#modeAnchor'),prefs.mode,mode=>preferences({mode}));
  }
  function preferences(changes){
    prefs={...prefs,...changes};
    save('mode',prefs.mode);save('red',prefs.red?'1':'0');
    home();
  }
  function chooseFace(){
    ArcadePortraits.pick(face,i=>{face=i;save('face',i);home()});
  }
  function joinDialog(code=''){
    ArcadeRoomEntry.join({name:nick.value,code,submit(name,value){nick.value=name;enter('join',value)}});
  }
  function invite(){
    const link=location.origin+'/mahjong/?room='+state.code;
    const tmp=document.createElement('input');
    tmp.value=link;tmp.style.cssText='position:fixed;left:-9999px';document.body.append(tmp);
    tmp.select();let copied=false;try{copied=document.execCommand('copy')}catch{}tmp.remove();
    if(copied)notice('邀请链接已复制');
    else modal('邀请链接','<input readonly value="'+link+'">');
  }
  function lobby(){
    const {opts,users,code,host}=state;
    const direct=directChoices.viewport.matches;
    $('#lobby').innerHTML=ArcadeLobby.render({code,host,me:state.me,users,fill:4,copy:'invite',
      fields:{mode:['玩法',opts.mode,R.modes],red:['红中癞子',+opts.red,['无癞子','红中癞子']]},
      summary:['换三张','定缺'],setup:direct?'roomRules':undefined,
      apply:({mode,red})=>send('settings',{mode,red:red==='1'})});
    if(host)modes($('#lobby .gdRules'),opts.mode,mode=>send('settings',{mode}));
  }
  function roomRules(){
    if(!state?.host||state.game)return;
    const code=state.code;
    const box=document.createElement('dialog');
    const {field,form}=window.cabinetSettings(box,'牌桌设置','mahjongRoomRules');
    const red=field('红中癞子',[[0,'关闭'],[1,'开启']],null,+state.opts.red);
    form.onsubmit=e=>{
      e.preventDefault();
      if(state?.host&&state.code===code&&!state.game&&send('settings',{red:red.value==='1'}))box.close();
    };
    box.onclose=()=>box.remove();
    document.body.append(box);box.showModal();
  }
  function closeRoomRules(){$('#mahjongRoomRules')?.closest('dialog').close()}
  directChoices.viewport.addEventListener('change',()=>{
    closeRoomRules();
    if(!state)home();else if(!state.game)lobby();
  });
  function breakdown(g){
    const log=g.log.map(ev=>{
      const who=esc(g.players[ev.seat].name),from=ev.from.map(i=>esc(g.players[i].name)).join('、');
      const labels=ev.labels?.filter(x=>x!==ev.kind).join(' · ')||'';
      return '<li><div><b>'+who+'</b> '+ev.kind+(ev.t===undefined?'':tile(ev.t))+
        (labels?'<span>'+labels+'</span>':'')+'<small>'+from+' 各付 '+ev.points+' 分</small></div><strong>+'+ev.delta[ev.seat]+'</strong></li>';
    }).reverse();
    return '<ol class="records">'+(log.join('')||'<li>暂无计分</li>')+'</ol>';
  }
  function results(){
    const {game:g,host,solo,canAgain,me:my}=state;
    globalThis.ArcadeShowdown?.solo(g,R,g.players.map((p,i)=>{
      const status=T.seatLabel(state,i);
      return status?p.name+' · '+status:p.name;
    }),{
      tiles:true,me:my,title:g.reason+' · 第 '+state.handNo+' 局',scores:g.players.map(p=>p.delta),
      hands:g.players.map((p,i)=>p.hand.map(R.face).concat(g.log.filter(e=>e.hu&&e.seat===i).map(e=>e.t))),
      label:R.name
    });
    const rows=g.players.map((p,i)=>{
      const wins=g.log.filter(e=>e.hu&&e.seat===i);
      return '<li class="'+(i===my?'mine':'')+'"><div class="line">'+avatar(p.face)+'<strong>'+esc(p.name)+'</strong><span>'+
        (p.hu?'胡 '+p.hu+' 次':g.roundEnd[i]?.state||'未胡')+'</span><b class="'+(p.delta<0?'negative':'')+'">本局 '+T.score(p.delta)+' 分</b><small>累计 '+T.score(p.total)+' 分</small></div>'+
        (T.seatLabel(state,i)?'<div class="resultControl">'+T.seatLabel(state,i)+'</div>':'')+
        '<div class="endTiles">'+T.melds(p)+p.hand.map(id=>tile(R.face(id))).join('')+(wins.length?tile(wins.at(-1).t,'final'):'')+'</div></li>';
    }).join('');
    const nav=btn('leave',solo?'返回首页':'离开房间')+(!solo&&host?btn('lobby','返回房间'):'')+
      (canAgain||!host?btn('again',host?'再来一局':'等待房主','gold',host&&canAgain?'':'disabled'):'');
    modal(g.reason+' · 第 '+state.handNo+' 局',T.winCall(g)+'<ol class="results">'+rows+'</ol><div class="resultBtns">'+nav+'</div>'+
      '<details><summary>计分明细（'+g.log.length+'）</summary>'+breakdown(g)+'</details>','wide');
  }

  function render(prev){
    const g=state?.game,playing=g&&g.phase!=='end';
    if(!g||playing)globalThis.ArcadeShowdown?.close();
    document.body.classList.toggle('playing',!!g);
    document.body.classList.toggle('inRoom',!!state&&!g);
    $('#home').hidden=!!state;$('#lobby').hidden=!state||!!g;$('#play').hidden=!g;
    $('#back').classList.toggle('hallReturn',!state);
    $('#back span').textContent=g?'离开':state?'退出房间':'‹ 返回街机厅';
    $('#summary').hidden=!g;
    $('#auto').hidden=!playing;$('#speed').hidden=!(state?.solo&&playing);$('#history').hidden=!g;
    if(g){
      $('#summary').innerHTML='<b>'+R.modes[g.mode]+'</b>'+(g.red?redIcon:'')+
        '<span>'+(state.solo?'单人':'房间 '+state.code)+' · 第 '+state.handNo+' 局</span>';
      $('#auto').setAttribute('aria-pressed',auto());
      $('#auto').textContent=auto()?'取消托管':'托管';
      $('#speed').textContent=state.fast?'快速':'加速';
      $('#speed').setAttribute('aria-pressed',state.fast);
      T.render(state,sel,auto(),prev);
    }else if(state)lobby();
    else home();
    const hint=!g||!g.actions||auto()?'':({exchange:'换三张',lack:'请定缺',react:'请回应',play:'轮到你'})[g.phase]+' · ';
    document.title=hint+'四川麻将';
  }
  function clearRoom(){
    closeRoomRules();
    window.MJMotion.stop();
    state=null;sel=[];pending=false;joining=null;
    save('ticket','',true);save('selection','',true);
    clearTimeout(retry);$('#offline').hidden=true;
    D.close();render();
    if(location.search)history.replaceState(null,'',location.pathname);
  }
  function leave(){
    if(socket?.readyState===1)send('leave');
    clearRoom();
  }
  function confirmLeave(){
    if(!state?.game||state.game.phase==='end'){leave();return}
    modal(state.solo?'结束本局？':'离开房间？','<p class="leaveNote">'+(state.solo?'离开后本局将结束，无法继续。':'离开后电脑将接手你的牌，无法回到本局。')+'</p><div class="duo">'+btn('close','继续游戏')+btn('leave','确认离开','danger')+'</div>');
  }
  function selectionKey(){
    return state?.game?[state.ticket,state.handNo,state.game.step].join('-'):'';
  }
  function remember(){
    save('selection',JSON.stringify({key:selectionKey(),sel}),true);
  }
  function receive(m){
    if(m.type==='gone'){clearRoom();notice(m.reason);return}
    if(m.type==='error'){pending=false;joining=null;notice(m.message);return}
    if(m.type!=='room')return;
    m.ticket??=state?.ticket;
    const prev=state,old=prev?.game,g=m.game;
    const boundary=!old||!g||old.step!==g.step||m.handNo!==prev.handNo;
    state=m;joining=null;pending=false;
    if(g||!m.host)closeRoomRules();
    if(!g&&m.host&&prev?.host&&!old&&directChoices.viewport.matches&&
      (m.opts.mode!==prev.opts.mode||m.opts.red!==prev.opts.red)){
      preferences({mode:m.opts.mode,red:m.opts.red});
    }
    if(m.ticket!==prev?.ticket)save('ticket',m.ticket,true);$('#offline').hidden=true;
    if(!prev||Boolean(old)!==Boolean(g)||prev.handNo!==m.handNo||!g&&D.className==='join')D.close();
    if(boundary||!g?.actions||auto())sel=[];
    if(boundary&&g?.actions?.legal?.length===1&&!g.actions.hu&&!auto())sel=g.actions.legal.slice();
    if(!prev&&g?.actions&&!auto()){
      try{
        const v=JSON.parse(read('selection',true));
        if(v?.key===selectionKey()&&v.sel.every(id=>me().hand.includes(id)))sel=v.sel;
      }catch{}
    }
    if(!prev&&location.search)history.replaceState(null,'',location.pathname);
    if(boundary&&g){
      if(g.phase==='end'||g.log.length> (old?.log.length||0)&&g.log.at(-1).hu)tone('win');
      else if(g.phase==='lack')tone('swap');
      else if(g.actions&&!auto())tone('turn');
      else if(g.phase==='play'||g.phase==='react')tone('tile');
    }
    render(prev);
    if(g?.phase==='end'&&(boundary||D.open&&D.querySelector('.results')))results();
    if(!prev&&matchMedia('(max-width:999px),(max-height:610px),(max-aspect-ratio:4/5)').matches&&$('#chatBtn').getAttribute('aria-expanded')==='true')$('#chatBtn').click();
  }
  function connect(){
    if(away||socket?.readyState===0||socket?.readyState===1)return;
    clearTimeout(retry);
    const ws=socket=ArcadeRoom.open();
    window.ArcadeChat?.attach(ws);
    ws.onopen=()=>{
      if(ws!==socket)return;
      const ticket=state?.ticket||read('ticket',true);
      if(ticket)send('resume',{ticket});
      else if(joining)send(joining.op,joining);
    };
    ws.onclose=()=>{
      if(ws!==socket||away)return;
      pending=false;
      if(state||read('ticket',true)){$('#offline').hidden=false;retry=setTimeout(connect,1100)}
      else if(joining){joining=null;notice('连接失败，请重试')}
    };
    ws.onmessage=e=>{if(ws===socket)receive(ArcadeRoom.read(e))};
  }
  function send(op,fields={}){
    if(socket?.readyState!==1){notice('正在重新连接…');connect();return false}
    ArcadeRoom.send(socket,{op,rev:state?.rev,...fields});return true;
  }
  function enter(op,code){
    if(state||joining)return;
    if(read('ticket',true)){connect();return}
    const name=nick.value.trim();
    if(!name&&op!=='solo'){notice('请先输入昵称');(D.open?$('#joinNick'):nick)?.focus();return}
    save('name',name);
    joining={op,code,name,face,autoFace:!read('face'),...prefs,fast};
    if(socket?.readyState===1)send(op,joining);
    else connect();
  }
  function move(op,fields){
    if(pending||auto()||!state?.game?.actions)return;
    pending=send(op,fields);
  }
  function select(ids){
    window.MJMotion.stop();
    $('#toast').hidden=true;
    sel=ids;
    remember();T.controls(state,sel,auto());
    tone('choose');
  }
  function piece(id){
    const g=state?.game,a=g?.actions;
    if(!a||pending||auto())return;
    if(g.phase==='exchange'){
      if(sel.includes(id))return select(sel.filter(x=>x!==id));
      if(sel.length===3)return notice('已选三张，点已选牌可取消');
      if(R.face(id)===27)return notice('红中不能参与换三张');
      if(sel.length&&R.suit(R.face(id))!==R.suit(R.face(sel[0])))return notice('请选择同一花色，点已选牌可取消');
      select(sel.concat(id));
    }else if(a.legal?.includes(id)){
      if(sel[0]===id)return move('discard',{id});
      select([id]);
    }else if(a.legal)notice(me().hu?'胡后只能打刚摸入的牌':'请先打完缺门牌');
  }
  function suggest(){
    const g=state.game,p=me();
    if(g.phase==='exchange')select(R.suggestExchange(p.hand));
    else select([R.suggestDiscard(p,g.red)]);
  }
  function confirm(){
    const g=state?.game;
    if(!g?.actions||auto()||pending)return;
    if(g.phase==='exchange'){
      if(R.exchangeOK(me().hand,sel))move('exchange',{ids:sel});
      else notice('请选择三张同花色的牌');
    }else if(g.actions.legal?.includes(sel[0]))move('discard',{id:sel[0]});
  }
  function soundView(){
    $('#audio').innerHTML=icon(sound?'on':'off');
    $('#audio').setAttribute('aria-pressed',sound);
  }
  const handlers={
    mode:b=>preferences({mode:b.dataset.mode}),avatar:chooseFace,roomRules,
    solo:()=>enter('solo'),create:()=>enter('create'),join:()=>joinDialog(),invite,
    start:()=>send('start'),again:()=>send('again'),lobby:()=>send('lobby'),leave,
    close:()=>D.close(),help:rules,
    speed:()=>{fast=!state.fast;save('fast',fast?'1':'0');send('speed',{fast})},
    auto:()=>send('auto',{on:!auto()}),audio:()=>{sound=!sound;save('sound',sound?'1':'0');soundView();tone('choose')},
    history:()=>modal('计分明细',breakdown(state.game),'wide'),result:results,
    suggest,exchange:confirm,discard:confirm,lack:b=>move('lack',{suit:+b.dataset.suit}),
    pass:()=>move('pass'),hu:()=>move('hu'),peng:()=>move('peng'),kong:b=>move('kong',b.dataset.t?{tile:+b.dataset.t}:{})
  };
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b||b.disabled)return;
    if(b.dataset.id!==undefined)piece(Number(b.dataset.id));
    else if(b.dataset.do)handlers[b.dataset.do]?.(b);
  });
  document.addEventListener('change',e=>{
    if(e.target.id==='motion')window.MJMotion.update(e.target.value);
    if(e.target.id==='red')preferences({red:e.target.checked});
  });
  $('#back').onclick=e=>{if(state){e.preventDefault();confirmLeave()}};
  $('#play').oncontextmenu=e=>{
    e.preventDefault();
    if(!D.open&&state?.game?.actions)confirm();
  };
  document.addEventListener('keydown',e=>{
    if(e.isComposing||D.open||e.repeat||e.target.closest('input,#arcade-chat'))return;
    if(e.key==='Escape'&&state?.game&&sel.length)select([]);
    if(e.key==='Enter'&&sel.length&&!e.target.closest('button,a'))confirm();
  });
  window.addEventListener('pagehide',()=>{
    away=true;clearTimeout(retry);socket?.close();socket=null;
  });
  window.addEventListener('pageshow',e=>{
    if(e.persisted){away=false;if(state||read('ticket',true))connect()}
  });
  nick.value=read('name')||'';
  render();soundView();
  if(window.seatScreen||read('ticket',true))connect();
  else if(invitation&&/^\d{4}$/.test(invitation))joinDialog(invitation);
})();
