'use strict';
(() => {
  const E=window.Angler;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const points=[[.27,.76],[.61,.575],[.43,.38]];
  const tau=2*Math.PI;
  function oval(c,x,y,w,h,color,stroke=0){
    c.beginPath();c.ellipse(x,y,w,h,0,0,tau);
    if(stroke){c.strokeStyle=color;c.lineWidth=stroke;c.stroke()}
    else{c.fillStyle=color;c.fill()}
  }
  function shape(c,fill,d,stroke,width=1){
    const path=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(path)}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(path)}
  }
  function tint(c,y1,y2,colors){
    const g=c.createLinearGradient(0,y1,0,y2);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function fish(c,id,x,y,size,turn,angle,t,shadow){
    const f=E.fish[id];
    c.save();c.translate(x,y);c.rotate(angle);c.scale(size*turn,size);
    const tall=[.85,1,.79,1,.66,[.96,.75,.55][f.site]][f.tier]*(id===14?.7:1);
    c.scale(1,tall);
    const back=shadow?'#174849':f.ink;
    if(f.king&&!shadow){
      shape(c,'#efbb56','M-16-8Q-7-16 2-26L4-20 18-22 13-8 M-17 6Q-8 20 0 23L-4 16 7 17 8 6');
      shape(c,null,'M-9-9L1-22M-4-9L10-19M1-9L16-19','#fff5be',1.2);
    }
    shape(c,back,'M-18-7 Q-12-24 6-22 L16-9 M-6 9 Q7 24 14 22 L13 7');
    c.save();c.translate(-24,0);c.rotate(.32*Math.sin(t*5));
    shape(c,back,f.king?'M5-4Q-12-24-23-21Q-18-8-12 0Q-21 9-23 21Q-7 18 5 4Z':'M5 -4 Q-6-15-22-15 Q-14-2-20 16 Q-5 14 5 4Z');
    if(!shadow)shape(c,null,'M-1-2l-15-9M-1 2l-13 9','#fff2b599',1.4);
    c.restore();
    const paint=shadow?back:tint(c,-14,14,[f.ink,f.ink,f.belly,'#fff5da']);
    shape(c,paint,'M-29-4C-1-21 23-16 35-2L32 1 34 3C23 16 0 20-29 4Z');
    if(!shadow){
      for(let j=0;j<3;j++)for(let i=0;i<6;i++){
        const xx=-17+i*5+(j%2)*2,yy=-6+j*5;
        shape(c,null,'M'+xx+' '+yy+'q-4 2 0 4',f.rare?'#ffe89ec9':'#ffffff50',1);
      }
      shape(c,f.ink,'M10 1Q0 7-5 17Q14 15 10 1');
      shape(c,null,'M16-8Q10 0 17 10','#1c3e4166',1.4);
      oval(c,24,-3,4,4,'#fff5d4');oval(c,25,-3,2.8,2.8,'#1c3d3f');oval(c,26,-4,.9,.9,'#fff');
      if(id===3||id===15)shape(c,'#fff6da','M-21-6Q-14-1-8-9L-5-13-14-10ZM4-14Q16-2 21-10L10-14Z');
      if(id===7||id===14||id===15||id===17)shape(c,null,'M31 3Q47 7 40 13M31 2Q48 3 47 11',f.ink,1.2);
      if(id===6||id===9||id===16){
        shape(c,id===16?'#fff9edcc':'#f3a4a6a8','M-26-3Q-2 3 14-3L15 2Q-4 8-26-1');
        for(let j=0;j<9;j++)oval(c,-15+j*3,-5-j%3*2,1.15,1,id===16?'#fefcdf':'#592d30a8');
      }
      if(id===4||id===11||id===14||id===17)for(let j=0;j<7;j++){
        c.save();c.translate(11-j*5,-7+.13*j*j);
        shape(c,id===17?'#daf7ec':'#16333088','M-2-2Q2-4 3-1L1 7Z');c.restore();
      }
      if(f.king){
        shape(c,null,'M-24 1Q-4-1 12 2M-15 8L-9 9M17-7L21-10','#f9da8b',1.4);
        if(id===17)shape(c,'#687999','M23 0Q41-7 47 1L31 3Z');
      }
    }
    c.restore();
  }
  function portrait(canvas,id){
    const c=canvas.getContext('2d');
    c.clearRect(0,0,canvas.width,canvas.height);
    fish(c,id,canvas.width*.54,canvas.height*.51,canvas.width/96,1,-.08,1,false);
  }
  function scenery(c,s,w,h){
    const {time,sky}=E.weather(s);
    let n=1989+800*s.site+12*sky;
    const rand=()=>{n=Math.imul(n,16807)>>>0;return n/4294967296};
    const water=[['#b3d5bc','#5aa999','#246971'],['#bad9ca','#4e9da0','#224d60'],['#d6d7cf','#679eb0','#374e73']][s.site];
    const light=[['#96c8d3','#ffedc6'],['#6cb2c8','#e1f3dd'],['#8d91b0','#ffbe91']][time];
    const shore=h*.27;
    c.fillStyle=tint(c,0,shore,sky===1?['#849ca9','#cfdfd6']:light);
    c.fillRect(0,0,w,shore+1);
    const sun=w*[.65,.4,.76][time],r=Math.min(h*.1,w*.067);
    oval(c,sun,h*.14,r,r,time===2?'#ffd09a':'#ffefc6');
    for(let i=0;i<27;i++)oval(c,w*rand(),shore*rand(),w*(.035+rand()*.12),rand()*4+1,'#fff7e34d');
    for(let layer=0;layer<3;layer++){
      const ridge=x=>shore*(.73+layer*.095+Math.sin(x*7+layer*3)*.14+
        Math.sin(x*22+layer)*.052+Math.cos(x*53)*.02-(s.site===1?.25:.11)*Math.abs(x*2-1));
      c.beginPath();c.moveTo(0,shore);
      for(let i=0;i<=160;i++)c.lineTo(w*i/160,ridge(i/160)-rand()*3);
      c.lineTo(w,shore);
      c.fillStyle=tint(c,0,shore,[['#477580','#bfd3be'],['#386770','#96b5a6'],['#174c54','#598578']][layer]);
      c.fill();
      if(layer!==2)continue;
      for(let i=0;i<230;i++){
        const x=rand(),y=ridge(x)+2;
        if(y>shore)continue;
        const size=(.02+.115*rand())*h*(.2+Math.abs(x-.55)*2);
        c.save();c.translate(w*x,y);c.scale(size/65,size/65);
        shape(c,'#28595b99','M0-65L-8-39-4-42-16-24-8-27-21-5-3-9-2 3H2L3-8 19-4 8-26 16-22 6-41 10-38Z');
        c.restore();
      }
    }
    c.fillStyle=tint(c,shore,h,water);c.fillRect(0,shore,w,h-shore);
    for(let i=0;i<720;i++){
      const y=rand()**2,x=rand()*w;
      oval(c,x,shore+(h-shore)*y,rand()*w*.047+.5,rand()*(y+.45)*1.6,
        Math.abs(x-sun)<w*.07&&y<.57?'#fff1bd53':rand()<.48?'#e1fbd828':'#14455c17');
    }
    for(let i=0;i<32;i++){
      const x=rand()*w,y=shore+rand()*h*.6;
      oval(c,x,y,w*.12,rand()*18,'#cff7c610');
    }
    if(time===2){c.fillStyle='#84588930';c.fillRect(0,shore,w,h)}
    if(sky===2)for(let i=0;i<48;i++)oval(c,w*rand(),shore+rand()*h*.17-h*.105,rand()*w*.3,rand()*8,'#f5f4e32a');
    if(sky===1){c.fillStyle='#2d455729';c.fillRect(0,0,w,h)}
    for(let i=0;i<38;i++){
      const x=(i%2?w:0)+(i%2?-1:1)*w*.12*rand(),y=h*(.47+.53*rand());
      const size=.42+rand()*.9;
      c.save();c.translate(x,y);c.scale(size,size);
      if(s.site===0){
        oval(c,0,2,25,9,'#174d4f88');
        shape(c,rand()<.5?'#599169':'#77a670','M-25 0C-23-13 23-12 25-2L2 0 24 1Q5 18-25 0');
        if(i%7===0)shape(c,'#ffead7','M0 1Q-10 1-16-12L-5-8 0-19 5-8 13-13Q11-1 0 1');
      }else if(s.site===1){
        oval(c,0,1,23,7,'#dcfff677',1.7);
        shape(c,'#476263','M-19 0L-10-14 5-19 19-4 16 1Q4 8-19 0');
        shape(c,'#8c9e89','M-18-2L-10-14 5-19 10-13-6-10Z');
      }else shape(c,'#ffbf6bb0','M0 0Q-14 3-17-6Q-6-9 0 0');
      c.restore();
    }
    for(let i=0;i<56;i++){
      const x=(i%2?w:0)+(i%2?-1:1)*w*.165*rand();
      c.save();c.translate(x,h);c.scale(rand()-.5,.45+rand());
      shape(c,i%3?'#1d5350':'#356b56','M-7 0Q-11-48 43-102Q6-48 7 0');
      c.restore();
    }
  }
  // A second tension dial stays below the fish, so the player can read
  // its body and the line without looking away to the footer.
  function tensionDial(c,x,y,r,s,info){
    c.save();c.translate(x,y);c.lineCap='round';
    const angle=n=>Math.PI*(.87-.0074*n);
    function arc(from,to,ink,width){
      c.beginPath();c.arc(0,0,r,angle(to),angle(from));
      c.strokeStyle=ink;c.lineWidth=width;c.stroke();
    }
    const width=clamp(r*.12,4,9);
    arc(0,100,'#112f37b8',width+4);
    arc(0,100,'#dce7e7',width);
    arc(0,info.low,'#8ed2fa',width);
    arc(info.high,100,'#fa8559',width);
    arc(info.low,info.high,s.flash>0?'#ffdf83':'#69da9a',width);
    const ax=Math.cos(angle(s.tension))*r,ay=Math.sin(angle(s.tension))*r;
    oval(c,ax,ay,width,width,'#173d43');
    oval(c,ax,ay,width*.72,width*.72,info.good?'#ffffe8':'#ffa260');
    if(info.cue){
      const dir=info.need?1:-1;
      c.scale(dir,1);c.translate(0,r*.57);
      shape(c,'#fff7d0','M-12-2H4V-7L14 0 4 7V2H-12Z','#1d4847',1.3);
      if(info.progress>0)arcProgress(c,info.progress);
    }
    c.restore();
  }
  function arcProgress(c,progress){
    c.beginPath();c.arc(0,0,16,-Math.PI/2,tau*progress-Math.PI/2);
    c.lineWidth=2;c.strokeStyle='#ffdc75';c.stroke();
  }
  function fightingFish(c,s,x,y,size,turn,pitch,r,info){
    const t=s.elapsed,k=E.fish[s.id].king;
    const jump=info.move===1?info.wave**2:0;
    const yy=y+size*(6*s.dive-18*jump);
    const shadow=size*(1-.2*s.dive);
    oval(c,x,y+10*size,39*shadow,8*shadow,'#19394445');
    c.save();c.translate(x,y);c.rotate(pitch);c.scale(turn,1);
    for(let j=0;j<3;j++){
      const length=size*(36+12*j+22*jump);
      c.beginPath();c.moveTo(24*size,0);
      c.quadraticCurveTo(-8*size,8*size,-length,(12+4*j)*size);
      c.moveTo(25*size,0);c.quadraticCurveTo(2*size,-9*size,-length,-(9+4*j)*size);
      c.strokeStyle=['#f3ffedaf','#e9ffebb3','#e9ffeb51'][j];c.lineWidth=1.3*size;c.stroke();
    }
    c.restore();
    c.save();c.globalAlpha=1-.56*s.dive;
    fish(c,s.id,x,yy,size,turn,pitch,s.swim*1.8,false);
    c.restore();
    if(s.dive>.05){
      for(let j=0;j<7;j++){
        const phase=(2*t+j*.21)%1;
        oval(c,x+size*Math.sin(j*3.8)*23,yy-35*size*phase,2+phase*3,2+phase*3,'#dcf6e6b3',1.1);
      }
    }
    if(k||s.flash>0||jump>.01){
      const burst=s.flash>0?1-s.flash/.66:0;
      if(s.flash>0)oval(c,x,y,r*(.5+burst),r*(.2+burst*.25),'#ffedac',1+3*(1-burst));
      for(let j=0;j<14;j++){
        const u=(t*1.9+j/14)%1,side=j%2?1:-1;
        const radius=size*(.95+(j%3)*.49);
        oval(c,x+side*size*(14+u*(24+j*2)),y-size*u*(1-u)*(35+70*jump+j*2),
          radius,1.45*radius,k&&j%3===0?'#ffe09b':'#fffef2d4');
      }
    }
    tensionDial(c,x,y+7*size,r,s,info);
  }
  function create(canvas){
    const c=canvas.getContext('2d'),bg=document.createElement('canvas');
    let key='';
    function paint(s,t){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      const d=Math.min(devicePixelRatio||1,2,2700/w);
      const next=[w,h,d,s.site,s.forecast[s.round]].join('-');
      if(key!==next){
        key=next;
        canvas.width=bg.width=Math.round(w*d);canvas.height=bg.height=Math.round(h*d);
        c.scale(d,d);
        const back=bg.getContext('2d');back.scale(d,d);scenery(back,s,w,h);
      }
      c.drawImage(bg,0,0,w,h);
      const weather=E.weather(s),groups=E.groups(s);
      const scale=clamp(w/990,.58,1.55);
      for(let i=0;i<9;i++){
        const x=((t*.016+i*.024)%1.25-.12)*w,y=h*(.095+.039*Math.sin(i*3.3+t*.65));
        const wing=4+Math.sin(i+t*5)*4;
        shape(c,null,'M'+(x-9)+' '+(y-wing)+'q7 0 9 '+wing+'q3 -5 10 -5','#33575d9c',1.6);
      }
      if(weather.sky===1){
        c.beginPath();
        for(let i=0;i<130;i++){
          const x=(w*2+i*157.1-t*95%w)%w,y=(t*450+i*93.2)%h;
          c.moveTo(x,y);c.lineTo(x-3,y+12);
        }
        c.strokeStyle='#def7f573';c.lineWidth=1;c.stroke();
      }
      const rings=(x,y,span,k=2)=>{
        for(let i=0;i<k;i++){
          const a=(t*.66+i/k)%1;
          c.globalAlpha=.8*(1-a);
          oval(c,x,y,span*a,.27*span*a,'#ebffe5',1.7);
        }
        c.globalAlpha=1;
      };
      for(let i=0;i<(weather.sky===1?42:7);i++)rings(w*((i*.371)%1),h*(.3+.7*((i*.519)%1)),18+i%7,1);
      points.forEach(([a,b],i)=>{
        const x=a*w,y=b*h,id=groups[i];
        for(let j=0;j<4;j++){
          const u=t*.54+i+j*1.37;
          c.globalAlpha=.22+.18*Math.cos(u*1.2);
          fish(c,id,x+Math.sin(u)*w*.078,y+Math.cos(u*2+j)*h*.045,scale*(.48+.13*i),Math.cos(u)>0?1:-1,.2*Math.sin(u),t+j,true);
        }
        c.globalAlpha=1;
        if(['ready','cast'].includes(s.phase)&&s.zone===i){
          oval(c,x,y,Math.max(57,w*.099),Math.max(22,h*.062),'#fff5b929');
          oval(c,x,y,Math.max(57,w*.099),Math.max(22,h*.062),'#ffe5a1',2);
        }
        rings(x,y,78*scale);
      });
      if(['ready','cast','wait','bite','fight'].includes(s.phase)){
        const fighting=s.phase==='fight',biting=s.phase==='bite',waiting=s.phase==='wait';
        const zone=waiting||biting||fighting?groups.indexOf(s.id):s.zone;
        const [a,b]=points[zone],q=fighting?1-s.trail/100:0;
        const info=fighting?E.fightInfo(s):null;
        const size=clamp(scale*(1.04+.13*E.fish[s.id].tier+.26*q),.73,Math.min(h/108,w/226,3.2));
        const dial=clamp(40*size,29,Math.min(h*.19,w*.17,98));
        // Follow the tangent of the swimming path. At a turn the head
        // passes through the vertical instead of teleporting a body length.
        const heading=Math.cos(s.swim),turn=heading>0?1:-1;
        const pitch=turn*(Math.atan2(.23*Math.cos(2*s.swim),Math.abs(heading))+
          Math.abs(heading)*s.dive*.26);
        const x=w*(a*(1-q)+.49*q)+(fighting?Math.sin(s.swim)*w*(.098-.052*q):0);
        const y=fighting?clamp(h*(b*(1-q)+.8*q+.05*Math.sin(s.swim*2)),h*.36,h-dial-15*size):h*b;
        const force=fighting?s.tension/100:biting?.55:0;
        const ox=w*.76,oy=h+5,tx=w*.66+(x-w*.66)*force*.34,
          ty=h*(.245+force*.25-(fighting?s.spool*.062:0));
        const cx=w*.735,cy=h*(.32-force*.15);
        for(const [color,width] of [['#203e42',10],['#b7703c',6],['#edc178',2]]){
          c.beginPath();c.moveTo(ox,oy);c.quadraticCurveTo(cx,cy,tx,ty);
          c.lineWidth=width*scale;c.strokeStyle=color;c.stroke();
        }
        for(let i=1;i<7;i++){
          const u=i/7;
          oval(c,ox*(1-u)**2+2*cx*(1-u)*u+tx*u*u,oy*(1-u)**2+2*cy*(1-u)*u+ty*u*u,6*scale,4*scale,'#30404a');
        }
        if(waiting||biting||fighting){
          const fx=x+(fighting?turn*31*size*Math.cos(pitch):0);
          const fy=y+(fighting?size*(turn*31*Math.sin(pitch)+6*s.dive-(info.move===1?18*info.wave**2:0)):0);
          c.beginPath();c.moveTo(tx,ty);c.quadraticCurveTo((tx+fx)*.5,(ty+fy)*.5+h*.145*(1-force)**2,fx,fy);
          c.lineWidth=fighting?2.3:1.6;c.strokeStyle=fighting&&!info.good?(force>.5?'#ff8255':'#74dafa'):'#ffffe9ea';
          c.stroke();rings(x,y,52);
          if(fighting){
            fightingFish(c,s,x,y,size,turn,pitch,dial,info);
          }else{
            const bob=biting?6:Math.sin(t*4)*3+Math.pow(Math.max(0,Math.sin(s.timer*6)),8)*10;
            c.save();c.translate(x,y+bob);
            if(!biting){
              oval(c,0,-9,8,14,'#fffbd9');
              oval(c,0,-17,7,9,'#dc4824');
              c.fillStyle='#a33823';c.fillRect(-2,-37,4,17);
            }
            c.restore();
            if(biting)rings(x,y,110,5);
          }
        }
      }
    }
    return paint;
  }
  window.Lake={points,portrait,create};
})();
