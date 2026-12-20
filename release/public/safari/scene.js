'use strict';
window.SafariScene=(()=>{
const E=window.SafariEngine, W=1440,H=810, tau=2*Math.PI
const make=()=>{const b=document.createElement('canvas');b.width=W;b.height=H;return b}
const land=make(),front=make(),image=make()
const colors=[
 ['#82bfd0','#ffe3a6','#87aaa4','#599083','#276561','#295447','#acc86f','#4b914f','#164938','#ffda78'],
 ['#506782','#f4bb98','#848596','#486879','#244d5a','#233c42','#798960','#446557','#162f38','#dda37b'],
 ['#142442','#598ba0','#456280','#304e67','#1d394e','#102938','#447369','#215056','#0a2234','#a1dadd'],
 ['#d07966','#ffd88a','#c88765','#915e5c','#614959','#3e3f4f','#e1ac52','#9b6940','#332d39','#ffe297']
]
let key='',c,p,wet,night,rand
function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function oval(x,y,w,h,col,r=0){
 c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,r,0,tau);c.fill()
}
function poly(pts,col){
 c.fillStyle=col;c.beginPath();c.moveTo(pts[0],pts[1])
 for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
 c.fill()
}
function line(x,y,u,v,w,col){
 c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function grad(y,b,...cols){
 const g=c.createLinearGradient(0,y,0,b)
 cols.forEach((x,i)=>g.addColorStop(i/(cols.length-1),x))
 return g
}
function pine(x,y,h,col){
 const w=h*(.09+.09*rand())
 rect(x-h*.009,y-h,h*.018,h,col)
 for(let j=1;j<=12;j++){
  const v=y-h+j*h*.07,b=w*(.14+j/14)
  for(const d of [-1,1]){
   const r=d*b*(.8+rand()*.45)
   poly([x,v-h*.12,x+r*.44,v-h*.04,x+r,v+h*.016,x+r*.71,v,x+r*.77,v+h*.027,x+r*.45,v+h*.011,x,v+h*.052],col)
  }
 }
}
function bush(x,y,size,col,lit){
 for(let j=0;j<13;j++){
  const u=x+(rand()-.5)*size,v=y-rand()*size*.31,r=size*(.09+rand()*.12)
  oval(u,v,r*1.45,r,col)
  for(let k=0;k<7;k++)oval(u+r*(rand()*2-1),v-r*rand(),r*.36,r*.14,lit,rand()-.9)
 }
}
function tuft(x,y,h,col,seed){
 for(let j=-3;j<=3;j++){
  const u=x+j*h*.14,v=y-h*(.3+rand()*.6)
  poly([x-3,y,(u+x)/2,v+6,u,v,x+2,y],col)
  if(seed&&j%2===0)oval(u,v,3,10,seed,j*.1)
 }
}
function scenery(l){
 key=l.sky+'-'+l.place+'-'+l.wild;wet=!!l.place;night=l.sky===2;p=colors[l.sky]
 let n=l.wild??31415
 rand=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}
 c=land.getContext('2d')
 rect(0,0,W,H,grad(0,343,p[0],p[1]))
 if(night)for(let i=0;i<145;i++)oval(rand()*W,rand()*235,rand()*1.6,1,'#fff8d2aa')
 const sx=wet?884:780
 const g=c.createRadialGradient(sx,136,30,sx,136,239)
 g.addColorStop(0,'#fff4bacc');g.addColorStop(1,'#fff6cd00')
 rect(sx-245,0,490,400,g);oval(sx,136,56,56,night?'#e5ffff':'#fffad1')
 for(let i=0;i<30;i++)oval(rand()*W,80+rand()*155,30+rand()*132,rand()*8,'#fff6db33')
 for(let j=0;j<3;j++){
  const pts=[0,465]
  for(let x=0;x<=W;x+=24)pts.push(x,148+j*66-Math.cos(x/224+j*.6)*56+Math.sin(x/67)*17+rand()*13)
  poly([...pts,W,472],p[j+2])
  if(j!==0)for(let i=2;i<pts.length;i+=2)pine(pts[i],pts[i+1]+16,26+rand()*52,p[j+2])
  rect(0,130,W,275,grad(130,405,p[1]+'00',p[1]+'78'))
 }
 for(let i=0;i<83;i++){
  const x=rand()*W
  pine(x,359,(wet?52:96)+Math.pow(Math.abs(x-760)/810,2)*300+rand()*110,p[4])
 }
 for(let i=0;i<26;i++)bush(i*60,354,95,p[5],p[6]+'66')
 rect(0,350,W,460,grad(350,810,...(wet?[p[1],p[2],p[4],p[5]]:[p[6],p[7],p[6],p[7],p[5]])))
 if(wet){
  for(let j=0;j<750;j++){
   const x=rand()*W,y=351+rand()*420
   rect(x,y,rand()*100+4,1+rand()*3,Math.abs(x-sx)<rand()*146?'#fff6d354':(j%2?p[4]:p[1])+'33')
  }
  for(let i=0;i<48;i++){
   const x=rand()*W,y=665+rand()*125
   oval(x,y,26,7,p[5]);oval(x,y-2,23,6,p[7])
   if(i%6===0)for(let j=-2;j<3;j++)oval(x+j*4,y-9,4,10,'#ffdfbb',j*.48)
  }
 }else{
  for(let i=0;i<125;i++)oval(rand()*W,350+rand()*430,rand()*133+14,rand()*19,p[i%2?5:9]+'32')
  for(let i=0;i<570;i++)tuft(rand()*W,360+rand()*430,rand()*27+4,(i%2?p[9]:p[5])+'55')
  for(let x of [88,149,1334,1409,503,1090]){
   const y=x>410&&x<1200?361:442,w=x>410&&x<1200?29:60
   poly([x-w,y,x-w*.3,0,x+w*.85,0,x+w*.46,y-53,x+w,y],p[5])
   poly([x,y,x+w*.46,y-53,x+w*.85,0,x+w*.25,0],p[4])
   for(let j=0;j<5;j++)bush(x-113+j*56,y,89,p[7],p[6])
  }
 }
 for(let x=0;x<W;x+=51)if((x<550||x>1030)&&!wet){
  bush(x,60-Math.sin(x*.016)*45,190,p[5],p[7])
  bush(x,3,156,p[8],p[5])
 }
 c=front.getContext('2d');c.clearRect(0,0,W,H)
 for(const [i,b] of E.covers.entries()){
  const x=b.x+b.w/2,y=b.y+b.h
  if(i===1||wet){
   for(let j=0;j<13;j++){
    const u=x+(rand()-.5)*b.w,v=b.y+rand()*b.h*.57
    line(x,y,u,v,3,p[5]);oval(u,v,5,20,j%2?p[9]:p[7],(u-x)/b.h)
    oval((x+u)/2,y-50,6,59,p[8],.65*(rand()-.5))
   }
   tuft(x,y,130,p[5])
  }else{
   const w=b.w*.5
   poly([x-w*1.5,y,x-w*.8,y-100,x-w,b.y+6,x+w*.6,b.y-5,x+w,y-48,x+w*1.6,y],p[8])
   poly([x+w*.42,b.y,x+w*.6,b.y-5,x+w,y-48,x+w*.4,y-98],p[7])
   for(let j=0;j<13;j++){
    const u=x+rand()*w*1.2-w*.6,v=b.y+rand()*200
    line(u,v,u+6,v+rand()*174,2,p[5])
   }
   for(let j=0;j<3;j++)bush(x+j*22-25,b.y+18,99,p[5],p[7])
   bush(x,y,176,p[5],p[7])
  }
 }
 for(let i=0;i<110;i++){
  const x=rand()*W,y=804+rand()*52-138*Math.pow(Math.abs(x-720)/720,5)
  if(i%3===1)bush(x,y,137,p[8],p[5])
  tuft(x,y,33+rand()*96,p[8],i%7===0?p[9]:null)
 }
 for(const d of [0,1]){
  const x=d?1440:0
  for(let j=0;j<45;j++)bush(x+(d?-1:1)*rand()*130,rand()*300-19,130,p[8],p[5])
 }
}
function ripple(x,y,w,t){
 c.strokeStyle='#fffbd7a0';c.lineWidth=2
 for(let j=0;j<3;j++){
  const r=(t*.45+j/3)%1
  c.globalAlpha=1-r
  c.beginPath();c.ellipse(x,y,w+r*48,5+14*r,0,0,tau);c.stroke()
 }
 c.globalAlpha=1
}
// Reconstruct the last few steps on the same clock as the photograph.
function footprints(l){
 const beat=Math.floor(l.t*2)
 for(let j=Math.max(0,beat-7);j<=beat;j++){
  const t=j*.5, past={...l,t,fear:l.fear.map(v=>v>t?-10:v)}
  if(t<l.startRare)past.marks=0
  for(const a of E.subjects(past)){
   if(!a.move)continue
   const x=a.x-a.dir*a.w*.2,y=a.ground+(j%2?5:-5)
   c.globalAlpha=.43*(1-(l.t-t)/4)
   if(a.i===0||a.rare){
    oval(x,y,7,2.6,p[8],a.dir*.22);oval(x,y+6,7,2.6,p[8],-a.dir*.22)
   }else{
    oval(x,y,5,4,p[8])
    for(let k=-1;k<=1;k++)oval(x+7*a.dir,y+k*4,2,1.6,p[8])
   }
  }
 }
 c.globalAlpha=1
}
function splash(x,y,t,n=8){
 for(let i=0;i<n;i++){
  const f=(i*.47+t*1.6)%1
  const u=x+(i%2?-1:1)*f*(14+i*4),v=y-4*f*(1-f)*(9+i*2)
  oval(u,v,1.5,3.4,'#dafffbcb',f*(i%2?1:-1))
 }
}
function signs(l){
 const e=E.encounter(l)
 if(!e?.warning)return
 const x=e.x,y=e.y+(e.id===1?66:42),t=l.t
 if(wet){
  for(let i=0;i<4;i++){
   const f=(i*.31+t*.85)%1,u=x+(f-.5)*123*e.dir+i*11
   const h=4*f*(1-f),v=y+i*6-27*h
   if(e.id===2){
    c.save();c.translate(u,v);c.scale(e.dir,1);c.rotate((f-.5)*2)
    oval(0,0,12,4,'#a2e1d4');oval(-1,-1,10,1.7,'#fff4b6')
    poly([-10,0,-19,-5,-18,5],'#eba757');oval(7,-1,1.4,1.4,'#123542')
    c.restore()
   }
   ripple(u,y+i*6,12,t+i)
  }
 }else{
  for(let j=0;j<4;j++)for(let i=-4;i<=4;i++){
   const u=x+j*40-60+i*3,v=y+8*Math.sin(j*5)
   const sway=9*Math.sin(i+6*t+j),tip=u+i*5+sway
   const h=32+9*Math.cos(j+i)
   poly([u-3,v,tip,v-h,u+3,v],p[5])
   oval(tip,v-h,3,8,j%2?p[9]:p[6],i*.24)
  }
 }
}
function traces(a,y,t){
 if(a.ready==null)return
 const x=a.x,d=a.dir
 if(a.id===3&&a.bend>.25){
  for(let j=0;j<12;j++){
   const f=(a.phase*.4+j*.35)%1
   oval(x+d*(53-79*f),y-(j+3)*6*f*(1-f),3,1.6,j%2?p[6]:'#936137',j+f*5)
  }
 }
 if(a.id===5&&a.ready){
  for(let j=0;j<5;j++){
   const f=(t+j*.23)%1
   c.strokeStyle='#e9ffe0cd';c.lineWidth=1.4;c.beginPath()
   c.arc(x+d*(65+j*7),y-f*28,3+f*3,0,tau);c.stroke()
  }
 }
 if(a.id===4&&a.bend>.7)splash(x+d*93,y,t)
 if(a.id===6&&a.bend>.13){
  const u=x+d*28
  oval(u,y+16,57,18,p[4]+'dc')
  ripple(u,y+4,32,t)
 }
 if(wet&&(a.scared||a.id===6&&a.pulse>.3))splash(x-d*42,y,t,11)
}
function paint(l,actors=E.subjects(l)){
 if(key!==l.sky+'-'+l.place+'-'+l.wild)scenery(l)
 c=image.getContext('2d');c.drawImage(land,0,0)
 const t=l.t,s=E.sunlight(l)
 for(let j=0;j<4;j++){
  const x=s+110*j-185
  poly([x+210,0,x+302,0,x+55,740,x-160,740],grad(0,740,'#fffad524','#fffad512'))
 }
 oval(s,460,231,100,p[9]+'1b')
 if(wet)for(let j=0;j<83;j++)rect((j*137+t*14)%1440,365+(j*43)%355,13+11*Math.cos(j+t),2,'#fff6cf73')
 else footprints(l)
 for(let i=0;i<5;i++){
  const x=(t*48+i*38)%1650-170,y=126+i*11+Math.sin(t+i)*7
  const h=Math.sin(t*5+i)*8
  line(x,y,x-12,y+h,2,p[5]);line(x,y,x+11,y+h,2,p[5])
 }
 signs(l)
 for(const a of actors){
  const y=wet?a.y+[90,18,25,42][a.i]:a.ground
  oval(a.x,y,a.w*.44,10,'#0b241f54')
  if(wet)ripple(a.x,y,a.w*.34,t)
  if(a.id===6&&a.bend>0){
   c.save();c.beginPath();c.rect(0,0,W,y+4);c.clip()
   window.SafariWildlife(c,a);c.restore()
  }else window.SafariWildlife(c,a)
  traces(a,y,t)
  if(wet)rect(a.x-a.w*.25,y,a.w*.5,2,'#fffde3cc')
 }
 if(night||l.sky===1)rect(0,0,W,H,night?'#06204d40':'#38446521')
 c.drawImage(front,0,0)
 for(let j=0;j<62;j++){
  const x=(j*373+t*17)%W,y=120+(j*117)%655+13*Math.sin(t+j*.57)
  c.globalAlpha=.52+.45*Math.sin(j+t*2)
  if(night)oval(x,y,8,8,'#d9fb8545')
  oval(x,y,night?3:4,2,night?'#f7ff94':p[9],j+t)
 }
 c.globalAlpha=1
 if(l.sky===1)for(let j=0;j<218;j++){
  const x=(j*317+1440-t*111%1440)%W,y=(j*157+t*655)%H
  line(x,y,x-4,y+20,1.6,'#def5ff6b')
 }
 return image
}
function crop(canvas,l,src=paint(l),v=E.evaluate(l)){
 const f=E.frame(l),ctx=canvas.getContext('2d')
 ctx.save()
 if(v&&!v.focused)ctx.filter='blur('+Math.max(1,canvas.width/145)+'px)'
 ctx.drawImage(src,f.x,f.y,f.w,f.h,0,0,canvas.width,canvas.height)
 ctx.restore()
}
function overlay(canvas,l,v,src){
 c=canvas.getContext('2d')
 c.drawImage(src,0,0)
 const f=E.frame(l)
 c.fillStyle='#071b2061';c.beginPath();c.rect(0,0,W,H);c.rect(f.x,f.y,f.w,f.h);c.fill('evenodd')
 if(l.marks!==3)for(const m of E.tracks(l)){
  if(m.done)continue
  const {x,y}=m
  oval(x,y,29,29,'#14251acc')
  c.strokeStyle='#ffda77';c.lineWidth=2;c.beginPath();c.arc(x,y,33+3*Math.sin(l.t*3),0,tau);c.stroke()
  for(const i of [-1,1]){
   const u=x+i*8,b=y-i*7
   oval(u,b,6,5,'#ffda77',.33)
   for(let j=-1;j<=1;j++)oval(u+j*5-2,b-7+Math.abs(j),2,3,'#ffda77')
  }
 }
 c.strokeStyle='#ffffffae';c.lineWidth=1.5;c.strokeRect(f.x,f.y,f.w,f.h)
 for(let j=1;j<3;j++){
  line(f.x+f.w*j/3,f.y,f.x+f.w*j/3,f.y+f.h,1,'#ffffff80')
  line(f.x,f.y+f.h*j/3,f.x+f.w,f.y+f.h*j/3,1,'#ffffff80')
 }
 const event=E.encounter(l)
 if(event?.warning&&!event.broken){
  const {x,y}=event
  const size=15+4*Math.sin(l.t*5)
  c.save();c.translate(x,y);c.rotate(Math.PI/4)
  c.lineWidth=6;c.strokeStyle='#0a383c';c.strokeRect(-size,-size,size*2,size*2)
  c.lineWidth=3;c.strokeStyle='#91ffef';c.strokeRect(-size,-size,size*2,size*2)
  c.restore()
 }
 const color=v?.story>=0?'#91ffef':v?.focused?'#befe93':'#ffdd83'
 for(const dx of [-1,1])for(const dy of [-1,1]){
  const x=l.x+dx*f.w/2,y=l.y+dy*f.h/2
  line(x,y,x-dx*27,y,6,color);line(x,y,x,y-dy*27,6,color)
 }
 const x=v?v.a.x:l.x,y=v?v.a.y:l.y
 c.lineWidth=3;c.strokeStyle=color;c.strokeRect(x-16,y-16,32,32)
 if(v){
  const label=v.story>=0?E.stories[v.story].name+' · 同框':v.a.name+'  /  '+v.a.pose
  c.font='bold 21px system-ui';c.textAlign='center'
  const ty=Math.max(2,f.y-39)
  rect(l.x-119,ty,238,36,'#0e2626e8');c.fillStyle=color;c.fillText(label,l.x,ty+26)
 }
}
return {paint,crop,overlay}
})()
