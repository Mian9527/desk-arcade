'use strict';
window.TwinsArt=(()=>{
const E=window.Twins,W=760,H=610,paths=new Map();
const x=n=>98+n%7*94,y=n=>126+Math.floor(n/7)*76;
const colors={a:'#ffbe32',b:'#4dfbe7',t:'#ff666c',M:'#e5eeff',P:'#da9dff',
  I:'#67ffe7',V:'#ff9ed2',k:'#ffd48c',K:'#fff6bc'};
function make(canvas,i){
 const night=i===1,accent=night?'#7efaff':'#ffe599';
 const ctx=canvas.getContext('2d'),back=document.createElement('canvas');
 const density=Math.min(1.8,Math.max(1,devicePixelRatio*canvas.clientWidth/W));
 canvas.width=back.width=W*density;canvas.height=back.height=H*density;
 ctx.scale(density,density);
 let c=ctx,seed=7;
 function rnd(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 function grad(a,b,start,end){
  const g=c.createLinearGradient(0,a,0,b);g.addColorStop(0,start);g.addColorStop(1,end);return g;
 }
 function box(x,y,w,h,f,r=0,s,l=2){
  c.beginPath();c.roundRect(x,y,w,h,r);ink(f,s,l);
 }
 function ink(f,s,l=2){
  if(f){c.fillStyle=f;c.fill()}
  if(s){c.strokeStyle=s;c.lineWidth=l;c.stroke()}
 }
 function oval(x,y,w,h,f,s,l){
  c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);ink(f,s,l);
 }
 function aura(x,y,w,h,color){
   c.save();c.translate(x,y);c.scale(w,h);
   const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
   oval(0,0,1,1,g);c.restore();
 }
 function shape(d,f,s,l=2){
  if(!paths.has(d))paths.set(d,new Path2D(d));
  const p=paths.get(d);
  if(f){c.fillStyle=f;c.fill(p)}
  if(s){c.strokeStyle=s;c.lineWidth=l;c.stroke(p)}
 }
 function at(px,py,fn,scale=1,rotation=0){
   c.save();c.translate(px,py);c.rotate(rotation);c.scale(scale,scale);fn();c.restore();
 }
 function shine(px,py,r,f){
   at(px,py,()=>shape('M0 -10 Q1 -1 7 0 Q1 1 0 10 Q-1 1 -7 0 Q-1 -1 0 -10',f),r/10);
 }
 function foliage(px,py,size){
  at(px,py,()=>{
    for(let k=-3;k<=3;k++){
     at(0,0,()=>{
       shape('M0 0 Q-14 -22 2 -42 Q13 -20 0 0',night?['#294975','#237893','#3bb0b4'][Math.abs(k)%3]:['#116369','#289477','#80bd67'][Math.abs(k)%3]);
       shape('M0 0L1 -32L-3 -8','#fff8ce46');
     },.5+rnd()*.7,k*.43);
    }
    for(let k=0;k<4;k++)oval(rnd()*25-13,-rnd()*12,2,3,accent);
  },size);
 }
 function landscape(region){
   seed=6347+region*71+i;
   c=back.getContext('2d');c.setTransform(density,0,0,density,0,0);
   const s=night?['#111b49','#24184b','#0d2e55','#301c49','#1a1552','#0e1537'][region]:
     ['#479aac','#a582a9','#498891','#cb6b68','#448ca4','#663967'][region];
   const low=night?['#547eb2','#986fb5','#57aeab','#bd7896','#44acae','#596bb5'][region]:
     ['#ffdc95','#ffc194','#d5edb0','#ffcc7e','#fff5b2','#ffab83'][region];
   box(0,0,W,231,grad(0,230,s,low));
   const sx=night?550:477;
   aura(sx,94,238,205,night?'#86d9ff90':'#fff7afc7');
   oval(sx,94,47,47,night?'#c1f8f1':'#fff9ce');
   if(night)oval(sx+16,79,43,43,'#375588');
   for(const r of [60,68,136])oval(sx,94,r,r,null,'#fffbd556',1);
   for(let n=0;n<72;n++){
    const u=rnd()*W,v=rnd()*187;
    if(night)shine(u,v,1+rnd()*4,'#c8faffac');
    else box(u-57,v,rnd()*177,.6+rnd()*3,'#fff5d439',2);
   }
   if(region===1){
     for(let j=0;j<9;j++){
       const a=rnd()*700+20,b=rnd()*124+15;
       at(a,b,()=>{
         shape('M0 -28L13 2L-2 36L-12 6Z','#39507589','#b4f6ece6',1);
         shape('M0 -28L-3 0L13 2Z','#bffdeaab');
         shape('M-12 6L-3 0L-2 36Z','#72599ab0');
       },.42+rnd()*.94,rnd()*.6-.3);
     }
   }
   if(region===2){
     for(let j=0;j<5;j++){
       const mx=98+j*127;
       oval(mx,178,56,103,null,'#ffeec88a',7);
       oval(mx,178,48,94,null,'#1339577f',6);
       shine(mx,73,11,'#ffecac');
     }
   }
   if(region===3){
     at(sx,94,()=>{
       oval(0,0,41,41,night?'#191735':'#883c53',accent,3);
       for(let j=0;j<24;j++)at(0,0,()=>{
         box(-2,-83,4,j%3?8:18,accent,1);
         if(j%3===0)shine(0,-90,7,accent);
       },1,j*Math.PI/12);
     });
   }
   if(region===4){
     // A harp spans the gorge. Its strings alternate between the two realms.
     shape('M-20 0 Q225 175 380 59 Q565 -44 780 66',null,night?'#332b62':'#80455f',17);
     shape('M-20 0 Q225 175 380 59 Q565 -44 780 66',null,accent,3);
     for(let j=0;j<18;j++){
       const u=32+j*42;
       const h=u<380?14+84*Math.sin(u/147):26+Math.pow((u-560)/32,2);
       const v=108+Math.sin(j*.85)*26;
       box(u,h,1.6,v-h,'#fff7c2ab',1);
       aura(u,v,19,22,accent+'aa');
       at(u,v,()=>{
         shape('M-7 -9L0 -17L7 -9L6 0L-6 0Z',night?'#539696':'#e49050',accent,1.4);
         box(-9,-1,18,3,accent,1);
         box(-1,1,2,13,accent,1);
         shine(0,15,5,accent);
       },j%3===0?1.05:.66);
     }
   }
   if(region===5){
     for(let j=0;j<48;j++){
       shine(rnd()*W,rnd()*170,1+rnd()*5,'#fff6d5bf');
     }
     at(sx,94,()=>{
       for(let j=0;j<3;j++){
         at(0,0,()=>{
           oval(0,0,143+j*60,21+j*14,null,accent+'b0',1.7);
           oval(0,0,143+j*60,26+j*14,null,accent+'66',1);
           const angle=2.4*j+.3;
           const a=Math.cos(angle)*(143+j*60),b=Math.sin(angle)*(21+j*14);
           aura(a,b,21,21,accent);
           oval(a,b,5+j,5+j,accent);
         },1,j*.3-.42);
       }
     });
     const stars=[[44,95],[121,89],[148,50],[237,77],[291,26],[318,49]];
     c.beginPath();for(const [a,b] of stars)c.lineTo(a,b);
     ink(null,accent+'72',1.6);
     for(const [a,b] of stars)shine(a,b,8,accent);
   }
   for(let j=0;j<3;j++){
     c.beginPath();c.moveTo(0,242);
     for(let k=-1;k<20;k++){
       const h=100+j*37+rnd()*60-Math.abs(k-9)*6;
       c.lineTo(k*48,h);c.lineTo(k*48+25,h+22);
     }
     c.lineTo(820,242);ink(night?['#454e85aa','#273866aa','#1a305a']:['#778f91aa','#517a82bb','#386577']);
   }
   const dark=night?'#101d40':'#204957',mid=night?'#354e81':'#64968c';
   for(const side of [0,1]){
     c.save();
     if(side){c.translate(W,0);c.scale(-1,1)}
     const off=side?0:26;
     for(let j=0;j<5;j++){
      const height=off+55+j*29+rnd()*18,u=12+j*51;
      box(u,height,24,230-height,dark);box(u,height,6,226-height,mid);
      box(u-6,height-7,36,12,dark);box(u-6,height-7,36,3,mid);
      if(j<3)foliage(u+9,height-6,.58);
      if(j>1)at(u-32,height+4,()=>shape('M0 40 V-10 H36 V40 Q23 -11 0 40',dark));
     }
     shape('M0 152 L115 179 118 217 215 223 226 244 0 252Z',dark);
     shape('M38 166 L62 171 73 247 30 247Z M66 172 L72 173 78 247 74 247Z','#a2fbecaf');
     c.restore();
   }
   box(0,231,760,383,grad(231,610,night?'#326594':'#32a4a2',night?'#0c1339':'#0b304c'));
   aura(sx,243,127,289,night?'#58effd65':'#ffed9d80');
   for(let n=0;n<485;n++){
     const u=rnd()*W,v=231+rnd()*380;
     const f=Math.abs(u-sx)<50&&rnd()<.6?accent+'74':(rnd()<.6?'#b0fff438':'#021b3e31');
     box(u,v,rnd()*(v-160)/5,1+rnd()*2,f,1);
   }
   for(let n=0;n<8;n++)oval(n%2?49:711,242,40+n*9,4+n*2,null,'#bafcff54',1.5);
   for(const j of [0,1]){
    c.save();
    if(j){c.translate(W,0);c.scale(-1,1)}
    shape('M0 356 L23 410 37 508 59 555 133 575 190 610H0Z',dark);
    for(let n=0;n<11;n++){
      const u=rnd()*165;
      foliage(u,584+u*.28-rnd()*40,1+rnd());
    }
    c.restore();
   }
   c=ctx;
 }
 function ground(l){
   landscape(l.id/5|0);c=back.getContext('2d');c.lineJoin='round';
   const t=l.tiles[i];
   for(let n=0;n<t.length;n++){
     if(t[n]==='.')continue;
     at(x(n),y(n),()=>{
       const h=39+rnd()*39;
       if(!t[n+7]||t[n+7]==='.'){
        aura(0,80,109,32,'#0917359d');
        oval(0,82,59,10,null,'#93fdfa54');
        for(let j=0;j<4;j++){
          let v=h+rnd()*16;
          box(-44+j*22,4,21,v,grad(5,v,night?'#3d467a':'#498983','#112343'),6);
          box(-43+j*22,10,5,v*.71,'#cdf9f424',2);
        }
       }
       box(-46,-17,92,70,night?'#141b42':'#204055',10);
       box(-45,-20,90,64,night?'#53689b':'#92b190',8);
       box(-46,-37,92,74,night?'#21365b':'#526d64',10);
       box(-44,-36,88,69,grad(-35,32,night?'#8daccd':'#fff1c4',night?'#5c7eaa':'#c5b17d'),9,night?'#c1def3':'#ffefb0',2);
       box(-37,-29,74,55,null,7,'#24315529',1.5);
       for(let j=0;j<9;j++)box(rnd()*64-33,rnd()*42-21,2+rnd()*10,1+rnd()*2,'#f6f4da30',1);
       if(rnd()<.4)shape('M-28 34L-16 23L-20 17L-14 10M-16 23L-5 24',null,'#28344d40',1.8);
       if(t[n-1]==='.'&&rnd()<.46)foliage(-42,20,.56);
     });
   }
   c=ctx;
 }
 function star(f,stroke){
   shape('M0 -20L4 -8L13 -13L9 -4L20 0L9 4L13 13L4 8L0 20L-4 8L-13 13L-9 4L-20 0L-9 -4L-13 -13L-4 -8Z',f,stroke,2);
 }
 function sign(k,lit,wave){
   const code=k.toLowerCase(),f=colors[code]||colors[k];
   if(k==='E'&&!lit){
     oval(0,0,34,24,'#213150',accent,2.5);
     oval(0,1,26,17,null,'#8696ad',2);
     shape('M-9 -5V-10C-9 -23 9 -23 9 -10V-5',null,'#ffeec0',4);
     box(-14,-6,28,19,'#e5d0a6',4);
     oval(0,3,3,5,'#152338');
   }else if(k==='E'){
     aura(0,-12,64,75,accent+'b0');
     oval(0,0,36,26,'#182543','#fff9cd',3);
     oval(0,0,27,18,null,accent,4);
     shape('M-26 2L-25 -66H25L26 2Z',grad(-66,4,accent+'00',accent+'90'));
     oval(0,-16-wave*5,30,17,null,accent,2);
     shine(0,-16-wave*5,15,'#fff');
   }else if('abt'.includes(k)){
     oval(0,1,34,25,'#1e3345',lit?'#fff':f,3);
     if(k==='a')oval(0,0,18,15,lit?f:null,f,6);
     if(k==='b')shape('M0 -18L22 0L0 18L-22 0Z',lit?f:null,f,5);
     if(k==='t')shape('M-14 -15H14L-14 15H14Z',f,f,3);
   }else if('ABT'.includes(k)){
     box(-37,-12,74,24,'#172940',6,f);
     if(lit){
       shape('M-9 0L-3 6L10 -7',null,f,4);
     }else{
       for(const dx of [-31,31]){
         box(dx-6,-42,12,53,'#1c2543',3,f,2);
         shine(dx,-41,9,f);
       }
       box(-26,-38,52,45,'#16223ada');
       for(let j=0;j<3;j++)box(-29,-34+j*16,58,3,f);
       oval(0,-18,17,16,'#101e37',f,2);
       at(0,-18,()=>{
        if(k==='A')oval(0,0,9,9,null,f,4);
        if(k==='B')shape('M0 -11L11 0L0 11L-11 0Z',null,f,4);
        if(k==='T')shape('M-8 -10H8L-8 10H8Z',f,f);
       });
     }
   }else if(k==='I'||k==='V'){
     box(-34,-26,68,52,k==='I'?'#0a5162':'#722d61',11,f,3);
     for(let j=0;j<2;j++){
       at(j?11:-11,0,()=>{
         shape('M0 15V-14M-8 -5L0 -15L8 -5',null,f,5.5);
       },1,j&&k==='V'?Math.PI:0);
     }
   }else if(k==='k'){
     box(-33,-25,66,50,'#382249',8,f,3);
     box(-27,-19,54,38,null,5,'#b59996',1.4);
     aura(0,0,31,25,'#ffbf776e');
     star('#563e72',f);
     shine(0,0,6+wave*2,'#fffad0');
   }else if(k==='P'||k==='M'){
     box(-33,-24,66,48,k==='P'?'#623592':'#365579',10,f,3);
     if(k==='P')shape('M-19 -8H17L9 -16 M19 8H-17L-9 16',null,f,5);
     else shape('M0 -19V19M-9 -12L-24 0L-9 12ZM9 -12L24 0L9 12Z',f,f,3);
   }
 }
 function crate(k,linked){
   if(linked){
     const dock=k==='k',rim=dock?'#adffeb':'#fff4bd';
     if(dock){
       aura(0,0,60,51,'#47fcca');
       oval(0,17,39,12,null,rim,4);
     }
     box(-28,-37,56,56,dock?'#115960':'#482e60',7,'#231a38',4);
     box(-27,-37,54,46,grad(-37,9,dock?'#45beac':'#c06c94',dock?'#116063':'#532552'),6,rim,2.5);
     shape('M-26 -34L-18 -45H18L26 -34Z',dock?'#98f1d9':'#ffc282',rim,2);
     at(0,-14,()=>star(rim,dock?'#269f94':'#7d355e'),.91);
     oval(0,-14,4,4,dock?'#12ab95':'#df6795');
     for(const u of [-19,19])box(u-2,10,4,9,rim,1);
     if(k==='I'||k==='V')box(-31,21,62,5,colors[k],2);
     return;
   }
   const f=colors[k]||'#ffdd9e';
   box(-29,-33,58,53,'#683e38',6,'#302536',3);
   box(-29,-42,58,29,grad(-42,-13,'#d6924d','#925335'),5,f,3);
   shape('M-22 -36L22 -19M-22 -19L22 -36M-21 -9V14M21 -9V14',null,f,4);
   box(-9,-7,18,16,f,3);
   if(colors[k])oval(0,21,34,5,f);
 }
 function sprite(active,clock,hop,landed,flip){
   const wave=Math.sin(clock*3+i);
   oval(0,7,27,10,'#1216356a');
   if(landed)oval(0,5,34,17,null,'#faffff',4);
   c.translate(0,-7+wave*2-hop);c.scale(flip,1);
   aura(0,-21,46,48,night?'#64e6ff94':'#fff2bead');
   const fur=night?grad(-52,15,'#60569b','#1e1c43'):grad(-52,11,'#fffef6','#ffb754');
   const rim=night?'#aaffff':'#fffde2';
   if(night)shape('M10 0Q43 14 33 -18Q53 12 13 13Z','#373169',rim,2);
   else at(-11,-8,()=>shape('M0 0Q-17 6 -30 -12L-25 0L-32 3Q-16 12 1 7Z','#d7472c'),1,wave*.12);
   shape('M-13 -16L-20 7L-8 5L-4 13L5 5L15 11L17 -15Z',fur,rim,2);
   shape(night?'M-22 -38L-20 -56L-5 -46Q2 -48 10 -45L24 -57L22 -35C36 3 -38 1 -22 -38Z':'M-19 -39Q-38 -68 -25 -66Q-17 -65 -10 -45L-4 -46Q-6 -73 4 -70Q12 -70 6 -46C48 -32 14 2 -14 -12Q-30 -20 -19 -39Z',fur,rim,2.7);
   if(!night)shape('M-16 -46L-26 -62L-21 -46ZM0 -48L4 -64L4 -49Z','#fa9470');
   oval(3,-26,18,13,night?'#101430':'#502d39');
   const blink=(clock+1.4*i)%4<.12;
   for(const dx of [-4,10])oval(dx,-26,3,blink?1:5,accent);
   if(night)shape('M-5 -44Q2 -37 8 -45Q3 -32 -5 -44','#abffff');
   else shine(1,-43,6,'#ffa742');
   shape('M-15 -11Q1 -6 16 -11L11 -4L0 -1L-14 -6Z',night?'#24d4d8':'#e7522f');
   shine(0,-4,5,rim);
   if(active)at(0,(night?-67:-78)+wave*3,()=>shape('M-10 -6H10L0 4Z',accent,'#1d2940',2));
 }
 function intent(p,d,hint){
   const f=hint?'#ffdc7c':accent;
   if(d===4){
     at(x(p)+32,y(p)-23,()=>{
       oval(0,0,14,14,'#071f3b',f,2.5);
       box(-5,-6,3,12,f,1);box(2,-6,3,12,f,1);
     });
     return;
   }
   const n=p+[-7,1,7,-1][d];
   box(x(n)-41,y(n)-32,82,62,f+'32',9,f,4);
   const a=(x(p)+x(n))/2,b=(y(p)+y(n))/2;
   at(a,b,()=>{
     oval(0,0,16,16,'#101c36',f,2.6);
     shape('M0 8V-9M-7 -2L0 -9L7 -2',null,f,4);
   },1,d*Math.PI/2);
 }
 let level,prev,stamp=0,facing=night?-1:1,burst=null;
 function draw(l,s,focus,now,still,plan,draft,mark,advice){
   const t=l.tiles[i],time=still?1:now/1000,wave=Math.sin(time*3);
   if(level!==l){ground(l);level=l;prev=s}
   if(prev!==s){
     const diff=s.p[i]%7-prev.p[i]%7;
     if(diff)facing=Math.sign(diff);
     const k=t[s.p[i]],m=t[s.c[i]];
     if(!s.gem&&prev.gem)burst=null;
     if(prev.c[i]!==s.c[i]&&m==='k'){
       burst={n:s.c[i],start:now,f:'#9effec'};
     }else if(prev.p[i]!==s.p[i]&&('abtPEIV'.includes(k)||k==='*'&&s.gem&&!prev.gem)){
       burst={n:s.p[i],start:now,f:colors[k]||accent};
     }else if(prev.c[i]!==s.c[i]&&'abt'.includes(m)){
       burst={n:s.c[i],start:now,f:colors[m]};
     }
     stamp=now;canvas.from=prev;prev=s;
   }
   const from=canvas.from||s,u=still||!stamp?1:Math.max(0,Math.min(1,(now-stamp)/142));
   const blend=(a,b)=>a+(b-a)*(u*(2-u));
   c.drawImage(back,0,0,W,H);c.lineJoin='round';c.lineCap='round';
   for(let j=0;j<38;j++){
    const px=(j*137+time*12)%800-20,py=245+j*73%350;
    oval(px,py,10+Math.sin(time+j)*7,1,'#eafffca6');
   }
   for(let n=0;n<42;n++){
     const k=t[n];
     if(k==='.')continue;
     at(x(n),y(n),()=>{
       if(k==='*'&&!s.gem){
         const near=Math.abs(n%7-s.p[i]%7)+Math.abs(Math.floor(n/7)-Math.floor(s.p[i]/7))<=1;
         if(near){
           aura(0,-8,41,43,'#fff9bb');
           at(0,-8+wave*4,()=>shape('M0 -21L16 -3L0 19L-16 -3Z M0 -21V19M-16 -3H16','#13b48f','#fffcdc',3));
         }else{
           shine(0,-3,9+wave*4,'#fff');shine(9,-10,5,'#fff');
           oval(0,0,14,14,null,'#ffffff67');
         }
       }else sign(k,'abt'.includes(k)?E.pressed(l,s,k):E.open(l,s,k),wave);
       if((focus||plan)&&Math.abs(n%7-s.p[i]%7)+Math.abs(Math.floor(n/7)-Math.floor(s.p[i]/7))===1){
        const d=[-7,1,7,-1].indexOf(n-s.p[i]);
        const choices=plan?.possible[i][d],respond=draft&&draft.i!==i;
        const ok=plan?choices&&(!respond||choices.includes(draft.d)):E.step(l,s,i*4+d);
        if(ok)box(-41,-33,82,63,null,8,respond?'#ffffff':'#fffdeacf',respond?5:3);
        if(ok&&respond){
          at(-28,17,()=>{
            oval(0,0,10,10,'#103348',accent,1.75);
            shape('M-5 0L-1 4L6 -4',null,'#fff',2.5);
          });
        }
       }
       if(mark&&(mark.i===i&&mark.n===n||mark.link?.includes(k))){
         const primary=mark.i===i&&mark.n===n;
         const f=primary?'#fff5ad':'#caffef';
         oval(0,0,39+wave*3,30+wave*2,null,'#17354c',6);
         oval(0,0,39+wave*3,30+wave*2,null,f,3);
         if(primary)shine(30,-24,16,f);
       }
     });
   }
   if(l.swap&&l.tiles.some((v,j)=>v[s.p[j]]==='P')){
     const dest=s.p[1-i];
     box(x(dest)-43,y(dest)-32,86,65,'#d175ff30',9,E.step(l,s,8)?'#ebadff':'#ff6f80',4);
   }
   const pos=s.p[i],old=from.p[i],jump=Math.abs(x(pos)-x(old))+Math.abs(y(pos)-y(old))>100;
   if(s.c[i]>=0){
     const z=s.c[i],a=from.c[i]<0?z:from.c[i];
     at(blend(x(a),x(z)),blend(y(a),y(z)),()=>crate(t[z],l.linked));
   }
   at(jump?x(pos):blend(x(old),x(pos)),jump?y(pos):blend(y(old),y(pos)),()=>{
    if(jump)c.globalAlpha=.35+u*.65;
    sprite(focus,time,pos===old?0:Math.sin(Math.PI*u)*11,t[pos]==='E',facing);
   });
   if(draft?.i===i)intent(pos,draft.d,false);
   else if(advice)intent(pos,advice[i],true);
   if(burst&&!still){
     const q=Math.max(0,(now-burst.start)/580);
     if(q>=1)burst=null;
     else at(x(burst.n),y(burst.n),()=>{
       c.globalAlpha=1-q;
       oval(0,0,27+q*40,18+q*22,null,burst.f,3);
       for(let j=0;j<10;j++){
         const a=j*Math.PI/5;
         shine(Math.cos(a)*(23+q*42),Math.sin(a)*(13+q*23)-q*38,8*(1-q),burst.f);
       }
     });
   }
   for(let j=0;j<21;j++){
     const px=24+(j*157)%716+Math.sin(time+j)*11,py=570-(time*10+j*139)%550;
     shine(px,py,2+2*Math.sin(time*2+j),accent+'cc');
   }
 }
 function hit(e){
   const r=canvas.getBoundingClientRect();
   const a=Math.round(((e.clientX-r.left)*W/r.width-98)/94),b=Math.round(((e.clientY-r.top)*H/r.height-126)/76);
   return a<0||a>6||b<0||b>5?-1:b*7+a;
 }
 return {draw,hit};
}
return {make};
})();
