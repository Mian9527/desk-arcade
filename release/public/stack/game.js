'use strict';

(()=>{
 const E=StackEngine,P=StackPaint,M=StackMotion,$=id=>document.getElementById(id);
 const key='stack.port.v1';
 let data=E.progress(),writable=true;
 try{data=E.progress(localStorage.getItem(key))}catch{writable=false}
 globalThis.window?.ArcadeSolo?.track?.('puzzle',()=>state);
 let state=null,kind=0,rot=0,pos=7,pin=false,ghost=null,preview=null,aim=null;
 let center=8,inspection=null,notice='',noticeUntil=0;
 let island=0,modal='',returnTo=null,anim=null,time=0,last=0,request=0,drag=null;
 let audio,dirty=true,slow=0,previousFocus;
 const pct=r=>Math.min(r<1?99:999,Math.ceil(r*100))+'%';
 const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n);
 const desktop=()=>window.matchMedia('(min-width: 850px)').matches;
 const active=on=>window.ArcadeSolo?.active(on);
 const btn=(id,str,cls='',off=false)=>`<button data-act="${id}" class="${cls}" ${off?'disabled':''}>${str}</button>`;
 const row=(...buttons)=>'<div class="row">'+buttons.join('')+'</div>';
 function store(){
   try{localStorage.setItem(key,JSON.stringify(data));writable=true}catch{writable=false}
   $('storage').textContent=writable?'':'无法写入本机，仅本次有效';
 }
 function tone(type,pitch=1){
   if(data.mute)return;
   try{
     audio??=new (window.AudioContext||window.webkitAudioContext)();
     if(audio.state==='suspended')audio.resume().catch(()=>{});
     const seq={tap:[500],turn:[330,490],pin:[880,1320],fall:[136,78],test:[392,494,587],won:[523,659,784,1046],
       crack:[216,118,66],rescue:[370,554],lift:[226,338]}[type];
     seq.forEach((freq,i)=>{
       freq*=pitch;
       const osc=audio.createOscillator(),gain=audio.createGain(),at=audio.currentTime+i*(type==='won'?.135:.072);
       osc.type=type==='pin'?'sine':'triangle';
       osc.frequency.setValueAtTime(freq,at);
       osc.frequency.exponentialRampToValueAtTime(freq*(type==='fall'||type==='crack'?.33:.99),at+.13);
       gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(.1,at+.008);
       gain.gain.exponentialRampToValueAtTime(.0001,at+.26);
       osc.connect(gain).connect(audio.destination);osc.start(at);osc.stop(at+.27);
     });
   }catch{}
 }
 function soundLabel(){$('sound').textContent=data.mute?'音效 关':'音效 开'}
 function sheet(type,title,html,back){
   if(!modal)previousFocus=document.activeElement;
   modal=type;drag=null;returnTo=back;active(false);
   $('veil').hidden=false;
   $('paper').innerHTML='<h2 id="heading">'+title+'</h2>'+html;
   $('sheet').scrollTop=0;$('sheet').focus({preventScroll:true});
   $('home').inert=$('play').inert=document.querySelector('header').inert=true;
 }
 function close(){
   modal='';returnTo=null;$('veil').hidden=true;
   $('home').inert=$('play').inert=document.querySelector('header').inert=false;
   previousFocus?.blur();last=0;dirty=true;
   if(state){active(true);loop()}
 }
 function home(){
   state=null;anim=null;ghost=null;preview=null;drag=null;inspection=null;notice='';
   active(false);close();
   $('home').hidden=false;$('play').hidden=true;
   $('pause').hidden=true;$('hall').hidden=false;
   $('mast').textContent='天空港 · 第七船坞';
   $('careerinfo').textContent=E.stars(data)+' / 36 星　›';
   $('highinfo').textContent='纪录 '+data.best+' 格　›';
   $('storage').textContent=writable?'':'无法写入本机，仅本次有效';
   const latest=data.runs[data.recent]||Object.values(data.runs).find(v=>v.moves.length||v.anchor);
   $('resume').hidden=!latest;
   if(latest){
     $('resume').textContent='继续建造 · '+E.jobs[latest.id].name+'　›';
     $('resume').onclick=()=>start(latest.id);
   }
 }
 function goal(j){
   return j.gap?'跨 '+j.gap+' 格 · 桥下净空 '+j.target+' 格':
     '塔高 '+j.target+' 格'+(j.sockets.length?' · '+j.sockets.length+' 个挂点':'');
 }
 function order(id){
   const j=E.jobs[id],b=data.blueprints[id],run=data.runs[id];
   return btn('job'+id,`<div>${j.name}　<span>${j.sky}</span><br><span>${goal(j)}</span></div><em>${run?'续建':b?stars(b.stars):'开工'} ›</em>`,'job');
 }
 function quick(){
   sheet('quick','短局委托','<p>第一次来？选「港口灯标」，两块木料就能交付。</p>'+
     [0,1,2].map(order).join('')+row(btn('back','返回港口','quiet'),btn('rules','建造手册')),home);
 }
 function career(){
   const first=3+island*3,open=E.unlocked(data,first),n=E.stars(data);
   sheet('career','工程师生涯 · '+n+' 星',
     '<p>一岛任选两项交付即可航向下一岛。重做可优化星级。</p>'+
     row(...E.islands.map((v,i)=>btn('island'+i,v,island===i?'gold':'quiet')))+
     (open?[first,first+1,first+2].map(order).join(''):'<p>尚未通航。请先完成「'+E.islands[island-1]+'」任意两项。</p>')+
     '<p>随船工具 · <b>'+E.kits[data.kit]+'</b>　'+E.perks[data.kit]+'<br>工具仅在新开或重试生涯工单时生效。</p>'+
     row(...E.kits.map((v,i)=>btn('kit'+i,v+(n<E.needs[i]?' '+E.needs[i]+'星':''),data.kit===i?'gold':'quiet',n<E.needs[i])))+
     row(btn('back','返回港口','quiet'),btn('rules','建造手册')),home);
 }
 function high(){
   sheet('high','云顶冲高 · '+data.best+' 格',
     '<p>每座浮台留住 5 块、10 块时分别试载一次。通过后自选一箱补给，满 10 块升起新浮台，累计高度保留。第 4 座浮台起底座变窄。</p>'+
     '<p>倒塌后保留站稳的木料，坠落的由兜网送回。补齐到本航段目标再试载。完成 8 座浮台就能结束远航。</p>'+
     row(btn('back','返回港口','quiet'),btn('job'+E.endless,data.runs[E.endless]?'继续冲高':'开始冲高','gold')),home);
 }
 function help(){
   const back=modal==='pause'?pauseMenu:modal==='career'?career:modal==='quick'?quick:close;
   sheet('rules','工匠手册',
     '<p><b>吊装</b>　选木料，点建造区定位或用左右键微调。旋转后点「松手落下」，也可直接横拖松手。浅色影子是落点，白圈是木料重心。首次尝试可叠两块榉墩，再竖放长杉。</p>'+
     '<p><b>受力</b>　绿线表示接触面。风险偏高时，金点和横线显示最危险一层的合力位置与抗倾范围。风险达 100% 会倾覆、打滑或压裂。风推高处，骤雨减摩擦，偏载会压两端。</p>'+
     '<p><b>加固</b>　落前开启铆接，增强这块木料底部接头的抗倾、摩擦与承压。铁砂重 5，可压住悬臂内端。先搭宽底，再左右对称延伸。</p>'+
     '<p><b>倒塌续建</b>　保住的部分留在原地。失去支点的木料会往下落，能站稳就留下。其余由兜网送回库存，扯断的铆钉会损失。按 Z 可以撤销整次事故。</p>'+
     '<p><b>检修</b>　点「检修」或按 X，点选木料或左右切换。F 补铆原接头，D 拆回上方无遮挡的木料和完好的铆钉。拆配重前注意预警。再按 X 退出。</p>'+
     '<p><b>目标</b>　高塔要达到虚线并用木料覆盖全部红环。桥下红区必须留空，桥面要通过上下搭接同时连到两岸，仅侧面相贴不算。可先垫高两岸，再各伸出短梁，最后跨上桅杆。</p>'+
     '<p><b>试载</b>　交付会在塔顶或桥中加重并测试双向强风。过关得一星，最终留在结构上的木料不超预算、试载风险不超 80% 各加一星。蓝图保存最佳解，可在重玩时叠加对照。</p>'+
     '<p><b>快捷键</b>　1–7 选材，← → 移动，R 旋转，F 铆接，空格落下，Z 撤销，Enter 试载，Esc 暂停。每步本机自动保存。</p>'+
     row(btn('back',state?'返回工地':'知道了','gold')),back);
   window.ArcadeSolo?.guide?.('#heading');
 }
 function checkpoint(){
   if(state.status==='build'||state.status==='supply'){
     if(state.moves.length||state.anchor){data.runs[state.id]=E.pack(state);data.recent=state.id}
     else delete data.runs[state.id];
   }
   if(state.id===E.endless)data.best=Math.max(data.best,state.altitude+state.height);
   store();
 }
 function start(id,fresh=false){
   if(!E.unlocked(data,id))return;
   if(id>=3&&id<E.endless)island=Math.floor(id/3)-1;
   state=(!fresh&&E.unpack(data.runs[id]))||E.create(id,data.kit);
   ghost=null;anim=null;drag=null;inspection=null;notice='';
   $('home').hidden=true;$('play').hidden=false;
   $('hall').hidden=true;$('pause').hidden=false;
   $('mast').textContent=state.job.name;
   close();resetChoice();checkpoint();
   if(state.damage)recoveryNotice();
   if(state.status==='supply')supplyPage();
 }
 function resetChoice(){
   pin=false;rot=0;kind=state.stock.findIndex(n=>n>0);
   pos=kind<0?0:Math.floor((16-E.shape(kind,0).w)/2);
   if(state.job.gap&&!state.blocks.length)pos=state.bases[0][1]-E.shape(kind,0).w;
   center=kind<0?8:pos+E.shape(kind,0).w/2;
   refresh();
 }
 function ready(){return !!state&&!modal&&!anim&&state.status==='build'}
 function select(k){
   if(!ready()||!state.stock[k])return;
   inspection=null;notice='';
   kind=k;rot=0;pin=pin&&state.pins>0;
   moveTo(center);tone('tap');
 }
 function moveTo(mid){
   const w=E.shape(kind,rot).w;
   center=Math.max(0,Math.min(E.width,mid));
   notice='';
   pos=Math.max(0,Math.min(E.width-w,Math.floor(center-w/2+.5)));
   refresh();
 }
 function turn(direction=1){
   if(!ready()||inspection||kind<0)return;
   rot=(rot+direction+4)%4;moveTo(center);tone('turn');
 }
 function shift(dx){
   if(!ready())return;
   if(inspection){
     inspect((inspection.index+dx+state.blocks.length)%state.blocks.length);
     return;
   }
   if(kind<0)return;
   moveTo(pos+E.shape(kind,rot).w/2+dx);
 }
 function rivet(){
   if(!ready())return;
   if(inspection){repair('pin');return}
   if(kind<0||!state.pins)return;
   notice='';pin=!pin;tone(pin?'pin':'tap');refresh();
 }
 function inspect(i){
   if(!ready()||!state.blocks[i])return;
   notice='';ghost=null;drag=null;pin=false;
   inspection={index:i,pinned:E.previewService(state,'pin',i),lifted:E.previewService(state,'lift',i)};
   tone('tap');refresh();
 }
 function toggleInspection(){
   if(!ready()||!state.blocks.length)return;
   if(inspection){inspection=null;refresh();return}
   const report=state.id!==E.endless&&state.ready?E.trial(state):state.report;
   const at=preview?.report.risk>=1&&state.blocks[preview.report.i]&&!state.ready?preview.report.i:report.i;
   inspect(at>=0?at:state.blocks.length-1);
 }
 function repair(action){
   if(!ready()||!inspection)return;
   const i=inspection.index,member=state.blocks[i],from=P.release(null),previous=state.report;
   if(!E.service(state,action,i))return;
   if(action==='lift'){
     kind=member.k;rot=member.r;pos=member.x;center=pos+member.w/2;
   }
   begin(action,{member,from,previous});
 }
 function begin(type,opts){
   anim=M.plan(state,type,{...opts,at:time});
   drag=null;ghost=null;inspection=null;notice='';
   checkpoint();refresh();loop();
 }
 function drop(){
   if(!ready()||!aim)return;
   const from=P.release(aim,state.height),wind=E.weather(state).wind,previous=state.report;
   const {impact,test}=preview;
   if(E.place(state,kind,rot,pos,pin)){pin=false;begin('fall',{from,wind,previous,impactReport:impact,test})}
 }
 function test(){
   if(!ready()||inspection)return;
   const previous=state.report,from=P.release(null);
   if(E.proof(state))begin('test',{from,previous});
 }
 function retry(){start(state.id,true)}
 function undo(){
   if(!state||(anim&&!state.damage)||!state.moves.length)return;
   const prior=E.undo(state);if(!prior)return;
   anim=null;ghost=null;inspection=null;notice='';drag=null;state=prior;
   close();resetChoice();checkpoint();tone('tap');
 }
 function blueprint(){
   if(!ready()||inspection)return;
   const bp=data.blueprints[state.id];
   if(!bp)return;
   ghost=ghost?null:E.unpack(bp);refresh();
 }
 function pauseMenu(){
   sheet('pause','吊机已锁定',
     '<p>'+state.job.name+' · 站稳 '+state.blocks.length+' 块 · '+(writable?'当前结构已自动保存':'本机禁止写入，仅本次会话可续建')+'</p>'+
     row(btn('continue','继续建造','gold'),btn('rules','工匠手册'))+
     row(btn('retry','重新开工','quiet'),btn('home','返回港口','quiet')),close);
 }
 function pause(){if(state&&!modal)pauseMenu()}
 function supplyPage(){
   sheet('supply','试载通过 · 选择补给',
     '<p>已达 '+(state.height+state.altitude)+' 格。下一航段会遇到'+E.weather({...state,level:state.level+1}).sky+'。'+(state.blocks.length===10?'升起新浮台，保留高度。':'下层将继续承重。')+'</p>'+
     E.supplies.map(([name,desc,,pins],i)=>btn('supply'+i,'<div>'+name+'<br><span>'+desc+'</span></div><em>铆钉 +'+pins+'</em>','job')).join('')+
     row(btn('home','保存并返回','quiet'),btn('undo','撤销末块','quiet')),home);
 }
 function take(i){
   if(!state||!E.supply(state,i))return;
   close();resetChoice();checkpoint();
 }
 function finish(){
   const s=state,j=s.job,r=s.report,high=s.id===E.endless;
   tone('won');
   let html='';
   if(!high){
     const old=data.blueprints[s.id];
     if(!old||s.stars>old.stars||(s.stars===old.stars&&r.risk<old.risk))
       data.blueprints[s.id]={...E.pack(s),stars:s.stars,risk:r.risk};
     html='<div class="rating">'+stars(s.stars)+'</div><p>用料 '+s.blocks.length+' / '+j.par+' 块　试载 '+pct(r.risk)+' / 80%</p><p>最佳蓝图已存档。重玩时可点「蓝图」对照搭建。</p>';
   }else html='<p>完成 80 块远航，最高 '+data.best+' 格。</p>';
   delete data.runs[s.id];store();
   const next=high?'high':s.id<3?'quick':'career';
   html+=row(btn(next,high?'继续冲高':s.id<3?'选择委托':'返回群岛','gold'),btn('retry','再搭一次'),btn('home','返回港口','quiet'));
   sheet('result',high?'云顶远航完成':j.name+' · 交付成功',html,home);
 }
 function recoveryNotice(){
   const {report,recovered,caught,pins}=state.damage;
   const kept=state.blocks.length;
   notice=(report.load?'试载':'')+(report.i+1)+' 号'+report.reason+' · '+
     (kept?'保住 '+kept+' 块'+(caught?'（接住 '+caught+'）':''):'可以重新搭')+
     ' · 回收 '+recovered+' 块'+(pins?' · 断钉 '+pins:'');
   noticeUntil=time+4.2;
   refresh();
 }
 function suggestion(r){
   if(!aim)return '';
   const safe=(x,usePin)=>E.preview(state,kind,rot,x,usePin)?.report.risk<1;
   if(!pin&&state.pins&&safe(pos,true))return '开启铆接可稳住';
   for(let n=1;n<=3;n++){
     for(const d of [-1,1])if(safe(pos+n*d,pin))return (d>0?'右移 ':'左移 ')+n+' 格可稳住';
   }
   if(state.blocks[r.i]&&state.pins&&!state.blocks[r.i].pin)return '可检修第 '+(r.i+1)+' 块';
   return r.reason==='落空'?'先从浮台向外搭':'换落点或用配重';
 }
 function inspectionInfo(){
   const {index,pinned,lifted}=inspection,b=state.blocks[index];
   const test=state.id!==E.endless&&state.ready;
   const risk=q=>test?E.trial(q).risk:q.report.risk;
   const before=risk(state),after=pinned?risk(pinned):null;
   const stat=(test?'试载 ':'结构 ')+pct(before)+(pinned?' → 补铆 '+pct(after):b.pin?' · 已铆接':' · 铆钉用尽');
   const tip=lifted?.damage?'拆回将使 '+lifted.damage.recovered+' 块坠落 · 可按 Z 撤销':
     !lifted?'上方有遮挡 · 可点选其他木料':b.pin?'拆回可收回铆钉 · 点木料切换':'点选或左右切换 · 可补铆或拆回';
   return {before,stat,tip,title:(index+1)+' 号 · '+E.woods[b.k].name};
 }
 function hint(r,check,high){
   if(anim){
     if(anim.type==='lift')return '吊回木料…';
     if(anim.type==='pin')return '加固接头…';
     return anim.type==='test'?'双向试载中…':'吊钩释放中…';
   }
   if(notice)return notice;
   if(ghost)return '蓝影为最佳蓝图 · '+E.kits[ghost.kit]+' · 再点蓝图隐藏';
   if(!aim&&!state.ready)return '木料已用完 · 检修可拆回木料';
   if(check?.risk>=1)return '试载会使第 '+(check.i+1)+' 块'+check.reason+' · 可检修补铆';
   if(check)return '满足目标 · 可试载交付，也可继续加固';
   if(r.risk>=1)return (r.load?'自动试载':'落下将')+r.reason+' · '+suggestion(r);
   if(high&&E.nextTest(state)-state.blocks.length===1)return '落下后自动双向试载 · 通过可领补给';
   if(state.id===0&&!state.blocks.length)return '先在中央放榉墩 · 点「松手落下」';
   if(state.id===0&&state.blocks.length===1)return '选长杉，旋转竖放 · 铆接可加固';
   if(state.job.gap)return '留空红区 · 让桥梁上下搭接两岸';
   if(state.job.sockets.length)return '用木料覆盖全部红环，并达到目标线';
   return desktop()?'点按定位 · 拖放或空格落下 · R 旋转 · X 检修':'点按定位 · 横拖松手落下';
 }
 function refresh(){
   const s=state,j=s.job,w=E.weather(s),playing=!anim&&s.status==='build';
   if(anim)w.wind=anim.wind;
   const high=s.id===E.endless;
   preview=playing&&!inspection&&kind>=0?E.preview(s,kind,rot,pos,pin):null;
   aim=preview?.blocks.at(-1)||null;
   const r=preview?.report||anim?.report||s.report;
   const check=playing&&!high&&s.ready?E.trial(s):null;
   const target=high?'海拔 '+(s.altitude+s.height)+' · 纪录 '+data.best:j.gap?goal(j):'塔高 '+s.height+' / '+j.target+' 格';
   const extra=j.sockets.length?' · 挂点 '+j.sockets.filter(([a,b])=>E.filled(s,a,b)).length+'/'+j.sockets.length:'';
   const remaining=E.nextTest(s)-s.blocks.length;
   $('brief').innerHTML='<strong>'+target+'</strong>'+(high?'第 '+(s.level+1)+' 航段 · '+(remaining?remaining+' 块后试载':'试载中'): '用料 '+s.blocks.length+' / '+j.par+' 块'+extra)+'<br>试载 ±'+w.gust+' 风 · 加重 '+w.cargo;
   const wind=w.wind?((w.wind>0?'向右 → ':'向左 ← ')+Math.round(Math.abs(w.wind)*10)/10):'无风';
   const info=inspection?inspectionInfo():null;
   const risk=info?.before??r.risk;
   const desc=r.risk>=1?r.reason:r.reason==='压裂'?'承压':r.reason==='打滑'?'摩擦':'平衡';
   const title=info?.title||w.sky+' · '+wind;
   const stat=info?.stat||(r.reason==='落空'?'落点悬空 · 无支点':(preview?'落点风险 ':'结构风险 ')+pct(risk)+(r.i>=0?' · '+(r.i+1)+' 号'+desc:''));
   $('meter').classList.toggle('warn',risk>.8);
   $('meter').innerHTML='<strong>'+title+'</strong>'+stat+'<div class="bars">'+Array.from({length:12},(_,i)=>'<i class="'+(i<risk*12?'on':'')+'"></i>').join('')+'</div>';
   $('advice').textContent=info?.tip||hint(r,check,high);
   $('advice').classList.toggle('recovered',!!notice);
   $('advice').classList.toggle('warning',!notice&&(!!inspection?.lifted?.damage||(!inspection&&!anim&&(check?check.risk:r.risk)>=1)));
   $('pin').textContent=(pin?'已铆 ':'铆接 ')+s.pins;
   $('pin').classList.toggle('selected',pin);
   $('pin').setAttribute('aria-pressed',String(pin));
   $('repair').classList.toggle('selected',!!inspection);
   $('repair').setAttribute('aria-pressed',String(!!inspection));
   $('repair').textContent=inspection?'退出检修':'检修';
   $('repair').disabled=!playing||!s.blocks.length;
   $('plan').textContent=ghost?'隐藏':'蓝图';
   $('plan').disabled=!playing;$('plan').hidden=high||!data.blueprints[s.id]||!!inspection;
   $('undo').disabled=(!playing&&!s.damage)||!s.moves.length;
   $('proof').hidden=high||!!inspection;
   $('proof').disabled=!playing||!s.ready;
   $('proof').textContent='试载交付'+(check?' '+pct(check.risk):'');
   for(const id of ['drop','turn','pin']){
     $(id).hidden=!!inspection;
     $(id).disabled=!aim||(id==='pin'&&!s.pins);
   }
   for(const id of ['left','right'])$(id).disabled=inspection?s.blocks.length<2:!aim;
   $('patch').hidden=$('lift').hidden=!inspection;
   $('patch').disabled=!inspection?.pinned;
   $('patch').textContent='补铆 · 余 '+s.pins;
   $('lift').disabled=!inspection?.lifted;
   $('lift').classList.toggle('danger',!!inspection?.lifted?.damage);
   $('lift').textContent=inspection?.lifted?.damage?'拆回有风险':inspection?.lifted?'拆回库存':'上方遮挡';
   [...$('stock').children].forEach((el,k)=>{
     el.disabled=!playing||!s.stock[k];
     el.classList.toggle('selected',!inspection&&k===kind);
     el.querySelector('b').textContent=s.stock[k];
   });
   dirty=true;
 }
 function loop(){
   if(!request&&state&&!modal)request=requestAnimationFrame(frame);
 }
 function frame(now){
   request=0;
   if(!state||modal)return;
   time+=last?Math.min(.065,(now-last)/1000):0;last=now;
   if(notice&&time>noticeUntil){notice='';refresh()}
   if(anim){
     const dt=time-anim.at;
     if(dt>=anim.impact&&!anim.sounded){
       if(anim.type==='fall'){
         const b=anim.blocks.at(-1);
         if(!b.lost)tone('fall',b.k===5?.68:1.16-E.woods[b.k].mass*.12);
       }else if(anim.type!=='test')tone(anim.type);
       anim.sounded=true;
     }
     if(anim.load&&dt>=anim.startTest&&!anim.testSound){
       tone('test');anim.testSound=true;$('advice').textContent='双向试载中…';
     }
     if(state.damage&&dt>=anim.breakAt&&!anim.broken){
       if(anim.report.reason!=='落空')tone('crack');
       anim.broken=true;
       $('advice').textContent=(anim.report.i+1)+' 号'+anim.report.reason+' · 兜网回收中…';
     }
     if(dt>=anim.end){
       anim=null;
       if(state.status==='build'){
         if(!state.stock[kind])resetChoice();else refresh();
         if(state.damage){tone('rescue');recoveryNotice()}
       }else if(state.status==='supply')supplyPage();
       else finish();
       if(modal)return;
     }
   }
   if(dirty||anim||now-slow>=32){
     P.draw(state,aim,preview,time,anim,ghost,inspection);
     slow=now;dirty=false;
   }
   loop();
 }
 E.woods.forEach((wood,k)=>{
   const button=document.createElement('button');
   button.innerHTML='<canvas></canvas>'+wood.name+'<b></b>';
   button.title=(k+1)+' · '+wood.name+'　每格重 '+wood.mass+' · 单脚承压 '+wood.strength;
   button.onclick=()=>select(k);
   $('stock').append(button);P.icon(button.querySelector('canvas'),k);
 });
 const actions={quick,career,high,home,pause,rules:help,turn:()=>turn(),pin:rivet,undo,retry,continue:close,
   repair:toggleInspection,patch:()=>repair('pin'),lift:()=>repair('lift'),
   drop,proof:test,left:()=>shift(-1),right:()=>shift(1),plan:blueprint,
   sound:()=>{data.mute=!data.mute;soundLabel();tone('tap');store()}};
 for(const [id,fn] of Object.entries(actions))if($(id)?.tagName==='BUTTON')$(id).onclick=fn;
 // Return pointer users to the construction hotkeys. Preserve keyboard
 // focus for people traversing the tool buttons with Tab.
 $('play').addEventListener('click',e=>{
   if(e.detail>0)e.target.closest('button')?.blur();
 });
 $('paper').addEventListener('click',e=>{
   const act=e.target.closest('button')?.dataset.act;
   if(!act)return;
   tone('tap');
   const n=Number(act.replace(/\D/g,''));
   if(act==='back')returnTo?.();
   else if(act.startsWith('job'))start(n);
   else if(act.startsWith('island')){island=n;career()}
   else if(act.startsWith('kit')){data.kit=n;store();career()}
   else if(act.startsWith('supply'))take(n);
   else actions[act]?.();
 });
 const canvas=$('scene');
 canvas.addEventListener('pointerdown',e=>{
   if(!ready()||drag||e.button!==0)return;
   if(inspection){inspect(P.hit(state,e.clientX,e.clientY));return}
   if(!aim)return;
   canvas.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,x:e.clientX,moved:false};
   moveTo(P.column(e.clientX));
 });
 function dragTo(x){
   if(Math.abs(x-drag.x)>9)drag.moved=true;
   const mid=P.column(x);
   if(Math.abs(mid-pos-aim.w/2)>.56)moveTo(mid);
 }
 canvas.addEventListener('pointermove',e=>{
   if(drag?.id!==e.pointerId||!ready())return;
   dragTo(e.clientX);
 });
 canvas.addEventListener('pointerup',e=>{
   if(drag?.id!==e.pointerId||!ready())return;
   dragTo(e.clientX);
   const bounds=canvas.getBoundingClientRect();
   const release=drag.moved&&e.clientY>=bounds.top&&e.clientY<=bounds.bottom&&
     e.clientX>=bounds.left&&e.clientX<=bounds.left+canvas.clientWidth;
   drag=null;if(release)drop();
 });
 canvas.addEventListener('pointercancel',()=>{drag=null});
 canvas.addEventListener('lostpointercapture',()=>{drag=null});
 window.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||
     e.target.closest?.('input,textarea,select,[contenteditable=true],#arcade-chat,dialog')||document.querySelector('dialog[open]'))return;
   if(e.code==='Escape'){
     if(!e.repeat){if(modal)returnTo?.();else if(inspection)toggleInspection();else pause()}
     return;
   }
   if(!modal&&anim&&state?.damage&&e.code==='KeyZ'&&!e.repeat){e.preventDefault();undo();return}
   if(!ready()||drag)return;
   if(e.target.closest?.('button')&&e.target.matches(':focus-visible')&&['Enter','Space'].includes(e.code))return;
   const op={ArrowLeft:actions.left,ArrowRight:actions.right,Space:drop,KeyR:actions.turn,KeyQ:()=>turn(-1),
     KeyF:rivet,KeyZ:undo,Enter:test,KeyX:toggleInspection,KeyD:actions.lift}[e.code];
   if(e.repeat&&!e.code.startsWith('Arrow')){if(op)e.preventDefault();return}
   if(/^Digit[1-7]$/.test(e.code)){select(Number(e.code.slice(-1))-1);e.preventDefault()}
   if(op){e.preventDefault();op()}
 });
 for(const event of ['arcade-pause','blur','pagehide'])window.addEventListener(event,pause);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 window.addEventListener('resize',()=>{dirty=true});
 soundLabel();home();
})();
