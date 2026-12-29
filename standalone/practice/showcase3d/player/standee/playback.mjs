export function clock(seconds){
  const length=seconds*1000
  let at=0,time=0,active=false,playing=false
  function start(now){
    if(playing)return false
    at=now
    time=0
    active=playing=true
    return true
  }
  function tick(now){
    if(playing)time=Math.min(1,Math.max(0,(now-at)/length))
    if(time===1)playing=false
    return time
  }
  function pause(now){
    tick(now)
    playing=false
  }
  function resume(now){
    if(time===1)return start(now)
    at=now-time*length
    playing=true
  }
  function seek(t){
    playing=false
    time=Math.max(0,Math.min(1,t))
  }
  function stop(){
    playing=active=false
    time=0
  }
  return {start,tick,pause,resume,seek,stop,
    get active(){return active},get playing(){return playing}}
}
