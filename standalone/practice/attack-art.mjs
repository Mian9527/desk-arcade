// q 从起手走到命中，rest 从命中走到收招。位移以角色高度为单位。
const tau=2*Math.PI
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}
const beat=(t,a,b)=>Math.sin(Math.PI*clamp((t-a)/(b-a)))
export function gesture(shape,q,rest){
  const wind=beat(q,0,.5),swing=beat(q,.24,.87),hit=ease((q-.48)/.52)*(1-ease(rest/.78))
  const snap=beat(q,.31,.68),shake=Math.sin(q*34)*wind
  // 前移、升高、前倾、转肩
  switch(shape){
    case 'halberd':return [.21*hit-.08*wind,-.065*wind,.17*hit,.2*wind]
    case 'bow':return [.05*swing,.13*swing,-.16*swing+.08*wind,.24*wind]
    case 'talisman':return [-.05*wind,.03*hit,.21*wind-.17*snap,-.4*wind]
    case 'scissors':return [.28*hit-.09*wind,-.09*wind+.1*swing,.27*hit,.83*(swing-wind)]
    case 'hoop':return [.12*snap-.08*wind,-.1*wind+.055*snap,.17*snap-.1*wind,.12*wind]
    case 'glove':return [.2*hit,-.14*wind+.16*hit,.25*wind-.19*hit,.72*(hit-wind)]
    case 'orbit':return [0,.17*swing+.08*hit,-.13*swing,.43*wind]
    case 'pump':return [.32*hit-.1*wind,-.09*wind,.59*hit-.22*wind,.05*hit]
    case 'antenna':return [.037*shake,.015*shake,.09*shake,.2*shake]
    case 'gramophone':return [.09*swing,.12*beat(q,0,.38)+.06*swing,-.16*wind+.23*snap,.23*swing]
    case 'buckle':return [.25*hit-.09*wind,.02*hit,.15*hit,.48*(hit-wind)]
    case 'pan':return [.068*snap,-.06*wind+.04*snap,-.12*wind+.23*snap,.04*snap]
    case 'slate':return [.07*snap,.1*wind-.05*snap,-.24*wind+.23*snap,.15*wind]
    case 'clock':return [.025*shake,.04*wind,.12*shake+.18*snap,.07*shake]
    case 'keyboard':return [.18*hit,.08*swing,.21*hit,.37*(wind-hit)]
    case 'rocket':return [-.14*snap,.18*swing,-.26*snap,.6*wind]
    case 'scoop':return [0,-.12*wind+.19*snap,.09*shake,.17*snap]
    case 'sickle':return [.29*hit,.21*swing-.06*wind,.34*hit,.92*(swing-hit)]
    case 'battery':return [.12*snap,.018*shake,-.2*wind+.24*snap,.55*(wind-snap)]
    case 'skewer':return [.08*snap,.05*wind,.17*snap-.18*wind,.4*snap]
    case 'teapot':return [.15*hit,.07*wind,.41*hit-.08*wind,.15*hit]
    case 'pear':return [.25*hit-.12*wind,.14*swing-.07*hit,.41*hit-.39*wind,.53*hit]
    case 'whistle':return [.07*snap,.065*wind,.23*snap-.13*wind,.1*wind]
    case 'net':return [.11*snap,-.07*wind+.09*snap,.31*snap-.19*wind,.39*wind]
    case 'shield':return [0,.11*snap,.13*shake+.17*snap,.13*shake]
    case 'mixer':return [.04*snap,.05*Math.sin(q*19)*wind,.2*snap,.3*shake]
    case 'film':return [.12*hit,-.03*wind,.23*hit-.2*wind,.25*hit]
    case 'bell':return [-.06*snap,.1*wind,.17*wind-.19*snap,.12*snap]
    case 'key':return [.12*snap,.075*wind-.056*snap,.23*snap,.15*shake]
    case 'weight':return [.09*hit,.32*beat(q,.03,.73)-.065*beat(q,.73,1),.14*hit-.19*wind,.17*swing]
    case 'mirror':return [-.07*snap,.16*swing,.14*wind,.54*swing]
    case 'bulldozer':return [.06*snap,.13*wind-.06*snap,.2*snap+.05*shake,.1*shake]
    case 'barbell':return [.16*hit,-.05*wind,.22*hit,.88*(hit-wind)]
    case 'stamp':return [.08*snap,.04*swing,.18*wind-.21*snap,.34*wind]
    case 'tuningFork':return [.05*snap,.052*beat(q,0,.34)+.09*beat(q,.34,.71),.12*snap,.16*wind]
    case 'beak':return [.29*hit,.12*swing,.51*hit-.25*wind,0]
    case 'piston':return [.24*hit-.06*wind,.09*swing,.14*hit,.18*wind]
    case 'feather':return [.2*hit,.24*swing+.04*hit,.32*hit,.66*swing]
  }
}

const white='#fff8db',gold='#ffd65a',ink='#261b35'
export function accent(c,w,origin,target,q,rest,size,miss,shot){
  if(!origin||!target||!size||rest>=.96)return
  const k=w.shape,col=w.color,dir=target.x<origin.x?-1:1
  const x=(target.x-origin.x)/size,y=(target.y-origin.y)/size
  const s=shot?(shot.x-origin.x)/size:0,h=shot?(shot.y-origin.y)/size:0
  const wind=beat(q,0,.52),rise=ease((q-.33)/.65),r=Math.sqrt(rest)
  c.save()
  c.transform(size,0,0,size,origin.x,origin.y)
  c.globalAlpha*=clamp((.96-rest)*2.1)
  c.lineJoin=c.lineCap='round'
  function line(color,width,...p){
    c.beginPath();c.moveTo(p[0],p[1])
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  function oval(a,b,rx,ry,color,width=0,angle=0){
    c.beginPath();c.ellipse(a,b,rx,ry,angle,0,tau)
    if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
    else{c.fillStyle=color;c.fill()}
  }
  function arc(a,b,rad,start,span,color,width){
    c.beginPath();c.arc(a,b,rad,start,start+span)
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  function spark(a,b,d,color=gold){
    line(color,.012,a-d,b,a+d,b);line(white,.016,a,b-d,a,b+d)
  }
  function ticks(a,b,d,phase){
    for(let i=0;i<12;i++){
      const u=i*tau/12+phase,dx=d*Math.cos(u),dy=d*Math.sin(u)
      line(i%3?col:white,i%3?.012:.023,a+dx*.74,b+dy*.74,a+dx,b+dy)
    }
  }
  function heart(a,b,d){
    c.beginPath();c.moveTo(a,b+d)
    for(const f of [-1,1]){
      c.bezierCurveTo(a+f*1.7*d,b-.17*d,a+f*.45*d,b-1.4*d,a,b-.4*d)
      c.lineTo(a,b+d)
    }
    c.fillStyle='#ff4495';c.fill();c.strokeStyle=white;c.lineWidth=.009;c.stroke()
  }
  const burst=!miss&&rest>0
  if(w.melee){
    const t=ease((q-.38)/.62),a=x*t,b=y*t
    const charge=(wind+.22*rise)*(1-r)
    if(miss)c.globalAlpha*=1-t
    switch(k){
      case 'halberd':
        for(const f of [-1,1]){
          const start=f*.225-.19
          oval(start,0,.11*charge,.09*charge,gold,.018)
          if(t){
            const u=start+(x-start)*t,v=b+f*.13*Math.sin(Math.PI*t)
            line('#ab5224',.066,start,0,u,v);line(gold,.046,start,0,u,v)
            line(white,.015,start,0,u,v)
            arc(u,v,.115,3*q+f*1.5,Math.PI,gold,.032)
          }
        }
        if(burst)ticks(x,y,.18+r*.24,0)
        break
      case 'scissors':
        for(let i=0;i<4;i++)arc(0,0,.13*wind,q*8+i*1.57,1,col,.019)
        if(t)for(const f of [-1,1]){
          const d=ease((q-(f>0?.5:.68))/.31)
          if(!d)continue
          const u=x+dir*(d-.5)*.68,v=y+f*(d-.5)*.56
          line('#6526b1',.067,x-dir*.34,y-f*.28,u,v)
          line(white,.028,x-dir*.34,y-f*.28,u,v)
          spark(u,v,.07,col)
        }
        break
      case 'glove':case 'pear':case 'buckle':case 'piston':
        {
          const hook=k==='glove',smash=k==='pear',jet=k==='buckle'
          const bend=hook?.36:smash?-.43:0
          if(hook)for(let i=0;i<3;i++)arc(0,0,.09+charge*.075,q*7+i*2,.98,col,.018)
          else if(smash)for(const f of [-1,1])arc(0,0,.12+charge*.064,f*1.57+q*3,2.2,'#ff5e39',.027)
          else if(jet)for(const f of [-1,1])line(col,.025,-.25*dir*charge,f*.1,-.1*dir,f*.052,0,f*.07)
          else for(let i=0;i<3;i++)oval(-dir*i*.043,0,.05,.07+charge*.037,col,.014)
          if(!t)break
          const tail=Math.max(0,t-(jet?.72:.42)*(1-r))
          for(const f of [-1,0,1]){
            const offset=f*.062
            c.beginPath();c.moveTo(x*tail,y*tail+bend*Math.sin(tail*Math.PI)+offset)
            for(let i=1;i<=14;i++){
              const u=tail+(t-tail)*i/14
              c.lineTo(x*u,y*u+bend*Math.sin(u*Math.PI)+offset)
            }
            c.strokeStyle=f?col:white;c.lineWidth=f?.027:.044;c.stroke()
          }
          const v=b+bend*Math.sin(t*Math.PI)
          if(jet||k==='piston'){
            for(let i=1;i<=4;i++)oval(a-(a*.13*i),v*(1-.13*i),.032,.105-i*.008,jet?'#57eaff':gold,.017,Math.atan2(y,x))
            if(jet)for(const f of [-1,1])line(white,.022,a-.21*dir,v+f*.08,a,v)
          }
          if(smash&&burst)for(let i=0;i<3;i++)oval(x,y+.11+i*.066,.14+r*.32,.05,col,.016)
          if(hook)arc(a,v,.125,Math.PI*(dir<0?.6:-.4),2.2,'#ff9359',.039)
          spark(a,v,.1+r*.08,col)
        }
        break
      case 'pump':
        for(const f of [-1,1])for(let i=0;i<3;i++){
          const d=.19+i*.061
          line(white,.019,-dir*.12,f*d,-dir*(.17+wind*.16+t*.23),f*(d+.09),-dir*(.24+wind*.14+t*.25),f*d)
        }
        if(t)arc(a,b,.23,dir>0?-1.2:1.94,2.4,col,.046)
        if(burst)oval(x,y,.13+r*.32,.24+r*.22,white,.019)
        break
      case 'keyboard':
        for(let i=0;i<3;i++){
          const u=clamp(t*1.23-i*.105),d=.082+.084*u
          const bx=x*u,by=y*u+(i-1)*.168
          oval(bx,by,d,d*.53,ink);oval(bx,by,d-.013,d*.53-.013,i===1?'#ff708c':col)
          for(const f of [-1,0,1])oval(bx+d*f*.4,by,.015,.015,white)
        }
        break
      case 'sickle':
        for(let i=0;i<3;i++){
          const v=i*.092-.092
          oval(v,-.04,.028,.04,col,0,(i-1)*.54)
          if(t){
            const u=x-dir*.25+dir*t*.43
            c.beginPath();c.moveTo(x-dir*.25,y+v+.24)
            c.quadraticCurveTo(u,y+v+.24-.12*t,u,y+v+.24-.49*t)
            c.strokeStyle='#7f29ac';c.lineWidth=.049;c.stroke()
            c.strokeStyle='#ffd9ff';c.lineWidth=.02;c.stroke()
          }
        }
        break
      case 'teapot':
        for(let i=0;i<11;i++){
          const p=(q*2+i/11)%1,d=(.046+.115*p)*(1-rest)
          oval(a*p,b*p-.083*Math.sin(p*9+q*12)-wind*.17*p,d,d*.8,'#f9ffffbd')
          arc(a*p,b*p-.083*Math.sin(p*9+q*12)-wind*.17*p,d,.3,2,col,.009)
        }
        break
      case 'film':
        for(let i=0;i<3;i++)arc(0,0,.06+wind*.1+i*.03,dir>0?-.69:2.45,1.38,gold,.012)
        if(t){
          line(col,.063,0,0,a,b);line(white,.017,0,0,a,b)
          for(const f of [-1,1]){
            const v=y+f*(.41-.3*t)
            line(ink,.086,x-.31,v,x+.31,v)
            for(let i=-3;i<=3;i++)line(white,.018,x+i*.084-.019,v+.022,x+i*.084+.019,v-.022)
          }
        }
        break
      case 'weight':
        oval(0,.045+wind*.16,.21+wind*.09,.049,'#19142e88')
        oval(0,0,.18+wind*.12,.043,white,.018)
        if(q>.67)for(let i=0;i<4;i++){
          const p=clamp((q-.67)*4-i*.1)
          oval(x*p,y*p,.12+.21*p,.041+.05*p,i%2?col:white,.021)
          for(const f of [-1,1])line(ink,.016,x*p,y*p,x*p+f*.091,y*p-.041,x*p+f*.19,y*p+.02)
        }
        break
      case 'barbell':
        for(const f of [-1,1]){
          const u=f*.25-.23
          arc(u,0,.13,q*5,Math.PI,col,.023)
          if(t){
            c.beginPath();c.moveTo(u,0)
            c.quadraticCurveTo(a*.48,b*.5+f*.33,a,b)
            c.strokeStyle=col;c.lineWidth=.048;c.stroke()
            c.strokeStyle=white;c.lineWidth=.016;c.stroke()
          }
        }
        break
      case 'beak':
        for(const f of [-1,1])line(gold,.027,0,f*.05,a+dir*.1,b+f*.084*wind)
        if(t)spark(a,b,.073,gold)
        break
      case 'feather':
        for(const f of [-1,1]){
          arc(0,0,.13+wind*.08,q*7+f*1.57,1.9,white,.029)
          if(t)for(let i=0;i<3;i++)oval(a-.082*dir*i,b+f*(i*.058+.042),.12,.034,i===1?gold:white,0,f*.61)
        }
        break
    }
    c.restore()
    return
  }


  // 远程特效跟随投射物的实际屏幕位置，命中火花只在落点出现。
  const d=wind*.11+.04
  switch(k){
    case 'bow':
      heart(0,-.065,d*.61)
      if(shot)for(let i=1;i<=3;i++)heart(s-dir*.096*i,h+.067*Math.sin(q*17+i),.063-.012*i)
      if(burst)heart(x,y,.15+.21*r)
      break
    case 'talisman':
      if(q<.52)ticks(0,0,d+.04,q*5)
      for(let i=0;i<15;i++){
        const a=i*2.4+q*10,u=i/15
        oval(s-dir*.31*u+.063*Math.cos(a),h+(.035+u*.07)*Math.sin(a),.018,.012,i%2?gold:white)
      }
      if(burst)ticks(x,y,.16+.24*r,-rest)
      break
    case 'hoop':
      for(const f of [-1,1]){
        if(shot)line(white,.015,s-dir*.34,h+f*.09,s-dir*.12,h+f*.155,s,h+f*.15)
        else if(!rest)arc(0,0,.18+d*.36,1.6*f+q,1.13,col,.02)
        if(burst)arc(x,y,.16+r*.18,rest*5+1.58*f,1.85,white,.026)
      }
      break
    case 'orbit':case 'mirror':case 'rocket':
      for(const f of [-1,1]){
        const u=q*8+f*1.57,rad=.17+.06*wind
        if(q<.63){
          oval(0,0,rad,.068,col,.012,u*.42)
          spark(rad*Math.cos(u),.09*Math.sin(u),.041,white)
        }
        if(shot){
          if(k==='rocket'){
            const p=h+f*.05
            line(col,.034,s,p,s-dir*.39,p+.018*f,s-dir*.52,p+.054*f)
          }else if(k==='mirror')spark(s+.16*Math.cos(u),h+.16*Math.sin(u),.055)
          else oval(s,h,.206,.089,col,.012,f*q*4)
        }
        if(burst)oval(x,y,.17+r*.29,.076,col,.019,f*(r+1))
      }
      break
    case 'antenna':
      for(let i=0;i<8;i++){
        const a=q*50+i*7,dx=Math.sin(a)*.088
        line([white,'#66faff','#ff69ac'][i%3],.018,s+dx-.13,h+i*.029-.103,s+dx+.075,h+i*.029-.103)
        if(burst)line(i%2?col:white,.031,x+dx-r*.27,y+(i-4)*.054,x+dx+r*.27,y+(i-4)*.054)
      }
      break
    case 'gramophone':
      for(let i=0;i<3;i++){
        const radius=.07+(i*.09+q*.45)%.26
        if(!rest)arc(0,0,radius,dir>0?-.74:2.4,1.48,col,.014)
        if(shot)arc(s,h,.16+.026*i,q*9+i*2,1.2,white,.012)
        if(burst)arc(x,y,radius+.12*r,i*2+rest,1.52,col,.018)
      }
      break
    case 'slate':
      if(!rest){
        const angle=-.4*(1-ease(q/.45))
        const bx=-.18,by=.045
        for(let i=0;i<8;i++)line(i%2?ink:white,.036,bx+.06*i,by+angle*.06*i,bx+.06*(i+1),by+angle*.06*(i+1))
      }
      if(shot)for(let i=1;i<=4;i++){
        const dx=s-dir*i*.083,dy=h+.06*Math.sin(i+q*8)
        line(ink,.12,dx,dy,dx-dir*.09,dy);line(i%2?gold:white,.075,dx,dy,dx-dir*.066,dy)
      }
      if(burst)for(const f of [-1,1])for(const g of [-1,1])line(col,.021,x+f*.21,y+g*.12,x+f*.21,y+g*.21,x+f*.12,y+g*.21)
      break
    case 'clock':case 'bell':
      if(q<.68){
        ticks(0,0,k==='bell'?.15:.205,q*.5)
        if(k==='clock')line('#ff485d',.026,0,0,.18*Math.cos(q*13),.18*Math.sin(q*13))
        else for(let i=0;i<2;i++)oval(0,0,.14+(q+i*.17)%.3,.14+(q+i*.17)%.3,'#ffdd82bd',.014)
      }
      if(shot)for(const f of [-1,1])arc(s,h,.22,1.58*f+q*5,1.04,col,.019)
      if(burst)ticks(x,y,.18+r*.28,k==='clock'?rest*2:0)
      break
    case 'scoop':
      if(!burst){
        for(let i=0;i<6;i++)arc(s,h,.1+d*.39,i*1.05+q,.5,col,.018)
      }else for(let i=0;i<7;i++){
        const a=tau*i/7
        for(let j=0;j<3;j++)oval(x+Math.cos(a)*r*.4+.035*Math.cos(2*j),y+Math.sin(a)*r*.4+.032*Math.sin(2*j),.045,.04,j?white:gold)
      }
      break
    case 'battery':
      for(const f of [-1,1]){
        const dx=shot?s:0,dy=shot?h:0
        line(col,.018,0,0,dx*.28,dy*.28+.07*f,dx*.45,dy*.45-.064*f,dx*.61,dy*.61+.11*f,dx,dy)
        if(!shot&&!burst)arc(0,0,.15,q*12+f*1.6,2.32,white,.022)
        if(burst)line(white,.021,x,y,x+f*.14,y-.18*r,x+f*.08,y-.19*r,x+.26*f,y-.37*r)
      }
      break
    case 'skewer':
      for(let i=0;i<12;i++){
        const a=i*2.4+q*18,p=i/12
        oval(s-p*.28*dir,h+.09*Math.sin(a)-p*.11,.048*(1-p)+.013,.022,i%2?'#ff531a':gold,0,a)
        if(burst)oval(x+.35*r*Math.cos(a),y+.29*r*Math.sin(a)-.14*r,.047,.02,i%2?gold:'#ff3911',0,a)
      }
      break
    case 'whistle':
      for(let i=1;i<4;i++){
        if(q<.48)arc(0,0,i*d,dir>0?-.65:2.49,1.3,white,.019)
        if(shot)line(col,.015,s-dir*.17,h+(i-2)*.054,s-dir*.34,h+(i-2)*.08)
      }
      if(burst)for(const f of [-1,1])line(col,.045,x-.19,y+.19*f,x+.19,y-.19*f)
      break
    case 'net':
      if(!rest)for(let i=-2;i<=2;i++){
        const a=s+i*.065,b=h+.14
        line(white,.012,a,h,a-.032,h+.073,s+i*.046,b)
        line(white,.01,a,h,a+.032,h+.073,s+i*.046,b)
      }
      if(burst){
        oval(x,y+.13*r,.32,.09,col,.034)
        for(let i=-3;i<=3;i++)line(white,.013,x+.095*i,y+.13*r,x+.057*i,y+.13*r+.28)
      }
      break
    case 'shield':
      for(let i=-1;i<=1;i++){
        const a=i*.088
        if(!rest)line(ink,.014,a,-.06,a+.034,.01,a,.07)
        if(shot||burst){
          const u=(shot?s:x)+a*(1+3*r),v=(shot?h:y)+.1*Math.sin(i*3+q*9)+r*.14
          line(white,.03,u-.035,v-.035,u,v,u+.045,v-.027)
        }
      }
      break
    case 'mixer':
      for(let i=-3;i<=3;i++){
        const b=.04+.16*Math.abs(Math.sin(q*15+i))
        line([col,'#67ffff','#ffef72'][Math.abs(i)%3],.031,s+i*.05,h+.05,s+i*.05,h-b)
        if(burst)line(col,.027,x+i*.075,y-b*r,x+i*.075,y+b*r)
      }
      break
    case 'key':
      if(q<.45)for(let i=-2;i<=2;i++)line(white,.028,i*.052,-.06*wind,i*.052,.032*wind)
      if(shot)line(col,.023,s-dir*.34,h-.108,s-dir*.34,h,s-dir*.16,h)
      if(burst)line(white,.036,x-dir*.18,y-.12,x-dir*.18,y+.09,x+dir*.15,y+.09,x+dir*.06,y+.01)
      break
    case 'bulldozer':
      for(let i=0;i<9;i++){
        const u=(i-4)*.056,v=.18*Math.sin(q*5+i)
        if(!rest)oval(u,v*wind,.021,.015,i%2?col:ink)
        if(shot)oval(s+u,h+v,.028,.018,'#d27132',0,i+q)
        if(burst)line(ink,.024,x,y,x+.26*r*Math.cos(i),y+.26*r*Math.sin(i))
      }
      break
    case 'stamp':
      if(!rest)for(let i=-1;i<=1;i++)arc(0,0,d,q*12+i*2,1.24,col,.018)
      if(shot)for(let i=1;i<=3;i++)line(white,.011,s-dir*.19,h+i*.051,s-dir*.32,h+i*.043)
      if(burst){
        const u=.2+r*.09
        oval(x,y,u,u,col,.031)
        for(const f of [-1,1])line(col,.044,x-u*.56,y-f*u*.56,x+u*.56,y+f*u*.56)
      }
      break
    case 'tuningFork':
      for(let i=-2;i<=2;i++)line('#9df9eead',.008,0,i*.038,dir*.22,i*.038-.047,dir*.45,i*.038)
      if(shot)spark(s,h+.14,.039)
      if(burst)for(let i=0;i<5;i++)spark(x+r*.36*Math.cos(i*1.26),y+r*.36*Math.sin(i*1.26),.05,col)
      break
  }
  c.restore()
}


// 煎蛋和筷子从 324 × 418 的同一张印刷面拆出，两套棋盘共用落点。
export const riceCut='M88 75 Q85 53 120 43 Q154 17 190 40 Q235 53 194 79 L163 98 L140 100Z'
export const chopCut='M207 61 L235 5 L253 10 L270 19 L246 70 L232 64 L223 71Z'
export function bento(c,from,to,q,rest,z,miss,art){
  if(!from||!to||!z||rest>=.67)return
  const side=from.x<=to.x?1:-1,grip=ease(q/.25),lift=ease((q-.2)/.27),t=ease((q-.47)/.53)
  const back=ease((q-.52)/.41)
  const px=from.x+z*side*(.105*lift+.056*beat(q,.34,.56))
  const py=from.y-z*.18*lift
  const x=px+(to.x-px)*t,y=py+(to.y-py)*t-z*(.26*Math.sin(Math.PI*t)+(miss?.46*t:0))
  c.save()
  c.lineCap='round'
  if(rest<.67){
    const dx=from.x+.18*z+(px-from.x-.18*z)*grip*(1-back),dy=from.y+(.014-.18*lift*(1-back))*z
    for(const f of [-1,1]){
      const a=dx+f*z*(.032-.012*grip),b=dx+z*(.056+.06*grip*side+.03*f)
      for(const [col,width] of [[ink,.032],['#ffa928',.021],[white,.006]]){
        c.strokeStyle=col;c.lineWidth=z*width
        c.beginPath();c.moveTo(a,dy);c.lineTo(b,dy-.137*z);c.stroke()
      }
    }
  }
  if(rest<.67){
    c.translate(x,y);c.rotate(side*(tau*t+.15*lift));c.scale(z,z)
    c.globalAlpha*=1-ease((rest-.38)/.29)
    const squash=beat(rest,0,.31)
    c.scale(1+.22*t+.29*squash,1+.4*t-.13*squash)
    if(art)c.drawImage(art,-.168,-.091,.336,.182)
    else{
      c.beginPath();c.ellipse(0,0,.15,.084,-.14,0,tau)
      c.fillStyle=white;c.fill();c.strokeStyle='#813213';c.lineWidth=.012;c.stroke()
      c.beginPath();c.ellipse(0,-.016,.065,.046,0,0,tau);c.fillStyle='#ffad15';c.fill()
    }
  }
  if(rest>0&&!miss){
    for(let i=0;i<7;i++){
      const a=i*tau/7,r=.13+.16*Math.sqrt(rest)
      c.beginPath();c.ellipse(Math.cos(a)*r,Math.sin(a)*r+rest*.105,.027,.013,a,0,tau)
      c.fillStyle=i%2?white:gold;c.fill()
    }
  }
  c.restore()
}

