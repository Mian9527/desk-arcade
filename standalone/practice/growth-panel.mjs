import {heroes,bench} from './roster.mjs'
import {moves,openingEnergy,trainingPace,finalMove,fusionPreview,fanPreview} from './growth.mjs'
import {btn,icon,face,stars,esc} from './ui.mjs'

const place=u=>bench(u.pos)?'候场 '+(u.pos-47):'场上 '+(u.pos%8+1)+' 列 '+(Math.floor(u.pos/8)+1)+' 行'
const nameOf=u=>heroes[u.id].name

function roster(s,lead){
  return `<div class="growList">${s.squad.map(u=>btn('growPick:'+u.pos,
    face(u.id)+'<span>'+(u.captain?icon('crown'):'')+nameOf(u)+' '+stars(u.star)+'<small>'+place(u)+'</small></span>',
    'minor',{pressed:u===lead})).join('')}</div>`
}

function training(s,u){
  const full=u.months===30
  const goal=u.captain?'解锁「'+heroes[finalMove].skill+'」':'开场能量 +20'
  const path=full?'两年半完全体':(bench(u.pos)?'候场暂停成长':'上场每轮练 '+trainingPace(s)+' 个月')+'，满 30 月'+goal
  return `<div class="growProfile">${face(u.id)}
    <div><h3>${nameOf(u)} ${stars(u.star)}<small>${u.months} / 30 月</small></h3>
    <progress aria-label="练习月数" value="${u.months}" max="30"></progress>
    <p>${icon('bolt')}${s.mode==='studio'?'排练无能量加成':'开场能量 +'+openingEnergy(u)}　${path}</p></div></div>`
}

function repertoire(u){
  return `<div class="growSkills">${moves(u).map(id=>{
    const move=heroes[id]
    const active=id===(u.moveId??u.id)
    const source=id===u.id?'本命':id===finalMove?'完全体':'继承'
    return `<div class="growMove"><div><h4>${move.skill}<small>${source}</small></h4><p>${move.desc}</p></div>
      ${btn('switchMove:'+id,active?'已出战':'换上',active?'minor':'lime',{off:active,tip:(active?'已出战 · ':'换上 · ')+move.skill})}</div>`
  }).join('')}</div>
  <p class="growHint">${u.learned?.length?'战前免费换招。':'异种融合可继承一招。'}每场只带一招，合拍和救场不变。</p>`
}

function fusion(s,u,donor){
  if(u.learned?.length)return `<p class="growHint">${nameOf(u)}已继承「${heroes[u.learned[0]].skill}」。每人只能继承一招，请从左侧换人。</p>`
  const others=s.squad.filter(v=>!v.captain&&v.id!==u.id&&v.id!==finalMove)
  if(!others.length)return '<p class="growHint">需要另一位不同角色的队员。队长和两年半完全体不能被消耗。</p>'
  const choice=others.find(v=>v.pos===donor)
  const picks=others.map(v=>btn('donor:'+v.pos,face(v.id)+stars(v.star),'minor',{
    pressed:v===choice,tip:nameOf(v)+' · '+place(v)+' · '+v.star+' 星'
  })).join('')
  const list=`<div class="growDonors">${picks}</div>`
  if(!choice)return list+'<p class="growHint">点头像预览继承结果。确认后该队员永久退场，装备归还。</p>'
  const {options,cost,error}=fusionPreview(s,u.pos,choice.pos)
  return list+`<div class="growOdds">${options.map(id=>`<div><h4>${heroes[id].skill}<small>${100/options.length}%</small></h4><p>${heroes[id].desc}</p></div>`).join('')}</div>
    <div class="growDecision"><p>${nameOf(u)}随机继承一招，不能重学。<br>
    <strong>${nameOf(choice)}（${place(choice)}）永久退场</strong>，装备归还${choice.gear.length?' '+choice.gear.length+' 件':''}。</p>
    ${btn('fuse',(error||'确认融合')+' · '+cost+' 金','sell',{off:!!error})}</div>`
}

function transfer(s){
  const {id,cost,error}=fanPreview(s)
  if(id==null)return '<p class="growHint">'+(s.fan?.signed?'本次已签约。':'赢下一场，下月就有机会从对手中签一名黑粉。')+'</p>'
  const h=heroes[id]
  const merge=s.squad.filter(u=>u.id===id&&u.star===1).length>=2
  return `<div class="growFan">${face(id)}<div><h3>${h.name} <small>${h.role} · ${h.tags.join(' / ')}</small></h3>
    <h4>${h.skill}</h4><p>${h.desc}</p></div></div>
    <div class="growDecision"><p>“之前喊你下场，是想换我上场！”<br>原价加 1 金，${merge?'立即升星':'签约后进入候场席'}。</p>
    ${btn('convert',(error||'确认转队')+' · '+cost+' 金','lime',{off:!!error})}</div>`
}

export function growthPanel(s,{target,tab=0,donor,notice=''}){
  const lead=s.squad.find(u=>u.pos===target)??s.squad.find(u=>u.captain)
  return `<div class="growthPanel">${roster(s,lead)}
    <div class="growMain">
      ${training(s,lead)}
      <div class="growTabs">${['战前换招','异种融合','黑粉转队'].map((label,i)=>btn('growTab:'+i,label,'minor',{pressed:i===tab})).join('')}</div>
      ${tab===2?transfer(s):tab===1?fusion(s,lead,donor):repertoire(lead)}
      <div role="status" tabindex="-1" class="growNotice">${esc(notice)}</div>
    </div>
  </div>`
}
