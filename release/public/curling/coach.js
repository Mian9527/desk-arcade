'use strict';
(()=>{
 const E=window.Curling,T=E.Tour,A=E.Tactics;
 const team=(g,t)=>E.teams[t?g.opponent:0];
 const column=(title,body)=>`<details><summary>${title}</summary>${body}</details>`;
 const tab=(prefix,i,chosen,title,detail='',unavailable=false)=>
  `<button data-action="${prefix}${i}" aria-pressed="${chosen===i}" class="${chosen===i?'selected':''}" ${unavailable?'disabled':''}>${title}${detail?'<small>'+detail+'</small>':''}</button>`;
 const pin=(x,y,r,color,stroke='none')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="${stroke}" stroke-width="1.2"/>`;
 function sheet(board,trial){
  const x=v=>(253+v*30).toFixed(1),y=v=>(76+v*30).toFixed(1);
  const color=t=>t?'#064997':'#df2841';
  const stones=board.map(s=>pin(x(s.x),y(s.y),5.3,color(s.t),'white')+pin(x(s.x),y(s.y),1.7,'white')).join('');
  let trail='';
  if(trial)trial.paths.forEach((path,i)=>{
   if(path.length<2)return;
   const s=trial.stones[i];
   const points=path.filter((p,k)=>k%3===0||k===path.length-1).map(p=>x(p.x)+','+y(p.y)).join(' ');
   trail+=`<polyline points="${points}" fill="none" stroke="${color(s.t)}" stroke-width="2.4" stroke-dasharray="5 2"/>`;
   if(!s.out)trail+=pin(x(s.x),y(s.y),5.5,'#f7f3b8',color(s.t));
  });
  return `<svg viewBox="0 0 320 152" aria-hidden="true" class="diagram">
   <rect width="320" height="152" fill="#c9e6f0" rx="6"/>
   ${[54.9,36.6,18.3,4.5].map((r,i)=>pin(253,76,r,['#408bad','#effbff','#f17270','white'][i])).join('')}
   <path d="M0 76h320M253 0v152M308 0v152" stroke="#315772" opacity=".42"/>
   <path d="M76 0v152" stroke="#ad374c" stroke-width="2" opacity=".72"/>
   <path d="M0 4H320M0 148H320" stroke="white" stroke-width="3"/>
   ${trail}${stones}</svg>`
 }
 function human(g){
  const t=E.turn(g),ctx=A.context(g,t),lead=ctx.lead;
  if(g.extra)return '加赛只比最近一壶。留在场内比冒险清场更重要。';
  if(ctx.hold)return '当前局面已经足以赢下比赛。别把自己的得分壶打走。';
  if(ctx.remaining===1&&ctx.lastEnd){
   if(lead<0)return `要拿 ${1-lead} 分才能直接获胜，拿 ${-lead} 分可拖入加赛。`;
   return '这是最后一投，赢下一分就能结束比赛。'
  }
  if(ctx.defend)return '总分领先。保护期过后清掉圆前门卫，减少对手借壶得分的机会。';
  if(ctx.chase)return ctx.hammer?'追分需要保留第二得分点。把壶放到两侧，等待最后一击。':'需要先手偷分。立一只门卫，再绕到它后面。';
  if(ctx.keep)return '下局是末局。只能拿一分时，也可以考虑留空局保住后手。';
  if(ctx.count>0)return '你暂时领先。挡住直击路线，或拉开两只计分壶的间距。';
  return ctx.hammer?'你有后手，可以先在侧翼布局，留出通向圆心的直线。':'你先投。封住中路，逼对方从较难的弧线进攻。'
 }
 function notebook(g,choices){
  const t=E.turn(g),last=g.log.at(-1);
  const headline=last?`上壶 · ${team(g,last.t)}　${A.labels[last.kind]}${last.intent?' / '+A.plans[last.intent]:''}`:'本局首投';
  const list=choices.map((c,i)=>{
   const score=c.actual===0?'双方无分':team(g,c.actual>0?t:1-t)+' '+Math.abs(c.actual)+' 分';
   return `<button class="optionline" data-action="route${i}">
    ${sheet(g.board,c.m)}
    <span><strong>${A.labels[c.kind]}</strong> <small>${c.fragile?'角度敏感':'无擦冰'}</small>
    <span>${A.info[c.kind]}</span>
    <b>预计　${score}　→</b></span></button>`
  }).join('');
  return `<div class="eyebrow">${headline}</div><p>${human(g)}</p>
   <div class="playlines">${list||'当前没有合适的示例线路。'}</div>
   <p>点图带入投线，仍需手动定点。预测只计算这一投，未包含对手反击。投线左右偏 3.5 厘米可能丢分时标记为角度敏感。</p>`
 }
 function film(g){
  if(!g.log.length)return '';
  const rows=g.log.map((r,i)=>{
   const points=r.net===0?'无分':team(g,r.net>0?r.t:1-r.t)+' '+Math.abs(r.net);
   const spin=['强左','左','直','右','强右'][r.spin+2];
   return `<tr><td class="${r.t?'blue':'red'}">${team(g,r.t)}</td>
    <td>${A.labels[r.kind]}${r.intent?'<small>'+A.plans[r.intent]+'</small>':''}</td>
    <td>${spin} · ${(r.power/10).toFixed(1)}</td><td>${points}</td></tr>`
  }).join('');
  return column('本局投壶记录 · '+g.log.length+' 投',
   `<table><tr><th>队伍</th><th>结果 / 意图</th><th>旋向 / 力度</th><th>暂得</th></tr>${rows}</table>`)
 }
 function badge(g){
  const t=g.tour,goal=T.goals[t.goal];
  return `<div class="objective ${t.met?'earned':''}"><b>${t.met?'已达成':'本站目标'}　${goal.name}</b>　${goal.text}${g.stage<5&&!t.met?' 晋级下一站可得 1 点调度。':''}</div>`
 }
 function route(g){
  const schedule=T.route(g);
  return '<div class="itinerary">'+schedule.map((s,i)=>{
   const result=g.tour.rounds[i]?.[0];
   const venue=E.venues[i];
   const rival=i===5&&g.stage<5&&!result?'前二争冠':E.teams[s.opponent];
   return `<div class="${i===g.stage?'here':''}"><b>${venue}</b><span>${rival}</span><small>${result?result[2]+' ∶ '+result[3]:E.ice[s.ice].name}</small></div>`
  }).join('')+'</div>'
 }
 function results(g){
  const t=g.tour;
  const latest=t.rounds.at(-1);
  const elsewhere=latest?.slice(1).map(([a,b,x,y])=>`${E.teams[a]} ${x}∶${y} ${E.teams[b]}`).join('　·　');
  const log=t.rounds.map((games,i)=>`<h3>${E.venues[i]}</h3><p>`+
   games.map(([a,b,x,y])=>`${E.teams[a]} ${x} ∶ ${y} ${E.teams[b]}`).join('　')+'</p>').join('');
  return badge(g)+(elsewhere?`<p>同期战报　${elsewhere}</p>`:'')+
   column('巡回赛程与全场比分',route(g)+log+'<p>循环赛按胜场、净分、初始顺位排名。前两名进入决赛，排名较高的队首局后手。其他对阵按冰况与后手模拟三局。</p>')
 }
 function deployment(g,draft){
  const t=g.tour,stop=T.route(g)[g.stage],first=!g.history.length;
  const opponent=E.teams[g.opponent],club=T.clubs[g.opponent];
  const call=g.hammer?T.cpuOpening(g):draft.call;
  const preview=T.formation(call,g.hammer);
  const ice=first&&draft.staff===1?stop.alt:g.ice;
  const crews=E.roles.map((r,i)=>{
   const f=draft.staff===2&&draft.role===i?0:t.fatigue[i];
   return tab('crew',i,draft.role,r.name,`${f?'疲劳 '+f:'就绪'} · 绿区 ${Math.round((r.zone+g.skills[0]*.05-f*.03)*100)}%<br>擦冰 ${(r.brush+g.skills[1]*.5-f*.3).toFixed(2)} 秒`)
  }).join('');
  const roster=first?`<h3>本站首发 <small>　连续出场会疲劳，轮休恢复 1 级</small></h3>
   <div class="options">${crews}</div>
   <h3>调度 · 剩余 ${t.tokens} 点</h3><div class="options">
   ${tab('staff',0,draft.staff,'保留点数','维持原冰况')}
   ${tab('staff',1,draft.staff,'换'+E.ice[stop.alt].name,'双方换冰 · 1 点',!t.tokens)}
   ${tab('staff',2,draft.staff,'恢复体力','首发清疲劳 · 1 点',!t.tokens||!t.fatigue[draft.role])}
   </div>`:'';
  const formations=g.hammer?`<p>${opponent}布阵 · ${T.formations[call].name}</p>`:
   `<div class="options grid">${T.formations.map((f,i)=>tab('layout',i,draft.call,f.name)).join('')}</div>`;
  const note=call?'先手方门卫在圆前，后手方接应壶在营内，各队仍投 4 壶。':'双方从空场起投，每场各有一次后手布阵机会，加赛禁用。';
  const remeet=g.stage===5&&g.reads.length?'决赛重逢 · '+A.observations[A.scouting(g)]:'';
  return `<div class="eyebrow">对阵 ${opponent}　/　${E.styles[g.style]} · ${E.roles[club.role].name}　/　${E.levels[g.level]}</div>
    ${first?'<p>'+club.scout+(remeet?'<br>'+remeet:'')+'</p>':''}
    ${badge(g)}${roster}
    <h3>${team(g,g.hammer)}后手　·　${E.ice[ice].name} <small>${E.ice[ice].info}</small></h3>
    <div class="setplay">${sheet(preview)}<div>${formations}<p>${T.formations[call].text}</p></div></div>
    <p>${note}</p>
    ${column('赛程与布阵说明',route(g)+'<p>只有后手能启动布阵。净冰开局保留机会，接应壶可参与计分，门卫受前 3 投保护。疲劳上限 2 级，每级减少 3 个百分点的定点绿区和 0.3 秒擦冰时间。本站目标只在常规局统计。</p>')}`
 }
 function seasonRecord(g){
  const rank=g.stage===5?g.winner+1:1+E.standings(g).findIndex(r=>!r.id);
  return {seed:g.seed,level:g.level,rank,wins:g.table[0].wins,diff:g.table[0].diff,medals:g.tour.completed};
 }
 function clubData(raw){
  const empty={count:0,badges:0,best:[0,0,0],recent:[]};
  try{
   if(!raw||raw.length>8192)return empty;
   const d=JSON.parse(raw),n=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
   if(!n(d.count,999999)||!n(d.badges,255)||!Array.isArray(d.best)||d.best.length!==3||!d.best.every(x=>n(x,6)))return empty;
   if(!Array.isArray(d.recent)||d.recent.length>6||!d.recent.every(r=>n(r.seed,2147483647)&&n(r.rank,6)&&r.rank>0&&n(r.level,2)&&n(r.wins,5)&&Number.isInteger(r.diff)&&Math.abs(r.diff)<=1000&&n(r.medals,255)))return empty;
   return d
  }catch{return empty}
 }
 function addRecord(data,g){
  const r=seasonRecord(g);
  data.count++;data.badges|=r.medals;
  data.best[r.level]=Math.min(data.best[r.level]||6,r.rank);
  data.recent=[r,...data.recent].slice(0,6);
  return data
 }
 function archive(data){
  const list=data.recent.map((r,i)=>`<button data-action="season${i}"><b>${E.levels[r.level]} · 第 ${r.rank} 名</b>
   <span>循环赛 ${r.wins} 胜　净分 ${r.diff}</span><small>重走赛程 →</small></button>`).join('');
  const badges=T.goals.map((goal,i)=>`<div class="${data.badges&(1<<i)?'won':''}"><b>${goal.name}</b><span>${goal.text}</span></div>`).join('');
  return `<p>已完成 ${data.count} 季　·　${E.levels.map((s,i)=>s+' '+(data.best[i]?'第 '+data.best[i]+' 名':'未完赛')).join('　')}</p>
   <h3>赛季徽章</h3><div class="trophies">${badges}</div>
   <h3>最近赛季</h3><div class="seasons">${list||'<p>完赛后在这里重走相同赛程。</p>'}</div>`
 }
 function marginText(value){
  return value===null?'未练习':value>0?'得 '+value+' 分':value<0?'失 '+Math.abs(value)+' 分':'空局';
 }
 function library(clips){
  const rows=clips.map((c,i)=>{
   const g=E.load(c.snapshot,false);
   const stage=E.venues[g.stage],end=g.extra?'加赛':'第 '+(g.history.length+1)+' 局';
   return '<button class="optionline" data-action="clip'+i+'">'+sheet(g.board)+
    '<span><strong>'+stage+' · '+end+'</strong><span>对阵 '+E.teams[g.opponent]+' · '+E.levels[g.level]+' · '+
    (g.hammer?'先手':'后手')+'</span><b>原局'+marginText(c.original)+'　→</b><span>练习最佳　'+marginText(c.best)+'</span></span></button>';
  }).join('');
  return '<p>保留最近六个联赛残局。从赤隼最后一投重练，先手局还要应对对手的新反击。练习不改变正式赛果。</p><div class="playlines">'+rows+'</div>';
 }
 window.CurlingCoach={notebook,film,badge,route,results,deployment,clubData,addRecord,archive,library,marginText};
})();
