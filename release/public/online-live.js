'use strict';
(()=>{
  const canvas=document.getElementById('sheet');
  const labels={
    snake:['加速'],dungeon:['职业技能','冲刺'],
    tennis:['平击','短球','挑高'],volley:['传球','进攻','换人'],
    lantern:['舞狮','腾跃','击鼓','抛球'],boxing:['刺拳','摆拳','闪避','防守'],
    hoops:['投篮','传球','挡拆','加速'],rally:['漂移','喷射'],baseball:['直球','滑球','变速','坏球']
  };
  const codes=['KeyJ','KeyK','KeyL','KeyI'];
  const keys={KeyA:1,ArrowLeft:1,KeyD:2,ArrowRight:2,KeyW:4,ArrowUp:4,KeyS:8,ArrowDown:8,Space:16};
  codes.forEach((code,i)=>keys[code]=16<<i);
  const held=new Map();
  let session,painter,last=-1;
  function change(id,bits){
    if(bits)held.set(id,bits);else held.delete(id);
    const mask=[...held.values()].reduce((a,b)=>a|b,0);
    if(!session||mask===last)return;
    last=mask;session.send('control',{keys:mask});
    for(const el of session.$('moves').querySelectorAll('[data-key]'))
      el.classList.toggle('down',!!(mask&+el.dataset.key));
  }
  function clear(){held.clear();change('',0)}
  window.addEventListener('keydown',e=>{
    if(!session||!keys[e.code]||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.defaultPrevented||
       e.target.closest?.('input,textarea,select,dialog,#arcade-chat')||document.querySelector('dialog[open]'))return;
    e.preventDefault();if(!e.repeat)change(e.code,keys[e.code]);
  });
  window.addEventListener('keyup',e=>change(e.code,0));
  window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
  document.addEventListener('focusin',e=>{if(e.target.closest?.('dialog,#arcade-chat'))clear()});
  function paint(g,me){
    const {s,kind,elapsed}=g.board;
    switch(kind){
      case 'snake':case 'dungeon':ArenaPaint(canvas,s,me,kind);break;
      case 'tennis':{
        painter??=stadium(canvas,Tennis);
        const inputs=[{},{}];
        if(session)inputs[me]={aim:Number(!!(last&2))-Number(!!(last&1)),hit:last&16?'drive':last&32?'drop':last&64?'lob':null};
        painter.draw(s,elapsed/60,s.events,inputs);break;
      }
      case 'volley':
        painter??=VolleyCourt.create(canvas);painter.draw(s,1/30);break;
      case 'lantern':
        painter??=lanternPainter(canvas);painter.effects(s);painter.draw(s,[{},{}]);break;
      case 'boxing':BoxingRing.render(canvas,s,[]);break;
      case 'hoops':
        painter??=createCourt(canvas);painter({...s,control:me?s.away:s.control});break;
      case 'rally':
        painter??=new Painter.View(canvas);painter.draw({...s,me});break;
      case 'baseball':{
        painter??=BaseballField(canvas);
        const batting=s.side===me,running=s.stage==='run';
        painter({...s,side:Number(batting)},g.aim??4,s.power,s.flight||null,null,elapsed*1000/60);
        if(session){
          const texts=batting?(running?['进垒','留垒']:['稳打','强挥']):labels.baseball;
          session.$('prompt').textContent=batting?(running?'进垒成功率 '+s.risk.chance+'%':'靠近亮区时挥棒，坏球可放过。'):
            running?'等待对方跑垒。':'方向键选落点 · '+Baseball.names[g.aim];
          [...session.$('moves').querySelectorAll('.live-actions button')].forEach((b,i)=>{
            b.hidden=!texts[i];if(texts[i])b.textContent=texts[i]+' '+codes[i].slice(-1);
          });
        }
        break;
      }
    }
  }
  function tick(g){
    if(!session)return;
    const {$,room}=session;
    $('status').textContent=g.status;
    if(g.board.kind==='dungeon'){
      const skill=$('moves').querySelector('[data-key="16"]');
      const p=g.board.s.team[room.me];
      const title=(g.board.s.ticks<0?'换职业':['震地','连射','雷击','治疗'][p.role])+' J';
      if(skill&&skill.textContent!==title)skill.textContent=title;
    }
    [...$('players').children].forEach((el,i)=>{
      const points=el.querySelector('.score'),info=el.querySelector('small');
      if(points)points.textContent=g.scores[i];
      if(info)info.textContent=(room.users[i].host?'房主 · ':'')+g.details[i];
    });
    paint(g,room.me);
  }
  function stop(){
    session=null;held.clear();last=-1;
  }
  function render(context){
    const {$,room,button,node,g}=context;
    const {kind}=g.board;
    stop();$('field').hidden=false;$('field').className='sport live '+kind;
    if(g.phase==='end'){paint(g,room.me);return}
    const paused=room.users.some(u=>!u.online);
    $('turn').textContent=paused?'等待重连':'实时联机';
    document.title=kind==='lantern'?'灯市巡游 · 合作':$('back').nextElementSibling.firstChild.textContent+' · 实时联机';
    if(paused){$('prompt').textContent='已暂停，为掉线玩家保留座位 30 秒。';return}
    session=context;
    const pad=node('div',undefined,'directions'),actions=node('div',undefined,'live-actions');
    $('moves').replaceChildren(pad,actions);
    function control(label,bit){
      const b=button(label,()=>{});b.dataset.key=bit;
      b.onpointerdown=e=>{
        e.preventDefault();b.setPointerCapture(e.pointerId);change(e.pointerId,bit);
      };
      b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>change(e.pointerId,0);
      b.oncontextmenu=e=>e.preventDefault();
      return b;
    }
    for(const [i,label] of ['←','→','↑','↓'].entries())pad.append(control(label,1<<i));
    labels[kind].forEach((text,i)=>actions.append(control(text+' '+codes[i].slice(-1),16<<i)));
    $('prompt').textContent=kind==='rally'?'自动给油 · 左右转向 · ↓ 刹车':'WASD 或方向键移动，按键或触摸操作。';
    if(kind==='snake')$('prompt').textContent='方向键转向 · 按住 J 加速 · 白圈是你';
    if(kind==='dungeon')$('prompt').textContent='自动攻击 · J 切换职业或释放技能 · K 冲刺 · 靠近倒地队友救援';
    if(kind==='rally'||kind==='boxing')pad.children[2].hidden=true;
    if(kind==='boxing')pad.children[3].hidden=true;
    last=0;tick(g);
  }
  window.ArcadeRender=Object.assign(render,{tick,stop});
  if(window.location?.pathname.startsWith('/hoops/')){
    window.ArcadeRender.lobbyLabels={wait:'等待对手'};
    document.getElementById('setup').textContent='比赛设置';
  }
})();
