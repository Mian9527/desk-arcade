'use strict';
(()=>{
const E=TinyVault,G=E.growth,D=VaultData,art=DungeonPaint,$=s=>document.querySelector(s);
const home=$('#home'),play=$('#play'),modal=$('#modal'),shade=$('#shade'),pad=$('#pad'),canvas=$('#board');
const read=(key,fallback='')=>{try{return localStorage.getItem(key)??fallback}catch{return fallback}};
const write=(key,data)=>{try{localStorage.setItem(key,data);return true}catch{return false}};
const RUN='arcade2.dungeon.run.v2',INFINITE='arcade2.dungeon.endless.v3',LAST='arcade2.dungeon.last',BEST='arcade2.dungeon.book.v2';
const book={cleared:[],best:0,wins:0,hardWins:0,trials:[],bosses:[],times:[0,0,0,0],records:[0,0,0,0]};
try{
  const b=JSON.parse(read(BEST,'{}'));
  for(const k of ['times','records'])book[k]=book[k].map((v,i)=>Number.isFinite(b[k]?.[i])&&b[k][i]>0?b[k][i]:0);
  for(const k of ['best','wins','hardWins'])if(Number.isFinite(b[k])&&b[k]>0)book[k]=b[k];
  for(const [k,ids] of [['cleared',Object.keys(D.weapons)],['trials',Object.keys(D.trials)],['bosses',D.bosses]]){
    if(Array.isArray(b[k]))book[k]=ids.filter(id=>b[k].includes(id));
  }
}catch{}
const saveKey=infinite=>infinite?INFINITE:RUN;
const slot=infinite=>{const g=E.restore(read(saveKey(infinite)));return g?.endless===infinite?g:null};
let endless=read(LAST)==='infinite'&&!!slot(true),difficultyId=0,guideIndex=0;
let saved=null,game=null,screen='home',muted=read('arcade2.dungeon.sound','off')!=='on',view='sword',page='controls',paused=false;
let toastTimer=0,clock=0,last=0,bank=0,checkpoint=0,keyboard=new Set(),point=null,dash=false,cast=false,previous='',over=false;
const symbols={
  crown:'M3 7l5 5 4-8 4 8 5-5-2 12H5L3 7zm3 9h12',
  infinity:'M12 12C7 5 2 6 2 12s5 7 10 0 10-6 10 0-5 7-10 0z',
  hive:'M12 2l9 5v10l-9 5-9-5V7zm0 6 4 2v4l-4 2-4-2v-4z',
  gear:'M10 2h4l1 3 3 1 3 4-2 2 2 3-3 4h-3l-1 3h-4l-1-3H6l-3-4 2-3-2-2 3-4 3-1zm2 6a4 4 0 1 0 .1 0',
  music:'M9 17V6l11-3v11M9 9l11-3M9 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0m11-3a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  void:'M13 12a2 2 0 1 1-3-2 4 4 0 1 1 3 7 6 6 0 0 1-7-8 8 8 0 1 1 14 7M2 8q-2 13 12 14',
  paw:'M7 13q5-6 10 0l3 5q0 4-5 2l-3-1-3 1q-5 2-5-2zM6 7a2 3 0 1 1-4 0 2 3 0 0 1 4 0m8-2a2 3 0 1 1-4 0 2 3 0 0 1 4 0m8 2a2 3 0 1 1-4 0 2 3 0 0 1 4 0',
  tower:'M4 21h16M6 21V11l-2-2V4h3v3h3V4h4v3h3V4h3v5l-2 2v10M6 12h12M10 21v-5h4v5',
  sword:'M5 19 19 5 21 3 20 9 9 20M4 13l7 7M3 21l3-3M5 4l4 1 3 3-3 3-4-4zM14 15l6 6M13 19l6-6',
  book:'M12 6Q6 3 2 5v15q5-2 10 1 5-3 10-1V5q-4-2-10 1v15M6 9h2m-2 4h2m8-4h2m-2 4h2',
  back:'M20 12H4m7-7-7 7 7 7',close:'M5 5l14 14M5 19 19 5',
  note:'M19 13v7H4V5h7m-3 11 1-4 10-10 3 3-10 10z',
  sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q6 7 0 14',
  mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
  pause:'M5 4h4v16H5zM15 4h4v16h-4z',go:'M6 3l14 9-14 9z',
  repeat:'M4 7a9 9 0 1 1-1 9M4 2v6h6',
  ice:'M12 2v20M3 7l18 10M3 17 21 7M8 4l4 3 4-3M8 20l4-3 4 3M3 11l4-2V5M17 19v-4l4-2',
  fire:'M12 22C1 22 3 11 8 8q-1 4 2 5C9 9 14 7 12 2q8 5 6 11l3-2c1 6-3 11-9 11zM11 21q-2-2 2-6 4 4 1 6',
  star:'M12 2l3.1 6.4L22 10l-5 5 .9 7-5.9-3.6L6 22l1-7-5-5 7-1.6z',
  bolt:'M14 2 4 14h7l-1 8 10-13h-8z',
  wind:'M2 9h11q6 0 4-4t-6 0M3 13h16q5 0 3-4M6 17h8q4 0 2 3t-4 0',
  sun:'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 2v20M2 12h20M5 5l14 14M19 5 5 19',
  heart:'M12 21 4 13C-2 6 7 1 12 7c5-6 14-1 8 6z',
  shield:'M12 2l8 4v6q-1 6-8 10-7-4-8-10V6zM8 12l3 3 5-6',
  wing:'M3 20C3 12 8 5 22 3l-2 6-6 2 4 1-4 4-6 1 2 2-5 2z',
  focus:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 2v5m0 10v5M2 12h5m10 0h5M11 12h2',
  boot:'M7 3h10l-3 10 6 3v4H3l2-7zM6 7h9m-9 4h8M3 17h17',
  burst:'M12 2v4m0 12v4M2 12h4m12 0h4M4 4l4 4m8 8 4 4M4 20l4-4m8-8 4-4M9 12l3-3 3 3-3 3z',
  ring:'M12 8a7 7 0 1 0 .1 0M8 5l2-3h4l2 3-4 4z',
  thorn:'M5 20Q4 8 20 3q2 16-15 17zm-2 2L15 9M4 12H1m6-5L5 4m8 15 2 3m3-7 4 2',
  drop:'M12 2Q3 13 6 18q6 7 12 0 3-5-6-16z',
  dash:'M3 6h4m-6 5h6m-4 5h4M9 4l7 8-7 8M15 4l7 8-7 8'
};
const ic=k=>'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[k]+'"/></svg>';
const act=(a,title,cl='',extra='')=>'<button class="'+cl+'" data-act="'+a+'" '+extra+'>'+title+'</button>';
const sprite=(index,weapon=false,cls='')=>{
  const [file,i,cols]=D.atlas(index,weapon);
  const x=cols===1?0:100*(i%cols)/(cols-1);
  return '<i aria-hidden="true" class="'+(weapon?'weapon':'sprite')+' '+cls+'" style="--x:'+x+'%;--y:'+Math.floor(i/cols)*50+'%;background-image:url(art/'+file+'.webp);background-size:'+cols*100+'% 300%"></i>';
};
const arm=(k,cls='')=>sprite(D.weapons[k].icon,true,cls);
const clockText=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const entry=(icon,title,sub='',tone='var(--gold)')=>'<div class="entry" style="--tone:'+tone+'">'+icon+'<div><b>'+title+'</b>'+sub+'</div></div>';
const row=s=>'<div class="row">'+s+'</div>';
const note=s=>'<div class="notice">'+s+'</div>';
let audio;
function sound(kind){
  if(muted||document.hidden||!pad.hidden)return;
  try{
    audio??=new AudioContext();
    if(audio.state==='suspended')audio.resume();
    const notes={cast:[440,659,880,988],charged:[784,1046],lit:[932,1175],hit:[248],attack:[330],pick:[870],pop:[184,119],ouch:[162,92],dash:[421,714],level:[522,659,784,1046],win:[392,523,659,783,1046,1318],lose:[392,329,262,196],click:[620],chest:[524,784,987]}[kind]||[440];
    notes.forEach((f,i)=>{
      const t=audio.currentTime+i*.087,o=audio.createOscillator(),v=audio.createGain();
      o.type=kind==='ouch'?'sawtooth':'triangle';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*(kind==='attack'?.32:.95),t+.1);
      v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(kind==='attack'?.054:.135,t+.012);v.gain.exponentialRampToValueAtTime(.0001,t+.195);
      o.connect(v);v.connect(audio.destination);o.start(t);o.stop(t+.21);
    });
  }catch{}
}
function soundUI(){
  for(const el of document.querySelectorAll('[data-act="sound"]')){
    const title=muted?'开启音效':'关闭音效';el.innerHTML=ic(muted?'mute':'sound');el.title=title;el.setAttribute('aria-label',title);
  }
}
$('#top a').insertAdjacentHTML('afterbegin',ic('back'));
for(const b of document.querySelectorAll('[data-act="note"]'))b.innerHTML=ic('note')+(b.closest('nav')?'随手记 <kbd>B</kbd>':'');
for(const [k,n] of [['armory','sword'],['guide','book'],['pause','pause']])$('[data-act="'+k+'"]').insertAdjacentHTML('afterbegin',ic(n));
$('#dash').insertAdjacentHTML('afterbegin',ic('dash'));
$('.dust').innerHTML=Array.from({length:39},()=>'<i style="--s:'+(2+3*Math.random())+'px;--x:'+100*Math.random()+'%;--t:-'+Math.random()*16+'s;--d:'+(7+8*Math.random())+'s"></i>').join('');
soundUI();
function dialog(id,title,html,close=false,narrow=false){
  screen=id;shade.hidden=false;home.inert=play.inert=$('#top').inert=true;
  modal.dataset.screen=id;modal.className=narrow?'narrow':'';
  modal.innerHTML='<div class="sheetHeading">'+(close?act('close',ic('close'),'close','aria-label="返回"'):'')+'<h2 id="title">'+title+'</h2></div>'+html;
  modal.scrollTop=0;soundUI();resetInput();
}
function dismiss(){
  screen='';shade.hidden=true;modal.innerHTML='';
  home.inert=play.inert=$('#top').inert=false;last=0;bank=0;resetInput();
}
function menu(){
  dismiss();screen='home';paused=false;game=null;
  const slots=[slot(false),slot(true)];
  saved=slots[+endless];home.hidden=$('#top').hidden=false;play.hidden=true;
  if(saved)difficultyId=saved.difficulty;
  home.classList.toggle('endless',endless);home.classList.toggle('hasSave',!!saved);
  $('#gameMode').innerHTML=['十层冒险','无尽模式'].map((s,i)=>act('run-'+i,ic(i?'infinity':'tower')+s+(slots[i]?'<i></i>':''),i===+endless?'selected':'','aria-pressed="'+(i===+endless)+'"')).join('');
  $('#continue').hidden=!saved;$('#continue').innerHTML=saved?ic('go')+'继续第 '+saved.floor+' 层 · '+E.rules(saved).name:''; 
  $('#start').className=saved?'wide':'gold wide';
  $('#start').innerHTML=ic(endless?'infinity':'sword')+(saved?'新冒险':endless?'挑战无尽':'开始冒险');
  const rec=$('#bestFloor'),high=Math.max(...book.records);
  rec.hidden=!(endless&&high);rec.textContent='最高到达第 '+high+' 层';
  announce();
}
function newRun(id){
  game=E.init(crypto.getRandomValues(new Uint32Array(1))[0],difficultyId,endless);paused=false;over=false;
  if(id){E.begin(game,id);openBoard()}else rewards();
}
function resetConfirm(id){
  if(saved&&screen!=='won'&&screen!=='lost'){
    pending=id;
    dialog('replace','开始新冒险',note((endless?'无尽模式':'十层冒险')+' · '+E.rules(saved).name+' 第 '+saved.floor+' 层的进度将被替换。')+row(act('close','返回')+act('new','开始新局','gold')),true,true);
  }else newRun(id);
}
let pending;
function difficulty(){
  const mode=D.difficulties[difficultyId],record=endless?book.records[difficultyId]:book.times[difficultyId];
  const info=record?(endless?'最高 '+record+' 层':'最快 '+clockText(record)):'';
  return '<div class="challenge" style="--rank:'+mode.color+'"><div class="tabs tiers" role="group" aria-label="难度">'+
    D.difficulties.map((v,i)=>act('mode'+i,v.name,i===difficultyId?'active':'','aria-pressed="'+(i===difficultyId)+'"')).join('')+'</div>'+
    '<div class="ranknote">'+(info?'<b>'+info+'</b>':'')+mode.desc+'</div></div>';
}
function card(i,color,artwork,tag,name,desc,more=''){
  return '<button class="card" data-act="choose'+i+'" style="--tone:'+color+'" aria-label="选择'+name+'"><kbd>'+(i+1)+'</kbd>'+artwork+
    '<small>'+tag+'</small><b>'+name+'</b><span class="sub">'+desc+'</span>'+more+'</button>';
}
const abilityDescription=(id,n)=>G.describe(id,n);
const pct=n=>Number((100*n).toFixed(1))+'%';
const combat=(g,gear=g.gear)=>({
  武器伤害:pct(G.weapon(g)*G.damage(g,0,gear)-1),
  攻击速度:pct(G.speed(g,E.bonusSpeed(g),gear)-1),
  暴击率:pct(G.crit(g,gear)),
  护甲减伤:pct(G.armor(g,gear)),
  移速:pct(G.move(g,gear)-1),
  拾取距离:G.collect(g,gear)
});
function characterBar(){
  const need=E.need(game),xp=game.p.xp;
  return '<div class="levelbar"><b>等级 '+game.p.lv+'</b><span class="gauge"><i style="width:'+Math.min(100,100*xp/need)+'%"></i><b>经验 '+xp+' / '+need+'</b></span><b>'+ic('star')+'成长点 '+game.points+'</b><span>技能 '+Object.keys(game.ability).length+(Object.keys(game.ability).length>G.limit?'':' / '+G.limit)+'</span></div>';
}
function training(i,id){
  const stat=G.isAttr(id),[name,,sym,col]=(stat?G.attrs:D.skills)[id],cost=G.price(game,id),old=cost-1;
  const left=cost-game.points,pinned=game.pin===id;
  const tag=(stat?'属性':old?'技能升级':'新技能')+' · '+(old?old+' → ':'')+cost+' 级';
  const desc=stat?G.attribute(id,cost):G.describe(id,cost,true);
  const label=left>0?'预留 · 还差 '+left+' 点':(old?'升级':stat?'加点':'学习')+' · 消耗 '+cost+' 点';
  const bar='<span class="cost '+(left>0?'later':'')+'"><i>'+Array.from({length:cost},(_,j)=>'<u class="'+(j<game.points?'fill':'')+'"></u>').join('')+'</i><span>'+label+'</span></span>';
  return card(i,col,'<span class="articon">'+ic(sym)+'</span>',(pinned?'已预留 · ':'')+tag,name,desc,bar);
}
function changeLine(label,before,after,unit=''){
  const difference=Number((after-before).toFixed(2));
  return '<span>'+label+'<b>'+before+unit+' → '+after+unit+'</b><i class="'+(difference>0?'gain':difference<0?'lose':'')+'">'+(difference>0?'+':'')+difference+unit+'</i></span>';
}
function compareArm(w){
  const old=D.weapons[game.weapon],rate=weapon=>Number((G.speed(game)/weapon.cd).toFixed(2));
  return '<span class="swap"><b>'+arm(old.id)+'当前 · '+old.name+'</b>'+
    changeLine('基础伤害',old.damage,w.damage)+changeLine('每秒出手',rate(old),rate(w))+changeLine('距离',old.range,w.range)+
    '<small>'+(old.group===w.group?'保留绝技 · '+D.arts[old.group].name:'绝技　'+D.arts[old.group].name+' → '+D.arts[w.group].name)+'</small></span>';
}
function compareGear(id){
  const slot=D.gear[id][1],oldId=game.gear[slot],old=D.gear[oldId];
  const before=combat(game),after=combat(game,{...game.gear,[slot]:id});
  const diffs=Object.keys(before).filter(k=>before[k]!==after[k]).map(k=>changeLine(k,parseFloat(before[k]),parseFloat(after[k]),k==='拾取距离'?'':'%')).join('');
  return '<span class="swap"><b>'+(old?ic(old[3])+'当前 · '+old[0]:'当前 · 空位')+'</b>'+
   (old?'<small class="old">'+(oldId==='soul'&&game.revived?'本局复生已用完。':old[2])+'</small>':'<small>可直接装备</small>')+diffs+'</span>';
}
function profile(){
  const g=game;
  const pairs={...combat(g),'暴击伤害':pct(G.critPower(g)),'每秒出手':(G.speed(g,E.bonusSpeed(g))/D.weapons[g.weapon].cd).toFixed(2)};
  return '<div class="metrics">'+Object.entries(pairs).map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')+'</div>'+
    '<div class="detailGrid upgrades">'+Object.entries(G.attrs).map(([id,a])=>entry(ic(a[2]),a[0]+'　'+G.rank(g,id)+' / '+G.max(id),a[1]+' +'+G.attr(g,id)+a[4],a[3])).join('')+'</div>';
}
let pauseTab='overview';
function pauseView(){
  const tab=navTabs([['overview','人物属性'],['skills','技能 '+Object.keys(game.ability).length],['equipment','装备与试炼']],pauseTab,'pause-','pauseTabs');
  const powers=Object.entries(game.ability).map(([id,n])=>{
    const [name,,sym,color,max]=D.skills[id];return entry(ic(sym),name+' '+n+' 级'+(n===max?' · 满级':''),G.describe(id,n),color)
  }).join('');
  const panel=pauseTab==='overview'?profile():pauseTab==='equipment'?inventory():powers?'<div class="detailGrid">'+powers+'</div>':note('升级后可学习技能');
  dialog('pause','已暂停',note(E.rules(game).name+' · '+floorLabel(game)+' · '+D.areas[game.area][0]+(game.affix?'　'+D.affixes[game.affix].join(' · '):''))+
    characterBar()+tab+panel+row(act('sound','','compact')+act('menu','保存并返回')+act('resume',ic('go')+'继续战斗','gold')),true);
}
function rewards(){
  const {phase,choices,p}=game;
  const titles={start:'选择初始武器',skill:'选择成长',chest:'战利品',route:'选择下一层'};
  const intro=phase==='start'?difficulty():phase==='skill'?characterBar():phase==='chest'?note(sprite(7,false,'mini')+' 第 '+game.floor+' 层已通过　生命 '+p.hp+' / '+p.max):
    note('第 '+(game.floor+1)+' 层'+(game.floor===2?' · 武器觉醒 ':E.bossFloor(game.floor+1)?' · 首领战':'')+(game.floor===2?'<b>'+D.weapons[game.weapon].awaken+'</b>':''));
  const content=choices.map((id,i)=>{
    if(phase==='route'){
      const area=id.area,[name,desc,list,color]=D.areas[area],boss=E.bossFloor(game.floor+1);
      const scene='<div class="roompic" style="'+art.roomCSS(area)+'">'+(boss?sprite(D.foes[area][1],false,'big'):list.split(' ').slice(0,2).map(k=>sprite(D.foes[k][1])).join(''))+'</div>';
      const trial=D.trials[id.trial];
      const task=trial?'<span class="quest" style="--t:'+trial.color+'">'+ic(trial.sym)+'<span>'+trial.hint+'<small>完成后 · '+trial.reward+'</small></span></span>':'';
      return card(i,color,scene,boss?D.foes[area][0]:trial?'可选试炼':'常规路线',name,desc,(id.affix?'<em class="curse">'+D.affixes[id.affix][0]+' · '+D.affixes[id.affix][1]+'</em>':'')+'<strong>进入时 · '+D.rewards[id.bonus]+'</strong>'+task);
    }
    const icon=s=>'<span class="articon">'+s+'</span>';
    if(phase==='skill')return training(i,id);
    if(D.weapons[id]){
      const w=D.weapons[id];
      return card(i,w.color,icon(arm(id)),(phase==='chest'?'换武器 · ':'')+w.group+' · '+D.arts[w.group].name,w.name,w.desc+(phase==='chest'&&E.awakened(game)?' '+w.awaken:''),
        phase==='chest'?compareArm(w):'');
    }
    const [name,slot,desc,sym,color]=D.gear[id];
    return card(i,color,icon(ic(sym)),D.slots[slot],name,desc,compareGear(id));
  }).join('');
  const starter=phase==='start'?Object.values(game.gear)[0]:'';
  const extra=phase==='skill'?(choices.some(id=>G.price(game,id)>game.points)?note('预留不扣点，下次升级保留这张卡。'):''):phase==='chest'&&E.bossFloor(game.floor)?note('<b>'+D.foes[game.area][0]+' 已击败</b>　换牌 +1 · 能量 +35'):starter?note(ic(D.gear[starter][3])+'随身装备 <b>'+D.gear[starter][0]+'</b>'+D.gear[starter][2]):
    phase==='chest'&&game.trial?note(game.trial.done?'试炼完成 · '+D.trials[game.trial.id].reward:'试炼未完成，仍可继续下一层'):'';
  const tools=phase==='route'?'':phase==='chest'?row(act('rest',ic('heart')+(game.ability.rest?'休整 · 回复 22 点生命，补满能量'+(game.bonusLife<96?'，上限 +'+Math.min(96-game.bonusLife,G.value(game,'rest')):''):'放弃战利品，恢复 22 点生命'))):
    row((phase==='start'?act('armory',ic('sword')+'武器库'):act('savePoint',ic('star')+'保留点数'))+act('roll',ic('repeat')+'换一批 · '+game.rerolls,'',game.rerolls?'':'disabled'));
  dialog(phase,titles[phase],intro+'<div class="cards '+(choices.length===4?'four':choices.length===2?'two':choices.length===1?'one':'')+'">'+content+'</div>'+extra+tools,phase==='start',choices.length===1);
}
let fromStart=false;
function navTabs(items,selected,prefix,cls='',label='分类'){
  return '<div class="tabs '+cls+'" role="group" aria-label="'+label+'">'+items.map(([id,name])=>act(prefix+id,name,id===selected?'active':'','aria-pressed="'+(id===selected)+'"')).join('')+'</div>';
}
function armory(){
  const w=D.weapons[view];
  const category=navTabs(D.groups.map((name,i)=>[i,name]),D.groups.indexOf(w.group),'group-','weapontabs','武器类别');
  const tiles=D.arms.filter(item=>item.group===w.group).map(item=>act('view-'+item.id,arm(item.id)+item.name+(book.cleared.includes(item.id)?'<span class="won">★</span>':''),'tile'+(item.id===view?' active':''),'style="--tone:'+item.color+'" aria-pressed="'+(item.id===view)+'"')).join('');
  dialog('armory','武器库',difficulty()+'<div class="toolsline">通关武器 <b>'+book.cleared.length+' / '+D.arms.length+'</b>首领 <b>'+book.bosses.length+' / '+D.bosses.length+'</b>试炼 <b>'+book.trials.length+' / '+Object.keys(D.trials).length+'</b></div>'+category+'<div class="book">'+tiles+'</div>'+
    '<div class="bookdetail" style="--tone:'+w.color+'"><b>'+w.name+'</b><p class="sub">'+w.desc+'</p><p class="fine">第 3 层觉醒 · '+w.awaken+'</p><p class="sub">绝技「'+D.arts[w.group].name+'」'+D.arts[w.group].desc+'</p></div>'+
    row(act('equip','携带出发','gold')),true);
}
function guide(){
  const tabs=[['controls','操作'],['arts','绝技'],['skills','技能 100'],['monsters','怪物 30'],['bosses','首领 10'],['floors','关卡 16']];
  let content=navTabs(tabs,page,'page-','guideTabs','手册');
  if(page==='controls'){
    content+='<div class="stack controls">'+entry(ic('wind'),'移动与自动攻击','用方向键、WASD、鼠标或摇杆移动。大黄会自动攻击最近的敌人。')+
    entry(ic('dash'),'冲刺躲避','按空格、鼠标右键或点冲刺，沿移动方向短暂无敌。')+
    entry(ic('burst'),'主动绝技','战斗中持续蓄能，打怪加快蓄能。满能后按 E 或点亮起的绝技。换武器时保留能量。')+
    entry(ic('tower'),'十层冒险','升级选技能，清场拿战利品。第 3 层武器觉醒，第 5、10 层挑战不同首领。试炼可选，完成后获得加成。')+
    entry(ic('infinity'),'无尽模式','每 5 层一场首领战。第 11 层起普通关卡带异变，敌人持续变强。每档难度单独记录最高层。')+
    entry(ic('star'),'成长点','升级获得 1 点。技能上限 3 级，人物属性上限 5 级，升到几级就花几点。点数不足时能预留一张卡。')+
    entry(ic('book'),'选卡与存档','按 1 至 4 选卡，Esc 暂停，B 切换随手记。每局可学 8 种技能，已学技能只会出现升级卡。')+'</div>';
  }else if(page==='arts'){
    content+='<div class="detailGrid guideEntries">'+Object.entries(D.arts).map(([group,a])=>entry(ic(a.sym),group+' · '+a.name,a.desc,a.color)).join('')+'</div>';
  }else{
    const skills=page==='skills',monster=page==='monsters',boss=page==='bosses';
    const list=skills?Object.keys(D.schools):monster?D.monsters:boss?D.bosses:D.stages;
    const size=monster?10:boss?5:8;
    const sections=skills?list:Array.from({length:Math.ceil(list.length/size)},(_,i)=>(i*size+1)+' – '+Math.min(list.length,(i+1)*size));
    const selection=skills?D.schools[list[guideIndex]]:list.slice(guideIndex*size,(guideIndex+1)*size);
    content+=navTabs(sections.map((v,i)=>[i,v]),guideIndex,'guide-',skills?'schoolTabs':'collectionTabs');
    content+='<div class="detailGrid guideEntries '+(boss?'bossList':page==='floors'?'mapList':'')+'">'+selection.map(id=>{
      if(skills){
        const [name,,sym,color,max]=D.skills[id];
        return entry(ic(sym),name+(max>1?'<small>最多 '+max+' 级</small>':''),abilityDescription(id,1),color);
      }
      if(monster||boss){
        const f=D.foes[id],won=boss&&book.bosses.includes(id);
        return entry(sprite(f[1]),f[0]+(won?' ★':'')+(boss?'<small>'+D.areas[id][0]+'</small>':''),f[7],f[6]);
      }
      const a=D.areas[id];
      return entry('<i class="mapThumb" style="'+art.roomCSS(id)+'"></i>',a[0],a[1],a[3]);
    }).join('')+'</div>';
  }
  dialog('guide','冒险手册',content,true);
}
function inventory(full=true){
  const w=D.weapons[game.weapon];
  return '<div class="detailGrid">'+entry(arm(w.id),w.name+(E.awakened(game)?' · 觉醒':''),E.awakened(game)?w.awaken:w.desc)+
    (full?entry(ic(E.art(game).sym),E.art(game).name,E.art(game).desc,E.art(game).color):'')+
    game.completed.map(id=>{const t=D.trials[id];return entry(ic(t.sym),t.name,t.reward,t.color)}).join('')+
    Object.values(game.gear).map(id=>{const [n,,s,k,c]=D.gear[id];return entry(ic(k),n,id==='soul'&&game.revived?'本局已经复生过。':s,c)}).join('')+
    '</div>';
}
function pause(){
  if(!game||game.phase!=='play'||paused)return;
  paused=true;persist();announce();
  pauseTab='overview';pauseView();
}
function resume(){paused=false;dismiss();announce()}
function floorLabel(g){return g.endless?'无尽 '+g.floor+' 层':g.floor+' / '+D.goal}
function end(){
  const win=game.phase==='won',id=game.difficulty;
  if(!over){
    over=true;write(saveKey(game.endless),'');saved=null;
    if(win){
      if(!book.cleared.includes(game.weapon))book.cleared.push(game.weapon);
      book.wins++;if(game.hard)book.hardWins++;
      if(!book.times[id]||book.times[id]>game.time)book.times[id]=game.time;
    }
    if(game.endless)book.records[id]=Math.max(book.records[id],game.floor);
    write(BEST,JSON.stringify(book));
    sound(win?'win':'lose');
  }
  const stat=(n,x)=>'<div><b>'+x+'</b>'+n+'</div>';
  const last=E.bossFloor(game.floor)?game.area:D.areas[game.area][2].split(' ')[0];
  dialog(game.phase,win?'地城征服者':game.endless?'无尽挑战结束':'冒险结束',sprite(win?7:D.foes[last][1],false,'result')+
    '<div class="record">'+stat('到达层数',game.endless?game.floor:floorLabel(game))+stat('击败',game.kills)+stat('最高连击',game.topCombo)+stat('用时',clockText(game.time))+'</div>'+
    note(E.rules(game).name+' · '+D.areas[game.area][0]+(win?'　击败了 '+D.foes[game.area][0]:''))+
    (win?note('累计通关 '+book.wins+' 次 · 本难度最快 '+clockText(book.times[id])):game.endless?note('本难度最高 '+book.records[id]+' 层 · 击败首领 '+game.growth.bossKills+' 位'):'')+
    inventory(false)+row(act('menu','返回主页')+act('again','再来一局','gold')),false,true);
}
function showToast(t,duration=1.5){
  $('#toast').textContent=t;$('#toast').hidden=false;toastTimer=duration;
}
function persist(){
  if(!game||!['play','skill','route','chest'].includes(game.phase))return;
  if(game.endless&&game.floor>book.records[game.difficulty]){
    book.records[game.difficulty]=game.floor;write(BEST,JSON.stringify(book));
  }
  if(!write(saveKey(game.endless),E.save(game))&&!paused)showToast('浏览器无法保存进度');
  checkpoint=game.time;
}
function updateLoadout(){
  const w=D.weapons[game.weapon];
  $('#loadout').innerHTML=arm(game.weapon)+w.name+(E.awakened(game)?'<span class="fine">✦</span>':'');
  const learned=Object.entries(game.ability);
  $('#powers').innerHTML=learned.slice(-6).map(([id,n])=>'<i title="'+D.skills[id][0]+'" style="--tone:'+D.skills[id][3]+'">'+ic(D.skills[id][2])+(n>1?'<b>'+n+'</b>':'')+'</i>').join('')+
    (learned.length>6?act('pause','+'+(learned.length-6),'more','aria-label="查看所有技能"'):'');
  const a=E.art(game);
  $('#cast').style.setProperty('--t',a.color);$('#cast i').innerHTML=ic(a.sym);
  $('#cast').title=a.name+' · '+a.desc;$('#cast').setAttribute('aria-label','绝技 '+a.name);
  $('#where').textContent=floorLabel(game)+' · '+D.areas[game.area][0];previous='';
}
function hud(){
  const {p,area,floor,floorKills,kills,target,roomTime}=game;
  const b=game.mobs.find(m=>m.boss);
  const hash=[p.hp,p.max,p.lv,p.xp,kills,Math.floor(game.time),b?.hp,Math.ceil(p.cd*10),Math.ceil(roomTime*5),Math.floor(game.energy),!!game.ult,game.trial?.progress].join('/');
  if(previous===hash)return;previous=hash;
  $('#level').textContent=p.lv;$('#hp i').style.width=100*p.hp/p.max+'%';$('#hp b').textContent=p.hp+' / '+p.max;
  $('#xp i').style.width=Math.min(100,100*p.xp/E.need(game))+'%';$('#xp span').textContent='经验 '+p.xp+' / '+E.need(game);$('#xp').title='经验 '+p.xp+' / '+E.need(game);
  $('#goal').textContent=E.rules(game).name+' · '+(E.bossFloor(floor)?'首领战':'击败 '+floorKills+' / '+target)+' · '+clockText(game.time);
  $('#boss').hidden=!b;
  if(b){
    $('#boss strong').textContent=D.foes[b.kind][0]+'  '+['Ⅰ','Ⅱ','Ⅲ'][b.stage-1]+'　'+Math.ceil(b.hp/b.max*100)+'%';
    $('#boss i').style.width=b.hp/b.max*100+'%';
  }
  $('#dash span').style.transform='scaleX('+p.cd/E.dashCD(game)+')';$('#dash b').textContent=p.cd>0?p.cd.toFixed(1):'冲刺';
  const full=game.energy>=100,t=game.trial;
  $('#cast span').style.transform='scaleX('+game.energy/100+')';$('#cast').classList.toggle('ready',full);
  $('#cast b').textContent=game.ult?'释放中':full?E.art(game).name:'绝技 '+Math.floor(game.energy)+'%';
  $('#trial').hidden=!t||t.done;
  if(t&&!t.done){
    $('#trial').textContent=D.trials[t.id].hint+(t.id==='lantern'?' '+t.progress+'/3':t.id==='guard'?' '+(t.progress/60).toFixed(1)+'s':'');
    $('#trial').style.color=D.trials[t.id].color;
  }
  const tip=roomTime<4.6?(game.affix?D.affixes[game.affix].join(' · '):floor===1?(matchMedia('(pointer:coarse)').matches?'左手移动 · 右手冲刺和绝技':'WASD 移动 · 自动攻击 · 空格冲刺 · E 绝技'):D.areas[area][1]):'';
  if($('#hint').textContent!==tip)$('#hint').textContent=tip;
}
function showPhase(){
  persist();announce();hud();
  if(game.phase==='play'){
    dismiss();updateLoadout();hud();
    if(game.roomTime===0){
      art.reset();showToast(game.floor===3?'武器觉醒 · '+D.weapons[game.weapon].name:D.areas[game.area][0]);
    }
  }else if(['lost','won'].includes(game.phase))end();
  else{
    if(game.phase==='chest')sound('chest');
    if(game.phase==='skill')sound('level');
    rewards();
  }
}
function openBoard(){
  write(LAST,game.endless?'infinite':'normal');
  home.hidden=$('#top').hidden=true;play.hidden=false;paused=false;over=false;
  game.events=[];art.reset();updateLoadout();showPhase();art.draw(game,0);refreshFrame();
}
function events(){
  let change=false,hit=false;
  for(const e of game.events){
    art.onEvent(e);
    if(e.type==='phase')change=true;
    if(e.type==='pop')hit=true;
    if(e.type==='hurt')sound('ouch');
    if(e.type==='attack'||e.type==='dash')sound(e.type);
    if(e.type==='cast'){showToast(E.art(game).name,.7);sound('cast')}
    if(e.type==='noTarget')showToast('等待敌人出现',.6);
    if(e.type==='charged'){sound('charged');if(!game.casts)showToast(matchMedia('(pointer:coarse)').matches?'轻点绝技':'按 E 释放绝技',.85)}
    if(e.type==='lit')sound('lit');
    if(e.type==='trial'){
      if(!book.trials.includes(e.id)){book.trials.push(e.id);write(BEST,JSON.stringify(book))}
      showToast('试炼完成 · '+D.trials[e.id].reward,1.4);sound('level');
    }
    if(e.type==='bossDown'&&!book.bosses.includes(e.id)){book.bosses.push(e.id);write(BEST,JSON.stringify(book))}
    if(e.type==='mastery')showToast('成长已满 · 恢复 12 点生命');
    if(e.type==='reserve')showToast('已预留 · '+(G.isAttr(e.id)?G.attrs[e.id][0]:D.skills[e.id][0]));
    if(e.type==='revive')showToast('重获新生');
    if(e.type==='rage')showToast('首领 · 第 '+e.stage+' 阶段',1.12);
  }
  if(hit)sound('pop');game.events.length=0;
  if(change)showPhase();
}
function canPlay(){return game?.phase==='play'&&!paused&&!play.hidden&&pad.hidden&&!document.hidden}
let frame=0;
function refreshFrame(){if(!frame&&canPlay())frame=requestAnimationFrame(loop)}
function loop(ms){
  frame=0;
  if(!canPlay()){last=0;return}
  const elapsed=last?Math.min(.12,(ms-last)/1000):E.dt;
  last=ms;bank+=elapsed;
  const input=controls();
  while(bank>=E.dt&&game.phase==='play'){
    E.step(game,input);input.dash=dash=input.cast=cast=false;bank-=E.dt;
  }
  if(toastTimer>0){toastTimer-=elapsed;if(toastTimer<=0)$('#toast').hidden=true}
  events();art.draw(game,elapsed);hud();
  if(game.time-checkpoint>=4)persist();
  refreshFrame();
}
function resetInput(){
  keyboard.clear();point=null;dash=cast=false;
  $('#stick').removeAttribute('style');$('#stick i').removeAttribute('style');
}
function pointIn(e,box=play){
  const r=box.getBoundingClientRect(),turned=getComputedStyle($('#game')).getPropertyValue('--turned').trim()==='1';
  return turned?{x:e.clientY-r.top,y:r.right-e.clientX}:{x:e.clientX-r.left,y:e.clientY-r.top};
}
window.addEventListener('resize',resetInput);
function controls(){
  const k=(a,b)=>Number(keyboard.has(a)||keyboard.has(b));
  let x=k('KeyD','ArrowRight')-k('KeyA','ArrowLeft'),y=k('KeyS','ArrowDown')-k('KeyW','ArrowUp');
  if(!x&&!y&&point){
    if(point.touch){x=point.dx/point.radius;y=point.dy/point.radius}
    else{
      x=point.x/canvas.clientWidth*E.W-game.p.x;y=point.y/canvas.clientHeight*E.H-game.p.y;
      if(Math.hypot(x,y)<6)x=y=0;
    }
  }
  return {x,y,dash,cast};
}
play.oncontextmenu=e=>e.preventDefault();
play.onpointerdown=e=>{
  if(!canPlay()||e.target.closest('button'))return;
  e.preventDefault();
  if(e.button===2){dash=true;return}
  if(point||e.button!==0)return;
  const touch=e.pointerType!=='mouse';
  point={id:e.pointerId,...pointIn(e,touch?play:canvas),dx:0,dy:0,touch};
  play.setPointerCapture(e.pointerId);
  if(touch){
    const stick=$('#stick');stick.style.display='block';stick.style.left=point.x+'px';stick.style.top=point.y+'px';
    point.radius=stick.clientWidth*.31;
  }
};
play.onpointermove=e=>{
  if(!point||point.id!==e.pointerId)return;
  if(point.touch){
    const pos=pointIn(e),x=pos.x-point.x,y=pos.y-point.y,s=Math.max(1,Math.hypot(x,y)/point.radius);
    point.dx=x/s;point.dy=y/s;
    $('#stick i').style.transform='translate('+point.dx+'px,'+point.dy+'px)';
  }else Object.assign(point,pointIn(e,canvas));
};
play.onlostpointercapture=play.onpointerup=play.onpointercancel=e=>{
  if(point?.id===e.pointerId){point=null;$('#stick').removeAttribute('style');$('#stick i').removeAttribute('style')}
};
for(const id of ['dash','cast']){
  function trigger(){if(canPlay()){if(id==='dash')dash=true;else cast=true}}
  $('#'+id).onpointerdown=e=>{if(e.button===0){e.preventDefault();trigger()}};
  $('#'+id).onclick=e=>{if(!e.detail)trigger()};
}
function notes(on){
  if(on&&canPlay())pause();
  pad.hidden=!on;$('#game').hidden=on;
  document.title=on?'随手记':'小小地下城';
  $('link[rel=icon]').href=on?'data:,':'star.svg';
  if(on){$('textarea').value=read('hall-notes');$('textarea').focus()}else $('textarea').blur();
  announce();
}
$('textarea').oninput=()=>write('hall-notes',$('textarea').value);
function action(a){
  if(a==='back'){notes(false);return}
  if(a==='note'){notes(true);return}
  if(a==='sound'){muted=!muted;write('arcade2.dungeon.sound',muted?'off':'on');soundUI();sound('pick');return}
  sound('click');
  if(a.startsWith('run-')){endless=a==='run-1';menu();return}
  if(a==='continue'&&saved){game=saved;difficultyId=game.difficulty;openBoard();return}
  if(a==='menu'){if(paused)persist();menu();return}
  if(a==='close'){
    if(screen==='pause'){resume();refreshFrame()}
    else if(screen==='armory'&&fromStart)rewards();
    else menu();
    return;
  }
  if(a==='start'||a==='again'){resetConfirm();return}
  if(a==='new'){newRun(pending);return}
  if(a==='guide'){page='controls';guideIndex=0;guide();return}
  if(a.startsWith('page-')){page=a.slice(5);guideIndex=0;guide();return}
  if(a.startsWith('guide-')){guideIndex=Number(a.slice(6));guide();return}
  if(a.startsWith('group-')){view=D.arms.find(w=>w.group===D.groups[Number(a.slice(6))]).id;armory();return}
  if(a==='armory'){fromStart=screen==='start';armory();return}
  if(a.startsWith('view-')){
    const y=modal.scrollTop;view=a.slice(5);armory();modal.scrollTop=y;return;
  }
  if(a==='equip'){
    if(fromStart){E.begin(game,view);openBoard()}
    else resetConfirm(view);
    return;
  }
  if(a.startsWith('mode')){
    difficultyId=Number(a.slice(4));
    if(game?.phase==='start'){game.difficulty=difficultyId;game.hard=difficultyId>0}
    if(screen==='armory')armory();else rewards();return;
  }
  if(a==='pause'){pause();return}
  if(a.startsWith('pause-')){pauseTab=a.slice(6);pauseView();return}
  if(a==='resume'){resume();refreshFrame();return}
  if(a==='roll'){if(E.reroll(game)){game.events.length=0;rewards();persist()}return}
  if(a.startsWith('choose')||a==='rest'||a==='savePoint'){
    const start=game.phase==='start';
    if(!E.choose(game,a==='rest'||a==='savePoint'?-1:Number(a.slice(6))))return;
    if(start)openBoard();else{events();art.draw(game,0);refreshFrame()}
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(b&&!b.disabled)action(b.dataset.act);
});
document.addEventListener('keydown',e=>{
  if(e.isComposing||e.metaKey||e.altKey||e.ctrlKey)return;
  if(!pad.hidden){if(e.key==='Escape')notes(false);return}
  if(e.code==='KeyB'&&!e.repeat){e.preventDefault();notes(true);return}
  if(e.key==='Escape'&&!e.repeat){
    if(canPlay())pause();else if($('.close'))action('close');return;
  }
  if(canPlay()){
    if(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyE'].includes(e.code)){
      e.preventDefault();keyboard.add(e.code);if(e.code==='Space'&&!e.repeat)dash=true;if(e.code==='KeyE'&&!e.repeat)cast=true;
    }
  }else if(!e.repeat&&['start','skill','chest','route'].includes(screen)&&/^[1234]$/.test(e.key)){
    e.preventDefault();action('choose'+(Number(e.key)-1));
  }
});
document.addEventListener('keyup',e=>keyboard.delete(e.code));
function hide(){
  resetInput();if(game?.phase==='play')pause();persist();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();announce();refreshFrame()});
window.addEventListener('pagehide',()=>{hide();socket?.close()});
window.addEventListener('pageshow',()=>{connect();refreshFrame()});
window.addEventListener('blur',()=>{resetInput();if(game?.phase==='play')pause()});
let socket,retry;
function recordProgress(){
  if(game&&socket?.readyState===1)socket.send(JSON.stringify({op:'journal',data:{phase:game.phase,floor:game.floor,area:game.area,kills:game.kills,points:game.points,hp:game.p?.hp,time:Math.floor(game.time),combo:game.topCombo}}));
}
setInterval(()=>{if(canPlay())recordProgress()},3000);
function announce(){
  if(!canPlay())recordProgress();
  if(socket?.readyState===1)socket.send(JSON.stringify({op:'state',active:canPlay()}));
}
function connect(){
  if(socket&&socket.readyState<2)return;
  clearTimeout(retry);
  try{
    socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/dungeon/play');socket.onopen=announce;
    window.ArcadeChat?.attach(socket);
    socket.onclose=()=>{retry=setTimeout(connect,4200)};
  }catch{}
}
art.ready.then(ok=>{
  if(ok.some(v=>!v))console.warn('地城美术资源加载失败，请刷新页面。');
  if(game?.phase==='play'&&!paused)art.draw(game,0);
});
menu();connect();
})();
