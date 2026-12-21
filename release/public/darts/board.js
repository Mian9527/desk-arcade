'use strict';
(() => {
  const {order,step,hit,point,plan}=Darts,pi=Math.PI;
  const view=document.querySelector('canvas#sheet')||document.querySelector('#board'),ctx=view.getContext('2d');
  const face=document.createElement('canvas');
  const projection=.966;
  function arc(c,r,start=0,end=2*pi) {
    c.beginPath();c.arc(0,0,r,start,end);
  }
  function disk(c,r,color){arc(c,r);c.fillStyle=color;c.fill();}
  function rim(c,r,color,width=1){
    arc(c,r);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function line(c,x,y,X,Y,color,w=1){
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  function gradient(c,x,y,X,Y,...colors){
    const g=c.createLinearGradient(x,y,X,Y);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
  }
  function wedge(c,i,a,b,fill){
    const start=(i-.5)*step-pi/2;
    arc(c,b,start,start+step);
    c.arc(0,0,a,start+step,start,true);
    c.closePath();c.fillStyle=fill;c.fill();
  }
  function woodAndSisal(c){
    let seed=71;
    function rand(){seed=(Math.imul(seed,16807)+13)>>>0;return seed/4294967296;}
    const brass=gradient(c,-70,-209,88,190,'#ffe6a2','#a76a32','#542a15','#ce9250','#ffe3a0','#75441f');
    c.save();c.translate(0,7);
    c.shadowColor='#100705';c.shadowBlur=face.width*.026;c.shadowOffsetY=face.width*.024;
    disk(c,211,'#1c0c09');c.restore();
    for(let i=8;i>0;i--){
      c.save();c.translate(0,i);disk(c,211,i===4?'#764328':'#371708');c.restore();
    }
    disk(c,211,'#351608');rim(c,209,brass,3);
    rim(c,205,'#aa6638',3);rim(c,204,'#4b2416',1);rim(c,202,brass,1.4);
    disk(c,201,gradient(c,-50,-201,42,201,'#353533','#161e1e','#101718','#202829'));
    rim(c,198,'#0008',1.1);rim(c,197,'#f8e4ae55',.5);
    rim(c,173,'#040806',4.3);
    const black='#192426',ivory='#f2d5a0',green='#08765d',red='#cc3828';
    for(let i=0;i<20;i++){
      wedge(c,i,14,170,i%2?ivory:black);
      for(const r of [99,162])wedge(c,i,r,r+8,i%2?green:red);
    }
    disk(c,15.9,green);disk(c,6.35,red);
    // Short scuffs, pinholes and cut fibres, drawn only when the canvas changes size.
    for(let i=0;i<69000;i++){
      const x=rand()*410-205,y=rand()*410-205,r=Math.hypot(x,y);
      if(r>201)continue;
      c.fillStyle=rand()>.53?'#fff7ce24':'#240f0838';
      if(i%10===0){
        c.beginPath();c.ellipse(x,y,.24,.75,rand()*pi,0,pi*2);c.fill();
      }else c.fillRect(x,y,.24+rand()*.47,.23+rand()*.39);
    }
    for(let k=0;k<400;k++){
      const a=rand()*pi*2,r=k<130?rand()*24:rand()*166;
      c.fillStyle='#0d0b0960';c.beginPath();c.arc(r*Math.cos(a),r*Math.sin(a),rand()*.47,0,pi*2);c.fill();
    }
    const light=c.createRadialGradient(-52,-112,17,5,-10,214);
    light.addColorStop(0,'#ffcf7b1e');light.addColorStop(.72,'#f5b73a00');light.addColorStop(1,'#00061451');disk(c,201,light);
    const steel=gradient(c,-140,-170,100,170,'#e6c693','#ffeed3','#ac9c80','#e5d0ab','#998d77');
    for(let pass=0;pass<2;pass++){
      c.save();
      const w=pass ? .68 : 1.43,color=pass?steel:'#26170caa';
      if(!pass)c.translate(.32,.55);
      for(const r of [6.35,15.9,99,107,162,170])rim(c,r,color,w);
      for(let i=0;i<20;i++){
        const a=(i+.5)*step;
        c.save();c.rotate(a);line(c,0,-15.9,0,-171,color,w);c.restore();
      }
      c.restore();
    }
    c.textAlign='center';c.textBaseline='middle';c.font='bold 19px Georgia, serif';
    for(let i=0;i<20;i++){
      const a=step*i,x=184*Math.sin(a),y=-184*Math.cos(a);
      c.fillStyle='#000';c.fillText(order[i],x+.6,y+1.6);
      c.fillStyle=gradient(c,x,y-7,x,y+8,'#fff8d9','#ffe7b7','#cea876');c.fillText(order[i],x,y);
      c.save();c.rotate(a+step/2);c.translate(0,-184);
      disk(c,1.3,brass);c.restore();
    }
    for(let i=0;i<8;i++){
      c.save();c.rotate((i+.5)*pi/4);c.translate(0,-205.4);
      disk(c,2.6,'#2e1d0f');disk(c,2,brass);line(c,-1,1,1,-1,'#402815',.7);c.restore();
    }
  }
  function resize(){
    const size=Math.min(2400,Math.round(view.getBoundingClientRect().width*Math.min(2,devicePixelRatio||1)));
    if(!size||size===view.width&&size===face.width&&face.height===size)return;
    face.width=face.height=view.width=view.height=size;
    const c=face.getContext('2d');
    c.translate(size/2,size/2);c.scale(size/464,projection*size/464);
    woodAndSisal(c);
  }
  const poly=(c,color,...p)=>{
    c.fillStyle=color;c.beginPath();c.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fill();
  };
  function drawDart(c,p,blue=false,f=1,angle=-.86){
    const k=1-f;
    const x=p.x+k*(p.x*.22+42),y=p.y+155*k*k-61*k;
    const length=1+k*2.3;
    c.save();
    c.translate(x,y);c.scale(length,length);c.rotate(angle-k*.28);
    if(f===1){
      c.save();c.rotate(.69);
      c.shadowColor='#000a';c.shadowBlur=view.width*.009;
      line(c,0,0,44,0,'#13090477',2);
      poly(c,'#180b0666',38,0,49,-7,61,-6,59,6,46,5);c.restore();
    }
    const metal=gradient(c,0,-2.4,0,2.4,'#524337','#eee2c9','#fff','#85765c','#272b2c');
    line(c,0,0,52,0,'#111914',1.8);line(c,0,-.38,50,-.38,'#e4e0ce',.74);
    poly(c,metal,8,0,12,-2.5,31,-2.5,36,-1,36,1,31,2.5,12,2.5);
    for(let j=14;j<=30;j+=1.7)line(c,j,-2.3,j,2.3,'#382813',.65);
    line(c,19,-2.6,19,2.6,'#ecb452',2);
    line(c,36,0,57,0,metal,2.5);
    const bright=blue?'#63ffeb':'#ff8056',dark=blue?'#064052':'#670e13',mid=blue?'#139bb5':'#d32921';
    poly(c,'#180c08',46,0,57,-10,74,-10,71,0,76,9,61,9);
    poly(c,gradient(c,56,-9,58,0,bright,mid,dark),47,0,57,-9.5,73,-9.5,70,0);
    poly(c,gradient(c,60,0,60,9,bright,mid,dark),47,0,70,0,75,8.4,61,8.4);
    poly(c,'#ffe2a0',54,0,61,-9.5,64,-9.5,57,0,67,8.4,64,8.4);
    poly(c,mid,49,0,62,-3.2,76,-2.5,70,0);
    line(c,47,0,70,0,'#ffc878',.63);line(c,58,-9.5,72,-9.5,bright,.8);
    c.restore();
  }
  function dot(c,p,r,color){
    c.save();c.translate(p.x,p.y);rim(c,r,'#141615',1.8);rim(c,r,color,.95);c.restore();
  }
  function guide(c,g,route){
    const code=route?.[0]||plan(g)[0],p=point(code);
    if(!p)return;
    if(g.mode==='clock'&&g.target<=20)wedge(c,order.indexOf(g.target),16,170,'#ffd44f55');
    c.save();c.translate(p.x,p.y);c.setLineDash([2.2,1.5]);rim(c,7,'#ffdb73',1.3);c.restore();
  }
  function cross(c,p,actual,held){
    c.save();c.translate(p.x,p.y);
    for(let i=0;i<4;i++){
      c.rotate(pi/2);line(c,7,0,13,0,'#12201f',2.1);line(c,7,0,13,0,'white',1);
    }
    c.restore();
    if(held)line(c,p.x,p.y,actual.x,actual.y,'#fff9',.72);
    dot(c,actual,3.1,'#8bffdf');
    c.save();c.translate(actual.x,actual.y);disk(c,1.2,'#fffaed');c.restore();
  }
  function gauge(c,x,y,power){
    c.save();c.translate(x,y);
    c.lineCap='round';
    line(c,-34,0,34,0,'#102024',10);
    line(c,-33,0,33,0,'#cd8644',5);
    c.lineCap='butt';
    line(c,-9.24,0,9.24,0,'#64f4b4',5);
    line(c,0,-2.5,0,2.5,'#24613b',.8);
    const mark=66*(power-.5);
    line(c,mark,-6,mark,6,'#162923',4);
    line(c,mark,-5,mark,5,'#fffce8',2.6);
    c.restore();
  }
  function render(g,cursor,flight,magnify){
    const size=view.width;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,size,size);
    ctx.drawImage(face,0,0);
    ctx.setTransform(size/464,0,0,size/464*projection,size/2,size/2);
    if(!g){
      drawDart(ctx,{x:-7,y:-103},false,1,-1.08);
      drawDart(ctx,{x:-1,y:-99},false,1,-.79);
      drawDart(ctx,{x:4,y:2},false,1,-.59);return;
    }
    if(cursor)guide(ctx,g,cursor.route);
    for(const p of g.shots)drawDart(ctx,p,g.player===1,1,-.93+p.x*.0018);
    for(const p of g.shots)dot(ctx,p,3.4,g.player?'#87f6ff':'#ffd16b');
    if(flight)drawDart(ctx,flight.p,g.player===1,flight.f,-.93+flight.p.x*.0018);
    if(cursor){
      const {center,actual,held}=cursor;
      cross(ctx,center,actual,held);
      if(magnify){
        ctx.save();
        const x=center.x>0?-148:148,y=center.y>0?-137:137;
        ctx.translate(x,y);
        rim(ctx,61,'#e8c07a',3);disk(ctx,60,'#151c1c');ctx.clip();
        ctx.scale(1.95,1.95);ctx.translate(-actual.x,-actual.y);
        ctx.drawImage(face,-232,-232/projection,464,464/projection);
        cross(ctx,center,actual,held);ctx.restore();
        gauge(ctx,x,y+41*Math.sign(y),actual.power);
      }else if(held)gauge(ctx,Darts.clamp(center.x,-181,181),center.y+(center.y>0?-47:47),actual.power);
    }
  }
  function coords(e){
    const box=view.getBoundingClientRect();
    return {x:464*((e.clientX-box.left)/box.width-.5),y:464*((e.clientY-box.top)/box.height-.5)/projection};
  }
  window.DartBoard={render,resize,coords};
})();
