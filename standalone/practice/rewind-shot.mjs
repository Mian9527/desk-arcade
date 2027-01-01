// 以回能帧为分界，倒放或重播时无需缓存上一帧。
const clamp=v=>Math.max(0,Math.min(1,v))
const pulse=v=>Math.sin(Math.PI*clamp(v))
export const flatRewind=.65
export const tapeCues=[[.135,'tapeStop'],[.32,'rewind'],[1,'tapePlay']]
export function tapeTime(t,a){
  const start=a?.start??0,impact=a?.impact??flatRewind,finish=a?.finish??1
  return t<impact?clamp((t-start)/(impact-start)):1+.5*clamp((t-impact)/(finish-impact))
}
export function tapePose(t,dir){
  const scan=clamp((t-.32)/.68),echo=pulse(scan),pop=pulse((t-1)/.37)
  const lock=clamp(t/.135)*(1-clamp((t-.32)/.08))
  const lean=.094*lock+.21*echo*Math.sin(scan*4*Math.PI)-.079*pop
  return {lean:dir*lean,echo,stretch:1-.045*lock-.079*echo+.069*pop}
}

const cyan='#5dfaff',violet='#be8bff',green='#64ffae',gold='#ffdf5d'
function caption(c,x,y,text,z,col,angle=0){
  c.save();c.translate(x,y);c.rotate(angle)
  c.font='1000 '+z+'px "Microsoft YaHei",sans-serif'
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  c.lineWidth=z*.19;c.strokeStyle='#160d37';c.strokeText(text,0,0)
  c.fillStyle=col;c.fillText(text,0,0);c.restore()
}
function trail(c,t,{foot,z,image},dir){
  const {echo}=tapePose(t,dir)
  if(echo<.01||!image?.width||!image.height)return
  c.save();c.translate(foot.x,foot.y)
  const w=z*image.width/image.height
  for(const i of [2,1]){
    c.save();c.rotate(dir*echo*i*.19)
    c.globalAlpha*=echo*(i===1?.36:.2)
    c.shadowColor=i===1?cyan:violet;c.shadowBlur=.04*z
    c.drawImage(image,-w*.5,-z,w,z);c.restore()
  }
  c.restore()
}
function sweep(c,t,team,dir){
  const u=(t-.32)/.68
  if(u<=0||u>=1)return
  const left=Math.min(...team.map(p=>p.foot.x-.44*p.z)),right=Math.max(...team.map(p=>p.foot.x+.44*p.z))
  const top=Math.min(...team.map(p=>p.foot.y-p.z)),bottom=Math.max(...team.map(p=>p.foot.y))
  const z=team[0].z,x=left+(right-left)*(dir>0?1-u:u)
  c.save();c.translate(x,top);c.scale(dir,1)
  c.globalAlpha*=pulse(u);c.lineCap='round'
  for(let i=0;i<25;i++){
    const y=(bottom-top)*i/24,dx=z*.045*Math.sin(2*i+u*10)
    c.strokeStyle=i%2?cyan:violet;c.lineWidth=.015*z
    c.beginPath();c.moveTo(dx,y);c.lineTo(dx+z*(.12+.23*Math.sin(9*i)**2),y);c.stroke()
  }
  for(let i=0;i<2;i++){
    c.beginPath();c.moveTo(.045*z*i,0);c.lineTo(.045*z*i,bottom-top)
    c.strokeStyle=i?violet:cyan;c.stroke()
  }
  c.restore()
}
import {bottleEcho} from './bottle-stage.mjs'
export function tapeScene(c,t,team,dir,star=1){
  if(!team.length||t<=0||t>=1.5)return
  c.save();c.globalAlpha*=clamp(t*24)*clamp((1.5-t)*13)
  for(const p of team)trail(c,t,p,dir)
  sweep(c,t,team,dir)
  for(const {foot,head,z,ears,lead} of team){
    if(ears&&t<.32){
      c.save();c.globalAlpha*=pulse(t/.32)
      c.shadowColor='#ff153f';c.shadowBlur=.08*z
      for(const ear of ears){
        c.fillStyle='#ff355b';c.beginPath();c.ellipse(ear.x,ear.y,.036*z,.074*z,0,0,Math.PI*2);c.fill()
      }
      c.restore()
    }
    const size=z*.179,y=Math.max(size,head.y-(star>1?.39:.12)*z)
    if(t>.135)bottleEcho(c,star,head.x,y,z*(lead?.325:.229),t<1?-t:t-2)
    if(t>=.135&&t<.32)caption(c,head.x,y,'Ⅱ',size,gold)
    if(t>=.32&&t<1)caption(c,head.x-dir*.035*z*Math.sin(t*34),y,'◀◀',size,cyan)
    if(t>=1){
      const u=clamp((t-1)/.43)
      c.save();c.globalAlpha*=1-u;c.translate(foot.x,foot.y)
      c.shadowBlur=.04*z;c.shadowColor=green
      for(let i=0;i<2;i++){
        const r=z*(.21+.34*u-.075*i)
        c.beginPath();c.ellipse(0,-.085*z*u*i,r,r*.29,0,0,2*Math.PI)
        c.lineWidth=z*(i?.016:.033);c.strokeStyle=i?'#efffff':green;c.stroke()
      }
      c.restore()
      const play=t<1.215
      caption(c,head.x,y,play?'▶':'×2',size*(1+.32*pulse((t-(play?1:1.215))/.215)),play?green:gold)
    }
    if(lead&&t<.87){
      const stop=t<.32
      caption(c,head.x,Math.max(.11*z,y-z*.23),stop?'等等！':'再来一遍！',.16*z,stop?'#ff887f':violet,-.07)
    }
  }
  c.restore()
}

