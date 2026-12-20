'use strict';
const JunqiMatch=(()=>{
  const J=typeof module!=='undefined'?require('./engine.js'):Junqi;
  const key='junqi.campaign.v1';
  function start(options,rounds=1,level=1) {
    if(![1,5].includes(rounds)||![0,1].includes(level))throw Error('场次无效');
    return {rounds,level,games:[J.create({...options,start:0})]};
  }
  function next(m,seed) {
    const s=m.games.at(-1);
    if(!s.result||m.games.length>=m.rounds)return false;
    const {mode,table,fast,local}=s;
    m.games.push(J.create({mode,table,fast,local,start:m.games.length%2,seed}));
    return true;
  }
  function score(m) {
    return m.games.reduce((a,g)=>a.map((x,i)=>x+(g.result?.score[i]||0)),[0,0]);
  }
  function save(m,store) {
    try{
      const {rounds,level,games}=m;
      (store||window.localStorage).setItem(key,JSON.stringify({rounds,level,games:games.map(J.encode)}));
      return true;
    }catch{return false}
  }
  function load(store) {
    try{
      const raw=(store||window.localStorage).getItem(key);
      if(raw===null)return null;
      if(raw.length>100000)return false;
      const {rounds,level,games}=JSON.parse(raw);
      if(![1,5].includes(rounds)||![0,1].includes(level)||!Array.isArray(games)||!games.length||games.length>rounds)return false;
      const list=games.map(J.restore);
      if(list.some((s,i)=>s.start!==i%2||i<list.length-1&&!s.result||
        ['mode','table','fast','local'].some(k=>s[k]!==list[0][k])))return false;
      return {rounds,level,games:list};
    }catch{return false}
  }
  return {start,next,score,save,load};
})();
if(typeof module!=='undefined')module.exports=JunqiMatch;
