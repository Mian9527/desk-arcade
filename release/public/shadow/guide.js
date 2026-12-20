'use strict';
const ShadowGuide=(E=>{
  // Full-contract routes, with a second set for the silent-glove tour modifier.
  const routes=[
    '0011000002114100111122222222','3410010011111444100003334442330333',
    '000013000011111111222224222','114430010031000033333331111111',
    '040000000333222243432223233','111001121011000000332330',
    '11110444000000000132422222111122',
    '1122220441401111124222322330333233','0000000022224422221111122222222',
    '003333220344432334141011010043110110003','11110000000033443332212200300333',
    '2222111122111411002222','333111444413242122333433324222',
    '40333304240400000200011411111112222'
  ];
  const quiet=['00110000411100111122222222','34100100111111310044003334232430333',routes[2],
    '1040100310000333433331111111','040000000333424222332223233',
    '111002244400111000000113342330',routes[6],routes[7],'0000000402222422221111122222222',
    '00333322034443233000041411121010110003',routes[10],routes[11],
    '3331111124232233343332222','000333322404000002002001114111411142222'];
  // Optional letter runs are deliberately independent of the gold seal contract.
  const mail=[
    '00110000441110c0111122222222','34100100111114100400333c2330333',
    '000000001112c011111422222222','33000014330440400011112c01111',
    '040000000333204242330c2222223233','00000111111411c11000332330',
    '111014101000033000424222211112c222','11211101141122222c232234430333233',
    '0000000022224422221111c122222222','0033332332343000011111101c10003',
    '3003330000001112c212200300333','1142c04240433242221111244211111002222',
    '33312c014113333003322333','4033330424040040000c2400114111111142222'
  ];
  const silentMail=[
    '0011000041110c01111222422222','341001001111110000333c2330333',mail[2],
    '3300003300000111142c01111','0400000003334242330c2222223233',
    '0000011111111c1100033420442330','111014440000000004424222411112c222',
    '11211101141122222c23223430333233','0000000402222422221111c122222222',
    '0033332443444323341410110100101c10003','430033300004141112200430c0333',
    mail[11],'33311113332c23332222222','0003333224040040000c2400111111411142222'
  ];
  const decode=code=>code==='c'?91:Number(code);
  function reference(s,letter=false){
    const options=letter?(s.kit===2?silentMail:mail):(s.kit===2?quiet:routes);
    return options[s.id];
  }
  function hint(run,letter=false){
    const s=run.s,m=E.maps[s.id];
    letter=E.isBook(s)&&(letter||s.mail);
    const ref=reference(s,letter);
    if(s.status!=='play')return null;
    if(run.log.legs.at(-1).actions.every((v,i)=>decode(ref[i])===v)){
      return {a:decode(ref[s.turn]),exact:true};
    }
    // Search a bounded set of continuations. A "route" is only returned if its
    // final beat has reached the exit. Keep tools and contracts optional.
    const plan=detour(s,m,letter);
    if(plan)return {a:plan[0],exact:false,plan};
    if(letter&&!s.mail)return {a:null,exact:false};
    const cost=distance(s,m,s.loot?m.exit:m.treasure);
    let best=Infinity,a=null;
    for(let i=0;i<6;i++){
      const t=E.act(s,i);
      if(!t||['caught','late'].includes(t.status))continue;
      let value=t.status==='win'?-100:cost[t.p]+t.hit*2+(i===5?0.6:0);
      if(t.open!==s.open&&cost[E.step(s.p,i)]<cost[s.p])value-=1;
      if(value<best){best=value;a=i}
    }
    return {a,exact:false};
  }
  function distance(s,m,goal){
    const cost=Array(81).fill(Infinity),q=[goal];
    cost[goal]=0;
    while(q.length){
      const p=q.shift();
      for(let d=0;d<4;d++){
        const n=E.step(m.grid[p]==='M'?E.mirror(s,p):p,d),v=cost[p]+(E.wall(s,p)?2:1);
        if(n>=0&&m.grid[n]!=='#'&&cost[n]>v){cost[n]=v;q.push(n)}
      }
    }
    return cost;
  }
  function detour(s,m,letter){
    let layer=[{state:s,plan:[]}];
    const cache=new Map();
    for(let n=s.turn;n<m.limit&&layer.length;n++){
      const next=new Map();
      for(const {state,plan} of layer){
        const moves=[0,1,2,3,4,5];
        if(letter&&!state.mail&&state.p===E.letter(state))moves.push(91);
        if(state.charges)moves.push(...(state.relic===0?[6,7,8,9]:[92]));
        for(const a of moves){
        const t=E.act(state,a);
        if(!t)continue;
        if(t.status==='win'&&(!letter||t.mail))return [...plan,a];
        if(t.status!=='play')continue;
        const to=goal=>{
          const id=t.open*81+goal;
          if(!cache.has(id))cache.set(id,distance(t,m,goal));
          return cache.get(id);
        };
        const out=to(m.exit),loot=to(m.treasure),p=t.p;
        let remaining=t.loot?out[p]:loot[p]+out[m.treasure];
        if(letter&&!t.mail){
          const pos=E.letter(t),stamp=to(pos);
          remaining=1+(t.loot?stamp[p]+out[pos]:Math.min(stamp[p]+loot[pos]+out[m.treasure],loot[p]+stamp[m.treasure]+out[pos]));
        }
        // Doors may be shared on both legs. Use this estimate only for ranking.
        const cost=remaining+t.heat*1.6+t.spent+(E.contract(t)?0:1)+(t.rank-t.charges)*.8;
        const k=[t.p,t.loot,t.open,t.mail,t.bloom,t.reverse,t.smoke,t.dark,t.charges,
          ...t.guards.map(g=>(g.i*4+g.d)*2+g.hold)].join();
        if(!next.has(k)||next.get(k).cost>cost)next.set(k,{cost,state:t,plan:[...plan,a]});
        }
      }
      layer=[...next.values()].sort((a,b)=>a.cost-b.cost).slice(0,18);
    }
    return null;
  }
  return {reference,hint};
})(typeof module!=='undefined'?require('./engine.js'):Shadow);
if(typeof module!=='undefined')module.exports=ShadowGuide;
