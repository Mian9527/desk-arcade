'use strict'
const Wheel=(()=>{
  const colors=[['青瓷','#78baaa'],['霁蓝','#3065a6'],['胭脂','#b74750'],['蜜蜡','#e29a38'],['月白','#e0e6dd'],['紫金','#694056']]
  // Cubic interpolation keeps the meridian smooth through all measured rings.
  function radius(r,t){
    const i=Math.floor(t),f=t-i
    const a=r[Math.max(0,i-1)],b=r[i],c=r[Math.min(12,i+1)],d=r[Math.min(12,i+2)]
    return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))
  }
  function draw(canvas,s,row,time=0,mini=false){
    const c=canvas.getContext('2d'),o=Pottery.orders[s.id],top=261-o.h
    const glaze=s.glaze>=0,base=glaze?colors[s.glaze][1]:'#c26b47'
    const tau=Math.PI*2
    c.setTransform(canvas.width/320,0,0,canvas.width/320,canvas.width/2,0)
    c.clearRect(-160,0,320,320)
    function oval(x,y,w,h,color,stroke){
      c.beginPath()
      c.ellipse(x,y,w,h,0,0,tau)
      if(color){c.fillStyle=color;c.fill()}
      if(stroke){c.strokeStyle=stroke;c.stroke()}
    }
    function ramp(x,y,X,Y,stops){
      const g=c.createLinearGradient(x,y,X,Y)
      for(const [p,color] of stops)g.addColorStop(p,color)
      return g
    }
    c.lineWidth=1
    if(!mini){
      // Moon window and ink-wash ridges behind the wheel
      c.save()
      oval(0,127,139,139,ramp(0,0,0,242,[[0,'#528384'],[.58,'#e4d3a1'],[1,'#6c9780']]),'#bd9161')
      c.clip()
      oval(-77,52,26,26,'#fff0bd')
      for(let k=0;k<4;k++){
        c.beginPath();c.moveTo(-160,280)
        for(let x=-160;x<=160;x++)c.lineTo(x,102+k*32+20*Math.sin(.026*x+k*7)+8*Math.cos(x*.08+k)+1.2*Math.sin(x*.64))
        c.lineTo(160,280);c.fillStyle=['#80a59caa','#597e77bb','#31595acc','#113940dd'][k];c.fill()
      }
      for(let i=0;i<4;i++){
        c.save()
        c.translate(90+i*18,0);c.rotate(.24-i*.06)
        c.fillStyle='#153b38a6';c.fillRect(0,-80,4,320)
        for(let j=0;j<4;j++){
          c.translate(0,44)
          for(let k=0;k<4;k++){
            c.rotate(.7);oval(14,0,15,1.9,'#193f36a6')
          }
        }
        c.restore()
      }
      c.restore()
      c.fillStyle=ramp(0,241,0,320,[[0,'#71432e'],[1,'#28191b']])
      c.fillRect(-160,241,320,79)
      for(let i=0;i<48;i++){
        c.fillStyle='#ffc88c12';c.fillRect(-160,243+i*1.6,320,.4)
      }
    }
    oval(0,286,146,29,'#120e0eca')
    for(let y=281;y>=265;y--)oval(0,y,141,29,y===277?'#d69959':y>272?'#43261b':'#875036')
    oval(0,264,141,29,ramp(-132,0,139,0,[[0,'#edbd76'],[.45,'#bf854c'],[1,'#90502e']]),'#ffcb83')
    c.lineWidth=.6
    for(let r=35;r<140;r+=5)oval(0,264,r,r*.205,null,r%10?'#61301f80':'#ffe9b080')
    for(let i=0;i<8;i++)oval(132*Math.cos(time+i*tau/8),264+27*Math.sin(time+i*tau/8),2,.75,'#47291d')
    oval(4,264,s.r[12]+10,14,'#3b1c16a8')
    // Draw narrow rings back to front, matching the light to the local tangent.
    const steps=mini?92:Math.ceil(o.h*1.45)
    for(let i=steps;i>=0;i--){
      const v=i/steps,y=top+o.h*v,r=radius(s.r,12*v)
      const slope=(radius(s.r,Math.min(12,12*v+.1))-r)*120/o.h
      const shine=.26+.028*Math.sin(14*v+time)+.012*Math.sin(y*2.3)
      const g=ramp(-r,0,r,0,[[0,'#35141388'],[.07,'#ffe1bb33'],[shine-.04,'#fff6d431'],[shine,glaze?'#fffdebd6':'#ffefcb78'],[shine+.065,'#fff3da42'],[.49,'#ffd9b411'],[.84,'#170e19a6'],[.94,'#24112280'],[1,'#ffe2b631']])
      // A shallow front arc gives each lathe groove the same perspective as the rim.
      const ring=(fill)=>{
        c.fillStyle=fill;c.fill()
      }
      c.beginPath();c.moveTo(-r,y);c.lineTo(r,y);c.lineTo(r,y+2)
      c.bezierCurveTo(r*.66,y+2+r*.135,-r*.66,y+2+r*.135,-r,y+2);c.closePath()
      ring(base);ring(g)
      const light=.24*Math.tanh(slope)+.055*Math.sin(y*1.83+Math.sin(y*.21)+.5*Math.sin(time))-.33*Math.pow(v,10)
      c.globalAlpha=Math.abs(light)
      ring(light>0?'#fff6cc':'#180f18');c.globalAlpha=1
      if(glaze&&(i===5||i===8||i===steps-8))ring('#ffd58ba8')
    }
    const lip=s.r[0]
    oval(0,top,lip,lip*.108+1,base,'#ffdeb0')
    oval(0,top,lip-5,lip*.09,ramp(0,top-lip*.08,0,top+lip*.09,[[0,base],[1,'#1d1014']]))
    if(!s.rim)for(let i=0;i<36;i++){
      const a=i*tau/36+time
      oval((lip-2)*Math.cos(a),top+lip*.105*Math.sin(a),2+i%3,1.4,base)
    }
    if(mini)return
    if(o.r&&!glaze){
      c.setLineDash([4,3]);c.lineWidth=1.6
      for(const sign of [-1,1]){
        c.beginPath()
        for(let i=0;i<=120;i++)c.lineTo(sign*radius(o.r,i/10),top+o.h*i/120)
        c.strokeStyle='#432817';c.lineWidth=2.7;c.stroke()
        c.strokeStyle='#ffe682';c.lineWidth=1.6;c.stroke()
      }
      c.setLineDash([])
    }
    if(!glaze&&!s.rim){
      for(let i=0;i<=12;i++){
        const y=top+i*o.h/12
        c.fillStyle=i===row?'white':'#faf5d590'
        c.fillRect(-144,y,i===row?18:8,1)
        c.fillRect(144,y,i===row?-18:-8,1)
      }
      const y=top+row*o.h/12
      c.lineWidth=1
      oval(0,y,s.r[row],s.r[row]*.103,null,'#ffffffb0')
      for(const sign of [-1,1])oval(sign*s.r[row],y,4,4,'#fff','#6d3c29')
    }
  }
  return {draw,colors}
})()
