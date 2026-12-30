'use strict'
const {randomBytes,randomInt,randomUUID}=require('node:crypto')
const {roomCode}=require('../../release/online-seats.cjs')

function check(condition,message='无效指令'){
  if(!condition)throw Error(message)
}
function clean(value,max){
  check(typeof value==='string'&&value.trim()&&[...value.trim()].length<=max&&
    !/[\x00-\x1f\x7f]/.test(value),'请检查输入内容')
  return value.trim()
}
function send(ws,data){
  if(ws&&(ws.readyState===undefined||ws.readyState===1))ws.send(JSON.stringify(data))
}

function createRooms({now=Date.now,rules,journal}={}){
  const rooms=new Map(), seats=new WeakMap()
  const active=r=>r.match&&r.match.phase!=='done'
  const offline=r=>r.people.some(p=>!p.ws)
  function abort(r){
    if(!rooms.delete(r.code))return
    for(const p of r.people){
      seats.delete(p.ws)
      send(p.ws,{type:'left',reason:'对局异常中断，请检查服务端记录后重新建房'})
    }
  }
  function record(r,match,seat,action){
    try{
      journal.append(match,{seat,action,time:now()})
    }catch{
      abort(r)
      throw Error('对局记录保存失败')
    }
    if(match.phase!==r.match?.phase||action.type==='tick'){
      // 掉线期间弃权可能直接换阶段，只保留新阶段的完整时长。
      r.deadline=(r.pausedAt??now())+(match.phase==='prepare'?90000:match.phase==='fight'?750:0)
    }
    r.match=match
    if(match.phase!=='fight')for(const p of r.people)p.skip=false
  }
  function step(r){
    const a={type:r.match.phase==='prepare'?'timeout':'tick'}
    record(r,rules.applyMatch(r.match,0,a),0,a)
  }
  function due(r){
    if(active(r)&&!offline(r)&&now()>=r.deadline){
      step(r)
      publish(r)
    }
  }
  function event(r,p,type){
    if(active(r))record(r,{...r.match,seq:r.match.seq+1},p.seat,{type})
  }
  function skipIfReady(r){
    if(r.match?.phase!=='fight'||offline(r))return
    if(r.match.players.every(x=>x.rank||r.people.some(p=>p.seat===x.seat&&p.skip))){
      while(r.match.phase==='fight')step(r)
    }
  }
  function action(r,p,m){
    check(active(r)&&!offline(r),'请等待开局或队友回座')
    const {id,phase,round}=r.match
    check(m.id===id&&m.phase===phase&&m.round===round,'局面已变化')
    check(m.seat===undefined||m.seat===p.seat,'座位不符')
    const a=m.action
    if(a?.type==='skip'){
      check(phase==='fight'&&!p.skip,'已经跳过或尚未开战')
      check(!r.match.players.find(x=>x.seat===p.seat)?.rank,'淘汰后只能观战')
      event(r,p,'skip')
      p.skip=true
      skipIfReady(r)
      return publish(r)
    }
    check(['captain','ready','cue','reroll','buy','sell','move','equip','remove','craft','deploy','swapGear'].includes(a?.type))
    const allowed=a.type==='captain'?['type','id']:['ready','cue','reroll'].includes(a.type)?['type']:['type','input']
    check(Object.keys(a).every(k=>allowed.includes(k)))
    record(r,rules.applyMatch(r.match,p.seat,a),p.seat,a)
    publish(r)
  }
  function publish(r){
    const match=r.match
    if(r.pausedAt!=null&&!offline(r)){
      r.deadline+=now()-r.pausedAt
      r.pausedAt=null
    }
    const players=r.people.map(({seat,name,avatar,ws,until,skip})=>({
      seat,name,avatar,skip:!!skip,online:!!ws,remainingMs:ws?0:Math.max(0,until-now())
    }))
    const state={type:'state',room:r.code,mode:r.mode,host:r.host,version:++r.version,players,
      id:match?.id??null,phase:match?.phase??'waiting',round:match?.round??0,steps:match?match.seq+1:0,
      paused:!!active(r)&&offline(r),remainingMs:active(r)?Math.max(0,r.deadline-(r.pausedAt??now())):0}
    for(const p of r.people)if(p.ws)send(p.ws,{...state,seat:p.seat,match:match?rules.viewMatch(match,p.seat):null})
  }
  function bind(r,p,ws){
    if(p.ws){
      seats.delete(p.ws)
      send(p.ws,{type:'left',reason:'已在其他连接恢复'})
      p.ws.close()
    }
    p.ws=ws
    p.ticket=randomBytes(24).toString('base64url')
    seats.set(ws,{r,p})
    send(ws,{type:'session',room:r.code,seat:p.seat,ticket:p.ticket})
    publish(r)
  }
  function enter(ws,m){
    const name=clean(m.name,12),avatar=m.avatar??0
    check(Number.isInteger(avatar)&&avatar>=0&&avatar<=8,'头像不存在')
    let r=rooms.get(m.room)
    if(m.type==='create'){
      check(['coop','producer'].includes(m.mode),'模式不存在')
      r={code:roomCode({rooms}),mode:m.mode,host:1,people:[],version:0}
      rooms.set(r.code,r)
    }
    check(r,'房间不存在')
    check(!r.match,'已经开局，请等待下一局')
    check(r.people.length<(r.mode==='coop'?2:8),'房间已满')
    check(!r.people.some(p=>p.name===name),'昵称已被使用')
    let seat=1
    while(r.people.some(p=>p.seat===seat))seat++
    const p={seat,name,avatar,chats:[]}
    r.people.push(p)
    bind(r,p,ws)
  }
  function leave(r,p,reason,actor=p.seat){
    if(active(r)){
      const a={type:'forfeit',seat:p.seat}
      record(r,rules.applyMatch(r.match,0,a),actor,{...a,reason})
    }
    seats.delete(p.ws)
    send(p.ws,{type:'left',reason})
    r.people.splice(r.people.indexOf(p),1)
    if(!r.people.length)return rooms.delete(r.code)
    if(r.host===p.seat)r.host=(r.people.find(x=>x.ws)||r.people[0]).seat
    skipIfReady(r)
    publish(r)
  }
  function message(ws,m){
    const member=seats.get(ws)
    if(!member){
      if(m.type==='resume'){
        const r=rooms.get(m.room), p=r?.people.find(x=>x.ticket===m.ticket)
        check(p&&(p.ws||now()<p.until),'回座资格已失效')
        event(r,p,'resume')
        return bind(r,p,ws)
      }
      check(['create','join'].includes(m.type),'请先入座')
      return enter(ws,m)
    }
    const {r,p}=member
    check(m.room===r.code,'房间不匹配')
    if(m.type==='leave')return leave(r,p,'已离开房间')
    if(m.type==='chat'){
      const text=clean(m.text,120)
      p.chats=p.chats.filter(t=>now()-t<5000)
      check(p.chats.length<5,'请稍后再发')
      p.chats.push(now())
      for(const x of r.people)send(x.ws,{type:'chat',name:p.name,seat:p.seat,text})
      return
    }
    if(m.type==='replay'){
      check(r.match?.phase==='done'&&m.id===r.match.id,'只能回看本房已结束的对局')
      check(Number.isInteger(m.index)&&m.index>=0&&m.index<=r.match.seq,'录像步数无效')
      const match=rules.viewMatch(journal.read(m.id,m.index),p.seat)
      return send(ws,{type:'replay',id:m.id,index:m.index,steps:r.match.seq+1,match})
    }
    due(r)
    check(m.version===r.version,'房间已更新，请重试')
    if(m.type==='action')return action(r,p,m)
    check(r.host===p.seat,'请由房主操作')
    if(m.type==='reset'){
      check(r.match?.phase==='done','本局尚未结束')
      r.match=null
      return publish(r)
    }
    if(m.type==='start'){
      check(!r.match&&r.people.length>=(r.mode==='coop'?2:4)&&!offline(r),'请等待全员到齐')
      const players=r.people.map(({seat,name})=>({seat,name})).sort((a,b)=>a.seat-b.seat)
      const match=rules.createMatch({id:randomUUID(),mode:r.mode,players,seed:randomInt(1,2**32)})
      record(r,match,p.seat,{type:'start'})
      return publish(r)
    }
    if(m.type==='kick'){
      const target=r.people.find(x=>x.seat===m.seat&&x.name===m.name)
      check(target&&target!==p,'请核对移出对象')
      return leave(r,target,'已被房主移出',p.seat)
    }
    check(false)
  }
  function connect(ws){
    ws.on('close',()=>{
      const member=seats.get(ws)
      if(!member)return
      const {r,p}=member
      seats.delete(ws)
      p.ws=null
      p.until=now()+30000
      if(active(r))r.pausedAt??=now()
      try{
        event(r,p,'disconnect')
        publish(r)
      }catch{abort(r)}
    })
    ws.on('message',(raw,binary)=>{
      try{
        check(!binary&&raw.length<=4096)
        message(ws,JSON.parse(raw))
      }catch(err){
        send(ws,{type:'error',message:err instanceof SyntaxError||err instanceof TypeError?'无效指令':err.message})
      }
    })
  }
  function tick(){
    for(const r of rooms.values()){
      try{
        for(const p of [...r.people])if(!p.ws&&now()>=p.until)leave(r,p,'重连超时',0)
        due(r)
      }catch{abort(r)}
    }
  }
  return {connect,tick,get size(){return rooms.size}}
}
module.exports={createRooms}
