const ramp=(x,a,b)=>Math.max(0,Math.min(1,(x-a)/(b-a)))
const ease=x=>x*x*(3-2*x)
const pulse=(x,a,b)=>x<=a||x>=b?0:Math.sin(Math.PI*ramp(x,a,b))

// 只读本次出招的日志。反伤、击倒和召唤不能算作下一爪。
export function catCuts(events,uid){
  const groups=[]
  let group
  for(const [i,e] of events.entries())if(e.source===uid){
    if(e.type==='skill')group=null
    if(e.type==='slash'){
      if(!group){
        group={hits:[],from:groups.at(-1)?.hits.at(-1).hit.from}
        groups.push(group)
      }
      group.hits.push({i,hit:e,at:[.47,.602,.786][group.hits.length]/.94})
    }
    if(group&&e.type==='egg'&&e.text==='分身'){
      group.copy=e
      group.birth=group.hits.at(-1).at+.034/.94
    }
  }
  return groups.length?groups:null
}

export function catFrame(a,time){
  const q=ramp(time,a.start,a.finish)*a.cat.length
  const index=Math.min(Math.floor(q),a.cat.length-1),group=a.cat[index]
  return {start:group.from??a.from,hit:group.hits[0].hit,copy:group.copy,p:catPose(group,q-index)}
}

export function catPose(cuts,t){
  const {hits,copy}=cuts
  const travel=ease(ramp(t,.22,.49))
  const load=pulse(t,0,.31)
  const swings=hits.map(({at},i)=>pulse(t,at-[.13,.115,.092][i%3],at+.103))
  const [one=0,two=0,three=0]=swings
  const air=hits[2]?pulse(t,hits[1].at+.006,hits[2].at):0
  return {travel,load,light:pulse(t,.03,.36),trail:pulse(t,.21,.54),
    shadow:copy?ease(ramp(t,.22,.55))*(1-ease(ramp(t,cuts.birth,cuts.birth+.135))):0,
    lift:.21*pulse(t,.22,.5)+.69*air,lean:.13*load+.32*one-.29*two+.42*three,
    turn:.51*(two-one)-.31*air,reach:.25*(one+two+three),
    marks:hits.map(({hit,at},i)=>({hit,i,age:(t-at)/(i===0&&hits.length>1?.29:.21)})).filter(m=>m.age>=0&&m.age<1)}
}

export function flatCat(main,points,t){
  if(main.type!=='skill'||main.moveId!==37)return
  const cuts=catCuts(main.events,main.source)?.[0]
  if(!cuts)return
  const p=catPose(cuts,t),hit=cuts.hits[0].hit
  const start=points[main.from],end=points[hit.from],home=points[main.origin],target=points[hit.to]
  const z=home.printSize||Math.min(home.w,home.h),dir=Math.sign(target.x-end.x)||(main.side?-1:1)
  const center={x:start.x+(end.x-start.x)*p.travel+dir*z*p.reach,y:start.y+(end.y-start.y)*p.travel-z*p.lift}
  return {cuts,p,start,center,z,dir,x:center.x-home.x,y:center.y-home.y}
}

export function catScene(c,p,start,center,eyes,shadow,target,z,dir){
  if(!z)return
  c.save()
  if(p.trail>0){
    c.save()
    c.globalAlpha*=p.trail
    for(const k of [-1,0,1]){
      c.beginPath()
      c.moveTo(start.x,start.y+k*z*.08)
      c.quadraticCurveTo((center.x+start.x)/2,(center.y+start.y)/2+z*(.16+k*.21),center.x,center.y+k*z*.09)
      c.strokeStyle='#1d082fc9';c.lineWidth=z*.095;c.stroke()
      c.strokeStyle='#cd73ff';c.lineWidth=z*.015;c.stroke()
    }
    c.restore()
  }
  if(shadow&&p.shadow>0){
    c.save()
    c.translate(shadow.x,shadow.y+.42*z)
    c.scale(z,z*p.shadow)
    c.globalAlpha*=p.shadow
    c.fillStyle='#210e3fed';c.strokeStyle='#b669ff';c.lineWidth=.018
    c.beginPath();c.moveTo(-.34,0);c.lineTo(-.17,-.36);c.quadraticCurveTo(-.34,-.42,-.28,-.82)
    c.lineTo(-.11,-.69);c.lineTo(.11,-.69);c.lineTo(.28,-.82)
    c.quadraticCurveTo(.34,-.42,.17,-.36);c.lineTo(.34,0);c.closePath();c.fill();c.stroke()
    c.fillStyle='#f1acff'
    for(const s of [-1,1]){
      c.beginPath();c.ellipse(.115*s,-.526,.07,.024,-s*.29,0,Math.PI*2);c.fill()
    }
    c.restore()
  }
  if(p.light>0)for(const eye of eyes){
    c.save();c.translate(eye.x,eye.y);c.scale(z*p.light,z*p.light)
    c.shadowColor='#ba42ff';c.shadowBlur=.085*z;c.fillStyle='#d987ff'
    c.beginPath();c.ellipse(0,0,.07,.032,0,0,Math.PI*2);c.fill()
    c.fillStyle='#fff';c.fillRect(-.109,-.007,.218,.014);c.restore()
  }
  for(const {hit,i,age} of p.marks){
    const point=target(hit),last=i===2
    c.save();c.translate(point.x,point.y);c.scale(dir*z,z)
    c.rotate(last?0:i===0?-.87:.87)
    c.globalAlpha*=1-ease(ramp(age,.54,1))
    const size=(last?.59:.41)*(.72+.28*ease(ramp(age,0,.24)))
    for(const k of (last?[-1,0,1]:[0])){
      const x=k*.123,h=size*(1-.18*Math.abs(k))
      c.beginPath();c.moveTo(x-.07,-h)
      c.quadraticCurveTo(x+.19,0,x-.09,h)
      c.quadraticCurveTo(x+.033,.06,x-.07,-h)
      c.fillStyle='#fcf1ff';c.strokeStyle='#7625ce';c.lineWidth=.072;c.stroke()
      c.strokeStyle='#ef83ff';c.lineWidth=.036;c.stroke();c.fill()
    }
    if(last)for(let j=0;j<12;j++){
      c.rotate(Math.PI/6)
      c.fillStyle=j%2?'#eb9aff':'#fff'
      c.fillRect(.25+age*.49,-.012,.14*(1-age),.024)
    }
    c.restore()
  }
  c.restore()
}
