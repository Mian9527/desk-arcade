'use strict';

const StackPaint=(()=>{
 const E=StackEngine,M=StackMotion,ink='#253447',cream='#fff2bb',gold='#ffbf49';
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const canvas=document.querySelector('#scene'),c=canvas.getContext('2d');
 let scale=20,left=0,W=0,H=0,base=0,dpr=1,hook=null,camera=null;
 function rect(g,x,y,w,h,fill,r=0,stroke='',lw=1){
   g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill();
   if(stroke){g.lineWidth=lw;g.strokeStyle=stroke;g.stroke()}
 }
 function dot(g,x,y,r,fill,stroke='',lw=1){
   g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=fill;g.fill();
   if(stroke){g.strokeStyle=stroke;g.lineWidth=lw;g.stroke()}
 }
 function line(g,x,y,u,v,color,lw=1){
   g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=color;g.lineWidth=lw;g.stroke();
 }
 function bolt(g,x,y,r){
   dot(g,x,y,r,gold,ink,r*.32);dot(g,x-r*.2,y-r*.23,r*.49,cream);
   line(g,x-r*.33,y+r*.33,x+r*.33,y-r*.33,ink,r*.24);
 }
 // x,y at bottom left. Trace only exposed edges so rotated polyominoes
 // keep a continuous face, including inside corners.
 function wood(g,p,x,y,z,pinned=false,edge=ink,alpha=1){
   const {k,r}=p,{cells}=E.shape(k,r),tone=E.woods[k].color;
   g.save();g.globalAlpha*=alpha;g.translate(x,y);g.scale(z,z);
   g.lineCap='round';g.lineJoin='round';
   const has=(u,v)=>cells.some(([a,b])=>a===u&&b===v);
   for(const [u,v] of cells)rect(g,u-.006,-v-1.006,1.012,1.012,tone);
   for(const [u,v] of cells){
     const t=-v-1;
     const grad=g.createLinearGradient(u,t,u+.65,t+.95);
     grad.addColorStop(0,'#fff4cf33');grad.addColorStop(1,'#37142d11');
     rect(g,u,t,1,1,grad);
     if(z>=13){
       g.save();g.translate(u+.5,t+.5);g.rotate((r%2)*Math.PI/2);
       for(let i=0;i<3;i++){
         let a=(i-1)*.19;
         g.beginPath();g.moveTo(-.37,a);
         g.bezierCurveTo(-.06,a-.15,.13,a+.11,.38,a-.06);
         g.strokeStyle=i===0?'#ffefb24d':'#46183135';g.lineWidth=.021;g.stroke();
       }
       if(!((u+v)%3)){
         g.beginPath();g.ellipse(.04,.02,.16,.058,.11,0,Math.PI*2);g.stroke();
       }
       g.restore();
     }
   }
   for(const [u,v] of cells){
     const t=-v-1;
     for(const [dx,dy,a,b,d,e] of [[0,1,0,0,1,0],[1,0,1,0,1,1],[0,-1,0,1,1,1],[-1,0,0,0,0,1]]){
       if(has(u+dx,v+dy))continue;
       const bright=dy>0||dx<0;
       line(g,u+a-dx*.085,t+b+dy*.085,u+d-dx*.085,t+e+dy*.085,bright?'#fff1a77d':'#30183257',.12);
       line(g,u+a,t+b,u+d,t+e,edge,clamp(2/z,.048,.13));
       if(z>16)line(g,u+a-dx*.19,t+b+dy*.19,u+d-dx*.19,t+e+dy*.19,'#3d252e59',.021);
     }
     if(z>16&&(!has(u-1,v)||!has(u+1,v))){
       const px=u+(!has(u-1,v)?.22:.78);
       dot(g,px,t+.22,.053,'#41303a');dot(g,px,t+.21,.033,cream);
     }
     if(k===5){
       rect(g,u+.18,t+.18,.64,.64,'#27384c',.08,'#ffcb75',.037);
       line(g,u+.31,t+.5,u+.69,t+.5,cream,.058);
       line(g,u+.5,t+.31,u+.5,t+.69,cream,.058);
     }
   }
   if(pinned){
     const f=p.feet?.[0];
     const [a,b]=f?[f.x-p.x-.5,f.y-p.y]:cells.slice().sort((l,h)=>l[1]-h[1])[0];
     rect(g,a+.28,-b-.91,.44,.85,'#78442c',.07,ink,.05);
     bolt(g,a+.5,-b-.47,.206);
   }
   g.restore();
 }
 function icon(el,k){
   const {w,h}=E.shape(k,0);
   el.width=144;el.height=90;
   const z=Math.min(122/w,76/h);
   wood(el.getContext('2d'),{k,r:0},68-w*z/2,45+h*z/2,z);
 }
 function label(txt,x,y,bg=ink,col=cream){
   c.save();c.font='bold '+clamp(scale*.36,10,16)+'px system-ui';
   c.textAlign='center';c.textBaseline='middle';
   const w=c.measureText(txt).width+15,h=clamp(scale*.56,17,24);
   x=clamp(x,w/2+2,W-w/2-2);
   rect(c,x-w/2,y-h/2,w,h,bg,5);
   c.fillStyle=col;c.fillText(txt,x,y);c.restore();
 }
 function platform(x,len,z,t){
   c.save();c.translate(x,base);c.scale(z,z);
   c.beginPath();c.moveTo(.1,.16);c.lineTo(len-.1,.15);
   c.lineTo(len*.77,1.12);c.lineTo(len*.54,1.97);c.lineTo(len*.23,1.22);
   c.closePath();c.fillStyle='#684335';c.fill();c.lineWidth=.07;c.strokeStyle=ink;c.stroke();
   for(let i=0;i<len;i++){
     rect(c,i+.06,.31,.84,.52+Math.sin(i*5)*.16,'#9d613d',.06,ink,.055);
     line(c,i+.25,.42,i+.64,.42,'#e7994c',.08);
     bolt(c,i+.49,.64,.113);
   }
   for(const a of [.42,len-.42]){
     line(c,a,.59,a,1.16,ink,.1);
     const u=Math.cos(t*13)*.76;
     line(c,a-u,1.07,a+u,1.07,ink,.17);
     line(c,a-u,1.055,a+u,1.055,cream,.08);
     bolt(c,a,1.07,.12);
   }
   for(let i=0;i<len;i++){
     rect(c,i,.01,1,.33,'#d98c35',.04,ink,.052);
     line(c,i+.06,.09,i+.94,.09,'#ffe592',.085);
   }
   dot(c,len/2,.89,.54,ink);dot(c,len/2,.89,.44,'#32848a',gold,.06);
   dot(c,len/2,.89,.22,'#aaffe8');dot(c,len/2,.89,.12,'white');
   c.restore();
 }
 function hoist(x,hook,z){
   for(let sign of [-1,1]){
     line(c,x+sign*.2*z,-3,x+sign*.2*z,hook,ink,Math.max(1,z*.045));
   }
   rect(c,x-.43*z,hook-.5*z,.86*z,.66*z,gold,z*.12,ink,z*.06);
   bolt(c,x,hook-.18*z,.22*z);
 }
 function crane(p,y,z){
   const x=left+(p.x+p.w/2)*z,top=y-p.h*z;
   const anchor=top-.65*z;
   hoist(x,anchor,z);
   c.save();c.translate(x+hook.dx*z,y);c.rotate(hook.angle);
   for(const sign of [-1,1]){
     line(c,-hook.dx*z+hook.angle*(anchor-y),anchor-y,sign*p.w*z*.32,-p.h*z+.1*z,ink,Math.max(1,z*.06));
   }
   wood(c,p,-z*p.w/2,0,z,p.pin);
   c.restore();
 }
 function sparks(cx,cy,z,age,hard=false){
   const u=age/(hard?.41:.24);
   if(u<0||u>1)return;
   for(let i=0;i<14;i++){
     const a=i*2.4,v=(.45+(i%4)*.3)*(hard?1.8:1);
     const x=cx+Math.cos(a)*v*z*u;
     const y=cy+z*(u*u*1.65-u*(.8+Math.abs(Math.sin(a))*v));
     line(c,x,y,x+Math.cos(a)*z*.12*(1-u),y+Math.sin(a)*z*.12*(1-u),
       i%3?cream:hard?'#a64c2d':gold,Math.max(.5,(1-u)*z*.085));
   }
 }
 function safetyNet(x,y,z,age){
   if(age<0||age>.8)return;
   const u=clamp(age/.8,0,1);
   const w=z*1.65,depth=z*(.14+.35*Math.sin(u*Math.PI));
   c.save();c.globalAlpha=Math.sin(Math.PI*u);
   for(let i=0;i<8;i++){
     const a=(i-4)/4,b=a+.25;
     const h=v=>y+depth*(1-v*v);
     line(c,x+w*a,h(a),x+w*b,h(b),ink,z*.12);
     line(c,x+w*a,h(a),x+w*b,h(b),i%2?gold:cream,z*.063);
     line(c,x+w*a,h(a),x+w*b,h(b)+.24*z,'#385a70',z*.04);
   }
   c.restore();
 }
 function air(t,weather){
   const wind=weather.wind;
   c.save();
   if(weather.sky==='骤雨'){
     rect(c,0,0,W,H,'#255a8752');
     for(let i=0;i<130;i++){
       const x=((i*223+t*wind*17)%W+W)%W,y=(i*251+t*620)%H;
       line(c,x,y,x+wind*.3,y+13,'#e6ffff90',1.25);
     }
   }
   if(wind)for(let i=0;i<18;i++){
     const x=((i*271+t*wind*12)%W+W)%W,y=i*113%H;
     line(c,x,y,x+wind*6,y,'#ffffde91',1.65);
   }
   c.restore();
 }
 function draw(s,aim,preview,t,anim,plan,inspection=null){
   W=canvas.clientWidth;H=canvas.clientHeight;
   if(W<1||H<1)return;
   dpr=Math.min(2,window.devicePixelRatio||1);
   if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){
     canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
   }
   c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
   c.lineCap='round';
   const frame=M.sample(s,t,anim),dt=anim?t-anim.at:0;
   const w=E.weather(s),p=aim;
   if(anim)w.wind=frame.cargo?frame.report.wind:anim.wind;
   air(t,w);
   const wide=getComputedStyle(document.querySelector('#readout')).position==='absolute';
   const available=wide?W-2*(document.querySelector('#brief').offsetWidth+26):W;
   const height=anim?Math.max(s.height,...anim.blocks.map(b=>b.y+b.h)):s.height;
   const maxY=anim?.from?.maxY??Math.max(7,height+(p?.h||0)+1,Math.min(height+9,s.job.target),plan?.height||0);
   const fit=Math.max(1,Math.min(Math.max(W*.5,available)/16.65,(H-26)/(maxY+4.4)));
   const same=camera?.s===s&&camera.W===W&&camera.H===H;
   const elapsed=same?t-camera.t:1;
   const z=scale=same&&fit>scale+.05?fit-(fit-scale)*Math.exp(-elapsed*15):fit;
   camera={s,W,H,t,maxY};
   left=W/2-8*z;
   base=H-26-1.87*z+Math.sin(t*1.3)*z*.035;
   const y=v=>base-z*v,x=u=>left+u*z;
   const top=Math.floor((base-8)/z);
   rect(c,left,y(top),16*z,top*z,'#fff7d526',5);
   for(let i=0;i<=16;i++)line(c,x(i),y(0),x(i),y(top),'#285e6c29');
   for(let i=0;i<=top;i++){
     line(c,x(0),y(i),x(16),y(i),i%5?'#285e6c21':'#285e6c49');
     if(i>0&&i%5===0&&i!==s.job.target&&z>12)label(i,x(.36),y(i),'#265569ab');
   }
   if(s.job.gap){
     const a=s.bases[0][1],b=s.bases[1][0];
     rect(c,x(a),y(s.job.target),z*(b-a),z*s.job.target,'#b4423945');
     label('留空 '+s.job.target+' 格',x(8),y(s.job.target/2),'#a84531');
   }else if(s.job.target){
     const target=Math.min(top,s.job.target);
     c.setLineDash([7,6]);line(c,x(0),y(target),x(16),y(target),'#9e452d',2);c.setLineDash([]);
     label((target<s.job.target?'↑ ':'')+'目标 '+s.job.target,x(1.38),Math.max(13,y(target)),'#9e452d');
   }
   for(const [a,b] of s.bases)platform(x(a),b-a,z,t);
   const check=preview?.report||frame.report;
   for(const [i,b] of frame.blocks.entries()){
     const pose=frame.poses[i];
     if(pose.alpha<=0)continue;
     const selected=inspection?.index===i;
     const edge=selected?'#fff3a3':check.i===i&&check.risk>.8?'#aa2820':ink;
     c.save();
     c.globalAlpha=pose.alpha;
     c.translate(x(b.x+b.w/2+pose.dx),y(b.y+pose.dy));
     c.rotate(pose.angle);
     if(selected){c.shadowColor='#883d11';c.shadowBlur=6}
     wood(c,b,-b.w*z/2,0,z,b.pin,edge);
     if(z>=19||check.i===i||selected){
       const [bx,by]=b.cells.at(-1),r=clamp(z*.18,6,11);
       const dx=(bx-b.x+.5-b.w/2)*z,dy=(b.y-by-.5)*z;
       dot(c,dx,dy,r,selected?'#166853':check.i===i&&check.risk>.8?'#a13326':'#1e3949d6');
       c.fillStyle=cream;c.textAlign='center';c.textBaseline='middle';c.font='bold '+Math.max(9,r*1.35)+'px system-ui';
       c.fillText(i+1,dx,dy);
     }
     c.restore();
   }
   if(frame.hook){
     c.save();c.globalAlpha=frame.hook.alpha;
     hoist(x(frame.hook.x),y(frame.hook.y),z);c.restore();
   }
   if(frame.wave){
     const cause=frame.report,b=frame.blocks[cause.i];
     sparks(x(cause.mid??b.cx),y(cause.y??0),z,frame.age,true);
     safetyNet(x(b.cx+cause.dir*(b.lost?0:1)),y(-.63),z,frame.age+(b.lost?.24:0));
     for(const [i,track] of frame.wave.tracks.entries()){
       if(track?.kind==='接住'){
         const q=frame.blocks[i];
         sparks(x(q.cx),y(q.y-track.height),z,frame.age-track.delay-track.span);
       }
     }
   }else if(anim?.type==='fall'){
     const b=anim.blocks.at(-1);
     for(const foot of b.feet)sparks(x(foot.x),y(foot.y),z,dt-anim.impact);
   }else if(anim?.type==='pin'){
     const f=anim.member.feet[0];sparks(x(f.x),y(f.y+.35),z,dt-anim.impact,true);
   }
   if(anim?.type==='lift'&&dt<anim.impact){
     const b=anim.member,u=clamp(dt/anim.impact,0,1);
     const yy=y(b.y)-H*u*u;
     hoist(x(b.x+b.w/2),yy-(b.h+.35)*z,z);
     wood(c,b,x(b.x),yy,z,b.pin,ink,1-u*u);
   }
   if(inspection){
     const b=s.blocks[inspection.index];
     const xx=x(b.cx),yy=y(b.y+b.h);
     const cy=Math.max(16,yy-.75*z-5);
     line(c,xx,cy,xx,yy,gold,3);
     label((inspection.index+1)+' 号 · '+E.woods[b.k].name,xx,cy,'#17635c');
   }
   if(plan)for(const b of plan.blocks)wood(c,b,x(b.x),y(b.y),z,b.pin,'#0973ae',.42);
   for(const [a,b] of s.job.sockets){
     if(b>=top)continue;
     const ok=E.filled(s,a,b);
     const px=x(a+.5),py=y(b+.5);
     dot(c,px,py,z*(ok?.23:.38),'#fff6b2',ok?'#216657':'#b43b25',z*.08);
     dot(c,px,py,z*(ok?.12:.2),ok?'#216657':'#b43b25');
   }
   if(p&&s.status==='build'&&!anim){
     const color=check.risk>=1?'#b83726':'#026456';
     const landing=p.lost?0:p.y;
     const hand=Math.min(top-p.h-1.2,s.height+1.5+Math.max(0,(top-s.height-p.h-3)*.55));
     const prev=hook?.s===s?hook:null,center=p.x+p.w/2;
     const offset=prev?clamp((prev.center+prev.lag-center)*Math.exp(-24*elapsed),-.55,.55):0;
     const dx=offset+Math.sin(t*2)*.035+w.wind*.006;
     hook={hand,maxY,height:s.height,k:p.k,r:p.r,x:p.x,center,lag:offset,dx,angle:-dx*.14,s};
     c.setLineDash([5,5]);
     for(const v of [p.x,p.x+p.w])line(c,x(v),y(hand),x(v),y(landing),color,1.5);
     c.setLineDash([]);
     if(!p.lost)wood(c,p,x(p.x),y(p.y),z,p.pin,color,.48);
     else label('落空',x(p.cx),y(.5),'#a83e28');
     crane(p,y(hand),z);
     if(!p.lost){
       for(const f of p.feet)line(c,x(f.x-.39),y(f.y),x(f.x+.39),y(f.y),color,clamp(z*.095,2,6));
       const cx=x(p.cx),cy=y(p.y+p.h/2);
       dot(c,cx,cy,z*.16,cream,ink,z*.05);dot(c,cx,cy,z*.085,'#b44026');
       const b=preview.blocks[check.i];
       if(b&&check.risk>.58){
         const yy=y(check.y);
         line(c,x(check.mid-check.radius),yy,x(check.mid+check.radius),yy,color,3);
         dot(c,x(check.line),yy,clamp(z*.145,3,8),gold,ink,2);
       }
     }
   }else hook=null;
   if(frame.cargo){
     const l=frame.cargo;
     const xx=x(l.x),yy=y(l.y)-z*(1+l.dy);
     c.save();c.globalAlpha=l.alpha;
     line(c,xx,0,xx,yy,ink,Math.max(1,z*.045));
     rect(c,xx-z*.47,yy,z*.94,z,ink,4,gold,2);
     label('载 '+l.weight,xx,yy+z*.47);c.restore();
   }
 }
 function release(p,height){
   if(!p)return camera?{maxY:camera.maxY}:null;
   if(hook?.height!==height||hook.k!==p.k||hook.r!==p.r)return null;
   const {hand,maxY,dx,angle}=hook;
   return {hand,maxY,dx:hook.x===p.x?dx:0,angle};
 }
 function hit(s,px,py){
   const rect=canvas.getBoundingClientRect();
   const x=Math.floor((px-rect.left-left)/scale),y=Math.floor((base-py+rect.top)/scale);
   return s.blocks.findIndex(b=>b.cells.some(([a,d])=>x===a&&y===d));
 }
 return {draw,icon,release,hit,column:px=>(px-canvas.getBoundingClientRect().left-left)/scale};
})();
