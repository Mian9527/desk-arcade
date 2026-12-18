'use strict';
const {Match,flightRange,botAim}=require('../release/game.cjs');
const n=+process.argv[2]||400;
const norm=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function rng(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};}
for(const mode of ['guard','blast','loot','bot','center','hunt']){
  let wins=0,kos=0,loot=0,turn=0,self=0,totalFalls=0,hits=0;
  for(let j=0;j<n;j++){
    const g=new Match([{name:'玩家',face:0}],true,rng(991*j+332));
    while(g.phase!=='end'){
      const p=g.players[0];
      let t=g.players.filter(q=>q.i&&q.hp>0).sort((a,b)=>norm(p,a)-norm(p,b))[0];
      if(mode==='loot'&&g.map.items.length)t=g.map.items.slice().sort((a,b)=>norm(p,a)-norm(p,b))[0];
      if(mode==='center')t={x:0,y:0};
      const d=norm(p,t),speed=mode==='blast'?1:mode==='hunt'?.74:Math.min(1,d/flightRange);
      const aim=mode==='bot'?botAim(g,p):{x:(t.x-p.x)*speed/d,y:(t.y-p.y)*speed/d};
      if(mode==='guard'||!d||Math.hypot(aim.x,aim.y)<.04)g.act(0,'brace');
      else g.act(0,'shoot',aim);
      if(g.phase!=='fly')throw Error('phase');
      for(const e of g.replay.events){
        if(e.k==='hit')hits++;
        if(e.k==='fall'){totalFalls++;if(e.from===-1)self++;}
      }
      g.advance();turn++;
    }
    const p=g.players[0];
    wins+=+(g.ranked().find(r=>r.i===0).place===1);kos+=p.kos;loot+=p.loot;
  }
  console.log(mode,{wins,win:(wins/n).toFixed(3),ko:(kos/n).toFixed(2),loot:(loot/n).toFixed(1),rounds:(turn/n).toFixed(1),hits:(hits/n).toFixed(1),pit:(self/totalFalls).toFixed(2)});
}