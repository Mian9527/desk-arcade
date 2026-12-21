'use strict';
(()=>{
const E=window.Mill,P=window.MillPaint,$=id=>document.getElementById(id);
const map=$('map'),paper=$('paper'),dirs='→↓←↑',tools=document.querySelectorAll('#mill [data-mode]');
const ui={tool:'b',dir:0,hover:-1,preview:{},plan:false};
globalThis.window?.ArcadeSolo?.track?.('sim',()=>g);
let g=null,trial=false,running=false,speed=1,drag=null,frac=1,last=0,raf=0,ac,toastUntil=0;
const memory={},slots={},records={},stamps={};
const register=Object.entries(E.projects).flatMap(([level,group])=>
 Object.entries(group).map(([project,a])=>({level:+level,project,a,key:level+'.'+project})));
let writable=true;
function storage(key,value){
 const k='mill.v1.'+key;
 if(value!==undefined)memory[k]=value;
 try{
  if(value!==undefined)localStorage.setItem(k,value);
  else if(!(k in memory))memory[k]=localStorage.getItem(k);
 }catch{writable=false;$('storage').textContent='存储受限 · 本页暂存'}
 return memory[k];
}
for(const mode of ['short','long','trial']){
 const found=E.restore(storage(mode));
 if(mode==='trial'?found?.mode==='long'&&found.project!=='regular':found?.mode===mode&&!found.limited)slots[mode]=found;
}
for(const {key,a,level,project} of register){
 try{
  const rec=JSON.parse(storage('stamp.'+key));
  const checked={};
  for(const mode of ['normal','limited']){
   const r=rec?.[mode];
   if(![1,2,3].includes(r?.stars)||!Number.isInteger(r.tick)||r.tick<1||r.tick>a.limit||!Array.isArray(r.tech))continue;
   const h=E.create('long',level,r.tech);
   if(E.permits(h).includes(project))checked[mode]={stars:r.stars,tick:r.tick,tech:h.tech}
  }
  if(checked.normal||checked.limited)stamps[key]={...checked,gold:checked.limited?.stars===3}
 }catch{}
}
for(let i=0;i<E.short.length;i++){
 try{
  const r=JSON.parse(storage('best.'+i));
  if(r&&[1,2,3].includes(r.stars)&&Number.isInteger(r.tick)&&r.tick>0&&r.tick<=E.short[i].limit)records[i]=r;
 }catch{}
}
let best=Number(storage('best.long'));
if(!Number.isInteger(best)||best<0||best>24)best=0;
let sound=storage('sound')!=='0';
function soundLabel(){$('sound').textContent='音效 '+(sound?'开':'关')}
soundLabel();
function ping(n=400,length=.08,offset=0){
 if(!sound)return;
 try{
  ac??=new AudioContext();if(ac.state==='suspended')ac.resume().catch(()=>{});
  const start=ac.currentTime+offset,o=ac.createOscillator(),vol=ac.createGain();
  o.type='sine';o.frequency.setValueAtTime(n,start);o.frequency.exponentialRampToValueAtTime(n*.93,start+length);
  vol.gain.setValueAtTime(.001,start);vol.gain.linearRampToValueAtTime(.076,start+.008);vol.gain.exponentialRampToValueAtTime(.001,start+length);
  o.connect(vol).connect(ac.destination);o.start(start);o.stop(start+length+.01)
 }catch{}
}
$('sound').onclick=()=>{sound=!sound;storage('sound',sound?'1':'0');soundLabel();ping(620)};
function persist(){
 if(!g)return;
 const key=trial?'trial':g.mode;
 slots[key]=g;storage(key,E.save(g));
 if(writable)$('storage').textContent='本机自动存档 · '+(trial?'试制专档':g.mode==='long'?'长线':'短单')
}
function scoreTotal(){return g.stars.reduce((x,y)=>x+y,0)+E.stars(g)}
function complete(){
 if(g.status!=='win')return;
 if(g.mode==='short'){
  const prev=records[g.level];
  records[g.level]={stars:Math.max(E.stars(g),prev?.stars||0),tick:Math.min(g.tick,prev?.tick||Infinity)};
  storage('best.'+g.level,JSON.stringify(records[g.level]));
 }else{
  if(!trial&&g.level===7&&scoreTotal()>best){best=scoreTotal();storage('best.long',String(best))}
  if(g.project!=='regular'){
   const key=g.level+'.'+g.project,mode=g.limited?'limited':'normal',stamp=stamps[key]??={},prev=stamp[mode];
   stamp[mode]={stars:Math.max(E.stars(g),prev?.stars||0),tick:Math.min(g.tick,prev?.tick||Infinity),
    tech:prev&&prev.tick<=g.tick?prev.tech:g.tech.slice()};
   stamp.gold=stamp.limited?.stars===3;
   storage('stamp.'+key,JSON.stringify(stamp))
  }
 }
}
function pause(){
 running=false;window.ArcadeSolo?.active(false);cancelAnimationFrame(raf);
 if(g){frac=1;persist();draw();update()}
}
function home(){
 pause();g=null;trial=false;drag=null;$('floor').hidden=true;$('home').hidden=false;
 const s=slots.short,l=slots.long;
 $('quick').textContent=s?.status==='play'?'继续短单':'短单开工';
 $('career').textContent=l?'继续长线 · '+(l.level+1)+'/8':'长线建厂';
 $('archive').textContent=(best?'返聘试制':'厂史簿')+' · '+Object.keys(stamps).length+'/'+register.length;
 $('record').textContent='短单 '+Object.keys(records).length+'/9　·　长线 '+(l?E.spec(l).name:'八期改造')+(best?'　最高 '+best+' 星':'')+
  '\n'+(s?.status==='play'?'待交货　'+E.spec(s).name+'　'+s.tick+' 拍':'短单练手，长线每期自选技术。');
 if(writable)$('storage').textContent='短单、长线与试制分别存档';
}
function open(game,practice=false){
 g=game;trial=practice;running=false;speed=1;frac=1;drag=null;toastUntil=0;
 Object.assign(ui,{tool:'b',dir:0,hover:-1,preview:{},plan:false});
 $('floor').hidden=false;$('home').hidden=true;
 $('name').textContent=(g.limited?'限料 ':trial?'试制 ':g.mode==='short'?'短单 ':'长线 ')+String(g.level+1).padStart(2,'0')+' · '+E.spec(g).name;
 $('speed').textContent='1×';
 setup();resize();pause();
 if(g.status!=='play')result()
}
function newShort(level){
 const start=()=>open(E.create('short',level)),s=slots.short;
 if(s?.status==='play'){
  if(s.level===level){open(s);return}
  dialog('切换短单',['将替换「'+E.spec(s).name+'」的局内进度，星级纪录和长线进度会保留。'],[['开始新单',start],['返回',jobs]]);
 }else start()
}
$('quick').onclick=()=>{
 const s=slots.short;
 if(s?.status==='play'){open(s);return}
 const n=E.short.findIndex((_,i)=>!records[i]);newShort(n<0?0:n);
};
$('career').onclick=()=>open(slots.long||E.create('long'));
$('menu').onclick=home;
function paragraph(value,cls=''){
 const p=document.createElement('p');p.textContent=value;p.className=cls;return p
}
function label(value,cls=''){
 const el=document.createElement('span');el.className=cls;el.textContent=value;return el
}
function dispatchText(a){
 const orders=Object.values(a.goals).filter(d=>d.first).map(d=>d.by+' 拍内交 '+d.first+' 件'+E.materials[d.type]);
 return orders.length?' 首批需在 '+orders.join('，')+'。':''
}
function manifest(a){
 const order=Object.values(a.goals).map(d=>E.materials[d.type]+' ×'+d.num).join(' · ');
 return order+'　'+a.limit+' 拍'+(a.maxMachines?' · '+a.maxMachines+' 机位':'')
}
function unlocks(h){
 return E.ranks(h).map((n,i)=>E.schools[i][0]+' '+n).join('　')
}
function techCard(side){
 const level=g.level,tech=E.research[level],preview=E.create('long',level+1,[...g.tech,side]);
 const a=E.spec(preview),rank=E.ranks(preview)[side],family=E.schools[side],card=label('','card');
 card.append(label(family[0]+' '+rank+' 级　'+tech[side*2],'cardTitle'),label(tech[side*2+1]),
  label(rank<=4?'解锁 '+family[rank]:'保留全部专属工艺','perk'),
  label('接单　'+a.name+' · '+E.divisions[preview.project],'jobName'),label(manifest(a)));
 const alternatives=E.permits(preview).filter(p=>p!==preview.project);
 if(alternatives.length)card.append(label('可改签 '+alternatives.map(p=>E.divisions[p]).join(' / '),'alternate'));
 return card
}
function techSheet(h){
 const rank=E.ranks(h),sheet=label('','techSheet');
 E.schools.forEach(([name,...list],i)=>{
  const col=label('',i?'cargo':'forge');col.append(label(name+'　'+rank[i]+' 级','cardTitle'));
  list.forEach((txt,j)=>col.append(label((j<rank[i]?'已开　':(j+1)+' 级　')+txt,j<rank[i]?'earned':'locked')));
  sheet.append(col)
 });
 return sheet
}
function requirements(values){
 return values.map((n,i)=>n?E.schools[i][0]+' '+n+' 级':'').filter(Boolean).join('、')
}
function prospectText(h,entry){
 const p=E.prospect(h,entry.level,entry.project);
 if(p.choices<0)return '已过期次';
 if(!p.possible)return '本轮科技不足';
 return requirements(p.deficit)?'还需'+requirements(p.deficit):p.choices?'已达等级':'本期可签'
}
function projectBrief(h,entry,back){
 const {level,project,a}=entry,p=E.prospect(h,level,project),tools=label('','projectIcons');
 for(const m of new Set(Object.values(a.blueprint).map(c=>c[0]).filter(m=>'dftay'.includes(m)))){
  const icon=label('');icon.append(P.icon(m,true),E.machines[m][2]);tools.append(icon)
 }
 const actions=[['返回',back]];
 const lines=[paragraph(E.divisions[project]+'特约 · '+requirements(p.need),'emphasis'),manifest(a)+dispatchText(a),tools,a.hint];
 if(p.choices>=0)lines.push('签单前还有 '+p.choices+' 次升级。'+prospectText(h,entry)+'。');
 if(g&&g.status==='play'&&g.project!==project&&level===g.level&&p.possible&&!trial)actions.unshift(['改签本单',()=>chooseContract(project)]);
 dialog('第 '+(level+1)+' 期 · '+a.name,lines,actions)
}
function roadmap(back){
 const list=label('','ledger'),h=g;
 for(const entry of register){
  if(entry.level<h.level)continue;
  const tile=document.createElement('button');
  tile.className=entry.project;tile.append(label('第 '+(entry.level+1)+' 期 · '+E.divisions[entry.project]),label(entry.a.name,'cardTitle'),label(prospectText(h,entry),'seal'));
  tile.onclick=()=>{paper.close();projectBrief(h,entry,()=>roadmap(back))};list.append(tile)
 }
 dialog('后续特约 · '+unlocks(h),['点订单看交期和所需工艺。两系各有积累时，协作单也会开放。',list],[['返回',back]],'wide')
}
function chooseContract(id){
 const proposed={...g,project:id},a=E.spec(proposed);
 dialog('改签 · '+a.name,[manifest(a),a.hint+dispatchText(a),'本单交货与计时归零，保留科技、过往成绩和可用布局。新沟渠、货口覆盖的设备会拆除。'],
  [['确认改签',()=>{E.switchProject(g,id);open(g)}],['返回',route]])
}
function route(){
 const a=E.spec(g);
 const lines=[techSheet(g),'第 2、4、6、8 期开放特约，专线分别需要 1、2、3、4 级。第 4、6、8 期两系各达到 1、2、3 级，还可改签协作特约。',
  paragraph(E.divisions[g.project]+' · '+a.name+'　'+manifest(a),'emphasis'),a.hint+dispatchText(a)];
 if(g.tech.length)lines.push('已安装　'+g.tech.map((side,i)=>E.research[i][side*2]).join(' · '));
 const actions=[['回车间']];
 if(!trial)for(const id of E.permits(g)){
  if(id!==g.project)actions.push(['改签'+E.divisions[id]+' · '+E.spec({...g,project:id}).name,()=>chooseContract(id)])
 }
 if(!trial)actions.push(['后续特约',()=>roadmap(route)]);
 if(trial)actions.push(['重配试制科技',()=>trialDesign(register.find(d=>d.level===g.level&&d.project===g.project),g.tech,route)]);
 dialog('科技路线',lines,actions,'wide')
}
$('route').onclick=route;
function valveText(q,reverse){return (reverse?'先直送 ':'先侧送 ')+q+' 件'}
function dispatch(){
 let qty=g.quota,rev=g.reverse;
 const control=label('','dial'),value=label('','reading');
 function set(n){
  qty=Math.max(1,Math.min(30,n));value.textContent=valveText(qty,rev)
 }
 function key(str,fn){
  const b=document.createElement('button');b.textContent=str;b.onclick=fn;return b
 }
 control.append(key('−5',()=>set(qty-5)),key('−1',()=>set(qty-1)),value,key('+1',()=>set(qty+1)),key('+5',()=>set(qty+5)));
 set(qty);
 const a=E.spec(g),lines=[manifest(a)+dispatchText(a),control];
 if(E.ranks(g)[1]>=4)lines.push(key('交换先后顺序',()=>{rev=!rev;set(qty)}));
 lines.push('每道闸各自计数。黄箭头是直线，蓝箭头是右侧支路。送满配额后，余货全部走另一路。拆闸会清零该闸计数。');
 if(g.tick)lines.push('修改排程需要从第 0 拍重新试车，现有布局会保留。');
 dialog('车间排程',lines,[[g.tick?'重新排程并重试':'应用排程',()=>{
  if(g.tick)E.reset(g);E.schedule(g,qty,rev);pause()
 }],['取消']])
}
$('dispatch').onclick=dispatch;
const positions=['交替','只直送','只侧送'];
const chip=(txt,fn,active=false)=>{
 const el=document.createElement('button');el.textContent=txt;el.onclick=fn;if(active)el.className='selected';return el
};
function splitters(){return Object.keys(g.layout).filter(k=>g.layout[k][0]==='x')}
function control(stopped=[]){
 const lines=[stopped.length?'已到设定件数，生产线暂停。拨好方向后回车间开机。':'交替分流时，遇堵会改道。固定出口时会等待。设置到数暂停，可在交完指定件数后手动扳道。'];
 if(g.limited)lines.push(E.spec(g).hint);
 splitters().forEach((k,i)=>{
  const f=g.flags[k]||{},d=+g.layout[k][1],box=label('','dispatcher'),buttons=label('','levers');
  box.append(label((stopped.includes(+k)?'已到数　':'')+(i+1)+' 号分流器 · '+(Math.floor(k/13)+1)+' 行 '+(+k%13+1)+' 列','emphasis'),
   label('直送 '+dirs[d]+' '+(f.straight||0)+' 件　侧送 '+dirs[(d+1)%4]+' '+(f.side||0)+' 件'));
  positions.forEach((txt,pos)=>buttons.append(chip(txt,()=>{
   E.divert(g,k,pos);ping(500);persist();draw();
   [...buttons.children].forEach((b,j)=>b.classList.toggle('selected',j===pos))
  },pos===(f.lever||0))));
  const bell=f.bell;
  box.append(buttons,chip(bell?(bell.side==='side'?'侧送':'直送')+'满 '+bell.qty+' 件暂停 · 修改':'设到数暂停',()=>{paper.close();bellSetup(k,i)}));
  lines.push(box)
 });
 dialog('分流调度',lines,[['回车间']])
}
function bellSetup(k,i){
 const f=g.flags[k]||{},row=label('','dial'),value=label('','reading'),levers=label('','levers');
 let side=f.bell?.side||'straight',qty=f.bell?.qty||10;
 function adjust(v){
  qty=Math.max((f[side]||0)+1,Math.min(99,v));
  value.textContent=(side==='straight'?'直送':'侧送')+' '+qty+' 件';
  [...levers.children].forEach((b,j)=>b.classList.toggle('selected',j===Number(side==='side')))
 }
 for(const s of ['straight','side'])levers.append(chip(s==='straight'?'直送计数':'侧送计数',()=>{side=s;adjust(qty)}));
 row.append(chip('−5',()=>adjust(qty-5)),chip('−1',()=>adjust(qty-1)),value,chip('+1',()=>adjust(qty+1)),chip('+5',()=>adjust(qty+5)));adjust(qty);
 dialog((i+1)+' 号 · 到数暂停',['按本台累计送出的件数计算。只提醒一次，拆除或旋转会清空计数。',levers,row],[
  ['设定',()=>{E.watch(g,k,side,qty);control()}],['取消提醒',()=>{E.watch(g,k,side,0);control()}],['返回',()=>control()]])
}
$('control').onclick=()=>control();
function trialDesign(entry,initial,back=archive){
 const {level,project,a}=entry;
 const tech=initial?initial.slice():Array.from({length:level},(_,i)=>project==='hybrid'?i%2:Number(project==='cargo'));
 let limited=!!g?.limited;
 const contract=paragraph(''),guide=paragraph(''),mode=chip('',()=>{limited=!limited;refresh()});
 const bestTech=chip('',()=>{
  const rec=stamps[entry.key]?.[limited?'limited':'normal'];
  if(rec){tech.splice(0,tech.length,...rec.tech);refresh()}
 });
 const controls=label('','switches'),summary=paragraph('','emphasis'),note=paragraph(''),start=document.createElement('button');
 start.className='primary';start.textContent=slots.trial?.status==='play'?'替换试制存档并开工':'开始试制';
 function refresh(){
  const h=E.create('long',level,tech),eligible=E.permits(h).includes(project);
  if(eligible){E.switchProject(h,project);if(limited)E.limitedTrial(h)}
  const actual=eligible?E.spec(h):a;
  mode.classList.toggle('selected',limited);mode.textContent=limited?'限料试制 · 已开':'限料试制 · 关闭';
  const record=stamps[entry.key]?.[limited?'limited':'normal'];
  bestTech.hidden=!record;
  if(record)bestTech.textContent='套用最快科技 · '+record.tick+' 拍';
  contract.textContent=manifest(actual);
  guide.textContent=actual.hint+(limited?' 原料限量供应，满单即封口。拿到三星可盖金章。':'');
  summary.textContent=unlocks(h)+'　'+(eligible?'可试制':'等级不足');
  note.textContent=eligible?'冲压 '+E.delay(h,'q')+' 拍　装配 '+E.delay(h,'u')+' 拍　精炼 '+E.delay(h,'z')+' 拍　图纸造价 '+E.measure(h,actual.blueprint).cost+' 元':
   project==='hybrid'?'两系均需 '+Math.floor(level/2)+' 级':E.divisions[project]+'需 '+Math.ceil(level/2)+' 级';
  start.disabled=!eligible;
  [...controls.children].forEach((b,j)=>b.classList.toggle('selected',tech[Math.floor(j/2)]===j%2))
 }
 for(let i=0;i<level;i++)for(let n=0;n<2;n++){
  const b=document.createElement('button');b.textContent=E.research[i][2*n]+' · '+E.research[i][2*n+1];
  b.onclick=()=>{tech[i]=n;refresh()};controls.append(b)
 }
 start.onclick=()=>{
  const h=E.create('long',level,tech);
  if(!E.permits(h).includes(project))return;
  E.switchProject(h,project);if(limited)E.limitedTrial(h);paper.close();open(h,true)
 };
 refresh();
 dialog('试制 · '+a.name,[contract,mode,guide,bestTech,'每行二选一，左列精工，右列联运。试制与长线分开存档。',controls,summary,note,start],[['返回',back]],'wide')
}
function archive(){
 const gold=Object.values(stamps).filter(r=>r.gold===true).length;
 const lines=['完成特约即可盖章。'+(best?'点合同配科技。限料三星可得金章，已获 '+gold+' / '+register.length+' 枚。':'点合同查看工艺和解锁条件。八期竣工后可直接试制任意特约。')];
 const list=label('','ledger');
 for(const entry of register){
  const {level,project,a,key}=entry,record=stamps[key];
  const tile=document.createElement('button');
  tile.className=project;tile.append(label('第 '+(level+1)+' 期 · '+E.divisions[project]),label(a.name,'cardTitle'));
  if(!record)tile.append(label('待交货','seal'));
  if(record?.normal)tile.append(label('常规 '+'★'.repeat(record.normal.stars)+' · '+record.normal.tick+' 拍','seal'));
  if(record?.limited)tile.append(label((record.gold?'金章 ':'限料 ')+'★'.repeat(record.limited.stars)+' · '+record.limited.tick+' 拍','seal'));
  tile.onclick=()=>{
   paper.close();
   if(best)trialDesign(entry);else projectBrief(slots.long||E.create('long'),entry,archive)
  };
  list.append(tile)
 }
 const actions=[['回菜单']];
 if(best&&slots.trial?.status==='play')actions.unshift(['继续试制 · '+E.spec(slots.trial).name,()=>open(slots.trial,true)]);
 lines.push(list);dialog('厂史簿　'+Object.keys(stamps).length+' / '+register.length,lines,actions,'wide')
}
$('archive').onclick=archive;
function dialog(title,lines,actions,kind=''){
 pause();paper.className=kind;$('headline').textContent=title;$('detail').replaceChildren(...lines.map(s=>typeof s==='string'?paragraph(s):s));
 $('choices').replaceChildren();
 actions.forEach(([label,cb,cls],i)=>{
  const b=document.createElement('button');
  if(typeof label==='string')b.textContent=label;else b.append(label);
  b.className=cls??(i?'':'primary');b.onclick=()=>{paper.close();cb?.()};$('choices').append(b)
 });
 paper.showModal();paper.scrollTop=0
}
paper.addEventListener('cancel',ev=>{
 if(g&&g.status!=='play'){ev.preventDefault();paper.close();result()}
});
function jobs(){
 dialog('短单簿 · 任意选单',['每张订单一间厂房。星级与最快交货分别记录。'],[
 ...E.short.map((a,i)=>[String(i+1).padStart(2,'0')+'　'+a.name+'　'+(records[i]?'★'.repeat(records[i].stars)+'　'+records[i].tick+' 拍':a.limit+' 拍')+(slots.short?.level===i&&slots.short.status==='play'?' · 续玩':''),()=>newShort(i)]),['返回']])
}
$('jobs').onclick=jobs;
$('guide').onclick=()=>{
  dialog('工坊手册',[
   '从左侧进料口接出传送带，在右侧交货口送够指定产品。先试「第一枚齿轮」，补上两处黄色缺口，再开机。',
   '点设备再点格子，可覆盖旧设备。拖动传送带可自动拐弯，松手前最后一格沿拖动方向。箭头表示出口，入口不限。转向改变待放方向，旋转改变已有设备。复制可吸取设备和方向。',
   '开机后也可施工，动工自动暂停。拆下或替换会清除该格货物，返还造价。撤销只恢复布局。满仓、缺路或配方不符时出现红叹号，蓝条表示装配缺另一件。',
   '暂停不计时。单步可停机并前进一拍，方便追踪堵点。重试可清货、保留布局从第 0 拍试车，或清空重建。交期当拍交完算成功，调速只改变播放时间。',
   '长线每期选一项科技。精工节省机位，联运能跨沟分货，两线兼修可接协作特约。点「科技路线」查看解锁或换单。原布局会继承，新货口和断沟处自动腾空。',
   '一张订单可能分两批验收，首批算在总数内。定量闸各自数件，使用同一份排程。通关八期后可返聘试制，自选科技挑战 11 张特约。',
   '长线的分流器可以手动扳道，点「分流调度」设定到数暂停。返聘时可开启限料试制，原料只够交齐订单。拆除和清货会将余料拆回原料库，重新进料需要时间。',
   '空格开停　R 转向　T 旋转　X 拆除　C 复制　Z 撤销　1–8 选设备　方向键选格　回车施工　右键拆除。'
  ],[['明白了']]);
  window.ArcadeSolo?.guide?.('#headline');
};
function recipes(){
 const lines=[];
 for(const m of ['d','f','q','z','u']){
  if(!E.spec(g).tools.includes(m))continue;
  const recipes=E.recipes(g,m);
  lines.push(paragraph(E.machines[m][2]+'　每件加工 '+E.delay(g,m)+' 拍'));
  for(const [input,out] of Object.entries(recipes)){
   const row=document.createElement('div');row.className='formula';
   [...input].forEach((t,j)=>{if(j)row.append(' + ');row.append(P.icon(t),E.materials[t])});
   const b=document.createElement('b');b.textContent=E.materials[out];row.append(' → ',P.icon(out),b);lines.push(row)
  }
 }
 if(E.ranks(g)[0]>=3)lines.unshift('热接已生效。加工设备直接相连时，下道加工减 1 拍，最少 1 拍。');
 dialog('工艺配方',lines,[['回车间']])
}
$('recipes').onclick=recipes;
function goals(){
 const a=E.spec(g);
 return ['交货星　'+a.limit+' 拍内完成所有订单。'+dispatchText(a),'效率星　第 '+a.par+' 拍或更早交齐。','精益星　开机时成本峰值 ≤ '+a.cost+'，占地峰值 ≤ '+a.cells+' 格（本次 '+g.peak+' 元 / '+g.space+' 格）。']
}
$('goal').onclick=()=>dialog('评星细则',[...goals(),'每拍处理一次物流，调速不会改变星级。',...g.tech.map((n,i)=>E.research[i][2*n]+'　'+E.research[i][2*n+1])],[['回车间']]);
function retry(clear=false){E.reset(g,clear);open(g,trial)}
function restartFactory(){
 dialog('重建长线工厂',['将清除这轮长线的布局和科技，最高星纪录保留。'],[['保留进度',()=>{if(g.status!=='play')result()}],['重新建厂',()=>open(E.create('long'))]])
}
$('reset').onclick=()=>dialog('停机检修',['重试会归零交货和计时。清货只清除在途物品，保留计时和交货数。'],[
 ['保留布局重试',()=>retry()],['清货',()=>{E.flush(g);pause()}],['清空重建',()=>retry(true)],...(g.mode==='long'&&!trial?[['重建长线工厂',restartFactory]]:[]),['取消']]);
function result(){
 const win=g.status==='win',long=g.mode==='long',a=E.spec(g);
 const lines=[paragraph('★'.repeat(E.stars(g))+'☆'.repeat(3-E.stars(g)),'award'),
  Object.entries(a.goals).map(([k,d])=>E.materials[d.type]+' '+(g.sent[k]||0)+'/'+d.num).join('　')+'　·　用时 '+g.tick+' 拍'];
 const missed=E.missed(g);
 if(win&&g.project!=='regular')lines.push(paragraph(a.name+' · 已盖章　厂史 '+Object.keys(stamps).length+'/'+register.length,'emphasis'));
 if(!win||E.stars(g)!==3||!long)lines.push(...goals());
 const actions=[];
 if(!win){
  if(missed.length)lines.push(paragraph('首批未交齐　'+missed.map(([k,d])=>E.materials[d.type]+' 缺 '+(d.first-(g.sent[k]||0))+' 件').join('，'),'emphasis'));
  lines.push(a.hint+' 试试「看图纸」检查走线。')
 }
 if(trial){
  lines.push(g.limited?(E.stars(g)===3?'用料准确，获得限料金章！':'限料试制需要三星才能拿到金章。'):'试制成绩已与长线分开。');
  actions.push(['重配科技',()=>trialDesign(register.find(d=>d.level===g.level&&d.project===g.project),g.tech,result)],['试制其他特约',()=>{home();archive()}]);
 }else if(win&&long&&g.level<7){
  lines.push('选一项科技进入下期。保留可用布局，沟渠和货口处的设备会拆除。');
  for(let n=0;n<2;n++){
   actions.push([techCard(n),()=>{E.next(g,n);open(g);if(E.problem(g))tip(E.problem(g))},'option '+(n?'cargo':'forge')])
  }
  actions.push(['后续特约',()=>roadmap(result)])
 }else if(win&&long){
  lines.push('八期改造完成！累计 '+scoreTotal()+' / 24 星，最高 '+best+' 星。已解锁返聘试制。');
  actions.push(['返聘试制 · 自由搭配科技',()=>{home();archive()}],['再建一厂',restartFactory])
 }else if(win&&g.level<8)actions.push(['下一单',()=>newShort(g.level+1)]);
 else if(win)actions.push(['查看订单簿',()=>{home();jobs()}]);
 actions.push(['原布局再试',()=>retry()],['重建本单',()=>retry(true)],['回菜单',home]);
 dialog(win?(long&&g.level===7&&!trial?'工厂竣工':'准时交货'):missed.length?'错过首班':'交期已到',lines,actions,win&&long&&g.level<7&&!trial?'wide choose':'')
}
function tip(s){toastUntil=performance.now()+3100;$('tip').textContent=s}
function hint(){
 if(!g||performance.now()<toastUntil)return;
 if(ui.plan){
  const a=E.spec(g);
  $('tip').textContent='半透明格为建议布局，多余线路可拆除。'+(a.quota?'定量闸建议'+valveText(a.quota,a.reverse)+'。':'')
 }
 else if(ui.hover>=0&&(!drag)&&(E.spec(g).fixed[ui.hover]||g.layout[ui.hover])&&g.tick>0)$('tip').textContent=inspect(ui.hover);
 else $('tip').textContent=E.spec(g).hint
}
function draw(){if(g&&map.width)P.render(map,g,ui,frac)}
function resize(){
 if(!g)return;
 const a=E.spec(g),bench=$('bench'),side=Math.min(bench.clientWidth/a.W,bench.clientHeight/a.H);
 if(side<=0)return;
 const px=Math.ceil(side*Math.min(2,window.devicePixelRatio||1));
 map.style.width=side*a.W+'px';map.style.height=side*a.H+'px';map.width=px*a.W;map.height=px*a.H;draw()
}
new ResizeObserver(resize).observe($('bench'));
function setup(){
 const a=E.spec(g);$('orders').replaceChildren();$('rack').replaceChildren();
 $('lab').hidden=g.mode!=='long';
 $('kind').textContent=g.project==='regular'?'交货单':E.divisions[g.project]+'特约';
 $('floor').classList.toggle('career',g.mode==='long');
 $('route').textContent='科技路线 · '+unlocks(g);
 for(const [k,d] of Object.entries(a.goals)){
  const row=document.createElement('div'),val=document.createElement('strong');
  row.className='ticket';val.id='count'+k;row.append(P.icon(d.type),E.materials[d.type],val);
  if(d.first){const rush=label('','rush');rush.id='rush'+k;row.append(rush)}
  $('orders').append(row)
 }
 for(const m of a.tools){
  const b=document.createElement('button'),s=document.createElement('span'),v=document.createElement('small');
  v.textContent=E.price(g,m)+' 元';s.textContent=E.machines[m][2];s.append(v);
  b.append(P.icon(m,true),s);b.dataset.tool=m;b.onclick=()=>select(m);b.title=E.machines[m][3];$('rack').append(b)
  if('df'.includes(m))b.className='forge';
  if('tay'.includes(m))b.className='cargo'
 }
 select('b')
}
function update(){
 const a=E.spec(g),{cost,cells,machines}=E.measure(g);
 $('meter').textContent=(running?'运转':'规划')+'　'+g.tick+' / '+a.limit+' 拍　'+cells+' 格';
 $('run').textContent=running?'暂停':'开机';
 $('money').textContent='造价 '+cost+'/'+a.cap+' 元'+(a.maxMachines?'　机位 '+machines+'/'+a.maxMachines:'')+(E.problem(g)?' · 超限':'');
 $('money').classList.toggle('over',!!E.problem(g));
 if(g.mode==='long'){
  const show=a.quota||Object.values(g.layout).some(c=>c[0]==='a');
  $('dispatch').hidden=!show;
  $('dispatch').textContent='定量排程 · '+valveText(g.quota,g.reverse);
  $('control').hidden=!splitters().length;
  $('stock').hidden=!g.limited;
  if(g.limited)$('stock').textContent='余料　'+Object.entries(a.stock).filter(([,n])=>n).map(([t,n])=>E.materials[t]+' '+(n-g.issued[t])+'/'+n).join('　')
 }
 $('undo').disabled=!g.history.length;
 for(const [k,d] of Object.entries(a.goals)){
  const count=g.sent[k]||0;
  $('count'+k).textContent=count+'/'+d.num;
  if(d.first){
   const badge=$('rush'+k);
   badge.className='rush '+(count>=d.first?'met':d.by-g.tick<=10?'urgent':'');
   badge.textContent=count>=d.first?'首批已齐':d.by+' 拍交 '+d.first
  }
 }
 $('plan').classList.toggle('selected',ui.plan);$('plan').textContent=ui.plan?'收图纸':'看图纸';
 hint()
}
function select(t){
 ui.tool=t;
 for(const b of [...$('rack').children,...tools])b.classList.toggle('selected',(b.dataset.tool||b.dataset.mode)===t);
 $('turn').textContent='转向 '+dirs[ui.dir];
 $('info').textContent=E.machines[t]?.[3]||({rotate:'点已有设备顺时针旋转一格。',remove:'点击或拖动拆除，返还全部造价。',copy:'点想复制的设备，再点新位置铺设。'})[t];
 if(t==='a')$('info').textContent='每道闸'+valveText(g.quota,g.reverse)+'再换出口。蓝箭头指向支路。点「定量排程」调整。';
 if(t==='x'&&g.mode==='long')$('info').textContent='直送和右侧支路交替出货。铺好后可点「分流调度」扳道或设到数暂停。';
 draw()
}
for(const b of tools)b.onclick=()=>select(b.dataset.mode);
$('turn').onclick=()=>{ui.dir=(ui.dir+1)%4;select(ui.tool.length===1?ui.tool:'b')};
$('plan').onclick=()=>{ui.plan=!ui.plan;toastUntil=0;pause()};
$('undo').onclick=()=>{E.undo(g);pause()};
$('speed').onclick=()=>{speed=speed===4?1:speed*2;$('speed').textContent=speed+'×'};
function run(){
 if(running){pause();return}
 if(E.problem(g)){tip(E.problem(g));return}
 if(g.status!=='play'||drag)return;
 running=true;window.ArcadeSolo?.active(true);ping(270);toastUntil=0;
 last=performance.now();frac=1;update();raf=requestAnimationFrame(frame)
}
$('run').onclick=run;
$('step').onclick=()=>{
 if(drag||g.status!=='play')return;
 if(E.problem(g)){tip(E.problem(g));return}
 pause();if(advance()){persist();draw()}
};
function advance(){
 const prev=JSON.stringify(g.sent);
 E.step(g);
 if(prev!==JSON.stringify(g.sent))ping(730,.09);
 update();
 if(g.status!=='play'){
  complete();pause();
  (g.status==='win'?[523,659,784,1046]:[260,196,147]).forEach((n,i)=>ping(n,.23,i*.11));result();return false
 }
 if(g.stops.length){ping(940,.19);control(g.stops);return false}
 if(g.tick%5===0)persist();
 return true
}
function frame(now){
 if(!running)return;
 frac+=Math.min(1,Math.max(0,now-last)*speed/400);last=now;
 if(frac>=1){
  frac-=1;if(!advance())return;
 }
 draw();raf=requestAnimationFrame(frame)
}

function locationAt(e){
 const a=E.spec(g),r=map.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)*a.W/r.width),y=Math.floor((e.clientY-r.top)*a.H/r.height);
 return x<0||y<0||x>=a.W||y>=a.H?-1:y*a.W+x
}
function inspect(k){
 const a=E.spec(g),src=a.sources[k],dest=a.goals[k],code=g.layout[k];
 if(src)return '进料口 · 每 '+Math.max(1,src.rate-Number(g.tech[6]===0))+' 拍送出 '+[...src.type].map(t=>E.materials[t]).join('、')+(src.type.length>1?'（交替）':'');
 if(dest)return '交货口 · 只收 '+E.materials[dest.type]+(g.limited?'，满单后封口。':'，多余产品自动回收。');
 if(a.fixed[k])return a.W===13?'断沟 · 用飞轨跨过一格，长轨跨过两格。':'厂房立柱 · 不能拆除。';
 if(!code)return '此处尚无设备。';
 if(code[0]==='a')return '定量闸 · '+valveText(g.quota,g.reverse)+'，已送 '+(g.flags[k]?.served||0)+' 件'+(g.jams[k]?' · 出口受阻':'');
 if(g.mode==='long'&&code[0]==='x')return '分流器 · '+positions[g.flags[k]?.lever||0]+'　直送 '+(g.flags[k]?.straight||0)+' 件　侧送 '+(g.flags[k]?.side||0)+' 件';
 return E.machines[code[0]][2]+dirs[code[1]]+'　'+(g.bins[k]||[]).map(it=>{
  if(it.input&&g.tick+1<it.ready)return (it.mate?E.materials[it.mate]+' + ':'')+E.materials[it.input]+' → '+E.materials[it.t];
  return E.materials[it.t]+(it.wait?'（等配件）':'')
 }).join('、')+(g.jams[k]?' · 出口受阻':'')
}
function begin(k,right=false,id=-1){
 if(k<0||drag||!g||g.status!=='play')return;
 const a=E.spec(g),code=g.layout[k];
 if(a.fixed[k]){tip(inspect(k));return}
 const t=right?'remove':ui.tool;
 if(t==='copy'){
  if(code){ui.dir=+code[1];select(code[0]);tip('已复制 '+inspect(k))}
  else tip('点一台已有设备来复制。');
  return;
 }
 if(t==='rotate'&&!code){tip('点已有设备旋转出口。');return}
 if(running)pause();
 drag={id,t,from:k,k};
 ui.preview={[k]:t==='remove'?null:t==='rotate'?code[0]+((+code[1]+1)%4):t+ui.dir};draw()
}
function extend(k){
 if(k<0||!drag||k===drag.k||!['b','remove'].includes(drag.t))return;
 const a=E.spec(g);
 while(drag.k!==k){
  const start=drag.k,dx=k%a.W-start%a.W,dy=Math.floor(k/a.W)-Math.floor(start/a.W);
  const d=Math.abs(dx)>=Math.abs(dy)?(dx>0?0:2):(dy>0?1:3),next=E.neighbor(a,start,d);
  if(next<0)break;
  if(drag.t==='b')ui.preview[start]='b'+d;
  if(a.fixed[next]||drag.t==='b'&&g.layout[next]&&g.layout[next][0]!=='b')break;
  ui.preview[next]=drag.t==='b'?'b'+d:null;drag.k=next;
 }
 draw()
}
function finish(cancel=false){
 if(!drag)return;
 const {from}=drag,changes=ui.preview;
 drag=null;ui.preview={};
 if(!cancel){
  if(E.build(g,changes)){ping(375,.06);toastUntil=0;persist()}
  else if(Object.entries(changes).every(([k,v])=>(g.layout[k]||null)===v))tip(inspect(from));
  else{tip('超出预算，整段未铺设。先拆除不需要的设备。');ping(126)}
 }
 update();draw()
}
map.addEventListener('contextmenu',e=>e.preventDefault());
map.addEventListener('pointerdown',e=>{
 if(drag||!e.isPrimary||e.button>2||e.button===1)return;
 e.preventDefault();map.setPointerCapture(e.pointerId);ui.hover=locationAt(e);begin(ui.hover,e.button===2,e.pointerId)
});
map.addEventListener('pointermove',e=>{
 if(!g||!e.isPrimary)return;
 const k=locationAt(e);if(ui.hover===k)return;
 ui.hover=k;hint();
 if(drag?.id===e.pointerId)extend(k);
 else if(!running)draw()
});
map.addEventListener('pointerleave',()=>{ui.hover=-1;hint();if(!running)draw()});
map.addEventListener('pointerup',e=>{
 if(drag?.id===e.pointerId){extend(locationAt(e));finish()}
 if(e.pointerType==='touch'){ui.hover=-1;draw()}
});
for(const ev of ['pointercancel','lostpointercapture'])map.addEventListener(ev,e=>{if(drag?.id===e.pointerId)finish(true)});
function suspend(){finish(true);pause()}
for(const ev of ['blur','arcade-pause','pagehide'])window.addEventListener(ev,suspend);
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
window.addEventListener('keydown',e=>{
 if(!g||g.status!=='play'||document.hidden||paper.open||drag||e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||
 e.target.closest?.('#arcade-chat,input,textarea,select,dialog,[contenteditable=true]'))return;
 const code=e.code;
 if(code.startsWith('Arrow')){
  const d=['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].indexOf(code);
  if(d<0)return;
  const k=ui.hover<0?0:E.neighbor(E.spec(g),ui.hover,d);
  if(k>=0){ui.hover=k;map.focus({preventScroll:true});draw();tip(inspect(k))}
  e.preventDefault();return
 }
 if(e.repeat)return;
 if(code==='Enter'&&e.target===map&&ui.hover>=0){begin(ui.hover);finish()}
 else if(code==='Space')run();
 else if(code==='Escape'){pause();select('b')}
 else if(code==='KeyR')$('turn').click();
 else if(code==='KeyZ')$('undo').click();
 else if(code==='KeyT')select('rotate');
 else if(code==='KeyC')select('copy');
 else if(code==='KeyX')select('remove');
 else if(/^Digit[1-9]$/.test(code)&&E.spec(g).tools[+code[5]-1])select(E.spec(g).tools[+code[5]-1]);
 else return;
 e.preventDefault();
});
home()
})();
