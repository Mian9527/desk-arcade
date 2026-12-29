function duration(frame){
  if(frame.actions.some(a=>a.type==='duet'||a.type==='cue'))return 2.12
  if(frame.actions.some(a=>a.type==='cast'))return 1.62
  return 1.18
}

// 演示时间只负责推进录像。走位、伤害和胜负已由对战规则在每一拍中结算。
export function createTimeline(match){
  let total=0,time=0,paused=false,speed=1
  const track=match.frames.map((frame,index)=>{
    const start=total
    total+=duration(frame)
    return {frame,index,duration:total-start,start,end:total}
  })
  const current=()=>track.find(c=>c.end>=time)
  return {
    read(){
      const {frame,index,start,duration}=current()
      return {match,frame,index,time,duration,total,t:(time-start)/duration,ended:time>=total,playing:!paused,paused,speed}
    },
    toggle(){
      if(time===total)time=0
      paused=!paused
    },
    rate(value){
      if(Number.isFinite(value)&&value>=.5&&value<=2)speed=value
    },
    restart(){time=0;paused=false},
    step(){
      paused=true
      time=track.find(c=>c.end>time)?.end??total
    },
    advance(dt){
      if(paused||dt<=0)return 0
      const old=time
      time=Math.min(total,time+dt*speed)
      if(time===total)paused=true
      return time-old
    }
  }
}
