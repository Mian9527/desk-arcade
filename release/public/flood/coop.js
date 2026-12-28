'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const label={gate:'东闸',work:'工程',bus:'巴士',boat:'冲锋舟'};
  const css=document.createElement('link');
  css.rel='stylesheet'; css.href='coop.css';
  document.head.append(css);
  // The shared view is the same town and map as solo. Only the outer room
  // owns a connection or seat. No local turn, timer or save runs in this frame.
  if(location.pathname.endsWith('/shared.html')){
    if(window.parent===window){location.replace('./');return}
    document.documentElement.classList.add('flood-inner');
    let match,allowed=[],locked=false;
    const game=()=>parent.ArcadeRender;
    const selected=()=>document.querySelector('#units [aria-pressed=true]')?.dataset.unit;
    function chooseJob(){
      if(!allowed.includes(selected()))document.querySelector('#units [data-unit='+allowed[0]+']')?.click();
    }
    function sync(data,me,connected){
      match=data;
      allowed=data.duties[me];
      locked=data.ready[me]||!connected;
      window.FloodUI.sync(data.state,{...data.plan},locked);
      for(const b of document.querySelectorAll('#units [data-unit]')){
        b.classList.toggle('team-owned',!allowed.includes(b.dataset.unit));
        b.disabled=locked||!allowed.includes(b.dataset.unit);
        const who=data.duties.findIndex(items=>items.includes(b.dataset.unit));
        b.title=allowed.includes(b.dataset.unit)?'由你调度':(who+1)+' 号队员负责';
      }
      if(!locked)chooseJob();
      $('undo').textContent='清空我的';
      $('undo').disabled=locked||!allowed.some(k=>data.plan[k]);
      $('commit').disabled=!connected;
      $('commit').textContent=!connected?'等待重连':locked?'撤销确认':'确认计划';
      $('commit').classList.toggle('has-confirmed',locked);
      if(locked)$('hint').textContent=connected?'已确认。等待队友，计划有变时需重新确认。':'队友正在重连，暂时保留所有指令。';
    }
    window.FloodOnline={
      sync,
      send(plan,confirm){
        if(!match||locked)return;
        if(confirm)return game().confirm();
        const change=Object.fromEntries(allowed.filter(k=>match.plan[k]!==plan[k]).map(k=>[k,plan[k]]));
        if(!Object.keys(change).length){
          game().refresh();
          return;
        }
        game().change(change);
      }
    };
    document.addEventListener('click',e=>{
      if(!match)return;
      const el=e.target.closest('button, a');
      if(!el&&!locked)return;
      const before=el?.id;
      if(before==='soundBtn')return;
      if(before==='commit'||before==='undo'||before==='pauseBtn'||before==='guideBtn'||locked||
          (el?.dataset.unit&&!allowed.includes(el.dataset.unit))){
        e.stopImmediatePropagation();e.preventDefault();
        if(before==='commit')game().confirm();
        if(before==='undo'&&!locked){
          const reset=window.FloodEngine.blank();
          game().change(Object.fromEntries(allowed.map(k=>[k,reset[k]])));
        }
        if(before==='pauseBtn')parent.document.getElementById('menu').click();
        if(before==='guideBtn')parent.document.getElementById('rules').click();
      }
    },true);
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'){
        e.preventDefault(); e.stopImmediatePropagation();
        parent.document.getElementById('menu').click();
      }
    },true);
    return;
  }

  document.body.classList.add('flood-room');
  const learn=document.createElement('a');
  learn.id='learnFlood';learn.href='./?solo=1&tutorial=1';
  learn.textContent='教学试玩 · 3 轮引导';
  $('entry').querySelector('a.gold').after(learn);
  $('setup').textContent='任务设置';
  $('settingsTitle').textContent='救援任务';
  if(!$('onlineRules')){
    const guide=document.createElement('ul');
    guide.id='onlineRules';
    $('guideClose').before(guide);
  }
  const crew=document.createElement('div');
  crew.id='floodCrew';crew.setAttribute('role','status');
  document.querySelector('body > header nav').before(crew);
  const field=document.createElement('section');
  field.id='floodTown';
  $('match').prepend(field);
  let live=null,frame=null;
  function disconnect(){
    frame?.remove();
    frame=null;live=null;
    document.body.classList.remove('in-town','finished-town');
    crew.replaceChildren();
    $('floodReview')?.remove();
  }
  function refresh(){
    if(!live||!frame?.contentWindow?.FloodUI)return;
    const {g,room}=live;
    frame.contentWindow.FloodOnline.sync(g.rescue,room.me,room.users.every(u=>u.online));
  }
  function roster({room,g,name,node}){
    const r=g.rescue;
    crew.replaceChildren(...r.duties.map((jobs,i)=>{
      const own=i===room.me, u=room.users.find(p=>p.seat===i);
      const person=node('div',undefined,(own?'is-me ':'')+(r.ready[i]?'confirmed':''));
      person.append(node('span',own?'我':name(i)),node('b',jobs.map(k=>label[k]).join('·')),
        node('em',!u?.online?'重连':r.ready[i]?'已确认':'规划中'));
      person.setAttribute('aria-label',(i+1)+' 号 '+person.textContent);
      return person;
    }));
  }
  function review({g,node}){
    $('floodReview')?.remove();
    const panel=node('div');panel.id='floodReview';
    const s=g.rescue.state;
    const summary=node('p','累计转移 '+s.saved+' 人 · 失联 '+s.lost+' 人 · 停电 '+s.outages+' 轮');
    panel.append(summary);
    if(s.history.length){
      const list=node('ol');
      for(const h of s.history){
        const row=node('li');
        row.append(node('strong','第 '+h.round+' 轮'),node('span','河 '+h.water+'　圩 '+h.basin+'　'+(h.power?'有电':'停电')),
          node('b','救出 '+h.saved+(h.lost?'　失联 '+h.lost:'')));
        list.append(row);
      }
      panel.append(list);
    }
    $('finish').after(panel);
  }
  function render(ctx){
    const {g,prev,notice}=ctx;
    const end=g.phase==='end';
    live=ctx;
    document.body.classList.toggle('in-town',!end);
    document.body.classList.toggle('finished-town',end);
    if(end){
      frame?.remove();frame=null;crew.replaceChildren();review(ctx);return;
    }
    $('floodReview')?.remove();
    roster(ctx);
    if(g.rescue.note&&g.rescue.version!==prev?.game?.rescue.version)notice(g.rescue.note);
    if(!frame){
      frame=document.createElement('iframe');
      frame.title='白鹭镇联合救援';
      frame.src='shared.html';
      frame.addEventListener('load',refresh);
      field.replaceChildren(frame);
    }else refresh();
  }
  function issue(body){
    if(!live?.can||live.g.phase!=='play')return;
    const {g,room,submit,notice}=live;
    if(!room.users.every(u=>u.online)){notice('队友正在重连');return}
    submit('answer',{data:{round:g.rescue.state.round,...body}});
  }
  render.change=change=>issue({change});
  render.confirm=()=>{
    const {room,g}=live,r=g.rescue;
    issue({ready:!r.ready[room.me],version:r.version});
  };
  render.lobbyLabels={start:'开始救援',guest:'等待队长开始救援',wait:'等待队友'};
  render.stop=disconnect;
  render.refresh=refresh;
  window.ArcadeRender=render;
})();
