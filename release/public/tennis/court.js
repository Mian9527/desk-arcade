'use strict';
function stadium(canvas,T){
  const c=canvas.getContext('2d');
  const grass=[
    ['#267d61','#319e70','#36a574','#155e50'],
    ['#a04432','#d67146','#db774d','#85372f'],
    ['#13687a','#288fbb','#2b95c2','#184863']
  ];
  const colors=['#d9ff56','#ff7657'],white='#fffdea',navy='#102e31';
  function xy(x,y,z=0){
    const k=1/(1-.016*y);
    return [500+51*k*x,322+k*(21*y-44*z),k];
  }
  function line(points,color,width=1){
    c.beginPath();for(const p of points)c.lineTo(p[0],p[1]);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function poly(points,color){
    c.beginPath();for(const p of points)c.lineTo(p[0],p[1]);
    c.closePath();c.fillStyle=color;c.fill();
  }
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function oval(x,y,w,h,color,r=0,stroke=0){
    c.beginPath();c.ellipse(x,y,w,h,r,0,2*Math.PI);
    if(stroke){c.lineWidth=stroke;c.strokeStyle=color;c.stroke()}
    else{c.fillStyle=color;c.fill()}
  }
  function text(s,x,y,font,fill=white){
    c.fillStyle=fill;c.font='900 '+font+'px system-ui';c.textAlign='center';c.fillText(s,x,y);
  }
  function area(x,y,a,b,col){poly([xy(x,y),xy(a,y),xy(a,b),xy(x,b)],col)}
  let background,stage,scale;
  function field(i){
    const [out,light,dark,trim]=grass[i],w=T.W,d=T.D,h=T.BOX;
    rect(0,0,1000,740,out);
    for(let j=0;j<14;j++)area(-5.47,-d+j*d/7,5.47,-d+(j+1)*d/7,j%2?light:dark);
    for(let j=0;j<1400;j++){
      const x=(j*811)%1001,y=(j*433)%741;
      rect(x,y,2+j%5,1,j%2?'#043c3612':'#fffdd812');
    }
    for(const x of [-5.47,-w,w,5.47])line([xy(x,-d),xy(x,d)],white,3);
    for(const s of [-1,1]){
      line([xy(-5.47,s*d),xy(5.47,s*d)],white,3.4);
      line([xy(-w,s*h),xy(w,s*h)],white,3);
      line([xy(0,s*d),xy(0,s*(d-.39))],white,3);
    }
    line([xy(0,-h),xy(0,h)],white,3);
    // Sunlit bleachers and spectators
    rect(0,0,1000,92,navy);
    for(let row=0;row<3;row++){
      const y=row*17+3;
      rect(0,y,1000,4,'#517969');
      for(let j=0;j<44;j++){
        const x=j*24+row*9;
        if(j%9===3)continue;
        oval(x,y,10,9,['#fcf5cb','#ef805a','#459b84','#89c8b1','#dfeb81'][(row+j*j+3*j)%5]);
        oval(x,y-8,6,6,j%3?'#e5966c':'#b66946');
        rect(x-7,y-13,13,5,j%2?navy:white);
      }
    }
    rect(0,42,1000,52,trim);
    rect(0,42,1000,5,white);
    rect(0,89,1000,6,'#082d33aa');
    for(let j=0;j<5;j++){
      const x=j*210+78;
      for(let k=0;k<3;k++)poly([[x+k*12,77],[x+10+k*12,58],[x+18+k*12,58],[x+8+k*12,77]],'#ffffff80');
      oval(x+57,67,10,10,'#ffffff80');
    }
    for(const s of [-1,1]){
      const x=s<0?42:958;
      for(const y of [150,545]){
        rect(x-19,y-26,38,81,trim);
        rect(x-22,y-33,44,78,'#f8cd89');
        for(let j=0;j<6;j++)rect(x-22,y-30+12*j,44,3,'#ad6f4b');
        oval(x,y-5,53,47,'#082d3355');
        for(let j=0;j<10;j++){
          const a=j*Math.PI/5;
          poly([[x,y-27],[x+50*Math.cos(a),y-27+40*Math.sin(a)],
            [x+50*Math.cos(a+.63),y-27+40*Math.sin(a+.63)]],j%2?'#ff7958':white);
        }
        oval(x,y-27,5,5,navy);
      }
    }
    poly([[0,383],[178,740],[0,740]],'#083e392f');
    poly([[856,94],[1000,94],[1000,400]],'#083e392f');
    background=document.createElement('canvas');background.width=canvas.width;background.height=canvas.height;
    background.getContext('2d').drawImage(canvas,0,0);
  }
  function net(){
    poly([[189,323],[811,323],[846,341],[221,341]],'#082c3450');
    rect(189,281,622,41,'#0b242c6b');
    for(let x=190;x<=810;x+=6)rect(x,282,1,40,'#102e31aa');
    for(let y=282;y<323;y+=6)rect(190,y,620,1,'#102e31aa');
    for(const x of [187,813]){
      rect(x-5,267,10,58,navy);rect(x-5,267,10,5,white);
      oval(x,325,12,4,navy);
    }
    line([[188,276],[500,281],[812,276]],white,6);
    rect(498,281,4,41,white);
  }
  function player(p,i,time,serving,hit){
    const [x,y,k]=xy(p.x,p.y);
    c.save();c.translate(x,y);c.scale(k,k);
    const col=colors[i],skin=i?'#be734e':'#f0a276',shirt=i?'#f3553b':'#c0e32c';
    oval(13,1,31,9,'#052c3852',.12);
    oval(0,0,29,10,col,0,2.4);
    const foot=p.run?Math.sin(p.foot):0,up=p.swing/.29;
    const hand=i?-1:1;
    const sway=Math.sin(time*4+i)*1.4-4*Math.abs(foot);
    c.lineCap='round';c.lineJoin='round';
    for(const s of [-1,1]){
      const fx=s*(12+7*foot),fy=-3-Math.max(0,s*foot)*9;
      line([[s*7,-27+sway],[s*13,-16+sway],[fx,fy]],skin,9);
      line([[fx,-10+fy],[fx,fy]],white,8);line([[fx-3,fy],[fx+6,fy]],navy,9);
      line([[fx-3,fy-2],[fx+5,fy-2]],white,7);
    }
    c.translate(0,sway);
    poly([[-15,-38],[15,-38],[18,-20],[3,-19],[0,-24],[-3,-19],[-18,-20]],navy);
    line([[-14,-55],[0,-50],[14,-55]],shirt,13);
    poly([[-17,-55],[0,-62],[17,-55],[13,-33],[-14,-33]],col);
    rect(-14,-36,27,4,shirt);
    if(!i)text('1',0,-40,16,navy);
    for(const s of [-1,1]){
      const racket=s===hand;
      const ax=s*22+(racket?up*p.reach*14:0),ay=-37-(racket?up*21:serving?31:3);
      line([[s*16,-50],[s*22,-43],[ax,ay]],skin,8);
      oval(ax,ay,5,5,white);
      if(racket){
        c.save();c.translate(ax,ay);
        c.rotate(s*(1.08-2.1*Math.sin(up*Math.PI))-(serving?s*.72:0));
        line([[0,0],[0,-19]],navy,5);
        oval(0,-31,11,15,'#dbfff78c');oval(0,-31,12,16,navy,4);
        oval(0,-31,12,16,white,2);
        for(const r of [-6,-2,2,6])line([[r,-42],[r,-20]],'#183f4577',1);
        c.restore();
      }
    }
    oval(0,-68,14,15,skin);
    oval(0,i?-76:-70,15,i?9:15,navy);
    if(i){rect(-7,-69,3,4,navy);rect(4,-69,3,4,navy)}
    rect(-15,-77,30,6,white);
    rect(-17,-74,34,2,col);
    if(hit)poly([[-9,-98],[9,-98],[0,-89]],col);
    c.restore();
  }
  function ball(x,y,z){
    const [u,v,k]=xy(x,y,z);
    oval(u,v,10*k,10*k,navy);
    oval(u,v,8.3*k,8.3*k,'#f6ff39');
    oval(u-2*k,v-3*k,3*k,2*k,white,-.5);
  }
  let trail=[],rings=[];
  function draw(m,clock,events,inputs){
    const ratio=Math.min(2,Math.max(1,canvas.clientWidth*devicePixelRatio/1000));
    if(scale!==ratio||stage!==m.court){
      stage=m.court;scale=ratio;
      canvas.width=Math.round(1000*ratio);canvas.height=Math.round(740*ratio);
      c.setTransform(canvas.width/1000,0,0,canvas.height/740,0,0);field(stage);
    }else c.drawImage(background,0,0,1000,740);
    for(const e of events){
      if(e.type==='hit'||e.type==='bounce')rings.push({...e,t:clock});
    }
    const b=m.ball;
    if(m.phase==='serve'){
      trail=[];rings=[];
      const a=T.serveAim(m),s=m.server?-1:1;
      area(0,0,-m.sign*T.W,-s*T.BOX,'#eeff633d');
      const [x,y]=xy(a.x,a.y),p=m.players[m.server];
      c.setLineDash([5,9]);line([xy(p.x,p.y),[x,y]],'#fffbd69e',2);c.setLineDash([]);
      oval(x,y,22,10,a.ok?'#eaff57':'#ff532b',0,5);
      oval(x,y,6,3,white);
    }else if(b){
      const [x,y,k]=xy(b.x,b.y);
      oval(x,y,10*k,4*k,'#07282b99');
      if(!b.bounces){
        const [tx,ty]=xy(b.tx,b.ty);
        oval(tx,ty,18,8,'#fffbd8be',0,2);oval(tx,ty,4,2,white);
      }
    }
    // When preparing a return, show the chosen lane and depth on the opposite court.
    if(m.phase==='play'){
      const i=1-b.from,a=inputs[i];
      if(a.hit){
        const short=a.hit==='drop',high=a.hit==='lob';
        const x=Math.min(1,Math.max(-1,a.aim))*(short?2.82:3.55);
        const depth=short?2.3:high?10.9:Math.abs(m.players[i].y)<8?7.7:10.3;
        const [u,v,k]=xy(x,(i?1:-1)*depth);
        c.save();c.translate(u,v);c.scale(k,k);
        oval(0,0,30,13,'#082f2870');
        for(const s of [-1,1])line([[s*15,-11],[s*30,0],[s*15,11]],colors[i],4);
        text(short?'短':high?'高':'击',0,6,16);
        c.restore();
      }
    }
    player(m.players[1],1,clock,m.phase==='serve'&&m.server===1,inputs[1].hit);
    net();
    player(m.players[0],0,clock,m.phase==='serve'&&m.server===0,inputs[0].hit);
    rings=rings.filter(e=>clock-e.t<.33);
    for(const e of rings){
      const r=(clock-e.t)*3,[x,y]=xy(e.x,e.y,e.z);
      c.globalAlpha=1-r;
      if(e.type==='hit'){
        for(let j=0;j<8;j++){
          const a=j*Math.PI/4;
          line([13+r*19,25+r*31].map(q=>[x+Math.cos(a)*q,y+Math.sin(a)*q]),white,3);
        }
      }else oval(x,y,8+32*r,3+14*r,white,0,3);
      c.globalAlpha=1;
    }
    if(b){
      if(m.phase==='play'){
        trail.push([...xy(b.x,b.y,b.z),clock]);trail=trail.filter(q=>clock-q[3]<.113);
        for(let j=1;j<trail.length;j++)line([trail[j-1],trail[j]],'#fff86795',j*10/trail.length);
      }
      ball(b.x,b.y,b.z);
    }else{
      const p=m.players[m.server];ball(p.x+(m.server?.53:-.53),p.y,1.58);
    }
  }
  function world(e){
    const r=canvas.getBoundingClientRect(),u=(e.clientX-r.left)*1000/r.width-500,v=(e.clientY-r.top)*740/r.height-322;
    const y=v/(21+.016*v);
    return {x:u*(1-.016*y)/51,y};
  }
  return {draw,world};
}
