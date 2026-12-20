'use strict';
window.SnowScene=function(canvas){
  const c=canvas.getContext('2d',{alpha:false});
  const ink='#083653',cream='#fffde8',yellow='#ffce29',red='#ff4038',blue='#1263ef';
  const palettes=[
    ['#007eaf','#aff7fa','#fff6c9','#71bfd6','#398ba9','#114963','#fbffff','#abe0ee'],
    ['#714180','#ff9b73','#ffe696','#de89a0','#805d8b','#492f62','#ffe7db','#c2bce0'],
    ['#081f4c','#146481','#73ffe1','#419cb2','#2b678c','#0c3150','#d5faff','#79acd6']
  ];
  const rand=i=>Math.abs(Math.sin(473*i+17)*899.24)%1;
  let w,h,unit,horizon,foot,p,cam;
  function box(fill,x,y,a,b){c.fillStyle=fill;c.fillRect(x,y,a,b)}
  function poly(fill,...q){
    c.fillStyle=fill;c.beginPath();c.moveTo(q[0],q[1]);
    for(let i=2;i<q.length;i+=2)c.lineTo(q[i],q[i+1]);
    c.closePath();c.fill();
  }
  function dot(fill,x,y,r){
    c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,7);c.fill();
  }
  function line(color,size,...q){
    c.beginPath();c.strokeStyle=color;c.lineWidth=size;c.moveTo(q[0],q[1]);
    for(let i=2;i<q.length;i+=2)c.lineTo(q[i],q[i+1]);c.stroke();
  }
  function grad(a,b,top,bottom){
    const g=c.createLinearGradient(0,a,0,b);
    g.addColorStop(0,top);g.addColorStop(1,bottom);return g;
  }
  function pos(x,z){
    const k=22/(22+z);
    return {x:w/2+(x-cam)*unit*k,y:horizon+(foot-horizon)*k,u:unit*k};
  }
  function ribbon(color,x1,x2,z1,z2){
    const a=pos(x1,z1),b=pos(x2,z2);
    poly(color,a.x,a.y,a.x+(x2-x1)*a.u,a.y,b.x,b.y,b.x-(x2-x1)*b.u,b.y);
  }
  function sky(s){
    box(grad(0,horizon,p[0],p[1]),0,0,w,horizon+1);
    const night=s.track.hill===2,sun=w*.72-cam*3;
    dot(p[2],sun,horizon*.5,h*.072);
    if(night){
      dot(p[0],sun+h*.029,horizon*.47,h*.063);
      for(let i=0;i<90;i++)dot('#ffffffae',rand(i)*w,rand(i+93)*horizon,rand(i+3)*1.6);
    }
    for(let j=0;j<2;j++){
      const a=h*.31;
      for(let i=-3;i<w/a+4;i++){
        const x=i*a-cam*(j+1)*3+j*77;
        const height=(.48+.52*rand(i+j*17))*horizon*(j?.57:.88),y=horizon-height;
        poly(p[3+j],x-a,y+height,x-a*.35,y+.52*height,x-a*.26,y+.46*height,x,y,x+a*.94,horizon);
        poly(p[6],x-a*.35,y+.52*height,x-a*.26,y+.46*height,x,y,x+a*.46,y+.49*height,
          x+a*.16,y+.28*height,x+a*.22,y+.48*height,x+a*.03,y+.18*height,x-a*.21,y+.6*height,x-a*.17,y+.4*height);
      }
    }
    box(grad(horizon,h,p[7],p[6]),0,horizon,w,h-horizon);
    const {sections}=s.track;
    for(let i=0;i<sections.length;i++){
      const start=Math.max(-10,sections[i].d-s.d),end=Math.min(250,(sections[i+1]?.d??Infinity)-s.d);
      if(start>=end)continue;
      const y=pos(0,end).y,b=pos(0,start).y;
      box([p[6],'#73c9ef','#fff8e1'][sections[i].type],0,y,w,b-y+.5);
      if(i&&start>=-9)box('#ffffffa0',0,b,w,3);
    }
    for(let i=-12;i<12;i+=3)ribbon('#3d78b30a',i,i+1.5,-10,245);
    for(const side of [-1,1]){
      ribbon('#5487b22f',side*10,side*13,-10,240);
      ribbon('#296b94a8',side*12,side*12.09,-10,240);
    }
    for(let i=Math.floor(s.d)-10;i<s.d+120;i++){
      const a=pos(24*rand(i)-12,i-s.d),b=pos(24*rand(i)-12,i-s.d+rand(i+7)*2);
      line(i%3?'#5388a323':'#ffffffbb',a.u*.055,a.x,a.y,b.x,b.y);
    }
  }
  function tree(x,z,i){
    const a=pos(x,z),u=a.u*(1.4+rand(i)*1.6);
    if(a.x<-u*2||a.x>w+u*2)return;
    c.save();c.translate(a.x,a.y);c.scale(u,u);
    poly('#265aa62a',-2,.1,0,0,.5,0,-2,.3);
    box(p[5],-.08,-1,.16,1);
    for(let j=0;j<3;j++){
      const b=.84-j*.17,y=-.27-.78*j;
      poly(p[5],-b,y,0,y-1.56,b,y);
      poly(p[7],-b*.87,y-.2,0,y-1.56,b*.84,y-.21,0,y-.53);
      poly(p[6],-b*.87,y-.2,0,y-1.56,.1,y-.69);
    }
    c.restore();
  }
  function gate(g,z,i,next,t){
    const a=pos(g.x,z),u=a.u,col=i%2?blue:red,b=g.w*u;
    const edge=g.side*g.w;
    ribbon('#ffa900b8',g.x+edge*.29,g.x+edge-g.side*.22,z,z+1.05);
    line(col,u*.051,a.x-b,a.y,a.x+b,a.y);
    if(next){
      const x=a.x+edge*.61*u;
      poly('#fffef1',x-.32*u,a.y-.11*u,x,a.y-.52*u,x+.32*u,a.y-.11*u);
      dot('#ffb500',x,a.y-u*(.83+.07*Math.sin(t*7)),u*.14);
    }
    for(const side of [-1,1]){
      const x=a.x+side*b,y=a.y;
      if(x<-u*2||x>w+u*2)continue;
      c.save();c.translate(x,y);c.scale(u*side,u);
      poly('#2a428347',0,0,-1.5,.19,-1.75,.15,0,-.06);
      box(ink,-.071,-2.83,.142,2.83);box(col,-.059,-2.83,.12,2.82);
      box(cream,-.06,-1.06,.12,.32);
      const lift=Math.sin(i+t*5)*.08;
      poly(col,0,-2.74,1.26,-2.74+lift,1.26,-1.78+lift,0,-1.78);
      poly(cream,.95,-2.64,.56,-2.26,.95,-1.89,.65,-1.89,.25,-2.26,.65,-2.64);
      c.restore();
    }
  }
  function finish(z){
    const a=pos(0,z),u=a.u;
    for(let i=-12;i<12;i++)for(let j=0;j<2;j++)ribbon((i+j)%2?ink:cream,i,i+1,z+j,z+j+1);
    box(ink,a.x-12*u,a.y-5*u,24*u,u);
    for(const side of [-12,12])box(red,a.x+side*u,a.y-5*u,.26*u,5*u);
    c.fillStyle=cream;c.font='900 '+u*.76+'px sans-serif';c.textAlign='center';
    c.fillText('终　点',a.x,a.y-4.22*u);
  }
  function trails(s,ghost){
    const points=s.track.gates.slice(Math.max(0,s.results.length-1),s.results.length+4);
    if(!s.results.length)points.unshift({x:0,d:0});
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      for(let j=0;j<12;j++){
        const f=j/12,z=a.d+(b.d-a.d)*f-s.d;
        if(z<0)continue;
        const v=pos(a.x+(b.x-a.x)*f,z);
        dot('#25528660',v.x,v.y,v.u*.076);
      }
    }
    if(ghost){
      let prev;
      for(let i=Math.max(0,Math.floor(s.d/2)-4);i<ghost.path.length&&i*2<s.d+125;i++){
        const a=pos(ghost.path[i].x,i*2-s.d);
        if(prev)line('#892fc3ac',a.u*.084,prev.x,prev.y,a.x,a.y);
        prev=a;
      }
    }
    for(const side of [-1,1]){
      let a=pos(s.x+side*.25,0);
      for(let i=s.path.length-1;i>=0&&i*2>s.d-10;i--){
        const b=pos(s.path[i].x+side*.25,i*2-s.d);
        line('#5086ab75',a.u*.06,a.x,a.y,b.x,b.y);a=b;
      }
    }
  }
  function skier(s,stance,t){
    const a=pos(s.x,0),lean=s.lean,u=Math.max(a.u,Math.min(w/11,h/13));
    c.save();c.translate(a.x,a.y);c.scale(u,u);
    poly('#26509042',-.45,.1,.4,.1,-.24+lean*.5,.36,-1.68+lean*.5,.4);
    c.lineCap='round';c.lineJoin='round';
    for(const side of [-1,1]){
      const x=side*(stance<0?.43:.26);
      line(ink,.16,x-lean*.19,.34,x+lean*.23-side*(stance<0?.31:0),-.49);
      line(s.boost?yellow:red,.085,x-lean*.19,.34,x+lean*.23-side*(stance<0?.31:0),-.49);
      line(ink,.265,x,0,x+lean*.26,-.45,lean*.42,-.72);
      line('#167896',.086,x,0,x+lean*.26,-.45,lean*.42,-.72);
      line(red,.21,x,-.06,x,-.16);
    }
    c.translate(lean*.42,-.68+Math.sin(t*17)*.02);
    c.rotate(lean*.38);
    const y=stance>0?-.43:-.76;
    for(const side of [-1,1]){
      const x=side*(stance>0?.42:.81);
      line(ink,.036,x,y+.26,x*1.51,.6);
      line('#ba223e',.25,side*.32,y+.07,x*.8,y+.35,x,y+.25);
      dot(ink,x,y+.24,.16);dot(yellow,x,y+.21,.103);
    }
    poly('#bc2343',-.33,.11,-.5,y,.48,y,.32,.11);
    poly(red,-.32,.01,-.5,y,.48,y,.29,-.12);
    poly(cream,-.38,y+.16,0,y+.3,.37,y+.16,.35,y+.31,0,y+.43,-.35,y+.31);
    dot(ink,0,y-.17,.36);dot(cream,0,y-.225,.328);
    line(ink,.1,-.31,y-.19,.31,y-.19);
    line('#34c4d4',.084,0,y-.51,0,y-.28);
    c.restore();
    const intensity=Math.abs(lean)+(stance<0?.7:0);
    if(intensity>.16||s.boost)for(let i=0;i<32;i++){
      const f=(t*2.5+rand(i))%1,sign=lean>.2?-1:lean<-.2?1:i%2?1:-1;
      dot(s.boost?'#ffcd36bf':'#ffffffde',a.x+sign*u*(.28+f*(.24+intensity)*rand(i+7)*2),
        a.y+u*(f*.6-Math.sin(f*3)*rand(i+9)*intensity*.66),u*(1-f)*.073);
    }
  }
  return function draw(s,ghost,stance,t){
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    const scale=Math.min(2,devicePixelRatio||1,2500/w);
    if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    }
    c.setTransform(scale,0,0,scale,0,0);
    p=palettes[s.track.hill];cam=s.x*.58;
    unit=Math.min(h*.096,w/21);
    const part=s.track.sections[s.section],prior=s.track.sections[s.section-1]||part;
    const slope=prior.slope+(part.slope-prior.slope)*Math.min(1,(s.d-part.d)/14);
    horizon=h*(.28-.002*slope);foot=h*(w<h?.735:.77);
    sky(s);trails(s,ghost);
    for(let i=Math.floor((s.d+200)/6);i*6>s.d-10;i--){
      tree(-14-rand(i)*5,i*6-s.d,i);tree(14+rand(i+2)*5,i*6+1-s.d,i+13);
    }
    if(s.track.length-s.d<190)finish(s.track.length-s.d);
    for(let i=s.track.gates.length-1;i>=0;i--){
      const g=s.track.gates[i],z=g.d-s.d;
      if(z<180&&z>=0)gate(g,z,i,i===s.results.length,t);
    }
    box(grad(horizon-1,horizon+h*.13,p[1],p[1]+'00'),0,horizon-1,w,h*.13);
    skier(s,stance,t);
    const prev=s.results.length-1,g=s.track.gates[prev];
    if(g&&s.d-g.d<9)gate(g,g.d-s.d,prev,false,t);
  };
};
