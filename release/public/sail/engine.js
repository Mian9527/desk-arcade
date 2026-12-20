'use strict';
const Sail = (() => {
  const W=960,H=640, U=Math.PI/4;
  const vec=h=>[Math.cos(h*U),Math.sin(h*U)];
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)/U;
  const diff=(a,b)=>((a-b+20)%8)-4;
  const point=(x,y,r)=>({x,y,r});
  const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  function distanceToLine(a,b,p){
    const x=b.x-a.x,y=b.y-a.y;
    const u=clamp(((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1),0,1);
    return Math.hypot(p.x-a.x-u*x,p.y-a.y-u*y);
  }
  const hulls=[
    ['巡防舰',15,295,3,88,'攻守均衡'],
    ['快帆舰',12,268,3,111,'满帆也能反舵'],
    ['战列舰',19,308,4,68,'满帆后须先直行']
  ];
  const crew=[['领航员','穿越浅滩无损且不减速'],['炮术长','两舷射界各拓宽 20°'],['帆缆长','逆风航速至少为常速']];
  const gear=[['长管炮','射程 +45'],['覆铜板','耐久 +4'],['连装架','猛击冷却缩短一轮']];
  const upgrades=[['绞盘','全队免除满帆惯性'],['火油','两舰集火额外再伤 1'],['测距镜','全队射程 +35'],['救生艇','过关两舰各修 3，含沉没僚舰'],['风帆','全队航速 +18%'],['铁盾','架盾时减伤由 2 提至 4']];
  const enemies={
    raider:['赤鲨',8,238,2,86,'贴身抢攻'],
    sniper:['白隼',8,310,2,69,'游走远射'],
    guard:['铁背',11,263,3,68,'截守目标'],
    king:['烬冠号',23,315,4,63,'每轮向旗舰原位发射臼炮']
  };
  // Islands, shoals and the optional chart buoy are laid out in chart coordinates.
  const maps=[
    ['风铃湾','hunt',12,[[195,102,55],[755,532,61],[854,128,44],[350,577,34]],[[455,134,80],[546,513,62]],[525,311],'晴海'],
    ['双塔海峡','gate',10,[[390,173,84],[535,474,95],[724,79,40],[205,551,42]],[[445,345,69],[720,396,90]],[605,220],'东流'],
    ['鸥心礁','hold',11,[[356,80,60],[653,515,57],[732,172,52],[269,460,38]],[[458,485,78],[280,228,52]],[473,245],'薄雾'],
    ['刀锋浅滩','hunt',12,[[475,316,67],[226,548,54],[714,99,53]],[[356,160,83],[646,440,94],[305,385,60]],[469,470],'疾风'],
    ['鲸落环岛','hold',11,[[302,300,62],[504,114,62],[671,365,70],[405,540,40]],[[325,432,65],[591,246,70]],[520,393],'晴海'],
    ['逐日水道','gate',9,[[292,401,78],[536,195,79],[733,444,69],[156,78,43]],[[372,245,70],[495,454,75]],[611,348],'薄雾'],
    ['沉星暗道','hunt',12,[[270,150,52],[689,480,57],[492,310,44]],[[430,494,90],[620,140,84]],[515,195],'星夜'],
    ['熔金王座','king',15,[[330,135,59],[608,480,66],[784,120,42],[188,521,52]],[[449,457,76],[559,196,70]],[485,334],'疾风']
  ];
  const types={hunt:'全歼敌舰',gate:'旗舰抵达东侧金圈',hold:'累计占领灯塔 3 轮',king:'击沉烬冠号'};
  function ship(id,name,[hp,range,power,speed],x,y,h,ai=''){
    return {id,name,hp,max:hp,range,power,speed,x,y,h,ai,arc:40,cd:0,last:0};
  }
  function build(i,[h,c,g]){
    const [,hp,r,p,v]=hulls[h], s=ship(i,i?'飞燕':'长风',[hp+(g===1?4:0),r+(g===0?45:0),p,v],130,i?416:244,0);
    return Object.assign(s,{hull:h,crew:c,gear:g,arc:c===1?50:40});
  }
  const mod=(r,i)=>r.mods.includes(i);
  function wind(r,t){
    const w=(r.seed+3*r.stage)%8;
    return (w+[0,0,1,1,2,1,0,7,6,5,5,6,7,0,1,2][t-1])%8;
  }
  function routes(r){
    if(r.stage===5)return [7];
    const a=(r.seed*7+(r.stage-1)*2)%6;
    const fresh=[0,1,2,3,4,5].map(i=>(i+a)%6).filter(k=>!r.visited.includes(k));
    const list=[fresh[0],fresh[1+r.seed%(fresh.length-1)]];
    if(r.charts>=2&&!r.secret)list.push(6);
    return list;
  }
  function start(r,k){
    r.visited.push(k);
    const [name,type,limit,land,reef,buoy,weather]=maps[k];
    const b=r.b={name,k,type,limit,weather,turn:1,hold:0,land:land.map(p=>point(...p)),reef:reef.map(p=>point(...p)),buoy:!r.short&&k<6?point(...buoy,70):null,
      goal:type==='gate'?point(850,306,95):type==='hold'?point(480,320,119):null,ships:r.fleet.map((s,i)=>({...s,x:130,y:i?416:244,h:0,last:0,cd:0}))};
    r.phase='battle';
    const force=k===7?['king','sniper','raider']:k===6?['guard','guard','sniper']:k===0?['raider','sniper']:k===3?['sniper','raider']:['guard',k%2?'raider':'sniper'];
    if(r.stage>=3&&k<6)force.push('raider');
    force.forEach((ai,i)=>{
      const [n,...stats]=enemies[ai];
      const [x,y]=k===0?[[450,215],[577,384],[828,354]][i]:k===7?[[699,295],[505,104],[847,493]][i]:[[626,270],[820,397],[818,220]][i];
      const s=ship(i+2,n,stats,x,y,4,ai);
      if(b.ships.some(other=>other.ai===ai))s.name+='乙';
      if(r.short&&k===0){s.hp=s.max=6;s.range-=30;}
      if(r.stage===4)s.max=++s.hp;
      b.ships.push(s);
    });
    prepare(r);
  }
  function prepare(r){
    const b=r.b;
    b.wind=wind(r,b.turn); b.next=wind(r,b.turn+1);
    b.bomb=b.type==='king'?point(b.ships[0].x,b.ships[0].y,88):null;
    b.enemy=b.ships.slice(2).map(s=>s.hp?think(r,s):[0,0,0]);
  }
  function create(short=true,seed=0,load=[[0,1,0],[1,0,1]],map=0){
    const valid=(v,n)=>Number.isInteger(v)&&v>=0&&v<n;
    if(typeof short!=='boolean'||!valid(seed,100000)||!Array.isArray(load)||load.length!==2||
      !load.every(a=>Array.isArray(a)&&a.length===3&&a.every(x=>valid(x,3)))||!valid(map,8))throw Error('航海令无效');
    const r={short,seed,stage:1,phase:'route',stock:2,charts:0,secret:false,mods:[],kills:0,turns:0,wins:0,
      visited:[],fleet:load.map((a,i)=>build(i,a)),init:[short,seed,load.map(a=>a.slice()),map],log:[]};
    if(short)start(r,map);
    return r;
  }
  function legal(r,s,[turn,sail,act]){
    if(![-1,0,1].includes(turn)||![0,1,2].includes(sail)||![0,1,2].includes(act))return false;
    if(!s.hp)return true;
    if(act===1&&s.cd)return false;
    if(!s.ai&&s.hull!==1&&!mod(r,0)&&s.full&&turn&&(s.hull===2||turn===-s.last))return false;
    return true;
  }
  function move(r,s,o){
    const [turn,sail,act]=o, b=r.b;
    const h=(s.h+turn+8)%8, d=Math.abs(diff(h,b.wind));
    let factor=[1.34,1.19,1,.8,.56][d];
    if(s.crew===2)factor=Math.max(1,factor);
    const v=s.speed*sail*.69*factor*(b.weather==='疾风'?1.18:1)*(!s.ai&&mod(r,4)?1.18:1);
    let x=s.x,y=s.y,slow=false,block=false;
    const path=[{x,y}];
    for(let j=1;j<=12;j++){
      const [dx,dy]=vec(s.h+turn*Math.min(1,j/7));
      const step=v/12*(slow?.52:1);
      const xx=x+step*dx+(b.weather==='东流'&&sail?1.75:0),yy=y+step*dy;
      if(xx<36||yy<50||xx>W-36||yy>H-36||b.land.some(l=>dist({x:xx,y:yy},l)<l.r+16))block=true;
      if(!block){x=xx;y=yy;}
      if(step&&s.crew!==0&&b.reef.some(a=>dist({x,y},a)<a.r))slow=true;
      path.push({x,y});
    }
    return {...s,x,y,h,path,slow,block,act,last:turn,full:sail===2,
      reach:Math.min(s.range+(!s.ai&&mod(r,2)?35:0),b.weather==='薄雾'?245:Infinity),
      damage:(slow?1:0)+(block&&sail===2?2:0),reasons:[...(slow?['触礁']:[]),...(block?['受阻']:[])]};
  }
  function side(b,s,t){
    const a=diff(angle(s,t),s.h);
    if(dist(s,t)>s.reach||Math.abs(Math.abs(a)-2)*45>s.arc||b.land.some(l=>distanceToLine(s,t,l)<l.r))return 0;
    return Math.sign(a);
  }
  function think(r,s){
    const b=r.b, targets=b.ships.slice(0,2).filter(a=>a.hp);
    const t=targets.sort((a,c)=>dist(a,s)-dist(c,s)+(a.hp-c.hp)*8)[0];
    let best=-Infinity,pick;
    for(const turn of [0,-1,1])for(const sail of [1,2,0]){
      const o=[turn,sail,0], p=move(r,s,o);
      const d=dist(p,t),strike=targets.some(a=>side(b,p,a));
      let score=(strike?205:0)-Math.abs(d-(s.ai==='sniper'?260:s.ai==='king'?210:139))*.7;
      if(s.ai==='guard'&&b.goal) score-=dist(p,b.goal)*.48;
      if(!strike)score-=Math.abs(Math.abs(diff(angle(p,t),p.h))-2)*(d>370?2:25);
      if(p.block)score-=92;
      if(p.slow)score-=64;
      if(b.ships.some(a=>a.ai&&a.id!==s.id&&a.hp&&dist(a,p)<70))score-=110;
      if(score>best){best=score;pick=o;}
    }
    return pick;
  }
  // Resolve from the same start snapshot. All guns fire before casualties are removed.
  function preview(r,orders){
    if(r.phase!=='battle'||!Array.isArray(orders)||orders.length!==2)throw Error('舰令不完整');
    const b=r.b;
    const ships=b.ships.map((s,i)=>{
      const o=i<2?orders[i]:b.enemy[i-2];
      if(!Array.isArray(o)||o.length!==3||!legal(r,s,o))throw Error('舰令无效');
      return s.hp?move(r,s,o):{...s,damage:0,reasons:[]};
    });
    const live=ships.filter(s=>s.hp),shots=[];
    for(const s of live){
      if(!s.ai&&b.bomb&&dist(b.bomb,s)<=b.bomb.r){s.damage+=4;s.reasons.push('臼炮');}
      if(live.some(a=>a!==s&&dist(s,a)<46)){s.damage+=2;s.reasons.push('碰撞');}
      if(s.act===2)continue;
      for(const sign of [-1,1]){
        const t=live.filter(a=>!!a.ai!==!!s.ai&&side(b,s,a)===sign).sort((a,c)=>dist(s,a)-dist(s,c))[0];
        if(t)shots.push({from:s.id,to:t.id,power:s.power+(s.act===1?2:0)});
      }
    }
    for(const s of live){
      const incoming=shots.filter(q=>q.to===s.id);
      if(incoming.length>1&&s.ai){
        s.damage+=mod(r,1)?2:1;s.reasons.push('集火');
      }
      s.damage+=incoming.reduce((n,q)=>n+q.power,0);
      if(s.act===2)s.damage=Math.max(0,s.damage-(mod(r,5)?4:2));
    }
    return {ships,shots};
  }
  function finish(r,won,reason){
    r.reason=reason;
    if(!won){r.phase='lost';return;}
    r.wins++;
    if(r.short||r.stage===5){r.phase='won';return;}
    if(r.b.goal&&reason!=='敌舰全灭'){r.charts++;r.stock++;r.reason+=' · 额外获得残图与补给';}
    if(r.b.k===6){r.secret=true;r.stock+=2;for(const s of r.fleet){s.max+=3;s.hp+=3;}}
    const gain=mod(r,3)?3:0;
    for(const s of r.fleet)s.hp=Math.min(s.max,Math.max(1,s.hp+gain));
    r.stock++;r.phase='port';
  }
  function step(r,orders){
    const b=r.b, p=preview(r,orders);
    const before=b.ships.filter(s=>s.ai&&s.hp).length;
    p.ships.forEach((s,i)=>{
      if(!s.hp)return;
      const dst=b.ships[i];
      Object.assign(dst,{x:s.x,y:s.y,h:s.h,full:s.full,last:s.last,hp:Math.max(0,s.hp-s.damage),
        cd:s.act===1?(s.gear===2?1:2):Math.max(0,s.cd-1)});
      if(!s.ai)r.fleet[i].hp=dst.hp;
    });
    const live=b.ships.filter(s=>s.hp), flags=live.filter(s=>!s.ai);
    const enemiesLeft=live.length-flags.length;
    r.turns++; r.kills+=before-enemiesLeft;
    if(b.buoy&&flags.some(s=>dist(s,b.buoy)<=b.buoy.r)){b.buoy=null;r.charts++;r.stock++;}
    const inGoal=s=>dist(s,b.goal)<=b.goal.r;
    if(b.type==='hold'&&flags.some(inGoal)&&!live.some(s=>s.ai&&inGoal(s)))b.hold++;
    if(!b.ships[0].hp)finish(r,false,'旗舰长风沉没');
    else if(b.type==='king'&&!b.ships[2].hp)finish(r,true,'烬冠沉入深海');
    else if(b.type==='gate'&&inGoal(b.ships[0]))finish(r,true,'旗舰冲出封锁');
    else if(b.hold>=3)finish(r,true,'灯塔重新点亮');
    else if(!enemiesLeft)finish(r,true,'敌舰全灭');
    else if(b.turn===b.limit)finish(r,false,'潮汐已过，未完成目标');
    else{b.turn++;prepare(r);}
    return p;
  }
  function offers(r){
    const options=upgrades.map((_,i)=>i).filter(i=>!mod(r,i));
    const index=(r.seed+r.stage*7)%options.length;
    return [options[index],options[(index+1)%options.length]];
  }
  function command(r,a){
    let result;
    if(r.phase==='route'&&routes(r).includes(a))start(r,a);
    else if(r.phase==='battle')result=step(r,a);
    else if(r.phase==='port'){
      if(a==='repair'&&r.stock>=2&&r.fleet.some(s=>s.hp<s.max)){
        r.stock-=2;for(const s of r.fleet)s.hp=Math.min(s.max,s.hp+6);
      }else{
        if(a==='rest')for(const s of r.fleet)s.hp=Math.min(s.max,s.hp+4);
        else if(a==='chart'){r.charts++;r.stock+=1;r.fleet[1].hp=Math.max(1,r.fleet[1].hp-2);}
        else if(offers(r).includes(a))r.mods.push(a);
        else throw Error('港令无效');
        r.stage++;r.phase='route';
      }
    }else throw Error('航程无效');
    r.log.push(Array.isArray(a)?a.map(o=>o.slice()):a);
    return result;
  }
  function save(r){return JSON.stringify([1,r.init,r.log]);}
  function restore(raw){
    try{
      if(typeof raw!=='string'||raw.length>6000)return null;
      const [v,init,log]=JSON.parse(raw);
      if(v!==1||!Array.isArray(init)||init.length!==4||!Array.isArray(log)||log.length>100)return null;
      const r=create(...init);
      for(const a of log)command(r,a);
      return r;
    }catch{return null;}
  }
  return {W,H,U,dist,vec,diff,angle,create,maps,types,hulls,crew,gear,upgrades,enemies,routes,offers,preview,legal,command,save,restore};
})();
if(typeof module!=='undefined')module.exports=Sail;
