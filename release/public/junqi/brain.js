'use strict';
const Quartermaster = (() => {
  const J=typeof module!=='undefined'?require('./engine.js'):Junqi;
  const worth=[1000,5,2,3,4,5,6,8,10,13,7,5];
  function choose(v,rng=Math.random,level=1) {
    const moves=J.actions(v);
    if(!moves.length)return null;
    const {nodes,road,rail}=J.map(v), side=v.seats[v.turn];
    const enemy=p=>p&&!p.down&&!J.ally(side,p.side);
    const distance=(a,b)=>Math.abs(nodes[a].x-nodes[b].x)+Math.abs(nodes[a].y-nodes[b].y);
    const threats=nodes.map(()=>[]),goals=[],front=[];
    if(side>=0)for(const node of nodes){
      const p=v.board[node.id];
      if(!enemy(p))continue;
      if(p.rank===0&&(v.mode!=='flip'||v.mines[p.side]===0)||
        p.rank<0&&node.hq&&node.side===p.side)goals.push(node.id);
      if(p.rank===11||p.rank===0)continue;
      front.push(node.id);
      if(!level)continue;
      if(p.rank>=0)for(const to of J.targets(v,node.id))threats[to].push(p.rank);
      else if(!J.locked(v,node))for(const to of [...road[node.id],...rail[node.id]])threats[to].push(-1);
    }
    const mines=nodes.filter(n=>enemy(v.board[n.id])&&v.board[n.id].rank===11).map(n=>n.id);
    const goal=goals.length?goals:front;
    const dist=nodes.map(n=>Math.min(32,...goal.map(i=>distance(n.id,i))));
    const danger=(i,r)=>nodes[i].camp?0:Math.max(0,...threats[i].map(t=>
      t<0?0.35:J.fight(t,r,v.table)>=0?1:0));
    let best=-Infinity,action=null;
    for(const move of moves){
      const [a,b]=move,p=v.board[a],q=v.board[b],dest=nodes[b];
      let score=rng()*(level?3:13);
      if(a<0){
        score+=3.5;
        if(side>=0)for(const i of road[b])if(v.board[i]?.side===side)score+=0.35;
      }else{
        const r=p.rank;
        const canClear=mines.length&&(r===1||r===10);
        const near=i=>canClear?Math.min(...mines.map(j=>distance(i,j))):dist[i];
        const progress=near(a)-near(b);
        score+=progress*(canClear?2:1)+8/(near(b)+1);
        if(canClear&&progress>0)score+=4;
        if(!q&&v.quiet>12&&progress<=0)score-=6;
        if(dest.camp)score+=1.4;
        if(rail[b].length)score+=r===1?1.8:0.6;
        if(!q&&J.locked(v,dest))score-=22;
        if(level)score+=danger(a,r)*worth[r]*.85;
        if(q){
          if(q.rank===0)score+=10000;
          else if(q.rank<0){
            // Only use public movement, battlefield wins and the deployment zone.
            const rear=!q.moved&&dest.side===q.side&&dest.row>=4;
            score+=6+(r===10?q.wins*5:r*.75-q.wins*2);
            if(rear)score+=r===1?12:r===10?1:-4;
            if(dest.hq&&dest.side===q.side)score+=45;
            if(nodes[a].side===side&&dest.side===side)score+=3;
          }else{
            const outcome=J.fight(r,q.rank,v.table);
            score+=outcome>0?14+worth[q.rank]*2:outcome===0?5+(worth[q.rank]-worth[r])*1.55:-18-worth[r];
            if(outcome>0&&level)score-=danger(b,r)*worth[r]*1.5;
          }
        }else if(level)score-=danger(b,r)*worth[r]*1.1;
      }
      if(score>best){best=score;action=move}
    }
    return action;
  }
  return {choose};
})();
if(typeof module!=='undefined')module.exports=Quartermaster;
