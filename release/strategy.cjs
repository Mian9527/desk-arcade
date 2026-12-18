'use strict';
// Server-only. Plans depend on board geometry and past public replays, never on
// human input in progress or on a fellow bot's committed move.
module.exports=function makeStrategy({cells,locate,simulate,flightRange:range,MAX}){
  const zero={x:0,y:0},norm=p=>Math.hypot(p.x,p.y),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const styles=[
    {hit:1.05,loot:1.05,guard:1,angle:1},     // 流光
    {hit:1.33,loot:.78,guard:.7,angle:1.1},    // 绯翼
    {hit:1.10,loot:.96,guard:1.38,angle:.9},  // 雷角
    {hit:.88,loot:1.4,guard:.87,angle:1}       // 电弧
  ];
  const sides=Array.from({length:6},(_,i)=>({x:Math.cos(i*Math.PI/3),y:Math.sin(i*Math.PI/3)}));
  const neighbors=cells.map(c=>sides.map(v=>locate(c.x+110*v.x,c.y+110*v.y)?.id));
  const boards=new WeakMap();
  function board(map){
    let b=boards.get(map);if(b)return b;
    const floor=new Set(map.tiles),danger=new Set(map.danger);
    const safe=id=>floor.has(id)&&!danger.has(id);
    const edges=cells.map(c=>sides.filter((_,i)=>!safe(neighbors[c.id][i])));
    const safeCells=map.tiles.filter(safe).map(id=>cells[id]);
    function risk(p){
      const c=locate(p.x,p.y);
      if(!c||!safe(c.id))return 1;
      let edge=0;
      for(const v of edges[c.id])edge=Math.max(edge,((p.x-c.x)*v.x+(p.y-c.y)*v.y+33)/88);
      return edge*.82+c.ring*.06;
    }
    b={floor,danger,edges,safeCells,risk};
    boards.set(map,b);return b;
  }
  function launch(p,target,speed,angle=0){
    const x=target.x-p.x,y=target.y-p.y,d=Math.hypot(x,y);
    if(d<1||speed<.04)return zero;
    const a=Math.atan2(y,x)+angle,s=Math.min(1,speed);
    return {x:Math.cos(a)*s,y:Math.sin(a)*s};
  }
  function aligned(p,v,q,threshold){
    const x=q.x-p.x,y=q.y-p.y,d=Math.hypot(x,y);
    return d>10&&x*v.x+y*v.y>d*norm(v)*threshold;
  }
  // Keep a short, decaying, per-match memory. No player identity or cross-game record.
  function observe(players,aims,map,previous){
    return players.map((p,i)=>{
      if(!p.hp)return null;
      const a=aims[i],speed=norm(a),old=previous[i];
      const def=speed<.04;
      const item=!def&&map.items.some(o=>dist(p,o)<range*speed+48&&aligned(p,a,o,.955));
      const push=!def&&players.some(q=>q!==p&&q.hp&&dist(p,q)<range*speed+68&&aligned(p,a,q,.94));
      const center=!def&&norm(p)>75&&aligned(p,a,zero,.97);
      const avg=(key,value)=>old?.[key]===undefined?+value:old[key]*.61+(+value)*.39;
      return {seen:(old?.seen||0)+1,guard:avg('guard',def),loot:avg('loot',item),
        rush:avg('rush',push),center:avg('center',center),power:def?(old?.power??.77):avg('power',speed)};
    });
  }
  function nearest(p,arr,score){
    let best=null,value=-Infinity;
    for(const q of arr){
      const s=score(p,q,dist(p,q));
      if(s>value){best=q;value=s;}
    }
    return best;
  }
  function forecasts(g,p,b,rivals){
    const scenarios=[[],[],[],[]];
    const jitter=()=>(g.rng()-.5)*.21;
    for(const q of rivals){
      const memory=g.habits?.[q.i];
      const urgent=b.risk(q)>=.99;
      const prize=nearest(q,g.map.items,(me,item,d)=>-d-(me.shield&&item.kind==='shield'?100:0));
      const mark=nearest(q,g.players,(me,v,d)=>v.hp&&me!==v?-d+90*b.risk(v)-(v.heavy?45:0):-Infinity);
      const home=launch(q,zero,norm(q)/range);
      const loot=prize?launch(q,prize,(dist(q,prize)+25)/range,jitter()):home;
      const attack=mark?launch(q,mark,.8,jitter()):home;
      const strength=clamp(memory?.power??.8,.35,1);
      let habit=urgent?home:prize&&dist(q,prize)<236?loot:attack;
      if(!urgent&&memory?.seen>=2){
        if(memory.guard>.58)habit=zero;
        else if(memory.center>.65)habit=home;
        else if(memory.loot>.58&&prize)habit=loot;
        else if(memory.rush>.54&&mark)habit=launch(q,mark,strength,jitter());
      }
      // Probe a hold, recent habits, a fight for resources, and a counter-charge.
      scenarios[0][q.i]=urgent?home:zero;
      scenarios[1][q.i]=habit;
      scenarios[2][q.i]=urgent||!prize?home:loot;
      scenarios[3][q.i]=dist(q,p)<295?launch(q,p,.86,jitter()):attack;
    }
    return scenarios;
  }
  // Estimate where two moving discs first meet using their common drag law.
  function intercept(p,q,v,speed){
    const dx=q.x-p.x,dy=q.y-p.y,lead=43;
    const a=v.x*v.x+v.y*v.y-speed*speed,b=dx*v.x+dy*v.y-speed*lead;
    const c=dx*dx+dy*dy-lead*lead,d=b*b-a*c;
    if(d<=0)return null;
    const travel=c/(Math.sqrt(d)-b);
    if(!(travel>0&&travel<range))return null;
    return launch(p,{x:q.x+v.x*travel,y:q.y+v.y*travel},speed);
  }
  function options(g,p,b,rivals,worlds,style){
    const choices=[];
    const add=v=>{
      if(!v||choices.some(a=>(a.x-v.x)**2+(a.y-v.y)**2<.0017))return;
      choices.push(v);
    };
    const threatened=b.risk(p)>=.99;
    if(!threatened)add(zero);
    if(norm(p)>20)add(launch(p,zero,norm(p)/range));
    const sites=b.safeCells.filter(c=>dist(c,p)>28&&dist(c,p)<range+20)
      .map(c=>({c,w:c.ring*31+b.edges[c.id].length*14+Math.abs(dist(c,p)-137)*.16+
        (rivals.some(q=>dist(c,q)<78)?34:0)})).sort((a,b)=>a.w-b.w);
    for(const {c} of sites.slice(0,threatened?6:g.solo?3:2))add(launch(p,c,dist(p,c)/range));
    for(const item of g.map.items){
      const d=dist(p,item);
      if(d>range+42)continue;
      add(launch(p,item,(d+9)/range));
      if(g.solo&&d<range*.86)add(launch(p,item,Math.min(1,(d+127)/range)));
    }
    for(const q of rivals){
      const d=dist(p,q),speed=p.heavy?.89:.96;
      if(d>range+65&&!g.solo)continue;
      add(launch(p,q,speed));
      if(g.solo){
        add(launch(p,q,clamp((d+60)/range,.47,.83)));
        const cut=Math.asin(Math.min(.75,37/d))*style.angle;
        add(launch(p,q,.92,cut));add(launch(p,q,.92,-cut));
        add(intercept(p,q,worlds[2][q.i],.91));
      }
      add(intercept(p,q,worlds[1][q.i],speed));
    }
    if(g.solo||threatened){
      // Alternate exits for broken edges and blocked central routes.
      const start=g.rng()*Math.PI/3;
      for(let i=0;i<6;i++){
        const angle=start+i*Math.PI/3;
        add({x:Math.cos(angle)*.37,y:Math.sin(angle)*.37});
      }
    }
    return choices.length?choices:[zero];
  }
  function score(g,p,b,rivals,style,after){
    const me=after[p.i],last=g.round>=MAX;
    const drop=me.down,holding=me.guard;
    let score=drop?-(p.hp===1?198:131):0;
    if(!drop){
      score-=b.risk(me)*31+norm(me)*.022;
      score+=((me.loot-p.loot)*7+Number(me.shield)*16+Number(me.heavy)*12)*style.loot;
      if(holding&&me.touched>=0)score+=10*style.guard;
    }
    let ahead=0;
    for(const q of rivals){
      const other=after[q.i],front=q.hp>p.hp||q.hp===p.hp&&q.kos>p.kos;
      if(other.down){
        if(other.touched===p.i)score+=(78+(q.hp===1?16:0)+(front?9:0))*style.hit;
        else score+=6;
      }else{
        if(other.touched===p.i){
          score+=style.hit*((holding?17*style.guard:14)+(b.risk(other)-b.risk(q))*22+
            (q.shield&&!other.shield?13:0)+(front?4:0));
        }
        if(!drop&&dist(me,other)<115&&other.heavy&&!me.heavy)score-=4;
      }
      if(last||rivals.length===1){
        const better=me.hp-other.hp||me.kos-other.kos||me.loot-other.loot||
          (me.hp?Math.round(norm(other))-Math.round(norm(me)):0);
        if(better>=0)ahead++;
      }
    }
    if(last){
      // In the final volley, preserve a winning position over cosmetic hits.
      // Only risk a lead if the predicted final ranking actually improves.
      score=score*.32+ahead*32;
      if(ahead===rivals.length)score+=168+(holding?9:0);
    }
    else if(rivals.length===1)score+=ahead*11;
    return score;
  }
  function counterValue(g,p,b,rivals,style){
    // Brace for a nearby charge from a solid tile. Repeating it gives rivals a free turn.
    const exposure=b.risk(p),prior=g.habits?.[p.i];
    let threat=0;
    for(const q of rivals){
      const d=dist(p,q),habit=g.habits?.[q.i];
      if(d>300||b.risk(q)>.98)continue;
      const charge=habit?.seen>=2?habit.rush:.32;
      threat+=clamp((314-d)/190,.18,1)*(6+charge*12+(q.heavy?4:0))*(1-(habit?.guard||0)*.75);
    }
    const repeat=(prior?.guard||0)*19;
    return Math.min(26,threat)*style.guard*(1-exposure)-repeat-5;
  }
  function plan(g,p){
    const rivals=g.players.filter(b=>b.i!==p.i&&b.hp>0&&!b.quit);
    if(!rivals.length||!p.hp)return zero;
    const b=board(g.map),style=styles[p.face]||styles[0];
    const worlds=forecasts(g,p,b,rivals),choices=options(g,p,b,rivals,worlds,style);
    const weights=g.solo?[.22,.36,.19,.23]:[.36,.42,.22];
    let best=zero,high=-Infinity;
    for(const v of choices){
      let value=v===zero?counterValue(g,p,b,rivals,style):0,loss=0;
      for(let s=0;s<weights.length;s++){
        const aims=worlds[s];aims[p.i]=v;
        const {bodies}=simulate(g.players,aims,g.map,g.round,b);
        const me=bodies[p.i];
        if(me.down)loss+=weights[s]*(me.touched<0?1.3:1);
        value+=weights[s]*score(g,p,b,rivals,style,bodies);
      }
      value-=loss*(p.hp===1?42:22);
      // Break near ties without changing a chosen trajectory after evaluation.
      value+=(g.rng()-.5)*(g.solo?4.2:10);
      if(value>high){high=value;best=v;}
    }
    return best;
  }
  return {plan,observe};
};
