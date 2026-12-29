export function createPlayback(score){
  const actions=score.beats.flatMap(b=>b.actions)
  const dunk=actions.find(a=>a.dunk&&a.side===0)
  const next=actions.find(a=>a.start>=dunk.finish&&a.rise!=null)
  const clip={start:Math.max(0,dunk.start-.32),end:Math.min(next?.start-.01||score.duration,dunk.finish+.36)}
  const full={start:0,end:score.duration}
  let time=0,speed=1,playing=false,bookmark=null
  const bounds=()=>bookmark?clip:full
  return {
    get time(){return time},
    get playing(){return playing},
    get speed(){return speed},
    get preview(){return !!bookmark},
    get start(){return bounds().start},
    get end(){return bounds().end},
    highlight(){
      if(bookmark){
        time=bookmark.time
        speed=bookmark.speed
        playing=bookmark.playing
        bookmark=null
      }else{
        bookmark={time,speed,playing}
        time=clip.start
        speed=.75
        playing=true
      }
    },
    toggle(){
      if(time===bounds().end)time=bounds().start
      playing=!playing
    },
    seek(value){
      if(!Number.isFinite(value))return
      playing=false
      time=Math.max(bounds().start,Math.min(bounds().end,value))
    },
    rate(value){
      if([.5,.75,1,1.5,2].includes(value))speed=value
    },
    advance(delta){
      if(!playing||!Number.isFinite(delta)||delta<=0)return
      time=Math.min(bounds().end,time+speed*delta)
      if(time===bounds().end)playing=false
    }
  }
}
