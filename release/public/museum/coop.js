'use strict';
(()=>{
  if(location.pathname.endsWith('/shared.html')){
    if(parent===window){location.replace('./');return}
    document.documentElement.classList.add('investigator');
    return;
  }
  const $=id=>document.getElementById(id);
  const css=document.createElement('link');
  css.rel='stylesheet';css.href='coop.css';document.head.append(css);
  document.body.classList.add('museum-room');
  $('setup').textContent='选择案卷';
  $('settingsTitle').textContent='案卷与难度';
  const extra=document.createElement('ul');
  extra.id='onlineRules';
  $('guideClose').before(extra);
  const roster=document.createElement('div');
  roster.id='investigators';roster.setAttribute('aria-live','polite');
  document.querySelector('body > header nav').before(roster);
  const desk=document.createElement('section');
  desk.id='caseDesk';
  $('match').prepend(desk);
  let frame,live;
  function stop(){
    frame?.remove();frame=null;live=null;
    roster.replaceChildren();
    document.body.classList.remove('case-active','case-closed','case-interrupted');
  }
  function sync(){
    if(!live||!frame?.contentWindow?.MuseumDesk)return;
    const {room,g}=live;
    frame.contentWindow.MuseumDesk.sync(g.inquiry,room.me,room.users.every(u=>u.online));
  }
  function render(ctx){
    const {g,room,node}=ctx;
    if(g.phase==='end'&&!g.inquiry.view.result){
      stop();document.body.classList.add('case-interrupted');
      $('wait').textContent='本案未揭晓。'+(room.host?'请返回房间重新召集队员。':'请等待房主返回房间。');
      return;
    }
    if(live?.g.inquiry.match!==g.inquiry.match)stop();
    live=ctx;
    document.body.classList.add('case-active');
    document.body.classList.toggle('case-closed',g.phase==='end');
    roster.replaceChildren(...room.users.map(u=>{
      const item=node('span',(u.seat+1)+' · '+u.name+(u.online?(g.inquiry.voted[u.seat]?' ✓':''):' · 重连中'));
      if(u.seat===room.me)item.classList.add('self');
      item.title=item.textContent;
      return item;
    }));
    if(!frame){
      frame=document.createElement('iframe');
      frame.title='闭馆疑云 · 协作调查';
      frame.src='shared.html';frame.addEventListener('load',sync);
      desk.replaceChildren(frame);
    }else sync();
  }
  render.stop=stop;
  render.investigate=data=>{
    if(!live?.can||live.g.phase!=='play')return;
    if(!live.room.users.every(u=>u.online)){live.notice('等待队友重连');return}
    live.submit('answer',{data});
  };
  render.lobbyLabels={start:'开始调查',wait:'等待队友',guest:'等待房主开始调查'};
  window.ArcadeRender=render;
})();
