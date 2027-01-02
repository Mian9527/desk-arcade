import { heroes, cues, standing, home, bench, traits, rank, bonds, bondMembers, traitText, eightTraits, eightText, modes, major, roundLimit } from './roster.mjs'
import { actor, bosses, bossAdvice, opponents, stages, twists } from './rivals.mjs'
import { nextProgram } from './commentary.mjs'
import { broadcast, spotlight, beatDetails } from './broadcast.mjs'
import { forecast, stats, distance } from './fight.mjs'
import { duets, partners, pairUp, pairOptions } from './duets.mjs'
import { gear, recipe, recipeOptions, tradeable } from './gear.mjs'
import { perks } from './perks.mjs'
import { shopPrice, rollPrice, gearLimit, interestCap, trainPrice, monthlyRule, activeChallenges } from './challenge.mjs'
import { medals } from './honors.mjs'
import { newCollectibles } from './gallery.mjs'
import { endingScene } from './challenge-ui.mjs'
import { roomFor, refund, step, canScout, scoutCost } from './rules.mjs'
import { bands } from './studio.mjs'
import { dailyRank, dailyTickets } from './archive.mjs'
import { btn, esc, face, bookFace, cueIcon, duetIcon, icon, item, tags, stars, badge, guideBtn, soundBtn, traitColor, traitTiers, traitHint, travelNote, brawlNotice } from './ui.mjs'

const coins=n=>icon('coin')+n
const bar=(n,cls='')=>`<span class="meter ${cls}"><i style="width:${Math.min(100,n)}%"></i></span>`
const costColor=['','#f8fafb','#70f49c','#68dfff','#ed8eff','#ffbb37']
const amount=(s,id,star)=>s.squad.filter(u=>u.id===id&&u.star===star).length
const bagBtn=(s,lead)=>btn('bag'+(lead==null?'':':'+lead),icon('bag')+' 道具箱 '+s.bag.length,'bagbtn')
const dailyGoal=s=>(s.dailyClaimed?'✓ 已达成':'本局目标')+' · '+s.daily.goal+'　'+s.daily.reward
export function header(s,ui) {
  const month=roundLimit(s)
  const notice=monthlyRule(s)
  const floor='挑战 '+s.challenge+' 层'+(notice?' · '+notice.name:'')
  const floorBtn=ui.watching?'<b>'+floor+'</b>':btn('floorInfo',floor,'floorInfo',{tip:floor+' · '+(notice?.rule||'查看规则和对策')})
  const otherView=ui.view==='3d'?'2D':'3D'
  const expand=ui.expanded?'恢复布局':'放大棋盘'
  return `<header class="hud">${btn('menu',icon('pause'),'iconbtn',{tip:'暂停与菜单'})}
    ${s.mode==='studio'?`<b class="studioTitle">自由排练</b><small class="tally">${s.wins} 胜 ${s.losses} 负</small>`:`<div class="date"><b>${major(s)?'大考':'第'} ${s.month} ${month?'<small>/ '+month+'</small>':''} 月</b>
    ${bar(((s.month-1)%modes[s.mode].interval+1)*100/modes[s.mode].interval)}</div>
    <span class="fans" title="人气归零则退赛">${icon('heart')}${s.hp}${bar(s.hp,'life')}</span>
    <span class="cash" title="每存 ${s.perks.includes('saver')?7:10} 金赚 1 金利息，最多 ${interestCap(s)} 金">${coins(s.gold)}</span>
    <span class="hudScore">${icon('star')}${s.score} 分</span>
    ${Math.abs(s.streak)>=2?'<span class="streak">'+Math.abs(s.streak)+(s.streak>0?' 连胜':' 连败')+'</span>':''}
    ${s.retake&&!['end','result'].includes(s.phase)?'<span class="ticket" title="输掉一场后，可以回到开战前重拍一次">重拍 ×1</span>':''}
    `}${s.challenge?floorBtn:''}${!['result','end'].includes(s.phase)&&s.brawl?brawlNotice(s.brawl):'<div class="gap"></div>'}
    ${s.phase==='battle'&&ui.view==='3d'&&!ui.watching?btn('expand',expand,'expandBoard',{tip:expand+' · F'}):''}
    ${ui.view&&!ui.watching&&['plan','battle'].includes(s.phase)?btn('view',otherView,'minor switchView',{tip:'切换到 '+otherView+' 棋盘'}):''}
    ${s.phase==='plan'&&!ui.watching?btn('growth',icon('xp')+'养成'+(s.fan&&!s.fan.signed?'<small>黑粉来访</small>':''),'growEntry',{tip:'角色养成 · 战前换招、异种融合、黑粉转队'}):''}
    ${btn('team',icon('group')+'<span>阵容'+(s.daily?s.dailyClaimed?' · 已达成':' · 目标':'')+'</span>','minor rosterBtn',
      {tip:s.daily?'阵容与羁绊　'+s.daily.name+' · '+s.daily.text+'\n'+dailyGoal(s):'查看阵容与羁绊'})}
    ${s.phase==='plan'?btn('bag',icon('bag'),'iconbtn pocket',{tip:'道具箱'}):''}
    ${guideBtn()}${soundBtn(ui)}
  </header>`
}
export function token(u,plan,earned){
  const h=actor(u), enemy=!!u.side
  const title=h.name+' · '+u.star+'星'
  return `<span class="token ${enemy?'enemy':'ally'} ${u.boss!=null?'boss':''} ${u.summon?'summoned':''} s${u.star} ${earned?.has('cast'+u.id)&&!enemy?'foiled':''}" title="${title}">
    ${face(h.id,plan?(h.id===0&&u.star>1?'shooter':''):({0:'shooter',13:'director',14:'performer',15:'lobster',16:'shiba',17:'winged',19:'dancer',24:'streetPlayer'})[h.id]||(h.id>=20||u.chick?'performer':''),h.id===10&&(u.chick||u.summon)?1:u.star)}${u.boss!=null?'<b class="bossflag">首领</b>':stars(u.star)}
    ${u.captain?'<i class="captag">'+icon('crown')+'</i>':''}
    ${plan?'<span class="tokenName">'+h.name+'</span>':`<span class="vitals">${bar(u.hp/u.max*100,'life')}${bar(u.mp,'energy')}</span>`}
    ${!plan&&u.shield?'<span class="ward">'+icon('shield')+'</span>':''}
    ${u.gear?.length?'<span class="worn">'+u.gear.map(item).join('')+'</span>':''}
  </span>`
}
export function cellLabel(u,p,plan=false){
  return u?(u.side?'敌方 ':'')+actor(u).name+' '+u.star+' 星'+(plan?'':' 体力 '+u.hp):
    bench(p)?'候场 '+(p-47):'空格 '+(p+1)
}
export function cell(s,u,p,ui,plan) {
  const selected=plan&&ui.selected===p
  const spot=s.rival.spots.includes(p)
  const legal=home(p)||bench(p)
  const h=u?actor(u):null
  const focus=u&&ui.focusTag&&h.tags.includes(ui.focusTag)
  const stunned=!plan&&u&&(u.stun||u.stopped===s.fight.beat)
  const side=legal?'own':'away'
  const aim=ui.preview
  const reach=aim?.cells.includes(p)
  const cover=u&&aim?.targets.includes(u.uid)
  const landing=aim?.unit.pos===p&&!selected
  const cls=['cell',side,spot?'lit':'',u?'taken':'',selected?'selected':'',focus?'bonded':'',stunned?'frozen':'',
    bench(p)?'reserve':'',reach?'inReach':'',cover?'marked':'',landing?'landing':''].join(' ')
  const call=!plan&&s.fight?.scoreCall
  const locked=u&&call?.status==='warning'&&call.targets.includes(u.uid)
  const title=cellLabel(u,p,plan)+(locked?' · 已锁定':'')
  const floor=ui.view==='3d'&&plan&&!bench(p)?'<svg class="tile" aria-hidden="true"><polygon/></svg>':''
  const contents=floor+(spot&&plan?'<span class="beam">✦</span>':'')+(u?token(u,plan,ui.earned):'')+(stunned?'<b class="ice">定</b>':'')
  return `<button class="${cls}${locked?' scoreTarget':''}" data-pos="${p}" data-act="cell:${p}" ${plan&&u&&legal?'data-drag="1"':''}
    style="--col:${p%8+1};--row:${Math.floor(p/8)+1};--mobrow:${8-p%8}"
    aria-label="${esc(title)}" ${plan&&legal?'aria-pressed="'+selected+'"':''} ${(!u&&(!plan||!legal))?'disabled':''}>${contents}</button>`
}
function connections(s){
  const team=standing(s)
  const links=pairUp(team)
  if(!links.length)return ''
  const paths=mobile=>links.map(({first,second},j)=>{
    const pair=[first,second].map(id=>team.find(u=>u.uid===id).pos)
    const [a,b]=pair.map(p=>{
      const x=p%8+.5,y=Math.floor(p/8)+.5
      return mobile?[y,8-x]:[x,y]
    })
    const line=`x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"`
    return `<g stroke="${['#faff52','#ff89c3','#8dffdc','#ffa352'][j]}" data-a="${pair[0]}" data-b="${pair[1]}">
      <line ${line} stroke="#29143d" stroke-width=".15"/><line ${line} stroke-width=".08"/>
      ${mobile?'':'<path stroke="#170f2d" stroke-width="7"/><path stroke-width="3.5"/>'}
      <circle cx="${(a[0]+b[0])/2}" cy="${(a[1]+b[1])/2}" r=".079" stroke-width=".038" fill="#251636"/></g>`
  }).join('')
  return `<svg aria-hidden="true" class="links" viewBox="0 0 8 6" preserveAspectRatio="none">${paths(false)}</svg>
    <svg aria-hidden="true" class="links narrow" viewBox="0 0 6 8" preserveAspectRatio="none">${paths(true)}</svg>`
}
function openingHint(s,u,preview){
  const hints=[]
  // 位置惩罚按突袭前的格子结算，眩晕读开场实况，以免给穿耳罩的队员误报。
  if(!preview.unit.side){
    if(s.challenge>=6&&u.pos%8===0)hints.push('底线能量 −20')
    if(s.challenge>=8&&!standing(s).some(v=>distance(v.pos,u.pos)===1))hints.push('落单攻击 −15%')
  }
  if(preview.unit.stun)hints.push('开场晕 '+preview.unit.stun+' 拍')
  return hints.join(' · ')
}
// 和真实落子走同一个规则分支。试排的局面只用于光标所指的一格，不写进录像。
export function dropPreview(s,action,input){
  const next=step(s,action,input)
  const u=next.squad.find(v=>v.pos===input[1])
  const name=heroes[u.id].name
  const links=connections(next)
  const lead=name+(next.merges>s.merges?' '+'★'.repeat(u.star):'')
  if(bench(u.pos))return {text:lead+' · 候场',area:[],targets:[],links}
  const team=standing(next)
  const pair=pairUp(team).find(p=>p.first===u.uid||p.second===u.uid)
  const preview=forecast(next,u.uid)
  const {cells:area,targetCells:targets}=preview
  const warning=openingHint(next,u,preview)
  const status=pair?'第 '+pair.beat+' 拍 · '+duets[pair.id].name:targets.length?'开场可攻击 '+targets.length+' 人':'开场先移动'
  const before=bonds(standing(s),s),after=bonds(team,next)
  const trait=traits.find(t=>rank(after[t],t)>rank(before[t],t))
  const bonus=trait?' · '+trait+' '+after[trait]:''
  return {text:lead+' · '+(warning||status)+bonus,area,targets,links}
}
export function sampleArena(s,sky=false){
  const at=new Map(s.fight.units.filter(u=>u.hp>0).map(u=>[u.pos,u]))
  return `<div class="arena fighting sampleArena" ${sky?'style="padding-top:14%" ':''}inert aria-hidden="true">
    ${Array.from({length:48},(_,p)=>cell(s,at.get(p),p,{},false)).join('')}
  </div>`
}

function board(s,ui,plan) {
  const units=plan?[...standing(s),...opponents(s).map(u=>({...u,side:1}))]:s.fight.units.filter(u=>u.hp>0)
  const byPos=new Map(units.map(u=>[u.pos,u]))
  const amount=team=>team.filter(u=>u.hp>0).length
  const blue=units.filter(u=>!u.side),red=units.filter(u=>u.side)
  const twist=twists[s.rival.twist]
  // 放大时左右栏隐藏，预警和反制窗口留在拍数旁，复盘仅显示记录。
  const call=!plan&&ui.expanded&&s.fight.scoreCall
  const countdown=call?.status==='warning'?
    (ui.watching?'已锁定':ui.cueUsed?'已按下':s.fight.cues?'Q 打断':'追击')+' · '+(call.due-s.fight.beat)+' 拍':''
  const tag=countdown||(!ui.watching?'战报 ›':'')
  const readout=tag?'<small>'+tag+'</small>':''
  const air=plan&&twist?btn('twist','第 5 拍 · '+twist[0],'twist',{tip:s.brawl?.text||twist[1]}):
    '<span>'+(plan?stages[s.rival.stage][1]:'第 '+s.fight.beat+' 拍'+(s.fight.beat>22?' · 加时':''))+'</span>'
  return `<section class="centerstage">
    ${plan?`<div class="fixture"><b>${icon('group')}上场 ${blue.length} / ${s.cap}</b>
    ${air}
    ${btn('scoutRival',(s.risk?'加演 · ':'')+s.rival.name+' '+red.length+'　侦察 ›','scoutBtn')}</div>`:ui.view==='3d'?
      ui.watching?'<div class="fixture liveBeat">'+air+readout+'</div>':btn('readBeat',air+readout,'fixture liveBeat'):
      broadcast(s.fight,'我方 '+amount(blue)+'  ·  敌方 '+amount(red))}
    <div class="arena ${plan?'planning':'fighting'} ${ui.selected!=null&&plan?'aiming':''}" id="arena">
      ${ui.view==='3d'?'<div class="live-host" aria-hidden="true"></div>':''}
      ${Array.from({length:48},(_,p)=>cell(s,byPos.get(p),p,ui,plan)).join('')}
      ${plan?connections(s):''}
    </div>
    ${plan?`<div class="bench" aria-label="候场席">${Array.from({length:8},(_,i)=>cell(s,s.squad.find(u=>u.pos===48+i),48+i,ui,true)).join('')}</div>`:fightControls(s,ui)}
  </section>`
}
function duetButton(s,mobile=false){
  const d=pairOptions(standing(s))[0]
  const tip=d.pair?d.pair.beat+' 拍 · '+d.name:d.count===2?'靠近触发 · '+d.name:'查看合拍搭档'
  const ready=d.pair?' linked':''
  return btn('duets',mobile?'合拍':face(d.a)+face(d.b)+'<span>'+tip+'</span>','duetBtn'+ready,{tip:'双人合拍 · '+tip})
}
export function duetInfo(s){
  const team=standing(s)
  const list=pairOptions(team)
  return '<p>开场站在相邻格（含斜角），队长优先配对，搭档不能重复。各组依次登台，搭档都在场才能发动。</p>'+
    '<div class="pairList">'+list.map(d=>`<article class="${d.pair?'linked':''}">
      ${[d.a,d.b].map(id=>`<div class="${team.some(u=>u.id===id)?'':'missing'}">${face(id)}<small>${heroes[id].name}</small></div>`).join('')}
      <section>${duetIcon(d.id)}<b>${d.name}</b><small>${d.pair?'第 '+d.pair.beat+' 拍':d.count===2?'调整站位':'缺 '+(2-d.count)+' 人'}</small>
      <p>${d.text}</p></section></article>`).join('')+'</div>'
}
function synergy(s,ui) {
  const fee=trainPrice(s)
  const count=bonds(standing(s),s)
  const ordered=traits.filter(k=>count[k]).sort((a,b)=>count[b]-count[a])
  return `<section class="panel bonds"><h3>队伍羁绊 <small>2 / 4 / 6 / 8</small></h3>
    <div class="bondlist">${ordered.map(t=>btn('trait:'+traits.indexOf(t),`
        ${badge(t)}<b>${t}</b>${canScout(s,t)?'<small>特招</small>':''}<span class="pips">${Array.from({length:eightText[t]?8:6},(_,i)=>'<i class="'+(i<count[t]?'on':'')+'"></i>').join('')}</span>
        <strong>${count[t]}${eightText[t]?'/8':''}</strong>`,'bond '+(rank(count[t],t)===4?'on full':rank(count[t])?'on':'')+(ui.focusTag===t?' focused':''),{tip:traitHint(t,count[t])})).join('')||'<p>把队员放上棋盘</p>'}
    </div>
    ${s.perks.length?btn('perks',icon('bolt')+' 强化 ×'+s.perks.length,'perkCount'):''}
    <div class="bottom">
      ${duetButton(s)}
      ${s.mode==='studio'?btn('formats','赛制 · '+(twists[s.rival.twist]?.[0]||'常规对战'),'train'):`<div class="training"><b>${s.cap} 人阵</b><small>${s.cap===8?'已满编':s.xp%6+' / 6 经验'}</small></div>
      ${bar(s.cap===8?100:(s.xp%6)*100/6)}
      ${btn('train',icon('xp')+' 训练 +4 '+coins(fee),'train',{off:s.cap===8||s.gold<fee})}`}
    </div>
  </section>`
}
const equippedMove=(u,base)=>u.boss==null&&u.moveId!=null?heroes[u.moveId]:base
export function dossier(s,u,preview){
  const h=actor(u)
  const move=equippedMove(u,h)
  if(s.phase==='plan'&&u.uid&&!preview)preview=forecast(s,u.uid)
  const p=u.max?u:preview?.unit||stats(s,u,u.side)
  return `<div class="dossier">
    <div class="idcard${u.star===3?' gilded':''}">${btn('zoomArt',bookFace(h.id),'portraitZoom',{tip:'查看大图 · '+h.name})}<div>${u.captain?icon('crown'):''}${stars(u.star)}<h3>${h.name}</h3><small>${h.role} · 射程 ${p.range}</small></div></div>
    <div>${tags(h)}${u.hair?'<small> 已理发</small>':''}</div>
    <div class="statline"><span title="体力">${icon('heart')}${p.hp}</span><span title="攻击">${icon('swords')}${p.atk}</span><span title="护甲">${icon('shield')}${p.armor}</span></div>
    ${preview?'<small class="projected">'+(p.pos!==u.pos?'跃至后排 · ':'')+(openingHint(s,u,preview)||(preview.targets.length?'开场可攻击 '+preview.targets.length+' 人':'开场需先移动'))+'</small>':''}
    <h4>${icon('bolt')}${u.learned?.includes(u.moveId)?'学 · ':''}${move.skill}</h4><p>${move.desc}</p>
    ${u.boss==null&&!u.side&&!u.summon?'<small class="partnerHint">合拍搭档　'+partners(h.id).map(d=>heroes[d.other].name).join('、')+'</small>':''}
    ${u.gear.length?'<div>'+u.gear.map(id=>item(id)+' '+gear[id].name).join('　')+'</div>':''}
  </div>`
}
function inspector(s,ui) {
  const u=s.squad.find(v=>v.pos===ui.selected)
  const b=bosses[s.rival.boss]
  const partner=bosses[s.rival.partner]
  const guide=s.month===1&&standing(s).length<3
  const show=u?dossier(s,u,ui.preview)+`<div class="split">
    ${btn('quick',home(u.pos)?'下场':'上场','',{off:home(u.pos)?s.squad.filter(v=>bench(v.pos)).length===8:standing(s).length>=s.cap})}
    ${swapButton(s,u)}</div>`:
    `<div class="opponent${partner?' dual':''}">
      ${partner?'<div>'+face(b.face)+face(partner.face)+'</div>':face(b?b.face:s.rival.line[0].id)}
      <small>${s.mode==='studio'?'陪练首领':b?'本月大考':'对手'} · ${stages[s.rival.stage][0]}</small>
      <h3>${partner?b.name+' × '+partner.name:s.rival.name}</h3>
      ${partner?'':'<p>'+(b?b.desc:guide?'把下方招募卡拖到青色格，再把搭档放在队长旁边试试。':opponentHint(s))+'</p>'}
      ${b?'<p class="advice">'+opponentHint(s)+'</p>':s.rival.twist>=0?'<p class="advice">'+(s.brawl?'':twists[s.rival.twist][1]+'<br>')+stages[s.rival.stage][1]+'</p>':''}
    </div>
    ${s.mode==='studio'?btn('rivals','更换首领','risk'):btn('risk',(s.risk?'✓ 加演中':'挑战加演')+'<small>'+(s.rival.boss===8?'仅首领':'对手')+' +25%　胜得 '+(major(s)?'4 金、散件':'2 金')+'</small>','risk',{pressed:s.risk})}`
  return `<aside class="panel inspect">${u?'':travelNote(s)}${show}
    <div class="kit">${bagBtn(s,u?.pos)}
    <div>${s.bag.slice(0,5).map((id,i)=>btn('item:'+i,item(id),'tinyItem',{tip:gear[id].name+' · '+gear[id].text})).join('')}${s.bag.length>5?'<small>+'+(s.bag.length-5)+'</small>':''}</div></div>
    ${btn('fight',icon('play')+(s.risk?'加演开战':'开战'),'lime primary battleStart',{off:!standing(s).length})}
  </aside>`
}
export function scouting(s){
  const b=bosses[s.rival.boss]
  const dual=s.rival.partner!=null
  const modifiers=dual?activeChallenges(s).filter(c=>c.level===16||c.level===19):[]
  const team=[...opponents(s)].sort((a,b)=>a.pos%8-b.pos%8||a.pos-b.pos)
  const tip=opponentHint(s)
  const notes=b?.id===8?'镜像同步复制上场队员、星级、装备、练习时长和当前招式，不复制橙格、合拍与强化。难度和加演只增强首领。':
    b?.id===12?'读谱已锁定，调整站位和装备不会改谱。'+(s.mode==='studio'?'重新选择读谱人可以再读一次。':''):''
  return `<div class="scouting">
    ${brawlNotice(s.brawl)}
    <p>${b&&!dual?b.desc+'。':''}${tip}</p>${notes?'<p>'+notes+'</p>':''}
    ${modifiers.map(c=>'<p><b>'+c.name+'</b> · '+c.rule+'。'+c.counter+'。</p>').join('')}
    <div class="scoutGrid">${team.map(u=>{
      const h=actor(u),move=equippedMove(u,h)
      return `<article>${face(h.id)}<div><b>${h.name}</b> ${stars(u.star)}${dual&&u.boss!=null?' · 首领':''}
        <small>第 ${u.pos%8+1} 列 · 第 ${Math.floor(u.pos/8)+1} 行　${move.skill}</small>
        <p>${move.desc}</p>
        ${u.gear.map(id=>'<p class="scoutGear">'+item(id)+' '+gear[id].name+' · '+gear[id].text+'</p>').join('')}
      </div></article>`
    }).join('')}</div>
  </div>`
}
function opponentHint(s){
  const advice=bossAdvice(s.rival)
  if(advice)return advice
  const counts=bonds(s.rival.line)
  if(counts.快攻>=2)return '对面有人跳后排。给投手留一个贴身保镖。'
  if(counts.鸡群>=2)return '对手带鸡入场，范围技能能快速清掉鸡群。'
  if(counts.时空>=2)return '时间会被偷走。带上防风耳罩免疫眩晕。'
  if(counts.背带>=2)return '对方有反伤。技能伤害不吃背带反弹。'
  if(s.month<3)return '三个同星同名队员会自动合星。两件散件可在道具箱合成。'
  return '对方有 '+s.rival.line.filter(u=>actor(u).range>1).length+' 名远程。点敌方棋子能查看技能。'
}

function shop(s){
  const roll=rollPrice(s)
  const team=standing(s)
  const count=bonds(team,s)
  const choices=s.shop.map((id,i)=>{
    if(id==null)return '<div class="sold"><span>已签约</span></div>'
    const h=heroes[id],n=amount(s,id,1)
    const price=shopPrice(s,id)
    const sell=roomFor(s,id)&&price<=s.gold
    const partner=partners(id).find(d=>team.some(v=>v.id===d.other))
    const next=bonds([...team,{id}],s)
    const ready=h.tags.find(t=>rank(next[t],t)>rank(count[t],t))
    const hint=n===2?'可升星':n?'已有 '+n:partner?'合拍':ready?ready+' '+(count[ready]+1):h.role
    const color=n===2?'mergeable':!n&&partner?'duoOffer':!n&&ready?'bondOffer':''
    const title='签约 '+h.name+' '+price+' 金 · '+h.skill+' · '+h.desc+(partner?'　和'+heroes[partner.other].name+'合拍「'+partner.name+'」':'')
    return `<article class="offer ${color}" style="--rarity:${costColor[h.cost]}">
      ${btn('buy:'+i,face(id)+`<span class="sign"><b>${h.name}</b><span>${tags(h)}</span><strong>${coins(price)} <em>${hint}</em></strong></span>`,'purchase',{off:!sell,tip:title})}
      ${btn('bio:'+id,'i','more',{tip:'查看 '+h.name})}
    </article>`
  }).join('')
  return `<section class="shop">
    <div class="shopBtns">${btn('reroll',icon('roll')+(s.free?'免费 '+s.free:'刷新 '+coins(roll)),'',{off:s.gold<roll})}
      ${btn('lock',icon(s.locked?'lock':'open')+(s.locked?'已锁':'锁定'),'minor',{pressed:s.locked})}
    </div>${choices}
  </section>`
}

function fightControls(s,ui) {
  if(ui.watching)return ''
  const [title,text]=cues[s.leader]
  const left=Math.max(0,3-s.fight.beat)
  const status=!s.fight.cues?'本场已用':ui.finishing?'本拍锁定':
    ui.cueUsed?'本拍已按下':left?left+' 拍后就绪':''
  const label=ui.paused?'继续':'暂停'
  return `<section class="cuebar">
    ${btn('cue',cueIcon(s.leader,true)+'<span><b>'+title+'</b><small>'+(status||text)+'</small></span>','cue',{off:!!status,tip:'Q 救场 · '+title+' · '+text})}
    ${btn('hold',icon(ui.paused?'play':'pause')+label,'hold',{tip:label+'战斗 · 空格'})}
    ${btn('oneBeat','下一拍','stepBtn',{off:ui.finishing,tip:'暂停并播放下一拍'})}
    ${btn('speed',ui.speed+'×','speed',{tip:'当前 '+ui.speed+' 倍速，点击切换'})}
    ${btn('clarity',ui.detail==='quiet'?'极简':'聚焦','minor',{tip:ui.detail==='quiet'?'切换到聚焦特效':'切换到极简特效'})}
    ${btn('skipFight','跳过','minor',{tip:'跳过战斗'})}</section>`
}
export function damage(s) {
  const units=s.fight.units.filter(u=>!u.side&&!u.summon).sort((a,b)=>b.damage-a.damage)
  const max=Math.max(1,units[0]?.damage||0)
  return `<div class="meters">${units.map(u=>`<div>${face(actor(u).id,'panelFace')}<span><b>${actor(u).name}</b> ${u.damage}${bar(100*u.damage/max,'power')}</span></div>`).join('')}</div>`
}
function leftFight(s,feed){
  return '<aside class="panel report"><h3>伤害排行</h3>'+damage(s)+feed+'</aside>'
}
export function fightNews(s,focus=s.fight){
  const level=({3:18,7:14,11:20})[focus.beat]
  const warning=s.challenge>=level&&activeChallenges(s)[level-1]
  const [title,info]=warning?[warning.name,warning.rule]:nextProgram(s)
  return spotlight(focus)+'<div class="bottom"><strong>'+icon('bolt')+title+'</strong><p>'+info+'</p></div>'
}
function rightFight(s,ui){
  const news=fightNews(s,ui.readout)
  return `<aside class="panel director"><h3>本拍战报${ui.watching?'':btn('beatInfo','详情 ›','minor',{tip:'查看出招与命中详情'})}</h3>
  ${ui.readout?'<div class="liveNews" style="display:contents">'+news+'</div>':news}</aside>`
}
function studioBar(s){
  const crew=btn('crew',icon('group')+'自由换人<small>全员开放</small>','crew')
  const presets=eightTraits.map(t=>btn('eight:'+t,
    '<span>'+badge(t)+'8 人</span><b>'+eightText[t].split(' · ')[0]+'</b>',
    'band fullBand',{pressed:s.eight===t,tip:'8 人'+t+' · 更换队长并重置装备 · '+eightText[t]})).join('')
  return `<section class="shop bands" aria-label="自由换人与预设阵容">${crew}${presets}${bands.map(([title,tag,ids],i)=>btn('band:'+i,
    '<span>'+ids.slice(0,3).map(id=>face(id)).join('')+'</span><b>'+title+'</b>',
    'band',{pressed:s.band===i,tip:'重排八人并重置道具 · 6 '+tag+' · '+ids.map(id=>heroes[id].name).join('、')})).join('')}</section>`
}
export function castList(s,pos){
  const available=s.squad.filter(u=>!u.captain)
  const seat=available.find(v=>v.pos===pos)||available[0]
  const choose=available.map(u=>btn('seat:'+u.pos,face(u.id),'',{tip:heroes[u.id].name,pressed:u===seat})).join('')
  const faces=heroes.map(h=>{
    const joined=s.squad.some(v=>v.id===h.id)
    const pair=!joined&&partners(h.id).some(d=>s.squad.some(v=>v.id===d.other&&v!==seat))
    const title=h.name+' · '+h.tags.join(' / ')+' · '+h.skill+'　'+h.desc
    return btn('recast:'+h.id,face(h.id)+'<b>'+h.name+'</b>'+(pair?'<i>合</i>':''),
      'tryout',{off:joined,tip:title})
  }).join('')
  return `<div class="tryouts"><div class="castSlots">${choose}</div>
    <div class="castTools"><b>换下 ${heroes[seat.id].name}</b><small>保留站位和装备${seat.learned?.length?'，清除继承招式':''}</small>${btn('close','完成','lime')}</div>
    <div class="castAll">${faces}</div></div>`
}
export function rivalList(s){
  return '<div class="guests">'+bosses.map(b=>btn('setBoss:'+b.id,
    face(b.face)+'<span>'+b.name+'<small>'+b.desc+'</small></span>','',{pressed:s.rival.boss===b.id})).join('')+'</div>'
}
export function formatList(s){
  return '<div class="guests formats">'+[['常规对战','按原计划进行。'],...twists].map(([name,line],i)=>
    btn('format:'+(i-1),'<span>'+name+'<small>'+line+'</small></span>','',{pressed:s.rival.twist===i-1})).join('')+'</div>'
}
function comparison(s){
  const last=s.lastTake
  const current=s.fight
  if(!current||s.reason==='主动退赛')return ''
  const compare=last&&last.boss===s.rival.boss&&last.twist===s.rival.twist
  const time=compare?'上场 '+last.beat+' 拍'+(last.won?'获胜':'落败')+'　':''
  return `<h2>${time}本场 ${current.beat} 拍${current.won?'获胜':'落败'}</h2>`
}
function swapButton(s,u){
  if(s.mode==='studio')return btn('crew',u.captain?'队长':'换人','',{off:u.captain})
  return btn('sell',u.captain?'队长':'出售 '+coins(refund(u)),'sell',{off:u.captain})
}
function mobileControls(s,ui) {
  const u=s.squad.find(v=>v.pos===ui.selected)
  if(u)return `<div class="quickbar">${btn('details:'+u.pos,actor(u).name)}${btn('quick',home(u.pos)?'下场':'上场')}
    ${btn('bag:'+u.pos,icon('bag')+'装备')}${swapButton(s,u)}</div>`
  if(s.mode==='studio')return `<div class="quickbar">${btn('rivals','选首领')}${duetButton(s,true)}${btn('formats','改赛制')}${btn('fight',icon('play')+'开战','lime',{off:!standing(s).length})}</div>`
  const fee=trainPrice(s)
  return `<div class="quickbar">${btn('train',s.cap===8?'已满编':'训练 <small>'+s.xp%6+'/6</small>'+coins(fee),'',{off:s.cap>=8||s.gold<fee})}
    ${duetButton(s,true)}
    ${btn('risk',s.risk?'已加演':'加演','',{pressed:s.risk})}
    ${btn('fight',icon('play')+'开战','lime',{off:!standing(s).length})}</div>`
}
function scoreOutcome(call){
  return call.name+' · '+({countered:'救场打断',resolved:'第 '+call.due+' 拍追击',cancelled:call.targets.length?'追击取消':'已避开'})[call.status]
}
function feedLine(s,ui){
  const {scoreCall:call,beat,units}=s.fight
  if(!call||beat>call.due+1)return '<div class="miniFeed"><div><b>现场弹幕</b><span>'+esc(ui.quip||'舞台就绪')+'</span></div></div>'
  if(call.status!=='warning')return '<div class="miniFeed scoreNote" role="status"><div><b>读谱人</b>'+esc(scoreOutcome(call))+'</div></div>'
  const names=call.targets.map(uid=>units.find(u=>u.uid===uid)).filter(u=>u?.hp>0).map(u=>actor(u).name)
  const locked=names.length?names.slice(0,3).join('、')+(names.length>3?' 等 '+names.length+' 人':'')+' 已锁定':'目标已退场'
  const prompt=ui.watching||ui.finishing||!names.length?'':ui.cueUsed?'救场已按下':s.fight.cues?'按 Q 打断':'击倒读谱人可打断'
  const countdown=`还剩 ${call.due-beat} 拍`
  const line=ui.view==='3d'
    ?`<div>${esc(locked)}　<strong>${countdown}</strong>${prompt?'　<strong>'+prompt+'</strong>':''}</div>`
    :`${esc(locked)}　${countdown}　${prompt}`
  return `<div class="miniFeed scoreNote warning" role="status"><div><b>${esc(call.name)}</b>${line}</div></div>`
}
export function table(s,view){
  const plan=s.phase==='plan'
  const selected=plan&&s.squad.find(u=>u.pos===view.selected)
  const ui=selected&&home(selected.pos)?{...view,preview:forecast(s,selected.uid)}:view
  const live=!plan&&ui.view==='3d'
  const mode=live?' liveBattle'+(ui.expanded?' expanded':''):''
  const feed=plan?'':feedLine(s,ui)
  return `<div id="play" class="${plan?'planning':ui.detail==='quiet'?'battling quiet':'battling'}${mode}">
   <div class="stage">${plan?synergy(s,ui):leftFight(s,live?feed:'')}${board(s,ui,plan)}${plan?inspector(s,ui):rightFight(s,ui)}</div>
   ${plan?mobileControls(s,ui)+(s.mode==='studio'?studioBar(s):shop(s)):live?'':feed}</div>`
}

function equipped(s,u,editable=false,swap=null){
  const slot=(id,j)=>{
    const label=item(id)+' '+gear[id].name
    if(!editable)return '<span class="unwear">'+label+'</span>'
    if(swap)return btn('swapGear:'+j,'换下 '+label,'unwear exchange',{
      off:id===swap.id,tip:'换下 '+gear[id].name+' · '+gear[id].text+'，穿戴 '+swap.name})
    return btn('remove:'+u.pos+','+j,label+' ×','unwear',{tip:'卸下 '+gear[id].name+' · '+gear[id].text})
  }
  return `<div class="wearer">${face(u.id)}<strong>${heroes[u.id].name}${stars(u.star)}</strong>
    <div>${u.gear.map(slot).join('')||'未穿戴'}</div></div>`
}

function stock(bag,ingredients){
  const groups=new Map()
  bag.forEach((id,i)=>{
    if(!groups.has(id))groups.set(id,[])
    groups.get(id).push(i)
  })
  return [...groups].map(([id,slots])=>{
    const picks=slots.filter(k=>ingredients.includes(k))
    const count=slots.length>1?' ×'+slots.length:''
    const tag=picks.length===2?'<b>已选 2</b>':''
    return btn('item:'+(picks[0]??slots[0]),item(id)+'<small>'+gear[id].name+count+'</small>'+tag,'part',
      {pressed:!!picks.length,tip:gear[id].name+count+' · '+gear[id].text})
  }).join('')
}

function tradeOffer(s,ingredients){
  if(s.mode==='studio')return ''
  if(s.traded!=null){
    const name=s.traded<10?gear[s.traded].name:stages[s.traded-10][0]
    return '<div class="tradeOffer" role="status" tabindex="-1">本月已换到 '+name+'</div>'
  }
  const ready=tradeable(s.bag,ingredients)
  return `<div class="tradeOffer">
    <span>${ready?'每月一次 · 换散件或换片场':'选两件散件或一件成品，可换散件或片场'}</span>
    ${btn('tradeMenu','以旧换新','minor',{off:!ready})}
  </div>`
}

export function tradeMenu(s,ui,choice=null){
  const payment=ui.ingredients.map(i=>gear[s.bag[i]].name).join(' ＋ ')
  const parts=gear.slice(0,10).map(g=>btn('quote:'+g.id,item(g.id)+g.name,'quotePart',
    {pressed:choice===g.id,tip:g.name+' · '+g.text})).join('')
  const stageOptions=stages.map(([name,text],j)=>{
    const current=j===s.rival.stage
    return btn('quote:'+(10+j),'<b>'+name+(current?' · 当前':'')+'</b><small>'+text+'</small>',
      'quoteStage',{off:current,pressed:choice===10+j})
  }).join('')
  const selected=choice==null?null:choice<10?gear[choice].name:stages[choice-10][0]
  const label=selected?payment+' → '+selected:'消耗 '+payment
  return `<div class="tradeMenu">
    <h3>换一件散件</h3>
    <div class="quoteParts">${parts}</div>
    <h3>换片场 <small>只改本月橙格效果</small></h3>
    <div class="quoteStages">${stageOptions}</div>
    <div class="tradeBill">
      <p role="status">${label}</p>
      ${btn('cancelTrade','取消','minor')}
      ${btn(selected?'trade:'+choice:'trade','确认兑换','lime',{off:!selected})}
    </div>
  </div>`
}

export function workshop(s,ui){
  const u=s.squad.find(v=>v.pos===ui.wearer)||s.squad[0]
  const [a,b]=ui.ingredients
  const built=recipe(s.bag[a],s.bag[b]),selected=gear[s.bag[a]],preview=gear[built]||selected
  const filter=s.bag[a]<10&&b==null?s.bag[a]:null
  const options=recipeOptions(s.bag,filter)
  const ready=options.filter(g=>g.slots).length
  const parts=stock(s.bag,ui.ingredients)
  const extra=filter!=null?s.bag.findIndex((id,i)=>id===filter&&i!==a):-1
  const limit=gearLimit(s)
  const swap=u.gear.length===limit&&!built?selected:null
  return `<div class="workshop">
    <div class="minis">${s.squad.map(v=>btn('wear:'+v.pos,face(v.id)+(home(v.pos)?'':'<em>替</em>'),'',{pressed:u.pos===v.pos,tip:heroes[v.id].name})).join('')}</div>
    ${equipped(s,u,true,swap)}
    <div class="tool">
      ${preview?item(preview.id)+'<div><strong>'+(built?'合成预览 · ':'')+preview.name+'</strong><p>'+preview.text+'</p></div>':'<p>点一件穿戴，点两件散件合成。每人'+(limit===1?'一':'两')+'格，卸下免费。</p>'}
      <div class="toolActions">
        ${extra>=0?btn('item:'+extra,'再选一件','minor',{tip:'再选一件'+selected.name}):''}
        ${built?btn('craft','合成','lime'):swap?'<small>点上方换装</small>':btn('equip','穿戴','lime',{off:!selected})}
      </div>
    </div>
    ${tradeOffer(s,ui.ingredients)}
    <div class="parts">${parts||'<p>道具都已分配。选队员可以卸下。</p>'}</div>
    <details class="cookbook">
      <summary>${filter!=null?gear[filter].name+'的配方':'合成配方'}　${ready} / ${options.length} 可合成</summary>
      ${options.map(g=>`<article>${item(g.id)}<div><b>${g.name}</b><small>${g.parts.map(id=>gear[id].name).join(' + ')}</small><p>${g.text}</p></div>
        ${g.slots?btn('combine:'+g.slots.join(','),'选用','lime'):''}</article>`).join('')}
    </details>
  </div>`
}
export function synergyInfo(s,t) {
  const team=standing(s),count=bonds(team,s)[t],native=bonds(team)[t]
  const extra=s.perks.includes('team'+traits.indexOf(t))
  const offer=s.mode!=='studio'&&s.phase==='plan'&&!extra&&native<8
    ?s.scouted?'<p>本局已定向特招「'+s.scouted+'」。</p>':
      '<p>上场 6 或 7 名不同的'+t+'主力可定向特招。本局限购一次，不返金。</p>'+
      btn('scout:'+t,'特招'+t+' +1 · '+scoutCost+' 金','lime',{off:!canScout(s,t)})
    :''
  const full=eightText[t]?`<h3>${count}/8 · ${eightText[t].split(' · ')[0]}</h3>
    <p>${native} 名${t}主力${extra?'，特招 +1':''}。需上场 8 位不同主力，特招可补 1 个标签，援军不计。</p>
    <p>${eightText[t].split(' · ')[1]}</p>${offer}`:''
  const members=bondMembers(team)
  const h=heroes.map(a=>members.has(a.id)?actor(members.get(a.id)):a).filter(a=>a.tags.includes(t))
  return `<div class="bioBody"><h3>${badge(t)} ${t} · ${count} 人</h3><p><b>${traitTiers(t)}触发</b>　${traitText[t]}</p>${full}
    <div class="sources">${h.map(a=>btn('bio:'+a.id,face(a.id)+a.name,'',{pressed:members.has(a.id)})).join('')}</div></div>`
}
export function perkDescription(s,k){
  if(perks[k].tag&&(s.mode==='studio'||s.scouted===perks[k].tag))
    return perks[k].tag+'标签 +1，'+(s.mode==='studio'?'排练预设提供':'本局定向特招已用')
  return perks[k].text
}
export function teamInfo(s,ui){
  return `<div class="teamInfo">
  ${s.daily?'<section class="dayBrief"><h3>'+icon('calendar')+esc(s.daily.name)+'</h3><p>'+esc(s.daily.text)+'</p><b>'+esc(dailyGoal(s))+'</b></section>':''}
  ${s.rival?'<h3>'+s.rival.name+' · '+stages[s.rival.stage][1]+'</h3><p>'+opponentHint(s)+'</p>':''}
  <p>${standing(s).length} / ${s.cap} 人　${s.cap===8?'已满编':s.xp%6+' / 6 经验'}　${s.wins} 胜 ${s.losses} 负　${s.mode==='studio'?'存款 '+s.gold+' 金':s.score+' 分'}${s.retake?'　重拍 ×1':''}</p>
  <div class="teamSummary">${synergy(s,ui)}<div>${s.squad.map(v=>equipped(s,v)).join('')}</div></div>
  ${s.perks.map(k=>'<p><strong>'+perks[k].name+'</strong>　'+perkDescription(s,k)+'</p>').join('')}</div>`
}
export function breakdown(s){
  const last='<details class="lastBeat"><summary>最后一拍 · 第 '+s.fight.beat+' 拍</summary>'+beatDetails(s.fight)+'</details>'
  return last+`<div class="breakdown">${[0,1].map(side=>`<section><h3>${side?'对手':'我方'}</h3>
    <div class="line"><b>选手</b><span>伤害</span><span>承伤</span><span>治疗</span><span>施法</span></div>
    ${s.fight.units.filter(u=>u.side===side).sort((a,b)=>b.damage-a.damage).map(u=>`<div class="line"><b>${face(actor(u).id)}${u.chick?'增援鸡':actor(u).name}</b><span>${u.damage}</span><span>${u.taken}</span><span>${u.healing}</span><span>${u.casts}</span></div>`).join('')}</section>`).join('')}</div>`
}
function dailyFinish(s,ui,watching){
  if(!s.daily||s.phase!=='end'||watching||s.reason==='主动退赛')return ''
  // 结算时列表可能还没刷新。用已保存的当前局替换旧摘要，不把今天的排名写进录像。
  const other=(ui.rows||[]).filter(r=>r.id!==s.id)
  const place=dailyRank([...other,s],s.initial,Infinity).findIndex(r=>r.id===s.id)+1
  const ticket=s.victory?(dailyTickets(other).includes(s.initial)?'纪念票已收藏':'获得通关纪念票'):''
  const date=String(s.initial)
  return '<div class="dayPlace">'+icon('trophy')+esc(date.slice(4,6)+'/'+date.slice(6))+' 本机第 '+place+' 名'+
    (ticket?'<b>'+ticket+'</b>':'')+'</div>'
}
export function result(s,ui,watching=false) {
  const studio=s.mode==='studio'
  const end=s.phase==='end',ok=end?s.victory:s.fight.won
  const best=s.fight?.units.filter(v=>!v.side).sort((a,b)=>b.damage-a.damage)[0]
  const boss=bosses[s.rival.boss]
  const fresh=s.awards.filter(k=>Object.hasOwn(medals,k)&&!ui.earned.has(k))
  const reward=s.pay&&s.reason!=='主动退赛'?s.pay:null
  const deductions=[]
  if(reward?.hpLoss){
    if(s.challenge>=11&&s.risk)deductions.push('加演 10')
    if(s.challenge>=15&&s.streak<=-2)deductions.push('连败 3')
    if(s.challenge>=17&&major(s))deductions.push('大考加压 5')
  }
  const tip=ok?(s.afterword||boss?.joke||[
    '对手看完录像，问你要不要一起组队。','评委想压分，计算器先按了个赞。',
    '本期经费已全部用于回放最后一球。','后排观众表示，站票买得太值了。','场务建议把篮筐也算进上场人数。'
  ][s.month%5]):end&&!(s.challenge&&reward)?'下一次，试试换个队长和不同的羁绊。':opponentHint(s)
  return `<section class="results">
    <div class="summary">
      <small>${modes[s.mode].name}${s.challenge?'　·　挑战 '+s.challenge+' 层':''}　·　${studio?'第 '+(s.wins+s.losses)+' 场':'第 '+s.month+' 月'}　·　${s.rival.name}</small>
      <h1 class="ribbon ${ok?'':'lost'}">${end?s.reason:ok?'拿下这场！':s.pending||'这条没过！'}</h1>
      ${travelNote(s,end)}
      ${brawlNotice(s.brawl)}
      <p>${tip}</p>
      ${endingScene(s,ui)}
      ${s.fight?.scoreCall&&s.fight.scoreCall.status!=='warning'?'<p class="scoreVerdict">'+esc(scoreOutcome(s.fight.scoreCall))+'</p>':''}
      ${reward?`<div class="payout">
        ${reward.dailyExtra?'<b class="dayBonus">'+esc(s.daily.name)+'　'+esc(reward.dailyExtra)+'</b>':''}
        ${reward.dailyReward?'<b class="dayBonus">'+icon('star')+'目标达成　'+esc(reward.dailyReward)+'</b>':''}
        <strong>${coins(reward.total)} 金</strong><strong>${icon('star')}+${reward.score}</strong>
        ${reward.hpLoss?'<strong>'+icon('heart')+'−'+reward.hpLoss+'</strong>':''}
        ${[reward.loot,reward.gift].filter(i=>i!=null).map(i=>'<span>'+item(i)+gear[i].name+'</span>').join('')}
        <small>工资 ${reward.base}　利息 ${reward.interest}　${s.streak>0?'连胜':'连败'} ${reward.streak}　奖金 ${reward.extra}</small>
        ${deductions.length?'<small>人气扣减含　'+deductions.join('　')+'</small>':''}
      </div>`:''}
      ${studio?comparison(s):end?'<h2>'+s.score+' 分　'+s.wins+' 胜 '+s.losses+' 负</h2>':''}
      ${dailyFinish(s,ui,watching)}
      ${end?'<div class="lineup">'+standing(s).map(v=>'<span title="'+heroes[v.id].name+'">'+face(v.id)+stars(v.star)+'</span>').join('')+'</div>':''}
      ${fresh.length&&!watching?'<div class="unlock">'+icon('trophy')+' 解锁 '+fresh.slice(0,3).map(k=>medals[k].name).join(' · ')+'</div>':''}
      ${watching?'':newCollectibles(s,ui)}
      <div class="actions">${end?(s.mode==='daily'?btn('daily','返回每日舞台','lime primary'):btn('new','再开一局','lime primary'))+btn('watch:'+esc(s.id),'整局复盘')+btn('home','主菜单','minor'):
        studio?btn('again','换阵再打','lime primary')+btn('next','结束排练','minor'):
        (s.beforeFight?btn('retake','换阵重拍 ×1',s.pending?'lime primary':''): '')+btn('next',s.pending?'接受结局':'下个月 '+icon('play'),s.pending?'minor':'lime primary')}
      ${s.fight?btn('breakdown','战报','minor'):''}</div>
    </div>
    ${best?`<aside class="mvp paper">${face(actor(best).id)}<div><strong>本场焦点</strong><h2>${actor(best).name}</h2>
        <span>${best.damage} 伤害 · ${best.kills} 击倒 · ${best.casts} 次绝招</span></div></aside>`:''}
  </section>`
}
