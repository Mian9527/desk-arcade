const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}
const tau=Math.PI*2,ink='#160e27',gold='#ffbf21',white='#fffffa'
export const reveal=.493
// 护盾只在日志给盾的那一帧闭合。
import {dragonWake} from './dragon-fist.mjs'
export function foamTime(a,t){
  return t<a.impact?.72*clamp((t-a.start)/(a.impact-a.start)):
    .72+.28*clamp((t-a.impact)/(a.finish-a.impact))
}
export function foamPose(q){
  const rub=Math.sin(q*117)*ease(q/.05)*(1-ease((q-.152)/.055))
  const punch=ease((q-.176)/.063)*(1-ease((q-.265)/.123))
  const wash=ease((q-.283)/.07)*(1-ease((q-.431)/.053))
  const shake=wash*Math.sin((q-.31)*105)
  const flip=ease((q-.447)/.054)*(1-ease((q-.524)/.18))
  return {rub,punch,wash,shake,flip}
}
function bead(c,x,y,r,fill,edge,width){
  c.beginPath();c.arc(x,y,r,0,tau)
  if(fill){c.fillStyle=fill;c.fill()}
  if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke()}
}
function star(c,x,y,r){
  c.save();c.translate(x,y);c.scale(r,r)
  c.beginPath();c.moveTo(0,-1)
  for(let i=0;i<4;i++){
    c.quadraticCurveTo(.1,-.12,.74,0);c.rotate(Math.PI/2)
  }
  c.closePath();c.fillStyle=white;c.fill();c.restore()
}
function suds(c,x,y,r,i){
  bead(c,x,y,r,'#abeaff','#3687ba',.005)
  bead(c,x-.08*r,y-.17*r,.86*r,'#eaffff')
  bead(c,x-.32*r,y-.46*r,.32*r,white)
  if(i%3===0)star(c,x+.62*r,y-.53*r,r*.53)
}
function glove(c,x,y,dir){
  c.save();c.translate(x,y);c.scale(dir,1)
  bead(c,-.045,0,.079,gold,ink,.014)
  bead(c,0,0,.079,'#ffdfbf',ink,.012)
  for(let i=0;i<4;i++)bead(c,.043,i*.031-.051,.028,white,ink,.005)
  bead(c,-.016,.039,.036,'#fff2d0',ink,.008)
  c.restore()
}
function sleeve(c,start,end,z,dir){
  c.save();c.translate(start.x,start.y);c.scale(z,z)
  const x=(end.x-start.x)/z,y=(end.y-start.y)/z
  for(const [col,w] of [[ink,.169],['#ef730b',.143],['#ffb328',.083]]){
    c.lineWidth=w;c.strokeStyle=col;c.beginPath()
    c.moveTo(0,0);c.quadraticCurveTo(.46*x,.5*y+.04,x,y);c.stroke()
  }
  c.translate(x,y);c.rotate(Math.atan2(y,x)+(dir<0?Math.PI:0))
  glove(c,0,0,dir)
  c.restore()
}
function lather(c,q,dragon,head,z,dir,star){
  const lead=dragon.hand
  const {rub,punch,wash}=foamPose(q)
  const x=lead.x+dir*z*(.034+.307*punch),y=lead.y-z*.14*punch
  const gather=ease(q/.094)*(1-ease((q-.221)/.088))
  const left=dragon.left||{x:lead.x-.28*z,y:lead.y+.076*z}
  const right=dragon.right||{x:lead.x+.156*z,y:lead.y-.115*z}
  const reach=ease(q/.094)*(1-ease((q-.283)/.091))
  if(!dragon.animated&&(gather||reach)){
    c.save()
    c.globalAlpha*=clamp(5*gather)
    sleeve(c,left,{x:left.x+(lead.x-.065*z-left.x)*gather,y:left.y+(lead.y+(.016+.041*rub)*z-left.y)*gather},z,1)
    c.restore()
    c.save();c.globalAlpha*=clamp(5*reach)
    sleeve(c,right,{x:right.x+(x+(.086-.064*punch)*z-right.x)*reach,y:right.y+(y-(.018+.036*rub)*z-right.y)*reach},z,punch>.52?dir:-1)
    c.restore()
  }
  for(let i=0;i<23;i++){
    const seed=i*2.4,dx=Math.cos(seed)*(.083+.013*(i%6)),dy=.065*Math.sin(seed)
    const fly=ease((q-.218-(i%6)*.011)/.108)
    const burst=ease((q-.447-(i%5)*.006)/.147)
    const size=ease((q-.005*i)/.082)*(1-burst)
    if(!size)continue
    const px=(1-fly)*(x+dx*z*.65)+fly*(head.x+z*(dx*(1.25+burst*2.9)+.03*wash*Math.sin(seed+q*63)))
    const py=(1-fly)*(y+z*(dy-.06))+fly*(head.y+z*(dy-.026-burst*(.12+.14*Math.cos(seed))))-z*.24*Math.sin(Math.PI*fly)
    c.save();c.translate(px,py);c.scale(z,z)
    if(i%5===0)dragonWake(c,star,0,0,.23*size,Math.atan2(head.y-y,head.x-x),q)
    suds(c,0,0,(.039+.009*(i%5))*size,i)
    c.restore()
  }
}
// 以发缝为根，发梢晚半拍甩开。光带沿同一条三次曲线移动。
function locks(c,q,head,z,angle){
  const show=ease((q-.449)/.052)*(1-ease((q-.743)/.154))
  if(!show)return
  c.save();c.translate(head.x,head.y);c.rotate(angle);c.scale(z,z)
  c.globalAlpha*=show
  for(const s of [-1,1]){
    c.save();c.scale(s,1)
    for(let j=0;j<3;j++){
      const phase=clamp((q-.46-.016*j)/.262)
      const fling=Math.sin(phase*Math.PI)*show
      const x=.314+.028*j+.32*fling
      const y=(.489+.065*j-.165*fling+.045*s*Math.sin(q*37))*show
      const root=.014*j,mid=.175+.014*j
      c.beginPath();c.moveTo(0,.066)
      c.bezierCurveTo(.056,-.151+root,.241,-.086+root,.31,.091)
      c.bezierCurveTo(.412,.236-.21*fling,x-.053,y-.109,x,y)
      c.bezierCurveTo(x-.229,y+.039,mid+.019,.255,mid,.126)
      c.bezierCurveTo(.126,.041,.047,.012,0,.066)
      c.closePath();c.fillStyle=['#26192e','#080c1b','#191629'][j];c.fill()
      c.strokeStyle=j===2?'#ffcf60':ink;c.lineWidth=.009;c.stroke()
      for(let k=0;k<3;k++){
        c.beginPath();c.moveTo(.018,.041)
        c.bezierCurveTo(.101,-.092+root+k*.014,.19,.034+k*.019,.224,.13)
        c.bezierCurveTo(.272,.283+.015*k,x-.136,y-.092+k*.024,x-.025,y-.022)
        c.strokeStyle=['#79749c','#514864','#383045'][k];c.lineWidth=.005;c.stroke()
      }
      const u=(q-.504-j*.009)/.143
      if(u>0&&u<1){
        const a=1-u
        const sx=.018*a*a*a+3*a*a*u*.16+3*a*u*u*.238+x*u*u*u
        const sy=.03*a*a*a-3*a*a*u*.09+3*a*u*u*.201+y*u*u*u
        star(c,sx,sy,.051*Math.sin(Math.PI*u))
      }
    }
    c.restore()
  }
  c.restore()
}
function film(c,q,p,head,z,s,tier){
  const arc=ease((q-.587)/.133),fade=1-ease((q-.864)/.134)
  if(!arc)return
  c.save();c.globalAlpha*=fade
  const r=.528*z
  if(arc<1){
    c.beginPath();c.moveTo(head.x+s*.27*z,head.y+.18*z)
    c.quadraticCurveTo(head.x+s*.71*z,head.y+.56*z,p.x+s*r,p.y)
    for(const [col,w] of [[ink,.051],[gold,.019]]){
      c.lineWidth=w*z*(1-arc);c.strokeStyle=col;c.stroke()
    }
  }
  c.translate(p.x,p.y);c.scale(r,r)
  const end=tau*arc
  c.beginPath();c.arc(0,0,1,0,end)
  c.strokeStyle='#211533';c.lineWidth=.061;c.stroke()
  c.strokeStyle=gold;c.lineWidth=.032;c.stroke()
  if(tier>1)for(let j=0;j<3;j++){
    const a=end+j*tau/3+q*4
    dragonWake(c,tier,Math.cos(a),Math.sin(a),.53*arc,a+Math.PI/2,q)
  }
  star(c,Math.cos(end),Math.sin(end),.115)
  if(q>=.72){
    bead(c,0,0,.965,'#56ebff16','#86faff',.035)
    for(const a of [3.65,4.15,1.04]){
      c.beginPath();c.arc(0,0,.899,a,a+.32)
      c.lineWidth=.047;c.strokeStyle=white;c.stroke()
    }
    const t=(q-.72)/.28
    for(let i=0;i<3;i++){
      const x=s*(.72+i*.105),y=.64-.2*i-.35*t
      c.beginPath();c.moveTo(x-.113,y+.19);c.lineTo(x,y);c.lineTo(x+.113,y+.19)
      c.strokeStyle='#167698';c.lineWidth=.088;c.stroke()
      c.strokeStyle='#a7ffff';c.lineWidth=.048;c.stroke()
    }
  }
  c.restore()
}
export function foamScene(c,q,z,dragon,dog,duang,star=1){
  if(!dragon||!dog||!z||q<=0||q>=1)return
  const dir=dog.body.x>=dragon.body.x?1:-1
  c.save();c.lineJoin='round';c.lineCap='round'
  if(q<.63)lather(c,q,dragon,dog.head,z,dir,star)
  locks(c,q,dog.head,z,dog.angle)
  film(c,q,dragon.body,dog.head,z,-dir,star)
  film(c,q,dog.body,dog.head,z,dir,star)
  if(q>=reveal&&q<.686)duang(c,{x:dog.head.x+dir*.18*z,y:dog.head.y-.18*z},(q-reveal)/(.686-reveal),.174*z,true)
  c.restore()
}
