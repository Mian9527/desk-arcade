const {test}=require('node:test')
const assert=require('node:assert/strict')
const {trace,levels,session}=require('../release/public/probe/engine.js')
test('北侧 3 号穿过中心斜镜，从西侧 18 号返回',()=>{
  assert.equal(trace(3,[]).exit,13)
  assert.equal(trace(3,[{cell:12,flip:0}]).exit,18)
})
test('经过红蓝星得到紫色，反向探测保留同一组分',()=>{
  const stars=[{cell:12,flip:0},{cell:10,flip:1}]
  assert.equal(trace(3,stars).mask,3)
  assert.equal(trace(1,stars).exit,3)
})
test('四档各20张星图，布局不同且每张只有一个解',()=>{
  const count=require('../release/online-probe-solver.cjs')
  assert.equal(levels.length,80)
  const seen=new Set()
  for(const [i,{stars}] of levels.entries()){
    assert.ok(stars.length<=[3,4,5,6][Math.floor(i/20)])
    const key=stars.map(s=>s.cell).sort((a,b)=>a-b).join(',')
    assert.ok(!seen.has(key))
    seen.add(key)
    assert.equal(count(stars),1,'第 '+(i+1)+' 关')
  }
})
test('仅记录出口和光谱，拒绝重叠，旋转移除、提交、复盘与重开',()=>{
  const g=session(0)
  assert.equal(g.submit(),false)
  g.fire(3)
  g.fire(3)
  assert.deepEqual([...g.log],[[3,{exit:18,mask:1}]])
  g.edit(12,0)
  g.edit(12,0)
  assert.equal(g.submit(),false)
  g.edit(12,-1)
  assert.equal(g.board[0],null)
  g.edit(12,0)
  assert.equal(g.submit(),true)
  g.edit(12,-1)
  assert.equal(g.board[0].cell,12)
  assert.equal(session(0).log.size,0)
  const h=session(1)
  h.edit(1,0)
  h.edit(1,1)
  assert.equal(h.board[1],null)
})
test('入门第四关可交叉观测两种双色回波',()=>{
  const g=session(3)
  g.fire(2)
  g.fire(20)
  assert.equal(g.log.get(2).mask,6)
  assert.equal(g.log.get(20).mask,3)
})
test('第四关查看答案不改动试摆、记录或通关状态',()=>{
  const g=session(3)
  for(const [id,cell] of [21,24,4].entries()){
    g.edit(cell,id)
    g.edit(cell,id)
  }
  g.fire(20)
  assert.equal(g.submit(),false)
  assert.equal(trace(20,g.board).mask,6)
  const answer=g.answer()
  assert.deepEqual(answer.map(s=>s.cell),[21,1,4])
  assert.equal(trace(20,answer).mask,3)
  answer[1].cell=24
  assert.equal(g.answer()[1].cell,1)
  assert.equal(g.board[1].cell,24)
  assert.equal(g.log.size,1)
  assert.equal(g.won,false)
  g.edit(1,1)
  assert.equal(g.submit(),true)
})
test('同色镜星互换不影响判定，光谱按颜色去重',()=>{
  const g=session(40)
  const answer=g.answer()
  assert.ok(answer.length>=4)
  ;[answer[0],answer[3]]=[answer[3],answer[0]]
  answer.forEach(({cell,flip},i)=>{
    g.edit(cell,i)
    if(flip)g.edit(cell,i)
  })
  assert.equal(g.submit(),true)
  assert.equal(trace(3,[null,null,null,{cell:12,flip:0}]).mask,1)
})
test('80 张已知唯一解星图均可手动出题，三名解题者独立试摆',()=>{
  const spec=require('../release/online-probe.cjs')
  for(const {stars} of levels){
    const driver=spec.create({setter:0},4)
    const send=(i,...data)=>driver.frame().answer(data,i)
    function place(seat){
      for(const [i,{cell,flip}] of stars.entries()){

        send(seat,'edit',cell,i)
        if(flip)send(seat,'edit',cell,i)
      }
    }
    place(0)
    send(0,'lock')
    for(let n=1;n<=20;n++)send(n%3+1,'fire',n)
    for(const seat of [1,2,3])place(seat)
    send(3,'submit')
    assert.ok(driver.frame().finish)
  }
})
test('多解星图退回给出题者调整',()=>{
  const d=require('../release/online-probe.cjs').create({setter:0},2)
  for(const [i,x] of [0,10,1,15,4].entries()){
    d.frame().answer(['edit',x,i],0)
    if([0,3,4].includes(i))d.frame().answer(['edit',x,i],0)
  }
  const view=i=>d.frame().view(i).board
  const original=structuredClone(view(0).cells)
  d.frame().answer(['lock'],0)
  assert.equal(view(1).role,'waiting')
  assert.equal(view(1).suggestions,undefined)
  assert.deepEqual(view(0).cells,original)
  const choices=view(0).suggestions
  assert.ok(choices.length>0&&choices.length<=3)
  const count=require('../release/online-probe-solver.cjs')
  for(const changes of choices){
    const candidate=structuredClone(original)
    for(const {id,cell,flip} of changes)candidate[id]={cell,flip}
    assert.equal(count(candidate),1)
    assert.equal(new Set(candidate.filter(Boolean).map(s=>s.cell)).size,5)
  }
  assert.throws(()=>d.frame().answer(['apply',0],1))
  assert.throws(()=>d.frame().answer(['apply',99],0))
  d.frame().answer(['apply',0],0)
  assert.equal(view(0).role,'set')
  assert.equal(count(view(0).cells),1)
  assert.throws(()=>d.frame().answer(['apply',0],0))
  d.frame().answer(['undo'],0)
  assert.deepEqual(view(0).cells,original)
  d.frame().answer(['edit',0,0],0)
  assert.throws(()=>d.frame().answer(['apply',0],0))
  d.frame().answer(['edit',0,0],0)
  d.frame().answer(['lock'],0)
  d.frame().answer(['apply',0],0)
  d.frame().answer(['lock'],0)
  assert.equal(view(1).role,'solve')
  assert.equal(view(1).suggestions,undefined)
})
test('房间只设置出题人，六颗中任取任意非空子集，保留真实颜色',()=>{
  const spec=require('../release/online-probe.cjs')
  assert.deepEqual(Object.keys(spec.options),['setter'])
  for(let mask=1;mask<64;mask++){
    const driver=spec.create({},2)
    const act=(seat,...data)=>driver.frame().answer(data,seat)
    const view=()=>driver.frame().view(1).board
    assert.equal(driver.frame().view(0).board.cells.length,6)
    assert.throws(()=>act(0,'lock'),/至少/)
    const ids=[0,1,2,3,4,5].filter(i=>mask&(1<<i))
    ids.forEach((id,x)=>act(0,'edit',x,id))
    act(0,'lock')
    assert.deepEqual(view().inventory,ids)
    const absent=[0,1,2,3,4,5].find(i=>!ids.includes(i))
    if(absent!==undefined)assert.throws(()=>act(1,'edit',10,absent))
    act(1,'fire',1)
    assert.equal(view().log[0][1].mask,1<<(ids[0]%3))
    ids.forEach((id,x)=>act(1,'edit',x,id))
    act(1,'submit')
    assert.equal(view().winner,1)
  }
})
