'use strict';
(()=>{
const $=id=>document.getElementById(id),E=window.Twins,key='twins.v1';
const panel=$('panel'),canvases=[...document.querySelectorAll('#scenes canvas')];
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
globalThis.window?.ArcadeSolo?.track?.('puzzle',()=>g);
let data,scene,mode,g,chapter=0,hard=false,playing=false,boards,ac,frame,last=0,guide=false;
let plan,mark=null,advice=null;
const gestures=new Map(),total=E.levels.length,firstPair=E.levels.findIndex(l=>l.paired);
const terrain={a:'压住金盘',b:'压住菱盘',t:'沙漏',P:'换位点',M:'银镜',E:'已抵达',A:'金门',B:'菱门',T:'潮门',I:'同向桥',V:'反向桥',k:'星座'};
const spirit=['光灵','影灵'],arrow=['↑','→','↓','←','停'],way=['向上','向右','向下','向左','等一拍'];
const unit=id=>E.levels[id].paired?'拍':'步';
const localRules=[
 '金盘开金门，青菱盘开青门。两只精灵要分别停在光环上。',
 '紫色双箭头可以交换双方的坐标。箱子留在原处，两边必须都有路。',
 '离开银镜会联动一步，左右反向，上下同向。只有主动离开的精灵触发镜像。',
 '红沙漏开启潮门 4 步。两人共用倒数，踩回沙漏可再次开启。'
];
try{data=E.load(localStorage.getItem(key))}catch{data=E.load();$('storage').hidden=false}
function store(){
 try{localStorage.setItem(key,E.save(data))}catch{$('storage').hidden=false}
}
function sound(...notes){playNotes(notes,.095)}
const voices=[[392,330,294,262,196],[784,659,587,523,392]];
function playNotes(notes,gap){
 if(!data.sound)return;
 try{
   ac??=new AudioContext();
   if(ac.state==='suspended')ac.resume().catch(()=>{});
   notes.forEach((n,i)=>{
     const o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime+gap*i;
     o.type='sine';o.frequency.value=n;v.gain.setValueAtTime(.001,t);
     v.gain.exponentialRampToValueAtTime(.09,t+.012);
     v.gain.exponentialRampToValueAtTime(.001,t+.36);
     o.connect(v);v.connect(ac.destination);o.start(t);o.stop(t+.38);
   });
 }catch{}
}
const num=n=>String(n).padStart(2,'0'),state=()=>g.states.at(-1),level=()=>E.levels[g.id];
const book=()=>mode==='journey'?data.records:mode==='duet'?data.ensemble:data.practice;
const duo=()=>scene!=='home'&&mode==='duet'?data.duetDuo:data.duo;
const modeName=()=>mode==='journey'?'旅程':mode==='duet'?'合拍':'短局';
function show(where){
 scene=where;
 for(const id of ['home','atlas','play'])$(id).hidden=id!==where;
 $('hall').hidden=where!=='home';$('menu').hidden=where==='home';
 $('people').textContent=duo()?'双人同键盘':'单人切换';
 $('sound').textContent=data.sound?'音效开':'音效关';
}
function draw(t,settle=false){
 boards.forEach((b,i)=>b.draw(level(),state(),duo()||g.focus===i,t,still||settle,plan,g.draft,mark,advice));
}
function animate(t){
 if(!playing)return;
 if(t-last>=32){draw(t);last=t}
 frame=requestAnimationFrame(animate);
}
function active(on){
 playing=on;
 window.ArcadeSolo?.active(on);
 cancelAnimationFrame(frame);gestures.clear();
 if(on&&!still)frame=requestAnimationFrame(animate);
}
function modal(kicker,title,copy,actions,escape,rules=false){
 active(false);
 $('kicker').textContent=kicker;$('heading').textContent=title;
 $('copy').textContent=copy;$('copy').className=rules?'rules':'';
 $('options').replaceChildren();
 for(const [label,fn] of actions){
   const button=document.createElement('button');
   button.textContent=label;
   button.onclick=()=>{panel.close();fn()};
   $('options').append(button);
 }
 panel.oncancel=e=>{e.preventDefault();if(escape){panel.close();escape()}};
 panel.showModal();
}
function home(){
 active(false);show('home');
 const a=data.quick,b=data.journey,r=data.records,c=data.duet;
 $('shortInfo').textContent=a?'续玩 · '+E.levels[a.id].name:'单关 · 即开即玩';
 $('longInfo').textContent=b?'续玩 · '+E.levels[b.id].name:r.some(Boolean)?'再启程 · '+r.filter(Boolean).length+' / '+total:'六境 · 三十座岛';
 $('duetInfo').textContent=c?'续玩 · '+E.levels[c.id].name:data.ensemble.some(Boolean)?'两人同行 · '+data.ensemble.filter(Boolean).length+' / '+(total-firstPair):'新章直达 · 各选一步';
 $('relics').textContent='旅程　'+r.filter(Boolean).length+' / '+total+'　　遗珠　'+r.filter(x=>x?.gem).length+' / '+total;
}
function suggested(){
 const r=data.records;
 for(let i=0;i<total;i+=5){
   if(!r[i])return i;
   if(!r[i+1]&&!r[i+2])return i+1;
   if(!r[i+3])return i+3;
 }
 return r.findIndex((v,i)=>!v&&E.unlock(r,i));
}
function atlas(where,region,challenge=false){
 active(false);mode=where;chapter=region;hard=challenge;show('atlas');
 const journey=where==='journey',r=book();
 $('which').textContent=journey?'双界旅程　／　'+r.filter(Boolean).length+' 座已唤醒':where==='duet'?'双人合拍　／　新章选关':'一局探险　／　自由选关';
 $('area').textContent=E.regions[chapter];
 $('tabs').replaceChildren();$('list').replaceChildren();
 E.regions.forEach((v,i)=>{
   if(where==='duet'&&i*5<firstPair)return;
   const btn=document.createElement('button');btn.textContent=v;
   btn.className=chapter===i?'current':'';
   btn.onclick=()=>atlas(mode,i,hard);$('tabs').append(btn);
 });
 for(let j=0;j<5;j++){
   const id=chapter*5+j,l=E.levels[id],btn=document.createElement('button');
   const rec=r[id],locked=journey&&!E.unlock(r,id);
   const label=['启程','岔路甲','岔路乙','终点','密室'][j];
   const badges=(rec?.gem?' ◆':'')+(rec?.best===E.par[id]?' ★':'')+(rec?.trial?' 冠':'');
   const slot=data[mode],pending=slot?.id===id&&slot.hard===hard;
   const suffix=' '+unit(id);
   const detail=locked?'未开放':pending?'续玩 '+slot.moves.length+suffix:rec?rec.best+suffix+badges:'尚未抵达';
   for(const [tag,txt] of [['span',label],['em',num(id+1)],['b',l.name],['span',detail],['small',(hard?'带宝 '+E.trial[id]:'目标 '+E.par[id])+suffix]]){
     const el=document.createElement(tag);el.textContent=txt;btn.append(el);
   }
   btn.disabled=locked;
   btn.onclick=()=>enter(where,id,hard);
   $('list').append(btn);
 }
 $('trial').textContent=hard?'寻宝试炼 · 开启':'开启寻宝试炼';
 $('trial').className=hard?'selected':'';
 $('trial').onclick=()=>atlas(where,chapter,!hard);
 $('policy').textContent=(chapter*5>=firstPair?'每拍各选一次，可先后输入。':'')+
 (hard?'在限制内带回遗珠，允许撤销。':'最短路线得 ★，带回遗珠得 ◆。')+
 (journey?' 岔路任选其一。通过终点并取得本区两颗遗珠，开启密室。':where==='duet'?' 合拍进度独立保存，可随时切换单人。':' 自由选关的纪录与旅程独立。');
}
function enter(where,id,challenge=false){
 const old=data[where];
 if(old?.id===id&&old.hard===challenge)return start(where,old);
 const go=()=>start(where,E.begin(id,challenge));
 if(old?.moves.length||old?.draft){
   const back=()=>atlas(where,id/5|0,challenge);
   modal('变更航线','改去新岛？','将替换「'+E.levels[old.id].name+'」的局内进度，已获得的纪录会保留。',[['留在地图',back],['开始新关',go]],back);
 }else go();
}
function start(where,game){
 mode=where;g=game;data[mode]=g;store();guide=false;mark=null;advice=null;
 show('play');
 boards=canvases.map((c,i)=>window.TwinsArt.make(c,i));
 $('name').textContent=num(g.id+1)+'　'+level().name;
 $('land').textContent=modeName()+' / '+level().region;
 $('swap').hidden=!level().swap;
 $('rhythm').hidden=$('sunRest').hidden=$('moonRest').hidden=!level().paired;
 $('play').classList.toggle('paired',level().paired);
 $('bridgeI').hidden=!level().tiles.some(t=>t.includes('I'));
 $('bridgeV').hidden=!level().tiles.some(t=>t.includes('V'));
 $('boxes').hidden=!level().linked;
 resume();
 sound(392,587);
}
function resume(){
 active(true);update();
}
function waiting(){
 const {i,d}=g.draft,other=1-i,replies=plan.possible[i][d];
 return spirit[i]+way[d]+'，'+spirit[other]+'可选 '+replies.map(n=>arrow[n]).join(' ')+'。按 Z 收回选择。';
}
function duetRule(l,s){
 if(g.draft)return waiting();
 if(!plan.possible[0].some(Boolean))return '两界已无可配合的方向，撤销一拍试试。';
 if(l.linked&&g.moves.length){
   const i=E.stranded(l,s);
   if(i>=0)return (i?'影界':'光界')+'的星箱已挡住解法。按 Z 撤销，或按 H 查看可以退回的位置。';
 }
 if(!g.moves.length){
   if(l.linked)return '两只星箱只能一起推，方向可不同。把两箱送进星座，点亮出口。';
   if(g.id===firstPair)return duo()?'光灵按 D，影灵按 →。各选一次才走一拍，无需同时按键。':'先按 → 给'+spirit[g.focus]+'选方向，再按 → 给'+spirit[1-g.focus]+'选方向。每拍自动换灵。';
   return '青桥同向、粉桥反向。'+(g.hard?'在限定拍数内带回遗珠。':'点远处的砖，给队友标出机关。');
 }
 if(s.time>0)return '潮门还开 '+s.time+' 拍。选方向不耗时，两边都选好才算一拍。';
 if(l.linked&&E.open(l,s,'E'))return '双箱已归位！送两只精灵进入光环，先到的可以等一拍。';
 if(l.linked)return '星箱需同时推动。箱子上桥时也要满足箭头条件，白边标出可配合的方向。';
 if(g.id===firstPair&&s.p.every((v,i)=>v===l.start.p[i]+1))return '再一起向右，青色桥要同向进入。';
 if(g.id===firstPair)return '点精灵脚下或「等一拍」可原地等待。让双方分别停在光环里。';
 return '两人各选一次。可先后按，门看出发时的状态，走出压力板的这一拍仍能穿门。';
}
function instruction(){
 const l=level(),s=state(),k=l.tiles.map((t,i)=>t[s.p[i]]);
 if(l.paired)return duetRule(l,s);
 if(g.hard&&!g.moves.length)return '寻宝试炼 · 找到闪光处的遗珠，限步内双双进入光环。';
 if(k.includes('P'))return E.step(l,s,8)?'两岸相通，按 F 或点「换位」交换坐标。':'紫色双箭头已亮，移动另一只精灵，直到两个落点都可通行。';
 if(k.includes('M'))return '离开银镜格会带动同伴，左右反向，上下同向。两边都要有路。';
 if(g.id===0&&!g.hard){
   if(s.p[1]%7>=3)return '金门已通过。'+(data.duo?'让两只精灵分别停在右侧光环上。':'按空格换灵，让两只精灵都停在各自的光环上。');
   if(E.pressed(l,s,'a'))return '金门已开！'+(!data.duo&&g.focus===0?'空格切到影灵，':'')+'按 → 让影灵走过金门，光灵先别动。';
   if(s.p[0]!==l.start.p[0]&&s.p[0]!==l.start.p[0]+1)return '让光灵回到金色圆盘，影灵才能穿过金门。';
   if(!data.duo&&g.focus===1)return '按空格切回光灵，先向右踩住金盘，影灵才能穿过金门。';
   return data.duo?'WASD 控光灵，方向键控影灵。光灵先向右踩金盘，再让影灵穿门，双双进入光环。':'按 → 或点右侧相邻石砖，踩住金盘。空格切换精灵，目标是两只同时站上光环。';
 }
 if(g.hard&&!s.gem)return '寻宝试炼 · 找到闪光处的遗珠，限步内双双进入光环。';
 if(s.time>0)return '潮门还可进入 '+s.time+' 步。离开红门不受限制，切换精灵不耗步数。';
 if(k.includes('E'))return '已有一只精灵抵达。可以离开光环帮忙，最终要分别停在两个光环上。';
 if(g.id===2||g.id===3||g.id===4)return '沿直线推箱，压住同形机关即可开门。箱子无法拉回，推错可撤销。';
 return localRules[g.id/5|0];
}
function update(message){
 const s=state(),l=level();
 plan=E.plans(l,s);
 $('people').textContent=duo()?'双人同键盘':'单人切换';
 $('change').hidden=duo();
 $('undo').disabled=!g.moves.length&&!g.draft;
 $('undoLabel').textContent=g.draft?'收回':'撤销';
 $('count').textContent=g.moves.length+' '+unit(g.id)+' · '+(g.hard?'寻宝限 '+E.trial[g.id]:g.moves.length>179?'上限 200':'目标 '+E.par[g.id]);
 $('gem').textContent=(s.gem?'◆ 已拾取':'◇ 遗珠')+(l.tiles.some(t=>t.includes('t'))?'　潮 '+s.time:'');
 if(plan){
   $('boxes').textContent='星箱 '+s.c.filter((v,i)=>v===l.sockets[i]).length+' / 2';
   $('turn').textContent=g.draft?'等'+spirit[1-g.draft.i]:duo()?'各选一步':'请选'+spirit[g.focus]+'行动';
 }
 $('notice').textContent=message||instruction();
 canvases.forEach((canvas,i)=>{
   const selected=duo()||g.focus===i,el=canvas.parentElement;
   el.classList.toggle('on',selected);
   el.classList.toggle('ready',g.draft?.i===i);
   const k=l.tiles[i][s.p[i]];
   const control=duo()?(i?'方向键':'WASD'):selected?'操纵中':'待命';
   el.querySelector('span').textContent=g.draft?.i===i?'已选 '+arrow[g.draft.d]+' '+way[g.draft.d]:terrain[k]?control+' · '+terrain[k]:control;
   if(plan){
     const hold=$(i?'moonRest':'sunRest');
     hold.disabled=!plan.possible[i][4]||!!(g.draft&&g.draft.i!==i&&!plan.possible[i][4].includes(g.draft.d));
     hold.classList.toggle('chosen',g.draft?.i===i&&g.draft.d===4);
   }
 });
 draw(performance.now(),!playing);
}
function choose(i,d){
 if(!playing||!level().paired)return;
 const before=state(),l=level(),candidate=plan.moves[i][d],result=E.pick(g,i,d);
 if(result==='ready'){
   if(advice?.[i]!==d)advice=null;
   sound(voices[i][d]);
   update(advice?'还需'+spirit[1-i]+way[advice[1-i]]+'。按 Z 收回选择。':undefined);store();
 }else if(result==='moved'){
   mark=null;advice=null;afterMove(before,g.moves.at(-1));
 }else{
   let reason='这里走不通，检查边缘、石箱或门。';
   if(result==='conflict')reason='两边的选择不匹配。'+waiting();
   else if(result==='unavailable'){
     reason=l.linked&&candidate?.push?'同伴也要能推箱，先一起绕到箱后。':
       candidate?.partner>=0?'这座桥需要'+spirit[1-i]+way[candidate.partner]+'。先给同伴留出路。':'同伴没有可配合的方向，请换个位置。';
   }else if(l.linked&&d<4&&l.tiles[i][before.p[i]+[-7,1,7,-1][d]]==='E'){
     reason='光环还在沉睡，两只星箱都要停在星座上。';
   }else if(g.draft)reason+=' '+waiting();
   update(reason);sound(165);
 }
}
function move(a){
 if(!playing)return;
 if(level().paired){
   if(a<8)choose(a>>2,a%4);
   return;
 }
 const s=state(),l=level();
 if(!E.act(g,a)){
   const mirror=a!==8&&l.tiles[a>>2][s.p[a>>2]]==='M';
   update(a===8?'需站在紫色双箭头上，且对应落点不能有空隙、石箱或关闭的门。':mirror?'镜像受阻，先调整同伴的位置。':'这里走不通。检查岸边、门和箱子后面的空位。');
   sound(155);return;
 }
 advice=null;mark=null;
 afterMove(s,a);
}
function afterMove(s,a){
 const l=level(),next=state(),found=!s.gem&&next.gem;
 const push=l.linked&&next.c[0]!==s.c[0],docked=push&&E.open(l,next,'E');
 const triggered=!E.pressed(l,s,'a')&&E.pressed(l,next,'a')||!E.pressed(l,s,'b')&&E.pressed(l,next,'b');
 if(found)sound(659,880,1318);
 else if(docked)sound(392,523,659,988);
 else if(push)sound(220,330,440);
 else if(triggered||next.time===4)sound(440,660);
 else if(a===8)sound(523,784,1046);
 else if(l.paired)playNotes(E.unchord(a).map((d,i)=>voices[i][d]),.018);
 else sound(a<4?370:294);
 update(found?'拾获遗珠！两只精灵同时抵达光环才能带走它。':next.time===4?'潮门已开启，接下来 4 '+unit(g.id)+'可入红门。':undefined);
 if(E.result(g)==='play')store();else settle();
}
function settle(){
 const result=E.result(g),id=g.id,n=g.moves.length,journey=mode==='journey';
 active(false);draw(performance.now(),true);
 const again=()=>start(mode,E.begin(id,g.hard)),back=()=>atlas(mode,id/5|0,g.hard);
 if(result!=='won'){
   // Keep the checkpoint playable even if the player goes directly to the map.
   E.undo(g);store();
   const undoLast=()=>resume();
   modal('潮水退去',result==='miss'?'遗珠仍在岛上':unit(id)+'数用尽',result==='miss'?'试炼需要带着遗珠抵达，靠近微光即可看见。':'退回一'+unit(id)+'寻找捷径，或重置机关从头再来。',[['撤销一'+unit(id),undoLast],['重试',again],['返回地图',back]],undoLast);
   return;
 }
 E.finish(book(),g);data[mode]=null;store();sound(523,659,784,1046);
 const final=journey&&id===total-2;
 const stats=n+' '+unit(id)+'　·　'+(state().gem?'◆ 带回遗珠':'遗珠未寻回')+'　·　'+(g.hard?'试炼达成':n===E.par[id]?'★ 最短路线':'目标 '+E.par[id]+' '+unit(id));
 let team='';
 if(level().paired){
   const together=g.moves.filter(a=>!E.unchord(a).includes(4)).length;
   const pushes=g.states.slice(1).filter((s,j)=>s.c[0]!==g.states[j].c[0]).length;
   team='\n双灵同时移动 '+together+' 拍'+(level().linked?'　·　合推 '+pushes+' 次':'');
 }
 const actions=[];
 if(journey){
   if(id%5===0)actions.push(['选择岔路',back]);
   else if(id%5===1||id%5===2)actions.push(['前往终点',()=>enter(mode,id-id%5+3,g.hard)]);
   else if(id%5===3&&!final)actions.push(['前往'+E.regions[(id/5|0)+1],()=>enter(mode,id+2,g.hard)]);
   if(id%5!==0)actions.push(['旅程地图',back]);
 }else{
   if(id<total-1)actions.push(['下一座岛',()=>enter(mode,id+1,g.hard)]);
   actions.push([mode==='duet'?'合拍选关':'自由选关',back]);
 }
 actions.push(['重玩',again],['主菜单',home]);
 const end=final?'\n光与影在星轨尽头汇合。回访岔路，集齐本境两颗遗珠，还可进入无尽星室。':
   journey&&id===firstPair-2?'\n四境重明。鸣弦谷的桥会回应两只精灵的脚步。':'';
 modal(level().region+'　／　'+level().name,final?'六境重明':g.hard?'寻宝试炼成功':'双灵归位',
   stats+team+'\n本关最佳 '+book()[id].best+' '+unit(id)+end,actions,back);
}
function pause(){
 if(!playing)return;
 modal('双界静止','已暂停',$('name').textContent+'　·　'+g.moves.length+' '+unit(g.id)+'\n'+($('storage').hidden?'已保存进度，可从主菜单续玩。':'当前仅能在本页续玩。'),[['继续',resume],['选关',()=>atlas(mode,g.id/5|0,g.hard)],['主菜单',home]],resume);
}
function hint(){
 if(!guide&&E.stranded(level(),state())<0){guide=true;update(level().tip+' 再点看下一'+unit(g.id)+'。');return}
 const path=E.solve(level(),state(),g.hard,45000,g.draft);
 const budget=g.hard?E.trial[g.id]:200;
 if(!g.draft&&(!path||path.length+g.moves.length>budget)){
   const checkpoint=E.recovery(g);
   if(checkpoint){
     const {remove,remaining,dropGem}=checkpoint,u=unit(g.id);
     const back=()=>{
       for(let j=0;j<remove;j++)E.undo(g);
       mark=null;advice=null;guide=true;store();resume();
       update('已退回可通关的位置。按 H 查看下一'+u+'。');
     };
     const reason=path?'剩余'+u+'数不足。':'从这里未找到通路。';
     modal('回溯足迹','回到可通关的位置？',reason+'撤回 '+remove+' '+u+'，就能在 '+remaining+' '+u+'内'+
       (g.hard?'带宝归位。':'通关。')+(dropGem?'遗珠会回到原处。':''),
       [['撤回 '+remove+' '+u,back],['继续思考',resume]],resume);
     return;
   }
 }
 if(!path)return update(g.draft?'这项选择没有找到可行的搭配。按 Z 收回，再查看提示。':'从这里没有找到通路。尝试撤销最近的推箱或换位，再查看提示。');
 const a=path[0],over=g.hard&&path.length+g.moves.length>E.trial[g.id];
 if(level().paired){
   if(over)return update((g.draft?'按 Z 收回选择。':'试试撤销上一拍。')+'这条路线还需 '+path.length+' 拍，已超出限制。');
   mark=null;advice=E.unchord(a);
   return update('下一拍　光灵'+way[advice[0]]+'，影灵'+way[advice[1]]+'。'+(g.hard?'带宝':'普通')+'路线还需 '+path.length+' 拍。');
 }
 update(over?'至少还需 '+path.length+' 步，已超试炼预算，建议撤销或重置。':'下一步　'+(a===8?'按 F 换位':(a<4?'光灵':'影灵')+'向'+'上右下左'[a%4]+'走一格 '+'↑→↓←'[a%4])+'　·　'+(g.hard?'带宝':'普通')+'路线还需 '+path.length+' 步');
}
function undo(){if(E.undo(g)){mark=null;advice=null;store();update();sound(280)}}
function reset(){
 if(!g.moves.length&&!g.draft)return;
 modal('重置机关','从头再来？','会清除这一关的步数和撤销记录。',[['重新开始',()=>start(mode,E.begin(g.id,g.hard))],['继续',resume]],resume);
}
function change(){
 if(duo())return;
 g.focus=1-g.focus;store();update();sound(g.focus?330:440);
}
$('quick').onclick=()=>data.quick?start('quick',data.quick):enter('quick',0);
$('duet').onclick=()=>{
 if(data.duet)return start('duet',data.duet);
 const next=E.levels.findIndex(l=>l.paired&&!data.ensemble[l.id]);
 if(next<0)return atlas('duet',firstPair/5);
 enter('duet',next);
};
$('journey').onclick=()=>{
 if(data.journey)return start('journey',data.journey);
 if(!data.records[0])return enter('journey',0);
 $('map').click();
};
$('choose').onclick=()=>atlas('quick',data.quick?data.quick.id/5|0:0);
$('map').onclick=()=>{
 const id=data.journey?.id??suggested();
 atlas('journey',id<0?E.regions.length-1:Math.floor(id/5),!!data.journey?.hard);
};
$('menu').onclick=home;
$('people').onclick=()=>{
 if(scene!=='home'&&mode==='duet')data.duetDuo=!data.duetDuo;
 else data.duo=!data.duo;
 store();show(scene);sound(494,659);
 if(playing)update(duo()?'同键盘协作 · WASD 控光灵，方向键控影灵。':level().paired?'单人合拍 · 选好方向后自动换灵，也可按空格切换。':'单人 · 空格切换，方向键或 WASD 移动。');
};
$('sound').onclick=()=>{data.sound=!data.sound;store();show(scene);sound(523,784)};
$('help').onclick=()=>{
 const close=playing?resume:()=>{};
 const paired=playing?level().paired:scene==='atlas'&&chapter>=firstPair/5;
 function rules(advanced){
   const text=advanced?[
     '每拍两人各选一次，先后不限。光灵用 WASD，影灵用方向键。先选的人可改方向，匹配后两边一起走。单人选完自动换灵。',
     '按 Q 让光灵等一拍，按 / 让影灵等一拍。单人时两键都让当前精灵等候。也可点「等一拍」或点脚下。不能同时等待。',
     '青桥 ⇈ 要同向，粉桥 ⇅ 要反向。精灵或箱子进入桥面时生效。另一边的白框标出能配合的落点。',
     '星箱有八角星标记，必须同拍推动，方向可以不同。两只都停在星座上才会开启光环。普通石箱可以单独推。',
     '出发时压住金盘或菱盘，这一拍对应的门就开。红沙漏让潮门开放 4 拍。抵达后仍可帮同伴走桥。'
   ]:[
     '两只精灵要分别停在光环上。单人用方向键或 WASD，空格换灵。双人时 WASD 控光灵，方向键控影灵。也可点相邻砖或滑动。',
     '金圆盘、青菱盘控制同形门。精灵或石箱压住才开，箱子只能推。门关后仍能走出。红沙漏开红门 4 步。',
     '紫色双箭头处按 F 交换双方坐标。离开银镜时带动同伴左右反向、上下同向移动，合计一步。',
     '微光里藏着遗珠。普通关上限 200 步，寻宝试炼要在限定内带宝归位。鸣弦谷和星轨庭改为双方合拍行动。'
   ];
   text.push('点远处石砖或右击可标记机关。Z 收回选择或撤销，R 重置，H 先看策略再看操作。Esc 暂停，B 随手记。');
   modal('遗迹手记',advanced?'两人一起走一拍':'让两界同时点亮',text.join('\n\n'),
     [['知道了',close],[advanced?'基础玩法':'合拍玩法',()=>rules(!advanced)]],close,true);
   window.ArcadeSolo?.guide?.('#heading','#options button:first-child');
 }
 rules(paired);
};
$('sunRest').onclick=()=>choose(0,4);
$('moonRest').onclick=()=>choose(1,4);
const actions={change,undo,swap:()=>move(8),reset,hint,pause};
for(const [id,fn] of Object.entries(actions))$(id).onclick=()=>{if(playing)fn()};
window.addEventListener('keydown',e=>{
 if(!playing||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('#arcade-chat,dialog,input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]'))return;
 if(level().paired&&['KeyQ','Slash','NumpadDivide'].includes(e.code)){
   e.preventDefault();
   if(!e.repeat)choose(duo()?Number(e.code!=='KeyQ'):g.focus,4);
   return;
 }
 const d=['KeyW','KeyD','KeyS','KeyA','ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(e.code);
 const key={Space:change,KeyF:actions.swap,KeyZ:undo,KeyR:reset,KeyH:hint,Escape:pause}[e.code];
 if(d<0&&!key)return;
 e.preventDefault();
 if(e.repeat)return;
 if(key)key();else move(duo()?d:g.focus*4+d%4);
});
function point(i,n){
 const l=level(),s=state(),tile=l.tiles[i][n];
 if(!tile||tile==='.')return;
 if(mark?.i===i&&mark.n===n){mark=null;update();return}
 advice=null;
 const crate=s.c[i]===n;
 const link=crate&&l.linked?'k':['aA','bB','tT','P','I','V','M','k'].find(pair=>pair.includes(tile));
 const names={a:'金盘',b:'菱盘',t:'红沙漏',E:'出口',k:'星座','*':s.gem?'遗珠已拾取':'遗珠的微光'};
 const name=crate?(l.linked?'星箱，另一只也要一起推':'石箱，只能向前推'):names[tile]||terrain[tile]||'石砖';
 const explain={aA:'金盘开启金门',bB:'菱盘开启菱门',tT:'红沙漏开启潮门',I:'双方朝同一方向移动',V:'双方朝相反方向移动',k:'两只星箱要同时到位'};
 mark={i,n,link};
 update('已标记'+(i?'影界':'光界')+'的'+name+'。'+(explain[link]||'再次点选可取消。'));
}
canvases.forEach((c,i)=>{
 c.oncontextmenu=e=>{
   if(!playing)return;
   e.preventDefault();gestures.delete(e.pointerId);
   point(i,boards[i].hit(e));
 };
 c.onpointerdown=e=>{
   if(!playing||e.button!==0)return;
   gestures.set(e.pointerId,{i,x:e.clientX,y:e.clientY});c.setPointerCapture(e.pointerId);
 };
 c.onpointercancel=e=>gestures.delete(e.pointerId);
 c.onlostpointercapture=c.onpointercancel;
 c.onpointerup=e=>{
   const gesture=gestures.get(e.pointerId);
   gestures.delete(e.pointerId);
   if(!playing||!gesture||gesture.i!==i)return;
   const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
   if(Math.max(Math.abs(dx),Math.abs(dy))>Math.max(14,c.clientWidth*.04)){
     move(4*i+(Math.abs(dx)>Math.abs(dy)?dx>0?1:3:dy>0?2:0));return;
   }
   const n=boards[i].hit(e),p=state().p[i],d=[-7,1,7,-1].indexOf(n-p);
   if(n===p&&level().paired)return choose(i,4);
   if(n>=0&&d>=0&&Math.abs(n%7-p%7)<=1)return move(i*4+d);
   if(n!==p&&n>=0&&level().tiles[i][n]!=='.')return point(i,n);
   if(!duo()&&i!==g.focus)change();
   if(n!==p)update('点精灵相邻的砖块移动，点远处的砖标记机关。');
 };
});
window.addEventListener('arcade-pause',pause);
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
home();
})();
