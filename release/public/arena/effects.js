'use strict';
// Build a deterministic visual timeline from the server replay. Effects never
// advance the clock or move a simulation body, including on late reconnects.
const impactFX=(()=>{
 let replay=null,events=[];
 const fraction=n=>n-Math.floor(n);
 const noise=(seed,i)=>fraction(Math.sin(seed*7.327+i*37.315)*43758.5453);
 const reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
 const modes={auto:'跟随系统',full:'完整',soft:'柔和'};
 let mode=store.read('effects','auto');
 if(!Object.hasOwn(modes,mode))mode='auto';
 const still=()=>mode==='soft'||(mode==='auto'&&!!reduced?.matches);
 function select(m){
   if(Object.hasOwn(modes,m)){mode=m;store.set('effects',mode);}
 }
 function options(){
   return '<section class="effect-choice" aria-label="碰撞特效"><h3>碰撞特效</h3><div>'+
    Object.entries(modes).map(([m,title])=>button('effects',title,'','aria-pressed="'+(mode===m)+'" data-level="'+m+'"')).join('')+
    '</div><small id="fx-state" aria-live="polite">'+(still()?'柔和 · 保留火花，关闭镜头震动':'完整 · 开启撞击震动与电弧')+'</small></section>';
 }
 const white='#faffff',gold='#ffaf43',violet='#b28aff';
 function timeline(g){
   const rep=g.replay;
   if(rep===replay)return events;
   replay=rep;
   if(!rep)return events=[];
   const chains=[],pairs=new Map(),heavy=g.players.map(b=>b.heavy);
   events=rep.events.map((e,index)=>{
     const fx={...e,seed:31*e.t+index*47+1,col:tint[e.k]||colors[g.players[e.i].face],power:.5,angle:0,life:520,chain:1};
     if(e.k==='heavy')heavy[e.i]=true;
     if(e.k==='hit'){
       const a=position(rep,e.i,e.t),b=position(rep,e.other,e.t);
       fx.angle=Math.atan2(b.y-a.y,b.x-a.x);
       fx.power=limit(e.energy,.1,1);
       const pair=Math.min(e.i,e.other)*4+Math.max(e.i,e.other);
       fx.repeat=e.t-(pairs.get(pair)??-1000)<85;
       pairs.set(pair,e.t);
       for(const id of [e.i,e.other]){
         if(!fx.repeat){
           const last=chains[id];
           const total=last&&e.t-last.t<=530?last.total+1:1;
           chains[id]={t:e.t,total};
           if(total>fx.chain){fx.chain=total;fx.chainer=id;}
         }
         const aim=rep.aims[id];
         if(!aim.x&&!aim.y)fx.guard=id;
         if(heavy[id])fx.armored=true;
       }
       fx.local=e.i===g.you||e.other===g.you;
       fx.col=fx.guard!==undefined?'#85e7ff':fx.armored?tint.heavy:fx.chain>1?'#ff63c9':gold;
       fx.rim=colors[g.players[e.other].face];
       fx.life=360+230*fx.power;
       if(!fx.repeat){
         if(fx.chain>1)fx.label=fx.chain+' 连撞';
         else if(fx.power>.36&&fx.guard!==undefined)fx.label='格挡';
         else if(fx.armored&&fx.power>.4)fx.label='重甲撞击';
         else if(fx.power>.72)fx.label='重撞';
       }
     }else if(e.k==='bounce'){
       const post=g.map.posts.reduce((best,v)=>!best||dist(v,e)<dist(best,e)?v:best,null);
       fx.col=violet;
       if(post){fx.angle=Math.atan2(e.y-post.y,e.x-post.x);fx.x=post.x;fx.y=post.y;}
     }else if(e.k==='save'){
       fx.col=tint.shield;fx.life=630;
     }else if(e.k==='pulse'){
       fx.life=640;
     }else if(e.k==='fall'){
       fx.angle=Math.atan2(e.vy,e.vx);fx.life=690;fx.power=1;fx.col='#ff527d';
       fx.rim=colors[g.players[e.i].face];
     }
     return fx;
   });
   return events;
 }
 function camera(c,t){
   if(still())return;
   let kick=0,dir=0,age=0;
   for(const e of events){
     const d=t-e.t;if(d<0)break;
     if(d>190||e.repeat)continue;
     const strength=e.k==='hit'&&e.power>.38?e.power*(e.local?1:.62):e.k==='fall'&&e.from!==-1?.46:0;
     const amount=strength*(1-d/190)**2;
     if(amount>kick){kick=amount;dir=e.angle;age=d;}
   }
   if(!kick)return;
   const dx=5.6*k*kick*Math.cos(age*.105),dy=2.55*k*kick*Math.sin(age*.16);
   c.translate(cx+dx*Math.cos(dir)-dy*Math.sin(dir),cy+dx*Math.sin(dir)+dy*Math.cos(dir));
   c.scale(1+kick*.014,1+kick*.014);c.translate(-cx,-cy);
 }
 function kick(c,id,t){
   if(still())return;
   for(let n=events.length-1;n>=0;n--){
     const e=events[n],d=t-e.t;
     if(d<0)continue;
     if(d>205)break;
     if(e.k!=='hit'||e.repeat||(e.i!==id&&e.other!==id))continue;
     const force=e.power*(e.guard===id?.35:1)*(1-d/205);
     const direction=e.angle+(id===e.i?0:Math.PI);
     const tilt=force*Math.sin(Math.PI*d/102);
     c.translate(4*tilt*Math.cos(direction),3*tilt*Math.sin(direction));
     c.rotate(tilt*.16*Math.cos(direction));
     break;
   }
 }
 function ring(c,x,y,r,col,w,opacity){
   c.globalAlpha=opacity;ellipse(c,x,y,r*k,r*ky);stroke(c,col,w*k);
 }
 function arc(c,x,y,r,mid,span,col,w){
   c.beginPath();c.ellipse(x,y,r*k,r*ky,0,mid-span,mid+span);stroke(c,col,w*k);
 }
 function shard(c,x,y,ax,ay,len,half,col){
   c.beginPath();c.moveTo(x+ax*len,y+ay*len);c.lineTo(x-ay*half,y+ax*half);
   c.lineTo(x-ax*len*.32,y-ay*len*.32);c.lineTo(x+ay*half,y-ax*half);c.closePath();fill(c,col);
 }
 function bolt(c,e,r,a,span,age){
   const x=X(e.x),y=Y(e.y),s=e.seed+Math.floor(age/58);
   c.beginPath();
   for(let i=0;i<=11;i++){
     const ang=a+(i/11-.5)*span,d=r*(.82+.29*noise(s,i));
     c.lineTo(x+Math.cos(ang)*d*k,y+Math.sin(ang)*d*ky);
   }
   stroke(c,e.col+'8c',4*k);stroke(c,white,1.35*k);
 }
 // Ground waves remain behind the pilots so their locations stay readable.
 function below(c,t){
   const low=still();
   c.save();c.lineCap='round';c.globalCompositeOperation='lighter';
   for(const e of events){
     const age=t-e.t;if(age<0)break;
     const f=age/e.life;
     if(f>=1||e.repeat)continue;
     const x=X(e.x),y=Y(e.y),ease=1-(1-f)**3,fade=1-f;
     if(e.k==='hit'){
       const r=low?48:12+(55+78*e.power)*ease;
       ring(c,x,y,r,e.col,(2+4*e.power)*fade,fade*.68);
       if(!low&&e.power>.5){
         c.globalAlpha=fade*fade;
         for(const sign of [-1,1]){
           arc(c,x,y,r*1.15,e.angle+sign*Math.PI*.5,.78,white,1.8);
           arc(c,x,y,r*.86,e.angle+sign*Math.PI*.5,.5,e.rim,3.5);
         }
       }
     }else if(e.k==='pulse'){
       const r=low?250:18+232*ease;
       c.globalAlpha=.33*fade;gradient(c,x,y,r*k,e.col);
       ring(c,x,y,r,e.col,6*fade+1,.78*fade);
       ring(c,x,y,r*.97,white,1.4,fade);
       if(!low){
         ring(c,x,y,r*(.5+.35*f),e.col,3,fade);
         c.globalAlpha=fade;
         for(let j=0;j<6;j++)arc(c,x,y,r*.85,j*tau/6+f*.65,.22,white,1.9);
       }
     }else if(e.k==='bounce'){
       const r=low?34:22+65*ease;
       c.globalAlpha=fade;
       for(let j=0;j<3;j++)arc(c,x,y,r+j*10,e.angle,1-j*.22,j===0?white:violet,3.4-j*.7);
       if(!low)bolt(c,e,r*.9,e.angle,2.1,age);
     }else if(e.k==='save'||e.k==='fall'){
       ring(c,x,y,low?35:34+60*ease,e.col,4*fade,fade);
       if(!low&&e.k==='fall'){
         ring(c,x,y,62*fade,e.rim,4,fade*.8);
         c.globalAlpha=fade*.8;
         for(let i=0;i<4;i++)arc(c,x,y,68*fade,.5*Math.PI*i+f*3,.48,white,1.8);
       }
     }else{
       ring(c,x,y,low?36:16+62*ease,e.col,3,fade);
     }
   }
   c.restore();
 }
 // Directional sparks and screen-space fragments fall away under gravity.
 function burst(c,e,age){
   const f=age/e.life,hit=e.k==='hit',edge=e.k==='fall',bounce=e.k==='bounce';
   const x=X(e.x),y=Y(e.y)-8*k,scale=hit?.3+e.power*.7:edge?1:.66;
   const count=hit?Math.floor(10+20*e.power):edge?24:13;
   const fade=1-f,force=1-(1-f)**3;
   if(f<.58){
     c.globalAlpha=.85*(1-f/.58);
     gradient(c,x,y,k*(32+scale*51),e.col);
     if((hit||bounce||edge)&&f<.4){
       c.globalAlpha=Math.min(1,1-f/.4);
       for(let i=0;i<8;i++){
         const angle=e.angle+i*Math.PI/4,sz=(i%2?35:76)*(1-f/.4)*scale*k;
         shard(c,x,y,Math.cos(angle),Math.sin(angle),sz,sz*.105,i%2?e.col:white);
       }
     }
   }
   for(let j=0;j<count;j++){
     const a=noise(e.seed,j),b=noise(e.seed+3,j),life=.52+.48*b;
     if(f>=life)continue;
     let theta=a*tau;
     if(hit&&j%3)theta=e.angle+(j%2?1:-1)*Math.PI*.5+(a-.5)*1.27;
     if(bounce)theta=e.angle+Math.PI+(a-.5)*2.7;
     if(edge&&e.why==='edge'&&j%2)theta=e.angle+(a-.5)*1.8;
     const dx=Math.cos(theta),dy=Math.sin(theta);
     const d=(18+(60+b*100)*force)*scale;
     const h=f*(1-f)*(32+90*a);
     const tx=x+dx*d*k,ty=y+dy*d*ky+(f*f*(edge?110:65)-h)*k;
     const col=j%4===0?white:j%4===1?(e.rim||e.col):e.col;
     const size=(1-f/life);
     c.globalAlpha=Math.min(.93,size*1.5);
     if(edge||e.k==='save'||e.k==='heavy'){
       const turn=theta+f*7;
       shard(c,tx,ty,Math.cos(turn),Math.sin(turn),k*size*(8+b*12),k*size*(3+a*4),col);
     }else{
       const tail=k*size*(7+25*a)*scale;
       beam(c,tx,ty,tx-dx*tail,ty-dy*tail, col, k*(1.2+2.4*b));
       if(hit&&b>.48)beam(c,tx,ty,tx-dx*tail*.72,ty-dy*tail*.72,white,1.2*k);
     }
   }
   if(hit&&e.guard!==undefined&&f<.75){
     c.globalAlpha=fade;
     const a=e.angle+(e.guard===e.i?0:Math.PI);
     const gx=x-Math.cos(a)*32*k,gy=y-Math.sin(a)*32*ky;
     arc(c,gx,gy,41+8*f,a,1.35,e.col,6*fade);
     arc(c,gx,gy,42+8*f,a,1.2,white,2.2);
   }
   if(hit&&e.power>.65&&f<.53){
     c.globalAlpha=.84*(1-f/.53);
     const r=40+74*force;
     bolt(c,e,r,e.angle+Math.PI*.5,1.75,age);
     bolt(c,e,r,e.angle-Math.PI*.5,1.75,age);
   }
   if(e.k==='save'){
     c.globalAlpha=fade*.95;
     for(let j=0;j<6;j++){
       arc(c,x,y,47+20*force,j*tau/6+f*2,.44,tint.shield,5*fade);
     }
   }
   if(e.k==='heavy'){
     c.globalAlpha=fade;
     for(let j=0;j<4;j++)arc(c,x,y,41+22*(1-force),j*tau/4+f,.51,e.col,6*fade);
   }
 }
 function banner(c,e,t){
   const age=t-e.t,u=age/565;if(u<0||u>=1)return;
   const quiet=still(),opacity=Math.min(1,4*(1-u));
   const size=limit(k*(e.chain>1?26:22),15,32);
   const zoom=quiet?1:1+.22*Math.sin(Math.min(1,u*5)*Math.PI);
   const x=limit(X(e.x),size*3,width-size*3);
   const y=limit(Y(e.y)-size*(quiet?3:2.45+.95*Math.sqrt(u)),size,height-size);
   c.save();c.translate(x,y);c.scale(zoom,zoom);
   c.globalAlpha=opacity;c.textAlign='center';c.textBaseline='middle';
   c.transform(1,-.06,-.14,1,0,0);
   c.font='1000 '+size+'px "Microsoft YaHei UI","Microsoft YaHei",sans-serif';
   c.lineWidth=size*.34;c.strokeStyle='#081032';c.strokeText(e.label,0,0);
   c.lineWidth=size*.1;c.strokeStyle=e.col;c.strokeText(e.label,0,0);
   c.fillStyle='#fff';c.fillText(e.label,0,0);
   c.restore();
 }
 // Short local glints keep contact points visible without camera motion.
 function glint(c,e,age){
   const x=X(e.x),y=Y(e.y)-7*k,opacity=Math.min(1,1.3*(1-age/e.life));
   if(age>e.life)return;
   c.globalAlpha=opacity*.62;
   gradient(c,x,y,37*k,e.col);
   const size=e.k==='hit'?e.power:1;
   const n=e.k==='hit'?14:10;
   for(let i=0;i<n;i++){
     const a=e.angle+i*tau/n+noise(e.seed,i)*.26;
     const dx=Math.cos(a),dy=Math.sin(a),v=noise(e.seed,i+5);
     const d=(18+v*36)*(1+.3*size)*k;
     c.globalAlpha=opacity;
     shard(c,x+d*dx,y+d*dy,dx,dy,(7+v*14)*k,(1.5+v)*k,i%3?e.col:white);
   }
   if(e.k==='hit'&&e.power>.45){
     c.globalAlpha=opacity*.8;
     arc(c,x,y,60,e.angle+Math.PI*.5,.87,e.col,2.5);
     arc(c,x,y,60,e.angle-Math.PI*.5,.87,e.rim,2.5);
   }
 }
 function above(c,t){
   const low=still();
   let textEvent=null,weight=0;
   c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
   // In dense four-way contacts, prioritise new hits and one readable callout.
   let shown=0;
   for(let i=events.length-1;i>=0;i--){
     const e=events[i],age=t-e.t;
     if(age<0||e.repeat)continue;
     if(age>=700)break;
     if(e.label&&age<565){
       const score=(e.local?3:0)+e.chain+e.power-age*.001;
       if(score>weight){weight=score;textEvent=e;}
     }
     if(age<e.life&&shown++<8){if(low)glint(c,e,age);else burst(c,e,age);}
   }
   c.restore();
   if(textEvent)banner(c,textEvent,t);
 }
 return {timeline,camera,kick,below,above,still,select,options};
})();
