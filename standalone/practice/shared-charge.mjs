const clamp=t=>Math.max(0,Math.min(1,t))
const ease=t=>clamp(t)**2*(3-2*clamp(t))
const mix=(a,b,k)=>({x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k})
const cyan='#57faff',gold='#ffbe29',ink='#1a1747',white='#ffffed'
const tau=2*Math.PI

// 3D 用每一笔命中的时间，平面战场按同一份事件顺序排电鞭。
export function sharedCharge(c,t,z,mech,cell,events,at,point){
  if(!z||t<=0||t>=1)return
  const hits=[],team=[]
  for(const [i,e] of events.entries()){
    if(e.type==='bolt')hits.push({e,time:at?.[i]})
    if(e.type==='energy'||e.type==='shield')team.push({e,time:at?.[i]})
  }
  if(!hits.length)return
  hits.forEach((h,i)=>h.time??=.64+.13*i/Math.max(1,hits.length-1))
  const first=hits[0].time,last=hits.at(-1).time
  const q=t/first,reach=ease(q/.33),release=ease((q-.69)/.17)
  const base=cell(-.275,.76),core=mech(0,.55)
  const side=base.x>=core.x?1:-1
  c.save()
  c.lineCap='round';c.lineJoin='round'
  c.globalAlpha*=1-ease((t-.926)/.074)
  const stroke=(color,w)=>{c.strokeStyle=color;c.lineWidth=w*z;c.stroke()}
  function arc(a,b,lift,color,power=1){
    c.beginPath();c.moveTo(a.x,a.y)
    for(let j=1;j<=16;j++){
      const u=j/16,p=mix(a,b,u)
      const jitter=.047*Math.sin(j*23+t*171)*Math.sin(Math.PI*u)
      c.lineTo(p.x,p.y+z*(lift*4*u*(1-u)+jitter*power))
    }
    stroke(ink,.058);stroke(color,.038);stroke(white,.011)
  }
  function flash(p,r,color){
    c.save();c.translate(p.x,p.y)
    for(let i=0;i<10;i++){
      c.rotate(tau/10)
      c.beginPath();c.moveTo(.22*r,0);c.lineTo(r*(i%2?.64:1),0)
      stroke(color,.026);stroke(white,.009)
    }
    c.restore()
  }
  // 两根扁带分别接在原画电瓶的两极，沿带传递电流。
  if(release<1){
    for(const s of [-1,1]){
      const a=mech(.144*s,.55),b=cell(-.268+.055*s,.803+.036*s)
      const p=mix(a,b,reach*(1-release))
      p.y-=.28*z*Math.sin(Math.PI*reach)
      const lift=s===side?-.14:.27
      c.beginPath();c.moveTo(a.x,a.y)
      c.quadraticCurveTo((p.x+a.x)/2,(p.y+a.y)/2+2*lift*z*reach,p.x,p.y)
      stroke(ink,.081);stroke('#6965ef',.059);stroke(cyan,.018)
      if(reach===1)arc(p,a,lift,cyan)
      c.save();c.translate(p.x,p.y);c.scale(z*side,z)
      c.rotate(s===side?.89:-.78)
      c.fillStyle=gold
      for(const y of [-.04,.018])c.fillRect(.016,y,.069,.022)
      c.fillStyle=ink;c.fillRect(-.103,-.067,.14,.134)
      c.fillStyle='#f4ce52';c.fillRect(-.087,-.051,.107,.102)
      c.fillStyle=ink;c.fillRect(-.064,-.03,.025,.06)
      c.restore()
    }
    if(q>.32)flash(base,z*(.066+.054*Math.sin(q*35)**2),gold)
  }
  if(q>.32&&t<last){
    for(const s of [-1,1]){
      const eye=mech(.06*s,.705)
      c.save();c.shadowBlur=.08*z;c.shadowColor=cyan
      c.beginPath();c.moveTo(eye.x-.038*z*s,eye.y+.011*z);c.lineTo(eye.x+.034*z*s,eye.y-.016*z)
      stroke(cyan,.047);stroke(white,.018);c.restore()
    }
  }
  for(const [i,h] of hits.entries()){
    const b=point(h.e),u=t-h.time
    if(!b||u<-.103||u>.092)continue
    const s=i%2?1:-1,a=mech(-side*.269*s,.47)
    // 同一根鞭从上一个落点扫向下一个落点，不叠画第三根鞭。
    const prev=hits[i-2],next=hits[i+2]
    if((!prev||prev.time<t)&&u<=(next?0:.035)){
      const start=prev?.time??h.time-.103
      const p=mix(prev?point(prev.e)??a:a,b,ease((t-start)/(h.time-start||.001)))
      arc(a,p,s*(.39+.075*Math.sin(u*30)),cyan)
    }
    if(u>=0)flash(b,z*.48*(1-u/.092),'#859aff')
  }
  // 回流汇入电瓶，再分给实际获得能量的队员。护盾只认 shield 记录。
  if(t>last){
    const flow=ease((t-last)/.087)
    for(const h of hits){
      const p=point(h.e)
      if(p&&flow<1)arc(mix(p,base,ease((flow-.25)/.75)),mix(p,base,flow),-.16,gold)
    }
    for(const {e,time} of team){
      if(t<(time??last))continue
      const p=point(e)
      if(!p)continue
      if(e.type==='shield'){
        c.save();c.translate(p.x,p.y);c.scale(z,z)
        const r=.56*ease((t-last)/.088)
        c.beginPath()
        for(let i=0;i<6;i++)c.lineTo(r*Math.sin(i*tau/6),r*Math.cos(i*tau/6))
        c.closePath();c.fillStyle='#37dfff26';c.fill()
        c.strokeStyle='#1788ff';c.lineWidth=.055;c.stroke()
        c.strokeStyle=cyan;c.lineWidth=.021;c.stroke();c.restore()
      }else{
        const k=ease((t-last-.035)/.122)
        if(k>0&&k<1)arc(base,mix(base,p,k),.21*(1-k),gold)
        c.save();c.translate(p.x,p.y-.72*z);c.scale(z,z)
        c.fillStyle=ink;c.fillRect(-.249,-.113,.498,.226)
        c.fillStyle=gold;c.fillRect(.243,-.052,.044,.104)
        c.strokeStyle=gold;c.lineWidth=.018;c.strokeRect(-.238,-.105,.476,.21)
        for(let j=0;j<4;j++){
          c.fillStyle=j<4*k?'#ffed68':'#454362'
          c.fillRect(-.211+j*.108,-.073,.091,.146)
        }
        c.restore()
      }
    }
  }
  c.restore()
}
