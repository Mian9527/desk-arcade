import {traits, colors, heroes, leaders, buddies, cues, modes, sheets, traitText, eightText, daySeed} from './roster.mjs'
import {gear} from './gear.mjs'
import {perks} from './perks.mjs'
import {medals,medalCount,secretEndings} from './honors.mjs'
import {spots, routeText, routeOptions, routeBlock, stories, acts, photos} from './journey.mjs'
import {bosses,twists} from './rivals.mjs'
import {duets,partners} from './duets.mjs'
import {printPath} from './live/prints.mjs'
import {weapons} from './weapons.mjs'
import {owners} from './attack-preview.mjs'

// 所有动态文本都来自本地配置或受限数值。来自存档的标识符单独转义。
export const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export function btn(action,html,cls='',opts={}){
  return `<button type="button" data-act="${action}" class="${cls}" ${opts.off?'disabled':''} ${opts.tip?'title="'+esc(opts.tip)+'" aria-label="'+esc(opts.tip)+'"':''} ${opts.pressed!=null?'aria-pressed="'+opts.pressed+'"':''}>${html}</button>`
}
const symbols={
  ball:'<circle cx="12" cy="12" r="10" fill="#ff8f31" stroke="#24122a"/><path d="M4 6c6 5 10 6 16 12M17 4C11 9 9 14 7 20M2 13c4-1 7-6 7-10M15 21c-1-4 2-9 7-10" stroke="#482040"/>',
  coin:'<circle cx="12" cy="12" r="10" fill="#ffcf42" stroke="#783912"/><circle cx="12" cy="12" r="7" stroke="#ffef85"/><path d="M13 5l-6 8h4l-1 6 7-9h-5z" fill="#ad571a" stroke="none"/>',
  heart:'<path fill="#ff5176" stroke="#851745" d="M12 21 3 12C-2 5 6-1 12 6 18-1 26 5 21 12Z"/><path stroke="white" d="M5 9q0-3 3-3"/>',
  xp:'<path d="M3 14l9-9 9 9M3 21l9-9 9 9"/>',
  star:'<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill="#ffcf37" stroke="#702843"/>',
  crown:'<path fill="#ffce49" stroke="#70331b" d="m2 6 6 5 4-9 4 9 6-5-3 14H5Z"/><path d="M5 16h14" stroke="#ac5628"/>',
  play:'<path fill="currentColor" d="M6 3v18l15-9Z"/>',
  pause:'<path stroke-width="5" d="M7 5v14M17 5v14"/>',
  back:'<path d="M20 12H4m7-8-8 8 8 8"/>',
  lock:'<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/>',
  open:'<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0M12 15v2"/>',
  roll:'<path d="M3 11a9 9 0 0 1 16-5l2 3m0-6v6h-6M21 13a9 9 0 0 1-16 5l-2-3m0 6v-6h6"/>',
  sound:'<path d="M3 8h4l6-5v18l-6-5H3Zm14 0q4 4 0 8m3-11q6 7 0 14"/>',
  mute:'<path d="M3 8h4l6-5v18l-6-5H3Zm13 1 6 6m0-6-6 6"/>',
  help:'<circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 1 1 4 3q-1 1-1 2m0 3v.3"/>',
  clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 3"/>',
  bolt:'<path d="M14 1 4 14h7l-1 9 10-14h-7Z" fill="#fcda42" stroke="#6a391e"/>',
  bag:'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V3h8v4m-14 5h20m-10-2v4"/>',
  group:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 6 0 0 1 14 0v2M16 5a4 4 0 0 1 0 7M19 15q3 1 3 6"/>',
  shield:'<path d="m12 2 9 4-2 10-7 6-7-6L3 6z" fill="#55e4f8" stroke="#235f7d"/>',
  trophy:'<path d="M6 3h12v5q0 7-6 7T6 8V3Zm0 2H2q0 7 6 7m10-7h4q0 7-6 7m-4 3v5m-5 1h10"/>',
  swords:'<path d="m3 3 4 1 13 16m-5-2 4-4M21 3l-4 1L4 20m5-2-4-4" stroke-width="3"/>'
}
export const icon=k=>`<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="2">${symbols[k]||''}</svg>`
function imageURL(path){
  return typeof localArt==='undefined'?path:localArt[path]
}
const newLooks=new Set([1,3,37,38,39,40,41,54])
export function face(id,cls=''){
  const layer=src=>cls==='panelFace'?`<img alt="" draggable="false" src="${src}">`:''
  if(newLooks.has(id)){
    const print=imageURL(printPath(id))
    return `<span aria-hidden="true" class="face ${cls}" data-print="${id}" style="--print:url(${print})">${layer(print)}</span>`
  }
  const phone=id===4?'<svg aria-hidden="true" viewBox="0 0 200 200" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"><path d="M36 145L40 125Q56 122 65 131L61 150L54 158L44 187H30Z" fill="#ffe9c7"/><g data-handset transform="rotate(15 46 151)"><rect x="27" y="108" width="38" height="74" rx="5" fill="#ff6900" stroke="#23162d" stroke-width="3"/><rect x="30" y="112" width="23" height="22" rx="4" fill="#241931"/><path stroke="white" stroke-width="3" fill="none" d="M37 170v-10h11v10m-6-8v8m12-12v12"/><circle cx="37" cy="119" r="4" fill="#83d6ff"/><circle cx="37" cy="128" r="4" fill="#83d6ff"/><circle cx="47" cy="119" r="3" fill="white"/></g><path d="M18 148Q29 133 47 143Q55 155 33 152Q52 156 42 165Q25 161 18 169" fill="#ffddae" stroke="#28162f" stroke-width="2"/></svg>':''
  const sheet=imageURL('art/'+sheets[Math.floor(id/9)]+'.webp')
  const pos=`${id%3*50}% ${Math.floor(id%9/3)*50}%`
  const focus=cls==='panelFace'?';--focus:'+pos:''
  return `<span aria-hidden="true" class="face ${cls}" style="${phone?'position:relative;':''}background-image:url(${sheet});background-position:${pos}${focus}">${layer(sheet)}${phone}</span>`
}
export const stars=n=>'<span class="stars">'+'★'.repeat(n)+'</span>'
export const traitColor=t=>colors[traits.indexOf(t)]
const glyph=['球','鸡','唱','带','武','梗','甲','分','制','时','闪','援']
export const badge=t=>`<i class="badge" style="--tag:${traitColor(t)}">${glyph[traits.indexOf(t)]}</i>`
export const tags=h=>h.tags.map(t=>`<span class="tag" style="--tag:${traitColor(t)}">${t}</span>`).join('')
const gearArt=[
  icon('ball'),
  '<path d="M3 2h4l2 12h6L17 2h4l-2 15H5Z" fill="#cdeaff"/><path d="M4 13h16l1 8H3z" fill="#7397f1"/><path d="M6 11h4v4H6zm8 0h4v4h-4z" fill="#ffda57"/><path d="M9 17h6" stroke="#fff"/>',
  '<rect x="8" y="1" width="8" height="14" rx="4" fill="#fb8bcc"/><path d="M8 5h4M8 8h3M8 11h4"/><path d="M5 9v1a7 7 0 0 0 14 0V9m-7 8v4m-4 0h8" stroke="#ecfaff" stroke-width="2.2"/>',
  '<path d="M20 14a8 8 0 0 1-16 0C4 10 7 2 12 2s8 8 8 12z" fill="#ffdcad"/><path d="M8 11q.5-4 4-6" stroke="#fff" stroke-width="3"/><path d="m7 15 3-2 3 3 2-2" stroke="#af7145"/>',
  '<path d="M10 7V3H7V1h11v3h-4v4" fill="#ffd74d"/><rect x="5" y="7" width="14" height="15" rx="3" fill="#74ffb4"/><path d="M6 11h12v7H6z" fill="#207e69"/><path d="m10 15 4-2-2 3" stroke="#fff"/>',
  '<path d="M2 9q0-4 4-2l3 2 3-3 5 7 5 2v5H2z" fill="#ff5f64"/><path d="m6 13 7 3 7-1M2 17h20v4H2z" fill="#fff6e2"/><path d="m12 10 2-1m0 4 2-1" stroke="white"/>',
  '<rect x="9" y="1" width="6" height="5" rx="1" fill="#fa993d"/><circle cx="12" cy="14" r="9" fill="#fbbe38"/><circle cx="12" cy="14" r="6.6" fill="#fff4d5"/><path d="M12 9v5l3 1"/>',
  '<path d="M3 16v-4a9 9 0 0 1 18 0v4" stroke="#a88cff" stroke-width="4"/><path d="M3 12c0-13 18-13 18 0"/><rect x="1" y="11" width="7" height="10" rx="3" fill="#6ee3ff"/><rect x="16" y="11" width="7" height="10" rx="3" fill="#6ee3ff"/>',
  '<path d="M2 8h5l2-4h7l2 4h4v13H2Z" fill="#ffe45e"/><circle cx="12" cy="14" r="5.5" fill="#73b1e9"/><path d="m10 14 2-2" stroke="white" stroke-width="3"/><path d="M5 10h1"/>',
  '<rect x="1" y="4" width="22" height="17" rx="4" fill="#ff8259"/><path d="M3 7h18v10H3z" fill="#fff3e0"/><path d="M14 7v10"/><circle cx="8" cy="12" r="3" fill="#ffb826" stroke="#e78024"/><path d="m17 10 1 4" stroke="#4dbe4e" stroke-width="3"/>'
].map((shape,i)=>i?`<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" stroke="#27122f" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" fill="none">${shape}</svg>`:shape)
export function item(id) {
  const g=gear[id]
  return `<span aria-hidden="true" class="item ${id>=10?'built':''}">${g.parts.map(p=>'<i>'+gearArt[p]+'</i>').join('')}</span>`
}
export const guideBtn=()=>btn('guide',icon('help'),'iconbtn',{tip:'玩法'})
export const soundBtn=ui=>btn('sound',icon(ui.mute?'mute':'sound'),'iconbtn',{tip:ui.mute?'开启音效':'关闭音效'})
export const top=(ui,title,back='home')=>`<nav class="navbar">${btn(back,icon('back')+'返回','minor')}<h2>${title}</h2>${guideBtn()}${soundBtn(ui)}</nav>`
const modesText=['轻松','进阶','地狱']
const floorLabel=s=>s.mode==='tour'&&s.challenge?' · '+esc(s.challenge)+' 层':''
const levelTip=['适合初次组队','对手攻击与体力 +19%（镜像除外），败场多扣 2 人气','对手攻击与体力 +40%（镜像除外），败场多扣 4 人气']
function todayBest(ui){
  const seed=daySeed()
  return ui.rows.reduce((n,r)=>r.phase==='end'&&r.mode==='daily'&&r.initial===seed?Math.max(n,r.score):n,0)
}
export function resumeButton(ui){
  const last=ui.rows.find(r=>r.phase!=='end'&&r.leader!=null)
  return last?btn('resume:'+esc(last.id),face(last.leader)+(last.mode==='studio'?'继续排练':'继续'+floorLabel(last)+' · 第 '+last.month+' 月'),'resume'):''
}
export function homePage(ui) {
  return `<div id="home">
    <div class="poster"><img width="1671" height="941" src="${imageURL('art/home-qcd.webp')}" alt="球出道" fetchpriority="high">
      ${btn('new','开始练习','hot play')}${btn('album','图鉴','hot book')}${btn('guide','玩法','hot help')}
    </div>
    <footer>${resumeButton(ui)}
      ${btn('records',icon('clock')+'录像厅','minor')}${btn('daily','每日舞台','minor')}${btn('album:4',icon('trophy')+'<span>'+ui.earned.size+' / '+medalCount+'</span>','minor',{tip:'查看奖章'})}${soundBtn(ui)}
    </footer></div>`
}
export function choose(ui){
  const h=heroes[ui.leader]
  const mate=heroes[buddies[h.id]]
  const duo=partners(h.id).find(d=>d.other===mate.id)
  const best=todayBest(ui)
  const note=(k,m)=>k==='daily'&&best?'本机今日最高 '+best+' 分':m.text
  return `${top(ui,ui.rematch?'同赛程再战':'组建战队')}
  <div class="casting">
    <div class="setup">
      <h1 class="ribbon">${ui.rematch?'这回换谁带队？':'选个队长带飞全场'}</h1>
      <div class="modes">${Object.entries(modes).filter(([k])=>k!=='studio').map(([k,m])=>btn('mode:'+k,m.name+'<small>'+note(k,m)+'</small>','',{pressed:ui.mode===k})).join('')}</div>
      <div class="switches">${modesText.map((n,i)=>btn('difficulty:'+i,n,'',{pressed:ui.level===i,off:ui.mode==='daily'&&i!==0,tip:n+' · '+levelTip[i]})).join('')}</div>
      ${ui.mode==='tour'?btn('floors','规则挑战'+(floorLabel(ui)||' · 选层'),'floorEntry',{pressed:!!ui.challenge}):''}
      <article class="profile paper">
        ${face(h.id)}
        <div>${btn('sample:'+h.id,icon('play')+'试招','trySkill',{tip:'试招 · '+h.skill})}<h2>${h.name}</h2><div>${tags(h)}</div><strong>${h.skill}</strong><p>${h.desc}</p></div>
        <section>${icon('bolt')}救场 · ${cues[h.id][0]}<p>${cues[h.id][1]}。</p></section>
      </article>
      <div class="launch">${btn('start',icon('play')+(ui.rematch?'挑战同赛程':'带队上场'),'lime primary')}
        ${ui.rematch?'':btn('studio','自由排练 <small>8 人</small>','primary rehearse',{tip:'自由排练 · 直接上场八人，可换队员、首领和赛制'})}</div>
    </div>
    <div class="castingList">
      <div class="captains">${leaders.map(id=>btn('leader:'+id,face(id)+'<b>'+heroes[id].name+'</b>','captain',{pressed:id===h.id})).join('')}</div>
      ${btn('pairSample:'+duo.id,face(h.id)+face(mate.id)+'<span>'+h.name+' ＋ '+mate.name+'</span><b>'+duo.name+'</b>'+icon('play'),'pairSample',{tip:'试合拍 · '+duo.name+' · '+duo.text})}
    </div>
  </div>`
}
export function samplePanel(take,arena,loop=true){
  const {id,kind,pairId,title,desc}=take
  const attack=btn('tryAttack',face(owners[id].face)+'<span><small>普攻</small>'+weapons[id].name+'</span>','tryMove',{pressed:kind==='attack'})
  const skill=heroes[id]?btn('trySkill',face(id)+'<span><small>绝招</small>'+heroes[id].skill+'</span>','tryMove',{pressed:kind==='skill'}):''
  const cue=cues[id]?btn('tryCue',icon('bolt')+'<span><small>救场</small>'+cues[id][0]+'</span>','tryMove',{pressed:kind==='cue'}):''
  const pairs=partners(id).map(pair=>btn('tryDuo:'+pair.id,face(pair.other)
    +'<span><small>合拍 · '+heroes[pair.other].name+'</small>'+pair.name+'</span>',
    'tryMove',{pressed:kind==='duet'&&pairId===pair.id})).join('')
  const browse=kind==='attack'?`<div class="weaponBrowse">
    ${btn('prevAttack','上一件','minor')}<small>${id+1} / ${owners.length}</small>${btn('nextAttack','下一件','minor')}
  </div>`:''
  return `<div class="showcase"${browse?' data-weapon="'+id+'"':''}>
    <div class="samplePlay">
      <div class="sampleFilm">${arena}<canvas aria-hidden="true"></canvas></div>
      <div class="sampleInfo">
        <div><h3>${title}</h3><p>${desc}</p></div>
        <div class="sampleControls">
          ${btn('loopSample','循环','minor',{pressed:loop})}
          ${btn('replaySample',icon('roll')+'重播','lime')}
          ${btn('fullSample','<span>全屏</span><span>退出全屏</span>','minor sampleZoom')}
        </div>
      </div>
    </div>
    <div class="tryList">${browse}${attack}${skill}${cue}${pairs}</div>
  </div>`
}

export function records(ui){
  return top(ui,'录像厅')+'<div class="library"><p class="recordEdition">仅列本版录像，旧版存档仍保留。</p>'+(ui.rows.filter(r=>r.leader!=null).map(r=>{
    const date=new Date(Number(r.id.split('-')[0]))
    const when=(date.getMonth()+1)+' 月 '+date.getDate()+' 日 '+date.toTimeString().slice(0,5)
    return `<article class="record paper">${face(r.leader)}<div><b>${heroes[r.leader].name} · ${modes[r.mode].name}${floorLabel(r)}</b>
      <small>${when}　${modesText[r.difficulty]}　${r.mode==='studio'?r.wins+' 胜 '+r.losses+' 负':r.month+' 月 · '+r.score+' 分'} · ${r.seq+1} 步</small></div>
      ${r.phase==='end'?'<strong>'+esc(r.reason)+'</strong>':btn('resume:'+esc(r.id),'继续','lime')}
      ${r.phase==='end'&&r.mode!=='daily'&&r.mode!=='studio'?btn('rematch:'+esc(r.id),'同赛程','minor',{tip:'保留对手和行程，换个队长重试'}):''}
      ${btn('watch:'+esc(r.id),'复盘')}</article>`
  }).join('')||'<div class="empty"><h2>摄影师还没开机</h2>'+btn('new','去组队','lime primary')+'</div>')+'</div>'
}
export function album(ui){
  const tab=ui.tab
  const titles=['队员 '+heroes.length,'羁绊 '+traits.length,'强化 '+Object.keys(perks).length,'装备 '+gear.length,'奖章 '+ui.earned.size+'/'+medalCount,'合拍 '+duets.length,'武器 '+weapons.length]
  const seen=new Set(ui.rows?.filter(r=>r.phase==='end'&&r.victory&&r.mode!=='studio').map(r=>r.reason))
  titles.push('结局 '+secretEndings.filter(c=>seen.has(c.name)).length+'/'+secretEndings.length)
  const head=top(ui,'全员图鉴')+`<div class="tabs">${[0,6,1,2,3,4,5,7].map(i=>btn('album:'+i,titles[i],i===6?'weaponBook':'',{pressed:i===tab})).join('')}</div>`
  if(tab===7)return head+`<p class="secretLead">通关时按编号揭晓首个达成的隐藏结局</p>
    <ol class="secretShelf">${secretEndings.map(({name,face:id,hint,goal},i)=>{
      const found=seen.has(name)
      return `<li class="paper${found?' foil':''}">
        ${found?face(id):'<span class="mystery">'+icon('lock')+'</span>'}
        <div><h3>${String(i+1).padStart(2,'0')}　${found?name:'未揭晓'}</h3>
        <p>${found?goal:hint}</p></div></li>`
    }).join('')}</ol>`
  if(tab===6){
    const group=(title,first,end)=>`<h3>${title}</h3><ul>${weapons.slice(first,end).map(({id,name})=>{
      const owner=owners[id]
      const mark='<canvas data-weapon-icon="'+id+'" aria-hidden="true" width="128" height="128"></canvas>'
      const label=face(owner.face)+'<span><small>'+owner.name+'</small>'+name+'</span>'+mark
      return '<li>'+btn('attack:'+id,label,'weaponCard',{tip:owner.name+' · '+name+' · 试普攻'})+'</li>'
    }).join('')}</ul>`
    const extras=heroes.length+bosses.length
    return head+'<div class="weaponShelf">'+group('队员',0,heroes.length)+group('首领',heroes.length,extras)+group('召唤物',extras)+'</div>'
  }
  let content
  if(tab===0)content=heroes.map(h=>`<article class="paper bio ${ui.earned.has('cast'+h.id)?'foil':''}">${face(h.id)}
    <div>${btn('sample:'+h.id,icon('play'),'trySkill',{tip:'试招 · '+h.skill})}<h3>${h.name} <small>原价 ${icon('coin')}${h.cost} · ${h.role}</small></h3>${tags(h)}<p><b>${h.skill}</b>　${h.desc}</p></div></article>`).join('')
  else if(tab===1)content=traits.map(t=>`<article class="paper"><h3>${badge(t)} ${t} · 2 / 4 / 6${eightText[t]?' / 8':''}</h3><p>${traitText[t]}</p>${eightText[t]?'<p><b>8 人</b>　'+eightText[t]+'</p>':''}<div class="minis">${heroes.filter(h=>h.tags.includes(t)).map(h=>btn('bio:'+h.id,face(h.id),'',{tip:h.name})).join('')}</div></article>`).join('')
  else if(tab===2)content=Object.values(perks).map(p=>`<article class="paper"><h3>${p.name}</h3><p>${p.text}</p></article>`).join('')
  else if(tab===3)content=gear.map(g=>`<article class="paper"><h3>${item(g.id)} ${g.name}</h3>
      <small>${g.id<10?'基础散件':g.parts.map(k=>gear[k].name).join(' ＋ ')}</small><p>${g.text}</p></article>`).join('')
  else if(tab===5)content=duets.map(d=>`<article class="paper">${btn('pairSample:'+d.id,icon('play'),'trySkill',{tip:'试合拍 · '+d.name})}<h3>${d.name}</h3><p>${d.text}</p><div class="minis">
    ${[d.a,d.b].map(id=>btn('bio:'+id,face(id),'',{tip:heroes[id].name})+'<small>'+heroes[id].name+'</small>').join('')}</div></article>`).join('')
  else content=Object.values(medals).map(m=>`<article class="paper medal ${ui.earned.has(m.key)?'foil':''}">${m.face!=null?face(m.face):icon('trophy')}<div><h3>${m.name} <small>${m.group}</small></h3><p>${m.goal}</p></div></article>`).join('')
  return head+'<div class="tiles">'+content+'</div>'
}
export function travelNote(s,end=false) {
  const {headline,hint,history=[]}=s.travel||{}
  const line=s.phase==='route'&&headline&&history.length?history.at(-1):headline
  const log=end&&history.length?`<details><summary>沿途手记 · ${history.length} 条</summary>
    <ol>${history.map(line=>'<li>'+esc(line)+'</li>').join('')}</ol></details>`:''
  return line||hint||log?`<aside class="travelNote">${line?'<b>'+esc(line)+'</b>':''}
    ${hint?'<span>'+esc(hint)+'</span>':''}${log}</aside>`:''
}
function routeStop(s,k,i,target){
  const [title,action]=spots[k]
  const options=routeOptions(s,k)
  const selected=options.find(o=>o.value===target&&!o.disabled)||options.find(o=>!o.disabled)||options[0]
  const reason=routeBlock(s,k,selected?.value)||(selected?.disabled?'暂无合适队员':'')
  const picker=selected?`<select data-target="${i}" aria-label="${title} · 选择队员" ${selected.disabled?'disabled':''}>
    ${options.map(o=>`<option value="${o.value}" ${o===selected?'selected':''} ${o.disabled?'disabled':''} data-detail="${esc(o.detail||'')}">${esc(o.label)}</option>`).join('')}
  </select>${selected.detail?'<small aria-live="polite">'+esc(selected.detail)+'</small>':''}`:''
  const branch=k>=12
  const cell=branch?k-12:k,cols=branch?2:4,rows=branch?2:3
  const position=`${cell%cols*100/(cols-1)}% ${Math.floor(cell/cols)*100/(rows-1)}%`
  return `<article class="stop" data-stop="${k}">
    <div class="illustration" aria-hidden="true"><span class="venue${branch?' branch':''}" style="background-position:${position}"></span></div>
    <h2>${title}</h2>
    <p>${esc(routeText(s,k))}</p>
    <footer>${picker}${btn('route:'+i,reason?esc(reason):action+icon('play'),'depart',{off:!!reason})}</footer>
  </article>`
}
function routeMap(s,target){
  const forecast=bosses[s.rival.boss]?.tip||twists[s.rival.twist]?.[1]
  const stop=s.routes[1]
  const trail=stop>=12&&stop<=15?(stop===15?[12,15]:[12,13,14]):[]
  return `<section class="trip road">
    <h1 class="ribbon">第 ${s.month} 月 · 去哪儿？</h1>
    <p>${s.rival.boss>=0?'大考':'下场对手'} · ${esc(s.rival.name)}${forecast?'　'+esc(forecast):''}</p>
    ${trail.length?`<ol class="trail" aria-label="假发支线">${trail.map(k=>`<li ${k===stop?'aria-current="step"':''}>${spots[k][0]}</li>`).join('')}</ol>`:''}
    <div class="options">${s.routes.map((k,i)=>routeStop(s,k,i,target)).join('')}</div>
    ${travelNote(s)}
  </section>`
}
export function trip(s,target) {
  let title,body,subtitle='',cls=''
  const choice=(act,index,art,heading,note)=>btn(act+':'+index,`<span class="illustration">${art}</span><strong>${heading}</strong><span>${note}</span>`,'choice')
  if(s.phase==='route')return routeMap(s,target)
  if(s.phase==='event'){
    const [name,line,a,actA,b,actB]=stories[s.story]
    title=name;subtitle=line;cls='duo'
    body=choice('story',0,face((s.story+9)%heroes.length),a,acts[actA])+choice('story',1,face((s.story+19)%heroes.length),b,acts[actB])
  }else if(s.phase==='location'){
    const [name,src,[l,t,w,h]]=photos[s.photo]
    return `<div class="photoPage"><h1 class="ribbon">${name}</h1><p id="hint">摄影师说有个老熟人。点一下你觉得眼熟的地方。</p>
      <div class="photo"><img src="${imageURL('art/'+src)}" alt="${name}"><button style="left:${l}%;top:${t}%;width:${w}%;height:${h}%" data-act="spot:1" aria-label="检查线索"></button></div>
      ${btn('spot:0','直接回棚','minor')}</div>`
  }else{
    title='导演加戏 · 选一项强化'
    subtitle=s.notice
    body=s.offer.map((key,i)=>{
      const p=perks[key],id=Number.isInteger(p.selector)?p.selector:null
      const art=id!=null?face(id):p.tag||p.selector?badge(p.tag||p.selector):icon(['bolt','star','coin'][s.month%3])
      return choice('perk',i,art,p.name,p.text)
    }).join('')
  }
  return `<div class="trip"><h1 class="ribbon">${title}</h1>${subtitle?'<p>'+subtitle+'</p>':''}<div class="options ${cls}">${body}</div></div>`
}
