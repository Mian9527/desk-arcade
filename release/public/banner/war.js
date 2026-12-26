'use strict';
const map=$('#map'),board=$('#board'),field=$('#field'),squares=$('#squares'),mapWrap=$('#mapWrap');
const ctx=map.getContext('2d'),hud=$('#orders');
const position=(g,p)=>String.fromCharCode(65+p%g.w)+(Math.floor(p/g.w)+1);
const ranges=t=>t.min===t.max?t.max:t.min+'–'+t.max;
const stats=t=>'攻 '+t.atk+(t.high===t.atk?'':'–'+t.high)+'　防 '+t.def+'　移 '+t.move+'　射程 '+ranges(t);
const labels={attack:'攻击',heal:'治疗',wait:'待命',repair:'修复村庄',take:'占领',raze:'摧毁村庄',raise:'召唤骸卫'};
let viewState={},baseMap,baseId,lastDraw=0,animId;
function lastClash(g,ev){
 const scene=$('#scene');
 $('main').append(scene);
 Duel.run(g,ev,tone);
}
function commandable(){
 return state?.game?.phase==='play'&&state.game.turn===state.me&&!state.users.some(u=>u.seat===state.me&&u.auto);
}
function issue(cmd){
 if(pending||!state?.game)return;
 if(send('cmd',{cmd}))pending=true;
}
function clearSelection(){
 const {ev,start,hover}=viewState;
 viewState={ev,start,hover};
}
function selectUnit(u){
 const g=state.game;
 clearSelection();
 const canMove=commandable()&&state.me===u.side&&!u.done;
 const reach=R.paths(g,u),danger=new Set(),t=R.types[u.type];
 if(!canMove&&!R.allied(g,state.me,u.side)){
   for(const pos of reach.keys()){
     if(t.id==='siege'&&pos!==u.pos)continue;
     for(let p=0;p<g.tiles.length;p++){
       if(R.inRange(t,R.dist(g,pos,p)))danger.add(p);
     }
   }
 }
 Object.assign(viewState,{unit:u,reach:canMove||danger.size?reach:null,danger,canMove,inspect:u.pos});
 if(canMove)viewState.options=R.actions(g,u,u.pos).filter(a=>['attack','raze','heal','raise'].includes(a.kind));
 tone('tap');
 updateHud();
}
function undo(){
 const v=viewState;
 if(v.aim!=null){v.aim=null;updateHud();return true}
 if(v.to!=null){selectUnit(v.unit);return true}
 if(v.inspect!=null){clearSelection();updateHud();return true}
 return false;
}
function movePreview(p){
 const v=viewState;
 v.to=p;v.options=R.actions(state.game,v.unit,p);v.aim=null;
 updateHud();
}
function square(p){
 if(pending||!state?.game||war.hidden||!artReady)return;
 $('#turnNotice').hidden=true;
 if(!$('#scene').hidden){Duel.stop();return}
 const g=state.game,v=viewState,u=R.unitAt(g,p);
 if(v.canMove){
   const targets=v.options.filter(a=>a.target===p&&!['wait','take','repair'].includes(a.kind));
   if(targets.length){
     if(v.to==null)movePreview(v.unit.pos);
     v.aim=p;updateHud();return;
   }
   if(v.reach.has(p)){movePreview(p);return}
 }
 if(u){selectUnit(u);return}
 clearSelection();viewState.inspect=p;updateHud();
 if(g.tiles[p]==='c'&&g.owner[p]===state.me&&commandable())recruit(p);
}
squares.onclick=e=>{const b=e.target.closest('[data-cell]');if(b)square(+b.dataset.cell)};
squares.onpointerover=e=>{if(e.target.dataset.cell!=null&&e.pointerType==='mouse')viewState.hover=+e.target.dataset.cell};
squares.onpointerleave=()=>{viewState.hover=null};
squares.oncontextmenu=e=>{e.preventDefault();undo()};
squares.onkeydown=e=>{
 const moves={ArrowLeft:-1,ArrowRight:1,ArrowUp:-state.game.w,ArrowDown:state.game.w};
 if(Object.hasOwn(moves,e.key)){
   e.preventDefault();const i=+e.target.dataset.cell+moves[e.key];squares.children[i]?.focus();
 }
};
function recruit(at){
 const g=state.game,side=state.me,{castles}=R.estates(g,side);
 if(!commandable())return;
 if(!castles.length)return toast('统帅占领城堡后才能招兵');
 if(at==null)at=castles.find(p=>!R.unitAt(g,p))??castles[0];
 const troop=g.units.some(u=>u.side===side&&u.type==='marshal');
 const slots=castles.map(p=>button('fort',position(g,p)+(R.unitAt(g,p)?' 已驻军':''),at===p?'chosen':'','data-at="'+p+'"')).join('');
 const list=Object.values(R.types).filter(t=>t.cost&&(t.id!=='marshal'||!troop)).map(t=>{
   const err=R.canHire(g,side,at,t.id);
   return button('hire',portrait(t.pic)+'<span><b>'+(t.id==='marshal'?'复活统帅':t.name)+'</b><small>'+stats(t)+'</small><small>'+t.tip+'</small></span><strong>'+icon('coin')+R.price(g,side,t.id)+'</strong>',
     'unitRow','data-at="'+at+'" data-type="'+t.id+'" '+(err?'disabled title="'+err+'"':''));
 }).join('');
 const reason=R.canHire(g,side,at,'guard');
 const hint=reason&&reason!=='金币不足'?reason:'新兵当回合即可行动';
 show('城堡征兵　'+g.players[side].gold+' 金','<div class="forts">'+slots+'</div><p>'+hint+'</p><div class="recruits">'+list+'</div>','recruit');
}
function updateLineup(){
 const {game:g,users,me}=state;
 $('#lineup').innerHTML=g.players.map((player,i)=>{
   const u=users.find(v=>v.seat===i),m=R.estates(g,i);
   const ally=i!==me&&R.allied(g,me,i);
   const role=player.out?'已败':!u?(ally?'友军电脑':'电脑'):!u.online?'离线':u.auto?'托管':i===me?'我':ally?'盟友':'';
   return '<div style="--army:'+A.team[i]+';--light:'+A.light[i]+'" class="side '+(g.turn===i?'current ':'')+(player.out?'defeated':'')+'">'+
      teamFlag(i)+'<b>'+esc(player.name)+'</b><small>'+role+'</small><span>'+icon('coin')+player.gold+' <em>+'+m.income+'</em></span></div>';
 }).join('');
}
function info(g,v){
 const u=v.unit,p=v.to??v.inspect;
 if(u){
   const t=R.types[u.type];
   const def=R.defense(g,u,p),atk=R.power(g,u,p,null,true);
   return '<div class="detail">'+portrait(t.pic)+'<div><h3 style="color:'+A.light[u.side]+'">'+t.name+' <small>Lv.'+R.rank(u)+(u.poison?' · 寒毒':'')+'</small></h3>'+
    '<div class="hp"><i style="width:'+u.hp+'%"></i></div><small>生命 '+u.hp+'　攻 '+atk+'　防 '+def+'</small></div></div>'+
    '<div class="data"><span>移动 '+t.move+'</span><span>射程 '+ranges(t)+'</span><span>'+R.terrain[g.tiles[p]][0]+' '+position(g,p)+'</span></div>';
 }
 if(p!=null){
   const k=g.tiles[p],t=R.terrain[k],owner=g.owner[p],index={c:12,v:13,s:14,x:15}[k];
   const travel=Number.isFinite(t[1])?'消耗 '+t[1]+' 步　防御 +'+t[2]:k==='O'?'仅潮灵和飞兵可通行':'仅飞兵可通行';
   return '<div class="detail">'+(index!=null?portrait(index):'')+'<div><h3>'+t[0]+' · '+position(g,p)+'</h3><small>'+travel+'</small></div></div>'+
     (owner>=0?'<p>'+esc(g.players[owner].name)+' 的领地　每轮 +'+(k==='c'?60:35)+' 金币</p>':'');
 }
 const mine=g.players[state.me],{villages,castles,income}=R.estates(g,state.me);
 const troops=g.units.filter(t=>t.side===state.me),hero=troops.some(t=>t.type==='marshal');
 return '<div class="detail">'+portrait(0)+'<div><h3 style="color:'+A.light[state.me]+'">'+R.colors[state.me]+'军</h3><small>'+troops.length+' 支部队　'+castles.length+' 城 '+villages.length+' 村</small><strong>'+icon('coin')+mine.gold+'　每轮 +'+income+'</strong></div></div>'+
 (!hero&&!mine.out?'<p class="warn">统帅阵亡，空城堡复活需 '+R.price(g,state.me,'marshal')+' 金</p>':!castles.length&&!mine.out?'<p class="warn">城堡已失守，保护统帅</p>':'');
}
function actButton(a){
 const label=labels[a.kind]+(a.kind==='take'?R.terrain[state.game.tiles[a.target]][0]:'');
 return button('act',label,['take','repair','heal','raise'].includes(a.kind)?'gold':['attack','raze'].includes(a.kind)?'danger':'',
   'data-kind="'+a.kind+'" data-target="'+a.target+'"');
}
function orderView(g,v){
 const back=button('undo',icon('undo')+'撤回');
 if(!v.unit){
   if(v.inspect!=null){
     const k=g.tiles[v.inspect];
     const how={c:'只有统帅能占领城堡。',v:'统帅或卫剑士可以占领村庄。',s:'回合开始时回复 20 生命。',x:'统帅或卫剑士可以重建村庄。','~':'潮灵在水中获得额外攻防。'};
     return '<p>'+(how[k]||'')+'</p>';
   }
   if(g.players[state.me].out)return '<p>已退出战斗，正在观战。</p>';
   if(!commandable())return '<p>可点选敌军查看移动和攻击范围。</p>';
   const ready=g.units.filter(u=>u.side===state.me&&!u.done).length;
   return '<p>'+(ready?'还有 '+ready+' 支部队可行动。点部队行军，点空城堡招兵。':'部队已行动。可继续招募或结束回合。')+'</p>';
 }
 if(!v.canMove){
   const enemy=!R.allied(g,state.me,v.unit.side);
   return '<p>'+R.types[v.unit.type].tip+'</p>'+(enemy?'<p>红色为可达格，橙色为额外射程。</p>':v.unit.done&&v.unit.side===g.turn?'<p>本回合已行动</p>':'')+button('undo','取消选择');
 }
 if(v.aim!=null){
   const list=v.options.filter(a=>a.target===v.aim&&a.kind!=='wait');
   const enemy=R.unitAt(g,v.aim);
   let desc='';
   if(enemy&&list.some(a=>a.kind==='attack')){
     const {hit,back}=R.forecast(g,v.unit,v.to,enemy);
     desc='<div class="forecast">'+portrait(R.types[enemy.type].pic)+'<div><b>'+R.types[enemy.type].name+'　'+enemy.hp+' 血</b><p>伤害 '+hit+(hit===enemy.hp?' · 击破':'　反击 '+back+(back===v.unit.hp?' · 危险':''))+'</p></div></div>';
   }
   return desc+'<div class="actions">'+list.map(actButton).join('')+back+'</div>';
 }
 if(v.to==null)return '<p>选蓝格移动，点原地停留。'+(v.options.length?'可直接点目标。':'')+'</p>'+
   '<div class="actions">'+button('stay','原地行动','gold')+button('undo','取消')+'</div>';
 const here=v.options.filter(a=>a.target===v.to);
 const choices=v.options.filter(a=>a.target!==v.to);
 const suggestions=[...new Set(choices.map(a=>labels[a.kind]))].join('、');
 return (choices.length?'<p>点亮框目标'+suggestions+'</p>':'')+
   '<div class="actions">'+here.reverse().map(actButton).join('')+back+'</div>';
}
function mission(g){
 const panel=$('#mission'),b=g.bridge;
 panel.hidden=!b;
 if(!b)return;
 const news=b.stage==='north'?'G3 北桥 · 先锋逼近':b.stage==='warning'?'G7 南桥 · 下轮敌援抵达':'南桥援军已到 · 严防突骑';
 panel.innerHTML='<div class="head"><b>'+icon('shield')+' 战地任务</b><strong>'+g.round+' / 6 轮</strong></div>'+
  '<div class="march">'+Array.from({length:6},(_,i)=>'<i class="'+(i<g.round-1?'held':i===g.round-1?'now':'')+'"></i>').join('')+'</div>'+
  '<div>B5 主城 · 敌军落脚即败</div><div>额外 · E3 前哨村'+(b.saved?'未失守':'曾失守')+'</div>'+
  '<div class="dispatchLine">'+icon('flag')+news+'</div>';
}
function updateHud(){
 const {game:g,users,me}=state;
 const myTurn=commandable(),v=viewState,auto=users.find(u=>u.seat===me)?.auto;
 $('#status').innerHTML='<div class="head"><b>'+teamFlag(g.turn)+(myTurn?'我方行动':esc(g.players[g.turn].name)+' 行动')+'</b><small id="round">第 '+g.round+' 轮</small><small id="time"></small></div>';
 hud.innerHTML=info(g,v)+orderView(g,v);
 const castle=button('recruit',icon('castle')+'征兵');
 $('#tools').innerHTML=(auto?button('back','收回指挥','gold'):'')+
  '<div class="row">'+button('zoom',icon('zoom')+(board.classList.contains('big')?'全图':'放大'),'zoom')+
   (myTurn?button('next',icon('next')+'下支','next','title="下一支未行动部队（N）"')+castle:button('manual',icon('book')+'兵种'))+'</div>'+
  (myTurn?button('end','结束回合','gold'):'');
 $('#record').innerHTML=icon('log')+'<span>'+esc(g.history[0]?.text||'战报')+'</span>';
 clock();
}
function clock(){
 if(war.hidden)return;
 const s=$('#time');if(!s)return;
 const remaining=Math.max(0,Math.ceil((due-Date.now())/1000));
 const label=due?Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0'):state.solo?'单人':'不限时';
 s.classList.toggle('warn',!!due&&remaining<=15);
 if(s.textContent!==label)s.textContent=label;
}
setInterval(clock,250);
function follow(p){
 if(p==null||!board.classList.contains('big'))return;
 const [x,y]=R.xy(state.game,p);
 mapWrap.scrollTo({left:(x+.5)*board.clientWidth/state.game.w-mapWrap.clientWidth/2,top:(y+.5)*board.clientHeight/state.game.h-mapWrap.clientHeight/2,behavior:'smooth'});
}
function grid(g,fresh){
 if(fresh){
   map.width=g.w*A.T;map.height=g.h*A.T;
   war.style.setProperty('--ratio',g.w/g.h);
   board.style.aspectRatio=g.w+'/'+g.h;
   board.classList.remove('big');
   squares.style.gridTemplateColumns='repeat('+g.w+',1fr)';
   squares.style.gridTemplateRows='repeat('+g.h+',1fr)';
   squares.innerHTML=g.tiles.map((k,i)=>'<button data-cell="'+i+'"></button>').join('');
 }
 g.tiles.forEach((k,p)=>{
   const u=R.unitAt(g,p),o=g.owner[p],b=squares.children[p];
   let marker='';
   if(g.bridge){
     const {home,village,stage,south,saved,arrivals}=g.bridge;
     marker=p===home?'B5 主城':p===village?(saved?'E3 前哨':'曾失守'):
       p===south&&stage==='warning'?'援军预警':'';
     if(marker)b.dataset.mark=marker;else delete b.dataset.mark;
     b.classList.toggle('signal',p===south&&stage==='warning');
     b.classList.toggle('landing',g.round===3&&g.turn===0&&arrivals?.includes(p));
   }
   const label=position(g,p)+' '+(o>=0?R.colors[o]:'')+R.terrain[k][0]+(u?' '+R.colors[u.side]+R.types[u.type].name+' '+u.hp+'血':'')+(marker?' '+marker:'');
   if(b.ariaLabel!==label)b.ariaLabel=label;
 });
}
function animate(time){
 if(war.hidden||!state?.game||!artReady)return;
 if(!document.hidden&&$('#pad').hidden&&(time-lastDraw>49||time-viewState.start<320)){
   A.compose(ctx,state.game,baseMap,viewState,time);lastDraw=time;
 }
 animId=requestAnimationFrame(animate);
}
function redrawRoom(prev,m){
 const g=m.game,fresh=prev?.game?.phase!=='play'||!baseMap,changed=prev?.rev!==m.rev;
 if(!artReady)return;
 if(fresh){
   Duel.stop();field.append($('#scene'));viewState={};
 }
 if(changed||fresh||prev?.users.find(u=>u.seat===m.me)?.auto!==m.users.find(u=>u.seat===m.me)?.auto){
   if(modal.classList.contains('recruit')||modal.classList.contains('command'))modal.close();
   viewState={ev:m.ev,start:performance.now()};
 }
 const key=g.map+'|'+g.w+'|'+g.tiles.join('');
 if(key!==baseId){baseId=key;baseMap=A.ground(g)}
 grid(g,fresh);mission(g);updateLineup();updateHud();
 if(fresh||prev?.game?.ply!==g.ply){
   const el=$('#turnNotice');
   el.textContent=commandable()?'第 '+g.round+' 轮 · 我方行动':g.players[g.turn].name+' 行动';
   const signal=g.bridge&&commandable()&&(g.round===2||g.round===3);
   if(signal){
     el.textContent=g.round===2?'斥候急报 · 下轮南桥来敌':'南桥告急 · 赤旗援军抵达';
     follow(g.bridge.south);
   }
   el.classList.toggle('urgent',!!signal);
   el.hidden=false;clearTimeout(turnTimer);turnTimer=setTimeout(()=>el.hidden=true,signal?2300:1150);
   if(commandable())tone('turn');
 }
 if(m.ev&&changed){
   const ev=m.ev;
   if(ev.kind==='attack'&&fx&&$('#pad').hidden)Duel.run(g,ev,tone);
   else tone(ev.kind==='attack'?'hit':ev.kind);
   if(ev.kind==='hire'&&ev.side===state.me)selectUnit(g.units.find(u=>u.id===ev.id));
   if(ev.side!==state.me)follow(ev.target??ev.to);
 }
 cancelAnimationFrame(animId);lastDraw=-100;animate(performance.now());
}
Object.assign(ops,{
 undo,stay:()=>movePreview(viewState.unit.pos),
 act:b=>issue({id:viewState.unit.id,to:viewState.to,kind:b.dataset.kind,target:+b.dataset.target}),
 back:()=>send('back'),fort:b=>recruit(+b.dataset.at),recruit:()=>recruit(),
 hire:b=>{modal.close();issue({kind:'hire',to:+b.dataset.at,type:b.dataset.type})},
 end:()=>{
   const troops=state.game.units.filter(u=>u.side===state.me&&!u.done);
   if(!troops.length){issue({kind:'end'});return}
   show('结束回合？','<p>还有 '+troops.length+' 支部队没有行动。</p><div class="row">'+button('close','继续行动')+button('finish','确认结束','gold')+'</div>','command');
 },
 finish:()=>{modal.close();issue({kind:'end'})},
 zoom:()=>{
   board.classList.toggle('big');const g=state.game;
   updateHud();follow(viewState.to??viewState.inspect??g.units.find(u=>u.side===state.me)?.pos);
 },
 next:()=>{
   if(!commandable())return;
   const choices=state.game.units.filter(u=>u.side===state.me&&!u.done);
   if(!choices.length)return toast('全部部队已行动');
   const u=choices[(choices.findIndex(u=>u.id===viewState.unit?.id)+1)%choices.length];
   selectUnit(u);follow(u.pos);squares.children[u.pos].focus({preventScroll:true});
 }
});
boot();
