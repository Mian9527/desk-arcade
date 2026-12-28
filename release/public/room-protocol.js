'use strict';
// The same vocabulary is used by browser controls and the server's action guard.
(()=>{
  const actions={
    gdy:['play','pass','speed'],bigtwo:['play'],
    mahjong:['exchange','lack','discard','hu','kong','peng','pass','speed'],
    banner:['cmd','back'],puffer:['pick','bid','challenge','open','counter','insist','withdraw','next'],
    tanks:['pause','seat'],arena:['action','pull'],auction:['action']
  };
  function command(id,m){
    const {op,rev,name,face,code,wire,...fields}=m;
    if(op==='create'||op==='solo')return {op,name,face,wire,opts:m.opts??fields};
    if(op==='join')return {op,name,face,autoFace:m.autoFace,wire,code:code??m.id};
    if(op==='settings'||op==='options'||op==='map'||op==='size'||op==='chief')
      return {op:'settings',rev,opts:op==='chief'?{chief:m.index}:m.opts??fields};
    if(op==='hello'&&id==='arena'&&m.link)return {op:'resume',ticket:m.link,key:m.key};
    if(op==='hello'&&m.key&&(id==='auction'||id==='tanks'))return {op:'resume',ticket:m.key};
    if(op==='bind'&&id==='island'&&m.key){
      const {key,...profile}=m;
      return {...profile,op:'resume',ticket:key};
    }
    if(op==='bind'&&id==='parcel')return {op:'resume',code,ticket:m.ticket};
    if(actions[id]?.includes(op))return {op:'act',rev,action:op,data:fields};
    return m;
  }
  // Preserve the local renderer models, including empty seats and computer players.
  function view(id,m){
    const realtime=['cart','echo','parcel','office'].includes(id);
    if(m.type==='gone'){
      if(id==='island')return {...m,type:'left'};
      if(['tanks','arena','auction'].includes(id))return {...m,type:'home'};
      if(id==='puffer')return {...m,type:'expired'};
      if(realtime)return {...m,type:'removed',message:m.reason};
    }
    if(m.type==='live'&&(realtime||id==='tanks'))return {...m,type:'frame'};
    if(m.type!=='room')return m;
    if(id==='island')return {...m,id:m.code,host:m.owner};
    if(m.members)return {...m,you:m.me??m.you};
    if(realtime||id==='puffer'){
      const users=m.users;
      const type=id==='puffer'?'table':m.phase==='lobby'?'lobby':id==='echo'?'ticket':'seat';
      if(realtime&&m.phase!=='lobby'&&!m.ticket)return {type:'presence'};
      return {...m,...m.opts,type,names:users.map(p=>p.name),faces:users.map(p=>p.face),
        seats:users.map(p=>p.seat),online:users.map(p=>p.online)};
    }
    return m;
  }
  const api={command,actions,view};
  if(typeof module==='object'&&module.exports){module.exports=api;return}
  const id=location.pathname.split('/')[1];
  window.ArcadeRoom={
    read:event=>view(id,JSON.parse(event.data)),
    open:()=>new WebSocket(location.origin.replace(/^http/,'ws')+'/'+id+'/play','arcade.v3'),
    send:(ws,m)=>ws.send(JSON.stringify(command(id,m)))
  };
})();
