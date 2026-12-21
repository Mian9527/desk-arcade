'use strict';
(()=>{
const T=DiceTower,$=id=>document.getElementById(id),main=$('main'),bar=$('bar'),popup=$('popup'),notice=$('notice');
const icons={
 blood:'M12 1C10 7 4 10 4 15A8 8 0 0 0 20 15C20 10 14 7 12 1ZM11 9H13V13H17V15H13V19H11V15H7V13H11Z',
 anvil:'M1 5H10V3H22V10L16 12Q12 16 21 19V21H5V19Q13 16 8 11Q2 10 1 5Z',
 drop:'M12 1Q8 8 5 11A8 8 0 1 0 19 11Q16 8 12 1ZM7 13L11 15V17L7 16ZM17 13L13 15V17L17 16Z',
 blades:'M1 4Q10 6 17 16L20 13 22 15 19 18 23 21 21 23 17 20 15 22 13 20 15 18ZM23 3 15 13 12 9Q17 5 23 3ZM2 21 8 13 11 16 5 23Z',
 bow:'M1 2 22 7 17 10Q15 15 10 17L7 22ZM4 5 8 17Q16 15 17 8ZM2 1 23 22 21 24 0 3Z',
 orbit:'M12 2A10 10 0 1 0 22 12A10 10 0 0 0 12 2M12 4A8 8 0 1 0 20 12A8 8 0 0 0 12 4M12 5 14 10 19 12 14 14 12 19 10 14 5 12 10 10Z',
 mirror:'M11 1 2 8V16L11 23ZM13 1 22 8V16L13 23ZM15 6V17L20 14V10Z',
 hour:'M4 2H20V5L14 12 20 19V22H4V19L10 12 4 5ZM7 5 10 8H14L17 5ZM8 19H16L12 15Z',
 blade:'M3 19 6 22 10 17 15 20 16 17 13 14 22 5 22 2 18 2 9 11 6 8 3 9 7 14Z',
 ward:'M12 2 21 5Q22 18 12 22Q2 18 3 5ZM12 6V18Q17 15 17 8Z',
 star:'M12 0 15 8 23 5 18 13 23 18 15 17 12 24 9 17 1 18 6 13 1 5 9 8Z',
 bolt:'M14 1 3 14H10L8 23 21 9H14Z',
 relic:'M2 9 7 3H17L22 9 12 22ZM8 9 12 17 16 9 12 5Z',
 gold:'M12 1A11 11 0 1 0 12 23 11 11 0 1 0 12 1M12 6 17 12 12 18 7 12Z',
 tower:'M2 22 5 18V9L3 7V2H7V5H10V2H14V5H17V2H21V7L19 9V18L22 22H14V16Q12 12 10 16V22Z',
 die:'M1 7 12 1 23 7V18L12 24 1 18ZM4 8 12 12 20 8 12 4ZM10 14 4 11V16L10 20ZM14 14V20L20 16V11Z',
 lock:'M4 10H6V7A6 6 0 0 1 18 7V10H20V22H4ZM9 10H15V7A3 3 0 0 0 9 7ZM11 14V18H13V14Z',
 fire:'M12 23Q-3 21 6 8L8 13Q14 9 11 1Q20 6 17 14L21 10Q25 21 12 23Z'
};
const icon=k=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${icons[k]}"/></svg>`;
const types=['武器','防御','法术','蓄力'],slotIcons=['blade','ward','star','bolt'],keys=['Q','W','E','R'];
const button=(cmd,inside,cls='',off=false)=>`<button type="button" data-cmd="${cmd}" ${cmd.startsWith('start ')?`aria-label="${modeName(cls)}"`:''} class="${cls}" ${off?'disabled':''}>${inside}</button>`;
let burst='';
globalThis.window?.ArcadeSolo?.track?.('strategy',()=>s);
let s=null,job=0,vow=0,origin=0,idx=0,joining=false,modal='',anim='',message='',badStore=false,confirmMode='',audio;
function read(k){try{return localStorage.getItem('dice.'+k)}catch{badStore=true;return null}}
function write(k,val){
 try{if(val===null)localStorage.removeItem('dice.'+k);else localStorage.setItem('dice.'+k,val)}
 catch{badStore=true}
}
const stats={short:0,long:0,tier:0,runs:0};
try{
 const got=JSON.parse(read('book'));
 for(const k in stats)if(Number.isSafeInteger(got?.[k])&&got[k]>=0)stats[k]=Math.min(k==='tier'?3:9999999,got[k]);
}catch{}

const heroes=['hero','hunter','mage'];
const symbols=['ward','blood','anvil','drop','blades','bow','orbit','mirror','hour'];
const schoolId=()=>job*3+style;
const code=n=>n.toString(16).padStart(8,'0').toUpperCase();
const randomTower=()=>Math.floor(Math.random()*4294967296);
function dayTower(){
 const d=new Date();
 return (Math.imul(d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate(),2654435761))>>>0;
}
let style=0,tower=null,craftDie=0,craftValue=0;
const marks=T.schools.map(()=>({short:0,long:0,trial:0,master:0}));
try{
 const got=JSON.parse(read('marks'));
 for(const [i,m] of marks.entries())for(const k in m){
  const v=got?.[i]?.[k];
  if(Number.isSafeInteger(v)&&v>=0)m[k]=Math.min(9999999,v);
 }
}catch{}
function record(){
 if(s.version!==2||s.page!=='won')return;
 const m=marks[s.school];
 m[s.mode]=Math.max(s.score,m[s.mode]);
 if(s.trial.done)m.master=Math.max(m.master,s.score);
 if(s.vow)m.trial=Math.max(m.trial,s.score);
 write('marks',JSON.stringify(marks));
}
function badges(n){
 const m=marks[n];
 return `<span class="badges">${['short','long','trial','master'].map((k,i)=>`<span class="${m[k]?'earned':''}" aria-label="${['短程','地城','携誓','流派试炼'][i]}${m[k]?'已完成':'未完成'}">${icon(['blade','tower','star','relic'][i])}</span>`).join('')}</span>`;
}
function styleName(state){
 return state.version===1?'旧版':T.schools[state.school].name;
}
function pathLabel(){
 return tower===null?'随机塔图':tower===dayTower()?'今日同塔':'塔图 '+code(tower);
}
function book(){
 return `<p>四枚徽记分别对应短程、地城、携誓通关，以及完成该流派试炼并通关。点一行选用流派。</p>`+
  T.schools.map((school,i)=>`${i%3===0?`<h3>${T.classes[i/3][0]}</h3>`:''}`+
   button('select '+i,`${icon(symbols[i])}<span><b>${school.name} · ${school.tag}</b><small>短 ${marks[i].short||'—'}　长 ${marks[i].long||'—'}　携誓 ${marks[i].trial||'—'}</small><small>${T.trials[i][0]} · ${T.trials[i][1]}</small></span>${badges(i)}`,`line entry ${schoolId()===i?'selected':''}`)).join('');
}
function towerPanel(){
 return `<p>同一编号和模式会遇见相同的路线、破招条件与起手骰源。重掷、刻印和打法仍会改变结果。今日同塔按设备本地日期切换。</p>
 ${button('towerMode random','每次随机一座塔',`line ${tower===null?'chosen':''}`)}
 ${button('towerMode day','今日同塔　'+code(dayTower()),`line ${tower===dayTower()?'chosen':''}`)}
 <h3>按编号重访</h3>
 <div class="finder"><input id="towercode" type="text" autocomplete="off" spellcheck="false" maxlength="8" aria-label="塔图编号" placeholder="8 位编号" value="${tower===null?'':code(tower)}">${button('towerMode set','使用编号')}</div>
 <small id="seederror" role="alert">结算或行囊中可以查看本局的 8 位编号。</small>`;
}
function talentList(state){
 if(state.version===1)return '<p>这是一局旧版存档，可按原规则完成。新局支持九条流派。</p>';
 const sc=T.schools[state.school];
 const branch=state.spec<0?'首战获胜后选择专精':sc.choices[state.spec].join(' · ');
 return `<h3>${icon(symbols[state.school])} ${sc.name} · ${sc.skill}</h3><p>${sc.rule}</p><p>${branch}</p>`+
  state.arts.map(i=>`<p>${T.legacies[state.job][i].join(' · ')}</p>`).join('')+
  `<h3>${T.trials[state.school][0]} · ${trialProgress(state)}</h3><p>${T.trials[state.school][1]} 完成即加 250 分，通关后点亮图鉴徽记。</p>`+
  `<p>塔图 ${code(state.start[2])}　·　职业技 ${state.record.casts} 次　·　破招 ${state.record.breaks} 次</p>`;
}

let muted=read('mute')==='1';
function sound(name){
 if(muted)return;
 try{
  audio??=new AudioContext();
  if(audio.state==='suspended')audio.resume();
  const seq=({tech0:[146,220,293],tech1:[392,329,523],tech2:[523,659,784],study:[329,440,554,659],seal:[494,740,988],won:[392,494,587,784,988],lost:[220,164,110],roll:[640,460,820,550],use:[245,392],end:[196,147],loot:[392,587,784]})[name]||[523];
  seq.forEach((f,i)=>{
   const o=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+i*(name==='roll'?.045:.103);
   o.type=name==='roll'||name==='end'?'triangle':'sine';o.frequency.value=f;
   o.frequency.exponentialRampToValueAtTime(name==='roll'?120:f*.995,t+.13);
   gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.09,t+.009);
   gain.gain.exponentialRampToValueAtTime(.0001,t+.32);
   o.connect(gain).connect(audio.destination);o.start(t);o.stop(t+.33);
  });
 }catch{}
}
const ended=()=>s&&['won','lost'].includes(s.page);
function active(){window.ArcadeSolo?.active(!!s&&!ended()&&!modal)}
function resume(mode){
 const stored=T.load(read(mode));
 return stored?.mode===mode&&!['won','lost'].includes(stored.page)?stored:null;
}
function store(){
 if(ended()){
  record();
  stats[s.mode]=Math.max(s.score,stats[s.mode]);stats.runs++;
  stats.tier=Math.max(stats.tier,s.page==='won'?(s.mode==='long'?3:2):1);
  write('book',JSON.stringify(stats));write(s.mode,null);
 }else write(s.mode,T.save(s));
}
const modeName=mode=>mode==='short'?'短程讨伐':'地城远征';
const modeText=mode=>mode==='short'?'一幕 · 三战':'三幕 · 十二战';
function caption(){return `${modeName(s.mode)}　/　${T.acts[s.act]}　${s.step+1} / ${T.bossStep(s)+1}`}
function drawBar(){
 bar.innerHTML=`<a href="/"><span>‹</span> 回街机厅</a><strong>${icon('tower')}${s?caption():'骰塔远征'}</strong><nav>
 ${s&&!ended()?button('bag',icon('relic')+' 行囊')+button('pause','暂停'):''}
 ${button('rules','玩法')}${button('sound',muted?'音效关':'音效开')}</nav>`;
 notice.textContent=badStore?'本机存储不可用，进度可能无法保留':'';
}
function menu(){
 const sc=T.schools[schoolId()];
 const starts=['short','long'].map(m=>{
  const saved=resume(m);
  return `<div class="mode">${button('start '+m,`${icon(m==='short'?'blade':'tower')}<span><b>${modeName(m)}</b><small>${modeText(m)}</small></span>`,m)}
  ${saved?button('resume '+m,`续玩 · ${styleName(saved)} ${saved.wins}/${m==='short'?3:12} ›`,'continue'):`<small>本机最高　${stats[m]||'—'}</small>`}</div>`;
 }).join('');
 return `<section class="home"><div class="intro">
 <div class="eyebrow">${icon('star')}　命 运 之 塔　${icon('star')}</div>
 <h1>骰塔远征</h1>
 <p class="motto">将点数铸成刀锋，击败守在塔顶的王。</p>
 <div class="jobs">${T.classes.map((c,i)=>button('job '+i,icon(['ward','bow','star'][i])+c[0],i===job?'chosen':'')).join('')}</div>
 <div class="schools">${T.schools.slice(job*3,job*3+3).map((x,i)=>button('style '+i,icon(symbols[job*3+i])+x.name,i===style?'selected':'')).join('')}</div>
 <div class="trait"><strong>${sc.tag}　·　${sc.skill}</strong><small>${sc.rule}</small></div>
 ${button('setup',`${T.origins[origin][0]}　·　${T.vows[vow][0]}　<span>更改出身与誓约 ›</span>`,'setting')}
 <div class="modes">${starts}</div>
 <div class="archive">${button('book',icon('star')+' 流派图鉴　'+marks.filter(m=>m.short||m.long).length+'/9')}${button('tower',icon('tower')+' '+pathLabel()+' ›')}</div>
 </div></section>`;
}
const pipMap=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
function ivory(v){
 return `<span class="cube v${v}">${pipMap[v].map(n=>`<i class="p${n}"></i>`).join('')}</span>`;
}
function dice(){
 return s.dice.map((d,i)=>{
  const locked=d.time?'时骰':d.saved?'藏锋':d.fixed?'定形':d.locked?'已锁':T.runes[d.rune][0];
  const eligible=joining&&i!==idx&&!d.time&&!s.dice[idx].time&&d.value+s.dice[idx].value<=6;
  return button('die '+i,`<span class="label">${i+1}</span>${ivory(d.value)}<small>${d.locked?icon('lock'):''}${locked} · ${d.value}</small>`,
    `die rune${d.rune} ${d.time?'timed':''} ${i===idx?'picked':''} ${eligible?'joinable':''}`,joining&&i!==idx&&!eligible);
 }).join('')||'<p>骰子已用尽，结束回合重新投掷</p>';
}
const effects=a=>[['hit','攻'],['guard','挡'],['venom','毒'],['energy','回能'],['power','蓄'],['heal','疗'],['star','星']].filter(([k])=>a[k]).map(([k,t])=>t+a[k]).join(' · ');
function slots(){
 return s.gear.map((g,k)=>{
  const [name,rule,base,,desc]=T.gear[g],cost=Math.max(0,base-Number(s.relics.includes(9)));
  const a=T.preview(s,idx,k);
  const result=s.used[k]?'本轮已用':!s.dice[idx]?'无骰':a.error||effects(a)+(a.breakSeal?' · 破招':a.combo?' · 连斩':'');
  return button('use '+k,`<span class="slothead">${icon(slotIcons[k])}<b>${name}</b><small>${types[k]} ${keys[k]}</small></span>
  <span class="rule">${rule}${cost?`　耗 ${cost} 能`:''}</span><small>${desc}</small>
  <strong>${result}</strong>`,`slot slot${k} ${s.used[k]?'spent':''}`,!!a.error||joining);
 }).join('');
}
function life(label,hp,max,extra){
 return `<div class="life"><div><b>${label}</b><span>${hp} / ${max}</span></div><meter min="0" max="${max}" value="${hp}"></meter><small>${extra}</small></div>`;
}



function trialProgress(state){
 return state.trial.done?'试炼达成':'试炼 '+state.trial.value+'/'+T.trials[state.school][2];
}
function skillGuide(){
 const f=s.flow,last=f.values.at(-1);
 switch(s.school){
  case 0:return `留 ${T.intent(s).hit} 挡可免伤，剩余最多留 4 挡到下轮`;
  case 1:return f.values.includes(1)?'本轮已经回血，燃血不会致死':`投出 1 点治疗 ${s.spec===1?5:3}，试试均拆小骰`;
  case 2:return `炉火 ${f.heat}/4　拆骰 +1，合骰 +2，回炉重开武器`;
  case 3:return `毒 ${s.enemy.poison} 层　可留毒穿甲，或引爆打双倍`;
  case 4:return (last?'上次 '+last+' 点，再出 '+[last-1,s.spec===0?last:0,last+1].filter(x=>x>=1&&x<=6).join('/')+' 可连斩':'相差 1 点追加 4 攻 2 挡')+' · 追刃也算';
  case 5:return ['1–2','3–4','5–6'].map((x,i)=>`<span class="band ${f.quiver&(1<<i)?'loaded':''}">${x}</span>`).join('')+' 两箭挡，三箭穿甲';
  case 6:return `辰星 ${f.stars}/4　`+(last?`下一颗${last%2?'偶':'奇'}数得星`:'奇偶交替得星')+'，奇攻偶挡';
  case 7:return last?`上次 ${T.gear[s.gear[f.slot]][0]} ${last} 点，凑${s.spec===0?'同点或合七':'同点'}复写`:'打出对子可再用上一个槽，试试均拆';
  case 8:return f.returning?'时骰归来 · 选时骰触发双倍基础效果':f.pocket?`已寄存 ${f.pocket.value} 点，下轮用时骰触发双倍基础效果`:'留一骰给下轮，时骰的装备基础效果翻倍';
 }
}
function skillEffect(a){
 if(a.error)return a.error;
 const extra=[];
 if(a.refresh)extra.push(a.rearm?'重开武防':'重开武器','拆合 +1');
 if(a.spend)extra.push('耗挡 '+a.spend);
 if(a.six)extra.push('生命 −3','变 6');
 if(a.stash)extra.push('存 '+a.stash);
 if(a.pierce)extra.push('穿甲');
 if(a.cost)extra.push('耗能 '+a.cost);
 extra.push(effects(a));
 return extra.filter(Boolean).join(' · ');
}
function doctrine(){
 const sc=T.schools[s.school],p=T.technique(s,idx),e=s.enemy;
 const [title,rule]=T.motifs[e.seal]||['试招','先试试左侧职业技'];
 const trail=s.flow.values.join(' › ')||'尚未出骰';
 const can=!p.error&&!joining;
 const dead=!p.error&&p.spend&&s.guard-p.spend+Math.max(0,s.hp)<=T.intent(s).hit&&T.damage(s,p)+e.poison<e.hp;
 return `<div class="doctrine job${s.job}">
 ${button('techhelp',`<span class="crest">${icon(symbols[s.school])}</span><span><b>${sc.name} · ${trialProgress(s)} ›</b><small>${skillGuide()}</small></span>`,'guide')}
 ${button('art',`<b>${sc.skill} <kbd>A</kbd></b><span>${dead?'致命风险 · ':''}${skillEffect(p)}</span>`,'art '+(dead?'risk':''),!can)}
 ${button('seals',`<b>${e.broken?'破招成功':title}　<span>${trail}</span></b><small>${e.broken?'敌攻 −5，取消下轮护甲':rule}${e.seal>=0&&!e.broken?' · 敌攻 −5':''}</small>`,'tell '+(e.broken?'broken':''))}
 </div>`;
}

function battle(){
 const e=s.enemy,[name,img]=T.foe(s),a=T.forecast(s),d=s.dice[idx];
 const hero=`格挡 ${s.guard}　能量 ${s.energy}/7${s.power?'　加攻 '+s.power:''}${s.next?'　蓄 '+s.next:''}`;
 const hazard=e.variant!==undefined?T.foe(s)[3]:s.act===1?'霜墙 · 投入 ≤3 点先清空敌甲':s.act===2?'赤月 · 前后骰奇偶不同加攻 5'+(s.parity===null?'':s.parity?'，下投偶':'，下投奇'):T.classes[s.job][1];
 const hint=joining?'选择第二颗骰，点数和不能超过 6，再点原骰取消':d?`${idx+1} 号骰 · ${T.runes[d.rune][1]}　${s.turn===1&&!s.wins?'选骰 → 点亮起的插槽 → 结束回合':'选骰后查看各槽效果'}`:'结束回合后补满骰子';
 const usable=!T.technique(s,idx).error||s.dice.some((_,i)=>s.gear.some((_,k)=>!T.preview(s,i,k).error));
 return `<section class="board ${anim}">
 <div class="ribbon"><span>${icon('gold')} ${s.gold}　${icon('relic')} ${s.relics.length}</span><b>${hazard}</b><span>第 ${s.turn} 回合</span></div>
 <div class="arena act${s.act}">
 <img src="${heroes[s.job]}.svg" class="hero job${s.job}" alt=""><img src="${img}.svg" class="enemy ${e.id>=3?'boss':''} ${e.phase===2?'enraged':''}" alt="">
 ${burst}
 ${life(T.classes[s.job][0],s.hp,s.max,hero)}
 <div class="intent"><small>${a.name}${a.armor?` · 下轮甲 ${a.armor}`:''}</small>
 <b>${icon('blade')} 攻击 ${a.hit}</b>
 <strong class="${a.harm?'danger':''}">${a.kill?'毒发斩杀':a.harm?'预计掉血 '+a.harm:'本轮安全'}</strong></div>
 ${life(name,e.hp,e.max,`护甲 ${e.armor}　中毒 ${e.poison}${e.id>=4?'　阶段 '+e.phase:''}`)}
 </div>
 ${s.version===2?doctrine():''}
 <div class="slots">${slots()}</div>
 <div class="bench">
 <div class="tray">${dice()}</div>
 <div class="tools">${button('lock',d?.locked?'解锁':'锁骰','',!d||d.fixed)}
 ${button('roll','重掷 ×'+s.rolls,'',!s.rolls||!s.dice.some(x=>!x.locked&&!x.fixed))}
 ${button('tune -1','−1','',!d||d.value===1||!(s.free||s.energy))}
 ${button('tune 1','＋1','',!d||d.value===6||!(s.free||s.energy))}
 ${button('split','均拆','',!s.tongs||!d||d.time||d.value<2)}
 ${button('merge',joining?'取消合并':'合并','',!s.tongs||d?.time||!s.dice.some((x,i)=>i!==idx&&!x.time&&x.value+d.value<=6))}
 <small>调点${s.free?'免费':'耗 1 能'} · 拆合剩 ${s.tongs}</small></div>
 </div>
 <div class="finish"><div aria-live="polite"><b>${joining?'合并骰子':message||'先看敌人意图，留足格挡'}</b><small>${hint}</small></div>
 ${button('undo','撤回','',!canUndo())}${button('end',`结束回合 <span>›</span>`,usable?'primary':'primary ready')}</div>
 </section>`;
}
function scene(title,tag,body){
 return `<section class="scene"><div class="paper"><div class="eyebrow">${icon('star')}　${tag}　${icon('star')}</div><h2>${title}</h2>
 <p>生命 ${s.hp}/${s.max}　·　能量 ${s.energy}/7　·　${s.gold} 金　·　${s.relics.length} 件遗物</p>${body}</div></section>`;
}
function card(cmd,k,name,desc,action,off=false){
 return button(cmd,`${icon(k)}<b>${name}</b><span>${desc}</span><strong>${action}</strong>`,'card',off);
}

function studyPage(){
 const first=s.wins===1,sc=T.schools[s.school],opts=first?sc.choices:T.legacies[s.job];
 return scene(first?sc.name+' · 选择专精':'选择职业传承',first?'首胜领悟':T.acts[s.act]+' · 通关',
 `<p>${first?sc.rule:'每项传承每轮最多触发一次，可与专精叠加。'}</p>
 <div class="cards">${opts.map(([name,rule],i)=>card('study '+i,first?(i?'star':symbols[s.school]):slotIcons[i],name,rule,s.arts.includes(i)?'已掌握':'本局习得',s.arts.includes(i))).join('')}</div>
 <small>选一项，持续至本局结束。随后仍可挑选战利品。</small>`);
}
function forgePage(){
 const faces=s.faces[craftDie],next=T.engrave(faces,craftValue);
 const choices=s.faces.map((f,i)=>button('base '+i,`<b>${i+1} · ${T.runes[s.runes[i]][0]}</b><small>${f.join('　')}</small>`,i===craftDie?'selected':'')).join('');
 const points=Array.from({length:6},(_,i)=>button('value '+(i+1),ivory(i+1)+`<small>${i+1} 点</small>`,craftValue===i+1?'picked die':'die')).join('');
 return scene('双面锻造','铸骰工坊',`<p>挑一颗骰，再选择想要的点数。把与它差距最大的两个面改为该点，保留刻印。</p>
 <div class="blanks">${choices}</div><div class="tray">${points}</div>
 <p>${craftValue?'新骰面　'+next.join('　'):'选择要刻下的点数'}</p>
 ${button('craft','锻造并迎战 '+T.foes[s.target][0],'primary',!craftValue||faces.every(v=>v===craftValue))}
 <small>改造保留到本局结束。再次刻入新印会覆盖这颗骰的全部骰面。</small>`);
}
function sealHelp(){
 const e=s.enemy;
 const [name,rule]=T.motifs[e.seal]||['初战','这一战可以自由出骰'];
 return `<h3>${name} · ${rule}</h3><p>从第二战起，按提示组合点数即可破招，敌人本轮攻击减少 5，下一轮不再获得护甲。每轮仅生效一次，敌方意图会同步更新。</p>
 <p>只计算实际打出的骰子，包括追刃、复写。调点、拆合、封时和其他职业技本身不记录点数。回合结束时清空序列。</p>
 <h3>本轮出骰</h3><p>${s.flow.values.join(' → ')||'还未出骰'}</p>`;
}
function techHelp(){
 const sc=T.schools[s.school];
 return `${talentList(s)}<h3>使用提示</h3><p>点击「${sc.skill}」或按 A。职业技通常每轮一次，不占用常规插槽，能通过撤回重新安排。单独造成直接伤害也会消耗本轮的加攻。</p>
 <p>${[
  '盾掷会消耗现有格挡，先对照敌人攻击。被消耗的格挡可能让你在回合末受伤。',
  '燃血不能致死。变为 6 的骰不能重掷，但可以均拆或调点。回血只在真正打出 1 点时触发。',
  '可以拆开偶数做出两颗同点骰，先用武器，再回炉追加一击。炉火只在本战内保留。',
  '敌人行动前会受到当前毒层的伤害，随后毒层减一。引爆能提前斩杀，若敌人还能活三轮，留毒更划算。',
  '例如把 4 拆成两颗 2，依次打出 2、3、2、1 可连续触发三次。追刃消耗选中的骰，也会触发刻印。',
  '同一档的箭不能重复装填。用两档换挡保命，或凑齐三档穿透护甲。',
  '两星时可以先打出一颗骰改变星落效果。星星只在本战内保留。',
  '复写消耗选中的骰，触发这颗骰的刻印。只按职业技标示耗能，不再收原法术的能量。',
  '时骰可调点，不能拆合、重掷或再次寄存。翻倍仅限装备基础效果，不复制被动、刻印或遗物。'
 ][s.school]}</p><h3>专精分支</h3>`+sc.choices.map(([n,r])=>`<p>${n} · ${r}</p>`).join('');
}

function mapPage(){
 const target=T.foes[s.target][0],boss=s.target>=4;
 const elite=s.plan?T.elites[s.plan[s.wins].variant]:null;
 const paths={
  road:['blade','古栈道','拾取 12 金，迎战 '+target,'收下路费'],
  forge:['die','铸骰工坊','改造一颗骰的两个面，保留刻印','免费锻造'],
  elite:elite?['fire',elite[0],elite[3]+'<br>赠礼 · '+info(s.gift)[1],'挑战精英']:['fire','挑战灯王','改战精英 · 额外遗物与赏金','危险'],
  spring:['star','饮月泉','上限 +3，恢复 9 生命','迎战 '+target],
  altar:['relic',T.events[s.event][0],T.events[s.event][1],'查看契约'],
  camp:['fire','篝火营地','恢复 12 生命与 2 能量','迎战 '+target],
  shop:['gold','游商驿站','可购买遗物、装备、刻印和药水','进入商店']
 };
 const nodes=Array.from({length:T.bossStep(s)+1},(_,i)=>`<span class="${i<s.step?'past':i===s.step?'now':''}">${icon(i===T.bossStep(s)?'tower':'blade')}</span>`).join('<i></i>');
 return scene((boss?'首领 · ':'下一战 · ')+target,T.acts[s.act],`<div class="route">${nodes}</div><div class="cards">${s.paths.map((p,i)=>card('path '+i,...paths[p])).join('')}</div>
  ${s.plan?`<small>敌人破绽　${T.motifs[s.plan[s.wins].seal][0]} / ${T.motifs[s.plan[s.wins].second][0]}　·　按提示出骰可减伤</small>`:''}
 <p>${boss?'首领半血后，下轮转入第二阶段。':'选择一条路线，经过补给点后立即开战。'}${s.act===1?' 本幕小点能破甲。':s.act===2?' 本幕奇偶交替可追击。':''}</p>`);
}
function info(o){
 const {kind:k,id}=o;
 if(k==='rune')return ['die',T.runes[id][0],T.runes[id][1]+'<br>骰面 '+T.runes[id][2].join(' ')];
 if(k==='relic')return ['relic',...T.relics[id]];
 if(k==='gear'){
  let [name,rule,cost,,desc]=T.gear[id];
  return [slotIcons[id%3],name,`${rule} ${cost?'· 耗 '+cost+' 能':''}<br>${desc}<br>替换 ${T.gear[s.gear[id%3]][0]}`];
 }
 return k==='heal'?['fire','生命药水','恢复 15 生命']:['star','星果','上限 +5，恢复 9 生命'];
}
function rewards(){
 const shop=s.page==='shop';
 return scene(shop?'游商驿站':'挑选一件战利品',shop?'补给后迎战 '+T.foes[s.target][0]:`胜利　+${s.income} 金　+${s.recovery} 生命`,
 `${s.bonus?`<p>精英赠礼已入袋 · ${info(s.bonus)[1]}</p>`:''}<div class="cards">${s.offers.map((o,i)=>{
  if(!o)return '';
  return card('offer '+i,...info(o),shop?o.price+' 金':o.kind==='rune'?'选择刻印位置':'取走',s.gold<o.price||o.kind==='heal'&&s.hp===s.max||o.kind==='rune'&&s.runes.every(r=>r===o.id));
 }).join('')}</div>${shop?button('offer -1','出发迎战 ›','primary'):''}`);
}
function altar(){
 let [title,desc]=T.events[s.event];
 return scene(title,'命运交易',`<div class="cards">${card('offer 0','relic','接受交易',desc,'献祭',s.hp<=[7,5,4][s.event])}
 ${card('offer 1','fire','安静休息','放弃交易，恢复 5 生命','休整')}</div><p>之后迎战 ${T.foes[s.target][0]}</p>`);
}
const tierText=['完成一局解锁淘金者与血月','任意通关解锁刻印师与铁律','地城通关解锁巡夜人与荒芜','所有出身与誓约均已解锁'];
function result(){
 return scene(s.page==='won'?'塔顶凯旋':'止步于'+T.foe(s)[0],modeName(s.mode)+' · '+T.classes[s.job][0],
 `<div class="score">${s.score}<small>本机最高 ${stats[s.mode]}</small></div><p>击破 ${s.wins} 敌　·　共 ${s.rounds} 回合　·　${T.vows[s.vow][0]}</p>
  ${s.version===2?`<p>${styleName(s)} · ${T.schools[s.school].choices[s.spec]?.[0]||'尚未专精'}　${badges(s.school)}<br>职业技 ${s.record.casts} 次　·　破招 ${s.record.breaks} 次　·　击败精英 ${s.record.elites} 次　·　最高单击 ${s.record.peak}</p>
 <small>${T.trials[s.school][0]} · ${trialProgress(s)}${s.trial.done?' +250 分':''}　·　塔图 ${code(s.start[2])}</small>`:''}
 <p>${stats.tier?'已开放至 '+T.origins[stats.tier][0]+' / '+T.vows[stats.tier][0]+'<br>':''}${tierText[stats.tier]}</p>
 ${button('home','返回主菜单')}${s.version===2?button('retry','同塔换流派'):''}${button('again','再来一局','primary')}`);
}
function render(){
 drawBar();
 main.innerHTML=s?({battle,study:studyPage,forge:forgePage,map:mapPage,shop:rewards,loot:rewards,altar,won:result,lost:result}[s.page])():menu();
 anim='';burst='';active();
}


let offerId=0;
function pop(kind){
 modal=kind;active();
 let title,content;
 if(kind==='techhelp'){title='流派招式';content=techHelp()}
 else if(kind==='seals'){title='破招';content=sealHelp()}
 else if(kind==='book'){title='流派图鉴';content=book()}
 else if(kind==='tower'){title='选择塔图';content=towerPanel()}
 else if(kind==='pause'){
  title='远征暂停';content=`<p>${badStore?'无法写入本机，请勿关闭页面。':'每次操作后自动保存，可从主菜单续玩。'}</p>${button('home','返回主菜单')}`;
 }else if(kind==='rules'){
  title='远征手册';
  content=`<h3>登顶</h3><p>短程三战，地城三幕各四战。击败最后的首领即胜，生命归零则远征结束。每战重新补满骰子，能量至少回到 3。胜利后挑选奖励，路线中的精英会额外赠礼。</p>
  <h3>选骰 → 插槽 → 结束回合</h3><p>点一颗骰，再点亮起的槽，立刻发动。常规插槽每轮默认一次，底行含加成。誓卫可先将大偶数投入城垣，奇数投入焚星，剩下的大点给焰锋。攻击先扣护甲，中毒在敌人行动前穿甲结算，之后层数减一。</p>
  <p>敌人每轮攻击一次，格挡先抵消伤害，剩余格挡和旧敌甲清空。首领半血后下一轮变招。第 8 回合起敌人每轮再多 2 攻。</p>
  <h3>流派与破招</h3><p>${s?.version===1?'旧版续玩沿用原有规则，新局可体验以下内容。':''}${T.schools[s?.school??schoolId()].name} · ${T.schools[s?.school??schoolId()].rule} 职业技可点按或用 A 发动。首胜后选择专精，地城前两幕通关各得一项传承。第二战起，按敌人破绽组合点数可令敌攻降低 5 并取消其下轮护甲。</p>
  <h3>改变运气</h3><p>锁骰后重掷只影响未锁的普通投掷。调点每次耗 1 能。均拆将点数平分，大份保留刻印，小份为素骨。合并时先选的骰保留刻印，总点数最多 6。拆合后本轮不能重掷，下轮恢复原骰。每轮可撤回操作，不能跨过重掷、回合或战斗结算。</p>
  <p>蓄力获得 2 挡和 1 能，4 点起改回 2 能，点数加给下轮首次直接攻击。每轮自然回 1 能，最多 7。行囊可查当前刻印、装备与遗物。击杀普通敌人得 100 分，精英 200 分，首领 350 分。比 8 轮每快 1 轮再得 10 分。通关另计剩余生命 ×3 分，携誓通关加 500 分。</p>
  <h3>快捷键</h3><p>1–8 选骰，A 职业技，Q W E R 依次用槽，L 锁骰，F 重掷，Z 撤回，空格结束回合，Esc 暂停。B 打开随手记。</p>`;
 }else if(kind==='bag'){
  title='远征行囊';
  content=`<p>${T.classes[s.job].slice(0,2).join(' · ')}<br>${T.origins[s.origin][0]} · ${T.vows[s.vow].join(' · ')}</p>
  ${talentList(s)}<h3>装备</h3>${s.gear.map(g=>`<p>${T.gear[g][0]} · ${T.gear[g][1]} · ${T.gear[g][4]}</p>`).join('')}
  <h3>刻印</h3>${s.runes.map((r,i)=>`<p>${i+1} · ${T.runes[r][0]}　${(s.faces?.[i]||T.runes[r][2]).join(' ')}　${T.runes[r][1]}</p>`).join('')}
  <h3>遗物</h3>${s.relics.map(i=>`<p>${T.relics[i].join(' · ')}</p>`).join('')||'尚未拾取'}`;
 }else if(kind==='rune'){
  const id=s.offers[offerId].id;
  title='刻入'+T.runes[id][0];
  content=`<p>${T.runes[id][1]} · 新骰面 ${T.runes[id][2].join(' ')}<br>选择要永久替换的骰面（仅本局）</p>`+
    s.runes.map((r,i)=>button('engrave '+i,`${i+1}　${T.runes[r][0]}　${(s.faces?.[i]||T.runes[r][2]).join(' ')}`,'line',r===id)).join('');
 }else if(kind==='confirm'){
  title='重新出发？';content=`<p>将覆盖「${modeName(confirmMode)}」已有进度。</p>${button('new','覆盖并开局','primary')}`;
 }else{
  title='出身与誓约';
  const list=(a,k,v)=>a.map(([name,desc],i)=>button(k+' '+i,`${name}　${desc}`,i===v?'line chosen':'line',i>stats.tier)).join('');
  content=`<p>${tierText[stats.tier]}</p><h3>出身</h3>${list(T.origins,'origin',origin)}<h3>挑战誓约 · 通关加 500 分</h3>${list(T.vows,'vow',vow)}`;
 }
 popup.innerHTML=`<h2 id="subtitle">${title}</h2>${content}<footer>${button('close',kind==='pause'?'继续远征':kind==='confirm'||kind==='rune'?'取消':'返回','primary')}</footer>`;
 if(!popup.open)popup.showModal();
 popup.scrollTop=0;
 if(kind==='rules'||kind==='techhelp'||kind==='seals')window.ArcadeSolo?.guide?.('#subtitle');
}
function closePopup(){if(popup.open)popup.close();modal='';active()}
function pause(){
 if(s&&!ended()&&!modal)pop('pause');
}
function resetBoard(){
 idx=0;joining=false;message='';anim='roll';craftDie=0;craftValue=0;
}

function setTower(p){
 if(p==='set'){
  const input=$('towercode').value.trim();
  if(!/^[a-f0-9]{8}$/i.test(input)){
   $('seederror').textContent='编号需要正好 8 位，仅含 0–9 与 A–F。';return;
  }
  tower=parseInt(input,16);
 }else tower=p==='day'?dayTower():null;
 closePopup();render();
}
function start(m){
 s=T.create(m,job,tower??randomTower(),origin,vow,style);
 resetBoard();store();sound('roll');
}
function canUndo(){return ['use','tune','lock','split','merge','art'].includes(s.log.at(-1)?.[0])}
function action(a,...rest){
 const done=s.trial?.done,before=s.page,turn=s.turn,old=s.enemy,phase=old.phase,hp=s.hp,foeHp=old.hp;
 const effect=a==='use'?T.preview(s,...rest):a==='art'?T.technique(s,idx):null;
 if(!T.play(s,a,...rest))return;
 joining=false;
 if(before!==s.page||turn!==s.turn)resetBoard();
 if(s.page==='battle'){
  if(a==='merge'&&rest[1]<rest[0])idx--;
  idx=Math.min(idx,Math.max(0,s.dice.length-1));
  if(effect){
   const title=a==='art'?T.schools[s.school].skill:T.gear[s.gear[rest[1]]][0];
   const text=a==='art'?skillEffect(effect):effects(effect);
   message=title+' · '+text+(effect.breakSeal?' · 破招成功':effect.combo?' · 连斩':'');
   anim=effect.hit?'strike':'shield';
   if(a==='art')anim+=' skill'+s.job;
   if(effect.hit)burst='<b class="burst right">'+(foeHp>old.hp?'−'+(foeHp-old.hp):'抵挡')+'</b>';
   if(hp!==s.hp)burst+='<b class="burst left">'+(hp<s.hp?'治疗 +':'燃血 −')+Math.abs(s.hp-hp)+'</b>';
   else if(effect.guard)burst+='<b class="burst left">挡 +'+effect.guard+'</b>';
  }else if(a==='end'){
   const loss=hp-s.hp;
   anim+=loss?' hurt':' shield';
   burst='<b class="burst left">'+(loss?'−'+loss:'完全格挡')+'</b>';
   if(foeHp>old.hp)burst+='<b class="burst right">毒 −'+(foeHp-old.hp)+'</b>';
   message=(loss?'受到 '+loss+' 伤害':'完全格挡')+(phase!==old.phase?' · 首领变招，进入第二阶段！':' · 新一轮开始');
  }else if(before==='battle'){
   message=({lock:s.dice[idx]?.locked?'已锁定，重掷时保留':'已解锁',roll:'已重新投掷',merge:'合并完成',split:'已拆分，小骰在末尾',tune:'已调整点数'})[a];
   if(a==='roll')anim='roll';
  }
 }
 if(!done&&s.trial?.done)message='流派试炼达成 · +250 分';
 store();sound(before!==s.page?s.page:effect?.breakSeal?'seal':a==='art'?'tech'+s.job:a);
}

function command(cmd){
 const [c,p]=cmd.split(' '),n=Number(p);
 if(c==='sound'){muted=!muted;write('mute',muted?'1':'0');sound();drawBar();return}
 if(['pause','rules','bag','setup','book','tower','techhelp','seals'].includes(c)){pop(c);return}
 if(c==='select'){job=Math.floor(n/3);style=n%3;closePopup();render();return}
 if(c==='towerMode'){setTower(p);return}
 if(c==='vow'||c==='origin'){
  if(c==='vow')vow=n;else origin=n;
  pop('setup');return;
 }
 if(c==='close'){closePopup();if(!s)render();return}
 if(c==='home'){closePopup();s=null}
 else if(c==='job'){if(n!==job)style=0;job=n}
 else if(c==='style')style=n;
 else if(c==='start'){
  if(resume(p)){confirmMode=p;pop('confirm');return}
  start(p);
 }else if(c==='resume'){
  s=resume(p);if(s){job=s.job;vow=s.vow;origin=s.origin;style=s.start[5]??0;resetBoard()}
 }else if(c==='new'){closePopup();start(confirmMode)}
 else if(c==='again'){tower=null;start(s.mode)}
 else if(c==='retry'){tower=s.start[2];s=null}
 else if(c==='study')action('study',n);
 else if(c==='base')craftDie=n;
 else if(c==='value')craftValue=n;
 else if(c==='craft')action('craft',craftDie,craftValue);
 else if(c==='path')action('path',n);
 else if(c==='offer'){
  if(s.offers[n]?.kind==='rune'){offerId=n;pop('rune');return}
  action('take',n,0);
 }else if(c==='engrave'){closePopup();action('take',offerId,n)}
 else if(s?.page==='battle'){
  if(c==='die'){
   if(joining&&idx!==n)action('merge',idx,n);
   else{idx=n;joining=false;message='';sound()}
  }else if(c==='merge')joining=!joining;
  else if(c==='undo'&&canUndo()){
   const data=JSON.parse(T.save(s));data[2].pop();
   const back=T.load(JSON.stringify(data));
   if(back){s=back;resetBoard();anim='';message='已撤回上一步';store()}
  }else if(c==='use'||c==='tune')action(c,idx,n);
  else if(c==='split'||c==='lock'||c==='art')action(c,idx);
  else if(c==='roll'||c==='end')action(c);
 }
 render();
}
for(const el of [bar,main,popup])el.addEventListener('click',e=>{
 const b=e.target.closest('button[data-cmd]');
 if(b&&!b.disabled&&(!modal||el===popup))command(b.dataset.cmd);
});
popup.addEventListener('cancel',e=>{e.preventDefault();command('close')});
window.addEventListener('arcade-pause',pause);
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('keydown',e=>{
 if(modal||!s||ended()||e.isComposing||e.repeat||e.ctrlKey||e.altKey||e.metaKey||
 e.target.closest?.('#arcade-chat,input,select,textarea,[contenteditable],dialog')||document.querySelector('dialog[open]'))return;
 if(e.code==='Escape'){pause();return}
 if(s.page!=='battle'||e.code==='Space'&&e.target.closest?.('button,a'))return;
 const cmd=({KeyA:'art',KeyQ:'use 0',KeyW:'use 1',KeyE:'use 2',KeyR:'use 3',KeyL:'lock',KeyF:'roll',KeyZ:'undo',Space:'end'})[e.code]||
 (/^Digit[1-8]$/.test(e.code)?'die '+(Number(e.code.at(-1))-1):'');
 if(cmd&&main.querySelector(`button[data-cmd="${cmd}"]:not(:disabled)`)){e.preventDefault();command(cmd)}
});
render();

})();
