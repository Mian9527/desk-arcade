import test from 'node:test'
import assert from 'node:assert/strict'
import { sample } from '../showcase.mjs'
import { table, breakdown } from '../table.mjs'
import { beatDetails, beatTime, nextSpeed } from '../broadcast.mjs'

const view={feed:[],speed:1}
test('棋盘上沿预留大招提醒，绝招、队长救场、合拍均带头像和阵营，极简仍有文字',()=>{
  for(const [args,kind,expected] of [
    [[6],'skill','你这瓜保熟吗'],[[38,'cue'],'cue','错峰用电'],[[0,'duet',9],'duet','球里怎么有鸡']
  ]){
    const {before,after}=sample(...args)
    const ready=table(before,view)
    assert.match(ready,/data-kind="standby"/)
    for(const detail of ['focus','quiet']){
      const html=table(after,{...view,detail})
      const notice=html.slice(html.indexOf('class="centerstage"'),html.indexOf('id="arena"'))
      assert.ok(notice.includes('data-kind="'+kind+'"'))
      assert.ok(notice.includes('class="face '))
      assert.ok(notice.includes('我方'))
      assert.ok(notice.includes(expected))
      assert.ok(notice.includes('data-act="readBeat"'))
    }
  }
})

test('暂停与逐拍不消耗救场，0.5 倍慢放和聚焦档在移动端同样可操作',()=>{
  const {before,after}=sample(0,'cue')
  const html=table(before,{...view,paused:true,speed:.5,detail:'quiet'})
  for(const action of ['hold','oneBeat','speed','clarity','cue','skipFight'])assert.ok(html.includes('data-act="'+action+'"'),action)
  for(const text of ['0.5×','极简','继续','下一拍'])assert.ok(html.includes(text),text)
  assert.doesNotMatch(html,/<button[^>]+data-act="cue"[^>]+disabled/)
  assert.match(table(after,view),/<button[^>]+data-act="cue"[^>]+disabled/)
  assert.match(table(sample(1).before,view),/<button[^>]+data-act="cue"[^>]+disabled/)
})

test('敌方首领绝招优先播报，本拍详情仍有其他招式、阵营、命中对象和结果，末拍结算可查',()=>{
  const {after}=sample(0)
  const f=after.fight
  const enemy=f.units.find(u=>u.side)
  enemy.boss=0
  const first=f.fx[0],hit={...f.fx[1],target:first.source,source:enemy.uid,to:first.from,from:enemy.pos,side:1,n:153}
  f.fx.push({...hit,type:'skill',text:'压轴一拍',span:1},hit)
  const html=table(after,view)
  const bar=html.slice(html.indexOf('class="centerstage"'),html.indexOf('id="arena"'))
  assert.ok(bar.includes('敌方首领'))
  assert.ok(bar.includes('压轴一拍'))
  assert.ok(bar.includes('+1 招'))
  for(const label of ['只因引力','压轴一拍','篮球练习生','153','敌方','我方']){
    assert.ok(beatDetails(f).includes(label),label)
    assert.ok(breakdown({...after,phase:'result'}).includes(label),label)
  }
})

test('4 倍速仍留出大招阅读时间，切换速度和停留最后一拍不修改战斗',()=>{
  const {before,after}=sample(0,'duet',9)
  const original=structuredClone(after)
  assert.deepEqual([1,2,4,.5].map(nextSpeed),[2,4,.5,1])
  assert.ok(beatTime(after.fight,4)>=550)
  assert.ok(beatTime(before.fight,4)<200)
  assert.equal(beatTime(after.fight,.5),2*beatTime(after.fight,1))
  assert.deepEqual(after,original)
})
