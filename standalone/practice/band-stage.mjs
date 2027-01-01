import {broadcast} from './phone-shot.mjs'
import {dizzy,voiceTime} from './voice-stage.mjs'

// 1 为结算帧。提示音和屏幕闪光使用同一对时间点。
export const bandPings=[.055,.194]
export const bandTime=voiceTime
const flat={start:0,impact:.655,finish:1}
export const flatBandTime=t=>bandTime(flat,t)
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const pulse=x=>Math.sin(Math.PI*clamp(x))
const tau=2*Math.PI

export function bandPose(t){
  const look=pulse(t/.29)+.54*pulse((t-1.52)/.45)
  const lift=smooth((t-.19)/.23)*(1-smooth((t-1.29)/.42))
  const launch=pulse((t-.45)/.29)
  return {look,lift,launch,reach:pulse((t-.69)/.34),lean:.13*look-.12*lift+.092*launch}
}

// 试招阵容分别是侧握手机、双手合十、手持指挥棒，表盘落在空着的袖口上。
export function bandWrist(id){
  if(id===4)return [.235,.41]
  if(id===14)return [.085,.46]
  if(id===29)return [.195,.46]
  return [.226,.48]
}

export function bandRoster(units,side,events){
  const stunned=new Set(events.filter(e=>e.type==='stun').map(e=>e.target))
  const team=[],rivals=[]
  for(const u of units){
    if(u.hp<=0)continue
    if(u.side===side)team.push(u)
    else rivals.push({unit:u,stun:stunned.has(u.uid)})
  }
  return {team,rivals}
}

function line(c,col,w,...xy){
  c.strokeStyle=col;c.lineWidth=w;c.beginPath()
  for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
  c.stroke()
}
function board(c,x,y,z,t){
  const open=smooth((t-.16)/.125)*(1-smooth((t-1.46)/.4))
  if(!open)return
  const flip=smooth((t-.366)/.143),face=Math.cos(Math.PI*flip)
  c.save()
  c.translate(x,y);c.scale(z*open,z*open*Math.max(.055,Math.abs(face)))
  line(c,'#471c30',.47,-.62,.034,.62,.034)
  line(c,'#ffb240',.45,-.62,0,.62,0)
  line(c,'#ed4c00',.39,-.62,0,.62,0)
  line(c,'#ff7c0c',.15,-.69,-.099,.69,-.099)
  c.fillStyle='#fffbe6';c.font='900 100px "Microsoft YaHei",sans-serif'
  c.textAlign='center';c.textBaseline='middle'
  const size=face>0?.00247:.00288
  c.scale(size,size)
  c.fillText(face>0?'小米手环':'免费送！',0,2)
  c.restore()
}

// 开口表带沿内侧折回，黑色表盘点亮后显示绿色跑步人形。
function bracelet(c,x,y,z,angle,lock){
  c.save()
  c.translate(x,y);c.rotate(angle);c.scale(z,z)
  const gap=.94*(1-lock)
  for(const [color,w] of [['#f6ba69',.076],['#121728',.061]]){
    c.beginPath();c.ellipse(0,0,.143,.105,0,Math.PI/2+gap,Math.PI*2.5-gap)
    c.strokeStyle=color;c.lineWidth=w;c.stroke()
  }
  line(c,'#77798a',.121,0,-.154,0,-.05)
  line(c,'#090e1a',.103,0,-.154,0,-.05)
  if(lock>.42){
    const green='#68ff6c'
    line(c,green,.017,.012,-.147,.012,-.145)
    line(c,green,.012,-.032,-.107,-.018,-.127,.004,-.119,.019,-.103,.033,-.118)
    line(c,green,.014,.004,-.119,-.009,-.094,.015,-.079,.011,-.059)
    line(c,green,.012,-.009,-.094,-.024,-.075,-.037,-.081)
  }else line(c,'#ff852d',.017,-.012,-.097,.012,-.097)
  c.restore()
}

export function bandScene(c,t,z,width,phone,head,team,rivals,dir,star=1){
  if(!phone||!head||!(z>0)||t<=0||t>=2)return
  c.save();c.lineCap='round';c.lineJoin='round'
  const panel=Math.min(z,width*.48)
  const offset=head.y<.55*panel?(head.x<width/2?1:-1)*1.24*panel:0
  board(c,Math.max(.86*panel,Math.min(width-.86*panel,head.x+offset)),
    Math.max(.28*panel,head.y-.46*z),panel,t)
  for(const beat of bandPings){
    const p=(t-beat)/.14
    if(p<0||p>1)continue
    c.save();c.globalAlpha*=1-p
    broadcast(c,star,phone.x,phone.y,(.19+p*.21)*z,t)
    for(const s of [0,Math.PI]){
      c.beginPath();c.arc(phone.x,phone.y,(.12+p*.135)*z,s-.72,s+.72)
      c.strokeStyle='#ffe889';c.lineWidth=.025*z;c.stroke()
    }
    c.restore()
  }
  if(t<.52){c.restore();return}
  c.globalAlpha*=1-smooth((t-1.69)/.31)
  for(const [i,{wrist,feet}] of team.entries()){
    const fan=(i+.5)/team.length-.5
    const launch=.52+.08*Math.abs(fan)
    const q=clamp((t-launch)/(1-launch))
    if(!q)continue
    const arc=Math.sin(q*Math.PI)
    const x=phone.x+(wrist.x-phone.x)*q+z*arc*fan*.83
    const y=phone.y+(wrist.y-phone.y)*q-z*(.55+Math.abs(fan)*.37)*arc
    const lock=smooth((t-.934)/.14)
    if(t>1){
      const speed=clamp((t-1)*4)
      c.save();c.translate(feet.x,feet.y);c.scale(z*dir,z)
      for(let j=0;j<3;j++){
        const dx=-.31+.135*j+.21*pulse(t-1)
        line(c,j===2?'#eaff90':star===2?'#41eaff':star===3?'#ffbe21':'#49ffac',.036*speed,dx,-.09,dx+.09,-.02,dx,.052)
      }
      c.restore()
    }
    broadcast(c,star,x,y,z*.224*smooth(q*5)*(1+.3*arc),t)
    bracelet(c,x,y,z*smooth(q*5)*(1.04+.36*arc-.26*lock),dir*(.9*arc+tau*q),lock)
  }
  for(const {head,stun} of rivals){
    if(t<1)continue
    if(t<1.43){
      c.save()
      c.translate(head.x,head.y)
      const k=z*(1+.13*pulse((t-1)/.24))
      c.scale(k,k);c.globalAlpha*=1-smooth((t-1.29)/.14)
      line(c,'#323647',.214,-.207,0,.207,0)
      c.scale(.00151,.00151)
      c.fillStyle='#e2e5ed';c.textAlign='center';c.textBaseline='middle'
      c.font='900 100px "Microsoft YaHei",sans-serif'
      c.fillText('已抢完',0,0)
      c.restore()
    }
    if(stun&&t>=1.37)dizzy(c,head,z,(t-1.37)/.63)
  }
  c.restore()
}
