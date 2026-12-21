'use strict';
const {choice,seat}=require('./online-utils.cjs');
const {randomInt}=require('node:crypto');
const M=require('./public/matchthree/engine.js');
const raid=require('./online-dungeon.cjs');
const seats=(_,n)=>Math.max(2,n);
const base={kind:'live',realtime:true,seats,max:4,canvas:[1000,600],
  scripts:['/online-arena-paint.js','/online-live.js']};
function podium(scores,eligible=scores.map(()=>true)){
  const best=Math.max(...scores.filter((_,i)=>eligible[i]));
  const ids=scores.map((_,i)=>i).filter(i=>eligible[i]&&scores[i]===best);
  return {finish:ids.map(seat).join('、')+(ids.length>1?' 并列第一':' 获胜'),winner:ids.length===1?ids[0]:-1};
}

function snakes({wrap=true,mode='last'}={},n=2){
  const w=40,h=24,delta=[[-1,0],[1,0],[0,-1],[0,1]];
  const snakes=Array.from({length:n},(_,i)=>{
    const d=i%2,x=d?33:6,y=[4,19,19,4,9,14,14,9][i];
    return {body:[0,1,2,3].map(k=>y*w+x+(d?1:-1)*k),dir:1-d,alive:true,score:0,energy:100,respawn:0};
  });
  const food=new Set(),queues=snakes.map(()=>[]);
  let ticks=-180,result;
  const occupied=()=>new Set(snakes.flatMap(p=>p.body));
  function refill(){
    if(food.size>=n+4)return;
    const taken=occupied(),free=[];
    for(let i=0;i<w*h;i++)if(!taken.has(i)&&!food.has(i))free.push(i);
    while(food.size<n+4&&free.length)food.add(free.splice(randomInt(free.length),1)[0]);
  }
  function spawn(p){
    const taken=occupied(),free=[];
    for(let i=0;i<w*h;i++){
      if(i%w<3||i%w>w-5||[0,1,2,3,-1,-2,-w,w].some(k=>taken.has(i+k)||food.has(i+k)))continue;
      free.push(i);
    }
    if(!free.length)return;
    const i=free[randomInt(free.length)];
    Object.assign(p,{body:[i,i-1,i-2],alive:true,dir:1,energy:100});
  }
  function advance(fastOnly){
    const heads=new Map(),taken=occupied(),next=[];
    snakes.forEach((p,i)=>{
      if(!p.alive||fastOnly&&!p.fast)return;
      p.dir=queues[i].shift()??p.dir;
      const [dx,dy]=delta[p.dir],a=p.body[0],x=a%w+dx,y=Math.floor(a/w)+dy;
      const id=!wrap&&(x<0||x>=w||y<0||y>=h)?-1:((y+h)%h)*w+(x+w)%w;
      next[i]=id;
      heads.set(id,(heads.get(id)||0)+1);
      if(!food.has(id))taken.delete(p.body.at(-1));
    });
    const drops=[];
    next.forEach((id,i)=>{
      const p=snakes[i];
      if(id<0||taken.has(id)||heads.get(id)>1){
        drops.push(...p.body.filter((_,k)=>k%2===0));
        p.body=[];p.alive=false;p.respawn=ticks+144;queues[i]=[];
        return;
      }
      p.body.unshift(id);
      if(food.delete(id))p.score++;else p.body.pop();
    });
    const used=occupied();
    for(const id of drops)if(!used.has(id)&&food.size<32)food.add(id);
    refill();
    const alive=snakes.filter(p=>p.alive).length;
    if(mode==='last'&&alive<=1)result=podium(snakes.map(p=>p.score),snakes.map(p=>!alive||p.alive));
  }
  refill();
  return {
    release(){for(const q of queues)q.length=0},
    tick(keys){
      if(result)return true;
      ticks++;
      keys.forEach((k,i)=>{
        const p=snakes[i],q=queues[i];
        if(!p.alive){
          if(mode==='points'&&ticks>=p.respawn&&ticks%12===0)spawn(p);
          return;
        }
        const d=q.at(-1)??p.dir;
        const turn=delta.findIndex((_,j)=>(k&(1<<j))&&(j>>1)!==(d>>1));
        if(turn>=0&&q.length<2)q.push(turn);
        p.fast=!!(k&16)&&p.energy>=3;
        if(ticks>=0)p.energy=p.fast?p.energy-3:Math.min(100,p.energy+1);
      });
      if(ticks>=0&&ticks%5===0)advance(ticks%10!==0);
      if(!result&&ticks>=5400)result=podium(snakes.map(p=>p.score),snakes.map(p=>mode==='points'||p.alive));
      return !!result;
    },
    frame(){
      const time=Math.ceil((5400-ticks)/60);
      return {turn:-1,status:(ticks<0?'准备 '+Math.ceil(-ticks/60):time+' 秒')+' · '+(wrap?'穿墙':'撞墙淘汰')+' · '+(mode==='last'?'生存赛':'积分赛'),
        scores:snakes.map(p=>p.score),details:snakes.map(p=>p.alive?'长度 '+p.body.length+' · 能量 '+p.energy:mode==='last'?'淘汰 · 观战':'等待复活'),
        board:{kind:'snake',s:{w,h,snakes,food:[...food],ticks,wrap,mode}},...result};
    }
  };
}

function gems({seconds=90}={},n=2){
  const seed=randomInt(1,2**32);
  const random=Array.from({length:n},()=>{
    let x=seed;
    return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/2**32};
  });
  const boards=random.map(r=>({...M.create(1,r),moves:Infinity,target:Infinity,
    ice:0,shield:0,serial:0,ready:0,label:'',until:0}));
  let ticks=-180,result;
  function note(p,label){p.label=label;p.until=ticks+65}
  return {
    control(i,keys,serial){
      const p=boards[i];
      if(result||ticks<0||ticks<p.ready||serial!==p.serial||keys>=256)return;
      const a=keys>>2,b=a+[-1,1,-8,8][keys%4];
      const move=M.move(p,a,b,random[i]);
      if(!move.ok){note(p,move.reason);return}
      p.ready=ticks+13;p.serial++;
      let label='+'+move.gained;
      if(move.cascades>=2){
        label+=' · '+move.cascades+' 连击';
        const target=boards[(i+1)%n];
        if(target.shield>ticks){target.shield=0;note(target,'护盾抵消冰冻')}
        else {target.ready=Math.max(target.ready,ticks+60);target.ice=ticks+60}
      }
      if(move.cleared>=7){p.shield=ticks+300;label+=' · 护盾'}
      note(p,move.reshuffled?label+' · 重排':label);
    },
    tick(){
      if(result)return true;
      if(++ticks>=seconds*60)result=podium(boards.map(p=>p.score));
      return !!result;
    },
    frame(){
      return {turn:-1,status:ticks<0?'准备 '+Math.ceil(-ticks/60):'剩余 '+Math.ceil(seconds-ticks/60)+' 秒 · 连击冰冻下一位',
        scores:boards.map(p=>p.score),details:boards.map(p=>p.ice>ticks&&ticks>=0?'冰冻中':p.shield>ticks&&ticks>=0?'护盾生效':'已消 '+p.cleared),
        view(i){
          const p=boards[i];
          return {board:{kind:'matchthree',cells:Array.from(p.cells),serial:p.serial,
            ready:ticks>=p.ready,ice:ticks>=0&&ticks<p.ice,shield:ticks>=0&&ticks<p.shield,
            label:ticks<p.until?p.label:'',time:Math.max(0,ticks)/(seconds*60)}};
        },...result};
    }
  };
}
module.exports={
  snake:{...base,max:8,create:snakes,
    help:'方向键或 WASD 转向，按住 J 消耗能量加速。吃果得分，撞蛇或迎头相撞会淘汰并掉落果实。生存赛最后一条蛇获胜，超时按存活者得分排名。积分赛约 2.4 秒复活，90 秒后比总分。',
    options:{mode:choice('赛制',['last','生存赛'],['points','积分复活赛']),wrap:choice('边界',[1,'穿墙'],[0,'撞墙'])}},
  matchthree:{...base,create:gems,scripts:['/online-gems.js'],canvas:[640,712],
    help:'同样的初始棋盘，点击或滑动交换相邻宝石。连击冰冻下一座位 1 秒，单步消除至少 7 颗获得 5 秒一次性护盾。时间到最高分获胜。',
    options:{seconds:choice('时长',[90,'90 秒'],[60,'60 秒'],[120,'120 秒'])}},
  dungeon:{...base,cooperative:true,create:raid,scripts:['data.js',...base.scripts],
    options:{goal:choice('探险深度',[5,'五层远征'],[10,'十层挑战'])},
    help:'准备期间按 J 切换职业。方向键或 WASD 移动，自动攻击附近敌人。J 施放职业技能，K 冲刺。靠近倒地队友停留 2 秒可救援。每五层挑战首领，避开红色弹幕，全队倒地则失败。'}
};
