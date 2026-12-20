'use strict';
(()=>{
  const G=window.Golf,canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
  const background=document.createElement('canvas'),b=background.getContext('2d');
  const tau=Math.PI*2;
  let w,h,k,center,vertical,ratio,c,origin,wide;
  function project(p){
    const x=(p.x-center.x)*k,y=(p.y-center.y)*k;
    return vertical?{x:w/2+y,y:h/2-x}:{x:w/2+x,y:h/2+y};
  }
  function world(x,y){
    const u=(x-w/2)/k,v=(y-h/2)/k;
    return G.plus(center,vertical?{x:-v,y:u}:{x:u,y:v});
  }
  function arrow(p){
    const a=G.angle({x:0,y:0},p)-(vertical?Math.PI/2:0);
    return Array.from('→↘↓↙←↖↑↗')[(Math.round(a*4/Math.PI)+8)%8];
  }
  function disk(g,x,y,r,color,ry=r){
    g.beginPath();g.ellipse(x,y,r,ry,0,0,tau);g.fillStyle=color;g.fill();
  }
  function stroke(g,points,color,size,dash=[]){
    g.beginPath();
    for(const p of points)g.lineTo(p.x,p.y);
    g.setLineDash(dash);g.strokeStyle=color;g.lineWidth=size;g.stroke();g.setLineDash([]);
  }
  function poly(g,color,...pts){
    g.beginPath();for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);
    g.fillStyle=color;g.fill();
  }
  function ring(x,y,r,color,size=2){
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke();
  }
  function fit(course,p,full){
    c=course;origin=p;wide=full;
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    vertical=h>w;ratio=Math.min(devicePixelRatio||1,2);
    for(const g of [ctx,b]){
      g.canvas.width=Math.round(w*ratio);g.canvas.height=Math.round(h*ratio);
      g.scale(ratio,ratio);g.lineCap='round';g.lineJoin='round';
    }
    const close=!full&&G.dist(p,c.pin)<54;
    const discs=close?[{...p,land:10},{...c.pin,land:25}]:c.discs;
    const bounds=axis=>[Math.min(...discs.map(d=>d[axis]-d.land)),Math.max(...discs.map(d=>d[axis]+d.land))];
    const [x1,x2]=bounds('x'),[y1,y2]=bounds('y');
    center={x:(x1+x2)/2,y:(y1+y2)/2};
    const dx=(vertical?h-74:w-24)/(x2-x1),dy=(vertical?w-16:h-66)/(y2-y1);
    k=Math.min(dx,dy);
    if(k<=0)k=1;
    paint(close);
  }
  function paint(close){
    const rand=G.random(467+c.n),sea=b.createLinearGradient(0,0,w,h);
    sea.addColorStop(0,'#176c8a');sea.addColorStop(.52,'#19a6aa');sea.addColorStop(1,'#006785');
    b.fillStyle=sea;b.fillRect(0,0,w,h);
    for(let i=0;i<w*h/560;i++){
      const x=rand()*w,y=rand()*h;
      disk(b,x,y,rand()*18+2,i%4?'#78fbe531':'#dcfff955',rand()+.5);
    }
    if(!close){
      for(let i=0;i<3;i++){
        const x=w*[.145,.77,.35][i],y=h*[.22,.79,.87][i];
        disk(b,x,y+3,19,'#abfff899',3);
        poly(b,'#f86340',x-13,y-3,x+12,y-3,x+7,y+2,x-9,y+2);
        poly(b,'#fffbd7',x-11,y-5,x,y-32,x,y-5,x+3,y-5,x+3,y-22,x+12,y-5);
      }
    }
    const discs=(attr,extra,color,offset=0)=>{
      b.beginPath();
      for(const d of c.discs){
        const q=project(d),r=Math.max(.1,d[attr]*k+extra);
        b.moveTo(q.x+r,q.y+offset);b.arc(q.x,q.y+offset,r,0,tau);
      }
      b.fillStyle=color;b.fill();
    };
    discs('land',19,'#6bf3cf46',5);discs('land',8,'#abf5d9',7);
    discs('land',3,'#fffad4',6);discs('land',1,'#895439',7);discs('land',1,'#edaa5e',4);
    discs('land',0,'#288053');discs('land',-3,'#489c50');
    for(let i=0;i<95;i++){
      const d=c.discs[Math.floor(rand()*c.discs.length)],p=G.plus(d,G.vector(rand()*tau,d.land-4));
      if(G.terrain(c,p)!=='长草')continue;
      const {x,y}=project(p),r=Math.min(16,k*(1.5+rand()*2.1));
      disk(b,x+2,y+2,r+1,'#185b47');disk(b,x,y,r,'#207545');disk(b,x-1,y-2,r*.69,'#70b63d');
    }
    discs('r',2,'#74be43');discs('r',0,'#9bd351');
    b.save();b.clip();
    b.translate(w/2,h/2);b.rotate(vertical?.9:-.67);
    const step=Math.max(17,k*10),span=w+h;
    b.fillStyle='#d5ee604a';
    for(let x=-span;x<span;x+=step*2)b.fillRect(x,-span,step,span*2);
    b.restore();
    for(const e of [...c.pools,...c.sand]){
      const q=project(e),rx=(vertical?e.ry:e.rx)*k,ry=(vertical?e.rx:e.ry)*k,pool=c.pools.includes(e);
      disk(b,q.x,q.y,rx+2,'#748949',ry+2);disk(b,q.x,q.y+1,rx,pool?'#197d94':'#e7a954',ry);
      disk(b,q.x,q.y+2,rx*.95,pool?'#20baba':'#ffe293',ry*.88);
      for(let i=0;i<rx;i++)disk(b,q.x+(rand()-.5)*rx*1.45,q.y+(rand()-.5)*ry,1,'#915a392e');
    }
    const {x,y}=project(c.pin),r=21*k;
    disk(b,x,y,r+2,'#539947');disk(b,x,y,r,'#b3e578');
    b.save();b.clip();
    const side=Math.max(12,r/7);
    for(let i=-7;i<=7;i++){
      for(const off of [0,1]){
        const shift=i*side;
        b.fillStyle='#599c562e';
        if(off)b.fillRect(x+shift,y-r,1,2*r);
        else b.fillRect(x-r,y+shift,2*r,1);
      }
    }
    if(close){
      const a=G.angle({x:0,y:0},c.slope)-(vertical?tau/4:0);
      for(let i=-6;i<=6;i+=2)for(let j=-6;j<=6;j+=2){
        b.save();b.translate(x+i*side,y+j*side);b.rotate(a);
        stroke(b,[{x:-5,y:-4},{x:1,y:0},{x:-5,y:4}],'#3884518a',2);b.restore();
      }
    }
    b.restore();
    const tee=project(c.tee);
    b.fillStyle='#c0ea72';b.fillRect(tee.x-10,tee.y-8,20,16);
    for(const m of [-1,1])disk(b,tee.x+(vertical?m*10:0),tee.y+(vertical?0:m*8),3,'#f75b38');
    if(close){
      const meter=Math.max(1,Math.round(52/k)),x=16,y=h-21;
      b.fillStyle='#17483c';b.fillRect(x,y,meter*k,2);b.font='bold 12px sans-serif';b.fillText(meter+' 米',x,y-5);
    }
  }
  function draw(time,shot,progress,preview,ghosts=[]){
    if(!w||!h)return;
    ctx.drawImage(background,0,0,w,h);
    const flag=project(c.pin),{x,y}=flag;
    disk(ctx,x+5,y+2,11,'#25431855',3);
    disk(ctx,x,y,Math.max(5,.42*k),'#15382d',Math.max(4,.36*k));
    stroke(ctx,[{x,y},{x,y:y-47}],'#183d3b',3);
    stroke(ctx,[{x,y:y-7},{x,y:y-22}],'white',2);
    const flutter=Math.sin(time*.006)*3,tip=x+Math.sign(vertical?c.wind.y:c.wind.x)*24;
    poly(ctx,'#c33723',x,y-48,tip,y-39+flutter,x,y-29);
    poly(ctx,'#ff552b',x,y-48,tip,y-39+flutter,x,y-34);
    for(const p of ghosts){const q=project(p);disk(ctx,q.x,q.y,5,'#28544d99');disk(ctx,q.x,q.y,3,'#e4ffffaa')}
    if(preview){
      const target=project(G.plus(origin,G.vector(preview.aim.dir,preview.range*preview.aim.power)));
      const start=project(origin),path=preview.points.slice(0,preview.putt?Math.ceil(preview.points.length*.57):49).map(project);
      stroke(ctx,[start,target],'#214b4277',2);
      stroke(ctx,path,'#154c4599',4,[5,6]);stroke(ctx,path,'#fffbe3',2,[5,6]);
      if(!preview.putt){
        const q=project(preview.carry);
        disk(ctx,q.x,q.y,12,'#ffeb953b');ring(q.x,q.y,11+Math.sin(time*.005)*2,'#164f49',3);
        ring(q.x,q.y,11+Math.sin(time*.005)*2,'#fff293',2);
      }
      ring(target.x,target.y,6,'#103e48',4);ring(target.x,target.y,6,'white');
      disk(ctx,target.x,target.y,2,'#fa5535');
    }
    let pos=origin;
    if(shot){
      const last=shot.points.length-1;
      const index=shot.putt?progress*last:progress<.69?48*progress/.69:48+(last-48)*(progress-.69)/.31;
      const i=Math.min(last,Math.floor(index));
      if(!shot.putt&&progress>.69&&progress<.96){
        const spot=project(shot.carry),t=(progress-.69)/.27;
        ring(spot.x,spot.y,6+19*t,'rgba(255,252,204,'+(1-t)+')',2);
      }
      const p=shot.points[i],q=shot.points[i+1]||p;
      pos={x:p.x+(q.x-p.x)*(index-i),y:p.y+(q.y-p.y)*(index-i),z:p.z+(q.z-p.z)*(index-i)};
      const trace=shot.points.slice(0,i+1).map(v=>{const u=project(v);u.y-=height(v.z);return u});
      stroke(ctx,trace,'#16483880',4);stroke(ctx,trace,'#fffedb',2);
    }
    function height(z){return Math.min(h*.17,z*Math.min(4,k))}
    const q=project(pos),z=height(pos.z||0),r=6+z*.047;
    if(shot&&progress===1&&(shot.wet||shot.sunk)){
      for(let i=0;i<12;i++){
        const v=G.plus(q,G.vector(i*tau/12,15+Math.sin(time*.007+i)*7));
        disk(ctx,v.x,v.y,2,shot.wet?'#acfffe':'#fff892');
      }
      return;
    }
    disk(ctx,q.x+2,q.y+3,7,'#16373177',4);
    disk(ctx,q.x,q.y-z,r+1.6,'#164644');
    disk(ctx,q.x,q.y-z,r,'#cae2dd');disk(ctx,q.x-1,q.y-z-1,r*.81,'#fff');
  }
  window.GolfView={fit,world,draw,arrow,vertical:()=>vertical,resize(){if(c)fit(c,origin,wide)}};
})();
