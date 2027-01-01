'use strict'
// Independent headless experiments. All amounts in game currency.
globalThis.Rail=(()=>{
const assert=x=>{if(!x)throw Error('操作不符合规则')}
const P=[0,1,2,3],arr=f=>P.map(f),sum=a=>a.reduce((x,y)=>x+y,0)
const E=[]
for(let i=0;i<12;i++){if(i%4<3)E.push([i,i+1]);if(i<8)E.push([i,i+4])}
const bit=i=>1<<i, nodes=E.map(([a,b])=>bit(a)|bit(b))
const starts=[0,4,14,16], places=Array.from({length:12},(_,i)=>i)
const distance=(a,b)=>Math.abs(a%4-b%4)+Math.abs((a>>2)-(b>>2))
const graph=new Map()
function net(m,fast=0){
 const key=m*131072+fast
 if(graph.has(key))return graph.get(key)
 let n=0,d=new Uint8Array(144).fill(99),size=0
 for(let i=0;i<12;i++)d[i*13]=0
 E.forEach(([a,b],i)=>{if(m&bit(i)){n|=nodes[i];d[a*12+b]=d[b*12+a]=(fast&bit(i))?1:2;size++}})
 for(let k=0;k<12;k++)for(let i=0;i<12;i++)if(d[i*12+k]<99)for(let j=0;j<12;j++)d[i*12+j]=Math.min(d[i*12+j],d[i*12+k]+d[k*12+j])
 let v={n,d,size};graph.set(key,v);return v
}
// Maintain original streams for exact matches. Separate streams for new mechanisms.
function random(seed,salt=0){
 let s=Math.imul(seed,2654435761)^salt
 return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
}
function wave(seed,salt){
 let s=seed^salt
 return ()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,s|1)
 t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}
}
function pick(a,r){return a.splice(Math.floor(r()*a.length),1)[0]}
function world(seed,cfg){
 const rand=cfg.fresh?wave(seed,0x583241):random(seed),r=n=>Math.floor(rand()*n)
 let sh=()=>{let a=P.slice();for(let i=3;i;i--){let j=r(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
 let init=sh().map(i=>bit(starts[i])),costs=E.map(()=>6+r(4)*3)
 const orders=[]
 function add(t,a,b){orders.push({t,end:t+2+r(3),k:a*12+b,v:12*(1+r(2))})}
 for(let i of starts)add(0,...E[i])
 for(let t=0;t<8;t++)for(let j=0;j<6;j++){
  let a=r(12),b=r(12);if(a===b||distance(a,b)>3){j--;continue}add(t,a,b)
 }
 const lot=Array.from({length:8},sh),noise=Array.from({length:8},()=>arr(()=>arr(()=>rand())))
 const rc=cfg.fresh?wave(seed,0x7b9c42):random(seed,0x7943abcd),a=places.slice()
 const city=Array.from({length:3},()=>pick(a,rc))
 const rs=wave(seed,0xf8549123),rm=wave(seed,0x9812e4),b=places.slice()
 const initial=places.map(()=>cfg.cap==='var'?4+Math.floor(rs()*5):cfg.cap)
 const mines=Array.from({length:cfg.mines},()=>pick(b,rm))
 const stockoff=wave(seed,0x43312c),player=Math.floor(stockoff()*4)
 const rem=P.filter(i=>i!==player),draw=wave(seed,0x12345678),order=[player]
 while(rem.length)order.push(pick(rem,draw))
 return {order,seed,init,costs,orders,lot,noise,city,initial,mines,player}
}
function newOrders(w,cfg){
 const extra=[]
 // Orders for the same round draw the same destination and origin across volume tests.
 for(let t=4;t<8;t++){
  const rnd=wave(w.seed,0x1bd300+t)
  let destinations=w.city.slice()
  for(let i=0;i<cfg.cityOrders;i++){
   if(!destinations.length)destinations=w.city.slice()
   const b=pick(destinations,rnd), a=pick(places.filter(a=>a!==b&&distance(a,b)<=2),rnd)
   extra.push({t,end:t+cfg.duration,k:a*12+b,v:cfg.fare,kind:'city'})
  }
  if(t>=5)for(let i=0;i<cfg.exports;i++){
   const rn=wave(w.seed,0xfe0200+t*19+i)
   const b=pick([0,3,8,11],rn),a=pick(places.filter(a=>a!==b&&distance(a,b)<=2),rn)
   extra.push({t,end:t+1,k:a*12+b,v:cfg.exportFare,kind:'export'})
  }
 }
 return extra
}
const schedules={4:[1,3,5],5:[1,3,5,6],6:[1,2,3,5,6]}
function play(w,rot,cfg,trace){
 const N=cfg.shares,q=cfg.ratio?N/cfg.ratio:1.5*N,release=cfg.schedule||schedules[N]
 const special=w.player,eps=cfg.moneySafe?1e-7:0
 const profile=P.slice(),profileRng=wave(w.seed,0x66a5cc)
 for(let k=3;k>0;k--){let j=Math.floor(profileRng()*(k+1));[profile[k],profile[j]]=[profile[j],profile[k]]}
 let policies=arr(()=>cfg.defaultStyle||'normal'),style=i=>policies[i]
 let stock=w.initial.slice(),revive=places.map(()=>-1)
 const m=w.init.slice(),cash=arr(()=>cfg.funds??60),bank=arr(()=>cfg.capital??30),h=arr(i=>arr(j=>+(i===j))),boss=P.slice(),sold=arr(()=>1)
 const orders=w.orders.concat(newOrders(w,cfg)),income=[],loads=[],links=[],transfers=[],rivals=[],pass=[],mature=[],stockCount=[]
 let guaranteed=0,finalDeals=0,finalLoss=0,finalGain=0,salesCount=0,tripLoss=0,tripWin=0;let fees=0,spent=0,paid=0,mid,midBoss,maintenance=0,changes=0,secondary=0,trades=0,contested=0,back=0
 let prev=arr(()=>0),last=arr(()=>0),div=arr(()=>0)
 let extraIncome=0,unmet=0,expired=0,sameRound=0,roundTrips=0,profitable=0,held=arr(()=>arr(()=>[])),midCash,midDiv,midStock
 let marks=()=>arr(i=>cash[i]+sum(arr(c=>h[i][c]*(bank[c]/N+(last[c]+prev[c])/q))))
 const traffic=places.map(()=>0)
 const xLast=arr(()=>-99),xQuote=(count)=>count?(cfg.second??cfg.xPrice):cfg.xPrice
 const diag={offers:0,secondOffers:0,want:0,want2:0,pass2:0,forced:0,ordinary:0,firstBuilt:0,companyFull:0,closed:0,orgPass:0,fastT:arr(()=>[]),acts:[],remaining:[],secondProf:0,secondPaid:0,idleX:0,entry:0,lock:0,obsOp:0,obsPick:0,usedLate:0}
 diag.test=Array(21).fill(0)
 const fast=arr(()=>0),xCount=arr(()=>0)
 let rt={express:0,earned:0,fastCapture:0,taken:0,split:0,alternatives:0,served:0,opps:0,block:0,profitable:0,choice:0,action:0,canSteal:0,change:0,changesWithChoice:0,move:0,onMove:0,willBuild:0,common:0,late:0,byTurn:[]}
 diag.more=Array(45).fill(0)
 const firstOpportunity=arr(()=>false)
 const expressStats=diag.more
 let prior=new Map(),companyTenure=arr(()=>false)
 let tenure=arr(()=>-1),builtTerm=0,lateTerm=0,lateBuys=0,finalTurn=0
 const gated=new Set()
 if(cfg.gates){
  let pool=E.map((_,i)=>i).filter(i=>!starts.includes(i))
  const rand=wave(w.seed,0x636659)
  for(let i=0;i<cfg.gates;i++){
   let candidates=pool.filter(e=>!gated.has(e))
   if(cfg.safe)candidates=candidates.filter(e=>starts.every(z=>pool.filter(y=>!gated.has(y)&&e!==y&&nodes[z]&nodes[y]).length>=1))
   if(!candidates.length)break
   gated.add(pick(candidates,rand))
  }
 }
 for(let t=0;t<8;t++){
  // All players have the same public ranking information before bids.
  const now=marks()
  policies=arr(i=>{
   let base=cfg.defaultStyle||'normal'
   if(t>=4&&cfg.plan){
    const v=cfg.freezeRanks?mid:now
    if(v[i]>Math.max(...v.filter((_,j)=>i!==j))+1e-6)base=cfg.plan[0]
    if(v[i]<Math.min(...v.filter((_,j)=>i!==j))-1e-6)base=cfg.plan[1]
   }
   if(cfg.lineup)base=cfg.lineup[(i-special+4)%4]
   if(i===special&&cfg.strategy!=='normal')return cfg.strategy
   return base
  })
  const seating=cfg.lottery?w.lot[t].slice():P.map(j=>(j+t)%4)
  let rank=i=>seating.indexOf((i+rot)%4)
  const choices=arr(i=>{
   if(w.order.indexOf(i)<cfg.high)return [0.98,1]
   if(cfg.bands){
    const idx=cfg.switch?Math.floor(wave(w.seed,0x991432+t*4+i)()*cfg.bands.length):profile[i]
    return cfg.bands[idx]
   }
   return cfg.band
  })
  for(let a of places){
   if(t===4&&w.mines.includes(a))stock[a]+=cfg.newSupply
   if(t===revive[a]){stock[a]+=cfg.recover;revive[a]=-1}
  }
  // One-round public notice. Rank nodes by shipments completed before this planning round.
  if(cfg.regional&&t>=3&&t<=6&&(!cfg.sparse||t%2===1)){
   const rn=wave(w.seed,0x56ad13+t),lots=places.map(()=>rn())
   const score=a=>traffic[a]+lots[a]
   const dest=(cfg.regional==='city'?w.city:places).slice().sort((a,b)=>score(a)-score(b))
   for(let j=0;j<cfg.regionalCount;j++){
    const b=dest[j]
    const src=places.filter(a=>a!==b&&distance(a,b)<=2).sort((a,b)=>score(a)-score(b))
    const a=cfg.regional==='pair'?src[0]:cfg.regional==='near'?src.find(v=>distance(v,b)===1):pick(src,rn)
    orders.push({t:t+1,end:t+1+cfg.period,k:a*12+b,v:cfg.rate,kind:'regional'})
   }
  }
  const old=boss.slice(),personalFunds=cash.slice(),deals=[],bought=new Set(),issued=new Set()
  for(let k=0;k<orders.length;k++)orders[k].oid=k
  const adj=o=>({k:o.k,kind:o.kind,t:o.t,end:o.end,oid:o.oid,v:o.v+(o.kind!=='export'&&o.kind!=='regional'&&Math.max(t,o.t)>=4&&w.city.includes(o.k%12)?cfg.premium:0)})
  const available=o=>stock[o.k/12|0]>0||o.kind&&cfg.dedicated
  const supply=o=>o.kind&&cfg.dedicated?8:stock[o.k/12|0]
  const live=[],future=[]
  for(const o of orders){
   if(o.t<=t&&o.end>t&&available(o))live.push(adj(o))
   if(o.t===t+1&&(available(o)||(t===3&&w.mines.includes(o.k/12|0))))future.push(adj(o))
  }
  let used=m.reduce((a,b)=>a|b),D=m.map((x,c)=>net(x,fast[c]).d)
  const oldUsed=used,fastUsed=fast.reduce((a,b)=>a|b)
  const allowed=arr(c=>t-xLast[c]>(cfg.wait??0)&&(!xCount[c]||((t>=(cfg.stage??0))&&(net(m[c],fast[c]).size-xCount[c]>=(cfg.stations??1)))))
  const express=(c,e)=>allowed[c]&&!!(oldUsed&bit(e))&&cfg.xMax>0&&xCount[c]<cfg.xMax&&t>=cfg.xStart&&!(m[c]&bit(e))&&!(fastUsed&bit(e))
  // Compute all fees from the public, pre-build snapshot. No same-turn actions enter the quote.
  const prices=arr(c=>E.map((_,e)=>{
   if(!express(c,e)||!(net(m[c],fast[c]).n&nodes[e]))return -1
   if(!cfg.spur||t<(cfg.spurStart??0)||(!xCount[c]&&!cfg.both))return xQuote(xCount[c])
   const g=net(m[c]|bit(e),fast[c]|bit(e)),known=live.some(o=>{
    const before=prior.get(o.oid)
    if(!before||before.car.includes(c))return false
    return g.d[o.k]<before.min
   })
   return known?(cfg.offerPrice??cfg.xPrice):cfg.spur
  }))
  let made=arr(()=>-1),newCost=arr(()=>0),gross=arr(()=>0)
  const options=arr(()=>[])
  const allPlan=live.concat(future)
  const forecasts=[]
  if(cfg.forward){
   const inv=stock.slice()
   for(let u=t;u<=Math.min(t+1,7);u++){
    if(u>t)for(let a of places){
     if(u===4&&w.mines.includes(a))inv[a]+=cfg.newSupply
     if(u===revive[a])inv[a]+=cfg.recover
    }
    const rec=[0,0,0,0]
    for(let o of orders){
     if(o.t>u||o.end<=u)continue
     const a=o.k/12|0,k=o.k
     const m0=Math.min(D[0][k],D[1][k],D[2][k],D[3][k])
     if(m0===99)continue
     if(!(o.kind&&cfg.dedicated)){
      if(!inv[a])continue
      inv[a]--
     }
     if(!o.v)continue
     const v=o.v+(o.kind!=='export'&&o.kind!=='regional'&&u>=4&&w.city.includes(k%12)?cfg.premium:0)
     let n=0
     for(let j=0;j<4;j++)if(D[j][k]===m0)n++
     for(let j=0;j<4;j++)if(D[j][k]===m0)rec[j]+=(o.v/n)*v/o.v
    }
    forecasts.push(rec)
   }
  }
  const best=arr(c=>{
   let own=net(m[c],fast[c]),pick=-1,score=0
   function flow(d,o){let len=d[o.k];if(len===99)return 0;let n=1
    for(let j=0;j<4;j++)if(j!==c){const dl=D[j][o.k];if(dl<len)return 0;if(dl===len)n++}return o.v/n}
   let base=0
   if(cfg.forward!=='both')for(const o of live)base+=flow(own.d,o)*Math.min(8-t,o.end-t,supply(o))
   let gain=0
   const planning=allPlan
   E.forEach(([a,b],e)=>{
    if(t<4&&((cfg.limit&&own.size>=1+cfg.limit)||gated.has(e)))return
    const quick=express(c,e),charge=quick?prices[c][e]:w.costs[e]
    if((used&bit(e)&&!quick)||!(own.n&nodes[e])||charge>bank[c]+eps)return
    if(charge>bank[c])expressStats[35]++
    let g=net(m[c]|bit(e),fast[c]|(quick?bit(e):0)),v=-charge-cfg.cost*(8-t),pot=0
    let harm=[0,0,0,0],steal=false
    for(let o of planning){
     let capacity=supply(o)
     if(o.t===4&&t===3&&w.mines.includes(o.k/12|0)&&!(o.kind&&cfg.dedicated))capacity+=cfg.newSupply
     let dt=Math.min(Math.min(8,o.end)-Math.max(t,o.t),capacity)
     if(dt<=0)continue
     let delta=(flow(g.d,o)-flow(own.d,o))*dt
     if(delta>0){
      const k=o.k
      const oldDist=Math.min(D[0][k],D[1][k],D[2][k],D[3][k])
      if(oldDist<99){
       let n=0
       for(let j=0;j<4;j++)if(j!==c&&D[j][k]===oldDist)n++
       if(n&&g.d[k]<oldDist)steal=true
       for(let j=0;j<4;j++)if(j!==c&&D[j][k]===oldDist)harm[j]+=delta/n
      }
     }
     v+=delta
     if(!(own.n&bit(o.k%12))&&(g.n&bit(o.k%12))||!(own.n&bit(o.k/12|0))&&(g.n&bit(o.k/12|0)))pot+=1.6*(7-t)/7
    }
    options[c].push({e,score:v+pot,harm,steal,quick})
    if(v+pot>score){score=v+pot;pick=e;gain=v+charge}
   })
   const value=Math.max(0,bank[c]-cfg.cost*own.size*(8-t))/N+base/q+gain/(2*N)+(prev[c]+last[c])/(3*N)
   if(!cfg.forward)return {pick,value,forward:value}
   // Forecast only from published orders on already open routes. No rival private data.
   const receipts=forecasts.map(x=>x[c])
   let capital=bank[c],ret=0
   for(let r of receipts){
    capital=Math.max(0,capital+r*(1-Math.min(N,sold[c]+.5)/q)-cfg.cost*own.size)
    ret+=r/q
   }
   const futureIncome=t>=6?((t===7?last[c]:receipts[0])+receipts.at(-1))/q:(receipts[0]+receipts[1]+prev[c]+last[c])/(2*q)
   const forward=Math.max(0,capital/N+ret+futureIncome+score/(2*N))
   return {pick,value:cfg.forward==='both'?forward:value,forward}
  })
  // Conservative lower bound, ignoring all future operating income.
  const bottom=arr(c=>{
   const open=E.map((_,i)=>i).filter(i=>!(used&bit(i))&&(t<7||((net(m[c],fast[c]).n&nodes[i])&&w.costs[i]<=bank[c]+eps)))
   let extra=0
   if(cfg.xMax){
    extra=Math.min(cfg.xMax-xCount[c],8-Math.max(t,cfg.xStart))
    if(t===7&&!prices[c].some(p=>p>=0&&bank[c]+eps>=p))extra=0
   }
   const budget=open.map(i=>w.costs[i]).concat(Array.from({length:extra},(_,i)=>t===7?Math.max(...prices[c].filter(p=>p<=bank[c]+eps)):Math.max(xQuote(xCount[c]+i),cfg.spur??0))).sort((a,b)=>b-a).slice(0,8-t)
   let yearly=0
   for(let y=1;y<=8-t;y++)yearly+=cfg.cost*(net(m[c],fast[c]).size+Math.min(y,open.length+extra))
   return Math.max(0,bank[c]-sum(budget)-yearly)/N+(t===7?last[c]/q:0)
  })
  const rawReserve=c=>cfg.guard==='book'?Math.ceil(bank[c]/N+(t===7?last[c]/q:0)-1e-7):cfg.guard==='min'?Math.ceil(bottom[c]-1e-7):0
  const reserve=c=>{
   let floor=rawReserve(c)
   if(t>=(cfg.floorStart??4)&&cfg.bookFloor)floor=Math.max(floor,Math.ceil(cfg.bookFloor*(bank[c]/N+(last[c]+prev[c])/q)-1e-7))
   if(t>=(cfg.floorStart??4)&&cfg.forecastFloor)floor=Math.max(floor,Math.ceil(cfg.forecastFloor*best[c].value-1e-7))
   return floor
  }
  const cap=1+release.filter(x=>t>=x).length
  const buyOK=(i,c,secondary)=>{
   switch(style(i)){
    case 'idle':case 'auto':return h[i][c]===0
    case 'spread':case 'mix':return h[i][c]<=Math.min(...P.filter(j=>secondary?!issued.has(j):sold[j]<cap).map(j=>h[i][j]))
    case 'focus':return c===i||h[i][i]>=Math.ceil(N/2)
    default:return true
   }
  }
  const canSell=i=>!['auto','idle','spread','hold'].includes(style(i))
  let bids=arr(()=>[]),alternates=arr(()=>[]),secondBids=arr(()=>[])
  const heldN=arr(i=>sum(h[i]))
  const deep=i=>t>=(cfg.early??4)&&t<(cfg.stop??8)&&(
    cfg.condition==='noMoneyLimit'||
    cfg.condition==='liquid'&&cash[i]>=cfg.level||
    cfg.condition==='thin'&&heldN[i]<=cfg.level||
    cfg.condition==='lag'&&now[i]<Math.max(...now)*(1-cfg.level)||
    cfg.condition==='short'&&now[i]<Math.min(...now.filter((_,k)=>k!==i))-1e-6||
    cfg.condition==='flex'&&cash[i]/now[i]>=cfg.level||
    cfg.condition==='need'&&heldN[i]===Math.min(...heldN)||
    cfg.condition==='unprotected'&&!boss.includes(i)
  )
  const pushes=arr(i=>(
   i===special&&cfg.probePolicy&&t>=(cfg.early??4)&&t<(cfg.stop??8)
    ? cfg.probePolicy==='always'
    : deep(i)&&(!cfg.probe||i===special)&&(!cfg.relaxProbe||i!==special)
  ))
  for(let i of P)if(pushes[i])expressStats[23]++
  const minimum=cfg.catchShares??0

  for(let i of P){
   let max=0,tar=-1,bid=0
   const alt=i===special&&cfg.deviate&&t>=(cfg.deviate.start??4)?cfg.deviate:null
   const push=cfg.post&&t>=4&&(
    cfg.post.trigger==='all'||
    cfg.post.trigger==='thin'&&heldN[i]<=cfg.post.level||
    cfg.post.trigger==='lag'&&now[i]<(1-cfg.post.level)*Math.max(...now)||
    cfg.post.trigger==='short'&&now[i]<Math.min(...now.filter((_,j)=>j!==i))-1e-6||
    cfg.post.trigger==='cash'&&cash[i]>=cfg.post.level*now[i])
   const aggressive=cfg.post&&t>=4&&(i===special&&cfg.forcePost?cfg.forcePost==='always':push)
   if(aggressive){
    expressStats[42]++
    if(mid[i]===Math.max(...mid))expressStats[43]++
    if(mid[i]===Math.min(...mid))expressStats[44]++
   }
   const policy=alt||(aggressive?{...cfg,...cfg.post}:cfg)
   const press=alt?alt.enabled!==false:pushes[i]
   for(let c of P){
    if(t>=(cfg.shut??8)||sold[c]>=cap||!buyOK(i,c,false))continue
    const tac=style(i)
    const adj=tac==='bold'?.12:tac==='cautious'?-.12:0
    let val=best[c].value
    const range=choices[i]
    const amt=range?range[0]+(range[1]-range[0])*w.noise[t][i][c]:(cfg.issue??.64)+adj+.22*w.noise[t][i][c]
    const challenge=h[i][c]===h[boss[c]][c]&&i!==boss[c]
    const defend=i===boss[c]&&P.some(j=>j!==i&&h[j][c]===h[i][c])
    let fraction=amt
    if(w.order.indexOf(i)>=cfg.high){
     if(challenge&&cfg.attack)fraction=Math.max(amt,cfg.attack)
     if(defend&&cfg.defend)fraction=Math.max(amt,cfg.defend)
     if(cfg.thin&&heldN[i]<=cfg.thin)fraction=Math.max(.99,fraction)
     if(cfg.minBid)fraction=Math.max(fraction,cfg.minBid)
    }
    let price=Math.max(5,Math.floor(val*fraction))
    if(cfg.riskBid&&t>=4&&heldN[i]<=minimum)price=Math.max(price,Math.floor(val*cfg.riskBid))
    let beforeCap=0,capped=false
    if(press){
     if(policy.raise)price=Math.max(price,Math.floor(val*policy.raise))
     if(policy.fixed)price=Math.floor(val*policy.fixed)
     beforeCap=price
     if(policy.afford&&price>cash[i]+1e-7){
      const liquid=Math.floor(cash[i]+1e-7)
      if(liquid+1e-6>=val*(policy.frac??0)){
       price=Math.max(5,liquid)
       capped=true
      }
     }
    }
    price=Math.max(price,reserve(c))
    if(price>cash[i]+1e-7||price>val)continue
    let score=val-price+(['auto','idle','spread','mix'].includes(style(i))?0:(h[i][c]===h[boss[c]][c]&&i!==boss[c]?2:0))
    if(defend&&cfg.shield)score+=cfg.shield
    if(cfg.rival&&P.some(j=>j!==boss[c]&&h[j][c]===h[boss[c]][c]))score+=cfg.rival
    if(challenge&&cfg.bonus)score+=cfg.bonus
    if(capped){
     expressStats[31]++
     if(policy.normalScore)score-=beforeCap-price
     if(policy.blend)score-=policy.blend*(beforeCap-price)
     if(policy.penalty)score*=Math.min(1,(price/Math.max(1,val))**policy.penalty)
    }
    if(press){
     if(policy.priority==='exposure')score+=h[i][c]*policy.bias
     if(policy.priority==='value')score+=val*policy.bias
     if(policy.priority==='founder'&&i===c)score+=policy.bias
     if(policy.priority==='holder'&&h[i][c])score+=policy.bias
     if(policy.priority==='owner'&&i===boss[c])score+=policy.bias
     if(policy.priority==='risk')score+=Math.max(0,val-bank[c]/N)*policy.bias
     if(policy.priority==='control'&&h[i][c]===h[boss[c]][c]&&boss[c]!==i)score+=policy.bias
    }
    if(t>=4&&cfg.lock&&now[i]>Math.max(...now.filter((v,j)=>i!==j))+1e-6&&boss[c]===i)score+=cfg.lock
    if(t>=4&&cfg.hold&&now[i]>Math.max(...now.filter((v,j)=>i!==j))+1e-6)score+=cfg.hold*h[i][c]
    if(tac==='home')score+=c===i?4:0
    if(tac==='grow')score+=2*h[i][c]
    if(tac==='diverse')score+=h[i][c]===0?4:0
    if(tac==='protect')score+=boss[c]===i?4:0
    if(tac==='contest')score+=i!==boss[c]&&h[i][c]+1>h[boss[c]][c]?6:0
    if(tac==='scout')score+=3*w.noise[t][i][c]
    if(cfg.backup!==undefined&&t>=cfg.backup&&score>0)alternates[i].push({c,i,bid:price,score})
    if(score>max){max=score;tar=c;bid=price}
   }
   if(tar>=0){
    const planned=bid, mode=w.order.indexOf(i)<cfg.ncut?cfg.mode:'base'
    const floor=Math.max(5,reserve(tar)),cap=Math.floor(Math.min(cash[i]+1e-7,best[tar].value))
    const important=h[i][tar]===h[boss[tar]][tar]&&(i!==boss[tar]||P.some(j=>j!==i&&h[j][tar]===h[i][tar]))
    if(cfg.margin!==undefined && w.order.indexOf(i)>=cfg.high){
     const part=cfg.margin+(important?-(cfg.important??1):0)+(cfg.step??0)*rank(i)
     const limit=Math.max(floor,Math.min(cap,Math.floor(best[tar].value)-Math.max(0,part)))
     bid=cfg.replace?limit:Math.max(limit,bid)
    }
    const orig=bid
    const active=!cfg.front||rank(i)<cfg.front
    if(active&&mode==='own')bid=Math.max(floor,bid-cfg.cut)
    if(active&&mode==='mark')bid=Math.max(floor,Math.min(cap,Math.floor(best[tar].value)-cfg.cut))
    if(active&&mode==='cash')bid=Math.max(floor,cap-cfg.cut)
    if(active&&mode==='steps')bid=Math.max(floor,Math.min(cap,Math.floor(best[tar].value)-Math.max(0,cfg.cut-rank(i))))
    assert(bid>=floor&&bid<=cash[i]+1e-7)
    if(i===special){diag.test[14]+=+(bid>orig);diag.test[15]+=+(bid<orig);diag.test[0]++;diag.test[1]+=+(orig!==bid);diag.test[2]+=+(orig-bid===3);diag.test[3]+=orig-bid}
    bids[tar].push({i,bid,orig,cap,floor,planned,important})
   }
  }
  const tieOrders=trace?arr(()=>null):null
  const users=P.slice(0,cfg.people),floor=arr(c=>Math.max(5,reserve(c))),routes=[],charges=[]
  const canPay=i=>Math.floor(cash[i]+eps)
  const state=(phase,player,suggest,extra={})=>({
    phase,player,key:[t,phase,player].join('-'),suggest,t,cash,bank,h,m,fast,stock,boss,old,cap,sold,last,prev,
    scores:marks(),book:arr(c=>bank[c]/N+(last[c]+prev[c])/q),seating,live,future,city:w.city,costs:w.costs,
    gated:[...gated],deals,bids:phase==='bid'?null:bids,tie:phase==='bid'?null:tieOrders,
    history:trace,values:best.map(x=>x.value),floor,...extra
  })
  const chosen=z=>Object.hasOwn(cfg.moves,z.key)
  const legal=(x,cs,max)=>assert(cs.includes(x.c)&&Number.isSafeInteger(x.p)&&x.p>=floor[x.c]&&x.p<=max)
  for(const i of users){
   const cs=P.filter(c=>sold[c]<cap&&floor[c]<=canPay(i))
   let hint={}
   for(const c of P)bids[c]=bids[c].filter(x=>{
    if(x.i!==i)return true
    if(cs.includes(c))hint={c,p:x.bid}
    return false
   })
   if(!cs.length)continue
   const z=state('bid',i,hint,{cs})
   if(!chosen(z))return z
   const a=cfg.moves[z.key]
   if(a.c!=null){legal(a,cs,canPay(i));bids[a.c].push({i,bid:a.p})}
  }
  let before=changes,precontest=contested
  for(let c of P){
   let a=bids[c].sort((x,y)=>y.bid-x.bid||rank(x.i)-rank(y.i));if(!a.length)continue
   const gap=Math.max(cfg.tolerance||0,Math.ceil(a[0].bid*(cfg.pct||0)/100))
   const floorBid=a[0].bid-gap
   const eligible=a.filter(x=>x.bid>=floorBid)
   let order=seating
   if(cfg.blind){
    order=P.slice()
    const draw=wave(w.seed,0x1a231ce1+t*4+c)
    for(let k=3;k>0;k--){const j=Math.floor(draw()*(k+1));[order[k],order[j]]=[order[j],order[k]]}
   }
   const tie=u=>order.indexOf((u+rot)%4)
   let {i,bid}=eligible.sort((x,y)=>tie(x.i)-tie(y.i))[0]
   if(trace)tieOrders[c]=order
   if(eligible.length>1)diag.test[16]++
   if(a[0].bid>bid)diag.test[17]++
   if(i===special){diag.test[18]+=bid;diag.test[19]+=+(a[0].bid>bid)}
   if(a.length>1&&a.some(z=>z.i!==boss[c]&&h[z.i][c]===h[boss[c]][c])&&a.some(z=>z.i===boss[c]))diag.test[20]+=+(eligible.some(z=>z.i===boss[c])&&eligible.some(z=>z.i!==boss[c]&&h[z.i][c]===h[boss[c]][c]))
   if(i===special){diag.test[4]++;diag.test[5]+=+(a.length>1);diag.test[6]+=+(a[0].bid-bid===3)}
   if(a.length>1)diag.test[7]++
   if(a.length>1&&h[i][c]+1>h[boss[c]][c]&&i!==boss[c]){
    diag.test[10]++;diag.test[11]+=+a.some(z=>z.i===boss[c])
   }
   if(a.some(z=>z.i===boss[c])&&a.some(z=>z.i!==boss[c]&&h[z.i][c]===h[boss[c]][c]))diag.test[12]++
   if(h[i][c]+1>h[boss[c]][c]&&a.length>1){diag.test[8]++;diag.test[9]+=+a.some(z=>z.i===boss[c])}
   bought.add(i);issued.add(c);deals.push([c,-1,i,bid]);cash[i]-=bid;const deposit=Math.floor(bid*(cfg.deposit??0));bank[c]+=deposit;paid+=bid-deposit;h[i][c]++;sold[c]++
   if(h[i][c]>h[boss[c]][c]){boss[c]=i;changes++;if(a.length>1)contested++}
  }
  // Conditional second preference is submitted with the original sealed bid; no feedback on rivals' bid amounts.
  if(cfg.backup!==undefined&&t>=cfg.backup){
   for(let i of P)if(!bought.has(i)){
    const order=alternates[i].slice().sort((a,b)=>b.score-a.score)
    if(order.length<2)continue
    const offer=cfg.anyFree?order.find(z=>!issued.has(z.c)):order[1]
    if(!offer||issued.has(offer.c))continue
    secondBids[offer.c].push({i,bid:offer.bid})
   }
   for(let c of P){
    const a=secondBids[c].sort((x,y)=>y.bid-x.bid||rank(x.i)-rank(y.i))
    if(!a.length)continue
    bids[c]=a
    const {i,bid}=a[0]
    assert(!issued.has(c)&&!bought.has(i)&&cash[i]+1e-7>=bid)
    bought.add(i);issued.add(c);deals.push([c,-1,i,bid]);cash[i]-=bid;paid+=bid;h[i][c]++;sold[c]++
    if(h[i][c]>h[boss[c]][c]){boss[c]=i;changes++;if(a.length>1)contested++}
    diag.more[0]++
    if(t>=4&&mid){
     if(mid[i]===Math.min(...mid))diag.more[1]++
     if(mid[i]===Math.max(...mid))diag.more[2]++
    }
   }
  }
  const quotes=[],marketOrders=[]
  if(t>=(cfg.startTrade??3)&&t<(cfg.close??cfg.shut??8)&&cfg.resale){
   const actions={}
   for(const i of users){
    const buy=P.filter(c=>!issued.has(c)&&!bought.has(i)&&canPay(i)>=floor[c]&&sold[c]>h[i][c])
    const sell=P.filter(c=>!issued.has(c)&&h[i][c])
    if(!buy.length&&!sell.length){actions[i]={};continue}
    const z=state('trade',i,{},{buy,sell})
    if(!chosen(z))return z
    const a=actions[i]=cfg.moves[z.key]
    if(a.buy)legal(a.buy,buy,canPay(i))
    if(a.sell)legal(a.sell,sell,99999)
    if(a.sell&&a.buy)assert(a.sell.c!==a.buy.c)
   }
   for(let c of P){
    if(issued.has(c)||cfg.once&&t%2===1)continue
    const valuations=arr(i=>best[c].forward*(.84+.32*w.noise[t][i][c]))
    for(let j of P)if(h[j][c]&&(!cfg.keep||heldN[j]>cfg.keep||t<4)&&canSell(j)&&!(style(j)==='focus'&&c===j)){
     let ask=Math.max(5,reserve(c),Math.ceil(Math.max(valuations[j],(cfg.floor??0)*best[c].forward)+(boss[c]===j?6:0)))
     if(actions[j]){
      if(actions[j].sell?.c!==c)continue
      ask=actions[j].sell.p
     }
     for(let i of P)if(i!==j&&!bought.has(i)&&buyOK(i,c,true)){
      const tender=(cfg.open||cfg.tender)&&i!==boss[c]&&h[i][c]+1>h[boss[c]][c]-(boss[c]===j?1:0)
      const offer=actions[i]?(actions[i].buy?.c===c?actions[i].buy.p:0):Math.floor(Math.min(cash[i],valuations[i]+(tender?(cfg.tender??cfg.control):(h[i][c]+1>h[boss[c]][c]&&i!==boss[c]?4:0))))
      marketOrders.push({i,j,c,offer,ask})
      if(offer>=ask)quotes.push({i,j,c,offer,ask})
     }
    }
   }
   quotes.sort((a,b)=>(b.offer-b.ask)-(a.offer-a.ask)||rank(a.i)-rank(b.i)||rank(a.j)-rank(b.j))
   let soldBy=new Set()
   for(let z of quotes){
    let {i,j,c,offer,ask}=z
    if(issued.has(c)||bought.has(i)||soldBy.has(j))continue
    let multi=quotes.some(x=>x.c===c&&x.j===j&&x.i!==i&&!bought.has(x.i))
    let price=cfg.open||cfg.resaleHigh?offer:Math.floor((offer+ask)/2)
    assert(i!==j&&cash[i]+1e-6>=price&&h[j][c]>0)
    cash[i]-=price;cash[j]+=price;h[i][c]++;h[j][c]--
    bought.add(i);issued.add(c);soldBy.add(j);trades++;deals.push([c,j,i,price])
    let max=Math.max(...h.map(x=>x[c]))
    if(h[boss[c]][c]<max){
     boss[c]=P.filter(k=>h[k][c]===max).sort((a,b)=>rank(a)-rank(b))[0]
     changes++;secondary++;if(multi){contested++;diag.test[13]++}
    }
   }
  }
  for(const [c,j,i,v] of deals){
   if(v<bottom[c]-1e-6)guaranteed++
   if(cfg.guard)assert(v>=bottom[c]-1e-6)
   salesCount++
   if(j>=0&&held[j][c].length){
    const [ts,ps,dv]=held[j][c].pop()
    if(t===ts)sameRound++
    if(t===ts+1){roundTrips++;if(v+dv<ps-1e-6)tripLoss++;if(v+dv>ps+1e-6)tripWin++;if(v>ps)profitable++}
   }
   held[i][c].push([t,v,0])
  }
  assert(!sameRound&&changes-before===P.filter(c=>old[c]!==boss[c]).length)
  if(t>=4)back+=changes-before
  for(const [c,j,i,v] of deals)if(j<0){
   if(t>=4){
    const mark=bank[c]/N+(last[c]+prev[c])/q
    if(v<.5*mark-1e-7)expressStats[36]++
    if(v<.5*best[c].value-1e-7)expressStats[37]++
    if(v<.5*best[c].value-1e-7&&bids[c].length===1)expressStats[38]++
    if(i===special&&v<.5*best[c].value-1e-7)expressStats[39]++
    if(v<.5*best[c].value-1e-7&&mid[i]===Math.min(...mid))expressStats[40]++
    expressStats[41]++
   }
   assert(v>=5&&v>=reserve(c)-1e-6)
   if(t>=4&&v===Math.floor(personalFunds[i]+1e-7)){
    expressStats[32]++
    if(mid[i]===Math.min(...mid))expressStats[33]++
    if(mid[i]===Math.max(...mid))expressStats[34]++
   }
  }
  if(t>=4)for(const [c,j,i,v] of deals){
   if(pushes[i])expressStats[24]++
   if(mid[i]===Math.min(...mid))diag.more[3]++
   if(mid[i]===Math.max(...mid))diag.more[4]++
  }
  if(t===7)finalTurn+=changes-before
  for(let c of P)if(boss[c]!==old[c])tenure[c]=t
  transfers.push(changes-before);rivals.push(contested-precontest)
  let nshort=0
  for(let c of P){
   let z=options[c],i=boss[c],move=old[c]!==i
   if(move){rt.move++;companyTenure[c]=true}
   if(z.length)rt.opps++
   if(z.some(o=>o.score>0))rt.profitable++
   if(z.filter(o=>o.score>0).length>=2)rt.choice++
   if(z.some(o=>o.steal))rt.canSteal++
   if(move&&z.length)rt.onMove++
   if(move&&z.filter(o=>o.score>0).length>=2)rt.changesWithChoice++
   const adjusted=o=>o.score-(h[i][0]*o.harm[0]+h[i][1]*o.harm[1]+h[i][2]*o.harm[2]+h[i][3]*o.harm[3])/h[i][c]
   let winner=-1,pts=0
   for(let o of z)if(adjusted(o)>pts){pts=adjusted(o);winner=o.e}
   if(winner!==best[c].pick){
    rt.change++;if(companyTenure[c])rt.late++
    if(cfg.personal==='all'||cfg.personal==='single'&&special===i)best[c].pick=winner
   }
   // Deviating players only change the actual construction decision after share trading.
   const strategy=(cfg.allBuild||i===special)?cfg.build:undefined
   let xf=-1,xs=-Infinity,nf=-1,ns=0
   for(const o of z){
    const val=adjusted(o)
    if(o.quick&&val>xs){xf=o.e;xs=val}
    if(!o.quick&&val>ns){nf=o.e;ns=val}
   }
   const deal=cfg.offerPrice??cfg.xPrice
   let bargain=-1,bargainV=-Infinity,fullprice=-1,fullpriceV=-Infinity
   for (let o of z)if(o.quick){
    if(prices[c][o.e]===deal){
     if(adjusted(o)>bargainV){bargain=o.e;bargainV=adjusted(o)}
    }else if(adjusted(o)>fullpriceV){fullprice=o.e;fullpriceV=adjusted(o)}
   }
   if(xf>=0){
    const planned=best[c].pick
    diag.offers++
    if(i===special)diag.obsOp++
    if(xCount[c])diag.secondOffers++
    if(strategy==='force'||(strategy==='positive'&&xs>0)||(strategy==='first'&&!xCount[c]&&xs>0)){
     if(best[c].pick!==xf)diag.forced++
     best[c].pick=xf
    }
    if(strategy==='never'||(strategy==='one'&&xCount[c])||(strategy==='wait'&&t<5)||(strategy==='cash'&&xs<10))best[c].pick=nf
    if(strategy==='cheap'&&bargain>=0)best[c].pick=bargain
    if(strategy==='discount')best[c].pick=bargainV>ns?bargain:nf
    if(strategy==='cheapAlways')best[c].pick=bargain>=0?bargain:nf
    if(strategy==='mustFirst'&&!xCount[c])best[c].pick=xf
    if(strategy==='neverFirstLate'&&!xCount[c]&&t>=6)best[c].pick=nf
    const chosen=best[c].pick
    const choseX=chosen!==-1&&prices[c][chosen]>0
    if(chosen!==planned)expressStats[7]++
    if(bargain>=0){
     expressStats[8]++
     if(choseX&&prices[c][chosen]===deal)expressStats[9]++
     if(choseX&&prices[c][chosen]!==deal)expressStats[10]++
     if(!choseX&&chosen!==-1)expressStats[11]++
    }
    if(fullprice>=0){
     expressStats[12]++
     if(choseX&&prices[c][chosen]!==deal)expressStats[13]++
    }
    if(!firstOpportunity[c]){
     firstOpportunity[c]=true;expressStats[14]++
     if(choseX)expressStats[15]++
    }
    if(xs>0&&ns>0){
     expressStats[16]++
     if(choseX)expressStats[17]++
    }
    if(xCount[c]&&xs>0){expressStats[18]++;if(!choseX)expressStats[19]++}
    if(i===special&&chosen!==planned)expressStats[20]++
    if(choseX){
     diag.want++;if(i===special)diag.obsPick++
     if(xCount[c])diag.want2++
    }else if(xCount[c]){
     diag.pass2++;if(best[c].pick!==-1)diag.orgPass++
    }
   }
   if(z.some(o=>o.harm.some(x=>x>0)))rt.common++
   if(best[c].pick>=0)rt.willBuild++
  }
  for(const i of users){
   const cs=P.filter(c=>boss[c]===i&&options[c].length)
   if(!cs.length)continue
   const z=state('build',i,Object.fromEntries(cs.map(c=>[c,best[c].pick])),{cs,options,prices})
   if(!chosen(z))return z
   const a=cfg.moves[z.key]
   for(const c of cs){
    assert(a[c]===-1||options[c].some(o=>o.e===a[c]))
    best[c].pick=a[c]
   }
  }
  const buildOrder=P.slice().sort((a,b)=>rank(boss[a])-rank(boss[b])||a-b)
  let built=0
  for(let c of buildOrder){
   let e=best[c].pick;if(e<0||style(boss[c])==='idle')continue
   const quick=express(c,e)
   if(quick?fast.some(x=>x&bit(e)):used&bit(e)){rt.block++;continue}
   if(tenure[c]>=0){
    builtTerm++;if(tenure[c]>=4)lateTerm++;tenure[c]=-1
   }
   assert(net(m[c],fast[c]).n&nodes[e]);const cost=quick?prices[c][e]:w.costs[e]
   if(quick){
    if(cost===(cfg.offerPrice??cfg.xPrice))expressStats[21]++
    else expressStats[22]++
    if(xCount[c]&&cfg.spur&&cost===(cfg.offerPrice??cfg.xPrice))diag.more[5]++
    if(xCount[c]&&cfg.spur&&cost===cfg.spur)diag.more[6]++
    assert(cost>0);xLast[c]=t;diag.fastT[c].push(t);fast[c]|=bit(e);xCount[c]++;rt.express++}
   made[c]=e;newCost[c]=cost;bank[c]-=cost;if(eps&&bank[c]<0)bank[c]=0;spent+=cost;used|=bit(e);m[c]|=bit(e);built++
  }
  links.push(built)
  prev=last;last=arr(()=>0)
  let shipments=0,carriers=new Map()
  D=m.map((x,c)=>net(x,fast[c]).d)
  for(let o of live){
   let ds=[D[0][o.k],D[1][o.k],D[2][o.k],D[3][o.k]],min=Math.min(...ds)
   if(min===99){unmet++;continue}
   if(!(o.kind&&cfg.dedicated)){
    let a=o.k/12|0;if(!stock[a])continue
    if(--stock[a]===0){expired++;if(cfg.recover)revive[a]=t+3}
   }
   let n=ds.filter(x=>x===min).length;fees+=o.v;shipments++
   const oid=o.oid,car=P.filter(j=>ds[j]===min),before=prior.get(oid)
   carriers.set(oid,{car,min});routes.push({...o,car,min})
   rt.served++
   if(ds.filter(x=>x!==99).length>1)rt.alternatives++
   if(n>1)rt.split++
   if(before&&min<before.min&&car.some(j=>!before.car.includes(j))&&before.car.some(j=>!car.includes(j))){
    rt.taken++;nshort++
    for(let j of car)if(!before.car.includes(j)){
     assert(made[j]>=0)
     gross[j]+=o.v/n
     if(fast[j]&bit(made[j]))rt.fastCapture++
    }
   }
   if(o.kind)extraIncome+=o.v;traffic[o.k/12|0]++;traffic[o.k%12]++
   for(let c of P)if(ds[c]===min)last[c]+=o.v/n
  }
  for(let c of P)if(made[c]>=0){
   if(fast[c]&bit(made[c])){
    if(xCount[c]===2){diag.secondProf+=Number(gross[c]>newCost[c]+cfg.cost*(8-t));diag.secondPaid+=Number(gross[c]>0)}
    if(!last[c])diag.idleX++
   }else diag.ordinary++
  }
  rt.earned+=P.filter(i=>gross[i]>newCost[i]+cfg.cost*(8-t)).length
  rt.byTurn.push(nshort);prior=carriers;rt.action+=built
  loads.push(shipments);income.push(sum(last));stockCount.push(stock.filter(x=>x>0).length)
  for(let c of P){
   bank[c]+=last[c]*(1-sold[c]/q)
   for(let i of P){let x=h[i][c]*last[c]/q;cash[i]+=x;div[i]+=x;for(let item of held[i][c])item[2]+=last[c]/q}
   let charge=Math.min(bank[c],cfg.cost*net(m[c],fast[c]).size);bank[c]-=charge;maintenance+=charge;charges.push(charge)
   assert(sold[c]<=cap&&sum(h.map(row=>row[c]))===sold[c]&&h[boss[c]][c]===Math.max(...h.map(row=>row[c])))
  }
  if(t===7)for(const [c,j,i,v] of deals){
   finalDeals++;const actual=bank[c]/N+(2*last[c]+prev[c])/q
   if(v>actual+1e-6)finalLoss++
   if(v<actual-1e-6)finalGain++
  }
  assert(Math.min(...cash,...bank,...stock)>-1e-6&&Math.abs(sum(cash)+sum(bank)+maintenance+spent+paid-4*((cfg.funds??60)+(cfg.capital??30))-fees)<1e-6)
  if(t>=4)for(let i of P){
   const atBottom=mid[i]===Math.min(...mid),atTop=mid[i]===Math.max(...mid)
   if(atBottom){
    expressStats[25]+=pushes[i]?1:0
    expressStats[26]+=bought.has(i)?1:0
    expressStats[27]+=bids.some(b=>b.some(a=>a.i===i))?1:0
   }
   if(atTop){
    expressStats[28]+=pushes[i]?1:0
    expressStats[29]+=bought.has(i)?1:0
    expressStats[30]+=bids.some(b=>b.some(a=>a.i===i))?1:0
   }
  }
  diag.acts.push(xCount.slice())
  if(t===3){midBoss=boss.slice();mid=marks();midCash=cash.slice();midDiv=div.slice();midStock=h.map(sum)}
  const z=state('report',0,true,{buildOrder,marketOrders,quotes,routes,charges,newCost,made,plans:best.map(x=>x.pick),dividend:arr(i=>sum(arr(c=>last[c]*h[i][c]/q)))})
  const {history,...copy}=z
  trace.push(structuredClone(copy))
  if(users.length&&!chosen(z))return z
 }
 return {phase:'final',end:marks(),history:trace}
}
const defaults={cap:4,mines:0,newSupply:4,recover:0,cityOrders:0,exports:0,duration:2,fare:24,premium:24,exportFare:60,dedicated:false,shares:4,cost:2,open:false,control:10,resale:true,strategy:'normal'}
const rules={...defaults,...{"recover": 2, "shares": 6, "forward": "both", "guard": "min", "gates": 3, "safe": true, "fresh": true, "lottery": true, "bands": [[0.64, 0.86], [0.76, 0.98], [0.92, 1], [0.98, 1]], "switch": true, "regional": "city", "rate": 24, "period": 1, "regionalCount": 1, "premium": 6, "cap": 6, "dedicated": true, "xStart": 3, "xMax": 2, "xPrice": 12, "personal": "all", "moneySafe": true, "spur": 30, "both": true, "condition": "noMoneyLimit", "level": null, "raise": null, "normalScore": true, "afford": true, "frac": 0.0, "early": 1, "post": {"trigger": "short", "level": 0.3, "raise": 0.98, "priority": "exposure", "bias": 4}, "tolerance": 3, "bonus": -0.5, "hold": 1.5, "funds": 57, "bookFloor": 0.5, "high": 0, "minBid": 0.91, "tender": 6, "rival": 1.5, "blind": true}}
function run(seed,people,moves){
 assert(Number.isInteger(seed)&&seed>0&&seed<1e9&&Number.isInteger(people)&&people>=0&&people<=4)
 return play(world(seed,rules),0,{...rules,people,moves},[])
}
return {run,E,net,rules}
})();
