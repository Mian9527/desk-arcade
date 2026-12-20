'use strict';
const Chart = (() => {
  const {W,H,U,vec}=Sail, tau=2*Math.PI;
  const canvas=document.querySelector('canvas'), screen=canvas.getContext('2d');
  const base=document.createElement('canvas');
  for(const a of [canvas,base]){a.width=W*2;a.height=H*2;a.getContext('2d').scale(2,2);}
  let c=screen,cache=null,seed=0;
  function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
  function line(p,color,w=1,dash=[]){
    c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.strokeStyle=color;c.lineWidth=w;c.setLineDash(dash);c.stroke();c.setLineDash([]);
  }
  function fill(color,stroke,w=1){
    if(color){c.fillStyle=color;c.fill();}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}
  }
  function poly(p,...style){
    c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();fill(...style);
  }
  function oval(x,y,rx,ry,...style){c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);fill(...style);}
  function label(word,x,y,color,size=15,bg){
    c.font='bold '+size+'px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
    if(bg){const w=c.measureText(word).width+12;x=Math.max(w/2+2,Math.min(W-w/2-2,x));c.beginPath();c.roundRect(x-w/2,y-size/2-4,w,size+8,5);fill(bg);}
    else{c.lineWidth=3;c.strokeStyle='#082e3ecd';c.strokeText(word,x,y);}
    c.fillStyle=color;c.fillText(word,x,y);
  }
  function compass(x,y,r){
    c.save();c.translate(x,y);c.globalAlpha=.32;
    for(const size of [r,r*.94,r*.63])oval(0,0,size,size,null,'#f6e6aa',1.6);
    for(let j=0;j<32;j++){
      c.rotate(Math.PI/16);line([[r*.94,0],[r,0]],'#ffedc2',j%4?1:4);
      if(j%4)continue;
      const n=j%8?r:r*.68;
      poly([[0,0],[n,0],[r*.17,r*.09]],'#f9ecb9');
      poly([[0,0],[n,0],[r*.17,-r*.09]],'#083543');
    }
    c.restore();
  }
  function island(a){
    const {x,y,r}=a;
    const edge=Array.from({length:48},(_,j)=>[j*tau/48,.94+rnd()*.13]);
    const rim=(scale,off)=>edge.map(([t,k])=>[x+Math.cos(t)*r*k*scale,y+Math.sin(t)*r*k*scale+off]);
    poly(rim(1.25,0),'#90ffdb47','#b5efcf99',1);
    poly(rim(1.11,1),'#fdf3b583','#fdffdf',2);
    poly(rim(1,5),'#805331','#48442a',2);
    poly(rim(1,-2),'#eeb963','#f7db87',3);
    poly(rim(.85,-4),'#7e873d','#ffe086',3);
    for(let i=0;i<26;i++){
      const t=rnd()*tau,d=r*.75*rnd(),u=x+Math.cos(t)*d,v=y+Math.sin(t)*d;
      const size=6+rnd()*10;
      oval(u,v,size,size*.84,'#254f37','#344b2f');
      oval(u-2,v-4,size*.9,size*.72,rnd()>.5?'#688940':'#47753e','#94ad51',1.5);
    }
    for(let i=-1;i<2;i++){
      const u=x+i*r*.34,v=y+Math.abs(i)*12,h=r*(i?.52:1);
      poly([[u-h*.53,v],[u-5,v-h],[u+5,v-h*.94],[u+h*.5,v]],'#684938','#374b38',2);
      poly([[u-h*.53,v],[u-5,v-h],[u+5,v-h*.94],[u-3,v-h*.6],[u+2,v-h*.37],[u-h*.26,v-h*.18]],'#c28b4e');
      line([[u-h*.54,v],[u-5,v-h],[u+3,v-h*.96]],'#f1c775',2);
    }
    for(let j=0;j<6;j++){
      const u=x+(rnd()-.5)*r,v=y+r*.5+rnd()*8;
      line([[u,v],[u-3,v-20]],'#5b3821',3);
      for(let k=0;k<5;k++){
        const t=k*tau/5;
        poly([[u-3,v-19],[u-3+8*Math.cos(t),v-25+5*Math.sin(t)],[u-3+15*Math.cos(t),v-18+10*Math.sin(t)]],'#345531','#94af43');
      }
    }
  }
  function terrain(b){
    cache=b;c=base.getContext('2d');seed=b.k+7;
    const bg=c.createLinearGradient(0,0,W,H);
    bg.addColorStop(0,'#105267');bg.addColorStop(.5,b.k===6?'#173d59':'#238686');bg.addColorStop(1,'#144459');
    c.fillStyle=bg;c.fillRect(0,0,W,H);
    for(let i=0;i<3500;i++){
      const x=rnd()*W,y=rnd()*H,w=2+rnd()*22;
      line([[x,y],[x+w*.48,y-1-rnd()*2],[x+w,y]],i%2?'#d6ffde21':'#113c4c26',rnd()*2);
    }
    for(let i=0;i<12;i++){
      const t=i*tau/12;
      line([[150,484],[150+1180*Math.cos(t),484+1180*Math.sin(t)]],'#e4efbd29');
    }
    for(let i=0;i<960;i+=80){
      line([[i,0],[i,H]],'#ccedd623');line([[0,i],[W,i]],'#ccedd623');
    }
    compass(150,484,96);
    for(const {x,y,r} of b.reef){
      oval(x,y,r,r,'#ecb5535c','#fada8b',1.5);
      for(let i=0;i<33;i++){
        const t=rnd()*tau,d=rnd()*r*.9,u=x+Math.cos(t)*d,v=y+Math.sin(t)*d;
        poly([[u-7,v],[u-1,v-6],[u+5,v]],'#926b44','#edc481');
        line([[u-6,v+1],[u+6,v+1]],'#daefc5',2);
      }
      label('浅 滩',x,y,'#ffe3a0',16);
    }
    for(const a of b.land)island(a);
    if(b.weather==='薄雾'){
      for(let i=0;i<40;i++){
        const x=rnd()*W,y=rnd()*H;
        const g=c.createRadialGradient(x,y,0,x,y,125);
        g.addColorStop(0,'#eef5ed36');g.addColorStop(1,'#eef5ed00');oval(x,y,125,125,g);
      }
    }
    for(let i=0;i<960;i+=16){
      for(const y of [0,H])line([[i,y],[i,y+(y?-1:1)*(i%80?5:11)]],'#ffebae80',2);
      for(const x of [0,W])line([[x,i],[x+(x?-1:1)*(i%80?5:11),i]],'#ffebae80',2);
    }
    c=screen;
  }
  function marker(a,text,color,t){
    const {x,y,r}=a;
    c.save();c.setLineDash([8,5]);c.lineDashOffset=-t*10;
    oval(x,y,r,r,color+'24',color,3);c.restore();
    oval(x,y,10+Math.sin(t*3)*4,10+Math.sin(t*3)*4,null,color,2);
    line([[x-17,y],[x+17,y]],color,2);line([[x,y-17],[x,y+17]],color,2);
    label(text,x,y+(text.startsWith('臼炮')?(y<95?64:-65):-32),color,16,'#0d2b38ca');
  }
  function boat(s,x,y,h,time,selected){
    const ally=!s.ai, color=ally?'#81fff4':'#ff9070',flag=ally?'#007a96':'#b52f1f';
    c.save();c.translate(x,y);
    if(selected)oval(0,0,42,42,'#fbe47d16','#ffdc79',3);
    if(s.ai==='king'||s.hull===2)c.scale(1.15,1.15);
    c.translate(0,1.7*Math.sin(time*2.4+s.id));
    c.save();c.rotate(h*U);
    for(let i=0;i<3;i++)oval(-3,0,37+i*3,15+i*3,null,'#dcffef61',1.7);
    poly([[-30,-12],[6,-13],[33,-1],[8,14],[-28,12]],'#341e1c','#152833',3);
    poly([[-29,-9],[-4,-12],[12,-10],[33,0],[12,10],[-4,12],[-29,9]],'#ad5b2b','#f4ae53',2);
    line([[-22,0],[42,0]],'#492c1f',3);
    for(let i=-16;i<14;i+=10)line([[i,-15],[i,15]],'#24212a',4);
    for(const offs of [-1,1])line([[-26,offs*7],[12,offs*8],[28,0]],'#ffda86',1.6);
    poly([[45,0],[35,-6],[37,0],[35,6]],color,'#092f43',1.8);
    c.restore();
    const [dx,dy]=vec(h);
    const towers=[-14,9].sort((a,b)=>(a-b)*dy);
    for(const n of towers){
      const px=dx*n,py=dy*n,ht=n<0?32:24;
      line([[px,py+2],[px,py-ht-5]],'#3d241c',3);
      line([[px-dy*13,py+dx*8],[px,py-ht],[px+dy*13,py-dx*8]],'#39251f',1);
      const w=7+Math.abs(dy)*5;
      const cloth=c.createLinearGradient(px-w,py,px+w,py);
      cloth.addColorStop(0,'#ab6829');cloth.addColorStop(.42,'#fff6c5');cloth.addColorStop(1,'#f9bc67');
      for(let j=0;j<2;j++){
        const top=py-ht+4+j*ht*.42,wide=w*(j?.99:.72),bot=top+ht*.38;
        c.beginPath();c.moveTo(px-wide,top);c.lineTo(px+wide,top-2);
        c.quadraticCurveTo(px+wide+6,bot-4,px+wide+2,bot);
        c.lineTo(px-wide+1,bot+2);c.quadraticCurveTo(px-wide+5,bot-3,px-wide,top);
        fill(j?cloth:flag,'#442c25',1.3);
        line([[px-wide-2,top],[px+wide+2,top-2]],'#3c271f',1.5);
      }
      poly([[px,py-ht-6],[px-15,py-ht-3+2*Math.sin(time*5)],[px,py-ht]],flag,'#ffdb8b');
    }
    c.restore();
  }
  function fan(s){
    const color=s.ai?'#ff956f':'#a4ffdf';
    for(const side of [-2,2]){
      const h=(s.h+side)*U, a=s.arc*Math.PI/180;
      c.beginPath();c.moveTo(s.x,s.y);c.arc(s.x,s.y,s.reach,h-a,h+a);c.closePath();
      fill(color+'29',color+'bc',2);
    }
  }
  function track(s,t){
    const color=s.ai?'#ff9374':'#95fff7',p=s.path.map(a=>[a.x,a.y]);
    line(p,'#092f4099',7);c.lineDashOffset=-t*20;line(p,color,3.5,[8,5]);c.lineDashOffset=0;
    c.save();c.translate(s.x,s.y);c.rotate(s.h*U);
    poly([[23,0],[-13,-13],[-7,0],[-13,13]],'#092737d9',color,3);c.restore();
  }
  function draw(b,p,selected,t,progress=null,inspect=-1,paths=[]){
    if(cache!==b)terrain(b);
    c.drawImage(base,0,0,W,H);
    const [wx,wy]=vec(b.wind),drift=t*(b.weather==='疾风'?34:14);
    for(let i=0;i<65;i++){
      const x=((i*173+wx*drift)%1000+1000)%1000-20,y=((i*217+wy*drift)%H+H)%H+3*Math.sin(t+i);
      line([[x-8,y],[x,y+2],[x+8,y]],'#cefff845',2);
    }
    if(b.goal)marker(b.goal,b.type==='gate'?'突围':'灯塔 '+b.hold+'/3','#ffdd70',t);
    if(b.buoy)marker(b.buoy,'残图','#f6cbff',t);
    if(b.bomb)marker(b.bomb,'臼炮 −4','#ff8367',t);
    const plan=progress===null,move=Math.min(1,(progress||0)*1.9),fire=(progress-.53)/.47;
    const live=p.ships.filter(s=>s.hp);
    if(plan){
      const focus=p.ships[inspect>=0?inspect:selected];
      if(focus?.hp&&focus.act!==2)fan(focus);
      for(const {end} of paths){
        if(Sail.dist(end,b.ships[selected])<39||Sail.dist(end,focus)<19)continue;
        const color=end.block||end.slow?'#ffc075':'#c4fff3';
        oval(end.x,end.y,7,7,'#0c3243ab',color,1.7);
        oval(end.x,end.y,2,2,color);
      }
      for(const s of live)if(!s.ai&&s.act){
        oval(s.x,s.y,26,26,s.act===2?'#73e8ff40':'#ffd36330',s.act===2?'#a3f7ff':'#ffd669',3);
      }
      for(const s of live)track(s,t);
    }
    for(const q of p.shots){
      const a=p.ships[q.from],z=p.ships[q.to];
      const color=a.ai?'#ff784b':'#ffe576';
      if(plan){
        line([[a.x,a.y],[z.x,z.y]],'#12323caa',5);
        line([[a.x,a.y],[z.x,z.y]],color,3,[4,4]);
        const x=(z.x-a.x)*.68+a.x,y=(z.y-a.y)*.68+a.y;
        c.save();c.translate(x,y);c.rotate(Math.atan2(z.y-a.y,z.x-a.x));
        poly([[9,0],[-6,-6],[-6,6]],color);c.restore();
      }
    }
    for(const s of live){
      const a=b.ships[s.id],pt=move*12,i=Math.floor(pt),u=pt-i,l=s.path[i],m=s.path[Math.min(12,i+1)];
      const x=l.x*(1-u)+m.x*u,y=l.y*(1-u)+m.y*u;
      if(!plan)line(s.path.slice(0,i+1).map(k=>[k.x,k.y]),'#f1ffe799',6);
      c.save();
      if(fire>.58&&s.damage>=s.hp)c.globalAlpha=Math.max(0,(1-fire)*2.38);
      boat(s,x,y,a.h+Sail.diff(s.h,a.h)*Math.min(1,move*1.9),t,plan&&s.id===selected);
      const text=s.name+' '+Math.max(0,s.hp-(fire>.4?s.damage:0));
      label(text,x,y+(y>574?-49:34),s.ai?'#ffc0a1':'#b9fff9',17,s.ai?'#561d19ed':'#082f44ed');
      c.restore();
    }
    if(!plan&&fire>=0){
      for(const q of p.shots){
        const a=p.ships[q.from],z=p.ships[q.to],u=Math.min(1,fire*2.8);
        if(u<1){
          const x=a.x+(z.x-a.x)*u,y=a.y+(z.y-a.y)*u-55*Math.sin(u*Math.PI);
          oval(x,y,6,6,'#ffca59','#ff643c',3);
        }
        for(let i=0;i<13;i++){
          const r=(5+i%4*3)*(fire+.7);
          oval(a.x+Math.cos(i*14)*fire*41,a.y+Math.sin(i*14)*fire*28-fire*26,r,r,'rgba(255,241,215,'+(.65-fire*.65)+')');
        }
      }
    }
    for(const s of live){
      if(!s.damage)continue;
      if(plan)label('−'+s.damage,Math.max(28,Math.min(W-28,s.x+24)),s.y-20,'#fff1ba',18,s.damage>=s.hp?'#ba2b1b':'#723421');
      else if(fire>.34){
        const f=(fire-.34)/.66;
        for(let i=0;i<14;i++){
          const x=s.x+Math.cos(i*21)*f*42,y=s.y+Math.sin(i*21)*f*40-21*f;
          oval(x,y,9-8*f,12-10*f,i%2?'#ffb435':'#fff6bf');
        }
        label('−'+s.damage,s.x,Math.max(20,s.y-32-f*32),'#ffe68b',28);
      }
    }
  }
  return {draw,canvas};
})();
