'use strict';
// One source for the quick reference, on-field highlights and rules panel.
const gear={
 shield:{name:'护盾',color:'#37e7ff',brief:'抵挡越界',duration:'抵挡 1 次',
   detail:'飞出边界时自动弹回。挡不住脚下塌陷，重复拾取不叠加。'},
 heavy:{name:'重甲',color:'#ffc452',brief:'增强撞击',duration:'至下轮结束',
   detail:'机甲质量变为 1.85 倍，撞得更猛，也更难被撞飞。再次拾取可刷新时长。'},
 pulse:{name:'脉冲',color:'#ff50b5',brief:'震开对手',duration:'立即触发',
   detail:'向四周释放冲击波，推开约两格内的对手。离你越近，推力越大。'},
 post:{name:'弹柱',color:'#b798ff',brief:'撞柱反弹',duration:'场地机关',
   detail:'撞上紫色弹柱会加速反弹。可借它变向，弹柱不能拾取，也不加分。'}
};
const hint=Object.fromEntries(Object.entries(gear).map(([k,v])=>[k,v.name]));
const tint=Object.fromEntries(Object.entries(gear).map(([k,v])=>[k,v.color]));
iconPaths.post='<ellipse cx="12" cy="7" rx="9" ry="4.5"/><path d="M3 7v10a9 4.5 0 0 0 18 0V7M3 12a9 4.5 0 0 0 18 0"/><ellipse cx="12" cy="7" rx="3" ry="1.5" fill="currentColor"/>';
iconPaths.heavy='<path d="M5 8h14l3 13H2zM9 14h6m-3-3v6"/><circle cx="12" cy="5" r="3"/>';
const gearIcon=key=>'<i class="gear-icon">'+icon(key)+'</i>';
function gearBar(){
 const chips=Object.entries(gear).map(([key,v])=>button('inspect',gearIcon(key)+
   '<span><b>'+v.name+'</b><small>'+v.brief+'</small></span>','tool-chip',
   'aria-label="'+v.name+'说明" data-gear="'+key+'" style="--c:'+v.color+'" aria-expanded="false" aria-controls="gear-info"')).join('');
 return '<div class="tips" role="group" aria-label="道具说明">'+chips+'</div>'+
  '<aside id="gear-info" role="region" aria-label="道具详情" hidden></aside>';
}
function gearGuide(){
 return '<div class="gear-guide"><h3>道具与机关</h3><div>撞到道具自动生效，每件 +20 分</div>'+
  Object.entries(gear).map(([key,v])=>'<div class="guide-row" style="--c:'+v.color+'">'+gearIcon(key)+
  '<div><b>'+v.name+'</b><em>'+v.duration+'</em><div>'+v.detail+'</div></div></div>').join('')+'</div>';
}
let inspected='',pinned='';
function inspectGear(key='',pin=false){
 const box=$('#gear-info');
 if(pin)pinned=key;
 if(!box||inspected===key)return;
 inspected=key;
 for(const chip of document.querySelectorAll('.tool-chip'))chip.setAttribute('aria-expanded',String(chip.dataset.gear===key));
 box.hidden=!key;
 if(!key)return;
 const v=gear[key],g=getGame(),me=g?.players[g.you];
 const badge=key==='post'?'':me?.[key]&&g.phase==='aim'?(key==='shield'?'已装备':'本轮生效'):'拾取 +20';
 box.style.setProperty('--c',v.color);
 box.innerHTML='<div>'+gearIcon(key)+'<strong>'+v.name+'</strong><em>'+v.duration+'</em><small>'+badge+'</small>'+
   ib('dismiss','收起说明','close','dismiss')+'</div><p>'+v.detail+'</p>';
}
function dismissGear(){
 if(inspected||pinned)inspectGear('',true);
 inspected='';pinned='';
}
function bindGear(){
 const group=$('.tips');
 for(const b of group.children){
   const key=b.dataset.gear;
   b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!drag&&!pinned)inspectGear(key);});
   b.addEventListener('focus',()=>{if(b.matches(':focus-visible')&&!pinned)inspectGear(key);});
   b.addEventListener('blur',()=>{if(!pinned&&inspected===key)inspectGear();});
   b.addEventListener('click',e=>{
     if(pinned===key)dismissGear();else inspectGear(key,true);
     if(e.detail)b.blur();
   });
 }
 group.addEventListener('pointerleave',()=>{if(!pinned)inspectGear();});
 $('#gear-info').addEventListener('click',dismissGear);
 canvas.addEventListener('pointermove',e=>{
   if(e.pointerType!=='mouse'||drag||pinned||e.buttons)return;
   const g=getGame();if(!g||g.phase!=='aim')return;
   const p=fit(e);
   const near=(o,r)=>Math.hypot(p.x-X(o.x),p.y-Y(o.y)+15*k)<=r*k;
   const found=g.map.items.find(o=>near(o,26));
   inspectGear(found?.kind||(g.map.posts.some(o=>near(o,23))?'post':''));
 });
 canvas.addEventListener('pointerleave',()=>{if(!pinned)inspectGear();});
}
document.addEventListener('pointerdown',e=>{
 if(inspected&&!e.target.closest('.tips,#gear-info'))dismissGear();
},true);
function markGear(c,o,key,t,still){
 if(inspected!==key)return;
 const x=X(o.x),y=Y(o.y),col=tint[key];
 c.save();
 if(key==='pulse'){
   ellipse(c,x,y,250*k,250*ky);fill(c,col+'12');
   c.setLineDash([8*k,7*k]);stroke(c,col+'af',1.6*k);c.setLineDash([]);
 }
 const h=still?38:38+Math.sin(t*.008)*2.4;
 ellipse(c,x,y-13*k,h*k,h*ky);
 c.setLineDash([16*k,6*k]);c.lineDashOffset=still?0:-t*.025;
 stroke(c,col,2.4*k);
 c.restore();
}
