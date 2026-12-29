import {btn,face,icon} from './ui.mjs'
import {endingShow} from './honors.mjs'
import {activeChallenges,challenges,monthlyRule} from './challenge.mjs'

const number=level=>String(level).padStart(2,'0')
const ruleCard=({level,name,rule,counter})=>`
  <article class="floorRule">
    <h3>${level?number(level)+'　':''}${name}</h3>
    <p>${rule}</p><p>${icon('bolt')}${counter}</p>
  </article>`

export function floorPicker(level){
  const active=activeChallenges({challenge:level})
  const current=active.at(-1)
  return `<div class="floorPicker">
    <div class="floorGrid" role="group" aria-label="选择挑战层数">
      ${challenges.map(c=>btn('floor:'+c.level,
        '<b>'+number(c.level)+'</b><span>'+c.name+'</span>',c.level<level?'stacked':'minor',
        {pressed:c.level===level})).join('')}
    </div>
    <div class="floorPreview">
      <div aria-live="polite" aria-atomic="true">
        ${current?ruleCard(current):'<h3>常规赛</h3><p>只用选定的难度，不叠加挑战规则。</p>'}
      </div>
      ${level>1?`<h3>同时生效 · 前 ${level-1} 层</h3>
        <div class="floorStack" tabindex="0" role="region" aria-label="已叠加的规则和对策">${active.slice(0,-1).reverse().map(ruleCard).join('')}</div>`:''}
    </div>
    <footer>
      ${btn('floor:0','常规赛','minor',{pressed:level===0})}
      ${btn('applyFloor',level?'选定第 '+level+' 层':'关闭挑战','lime')}
    </footer>
  </div>`
}

export function floorInfo(s){
  const notice=monthlyRule(s)
  return `<div class="floorList">
    ${notice?'<div class="notice">'+ruleCard({...notice,name:'本月通告 · '+notice.name})+'</div>':''}
    ${activeChallenges(s).reverse().map(ruleCard).join('')}
  </div>`
}

const props={
  duo:['签','签'],river:['≈','≈'],risk:['ball','+3'],perfect:['trophy','trophy'],
  hp:['heart','ball'],gold:['coin','coin'],chick:['蛋','鸡'],star:['star','star']
}

export function endingScene(s,ui){
  const scene=endingShow(s)
  if(!scene)return ''
  const {key,face:id,goal,encore}=scene
  return `<div class="secretScene${ui.detail==='quiet'?'':' motion'}" data-scene="${key}">
    <span class="cameo" aria-hidden="true">${face(id)}
      ${props[key].map(mark=>'<i>'+(/^[a-z]/.test(mark)?icon(mark):mark)+'</i>').join('')}
    </span>
    <div><strong>${encore}</strong><small>隐藏结局 · ${goal}</small></div>
  </div>`
}
