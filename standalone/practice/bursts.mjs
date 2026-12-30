// 所有道具都以一格为尺度现场绘制。人物保持静态，路径按棋盘在屏幕上的实际朝向计算。
import {drawAttacks,dubWave,dubWord,duang,taiji} from './flat.mjs'
const ink='#1d102d', white='#fffbe4', gold='#ffdb38', orange='#ff8131', mint='#7affce'
const sky='#83ebff', berry='#fa4671', tau=Math.PI*2
const colors={ball:orange,hatchBall:orange,egg:white,chick:gold,whip:gold,grill:orange,
  equalizer:'#ff81de',echo:sky,voice:orange,screen:sky,band:mint,scan:gold,melon:'#ff6584',cat:'#d697ff',corn:gold,
  meadow:'#a0ff64',heal:mint,revive:mint,steam:white,dragon:orange,fist:gold,burst:gold}
const clamp=t=>Math.max(0,Math.min(1,t))

function paint(c,fill,stroke,w){
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
function dot(c,x,y,r,fill,stroke,w=.09){
  c.beginPath();c.arc(x,y,r,0,tau);paint(c,fill,stroke,w)
}
function line(c,color,w,...points){
  c.beginPath();c.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  paint(c,null,color,w)
}
function polygon(c,fill,...points){
  c.beginPath();c.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.closePath();paint(c,fill,ink,.08)
}
function shine(c,x,y,r,fill=white){
  c.save();c.translate(x,y);c.scale(r,r)
  polygon(c,fill,-.73,0,-.17,-.21,0,-1,.17,-.21,.73,0,.17,.2,0,1,-.17,.21)
  c.restore()
}
function chick(c,h){
  c.save();c.translate(0,-h)
  dot(c,0,-.16,.8,gold,ink)
  for(const s of [-1,1]){
    dot(c,.28*s,-.29,.087,ink)
    dot(c,.47*s,-.04,.11,'#ff8056')
  }
  polygon(c,orange,-.19,-.07,0,-.17,.19,-.07,0,.07)
  line(c,orange,.14,-.2,-.99,-.24,-1.15,0,-1.01,.18,-1.17)
  c.restore()
}
function ball(c,kind,q){
  const cracked=kind==='chick'||kind==='hatchBall'&&q>.37
  if(cracked)chick(c,.06+.13*Math.sin(q*Math.PI))
  else c.rotate(q*4)
  if(kind==='egg')c.scale(.78,1)
  c.beginPath()
  if(cracked){
    c.arc(0,0,.95,0,Math.PI)
    for(let j=1;j<7;j++)c.lineTo(-.95+j*1.9/6,j%2?.25:-.03)
    c.closePath()
  }else c.arc(0,0,.95,0,tau)
  const basket=kind==='ball'||kind==='hatchBall'
  paint(c,basket?orange:white,ink,.105)
  if(basket){
    c.save();c.clip()
    line(c,ink,.072,0,-1,0,1)
    if(!cracked)line(c,ink,.072,-1,0,1,0)
    for(const s of [-1,1]){
      c.beginPath();c.moveTo(s*.74,-.84);c.quadraticCurveTo(0,0,s*.74,.84);paint(c,null,ink,.078)
    }
    c.restore()
  }
  if(!cracked)dot(c,-.36,-.4,.17,'#fff9')
}
function slice(c,q){
  c.rotate(-.26+q*.56)
  for(const [r,color] of [[1,'#69dc68'],[.85,'#eff39a'],[.73,berry]]){
    c.beginPath();c.arc(0,-.31,r,0,Math.PI);c.closePath();paint(c,color,r===1?ink:null,.105)
  }
  line(c,ink,.08,-1,-.31,1,-.31)
  for(let i=1;i<=5;i++)dot(c,.48*Math.cos(i*Math.PI/6),-.31+.48*Math.sin(i*Math.PI/6),.058,ink)
  for(const s of [-1,1])dot(c,s*(.21+q*.43),-.52-q*.48,.088,ink,white,.04)
}
function stamp(c,kind,q,col){
  switch(kind){
    case 'ball':case 'egg':case 'chick':case 'hatchBall':return ball(c,kind,q)
    case 'melon':return slice(c,q)
    case 'corn':
      for(let i=0;i<5;i++){
        const a=i*tau/5+q*2
        dot(c,.52*Math.cos(a),.52*Math.sin(a),.46,i%2?white:gold,ink)
      }
      dot(c,0,0,.53,gold);dot(c,-.16,-.13,.3,'#fff2a6')
      break
    case 'cat':case 'slash':
      for(let i=-1;i<=1;i++){
        c.save();c.translate(i*.45,i*.08)
        c.beginPath();c.moveTo(.58,-1);c.quadraticCurveTo(-.34,-.04,-.52,1)
        c.quadraticCurveTo(-.48,-.14,.58,-1);paint(c,white,col,.1)
        c.restore()
      }
      if(kind==='cat'){
        dot(c,-.7,-.46,.23,col,ink)
        for(let j=-1;j<=1;j++)dot(c,-.7+j*.23,-.82+.09*Math.abs(j),.119,white,ink,.045)
      }
      break
    case 'grill':
      c.rotate(-.47)
      line(c,ink,.19,0,-1.18,0,1.15);line(c,white,.10,0,-1.18,0,1.15)
      for(let i=-1;i<=1;i++){
        const y=i*.55
        polygon(c,i===0?'#ffbf40':'#ff7139',-.59,y-.2,.58,y-.24,.47,y+.19,-.52,y+.22)
        line(c,'#972530',.09,-.25,y-.1,.06,y+.07)
      }
      for(const s of [-1,1])shine(c,s*.78,-.76-q*.35,.28,orange)
      break
    case 'whip':case 'battery':
      if(kind==='battery'){
        c.fillStyle=ink;c.fillRect(-.74,-.64,1.45,1.3);c.fillRect(.7,-.28,.22,.62)
        for(let j=-1;j<2;j++){c.fillStyle=j===1?sky:mint;c.fillRect(j*.42-.18,-.49,.32,.99)}
      }
      polygon(c,gold,.39,-1.11,-.11,-.9,-.74,.13,-.09,.13,-.41,1.1,.78,-.24,.13,-.24)
      break
    case 'steam':
      if(kind==='steam'){
        for(let j=0;j<3;j++)dot(c,-.58+j*.57,-.45+Math.cos(j*3+q*3)*.2,.41,white,sky)
      }
      for(let j=0;j<4;j++){
        c.beginPath();c.ellipse(.12*Math.sin(6*q+j*2),.16+j*.36-.55,.94-j*.16,.19,-.13,0,tau)
        paint(c,null,j%2?col:white,.12)
      }
      break
    case 'equalizer':case 'echo':
      if(kind==='echo')for(let j=0;j<3;j++){
        c.beginPath();c.arc(-.7,0,.56+j*.55,-.69,.69);paint(c,null,j%2?white:col,.15)
      }
      else for(let j=-3;j<=3;j++){
        const h=.2+.67*Math.abs(Math.cos(q*5+j*1.31))
        line(c,ink,.29,j*.29,-h,j*.29,h);line(c,j%2?white:col,.16,j*.29,-h,j*.29,h)
      }
      break
    case 'fist':case 'dragon':
      c.rotate(-.29)
      if(kind==='dragon'){
        for(let j=1;j<5;j++)dot(c,Math.cos(q*3+j)*1.06,Math.sin(q*3+j)*1.06,.21,'#ffc17c95',white,.05)
      }else polygon(c,'#82db50',-.32,-.57,.24,-1.13,.92,-1.26,.62,-.66)
      dot(c,0,.13,.77,kind==='dragon'?orange:gold,ink)
      for(let j=-1;j<3;j++)dot(c,(j-.5)*.4,-.37+.1*Math.abs(j-.5),.264,gold,ink)
      dot(c,-.53,.2,.36,orange,ink)
      line(c,white,.09,-.45,-.49,-.21,-.51)
      break
    case 'shield':
      polygon(c,'#289ee4',0,-1,.88,-.68,.77,.28,0,1,-.77,.28,-.88,-.68)
      line(c,white,.16,-.42,-.11,-.13,.23,.45,-.36)
      break
    case 'clock':
      dot(c,0,0,.9,white,ink);dot(c,0,0,.76,null,'#ad62e3',.1)
      line(c,ink,.16,0,-.57,0,0,.5*Math.cos(q*tau),.5*Math.sin(q*tau))
      break
    case 'meadow':case 'revive':case 'heal':
      if(kind==='meadow')for(const s of [-1,1])shine(c,s*.78,-.66,.39,gold)
      for(const color of [ink,col]){
        const w=color===ink?.73:.53
        line(c,color,w,0,-.61,0,.61);line(c,color,w,-.61,0,.61,0)
      }
      break
    default:shine(c,0,0,1.13,gold)
  }
}

// 两种视图共用意象。时间完全来自当前帧，暂停、倒带或静态回看无需另启计时器。
export function drawEight(c,title,x,y,size,t){
  c.save()
  c.translate(x,y)
  c.scale(size,size)
  c.lineCap='round'
  if(title==='篮球风暴'){
    for(let i=0;i<3;i++){
      const a=i*tau/3+t*3
      c.save()
      c.translate(.78*Math.cos(a),.78*Math.sin(a))
      c.scale(.61,.61)
      ball(c,'ball',t)
      c.restore()
    }
  }else if(title==='连续演出'){
    stamp(c,'equalizer',t,colors.equalizer)
  }else if(title==='断带狂暴'){
    for(const s of [-1,1]){
      const d=s*(.12+.43*t)
      line(c,ink,.6,s*1.1,-s*.96,d,-s*.23,d+s*.18,0)
      line(c,berry,.37,s*1.1,-s*.96,d,-s*.23,d+s*.18,0)
    }
    shine(c,0,0,.72,gold)
  }else{
    if(title==='再孵化')ball(c,'chick',t)
    else{
      chick(c,0)
      line(c,ink,.44,-.63,-.3,.63,-.3)
      line(c,sky,.15,-.5,-.3,.5,-.3)
    }
  }
  c.restore()
}

function bracket(c,p,col,strong,z){
  const w=p.w*.46,h=p.h*.459,d=z*(strong?.21:.13)
  c.save();c.translate(p.x,p.y)
  for(const x of [-1,1])for(const y of [-1,1]){
    const ends=[x*(w-d),y*h,x*w,y*h,x*w,y*(h-d)]
    line(c,ink,Math.max(2,z*(strong?.084:.059)),...ends)
    line(c,col,Math.max(1,z*(strong?.052:.029)),...ends)
  }
  if(strong){
    c.translate(-w,0);c.scale(z*.165,z*.165)
    polygon(c,col,-.38,-.8,.64,0,-.38,.8)
  }
  c.restore()
}

function trace(c,a,b,kind,t,z,full,index){
  const q=(t-.035-index*.088)/(full?.61:.55)
  if(q<=0||q>=1.16)return
  const col=colors[kind]||sky
  const progress=clamp(q)
  const lift=Math.min(z*(full?.91:.58),Math.max(0,Math.min(a.y,b.y)-z*.3))
  const thunder=kind==='whip'||kind==='battery'
  const pos=r=>[a.x+(b.x-a.x)*r,a.y+(b.y-a.y)*r-lift*(thunder?0:Math.sin(r*Math.PI))]
  const [x,y]=pos(progress)
  c.save()
  c.globalAlpha*=Math.min(1,progress*9,(1.16-q)*5)
  if(thunder){
    const points=[a.x,a.y]
    for(let i=1;i<=8;i++){
      const wave=Math.sin(i*13.3+q*6)*z*.17
      const [nx,ny]=pos(i*progress/9)
      points.push(nx+wave,ny-wave)
    }
    points.push(x,y)
    line(c,col,.072*z,...points);line(c,white,.025*z,...points)
  }else{
    const tail=[]
    for(let i=7;i>=0;i--)tail.push(...pos(Math.max(0,progress-i*.062)))
    line(c,col+'96',.105*z,...tail)
    line(c,white,.022*z,...tail)
  }
  c.translate(x,y)
  const radius=z*(full?(index?.28:.42):.245)*(1+.13*Math.sin(progress*Math.PI))
  c.scale(radius,radius)
  if(full){
    shine(c,-.95,-.7,.26,col)
    shine(c,.73,.98,.27)
  }
  stamp(c,kind,progress,col)
  c.restore()
}

function tag(c,p,t,z,full){
  const font=Math.min(p.w*.88/Math.max(2,t.label.length*.69),Math.max(12,z*(full?.29:.245)))
  c.save()
  c.font='900 '+font+'px system-ui,"Microsoft YaHei",sans-serif'
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  const y=p.y-p.h*.316
  c.lineWidth=Math.max(3,font*.25)
  c.strokeStyle=ink;c.strokeText(t.label,p.x,y,p.w*.94)
  c.fillStyle=t.damage?(t.out?'#ffcf53':white):t.shield||t.energy?sky:t.stun?gold:mint
  c.fillText(t.label,p.x,y,p.w*.94)
  c.restore()
}

// 主招之外的普攻保留道具与轨迹。数字始终在格内顶部，给下方状态条留出空间。
// 同一段配音在 2D 格子和 3D 立牌上按相同节拍演出。
// 分瓜只在真实命中后展开，回血只跟随日志里的治疗事件。
export function taijiScene(c,kind,a,b,targets,q,z){
  if(!a||!b||q<=0||q>=1)return
  const storm=kind==='taiBolt',rim=storm?'#be78ff':mint
  const travel=clamp((q-.39)/.27),fade=clamp((1-q)/.22)
  c.save()
  c.globalAlpha*=fade
  if(q<.43){
    const u=clamp(q/.31)
    if(storm){
      const path=[b.x,b.y]
      for(let i=1;i<=8;i++){
        const f=u*i/8
        path.push(b.x+(a.x-b.x)*f+(i===8?0:Math.sin(i*17+q*56)*z*.36),b.y+(a.y-b.y)*f)
      }
      line(c,'#7821cf',z*.26,...path);line(c,'#fbe5ff',z*.083,...path)
    }else for(let i=0;i<8;i++){
      const f=clamp(u*1.6-i*.085)
      dot(c,b.x+(a.x-b.x)*f,b.y+(a.y-b.y)*f-z*Math.sin(Math.PI*f),z*.15,sky,white,z*.043)
    }
    taiji(c,a.x,a.y,z*u,q*tau,rim)
  }
  if(q>=.39)for(const [i,p] of targets.entries()){
    const x=a.x+(p.x-a.x)*travel,y=a.y+(p.y-a.y)*travel-z*Math.sin(travel*Math.PI)*(i?-1:1)
    const spin=(i?-1:1)*q*tau
    if(storm){
      const rays=[]
      for(let j=0;j<=24;j++){
        const angle=spin+j*tau/24,r=z*(j%2?1.03:1.47)
        rays.push(x+Math.cos(angle)*r,y+Math.sin(angle)*r)
      }
      line(c,rim,z*.128,...rays)
    }else{
      for(let j=0;j<3;j++){
        c.beginPath();c.ellipse(x,y+z*.53,z*(1+j*.42),z*(.44+j*.17),0,0,tau)
        paint(c,null,j===1?white:rim,z*.075)
      }
    }
    taiji(c,x,y,z*(.89+.24*travel),spin,rim)
  }
  c.restore()
}

export function stuntScene(c,kind,a,b,q,hits,z){
  if(!a||!b||q<=0||q>=1)return
  c.save()
  c.globalAlpha*=clamp((1-q)*6)
  if(kind==='foam'){
    for(let i=0;i<14;i++){
      const t=clamp((q-i*.021)*2.35)
      if(!t)continue
      const x=a.x+(b.x-a.x)*t+Math.sin(i*2.4)*z*t
      const y=a.y+(b.y-a.y)*t-z*(1.1*Math.sin(t*Math.PI)+.55*Math.cos(i*3.1)*t)
      const r=z*(.12+.14*Math.sin(i+q*5)**2)
      dot(c,x,y,r,'#8feeffaa',white,z*.045)
      dot(c,x-.31*r,y-.32*r,r*.22,white)
    }
    if(q>.35){
      const wave=clamp((q-.35)/.33)
      for(let i=-1;i<=1;i++){
        c.save()
        c.translate(b.x+i*.29*z,b.y-z*.58)
        c.rotate(.25*i+.26*Math.sin(21*q))
        c.scale(z*wave,z*wave)
        c.beginPath();c.moveTo(-.26,.23)
        c.quadraticCurveTo(-.38,-.32,.31,-.69)
        c.quadraticCurveTo(.08,-.26,.31,.15)
        c.closePath();paint(c,ink,gold,.045)
        line(c,sky,.045,-.13,-.14,.04,-.23)
        c.restore()
      }
    }
    if(q>.52)for(const p of [a,b]){
      dot(c,p.x,p.y,z*(1.2+.2*Math.sin(q*14)),null,gold,z*.065)
      shine(c,p.x+z*.86,p.y-z*.7,z*.29,white)
    }
  }else{
    c.save();c.translate(b.x-z*1.5,b.y-.54*z);c.scale(z,z)
    c.fillStyle=ink;c.fillRect(-.85,-.34,1.7,1.03)
    c.save();c.translate(-.85,-.34);c.rotate(-.52*(1-clamp(q*3)))
    c.fillStyle=ink;c.fillRect(0,-.31,1.7,.32)
    for(let i=0;i<4;i++)line(c,white,.12,.07+.4*i,-.05,.23+.4*i,-.26)
    c.restore()
    dubWord(c,{x:0,y:.19},hits.length>1?'第 2 条':'第 1 条',.43,white)
    c.restore()
    for(const hit of hits)duang(c,hit.p,hit.age,z*.88)
  }
  c.restore()
}

export function marketScene(c,kind,origin,fruit,healed,q,size){
  if(!origin||q<=0||q>=1)return
  c.save()
  c.globalAlpha*=clamp((1-q)*7)
  const tag=(value,color)=>dubWord(c,origin,value,size*.83,color,-.08)
  if(kind==='split')tag(q<.58?'保熟吗？':'保熟！',q<.58?white:gold)
  if(kind==='share')tag(healed.length?'开吃！':'生瓜蛋子！',mint)
  if(kind==='weigh'){
    c.save()
    c.translate(origin.x,origin.y)
    c.scale(size,size)
    c.fillStyle=ink;c.fillRect(-1.23,-.86,2.46,.95)
    c.fillStyle='#c6efff';c.fillRect(-1.4,-.04,2.8,.18)
    dubWord(c,{x:0,y:-.4},q<.46?'15斤':'少秤！',.7,q<.46?mint:gold)
    const drop=clamp((q-.43)*3.4)
    c.translate(.84*drop,.32+drop*1.12)
    c.rotate(drop*1.3)
    line(c,berry,.25,-.29,-.16,-.29,.36,.29,.36,.29,-.16)
    for(const x of [-.29,.29])line(c,white,.25,x,-.16,x,-.02)
    c.restore()
  }
  for(const {p,age} of fruit){
    if(!p||age<0||age>=1)continue
    c.save()
    c.translate(p.x,p.y)
    c.globalAlpha*=clamp(2*(1-age))
    if(kind==='split'||kind==='share'){
      for(const k of [-1,1]){
        c.save()
        c.translate(k*size*(.28+age*.95),size*(age*age-.52*age))
        c.rotate(-k*(1.57+age*1.7))
        c.scale(size*.77,size*.77)
        slice(c,age)
        c.restore()
      }
    }else{
      for(let i=0;i<3;i++)dot(c,0,0,size*(.25+.2*i+age*.72),null,i===1?gold:mint,size*.048)
    }
    c.restore()
  }
  for(const p of healed){
    c.save();c.translate(p.x,p.y);c.scale(size*.64,size*.64);slice(c,q);c.restore()
  }
  c.restore()
}

export function dubScene(c,kind,t,singer,mate,targets,size){
  if(!singer||t<=0||t>=1)return
  const cyan='#5deaff',pink='#ff98cf',beat=Math.min(4,Math.floor(t*5))
  const say=(p,text,color=cyan,k=1)=>{
    if(p)dubWord(c,{x:p.x,y:p.y-size*(.22+.19*Math.sin(5*t*Math.PI)**2)},text,size*k,color,-.09)
  }
  c.save()
  c.globalAlpha*=clamp((1-t)*8)
  const dest=targets[0]
  if(kind==='pitch'&&dest){
    dubWave(c,singer,dest,clamp(t*1.5),size,cyan)
    if(t<.42)say(singer,'我来配！',cyan,.84)
    else say(dest,['啊','啊↗','啊↘','啊！'][Math.floor((t-.42)*6.8)],beat%2?pink:gold,1+.23*Math.sin(t*32))
  }else if(kind==='rewind'){
    for(const p of targets)say(p,'◀◀',cyan,.77+.19*Math.sin(18*t))
  }else if(kind==='snap'){
    const q=t*5-beat
    say(singer,'啪！',q<.5?cyan:pink,.88+.34*Math.sin(q*Math.PI))
    if(mate)dubWave(c,mate,singer,q,size,pink)
  }else if(kind==='whistle'){
    if(mate&&t<.36)say(mate,'嘀！',gold)
    else{
      say(singer,'嘀嘀！')
      for(const p of targets)dubWave(c,singer,p,clamp((t-.36)*2.5),size,cyan)
    }
  }else if(kind==='knock'){
    if(t<.4)say(mate,'咚！',mint)
    else if(dest){
      dubWave(c,singer,dest,clamp((t-.4)*3),size,mint)
      say(singer,t<.65?'咚——':'熟了！',gold)
    }
  }else if(kind==='stereo'&&mate){
    const [left,right]=singer.x<=mate.x?[singer,mate]:[mate,singer]
    const side=Math.floor(t*4)%2
    say(left,'L 啊',cyan,side?.62:1.06)
    say(right,'R 哈',pink,side?1.06:.62)
    dubWave(c,side?right:left,side?left:right,t*4%1,size,side?pink:cyan)
  }
  c.restore()
}

export function drawBeat(c,plan,points,t){
  const {main,marks,trails,labels,full,still,motif}=plan
  const origin=points[main.origin]
  if(!origin)return
  const z=Math.min(origin.w,origin.h)
  const source=main.side?'#ff7a96':mint
  const basic=motif==='hit'
  c.save()
  c.lineCap='round';c.lineJoin='round'
  c.globalAlpha=still?1:clamp((1-t)*7)
  const attacks=plan.attacks||[]
  drawAttacks(c,attacks,points,t,still)
  if(basic&&attacks.some(p=>p.source===main.source)){
    const visible=new Map()
    for(const p of attacks){
      if(!still&&(t<p.end||t>p.finish))continue
      if(full||p.source===main.source||p.kind!=='hit'||p.blocked)visible.set(p.to,p)
    }
    for(const p of visible.values())if(points[p.to])tag(c,points[p.to],p,z,full)
    c.restore()
    return
  }
  if(!basic&&main.type!=='twist'){
    bracket(c,origin,source,true,z)
    if(points[main.partner])bracket(c,points[main.partner],gold,true,z)
  }
  if(main.type==='eight')drawEight(c,main.title,origin.x+z*.27,origin.y+z*.14,z*.15,still?1:t)
  for(const target of marks){
    const b=points[target.pos]
    if(!b||b===origin||b===points[main.partner])continue
    bracket(c,b,target.damage||target.stun?gold:sky,false,z)
  }
  const partner=points[main.partner]
  const market=main.type==='skill'&&main.moveId===6?'split':main.type==='cue'&&main.face===6?'share':
    motif==='scan'?'weigh':main.title==='听声辨瓜'?'tap':null
  if(market&&!still){
    const fruit=main.events.filter(e=>e.type==='melon').map((e,i)=>({p:points[e.to],age:(t-.61-.085*i)/.33}))
    const healed=t<.61?[]:marks.filter(m=>m.heal).map(m=>points[m.pos]).filter(Boolean)
    marketScene(c,market,{x:origin.x,y:origin.y-z*.48},fruit,healed,t,z*.32)
  }
  const dub=({我来给你配音:'pitch',再来一遍:'rewind',五连复读:'snap',哨声循环:'whistle',听声辨瓜:'knock',左右声道:'stereo'})[main.title]
  if(!still&&(motif==='taiBolt'||motif==='taiSpring')){
    const kind=motif==='taiBolt'?'bolt':'shield'
    const targets=main.events.filter(e=>e.type===kind).map(e=>points[e.to]).filter(Boolean)
    taijiScene(c,motif,origin,partner,targets,t,z*.26)
  }else if(!still&&(motif==='foam'||motif==='retake')){
    const hits=main.events.filter(e=>e.type==='burst'&&e.source===main.source)
      .map((e,i)=>({p:points[e.to],age:(t-.46-.24*i)/.23})).filter(h=>h.age>=0)
    stuntScene(c,motif,origin,partner,t,hits,z*.31)
  }else if(!still&&dub){
    const upper=p=>p&&({x:p.x,y:p.y-.31*z})
    const lead=main.mate===5?partner:origin
    const targets=marks.filter(m=>dub==='rewind'||m.side!==main.side).map(m=>upper(points[m.pos])).filter(Boolean)
    dubScene(c,dub,t,upper(lead),upper(lead===origin?partner:origin),targets,z*.32)
  }else if(!still&&['voice','screen','band','scan'].includes(motif)){
    const tv=motif==='screen',p=tv&&partner?partner:origin
    if(tv)line(c,sky,.04*z,origin.x,origin.y,p.x,p.y)
    const label=tv?'¥1999':motif==='band'?'免费送！':motif==='scan'?'保熟吗？':t<.22?'ARE':t<.42?'U':'OK!'
    c.save();c.fillStyle=gold;c.textAlign='center';c.font='900 '+z*.32+'px sans-serif'
    if(!market)c.fillText(label,p.x,p.y-z*.42)
    c.restore()
    if(motif==='band')dot(c,p.x,p.y,z*(.16+1.5*t),null,mint,z*.04)
    for(const [i,target] of marks.slice(0,3).entries()){
      const b=points[target.at]??points[target.pos]
      if(!b)continue
      if(motif==='scan'){
        dot(c,b.x,b.y,z*.33,null,sky,z*.025)
        if(partner)trace(c,partner,b,'melon',t,z,full,i)
      }else if(tv||motif==='voice'){
        const q=clamp(t*1.7)
        dot(c,p.x+(b.x-p.x)*q,p.y+(b.y-p.y)*q,z*(.08+.39*t),null,colors[motif],z*.04)
      }
    }
  }else for(const [i,target] of trails.entries()){
    const b=points[target.pos]
    if(!b)continue
    const start=motif==='cat'?points[main.from]||origin:origin
    trace(c,start,b,motif,t,z,full,i)
  }
  if(!still&&t>.38&&t<.87){
    const phase=(t-.38)/.49
    const col=colors[motif]||white
    c.save();c.globalAlpha*=Math.sin(phase*Math.PI)*.91
    for(const target of marks.slice(0,full?6:basic?1:3)){
      const b=points[target.pos]
      if(!b)continue
      for(const s of [-1,1]){
        const dx=z*(.31+phase*.14)*s
        shine(c,b.x+dx,b.y-z*.1,z*(basic?.076:.146)*(1-phase*.56),col)
      }
    }
    c.restore()
  }
  if(still||t>(basic?.11:.44))for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
  c.restore()
}
