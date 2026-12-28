'use strict';
const Rigging=(()=>{
  function cross([x,y],[u,v],[a,b],[c,d]){
    const det=(u-x)*(d-b)-(v-y)*(c-a);
    if(!det)return null; // collinear overlaps already rejected by clearance
    const t=((a-x)*(d-b)-(b-y)*(c-a))/det;
    const s=((a-x)*(v-y)-(b-y)*(u-x))/det;
    return t>0&&t<1&&s>0&&s<1?[x+t*(u-x),y+t*(v-y)]:null;
  }
  function distance([x,y],[a,b],[c,d]){
    const dx=c-a,dy=d-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
    return Math.hypot(x-a-t*dx,y-b-t*dy);
  }
  const points=(l,p)=>l.fixed.concat(p).map(i=>l.hooks[i]);
  function invalid(l,p){
    if(!Array.isArray(p)||p.length!==(l.start?.length??1)||p.some(i=>!Number.isInteger(i)||!l.hooks[i]))return '请放在场内的空钩上';
    if(new Set(l.fixed.concat(p)).size!==l.fixed.length+p.length)return '钩位已占用';
    const pts=points(l,p);
    for(const [i,j,max] of l.edges){
      const a=pts[i],b=pts[j];
      if(max&&Math.hypot(a[0]-b[0],a[1]-b[1])>max)return '金色线已到极限';
      if(l.tree&&distance(l.tree,a,b)<=l.tree[2]+3)return '线会擦到树冠';
      if(pts.some((pt,k)=>k!==i&&k!==j&&distance(pt,a,b)<=22))return '线会擦到别的柱子';
    }
    return '';
  }
  function knots(l,p){
    const pts=points(l,p),hits=[];
    l.edges.forEach(([i,j],k)=>{
      for(let n=0;n<k;n++){
        const [a,b]=l.edges[n],pt=cross(pts[i],pts[j],pts[a],pts[b]);
        if(pt)hits.push(pt);
      }
    });
    return hits;
  }
  function trial(l,p,i,h){
    if(!Number.isInteger(i)||i<0||i>=p.length||p[i]===h)return '请选择其他挂钩';
    return invalid(l,p.with(i,h));
  }
  const begin=l=>({p:l.start.slice(),history:[],won:false});
  function move(l,s,i,h){
    if(s.won||trial(l,s.p,i,h))return s;
    const p=s.p.with(i,h);
    return {p,history:[...s.history,s.p],won:!knots(l,p).length};
  }
  const undo=s=>s.history.length?{p:s.history.at(-1),history:s.history.slice(0,-1),won:false}:s;
  // Unit-cost reversible moves. Only expand valid placements once.
  function solve(l,start){
    if(invalid(l,start))return null;
    const queue=[[start,[]]],seen=new Set([start.join()]);
    for(const [p,path] of queue){
      if(!knots(l,p).length)return path;
      for(let i=0;i<p.length;i++)for(let h=0;h<l.hooks.length;h++){
        if(p.includes(h)||l.fixed.includes(h))continue;
        const q=p.with(i,h),key=q.join();
        if(seen.has(key))continue;
        seen.add(key);
        if(!invalid(l,q))queue.push([q,[...path,[i,h]]]);
      }
    }
    return null;
  }
  const hooks=[[72,100],[207,48],[391,48],[528,107],[550,253],[435,375],[273,394],[98,351],[47,222],[188,182],[383,159],[320,289],[177,284]];
  const levels=[
    {hooks:[[90,80],[510,350],[90,350],[510,80],[300,365]],fixed:[0,1,2],start:[3],edges:[[0,1],[2,3]],par:1},
    {hooks,fixed:[9,7,10,2],start:[12,6],edges:[[5,1],[5,0],[3,5],[2,4],[4,0]],par:1},
    {hooks,fixed:[0,1,9,2],start:[8,3],edges:[[2,5],[3,4],[1,5],[4,2],[0,5]],par:2},
    {hooks,fixed:[8,0,1,11],start:[2,3],edges:[[3,5],[0,4],[1,5],[2,5],[4,2]],par:2},
    {hooks,fixed:[7,9,2,4],start:[6,1,3],edges:[[2,5],[5,4],[3,4],[1,5],[6,2],[6,0]],par:2},
    {hooks,fixed:[0,3,1,4],start:[8,7,10],edges:[[1,5],[5,3],[6,0],[6,3],[4,3],[4,5],[2,6]],par:3},
    {hooks,fixed:[11,4,5,10],start:[3,8,9],edges:[[3,4],[4,0],[5,6],[5,1],[2,4],[6,3]],par:3,tree:[232,307,30]},
    {hooks,fixed:[2,7,6,9],start:[0,4,8],edges:[[2,4],[1,5],[0,5],[4,6],[6,0],[3,4]],par:3,tree:[260,201,35]},
    {hooks,fixed:[7,12,2,1],start:[9,10,8],edges:[[3,4],[6,2],[6,4],[0,4],[1,5],[5,3]],par:3,tree:[232,307,30]},
    {hooks,fixed:[0,8,10,3],start:[1,7,6],edges:[[0,4],[6,4],[6,2],[1,6],[5,1],[5,4],[3,5]],par:4,tree:[287,122,32]},
    {hooks,fixed:[2,1,6,9],start:[7,0,4,3],edges:[[2,6],[5,4],[5,0],[7,0],[7,6],[1,7],[4,0],[3,4]],par:4,tree:[446,251,39]},
    {hooks,fixed:[12,0,1,11],start:[3,9,4,5],edges:[[4,5],[4,3],[5,0],[7,6],[7,0],[6,4],[1,6],[2,5]],par:4,tree:[287,122,32]},
    {hooks,fixed:[0,1,7,2],start:[3,9,6,4],edges:[[4,7,320],[4,3,320],[6,3],[6,2],[0,7],[5,2],[5,3],[1,7]],par:4,tree:[232,307,30]},
    {hooks,fixed:[7,8,9,0],start:[4,11,10,1],edges:[[0,5,320],[7,2,320],[7,1],[5,4],[4,6],[6,7],[3,4]],par:4,tree:[260,201,35]},
    {hooks,fixed:[7,5,0,1],start:[3,12,4,2],edges:[[3,5,320],[6,4,320],[6,3],[1,5],[4,2],[0,5],[7,2],[7,4]],par:5,tree:[446,251,39]},
    {hooks,fixed:[11,1,3,10],start:[5,8,7,4],edges:[[6,5,320],[6,0,320],[2,6],[5,4],[7,2],[7,4],[3,5],[1,4]],par:5,tree:[446,251,39]},
    {hooks,fixed:[11,2,5,1],start:[6,8,12,3],edges:[[5,4,320],[5,0,320],[3,6],[1,5],[7,6],[7,0],[4,2]],par:5,tree:[446,251,39]},
    {hooks,fixed:[3,11,4,9],start:[10,0,1,2],edges:[[6,3,320],[6,7,320],[2,7],[5,3],[5,6],[4,1],[4,7],[0,5]],par:6,tree:[260,201,35]}
  ];
  return {cross,invalid,points,trial,knots,begin,move,undo,solve,levels};
})();
if(typeof module!=='undefined')module.exports=Rigging;
