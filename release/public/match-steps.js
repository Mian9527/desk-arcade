'use strict'
// Each record is the post-action state. Replay never runs AI, timers or randomness.
const MatchSteps=(()=>{
  const schema=1
  const ids=['rummikub','rail','highrise','pawpark','planes','probe','accord','colorcode','yacht']
  const fresh=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('')
  function writer(game,mode,append,id=fresh(),version=1){
    let seq=0,closed=false,at=0
    return (action,state,finish=null)=>{
      if(closed)return
      at=Math.max(at,Date.now())
      const row={schema,game,mode,id,version,seq:seq++,at,action,state,finish}
      append(JSON.parse(JSON.stringify(row)))
      closed=!!finish
    }
  }
  function restore(frames){
    const first=frames?.[0]
    if(!first||first.schema!==schema||(first.mode!=='online'&&first.version!==1)||first.action?.type!=='start'||!ids.includes(first.game))
      throw Error('缺少开局或不支持的日志版本')
    for(const [i,row] of frames.entries()){
      if(first.game==='highrise'&&first.mode!=='online'&&(row?.state?.site?.rules!==2||row.state.site.step!==i))
        throw Error('施工记录版本或步骤不匹配')
      if(!row||!Number.isSafeInteger(row.at)||row.seq!==i||!row.state||!row.action||row.id!==first.id||row.game!==first.game||
        row.mode!==first.mode||row.version!==first.version||row.schema!==schema||
        (i&&(frames[i-1].finish||row.at<frames[i-1].at||row.action.type==='start')))
        throw Error('步骤缺失或顺序错误：'+i)
    }
    const last=frames.at(-1)
    return {id:first.id,game:first.game,mode:first.mode,complete:!!last.finish,frames,last,interruption:last.finish?null:{lastStep:last.seq}}
  }
  // Frame engines serve both players and bots. Hook accepted actions at their common boundary.
  function watch(game,id,count,record=local(id,'bot')){
    const frame=game.frame.bind(game)
    function save(action){
      const f=frame()
      record(action,{round:f.round,turn:f.turn,scores:f.scores,winner:f.winner,
        seats:Array.from({length:count},(_,seat)=>seat?'bot':'human'),
        views:Array.from({length:count},(_,i)=>f.view(i))},f.finish)
    }
    save({type:'start'})
    game.frame=()=>{
      const f=frame(),answer=f.answer
      f.answer=(input,seat)=>{
        const result=answer(input,seat)
        save({type:'answer',seat,input})
        return result
      }
      return f
    }
    return game
  }
  function probe(game,level,record=local('probe','solo')){
    function save(action){
      record(action,{level,seats:['human'],answer:game.answer(),board:game.board,log:[...game.log],won:game.won},game.won?'solved':null)
    }
    save({type:'start'})
    for(const type of ['edit','fire','submit']){
      const run=game[type]
      game[type]=(...input)=>{
        const result=run.apply(game,input)
        if(typeof result!=='string')save({type,seat:0,input})
        return result
      }
    }
    return game
  }
  // If IndexedDB is unavailable use one origin-scoped localStorage key per step.
  const prefix='arcade.steps.v1.'
  function fallback(id){
    const start=prefix+id+'.'
    return Object.keys(localStorage).filter(k=>k.startsWith(start))
      .map(k=>JSON.parse(localStorage.getItem(k))).sort((a,b)=>a.seq-b.seq)
  }
  let db
  function request(req){
    return new Promise((resolve,reject)=>{
      req.onsuccess=()=>resolve(req.result)
      req.onerror=()=>reject(req.error)
    })
  }
  function database(){
    if(!db)db=new Promise((resolve,reject)=>{
      const req=indexedDB.open('arcade-match-steps',1)
      req.onupgradeneeded=()=>{
        const store=req.result.createObjectStore('steps',{keyPath:['id','seq']})
        store.createIndex('starts',['game','seq','at'])
      }
      req.onsuccess=()=>resolve(req.result)
      req.onerror=()=>reject(req.error)
    })
    return db.catch(()=>null)
  }
  function local(game,mode){
    let failed=false
    const pending=database()
    const warn=()=>{
      if(failed)return
      failed=true
      console.warn('本局步骤日志保存失败')
      const alert=document.createElement('p')
      alert.setAttribute('role','alert')
      alert.textContent='浏览器存储不可用或空间不足，本局记录可能不完整。'
      document.body.prepend(alert)
    }
    return writer(game,mode,row=>{
      if(!failed)pending.then(conn=>{
        if(!conn){
          localStorage.setItem(prefix+row.id+'.'+row.seq,JSON.stringify(row))
          return
        }
        const tx=conn.transaction('steps','readwrite')
        tx.onabort=warn
        tx.objectStore('steps').add(row)
      }).catch(warn)
    })
  }
  async function list(game){
    const conn=await database()
    const range=conn&&IDBKeyRange.bound([game,0,0],[game,0,Number.MAX_SAFE_INTEGER])
    const starts=conn?await request(conn.transaction('steps').objectStore('steps').index('starts').getAll(range)):[]
    for(const key of Object.keys(localStorage)){
      if(key.startsWith(prefix)&&key.endsWith('.0')){
        const raw=localStorage.getItem(key)
        let row
        try{row=JSON.parse(raw)}catch{continue}
        if(row?.game===game&&row.seq===0&&key===prefix+row.id+'.0')starts.push(row)
      }
    }
    return starts.sort((a,b)=>a.at-b.at).map(({id,mode,at})=>({id,mode,at}))
  }
  async function read(id){
    const conn=await database()
    const rows=conn?await request(conn.transaction('steps').objectStore('steps').getAll(
      IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]))):[]
    const result=restore(rows.length?rows:fallback(id))
    if(result.id!==id)throw Error('日志局号不一致')
    if(result.game==='colorcode'&&result.complete){
      // The server reveals the solution at the end of a local guessing game.
      result.frames[0].state.solution=result.last.state.solution
    }
    return result
  }
  return {ids,writer,restore,watch,probe,local,list,read}
})()
if(typeof module!=='undefined')module.exports=MatchSteps
else window.MatchSteps=MatchSteps
