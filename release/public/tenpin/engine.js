'use strict';
const Tenpin=(()=>{
 const oils=['蜂蜜短油','蓝湾中油','冰川长油','双翼干边'];
 const pins=Array.from({length:4},(_,r)=>Array.from({length:r+1},(_,i)=>[2*i-r,24+r*Math.sqrt(3)])).flat();
 const puzzles=[
 ['孤星',[10],0],['斜线',[2,4,7],1],['双层',[3,9],2],['小三角',[4,7,8],3],
 ['藏瓶',[1,5,9],0],['右侧门',[3,6,10],2],['双翼',[8,9],1],['左侧门',[2,4,5,8],3]
 ].map(([name,list,oil],i)=>({name,oil,lock:[null,null,null,null,2,2,-2,-3][i],mask:list.reduce((m,n)=>m|1<<(n-1),0)}));
 const count=m=>m.toString(2).split('1').length-1;
 const full=1023;
 function oilAt(o,x,y,wear=0){
   const end=[11,16,21,19][o]-wear-(o===3?Math.max(0,Math.abs(x)-1)*4:0);
   return Math.max(0,Math.min(1,(end-y+1)/2))*(o===3?.96:.88)
 }
 // One step represents 1/60 s. Lateral grip accumulates on dry boards.
 function simulate(mask,o,[start,aim,spin,power],record=true,wear=0){
   const speed=[0,.28,.35,.43][power];
   const ball={x:start,y:0,u:(aim-start)*speed/24,v:speed};
   const rack=pins.map(([x,y],i)=>({x,y,u:0,v:0,live:!!(mask&1<<i),down:0}));
   let left=mask,gutter=0;
   const frames=[],hits=[];
   function hit(p,t,u,v){
     if(!p.down){
       p.down=t;left&=~(1<<rack.indexOf(p));hits.push(t);
     }
     p.u=u;p.v=v
   }
   for(let t=1;t<=166;t++){
     if(ball.y<24&&!gutter)ball.u+=(spin*.00038+Math.sin(wear*1.7+o-1)*.00061)*(1-oilAt(o,ball.x,ball.y,wear));
     ball.x+=ball.u;ball.y+=ball.v;
     if(!gutter&&Math.abs(ball.x)>4.85&&ball.y<30)gutter=Math.sign(ball.x);
     if(gutter)ball.x=5.4*gutter;
     for(const p of rack){
       if(!p.live||p.down)continue;
       if(!gutter){
         const dx=p.x-ball.x,dy=p.y-ball.y,d=Math.hypot(dx,dy);
         if(d<1.22&&dx*ball.u+dy*ball.v>0){
           hit(p,t,.91*dx/d*ball.v+.25*ball.u,(.85*dy/d+.28)*ball.v);
           ball.u-=.22*dx/d*ball.v;ball.v*=.88;
           continue
         }
       }
       for(const q of rack){
         if(!q.down||q.down===t)continue;
         const x=p.x-q.x,y=p.y-q.y,d=Math.hypot(x,y),s=Math.hypot(q.u,q.v);
         if(d<1.04&&s>.082&&x*q.u+y*q.v>0){
           hit(p,t,.46*q.u+.54*x/d*s,.46*q.v+.54*y/d*s);
           q.u*=.38;q.v*=.38;break
         }
       }
     }
     for(const p of rack)if(p.down){p.x+=p.u;p.y+=p.v;p.u*=.967;p.v*=.967}
     if(record)frames.push({x:ball.x,y:ball.y,gutter,rack:rack.map(p=>p.live?[p.x,p.y,p.down?t-p.down+1:0]:null)});
     if(ball.y>32&&t>(hits.at(-1)||0)+26)break
   }
   return {left,hits,frames,gutter:gutter&&hits.length===0}
 }
 function complete(f,i){
   return i<9?f[0]===10||f.length===2:f.length===3||f.length===2&&f[0]+f[1]<10
 }
 function score(fs){
   let total=0;
   const sums=fs.map((f,i)=>{
     if(!complete(f,i))return null;
     const vals=i===9?f:[...f,...fs.slice(i+1).flat()].slice(0,f[0]+(f[1]||0)>=10?3:2);
     if(i<9&&f.reduce((a,b)=>a+b,0)===10&&vals.length<3)return null;
     return total+=vals.reduce((a,b)=>a+b,0)
   });
   return {total,sums}
 }
 function marks(f){
   return f.map((n,i)=>i&&!(i===1&&f[0]===10)&&!(i===2&& (f[0]!==10||f[1]===10))&&n+f[i-1]===10?'/':n===10?'X':n||'–').join(' ')
 }
 const goals=[120,175,225];
 function fresh(mode='tour',level=0,oil=1){
   if(!['tour','duo','cpu','short'].includes(mode)||!Number.isInteger(level)||level<0||level>=(mode==='short'?puzzles.length:mode==='tour'?3:1)||!Number.isInteger(oil)||!oils[oil])throw Error('设置无效');
   return {mode,level,oil:mode==='short'?puzzles[level].oil:mode==='tour'?[1,0,3][level]:oil,
    rack:mode==='short'?puzzles[level].mask:full,turn:0,fs:['cpu','duo'].includes(mode)?[[],[]]:[[]],log:[],done:false}
 }
 function roll(s,left){
   if(s.done||!Number.isInteger(left)||left<0||left>full||(left&s.rack)!==left)throw Error('无效球瓶');
   const n=count(s.rack)-count(left);
   s.log.push(left);s.rack=left;
   if(s.mode==='short'){s.done=true;return n}
   const fs=s.fs[s.turn];
   if(!fs.length||complete(fs.at(-1),fs.length-1))fs.push([]);
   const f=fs.at(-1);f.push(n);
   if(!left)s.rack=full;
   if(complete(f,fs.length-1)){
     s.rack=full;
     s.turn=(s.turn+1)%s.fs.length;
     s.done=fs.length===10&&s.turn===0
   }
   return n
 }
 function result(s){
   if(!s.done)return null;
   if(s.mode==='short')return +!s.rack||-1;
   const [a,b]=s.fs.map(fs=>score(fs).total);
   return b===undefined?(a>=goals[s.level]?1:-1):Math.sign(a-b)
 }
 function save(s){return JSON.stringify([1,s.mode,s.level,s.oil,s.log])}
 function load(raw){
   try{
     const [v,m,l,o,log]=JSON.parse(raw);
     if(typeof m!=="string"||typeof l!=="number"||typeof o!=="number"||v!==1||!Array.isArray(log)||log.length>42)return null;
     const s=fresh(m,l,o);for(const left of log)roll(s,left);
     return s
   }catch{return null}
 }
 function wear(s){return s.mode==="short"?0:Math.floor(s.log.length/s.fs.length)*.33}
 function cpu(s,rng=Math.random){
   let best=-1,choice;
   for(let i=0;i<5;i++){
     const a=[Math.floor(rng()*9)-4,Math.round(rng()*16-8)/2,Math.floor(rng()*7)-3,1+Math.floor(rng()*3)];
     const value=count(s.rack)-count(simulate(s.rack,s.oil,a,false,wear(s)).left)+rng()*3;
     if(value>best){choice=a;best=value}
   }
   return choice
 }
 return {oils,pins,puzzles,count,full,oilAt,simulate,complete,score,marks,goals,fresh,roll,result,save,load,cpu,wear}
})();
if(typeof module!=='undefined')module.exports=Tenpin;
