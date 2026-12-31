import {orbitBody} from './orbit-shot.mjs'
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}
const tau=2*Math.PI
const gold='#ffcd52',ice='#75eaff',white='#fff7ce'

// 保留原动作的起跳、离手、逐次命中和结束时间。二维用相同的分段进度。
export function descentTime(a,time){
  if(time<a.release)return .44*clamp((time-a.start)/(a.release-a.start))
  if(time<a.impact)return .44+.15*clamp((time-a.release)/(a.impact-a.release))
  return .59+.41*clamp((time-a.impact)/(a.finish-a.impact))
}
export function descentEvents(events,source,clock){
  const balls=[],stops=[]
  events.forEach((event,i)=>{
    if(event.source!==source)return
    if(event.type==='ball')balls.push({event,i,damage:event.n})
    if(event.type==='stun')stops.push({event,i})
  })
  balls.forEach((h,j)=>h.end=clock?clock(h.i):.59+.19*j/Math.max(1,balls.length-1))
  const last=balls.at(-1)?.end??.59
  for(const h of stops)h.end=clock?clock(h.i):last
  return {balls,stops,last}
}
export function descentPose(t){
  const raise=ease(t/.32),slam=ease((t-.42)/.102)
  return {lift:.245*raise*(1-ease((t-.73)/.27)),raise:raise*(1-slam),
    strike:slam*(1-ease((t-.56)/.22)),lean:.18*slam*(1-ease((t-.53)/.2))-.08*raise*(1-slam)}
}

// 单独去掉出手一侧的原手套。越过头顶的手臂由两种视图按肩部投影绘制。
export function descentPrint(c,img,dir,t){
  if(t>=.695){
    const fold=ease((t-.695)/.09)*(1-ease((t-.9)/.1))
    orbitBody(c,img,{arms:fold,push:0,fold},dir)
    return
  }
  c.save();c.clearRect(0,0,320,440);c.drawImage(img,0,0,320,440)
  if(dir>0){c.translate(326,0);c.scale(-1,1)}
  c.fillStyle='#23192b'
  c.beginPath();c.moveTo(29,265);c.quadraticCurveTo(26,226,71,233)
  c.lineTo(89,248);c.quadraticCurveTo(135,226,134,275)
  c.lineTo(112,296);c.lineTo(60,284);c.fill();c.restore()
}

function line(c,color,w,...p){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(p[0],p[1])
  for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
  c.stroke()
}
function ring(c,r,color,w,start=0,end=tau){
  c.beginPath();c.arc(0,0,r,start,end);c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'#ffffffed');g.addColorStop(.35,color+'bb');g.addColorStop(1,color+'00')
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
function dial(c,t,small){
  ring(c,1,gold,.024);ring(c,.94,white,.009);ring(c,.68,gold,.013)
  const numerals=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']
  c.textAlign='center';c.textBaseline='middle';c.font='bold 0.155px Georgia,serif'
  for(let i=0;i<60;i++){
    const a=tau*i/60,s=Math.sin(a),d=-Math.cos(a)
    if(i%5===0&&!small){
      c.fillStyle=white;c.fillText(numerals[i/5],s*.805,d*.805)
    }
    if(!small||i%5===0)line(c,gold,small?.052:.014,.94*s,.94*d,(i%5?.985:1.04)*s,(i%5?.985:1.04)*d)
  }
  if(small){
    line(c,white,.083,-.36,-.96,.12,-.24,-.19,.01,.28,.37,.12,.98)
    line(c,ice,.09,0,0,-.49,-.34,0,0,.32,-.59)
    return
  }
  // 指针在表盘外圈倒转，内圈留给人物。
  for(const speed of [1,3]){
    c.save();c.rotate(-t*tau*speed)
    line(c,speed===1?gold:ice,.031,0,-.46,0,speed===1?-.72:-.91)
    c.restore()
  }
}
function bolt(c,x,y,u,v,seed,width){
  const dx=u-x,dy=v-y,d=Math.hypot(dx,dy)||1
  const points=[x,y]
  for(let i=1;i<8;i++){
    const h=Math.sin(seed+i*41.8)*Math.min(.128,d*.19)
    points.push(x+dx*i/8+dy/d*h,y+dy*i/8-dx/d*h)
  }
  points.push(u,v)
  line(c,'#3278ff99',width*3,...points)
  line(c,gold,width,...points);line(c,white,width*.45,...points)
}
function ball(c,x,y,r,t){
  if(r<.004)return
  c.save();c.translate(x,y);c.rotate(t*19);c.scale(r,r)
  glow(c,0,0,1.65,'#158fff')
  const g=c.createRadialGradient(-.32,-.4,.03,0,0,1)
  g.addColorStop(0,'#f2feff');g.addColorStop(.42,'#42d8ff');g.addColorStop(1,'#133fbc')
  c.fillStyle=g;c.beginPath();c.arc(0,0,1,0,tau);c.fill()
  line(c,'#10285d',.087,-1,0,1,0);line(c,'#10285d',.087,0,-1,0,1)
  for(const sign of [-1,1]){
    c.beginPath();c.moveTo(-.77,sign*.64);c.quadraticCurveTo(0,sign*.09,.77,sign*.64)
    c.strokeStyle='#15295d';c.lineWidth=.092;c.stroke()
  }
  ring(c,1,gold,.076);ring(c,1.09,white,.037,.12,2.8)
  c.restore()
}
function shards(c,x,y,r,t,count){
  c.save();c.translate(x,y);c.globalAlpha*=1-clamp(t)
  for(let i=0;i<count;i++){
    c.save();c.rotate(tau*i/count+.24*t)
    c.translate(r*(.5+Math.sqrt(t)*(.8+.31*Math.sin(i*45))),0)
    c.rotate(i*8+4*t)
    c.beginPath();c.moveTo(-r*.14,0);c.lineTo(r*.1,-r*.055);c.lineTo(r*.15,r*.06)
    c.fillStyle=[white,gold,ice][i%3];c.fill();c.restore()
  }
  c.restore()
}

export function descentScene(c,t,z,home,dir,track,point,arm){
  if(!home||!z||t>=1)return
  const {balls,stops,last}=track
  const local=(e,head=false)=>{
    const p=point(e,head)
    return p&&{x:(p.x-home.x)/z,y:(p.y-home.y)/z}
  }
  const {raise,strike}=descentPose(t)
  const fade=ease(t/.16)*(1-ease((t-.8)/.2))
  c.save();c.translate(home.x,home.y);c.scale(z,z)
  c.lineCap=c.lineJoin='round'
  c.fillStyle='rgba(3,9,38,'+.24*fade+')';c.fillRect(-24,-24,48,48)
  c.save()
  const scale=1.02*ease(t/.21)
  if(scale>.01&&t<last+.09){
    c.globalAlpha*=fade*(1-ease((t-last)/.09))
    c.scale(scale,scale);dial(c,Math.min(t,stops[0]?.end??1)*1.86,false)
  }
  c.restore()
  if(t>=last&&balls.length)shards(c,0,0,1.02,(t-last)/(1-last),26)
  const u=dir*(.26+.065*raise+.175*strike),v=.08-.57*raise-.19*strike
  if(arm&&t>.012&&t<.72){
    c.save();c.globalAlpha*=ease(t/.09)*(1-ease((t-.64)/.08))
    const elbow=dir*(.3+.057*strike),ey=.095-.28*raise
    for(const [col,w] of [['#120e20',.139],['#493655',.106],['#2e233f',.079]])
      line(c,col,w,dir*.16,-.105,elbow,ey,u,v)
    line(c,gold,.036,u-dir*.039,v+.04,u+dir*.04,v+.034)
    for(let i=-2;i<=2;i++)line(c,'#241b32',.031,u+i*.026,v+.012,u+i*.036,v-.034+.005*Math.abs(i))
    c.restore()
  }
  let prev={x:dir*.325,y:-.82},start=.44
  if(t<start){
    const r=.32*ease((t-.095)/.28),y=v-r
    if(r>.05)for(let i=0;i<5;i++){
      const a=t*6+i*tau/5
      bolt(c,u+r*Math.cos(a),y+r*Math.sin(a),u+1.64*r*Math.cos(a+.58),y+1.64*r*Math.sin(a+.58),t*36+i,.017)
    }
    ball(c,u,y,r,t)
  }
  for(const [i,h] of balls.entries()){
    const next=local(h.event)
    if(!next)continue
    if(t>=start&&t<h.end+.25){
      const p=clamp((t-start)/(h.end-start||1)),x=prev.x+(next.x-prev.x)*p,y=prev.y+(next.y-prev.y)*p
      c.save();c.globalAlpha*=1-ease((t-h.end)/.25)
      bolt(c,prev.x,prev.y,x,y,i*12+Math.min(t,h.end)*27,.035)
      c.restore()
      if(t<h.end){
        const r=i?.161:.32-.159*p
        const dx=x-prev.x,dy=y-prev.y,len=Math.hypot(dx,dy)
        c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx))
        for(const sign of [-1,1]){
          c.beginPath();c.moveTo(0,sign*r)
          c.quadraticCurveTo(-r*1.6,sign*r*.92,-Math.min(len,r*4),0)
          c.lineTo(0,0);c.fillStyle='#1b90f6cf';c.fill()
          line(c,ice,.022,-Math.min(len,3*r),0,-r,sign*r*.84)
        }
        c.restore()
        ball(c,x,y,r,t)
      }
      else shards(c,x,y,.33,(t-h.end)/.25,13)
    }
    start=h.end;prev=next
  }
  for(const h of stops)if(t>=h.end){
    const p=local(h.event,true)
    if(!p)continue
    c.save();c.translate(p.x,p.y);c.scale(.147,.147)
    c.fillStyle='#0a1939';c.beginPath();c.arc(0,0,1,0,tau);c.fill()
    dial(c,0,true);c.restore()
  }
  c.restore()
}
