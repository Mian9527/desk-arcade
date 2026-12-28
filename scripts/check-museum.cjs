'use strict';
// Independent cross-check: read the same text as a player. This routine does
// not read hidden facts, RNG state, the production solver or the answer key.
const assert=require('node:assert/strict');
const E=require('../release/public/museum/engine.js');
const times=text=>[...text.matchAll(/(19|20):(\d{2})/g)].map(([,h,m])=>(Number(h)-20)*60+Number(m));
function oracle(publicView,records){
  const v=publicView,sites=E.rooms;
  const dist=v.travel.map((_,r)=>v.travel.map((_,q)=>r===q?0:Infinity));
  for(let i=1;i<6;i++){
    const j=i===5?1:0;
    dist[i][j]=dist[j][i]=i===5?1:v.travel[i];
  }
  for(let m=0;m<6;m++)for(let a=0;a<6;a++)for(let b=0;b<6;b++)
    dist[a][b]=Math.min(dist[a][b],dist[a][m]+dist[m][b]);
  const observations=[],cards=[],registers=[],keys=[];
  const methods=[true,true,true];
  let raw,skew,receipt,delay;
  for(const {id,text} of records){
    const stamps=times(text);
    if(id==='A1')raw=stamps[0];
    if(id==='A6'){
      skew=stamps[1]-stamps[0];
      assert.equal(stamps[3]-stamps[2],skew);
    }
    if(id==='B3')receipt=stamps[0];
    if(id==='B5')delay=Number(text.match(/整整 (\d+) 分钟/)[1]);
    const method=['B2','C1','C2'].indexOf(id);
    if(method>=0){
      const success=[/记录共 1 次/,/变为 128/,/已裂开/][method].test(text);
      for(let i=0;i<3;i++)if((i===method)!==success)methods[i]=false;
    }
    if(/^(A[345]|C5|D[1234])$/.test(id)){
      const r=sites.findIndex(n=>text.includes('在'+n)||text.includes('位于'+n));
      const p=v.people.findIndex(x=>text.includes(x.name));
      assert.ok(r>0&&p>=0&&stamps.length===1,'本人记录无法识别');
      observations.push([p,stamps[0],r]);
    }
    if((id==='A2'||id==='B1')&&/放行|入厅记录/.test(text))cards.push(text.match(/(\d+) 号/)[1]);
    if(/名单/.test(text)&&/^C/.test(id))
      registers.push(new Map([...text.matchAll(/卡 (\d+) 号 · ([^。]+)/g)].map(m=>[m[1],m[2].split('、')])));
    if(['A2','B4'].includes(id)&&text.includes('腕'))keys.push(stamps);
  }
  const out=[];
  for(let minute=0;minute<=14;minute++){
    if(raw!=null&&skew!=null&&minute+skew!==raw)continue;
    if(receipt!=null&&(minute>=receipt||minute<receipt-3||delay!=null&&receipt-minute!==delay))continue;
    for(let who=0;who<4;who++){
      if(cards.some(k=>registers.some(m=>!m.get(k).includes(v.people[who].name))))continue;
      const known=observations.filter(o=>o[0]===who).map(([,t,r])=>[t,r]);
      for(let how=0;how<3;how++){
        if(!methods[how])continue;
        const legs=[[minute,0],...known];
        if(how===1){
          if(keys.some(([a,b])=>!(a<minute&&minute<b)))continue;
          for(const pair of keys)for(const t of pair)legs.push([t,5]);
        }
        legs.sort((a,b)=>a[0]-b[0]);
        if(legs.every(([t,r],i)=>!i||t-legs[i-1][0]>=dist[legs[i-1][1]][r]))
          out.push({who,when:minute,how});
      }
    }
  }
  return {out,dist,observations,keys};
}
function check(s){
  const v=E.view(s),copy=s.items.map(({id,text})=>({id,text}));
  const {out,dist,observations,keys}=oracle(v,copy);
  assert.deepEqual(out,[s.truth],'原始证据无法唯一确定真相');
  const stamps=id=>times(copy.find(i=>i.id===id).text);
  const film=stamps('A1'),refs=stamps('A6');
  assert.equal(film.length,1);assert.equal(refs.length,4);
  assert.equal(film[0]-s.truth.when,refs[1]-refs[0],'银厅录像与报时不符');
  assert.equal(refs[3]-refs[2],refs[1]-refs[0],'银厅时差不恒定');
  assert.equal(stamps('B3')[0]-s.truth.when,
    Number(copy.find(i=>i.id==='B5').text.match(/整整 (\d+) 分钟/)[1]),'回执与队列不符');
  for(const path of s.paths){
    assert.equal(path[0][0],0);
    for(let j=1;j<path.length;j++){
      const [a,r]=path[j-1],[b,q]=path[j];
      assert.ok(b>a&&b<=14&&(r===q||b-a===dist[r][q]),'路线时间不符');
    }
  }
  const present=(who,minute,r)=>{
    const path=s.paths[who],i=path.findLastIndex(([m])=>m<=minute);
    const [at,room]=path[i];
    assert.ok(room===r&&(minute===at||!path[i+1]||path[i+1][1]===room),'记录和路线不符');
  };
  observations.forEach(args=>present(...args));
  present(s.truth.who,s.truth.when,0);
  if(keys.length){
    assert.equal(s.keyKeeper===s.truth.who,s.truth.how===1);
    for(const pair of keys)pair.forEach(t=>present(s.keyKeeper,t,5));
  }
  assert.ok(s.events.every(([t,r],i)=>t>=0&&t<15&&E.rooms[r]&&(!i||t>s.events[i-1][0])));
  const paths=E.routes(s);
  const eligible=paths.filter(p=>p.cost<=v.budget);
  const first=eligible.find(a=>eligible.some(b=>b.ids.every(k=>!a.ids.includes(k))));
  const other=first&&eligible.find(b=>b.ids.every(k=>!first.ids.includes(k)));
  assert.ok(other,'未找到两条完全分开的取证路线');
  for(const p of new Set([paths[0],first,other])){
    const have=new Set(),chosen=[];let cost=0;
    for(const id of p.ids){
      const item=v.items.find(x=>x.id===id);
      assert.ok(!have.has(id)&&(!item.needs.length||item.needs.some(k=>have.has(k))));
      have.add(id);cost+=item.cost;
      chosen.push(copy.find(x=>x.id===id));
    }
    assert.ok(cost<=v.budget&&cost===p.cost,'路线超出预算');
    assert.deepEqual(oracle(v,chosen).out,out,'最小路线不足以证明');
  }
  // Even after spending the budget on distractions, every original can
  // be acquired. Check prerequisites separately from the scoring engine.
  const pending=[...v.items],paid=new Set();
  while(pending.length){
    const i=pending.findLastIndex(item=>!item.needs.length||item.needs.some(id=>paid.has(id)));
    assert.ok(i>=0,'追问前置形成死局');
    paid.add(pending.splice(i,1)[0].id);
  }
  return {cost:paths[0].cost,alternatives:paths.length};
}
function sweep(count){
  const totals={count,accepted:0,byStructure:{},byCost:{},byPerson:[0,0,0,0],byMethod:[0,0,0],minProofs:Infinity,rejected:{}};
  for(let seed=1;seed<=count;seed++){
    try{
      const s=E.create('night',seed,'expert');
      const {cost,alternatives}=check(s),type=s.title.split(' ')[0];
      totals.minProofs=Math.min(totals.minProofs,alternatives);
      totals.byStructure[type]=(totals.byStructure[type]||0)+1;
      totals.byCost[cost]=(totals.byCost[cost]||0)+1;
      totals.byPerson[s.truth.who]++;totals.byMethod[s.truth.how]++;
      totals.accepted++;
    }catch(e){
      const reason=e.message.split('\n')[0];
      const bucket=totals.rejected[reason]??={count:0,example:seed};
      bucket.count++;
    }
  }
  return totals;
}
if(require.main===module){
  const count=Number(process.argv[2]||10000);
  assert.ok(Number.isSafeInteger(count)&&count>0);
  const totals=sweep(count);
  console.log(JSON.stringify(totals,null,2));
  if(totals.accepted!==count)process.exitCode=1;
}
module.exports={oracle,check,sweep};
