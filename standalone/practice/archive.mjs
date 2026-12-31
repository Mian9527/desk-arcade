// v5 在八人档与定向特招上增加练习月数、继承抽签和实际招式。旧录像留在原存储区。
// 同版也记录读谱锁定、按月轮换与持装镜像。
// v8 用同一继承位记录武馆与融合招式，并保存行程及精英战果。
// v9 记录挑战层、当月限制、双首领行动和结局。保留 v8 的存储区。
export const version=9
// 仅用来发现缺步、错序和损坏。回放直接应用已记录结果，不重抽随机数或重跑对手。
const digest = data => {
  const str=JSON.stringify(data)
  let hash=2166136261
  for(let i=0;i<str.length;i++)hash=Math.imul(hash^str.charCodeAt(i),16777619)
  return hash>>>0
}
function patch(before,after) {
  const changed={}
  for(const [key,value] of Object.entries(after)){
    if(value!==before[key]&&JSON.stringify(value)!==JSON.stringify(before[key]))changed[key]=value
  }
  const cleared=Object.keys(before).filter(k=>!(k in after))
  return [changed,cleared]
}
function apply(before,[changed,cleared]){
  const state={...before,...changed}
  for(const key of cleared)delete state[key]
  return state
}
export function record(prev,s,action,input=action==='start'?s.opening??0:0) {
  const {fight:old,...last}=prev||{}
  const {fight,...now}=s
  const row={id:s.id,n:s.seq,v:s.v,action,input,delta:patch(last,now)}
  if(fight){
    const {units:previous=[],...rest}=old||{}
    const {units,...current}=fight
    row.combat=patch(rest,current)
    row.roster=units.map((u,i)=>patch(previous[i]||{},u))
  }
  row.check=digest(row)
  return row
}
export function history(rows,seq) {
  if(!Array.isArray(rows)||!rows.length||seq+1!==rows.length||rows.includes(null)||rows.includes(undefined))throw Error('录像缺步')
  let s={}
  return rows.map(({check,...row},n)=>{
    if(row.n!==n||row.id!==rows[0].id||row.v!==version||check!==digest(row))throw Error('录像损坏或版本不支持')
    const {fight,...prev}=s
    s=apply(prev,row.delta)
    if(row.combat){
      s.fight=apply(fight||{},row.combat)
      s.fight.units=row.roster.map((change,i)=>apply(fight?.units[i]||{},change))
    }
    if(s.seq!==n||s.v!==row.v||s.id!==row.id)throw Error('录像顺序异常')
    return s
  })
}

function openDatabase(name){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('practice-v'+version+name,1)
    req.onupgradeneeded=()=>{
      const db=req.result
      db.createObjectStore('runs',{keyPath:'id'})
      db.createObjectStore('steps',{keyPath:['id','n']})
    }
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
}
function summary(state){
  const {id,seq,leader,mode,difficulty,challenge,month,score,phase,reason,awards,victory,initial,wins,losses}=state
  return {id,seq,leader,mode,difficulty,challenge,month,score,phase,reason,awards,victory,initial,wins,losses,
    ...(state.daily?{daily:true}:{})}
}
// 与录像共用一份落盘结果。同日多次通关只收一张票，旧版自由选人的每日局不混榜。
const dailyFinish=r=>r.mode==='daily'&&r.daily&&r.phase==='end'&&r.reason!=='主动退赛'
export function dailyRank(rows,seed,limit=5){
  return rows.filter(r=>dailyFinish(r)&&r.initial===seed)
    .sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id))
    .slice(0,limit)
}
export function dailyTickets(rows){
  return [...new Set(rows.filter(r=>dailyFinish(r)&&r.victory).map(r=>r.initial))].sort((a,b)=>b-a)
}
function databaseArchive(db){
  const result=req=>new Promise((ok,no)=>{
    req.onsuccess=()=>ok(req.result)
    req.onerror=()=>no(req.error)
  })
  const between=id=>IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER])
  return {
    async summaries(){
      return result(db.transaction('runs').objectStore('runs').getAll())
    },
    async read(id){
      const tx=db.transaction(['runs','steps'])
      const [info,log]=await Promise.all([result(tx.objectStore('runs').get(id)),result(tx.objectStore('steps').getAll(between(id)))])
      if(!info)throw Error('找不到这局录像')
      return {frames:history(log,info.seq),log}
    },
    async save(prev,state,action,input){
      const row=record(prev,state,action,input)
      return new Promise((ok,no)=>{
        const tx=db.transaction(['runs','steps'],'readwrite')
        // 主键冲突时整个事务回滚，避免两个页面抢写同一局。
        tx.objectStore('steps').add(row)
        tx.objectStore('runs').put(summary(state))
        tx.oncomplete=()=>ok()
        tx.onabort=()=>no(Error(tx.error?.name==='ConstraintError'?'此局已在其他页面更新，请回录像厅重新进入':'保存失败，请检查本机剩余空间'))
      })
    }
  }
}

const chunkSize=32
async function compress(rows){
  const data=JSON.stringify(rows)
  if(typeof CompressionStream==='undefined'||typeof DecompressionStream==='undefined')return data
  const stream=new Blob([data]).stream().pipeThrough(new CompressionStream('deflate'))
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
  let raw=''
  for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return '~'+btoa(raw)
}
async function decompress(data){
  if(!data)throw Error('录像缺步')
  if(!data.startsWith('~'))return JSON.parse(data)
  const bytes=Uint8Array.from(atob(data.slice(1)),c=>c.charCodeAt(0))
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
  return new Response(stream).json()
}

// 部分浏览器允许本地存储，但无法打开 IndexedDB。保留同一份逐步日志，
// 每 32 步封存一块，只在新块成功落盘后才原子替换最后一段和进度。
function blockArchive(name,storage){
  const prefix='practice-v'+version+name+'/run/'
  const head=id=>prefix+id
  const block=(id,n)=>head(id)+'/'+n
  const raw=id=>storage.getItem(head(id))
  return {
    has:id=>raw(id)!=null,
    summaries(){
      const rows=[]
      for(let i=0;i<storage.length;i++){
        const k=storage.key(i)
        if(k?.startsWith(prefix)&&!k.slice(prefix.length).includes('/')){
          const {info}=JSON.parse(storage.getItem(k))
          rows.push(info)
        }
      }
      return rows
    },
    async read(id){
      const last=JSON.parse(raw(id))
      if(!last)throw Error('找不到这局录像')
      const log=[]
      for(let n=0;n<last.index;n++)log.push(...await decompress(storage.getItem(block(id,n))))
      log.push(...(Array.isArray(last.rows)?last.rows:await decompress(last.rows)))
      return {frames:history(log,last.info.seq),log}
    },
    async save(prev,s,action,input){
      const id=s.id, before=raw(id), old=JSON.parse(before)
      const conflict=()=>{throw Error('此局已在其他页面更新，请回录像厅重新进入')}
      if((old?.info.seq??-1)!==s.seq-1)conflict()
      const index=Math.floor(s.seq/chunkSize)
      const sealing=old&&index!==old.index
      const frozen=sealing?await compress(old.rows):null
      const tail=sealing||!old?[]:old.rows
      tail.push(record(prev,s,action,input))
      const rows=s.phase==='end'?await compress(tail):tail
      if(before!==raw(id))conflict()
      try{
        if(sealing)storage.setItem(block(id,index-1),frozen)
        storage.setItem(head(id),JSON.stringify({info:summary(s),index,rows}))
      }catch{throw Error('本机存储空间不足，已保留上一步进度')}
    }
  }
}
export function createArchive(name,storage,open=openDatabase){
  const ready=open(name).then(db=>db?databaseArchive(db):null,()=>null)
  let local
  try{
    const area=storage??globalThis.localStorage
    if(area&&area.length>=0)local=blockArchive(name,area)
  }catch{}
  // 新局无需等待浏览器修复数据库。已经保存过的局固定沿用第一次写入的后端。
  let db
  const boot=local?Promise.race([ready,new Promise(resolve=>setTimeout(resolve,250))]):ready
  ready.then(value=>{db=value})
  async function backend(id,newRun=false){
    if(local?.has(id))return local
    const primary=db||await (newRun?boot:ready)
    if(primary)return primary
    if(local)return local
    throw Error('当前浏览器不允许保存对局，请开启网站存储')
  }
  return {
    async summaries(wait=true){
      const primary=db||await (wait?ready:boot)
      const list=primary?await primary.summaries():[]
      return local?list.concat(local.summaries()):list
    },
    async read(id){return (await backend(id)).read(id)},
    async save(prev,s,action,input){
      if(s.v!==version||prev&&prev.v!==version)throw Error('录像版本不支持')
      if(prev?prev.id!==s.id||prev.seq+1!==s.seq:s.seq!==0)throw Error('录像顺序异常')
      return (await backend(s.id,!prev)).save(prev,s,action,input)
    }
  }
}
