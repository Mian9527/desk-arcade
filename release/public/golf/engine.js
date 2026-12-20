'use strict';
((root)=>{
  // Metres in course coordinates. Positive y is to the right of the tee shot.
  const clubs=[
    ['一号木',248,.085,.075],['球道木',204,.065,.085],['中铁杆',158,.05,.105],
    ['短铁杆',116,.032,.12],['挖起杆',76,.02,.135],['推杆',32,0,0]
  ];
  const roster={solo:['球手 1'],cpu:['球手 1','电脑 · 阿鸥'],two:['球手 1','球手 2'],
    three:['球手 1','球手 2','球手 3'],four:['球手 1','球手 2','球手 3','球手 4']};
  const holes=[
    ['白帆湾',136,12],['双松角',328,-36],['海蚀门',389,49],['灯塔岬',478,-56],
    ['珍珠滩',103,-18],['风筝岛',348,58],['雁行礁',414,-41],['回音峡',504,64],['月牙港',168,-32],
    ['蓝鲸脊',378,40],['悬松崖',437,-54],['琉璃滩',129,27],['盐花洲',527,-63],
    ['落霞渡',363,54],['穿云桥',153,-22],['潮汐眼',409,-57],['翡翠礁',493,66],['归航湾',396,-43]
  ];
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const vector=(a,d)=>({x:Math.cos(a)*d,y:Math.sin(a)*d});
  const plus=(a,b,k=1)=>({x:a.x+b.x*k,y:a.y+b.y*k});
  const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
  function random(seed){
    return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  }
  function course(s){
    const rng=random(s.seed);
    const n=s.mode==='near' ? [0,4,8,11,14][(Math.floor(rng()*5)+s.hole*2)%5] : s.hole;
    const [name,length,bend]=holes[n], alt=s.route===1;
    const size=length+(alt?9:0), par=length<200?3:length>460?5:4;
    const curve=bend*(alt?-1:1), split=par>3 && (alt || n%3===1);
    const tee={x:0,y:0},pin={x:size,y:0},discs=[],sand=[],pools=[];
    const path=(t,branch=false)=>({x:size*t,y:Math.sin(t*Math.PI)*curve*(branch?-.78:1)+
      Math.sin(t*Math.PI*2)*(alt?18:8)});
    for(const branch of split?[false,true]:[false]){
      for(let i=0;i<=Math.ceil(size/4);i++){
        const t=i/Math.ceil(size/4);
        if((par===3&&n!==0&&t>.22&&t<.65) ||
           (par>3&&!branch&&n%2===0&&t>.20&&t<.43))continue;
        const r=(branch?14:par===3?21:24)+4*Math.cos(t*15+n);
        discs.push({...path(t,branch),r,land:r+(branch?7:13)+3*Math.sin(t*24+n)});
      }
    }
    discs.push({...tee,r:19,land:33},{...pin,r:26,land:39});
    const sign=Math.sign(curve);
    sand.push({x:size-19,y:-sign*18,rx:13,ry:9},{x:size+12,y:sign*21,rx:12,ry:7});
    if(par>3){
      const trap=path(alt?.52:.61);
      sand.push({...trap,y:trap.y-sign*11,rx:18,ry:12});
      if(split)sand.push({...path(.48,true),rx:13,ry:11});
      else pools.push({...path(.46),rx:17,ry:16});
    }
    const weather=random(s.seed+Math.imul(n+1,2654435761)+s.route*17);
    const wind=vector(weather()*Math.PI*2,1+weather()*6);
    const slope=vector(weather()*Math.PI*2,.55+weather()*.85);
    return {n,name,size,par,tee,pin,discs,sand,pools,wind,slope,split,path};
  }
  function terrain(c,p){
    if(dist(c.pin,p)<=21)return '果岭';
    const inside=e=>((p.x-e.x)/e.rx)**2+((p.y-e.y)/e.ry)**2<=1;
    if(c.pools.some(inside))return '水域';
    if(c.sand.some(inside))return '沙坑';
    let result='水域';
    for(const d of c.discs){
      const r=(p.x-d.x)**2+(p.y-d.y)**2;
      if(r<=d.r*d.r)return '球道';
      if(r<=d.land*d.land)result='长草';
    }
    return result;
  }
  function ranges(c,p){
    const lie=terrain(c,p);
    return clubs.map(([,d],i)=>{
      if(lie==='果岭')return i===5?d:0;
      if(i===5)return 0;
      if(lie==='沙坑')return i===4?51:0;
      if(lie==='长草')return i===0?0:d*.78;
      return d;
    });
  }
  function aimAt(c,p,target,chosen){
    const r=ranges(c,p),d=dist(p,target);
    let club=chosen;
    if(!r[club]){
      club=r.findIndex(Boolean);
      for(let i=0;i<r.length;i++)if(r[i]>=d)club=i;
    }
    return {club,dir:angle(p,target),power:clamp(d/r[club],.005,1)};
  }
  function suggest(c,p){
    const reach=Math.max(...ranges(c,p));
    const t=Math.min(.94,(p.x+Math.min(205,reach*.93))/c.size);
    const first=aimAt(c,p,dist(p,c.pin)<=reach?c.pin:c.path(t));
    if(!shoot(c,p,first).wet)return first;
    // A headwind or a restricted lie can turn the default line into a water ball.
    for(let i=0;i<10;i++){
      const target=c.path(t-i*reach*.065/c.size);
      if(target.x<=p.x)break;
      const choice=aimAt(c,p,target);
      if(!shoot(c,p,choice).wet)return choice;
    }
    return first;
  }
  // Timing error is signed. Flight and ground samples also drive the renderer.
  function shoot(c,p,aim,error=0){
    const {club,dir,power}=aim,range=ranges(c,p)[club];
    if(!range||!Number.isFinite(dir)||!(power>=.005&&power<=1)||!Number.isFinite(error))throw Error('无效挥杆');
    const putt=club===5, miss=clamp(error,-1,1);
    const d=power*range*(1-Math.abs(miss)*(putt?.056:.096));
    const straight=vector(dir+miss*(putt?.14:.132),d);
    const wind=plus({x:0,y:0},c.wind,d*clubs[club][3]/10);
    const downhill=plus({x:0,y:0},c.slope,.047*d**1.46);
    const points=[{...p,z:0}];
    let carry=p,lie=terrain(c,p),sunk=false;
    if(!putt){
      for(let i=1;i<=48;i++){
        const t=i/48;
        points.push({...plus(plus(p,straight,t),wind,t*t),z:Math.sin(Math.PI*t)*Math.min(32,d*.25)});
      }
      carry=points.at(-1);
      lie=terrain(c,carry);
    }
    const run=putt?1:clubs[club][2]*({'沙坑':0,'水域':0,'长草':.2,'果岭':.75,'球道':1}[lie]);
    for(let i=0;i<=100;i++){
      const t=i/100, next=plus(carry,straight,run*t*(2-t));
      const q=putt?plus(next,downhill,t*t):next;
      lie=terrain(c,q);
      points.push({...q,z:0});
      if(lie==='水域'||lie==='沙坑')break;
      if(dist(q,c.pin)<=.42 && d*run*(1-t)**2<=3.8){
        sunk=true;
        points.push({...c.pin,z:0});
        break;
      }
      if(lie==='长草'&&i>32)break;
    }
    const end=points.at(-1), wet=lie==='水域';
    return {points,carry,end,lie,wet,sunk,putt,distance:dist(end,c.pin)};
  }
  function computer(c,p){
    const d=dist(p,c.pin),targets=[c.pin];
    if(d>48){
      for(const branch of c.split?[true,false]:[false]){
        for(let i=1;i<=20;i++)targets.push(c.path(i/21,branch));
      }
    }
    let best=Infinity,plan=suggest(c,p);
    for(const target of targets){
      let aim=aimAt(c,p,target);
      for(let k=0;k<4;k++){
        const shot=shoot(c,p,aim);
        const cost=shot.distance+(shot.wet?1000:shot.lie==='沙坑'?42:shot.lie==='长草'?12:0);
        if(cost<best){best=cost;plan=aim}
        if(shot.sunk)return aim;
        const wanted=plus(p,vector(aim.dir,ranges(c,p)[aim.club]*aim.power));
        aim=aimAt(c,p,plus(wanted,plus(target,shot.end,-1)));
      }
    }
    return plan;
  }
  function cpuError(s){
    const a=s.players[s.turn];
    const rng=random(s.seed^Math.imul(course(s).n+1,765431)^Math.imul(a.strokes+1,195037));
    return (rng()-.5)*1.05;
  }
  function create(mode='near',group='solo',route=0,seed=Date.now()>>>0){
    if(!['near','tour'].includes(mode)||!Object.hasOwn(roster,group)||![0,1].includes(route))throw Error('无效赛制');
    return {v:1,mode,group,route,seed:seed>>>0,hole:0,turn:0,done:false,
      players:roster[group].map(name=>({name,pos:{x:0,y:0},strokes:0,card:[]}))};
  }
  function play(s,aim,error){
    if(s.done)throw Error('已完赛');
    const c=course(s),a=s.players[s.turn],shot=shoot(c,a.pos,aim,error);
    const short=s.mode==='near',limit=c.par+5;
    a.strokes=Math.min(limit,a.strokes+(shot.wet?2:1));
    if(!shot.wet)a.pos={x:shot.end.x,y:shot.end.y};
    shot.capped=!short&&!shot.sunk&&a.strokes===limit;
    if(short||shot.sunk||shot.capped){
      shot.score=short?(shot.wet?60:Math.min(60,Math.round(shot.distance*10)/10)):a.strokes;
      a.card.push(shot.score);
    }
    for(let i=1;i<=s.players.length;i++){
      s.turn=(s.turn+1)%s.players.length;
      if(s.players[s.turn].card.length===s.hole)return shot;
    }
    if(s.hole===(short?2:17))s.done=true;
    else{
      s.hole++;s.turn=s.hole%s.players.length;
      for(const player of s.players){player.strokes=0;player.pos={x:0,y:0}}
    }
    return shot;
  }
  const total=a=>Math.round(a.card.reduce((x,y)=>x+y,0)*10)/10;
  function parSum(s,count=18){
    let par=0;
    for(let hole=0;hole<count;hole++)par+=course({...s,hole}).par;
    return par;
  }
  function result(s){
    if(!s.done)return null;
    const low=Math.min(...s.players.map(total)),winners=s.players.filter(a=>total(a)===low);
    const goal=s.mode==='near'?15:parSum(s);
    return {low,goal,winners,win:s.players.length===1?low<=goal:winners.includes(s.players[0])&&winners.length===1};
  }
  function archive(access,warn){
    const prefix='golf-bay-v1-',cache=new Map();
    return {
      read(key){
        if(cache.has(key))return cache.get(key);
        try{return access().getItem(prefix+key)}
        catch{warn('无法读取本机存档，本页可继续游玩。');return null}
      },
      write(key,value){
        cache.set(key,value);
        try{
          if(value===null)access().removeItem(prefix+key);
          else access().setItem(prefix+key,value);
        }catch{warn('本机存储不可用，进度仅在本页更新。')}
      }
    };
  }
  // Only between-shot long games are resumable. Rebuild trusted labels and geometry.
  function restore(raw){
    try{
      const t=JSON.parse(raw);
      if(t.v!==1||t.mode!=='tour'||t.done!==false||!Number.isInteger(t.hole)||t.hole<0||t.hole>17||
         t.seed!==(t.seed>>>0)||!Number.isInteger(t.turn)||typeof t.group!=='string'||!Number.isInteger(t.route))return null;
      const s=create(t.mode,t.group,t.route,t.seed);
      if(!s.players[t.turn]||!Array.isArray(t.players)||t.players.length!==s.players.length)return null;
      s.hole=t.hole;s.turn=t.turn;
      const c=course(s);
      for(let i=0;i<s.players.length;i++){
        const {pos,strokes,card}=t.players[i];
        if(!Array.isArray(card)||card.length<s.hole||card.length>s.hole+1||
          card.some((v,h)=>!Number.isInteger(v)||v<1||v>course({...s,hole:h}).par+5))return null;
        const finished=card.length>s.hole;
        if(!Number.isInteger(strokes)||strokes<0||(finished?card.at(-1)!==strokes:strokes>=c.par+5)||
           (finished&&i===s.turn)||!Number.isFinite(pos.x)||!Number.isFinite(pos.y)||terrain(c,pos)==='水域'||
           (!strokes&&dist(pos,c.tee)>0)||(finished&&strokes<c.par+5&&dist(pos,c.pin)>0))return null;
        Object.assign(s.players[i],{pos:{x:pos.x,y:pos.y},strokes,card});
      }
      return s;
    }catch{return null}
  }
  const api={clubs,roster,clamp,dist,vector,plus,angle,random,course,terrain,ranges,aimAt,suggest,shoot,computer,
    create,play,total,parSum,result,restore,cpuError,archive};
  if(typeof module!=='undefined')module.exports=api;
  else root.Golf=api;
})(globalThis);
