'use strict';
window.CanopyPaint=function(canvas,R){
  const c=canvas.getContext('2d'), pi=Math.PI, sin=Math.sin, cos=Math.cos;
  const brown='#48252a', dark='#092f32', white='#fff8cb', gold='#ffcc40';
  const colors=[
    ['#2fafa5','#ffe88e','#3d9d7b','#136456','#093b39','#b2e845'],
    ['#4988ae','#c1f6df','#4d9fa5','#286477','#123955','#58e8b2'],
    ['#ff9363','#ffea85','#d67750','#814540','#48263a','#ffbb33'],
    ['#403579','#59bece','#42598c','#25385f','#152044','#58f0cc'],
    ['#b75884','#ffd980','#b46175','#783761','#402240','#fa9974']
  ];
  let W,H,left,scale,cam=0,t=0,fx=[],ripples=[],prev,back,zone;
  function disk(x,y,r,color,h=r,line=null,d=2){
    c.beginPath();c.ellipse(x,y,r,h,0,0,2*pi);c.fillStyle=color;c.fill();
    if(line){c.strokeStyle=line;c.lineWidth=d;c.stroke()}
  }
  function rect(x,y,w,h,color,r=0){
    c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  const paths=new Map();
  function path(p,color,line,width=2){
    if(!paths.has(p))paths.set(p,new Path2D(p));
    const a=paths.get(p);
    if(color){c.fillStyle=color;c.fill(a)}
    if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke(a)}
  }
  function start(x,y,sx=1,sy=1,rot=0){c.save();c.translate(x,y);c.rotate(rot);c.scale(sx,sy)}
  function label(str,x,y,size,col,stroke){
    c.font='900 '+size+'px "Microsoft YaHei","PingFang SC",sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    if(stroke){c.strokeStyle=stroke;c.lineWidth=4;c.strokeText(str,x,y)}
    c.fillStyle=col;c.fillText(str,x,y);
  }
  function leaf(x,y,a,len,color){
    start(x,y,len/40,len/40,a);
    path('M0 0Q13 -22 40 -6Q23 9 0 0',color);
    path('M0 0Q13 -22 40 -6Q17 -8 0 0','#ffff982e');
    c.restore();
  }
  function star(x,y,r,col){
    start(x,y,r,r);
    path('M0 -1 .25 -.24 1 0 .25 .24 0 1 -.25 .24 -1 0 -.25 -.24Z',col);
    c.restore();
  }
  function resize(){
    const a=canvas.clientWidth,b=canvas.clientHeight;
    if(!a||!b)return;
    const d=Math.min(2,devicePixelRatio||1,2560/a,1900/b);
    canvas.width=Math.round(a*d);canvas.height=Math.round(b*d);
    scale=Math.min(canvas.width/480,canvas.height/570);
    W=canvas.width/scale;H=canvas.height/scale;left=(W-480)/2;
    c.setTransform(scale,0,0,scale,left*scale,0);
    c.lineJoin='round';c.lineCap='round';back=null;
  }
  function landscape(z){
    const [sky,mist,far,mid,near]=colors[z];
    const grad=c.createLinearGradient(0,0,0,H);
    grad.addColorStop(0,sky);grad.addColorStop(.61,mist);grad.addColorStop(1,far);
    rect(-left,0,W,H,grad);
    const y=H*.29;
    disk(277,y,144,'#fffdd62c');disk(277,y,117,'#ffffcc48');disk(277,y,95,z===3?'#cbfffb':'#fffac2');
    for(let i=-4;i<=4;i++){
      start(240+i*127,0,1,H/570);
      path('M0 0 -365 570 -290 570 43 0Z','#fffecd29');
      c.restore();
    }
    for(let j=0;j<2;j++){
      c.save();c.globalAlpha=.24+.16*j;c.fillStyle=j?mid:far;c.beginPath();
      for(let i=-Math.ceil(W/260);i<=Math.ceil(W/260);i++){
        const x=240+i*149+47*j+28*sin(i*190+j);
        const a=58+45*sin(i*37+32*j);
        c.moveTo(x,0);c.lineTo(x+a,H);c.lineTo(x+a+63,H);
        c.lineTo(x+39,H*.48);c.lineTo(x+154,H*.25);c.lineTo(x+36,H*.4);c.lineTo(x+23,0);
        for(let k=0;k<7;k++){
          const b=H*(.79+.14*sin(i*10+k*3+j)+j*.19);
          c.moveTo(x+k*25,b);c.arc(x+k*25,b,66+k*3,0,pi*2);
        }
      }
      c.fill();c.restore();
    }
    for(const d of [1,-1]){
      start(d===1?0:480,0,d,1);
      rect(-left-2,0,left-100>0?left-100:0,H,mid);
      start(0,0,1,H/570);
      path('M-330 0H12Q-65 211 -32 324L25 266 -23 378Q-16 544 17 570H-330',near);
      path('M-59 0H-6Q-68 189 -36 387Q-90 257 -59 0M-150 570Q-103 408 -164 167Q-79 395 -110 570',mid);
      c.restore();
      for(let i=0;i<left/85+2;i++){
        const x=52-i*83;
        disk(x,0,84,mid,60+22*sin(i+d));
        disk(x-25,-20,80,near,60+23*cos(i+d));
        disk(x-22,H+10,97,near,76+26*cos(i+d));
        leaf(x,H-31,-1.3,58+i%3*9,mid);
        leaf(x,H-25,-.4,66,mid);
      }
      c.restore();
    }
    back=document.createElement('canvas');back.width=canvas.width;back.height=canvas.height;
    back.getContext('2d').drawImage(canvas,0,0);
    zone=z;
  }
  function forest(z,m){
    if(!back||zone!==z)landscape(z);
    else c.drawImage(back,-left,0,W,H);
    const [, ,far,mid,near,accent]=colors[z];
    for(const d of [1,-1]){
      start(d===1?0:480,0,d,1);
      for(let i=0;i<left/110+1;i++){
        const x=-i*112-12;
        const y=(cam*.68+130*i+1250+d*43)%(H+246)-126;
        start(x,y);
        path('M-109 80Q-59 11 28 0Q-51 24 -68 107Z',near);
        for(let k=0;k<7;k++)leaf(-17+k*6,9-k, -.7-1.1*(k%3)+.12*sin(t*2+k),28+16*sin(i+k),k%2?mid:far);
        c.restore();
        const drop=93+42*sin(i*7+d)+i%3*22;
        start(32+x,0,1,drop/110,.055*sin(t+i));
        path('M0 0Q-8 53 0 110',null,near,3);
        leaf(-3,44,.96,27,mid);leaf(-3,63,2.9,30,mid);
        leaf(-1,94,1.6,23,mid);disk(-2,110,5,accent);
        c.restore();
      }
      c.restore();
    }
    for(let i=1;i<=62;i++){
      const x=((i*131.44+19*sin(t+i)+W)%W)-left, y=(i*199.72+cam*.42+t*14)%H;
      if(i%6===0)leaf(x,y,t+i,12,mid+'66');
      else star(x,y,2.7+2*sin(i+t*3),white);
    }
    if(m.rain){
      rect(-left,0,W,H,'#15466025');
      c.beginPath();c.strokeStyle='#f4ffff88';c.lineWidth=1.4;
      for(let i=0;i<W/6;i++){
        const x=(i*133.75)%W-left,y=(i*79+740*t+cam)%H;
        c.moveTo(x,y);c.lineTo(x-4,y+13);
      }
      c.stroke();
    }
  }
  function mail(x,y,w,isBox){
    const col=w===1?'#16c7c4':'#ff5632';
    start(x,y,1,1,isBox?0:sin(t*3)*.1);
    if(isBox){
      rect(-5,-4,10,13,brown);
      rect(-24,-42,48,44,brown,[18,18,4,4]);rect(-21,-39,42,38,col,[16,16,2,2]);
      rect(-15,-30,30,8,white,3);rect(-13,-28,26,5,brown,2);
      rect(21,-47,4,44,brown);rect(24,-47,18,13,col);
      star(0,-11,9,white);
    }else{
      rect(-26,-17,52,35,brown,6);rect(-23,-14,46,29,col,4);
      path('M-23 -13 0 5 23 -13Z',white,brown,1.6);
      disk(0,4,5,gold,5,brown,1.5);
    }
    c.restore();
    const str=isBox?'▼ 投递':w===1?'轻信 +1':'重件 +2';
    const h=y-(isBox?64:40);
    rect(x-40,h-13,80,26,dark,9);rect(x-35,h-7,5,14,col,2);
    label(str,x+5,h+1,15,white);
  }
  function branch(b,z){
    const pop=ripples.find(f=>f.row===b.row&&Math.abs(f.x-b.x)<85);
    const bend=pop?sin(pop.age*22)*Math.max(0,1-pop.age*3)*12:0;
    const h=b.half,y=bend;
    start(b.x,0);
    if(b.moving){
      path('M-37 7Q0 -27 37 7',null,dark,3);
      label('‹  ›',0,24,19,white,dark);
    }
    start(0,y,h/64,1);
    const base=b.kind==='base';
    path('M-66 0Q-30 9 65 0Q38 21 12 19L-16 31 -11 19Q-50 19 -66 0',base?'#ae602c':'#85512d',brown,3);
    path('M-54 5Q0 19 49 6Q20 17 -33 13','#eca044');
    const shade=b.kind==='cap'?gold:base?'#c4ed5a':colors[z][5];
    if(b.kind==='cap'){
      path('M-63 3Q-44 -16 0 -12Q40 -14 63 3Q0 12 -63 3','#ff8130',brown,3);
      for(let i=-2;i<=2;i++)disk(i*23,-4+Math.abs(i)*2,6,white,3);
      label('↑',0,-7,21,gold,brown);
    }else{
      path('M-64 3Q-56 -7 -35 -3Q-26 -8 0 -4Q13 -8 29 -3Q54 -7 64 2Q36 15 17 9Q0 17 -15 10Q-48 15 -64 3',shade,dark,3);
      path('M-55 1Q-5 -5 56 1Q0 7 -55 1','#ffffad9e');
      leaf(-52,7,2.12,19,'#429451');leaf(47,9,1,17,'#419a66');
    }
    if(b.sag>4){
      for(const x of [-39,33]){
        start(x,15);
        path('M0 0Q-9 16 0 16Q9 16 0 0','#bfffff','#20798b',1.5);
        c.restore();
      }
    }
    c.restore();
    if(b.weight)mail(0,b.kind==='box'?-6:-31+3*sin(t*4),b.weight,b.kind==='box');
    if(b.gold){
      const ay=-27+4*sin(t*5);
      disk(0,ay,17,'#fff48f70');disk(0,ay,10,gold,10,'#843919',2.5);star(0,ay,9,white);
    }
    c.restore();
  }
  function courier(s){
    start(s.x,-s.y,s.face,1);
    if(s.shield)disk(0,-23,35,'#eefffa44',34,'#fffcba',2);
    c.rotate(s.vy*.00013);
    start(-10,-17,1,1,.25*sin(t*9));
    path('M7 2Q-23 18 -31 -6Q-41 -24 -23 -28Q-6 -29 -11 -15Q-17 -11 -21 -16Q-19 -3 2 -7Z','#ff812e',brown,3);
    path('M-29 -22Q-37 4 -9 6Q-33 3 -29 -22','#ffda82');
    c.restore();
    for(const x of [-8,6])disk(x,-4,6,brown,4);
    disk(0,-16,12,'#f77b27',12,brown,3);
    disk(4,-15,6,white,7);
    path('M0 -24 -25 -22 -17 -27 -27 -31 -1 -30','#fd4327',brown,2);
    disk(10,-19,7,'#fd8f32',4,brown);
    path('M-14 -38Q-21 -55 -8 -47Q6 -52 14 -37L22 -33Q18 -21 2 -22Q-14 -22 -14 -38','#ff9225',brown,3);
    path('M-9 -29Q-1 -27 19 -33Q15 -21 -3 -25',white);
    disk(10,-35,2.5,brown,4);disk(19,-34,3,brown,2);
    path('M-11 -43Q-16 -55 0 -56Q13 -56 14 -45L22 -43 -8 -39Z','#11ad99',brown,2.5);
    path('M-8 -44 14 -48',null,gold,3);star(6,-48,5,white);
    if(s.bag===2)rect(-25,-26,21,24,brown,4);
    rect(-20,-25,18,17,brown,3);rect(-18,-23,14,13,s.bag===1?'#23e3de':s.bag?'#ff5632':'#e5852a',2);
    path('M-18 -22 -11 -16 -4 -22',white);
    if(s.flap===2&&s.vy>0){
      for(const d of [-1,1]){
        start(5,-13,d,1,sin(t*36)*.4);
        path('M0 0Q19 0 26 -20L24 -11 33 -13Q28 6 0 4',white,'#198977');
        c.restore();
      }
    }
    c.restore();
  }
  function effect(e,s){
    const {kind,x,y,value}=e;
    if(['bounce','cap','post','pick'].includes(kind))ripples.push({x,row:Math.round(y/96),age:0});
    const msg={gold:value?'花蜜 +2 秒':'+25',fall:value?'救援 −3 秒':'安全回枝',post:'送达 +'+value+(s.chain>1?'  ×'+s.chain+' 连送':''),cap:'弹射!',pick:value===1?'轻信入袋':'重件入袋'};
    if(msg[kind])fx.push({x,y,age:0,text:msg[kind]});
    for(let i=0;i<(kind==='bounce'?5:15);i++)fx.push({x,y,age:0,vx:sin(i*11)*120,vy:50+90*cos(i*29),color:kind==='bounce'?'#9ada36':i%2?gold:white});
  }
  function draw(s,dt){
    if(!scale)resize();
    if(!scale)return;
    if(prev!==s){prev=s;fx=[];ripples=[];cam=s.high*96}
    t=s.tick/R.HZ;
    const z=R.zone(s),m=R.route(s);
    // Let the view follow the landing, not each small rise and fall.
    const target=Math.max(s.high*96-32,s.y-216,s.base*96);
    cam+=(target-cam)*(1-Math.exp(-dt*8));
    cam=Math.min(cam,s.y+H*.15);
    forest(z,m);
    const line=H*.78+cam;
    if(!s.bag){
      const y=line-s.base*96-355;
      c.globalAlpha=Math.min(1,Math.max(0,(235+s.base*96-s.y)/58));
      label(R.forests[z][0],240,y,28,white,dark);
      label(R.forests[z][1],240,y+34,17,white,dark);
      if(!s.tick||(!s.sent&&s.tick<12*R.HZ))label('◀  左右移动，落在任一信封上  ▶',240,y+72,16,gold,dark);
      c.globalAlpha=1;
    }
    start(0,line);
    let under;
    for(const b of m.branches){
      if(b.y<=s.y&&Math.abs(b.x-s.x)<=b.half+6&&(!under||b.y>under.y))under=b;
      start(0,-b.y);
      branch(b,z);
      c.restore();
    }
    if(under&&s.vy<0&&s.y-under.y>10){
      disk(s.x,-under.y,13,dark,4);
      disk(s.x,-under.y,10,white,2);
      for(let dy=13;dy<Math.min(s.y-under.y-5,102);dy+=15){
        disk(s.x,-under.y-dy,2,'#ffffddda',2,'#07352e66',1);
      }
    }
    if(m.bee){
      start(m.bee.x,-m.bee.y);
      disk(-6,-11,8,white,7+3*sin(t*48),dark);disk(7,-11,8,white,7-3*sin(t*48),dark);
      disk(0,0,17,brown,12);rect(-5,-10,9,20,gold,2);
      disk(10,-2,3,'#ff5941');disk(-10,-2,3,'#ff5941');
      c.restore();
    }
    courier(s);
    for(const f of fx){
      f.age+=dt;
      c.globalAlpha=Math.max(0,1-Math.pow(f.age/(f.text?.length?1:.55),2));
      if(f.text)label(f.text,Math.max(90,Math.min(390,f.x)),-f.y+40-f.age*65,18,gold,dark);
      else star(f.x+f.vx*f.age,-f.y-f.vy*f.age+240*f.age*f.age,5,f.color);
    }
    c.globalAlpha=1;
    fx=fx.filter(f=>f.age<(f.text?1:.55));
    ripples=ripples.filter(f=>(f.age+=dt)<.33);
    c.restore();
    const box=m.branches.at(-1);
    if(s.bag&&line-box.y<90)label(box.x>240?'投递 ↗':'↖ 投递',box.x,79,16,white,dark);
    const chain=s.chain&&s.tick-s.last<R.HZ*8?'  ·  '+s.chain+' 连送':'';
    const wind=z===4?(m.wind>0?'   风 →':'   ← 风'):'';
    label('花蜜 '+s.pollen%3+'/3'+chain+wind,240,H-21,16,white,dark);
  }
  return {draw,effect,resize};
};
