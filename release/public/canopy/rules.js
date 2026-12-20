'use strict';
(function(root, make){
  if(typeof module==='object' && module.exports) module.exports=make();
  else root.Canopy=make();
})(globalThis, function(){
  const HZ=120, GAP=96, G=1200, COUNT=15, KEY='canopy.post.v1';
  const forests=[
    ['蜜芽林','落上信封取件，再落到同色邮筒'],
    ['听雨谷','阵雨压低树枝，提前按振翅越过高差'],
    ['灯菇坡','金菇把你弹高，可跳过一层'],
    ['流萤湾','藤枝会左右摇摆，当心巡逻的蜂兵'],
    ['晚霞岭','看风向逆风调整，振翅抵消横风']
  ];
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  function hash(seed,n){
    let x=(seed+Math.imul(0x9e3779b9,n))|0;
    x=Math.imul(x^(x>>>16),0x21f0aaad);
    x=Math.imul(x^(x>>>15),0x735a2d97);
    return ((x^(x>>>15))>>>0)/4294967296;
  }
  function mission(level){
    if(!level)return {goal:6,limit:60};
    return {goal:4+(level-1)%3,limit:52+Math.floor((level-1)/3)*2-((level-1)%3)*3};
  }
  function zone(s){return s.level?Math.floor((s.level-1)/3):Math.min(4,s.sent)}
  function span(s){
    return 3+Number(zone(s)>=2)+Number(s.level>0&&s.level%3===0);
  }
  function create(level=0,seed=1){
    if(!Number.isInteger(level)||level<0||level>COUNT)throw RangeError('航线不存在');
    return {level,seed:seed>>>0,tick:0,left:mission(level).limit*HZ,score:0,stamps:0,sent:0,
      x:240,y:0,vx:0,vy:596,face:1,flap:0,bag:0,base:0,home:240,high:0,
      chain:0,last:0,miss:0,pollen:0,taken:0,shield:0,phase:'run'};
  }
  function weather(s){
    const z=zone(s), t=s.tick/HZ, cycle=(t+3)%11;
    return {rain:z>=1&&cycle<4,wet:z>=1?Math.min(1,cycle/2,Math.max(0,(9-cycle)/5)):0,
      wind:z===4?Math.sin(t*1.26)*70:0};
  }
  function route(s){
    const z=zone(s), t=s.tick/HZ, w=weather(s);
    const rand=n=>hash(s.seed,s.sent*100+n);
    const side=rand(0)<.5?1:-1;
    const length=s.bag?span(s)+2*(s.bag-1):1;
    const end=s.base+length;
    const branches=[{row:s.base,x:s.home,y:s.base*GAP,half:75,kind:'base'}];
    for(let i=1;i<length;i++){
      const row=s.base+i;
      const skip=Math.floor(rand(10*i)*3);
      const bonus=(skip+1+(rand(10*i+1)<.5?1:0))%3;
      for(let j=0;j<3;j++){
        if(j===skip)continue;
        const id=10*i+2*j+2;
        const moving=z>=3&&j===bonus;
        const mushroom=z>=2&&j!==bonus&&i%2===1;
        const x=92+j*148+18*(rand(id)-.5)+(moving?Math.sin(t*2.6+id)*24:0);
        const sag=w.wet*(6+rand(id+1)*22);
        branches.push({x,y:row*GAP-sag,row,half:55-z*2,sag,moving,
          kind:mushroom?'cap':'leaf',gold:j===bonus&&!(s.taken&(1<<i))?1<<i:0});
      }
    }
    if(!s.bag){
      for(const weight of [1,2])branches.push({x:240+side*(weight===1?-132:132),y:end*GAP,
        row:end,half:72,kind:'pick',weight});
    }else{
      branches.push({x:240+side*(s.bag===1?-1:1)*(rand(2)<.54?-1:1)*131,
        y:end*GAP,row:end,half:74,kind:'box',weight:s.bag});
    }
    const bee=z>=3&&s.bag?{x:240+175*Math.sin(1.65*t+rand(3)*6),
      y:(end-1.55)*GAP+9*Math.sin(t*4)}:null;
    return {branches,bee,end,...w};
  }
  function launch(s,b=0){return Math.sqrt(2*G*([148,130,108][s.bag]+b))}
  function step(s,dir=0,press=false){
    if(s.phase!=='run')return [];
    const events=[];
    function emit(kind,value=0){events.push({kind,x:s.x,y:s.y,value})}
    s.tick++;s.left--;
    if(s.left>0){
      const map=route(s);
      if(s.shield)s.shield--;
      if(press&&!s.flap)s.flap=1;
      if(s.flap===1&&s.vy<=155){
        s.flap=2;s.vy=492;emit('fly');
      }
      s.vx+=clamp(clamp(dir,-1,1)*352-s.vx,-28,28);
      if(Math.abs(s.vx)>30)s.face=Math.sign(s.vx);
      s.x=clamp(s.x+(s.vx+(s.flap===2?0:map.wind))/HZ,38,442);
      const old=s.y;
      s.y+=(s.vy-G/(2*HZ))/HZ;s.vy-=G/HZ;
      const bee=map.bee;
      if((bee&&!s.shield&&Math.hypot(bee.x-s.x,bee.y-s.y-21)<26)
        ||s.y<Math.max(s.base*GAP-64,s.high*GAP-225)){
        emit('fall',s.shield?0:3);
        if(!s.shield){s.left=Math.max(0,s.left-3*HZ);s.miss++}
        s.chain=0;s.high=s.base;s.x=s.home;s.y=s.base*GAP;s.vx=0;s.vy=launch(s);
        s.shield=HZ*4;s.flap=0;
      }else if(s.vy<0){
        for(let k=map.branches.length-1;k>=0;k--){
          const b=map.branches[k];
          if(old<b.y||s.y>b.y||Math.abs(s.x-b.x)>b.half+6)continue;
          s.y=b.y;s.flap=0;s.high=Math.max(s.high,b.row);
          if(b.gold){
            s.taken|=b.gold;s.pollen++;s.score+=25;
            if(s.pollen%3===0)s.left+=2*HZ;
            emit('gold',s.pollen%3===0?2:0);
          }
          if(b.kind==='pick'||b.kind==='box'){
            s.base=b.row;s.home=b.x;s.taken=0;
            if(b.kind==='pick'){
              s.bag=b.weight;emit('pick',b.weight);
            }else{
              s.chain=s.chain&&s.tick-s.last<=8*HZ?s.chain+1:1;
              s.last=s.tick;
              s.stamps+=s.bag;s.sent++;
              const points=s.bag*200+(s.chain-1)*70;
              s.score+=points;s.bag=0;emit('post',points);
              if(s.stamps>=mission(s.level).goal){
                s.score+=Math.ceil(s.left/HZ)*10;s.phase='won';emit('win');
              }
            }
          }else emit(b.kind==='cap'?'cap':'bounce');
          s.vy=launch(s,b.kind==='cap'?108:0);
          break;
        }
      }
    }
    if(!s.left){s.phase='lost';emit('lose')}
    return events;
  }
  function stars(s){
    return s.phase!=='won'?0:1+Number(!s.miss)+Number(s.left>=20*HZ);
  }
  const int=(x,max,min=0)=>Number.isInteger(x)&&x>=min&&x<=max;
  const within=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
  function restore(v){
    if(!v||!int(v.level,COUNT,1)||!int(v.seed,0xffffffff)||v.phase!=='run')return null;
    const state=create(v.level,v.seed);
    for(const k of Object.keys(state))state[k]=v[k];
    const s=state,m=mission(s.level);
    const len=span(s);
    // Each past delivery includes one fork. Each extra stamp adds two branches.
    const base=s.sent*(len+1)+2*(s.stamps-s.sent)+Number(!!s.bag);
    if(!int(s.sent,5)||!int(s.stamps,Math.min(m.goal-1,s.sent*2),s.sent)
      ||!int(s.bag,2)||s.base!==base
      ||!int(s.high,s.base+(s.bag?len-1+2*(s.bag-1):0),s.base)
      ||!int(s.home,372,108)||!within(s.x,38,442)||!within(s.y,s.base*GAP-64,(s.high+5)*GAP)
      ||!within(s.vx,-352,352)||!within(s.vy,-1200,800)||![1,-1].includes(s.face)
      ||!int(s.tick,100*HZ)||!int(s.left,100*HZ,1)||!int(s.miss,24)
      ||!int(s.taken,126)||!int(s.pollen,26)||!int(s.shield,HZ*4)
      ||!int(s.chain,s.sent)||!int(s.last,s.tick)||!int(s.flap,2)||!int(s.score,9999)
      ||s.left+s.tick+3*HZ*s.miss!==(m.limit+2*Math.floor(s.pollen/3))*HZ)return null;
    return state;
  }
  function profile(value){
    const p={sound:value?.sound!==false,best:int(value?.best,99999)?value.best:0,
      medals:[],run:null};
    for(let i=0;i<COUNT;i++){
      const n=value?.medals?.[i];
      p.medals.push(int(n,3)&&(i===0||p.medals[i-1])?n:0);
    }
    const run=restore(value?.run);
    if(run&&(run.level===1||p.medals[run.level-2]))p.run=run;
    return p;
  }
  function read(get){
    try{
      const raw=get(KEY),v=raw?JSON.parse(raw):null,p=profile(v);
      return {p,error:!!raw&&JSON.stringify(v)!==JSON.stringify(p)};
    }catch{return {p:profile(),error:true}}
  }
  function save(set,p){try{set(KEY,JSON.stringify(p));return true}catch{return false}}
  function record(p,s){
    if(!s.level){if(s.phase==='won')p.best=Math.max(p.best,s.score)}
    else{
      p.run=s.phase==='run'?{...s}:null;
      p.medals[s.level-1]=Math.max(p.medals[s.level-1],stars(s));
    }
  }
  return {create,zone,mission,weather,route,step,stars,record,read,save,profile,restore,HZ,GAP,COUNT,forests};
});
