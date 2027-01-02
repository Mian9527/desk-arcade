'use strict'
const test=require('node:test'), assert=require('node:assert/strict')
const Steps=require('../release/public/match-steps.js')
const copy=x=>JSON.parse(JSON.stringify(x))
test('快艇骰子：逐步记录保留、掷骰及十二轮计分，拒绝断步和乱序',()=>{
  const rows=[], game=require('../release/public/yacht/engine.js').create(1,()=>6)
  Steps.watch(game,'yacht',1,Steps.writer('yacht','solo',row=>rows.push(row)))
  const expected=[]
  const capture=()=>expected.push(copy(game.frame().view(0)))
  capture()
  for(const action of [{hold:2},{roll:true},...Array.from({length:12},(_,pick)=>({pick}))]){
    game.frame().answer(action,0);capture()
  }
  const replay=Steps.restore(copy(rows))
  assert.equal(replay.complete,true)
  assert.deepEqual(replay.frames.map(row=>row.state.views[0]),expected)
  assert.deepEqual(replay.frames[1].action.input,{hold:2})
  assert.throws(()=>Steps.restore(rows.toSpliced(1,1)))
  assert.throws(()=>Steps.restore(rows.toReversed()))
  assert.equal(Steps.restore(rows.slice(0,-1)).complete,false)
})

test('星际探针：记录重复探测、试摆、错误提交和正确星图',()=>{
  const rows=[], game=require('../release/public/probe/engine.js').session(0)
  Steps.probe(game,0,Steps.writer('probe','solo',r=>rows.push(r)))
  game.fire(1);game.fire(1);game.submit()
  game.answer().forEach(({cell,flip},i)=>{game.edit(cell,i);if(flip)game.edit(cell,i)})
  assert.ok(game.submit())
  const r=Steps.restore(rows)
  assert.equal(r.complete,true)
  assert.equal(rows[3].state.won,false)
  assert.deepEqual(r.last.state.board,game.answer())
  assert.deepEqual(r.last.state.log,[...game.log])
})
test('默契行动：记录所有玩家的四轮操作和逐席亮牌',()=>{
  const rows=[],g=require('../release/public/accord/engine.js')(3,()=>0)
  Steps.watch(g,'accord',3,Steps.writer('accord','bot',r=>rows.push(r)))
  for(let i=0;i<4;i++){
    for(let j=0;j<3;j++)g.frame().answer(j+1,j)
    for(let j=0;j<3;j++)g.frame().answer('ok',j)
  }
  for(let j=0;j<3;j++)g.frame().answer('show',0)
  assert.equal(rows.length,28)
  assert.deepEqual(Steps.restore(rows).last.state.views[0].board,copy(g.frame().view(0).board))
})


const {mkdtempSync,rmSync}=require('node:fs'),{join}=require('node:path')
const {inflateSync}=require('node:zlib')
const {OnlineRooms,view}=require('../release/online-room.cjs')
const {openJournal}=require('../release/journal.cjs')
const games=require('../release/online-games.cjs')
const sessions={
  rummikub({move,room,resume}){
    resume()
    const R=require('../release/public/rummikub/engine.js')
    for(let i=0;i<300&&room.game.phase==='play';i++){
      const state=room.game.driver.archiveAnswer()
      move(state.turn,R.plan(state))
    }
  },
  colorcode({move,room,resume}){
    resume()
    for(let i=0;i<8&&room.game.phase==='play';i++)
      move(i%2,{balls:[0,1,2,3],revision:room.game.frame.view(0).revision})
  },
  accord({move}){
    for(let i=0;i<4;i++){
      for(let j=0;j<3;j++)move(j,j+1)
      for(let j=0;j<3;j++)move(j,'ok')
    }
    for(let i=0;i<3;i++)move(0,'show')
  },
  planes({move,mark}){
    const P=require('../release/public/planes/engine.js'),fleet=P.random()
    move(0,fleet);move(1,fleet)
    mark(1,fleet[0][1],2)
    for(let i=0;i<3;i++){
      move(0,fleet[i][0])
      if(i!==2)move(1,fleet[i][1])
    }
  },
  probe({move}){
    move(0,['edit',5,0]);move(0,['lock'])
    move(1,['fire',1]);move(1,['edit',5,0]);move(1,['submit'])
  },
  yacht({move}){
    for(let i=0;i<12;i++){
      move(0,{roll:true});move(0,{hold:0});move(0,{roll:true})
      move(1,{roll:true});move(1,{pick:i});move(0,{pick:i})
    }
  }
}
for(const [id,play] of Object.entries(sessions))test(id+' 联机：重新打开日志，逐步核对原始座位视图、终局和再开隔离',t=>{
  const folder=mkdtempSync(join(require('node:os').tmpdir(),'arcade-steps-'))
  const path=join(folder,'history.sqlite')
  let journal=openJournal(path,'test-1')
  const service=new OnlineRooms(id,games[id])
  t.after(()=>{service.close();journal.close();rmSync(folder,{recursive:true,force:true})})
  service.onActivity=()=>journal.scan(id,service)
  const players=[],expected=[]
  function connect(){
    const ws={readyState:1,service:id,send(raw){const p=JSON.parse(raw);if(p.type==='room')this.last=p}}
    journal.observe(ws,service)
    return ws
  }
  for(let seat=0;seat<(games[id].min||2);seat++){
    players.push(connect())
    service.message(players[seat],{op:seat?'join':'create',name:'P'+seat,code:players[0].last?.code})
  }
  const room=players[0].cabinet
  const capture=()=>expected.push(copy(players.map((_,i)=>view(room.game,i))))
  service.message(players[0],{op:'start'});capture()
  const session=journal.history(new URLSearchParams({game:id})).rows[0].id
  assert.equal(journal.replay({id:session}),null)
  function move(i,data){
    service.message(players[i],{op:'answer',rev:players[i].last.rev,data,token:'never-persist'})
    capture()
  }
  function resume(){
    const ticket=players[1].last.ticket
    service.logout(players[1]);capture()
    players[1]=connect()
    service.message(players[1],{op:'resume',ticket});capture()
  }
  function mark(i,index,color){
    const board=players[i].last.game.board
    service.message(players[i],{op:'mark',rev:players[i].last.rev,id:board.id,index,color})
    assert.deepEqual(players[i].last.game.board.marks,[[index,color]])
    assert.deepEqual(players[1-i].last.game.board.marks,[])
    capture()
  }
  if(id==='yacht')assert.throws(()=>move(0,{roll:true,pick:{password:'never-persist'}}),/操作无效/)
  play({move,room,resume,mark})
  assert.equal(room.game.phase,'end')
  service.message(players[0],{op:'again'})
  journal.close()
  journal=openJournal(path,'test-2')
  const info=journal.replay({id:session})
  assert.equal(info.complete,true)
  const list=journal.history(new URLSearchParams({game:id})).rows
  assert.equal(list.length,2)
  assert.notEqual(list[0].id,session)
  assert.ok(list.find(row=>row.id===session).result)
  assert.deepEqual(info.seats,players.map((_,i)=>i))
  assert.equal(journal.replay({id:session,seat:-1}),null)
  for(const seat of info.seats){
    const blocks=[]
    let page
    do{
      page=journal.replay({id:session,seat,part:blocks.length})
      for(const b of page.blocks){assert.equal(b.part,blocks.length);blocks.push(b)}
    }while(page.more)
    const frames=blocks.flatMap(b=>JSON.parse(inflateSync(Buffer.from(b.data,'base64'))))
    assert.equal(frames.at(-1)[1].game.phase,'end')
    assert.ok(!JSON.stringify(frames).includes(players[seat].last.ticket))
  }
  const {readMatch}=require('../release/match-read.cjs')
  const r=readMatch(path,session)
  assert.equal(r.complete,true)
  assert.equal(r.frames.length,expected.length)
  for(const [i,row] of r.frames.entries()){
    const stable=x=>JSON.parse(JSON.stringify(x,(k,v)=>k==='ms'?undefined:v))
    assert.deepEqual(stable(row.state.views),stable(expected[i]))
  }
  assert.doesNotMatch(JSON.stringify(r),/never-persist|ticket|password/)
  if(id==='colorcode'){
    assert.deepEqual(r.frames.slice(1,3).map(x=>x.action.type),['disconnect','resume'])
    assert.deepEqual(r.frames[0].state.answer,r.last.state.views[0].solution)
  }
  assert.equal(r.last.finish,expected.at(-1)[0].finish)
})

test('快艇骰子人机：每次电脑保留、重掷和选分均有独立记录',()=>{
  const Y=require('../release/public/yacht/engine.js'), rows=[]
  const g=Steps.watch(Y.create(2,()=>4),'yacht',2,Steps.writer('yacht','bot',row=>rows.push(row)))
  for(let pick=0;pick<12;pick++){
    g.frame().answer({roll:true},0)
    g.frame().answer({pick},0)
    Y.botStep(g);Y.botStep(g)
  }
  assert.equal(rows.length,49)
  assert.deepEqual(Steps.restore(rows).last.state.views[1],copy(g.frame().view(1)))
  assert.equal(rows.filter(r=>r.action.seat===1).length,24)
})
test('步骤日志：拒绝不支持的单机规则版本',()=>{
  const records=[]
  Steps.writer('planes','bot',s=>records.push(s))({type:'start'},{})
  records[0].version=999
  assert.throws(()=>Steps.restore(records),/版本/)
})

test('意外退出后，启动服务仍能读取已落盘的未完局，且不会标成已结算',t=>{
  const folder=mkdtempSync(join(require('node:os').tmpdir(),'arcade-interrupted-'))
  const file=join(folder,'history.sqlite')
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  const source=`
    const service=new (require('./online-room.cjs').OnlineRooms)('yacht',require('./online-yacht.cjs'))
    const j=require('./journal.cjs').openJournal(process.argv[1],'test')
    service.onActivity=()=>j.scan('yacht',service)
    const [a,b]=[0,1].map(i=>{
      const ws={service:'yacht',readyState:1,send(){}}
      j.observe(ws,service)
      return ws
    })
    service.message(a,{op:'create',name:'A'})
    service.message(b,{op:'join',name:'B',code:a.cabinet.code})
    service.message(a,{op:'start'})
    service.message(a,{op:'answer',data:{roll:true},rev:a.cabinet.rev})
    process.stdout.write(j.history(new URLSearchParams()).rows[0].id)
  `
  const id=require('node:child_process').execFileSync(process.execPath,['--no-warnings','-e',source,file],
    {cwd:join(__dirname,'../release'),encoding:'utf8'})
  const j=openJournal(file,'next')
  try{
    const r=require('../release/match-read.cjs').readMatch(file,id)
    assert.equal(r.complete,false)
    assert.equal(r.last.seq,1)
    assert.equal(r.last.state.views[0].yacht.dice.length,5)
  }finally{j.close()}
})

test('本地日志：损坏的开局不影响其他局，拒绝冒用局号的记录',async t=>{
  const prefix='arcade.steps.v1.'
  const storage={getItem(key){return this[key]},setItem(key,value){this[key]=value}}
  globalThis.localStorage=storage
  t.after(()=>{delete globalThis.localStorage})
  Steps.local('yacht','solo')({type:'start'},{round:1})
  const [match]=await Steps.list('yacht')
  storage[prefix+'broken.0']='{'
  storage[prefix+'other.0']=storage[prefix+match.id+'.0']
  assert.deepEqual(await Steps.list('yacht'),[match])
  assert.equal((await Steps.read(match.id)).last.seq,0)
  await assert.rejects(Steps.read('other'),/局号/)
})
