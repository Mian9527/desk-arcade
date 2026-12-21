'use strict';
const D=require('./public/dungeon/data.js');
const clamp=(x,l,r)=>Math.max(l,Math.min(r,x));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const roles=[
  {name:'战士',skill:'震地护甲',hp:160,range:145,delay:28,power:26},
  {name:'射手',skill:'急速连射',hp:100,range:455,delay:21,power:14},
  {name:'法师',skill:'全屏雷击',hp:90,range:340,delay:45,power:25},
  {name:'牧师',skill:'全队治疗',hp:110,range:310,delay:32,power:14}
];
module.exports=function raid({goal=5}={},n=2){
  const team=Array.from({length:n},(_,i)=>({x:500+72*(i-(n-1)/2),y:300,role:i,
    hp:roles[i].hp,cd:0,dash:0,safe:0,attack:0,rescue:0,boost:0,kills:0}));
  let floor=1,ticks=-420,rest=0,foes=[],shots=[],effects=[],finish='',prev=[];
  function wave(){
    const boss=floor%5===0,count=boss?1:4+n+floor;
    for(let i=0;i<count;i++){
      const angle=2*Math.PI*i/count+floor;
      // Keep the entrance clear when a team finishes near the next spawn.
      const x=500+440*Math.cos(angle),y=300+245*Math.sin(angle);
      const kind=boss?D.bosses[floor===5?0:6]:['slime','bat','imp','eye','guard'][(i+floor)%5];
      const hp=boss?(310+floor*55)*n:Math.round((37+floor*6)*(.7+.15*n));
      foes.push({kind,boss,x,y,
        hp,max:hp,fire:65+i*9,r:boss?46:20});
    }
  }
  function damage(p,hp){
    if(p.safe||!p.hp)return;
    p.hp=Math.max(0,p.hp-hp);p.safe=48;
    if(!p.hp)p.rescue=0;
  }
  function hit(p,m,amount){
    if(m.hp<=0)return;
    m.hp-=amount+2*(floor-1);
    if(m.hp<=0)p.kills++;
  }
  function skill(p){
    p.cd=480;
    if(p.role===0){
      p.safe=180;
      for(const m of foes)if(dist(p,m)<215)hit(p,m,85);
    }else if(p.role===1)p.boost=210;
    else if(p.role===2)for(const m of foes)hit(p,m,52);
    else for(const a of team)if(a.hp)a.hp=Math.min(roles[a.role].hp,a.hp+38);
    effects.push({x:p.x,y:p.y,role:p.role,life:24,r:p.role===0?215:130});
  }
  function hero(p,k,press){
    if(!p.hp)return;
    for(const key of ['safe','cd','attack','dash','boost'])if(p[key])p[key]--;
    const x=Number(!!(k&2))-Number(!!(k&1)),y=Number(!!(k&8))-Number(!!(k&4));
    const dash=(press&32)&&!p.dash&&(x||y);
    if(dash){p.dash=145;p.safe=Math.max(24,p.safe)}
    const speed=(dash?105:3.3)/(Math.hypot(x,y)||1);
    p.x=clamp(p.x+x*speed,25,975);p.y=clamp(p.y+y*speed,38,571);
    if(!p.cd&&(press&16)&&!rest)skill(p);
    const role=roles[p.role];
    if(p.attack)return;
    let target,range=role.range;
    for(const m of foes)if(m.hp>0&&dist(p,m)<range){target=m;range=dist(p,m)}
    if(!target)return;
    p.attack=p.boost?7:role.delay;
    effects.push({x:p.x,y:p.y,tx:target.x,ty:target.y,life:8,role:p.role});
    for(const m of foes)if(m===target||p.role===0&&dist(m,p)<role.range||p.role===2&&dist(m,target)<100)
      hit(p,m,role.power);
  }
  function monster(m){
    const living=team.filter(p=>p.hp);
    if(!living.length)return;
    const p=living.reduce((a,b)=>dist(a,m)<dist(b,m)?a:b);
    const a=Math.atan2(p.y-m.y,p.x-m.x),r=dist(m,p);
    const ranged=['imp','eye','guard'].includes(m.kind);
    if(r>(ranged?185:m.r+10)){
      const speed=(m.boss?1.05:1.23)+floor*.07;
      m.x+=Math.cos(a)*speed;m.y+=Math.sin(a)*speed;
    }
    if(r<m.r+18)damage(p,m.boss?24:13);
    if((m.boss||ranged)&&--m.fire<=0){
      m.fire=m.boss?67:130;
      const count=m.boss?10+floor:1;
      for(let i=0;i<count;i++){
        const angle=a+i*2*Math.PI/count;
        if(m.boss&&floor===10&&m.hp<m.max/2){
          shots.push({x:m.x,y:m.y,dx:2*Math.cos(angle+.16),dy:2*Math.sin(angle+.16)});
        }
        shots.push({x:m.x,y:m.y,dx:3.1*Math.cos(angle),dy:3.1*Math.sin(angle)});
      }
    }
  }
  return {
    release(){prev=[]},
    tick(keys){
      if(finish)return true;
      const pressed=keys.map((k,i)=>k&~prev[i]);prev=keys;
      if(++ticks<0){
        team.forEach((p,i)=>{
          if(pressed[i]&16){p.role=(p.role+1)%roles.length;p.hp=roles[p.role].hp}
        });
        return false;
      }
      if(!ticks)wave();
      effects=effects.filter(e=>--e.life>0);
      team.forEach((p,i)=>hero(p,keys[i],pressed[i]));
      foes=foes.filter(m=>m.hp>0);
      for(const m of foes)monster(m);
      shots=shots.filter(b=>{
        b.x+=b.dx;b.y+=b.dy;
        if(b.x<0||b.x>1000||b.y<0||b.y>600)return false;
        const p=team.find(p=>p.hp&&dist(p,b)<20);
        if(p)damage(p,12);
        return !p;
      });
      for(const p of team)if(!p.hp){
        p.rescue=team.some(a=>a.hp&&dist(a,p)<73)?p.rescue+1:0;
        if(p.rescue>=120){p.hp=Math.ceil(roles[p.role].hp/2);p.safe=150;p.rescue=0}
      }
      if(!team.some(p=>p.hp))finish='全队倒地 · 止步第 '+floor+' 层';
      else if(rest){
        if(!--rest){floor++;for(const p of team)p.safe=90;wave()}
      }else if(!foes.length){
        shots=[];
        if(floor===goal)finish='全队通关 · 征服 '+goal+' 层地下城';
        else{
          rest=150;
          for(const p of team){
            p.hp=Math.min(roles[p.role].hp,p.hp+24);p.rescue=0;p.cd=0;
          }
        }
      }
      return !!finish;
    },
    frame(){
      const status=ticks<0?'选职业 · J 切换 · '+Math.ceil(-ticks/60)+' 秒':
        '第 '+floor+' / '+goal+' 层 · '+(rest?'整备回血 · '+Math.ceil(rest/60)+' 秒后出发':floor%5===0?'首领战':'剩余 '+foes.length+' 只');
      return {turn:-1,status,finish,scores:team.map(p=>p.kills),
        details:team.map(p=>roles[p.role].name+' · '+(p.hp?'生命 '+p.hp:'等待救援')),
        board:{kind:'dungeon',s:{ticks,rest,floor,team,foes,shots,effects}}};
    }
  };
};
