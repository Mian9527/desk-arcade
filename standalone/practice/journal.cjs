'use strict'
const fs=require('node:fs')
const {resolve,join}=require('node:path')
const {createHash}=require('node:crypto')

// 独立于单人档的联机规则和日志版本。每条记录包含完整裁决结果，不重算战斗和随机数。
const version=1
const actions=new Set(['start','captain','ready','cue','reroll','buy','sell','move','equip',
  'remove','craft','deploy','swapGear','timeout','tick','disconnect','resume','forfeit','skip','leave'])
const privateField=/^(?:.*(?:ticket|password|token)|secret|invite(?:Code)?|chats?|messages|ws|socket|credentials?|cookie|authorization)$/i
function encode(row){
  return JSON.stringify(row,(key,value)=>privateField.test(key)?undefined:value)
}
function inputOf({type,input,id,seat,reason}){
  if(!actions.has(type))throw Error('无效录像动作')
  const action={type}
  if(type==='captain'&&Number.isInteger(id))action.id=id
  if(type==='forfeit'&&Number.isInteger(seat))action.seat=seat
  if(type==='forfeit'&&['重连超时','已离开房间','已被房主移出'].includes(reason))action.reason=reason
  if(Number.isInteger(input)||Array.isArray(input)&&input.every(Number.isInteger))action.input=input
  return action
}
function digest(text){
  return createHash('sha256').update(text).digest('hex')
}

function validate(log,row){
  if(row.version!==version||row.game!=='practice')throw Error('录像版本不支持')
  const n=log.offsets.length-1
  if(log.done||row.index!==n||row.match.seq!==n||row.match.id!==log.id||
     (row.action.type==='start')!==(n===0)||row.previous!==log.last)throw Error('录像顺序异常')
}

function advance(log,row,check,size){
  log.offsets.push(log.offsets.at(-1)+size)
  log.last=check
  log.done=row.match.phase==='done'
}

function stamp(path){
  const info=fs.statSync(path,{bigint:true,throwIfNoEntry:false})
  return info&&[info.ino,info.size,info.mtimeNs,info.ctimeNs].join('-')
}

function createJournal({dir=resolve(__dirname,'../../.scratch/practice-journal')}={}){
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  function file(id){
    if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(id))throw Error('局号无效')
    return join(dir,'match-'+id+'.jsonl')
  }
  // 按局缓存行偏移，避免每次战斗推进都重新解析整场。文件有变动时重新核验整条记录链。
  const cache=new Map()
  function load(id){
    const path=file(id),current=stamp(path)
    let log=cache.get(id)
    cache.delete(id)
    if(!log||log.stamp!==current){
      log={id,path,stamp:current,offsets:[0],last:null,done:false}
      if(current){
        const data=fs.readFileSync(path)
        try{
          let start=0
          while(start<data.length){
            const end=data.indexOf(10,start)
            if(end<0)throw Error('录像损坏')
            const {check,...row}=JSON.parse(data.toString('utf8',start,end))
            validate(log,row)
            if(check!==digest(JSON.stringify(row)))throw Error('录像损坏')
            advance(log,row,check,end+1-start)
            start=end+1
          }
          if(!start)throw Error('录像损坏')
        }catch(error){
          throw Error((error instanceof SyntaxError?'录像损坏':error.message)+'，最后可恢复步骤 '+(log.offsets.length-2))
        }
      }
    }
    if(cache.size>=64)cache.delete(cache.keys().next().value)
    cache.set(id,log)
    return log
  }
  function count(id){return load(id).offsets.length-1}
  function append(match,{seat,action,time}){
    const log=load(match.id),index=log.offsets.length-1
    const row={game:'practice',version,index,previous:log.last,seat,action:inputOf(action),time,match}
    validate(log,row)
    const text=encode(row),check=digest(text)
    const line=Buffer.from(text.slice(0,-1)+',"check":"'+check+'"}\n')
    fs.appendFileSync(log.path,line,{mode:0o600,flag:index?'a':'wx'})
    log.stamp=stamp(log.path)
    advance(log,row,check,line.length)
    return index
  }
  // 仅供服务端，向浏览器返回前必须核对原座位并经 viewMatch 裁剪。
  function rowAt(id,index){
    const log=load(id),last=log.offsets.length-2
    if(last<0)throw Error('缺少录像')
    if(!log.done)throw Error('对局未结束，最后可恢复步骤 '+last)
    if(!Number.isInteger(index)||index<0||index>last)throw Error('回放步数无效')
    const start=log.offsets[index],line=Buffer.alloc(log.offsets[index+1]-start)
    const fd=fs.openSync(log.path,'r')
    try{
      if(fs.readSync(fd,line,0,line.length,start)!==line.length)throw Error('录像损坏')
      const {check,...row}=JSON.parse(line.toString('utf8'))
      if(row.index!==index||check!==digest(JSON.stringify(row)))throw Error('录像损坏')
      return row
    }finally{fs.closeSync(fd)}
  }
  function read(id,index){return rowAt(id,index).match}
  function event(id,index){
    const {seat,time,action}=rowAt(id,index)
    return {seat,time,action}
  }
  return {append,count,read,event}
}
module.exports={createJournal}
