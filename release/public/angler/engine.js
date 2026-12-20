'use strict';
(function (root) {
  const sites=['芦花湾','松石涧','月镜湖'];
  const times=['清晨','午后','薄暮'], skies=['晴','雨','雾'];
  const baits=['麦粒','红虫','亮片'], depths=['浅浮','半水','沉底'];
  const moves=['缓游','冲刺','回头','潜底','疲游'];
  // Name, explanation, bite time adjustment, safe-band extension, length bonus, score.
  const rigs=[
    ['均衡','标准咬口、张力和得分',0,0,0,0],
    ['缓冲','咬口延长 0.35 秒，安全区两侧各加 7，渔获减 15 分',.35,7,0,-15],
    ['搏大','更易刷新体长，加 20 分。咬口缩短 0.3 秒，安全区两侧各减 7',-.3,-7,.16,20]
  ];
  const regular=15;
  // name, bait, depth, minimum and maximum length (cm), favorite time and sky, movement cycle, colors
  const fish=[
    ['银鳞鲫',0,0,13,34,0,0,'0120','#759d9b','#fff4cb'],
    ['赤鳍鳊',1,1,22,49,1,1,'1203','#b75d41','#fdd68e'],
    ['乌背鲤',0,2,36,78,2,2,'3103','#58666c','#efaf62'],
    ['莲花锦鲤',0,1,45,98,0,2,'1321','#d94626','#fff7df'],
    ['水鬼黑鱼',2,2,57,114,2,1,'1132','#2b4944','#c2b574'],
    ['溪吻鱲',1,0,10,26,1,0,'0210','#55879f','#f8a28a'],
    ['虹纹鳟',2,1,26,58,0,2,'1120','#417c77','#ffb3a7'],
    ['岩穴鲶',1,2,40,86,2,1,'3301','#594b50','#c6b18d'],
    ['金线香鱼',2,0,21,42,1,1,'2121','#467a68','#ffce54'],
    ['朱点山女鳟',1,1,39,71,0,0,'2131','#b55535','#ffddbd'],
    ['桃花鳑鲏',0,0,7,19,2,0,'0201','#916579','#ffe2bc'],
    ['青翎鲈',2,1,25,56,1,1,'0312','#348a88','#e0e386'],
    ['铜甲青鱼',0,2,49,110,0,2,'3013','#416575','#e89e57'],
    ['琉璃白鲑',1,1,42,85,2,2,'1213','#67a9bf','#f2fffa'],
    ['苍龙鲟',2,2,83,172,1,0,'3312','#385266','#96d5ca'],
    ['丹霞龙鲤',0,1,87,147,2,0,'31213122','#c73c25','#ffdb78'],
    ['雪瀑金鳟',1,0,66,102,0,1,'12123212','#b77c28','#fff9cc'],
    ['月影长鲟',2,2,152,236,2,2,'33121331','#394474','#ade9de']
  ].map(([name,bait,depth,min,max,time,sky,cycle,ink,belly],i)=>({
    name,bait,depth,min,max,time,sky,cycle,ink,belly,site:i>=regular?i-regular:Math.floor(i/5),
    king:i>=regular,rare:i>=regular||i%5>=3,tier:i>=regular?5:i%5
  }));
  const lessons=[
    ['护线结','每尾鱼首次断线或脱钩时自动救回，代价是多放出 12% 余线。'],
    ['快收轮','每次顺势额外收回 3% 余线，前三次各多得 2 分。'],
    ['观云','每站一次，在「换场 · 预报」把当前水情和任一后续竿互换。'],
    ['采风','从第七竿开始，每种鱼首次钓获额外得 12 分和 1 贝。'],
    ['回竿','决胜站有一次重钓机会，跑鱼后可重选钓场，溪王邀约也会退还。'],
    ['追光钩','沉漂后 0.6 秒内提竿，初始鱼力减少 18%，钓获额外得 22 分。']
  ];
  const gears=[
    ['竹节竿','收线和消耗鱼力更快'],
    ['柔韧线','降低冲击，放宽安全张力'],
    ['羽毛漂','扩大精准区，延长提竿时间']
  ];
  const jobs=[
    ['渔家晚饭','钓起 2 尾',2,2,45],
    ['落点大师','精准落点并钓起 2 尾',2,3,65],
    ['寻访三水','在 3 处钓场各钓起 1 尾',3,4,105],
    ['深水来客','钓起 1 尾沉底鱼',1,2,55],
    ['稀客留影','钓起 1 尾珍稀鱼',1,4,105],
    ['称心大鱼','钓起 1 尾 ≥ 50 厘米的鱼',1,3,75],
    ['顺水推舟','单尾顺势 2 次并钓起',1,4,105]
  ];
  const spots=[18,42,66], zones=['近岸','洄湾','深潭'];
  const stages=['初试','巡游','逐浪','决胜'];
  const ranks=[['溪畔新手',0],['铜牌',1050],['银牌',1450],['金牌',1850]];
  const cupRanks=[['溪畔新手',0],['铜牌',700],['银牌',1000],['金牌',1250]];
  const ends=['空竿','抬竿太早','错过咬口','拉断了线','松线脱钩','鱼钻进了草丛','成功入护'];
  const phases=['ready','cast','wait','bite','fight','result','over'];
  const clamp=(a,b,c)=>Math.min(c,Math.max(a,b));
  const number=(v,max=1e7)=>Number.isInteger(v)&&v>=0&&v<=max;
  const decimal=(v,max=1e7)=>Number.isFinite(v)&&v>=0&&v<=max;
  const fightStep=1/120, timeLimit=36;
  // All fields that affect a hooked fish live in the save, including sub-frame time.
  const freshFight=()=>({
    tension:44,line:100,energy:100,elapsed:0,step:0,beat:0,danger:0,
    spool:0,carry:0,parryStep:0,parryHold:0,parries:0,chain:0,bestChain:0,flash:0,
    steady:0,relief:0,rescued:false,quick:false,rally:0,surge:0,
    swim:0,dive:0,trail:100
  });
  const journey=()=>({
    marks:[0,0,0],hunted:0,invited:false,released:false,lessons:[0,0,0],
    swapped:false,retried:false,locked:false,offer:0,extra:0,sketch:false,rule:0,credit:0
  });
  function rand(s){
    s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;
    return s.seed/4294967296;
  }
  function start(mode='short',seed=Date.now(),profile=null){
    const s={mode:mode==='season'?'season':'short',seed:seed>>>0,phase:'ready',round:0,site:0,zone:0,bait:0,depth:0,
      score:0,count:0,coins:0,gear:[0,0,0],job:0,done:0,mask:0,paid:false,log:[],forecast:[],
      timer:0,landing:0,id:0,quality:0,match:0,delay:0,window:0,length:0,...freshFight(),
      reason:0,gain:0,bonus:0,record:false,...journey()};
    // Every season has all nine combinations, plus three changeable days.
    const pool=[1,2,3,4,5,6,7,8];
    s.forecast.push(0);
    while(pool.length)s.forecast.push(pool.splice(Math.floor(rand(s)*pool.length),1)[0]);
    for(let i=0;i<3;i++)s.forecast.push(Math.floor(rand(s)*9));
    s.rig=0;
    if(s.mode==='short')s.forecast.splice(0,3,0,4,7);
    else if(validMarks(profile?.marks))s.marks=profile.marks.slice();
    return s;
  }
  const limit=s=>s.mode==='short'?3:12;
  const weather=(s,i=s.round)=>({time:Math.floor(s.forecast[i]/3),sky:s.forecast[i]%3});
  function offers(s){
    const station=Math.floor(s.round/3);
    if(station<2)return station?[3,2]:[0,1];
    // Never offer a rare-only job in a station with no natural sightings.
    const days=s.forecast.slice(station*3,station*3+3);
    const sightings=fish.some(f=>f.rare&&!f.king&&days.includes(f.time*3+f.sky));
    return [station===2?5:1,s.offer||(sightings?4:6)];
  }
  const jobId=s=>offers(s)[s.job];
  const thresholds=s=>s.rule?cupRanks:ranks;
  const target=s=>s.mode==='short'?170:(thresholds(s).find(r=>s.score<r[1])||thresholds(s).at(-1))[1];
  // The cup keeps just two different species in each water. Replacing one
  // contributes only the improvement. Contract rewards never occupy a slot.
  function standings(s){
    const best=new Map();
    for(const item of s.log){
      if(item.reason===6&&item.value>(best.get(item.id)?.value||0))best.set(item.id,item);
    }
    return sites.map((_,i)=>[...best.values()].filter(x=>fish[x.id].site===i)
      .sort((a,b)=>b.value-a.value).slice(0,2));
  }
  function cutoff(s,id){
    const pair=standings(s)[fish[id].site];
    return pair.find(x=>x.id===id)?.value||pair[1]?.value||0;
  }
  const qualified=s=>!s.rule||standings(s).every(pair=>pair.length===2);
  const grade=s=>s.mode==='short'?(s.score>=170?'挑战成功':'挑战未达标'):
    !qualified(s)?'未集齐六尾':thresholds(s).filter(r=>s.score>=r[1]).at(-1)[0];
  const board=s=>s.mode==='short'?0:1+s.rule;
  function groups(s,site=s.site,i=s.round){
    const {time,sky}=weather(s,i);
    const base=site*5, list=[base,base+1,base+2];
    for(let id=base+3;id<=base+4;id++){
      const f=fish[id];
      if(f.time===time&&f.sky===sky)list[f.depth]=id;
    }
    if(site===s.site&&i===s.round&&s.invited)list[fish[regular+site].depth]=regular+site;
    return list;
  }
  const stationChoice=s=>s.mode==='season'&&s.phase==='ready'&&s.round%3===0&&!s.locked;
  const learned=(s,k)=>s.mode==='season'&&s.round>=3*(1+(k>>1))&&s.lessons[k>>1]===k%2+1;
  function learn(s,k){
    if(!stationChoice(s)||!number(k,5)||s.round/3!==1+(k>>1)||s.swapped)return false;
    s.lessons[k>>1]=k%2+1;
    return true;
  }
  function exchange(s,i){
    if(!learned(s,2)||s.phase!=='ready'||s.swapped||!number(i,11)||i<=s.round||s.invited)return false;
    const old=s.forecast[s.round];
    if(old===s.forecast[i])return false;
    s.forecast[s.round]=s.forecast[i];s.forecast[i]=old;s.swapped=true;
    return true;
  }
  const validMarks=a=>Array.isArray(a)&&a.length===3&&a.every(n=>number(n,7));
  const readyKing=(s,site=s.site)=>s.mode==='season'&&s.phase==='ready'&&number(site,2)&&
    s.marks[site]===7&&!(s.hunted&(1<<site))&&s.coins>=2;
  function invite(s,site=s.site){
    if(!readyKing(s,site))return false;
    if(s.invited&&site===s.site){s.invited=false;return true}
    s.site=site;s.invited=true;s.zone=fish[regular+site].depth;
    return true;
  }
  const shells=f=>f.king?3:f.rare?2:1;
  const canRelease=s=>s.mode==='season'&&s.phase==='result'&&s.reason===6&&!s.released&&
    !fish[s.id].king&&!(s.marks[s.site]&(1<<fish[s.id].depth))&&s.coins>=shells(fish[s.id]);
  function releaseFish(s){
    if(!canRelease(s))return false;
    const f=fish[s.id];
    s.coins-=shells(f);s.released=true;s.marks[s.site]|=1<<f.depth;
    s.log.at(-1).released=true;
    return true;
  }
  function change(s,key,value){
    const max={site:2,zone:2,bait:2,depth:2,job:1,rig:2,rule:1}[key];
    if(s.phase!=='ready'||!Number.isInteger(max)||!number(value,max))return false;
    if(['site','job','rig'].includes(key)&&s.mode!=='season')return false;
    if(key==='job'&&!stationChoice(s))return false;
    if(key==='rule'&&(!stationChoice(s)||s.round!==0))return false;
    if((key==='site'||key==='zone')&&value!==s[key])s.invited=false;
    s[key]=value;
    return true;
  }
  const price=(s,k)=>2+s.gear[k]*2;
  function buy(s,k){
    if(s.mode!=='season'||s.phase!=='ready'||!number(k,2)||s.gear[k]>=2||s.coins-(s.invited?2:0)<price(s,k))return false;
    s.coins-=price(s,k);
    s.gear[k]++;
    return true;
  }
  const distance=s=>Math.round(6+72*(1-Math.abs((s.timer/2.1)%2-1)));
  const radius=s=>5+2*s.gear[2];
  function cast(s){
    s.landing=distance(s);
    const diff=Math.abs(s.landing-spots[s.zone]);
    s.quality=diff<=radius(s)?2:diff<=12?1:0;
    const g=groups(s);
    s.id=s.quality?g[s.zone]:g[clamp(0,Math.floor((s.landing-6)/24),2)];
    const f=fish[s.id],w=weather(s);
    s.match=+(s.bait===f.bait)+ +(s.depth===f.depth);
    const favor=+(w.time===f.time)+ +(w.sky===f.sky);
    const rig=rigs[s.rig];
    const size=clamp(0,rand(s)*.66+.08*s.quality+.067*favor+.08*s.match-.11+rig[4],1);
    s.length=Math.round(f.min+(f.max-f.min)*size);
    s.delay=1.45+rand(s)*1.25+(2-s.match)*.42+(f.rare?.55:0);
    s.window=1.08+.25*s.match+.18*s.gear[2]-.12*f.tier+.09*s.quality+rig[2];
    if(s.match===0||(f.rare&&(s.match<2||!s.quality)))s.window=0;
    s.phase='wait';
    s.timer=0;
  }
  function action(s){
    switch(s.phase){
      case 'ready':
        if(s.invited){
          if(!readyKing(s)||fish[regular+s.site].depth!==s.zone)return false;
          s.coins-=2;s.hunted|=1<<s.site;
        }
        if(s.mode==='season'){
          const station=Math.floor(s.round/3);
          if(station&&!s.lessons[station-1])s.lessons[station-1]=1;
          if(station>=2)s.offer=offers(s)[1];
          s.locked=true;
        }
        s.phase='cast';s.timer=0;break;
      case 'cast':cast(s);break;
      case 'wait':finish(s,1);break;
      case 'bite':{
        const quick=learned(s,5)&&s.timer<=.6;
        Object.assign(s,freshFight(),{phase:'fight',timer:0,quick,energy:quick?82:100});break;
      }
      case 'result':
        if(s.round+1===limit(s)){s.phase='over';break}
        s.round++;
        if(s.round%3===0)Object.assign(s,{done:0,mask:0,paid:false,job:0,locked:false,swapped:false,offer:0});
        ready(s);
        break;
      default:return false;
    }
    return true;
  }
  function ready(s){
    Object.assign(s,freshFight(),{phase:'ready',timer:0,reason:0,gain:0,bonus:0,record:false,
      invited:false,released:false,extra:0,sketch:false,credit:0});
  }
  const canRetry=s=>learned(s,4)&&s.phase==='result'&&s.reason!==6&&!s.retried;
  function retry(s){
    if(!canRetry(s))return false;
    s.log.pop();s.retried=true;
    if(s.invited){s.coins+=2;s.hunted&=~(1<<s.site)}
    ready(s);return true;
  }
  function finish(s,reason){
    s.phase='result';s.reason=reason;s.timer=0;s.gain=0;s.bonus=0;
    if(reason===6){
      const f=fish[s.id];
      s.gain=24+f.tier*25+Math.round(32*s.length/f.max)+s.quality*10+s.match*9+rigs[s.rig][5]+stylePoints(s);
      s.count++;
      if(s.mode==='season'){
        s.sketch=learned(s,3)&&!s.log.slice(6).some(x=>x.reason===6&&x.id===s.id);
        s.extra=s.sketch?12:0;
        if(s.quick)s.extra+=22;
        s.gain+=s.extra;
        s.coins+=shells(f)+ +s.sketch;
        const id=jobId(s),j=jobs[id];
        const hit=[true,s.quality===2,!(s.mask&(1<<s.site)),f.depth===2,f.rare,s.length>=50,s.parries>=2][id];
        s.mask|=1<<s.site;
        if(!s.paid&&hit&&++s.done===j[2]){
          s.paid=true;s.coins+=j[3];s.bonus=j[4];
        }
      }
      s.credit=s.rule?Math.max(0,s.gain-cutoff(s,s.id)):s.gain;
      s.score+=s.credit+s.bonus;
    }
    s.log.push({id:s.id,length:reason===6?s.length:0,reason,gain:s.credit+s.bonus,value:s.gain,
      parries:s.parries,released:false});
  }
  const stylePoints=s=>Math.min(3,s.parries)*(learned(s,1)?5:3);
  // The same cue drives the fish, the hint, the sound and the timing check.
  // Rather than requiring repeated taps, reward staying on the right side of
  // the reel through the change in direction, once per move.
  const opening=.48,closing=.36,settle=.18;
  function fightInfo(s){
    const f=fish[s.id],cycle=f.cycle,exhausted=s.energy<=0;
    const move=exhausted?4:+cycle[s.step%cycle.length],next=exhausted?4:+cycle[(s.step+1)%cycle.length];
    const duration=[1.73,1.36,1.24,1.63,1.8][move]-.047*f.tier;
    const left=duration-s.beat,margin=4*s.gear[1]+rigs[s.rig][3];
    const low=23-margin,high=76+margin,good=s.tension>=low&&s.tension<=high;
    const approaching=left<=opening;
    const turn=approaching?s.step+1:s.step,action=approaching?next:move;
    const cue=!exhausted&&action!==0&&turn>s.parryStep&&(approaching||s.beat<=closing);
    const need=action===2;
    const wave=Math.sin(Math.PI*clamp(0,s.beat/duration,1));
    const drag=[-20,-12+7*wave,-28-10*wave,-15+5*wave,-19][move];
    const torque=[42,48,47,39,36][move];
    return {move,next,duration,left,low,high,good,cue,need,turn,action,wave,drag,torque,
      progress:cue?Math.min(1,s.parryHold/settle):0};
  }
  function fight(s,dt,held){
    const f=fish[s.id],info=fightInfo(s);
    const {move,duration,low,high,wave,drag,torque}=info;
    const strength=1+.072*f.tier+.12*s.length/f.max;
    // Flywheel response takes about 60ms. Even during a run, releasing can
    // always unload the line. Near a limit the drag yields faster.
    const braking=held?s.tension<low:s.tension>high;
    s.spool+=(+held-s.spool)*(1-Math.exp(-dt*(braking?29:16)));
    const rescue=braking?(held?11:-11):0;
    const rate=(drag+s.spool*torque+rescue)*strength*(1-.12*s.gear[1]);
    s.tension=clamp(0,s.tension+dt*rate,100);
    s.danger=s.tension>=99||s.tension<=1?s.danger+dt:0;
    s.relief=Math.max(0,s.relief-dt);
    if(s.danger>.30){
      if(!learned(s,0)||s.rescued){finish(s,s.tension>=99?3:4);return}
      Object.assign(s,{rescued:true,relief:1.15,tension:50,line:Math.min(100,s.line+12),danger:0,chain:0});
    }
    const good=s.tension>=low&&s.tension<=high;
    s.flash=Math.max(0,s.flash-dt);
    if(info.cue&&good&&held===info.need){
      s.parryHold+=dt;
      if(s.parryHold>=settle){
        s.parryStep=info.turn;s.parryHold=0;s.parries++;s.flash=.66;
        s.bestChain=Math.max(s.bestChain,++s.chain);
        s.line=Math.max(0,s.line-4-Math.min(s.chain,3)-(learned(s,1)?3:0));
        s.energy=Math.max(0,s.energy-6);
      }
    }else s.parryHold=0;
    if(s.step>s.parryStep&&s.beat>=closing&&move!==0&&move!==4)s.chain=0;
    const power=(1+.19*s.gear[0])/(1+.215*f.tier+.20*s.length/f.max);
    if(good){
      s.steady+=dt;
      s.energy=Math.max(0,s.energy-dt*power*(18+11*s.spool));
    }
    const pull=(s.energy<=0?47:23)*power;
    const away=move===1&&s.energy>0&&s.flash===0?4*wave:0;
    s.line=clamp(0,s.line+dt*(away-(good?s.spool*pull:0)),100);
    s.rally=Math.max(0,s.rally-dt);
    if(f.king&&!s.surge&&(s.energy<=40||s.line<=50)){
      s.surge=s.bestChain>=2?1:2;s.rally=1.2;
      if(s.surge===2){
        s.energy=Math.min(100,s.energy+24);
        s.line=Math.min(100,s.line+15);
      }
    }
    // Motion integrates over the same beats so a dive, a leap and a turn
    // never drift away from the actual pull when the frame rate fluctuates.
    s.swim+=dt*[1.24,2.6+wave,2.3,.94,.82][move]*(1+.045*f.tier);
    s.dive+=((move===3?1:0)-s.dive)*(1-Math.exp(-dt*5));
    s.trail+=(s.line-s.trail)*(1-Math.exp(-dt*10));
    s.beat+=dt;s.elapsed+=dt;
    if(s.beat>=duration){s.beat-=duration;s.step++}
    if(s.line<=0)finish(s,6);
    else if(s.elapsed>=timeLimit-1e-8)finish(s,5);
  }
  function tick(s,seconds,held=false){
    if(!Number.isFinite(seconds)||seconds<=0)return;
    let remain=Math.min(seconds,.25);
    if(s.phase==='fight'){
      s.carry+=remain;
      while(s.carry+1e-10>=fightStep&&s.phase==='fight'){
        s.carry=Math.max(0,s.carry-fightStep);
        fight(s,fightStep,!!held);
      }
      if(s.phase!=='fight')s.carry=0;
      return;
    }
    while(remain>0){
      const dt=Math.min(remain,1/90);remain-=dt;
      if(!['cast','wait','bite'].includes(s.phase))return;
      s.timer+=dt;
      if(s.phase==='wait'&&s.timer>=s.delay){
        if(s.window<=0)finish(s,0);
        else {s.phase='bite';s.timer=0}
      }else if(s.phase==='bite'&&s.timer>=s.window)finish(s,2);
      else if(s.phase==='cast'&&s.timer>=4.2)s.timer-=4.2;
    }
  }
  const blank=()=>({v:1,season:null,records:Array(fish.length).fill(0),marks:[0,0,0],best:[0,0,0],sound:true});
  function register(p,s){
    if(s.phase!=='result')return;
    if(s.reason===6&&s.length>p.records[s.id]){p.records[s.id]=s.length;s.record=true}
    const k=board(s);
    if(k)p.marks=p.marks.map((value,i)=>value|s.marks[i]);
    if(s.round+1===limit(s)&&qualified(s))p.best[k]=Math.max(p.best[k],s.score);
  }
  function restore(s){
    if(!s||s.mode!=='season'||!phases.includes(s.phase)||s.phase==='over')return null;
    // Earlier saves have 15 species and predate flywheel physics and the journey.
    if(s.marks===undefined&&s.spool===undefined){
      s={...freshFight(),...journey(),...s};
      s.locked=s.phase!=='ready'||s.round%3!==0;
      if(s.round>=6&&s.locked)s.offer=4;
      s.credit=s.gain;
      s.log=s.log.map(entry=>({...entry,parries:0,released:false,value:entry.gain}));
    }
    const clean=start('season',0);
    for(const k of Object.keys(clean)){
      if(typeof clean[k]==='number'&&!decimal(s[k],k==='seed'?4294967295:10000))return null;
      clean[k]=s[k];
    }
    const limits={site:2,round:11,zone:2,bait:2,depth:2,job:1,rig:2,count:12,id:fish.length-1,reason:6,step:50,done:3,
      mask:7,coins:50,quality:2,match:2,length:236,landing:78,score:4000,bonus:105,gain:300,
      hunted:7,parryStep:51,parries:51,chain:51,bestChain:51,offer:6,surge:2,extra:34,seed:4294967295,rule:1,credit:300};
    for(const [key,value] of Object.entries(limits))if(!number(s[key],value))return null;
    for(const key of ['record','paid','invited','released','rescued','quick','sketch','retried','swapped','locked']){
      if(typeof s[key]!=='boolean')return null;
    }
    if(!Array.isArray(s.gear)||s.gear.length!==3||!s.gear.every(n=>number(n,2))||
      !validMarks(s.marks)||!Array.isArray(s.lessons)||s.lessons.length!==3||
      !s.lessons.every((n,i)=>number(n,s.round>=3*(i+1)?2:0))||
      !Array.isArray(s.forecast)||s.forecast.length!==12||!s.forecast.every(n=>number(n,8))||
      !Array.isArray(s.log)||s.log.length!==s.round+ +(s.phase==='result')||
      !s.log.every(x=>x&&number(x.id,fish.length-1)&&number(x.length,fish[x.id].max)&&number(x.reason,6)&&
        number(x.gain,405)&&number(x.value,405)&&number(x.parries,51)&&typeof x.released==='boolean'&&
        (x.reason===6?x.length>=fish[x.id].min&&x.value>0:x.length===0&&!x.value&&!x.gain&&!x.released))||
      s.score!==s.log.reduce((a,x)=>a+x.gain,0)||s.count!==s.log.filter(x=>x.reason===6).length||
      s.timer>6||s.delay>5||s.window>3||s.elapsed>37||s.tension>100||s.energy>100||s.line>100||s.beat>2||s.danger>1||
      s.spool>1||s.swim>175||s.dive>1||s.trail>100||s.carry>=fightStep||s.parryHold>settle||s.chain>s.bestChain||s.bestChain>s.parries||
      s.parryStep>s.step+1||s.steady>s.elapsed+1e-6||s.flash>.66||s.relief>1.15||s.rally>1.2||
      ![0,4,6].includes(s.offer)||s.released&&(s.phase!=='result'||s.reason!==6||!s.log.at(-1).released))return null;
    if(s.invited&&(s.zone!==fish[regular+s.site].depth||s.marks[s.site]!==7||
      (s.phase==='ready'?!readyKing(s):!(s.hunted&(1<<s.site)))))return null;
    if(!['ready','cast'].includes(s.phase)){
      const f=fish[s.id];
      if(f.site!==s.site||s.length<f.min||s.length>f.max||s.landing<6||!groups(s).includes(s.id))return null;
    }
    if(s.phase==='result'&&(s.log.at(-1).id!==s.id||s.log.at(-1).reason!==s.reason||
      s.log.at(-1).gain!==s.credit+s.bonus||s.log.at(-1).released!==s.released))return null;
    return clean;
  }
  function load(raw){
    const p=blank();
    try{
      const x=JSON.parse(raw);
      if(x?.v!==1)return p;
      if(typeof x.sound==='boolean')p.sound=x.sound;
      if(validMarks(x.marks))p.marks=x.marks;
      if(Array.isArray(x.records))fish.forEach((f,i)=>{
        if(number(x.records[i],f.max)&&x.records[i]>=f.min)p.records[i]=x.records[i];
      });
      if(Array.isArray(x.best))p.best=p.best.map((_,i)=>number(x.best[i],4000)?x.best[i]:0);
      p.season=restore(x.season);
      if(p.season){
        p.marks=p.marks.map((n,i)=>n|p.season.marks[i]);
        p.season.marks=p.marks.slice();
      }
    }catch{}
    return p;
  }
  const api={sites,times,skies,baits,depths,moves,fish,regular,gears,rigs,jobs,spots,zones,stages,ranks,ends,
    thresholds,standings,cutoff,qualified,board,target,
    lessons,learned,learn,stationChoice,exchange,shells,readyKing,invite,canRelease,releaseFish,canRetry,retry,
    start,limit,weather,offers,jobId,grade,groups,change,buy,price,distance,radius,action,fightInfo,stylePoints,timeLimit,tick,blank,register,load};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.Angler=api;
})(globalThis);
