'use strict';
(()=>{
  const $=id=>document.getElementById(id),R=Ascent,wall=mountain($('wall'));
  const store=ArcadeKit.store('ascent'),route=$('route'),result=$('result');
  const limbs=[...$('limbs').children],angles=[...$('lean').children];
  let sound=store.get('sound',true),s,selected,index,choices=[],notice='';
  function beep(f){ArcadeKit.beep(f,.13,'triangle',.07,sound)}
  function best(level){
    const steps=store.get('best'+level,null);
    return Number.isSafeInteger(steps)&&steps>0?steps:null;
  }
  function record(){
    const steps=best(route.value);
    $('record').textContent=steps?'最佳登顶 · '+steps+' 步':'尚未登顶';
  }
  R.routes.forEach(({name,holds},i)=>route.add(new Option(String(i+1).padStart(2,'0')+'　'+name+'　·　'+holds.length+' 岩点',i)));
  route.onchange=record;record();
  $('sound').textContent=sound?'音效开':'音效关';
  $('sound').onclick=()=>{
    sound=!sound;store.set('sound',sound);$('sound').textContent=sound?'音效开':'音效关';beep(630);
  };
  $('help').onclick=()=>{
    $('guide').showModal();
    ArcadeSolo.guide('#guideTitle','#guideClose');
  };
  $('guideClose').onclick=()=>$('guide').close();
  function display(old){
    const r=R.routes[s.level],p=choices[index];
    $('name').textContent=r.name;
    $('stats').textContent=s.steps+' 步　滑落 '+s.falls+'/3　顶点 '+s.pins.slice(0,2).filter(i=>r.holds[i].top).length+'/2';
    $('energy').textContent=$('bar').value=s.energy;
    limbs.forEach((el,i)=>el.setAttribute('aria-pressed',i===selected));
    angles.forEach((el,i)=>{
      el.setAttribute('aria-pressed',s.lean===i-1);
      el.disabled=!R.shift(s,i-1);
    });
    $('rest').disabled=!R.rest(s);
    $('cycle').disabled=choices.length<2;
    $('grip').disabled=!p;
    $('grip').textContent=p?.slip?'冒险滑落':p?'落点 −'+p.cost:'落点';
    $('grip').classList.toggle('danger',!!p?.slip);
    const tip=selected<0?'点选手脚，再点亮圈。':!p?'够不到空点，换肢或调整重心。':
      limbs[selected].textContent+' · '+(p.slip?(p.offset>36?'失衡，先移重心':'耐力不足，先休息'):'偏离 '+Math.round(p.offset)+' / 36　消耗 '+p.cost);
    const detail=s.level===0&&s.steps<8?'按左脚、右脚、左手、右手各上一格。':
      R.rest(s)&&s.energy<36?'现在休息可设保护点。':'双手抓金点 · 红圈会滑落';
    $('hint').textContent=tip+'\n'+(notice||detail);
    wall.draw(s,selected,choices,index,old,old&&old.falls<s.falls);
  }
  function select(l,old,message=''){
    notice=message;selected=l;index=0;
    const {holds}=R.routes[s.level],current=holds[s.pins[l]];
    choices=[];
    holds.forEach((p,id)=>{
      const plan=R.preview(s,l,id);
      if(plan)choices.push({...plan,id,priority:(plan.slip?500:0)+(p.y<=current.y?200:0)+Math.abs(id-s.pins[l]-2)*10+plan.cost});
    });
    choices.sort((a,b)=>a.priority-b.priority);
    display(old);
  }
  function openResult(){
    const pause=s.status==='climb',won=s.status==='won';
    $('title').textContent=pause?'攀登暂停':won?'成功登顶':'第三次滑落';
    $('summary').textContent=R.routes[s.level].name+' · '+s.steps+' 步 · 滑落 '+s.falls+' 次'+
      (won?' · 最佳 '+(best(s.level)??s.steps)+' 步':'');
    $('resume').hidden=!pause;
    $('next').hidden=!won||s.level===R.routes.length-1;
    result.showModal();
  }
  function apply(next){
    if(!next){notice='该点不可用，请选亮圈。';display();return}
    const old=s;s=next;
    const fall=old.falls<s.falls;
    beep(fall?105:s.status==='won'?900:330+s.energy);
    const tutorial=[2,3,0,1,2,3,0,1];
    const l=s.level===0&&s.steps<8?tutorial[s.steps]:selected;
    select(l,old,fall?'滑落！保护绳已拉回保护点。':s.anchor!==old.anchor?'休息完毕，保护点已更新。':'');
    if(s.status!=='climb'){
      if(s.status==='won')store.set('best'+s.level,Math.min(s.steps,best(s.level)??Infinity));
      ArcadeSolo.active(false);openResult();
    }
  }
  const pick=i=>select(selected===i?-1:i);
  const grip=()=>apply(R.move(s,selected,choices[index]?.id));
  function cycle(n){
    if(!choices.length)return;
    index=(index+n+choices.length)%choices.length;notice='';display();
  }
  function shift(lean){
    const next=R.shift(s,lean);
    if(next){const old=s;s=next;select(selected,old)}
    else{notice='重心已到极限，先换手脚。';display()}
  }
  limbs.forEach((b,i)=>b.onclick=()=>pick(i));
  angles.forEach((b,i)=>b.onclick=()=>shift(i-1));
  $('cycle').onclick=()=>cycle(1);
  $('grip').onclick=grip;
  $('rest').onclick=()=>apply(R.rest(s));
  $('wall').onclick=e=>{
    const id=wall.hit(e,s),l=s.pins.indexOf(id);
    if(l>=0)pick(l);
    else if(id<0)select(-1);
    else apply(R.move(s,selected,id));
  };
  function start(){
    result.close();
    s=R.start(Number(route.value));
    $('home').hidden=document.querySelector('.hallReturn').hidden=true;
    $('play').hidden=$('back').hidden=false;
    select(2);ArcadeSolo.active(true);beep(490);$('wall').scrollIntoView({block:'nearest'});
  }
  function home(){
    result.close();s=null;ArcadeSolo.active(false);
    $('play').hidden=$('back').hidden=true;
    $('home').hidden=document.querySelector('.hallReturn').hidden=false;
    record();$('start').focus();
  }
  $('start').onclick=$('retry').onclick=start;
  $('next').onclick=()=>{route.selectedIndex++;start()};
  $('pause').onclick=openResult;
  $('resume').onclick=()=>result.close();
  result.oncancel=e=>{if(s?.status!=='climb')e.preventDefault()};
  $('back').onclick=$('menu').onclick=home;
  document.addEventListener('keydown',e=>{
    if(!s||s.status!=='climb'||document.querySelector('dialog[open]')||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||
      e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable]'))return;
    const key=e.key.toLowerCase();
    const handlers={arrowleft:()=>shift(s.lean-1),arrowright:()=>shift(s.lean+1),
      arrowup:()=>cycle(-1),arrowdown:()=>cycle(1),' ':grip,p:openResult,escape:()=>select(-1),
      r:()=>{if(R.rest(s))apply(R.rest(s));else{notice='先居中，双脚在普通点站稳。';display()}}};
    if(/^[1-4]$/.test(key))select(Number(key)-1);
    else if(Object.hasOwn(handlers,key)){e.preventDefault();if(!e.repeat)handlers[key]()}
  });
  new ResizeObserver(()=>{if(s)display()}).observe($('wall'));
  ArcadeSolo.track('sport',()=>s&&({
    status:s.status,level:s.level+1,step:s.steps,strokes:s.falls,last:s.pins,
    distance:Math.round(R.pose(s).y),remaining:s.energy
  }));
})();
