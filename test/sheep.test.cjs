const {test}=require('node:test'), assert=require('node:assert/strict')
const R=require('../release/public/sheep/rules.js')
test('宽门牧场从起点直跑入圈，重开无残留',()=>{
  const s=R.create(0)
  assert.equal(s.flock.length,4)
  for(let i=0;i<500;i++) R.step(s,1,0)
  assert.equal(s.stars,3)
  assert.equal(R.create(0).stars,0)
})
test('错误动作、冷却和两种信号',()=>{
  const s=R.create(3)
  assert.throws(()=>R.create(-1))
  assert.equal(R.signal(s,'bad'),false)
  R.step(s,NaN,1)
  assert.equal(s.ticks,0)
  assert.ok(R.signal(s,'call'))
  assert.ok(!R.signal(s,'call'))
  for(let i=0;i<100;i++)R.step(s)
  assert.ok(s.flock.every(p=>Math.abs(p.y-270)<88))
  const p=s.flock[0],d=()=>Math.hypot(p.x-s.dog.x,p.y-s.dog.y),before=d()
  assert.ok(R.signal(s,'bark'))
  for(let i=0;i<20;i++)R.step(s)
  assert.ok(d()>before)
})
test('只记录分关的最快通关时间，忽略异常存档',()=>{
  const s=R.create(0)
  assert.equal(R.best(s,null),null)
  for(let i=0;i<500;i++)R.step(s,1,0)
  assert.equal(R.best(s,-1),s.ticks)
  assert.equal(R.best(s,167),167)
  assert.equal(R.best(s,'bad'),s.ticks)
  assert.ok(!R.signal(s,'bark'))
})
const paths=[
[[880,270,300]],
[[730,145,300]],
[[730,350,300]],
[[300,270,135,'call'],[750,270,260]],
[[250,340,128,'call'],[480,120,120],[740,164,230],[592,184,185,"call"],[730,164,190]],
[[225,245,140,'call'],[320,405,80],[730,405,360]],
[[230,270,105,'call'],[330,115,82],[490,120,67],[745,270,230],[610,260,180,"call"],[730,270,180]],
[[210,270,120,'call'],[240,160,70],[416,115,85],[466,280,90],[750,230,210]]
]

paths.forEach((path,i)=>test(R.levels[i].name+' 实际路线与碰撞',()=>{
  const s=R.create(i)
  for(const [x,y,t,key] of path){
    if(key)assert.ok(R.signal(s,key))
    for(let j=0;j<t&&!s.stars;j++){
      const dx=x-s.dog.x,dy=y-s.dog.y,d=Math.max(4,Math.hypot(dx,dy))
      R.step(s,dx/d,dy/d)
      for(const p of [s.dog,...s.flock]){
        const r=p===s.dog?17:16
        for(const [a,b] of s.level.hay)assert.ok(Math.hypot(p.x-a,p.y-b)>=40+r-1e-6)
        assert.ok(Math.hypot(p.x-800,Math.max(0,s.level.gap-Math.abs(p.y-s.level.y)))>=8+r-1e-6)
        if(p.home)assert.ok(p.x>=822)
      }
    }
  }
  assert.equal(s.saved,s.flock.length)
  assert.ok(s.stars)
}))
test('超出三星或二星时限仍可完成，结算后停止计时',()=>{
  for(const [delay,stars] of [[16,2],[32,1]]){
    const s=R.create(0)
    for(let i=0;i<delay*60;i++)R.step(s)
    for(let i=0;i<480;i++)R.step(s,1,0)
    assert.equal(s.stars,stars)
    const end=s.ticks
    R.step(s,-1,0)
    assert.equal(s.ticks,end)
  }
})
