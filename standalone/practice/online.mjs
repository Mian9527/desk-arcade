import {icon,face,esc} from './ui.mjs'
import {heroes} from './roster.mjs'

const available=()=>globalThis.document?.documentElement?.hasAttribute?.('data-online')
const invited=href=>new URL(href).searchParams.get('room')
export function invitation(href,room){
  return new URL('?room='+room,href).href
}

function storageKey(href){
  return 'practice.room.'+(new URL(href).searchParams.get('sandbox')||'')
}
function saved(env,href){
  try{
    const data=JSON.parse(env.sessionStorage.getItem(storageKey(href)))
    if(/^\d{4}$/.test(data?.room) && typeof data.ticket==='string')return data
  }catch{}
}
export function onlineIntent(enabled=available(),href=globalThis.location?.href,env=globalThis){
  return enabled && (/^\d{4}$/.test(invited(href)) || saved(env,href)) ? 'join' : ''
}

// 只向界面转发公开事件。关闭旧连接时不能删除已轮换的凭据。
export function roomClient(notify,env=globalThis){
  const href=env.location.href,key=storageKey(href)
  let session=saved(env,href),socket,timer,deadline=0
  function send(message){
    if(socket?.readyState!==1 || !session || (timer && message.type!=='leave'))return false
    socket.send(JSON.stringify({...message,room:session.room}))
    return true
  }
  function stop(){
    clearTimeout(timer)
    const old=socket
    socket=null
    old?.close()
  }
  function leave(reason){
    if(!reason)send({type:'leave'})
    stop()
    if(session && saved(env,href)?.ticket===session.ticket){
      try{env.sessionStorage.removeItem(key)}catch{}
    }
    session=null
    deadline=0
    if(reason)notify({type:'left',reason})
  }
  function reconnect(){
    stop()
    if(!session)return leave('无法连接房间，请稍后再试')
    if(!deadline)deadline=Date.now()+30000
    if(Date.now()>=deadline)return leave('回座超时，请重新加入')
    notify({type:'reconnecting'})
    timer=setTimeout(()=>connect(),1000)
  }
  function connect(request){
    stop()
    if(!request && !session)return
    const url=new URL('/practice/play',href)
    url.protocol=url.protocol==='https:'?'wss:':'ws:'
    try{socket=new env.WebSocket(url.href,'arcade.v3')}catch{return reconnect()}
    const current=socket
    timer=setTimeout(reconnect,Math.min(8000,deadline?Math.max(0,deadline-Date.now()):8000))
    current.onopen=()=>{
      if(socket===current)current.send(JSON.stringify(request||{type:'resume',...session}))
    }
    current.onclose=()=>{if(socket===current)reconnect()}
    current.onmessage=({data})=>{
      if(socket!==current)return
      const event=JSON.parse(data)
      if(event.type==='left')return leave(event.reason||'已离开房间')
      if(event.type==='error' && timer)return leave(event.message)
      if(event.type==='session'){
        session={room:event.room,ticket:event.ticket}
        try{env.sessionStorage.setItem(key,JSON.stringify(session))}
        catch{notify({type:'error',message:'浏览器无法保存座位，刷新将无法回座'})}
        return
      }
      if(event.type==='state'){
        clearTimeout(timer)
        timer=null
        deadline=0
      }
      notify(event)
    }
  }
  return {connect,send,leave,stop,resume:!!session}
}

const button=(key,label,cls='minor',attrs='')=>`<button type="button" data-net="${key}" class="${cls}" ${attrs}>${label}</button>`
const soundIcon=mute=>icon(mute?'mute':'sound')
const modeName=mode=>mode==='coop'?'双人合作':'全民制作人'
const roomInfo=s=>`<span>房号 <b data-room>${esc(s.room)}</b></span>`
export function roomControls(s,index=null){
  if(index!=null){
    const last=s.steps-1
    return [button('live','返回结算'),button('first','开局','minor',index?'':'disabled'),
      button('previous','上一步','minor',index?'':'disabled'),
      `<input type="range" aria-label="录像进度" min="0" max="${last}" value="${index}"><b>${index+1} / ${s.steps}</b>`,
      button('next','下一步','lime',index===last?'disabled':''),button('end','终局','minor',index===last?'disabled':'')].join('')
  }
  const done=s.phase==='done',waiting=s.phase==='waiting'
  return button('leave',icon('back')+'离房')+roomInfo(s)+
    (waiting?button('invite','复制邀请','lime'):button('members','成员'))+
    (done && s.steps?button('replay','整局复盘'):'')+
    (done?s.host===s.seat?button('reset','再来一局','lime'):'<small>等待房主再开</small>':'')+
    (s.paused?'<strong>等待重连</strong>':'')+button('chat','聊天')
}
export function actionEnvelope(s,action){
  if(!s || s.paused || !['prepare','fight'].includes(s.phase))return null
  const {version,id,round,phase}=s
  return {type:'action',version,id,round,phase,action}
}

export function kickEnvelope(before,current,seat){
  const p=before.players.find(x=>x.seat===seat)
  if(!p||before.host!==current.host||current.host!==current.seat||before.id!==current.id||
      before.round!==current.round||before.phase!==current.phase||
      !current.players.some(x=>x.seat===seat&&x.name===p.name))return null
  // 战斗每拍推进版本，已开局不能补位。等待室必须按打开确认框时的版本检查。
  const version=before.phase==='fight'?current.version:before.version
  return {type:'kick',version,seat,name:p.name}
}

function seats(s){
  return `<div class="netSeats">${Array.from({length:s.mode==='coop'?2:8},(_,i)=>{
    const seat=i+1,p=s.players.find(x=>x.seat===seat)
    if(!p)return `<article class="netEmpty"><span>${seat}</span>空位</article>`
    const mine=s.seat===seat
    return `<article class="${mine?'netMe':''}">${face(p.avatar||0)}
      <div><strong>${esc(p.name)}</strong><small>${s.host===seat?'房主 · ':''}${mine?'本人 · ':''}${p.online?'就位':'重连中'}</small></div>
      ${!mine && s.host===s.seat ?button('kick','移出','minor',`data-seat="${seat}" aria-label="移出 ${esc(p.name)}"`):''}</article>`
  }).join('')}</div>`
}
export function waitingRoom(s){
  const coop=s.mode==='coop',min=coop?2:4
  const pending=s.players.some(p=>!p.online)?'等待重连':s.players.length<min?'等待好友':s.host!==s.seat?'等待房主开局':''
  return `<section class="netLobbyPanel netWaiting"><h1>${modeName(s.mode)}<small>${s.players.length} / ${coop?2:8}</small></h1>
    ${seats(s)}
    <p>${coop?'两人组队，共同挑战首领。':'4 至 8 人对战，争夺第一。'}每轮备战 90 秒，断线保座 30 秒。</p>
    ${pending?`<strong role="status">${pending}</strong>`:button('start','开始比赛','primary')}</section>`
}

function identity(name,avatar){
  return `<div class="netAvatars" role="group" aria-label="选择头像">${heroes.slice(0,9).map((h,i)=>
    button('avatar',face(i),'minor',`data-avatar="${i}" aria-label="${esc(h.name)}" aria-pressed="${i===avatar}"`)).join('')}</div>
    <label>昵称<input name="nickname" autocomplete="nickname" required maxlength="12" value="${esc(name)}" placeholder="给自己起个名字"></label>`
}
function clearRoom(){
  const url=new URL(location.href)
  if(url.searchParams.has('room')){
    url.searchParams.delete('room')
    history.replaceState(history.state,'',url)
  }
}
export async function openOnline({mode,close,help,sound,muted}){
  if(!available())return close()
  const {mountArena}=await import('./arena.mjs')
  const root=document.createElement('section')
  root.className='netLobby'
  root.innerHTML=`<nav class="netLobbyBar"><div></div>
    ${button('help',icon('help'),'iconbtn','aria-label="玩法"')}
    ${button('sound',soundIcon(muted()),'iconbtn','aria-label="音乐和音效"')}</nav>
    <div class="netStage"></div><output class="netNote"></output>
    <aside class="netChat" popover><header>房间聊天${button('hideChat','关闭')}</header>
      <div role="log"></div><form><input name="text" aria-label="聊天内容" maxlength="120" required autocomplete="off">
      <button class="lime" data-net="send">发送</button></form></aside>
    <dialog class="netDialog" aria-labelledby="netTitle"></dialog>`
  document.body.append(root)
  const $=sel=>root.querySelector(sel)
  const bar=$('.netLobbyBar>div'),stage=$('.netStage'),dialog=$('dialog'),note=$('output'),chat=$('.netChat'),log=$('[role=log]')
  const client=roomClient(receive)
  let s,arena,frame,index=null,target=null,avatar=0,name='',confirmAction,toast,unread=0,connecting=false
  let selected=mode==='producer'?'producer':'coop'
  const focusAct=key=>root.querySelector(`[data-net="${key}"]`)?.focus()
  function message(text){
    if(dialog.open){
      $('dialog output').textContent=text
      return
    }
    clearTimeout(toast)
    note.textContent=text
    toast=setTimeout(()=>note.textContent='',3600)
  }
  function modal(title,body,action){
    confirmAction=action
    dialog.innerHTML=`<h2 id="netTitle">${title}</h2>${body}<output role="alert"></output>`
    if(!dialog.open)dialog.showModal()
  }
  function confirm(title,detail,action){
    modal(title,`<p>${esc(detail)}</p><footer>${button('cancel','取消','minor','autofocus')}${button('confirm','确认','primary')}</footer>`,action)
    dialog.querySelector('[data-net=cancel]').focus()
  }
  function showJoin(room=''){
    name=$('[name=nickname]').value
    stage.querySelector('form').hidden=true
    stage.querySelector('form').replaceChildren()
    modal('加入房间',`<form>${identity(name,avatar)}
      <label>房号<input name="room" autocomplete="off" inputmode="numeric" pattern="[0-9]{4}" required maxlength="4" value="${esc(room)}" placeholder="四位房号"></label>
      <footer>${button('cancel','取消')}<button data-net="join" class="primary">加入房间</button></footer></form>`)
    dialog.querySelector(name?'[name=room]':'[name=nickname]').focus()
  }
  function lobby(){
    bar.innerHTML=button('back',icon('back')+'返回上一级')+'<strong>好友联机</strong>'
    stage.innerHTML=`<form class="netLobbyPanel"><h1>好友联机</h1>
      <div class="netModes">${['coop','producer'].map(m=>button(m,modeName(m)+`<small>${m==='coop'?'2 人':'4–8 人'}</small>`,'minor',`aria-pressed="${selected===m}"`)).join('')}</div>
      ${identity(name,avatar)}
      <footer><button class="primary" data-net="create">创建房间</button>${button('showJoin','加入房间')}</footer></form>`
  }
  function dismiss(){
    const join=dialog.querySelector('[name=room]')
    if(join){
      name=dialog.querySelector('[name=nickname]').value
      clearRoom()
    }
    dialog.close()
    dialog.replaceChildren()
    if(join && !s){
      lobby()
      focusAct('showJoin')
    }
  }
  function clearMatch(){
    arena?.destroy()
    arena=null
    stage.classList.remove('netPlaying')
    frame=target=index=null
  }
  function clearSession(){
    s=null
    connecting=false
    clearMatch()
    stage.inert=false
    if(dialog.open)dismiss()
    chat.hidePopover()
    log.replaceChildren()
    chat.querySelector('form').reset()
    unread=0
    clearRoom()
  }
  function closeOnline(){
    client.leave()
    clearSession()
    clearTimeout(toast)
    window.removeEventListener('pagehide',hide)
    window.removeEventListener('pageshow',restore)
    document.removeEventListener('keydown',escape)
    root.remove()
    close()
  }
  function hide(){client.stop()}
  function restore(e){
    if(!e.persisted)return
    if(s){
      connecting=true
      stage.inert=true
      client.connect()
    }else if(connecting){
      clearSession()
      lobby()
    }
  }
  window.addEventListener('pagehide',hide)
  window.addEventListener('pageshow',restore)
  function updateBar(){
    const html=roomControls(s,index)
    if(bar.dataset.mark!==html || !bar.querySelector('[data-net=leave],[data-net=live]')){
      const key=bar.contains(document.activeElement)?document.activeElement.dataset.net:null
      bar.innerHTML=html
      bar.dataset.mark=html
      if(key)focusAct(key)
    }
    const b=$('[data-net=chat]')
    if(b)b.textContent=unread?'聊天 '+unread:'聊天'
  }
  function draw(){
    updateBar()
    if(!s.match){
      clearMatch()
      stage.innerHTML=waitingRoom(s)
      return
    }
    if(!arena){
      stage.replaceChildren()
      stage.classList.add('netPlaying')
      arena=mountArena(stage,action=>{
        const request=actionEnvelope(s,action)
        if(request&&!connecting&&index==null&&!dialog.open)client.send(request)
      },muted)
    }
    arena.update(frame?{...s,match:frame,phase:frame.phase,round:frame.round,replay:true,remainingMs:0,paused:false}:s)
  }
  function receive(event){
    if(event.type==='left'){
      if(!s && dialog.querySelector('[name=room]')){
        connecting=stage.inert=false
        dialog.querySelector('[data-net=join]').disabled=false
        return message(event.reason)
      }
      clearSession()
      lobby()
      message(event.reason)
    }else if(event.type==='reconnecting'){
      connecting=true
      stage.inert=true
      if(dialog.open)dismiss()
      bar.innerHTML=button('back','停止重连')+'<strong>断线重连中 · 保座 30 秒</strong>'
      chat.hidePopover()
    }else if(event.type==='error'){
      target=null
      message(event.message)
    }else if(event.type==='state'){
      const old=s
      s=event
      connecting=false
      stage.inert=false
      if(old?.id!==s.id)clearMatch()
      if(dialog.open && (!old || old.id!==s.id))dismiss()
      if(dialog.open && dialog.querySelector('.netSeats'))dialog.querySelector('.netSeats').outerHTML=seats(s)
      clearRoom()
      if(old && old.host!==s.host && s.seat===s.host)message('你已接任房主')
      draw()
    }else if(event.type==='chat' && s){
      const row=document.createElement('p'),author=document.createElement('strong')
      author.textContent=event.name+'　'
      row.append(author,event.text)
      log.append(row)
      if(log.children.length>80)log.firstChild.remove()
      log.scrollTop=log.scrollHeight
      if(!chat.matches(':popover-open')){unread++;updateBar()}
    }else if(event.type==='replay' && s?.phase==='done' && event.id===s.id && event.index===target){
      index=target
      frame=event.match
      target=null
      draw()
    }
  }

  function seek(i){
    if(s?.phase!=='done'||i<0||i>=s.steps||!Number.isInteger(i))return
    if(client.send({type:'replay',id:s.id,index:i}))target=i
  }
  bar.addEventListener('change',e=>seek(e.target.valueAsNumber))
  root.addEventListener('submit',e=>{
    e.preventDefault()
    if(connecting)return
    const fields=e.target.elements
    if(fields.text){
      const text=fields.text.value.trim()
      if(text && client.send({type:'chat',text}))fields.text.value=''
      fields.text.focus()
      return
    }
    name=fields.nickname.value.trim()
    if(!name){
      fields.nickname.focus()
      return message('请填写昵称')
    }
    connecting=true
    stage.inert=true
    if(fields.room)dialog.querySelector('[data-net=join]').disabled=true
    client.connect(fields.room?{type:'join',name,avatar,room:fields.room.value}:{type:'create',mode:selected,name,avatar})
  })
  function cancel(){
    if(connecting){client.leave();connecting=false;stage.inert=false}
    dismiss()
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();cancel()})
  function leave(){
    confirm('离开房间？',s.match && s.phase!=='done'?'现在离开将立即弃权。':'离开后不再保留座位。',()=>{
      client.leave()
      clearSession()
      lobby()
    })
  }
  function escape(e){
    if(e.key!=='Escape'||e.defaultPrevented||document.querySelector('dialog[open]')||chat.matches(':popover-open'))return
    if(index!=null){index=frame=target=null;draw()}
    else if(s&&!connecting){
      if(!s.match||s.phase==='done')leave()
    }
    else closeOnline()
  }
  document.addEventListener('keydown',escape)
  root.addEventListener('click',async e=>{
    const b=e.target.closest('[data-net]')
    if(!b || b.disabled)return
    const key=b.dataset.net
    switch(key){
      case 'back':return closeOnline()
      case 'help':return help(b)
      case 'sound':b.innerHTML=soundIcon(sound());return
      case 'avatar':
        avatar=Number(b.dataset.avatar)
        for(const item of b.parentNode.children)item.setAttribute('aria-pressed',item===b)
        return
      case 'coop':case 'producer':
        selected=key
        for(const item of b.parentNode.children)item.setAttribute('aria-pressed',item===b)
        return
      case 'showJoin':return showJoin()
      case 'cancel':return cancel()
      case 'confirm':{
        const action=confirmAction
        dismiss()
        return action()
      }
      case 'leave':return leave()
      case 'invite':{
        const link=invitation(location.href,s.room)
        try{
          await navigator.clipboard.writeText(link)
          message('已复制邀请链接')
        }catch{
          if(!root.isConnected||!s||dialog.open)return
          modal('复制邀请',`<input aria-label="邀请链接" value="${esc(link)}" readonly>
            <footer>按 Ctrl + C 复制${button('cancel','关闭')}</footer>`)
          dialog.querySelector('input').select()
        }
        return
      }
      case 'members':
        return modal('房间成员',seats(s)+`<footer>${button('cancel','关闭')}</footer>`)
      case 'kick':{
        const before=s
        const p=s.players.find(x=>x.seat===Number(b.dataset.seat))
        if(!p||s.host!==s.seat)return
        const detail=s.match&&s.phase!=='done'?'该玩家将立即弃权。':'对方的座位将被释放。'
        return confirm('移出玩家？',p.name+'　'+detail,()=>{
          const request=kickEnvelope(before,s,p.seat)
          if(request)client.send(request)
          else message('房间已更新，请重新确认成员')
        })
      }
      case 'chat':
        chat.showPopover()
        unread=0
        updateBar()
        log.scrollTop=log.scrollHeight
        chat.querySelector('input').focus()
        return
      case 'hideChat':chat.hidePopover();return focusAct('chat')
      case 'start':case 'reset':return client.send({type:key,version:s.version})
      case 'replay':case 'first':return seek(0)
      case 'end':return seek(s.steps-1)
      case 'next':return seek((target??index)+1)
      case 'previous':return seek((target??index)-1)
      case 'live':index=frame=target=null;draw();return focusAct('replay')
    }
  })
  lobby()
  const room=invited(location.href)
  if(client.resume){
    connecting=true
    stage.inert=true
    bar.innerHTML=button('back','取消回座')+'<strong>正在恢复座位</strong>'
    client.connect()
  }else if(/^\d{4}$/.test(room))showJoin(room)
  else $('[name=nickname]').focus()
}
