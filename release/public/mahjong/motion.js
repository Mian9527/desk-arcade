'use strict';
window.MJMotion=(()=>{
  const $=s=>document.querySelector(s);
  const sides=['south','east','north','west'],angles=[0,-90,180,90];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const effects=new Set(),moves=new Set();
  let pref='system';
  try{pref=localStorage.getItem('mahjong-motion')||'system'}catch{}
  const automatic=()=>reduced.matches?'fade':'slide';
  const style=()=>['slide','fade','off'].includes(pref)?pref:automatic();
  const enabled=()=>style()!=='off'&&!document.hidden&&typeof Element.prototype.animate==='function';
  function update(value){
    stop();
    if(value){
      pref=value;
      try{localStorage.setItem('mahjong-motion',pref)}catch{}
    }
    document.documentElement.dataset.motion=style();
  }
  function options(){
    const options={system:'跟随系统（'+(reduced.matches?'淡入':'滑动')+'）',slide:'柔和滑动',fade:'轻柔淡入',off:'关闭'};
    return Object.entries(options).map(([value,caption])=>'<option value="'+value+'"'+(value===pref?' selected':'')+'>'+caption+'</option>').join('');
  }
  const point=el=>{
    if(!el)return null;
    const b=el.getBoundingClientRect();
    if(!b.width||!b.height)return null;
    return {x:b.left+b.width/2,y:b.top+b.height/2,w:Math.min(b.width,b.height)};
  };
  const hand=()=>new Map([...document.querySelectorAll('#hand .piece')].map(b=>[+b.dataset.id,point(b)]));
  const rack=rel=>{
    const backs=document.querySelectorAll('.tiles.'+sides[rel]+' .rack>.back');
    return backs[backs.length-1];
  };
  function stop(){
    for(const end of effects)end();
    for(const anim of moves)anim.cancel();
    moves.clear();
  }
  function tween(el,frames,options){
    const anim=el.animate(frames,options);
    moves.add(anim);
    anim.onfinish=anim.oncancel=()=>moves.delete(anim);
    return anim;
  }
  function capture(prev,next){
    const a=prev?.game,b=next?.game;
    if(!a||!b||prev.ticket!==next.ticket||prev.handNo!==next.handNo||b.phase==='end'){
      stop();return null;
    }
    if(a.step===b.step)return null;
    stop();
    if(!enabled())return null;
    const delta=i=>(i-next.me+4)%4;
    const last=b.last,source=last&&delta(last.seat);
    const put=last?.kind==='discard'&&a.last?.id!==last.id;
    const draw=b.left<a.left;
    const claim=['peng','open'].includes(last?.kind)&&a.offer;
    const cards=hand();
    const origin=put?(source?point(rack(source))||point($('.seat.'+sides[source]+' .portrait')):cards.get(last.id)):
      claim?point($('.river.'+sides[delta(a.offer.from)]+' .latest')):null;
    return {cards,source,origin,put,draw,claim,receiver:delta(b.turn),phase:a.phase};
  }
  function fit(el,x,y,width,angle,tilt=0){
    return 'translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%) rotate('+angle+'deg) '+
      'perspective(500px) rotateY('+tilt+'deg) scale('+width/parseFloat(el.style.width)+')';
  }
  // One moving tile bridges two real positions. The landed tile remains in the
  // layout so that early input, zooming or a faster server update never blocks play.
  function glide(from,target,angle,kind,fast,delay=0,showBack=false){
    const to=point(target);
    if(!from||!to)return;
    const drawing=kind==='draw',put=kind==='discard';
    const fade=style()==='fade',center=put&&point($('#compass'));
    if(fade&&!center){
      tween(target,[{opacity:.18},{opacity:1}],{id:'mj-'+kind+'-fade',duration:fast?105:225,easing:'ease-out'});
      return;
    }
    const duration=put?(fast?180:710):Math.round((drawing?345:355)*(fast?.35:1));
    const w=Math.max(from.w,to.w,Math.min(54,innerWidth*.049,innerHeight*.058));
    const ghost=document.createElement('div');
    ghost.className='mj-flight '+kind;
    ghost.setAttribute('aria-hidden','true');
    ghost.style.width=w+'px';
    ghost.style.setProperty('--tw',w+'px');
    const face=target.cloneNode(true);
    face.classList.remove('latest','landing');
    ghost.append(face);
    if(showBack&&!fade)ghost.insertAdjacentHTML('beforeend',window.MJTiles.back);
    document.body.append(ghost);
    if(!fade)target.classList.add('landing');
    const bend=Math.min(w*.46,Math.hypot(to.x-from.x,to.y-from.y)*.14);
    const sign=to.x<from.x?-1:1;
    // Hold the face upright in the middle before it joins its owner's river.
    const focus=center&&fit(ghost,center.x,center.y,center.w*.56,0);
    if(fade)ghost.style.transform=focus;
    const data=fade?[
      {opacity:0},{offset:.16,opacity:1},{offset:.73,opacity:1},{opacity:0}
    ]:center?[
      {offset:0,transform:fit(ghost,from.x,from.y,from.w,angle,showBack?180:0),easing:'cubic-bezier(.2,.62,.27,1)'},
      {offset:.31,transform:focus},
      {offset:.70,transform:focus,easing:'cubic-bezier(.42,.02,.32,1)'},
      {offset:1,transform:fit(ghost,to.x,to.y,to.w,angle)}
    ]:Array.from({length:13},(_,index)=>{
      const u=index/12,arch=Math.sin(u*Math.PI);
      const x=from.x+(to.x-from.x)*u;
      const y=from.y+(to.y-from.y)*u-arch*bend;
      const size=from.w+(to.w-from.w)*u+arch*(w-(from.w+to.w)*.5);
      const flip=showBack?180*(1-Math.min(1,u*1.45))**2:0;
      return {offset:u,transform:fit(ghost,x,y,size,angle+sign*1.8*arch,flip)};
    });
    const flight=ghost.animate(data,{id:'mj-'+kind+(fade?'-fade':''),duration,delay,fill:'backwards',easing:center?'linear':'cubic-bezier(.34,.05,.24,1)'});
    if(drawing){
      ghost.animate([{opacity:0},{opacity:1}],{duration:duration*.21,delay,fill:'backwards'});
    }
    const end=()=>{
      effects.delete(end);
      flight.onfinish=flight.oncancel=null;
      flight.cancel();
      ghost.remove();
      target.classList.remove('landing');
    };
    effects.add(end);
    flight.onfinish=flight.oncancel=end;
  }
  function shift(cards,fast){
    const placed=[...document.querySelectorAll('#hand .piece')].map(el=>[el,point(el)]);
    for(const [el,to] of placed){
      const from=cards.get(+el.dataset.id);
      if(!from||!to||Math.abs(from.x-to.x)<1)continue;
      const lift=Math.min(to.w*.25,Math.abs(from.x-to.x)*.045);
      tween(el,[
        {translate:(from.x-to.x)+'px 0'},
        {translate:(from.x-to.x)*.45+'px '+(-lift)+'px'},
        {translate:'0px 0px'}
      ],{id:'mj-sort',duration:fast?115:310,delay:fast?0:38,easing:'cubic-bezier(.31,.01,.23,1)',fill:'backwards'});
    }
  }
  function play(snap,state){
    if(!snap||!enabled())return;
    const {source,origin,put,draw,claim,receiver,phase}=snap;
    const g=state.game,fast=state.fast;
    if(phase!=='exchange'&&style()==='slide')shift(snap.cards,fast);
    if(put){
      const target=$('.river.'+sides[source]+' .latest');
      glide(origin,target,angles[source],'discard',fast,0,source!==0);
    }else if(claim){
      const zone=source?'.tiles.'+sides[source]:'#hand';
      const target=$(zone+' .set:last-child .tile:last-child');
      glide(origin,target,angles[source],'claim',fast);
    }
    if(draw){
      const target=receiver?rack(receiver):$('#hand .drawn .tile');
      const to=point(target),center=point($('#compass'));
      if(!to||!center)return;
      const dx=to.x-center.x,dy=to.y-center.y;
      const start={x:center.x+dx*.47,y:center.y+dy*.47,w:Math.min(to.w,center.w*.25)};
      glide(start,target,angles[receiver],'draw',fast,put||claim?(fast?74:350):0,!receiver);
    }
  }
  // Input and viewport changes always take precedence over a decorative transition.
  document.querySelector('#play').addEventListener('pointerdown',stop,{passive:true});
  window.addEventListener('resize',stop);
  document.addEventListener('visibilitychange',stop);
  reduced.addEventListener('change',()=>update());
  update();
  return {capture,play,stop,update,options};
})();
