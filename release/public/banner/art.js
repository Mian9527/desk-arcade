'use strict';
const Art=(()=>{
 const R=Banner,T=96;
 const team=['#398bff','#f44749','#21bf79','#bc6cff','#a4adba'];
 const light=['#94deff','#ffd0a6','#b1fc9f','#f1c3ff','#f3e0b8'];
 const paints=[[33,102,240],[222,43,44],[21,165,89],[164,50,211],[147,109,58]];
 const land=[
   ['#94c762','#88bd58','#77b157','#afda6a','#619849','#efcc80','#c69662','#3199d4','#58c8dc'],
   ['#d3e9ed','#c2dbe2','#b0cfdc','#f8ffff','#8fb4c9','#d7b891','#a58575','#3788b3','#60b5d7'],
   ['#9cce68','#91c460','#75b767','#c3e276','#539e63','#ffdf9b','#e7b878','#108cb9','#29c4cd'],
   ['#d2ad59','#c4a44b','#bb9247','#f1d16b','#ab8240','#f0c384','#be865a','#3a93bf','#5eb8cf']
 ];
 const make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 function box(c,color,x,y,w,h){
   c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
 }
 function oval(c,color,x,y,w,h){
   c.beginPath();c.ellipse(x,y,w,h,0,0,2*Math.PI);c.fillStyle=color;c.fill();
 }
 function line(c,color,width,...points){
   c.strokeStyle=color;c.lineWidth=width;c.beginPath();
   for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
   c.stroke();
 }
 function text(c,str,x,y,size,color='#fff',align='center'){
   c.font='900 '+size+'px "Microsoft YaHei UI",sans-serif';c.textAlign=align;c.textBaseline='middle';
   c.lineJoin='round';c.strokeStyle='#091722';c.lineWidth=Math.max(3,size*.21);c.strokeText(str,x,y);
   c.fillStyle=color;c.fillText(str,x,y);
 }
 function rng(seed){
   return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 }
 // Recolour only the blue fabric and roof palette. All body and hair shades stay unchanged.
 async function atlas(file){
   const img=new Image();img.src=file;await img.decode();
   const bank=[];
   for(let pic=0;pic<12;pic++){
     const canvas=make(144,144),c=canvas.getContext('2d',{willReadFrequently:true});
     const w=img.width/4,h=img.height/3;
     c.imageSmoothingQuality='high';
     c.drawImage(img,pic%4*w+2,Math.floor(pic/4)*h+2,w-4,h-4,0,0,144,144);
     bank[pic]=[canvas];
     if(file==='tiles.webp'&&pic>1)continue;
     const origin=c.getImageData(0,0,144,144);
     for(let side=1;side<5;side++){
       const copy=make(144,144),cc=copy.getContext('2d'),d=new ImageData(new Uint8ClampedArray(origin.data),144,144);
       const data=d.data;
       for(let j=0;j<data.length;j+=4){
         const r=data[j],g=data[j+1],b=data[j+2];
         if(data[j+3]<12||b<64||r>b*.69||g>b*.77)continue;
         const hue=paints[side],sat=Math.max(0,b-Math.min(r,g)),base=b-sat;
         for(let i=0;i<3;i++)data[j+i]=base+sat*hue[i]/220;
       }
       cc.putImageData(d,0,0);bank[pic][side]=copy;
     }
   }
   return bank;
 }
 let troops,tiles;
 const ready=Promise.all([atlas('army.webp'),atlas('tiles.webp')]).then(([a,b])=>{troops=a;tiles=b});
 const forest=R.maps.map((_,i)=>[4,8,10,7][R.theme(i)]);
 const mountain=R.maps.map((_,i)=>[5,9,5,11][R.theme(i)]);
 const palette=map=>land[R.theme(map)];
 const wet=k=>k==='~'||k==='b'||k==='O';
 function ravine(c,tile,rd,pal){
   box(c,'#10182a',0,0,32,32);
   for(let i=0;i<9;i++)box(c,'#25314b',rd()*29,rd()*30,3,2);
   // Broken rock shelves along connected banks leave a continuous dark gap.
   [[0,-1],[1,0],[0,1],[-1,0]].forEach(([dx,dy],i)=>{
     if(tile(dx,dy)==='#')return;
     c.save();c.translate(16,16);c.rotate(i*Math.PI/2);c.translate(-16,-16);
     for(let x=0;x<32;x+=4){
       const h=3+Math.floor(rd()*5);
       box(c,'#37415b',x,0,4,h+4);
       box(c,'#776477',x,0,4,h);
       box(c,pal[6],x,0,4,h-2);
       box(c,pal[3],x,0,4,2);
     }
     c.restore();
   });
 }
 function ground(g){
   const board=make(g.w*T,g.h*T),c=board.getContext('2d');
   const pal=palette(g.map);
   c.scale(3,3);
   g.tiles.forEach((k,p)=>{
     const [x,y]=R.xy(g,p),rd=rng(p*131+g.map*37+974);
     c.save();c.translate(x*32,y*32);
     const tile=(dx,dy)=>g.tiles[R.at(g,x+dx,y+dy)];
     box(c,k==='O'?'#174883':wet(k)?pal[7]:pal[(x+y)%2],0,0,32,32);
     if(k==='#')ravine(c,tile,rd,pal);
     else if(wet(k)){
       for(let i=0;i<19;i++)box(c,rd()>.4?pal[8]:'#fff3',2+rd()*24,rd()*31,1+rd()*5,1);
       [[0,-1],[1,0],[0,1],[-1,0]].forEach(([dx,dy],i)=>{
         const b=tile(dx,dy);if(!b||wet(b))return;
         c.save();c.translate(16,16);c.rotate(i*Math.PI/2);c.translate(-16,-16);
         for(let z=0;z<32;z+=2){
           const h=rd()*2|0;box(c,pal[8],z,0,2,5+h);
           box(c,'#b6f5e6',z,0,2,3+h);box(c,pal[6],z,0,2,h+2);box(c,pal[4],z,0,2,h+1);
         }
         c.restore();
       });
       if(k==='b'){
         c.save();
         if(wet(tile(1,0))&&wet(tile(-1,0))&&tile(1,0)!=='b'&&tile(-1,0)!=='b'){c.translate(32,0);c.rotate(Math.PI/2)}
         box(c,'#385969',0,6,32,23);box(c,'#644034',0,5,32,22);
         for(let i=0;i<32;i+=4){
           box(c,'#edbd78',i,6,3,20);box(c,'#b6764b',i,6,1,20);
         }
         for(const a of [4,24]){
           box(c,'#5f3828',0,a,32,3);box(c,'#ffc98c',0,a,32,1);
           for(const b of [1,14,28]){box(c,'#4d332a',b,a-1,3,5);box(c,'#ce9462',b,a-1,3,2)}
         }
         c.restore();
       }
     }else{
       for(let i=0;i<39;i++)box(c,rd()>.44?pal[2]:pal[3],rd()*29,rd()*30,1+rd()*2,1);
       if(k==='.'||k==='f'){
         for(let i=0;i<4;i++){
           const bx=2+rd()*26,by=3+rd()*27;box(c,pal[4],bx,by,2,1);box(c,pal[4],bx+2,by-1,1,1);
           if(rd()<.3)box(c,rd()>.5?'#fff6cf':'#ffac47',bx,by-1,1,1);
         }
       }
       const road=a=>['=','b','v','c','s','x'].includes(a);
       if(road(k)){
         for(let j=0;j<32;j+=2)for(let i=0;i<32;i+=2){
           const a=Math.abs(i-15),b=Math.abs(j-15);
           let d=Math.hypot(a,b);
           if(road(tile(i<16?-1:1,0)))d=Math.min(d,b);
           if(road(tile(0,j<16?-1:1)))d=Math.min(d,a);
           if(d+rd()*3<10)box(c,d>7?pal[6]:rd()<.35?'#f9da99':pal[5],i,j,2,2);
         }
       }
     }
     c.restore();
   });
   c.resetTransform();
   c.imageSmoothingQuality='high';
   g.tiles.forEach((k,p)=>{
     const img={m:mountain[g.map],f:forest[g.map],s:2,x:3}[k];
     if(img!==undefined){
       const [x,y]=R.xy(g,p);
       c.drawImage(tiles[img][0],x*T,y*T,T,T);
     }
   });
   return board;
 }
 function flag(c,x,y,s,small=false){
   c.save();c.translate(x,y);if(small)c.scale(.76,.76);
   box(c,'#382333',0,0,5,42);box(c,'#ffe09c',1,0,2,40);
   box(c,'#342534',-1,-2,7,7);box(c,'#ffe579',0,-2,5,5);
   for(let i=0;i<19;i++){
     const w=30-Math.min(i,18-i);
     box(c,'#263346',4,i+4,w,1);
     if(i>1&&i<17)box(c,team[s],5,i+4,w-4,1);
   }
   box(c,'#ffebad',7,7,3,13);c.restore();
 }
 function drawBase(c,g,b,time,mini=false){
   c.drawImage(b,0,0);
   const f=time*.001;
   for(let p=0;p<g.tiles.length;p++){
     const k=g.tiles[p],x=p%g.w*T,y=Math.floor(p/g.w)*T;
     if(k==='v'||k==='c'){
       const s=g.owner[p]<0?4:g.owner[p],big=k==='c',w=big?96:83;
       c.drawImage(tiles[big?0:1][s],x+(T-w)/2,y+T-w,w,w);
       flag(c,x+4,y+2,s,!big);
     }else if((k==='~'||k==='O')&&!mini){
       const wave=(p*9+f*15)%100;
       if(wave<55)box(c,'#d5fbf6bb',x+12+wave,y+18+p*29%54,10,3);
     }else if(k==='s'){
       const glow=.45+.35*Math.cos(f*3);
       c.save();c.globalAlpha=glow;oval(c,'#acffff',x+49,y+44,8,14);c.restore();
     }
   }
   for(const q of g.graves){
     const [x,y]=R.xy(g,q.pos);c.drawImage(tiles[6][0],x*T+21,y*T+32,54,58);
   }
   for(let i=1;i<g.w;i++)box(c,'#263f4344',i*T,0,1,b.height);
   for(let j=1;j<g.h;j++)box(c,'#263f4344',0,j*T,b.width,1);
 }
 function sprite(c,type,side,x,y,w,flip=false){
   const img=troops[R.types[type].pic][side];
   c.save();c.translate(Math.round(x),Math.round(y));if(flip)c.scale(-1,1);
   c.drawImage(img,-w/2,-w,w,w);c.restore();
 }
 function piece(c,g,u,pos,selected,t){
   const [x,y]=pos,done=u.done&&u.side===g.turn;
   c.save();c.translate(x*T,y*T);
   if(done)c.globalAlpha=.8;
   oval(c,'#11293292',48,78,43,15);
   oval(c,'#172235',48,75,42,15);oval(c,team[u.side],48,75,39,12);
   const flying=R.types[u.type].fly;
   const hop=selected?3*Math.sin(t*.006):flying?2*Math.sin(t*.004+u.id):0;
   const flip=u.side===1||(g.players.length===4&&u.side===2);
   sprite(c,u.type,done?4:u.side,48,86+hop,88,flip);
   c.globalAlpha=1;
   box(c,'#11192b',9,83,78,11);box(c,'#602a35',12,86,72,5);
   box(c,u.hp>50?'#8df959':u.hp>25?'#ffd53e':'#ff5c43',12,86,u.hp*.72,5);
   box(c,'#0c2238',3,4,28,24);box(c,team[u.side],5,6,24,20);
   text(c,u.type==='marshal'?'♛':String(R.rank(u)),17,16,19,'#ffffeb');
   if(u.poison)text(c,'毒',80,16,21,'#d8ff56');
   if(done)text(c,'✓',74,67,27,'#f8efc0');
   c.restore();
 }
 function mark(c,g,p,color,w=4){
   const [x,y]=R.xy(g,p);c.save();c.translate(x*T+3,y*T+3);
   for(let i=0;i<4;i++){line(c,color,w,0,26,0,0,26,0);c.translate(90,0);c.rotate(Math.PI/2)}
   c.restore();
 }
 function compose(c,g,base,v,t){
   drawBase(c,g,base,t);
   const {unit,reach,to,options=[],hover}=v;
   const tint=(p,color)=>{
     const [x,y]=R.xy(g,p);
     box(c,color,x*T+2,y*T+2,92,92);
   };
   if(unit&&reach&&to==null){
     for(const p of reach.keys()){
       tint(p,v.canMove?'#147df183':'#be294b60');
       if(p!==unit.pos&&v.canMove){
         const [x,y]=R.xy(g,p);oval(c,'#d1ffffbf',x*T+48,y*T+48,6,6);
       }
     }
     if(v.danger)for(const p of v.danger)if(!reach.has(p))tint(p,'#ec763763');
   }
   for(const a of options)if(a.kind!=='wait'){
     tint(a.target,['attack','raze'].includes(a.kind)?'#ff2e3566':'#ffeb4566');
   }
   const path=reach?.get(to??hover);
   if(unit&&path&&path.length>1&&v.canMove){
     const pts=path.flatMap(p=>R.xy(g,p).map(n=>n*T+48));
     line(c,'#21345396',10,...pts);line(c,'#ffe992',5,...pts);
   }
   const ev=v.ev,elapsed=t-v.start;
   const moving=ev?.path?.length>1&&elapsed<275;
   for(const u of g.units){
     if(u.id===unit?.id&&to!=null||u.id===ev?.id&&moving)continue;
     piece(c,g,u,R.xy(g,u.pos),u.id===unit?.id,t);
   }
   if(moving){
     const u=g.units.find(u=>u.id===ev.id);
     if(u){
       const d=Math.max(0,elapsed/275)*(ev.path.length-1),i=Math.floor(d);
       const a=R.xy(g,ev.path[i]),b=R.xy(g,ev.path[i+1]);
       piece(c,g,u,[a[0]+(b[0]-a[0])*(d-i),a[1]+(b[1]-a[1])*(d-i)],true,t);
     }
   }
   if(unit&&to!=null)piece(c,g,unit,R.xy(g,to),true,t);
   if(unit)mark(c,g,to??unit.pos,'#fff279',7);
   if(v.inspect!=null&&!unit)mark(c,g,v.inspect,'#fff8bc',5);
   for(const a of options)if(a.kind!=='wait'){
     const red=['attack','raze'].includes(a.kind);
     mark(c,g,a.target,red?'#ff413d':'#ffee31',7);
   }
   if(hover!=null)mark(c,g,hover,'#ffffff',3);
   if(ev&&elapsed>=200&&elapsed<1150){
     const k=(elapsed-200)/950;
     const pop=(p,str,color)=>{
       const [x,y]=R.xy(g,p);c.save();c.globalAlpha=Math.min(1,(1-k)*4);
       text(c,str,x*T+48,y*T+52-38*k,33,color);c.restore();
     };
     if(ev.hit)pop(ev.target,'−'+ev.hit,'#ffdb8a');
     if(ev.back)pop(ev.to,'−'+ev.back,'#ffb8a5');
     if(ev.amount)pop(ev.target,'+'+ev.amount,'#c1ffab');
     if(['take','repair','raise','raze'].includes(ev.kind))pop(ev.target,{take:'占领',repair:'重建',raise:'唤醒',raze:'摧毁'}[ev.kind],'#fff390');
   }
 }
 function preview(canvas,g){
   const c=canvas.getContext('2d'),base=ground(g);
   canvas.width=g.w*48;canvas.height=g.h*48;c.scale(.5,.5);
   drawBase(c,g,base,0,true);
   for(const u of g.units)piece(c,g,u,R.xy(g,u.pos),false,0);
 }
 return {ready,ground,compose,preview,sprite,team,light,box,text,line,oval,forest,mountain,T,
   tile:(i,s=0)=>tiles[i][s],pal:palette};
})();
