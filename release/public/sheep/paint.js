'use strict'
function painter(canvas){
  const c=canvas.getContext('2d'),field=document.createElement('canvas')
  function oval(x,y,a,b,color,r=0){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,r,0,Math.PI*2);c.fill()
  }
  function line(x,y,a,b,w,color){
    c.strokeStyle=color;c.lineWidth=w;c.lineCap='round'
    c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
  }
  function rail(x,y,a,b){
    line(x+4,y+6,a+4,b+6,17,'#29402455')
    line(x,y,a,b,14,'#784430');line(x,y-3,a,b-3,9,'#ce8a49')
    line(x-2,y-5,a-2,b-5,3,'#ffe097')
    const n=Math.ceil(Math.hypot(a-x,b-y)/56)
    for(let j=0;j<=n;j++){
      const u=x+(a-x)*j/n,v=y+(b-y)*j/n
      line(u,v+5,u,v-5,16,'#88442c')
      oval(u,v-6,8,7,'#fbc071');oval(u,v-6,4,4,'#cb7943')
    }
  }
  function background(s){
    let seed=87+s.i
    const rand=()=>((seed=seed*16807%2147483647)/2147483647)
    const g=c.createLinearGradient(150,0,400,540)
    g.addColorStop(0,['#c4de73','#b7df82','#ebcf78','#9ede93'][s.i%4])
    g.addColorStop(1,['#63ad6b','#65b89b','#a2bb59','#68aa70'][s.i%4])
    c.fillStyle=g;c.fillRect(0,0,960,540)
    for(let j=0;j<160;j++)oval(rand()*960,rand()*540,rand()*79,rand()*30,j%2?'#f8f58e18':'#447b4712',-.25)
    const {y,gap,hay}=s.level
    oval(801,y,169,gap*.79,'#ffd99672')
    c.fillStyle='#edc775a8';c.fillRect(800,0,160,540)
    for(let j=0;j<1550;j++){
      const x=rand()*955,v=rand()*540
      if(x>800){oval(x,v,4,1.2,'#8b652336',rand());continue}
      const color=j%2?'#467c3c4a':'#fcffb775'
      line(x,v,x-2,v-3,1.6,color);line(x,v,x+2,v-5,1.7,color)
      if(j%18===0){
        for(let k=0;k<5;k++)oval(x+3*Math.cos(k*1.26),v+3*Math.sin(k*1.26),2,2,j%36?'#fffbed':'#ffbd76')
        oval(x,v,2,2,'#e78f32')
      }
    }
    for(const [x,v] of hay){
      oval(x+6,v+10,42,39,'#71462055')
      oval(x,v,41,42,'#a65e28');oval(x,v-6,40,38,'#f5b537')
      for(let i=0;i<165;i++){
        const a=rand()*6.28,b=rand()*34,h=x+b*Math.sin(a),k=v-6+b*Math.cos(a)
        line(h-5,k+1,h+5,k-2,2,i%2?'#ffe781':'#c57724aa')
      }
      for(const u of [-16,16]){
        line(x+u,v-39,x+u,v+36,6,'#9a5724')
        line(x+u-1,v-39,x+u-1,v+33,3,'#ffdf8d')
      }
    }
    rail(12,14,948,14);rail(12,526,948,526)
    rail(12,14,12,526);rail(948,14,948,526)
    rail(800,14,800,y-gap);rail(800,y+gap,800,526)
    for(const v of [y-gap,y+gap]){
      oval(800,v-6,11,11,'#cb4727');oval(800,v-7,7,7,'#ffdb5b')
    }
    field.width=canvas.width;field.height=canvas.height
    field.getContext('2d').drawImage(canvas,0,0)
  }
  function animal(p,x,y,t,dog=false){
    const moving=Math.hypot(p.vx,p.vy)>10&&!p.home,wiggle=Math.sin(t*16+x*.02)
    const angle=p.home?Math.PI: moving?Math.atan2(p.vy,p.vx):p.angle||0
    p.angle=angle
    const dark='#24303a',cream='#fffaeb',face=dog||p.black?dark:'#9b6246'
    oval(x+3,y+6,dog?26:20,15,'#29431e52',angle)
    c.save();c.translate(x,y);c.rotate(angle+.045*Math.sin(t*3+x))
    if(dog)c.scale(1.26,1.26)
    for(const k of [-1,1])for(const j of [-1,1]){
      const foot=moving?wiggle*k*j*5:0
      line(k*10,j*8,k*12+foot,j*12,5,face)
    }
    if(dog){
      const tail=7*Math.sin(t*10)
      line(-12,0,-29,tail,8,dark);line(-29,tail,-33,tail,7,cream)
      oval(-3,0,18,12,dark);oval(5,0,8,13,cream)
      line(7,-12,7,12,5,'#f14b22');line(7,10,-4,14,5,'#ff6428')
    }else{
      oval(-2,0,18,16,'#bca784')
      for(let i=0;i<10;i++){
        const a=i*.628
        oval(13*Math.cos(a)-3,10*Math.sin(a),7,7,i<5?'#f3dfb9':cream)
      }
      oval(-4,-1,15,14,cream)
      oval(-10,-4,5,4,'#fff');oval(-1,5,4,3,'#f6ead6')
    }
    c.translate(dog?16:13,moving?wiggle:Math.sin(3*t+x))
    for(const j of [-1,1]){
      oval(-3,j*9,6,4,face,j*.75)
      oval(-3,j*10,3,1.6,'#e59577',j*.75)
    }
    oval(1,0,10,10,face)
    if(dog)oval(2,0,9,2.7,cream)
    oval(8,0,6,6,dog?cream:'#eeb687');oval(12,0,2.5,3,dark)
    for(const j of [-1,1]){
      oval(4,j*5,2.6,2.5,'#100f12');oval(4,j*5-.8,1,1,'white')
    }
    c.restore()
  }
  const entries=new WeakMap()
  let previous,vertical
  return function draw(s,target,portrait){
    if(s!==previous||portrait!==vertical){
      previous=s;vertical=portrait
      canvas.width=portrait?1080:1920;canvas.height=portrait?1920:1080
      c.scale(2,2)
      if(portrait){c.translate(0,960);c.rotate(-Math.PI/2)}
      background(s)
    }
    c.save();c.resetTransform();c.drawImage(field,0,0);c.restore()
    const t=s.ticks/60,d=s.dog,y=s.level.y
    if(!s.saved)for(let j=0;j<2;j++){
      const x=842+j*27+6*Math.sin(t*4)
      for(const k of [-1,1]){
        line(x,y+k*18,x+16,y,11,'#99532b');line(x,y+k*18,x+16,y,7,'#fff5bd')
      }
    }
    if(target){
      c.setLineDash([3,10]);line(d.x,d.y,target.x,target.y,4,'#fffbd5bc');c.setLineDash([])
      oval(target.x,target.y,11,11,'white');oval(target.x,target.y,7,7,'#e55229')
    }
    const calling=s.call>90,barking=s.bark>110
    if(calling||barking){
      c.beginPath();c.arc(d.x,d.y,36+((calling?270-s.call:150-s.bark)%40)*4,0,6.29)
      c.lineWidth=5;c.strokeStyle=calling?'#dbffffcc':'#ff853c';c.stroke()
    }
    s.flock.forEach((p,j)=>{
      if(!p.home)animal(p,p.x,p.y,t)
      else{
        const n=p.home-1
        if(!entries.has(p))entries.set(p,t)
        const f=s.stars?1:Math.min(1,(t-entries.get(p))*1.8)
        const x=p.x+(850+n%2*52-p.x)*Math.min(1,f*3)
        const v=p.y+(82+Math.floor(n/2)*90-p.y)*f
        animal(p,x,v,t+j)
      }
    })
    animal(d,d.x,d.y,t,true)
  }
}

