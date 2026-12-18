'use strict';
const ToyWorld=(()=>{
 const T=48,N=24,M=14,W=T*N,H=T*M,R=18,DT=1/45;
 const maps=[
   {name:'积木公园',ground:'#73b765',shade:'#61a757',path:'#efc27d',edge:'#42694b',accent:'#ffd363',hint:'木箱藏着道具，草丛可以隐身。'},
   {name:'漂流码头',ground:'#e6bc79',shade:'#d6a458',path:'#f1d396',edge:'#90613f',accent:'#63ebff',hint:'水面挡住车身，彩弹可以飞过。'},
   {name:'磁力车间',ground:'#678197',shade:'#5a748b',path:'#8ca0b1',edge:'#394d67',accent:'#fc9b6b',hint:'踩上白色箭头加速，利用弹墙绕过掩体。'}
 ];
 const cars=[
  {name:'闪电蓝',a:'#3bb5ff',b:'#1d71e0',c:'#14469c',face:'#74efff'},
  {name:'橘子汽水',a:'#ffb351',b:'#f97826',c:'#b23523',face:'#ffe383'},
  {name:'薄荷绿',a:'#b3f565',b:'#53bd46',c:'#278451',face:'#b0ffbb'},
  {name:'葡萄紫',a:'#da9aff',b:'#a253ee',c:'#7124b1',face:'#ffc4ff'}
 ];
 const items=[
   {name:'急救包',hint:'恢复 45 点耐久',color:'#75f695',symbol:'heal'},
   {name:'泡泡盾',hint:'5 秒内抵消两次命中',color:'#66eaff',symbol:'shield'},
   {name:'连珠弹',hint:'6 秒快速连发',color:'#ffda41',symbol:'bolt'},
   {name:'扇形弹',hint:'6 秒一次打出三枚彩弹',color:'#ff92c8',symbol:'spread'},
   {name:'弹力球',hint:'8 秒内弹墙两次，命中威力更高',color:'#c99aff',symbol:'bounce'}
 ];
 const bots=['蓝莓冻','橘子糖','豆沙包','葡萄籽'];
 // Each quadrant is mirrored so every spawn has the same resources.
 const shapes=[
  ['............','....X...bb..','..ggb.......','..b....XX.g.','....XX....g.','.bb....b..X.','...g..>..b..'],
  ['......X...g.','...X.....b..','..bb.~~..b..','.....~~..Xg.','..gg...b....','..X.>..X..~~','..b...gb..~~'],
  ['.....X....b.','..>.b..g....','....b..X.XX.','.XX....X....','...g.X...b>.','..bb.X.g....','.......b.X..']
 ];
 function layout(map){
   const q=shapes[map],tiles=[];
   for(let y=0;y<M;y++)for(let x=0;x<N;x++)tiles.push(q[Math.min(y,M-1-y)][Math.min(x,N-1-x)]);
   return tiles;
 }
 const solid=(v)=>v==='X'||v==='b'||v==='~';
 const clamp=(x,l,r)=>Math.max(l,Math.min(x,r));
 const idx=(x,y)=>Math.floor(x/T)+N*Math.floor(y/T);
 const center=cell=>({x:(cell%N+.5)*T,y:(Math.floor(cell/N)+.5)*T});
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
 function obstacle(tiles,x,y,r,bullet=false){
   if(x<r||x>W-r||y<r||y>H-r)return -2;
   for(let j=Math.max(0,Math.floor((y-r)/T));j<=Math.min(M-1,Math.floor((y+r)/T));j++){
     for(let i=Math.max(0,Math.floor((x-r)/T));i<=Math.min(N-1,Math.floor((x+r)/T));i++){
       const k=i+j*N,v=tiles[k];
       if(!solid(v)||v==='~'&&bullet)continue;
       const dx=Math.max(i*T-x,0,x-i*T-T),dy=Math.max(j*T-y,0,y-j*T-T);
       if(dx*dx+dy*dy<r*r)return k;
     }
   }
   return -1;
 }
 function move(p,x,y,tiles){
   if(obstacle(tiles,p.x+x,p.y,R)===-1)p.x+=x;
   if(obstacle(tiles,p.x,p.y+y,R)===-1)p.y+=y;
 }
 const team=(seat,mode)=>mode==='duo'?seat%2:seat;
 const target=mode=>mode==='duo'?14:10;
 const spawn=seat=>[{x:72,y:72},{x:W-72,y:H-72},{x:72,y:H-72},{x:W-72,y:72}][seat];
 const modes={free:'四人混战',duo:'双人组队'},levels=['轻松','标准','挑战'];
 return {T,N,M,W,H,R,DT,maps,cars,bots,items,modes,levels,layout,solid,clamp,idx,center,dist,angle,obstacle,move,team,target,spawn};
})();
if(typeof module!=='undefined')module.exports=ToyWorld;
