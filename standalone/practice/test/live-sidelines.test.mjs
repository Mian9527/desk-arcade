import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {beatDetails,spotlight} from '../broadcast.mjs'
import {beatReport} from '../effects.mjs'
import {createSidelines} from '../live/sidelines.mjs'
import {onAir} from '../commentary.mjs'

function scene(){
  let before=step(step(step(start('game',23,'studio'),'pick',0),'setBoss',1),'fight')
  for(let i=0;i<2;i++)before=step(before,'tick')
  const after=step(before,'tick')
  return {before,after,score:createLiveScore(before,after)}
}

test('同拍七人交错放招，双方同时起跳各自记账，未出手和未命中不提前公布',()=>{
  const {before,after,score}=scene()
  const casts=score.beats[0].actions.filter(a=>a.type==='cast')
  assert.equal(casts.length,7)
  const [ours,theirs,goose]=casts,boss=casts.at(-1)
  assert.ok(theirs.start<ours.impact&&theirs.impact<ours.finish)
  const log=JSON.stringify(after)
  const feed=createSidelines()
  const start=feed.show(before,after)
  assert.equal(start.fight.beat,3)
  assert.equal(start.fight.fx.length,0)
  assert.match(spotlight(feed.paint(score.at(theirs.start-.001)).focus),/我方　篮球练习生.*只因引力/)
  assert.doesNotMatch(beatDetails(feed.current().fight),/伤害|敌方 · 绝招|禁区拧人|退场/)
  const launch=feed.paint(score.at(theirs.start))
  assert.match(spotlight(launch.focus),/我方　篮球练习生.*敌方　只因引力/s)
  assert.doesNotMatch(beatDetails(launch.fight),/伤害|退场/)
  assert.match(spotlight(feed.paint(score.at(ours.impact)).focus),/80 伤害/)
  const reportAt=t=>beatReport(feed.paint(score.at(t)).fight).find(m=>m.source===theirs.uid)
  assert.equal(reportAt(theirs.impact-.001).summary,'发动')
  assert.equal(reportAt(theirs.impact).summary,'69 伤害')
  assert.doesNotMatch(beatDetails(feed.paint(score.at(goose.start-.001)).fight),/禁区拧人|退场/)
  assert.doesNotMatch(beatDetails(feed.paint(score.at(goose.impact-.001)).fight),/退场/)
  assert.match(spotlight(feed.paint(score.at(goose.impact)).focus),/禁区拧人.*退场/s)
  assert.match(spotlight(feed.paint(score.at(boss.at.at(-1))).focus),/我全都吃.*187 伤害/s)
  assert.deepEqual(feed.paint(score.at(score.duration)).fight,after.fight)
  assert.equal(JSON.stringify(after),log)
})

test('侧栏只在动作或数据改变时更新，末拍对齐，离场后不接受旧帧',()=>{
  const {before,after,score}=scene()
  const rank={},news={},scroll={textContent:'旧弹幕'}
  const nodes={'.report .meters':rank,'.director .liveNews':news,'.miniFeed span':scroll}
  const feed=createSidelines({querySelector:q=>nodes[q]})
  const ui={quip:onAir(after),priorQuip:scroll.textContent}
  feed.show(before,after,ui)
  feed.paint(score.at(.52))
  assert.match(news.innerHTML,/我方　篮球练习生.*只因引力/)
  assert.equal(scroll.textContent,'旧弹幕')
  const hit=feed.paint(score.at(.96))
  assert.match(rank.outerHTML,/篮球练习生<\/b> 256</)
  assert.match(news.innerHTML,/80 伤害/)
  assert.equal(scroll.textContent,ui.quip)
  assert.equal(feed.paint(score.at(.97)),hit)
  assert.equal(feed.show(before,after,ui),hit)
  feed.paint(score.at(score.beats[0].actions.find(a=>a.fx[0]?.text==='禁区拧人').impact))
  assert.match(news.innerHTML,/禁区拧人.*退场/s)
  feed.paint(score.at(score.duration))
  assert.match(rank.outerHTML,/篮球练习生<\/b> 416</)
  const final=news.innerHTML
  feed.show(null,null)
  assert.equal(feed.paint(score.at(.2)),null)
  assert.equal(news.innerHTML,final)
})

test('一格内前后两人轮流经过，详情按钮在抵达时变更可用性和角色姓名',()=>{
  const before=step(step(step(start('game',23,'studio'),'pick',0),'setBoss',1),'fight')
  const after=step(before,'tick'),score=createLiveScore(before,after)
  const buttons=new Map([24,25,26].map(pos=>[pos,{disabled:pos===26,setAttribute(k,v){this[k]=v},
    classList:{taken:pos!==26,toggle(k,v){this[k]=v}}}]))
  const feed=createSidelines({querySelector:sel=>buttons.get(Number(sel.match(/data-pos="(\d+)"/)?.[1]))})
  feed.show(before,after)
  feed.paint(score.at(.494))
  assert.equal(buttons.get(26).disabled,true)
  feed.paint(score.at(.495))
  assert.equal(buttons.get(26).disabled,false)
  assert.equal(buttons.get(26).classList.taken,true)
  assert.match(buttons.get(26)['aria-label'],/橙龙/)
  assert.equal(buttons.get(25).disabled,true)
  feed.paint(score.at(.743))
  assert.equal(buttons.get(24).disabled,true)
  assert.equal(buttons.get(24).classList.taken,false)
  assert.equal(buttons.get(25).disabled,false)
  assert.match(buttons.get(25)['aria-label'],/藤歌儿/)
})

test('切到二维续播当前一拍，格上数值和播报随实际命中刷新，不替换原按钮',()=>{
  const {before,after,score}=scene()
  const fixture={dataset:{},setAttribute(k,v){this[k]=v},replaceChildren(html){this.label=html}}
  const button={...fixture,classList:{toggle(){}}}
  const frame=score.at(.96)
  const target=frame.units.get(-2)
  // 浏览器边界：记录给二维按钮的内容，控件本身必须保留。
  const template={set innerHTML(html){
    this.content={firstElementChild:{className:'',dataset:{kind:'skill'},
      getAttribute:k=>html.match(new RegExp(k+'="([^"]+)"'))?.[1],
      childNodes:[html],disabled:false}}
  }}
  const root={
    ownerDocument:{createElement:()=>template},
    querySelector:sel=>sel==='.fixture.broadcast'?fixture:
      sel==='#arena [data-pos="'+target.pos+'"]'?button:null
  }
  const feed=createSidelines(root)
  feed.show(before,after,{view:'3d'})
  feed.paint(score.at(.5))
  feed.show(before,after,{view:'2d'})
  feed.paint(frame)
  assert.ok(button.label?.includes('体力 '+target.hp))
  assert.match(fixture.label,/我方绝招.*只因引力/s)
  const ours=score.beats[0].actions.find(a=>a.dunk&&!a.side)
  feed.paint(score.at(ours.finish))
  assert.match(fixture.label,/敌方绝招.*只因引力/s)
  assert.match(fixture.label,/\+\d+ 招/)
})
