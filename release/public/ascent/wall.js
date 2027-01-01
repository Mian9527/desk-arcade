'use strict';
function mountain(canvas){
  const c=canvas.getContext('2d');
  let scale,width,base,frame=0;
  function line(points,color,size){
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.strokeStyle=color;c.lineWidth=size;c.stroke();
  }
  function poly(points,color){
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.closePath();c.fillStyle=color;c.fill();
  }
  function oval(x,y,w,h,color){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,2*Math.PI);c.fill();
  }
  function ring(x,y,r,color,size){
    c.strokeStyle=color;c.lineWidth=size;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();
  }
  function sky(level){
    const g=c.createLinearGradient(0,0,0,360);
    g.addColorStop(0,['#4481aa','#71629e','#1a466b'][level%3]);g.addColorStop(.46,'#ffdaaf');g.addColorStop(1,'#63879d');
    c.fillStyle=g;c.fillRect(-width/2,0,width,360);
    oval(-width*.39,86,24,24,'#fff3ca');
    for(let j=0;j<3;j++)for(let i=-Math.ceil(width/240);i<=width/240;i++){
      const x=i*120+35*j,y=110+j*62+32*Math.sin(i*18+j);
      poly([[x-126,360],[x-60,y+64],[x-41,y+58],[x,y],[x+117,360]],['#a4aabd','#758ba5','#426580'][j]);
      poly([[x,y],[x+90,y+86],[x+140,360],[x+24,360]],['#818ea9','#60738f','#314f6a'][j]);
      poly([[x-41,y+58],[x,y],[x+55,y+53],[x+14,y+29],[x+11,y+43],[x-5,y+26]],'#ffe9d4');
    }
  }
  // A continuous faceted ridge. Adjacent strata share their boundary vertices.
  function rock(){
    function vertex(i,j){
      return [(i-3)*46+10*Math.sin(i*37+j*24),base-j*54+14*Math.cos(i*22+j*11)];
    }
    const colors=['#415469','#374c61','#4c6175','#32465b','#293e54','#53687a','#40586f'];
    for(let j=-4;j<22;j++)for(let i=0;i<6;i++){
      const a=vertex(i,j),b=vertex(i+1,j),d=vertex(i,j+1),e=vertex(i+1,j+1);
      if(a[1]<-40||a[1]>460)continue;
      poly([a,b,e,d],'#374c61');
      poly([a,b,d],colors[(j*11+i*5+70)%7]);poly([b,e,d],colors[(j*5+i*3+70)%7]);
      line([d,e],j%3?'#26384977':'#1b3044aa',1);
      if(i===0)line([a,d],'#ffda99',2);
      if((i+j)%3===0)line([d,[d[0]+8,d[1]+11],[d[0]+6,d[1]+19]],'#16263670',1.4);
      for(let k=0;k<12;k++)oval(a[0]+(k*17)%39,a[1]-(k*23)%39,.75,.5,'#bed6dd33');
    }
  }
  function hold(p,i){
    const x=p.x,y=base-p.y;
    c.save();c.translate(x,y);c.rotate(.19*Math.sin(i*23));if(p.thin)c.scale(.78,.75);
    oval(0,5,16,9,'#10203799');
    poly([[-15,1],[-9,-7],[6,-9],[14,-3],[13,5],[5,10],[-9,8]],p.top?'#b26925':p.thin?'#573c7d':'#156076');
    poly([[-15,1],[-9,-7],[6,-9],[14,-3],[9,2],[-7,5]],p.top?'#ffc242':p.thin?'#dca8ff':'#62cace');
    poly([[-15,1],[-9,-7],[6,-9],[14,-3],[3,-5]],p.top?'#fff8ad':'#dbfaff');
    oval(2,-1,2,1.8,'#25394b');oval(2,0,1,.7,'#afc3cb');
    if(p.top)line([[-8,-16],[0,-22],[8,-16]],'#ffe185',3);
    c.restore();
  }
  function leopard(body,selected){
    const {x,y,joints,points}=body;
    const v=base-y;
    line([[0,-50],[x,v+16]],'#583f34',4);
    line([[0,-50],[x,v+16]],'#fbbb62',2);
    // Two-link inverse kinematics. Elbows bend down and knees bend out.
    points.forEach((p,i)=>{
      const hand=i<2,side=(i%2?1:-1)*(hand?-1:1),a=joints[i],dx=p.x-a.x,dy=p.y-a.y;
      const length=Math.hypot(dx,dy)||1;
      const h=Math.sqrt(Math.max(0,(hand?43:45.5)**2-length**2/4));
      const joint=[a.x+dx/2-side*dy*h/length,base-a.y-dy/2-side*dx*h/length];
      const root=[a.x,base-a.y],end=[p.x,base-p.y];
      line([root,joint,end],'#122238',hand?15:18);
      line([root,joint,end],hand?'#ee5939':'#234268',hand?11:14);
      line([root,joint],hand?'#ff9055':'#41648c',hand?7:10);
      line([joint,end],hand?'#d7e4e9':'#31547d',hand?9:10);
      if(hand)for(const t of [.25,.46,.72])oval(joint[0]*(1-t)+end[0]*t,joint[1]*(1-t)+end[1]*t,2.4,2,'#45586a');
      if(i===selected)ring(...end,14,'#fff4ba',2);
      oval(...end,10,7,'#132439');oval(end[0],end[1]-2,9,6,hand?'#f1f0df':'#f69543');
      if(hand)for(const k of [-4,0,4])oval(end[0]+k,end[1]-5,1.7,2,'#64768a');
    });
    c.save();c.translate(x,v);
    const tail=Array.from({length:26},(_,i)=>{
      const t=i/25,u=1-t;
      return [3*u*u*t*23-16*t*t*t,17*u**3+3*u*u*t*58+3*u*t*t*78+56*t**3];
    });
    line(tail,'#24354b',12);line(tail,'#b7cadd',9);
    for(const k of [7,10,14,18,22])line([tail[k-1],tail[k]],'#34465b',7);
    oval(-16,56,5,5,'#f2f4ee');
    poly([[-22,-24],[0,-33],[22,-24],[15,16],[11,25],[-11,25],[-16,14]],'#ac372c');
    poly([[-21,-24],[0,-33],[20,-24],[12,9],[-13,11]],'#ff7647');
    line([[-15,-20],[-7,13],[8,13],[15,-20]],'#25364d',4);
    line([[-14,14],[0,17],[14,14]],'#15253a',8);ring(0,16,5,'#ffe188',2);
    poly([[-6,-9],[0,-16],[7,-9],[0,-11]],'#ffefbc');
    for(const side of [-1,1]){
      oval(side*15,-54,7,8,'#263c52');oval(side*15,-54,4,5,'#9aaebe');
    }
    oval(0,-42,21,19,'#354960');oval(0,-43,20,17,'#ecf1ee');oval(0,-46,18,14,'#b4c9d7');
    for(const [a,b] of [[-13,-46],[1,-55],[10,-49],[6,-38],[-5,-41],[-8,-53],[15,-40]]){
      oval(a,b,3,2.8,'#374d62');oval(a,b,1.3,1.2,'#94abbf');
    }
    c.restore();
  }
  function draw(s,selected,choices,index,previous,fall){
    cancelAnimationFrame(frame);
    const start=performance.now(),goal=Ascent.pose(s),from=previous?Ascent.pose(previous):goal;
    const duration=previous&&!matchMedia('(prefers-reduced-motion: reduce)').matches?(fall?520:240):0;
    const {clientWidth:w,clientHeight:h}=canvas;
    scale=Math.min(w/296,h/360);width=w/scale;
    const ratio=Math.min(devicePixelRatio,2);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    c.setTransform(scale*ratio,0,0,scale*ratio,w*ratio/2,(h-360*scale)*ratio/2);
    c.lineCap='round';c.lineJoin='round';
    function render(now){
      const t=duration?Math.min(1,Math.max(0,(now-start)/duration)):1;
      const mix=(a,b)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
      const body=mix(from,goal);
      body.points=goal.points.map((p,i)=>mix(from.points[i],p));
      body.joints=goal.joints.map((p,i)=>mix(from.joints[i],p));
      base=218+body.y;
      sky(s.level);rock();
      Ascent.routes[s.level].holds.forEach(hold);
      c.save();
      if(fall)c.translate(0,Math.sin(Math.PI*t)*48);
      leopard(body,selected);c.restore();
      choices.forEach(({id,slip},i)=>{
        const p=Ascent.routes[s.level].holds[id],x=p.x,y=base-p.y;
        c.setLineDash(i===index?[]:[3,4]);
        ring(x,y,18,slip?'#ff7767':'#acffe2',i===index?3:1.6);c.setLineDash([]);
        if(i===index){
          const side=x>0?1:-1;
          poly([[x+side*20,y],[x+side*30,y-5],[x+side*30,y+5]],slip?'#ff7767':'#acffe2');
        }
      });
      if(t<1)frame=requestAnimationFrame(render);
    }
    render(start);
  }
  function hit(e,s){
    const b=canvas.getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/scale;
    const y=base-180-(e.clientY-b.top-b.height/2)/scale;
    let best=22,id=-1;
    Ascent.routes[s.level].holds.forEach((p,i)=>{
      const d=Math.hypot(x-p.x,y-p.y);
      if(d<best){id=i;best=d}
    });
    return id;
  }
  return {draw,hit};
}
