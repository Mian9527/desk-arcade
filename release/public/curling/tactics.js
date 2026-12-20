'use strict';
(function(install){
 if(typeof module==='object'&&module.exports)module.exports=install;
 else install(window.Curling);
})(function(E){
 const {near,guard,dist,score,shot,draw,strike,config,turn,quota,random,simulate,protectedTurn}=E;
 const D=2*E.R;
 const labels={
  draw:'占心',wing:'侧翼分兵',wrap:'绕障入营',block:'中线掩护',corner:'边线掩护',cover:'封住投线',
  freeze:'贴靠',raise:'提壶',run:'传击',tap:'轻推',hit:'打定',roll:'打甩',peel:'清障',double:'双飞',
  blank:'留后手',safe:'安全弃投',out:'出界',foul:'保护犯规'
 };
 const plans={
  win:'一分制胜',safe:'锁定胜局',chase:'争取多分',defend:'简化局面',force:'限制对手',steal:'先手偷分',
  build:'后手做局',blank:'保留下局后手',shootout:'定点加赛',protect:'保护得分壶'
 };
 const info={
  draw:'靠近圆心，迫使对手击打。',wing:'分散计分壶，降低被双飞的风险。',wrap:'用弧线越过前壶，借它挡住直击。',
  block:'封住正中，留出两侧绕入的路线。',corner:'把局面引到侧翼，留出中路。',cover:'在计分壶前封住直击路线。',
  freeze:'紧贴前壶，让对方难以单独清除。',raise:'把前面的一只己方壶推进营内。',run:'借第一只壶传力，打掉后方目标。',
  tap:'推开对方壶，争夺内圈。',hit:'击出对方壶，投掷壶留在原处。',roll:'偏心击打，清出对手并改变站位。',
  peel:'连同投掷壶一起带走障碍。',double:'连续击出两只敌壶，角度稍偏就会失手。',
  safe:'主动放弃本投，保住现有胜势。',blank:'保持空局，下局继续后手。'
 };
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const net=(stones,t,extra=false)=>{
  const s=score(stones,extra);return (s.team===t?1:-1)*s.points||0
 };
 function shield(front,back){
  return front.x<back.x-D&&Math.abs(front.y-back.y*(front.x-E.START)/(back.x-E.START))<D;
 }
 function describe(m){
  const s=m.stone,own=s.t,first=m.original[m.first?.index];
  const removed=m.original.filter((b,i)=>b.t!==own&&m.stones[i].out).length;
  if(m.foul)return 'foul';
  if(removed>1)return 'double';
  if(removed){
   if(first?.t===own)return 'run';
   if(s.out)return 'peel';
   if(first&&distance(s,first)>.52)return 'roll';
   return 'hit'
  }
  if(s.out)return 'out';
  if(m.original.some((b,i)=>b.t===own&&!near(b)&&!m.stones[i].out&&near(m.stones[i])))return 'raise';
  if(guard(s)){
   if(m.result.some(b=>b.t===own&&near(b)&&shield(s,b)))return 'cover';
   return Math.abs(s.y)>.5?'corner':'block'
  }
  if(m.result.slice(0,-1).some(b=>distance(b,s)<D+.078))return 'freeze';
  if(m.touch)return 'tap';
  if(m.original.some(b=>shield(b,s)))return 'wrap';
  return dist(s)>.84?'wing':'draw'
 }
 function record(g,m){
  const t=m.stone.t;
  let kind=describe(m);
  if(kind==='out'&&!m.touch&&['safe','blank'].includes(m.intent))kind=m.intent;
  const played={t,kind,net:net(m.result,t,g.extra),spin:m.input.spin,
   power:Math.round(m.input.power*10),intent:t&&Object.hasOwn(plans,m.intent)?m.intent:''};
  g.log.push(played);
  if(!t&&g.mode!=='local'){
   // Only completed throws are observable. Neither the live cursor nor the
   // current red plan is used by the search or by its execution error.
   g.reads.push({kind,side:Math.sign(m.stone.y),spin:Math.abs(m.input.spin),hit:m.touch&&m.input.power>65});
   if(g.reads.length>8)g.reads.shift();
  }
 }
 function validReads(a){
  return Array.isArray(a)&&a.length<=8&&a.every(r=>typeof r.kind==='string'&&Object.hasOwn(labels,r.kind)&&
   [-1,0,1].includes(r.side)&&[0,1,2].includes(r.spin)&&typeof r.hit==='boolean');
 }
 function restore(g){
  // Version-one saves had no match film. Keep the live ice and start
  // recording with the first new throw rather than synthesizing old moves.
  if(g.reads===undefined)g.reads=[];
  if(g.log===undefined)g.log=[];
  return validReads(g.reads)&&Array.isArray(g.log)&&g.log.length<=g.throw&&g.log.every(r=>
   [0,1].includes(r.t)&&typeof r.kind==='string'&&Object.hasOwn(labels,r.kind)&&
   Number.isInteger(r.net)&&Math.abs(r.net)<=5&&Number.isInteger(r.spin)&&Math.abs(r.spin)<=2&&
   Number.isInteger(r.power)&&r.power>=260&&r.power<=1000&&typeof r.intent==='string'&&(!r.intent||Object.hasOwn(plans,r.intent)))
 }
 function scouting(g){
  const a=g.reads,n=a.length;
  if(n<(g.level===2?2:3)||g.level===0)return 'neutral';
  if(a.filter(r=>r.hit).length>=n*.55)return 'hitter';
  if(a.filter(r=>['block','corner','cover'].includes(r.kind)).length>=n*.48)return 'guard';
  if(a.filter(r=>r.spin===2).length>=n*.55)return 'curler';
  if(a.filter(r=>r.kind==='draw').length>=n*.5)return 'centre';
  return 'neutral';
 }
 const observations={
  neutral:'还在观察投法',hitter:'常用强打，尝试贴靠与门卫',guard:'常设门卫，准备清障和传击',
  curler:'偏爱强旋，缩短保护距离',centre:'常占圆心，伺机打定或封中路'
 };
 function context(g,t=1){
  const lastEnd=g.extra||g.history.length>=E.modes[g.mode][1]-1;
  const hammer=g.hammer===t,remaining=quota(g)*2-g.throw;
  const lead=g.totals[t]-g.totals[1-t],count=net(g.board,t,g.extra);
  const hold=remaining===1&&lastEnd&&lead+count>0;
  const keep=hammer&&g.history.length===E.modes[g.mode][1]-2&&lead===0;
  const chase=lead<0&&(lastEnd||lead<-1);
  const defend=lead>0&&(lastEnd||lead>1);
  const scout=scouting(g);
  let intent=hammer?'build':'force';
  if(chase)intent=hammer?'chase':'steal';
  else if(defend)intent='defend';
  else if(remaining===2&&count>0)intent='protect';
  else if(!hammer&&lastEnd&&lead===0)intent='steal';
  if(remaining===1){
   if(hold)intent='safe';
   else if(lastEnd)intent=lead<0?'chase':'win';
   else if(keep)intent='blank'
  }
  if(g.extra&&!hold)intent='shootout';
  return {t,remaining,lastEnd,lead,count,hammer,hold,keep,chase,defend,scout,intent,style:g.style,
   level:g.level,opponent:g.mode==='league'?g.opponent:0,extra:g.extra}
 }
 // Solve the desired contact normal, not just the line to a stone's centre.
 // A grazing double needs the first target to carry some lateral momentum.
 function contact(front,back,power,c,scale=1,spin=0){
  const dy=(back.y-front.y)/Math.max(D,distance(front,back));
  const normal=Math.max(-.88,Math.min(.88,dy*scale));
  const px=front.x+D*(1-Math.sqrt(1-normal*normal));
  return strike({x:px,y:front.y-D*normal},spin,c,power)
 }
 function raise(s,c){
  const range=Math.hypot(s.x-E.START,s.y)-D+dist(s)/(.965*.965);
  const power=60*Math.sqrt(range*c.friction/(-E.START*.27));
  return contact(s,{x:0,y:0},power,c)
 }
 function* options(g,t,scope){
  const c=config(g,t),board=g.board,full=scope==='full',reply=scope==='reply';
  const level=full?g.level:reply?1:2;
  const foe=board.filter(s=>s.t!==t).sort((a,b)=>dist(a)-dist(b));
  const own=board.filter(s=>s.t===t).sort((a,b)=>dist(a)-dist(b));
  const final=g.throw===2*quota(g)-1;
  const d=(tag,x,y,spin=0,brush=0)=>({tag,a:{...draw(x,y,spin,c,brush),brush}});
  const h=(tag,a)=>({tag,a:{...a,brush:0}});
  // Detached draws, both edges of the button and around the central traffic.
  for(const spin of [0,-2,2]){
   yield d('draw',0,0,spin);
   if(full&&level>0&&spin)yield d('wrap',-.08,0,spin,Math.min(c.brush,1.22));
  }
  if(!reply){
   for(const side of [-1,1]){
    yield d('draw',-.31,side*.38,side*-1);
    yield d('wing',-.42,side*1.04,side*-1);
    if(full&&g.style===1)yield d('draw',-.62,side*.16,side);
    if(full&&level>0)yield d('wing',.25,side*.72,side*2,.74);
    if(!final&&!g.extra)yield d('corner',-2.59,side*.86);
   }
   if(!final&&!g.extra){
    yield d('block',-2.66,0);
    if(level>0)yield d('block',-3.57,0,-1);
    for(const b of own.filter(near).slice(0,2)){
     for(const x of [-2.13,-3.48]){
      yield d('cover',x,b.y*(x-E.START)/(b.x-E.START))
     }
    }
   }
   for(const b of board.filter(guard).slice(0,2)){
    const y=b.y*(-E.START)/(b.x-E.START);
    for(const side of [1,-1])yield d('wrap',-.24,Math.max(-1.5,Math.min(1.5,y)),side*2)
   }
   // A stone at the front of the house can also act as a screen. Aim
   // just inside its shadow and curl back in from the open side.
   if(level>0)for(const b of board.filter(s=>near(s)&&s.x<-.52).slice(0,2)){
    const x=Math.max(.1,Math.min(.47,b.x+1.58));
    const y=b.y*(x-E.START)/(b.x-E.START);
    for(const side of [-1,1]){
     yield d('wrap',x,y+.14*side,-2*side);
     yield d('wrap',x,y+.245*side,-2*side);
    }
   }
  }
  // Direct hits, controlled taps, freezes and hit-and-rolls.
  for(const b of foe.slice(0,reply?2:3)){
   if(!protectedTurn(g)||!guard(b)){
    yield h('hit',strike(b,0,c,78));
    if(!reply||b===foe[0])for(const spin of [-2,2])yield h('hit',strike(b,spin,c,75));
    if(!reply&&level>0){
     for(const side of [-1,1]){
      yield h('roll',strike(b,0,c,73,side*.075));
      yield h('peel',strike(b,0,c,88,side*.166));
     }
    }
   }
   if(!reply||b===foe[0]){
    yield d('freeze',b.x-D-.024,b.y,0);
    if(!reply&&level>0){
     yield d('freeze',b.x-D-.018,b.y,-2);
     yield d('freeze',b.x-D-.018,b.y,2);
     if(b===foe[0]&&near(b)){
      for(const side of [-1,1])yield d('freeze',b.x-.045,b.y+side*(D+.02),-side*2);
     }
     yield d('tap',b.x+.41,b.y);
    }
   }
  }
  // Combinations: split two enemy stones or run a front stone into a target.
  if(level>0){
   const fronts=board.filter(s=>foe.some(b=>b.x>s.x+.15)).sort((a,b)=>dist(a)-dist(b));
   let pairs=0;
   for(const b of foe.slice(0,2))for(const a of fronts){
    if(a.x>=b.x-.15||Math.abs(a.y-b.y)>1.7*(b.x-a.x))continue;
    if(protectedTurn(g)&&a.t!==t&&guard(a))continue;
    if(++pairs>(reply?1:4))break;
    const tag=a.t===t?'run':'double';
    for(const scale of reply?[.69,1]:[.69,1,1.22]){
     yield h(tag,contact(a,b,86,c,scale));
    }
    if(!reply&&level===2)for(const spin of [-2,2])yield h(tag,contact(a,b,82,c,.69,spin))
   }
   for(const b of own.filter(s=>s.x<-.42).slice(0,reply?1:2))yield h('raise',raise(b,c));
  }
  if(final){
   // An intentional through shot is useful only if it leaves the board alone.
   yield h('safe',shot({aim:3.46,power:84}));
   yield h('safe',shot({aim:-3.46,power:84}));
   yield h('safe',shot({power:26}));
  }
 }
 function* lines(g,t,scope){
  const seen=new Set(),c=config(g,t);
  for(const {a,tag} of options(g,t,scope)){
   const key=[Math.round(a.aim*1000),Math.round(a.power*100),a.spin,a.brush].join('/');
   if(seen.has(key))continue;
   seen.add(key);
   const m=simulate(g.board,a,t,c,protectedTurn(g),a.brush);
   if(m.foul||tag==='safe'&&m.touch)continue;
   yield {a,tag,m,kind:describe(m)}
  }
 }
 // Scoring the hammer is a match decision. A guaranteed victory outranks a
 // bigger but speculative end. A blank retains the hammer for the last end.
 function terminal(ctx,points){
  if(ctx.lastEnd){
   const margin=ctx.lead+points;
   return (margin>0?40:margin===0?6:-38)+Math.min(2,Math.max(-2,margin))*.65+points*.18;
  }
  if(ctx.keep&&points===0)return 9.2;
  return points*8+(points<0?1:0)
 }
 function boardValue(ctx,stones){
  const points=net(stones,ctx.t,ctx.extra);
  let value=points*1.46;
  const inside=stones.filter(near),guards=stones.filter(guard);
  let ours=0,theirs=0;
  for(const b of inside){
   const own=b.t===ctx.t;
   if(own)ours++;else theirs++;
   const blockers=stones.filter(s=>shield(s,b));
   const shielded=blockers.length>0;
   const freeze=stones.some(s=>s!==b&&s.x>b.x&&distance(s,b)<D+.08);
   const worth=.43+1.03/(.5+dist(b))+(shielded?.98:0)+(freeze?.53:0);
   value+=(own?1:-1)*worth;
   if(own&&shielded&&ctx.scout==='hitter')value+=.68;
   if(own&&blockers.length>1)value+=.31;
  }
  for(const s of guards)if(s.t===ctx.t)value+=.16;
  // Two stones in the same lane are vulnerable to a runback or double.
  for(let i=0;i<inside.length;i++)for(let j=0;j<i;j++){
   const a=inside[i],b=inside[j];
   if(a.t===b.t&&Math.abs(a.y-b.y)<.2&&distance(a,b)<1.75)
    value+=a.t===ctx.t?-.64:.48;
  }
  if(ctx.defend)value-=1.55*theirs+.57*guards.length;
  if(ctx.chase)value+=ours*.7;
  if(ctx.style===1)value-=theirs*1.42;
  return value
 }
 function evaluate(g,ctx,line){
  const {m,kind,tag}=line,s=m.stone;
  const points=net(m.result,ctx.t,ctx.extra);
  if(ctx.remaining===1){
   let value=terminal(ctx,points);
   if(tag==='safe')value+=ctx.hold?3:ctx.keep&&points===0?.45:-.3;
   if(m.touch)value-=.09;
   if(!s.out&&near(s))value+=.13/(1+dist(s));
   return value
  }
  let value=boardValue(ctx,m.result);
  if(m.foul)return value-4;
  if(!s.out&&guard(s)&&!m.touch){
   const central=Math.abs(s.y)<.45;
   const opening=g.throw<3&&!g.extra;
   if(ctx.defend)value-=3.2;
   else if(opening){
    if(ctx.style===2)value+=central?4.85:3.67;
    if(ctx.chase)value+=(central!==ctx.hammer?5.05:2);
    if(ctx.scout==='centre'&&central)value+=3.85;
   }
   if(kind==='cover'){
    value+=ctx.scout==='hitter'?1.7:.84;
    if(ctx.remaining===2&&ctx.count>0)value+=1.45;
    if(ctx.scout==='curler'&&s.x>-2.35)value+=.77
   }
  }
  if(ctx.defend&&!g.board.length&&kind==='wing')value+=1.78;
  if(!g.board.length&&ctx.style===1&&!ctx.defend&&!ctx.chase&&s.x<-.55&&Math.abs(s.y)<.26&&near(s))value+=1.54;
  if(kind==='freeze')value+=(ctx.opponent===4?.86:.25)+(ctx.scout==='hitter'?.96:0);
  if(kind==='wrap')value+=ctx.opponent===2?.96:.34;
  if(kind==='run'||kind==='raise')value+=ctx.opponent===4?1.48:.34;
  if(kind==='roll'&&ctx.opponent===5)value+=1.08;
  if(kind==='double')value+=ctx.opponent===3?1.9:1.05;
  const removed=g.board.filter((b,i)=>b.t!==ctx.t&&m.stones[i].out);
  if(ctx.style===1||ctx.defend)value+=removed.length*1.5;
  if(ctx.scout==='guard'&&removed.some(guard))value+=1.6;
  if(s.out&&!removed.length)value-=.5;
  return value
 }
 // Accuracy is fixed by the difficulty and the weight of the delivery, never
 // by the score. Hard hits lose less lateral precision than long, curling draws.
 function scatter(a,level){
  return {aim:(a.power>=67?[.155,.063,.017]:[.31,.145,.049])[level],power:[1.6,.73,.29][level]};
 }
 function habitualReply(g,ctx){
  const c=config(g,0),stones=g.board;
  if(ctx.scout==='hitter'){
   const b=stones.filter(s=>s.t&&near(s)).sort((a,b)=>dist(a)-dist(b))[0];
   if(b)return strike(b,0,c);
  }
  if(ctx.scout==='centre')return draw(0,0,0,c);
  if(ctx.scout==='curler')return draw(0,0,g.reads.at(-1).side>0?-2:2,c);
  return null;
 }
 // Candidate search is resumable at every simulation so a busy house never
 // monopolises an animation frame. Calling bot() drains the same search in Node.
 function* plan(g){
  const ctx=context(g),c=config(g,1);
  const seed=Math.imul(0x9e3779b1,g.seed+g.stage*6089+g.history.length*751+g.throw*173);
  const rng=random(seed);
  const all=[];
  let checks=0,replies=0,tested=0,followups=0,habits=0;
  for(const l of lines(g,1,'full')){
   l.value=evaluate(g,ctx,l);
   l.rank=l.value+rng()*[1.85,.57,.14][g.level];
   all.push(l);tested++;
   yield;
  }
  all.sort((a,b)=>b.rank-a.rank);
  const shortlist=[],keys=new Set();
  for(const l of all){
   const {stone:s}=l.m;
   const k=[l.kind,Math.round(s.x*4),Math.round(s.y*4),ctx.remaining===1?l.a.spin:0].join('/');
   if(keys.has(k))continue;
   shortlist.push(l);keys.add(k);
   if(shortlist.length>=[1,4,7][g.level])break;
  }
  if(!shortlist.length)return {...draw(0,0,0,c),brush:0,kind:'draw',intent:ctx.intent};
  for(const l of shortlist){
   if(g.level&&g.board.length){
    // Probe both sides of a contact. These are possible deviations, not the
    // eventual random error, which is only sampled after committing to a line.
    const error=scatter(l.a,g.level);
    const offsets=g.level===2?[[-.65,.16],[.65,-.16],[-.25,-.48],[.25,.48]]:[[-.42,.15],[.42,-.15]];
    let risk=0;
    for(const [x,p] of offsets){
     const a=shot({...l.a,aim:l.a.aim+error.aim*x,power:l.a.power+error.power*p});
     const m=simulate(g.board,a,1,c,protectedTurn(g),l.a.brush);
     risk+=evaluate(g,ctx,{m,kind:describe(m),tag:l.tag})-(m.foul?5:0);
     checks++;yield;
    }
    const weight=ctx.chase?.28:ctx.hold||ctx.defend?.59:.44;
    l.rank+=weight*(risk/offsets.length-l.value);
   }
  }
  shortlist.sort((a,b)=>b.rank-a.rank);
  const look=g.board.length&&ctx.remaining>1&&(g.level===2||g.level===1&&ctx.remaining<=3);
  if(look){
   const count=g.level===2?5:3;
   shortlist.length=Math.min(shortlist.length,count);
   // Include a covered or frozen position even when the immediate points
   // favour repeating the same open takeout from five different angles.
   for(const family of [['cover','wrap'],['freeze','raise','run']]){
    const indirect=all.find(l=>family.includes(l.kind));
    if(indirect&&!shortlist.includes(indirect))shortlist.push(indirect);
   }
   for(const l of shortlist){
    const reply={...g,throw:g.throw+1,board:l.m.result};
    const rate=stones=>ctx.remaining===2?terminal(ctx,net(stones,1,g.extra)):boardValue(ctx,stones);
    const counter=[];
    for(const response of lines(reply,0,'reply')){
     const stones=response.m.result;
     counter.push({v:rate(stones),stones});replies++;yield;
    }
    if(counter.length){
     counter.sort((a,b)=>a.v-b.v);
     let worst=.68*counter[0].v+.32*counter[Math.min(2,counter.length-1)].v;
     const habit=habitualReply(reply,ctx);
     if(habit){
      const typical=simulate(reply.board,habit,0,config(g,0),protectedTurn(reply));
      worst=.73*worst+.27*rate(typical.result);habits++;yield;
     }
     const weight=ctx.remaining===2?(ctx.lastEnd?.7:.53):.38;
     l.rank=(1-weight)*l.rank+weight*worst;
     // On the master's penultimate throw, test whether our hammer can
     // recover from the strongest sampled counter, using the real ice.
     if(g.level===2&&ctx.remaining===3){
      const last={...reply,board:counter[0].stones,throw:g.throw+2};
      let ceiling=-Infinity;
      for(const back of lines(last,1,'reply')){
       ceiling=Math.max(ceiling,terminal(ctx,net(back.m.result,1,g.extra)));
       followups++;yield;
      }
      if(Number.isFinite(ceiling))l.rank+=.16*ceiling;
     }
    }
   }
   shortlist.sort((a,b)=>b.rank-a.rank);
  }
  // Separate motor error from tie breaking. Discovering another candidate
  // must not reroll the player's opponent or rescue a missed shot.
  const motor=random(seed^0xa511e9b3);
  const best=shortlist[0],a=best.a,error=scatter(a,g.level);
  const result=shot({...a,aim:a.aim+error.aim*(motor()+motor()-1),power:a.power+error.power*(motor()+motor()-1)});
  const pass=best.tag==='safe';
  const intent=ctx.intent==='blank'&&net(best.m.result,1)!==0?'build':ctx.intent;
  return {...result,brush:a.brush,kind:pass?(ctx.hold?'safe':'blank'):best.kind,
   intent,report:{tested,checks,replies,followups,habits,scout:ctx.scout}};
 }
 function bot(g){
  const work=plan(g);let step;
  do{step=work.next()}while(!step.done);
  return step.value;
 }
 // The tactics board shows different playable examples, with no auto-release,
 // no sweep and no access to the CPU's planned line or execution error.
 function suggestions(g){
  if(g.phase!=='aim'||g.mode==='puzzle')return [];
  const t=turn(g),ctx=context(g,t),best=new Map();
  for(const line of lines(g,t,'board')){
   const {a,m,tag}=line;
   const kind=tag==='safe'?(ctx.hold?'safe':'blank'):line.kind;
   if(!info[kind]||tag==='safe'&&!ctx.hold&&!(ctx.keep&&!ctx.count))continue;
   const actual=net(m.result,t,g.extra);
   const points=2*actual+(m.stone.out?0:1/(.25+dist(m.stone)))-Math.abs(a.spin)*.015;
   if(!best.has(kind)||best.get(kind).points<points)best.set(kind,{kind,a,points,actual});
  }
  const groups=[
   ['safe','double','run','hit','roll','raise','peel','tap'],
   ['wrap','freeze','draw','wing'],
   ctx.remaining===1?['blank','raise','roll','tap','wing']:['cover','block','corner'],
  ];
  const picks=[];
  function add(keys){
   const pick=keys.map(k=>best.get(k)).find(x=>x&&!picks.includes(x));
   if(pick)picks.push(pick);
  }
  for(const group of groups)add(group);
  for(const key of ['wing','draw','roll','corner','tap','freeze','peel','raise','block']){
   if(picks.length>=3)break;
   add([key])
  }
  return picks.map(p=>{
   const c=config(g,t),m=simulate(g.board,p.a,t,c,protectedTurn(g),0,true);
   const fragile=[-.035,.035].some(delta=>{
    const test=simulate(g.board,{...p.a,aim:p.a.aim+delta},t,c,protectedTurn(g));
    return test.foul||net(test.result,t,g.extra)<p.actual
   });
   return {...p,m,fragile}
  })
 }
 E.bot=bot;
 E.Tactics={plan,labels,plans,info,describe,record,restore,validReads,context,scouting,observations,net,lines,suggestions};
});
