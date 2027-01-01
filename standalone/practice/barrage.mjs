const words=['666','牛啊','秀翻了','太强了','封神']
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const tau=Math.PI*2

// 只读取这一招的记录。反伤、退场和套盾都不占用发射次数。
export function barrageHits(events,uid){
  const hits=[]
  for(const [i,e] of events.entries()){
    if(e.source!==uid)continue
    const last=hits.at(-1)
    if(e.type==='bolt'||e.type==='miss'){
      hits.push({i,event:e,damage:e.n,end:.37+.102*hits.length,word:words[hits.length]})
    }else if(last&&e.type==='out'&&e.target===last.event.target)last.out=true
    else if(last?.out&&e.type==='shield'&&e.target===uid&&e.n>0)last.shield=e.n
  }
  return hits
}

export function barrageLean(t,side){
  const draw=Math.sin(Math.PI*clamp(t/.24))
  const push=ease((t-.17)/.12)*(1-ease((t-.72)/.23))
  return (side?-1:1)*(.13*draw-push*(.18+.046*Math.cos((t-.28)*tau/.102)))
}

function bubble(c,x,y,word,size,hot){
  c.save()
  c.translate(x,y)
  c.scale(size/100,size/100)
  const width=word.length===3?45:34
  c.beginPath()
  c.roundRect(-width/2,-9,width,18,8)
  c.fillStyle=hot?'#9323ba':'#49158b'
  c.shadowColor='#ac55ff';c.shadowBlur=6;c.fill();c.shadowBlur=0
  c.lineWidth=1.5;c.strokeStyle=hot?'#fff297':'#e7c5ff';c.stroke()
  c.font='900 12px "Microsoft YaHei",sans-serif'
  c.fillStyle=hot?'#fff7b4':'#fff'
  c.textAlign='center';c.textBaseline='middle'
  c.fillText(word,0,.5)
  c.restore()
}

function shell(c,p,z,power,alpha){
  c.save()
  c.translate(p.x,p.y)
  c.scale(z,z)
  c.globalAlpha*=alpha
  c.beginPath();c.ellipse(0,0,.48,.55,0,0,tau)
  c.fillStyle='#953aff24';c.fill()
  c.strokeStyle='#9c49ff';c.lineWidth=.032;c.stroke()
  c.strokeStyle='#ffe8ff';c.lineWidth=.009;c.stroke()
  for(let i=0;i<12;i++){
    const a=i*tau/12+power*.65
    c.beginPath();c.ellipse(0,0,.515,.58,0,a,a+.39)
    c.strokeStyle=i%3?'#ce92ff':'#fff7a3';c.lineWidth=.022;c.stroke()
  }
  c.restore()
}

export function barrageScene(c,t,z,p,hits){
  if(!p||!z||t<=0||t>=1)return
  c.save()
  c.lineCap='round'
  const guard=hits.findLast(h=>h.shield&&t>=h.end)
  if(guard)shell(c,p,z,t-guard.end,(.27+.73*ease((t-guard.end)/.14))*(1-ease((t-.9)/.1)))
  for(const [i,h] of hits.entries()){
    const target=h.point
    if(!target)continue
    const age=t-h.end,hot=i===4
    const pop=ease((t-.016*i)/.078)
    if(!pop)continue
    // 靠近目标的一侧先离队，避免正在飞行的弹幕穿过待发文字。
    const dir=target.x<p.x?-1:1
    const x=p.x+dir*z*(i<3?(1-i)*.56:(3.5-i)*.54)
    const y=p.y-z*(i<3?1.15:.89)
    if(age<0){
      const u=clamp(1+age/.17)
      const point=v=>[x+(target.x-x)*v+dir*z*.22*Math.sin(Math.PI*v),
        y+(target.y-y)*v*v-z*.09*Math.sin(Math.PI*v)]
      const [bx,by]=point(u)
      if(u>0){
        for(let j=0;j<3;j++){
          c.beginPath()
          for(let k=6;k>=0;k--)c.lineTo(...point(Math.max(0,u-k*(.065-.012*j))))
          c.lineWidth=z*[.102,.057,.021][j]
          c.strokeStyle=['#aa51ff66','#a22cff','#ffefff'][j];c.stroke()
        }
      }
      bubble(c,bx,by,h.word,z*pop*(1.22+.24*Math.sin(u*Math.PI)),hot)
    }else if(age<.17){
      const v=age/.17,back=ease(v)
      for(let j=0;j<14;j++){
        const angle=j*tau/14,r=z*(.12+.35*Math.sqrt(v))*(1+j%3*.15)
        const a=target.x+r*Math.cos(angle),b=target.y+r*Math.sin(angle)
        const d=z*(.052-.034*v)
        c.fillStyle=j%3?'#bb74ff':'#fff1ac'
        if(h.shield){
          const tx=p.x+.47*z*Math.cos(angle),ty=p.y+.54*z*Math.sin(angle)
          const px=a+(tx-a)*back,py=b+(ty-b)*back+.32*z*Math.sin(v*Math.PI)
          c.fillRect(px-d/2,py-d/2,d,d)
        }else if(v<.48&&h.event.type!=='miss')c.fillRect(a,b,d,d)
      }
    }
  }
  c.restore()
}
