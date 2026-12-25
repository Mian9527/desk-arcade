'use strict';
const Captain=(()=>{
  const mapSize=n=>n===2?5:6;
  function start(n){
    if(!Number.isInteger(n)||n<2||n>4)throw Error('需要 2 至 4 位舰长');
    const size=mapSize(n);
    const sea=Array.from({length:size*size},(_,i)=>i);
    const pos=Array.from({length:n},()=>sea.splice(Math.floor(Math.random()*sea.length),1)[0]);
    return {size,pos,hp:pos.map(()=>4),orders:pos.map(()=>null),round:1,log:[],finish:''};
  }
  function view(s,me){
    const {hp,round,finish}=s;
    return {size:s.size,me,hp:[...hp],round,finish,locked:s.orders.map(Boolean),
      pos:s.pos.map((p,i)=>i===me||finish?p:null),
      log:s.log.map(row=>row.map((event,i)=>{
        if(i===me||event.move===undefined)return event;
        return event.scan?{move:event.move,scan:true}:{move:event.move};
      }))};
  }
  return {start,view,mapSize};
})();
if(typeof module!=='undefined')module.exports=Captain;

Captain.moves=w=>[-w-1,-w,1-w,-1,0,1,w-1,w,w+1];
Captain.distance=(a,b,w)=>Math.abs(a%w-b%w)+Math.abs(Math.floor(a/w)-Math.floor(b/w));
Captain.near=(a,b,w)=>Math.abs(a%w-b%w)<=1&&Math.abs(Math.floor(a/w)-Math.floor(b/w))<=1;
Captain.legal=(p,d,w)=>Number.isInteger(d)&&p+d>=0&&p+d<w*w&&Captain.near(p,p+d,w);
Captain.submit=function(s,i,data){
  const {round,move,target,scan=false}=data||{};
  if(s.finish||!s.hp[i]||s.orders[i]||s.round!==round||!Captain.legal(s.pos[i],move,s.size)
    ||!Number.isInteger(target)||typeof scan!=='boolean'||target<0||target>=s.size*s.size)throw Error('请重新确认航向和目标');
  s.orders[i]={move,target,scan};
  if(s.orders.some((o,j)=>!o&&s.hp[j]))return;
  s.pos=s.pos.map((p,j)=>p+(s.orders[j]?.move||0));
  const damage=s.hp.map(()=>0);
  s.log.unshift(s.orders.map((o,j)=>{
    if(!o)return {};
    if(s.round%3===0)o.move=null;
    if(o.scan){
      const contacts=s.pos.filter((p,k)=>k!==j&&s.hp[k]&&Captain.near(p,o.target,s.size));
      return {...o,echo:[...new Set(contacts)].sort((a,b)=>a-b)};
    }
    const hit=[];
    s.pos.forEach((p,k)=>{
      if(j===k||!s.hp[k])return;
      const loss=Math.max(0,2-Captain.distance(p,o.target,s.size));
      damage[k]+=loss;
      if(loss)hit.push([k,loss]);
    });
    return {...o,hit};
  }));
  s.hp=s.hp.map((h,j)=>Math.max(0,h-damage[j]));
  s.orders.fill(null);
  const best=Math.max(...s.hp);
  if(s.hp.filter(Boolean).length<=1||s.round===16){
    s.finish=!best?'全舰沉没 · 平局':s.hp.filter(h=>h===best).length>1?'耐久并列 · 平局':(s.hp.indexOf(best)+1)+' 号舰获胜';
  }else s.round++;
};

// A contact is a location, never a seat or a persistent track.
Captain.track=v=>v.log[0]?.[v.me].echo||[];
Captain.bot=function(v){
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  const {size:w,me,round}=v;
  const move=pick(Captain.moves(w).filter(d=>Captain.legal(v.pos[me],d,w)));
  const seen=Captain.track(v);
  if(seen.length)return {move,target:pick(seen),scan:false,round};
  const last=v.log[0]?.[me];
  const centers=[];
  for(let y=1;y<w-1;y++)for(let x=1;x<w-1;x++){
    const p=y*w+x;
    if(!last?.scan||last.target!==p)centers.push(p);
  }
  return {move,target:pick(centers),scan:true,round};
};
