// 绝招只读取动作时间，不重排碰撞、击退、反伤或眩晕。
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const v=clamp(x);return v*v*(3-2*v)}
const tau=2*Math.PI
export function airTime(a,t){
  if(t<a.release)return .5*clamp((t-a.start)/(a.release-a.start))
  if(t<a.impact)return .5+.15*clamp((t-a.release)/(a.impact-a.release))
  return .65+.35*clamp((t-a.impact)/(a.finish-a.impact))
}
export function airPose(t){
  const fill=ease(t/.46)*(1-ease((t-.5)/.08))
  const flat=ease((t-.5)/.115)*(1-ease((t-.707)/.293))
  return {fill,sx:1+.23*flat,sy:1-.79*flat}
}
export function airWave(c,t,foot,z){
  if(!z||t<=0||t>=1)return
  const {fill}=airPose(t)
  c.save()
  c.translate(foot.x,foot.y)
  c.scale(z,z)
  c.lineCap='round'
  if(fill>0){
    c.save()
    c.globalAlpha*=fill
    c.translate(0,-.73-.115*fill)
    for(let i=0;i<12;i++){
      c.rotate(tau/12)
      const r=.29+.111*fill+.045*Math.cos(t*42+i*2)
      c.beginPath();c.moveTo(r,0);c.lineTo(r+.055+.04*(i%2),0)
      c.strokeStyle=i%2?'#ff9625':'#fff2a8';c.lineWidth=.021;c.stroke()
    }
    c.restore()
  }
  if(t>.5){
    const u=clamp((t-.5)/.5),r=.14+1.55*(1-(1-u)**3)
    c.globalAlpha*=ease(u/.085)*(1-ease((u-.34)/.66))
    c.translate(0,-.16-.28*(1-ease(u/.33)))
    c.scale(1,.49)
    for(const [offset,w,col] of [[0,.22,'#ff620549'],[.025,.092,'#ff7614'],[.05,.04,'#ffdc65'],[-.063,.024,'#fff7d1']]){
      c.strokeStyle=col;c.lineWidth=w*(1-.62*u)
      c.beginPath();c.arc(0,0,Math.max(.01,r+offset),0,tau);c.stroke()
    }
    for(let i=0;i<18;i++){
      c.rotate(tau/18)
      const k=i%3,d=r+.03+.09*Math.sin(i*7)
      c.beginPath();c.moveTo(d-.16,-.037)
      c.quadraticCurveTo(d+.044,-.053,d+.117+.083*k,.015)
      c.quadraticCurveTo(d+.03,.004,d-.12,.059)
      c.fillStyle=k?'#fffdfaee':'#ffd84b';c.fill()
      c.beginPath();c.arc(d+.175+.071*k,.05,.017+.012*k,0,tau)
      c.fillStyle='#fff';c.fill()
    }
  }
  c.restore()
}

