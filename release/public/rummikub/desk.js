'use strict';
window.starDesk=function(root,s,me,active,submit,edit,initial,previous=[],message='',freshTile=null){
 const R=window.Rummikub,hand=s.hands[me],old=s.groups.flat();
 const teaching=root.id==='lessonDesk';
 let groups=R.copy(initial??s.groups),selected=[],byNumber=false,undo=previous.slice(),drag;
 root.className='starDesk';
 root.innerHTML='<div class="felt"><div class="groups"></div><button class="make" data-target="new">＋ 新建牌组</button></div><div class="feedback" role="status"></div><div class="controls"></div><div class="wood"><div class="rack"></div></div>';
 const $=q=>root.querySelector(q),say=t=>$('.feedback').textContent=t;
 function button(parent,text,fn,disabled=false){
  const b=document.createElement('button');b.textContent=text;b.disabled=disabled;b.onclick=fn;parent.append(b);return b;
 }
 function face(id,parent,as,inRack=false){
  const t=R.tile(id),locked=old.includes(id)&&!s.opened[me];
  const b=button(parent,t.joker?'✦':t.n,()=>toggle(id),!active||locked);
  if(teaching&&root.hints?.includes(id)&&inRack)b.classList.add('hintTile');
  b.dataset.tile=id;b.classList.add('bone','c'+t.c);
  const sub=document.createElement('small');
  sub.textContent=t.joker?(as?R.COLORS[as.c]+as.n:'百搭'):['◆','●','▲','■'][t.c];b.append(sub);
  b.ariaLabel=(t.joker?'百搭 '+sub.textContent:R.COLORS[t.c]+t.n)+(locked?' 首次出牌不可移动':'');
  if(inRack&&id===freshTile){
   b.classList.add('freshTile');
   b.ariaLabel+='，新摸到的牌';
  }
  b.setAttribute('aria-pressed',String(selected.includes(id)));
  if(!b.disabled)b.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0)return;
   drag={id,x:e.clientX,y:e.clientY,b};b.setPointerCapture(e.pointerId);
  };
 }
 function toggle(id){
  selected=selected.includes(id)?selected.filter(x=>x!==id):[...selected,id];
  root.querySelectorAll('[data-tile]').forEach(b=>b.setAttribute('aria-pressed',String(selected.includes(+b.dataset.tile))));
  say(selected.length?'已选 '+selected.length+' 张 · 选新建牌组或放入目标组':'已取消选择');
 }
 function change(next,label,remember=true){
  if(!active)return;
  if(edit(next,label)===false)return false;
  if(remember)undo.push(groups);
  groups=next;selected=[];render();
  if(label==='新建牌组'){
   const board=$('.groups');
   board.scrollTop=board.scrollHeight;
  }
  return true;
 }
 function move(target,ids=selected){
  if(!active)return;
  if(!ids.length)return say('请先选择要移动的牌');
  if(target==='rack'&&ids.some(id=>old.includes(id)))return say('只能收回本回合打出的手牌');
  if(target!=='new'&&target!=='rack'&&!s.opened[me]&&groups[+target].some(id=>old.includes(id)))return say('首次出牌不能接入公共牌组');
  const next=groups.map(g=>g.filter(id=>!ids.includes(id)));
  if(target==='new')next.push([...ids]);
  else if(target!=='rack')next[+target].push(...ids);
  change(next.filter(g=>g.length),target==='new'?'新建牌组':target==='rack'?'收回选牌':'放入选牌');
 }
 const cancel=()=>{drag?.ghost?.remove();drag=null;};
 root.onpointercancel=cancel;
 root.onpointermove=e=>{
  if(!drag||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7&&!drag.ghost)return;
  if(!drag.ghost){drag.ghost=drag.b.cloneNode(true);drag.ghost.classList.add('floating');root.append(drag.ghost);}
  drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px';
 };
 root.onpointerup=e=>{
  if(!drag?.ghost)return cancel();
  const {id}=drag,target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-target]');
  cancel();if(target&&root.contains(target))move(target.dataset.target,selected.includes(id)?selected:[id]);
  else say('请拖到牌组、新建牌组或手牌架');
 };
 $('.make').onclick=()=>move('new');$('.make').hidden=!active;
 $('.wood').dataset.target='rack';
 function render(){
  const board=$('.groups'),rack=$('.rack'),bar=$('.controls');
  board.replaceChildren();rack.replaceChildren();bar.replaceChildren();
  let points=0,bad=0;
  groups.forEach((g,i)=>{
   const info=R.meld(g),box=document.createElement('div');box.className='bundle'+(info?'':' invalid');box.dataset.target=i;
   if(!info)bad++;else if(g.every(id=>hand.includes(id)))points+=info.points;
   const row=document.createElement('div');row.className='line';box.append(row);
   for(const id of info?.ordered||g)face(id,row,info?.shown.find(x=>x.id===id));
   const label=(i+1)+' · '+(info?({set:'同数',run:'顺子',bridge:'星桥'}[info.kind])+' '+info.points+'点':'待整理');
   const locked=!s.opened[me]&&g.some(id=>old.includes(id));
   button(box,label+(active&&!locked?'　放入选牌':''),()=>move(String(i)),!active||locked);
   board.append(box);
  });
  if(!groups.length){
   const guide=document.createElement('div');
   guide.className='meldGuide';
   guide.innerHTML='<strong>组牌示例</strong>';
   for(const [label,values,colors] of [['同数异色','777','013'],['同色连号','456','111'],['星桥隔一','357','000']]){
    const sample=document.createElement('div');
    for(let i=0;i<values.length;i++){
     const tile=document.createElement('i');
     tile.className='c'+colors[i];tile.textContent=values[i];
     sample.append(tile);
    }
    const caption=document.createElement('span');
    caption.textContent=label;sample.append(caption);guide.append(sample);
   }
   board.append(guide);
  }
  const placed=new Set(groups.flat()),left=hand.filter(id=>!placed.has(id));
  left.sort((a,b)=>byNumber?((R.tile(a).n||14)-(R.tile(b).n||14)||a-b):a-b);
  const fragment=document.createDocumentFragment();
  for(const id of left)face(id,fragment,null,true);
  rack.append(fragment);
  const changed=JSON.stringify(groups)!==JSON.stringify(s.groups);
  say(bad?bad+' 组待整理 · 每组至少三张':(active?(s.opened[me]?'已开门 · 可自由拆组':'首次出牌 '+points+' / 30 点')+'　手牌 '+left.length+' 张':message));
  if(!active)return;
  button(bar,byNumber?'按颜色':'按数字',()=>{byNumber=!byNumber;render()});
  button(bar,'收回选牌',()=>move('rack'));
  button(bar,'撤销一步',()=>{const prior=undo.pop();if(!change(prior,'撤销一步',false))undo.push(prior)},!undo.length);
  button(bar,'还原回合',()=>change(s.groups,'还原回合'),!changed);
  if(!teaching)button(bar,'建议摆牌',()=>{
   const a=R.plan(s);
   if(a.type==='draw')return say('暂未找到合适的组合，可尝试手动摆牌或摸牌');
   change(a.groups,'建议摆牌');
  });
  if(!teaching)button(bar,s.pool.length?'摸一张':'过牌',()=>submit({type:'draw'}),changed);
  button(bar,'完成出牌',()=>{
   try{R.checkPlay(s,groups);submit({type:'play',groups});}catch(e){say(e.message)}
  }).className='golden';
 }
 render();
};
