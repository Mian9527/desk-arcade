import {heroes,standing,buddies} from './roster.mjs'
import {altIds,deriveCollection,secretAchievements,allOpenings,openingOptions} from './collection.mjs'
import {gear} from './gear.mjs'
import {printPath} from './live/prints.mjs'

function portrait(id){
  const path=printPath(id)
  return '<img alt="" draggable="false" src="'+(typeof localArt==='undefined'?path:localArt[path])+'">'
}

// 只比较相邻快照。播放与复盘均不在存档上设置“已播放”标记。
export function celebration(prev,next){
  if(!prev?.squad||next?.phase!=='plan')return null
  const fresh=next.squad.find(u=>u.star===3&&!prev.squad.some(p=>p.uid===u.uid&&p.id===u.id&&p.star===3))
  const entrance=standing(next).find(u=>heroes[u.id].cost===5&&!standing(prev).some(p=>p.uid===u.uid&&p.id===u.id))
  const unit=fresh||entrance
  if(!unit)return null
  const {id}=unit
  const kind=fresh?'star':'myth'
  const theme=fresh?'gilded':id===26?'clockwork':'cosmos'
  const title=fresh?'三星加冕':id===26?'神话 · 时光倒转':'神话 · 星河降临'
  const body='<div class="curtainCall '+theme+'" role="status"><div class="aureole"></div><div class="premiere">'+
    '<strong>'+title+'</strong>'+portrait(id)+'<div><span>'+(fresh?'★ ★ ★':id===26?'Ⅻ　Ⅲ　Ⅵ　Ⅸ':'✧　✦　✧')+'</span><b>'+heroes[id].name+'</b></div></div></div>'
  return {kind,title,body}
}

export const ranks=['未收录','普卡','闪卡','金卡','隐藏卡']
export const aliases=['轨道投手','日冕王座','星云主唱','雷霆锅侠','磁暴菌','彗星拳','月影分身','超新星拳王',
  '听泉客','一刀青','长啸山君','金穗庄主','奔雷镖师','炭火剑客','云蒸掌门','铁哨判官']
export function parallel(id){
  const index=altIds.indexOf(id),i=index%8,path=index<8?'art/parallel.png':'art/jianghu.png'
  return `<span class="parallel" data-parallel-id="${index}" aria-hidden="true" style="background-image:url(${typeof localArt==='undefined'?path:localArt[path]});background-position:${i%4/3*100}% ${i<4?0:100}%"></span>`
}

export const groups=[['buddies','buddy','搭档'],['gears','gear','散件'],['tactics','tactic','战术']]

// 只在正式终局比较本局前后的卡册。奖励仍由录像汇总，展示不写入存档。
export function newCollectibles(s,ui){
  if(s.phase!=='end'||s.mode==='studio'||!s.awards.length)return ''
  const before=ui.collection??deriveCollection(ui.rows)
  const earned=deriveCollection([s])
  const additions=[]
  for(const {id,name} of heroes){
    const rank=earned.levels[id]
    if(rank<=before.levels[id])continue
    const alias=rank===4&&aliases[altIds.indexOf(id)]
    additions.push(name+' · '+ranks[rank]+(alias?'「'+alias+'」':''))
  }
  for(const {key,name} of secretAchievements){
    if(earned.secrets.includes(key)&&!before.secrets.includes(key))additions.push('隐藏成就 · '+name)
  }
  const after=deriveCollection([...(ui.rows??[]),s])
  for(const [group,,label] of groups){
    const names=allOpenings[group].filter(o=>after[group].includes(o.id)&&!before[group].includes(o.id)).map(o=>o.name)
    if(names.length)additions.push('开局'+label+' · '+names.join('、'))
  }
  if(!additions.length)return ''
  return '<details class="newCollectibles"><summary>新收藏 · '+additions[0]+(additions.length>1?' 等':'')+'</summary><ul>'+
    additions.map(text=>'<li>'+text+'</li>').join('')+'</ul></details>'
}

export function openingBar(ui,btn){
  if(ui.mode==='daily'||ui.mode==='studio')return ''
  const options=ui.watching?allOpenings:openingOptions(ui.rows,ui.leader)
  const controls=groups.map(([key,field,label],i)=>{
    if(!options[key].length)return ''
    const value=ui.bonus?.[field]
    const standard=[heroes[buddies[ui.leader]].name,'背带','常规'][i]
    const list=ui.watching?options[key].filter(o=>o.id===value):[{name:standard,id:''},...options[key]]
    if(!list.length)return ''
    return '<div><b>'+label+'</b>'+list.map(({id,name,text})=>btn('bonus:'+field+':'+id,name,'minor',{
      pressed:id===(value??''),tip:name+(text?' · '+text:field==='gear'?' · '+gear[id||1].text:'')
    })).join('')+'</div>'
  }).join('')
  const tactic=options.tactics.find(o=>o.id===ui.bonus?.tactic)
  return controls?'<section class="openingBar">'+controls+(tactic?'<small>'+tactic.text+'</small>':'')+'</section>':''
}

