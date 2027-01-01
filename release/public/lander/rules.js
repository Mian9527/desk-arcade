'use strict';
const Lander = (()=>{
  // 起点横坐标、高度、横速、下沉速度、平台半宽、可点火秒数、两翼山脊高度。
  const missions=[
    ['静海初降',0,12,0,6,10,5,2,3],
    ['灰白阶地',0,21,0,2,9,5,5,4],
    ['逐光平原',-8,26,1.3,2,8,5,4,7],
    ['西岬转向',14,28,-3,2,8,5,6,9],
    ['碎石谷口',-19,30,4,1,7,5,10,6],
    ['夜航山口',21,35,-4,2,7,4.8,8,14],
    ['晨昏断层',-24,37,4.5,1,6,4.8,13,16],
    ['银砂窄台',26,40,-5,1,6,4.6,9,12],
    ['幽蓝峡湾',-28,42,5,2,5.5,4.6,14,19],
    ['双峰之间',30,46,-5,2,5,4.6,17,19],
    ['远星哨站',-34,46,5.5,1,4.5,4.5,18,21],
    ['永夜之心',38,50,-5.6,1,4,4.5,20,22]
  ];
  const rad=Math.PI/180,foot=2;
  function start(index){
    if(!Number.isInteger(index)||!missions[index])throw RangeError('任务不存在');
    const [name,x,y,vx,v,pad,seconds,left,right]=missions[index];
    const tier=Math.floor(index/4);
    return {index,name,x,y,vx,v,pad,left,right,angle:0,tick:0,fuel:seconds*60,
      hLimit:[1.6,1.3,1][tier],vLimit:[3,2.6,2.2][tier],aLimit:[14,11,8][tier],
      result:null,score:0,thrust:false};
  }
  function ground(s,x){
    const d=Math.abs(x)-s.pad,h=x<0?s.left:s.right;
    if(d<=0)return 0;
    if(d<=4)return -d/2;
    if(d<=12)return -2+(d-4)*(h+2)/8;
    if(d<=20)return h-(d-12)*h/10;
    return h*.2+(d-20)*.35;
  }
  function judge(s){
    if(Math.abs(s.x)+foot*Math.cos(s.angle*rad)>s.pad)return '偏离平台';
    if(Math.abs(s.vx)>s.hLimit)return '横速过大';
    if(Math.abs(s.v)>s.vLimit)return '落速过大';
    if(Math.abs(s.angle)>s.aLimit)return '倾角过大';
    return '着陆成功';
  }
  function step(s,tilt,burn){
    if(s.result||![-1,0,1].includes(tilt)||typeof burn!=='boolean')return;
    s.tick++;
    s.angle+=Math.max(-2,Math.min(2,32*tilt-s.angle));
    const a=s.angle*rad,sin=Math.sin(a),cos=Math.cos(a);
    s.thrust=burn&&s.fuel>0;
    if(s.thrust)s.fuel--;
    const power=s.thrust?(s.index===0?3:5.2):0;
    s.vx+=power*sin/60;
    s.v+=(1.62-power*cos)/60;
    s.x+=s.vx/60;
    s.y-=s.v/60;
    if(Math.abs(s.x)>44||s.y>66)s.result='飞离航区';
    else {
      const gap=Math.min(...[-foot,0,foot].map(dx=>s.y-dx*sin-ground(s,s.x+dx*cos)));
      if(gap<=0){
        s.y-=gap;
        s.result=judge(s);
        if(s.result==='着陆成功'){
          s.score=500+Math.round(200*(1-Math.abs(s.x)/s.pad)+
            150*(1-Math.abs(s.v)/s.vLimit)+150*s.fuel/(missions[s.index][6]*60));
        }
      }
    }
    if(s.result)s.thrust=false;
  }
  function predict(state){
    const s={...state},path=[];
    while(!s.result){
      step(s,0,false);
      if(s.tick%10===0)path.push([s.x,s.y]);
    }
    return {...s,path};
  }
  function record(saved,s){
    const best={};
    missions.forEach((_,i)=>{
      if(Number.isInteger(saved?.[i])&&saved[i]>0&&saved[i]<=1000)best[i]=saved[i];
    });
    if(s.score)best[s.index]=Math.max(best[s.index]||0,s.score);
    return best;
  }
  return {missions,start,ground,step,judge,predict,record};
})();
if(typeof module==='object')module.exports=Lander;
