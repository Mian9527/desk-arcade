'use strict';
// Keep only the driver's samples. Both local ticks and room snapshots use track distance.
function cartReview(tr,me){
 const points=[],releases=[],counts=[0,1].map(()=>({hits:0,cuts:0}));
 const {L,gates}=tr;
 let serial=0,rank,passUntil=0;
 const log={observe,release,rows,counts,delta:null,gain:0,turn:0};
 function at(s){
  let lo=0,hi=points.length-1;
  if(hi<0||s<points[0].s||s>points[hi].s)return null;
  while(hi-lo>1){
   const m=(lo+hi)>>1;
   if(points[m].s<s)lo=m;else hi=m;
  }
  const a=points[lo],b=points[hi],f=(s-a.s)/(b.s-a.s||1);
  const mix=k=>a[k]+(b[k]-a[k])*f;
  return {s,t:mix('t'),x:mix('x'),v:mix('v')};
 }
 function release(c,t){
  if(c.dir&&!c.finish&&c.s>=0)releases.push({s:c.s,t});
 }
 function observe(state){
  const c=state.cars[me];
  if(state.time<0||points.at(-1)?.s===tr.total)return;
  const s=c.finish?tr.total:c.s,t=c.finish||state.time;
  const lap=s>=L?1:0,pos=s-lap*L;
  // On bridges x is relative to the bridge centre, not the main road.
  const x=c.x+(gates[c.route]?.shift||0);
  if(!points.length||s>points.at(-1).s)points.push({s,t,x,v:c.v});
  for(const e of state.events){
   if(e.id<=serial)continue;
   serial=e.id;
   if(e.car!==me)continue;
   const tally=counts[Number(e.s>=L)];
   if(['rock','shock','blast'].includes(e.type))tally.hits++;
   if(e.type==='cut')tally.cuts++;
  }
  if(rank>c.rank&&s>0){
   log.gain=(t<passUntil?log.gain:0)+rank-c.rank;
   passUntil=t+.85;
  }else if(t>=passUntil||rank<c.rank)log.gain=0;
  rank=c.rank;
  const fork=gates.some(g=>pos>g.start&&pos<g.end);
  const k=tr.frame(s,c.route??-1).k;
  log.turn=s>0&&!c.finish&&Math.abs(k)>.009?Math.sign(k):0;
  const start=at(0),mid=at(L),ref=lap&&!fork&&at(pos);
  log.delta=start&&mid&&ref?t-mid.t-(ref.t-start.t):null;
 }
 function rows(){
  const result=[];
  let from=0;
  for(const gate of [...gates,{start:L}]){
   const n=Math.max(1,Math.round((gate.start-from)/145));
   for(let j=0;j<n;j++){
    const start=from+(gate.start-from)*j/n,end=j===n-1?gate.start:from+(gate.start-from)*(j+1)/n;
    if(!at(0)||!at(L+end))return result.sort(byLoss);
    // A sector can start midway through a turn. Look for a new entry,
    // not the tail of the preceding bend across the timing line.
    let bend=null;
    for(let s=start;s<end;s++){
     if(Math.abs(tr.frame(s).k)>=.009&&Math.abs(tr.frame(s-1).k)<.009){
      bend=s;break;
     }
    }
    const laps=[0,L].map(offset=>{
     const a=at(offset+start),b=at(offset+end);
     const line=Array.from({length:61},(_,i)=>at(a.s+(b.s-a.s)*i/60)?.x??b.x);
     const times=releases.filter(p=>p.s>=a.s&&p.s<b.s).map(p=>p.t-a.t);
     return {line,times,time:b.t-a.t,speed:at(offset+(bend??start)).v*3.6};
    });
    result.push({start,end,bend,laps,loss:laps[1].time-laps[0].time});
   }
   from=gate.end;
  }
  return result.sort(byLoss);
 }
 function byLoss(a,b){return b.loss-a.loss}
 return log;
}
if(typeof module!=='undefined')module.exports=cartReview;
