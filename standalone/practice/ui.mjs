import {iconFrame,cueSheet,cueSlot,cueStyle} from './icon-atlas.mjs'
import {ranks,aliases,parallel,groups,openingBar} from './gallery.mjs'
import {traits, colors, heroes, leaders, buddies, cues, modes, traitText, eightText, daySeed,dailyPlan} from './roster.mjs'
import {dailyRank,dailyTickets} from './archive.mjs'
import {altIds,cardGoals,deriveCollection,secretAchievements,allOpenings} from './collection.mjs'
import {gear} from './gear.mjs'
import {perks} from './perks.mjs'
import {medals,medalCount,secretEndings} from './honors.mjs'
import {spots, routeText, routeOptions, routeBlock, stories, acts, photos} from './journey.mjs'
import {bosses,twists} from './rivals.mjs'
import {duets,partners} from './duets.mjs'
import {printPath,jersey,letterCut,pincers,wigCut,shortFur,wingPods,mechFists,sleeves} from './live/prints.mjs'
import {riceCut,chopCut} from './attack-art.mjs'
import {weapons} from './weapons.mjs'
import {owners} from './attack-preview.mjs'

// 所有动态文本都来自本地配置或受限数值。来自存档的标识符单独转义。
export const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export function btn(action,html,cls='',opts={}){
  return `<button type="button" data-act="${action}" class="${cls}" ${opts.off?'disabled':''} ${opts.tip?'title="'+esc(opts.tip)+'" aria-label="'+esc(opts.tip)+'"':''} ${opts.pressed!=null?'aria-pressed="'+opts.pressed+'"':''}>${html}</button>`
}
const symbols={
  music:'<path d="M8 17V5l13-3v12M8 9l13-3"/><ellipse cx="5" cy="18" rx="3" ry="2.5"/><ellipse cx="18" cy="15" rx="3" ry="2.5"/>',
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
  film:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="M10 9v6l5-3z" fill="currentColor"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v5m10-5v5M4 10h16m-12 5 3 3 5-5"/>',
  bolt:'<path d="M14 1 4 14h7l-1 9 10-14h-7Z" fill="#fcda42" stroke="#6a391e"/>',
  bag:'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V3h8v4m-14 5h20m-10-2v4"/>',
  group:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 6 0 0 1 14 0v2M16 5a4 4 0 0 1 0 7M19 15q3 1 3 6"/>',
  shield:'<path d="m12 2 9 4-2 10-7 6-7-6L3 6z" fill="#55e4f8" stroke="#235f7d"/>',
  trophy:'<path d="M6 3h12v5q0 7-6 7T6 8V3Zm0 2H2q0 7 6 7m10-7h4q0 7-6 7m-4 3v5m-5 1h10"/>',
  swords:'<path d="m3 3 4 1 13 16m-5-2 4-4M21 3l-4 1L4 20m5-2-4-4" stroke-width="3"/>'
}
export const icon=k=>`<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="2">${symbols[k]||''}</svg>`
export function imageURL(path){
  return typeof localArt==='undefined'?path:localArt[path]
}
export function cueIcon(id,large=false){
  const slot=cueSlot(id)
  if(slot<0)return ''
  return '<i aria-hidden="true" class="cueArt'+(large?' face':'')+'" style="background-image:url('+imageURL(cueSheet)+');'+cueStyle(slot)+'"></i>'
}
export function face(id,cls='',star=1){
  if((id===2||id===3||id===5||id===6||id===7||id===8||id===9||id===10||id===11)&&(star===2||star===3))return `<span aria-hidden="true" class="face" style="background:transparent url(${imageURL(printPath(id,star))}) center/contain no-repeat"></span>`
  if(id===0&&cls==='shooter')return `<span aria-hidden="true" class="face shooter" style="background:none"><img data-shooter data-tier="${star}" src="${imageURL(printPath(0,star))}" style="width:100%;height:100%;object-fit:contain" alt=""></span>`
  if(cls==='performer'){
    const src=imageURL(printPath(id))
    if(id===31){
      const mask=encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 324 418"><path fill="white" fill-rule="evenodd" d="M0 0H324V418H0Z${riceCut+chopCut}"/></svg>`)
      return `<span aria-hidden="true" class="face performer" style="background:none"><svg viewBox="0 0 324 418" width="100%" height="100%"><ellipse cx="150" cy="79" rx="59" ry="22" fill="#ffeed3"/><image href="${src}" width="324" height="418" style="mask:url(data:image/svg+xml,${mask}) center/100% 100% no-repeat"/><image data-meal href="${src}" width="324" height="418" style="clip-path:path('${riceCut+chopCut}')"/></svg></span>`
    }
    return `<span aria-hidden="true" class="face performer" style="background:url(${src}) center/contain no-repeat"></span>`
  }
  if(id===19&&cls==='dancer'){
    const src=imageURL(printPath(id))
    return `<span aria-hidden="true" class="face dancer" style="background:none;overflow:visible"><svg viewBox="0 0 279 434" width="100%" height="100%" style="overflow:visible"><image href="${src}" width="279" height="434"/>${sleeves.map(cut=>`<path d="${cut}" fill="#60091db0"/>`).join('')}${sleeves.map(cut=>`<image data-sleeve href="${src}" width="279" height="434" style="clip-path:path('${cut}')"/>`).join('')}</svg></span>`
  }
  if(id===17&&cls==='winged'){
    const src=imageURL(printPath(id))
    const mask=encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 426"><path fill="white" fill-rule="evenodd" d="M0 0H384V426H0Z${[...wingPods,...mechFists].map(p=>p.cut).join('')}"/></svg>`)
    return `<span aria-hidden="true" class="face winged" style="background:none;overflow:visible"><svg viewBox="0 0 384 426" width="100%" height="100%" style="overflow:visible"><image href="${src}" width="384" height="426" style="mask:url(data:image/svg+xml,${mask}) center/100% 100% no-repeat"/>${mechFists.map(({cut})=>`<path fill="#242942" d="${cut}"/><g><path stroke="#303b59" stroke-width="19"/><path stroke="#64faff" stroke-width="6"/><image data-fist href="${src}" width="384" height="426" style="clip-path:path('${cut}')"/></g>`).join('')}${wingPods.map(({cut})=>`<image data-wing href="${src}" width="384" height="426" style="clip-path:path('${cut}')"/>`).join('')}</svg></span>`
  }
  if(id===16&&cls==='shiba'){
    const src=imageURL(printPath(id))
    const mask=encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 314 420"><path fill="white" fill-rule="evenodd" d="M0 0H314V420H0Z${wigCut}"/></svg>`)
    return `<span aria-hidden="true" class="face shiba" style="background:none;overflow:visible"><svg viewBox="0 0 314 420" width="100%" height="100%" style="overflow:visible">${shortFur.map(([fill,d])=>`<path fill="${fill}" d="${d}"/>`).join('')}<image href="${src}" width="314" height="420" style="mask:url(data:image/svg+xml,${mask}) center/100% 100% no-repeat"/><image data-wig href="${src}" width="314" height="420" style="clip-path:path('${wigCut}')"/></svg></span>`
  }
  if(id===15&&cls==='lobster'){
    const src=imageURL(printPath(id))
    const mask=encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 325 420"><path fill="white" fill-rule="evenodd" d="M0 0H325V420H0Z${pincers.flatMap(p=>p.edges).join('')}"/></svg>`)
    return `<span aria-hidden="true" class="face lobster" style="background:none;overflow:visible"><svg viewBox="0 0 325 420" width="100%" height="100%" style="overflow:visible"><image href="${src}" width="325" height="420" style="mask:url(data:image/svg+xml,${mask}) center/100% 100% no-repeat"/>${pincers.map(({x,y,edges})=>`<line x1="${x}" y1="${y}" x2="${x}" y2="${y}" stroke="#c62230" stroke-width="44" stroke-linecap="round"/><g data-pincer>${edges.map(edge=>`<image href="${src}" width="325" height="420" style="clip-path:path('${edge}')"/>`).join('')}</g>`).join('')}</svg></span>`
  }
  if(id===13&&cls==='director'){
    const mask=encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 334 425"><path fill="white" fill-rule="evenodd" d="M0 0H334V425H0Z${letterCut}"/></svg>`)
    return `<span aria-hidden="true" class="face director" style="background:none"><svg viewBox="0 0 334 425" width="100%" height="100%"><image href="${imageURL(printPath(id))}" width="334" height="425" style="mask:url(data:image/svg+xml,${mask}) center/100% 100% no-repeat"/><g data-letter transform="rotate(-17 275 120)"><rect x="237" y="93" width="76" height="54" fill="#fff1ce" stroke="#20152f" stroke-width="3"/><path d="M237 93L275 122L313 93" fill="none" stroke="#20152f" stroke-width="3"/><circle cx="275" cy="122" r="10" fill="#d52b37"/></g></svg></span>`
  }
  const layer=src=>cls==='panelFace'?`<img alt="" draggable="false" src="${src}">`:''
  if(id===24&&cls==='streetPlayer'){
    return `<span aria-hidden="true" class="face streetPlayer" style="background:none" data-print="24"><svg viewBox="0 0 320 440" width="100%" height="100%"><image href="${imageURL(printPath(id))}" width="320" height="440"/><g data-jersey visibility="hidden"><path d="${jersey}" fill="#cb440f"/><path d="M138 195H186L169 274H145L162 216H138Z" fill="#ff812d"/></g></svg></span>`
  }
  if(id===1&&(star===2||star===3)){
    const left=star===2?74.3:77.5
    const gem=star===2?'#1797ff 40%,#122866':'#ff7c12 40%,#a10d14'
    return `<span aria-hidden="true" class="face" style="position:relative;background:transparent url(${imageURL(printPath(id,star))}) center/contain no-repeat"><i data-royal-egg style="position:absolute;left:${left}%;top:33%;width:12%;height:14%;transform:translate(-50%,-50%);border:1px solid #fff6a4;border-radius:55% 55% 45% 45%;background:radial-gradient(circle at 35% 24%,white,${gem})"></i></span>`
  }
  if(id===4&&(star===2||star===3)){
    const tone=star===2?'#159aff':'#ffc034'
    return `<span aria-hidden="true" class="face ${cls}" style="position:relative;background:transparent url(${imageURL(printPath(id,star))}) center/contain no-repeat"><svg viewBox="0 0 425 425" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"><g data-handset transform="translate(15 9) rotate(13 121 180)"><rect x="93" y="127" width="62" height="109" rx="10" fill="#fc6609" stroke="#22132c" stroke-width="7"/><rect x="96" y="130" width="56" height="103" rx="8" fill="none" stroke="${tone}" stroke-width="5"/><rect x="102" y="135" width="42" height="34" rx="8" fill="#14172d"/><circle cx="114" cy="146" r="7" fill="${tone}"/><circle cx="131" cy="157" r="7" fill="${tone}"/><path fill="white" d="M126 176L109 199H123L117 218L140 191H126Z"/></g><path d="M94 198 Q98 170 124 169 Q143 168 136 183 Q148 194 135 201 Q139 211 129 215 Q110 230 94 213Z" fill="#f8ddd5" stroke="#231531" stroke-width="4"/><path d="M97 197 Q102 172 125 172 Q139 170 135 181 Q127 178 114 184 Q138 178 139 191 L138 196 Q128 191 112 199 Q135 194 132 207 Q116 217 100 208Z" fill="#fff8f2"/><path d="M136 183 Q126 179 114 185 M135 201 Q128 194 114 200" stroke="#3c2331" fill="none" stroke-width="3"/></svg></span>`
  }
  const phone=id===4?'<svg aria-hidden="true" viewBox="0 0 200 200" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"><path d="M36 145L40 125Q56 122 65 131L61 150L54 158L44 187H30Z" fill="#ffe9c7"/><g data-handset transform="rotate(15 46 151)"><rect x="27" y="108" width="38" height="74" rx="5" fill="#ff6900" stroke="#23162d" stroke-width="3"/><rect x="30" y="112" width="23" height="22" rx="4" fill="#241931"/><path stroke="white" stroke-width="3" fill="none" d="M37 170v-10h11v10m-6-8v8m12-12v12"/><circle cx="37" cy="119" r="4" fill="#83d6ff"/><circle cx="37" cy="128" r="4" fill="#83d6ff"/><circle cx="47" cy="119" r="3" fill="white"/></g><path d="M18 148Q29 133 47 143Q55 155 33 152Q52 156 42 165Q25 161 18 169" fill="#ffddae" stroke="#28162f" stroke-width="2"/></svg>':''
  const print=imageURL(printPath(id,star))
  return `<span aria-hidden="true" class="face ${cls}" data-print="${id}" style="${phone?'position:relative;':''}--print:url(${print})">${layer(print)}${phone}</span>`
}
export const stars=n=>'<span class="stars">'+'★'.repeat(n)+'</span>'
export const traitColor=t=>colors[traits.indexOf(t)]
export const traitTiers=t=>eightText[t]?'2 / 4 / 6 / 8 人':'2 / 4 / 6 人'
/** 图鉴羁绊竖卡用的简明效果，不含人数和数值。 */
const traitCardHint={
  球场:'弹射更多对手',鸡群:'开场召唤小鸡',唱跳:'普攻额外回能',背带:'减伤反弹普攻',
  功夫:'增体力，攻击吸血',鬼畜:'复读较弱绝招',机甲:'开场获得护盾',中分:'闪避普攻回能',
  制作人:'存金提升攻击',时空:'定格全体对手',快攻:'突袭后排，易暴击',后援:'治疗重伤队友'
}
export const traitHint=(t,n)=>t+' · 当前 '+n+' 人　'+traitTiers(t)+'触发\n'+traitText[t]+(eightText[t]?'\n8 人 · '+eightText[t]:'')
export const badge=t=>`<i class="badge" role="img" aria-label="${esc(t)}" style="--tag:${traitColor(t)}">${traitIcon(t)}</i>`
export const tags=h=>h.tags.map(t=>`<span class="tag" style="--tag:${traitColor(t)}">${t}</span>`).join('')
export function item(id) {
  return '<span aria-hidden="true" class="item'+(id>=10?' built':'')+'">'+bookIcon('gear',id)+'</span>'
}
export const guideBtn=()=>btn('guide',icon('help'),'iconbtn',{tip:'玩法'})
export const soundBtn=ui=>btn('jukebox',icon('music'),'iconbtn',{tip:'音乐盒'})+btn('sound',icon(ui.mute?'mute':'sound'),'iconbtn',{tip:ui.mute?'开启音乐与音效':'关闭音乐与音效'})
export const top=(ui,title,back='home')=>`<nav class="navbar">${btn(back,icon('back')+'返回','minor')}<h2>${title}</h2>${guideBtn()}${soundBtn(ui)}</nav>`
const modesText=['轻松','进阶','地狱']
const floorLabel=s=>s.mode==='tour'&&s.challenge?' · '+esc(s.challenge)+' 层':''
const levelTip=['适合初次组队','对手攻击与体力 +19%（镜像除外），败场多扣 2 人气','对手攻击与体力 +40%（镜像除外），败场多扣 4 人气']
export function resumeButton(ui){
  const last=ui.rows.find(r=>r.phase!=='end'&&r.leader!=null)
  if(!last)return ''
  const label=last.mode==='brawl'?'大乱斗':floorLabel(last)
  const text=last.mode==='studio'?'继续排练':'继续'+label+'<span class="monthDot"> · </span><span class="resumeMonth">第 '+last.month+' 月</span>'
  return btn('resume:'+esc(last.id),face(last.leader)+'<span>'+text+'</span>','resume')
}
// 按 1671 × 941 海报的黑色外沿取点。命中区域和高亮共用同一条轮廓。
function posterButton(action,label,cls,points){
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
  const left=Math.min(...xs),top=Math.min(...ys)
  const w=Math.max(...xs)-left,h=Math.max(...ys)-top
  const local=points.map(([x,y])=>[x-left,y-top])
  const pct=(n,d)=>(100*n/d).toFixed(4)+'%'
  const clip=local.map(([x,y])=>pct(x,w)+' '+pct(y,h)).join(',')
  const style=`--x:${pct(left,1671)};--y:${pct(top,941)};--w:${pct(w,1671)};--h:${pct(h,941)};--edge:polygon(${clip})`
  return `<button type="button" data-act="${action}" class="hot ${cls}" style="${style}"><b>${label}</b><svg aria-hidden="true" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polygon points="${local.join(' ')}" vector-effect="non-scaling-stroke"/></svg></button>`
}

export function homePage(ui,protocol=globalThis.location?.protocol,enabled=globalThis.document?.documentElement?.dataset?.online) {
  const online=enabled&&(protocol==='http:'||protocol==='https:')
    ?btn('online',icon('group')+'好友联机','friendsEntry',{tip:'好友联机 · 创建或加入房间'})
    :'<small class="soloOnly">'+(protocol==='file:'?'离线版':'当前入口')+' · 仅单机</small>'
  return `<div id="home">
    <div class="poster"><img width="1671" height="941" src="${imageURL('art/home-qcd.webp')}" alt="球出道" fetchpriority="high"><span class="posterTitle" aria-hidden="true"></span>
      ${posterButton('new','开始练习','play',[[56,696],[119,608],[581,578],[615,622],[576,720],[91,751]])}
      ${posterButton('album','图鉴','book',[[84,835],[113,769],[302,755],[327,784],[305,843],[98,857]])}
      ${posterButton('skillMap','技能图谱','book skillMapEntry',[[0,80],[25,14],[300,0],[325,29],[303,88],[14,102]])}
    </div>
    <footer>${resumeButton(ui)}${online}
      ${btn('records',icon('film')+'录像厅','minor')}${btn('daily',icon('calendar')+'每日舞台','minor')}
      <div class="homeTools">${btn('album:4',icon('trophy')+'<span>'+ui.earned.size+' / '+medalCount+'</span>','minor',{tip:'查看奖章'})}${soundBtn(ui)}</div>
    </footer></div>`
}
export function brawlNotice(rule){
  return rule?`<div class="brawlNotice"><b>${esc(rule.name)}</b> ${esc(rule.text)}</div>`:''
}
export function dailyStage(ui,replay){
  // 复盘从当局开场快照取赛制，不把今天的榜单和队长带回旧录像。
  const seed=replay?.initial??ui.dailySeed??daySeed()
  const plan=replay?replay.daily:dailyPlan(seed)
  const pool=plan?.leaders??[ui.leader]
  const id=pool.includes(ui.leader)?ui.leader:pool[0]
  const h=heroes[id],buddy=heroes[buddies[id]]
  const date=String(seed).replace(/^(\d{4})(\d{2})(\d{2})$/,'$1.$2.$3')
  const ranks=replay?[]:dailyRank(ui.rows,seed)
  const tickets=replay?[]:dailyTickets(ui.rows)
  const cards=pool.map(k=>btn('leader:'+k,
    face(k)+'<b>'+heroes[k].name+'</b>','captain',{pressed:k===id})).join('')
  const board=ranks.map((r,i)=>btn('watch:'+esc(r.id),
    '<em>'+(i+1)+'</em>'+face(r.leader)+'<span>'+heroes[r.leader].name+'</span><strong>'+r.score+' 分</strong>'+icon('play'),
    'dailyReplay',{tip:'复盘 · '+heroes[r.leader].name+' · '+r.score+' 分'})).join('')
  return top(ui,'每日舞台')+`<div class="dailyStage">
    <section class="dailyBrief">
      <article class="dailyTicket paper">
        <header><b>${icon('calendar')} ${esc(date)}</b><small>10 个月 · 轻松</small></header>
        <h1 class="ribbon">${plan?esc(plan.name):'经典日赛'}</h1>
        ${plan?`<p>${esc(plan.text)}</p><div class="dailyGoal">
          <b>${icon('bolt')} 本局目标</b> ${esc(plan.goal)}
          <strong>${icon('coin')} ${esc(plan.reward)}</strong></div>`:''}
        ${replay?'':`<footer><b>${tickets.includes(seed)?'今日纪念票已收藏':'通关获今日纪念票'}</b><span>已集齐 ${tickets.length} 张</span></footer>`}
      </article>
      ${replay?'':`<section class="dailyRanks">
        <h2>${icon('trophy')} 本机今日榜 <small>北京时间零点刷新</small></h2>
        ${board||'<p>今天还没有成绩，来抢榜首！</p>'}
      </section>`}
    </section>
    <section class="dailyCast">
      <h2>${replay?'本场队长':'今日限定队长'}</h2>
      <div class="dailyCards">${cards}</div>
      <article class="dailySkill paper">
        <section>${replay?'':btn('sample:'+id,icon('play')+'试招','trySkill')}
          <h3>${h.name}　${tags(h)}</h3><b>${h.skill}</b><p>${h.desc}</p></section>
        <section><b>${cueIcon(id)}救场 · ${cues[id][0]}</b><p>${cues[id][1]}</p></section>
      </article>
      <div class="dailyStart">${face(buddy.id)}<span>搭档 · ${buddy.name}</span>
        ${replay?'':btn('start',icon('play')+(ranks.length?'再战今日舞台':'挑战今日舞台'),'primary lime')}
      </div>
    </section>
  </div>`
}
export function choose(ui){
  if(ui.mode==='daily')return dailyStage(ui)
  const h=heroes[ui.leader]
  const mate=heroes[ui.bonus?.buddy??buddies[h.id]]
  const duo=partners(h.id).find(d=>d.other===mate.id)
  return `${top(ui,ui.rematch?'同赛程再战':'组建战队')}
  <div class="casting">
    <div class="setup">
      <h1 class="ribbon">${ui.rematch?'这回换谁带队？':'选个队长带飞全场'}</h1>
      <div class="modes">${Object.entries(modes).filter(([k])=>k!=='studio'&&k!=='daily').map(([k,m])=>btn('mode:'+k,(k==='brawl'?icon('bolt'):'')+m.name+'<small>'+m.text+'</small>','',{pressed:ui.mode===k})).join('')}</div>
      ${brawlNotice(ui.brawl)}
      <div class="switches">${modesText.map((n,i)=>btn('difficulty:'+i,n,'',{pressed:ui.level===i,tip:n+' · '+levelTip[i]})).join('')}</div>
      ${ui.mode==='tour'?btn('floors','规则挑战'+(floorLabel(ui)||' · 选层'),'floorEntry',{pressed:!!ui.challenge}):''}
      <article class="profile paper">
        ${face(h.id)}
        <div>${btn('sample:'+h.id,icon('play')+'试招','trySkill',{tip:'试招 · '+h.skill})}<h2>${h.name}</h2><div>${tags(h)}</div><strong>${h.skill}</strong><p>${h.desc}</p></div>
        <section>${cueIcon(h.id)}救场 · ${cues[h.id][0]}<p>${cues[h.id][1]}</p></section>
      </article>
      <div class="launch">${btn('start',icon('play')+(ui.rematch?'挑战同赛程':'带队上场'),'lime primary')}
        ${ui.rematch?'':btn('studio','自由排练 <small>8 人</small>','primary rehearse',{tip:'自由排练 · 直接上场八人，可换队员、首领和赛制'})}</div>
    </div>
    <div class="castingList">
      <div class="captains">${leaders.map(id=>btn('leader:'+id,face(id)+'<b>'+heroes[id].name+'</b>','captain',{pressed:id===h.id})).join('')}</div>
      ${duo?btn('pairSample:'+duo.id,face(h.id)+face(mate.id)+'<span>'+h.name+' ＋ '+mate.name+'</span><b>'+duo.name+'</b>'+icon('play'),'pairSample',{tip:'试合拍 · '+duo.name+' · '+duo.text}):
        btn('sample:'+mate.id,face(h.id)+face(mate.id)+'<span>'+h.name+' ＋ '+mate.name+'</span><b>搭档试招</b>'+icon('play'),'pairSample')}
      ${openingBar(ui,btn)}
    </div>
  </div>`
}
export function samplePanel(take,arena,loop=true,rate=1){
  const {id,kind,pairId,title,desc}=take
  const attack=btn('tryAttack',weaponArt(id)+'<span><small>普攻</small>'+weapons[id].name+'</span>','tryMove',{pressed:kind==='attack'})
  const skill=heroes[id]?btn('trySkill',bookIcon('skill',id)+'<span><small>绝招</small>'+heroes[id].skill+'</span>','tryMove',{pressed:kind==='skill'}):''
  const cue=cues[id]?btn('tryCue',cueIcon(id,true)+'<span><small>救场</small>'+cues[id][0]+'</span>','tryMove',{pressed:kind==='cue'}):''
  const pairs=partners(id).map(pair=>btn('tryDuo:'+pair.id,duetIcon(pair.id)
    +'<span><small>合拍 · '+heroes[pair.other].name+'</small>'+pair.name+'</span>',
    'tryMove',{pressed:kind==='duet'&&pairId===pair.id})).join('')
  const browse=`<div class="weaponBrowse">
    ${btn('prevAttack','上一件','minor')}${(id===0||id===1||id===2||id===3||id===6||id===7||id===8)?btn('allSample',take.playingAll?'停止连播':'全部连播','lime',{pressed:take.playingAll}):`<small>${id+1} / ${owners.length}</small>`}${btn('nextAttack','下一件','minor')}
  </div>`
  return `<div class="showcase" data-weapon="${id}">
    <div class="samplePlay">
      <div class="sampleFilm">${arena}<canvas aria-hidden="true"></canvas></div>
      <div class="sampleInfo">
        <div><h3>${title}</h3><p>${desc}</p></div>
        <div class="sampleControls">
          ${take.previewStar?btn('starSample',take.previewStar+' 星','minor sampleStar',{tip:'切换'+take.starName+'星级'}):''}
          ${btn('speedSample',rate+'×','minor sampleSpeed',{tip:'切换试招速度，当前 '+rate+'×'})}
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
const albumGroups=[
  ['阵容搭配',[0,1,5]],
  ['战斗配置',[6,3,2,11]],
  ['收藏记录',[8,9,4,10,7]]
]
const duetCardHint={
  鹅来运转:'连投眩晕弱敌',鸡场执法:'罚站并派鸡盯防',一键三连:'声波横扫整排',
  五连复读:'鞭击与配音连攻','只要 1999':'声浪击退后排',哨声循环:'震晕近敌护前排',
  听声辨瓜:'震晕敌人并回能',草原拳击赛:'连拳治疗队友',国宝特技队:'护盾反伤',
  球里怎么有鸡:'弹射孵小鸡',唱跳篮球:'全队回能砸远敌',接化发球:'嘲讽反伤',
  这秤有问题:'击退残血目标',左右声道:'全队回能复读',先有鸡:'孵出机甲战鸡',
  集体停摆:'全体罚站减能',温泉蛋:'回血解晕转盾',电音烧烤:'灼烧敌方后排',
  一刀中分:'夹击高攻对手',机甲合体:'全队获得护盾',人球合一:'远投连续弹射',
  这条保了:'复活或全队回血',关门放球:'爆气击退眩晕',再练两年半:'回满能量并复读',
  全屏鸡幕:'全屏空投鸡蛋',鸡不可失:'孵鸡加盾回能',剪出第三个我:'分身合击远敌',
  共享充电宝:'敌方减能我方回能',夜市加班:'逐排灼烧溅射',鹅壶相争:'击退并加速前排',
  给我一拳:'残血重拳并回血',爆米花返场:'群攻治疗队友',带电蹦迪:'连锁电击回能',
  进退两难:'击退追击打晕',乌黑浓密:'护盾加速',再来一条:'连拳收尾眩晕',
  闪电接化发:'雷击眩晕近敌',太极养生局:'回血并加护盾'
}
const albumNames=['队员档案','阵容羁绊','强化效果','装备合成','荣誉奖章','双人合拍','专属武器','隐藏结局','队员卡册','平行异画','隐藏成就','开局配置']
const chip=(text,color='#ffb347')=>'<span class="tag" style="--tag:'+color+'">'+text+'</span>'
const memberLinks=ids=>'<div class="minis">'+ids.map(id=>btn('bio:'+id,face(id),'',{tip:heroes[id].name})).join('')+'</div>'
// 每张图集按四列四行由左至右排列，分类各自编号。
function bookIcon(kind,id){
  const {src,x,y}=iconFrame(kind,id)
  return '<span class="bookSprite" aria-hidden="true" data-'+kind+'-icon="'+id+'" style="background-image:url('+src+');background-position:'+x*100/3+'% '+y*100/3+'%"></span>'
}
export const duetIcon=id=>bookIcon('duet',id)
const weaponArt=id=>bookIcon('weapon',id)
const traitIcons={'球场':'art/trait-court.webp','鸡群':'art/trait-flock.webp','唱跳':'art/trait-stage.webp'}
function traitIcon(t){
  const path=traitIcons[t]
  return path?'<img class="traitIcon" src="'+imageURL(path)+'" data-trait-id="'+traits.indexOf(t)+'" alt="">':bookIcon('trait',traits.indexOf(t)-3)
}
// 档案使用同编号的高清头像，场上动画继续使用立绘和分层素材。
export function bookFace(id){
  if(!Number.isInteger(id)||id<0||id>=42)return face(id)
  const src=imageURL('art/profile-'+Math.floor(id/6)+'.webp')
  return '<span class="bookSprite" aria-hidden="true" data-profile="'+id+'" style="background-image:url('+src+');background-size:300% 200%;background-position:'+id%3*50+'% '+Math.floor(id%6/3)*100+'%"></span>'
}
function bookEntries(ui,c,seen){
  switch(ui.tab){
    case 0:
      return heroes.map(h=>({
        name:h.name,art:bookFace(h.id),meta:(h.tags.includes(h.role)?'':chip(h.role))+tags(h),price:h.cost,skillArt:bookIcon('skill',h.id),
        title:h.skill,text:h.desc,action:'sample:'+h.id
      }))
    case 1:return traits.map(t=>({
      name:t,art:traitIcon(t),meta:traitCardHint[t],detail:traitTiers(t),
      title:'羁绊效果',text:traitText[t]+(eightText[t]?'<br><b>8 人</b>　'+eightText[t]:''),
      extra:memberLinks(heroes.filter(h=>h.tags.includes(t)).map(h=>h.id))
    }))
    case 5:return duets.map(d=>({
      name:d.name,art:duetIcon(d.id),meta:duetCardHint[d.name],detail:heroes[d.a].name+' × '+heroes[d.b].name,
      title:'合拍效果',text:d.text,extra:memberLinks([d.a,d.b]),action:'pairSample:'+d.id
    }))
    case 6:return weapons.map(w=>{
      const owner=owners[w.id],kind=w.id<heroes.length?'队员':w.id<heroes.length+bosses.length?'首领':'召唤物'
      return {name:w.name,art:weaponArt(w.id),meta:owner.name,hero:bookFace(owner.face)+weaponArt(w.id),
        title:w.action,text:w.desc,detail:chip(kind)+owner.name,action:'attack:'+w.id,tip:owner.name+' · '+w.name+' · 试普攻'}
    })
    case 3:return gear.map(g=>{
      const built=g.id>=10
      const choices=built?g.parts:gear.filter(o=>o.id>=10&&o.parts.includes(g.id)).map(o=>o.id)
      const links=choices.map(k=>btn('recipe:'+k,item(k)+(built?gear[k].name:''),'',{tip:gear[k].name+' · '+gear[k].text}))
      return {name:g.name,art:bookIcon('gear',g.id),meta:built?'合成装备':'基础散件',
        title:'装备效果',text:g.text,
        extra:'<div class="recipe"><b>'+(built?'合成材料':'可合成')+'</b><div>'+links.join(built?' ＋ ':'')+'</div></div>'}
    })
    case 2:return Object.values(perks).map((p,i)=>{
      const h=heroes[p.selector],t=p.tag??p.selector
      return {name:p.name,art:bookIcon('perk',i),
        meta:h?.name??t??'通用强化',title:'强化效果',text:p.text}
    })
    case 11:return groups.flatMap(([key,,label])=>allOpenings[key].map(o=>{
      const open=c[key].includes(o.id)
      return {name:o.name,art:key==='buddies'?bookFace(o.id):key==='gears'?item(o.id):icon('xp'),
        meta:chip(label)+(open?'已解锁':'未解锁'),title:o.goal,text:o.text??(key==='gears'?gear[o.id].text:heroes[o.id].desc)}
    }))
    case 4:return Object.values(medals).map(m=>({
      name:m.name,art:m.face!=null?bookFace(m.face):icon('trophy'),meta:m.group,
      title:ui.earned.has(m.key)?'已获得':'未获得',text:m.goal,locked:!ui.earned.has(m.key)
    }))
    case 7:case 10:{
      const ending=ui.tab===7
      return (ending?secretEndings:secretAchievements).map((m,i)=>{
        const open=ending?seen.has(m.name):c.secrets.includes(m.key)
        return {name:open?m.name:(ending?'结局':'成就')+' '+String(i+1).padStart(2,'0'),
          art:open?(ending?bookFace(m.face):icon('trophy')):icon('lock'),meta:open?'已达成':'未揭晓',
          title:open?'达成条件':'线索',text:open?m.goal:m.hint,locked:!open,
          extra:ending?'<small>通关时按编号揭晓首个达成的隐藏结局</small>':''}
      })
    }
    case 8:return heroes.map(({id,name})=>{
      const rank=c.levels[id]
      return {name,art:rank===4&&altIds.includes(id)?parallel(id):bookFace(id),meta:ranks[rank],locked:!rank,
        title:'卡级进度',extra:cardGoals.map((goal,i)=>'<p class="rankLine"><b>'+ranks[i+1]+' '+c.counts[i]+'/'+heroes.length+'</b>'+goal+'</p>').join('')}
    })
    case 9:return altIds.map((id,i)=>{
      const open=c.levels[id]===4
      return {id,name:open?aliases[i]:heroes[id].name,art:open?parallel(id):bookFace(id),meta:open?heroes[id].name:'未解锁',
        title:i<8?'星际联赛':'水墨江湖',text:open?'已获得隐藏卡':cardGoals[3],locked:!open}
    })
  }
}

export function album(ui){
  const {tab}=ui
  const c=ui.collection??deriveCollection(ui.rows)
  const seen=new Set(ui.rows?.filter(r=>r.phase==='end'&&r.victory&&r.mode!=='studio').map(r=>r.reason))
  const counts=[heroes.length,traits.length,Object.keys(perks).length,gear.length,ui.earned.size+'/'+medalCount,duets.length,weapons.length,
    secretEndings.filter(m=>seen.has(m.name)).length+'/'+secretEndings.length,c.counts[0]+'/'+heroes.length,
    altIds.filter(id=>c.levels[id]===4).length+'/'+altIds.length,c.secrets.length+'/'+secretAchievements.length,
    groups.reduce((n,[key])=>n+c[key].length,0)+'/'+groups.reduce((n,[key])=>n+allOpenings[key].length,0)]
  const [group,sections]=albumGroups.find(([,ids])=>ids.includes(tab))
  const nav=albumGroups.map(([name,ids],i)=>btn('album:'+ids[0]+':group','<span class="bookIcon i'+i+'"></span><b>'+name+'</b>','',{pressed:name===group})).join('')
  const tabs=sections.map(id=>btn('album:'+id,albumNames[id]+' <small>'+counts[id]+'</small>','',{pressed:id===tab})).join('')
  let entries=bookEntries(ui,c,seen),filters='',index=ui.entry??0
  if(tab===9){
    const active=entries.find(e=>e.id===ui.variant)??entries.find(e=>!e.locked)??entries[0]
    const worlds=[entries.slice(0,8),entries.slice(8)]
    filters='<div class="worlds">'+worlds.map(list=>btn('variant:'+(list.find(e=>!e.locked)??list[0]).id+':world',
      list[0].title+' '+list.filter(e=>!e.locked).length+'/8','minor',{pressed:list.includes(active)})).join('')+'</div>'
    entries=worlds.find(list=>list.includes(active))
    index=entries.indexOf(active)
  }
  const selected=entries[index]??entries[0]
  const cards=entries.map((e,i)=>btn(tab===9?'variant:'+e.id:'entry:'+i,
    '<span class="bookThumb">'+e.art+'</span><span><b>'+e.name+'</b><small>'+e.meta+'</small></span>',
    'bookCard'+(e.locked?' locked':''),{pressed:e===selected})).join('')
  const e=selected
  const sampleButton=e.action?btn(e.action,icon('play')+'试招','lime',{tip:e.tip??'试招 · '+e.name}):''
  const detail=`<aside class="bookDetail" aria-live="polite">
    ${btn('zoomArt',e.hero??e.art,'bookArt',{tip:'查看大图 · '+e.name})}
    <h2>${e.name}${e.price!=null?'<small>'+icon('coin')+e.price+'</small>':''}</h2>
    <div class="bookMeta">${e.detail??e.meta}</div>
    <div class="bookInfo">${e.skillArt??''}<h3>${e.title}</h3>${e.text?'<p>'+e.text+'</p>':''}${e.extra??''}</div>
    ${sampleButton}
  </aside>`
  return `<header class="bookHead">${btn('home',icon('back'),'lime',{tip:'返回'})}<h1>图鉴</h1>
    <span>${group}　›　${albumNames[tab]}　›　${e.name}</span>${guideBtn()}${soundBtn(ui)}</header>
    <div class="bookBody"><nav class="bookNav" aria-label="图鉴分类">${nav}</nav>
    <section class="bookCenter"><nav class="bookTabs" aria-label="${group}">${tabs}</nav>${filters}
    <div class="bookList" data-tab="${tab}">${cards}</div></section>${detail}</div>`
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
  </select>${k===12?'<b class="hairTiers">常规羁绊 · 2 / 4 / 6 人</b>':''}${selected.detail?'<small aria-live="polite">'+esc(selected.detail)+'</small>':''}`:''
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
// 前 24 项已有全幅卡图，后续强化保留原来的选择卡插画。
const perkCardIds=new Map(Object.keys(perks).slice(0,24).map((key,i)=>[key,i]))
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
      const art=perkCardIds.has(key)?bookIcon('perk',perkCardIds.get(key)):
        id!=null?face(id):p.tag||p.selector?badge(p.tag||p.selector):icon(['bolt','star','coin'][s.month%3])
      return choice('perk',i,art,p.name,p.text)
    }).join('')
  }
  return `<div class="trip"><h1 class="ribbon">${title}</h1>${subtitle?'<p>'+subtitle+'</p>':''}<div class="options ${cls}">${body}</div></div>`
}
