'use strict';
const Ascent=(()=>{
  const routes=[
    ['晨光岩',[0,0,0,0,0,0]],
    ['松针坡',[0,0,0,0,12,24,32]],
    ['鹰嘴岭',[0,0,-6,-10,-28,-44,-28,-12]],
    ['月牙弯',[0,6,12,20,36,46,34,16,0]],
    ['双塔隘',[0,-8,0,-8,8,20,0,-20,-30,0]],
    ['回声谷',[0,0,0,10,34,54,52,30,6,-18,-36]],
    ['浮冰线',[0,0,8,14,-14,-34,-12,10,34,40,12,-12]],
    ['断层桥',[0,0,-5,-14,-36,-60,-46,-22,8,28,54,24,0]],
    ['风切脊',[0,8,14,22,50,54,20,-6,-30,-54,-36,-12,14,42]],
    ['云端之巅',[0,0,-8,6,34,56,38,4,-22,-54,-62,-32,0,34,56,26,0]]
  ].map(([name,line],level)=>({
    name,holds:line.flatMap((x,row)=>[-1,1].map(side=>({
      x:x+side*(level<2?42:35+(row*13+level*9)%19),
      y:row*46+(level<2?0:side*((level*3+row*7)%13-6)),
      thin:level>=3&&row>=4&&row<line.length-1&&(row+level+(side+1)*2)%5===0,
      top:row===line.length-1
    })))
  }));
  function start(level){
    if(!Number.isInteger(level)||!routes[level])throw RangeError('路线不存在');
    const pins=[6,7,0,1];
    return {level,pins,anchor:pins,lean:0,energy:100,steps:0,falls:0,status:'climb'};
  }
  function pose(s){
    const points=s.pins.map(i=>routes[s.level].holds[i]);
    const x=points.reduce((a,p)=>a+p.x,0)/4+s.lean*17;
    const y=points.reduce((a,p)=>a+p.y,0)/4;
    const joints=points.map((p,i)=>({
      x:x+(i%2?1:-1)*(i<2?17:10),y:y+(i<2?23:-18)
    }));
    const valid=points.every((p,i)=>{
      const a=joints[i],d=Math.hypot(p.x-a.x,p.y-a.y);
      return d>=13&&d<=(i<2?86:91)&&(i<2?p.y-y:y-p.y)>=12;
    });
    return {points,x,y,joints,valid};
  }
  function shift(s,lean){
    const next={...s,lean};
    return s.status==='climb'&&[-1,0,1].includes(lean)&&pose(next).valid?next:null;
  }
  function preview(s,limb,id){
    const target=routes[s.level].holds[id];
    if(s.status!=='climb'||![0,1,2,3].includes(limb)||!Number.isInteger(id)||!target||s.pins.includes(id))return null;
    const {points,x}=pose(s),old=points[limb];
    const span=Math.hypot(target.x-old.x,target.y-old.y);
    if(span>110||limb>=2&&target.top)return null;
    const pins=s.pins.with(limb,id),after=pose({...s,pins});
    if(!after.valid)return null;
    // Model the load on the three remaining contacts while the fourth is free.
    const fixed=points.filter((_,i)=>i!==limb);
    const weight=p=>p.thin?0.45:1;
    const center=fixed.reduce((a,p)=>a+p.x*weight(p),0)/fixed.reduce((a,p)=>a+weight(p),0);
    const offset=Math.abs((x+after.x)/2-center);
    const cost=Math.ceil(3+span/17+offset/4)+(target.thin?7:0);
    return {pins,cost,offset,slip:offset>36||s.energy<cost};
  }
  function move(s,limb,id){
    const p=preview(s,limb,id);
    if(!p)return null;
    const steps=s.steps+1;
    if(p.slip)return {...s,steps,pins:s.anchor,lean:0,energy:100,falls:s.falls+1,status:s.falls>=2?'lost':'climb'};
    const won=p.pins.slice(0,2).every(i=>routes[s.level].holds[i].top);
    return {...s,pins:p.pins,energy:s.energy-p.cost,steps,status:won?'won':'climb'};
  }
  function rest(s){
    const {points,x}=pose(s);
    if(s.status!=='climb'||s.energy===100||s.lean||points.slice(2).some(p=>p.thin)||
      Math.abs(x-(points[2].x+points[3].x)/2)>25||Math.abs(points[2].y-points[3].y)>55)return null;
    return {...s,anchor:s.pins,energy:100,steps:s.steps+1};
  }
  return {routes,start,pose,shift,move,preview,rest};
})();
if(typeof module!=='undefined')module.exports=Ascent;
