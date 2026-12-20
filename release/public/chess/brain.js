'use strict';
const Brain=(C=>{
  const value=[0,100,315,330,510,940,0],mate=30000;
  const centre=Array.from({length:64},(_,i)=>7-Math.abs((i&7)-3.5)-Math.abs((i>>3)-3.5));
  function evaluate(g){
    const d=g.board;
    let score=0,mass=0;
    const pawns=[Array(10).fill(0),Array(10).fill(0)],bishops=[0,0];
    for(let i=0;i<64;i++){
      const t=Math.abs(d[i]);
      if(!t||t===6)continue;
      const s=Math.sign(d[i]),color=s<0?1:0,y=s>0?i>>3:7-(i>>3);
      let bonus=0;
      if(t===1){
        pawns[color][(i&7)+1]++;
        bonus=centre[i]*3+[0,0,3,10,18,40,95,0][y];
        const f=i&7;
        // 中兵前进可以同时放出象和后，边兵过早推进则会削弱王翼。
        if(f===3||f===4)bonus+=y===1?-12:y>=3?18:4;
        if((f===0||f===7)&&y>1)bonus-=12;
      }else{
        mass+=value[t];
        if(t===2||t===3)bonus=centre[i]*(t===2?8:5)+(y?5:-10);
        if(t===3&&++bishops[color]===2)bonus+=30;
        if(t===4)bonus=y===6?26:centre[i];
        if(t===5)bonus=centre[i]*2;
      }
      score+=s*(value[t]+bonus);
    }
    const end=mass<=2300;
    for(const s of [1,-1]){
      const i=d.indexOf(s*6),f=i&7,row=s===1?0:56;
      let bonus=end?centre[i]*9:-centre[i]*6;
      if(!end&&[row+6,row+2].includes(i))bonus+=37;
      if(!end)for(let j=i+s*8-1;j<=i+s*8+1;j++)if(d[j]===s)bonus+=10;
      const p=pawns[s>0?0:1];
      for(let j=1;j<=8;j++)if(p[j])bonus-=13*(p[j]-1)+(!p[j-1]&&!p[j+1]?11:0);
      score+=s*bonus;
    }
    if(end&&Math.abs(score)>350){
      const w=d.indexOf(6),b=d.indexOf(-6);
      score+=Math.sign(score)*(75-10*Math.max(Math.abs((w&7)-(b&7)),Math.abs((w>>3)-(b>>3)))-12*centre[score>0?b:w]);
    }
    return score*g.side;
  }
  function choose(g,level=2,history=[],random=Math.random){
    const max=[0,1,3,5][level],limit=[0,500,6500,36000][level];
    const path=history.slice(0,-1),abort={};
    let nodes=0;
    function search(n,depth,alpha,beta,ply){
      if(++nodes>limit)throw abort;
      const legal=C.moves(n),inCheck=C.check(n);
      if(!legal.length)return inCheck?ply-mate:0;
      if(n.quiet>=100||C.insufficient(n))return 0;
      const key=C.key(n,legal);
      let repeated=0;
      for(let i=path.length-2;i>=Math.max(0,path.length-n.quiet);i-=2)
        if(path[i]===key&&++repeated>=2)return 0;
      if(depth<=0){
        const standing=evaluate(n);
        if(level===1||depth<=-4)return standing;
        if(!inCheck){
          if(standing>=beta)return standing;
          alpha=Math.max(alpha,standing);
        }
      }
      path.push(key);
      for(const m of order(n,legal)){
        if(depth<=0&&!inCheck&&!m.capture&&!m.p)continue;
        const score=-search(C.apply(n,m),depth-1,-beta,-alpha,ply+1);
        if(score>alpha)alpha=score;
        if(alpha>=beta)break;
      }
      path.pop();
      return alpha;
    }
    function order(n,moves){
      for(const m of moves)m.priority=(value[m.p]||0)+value[m.capture]*10-(m.capture?value[Math.abs(n.board[m.a])]:0)
        +(m.castle?45:0)+centre[m.b]-centre[m.a];
      return moves.sort((a,b)=>b.priority-a.priority);
    }
    const list=order(g,C.moves(g));
    if(!list.length)return null;
    // 开局扰动与静态搜索也会给数步后的杀局高分。一步将死始终优先。
    for(const m of list){
      const next=C.apply(g,m);
      if(C.check(next)&&!C.moves(next).length)return C.coord(m);
    }
    path.push(C.key(g,list));
    let choice=list[0];
    const opening=g.full<=5&&g.board.filter(Boolean).length>=28;
    const jitter=opening?[0,75,27,19][level]:[0,88,14,6][level];
    for(let depth=1;depth<=max;depth++){
      let best=-Infinity,pick=list[0];
      try{
        for(const m of list){
          const noise=(random()-.5)*jitter;
          const score=-search(C.apply(g,m),depth-1,-mate,Math.min(mate,noise-best),1);
          m.score=score+noise;
          if(m.score>best+1e-6){best=m.score;pick=m}
        }
      }catch(e){if(e!==abort)throw e;break}
      choice=pick;
      list.sort((a,b)=>b.score-a.score);
      if(best>mate-100)break;
    }
    return C.coord(choice);
  }
  return {choose,evaluate};
})(typeof module==='undefined'?Chess:require('./engine.js'));
if(typeof module!=='undefined')module.exports=Brain;
