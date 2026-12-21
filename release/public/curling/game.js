'use strict';
(()=>{
const E=window.Curling,R=window.Rink,$=id=>document.getElementById(id);
const T=E.Tour,A=E.Tactics,C=window.CurlingCoach;
const slots=['quick','league','match','local','puzzle'],memory={};
function read(key){try{return Object.hasOwn(memory,key)?memory[key]:localStorage.getItem('curling.'+key)}catch{$('storage').hidden=false;return memory[key]}}
function write(key,value){
 memory[key]=value;
 try{if(value)localStorage.setItem('curling.'+key,value);else localStorage.removeItem('curling.'+key)}
 catch{$('storage').hidden=false}
}
function progress(mode){const s=E.load(read(mode));return s?.mode===mode&&s.phase!=='done'?s:null}
function record(key){const n=Number(read(key));return Number.isSafeInteger(n)&&n>=0&&n<=999999?n:0}
let sound=read('sound')!=='off',audio;
function tone(hz,duration=.09,vol=.05,end=hz,type='sine'){
 if(!sound||!audio||audio.state!=='running')return;
 const osc=audio.createOscillator(),gain=audio.createGain(),at=audio.currentTime;
 osc.type=type;osc.frequency.setValueAtTime(hz,at);osc.frequency.exponentialRampToValueAtTime(end,at+duration);
 gain.gain.setValueAtTime(vol,at);gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
 osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(at+duration)
}
function unlock(){
 try{if(sound&&window.AudioContext){audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{})}}catch{}
}
document.addEventListener('pointerdown',unlock,{passive:true});
function audioLabel(){$('sound').textContent='音效　'+(sound?'开':'关')}
audioLabel();
$('sound').onclick=()=>{sound=!sound;write('sound',sound?'on':'off');audioLabel();unlock();tone(620)};
globalThis.window?.ArcadeSolo?.track?.('sport',()=>g);
let g=null,opts={},view='',motion=null,ghost=null,trails=[],phase='',speed=1,sweeping=false,drag=null;
let hitIndex=0,forecastAt=0;
let draft=null,choices=[],planning=null,cpuLine=null;
const archiveData=()=>C.clubData(read('club'));
const crests=[
 '',
 'M6 28 19 10 24 18 30 9 45 30 30 22 24 36 18 22Z',
 'M6 33 18 11 20 25 29 7 30 23 43 15 32 35 28 26 19 40 16 27Z',
 'M6 28Q12 9 30 12Q43 14 39 26Q31 18 24 24Q15 32 6 28M10 31Q22 35 28 28Q34 22 42 30Q24 44 10 31',
 'M9 11 20 17 30 17 41 11 35 32 25 41 15 32ZM14 23 22 30 22 26ZM36 23 28 26 28 30Z',
 'M25 8H41L29 21H40L14 43 21 28H9Z'
];
let wait=0,timer=0,carry=0,frame=0,last=0,notice='',comment='';
const active=on=>window.ArcadeSolo?.active(on);
const name=t=>E.teams[t?g.opponent:0];
const ai=()=>g.mode!=='local'&&E.turn(g)===1;
const title=mode=>E.modes[mode][0];
const puzzle=()=>g.mode==='puzzle';
function persist(){
 if(g&&g.phase!=='done'){
  const snapshot=E.save(g);if(E.load(snapshot))write(g.mode,snapshot)
 }
}
function suspend(){
 active(false);sweeping=false;drag=null;
 cancelAnimationFrame(frame);frame=0;
 $('throw').classList.remove('sweeping')
}
function modal(id,heading,html,buttons){
 suspend();view=id;
 $('home').inert=true;$('game').inert=true;document.querySelector('header').inert=true;
 $('overlay').hidden=false;
 $('panel').className=id;
 if(id==='result')buttons.push(['review','查看冰面']);
 $('panel').innerHTML='<h2 id="heading">'+heading+'</h2>'+html+'<div class="actions">'+buttons.map(([action,label,primary])=>'<button data-action="'+action+'" class="'+(primary?'primary':'')+'">'+label+'</button>').join('')+'</div>';
 $('panel').scrollTop=0
}
function close(){
 view='';$('home').inert=false;$('game').inert=false;document.querySelector('header').inert=false;
 $('overlay').hidden=true;$('panel').replaceChildren()
}
function home(){
 persist();suspend();close();g=null;phase='';motion=ghost=null;
 planning=cpuLine=draft=null;choices=[];
 $('home').hidden=false;$('game').hidden=$('pause').hidden=true;
 $('saves').innerHTML=slots.map(mode=>{
  const s=progress(mode);
  if(!s)return '';
  return '<button data-resume="'+mode+'">继续'+title(mode)+'<small>'+(mode==='league'?E.venues[s.stage]+' · ':'')+(mode==='puzzle'?'第 '+(s.puzzle+1)+' 题':s.totals.join(' ∶ ')+(s.phase==='upgrade'?' · 赛后训练':' · 第 '+(s.history.length+(s.phase==='aim'?1:0))+' 局'))+'</small></button>'
 }).join('');
 $('records').textContent='本机　单人胜场 '+record('wins')+'　·　联赛冠军 '+record('cups')+'　·　训练 '+solved()+'/6'
 $('archive').hidden=!archiveData().count
}
function solved(){return E.puzzles.filter((_,i)=>record('solved')&(1<<i)).length}
function group(key,list){
 return '<div class="options">'+list.map((obj,i)=>'<button data-opt="'+key+'" data-value="'+i+'" class="'+(i===opts[key]?'selected':'')+'">'+(obj.name||obj)+(obj.info?'<small>'+obj.info+'</small>':'')+'</button>').join('')+'</div>'
}
function setup(mode,replay){
 opts={mode,level:0,style:0,role:0,ice:0,puzzle:0};
 if(mode==='league'){
  opts.seed=replay?.seed??Math.floor(Math.random()*2**30);
  opts.level=replay?.level??0;
 }
 if(mode==='puzzle'){
  modal('puzzles','战术训练','<p>每题只投一壶。统一使用弧线手与标准冰，可无限重试。</p><div class="options grid">'+E.puzzles.map(([label],i)=>'<button data-action="p'+i+'">'+(i+1)+'　'+label+'<small>'+(record('solved')&1<<i?'已攻克':'待挑战')+'</small></button>').join('')+'</div>',[['home','返回']]);return
 }
 const league=mode==='league',local=mode==='local';
 let html='<p>'+({
  quick:'红队后手，双方各投 4 壶。全场只打一局，平分进入定点加赛。',
  match:'共打 4 局，每队每局 5 壶。得分方下局先投，空局保留后手。',
  league:'六队单循环，五站各打 3 局，前两名再争冠军。每队每局 4 壶，每场各有一次后手布阵机会。轮换首发控制疲劳，达成本站目标赚调度点。',
  local:'共用一台设备，蓝队先投。共 3 局，每局各投 4 壶，双方使用相同球员和冰面。'
 })[mode]+'</p>';
 if(league)html+=C.route(E.create('league',opts));
 if(!local)html+='<h3>对手难度</h3>'+group('level',E.levels);
 if(!local&&!league)html+='<h3>对手战术</h3>'+group('style',E.styles);
 html+='<h3>球员特长</h3>'+group('role',E.roles);
 if(!league)html+='<h3>冰面条件</h3>'+group('ice',E.ice);
 const saved=progress(mode);
 if(saved)html+='<p>重新开赛会覆盖此模式的原有进度。</p>';
 modal('setup',replay?'重走赛程':title(mode),html,[['home','返回'],['start',saved?'重新开赛':'开始比赛',!saved],...(saved?[['resume','继续比赛',true]]:[])])
}
function archive(){
 modal('archive','赛季档案',C.archive(archiveData()),[['home','返回'],['newseason','新赛季',true]])
}
function deployment(){
 const pos=view==='deploy'?$('panel').scrollTop:0;
 const first=!g.history.length;
 const label=g.hammer?'确认开局':draft.call?'使用布阵':'净冰开局';
 modal('deploy',E.venues[g.stage]+' · '+(first?'赛前部署':'第 '+(g.history.length+1)+' 局布阵'),
  C.deployment(g,draft),[['deploy',label,true],['home','保存并返回']]);
 $('panel').scrollTop=pos
}
function book(){
 if(!g||view||phase!=='aim'||puzzle())return;
 choices=A.suggestions(g);
 modal('book','战术板',C.notebook(g,choices),[['continue','返回瞄准',true],['card','记分卡']])
}
function help(){
 if(phase==='review'){summary();return}
 modal('help','投壶手册',`
 <h3>01　把壶送进圆心</h3>
 <p>红队是你，蓝队是对手。点冰面或拖动，自动估算到达该位置的线路和力度。虚线表示不擦冰、精准出手时的轨迹，金点是撞击处。遇到保护壶，先切强旋再点圆心。连续点「击打」可轮换对手目标，投线两侧箭头每次微调 1 厘米。左右以投壶前进方向为准。</p>
 <h3>02　定点与擦冰</h3>
 <p>点「开始投壶」，指针滑入绿色时再点「定点出手」。偏离越远，方向和力度误差越大。滑行中按住「擦冰」减少摩擦、拉直线路，松开停止，撞壶后锁定。滑行时的虚线会随擦冰更新，显示现在松手的预计结果。前段擦冰增程多，后段适合微调。</p>
 <h3>03　得分与后手</h3>
 <p>双方轮投。压到大圆就算入营。离圆心最近的队得分，比对方最近入营壶还近的每壶计 1 分，金边标记当前得分壶。得分队下局先投，空局不换。总分相同加赛，交换后手，各投一壶，圈外也量距，近者加 1 分，平则重来。</p>
 <h3>04　保护与出界</h3>
 <p>前 3 投不能把对方圆前且未入营的壶击出界，犯规则移除投掷壶并复位全场。擦边墙、完全越底线或没完全过前掷线会移除，投掷壶撞到场内壶可豁免前掷线。加赛、训练无保护。</p>
 <h3>05　快捷键</h3>
 <p>← → 微调投线，↑ ↓ 调力度，按住 Shift 加大步长。Q / E 改旋向，空格开始、定点、按住擦冰，Esc 暂停。比赛瞄准时按 T 打开战术板，点图试用示例线路。记分卡可回看本局投法。每投前后自动存档，刷新后从本壶出手前继续。</p>
 <h3>06　巡回联赛</h3>
 <p>每场双方各可在自己后手的常规局布阵一次。先手获得门卫，后手获得营内接应壶。净冰开局不消耗机会。首发每打完一站积累 1 级疲劳，轮休恢复 1 级。调度点可以在赛前更换双方冰面或恢复首发体力。目标只在常规局统计。完赛后可在档案重走赛程。</p>`,[['back',g?'回到暂停':'知道了',true]])
 window.ArcadeSolo?.guide?.('#heading');
}
function pause(){
 if(!g||view)return;
 if(g.phase!=='aim'){summary();return}
 persist();pausedMenu()
}
function pausedMenu(){
 modal('pause','比赛暂停','<p>'+title(g.mode)+'　·　'+(puzzle()?E.puzzles[g.puzzle][0]:name(0)+' '+g.totals.join(' ∶ ')+' '+name(1))+'</p><p>本页继续会保留当前动作。返回主菜单后可从这壶的投掷前续玩。</p>',[['continue','继续比赛',true],['card','记分卡'],['help','规则'],['home','返回主菜单']])
}
function stats(){
 let html='<div class="result"><span class="red">'+name(0)+'</span>　'+g.totals.join(' ∶ ')+'　<span class="blue">'+name(1)+'</span></div>';
 if(g.history.length){
  html+='<table><tr><th>局次</th><th>后手</th><th>赤隼</th><th>'+name(1)+'</th></tr>'+g.history.map((r,i)=>'<tr><td>'+(i>=E.modes[g.mode][1]?'加赛':i+1)+'</td><td>'+name(r.hammer)+'</td><td>'+(r.team===0?r.points:0)+'</td><td>'+(r.team===1?r.points:0)+'</td></tr>').join('')+'</table>'
 }
 html+=C.film(g);
 if(g.tour)html+=C.results(g);
 if(g.mode==='league'){
  html+='<h3>循环赛排名</h3><table><tr><th>名次</th><th>队伍</th><th>胜场</th><th>净分</th></tr>'+E.standings(g).map((r,i)=>'<tr class="'+(!r.id?'me':'')+'"><td>'+(i+1)+'</td><td>'+E.teams[r.id]+'</td><td>'+r.wins+'</td><td>'+r.diff+'</td></tr>').join('')+'</table><p>稳握 '+g.skills[0]+' 级　刷速 '+g.skills[1]+' 级　旋腕 '+g.skills[2]+' 级</p>'
 }
 return html
}
function detail(){
 const report=g.tour?'<br>疲劳 '+g.tour.fatigue[g.role]+' 级 · 调度 '+g.tour.tokens+' 点<br>后手布阵　'+g.tour.used.map((used,t)=>name(t)+(used?'已用':'可用')).join('　'):'';
 return '<p>'+E.roles[g.role].name+' · '+E.ice[g.ice].name+' · '+E.ice[g.ice].info+(g.mode==='local'||puzzle()?'':'<br>对手 '+name(1)+' · '+E.levels[g.level]+' · '+E.styles[g.style]+'<br>对手观察 · '+A.observations[A.scouting(g)])+report+'</p>'
}
function card(){
 if(phase==='review'){summary();return}
 persist();modal('card',puzzle()?E.puzzles[g.puzzle][0]:'记分卡',detail()+(puzzle()?'<p>'+E.puzzles[g.puzzle][1]+'</p>':stats()),[['continue','继续比赛',true],['home','返回主菜单']])
}
const hints=['选择占心。','直线，力度 49.3。','直线击打，力度调到 80。','强右旋后点击占心。','直线从中心向右微调 13 厘米，力度 86。','直线占心，力度 60。'];
function review(){
 close();suspend();phase='review';ghost=motion=null;
 $('playbook').hidden=true;
 $('controls').hidden=true;$('delivery').hidden=false;
 $('delivery').classList.add('info');
 const measured=E.score(g.board,g.extra);
 const distances=measured.order.map(s=>name(s.t)+' '+Math.round(E.dist(s)*100)+' cm');
 $('status').textContent='终局量距 · 金边表示得分壶';
 $('tip').textContent=notice;
 meter(distances.join('　')||'没有可计分的壶');
 $('throw').className='primary';$('throw').textContent='回到结算';$('throw').disabled=false;
 render()
}
function summary(){
 const win=g.winner===0;
 if(puzzle()){
  modal('result',win?'挑战成功':'再试一壶','<h3>'+E.puzzles[g.puzzle][0]+'</h3><p>'+E.puzzles[g.puzzle][1]+'</p><p>'+notice+'</p>'+(win?'<p>已攻克 '+solved()+' / 6</p>':'<details><summary>查看教练提示</summary><p>'+hints[g.puzzle]+' 在绿区定点，不擦冰。</p></details>'),[['retry','再投一次',!win],...(win&&g.puzzle<5?[['next','下一题',true]]:[]),['list','选题'],['home','主菜单']]);return
 }
 const last=g.history.at(-1);
 const message=(last.team<0?'空局':name(last.team)+'得 '+last.points+' 分')+(notice?'　·　'+notice:'');
 const html='<p>'+message+'</p>'+stats();
 if(g.phase==='end'){
  const extra=g.history.length>=E.modes[g.mode][1];
  modal('result','本局结束',html+'<p>'+(extra?'总分相同，各投一壶比距离，圈外也计。':'下一局后手 · '+name(last.team<0?g.hammer:1-last.team))+'</p>',[['advance',extra?'进入加赛':'下一局',true],['home','保存并返回']]);return
 }
 if(g.phase==='upgrade'){
  const next=structuredClone(g);E.advance(next,0);
  const earned=g.tour?.met?'目标完成，调度 +1。':'';
  modal('result',E.venues[g.stage]+'站 · '+(win?'胜利':'落败'),html+'<h3>下一站　'+E.venues[next.stage]+' / '+E.ice[next.ice].name+' / '+E.teams[next.opponent]+' · '+E.styles[next.style]+'</h3><p>'+earned+'选择一项训练，进入下一站。强化可叠加至赛季结束。</p>',[...E.perks.map((p,i)=>['upgrade'+i,p]),['home','保存并返回']]);return
 }
 const outcome=g.mode==='league'?(g.stage<5?'循环赛止步 · 第 '+(1+E.standings(g).findIndex(r=>!r.id))+' 名':win?'巡回联赛冠军':'巡回联赛亚军'):name(g.winner)+'获胜';
 modal('result',outcome,html,g.tour?[['newseason','新赛季',true],['repeat','重走赛程'],['home','主菜单']]:[['retry','再来一场',true],['home','主菜单']])
}

function scoreboard(){
 const q=E.quota(g),t=E.turn(g),p=puzzle();
 $('rivalmark').setAttribute('d',crests[g.opponent]);
 for(let i=0;i<=1;i++){
  const key=i?'blue':'red',count=q-Math.floor((g.throw+(i===g.hammer?0:1))/2);
  $(key+'name').textContent=name(i)+(!p&&i===g.hammer?' · 后手':'');
  $(key+'score').textContent=p?'':g.totals[i];
  $(key+'chips').innerHTML=p?'':Array.from({length:q},(_,k)=>'<i class="'+(k>=count?'spent':'')+'"></i>').join('')
 }
 $('series').textContent=g.mode==='league'?E.venues[g.stage]+' · '+E.styles[g.style]:title(g.mode);
 $('end').textContent=p?E.puzzles[g.puzzle][0]:g.extra?'定点加赛':'第 '+(g.history.length+(g.phase==='aim'?1:0))+' / '+E.modes[g.mode][1]+' 局';
 $('surface').textContent=E.ice[g.ice].name;
 const tally=E.score(g.board,g.extra);
 const live=tally.points?name(tally.team)+'暂得 '+tally.points+' 分 · '+Math.round(E.dist(tally.order[0])*100)+' cm':'暂无得分';
 $('readout').textContent=p?E.puzzles[g.puzzle][1]:live+(E.protectedTurn(g)?'　保护期':'')+'　'+E.ice[g.ice].name;
 const lastMove=g.log.at(-1);
 const lastCall=lastMove&&lastMove.intent?'上壶 '+A.labels[lastMove.kind]+' · '+A.plans[lastMove.intent]+'　':'';
 const goal=g.tour?(g.tour.met?'目标达成 · ':'本站目标 · ')+T.goals[g.tour.goal].name:'';
 const formation=g.tour?.call&&g.throw<2?T.formations[g.tour.call].name+'　':'';
 $('tip').textContent=formation+(ai()?(goal||'对手正在投壶，可切换播放速度。'):lastCall+(goal||'点冰面选落点 · 方向键微调 · 空格投壶'));
 $('speed').textContent='速度 ×'+speed;
 comment=p?'一壶挑战':name(t)+'第 '+(1+Math.floor(g.throw/2))+' 壶'+(g.throw===q*2-1?' · 最后一投':'')
}
function preview(){
 const a=g.aim;
 $('power').value=a.power;$('powerlabel').textContent=a.power.toFixed(1)+' %';
 $('aim').textContent='投线 '+(Math.abs(a.aim)<.005?'正中':(a.aim<0?'左':'右')+Math.round(Math.abs(a.aim)*100)+' cm');
 document.querySelectorAll('[data-spin]').forEach(b=>b.classList.toggle('selected',+b.dataset.spin===a.spin));
 ghost=E.simulate(g.board,a,E.turn(g),E.config(g),E.protectedTurn(g),0,true);
 $('status').textContent=comment+'　'+(ghost.foul?'保护区犯规，会复位':ghost.stone.out?'预计出界':ghost.touch?'预计碰撞':'点击冰面选落点');
 render()
}
function render(){R.render(g,ghost,motion,trails)}
function meter(msg,width=0,percent=50){
 $('metertext').textContent=msg;$('zone').style.width=width+'%';$('needle').style.left=percent+'%'
}
function layout(){
 const b=$('throw'),aim=phase==='aim';
 $('playbook').hidden=!aim||puzzle();
 $('controls').hidden=!aim;$('delivery').hidden=aim;
 b.className='primary';b.disabled=ai()||phase==='settle';
 $('delivery').classList.toggle('info',phase==='settle'||ai());
 if(phase==='settle'){
  b.textContent='判定中';meter(notice);$('status').textContent=notice
 }else if(ai()){
  const purpose=cpuLine?.intent||A.context(g).intent;
  const line=cpuLine?'　→　'+A.labels[cpuLine.kind]:'';
  b.textContent='对手投壶';meter(name(1)+' · '+A.plans[purpose]+line);$('status').textContent=comment+'　'+(phase==='bot'?'观察冰面':'投壶中')
 }else if(aim){
  b.textContent='开始投壶';preview()
 }else if(phase==='meter'){
  b.textContent='定点出手';$('status').textContent='指针到绿色区域时再按一次';
  $('tip').textContent='点击冰面可取消定点 · 指针可反复经过绿区';
  showMeter()
 }else{
  b.classList.add('sweep');showBrush();
  $('tip').textContent='擦冰会减小旋行并延长滑程，松开即可停止。'
 }
 render()
}
function begin(){
 close();$('game').hidden=$('pause').hidden=false;$('home').hidden=true;
 motion=ghost=null;timer=carry=hitIndex=0;trails=[];notice='';
 planning=cpuLine=draft=null;choices=[];
 $('playbook').hidden=true;
 R.resize(g);persist();
 if(g.phase!=='aim'){scoreboard();render();summary();return}
 if(g.tour?.call===null){
  phase='deploy';draft={role:g.role,staff:0,call:0};
  scoreboard();render();deployment();return
 }
 phase=ai()?'bot':'aim';wait=1.08;
 if(ai())planning=A.plan(g);
 scoreboard();layout();resume()
}
function resume(){
 close();active(g.phase==='aim');last=performance.now();
 if(phase!=='aim'&&!frame)frame=requestAnimationFrame(tick)
}
function launch(a){
 motion=E.launch(g.board,a,E.turn(g),E.config(g),E.protectedTurn(g));
 motion.intent=a.intent;
 motion.plan=a.brush||0;ghost=null;forecastAt=0;phase='slide';carry=0;sweeping=false;
 trails=motion.stones.map(()=>[]);
 tone(206,.19,.055,95);layout()
}
const pointer=()=>-Math.cos(timer*Math.PI/1.6);
function showMeter(){meter('指针进入绿区 → 定点出手',E.config(g).zone*100,50+50*pointer())}
function showBrush(){
 const m=motion,able=!m.touch&&!m.stone.out&&m.brush>0;
 $('throw').disabled=!able;
 $('throw').textContent=able?(sweeping?'擦冰中':'按住擦冰'):'滑行中';
 $('throw').classList.toggle('sweeping',sweeping&&able);
 const left=m.brush/m.cfg.brush*100;
 meter((able?'剩余擦冰 '+m.brush.toFixed(1)+' 秒':'擦冰结束')+'　·　'+Math.hypot(m.stone.vx,m.stone.vy).toFixed(2)+' 米/秒',left,50+left/2);
 $('status').textContent=notice+(m.touch?' · 已碰撞':'')
}
function trigger(){
 if(phase==='review'){summary();return}
 if(!g||view||ai())return;
 if(phase==='aim'){
  persist();phase='meter';timer=0;layout();tone(460);resume()
 }else if(phase==='meter'){
  const error=pointer(),c=E.config(g);
  notice=Math.abs(error)<=c.zone?'精准出手':error<0?'偏左 · 力度稍轻':'偏右 · 力度稍重';
  launch(E.release(g.aim,error,c))
 }
}
function settled(){
 const m=motion;
 const goalDone=g.tour?.met;
 notice=m.foul?'保护区犯规 · 已复位':m.stone.out?'投掷壶出界':(m.touch?'碰撞后':'落点')+'距心 '+Math.round(E.dist(m.stone)*100)+' 厘米';
 phase='settle';wait=1.24;motion=null;sweeping=false;ghost=null;
 E.finish(g,m);
 const lastMove=g.log.at(-1);
 if(lastMove){
  if(['safe','blank'].includes(lastMove.kind))notice=A.labels[lastMove.kind]+' · 保留场上局面';
  else if(!['out','foul'].includes(lastMove.kind))notice=A.labels[lastMove.kind]+' · '+notice;
 }
 if(!goalDone&&g.tour?.met){notice='完成目标 · '+T.goals[g.tour.goal].name+'　'+notice;wait=2.3}
 scoreboard();layout();
 if(g.phase!=='aim')active(false);
 if(g.phase==='done'){
  if(g.tour)write('club',JSON.stringify(C.addRecord(archiveData(),g)));
  write(g.mode,null);
  if(!g.winner){
   if(puzzle())write('solved',String(record('solved')|1<<g.puzzle));
   else if(g.mode!=='local'&&(g.mode!=='league'||g.stage===5)){
    write('wins',String(record('wins')+1));
    if(g.mode==='league')write('cups',String(record('cups')+1))
   }
  }
 }else persist();
 tone(g.phase==='aim'?360:690,.33,.06,g.phase==='aim'?380:1040);
}
function tick(now){
 frame=0;if(!g||view)return;
 const dt=Math.max(0,Math.min(.065,(now-last)*.001));last=now;
 if(phase==='meter'){timer+=dt;showMeter()}
 else if(phase==='bot'){
  wait-=dt*speed;
  if(planning){
   const deadline=performance.now()+5;
   for(let n=0;n<32;n++){
    const item=planning.next();
    if(item.done){cpuLine=item.value;planning=null;layout();break}
    if(performance.now()>=deadline)break
   }
  }
  if(wait<=0&&cpuLine)launch(cpuLine)
 }else if(phase==='slide'){
  carry+=dt*speed*(ai()?2.25:1.55);
  while(carry>=E.DT&&!motion.done){
   E.step(motion,ai()?motion.time<motion.plan:sweeping);carry-=E.DT;
   if(motion.hit>.04)tone(900,.11,.1,240,'triangle');
   if(motion.brushing&&Math.floor(motion.time*9)!==Math.floor((motion.time-E.DT)*9))tone(1750,.07,.012,600,'triangle');
   motion.stones.forEach((s,i)=>{
    const pts=trails[i];
    if(!s.out&&(s.vx||s.vy))pts.push([850+100*s.x,285+100*s.y]);
    if(pts.length>95)pts.shift()
   })
  }
  if(motion.done)settled();
  else{
   if(ai())$('status').textContent=comment+(motion.brushing?'　擦冰中':'　投壶中');
   else{
    if(motion.touch||motion.stone.out)ghost=null;
    else if(motion.time>=forecastAt){
     ghost=E.forecast(motion);forecastAt=motion.time+.095
    }
    showBrush()
   }
   render()
  }
 }else if(phase==='settle'){
  wait-=dt*speed;
  if(wait<=0){
   if(g.phase==='aim')begin();else summary();
   return
  }
 }
 if(!view&&phase!=='aim')frame=requestAnimationFrame(tick)
}
function setAim(values){
 if(phase!=='aim'||view)return;
 g.aim=E.shot({...g.aim,...values});preview()
}
function target(x,y){setAim(E.draw(x,y,g.aim.spin,E.config(g)))}
function aimAt(e){
 const p=R.point(e);
 if(p.x>=-6.2&&p.x<=2.3&&Math.abs(p.y)<2.4)target(p.x,p.y)
}
$('sheet').onpointerdown=e=>{
 if(view)return;
 if(phase==='meter'){
  cancelAnimationFrame(frame);frame=0;phase='aim';scoreboard();layout();return
 }
 if(phase!=='aim')return;
 drag=e.pointerId;$('sheet').setPointerCapture(drag);aimAt(e)
};
$('sheet').onpointermove=e=>{if(e.pointerId===drag)aimAt(e)};
$('sheet').onlostpointercapture=()=>{drag=null;persist()};
$('controls').onclick=e=>{
 const b=e.target.closest('button');if(!b||phase!=='aim')return;
 const {kind,power,spin,aim}=b.dataset;
 if(aim)setAim({aim:g.aim.aim+Number(aim)});
 if(power)setAim({power:g.aim.power+Number(power)});
 if(spin!==undefined){
  const p=ghost.stone;
  if(!ghost.touch&&!p.out&&g.aim.power<70)setAim(E.draw(p.x,p.y,+spin,E.config(g)));
  else setAim({spin:+spin})
 }
 if(kind==='draw')target(0,0);
 if(kind==='guard')target(-2.6,0);
 if(kind==='hit'){
  const targets=g.board.filter(s=>s.t!==E.turn(g)).sort((a,b)=>E.dist(a)-E.dist(b));
  if(targets.length){
   const target=targets[hitIndex++%targets.length];
   setAim(E.strike(target,g.aim.spin,E.config(g)));
   $('tip').textContent='击打目标 '+(targets.indexOf(target)+1)+' / '+targets.length+' · 再点「击打」切换 · 旋向和投线可微调'
  }else $('status').textContent='对手尚无场内壶，可先占心或掩护'
 }
 persist()
};
$('power').oninput=e=>setAim({power:Number(e.target.value)});
$('power').onchange=persist;
$('throw').onpointerdown=e=>{
 if(phase==='slide'&&!ai()&&!view){e.preventDefault();$('throw').setPointerCapture(e.pointerId);sweeping=true}
};
$('throw').onlostpointercapture=()=>{sweeping=false};
$('throw').oncontextmenu=e=>e.preventDefault();
$('throw').onclick=trigger;
$('speed').onclick=()=>{speed=speed===1?2:1;$('speed').textContent='速度 ×'+speed};
$('playbook').onclick=book;
$('archive').onclick=archive;
$('home').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.mode)setup(b.dataset.mode);
 if(b.dataset.resume){g=progress(b.dataset.resume);if(g)begin();else home()}
};
$('panel').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 const {action:a,opt,value}=b.dataset;
 if(opt){
  opts[opt]=+value;for(const item of b.parentNode.children)item.classList.toggle('selected',b===item);
  return
 }
 if(!a)return;
 if(a==='newseason'){home();setup('league');return}
 if(a==='repeat'){
  const replay={seed:g.seed,level:g.level};
  home();setup('league',replay);return
 }
 if(/^season\d$/.test(a)){
  const replay=archiveData().recent[Number(a.at(-1))];
  if(replay)setup('league',replay);
  return
 }
 if(view==='deploy'){
  if(a==='deploy'){if(T.open(g,draft))begin();return}
  if(/^(crew|staff|layout)\d$/.test(a)){
   const n=Number(a.at(-1));
   if(a.startsWith('crew'))draft.role=n;
   if(a.startsWith('staff'))draft.staff=n;
   if(a.startsWith('layout'))draft.call=n;
   if(draft.staff===2&&!g.tour.fatigue[draft.role])draft.staff=0;
   deployment();return
  }
 }
 if(view==='book'&&/^route\d$/.test(a)){
  const play=choices[Number(a.at(-1))];
  if(play){
   resume();setAim(play.a);persist();
   $('tip').textContent=A.labels[play.kind]+' · '+A.info[play.kind]
  }
  return
 }
 if(a==='review')review();
 if(a==='home')home();
 if(a==='start'||/^p\d$/.test(a)){
  if(a!=='start')opts.puzzle=Number(a.slice(1));
  g=E.create(opts.mode,opts);begin()
 }
 if(a==='resume'){g=progress(opts.mode);if(g)begin();else home()}
 if(a==='continue')resume();
 if(a==='card')card();
 if(a==='help')help();
 if(a==='back')g?pausedMenu():home();
 if(a==='advance'||a.startsWith('upgrade')){
  if(E.advance(g,Number(a.at(-1))))begin()
 }
 if(a==='retry'||a==='next'){
  g=E.create(g.mode,{role:g.role,ice:g.ice,style:g.style,level:g.level,puzzle:g.puzzle+(a==='next'?1:0)});begin()
 }
 if(a==='list'){home();setup('puzzle')}
};
$('pause').onclick=pause;$('help').onclick=help;$('card').onclick=card;
function ignored(e){return e.isComposing||e.altKey||e.metaKey||e.ctrlKey||e.target.closest?.('input,textarea,select,#arcade-chat,[contenteditable],dialog')}
window.addEventListener('keydown',e=>{
 if(ignored(e))return;
 if(e.code==='Escape'&&!e.repeat){
  if(!view)pause();
  else if(['pause','card','book'].includes(view))resume();
  else if(view==='help'&&g)pausedMenu();
  else if(!g)home();
  return
 }
 if(view||!g||phase==='settle'||phase==='review'||ai())return;
 if(e.code==='KeyT'&&!e.repeat){book();return}
 if(e.code==='Space'){
  e.preventDefault();if(e.repeat)return;
  unlock();if(phase==='slide')sweeping=true;else trigger();return
 }
 if(phase!=='aim')return;
 const k=e.shiftKey?10:1;
 switch(e.code){
  case 'ArrowLeft':setAim({aim:g.aim.aim-.01*k});break;
  case 'ArrowRight':setAim({aim:g.aim.aim+.01*k});break;
  case 'ArrowUp':setAim({power:g.aim.power+.1*k});break;
  case 'ArrowDown':setAim({power:g.aim.power-.1*k});break;
  case 'KeyQ':case 'KeyE':{
   const spin=g.aim.spin+(e.code==='KeyQ'?-1:1);
   document.querySelector('[data-spin="'+spin+'"]')?.click();break
  }
  default:return
 }
 e.preventDefault()
});
window.addEventListener('keyup',e=>{if(e.code==='Space')sweeping=false});
window.addEventListener('blur',pause);
window.addEventListener('arcade-pause',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('pagehide',persist);
new ResizeObserver(()=>{if(g){R.resize(g);render()}}).observe($('arena'));
home()
})();
