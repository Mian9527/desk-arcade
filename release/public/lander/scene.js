'use strict';
function lunarScene(canvas){
  const ctx=canvas.getContext('2d'),back=document.createElement('canvas');
  let scale,ox,oy,w,h,key;
  const X=x=>ox+x*scale,Y=y=>oy-y*scale;
  function line(c,points,color,width=1,fill=false){
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    if(fill){c.fillStyle=color;c.fill()}
    else{c.lineWidth=width;c.strokeStyle=color;c.stroke()}
  }
  function oval(c,x,y,r,t,color){
    c.beginPath();c.ellipse(x,y,r,t,0,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function ramp(c,x,y,u,v,...colors){
    const g=c.createLinearGradient(x,y,u,v);
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
    return g;
  }
  function landscape(s){
    const c=back.getContext('2d'),initial=Lander.start(s.index);
    let seed=541+s.index;
    const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    const hue=[210,234,269,193][s.index%4];
    const reserve=w<520&&initial.x>0?52:0;
    ox=(w-reserve)*.5;oy=h*.84;
    scale=Math.min((w-reserve)/(Math.max(17,Math.max(Math.abs(initial.x),Math.ceil(Math.abs(s.x)/5)*5)+5)*2),h*.69/(Math.max(initial.y,Math.ceil(s.y/5)*5)+5));
    const tint=(l,sat=45)=>'hsl('+hue+' '+sat+'% '+l+'%)';
    c.fillStyle=ramp(c,0,0,0,h*.82,'#030919',tint(17),tint(42),'#ffe4bd');
    c.fillRect(0,0,w,h);
    for(let i=0;i<w*h/1300;i++){
      c.globalAlpha=.2+rand()*.8;
      oval(c,rand()*w,rand()*h*.79,rand()*1.45,.8,'white');
    }
    c.globalAlpha=1;
    const cx=w*(initial.x>0?.2:.8),cy=h*.32,r=h*.19;
    const glow=c.createRadialGradient(cx,cy,r*.84,cx,cy,r*1.7);
    glow.addColorStop(0,'#ccefff88');glow.addColorStop(1,'#62aaff00');
    oval(c,cx,cy,2*r,2*r,glow);
    oval(c,cx,cy,r,r,ramp(c,cx-r,cy-r,cx+r,cy+r,'#fffad2','#99cfe5',tint(36),tint(15)));
    c.save();c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.clip();
    c.translate(cx,cy);c.rotate(-.26);
    for(let i=0;i<35;i++)oval(c,(rand()-.5)*r*2,(rand()-.5)*r*2,r*rand(),r*rand()*.07,'#e3faff24');
    oval(c,r*.28,r*.21,r,r,'#081333db');c.restore();
    for(let i=0;i<4;i++){
      const peaks=[[0,h]];
      for(let x=0;x<w+80;x+=30+rand()*45)peaks.push([x,h*(.56+.076*i+.125*rand()+.045*Math.sin(x/90+i))]);
      peaks.push([w,h]);
      line(c,peaks,tint(42-i*8,25),1,true);
      for(let j=1;j<peaks.length-2;j++){
        const [x,y]=peaks[j];
        line(c,[peaks[j],peaks[j+1],[x-45,y+h*.18]],'#b7ddff24',1,true);
      }
    }
    const surface=x=>Y(Lander.ground(s,(x-ox)/scale));
    const rim=[];
    for(let x=0;x<=w+2;x+=2)rim.push([x,surface(x)+(Math.abs(x-ox)>s.pad*scale?rand()*2:0)]);
    line(c,[[0,h],...rim,[w,h]],ramp(c,0,h*.57,0,h,'#938ea1','#44465d','#111a30'),1,true);
    line(c,rim,'#ede3db',2);
    for(let i=0;i<w*.9;i++){
      const x=rand()*w,y=surface(x)+rand()*h*.25+4,a=1+rand()**5*scale;
      oval(c,x,y,a,a*.25,'#b3c1d42e');
      oval(c,x+1,y-1,a,a*.21,'#040b2080');
    }
    const d=s.pad*scale;
    c.fillStyle='#091b2b';c.fillRect(ox-d,oy,d*2,13);
    for(let j=-d;j<d-6;j+=13)line(c,[[ox+j,oy+11],[ox+j+5,oy+4]],'#e79b47',4);
    c.shadowColor='#67fff1';c.shadowBlur=11;
    line(c,[[ox-d,oy],[ox+d,oy]],'#80ffef',3);
    for(const m of [-1,1]){
      const x=ox+d*m;
      line(c,[[x,oy],[x,oy-13]],'#cef6fe',2);
      oval(c,x,oy-13,4,4,'#80fff0');
    }
    c.shadowBlur=0;
  }
  function ship(s){
    const c=ctx;
    c.save();c.translate(X(s.x),Y(s.y));c.rotate(s.angle*Math.PI/180);
    c.scale(scale/20,scale/20);
    if(s.thrust){
      const flame=32+9*Math.sin(s.tick*1.2);
      c.shadowColor='#ff924a';c.shadowBlur=15;
      line(c,[[-11,-10],[0,flame],[11,-10]],ramp(c,0,-10,0,flame,'white','#ffce66','#f55b2500'),1,true);
      oval(c,0,-4,6,16,'#fffbe3');c.shadowBlur=0;
    }
    line(c,[[-13,-26],[-17,-10],[17,-10],[13,-26]],'#172036',1,true);
    for(const m of [-1,1]){
      c.save();c.scale(m,1);
      line(c,[[20,-36],[40,-2],[15,-22]],'#26304c',7);
      line(c,[[20,-36],[40,-2],[15,-22]],'#d0e6f1',3);
      line(c,[[34,-2],[46,-2]],'#ffa045',5);c.restore();
    }
    oval(c,0,-51,29,34,ramp(c,-25,-64,26,-34,'white','#dff5ff','#67819e'));
    line(c,[[-28,-34],[28,-34],[23,-23],[-23,-23]],'#fa8131',1,true);
    oval(c,0,-55,21,21,'#ef8934');oval(c,0,-55,18,18,'#0a2644');
    for(const m of [-1,1]){
      oval(c,m*5,-62,3.7,9,'#fffaf0');oval(c,m*5,-62,1.6,6,'#f29c90');
    }
    oval(c,0,-51,12,10,'#fffaf0');
    for(const m of [-1,1])oval(c,m*5,-52,1.8,2.5,'#162840');
    oval(c,0,-49,2,1.5,'#e98072');c.restore();
  }
  return function draw(s,trail){
    const ratio=Math.min(2,devicePixelRatio);
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    const next=[w,h,ratio,s.index,Math.ceil(Math.max(Math.abs(s.x),Math.abs(Lander.missions[s.index][1]))/5),Math.ceil(Math.max(s.y,Lander.missions[s.index][2])/5)].join();
    if(next!==key){
      canvas.width=back.width=w*ratio;canvas.height=back.height=h*ratio;
      back.getContext('2d').scale(ratio,ratio);ctx.scale(ratio,ratio);
      landscape(s);key=next;
    }
    ctx.drawImage(back,0,0,w,h);
    const project=([x,y])=>[X(x),Y(y)];
    line(ctx,trail.map(project),'#9befffaa',2);
    if(!s.result){
      const p=Lander.predict(s),x=X(p.x),y=Y(p.y);
      const col=Math.abs(p.x)+2<=s.pad?'#8dffdf':'#ffc37d';
      ctx.setLineDash([4,5]);
      line(ctx,[[X(s.x),Y(s.y)],...p.path.map(project),[x,y]],col,2);
      ctx.setLineDash([]);
      line(ctx,[[x-9,y-8],[x,y],[x+9,y-8]],col,3);
    }
    if(s.thrust&&s.y<5){
      for(let i=0;i<38;i++){
        const t=(i/38+s.tick/44)%1;
        oval(ctx,X(s.x+(i%2?1:-1)*t*7),oy-13*Math.sin(t*3),t*9,3,'#fce7cd55');
      }
    }
    ship(s);
  };
}
