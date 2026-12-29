import {onAir} from '../commentary.mjs'
import {broadcast} from '../broadcast.mjs'
import {cell,cellLabel,damage,fightNews} from '../table.mjs'

// 分镜在动作开始时点亮招名，各段伤害和增援则等实际命中。原记录始终留给规则和复盘。
function visible(ctx){
  const {time,duration,frame,sheet,units,focus}=ctx
  if(time>=duration)return {fight:frame.after,focus:frame.after}
  const fx=[],active=[]
  for(const e of sheet.events){
    if(e.time>time&&!(e.action===focus&&e.i===0))continue
    const effect=e.action.fx[e.i]
    fx.push(effect)
    if(e.action===focus)active.push(effect)
  }
  const fight={...frame.after,won:undefined,units:[...units.values()],fx}
  return {fight,focus:focus?{...fight,fx:active}:fight}
}

// 只在从 3D 转到 2D 的当拍使用。沿用本拍时钟，保留原生按钮的焦点及事件目标。
function flatBoard(root,scene,focus,ui){
  const banner=root.querySelector('.fixture.broadcast')
  if(!banner)return
  const template=root.ownerDocument.createElement('template')
  function update(button,html){
    template.innerHTML=html
    const next=template.content.firstElementChild
    button.className=next.className
    button.disabled=next.disabled
    button.setAttribute('aria-label',next.getAttribute('aria-label'))
    button.replaceChildren(...next.childNodes)
    if(next.dataset.kind)button.dataset.kind=next.dataset.kind
  }
  const count=side=>focus.units.filter(u=>u.side===side&&u.hp>0).length
  update(banner,broadcast(focus,'我方 '+count(0)+'  ·  敌方 '+count(1)))
  return (button,u,pos)=>update(button,cell(scene,u,pos,ui,false))
}

function syncCells(root,old,units,flat){
  const lineup=list=>new Map(list.filter(u=>u.hp>0).map(u=>[u.pos,u]))
  const from=lineup(old),to=lineup(units)
  for(const pos of new Set([...from.keys(),...to.keys()])){
    const a=from.get(pos),b=to.get(pos)
    if(a===b||!flat&&a?.uid===b?.uid&&a?.hp===b?.hp)continue
    const tile=root.querySelector('#arena [data-pos="'+pos+'"]')
    if(!tile)continue
    if(flat){
      flat(tile,b,pos)
      continue
    }
    if(Boolean(a)!==Boolean(b)){
      tile.disabled=!b
      tile.classList.toggle('taken',!!b)
    }
    tile.setAttribute('aria-label',cellLabel(b,pos))
  }
}

export function createSidelines(root){
  let state=null,view=null,quote='',last=null,news='',controls
  function show(previous,current,ui={}){
    controls=ui
    if(current==null)return state=view=last=null
    if(current!==state){
      state=current
      last=null
      news=''
      const units=previous.fight?.units??state.fight.units.filter(u=>!u.summon)
      const fight={...state.fight,won:undefined,units,fx:[]}
      quote=ui.quip
      view={fight,focus:fight,quip:ui.finishing?ui.quip:ui.priorQuip}
    }
    return view
  }
  function paint(ctx){
    if(!state||ctx.frame.after!==state.fight)return view
    const done=ctx.time===ctx.duration
    // 每个事件点共享同一份单位映射。转身、飞行等中间帧不生成 HTML，也不改控件。
    if(last?.units===ctx.units&&last.focus===ctx.focus&&last.done===done)return view
    last={units:ctx.units,focus:ctx.focus,done}
    const old=view
    view=visible(ctx)
    const scene={...state,fight:view.fight}
    const landed=!ctx.focus||ctx.time>=ctx.focus.impact
    view.quip=done||landed&&onAir(scene)===quote?quote:old.quip
    if(!root)return view
    const flat=controls.view==='2d'&&flatBoard(root,scene,view.focus,controls)
    syncCells(root,old.fight.units,view.fight.units,flat)
    if(view.fight.units.some((u,i)=>!u.side&&!u.summon&&u.damage!==old.fight.units[i]?.damage)){
      const meters=root.querySelector('.report .meters')
      if(meters)meters.outerHTML=damage(scene)
    }
    const report=fightNews(scene,view.focus)
    if(report!==news){
      news=report
      const card=root.querySelector('.director .liveNews')
      if(card)card.innerHTML=report
    }
    if(old.quip!==view.quip){
      const line=root.querySelector('.miniFeed span')
      if(line)line.textContent=view.quip||'舞台就绪'
    }
    return view
  }
  return {show,paint,current:()=>view}
}

