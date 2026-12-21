'use strict';
(function(){
  const E=window.Pool,canvas=document.querySelector('canvas#sheet')||document.querySelector('#table'),ctx=canvas.getContext('2d');
  const colors=['#faf5dd','#ffc42f','#3461cf','#ee4126','#924bbc','#ff8324','#0a9d65','#a72e3e','#1b2735'];
  const ink=n=>colors[n>8?n-8:n];
  const surface=(w,h)=>{
    const el=document.createElement('canvas');el.width=w;el.height=h;return el;
  };
  const tau=Math.PI*2;
  function grad(c,x,y,u,v,stops,r=0){
    const g=r?c.createRadialGradient(x,y,0,u,v,r):c.createLinearGradient(x,y,u,v);
    stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
  }
  function disc(c,x,y,r,color,stroke,width=1){
    c.beginPath();c.arc(x,y,r,0,tau);
    if(color){c.fillStyle=color;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  function poly(c,points,color,stroke,width=1){
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath();
    if(color){c.fillStyle=color;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  function line(c,a,b,color,width=1,dash=[]){
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.stroke();c.setLineDash([]);
  }
  function box(c,x,y,w,h,r,fill,stroke,width=1){
    c.beginPath();c.roundRect(x,y,w,h,r);
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  let background,theme=-1;
  function build(t){
    theme=t;
    background=surface(2240,1240);
    const c=background.getContext('2d');
    c.scale(2,2);c.translate(60,60);
    const wood=grad(c,0,-50,0,550,['#b07143','#66311e','#482016','#84452c','#602c1c']);
    const brass=grad(c,-40,-45,1000,540,['#f7d78c','#875431','#e2b16b','#fff1ba','#a66733','#e1b060']);
    box(c,-56,-53,1112,612,50,'#130e0b','#020a09',2);
    box(c,-56,-56,1112,610,48,wood,'#240f0b',3);
    box(c,-52,-52,1104,601,45,null,brass,1.6);
    box(c,-31,-31,1062,562,32,null,'#341611',3);
    box(c,-27,-27,1054,554,31,null,'#efac5a',1);
    let seed=66;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    for(let k=0;k<4;k++){
      c.save();c.translate(k===1||k===2?1000:0,k>1?500:0);c.rotate(k*Math.PI/2);
      const length=k%2?500:1000;
      for(let i=0;i<65;i++){
        const y=-30-20*rand();
        c.beginPath();c.moveTo(12,y);c.bezierCurveTo(length*.25,y-6*rand(),length*.65,y+4*rand(),length-12,y);
        c.strokeStyle=i%3?'#24080320':'#fed6921c';c.lineWidth=rand();c.stroke();
      }
      for(let x=125;x<length;x+=125){
        if(x===500)continue;
        poly(c,[[x-8,-40],[x,-44],[x+8,-40],[x,-36]],'#fff1c8','#311812',1);
      }
      c.restore();
    }
    const felt=grad(c,410,170,510,250,['#ffffff15','#00000006','#001a20a6'],630);
    c.save();box(c,-21,-21,1042,542,25,E.cloths[t].color);c.clip();
    c.fillStyle=felt;c.fillRect(-24,-24,1048,548);
    const tile=surface(160,160),p=tile.getContext('2d');
    for(let i=0;i<12000;i++){
      p.fillStyle=i%2?'#ffffff12':'#00000021';
      p.fillRect(rand()*160,rand()*160,rand()*1.5,.8);
    }
    c.fillStyle=c.createPattern(tile,'repeat');c.fillRect(0,0,1000,500);
    line(c,{x:250,y:0},{x:250,y:500},'#fff9d333',1,[6,6]);
    for(const x of [250,750])disc(c,x,250,3,'#10242380','#e8e2b38f');
    c.restore();
    for(const [x,y,u,v] of E.rails(t)){
      c.save();c.translate(x,y);
      const vert=x===u;
      if(vert)c.rotate(Math.PI/2);
      c.scale(1,vert?(x?1:-1):(y?-1:1));
      const l=vert?v-y:u-x;
      const pts=[[0,0],[-10,-24],[l+10,-24],[l,0]];
      poly(c,[[0,0],[l,0],[l-4,7],[4,7]],grad(c,0,0,0,7,['#0000006e','#00000000']));
      poly(c,pts,E.cloths[t].color);
      poly(c,pts,grad(c,0,-24,0,0,['#001211a6','#ffffff26','#021b1887']),'#021916',1.3);
      line(c,{x:1,y:-2},{x:l-1,y:-2},'#f4ffcc44',1);
      c.restore();
    }
    E.pockets.forEach(([x,y],i)=>{
      const r=E.cap(i,t);
      const mid=x===500;
      c.save();c.translate(x,y);c.scale(x===1000?-1:1,y?-1:1);
      if(mid)box(c,-42,-54,84,31,6,brass,'#332016');
      else{
        c.beginPath();c.moveTo(37,-54);c.lineTo(-9,-54);c.arcTo(-54,-54,-54,-8,45);
        c.lineTo(-54,37);c.lineTo(-28,37);c.quadraticCurveTo(-35,-33,37,-28);
        c.closePath();c.fillStyle=brass;c.fill();c.strokeStyle='#351e16';c.lineWidth=1;c.stroke();
      }
      for(const [a,b] of mid?[[-31,-42],[31,-42]]:[[24,-41],[-41,24]]){
        disc(c,a,b,3,'#6a4026','#ffdc91',.8);
        line(c,{x:a-1.5,y:b-1},{x:a+1.5,y:b+1},'#2b150f');
      }
      disc(c,mid?0:-3,-3,r+3,'#281f1a','#8e663c',1.5);
      disc(c,mid?0:-2,-2,r,grad(c,0,7,0,0,['#000','#02070b','#070a0b','#1a1817'],r),'#03090b',2);
      c.restore();
    });
  }
  const sprites=Array.from({length:16},(_,n)=>{
    const el=surface(112,112),c=el.getContext('2d');
    c.scale(4,4);c.translate(14,14);
    disc(c,0,0,12,n>8?'#fff7dd':ink(n));c.clip();
    if(n>8){
      c.save();c.rotate(-.28);c.fillStyle=ink(n);c.fillRect(-13,-7,26,14);c.restore();
    }
    if(n){
      disc(c,0,0,7.4,'#fffbe8');
      c.font='900 '+(n>9?'10.5':'12.5')+'px Arial';c.textAlign='center';c.textBaseline='middle';
      c.fillStyle='#091220';c.fillText(n,0,.72);
      if(n===6||n===9)c.fillRect(-2.6,5.15,5.2,.75);
    }else disc(c,0,-6,1.1,'#bc3121');
    disc(c,0,0,12,grad(c,-3,-5,0,0,['#ffffef1c','#fff0','#00000006','#00000022','#00000079'],12));
    c.beginPath();c.ellipse(-4,-8,4.4,1.3,-.48,0,tau);c.fillStyle='#ffffffa8';c.fill();
    disc(c,-7,-5,1.1,'#fff');
    return el;
  });
  function arrow(a,b,color,dash){
    line(ctx,a,b,color,1.65,dash);
    const d=Math.atan2(b.y-a.y,b.x-a.x);
    if(Math.hypot(b.x-a.x,b.y-a.y)<24)return;
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(d);
    poly(ctx,[[-9,4],[0,0],[-9,-4],[-6,0]],color);ctx.restore();
  }
  function aim(s,input,guide){
    const cue=E.get(s.balls,0),{end,target,after}=E.preview(s,input);
    if(guide){
      const wrong=end.hit&&!s.breaking&&s.mode!=='practice'&&!E.targets(s).includes(end.hit);
      const color=wrong?'#ff816d':'#ffdf86';
      line(ctx,cue,end,'#ffffffbe',1.35,[8,5]);
      disc(ctx,end.x,end.y,12,'#ffffff15',wrong?color:'#fff',1.6);
      if(guide>=2){
        if(target)arrow(end.hit,target,color,[]);
        if(guide===2&&after)arrow(end,after,'#8bfff1',[5,5]);
        if(guide===3){
          const {path,scratch}=E.trace(s,input),stop=path.at(-1);
          const ink=scratch?'#ff977b':'#8bfff1';
          ctx.beginPath();for(const p of path)ctx.lineTo(p.x,p.y);
          ctx.setLineDash([4,5]);ctx.lineWidth=2.2;ctx.strokeStyle=ink;ctx.stroke();ctx.setLineDash([]);
          disc(ctx,stop.x,stop.y,13,ink+'44',ink,2.2);
          disc(ctx,stop.x,stop.y,3,ink);
        }
      }
    }
    ctx.save();ctx.translate(cue.x,cue.y);ctx.rotate(input.a);ctx.translate(-20-input.p*18,0);
    ctx.shadowColor='#001312a6';ctx.shadowBlur=9;ctx.shadowOffsetY=6;
    poly(ctx,[[-770,-10],[-770,10],[0,4],[0,-4]],grad(ctx,0,-6,0,6,['#6e371f','#f1c67c','#fff3bd','#a76336']));
    ctx.shadowColor='transparent';
    poly(ctx,[[-770,-10],[-770,10],[-360,7],[-360,-7]],grad(ctx,0,-8,0,8,['#090f12','#733829','#bb6d38','#30160f']));
    for(const x of [-426,-417,-386,-377,-362]){
      ctx.fillStyle='#eac575';ctx.fillRect(x,-7,3,14);
    }
    ctx.fillStyle='#f8f2d4';ctx.fillRect(-14,-4.2,13,8.4);
    ctx.fillStyle='#3079a0';ctx.fillRect(-2,-4.1,3.2,8.2);ctx.restore();
  }
  function draw(s,m,input,guide,show,editing,mark,drops=[]){
    if(!background||theme!==s.t)build(s.t);
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,2240,1240);ctx.drawImage(background,0,0);
    ctx.setTransform(2,0,0,2,120,120);
    const balls=(m||s).balls.filter(b=>!b.out);
    if(show&&!editing)aim(s,input,guide);
    if(editing){
      const b=E.get(balls,mark);
      if(b)disc(ctx,b.x,b.y,17,null,'#ffde89',2.4);
      if(s.breaking&&!s.hand&&s.mode!=='practice'){
        ctx.fillStyle='#d1fff220';ctx.fillRect(0,0,250,500);
      }
    }
    for(const b of balls){
      if(m&&Math.hypot(b.vx,b.vy)>300){
        const trail={x:b.x-b.vx*.032,y:b.y-b.vy*.032};
        line(ctx,b,trail,grad(ctx,b.x,b.y,trail.x,trail.y,['#ffffff3b','#ffffff00']),14);
      }
      disc(ctx,b.x+1,b.y+3,14,grad(ctx,b.x,b.y,b.x+1,b.y+3,['#000a','#0007','#0000'],14));
    }
    for(const b of balls)ctx.drawImage(sprites[b.n],b.x-14,b.y-14,28,28);
    for(const b of drops){
      const [x,y]=E.pockets[b.hole]||[b.x,b.y],u=b.life,r=14*u;
      ctx.globalAlpha=u;ctx.drawImage(sprites[b.n],x+(b.x-x)*u-r,y+(b.y-y)*u-r,2*r,2*r);
    }
    ctx.globalAlpha=1;
  }
  window.PoolTable={draw,ink};
})();
