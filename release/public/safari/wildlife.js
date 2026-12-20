'use strict';
window.SafariWildlife=(()=>{
 const paths=new Map()
 const cream='#fff2cf',ink='#17232a',brown='#683829',copper='#d87531',rust='#a64527',white='#fffbe6'
 let c,blink
 function path(d,col,stroke,w=1){
  if(!paths.has(d))paths.set(d,new Path2D(d))
  const p=paths.get(d)
  if(col){c.fillStyle=col;c.fill(p)}
  if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke(p)}
 }
 function dot(x,y,w,h,col,r=0){
  c.beginPath();c.ellipse(x,y,w,h,r,0,Math.PI*2);c.fillStyle=col;c.fill()
 }
 function part(x,y,r,fn){
  c.save();c.translate(x,y);c.rotate(r);fn();c.restore()
 }
 function eye(x,y,w=3){
  if(blink){dot(x,y,w+1,1.1,ink,-.08);return}
  dot(x,y,w+1,w+.5,cream);dot(x+.6,y,w,w,ink);dot(x+1,y-1,1,1,white)
 }
 function deer(a,m){
  const graze=a.rare?0:a.bend||0, rake=a.rare?a.bend||0:0
  const pale=a.rare,fur=pale?'#ebdebf':'#bf632f',shade=pale?'#968478':'#773726',sun=pale?'#fff9df':'#f29b49'
  for(const side of [1,-1]){
   for(const back of [true,false]){
    const walk=side*m*(back?1:-1)
    const hoof=!back&&side===-1?rake:0
    part(back?-54:19,13,walk*.25-hoof*(.35+.31*Math.cos(a.phase*1.5)),()=>{
     const tone=side>0?shade:fur
     path(back?'M-16 -9Q-23 8 -8 30L-13 44L-5 46L6 24L14 -4Z':'M-11 -7L-4 38L6 39L12 -8Z',tone)
     part(back?-8:1,back?42:36,Math.max(0,-walk)*.48+hoof*(.5+.37*Math.cos(a.phase*1.5)),()=>{
      path('M-5 -4L-4 29L-7 35L4 35L2 27L5 -5Z',tone)
      path('M-6 31L3 30L8 36H-7Z',ink)
     })
    })
   }
   if(side===1){
    path('M-63 0Q-91 -33 -85 -13Q-84 4 -69 9Z',cream)
    path('M-72 4C-71 -28 -47 -27 -12 -18Q11 -12 34 -28L43 4Q43 35 8 34C-14 35 -31 18 -60 30Z',fur)
    path('M-68 -7Q-56 -24 -18 -14L17 -12Q-23 -5 -44 -10Z',sun)
    path('M-42 19Q-9 34 28 19Q14 44 -42 19',cream)
    for(let j=0;j<3;j++)for(let i=0;i<7-j;i++)dot(-59+i*10+j*4,-7+j*8+Math.sin(i)*3,3,1.9,white,.28)
   }
  }
  const neck=a.scared?-.14:a.special?-.27*a.pulse:a.move?.17+Math.sin(a.phase)*.04:.51
  part(23,-1,neck+graze*(1.88+.08*Math.sin(a.phase*2))+rake*.65,()=>{
   path('M-15 -11Q4 -29 9 -55L34 -50Q28 11 4 24Z',fur)
   path('M31 -50Q31 8 3 24L17 -14L18 -29Z',cream)
   part(20,-53,-.08-graze*.22,()=>{
    for(const i of [-1,1]){
     c.save();c.scale(i*.82,.84);c.translate(1,-8)
     path('M2 2Q28 -25 23 -50M19 -20Q40 -28 41 -39M13 -12Q4 -28 10 -37M24 -37Q36 -43 33 -57',null,shade,4)
     path('M1 0Q25 -25 22 -49M24 -37Q35 -43 32 -56',null,'#f7ce88',1.6)
     c.restore()
    }
    path('M-6 0Q-20 -22 -36 -17Q-28 2 -6 3',fur)
    path('M-10 -1L-30 -14Q-25 -1 -10 -1',shade)
    path('M5 -9L9 -26Q22 -19 12 -5',fur)
    path('M-13 -4Q3 -21 18 -5L38 5Q40 16 26 18Q-2 20 -13 -4',fur)
    path('M-4 5Q11 8 35 6L33 15Q15 24 -4 5',cream)
    dot(35,7,5,4,ink);eye(10,-2,3.4)
    if(graze>.82){
     path('M32 11Q47 -13 58 -9Q44 -7 33 15M32 13Q49 5 58 12Q46 9 32 16','#718530')
     path('M32 13L56 0',null,'#e4c46c',1.5)
    }
   })
  })
 }
 function fox(a,m){
  const sniff=a.bend||0, ready=a.crouch||0
  part(-43,4,.22*Math.sin(a.phase*.45)+.14+sniff*.52-ready*.4,()=>{
   path('M11 -12C-24 -9 -27 25 -66 1Q-41 46 -6 21L9 10Z',rust)
   path('M4 -11Q-11 -12 -28 5L-45 11L-23 20Z',copper)
   path('M-66 1Q-50 10 -32 8L-38 15L-30 21L-35 25Q-55 22 -66 1',cream)
  })
  for(const side of [-1,1])for(const x of [-30,32]){
   part(x,9,m*side*(x<0?-.56:.56)+(x>0?-.6:.65)*(a.pulse+ready*.73),()=>{
    path('M-10 -2L-6 17L-2 32L7 32L6 12L10 -5Z',side<0?brown:copper)
    path('M-6 16L5 20L6 30L12 34H-3Z',ink)
   })
  }
  path('M-49 12Q-49 -23 -15 -16Q26 -12 49 -25Q65 10 32 21Q11 11 -25 14Z',copper)
  path('M-19 12Q16 12 32 1L61 -12L42 25L37 20L33 25Z',cream)
  part(56,-13+sniff*15+ready*7,(a.special?.38*a.pulse:-.09)+sniff*(1.12+.1*Math.sin(a.phase*2)),()=>{
   path('M4 -15L16 -39L21 -9Z',brown)
   path('M-17 -4L-24 -44L3 -21Q16 -21 24 -5L45 1L25 13L-4 16L-24 7Z','#ed792d')
   path('M-17 -18L-23 -43L-5 -22Z',ink)
   path('M-11 -11L-17 -31L-2 -18Z',rust)
   path('M-24 6L-11 -2Q6 1 13 6L44 1Q26 26 -24 6',cream)
   dot(43,1,4,3,ink);eye(15,-6)
  })
 }
 function hare(a,m){
  const wash=a.bend||0
  dot(-36,12,14,12,white)
  dot(-2,11-wash*6,37,28,'#cec1a8',-.21-wash*.69)
  dot(0,22-wash*12,30,16,cream,-wash)
  dot(-19,14,19,22,'#ebdec0',-.5)
  dot(-10+6*m,34,22,6,white)
  dot(26-8*m,32,16,5,'#e3d1b7',-.2)
  part(22-wash*7,-14-wash*8,-.13+wash*.28,()=>{
   for(let i=0;i<2;i++){
    part(-7+12*i,-12,-.8+i*.32+a.pulse*.47-wash*.46+(a.crouch||0)*.17,()=>{
     dot(0,-21,8,27,ink)
     dot(0,-17,8,24,cream)
     dot(1,-18,4,18,'#de947b')
    })
   }
   dot(2,1,23,19,'#ede0c6');dot(13,9,15,9,white);eye(10,-3,4.2);dot(26,5,3,2,brown)
   path('M21 7L39 4M22 9L37 12',null,cream)
  })
  if(wash>0){
   for(let j=0;j<2;j++){
    const x=12+j*14,y=19-wash*(34+Math.sin(a.phase*1.6+j*.6)*11)
    dot(x-2,(y+18)/2,6,10+(18-y)/2,j?'#dbc9ae':'#d2bea1',.16)
    dot(x,y,7,9,white,.12);dot(x+1,y-4,4,2,'#f5dbce')
   }
  }
 }
 function otter(a,m){
  const cradle=a.bend||0
  path('M-33 -7Q-48 2 -97 9Q-67 21 -26 11Z',brown)
  dot(-6,8,56,19,'#864932')
  dot(-10,13,51,13,brown)
  part(32,6,-.2+a.pulse*-.46+cradle*.7,()=>{
   dot(7,-7,22,24,'#864932')
   dot(12,-8,14,21,'#ecc288')
   part(5,-21-10*a.pulse,.13,()=>{
    dot(-20,-9,7,7,brown);dot(14,-12,6,6,brown)
    dot(0,0,26,19,'#a8643f')
    dot(6,7,23,12,'#f4d5a9')
    eye(-6,-4);eye(15,-6)
    dot(7,3,6,4,ink)
    path('M-1 7L-27 6M0 10L-26 14M15 6L39 1M15 8L40 11',null,cream,1.3)
   })
  })
  dot(12,14,12,6,brown,m*.4)
  if(cradle>0){
   part(0,14-30*cradle,.15*Math.cos(a.phase),()=>{
    path('M-2 10Q-24 2 -17 -10L-10 -11Q-5 -21 2 -16Q11 -18 13 -10L18 -7Q18 6 3 10Z','#d58a63',cream,2)
    path('M0 9L-12 -10M0 9L-4 -15M0 9L6 -14M0 9L13 -7',null,'#ffe4b8',1.7)
    dot(-13,6,11,6,brown,-.87);dot(12,6,11,6,brown,.87)
   })
  }
 }
 function wing(x,y,r,color,tip,size){
  part(x,y,r,()=>{
   c.scale(size,size)
   path('M4 3Q-22 -44 -88 -27L-67 -21L-93 -15L-74 -10L-92 -2L-69 0L-85 7Q-23 26 4 3',tip)
   path('M4 3Q-12 -29 -76 -28L-53 -18L-63 -10L-46 -7L-57 -2L-42 2L-53 6Q-9 23 4 3',color)
   path('M-7 5Q-22 -8 -53 -11M-18 6L-42 0',null,'#ffffff66',2)
  })
 }
 function bird(a,m){
  const crane=a.id===4,swan=a.id===7
  const feather=crane?white:swan?'#333848':'#c4b5a7'
  const neck=crane?ink:swan?'#161e2b':'#176258'
  const tuck=a.bend||0
  const up=a.pulse*(swan?.92:1.36)*(a.ready==null?1:.88+.12*Math.cos(a.phase*2))
  if(a.id===6&&tuck){c.translate(0,9+tuck*12);c.rotate(tuck*1.34);c.translate(0,-9)}
  if(crane){
   for(const dir of [-1,1]){
    part(dir*10,13,dir*m*.29,()=>{
     path('M0 0L-3 41L1 78L14 79',null,ink,4)
     dot(-3,41,3.5,4,ink)
    })
   }
  }
  wing(8,-5,.1+up,feather,ink,crane?1:.66)
  dot(0,5,crane?55:swan?70:49,crane?26:23,feather,-.08)
  if(crane||swan){
   part(34,3,a.move?.15*m:-a.pulse*.08,()=>{
    // Only static curves belong in the Path2D cache.
    const flex=crane?Math.min(1,tuck*1.32):tuck
    const hx=21+(crane?26:-65)*flex,hy=-71+(crane?119:43)*flex
    if(!tuck){
     path('M-8 19C43 -11 -30 -60 21 -71',null,neck,17)
     if(crane)path('M-7 16C30 -10 -34 -65 16 -73',null,white,7)
     else path('M-8 18C38 -9 -36 -58 20 -75',null,'#586075',3)
    }else{
     for(const offset of [0,-4]){
      c.beginPath();c.moveTo(-8+offset,16)
      c.bezierCurveTo(43+offset,-11-22*flex,-30+offset+(crane?78:25)*flex,-60+(crane?59:-30)*flex,hx+offset,hy)
      c.lineWidth=offset?(crane?7:3):17;c.strokeStyle=offset?(crane?white:'#586075'):neck;c.stroke()
     }
    }
    part(hx,hy,flex*(crane?1.26:-3.86+.14*Math.sin(a.phase*2)),()=>{
     dot(0,0,14,11,neck)
     if(crane)dot(-1,-9,10,4,'#dc4133')
     path(crane?'M10 -4L52 1L10 5Z':'M10 -4L36 3L31 10L8 5Z',crane?'#deaa54':'#f95c3c')
     eye(3,-1,2.2)
     if(crane&&tuck>.32&&tuck<.68){
      dot(49,1,4,11,'#a5d1c4');dot(49,-5,1.5,1.5,ink)
      path('M49 9L44 16L54 16Z','#deab54')
     }
    })
   })
  }else{
   dot(24,1,20,21,brown)
   dot(29,-12,16,8,white)
   dot(29,-22,18,17,neck)
   path('M43 -22L65 -16L63 -11L41 -15Z','#ffa431')
   eye(35,-25,2.7)
  }
  wing(22,3,-.08+up,crane?'#eee6d4':swan?'#424858':'#907d6a',crane?ink:swan?'#202738':'#184daa',crane?1.13:swan?1.08:.84)
 }
 function draw(ctx,a){
  c=ctx;c.save();c.translate(a.x,a.y);c.scale(a.dir,1);c.lineCap='round';c.lineJoin='round'
  blink=a.ready!=null&&!a.special&&!a.scared&&(a.phase*.19+a.id*.37)%4.4>4.31
  const m=a.move?Math.sin(a.phase)*(1-.58*(a.ready||0)):0
  c.translate(0,(a.id===7?23:a.id===2?10:a.id===6?4:0)+Math.sin(a.phase*.34)*1.6+Math.abs(m)*2)
  if(a.id===1)c.rotate(-.12*a.pulse)
  ;[deer,fox,hare,deer,bird,otter,bird,bird][a.id](a,m)
  c.restore()
 }
 return draw
})()
