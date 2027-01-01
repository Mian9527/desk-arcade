import {note} from './sing-shot.mjs'

const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const u=clamp(x);return u*u*(3-2*u)}
const pulse=(t,a,b)=>t<=a||t>=b?0:Math.sin(Math.PI*(t-a)/(b-a))
const mix=(a,b,t)=>a+(b-a)*t
const toward=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)})

// 目标可能在首拳后改变，吸血与合拍回复也可能各占一条记录。
export function fistPair(events,first,second,units){
  return [first,second].map((uid,k)=>{
    const unit=units.find(u=>u.uid===uid)
    const i=events.findIndex(e=>e.source===uid&&e.type==='burst')
    const end=k ? .67 : .4
    const heals=events.flatMap((event,j)=>event.type==='heal'&&event.source===uid&&event.target===uid&&event.n>0?
      [{i:j,event,end,damage:event.n}]:[])
    return {uid,i,end,event:events[i],heals,power:unit?clamp(1-unit.hp/unit.max):0}
  })
}

export function fistPose(t,h){
  const tap=pulse(t,0,.23)**2+pulse(t,.79,1)**2
  const d=t-h.end
  const load=h.event?pulse(d,-.215,-.055):0
  const drive=h.event?ease((d+.14)/.14)*(1-ease((d-.018)/.14)):0
  const strike=h.event?ease((d+.096)/.096)*(1-ease((d-.018)/.107)):0
  return {tap,load,drive,strike,lean:.19*drive-.15*load,dip:.105*load}
}

function flash(c,p,r,color){
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,x=r*Math.cos(a),y=r*Math.sin(a)
    c.beginPath();c.moveTo(p.x+x*.52,p.y+y*.52);c.lineTo(p.x+x,p.y+y)
    c.strokeStyle=i%2?color:'#fff6bf';c.lineWidth=r*(i%2?.105:.058);c.stroke()
  }
}

export function fistScene(c,t,pair,actors){
  if(t>=1)return
  c.save();c.lineCap='round'
  const both=actors.every(a=>a?.art)
  const middle=both&&toward(actors[0].at(0,.48),actors[1].at(0,.48),.5)
  for(const [k,a] of actors.entries()){
    if(!a?.art)continue
    const {at,z,art,target,side}=a,h=pair[k],p=fistPose(t,h),d=t-h.end
    const tap=both?p.tap:0,center=at(0,.48)
    const touchSide=both?Math.sign(middle.x-center.x)||side:side
    const color=k?'#ff315f':'#ffac17'
    for(const s of [-side,side]){
      const fx=k?(s>0?244:117):(s>0?470:179),fy=k?202:(s>0?336:309)
      const width=k?331:627,height=k?443:627
      const home=at((fx-width/2)/height,1-fy/height)
      const arm=at(s*.123,.455)
      let hand={x:home.x,y:home.y}
      if(s===touchSide&&tap){
        const angle=Math.atan2(center.y-middle.y,center.x-middle.x)
        hand=toward(home,{x:middle.x+Math.cos(angle)*.102*z,y:middle.y+Math.sin(angle)*.102*z},tap)
      }
      const out=s===side&&target?p.strike:0
      if(s===side){
        hand.x-=side*.085*z*p.load
        hand.y+=z*(k?.21:.065)*p.load
      }
      if(out){
        const reach=Math.min(1,.33*z/Math.max(1,Math.hypot(target.x-hand.x,target.y-hand.y)))
        hand=toward(hand,target,reach*out)
        if(k)hand.y+=.16*z*Math.sin(Math.PI*out)
        if(out>.48){
          c.beginPath();c.moveTo(hand.x,hand.y)
          c.quadraticCurveTo(target.x,hand.y+(k?.13:0)*z,target.x,target.y)
          c.lineWidth=.073*z*out;c.strokeStyle=color;c.stroke()
          c.lineWidth=.028*z*out;c.strokeStyle='#fff6bb';c.stroke()
        }
      }
      if(tap||out||p.load){
        for(const [w,ink] of [[.117,'#321621'],[.091,k?'#b51c36':'#ffbb2c'],[.039,k?'#f65556':'#ffe07b']]){
          c.beginPath();c.moveTo(arm.x,arm.y)
          c.quadraticCurveTo(mix(arm.x,hand.x,.5),mix(arm.y,hand.y,.5)+z*.075,hand.x,hand.y)
          c.strokeStyle=ink;c.lineWidth=w*z;c.stroke()
        }
      }
      c.save();c.translate(hand.x,hand.y)
      const heat=s===side?Math.max(p.load,out):0
      if(heat){
        c.save();c.globalAlpha*=heat
        for(let i=-2;i<=2;i++){
          const length=z*(.22+.16*h.power)*heat*(1+.09*Math.cos(i+t*73))
          c.fillStyle=i%2?color:'#ffe575'
          c.beginPath();c.moveTo(0,i*z*.054)
          c.quadraticCurveTo(-side*length*.43,i*z*.095,-side*length,i*z*.067+.052*z)
          c.lineTo(0,i*z*.022);c.fill()
        }
        c.restore()
      }
      c.rotate(side*out*(k?-.45:.82))
      const size=z*(1+.13*tap+(.13+.35*h.power)*heat)
      c.drawImage((k?art.gloves:art.fists)[s>0?1:0],-fx*size/height,-fy*size/height,width*size/height,size)
      c.restore()
    }
    if(target&&h.event?.n>0&&d>=0&&d<.148){
      const u=d/.148
      c.save();c.globalAlpha*=1-u
      flash(c,target,z*(.24+.25*u+.13*h.power),color)
      if(k)for(let i=0;i<5;i++){
        const angle=i*1.257-.65,r=z*(.25+.31*u)
        note(c,target.x+r*Math.cos(angle),target.y+r*Math.sin(angle),z*.158,color,angle*.22)
      }
      c.restore()
    }
    if(h.heals.length&&d>=0&&d<.28){
      const u=d/.28,foot=at(0,.08)
      c.save();c.globalAlpha*=Math.sin(Math.PI*u)
      c.beginPath();c.ellipse(foot.x,foot.y,z*.42,z*.105,0,0,Math.PI*2)
      c.lineWidth=.033*z;c.strokeStyle='#62ffb6';c.stroke()
      for(const sign of [-1,1]){
        const x=foot.x+sign*.31*z,y=foot.y-(u*.67+.12*sign)*z
        c.fillStyle='#75ffaf';c.fillRect(x-.087*z,y-.028*z,.174*z,.056*z)
        c.fillRect(x-.028*z,y-.087*z,.056*z,.174*z)
      }
      c.restore()
    }
  }
  const glint=pulse(t,.092,.156)+pulse(t,.862,.926)
  if(both&&glint)flash(c,middle,actors[0].z*.22*glint,'#ffca29')
  c.restore()
}
