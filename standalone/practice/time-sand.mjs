const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>{const u=clamp(x);return u*u*(3-2*u)}
const tau=2*Math.PI
export const sandBeat=.56
export function sandTime(a,time){
  return time<a.impact?sandBeat*clamp((time-a.start)/(a.impact-a.start)):
    sandBeat+(1-sandBeat)*clamp((time-a.impact)/(a.finish-a.impact))
}
export const sandLift=t=>smooth(t/.29)*(1-smooth((t-.56)/.34))
export const sandReveal=t=>smooth((t-sandBeat)/.29)
export function sandTargets(events,source){
  const targets=new Map()
  for(const e of events){
    if(e.source!==source||!['revive','heal','shield'].includes(e.type)||!e.n)continue
    if(!targets.has(e.target))targets.set(e.target,{uid:e.target,pos:e.to})
    targets.get(e.target)[e.type]=e.n
  }
  return [...targets.values()]
}

// 以立牌高度为单位，所有粒子按时间采样，重播和倒放共用相同轨迹。
export function sandScene(c,t,z,hand,targets){
  if(!hand||!z||t<=0||t>=1)return
  const gold='#ffd45b',light='#fff7bf',mint='#68ffc2'
  function oval(x,y,w,h,color,line=0){
    c.beginPath();c.ellipse(x,y,w,h,0,0,tau)
    if(line){c.strokeStyle=color;c.lineWidth=line;c.stroke()}
    else{c.fillStyle=color;c.fill()}
  }
  function path(color,w,...p){
    c.beginPath();c.moveTo(p[0],p[1])
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
    c.strokeStyle=color;c.lineWidth=w;c.stroke()
  }
  c.save()
  c.lineCap=c.lineJoin='round'
  c.transform(z,0,0,z,hand.x,hand.y)
  const lift=sandLift(t)
  c.save()
  c.globalAlpha*=lift
  oval(0,0,.132,.15,'#ffd64c40')
  oval(0,0,.101,.128,gold,.012)
  for(let i=0;i<16;i++){
    const u=(t*3+i/16)%1
    oval(.045*Math.sin(i*7)*Math.abs(2*u-1),.085-.17*u,.01,.01,light)
  }
  c.restore()
  for(const v of targets){
    if(!v.foot)continue
    const x=(v.foot.x-hand.x)/z,y=(v.foot.y-hand.y)/z,h=(v.height||z)/z
    for(let i=0;i<32;i++){
      const p=(t-.15-i*.004)/.29
      if(p<0||p>1)continue
      const r=.012+.007*Math.sin(i*7)
      oval(x*p+.04*Math.sin(i*4),(.99*y-.48*h)*p-.35*Math.sin(p*Math.PI)+.035*Math.cos(i*7),r,r,i%3?gold:light)
    }
    if(t<.29)continue
    c.save()
    c.translate(x,y);c.scale(h,h)
    const open=smooth((t-.29)/.18),fade=1-smooth((t-.83)/.17),rise=sandReveal(t)
    c.globalAlpha*=open*fade
    if(v.revive){
      const r=.48*open
      oval(0,0,r,r*.34,'#f6b62a40')
      oval(0,0,r,r*.34,gold,.018)
      oval(0,0,r*.77,r*.26,light,.009)
      for(let i=0;i<24;i++){
        const a=i*tau/24-t*3,dx=r*Math.cos(a),dy=.34*r*Math.sin(a)
        path(i%3?gold:light,.012,dx*.84,dy*.84,dx,dy)
      }
      c.save()
      c.globalAlpha*=1-smooth((t-.54)/.19)
      c.translate(0,-.56);c.scale(open,open)
      for(const s of [-1,1]){
        path(gold,.044,-.34,.49*s,.34,.49*s)
        path(light,.013,-.31,.46*s,.31,.46*s)
        path(gold,.018,.27,.45*s,.24,.23*s,.04,0)
        path(gold,.018,-.27,.45*s,-.24,.23*s,-.04,0)
      }
      for(let i=0;i<60;i++){
        const u=(i/60+t*2.2)%1
        oval((.014+.215*Math.abs(2*u-1))*Math.sin(i*7),.43-.86*u,.017,.017,i%3?gold:light)
      }
      c.restore()
      if(t>=sandBeat){
        c.globalAlpha*=1-smooth((t-.82)/.16)
        for(let i=0;i<46;i++){
          const a=i*2.4+t*9,dy=(i*.137+t*3)%1
          oval(.36*Math.cos(a),-rise+.12*(dy-.5),.012,.024*dy,i%3?gold:light)
        }
      }
    }else{
      for(let i=0;i<36;i++){
        const u=(i/36+2*t)%1,a=u*2*tau+t*9
        oval(.38*Math.cos(a),-.09-u*.82+.07*Math.sin(a),.016,.016,t<sandBeat?gold:mint)
      }
      if(t>=sandBeat&&v.heal){
        oval(0,-.46,.38,.45,'#48ffa736')
        for(const s of [-1,1]){
          const x=s*.31,y=-.36-.42*rise+.09*s
          path(mint,.036,x-.054,y,x+.054,y)
          path(mint,.036,x,y-.054,x,y+.054)
        }
      }
      if(v.shield&&t>=sandBeat){
        c.globalAlpha*=smooth((t-sandBeat)/.17)
        oval(0,-.47,.47,.56,'#77eaff26')
        oval(0,-.47,.47,.56,'#9dfaff',.019)
        oval(0,-.47,.445,.532,light,.008)
      }
    }
    c.restore()
  }
  c.restore()
}
