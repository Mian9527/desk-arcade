'use strict';
// Career data has no DOM or audio dependencies. All financial amounts are 万.
function ClubCareer({names,dice,clamp,standings,player,fixture}){
  const sponsors=[
    {name:'海风合作社',goal:'完成联赛',amount:5,pay:8},
    {name:'星芽学堂',goal:'21 岁及以下出场分钟',amount:720,pay:21},
    {name:'南湾航运',goal:'联赛进球',amount:11,pay:23},
    {name:'镇口修车厂',goal:'零封场次',amount:2,pay:26}
  ];
  const facilities=[
    {name:'南侧看台',effect:'每场增加 2 万门票收入',cost:29},
    {name:'理疗室',effect:'轮间体力额外恢复 4 点',cost:22},
    {name:'青训草场',effect:'青训新秀能力和潜力各增 2 点',cost:19}
  ];
  const storyPrices=[-10,9,-8,8,7,-12,6,10];
  const minutes=p=>p.minutes||0;
  const recovery=g=>36+4*(g.sites?.[1]||0);
  const finalRound=g=>g.mode==='league'&&g.phase==='result'&&g.round===4;
  const levelAfter=(level,r)=>clamp(level+(r<=2?1:r>=5?-1:0),0,3);
  const division=(g,l)=>g.level===l?g.table:g.others[l];
  function identity(id){
    const s={seed:Math.imul(id+13,872531)>>>0};
    return {form:dice(s,4),plan:dice(s,3),route:dice(s,3)}
  }
  function shuffle(list,rng,first=0){
    for(let i=list.length-1;i>first;i--){
      const j=first+dice(rng,i-first+1);
      [list[i],list[j]]=[list[j],list[i]]
    }
    return list
  }
  function line(id,base,rng){return {id,base,pts:0,gf:0,ga:0,tie:dice(rng,99999)}}
  function decorate(p,age,number,term,local,extra){
    return Object.assign(p,{age,number,term,local,cap:clamp(p.skill+extra,p.skill,97),
      assists:0,minutes:0,starts:0,seasonGoals:0,seasonAssists:0})
  }
  function initialise(g){
    const rng={seed:g.seed};
    const left=shuffle(names.map((_,i)=>i).filter(i=>!g.table.some(t=>t.id===i)),rng);
    g.others=[0,1,2,3].map(l=>l===g.level?null:left.splice(0,6).map((id,n)=>line(id,49+7*l+n*2+dice(rng,3),rng)));
    g.sites=[0,0,0];g.built=false;g.deal=-1;
    g.stats={youth:0,clean:0,win:0,played:0};
    g.history=[];g.records=names.map(()=>[0,0,0]);
    g.scorer=null;g.seasonLeader=null;g.scores=[];
    g.mastery=[0,0,0];
    const ages=[30,28,22,21,26,24,23,29,19,25,18];
    const terms=[2,1,3,2,1,3,2,1,3,2,3];
    const used=new Set();
    g.home.forEach((p,i)=>{
      const n=p.id<=11?p.id-1:i,age=ages[n];
      let shirt=p.id<=11?p.id:i+1;
      if(used.has(shirt)){shirt=1;while(used.has(shirt))shirt++}
      used.add(shirt);
      decorate(p,age,shirt,terms[n],age<=21,Math.max(4,33-age)+(i%4)*2)
    })
  }
  function recruit(g,p,academy=false){
    const base=g.level*6;
    if(academy){
      p.skill=clamp(55+base+g.academy+g.sites[2]*2+dice(g,4),35,92);
      p.cost=0;
      decorate(p,17+dice(g,3),0,4,true,16+dice(g,5))
    }else{
      const age=20+dice(g,13);
      // Veterans are cheaper with immediate impact; prospects need minutes.
      const premium=age<=22?6:age>=29?-7:0;
      p.skill=clamp(p.skill+(age>=29?3:age<=22?-2:0),35,96);
      p.cost=clamp(11+2*(p.skill-53-base)+premium,7,48);
      decorate(p,age,0,age>=30?2:3,false,Math.max(2,32-age)+dice(g,6))
    }
    return p
  }
  function results(table,rng,round,skipHome){
    const pairs=[[0,round+1],[(round+1)%5+1,(round+4)%5+1],[(round+2)%5+1,(round+3)%5+1]];
    const record=[];
    for(const [x,y] of pairs.slice(skipHome?1:0)){
      const diff=table[x].base-table[y].base;
      const goals=d=>Array.from({length:6},()=>dice(rng,100)<clamp(29+d,10,53)).filter(Boolean).length;
      const u=goals(diff),v=goals(-diff);
      fixture(table,x,y,u,v);record.push([x,y,u,v])
    }
    return record
  }
  function quote(g,i){
    return facilities[i].cost+10*g.sites[i]
  }
  function invest(g,i){
    if(g.mode!=='league'||g.phase!=='prep'||g.built||!Number.isInteger(i)||!facilities[i]||
       g.sites[i]>=3||g.cash<quote(g,i))return false;
    g.cash-=quote(g,i);g.sites[i]++;g.built=true;
    return true
  }
  function deal(g,i){
    if(g.mode!=='league'||g.phase!=='prep'||g.round!==0||g.deal!==-1||!Number.isInteger(i)||!sponsors[i])return false;
    g.deal=i;return true
  }
  function progress(g,i=Math.max(g.deal,0)){
    const done=[g.stats.played,g.stats.youth,g.table[0].gf,g.stats.clean][i];
    const data=sponsors[i];
    return {...data,done,met:done>=data.amount}
  }
  function experience(p){
    if(p.age<=22)return minutes(p)>=270?3:minutes(p)>=135?1:0;
    if(p.age<=26)return minutes(p)>=330?1:0;
    if(p.age<=30)return 0;
    return p.age<=33?-1:-3
  }
  function training(p){
    return Math.max(0,Math.min(p.cap-p.skill,p.age>=31?1:3))
  }
  function fee(p){
    return p.age>=35?0:clamp(4+Math.floor((p.skill-53)/5)+Math.floor(p.seasonGoals/4)-(p.local?2:0),3,16)
  }
  function forecast(g,p){
    const change=clamp(p.skill+experience(p),35,p.cap)-p.skill;
    return {skill:p.skill+change,change,due:p.term===1||p.age>=35,retire:p.age>=35,fee:fee(p)}
  }
  function apprentice(g,i){
    const p=g.home[i];
    const rng={seed:(g.seed+Math.imul(i+31,6173))>>>0};
    const skill=46+g.level*6+g.sites[2]*2+dice(rng,6);
    const rookie=player(rng,0,p.pos,skill);
    return decorate(rookie,18,p.number,3,true,16+dice(rng,8))
  }
  function keepCost(g,list=g.match.keep){
    return g.home.reduce((n,p)=>n+(list.includes(p.id)?fee(p):0),0)
  }
  function renew(g,i){
    if(!finalRound(g)||!Number.isInteger(i)||!g.home[i])return false;
    const p=g.home[i],keep=g.match.keep,index=keep.indexOf(p.id);
    const details=forecast(g,p);
    if(!details.due||details.retire)return false;
    if(index>=0)keep.splice(index,1);
    else{
      if(keepCost(g)+details.fee>g.cash)return false;
      keep.push(p.id)
    }
    return true
  }
  function suggest(g){
    g.match.keep=[];
    const order=g.home.map((p,i)=>({i,priority:p.skill+(i<7?4:0)+Math.min(7,p.cap-p.skill)}));
    for(const {i} of order.sort((x,y)=>y.priority-x.priority))renew(g,i)
  }
  function top(g){
    for(const p of g.home){
      if(p.goals>(g.scorer?.goals||0))g.scorer={name:p.name,goals:p.goals};
      if(p.seasonGoals>(g.seasonLeader?.goals||0))g.seasonLeader={name:p.name,goals:p.seasonGoals}
    }
  }
  function credit(g,ev,passer,scorer){
    if(g.mode!=='league')return;
    for(let i=0;i<7;i++){
      const p=g.home[i];
      p.minutes+=3;
      if(!ev.i)p.starts++;
      if(p.age<=21)g.stats.youth+=3
    }
    if(ev.side===0&&ev.result==='goal'){
      scorer.seasonGoals++;passer.seasonAssists++;top(g)
    }
  }
  function settle(g){
    const m=g.match,[a,b]=m.score,round=g.round;
    m.others=results(g.table,g,round,true);
    for(const table of g.others)if(table)results(table,g,round,false);
    g.stats.played++;
    g.stats.win+=Number(a>b);g.stats.clean+=Number(b===0);
    g.records[g.rival.id][a>b?0:a===b?1:2]++;
    g.scores.push([a,b]);
    // Count the actual tactics used in the match rather than the last button.
    const usage=[0,0,0];
    for(const e of m.events)if(e.plans)usage[e.plans[e.side]]++;
    const learned=usage.indexOf(Math.max(...usage));
    m.learned=learned;
    g.mastery[learned]=Math.min(6,g.mastery[learned]+1);
    m.gate=g.sites[0]*2;
    m.income=(a>b?14:a===b?10:7)+m.gate;
    g.cash+=m.income;
    if(round===4){
      m.rank=standings(g).findIndex(x=>!x.id)+1;
      m.bonus=24-3*m.rank;
      const objective=progress(g);
      m.prize=objective.met?objective.pay:0;
      g.cash+=m.bonus+m.prize;
      if(g.level===3&&m.rank===1)g.cups++;
      const champion=standings(g,3)[0].id;
      g.history.unshift({year:g.year,level:g.level,rank:m.rank,points:g.table[0].pts,
        gf:g.table[0].gf,ga:g.table[0].ga,champion,leader:g.seasonLeader,prize:m.prize});
      g.history=g.history.slice(0,12);
      suggest(g)
    }
  }
  function turnYear(g){
    const keep=g.match.keep;
    g.cash-=keepCost(g);
    for(let i=0;i<g.home.length;i++){
      const p=g.home[i],details=forecast(g,p);
      if(details.due&&!keep.includes(p.id)){
        const youth=apprentice(g,i);
        youth.id=++g.serial;g.home[i]=youth;
        continue
      }
      p.skill=details.skill;p.age++;p.term=details.due?Math.min(3,36-p.age):p.term-1;
      p.minutes=0;p.starts=0;p.seasonGoals=0;p.seasonAssists=0;p.fit=100
    }
    // Move two clubs through each boundary in each direction. A team that
    // changes divisions keeps its identity and part of last year's strength.
    const pools=[[],[],[],[]];
    for(let l=0;l<4;l++)standings(g,l).forEach((row,k)=>{
      pools[levelAfter(l,k+1)].push(row)
    });
    g.year++;g.round=0;
    const tables=pools.map((pool,l)=>{
      const center=54+l*7+Math.min(5,Math.floor((g.year-1)*.72));
      const table=pool.map(row=>{
        const base=clamp(Math.round(row.base*.66+center*.34)+dice(g,7)-3,center-7,center+7);
        return line(row.id,base,g)
      });
      const home=table.findIndex(row=>!row.id);
      if(home>=0){
        table.unshift(table.splice(home,1)[0]);g.level=l;
        shuffle(table,g,1)
      }else shuffle(table,g);
      return table
    });
    g.table=tables[g.level];tables[g.level]=null;g.others=tables;
    g.scores=[];g.seasonLeader=null;g.built=false;g.deal=-1;
    g.mastery=g.mastery.map(n=>Math.floor(n/2));
    g.stats={youth:0,clean:0,win:0,played:0}
  }
  function migrate(g){
    initialise(g);
    const aux={seed:g.seed,level:g.level};
    for(const p of g.market){
      const cost=p.cost,skill=p.skill;
      decorate(p,cost?24:18,0,cost?3:4,!cost,cost?10:18);
      p.cost=cost;p.skill=skill
    }
    const played=g.round+Number(g.phase==='result');
    for(let r=0;r<played;r++){
      for(const t of g.others)if(t)results(t,aux,r,false);
      g.scores.push(null)
    }
    g.stats.played=played;
    if(played||g.phase!=='prep')g.deal=0;
    if(g.match){
      g.match.legacy=g.match.step;
      g.match.events=g.match.events.map(({i,side,key,route,shooter,name,result,wing,minute})=>
        ({i,side,key:!!key,route,shooter,name,result,wing,minute}));
      if(g.phase==='result'){
        g.scores[played-1]=g.match.score.slice();
        g.match.gate=0;g.match.learned=g.plan;
        if(g.round===4){g.match.prize=0;suggest(g)}
      }
    }
    top(g);g.v=2
  }
  return {initialise,recruit,identity,division,invest,deal,progress,training,experience,
    quote,credit,recovery,settle,turnYear,levelAfter,forecast,apprentice,keepCost,renew,
    finalRound,migrate,sponsors,facilities,storyPrices}
}
if(typeof module!=='undefined')module.exports=ClubCareer;
