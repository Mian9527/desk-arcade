'use strict';
(function (root, build) {
  const game = build();
  if (typeof module === 'object' && module.exports) module.exports = game;
  else root.Bazaar = game;
})(globalThis, () => {
  const colors = ['朱','碧','金'], motifs = ['牡丹','云鹤','如意'];
  // Version 1 matches can be finished under their original scoring rules.
  const firstEdition = [
    ['连梭','每条邻接多得 1 分'],
    ['花楼','每行巧配多得 3 分'],
    ['织金','两束同色且织同色底锦，得 2 分'],
    ['提综','每次多取所选左侧丝 1 束'],
    ['官样','每单多得 2 分与 1 票'],
    ['印绶','得票的回合加 2 分（不论票数）']
  ];
  const techs = [
    firstEdition[0],
    ['花楼','巧配 +3 分，同一行三色三纹都齐改为 +6 分'],
    ['织金','同色盘配同色底 +1 分，本季未织过这款再 +1 分'],
    ['提综','多取左丝 1 束，选混色盘织锦再得 1 分'],
    ['官样','每项订单首次达标 +2 分，别人已接也算。接单多得 1 票'],
    ['印绶','织锦每得 1 票加 1 分，最多 2 分。街摊织锦保底 1 分']
  ];
  const techBook = s => s?.version===1 ? firstEdition : techs;
  const stations = [
    ['锦院','织锦 +2 分'],['染坊','添任选丝 ×2'],['会馆','得 2 票'],['机坊','研习织机'],['街摊','得 1 分']
  ];
  const rivals = [
    ['杜掌柜','会馆优先，力争首席',2],
    ['陆绣娘','抢单优先，偏爱官样',0],
    ['沈匠师','擅长连梭，追求邻接',1],
    ['柳小贩','常取同色，偏爱织金',0]
  ];
  const vows = [
    ['百花谱','每种不同锦样得 1 分'],
    ['一脉传','同一纹样织满 3 格得 6 分'],
    ['会首帖','累积至少 5 票得 7 分']
  ];
  const festivals = [
    ['万花朝','织牡丹 +2 分'],['鹤归来','织云鹤 +2 分'],['祥云会','织如意 +2 分'],
    ['朱丝涌','取丝时另赠朱丝 ×1'],['蓝草节','染坊另赠 2 分'],['贡锦使','订单多得 2 分'],
    ['行会宴','会馆多得 1 票'],['连灯市','每条邻接 +1 分'],['休机日','锦院停工，街摊得 2 分']
  ];
  const face = id => colors[Math.floor(id / 3)] + '·' + motifs[id % 3];
  const byColor = id => Math.floor(id / 3);
  const byMotif = id => id % 3;
  const tally = (a,f) => a.filter(f).length;
  const common = a => Math.max(...[0,1,2].map(i=>tally(a,x=>x===i)));
  const distinct = a => new Set(a).size;
  function twoPairs(values) {
    const counts=[0,0,0];
    for(const v of values) if(counts[v]<2) counts[v]++;
    return counts[0]+counts[1]+counts[2]-Math.min(...counts);
  }
  function matchingPairs(board) {
    const single=new Set();
    let pairs=0;
    for(const piece of board) {
      if(single.delete(piece)) pairs++;
      else single.add(piece);
    }
    return pairs;
  }
  const orders = [
    ...motifs.map((m,i)=>[m+'两幅',2,4,b=>tally(b,x=>x%3===i)]),
    ...colors.map((c,i)=>[c+'锦两幅',2,4,b=>tally(b,x=>byColor(x)===i)]),
    ['三色齐备',3,4,b=>distinct(b.map(byColor))],
    ['三纹齐备',3,4,b=>distinct(b.map(byMotif))],
    ['同色三幅',3,5,b=>common(b.map(byColor))],
    ['同纹三幅',3,5,b=>common(b.map(byMotif))],
    ['锦样各异',5,6,b=>distinct(b)],
    ['三色各二',6,8,b=>[0,1,2].reduce((n,c)=>n+Math.min(2,tally(b,x=>byColor(x)===c)),0)],
    ['三纹各二',6,8,b=>[0,1,2].reduce((n,m)=>n+Math.min(2,tally(b,x=>byMotif(x)===m)),0)],
    ['复样成双',2,5,b=>b.length-distinct(b)],
    ['双色各二',4,5,b=>twoPairs(b.map(byColor))],
    ['双纹各二',4,5,b=>twoPairs(b.map(byMotif))],
    ['复样成双',2,6,matchingPairs]
  ];
  const parts = ['织锦','邻接','巧配','工位','技艺','市令','订单','席位','志向'];
  const range = (n,fn) => Array.from({length:n},(_,i)=>fn(i));
  function requireRule(ok) { if (!ok) throw new Error('无效的锦市记录'); }
  const number = (v,n) => Number.isInteger(v) && v>=0 && v<n;
  function pick(s,pool) {
    s.rng = (Math.imul(1664525,s.rng)+1013904223)>>>0;
    return pool.splice(Math.floor(s.rng/4294967296*pool.length),1)[0];
  }

  const who = (s,i) => i ? rivals[s.bots[i-1]][0] : '你';
  // Each shop plays in every position twice, and has a turn immediately
  // followed by another. Seasons rotate which shop opens the market.
  const rotation=[[0,1,2],[2,0,1],[1,2,0],[0,2,1],[1,0,2],[2,1,0]];
  const at = (s,r,step) => (s.season + (s.version===1?r+step:rotation[r][step])) % 3;
  const actor = s => at(s,s.round,s.step);
  const turnOrder = (s,r=s.round) => range(3,i=>at(s,r,i));
  const event = s => s.events[Math.floor(s.round / 2)];
  const levels = p => p.tech.reduce((a,b)=>a+b,0);
  function create(seed, long=false, bots=[0,1], version=2) {
    requireRule(version===1||version===2);
    requireRule(number(seed,2**32) && typeof long==='boolean' && Array.isArray(bots) && bots.length===2 && distinct(bots)===2 && bots.every(b=>number(b,4)));
    const s = {version,seed,long,bots:[...bots],rng:seed,season:0,players:range(3,()=>({
      tech:range(techs.length,()=>0), total:0, scores:[]
    })), history:[], log:[], awards:[], phase:'play'};
    startSeason(s);
    return s;
  }
  function startSeason(s) {
    s.round=0;
    s.phase=s.long?'vow':'play';
    s.players.forEach((p,i)=>{
      p.board=[]; p.silk=[2,2,2]; p.votes=0; p.vow=i&&s.long?rivals[s.bots[i-1]][2]:-1;
      p.points=range(parts.length,()=>0);
    });
    const pool=range(festivals.length,i=>i);
    if(s.long) s.events=range(3,()=>pick(s,pool));
    else if(s.version===1) s.events=[0,4,7];
    else s.events=[0,pick(s,[1,2,3,4]),pick(s,[5,6,7,8])];
    s.orders=[pick(s,[0,1,2,3,4,5]),pick(s,s.version===1?[6,7,8,9]:[6,7,14,15]),
      pick(s,[10,11,12,s.version===1?13:16])];
    s.owners=[-1,-1,-1];
    startRound(s);
  }
  function startRound(s) {
    s.step=0;
    s.used=[event(s)===8?-2:-1,-1,-1,-1,-1];
    const pool=[[0,0],[1,1],[2,2],[0,1],[1,2],[2,0]];
    s.lots=range(4,()=>pick(s,pool));
    s.taken=[-1,-1,-1,-1];
  }
  function chooseVow(s,v) {
    requireRule(s.phase==='vow' && number(v,3));
    s.players[0].vow=v;
    s.history.push([v]);
    s.phase='play';
  }
  function open(s,k) {
    return s.used[k]===-1 && (k!==3 || levels(s.players[actor(s)])<2*(s.season+1));
  }
  function options(s,k) {
    if(!open(s,k)) return [];
    if(k===1) return [0,1,2];
    if(k===3) return range(techs.length,i=>i).filter(i=>s.players[actor(s)].tech[i]<2);
    return [0];
  }
  function cost(id) {
    const a=[0,0,0];
    a[byColor(id)]+=2; a[byMotif(id)]++;
    return a;
  }
  function acquire(s,l,k,u) {
    const p=s.players[actor(s)], silk=p.silk.slice(), tech=p.tech.slice();
    if(k===3) tech[u]++;
    const [a,b]=s.lots[l];
    silk[a]+=1+tech[3]; silk[b]++;
    if(k===1) silk[u]+=2;
    if(event(s)===3) silk[0]++;
    return {silk,tech};
  }
  function fits(silk,id) {
    const price=cost(id);
    return silk.every((n,i)=>n>=price[i]);
  }
  function links(board,id) {
    const n=board.length, neighbors=[];
    if(n%3) neighbors.push(n-1);
    if(n>=3) neighbors.push(n-3);
    return neighbors.filter(i=>board[i]!==id && (byColor(board[i])===byColor(id) || board[i]%3===id%3));
  }
  function rowMatches(board) {
    if(!board.length || board.length%3) return 0;
    const row=board.slice(-3);
    return Number(distinct(row.map(byColor))===3)+Number(distinct(row.map(byMotif))===3);
  }
  const rainbow = board => rowMatches(board)>0;
  function meets(order,board) {
    const [,need,,progress]=orders[order];
    return progress(board)>=need;
  }
  function availableOrders(s,board) {
    return [0,1,2].filter(i=>s.owners[i]===-1 && meets(s.orders[i],board));
  }
  // Only use public boards and turn order. Never assume a particular lot
  // will appear next round, or that the opposing shop will be able to pay.
  function threats(s) {
    if(s.phase!=='play') return [-1,-1,-1];
    const ahead=turnOrder(s).slice(s.step+1);
    if(s.round<5) {
      const next=turnOrder(s,s.round+1);
      ahead.push(...next.slice(0,next.indexOf(actor(s))));
    }
    return s.orders.map((order,j)=>{
      if(s.owners[j]!==-1) return -1;
      for(const i of ahead) {
        const board=s.players[i].board;
        for(let id=0;id<9;id++) if(meets(order,[...board,id])) return i;
      }
      return -1;
    });
  }
  // Board geometry is independent of the market lot and station. Reuse it
  // when comparing legal moves, including claims on the same pattern.
  function design(s,id) {
    const prev=s.players[actor(s)].board;
    const board=prev.slice(), edges=id===-1?[]:links(prev,id);
    if(id!==-1) board.push(id);
    const matched=[],choices=[];
    s.orders.forEach((order,i)=>{
      if(!meets(order,board)) return;
      if(s.owners[i]===-1) choices.push(i);
      // All goals are monotone. Failed races can still pay the craft
      // bonus once, without granting a second claim or another vote.
      if(id!==-1 && !meets(order,prev)) matched.push(i);
    });
    return {board,edges,matched,choices,fresh:!prev.includes(id),lines:id===-1?0:rowMatches(board)};
  }
  const sum = points=>points.reduce((a,b)=>a+b,0);
  function project(s,l,k,u,id,requested=-1,stock=acquire(s,l,k,u),layout=design(s,id)) {
    const e=event(s), {tech}=stock, silk=stock.silk.slice(), old=s.version===1;
    const {board,edges,matched,choices,lines}=layout;
    const row=lines>0, points=Array(parts.length).fill(0), bonus=Array(techs.length).fill(0);
    let votes=0;
    if(k===2) votes+=2+(e===6?1:0);
    if(k===4) points[3]=e===8?2:1;
    if(k===1 && e===4) points[5]+=2;
    if(id!==-1) {
      cost(id).forEach((x,i)=>silk[i]-=x);
      points[0]=3;
      points[1]=2*edges.length;
      if(row) points[2]=3;
      if(k===0) points[3]=2;
      const [left,right]=s.lots[l];
      bonus[0]=edges.length*tech[0];
      bonus[1]=3*(old?Number(row):lines)*tech[1];
      if(left===right && left===byColor(id)) bonus[2]=(old||layout.fresh?2:1)*tech[2];
      if(!old && left!==right) bonus[3]=tech[3];
      if(e===id%3) points[5]+=2;
      if(e===7) points[5]+=edges.length;
    } else votes++;
    const order=choices.includes(requested)?requested:choices[0]??-1;
    if(order!==-1) {
      points[6]=orders[s.orders[order]][2];
      votes+=1+tech[4];
      if(e===5) points[5]+=2;
    }
    bonus[4]=2*(old?Number(order!==-1):matched.length)*tech[4];
    if(old) bonus[5]=votes?2*tech[5]:0;
    else if(id!==-1) bonus[5]=Math.max(k===4?1:0,Math.min(votes,2))*tech[5];
    points[4]=sum(bonus);
    return {move:[l,k,u,id,order],tech,silk,board,points,bonus,votes,edges,row,lines,matched,choices,score:sum(points)};
  }
  function preview(s,move) {
    requireRule(s.phase==='play' && Array.isArray(move) && move.length===5);
    const [l,k,u,id,o]=move;
    requireRule(number(l,4)&&s.taken[l]===-1&&number(k,5)&&options(s,k).includes(u));
    const stock=acquire(s,l,k,u);
    requireRule(id===-1||(number(id,9)&&fits(stock.silk,id)));
    const q=project(s,l,k,u,id,o,stock);
    requireRule(q.move[4]===o);
    return q;
  }
  function seat(s,i,extra=0) {
    const v=s.players[i].votes+extra;
    if(!v) return 0;
    let higher=0,tied=1;
    for(let j=0;j<3;j++) if(j!==i) {
      if(s.players[j].votes>v) higher++;
      else if(s.players[j].votes===v) tied++;
    }
    return Math.floor(sum([6,3,0].slice(higher,higher+tied))/tied);
  }
  function vowScore(p) {
    if(p.vow===0) return distinct(p.board);
    if(p.vow===1 && common(p.board.map(byMotif))>=3) return 6;
    if(p.vow===2 && p.votes>=5) return 7;
    return 0;
  }
  function settle(s) {
    const scores=s.players.map((p,i)=>{
      p.points[7]=seat(s,i); p.points[8]=vowScore(p);
      p.total+=p.points[7]+p.points[8];
      p.scores.push(sum(p.points));
      return {points:p.points.slice(),total:p.total,votes:p.votes,board:p.board.slice()};
    });
    s.awards.push(scores);
    if(!s.long || s.season===2) s.phase='over';
    else {s.season++;startSeason(s);}
  }
  function play(s,move) {
    const q=preview(s,move), i=actor(s), p=s.players[i];
    const [l,k,u,id,o]=move;
    s.taken[l]=i;
    if(k!==4) s.used[k]=i;
    if(o!==-1) s.owners[o]=i;
    p.silk=q.silk; p.board=q.board; p.votes+=q.votes; p.tech=q.tech;
    p.total+=q.score;
    q.points.forEach((x,n)=>p.points[n]+=x);
    s.log.push({season:s.season,round:s.round,player:i,lot:s.lots[l].slice(),k,u,id,
      order:s.orders[o]??-1,points:q.points,bonus:q.bonus,votes:q.votes,board:p.board.slice(),silk:p.silk.slice(),total:p.total,event:event(s)});
    s.history.push(move.slice());
    if(s.step<2) s.step++;
    else if(s.round<5) {s.round++;startRound(s);}
    else settle(s);
    return q;
  }
  function winners(s) {
    const high=Math.max(...s.players.map(p=>p.total));
    return [0,1,2].filter(i=>s.players[i].total===high);
  }
  function encode(s) {
    return JSON.stringify({version:s.version,seed:s.seed,long:s.long,bots:s.bots,moves:s.history});
  }
  function decode(raw) {
    requireRule(typeof raw==='string' && raw.length<5000);
    const data=JSON.parse(raw);
    requireRule(data && (data.version===1||data.version===2) && typeof data.long==='boolean' && Array.isArray(data.bots) && Array.isArray(data.moves) && data.moves.length<=57);
    const s=create(data.seed,data.long,data.bots,data.version);
    for(const m of data.moves) {
      if(s.phase==='vow') {requireRule(Array.isArray(m)&&m.length===1); chooseVow(s,m[0]);}
      else play(s,m);
    }
    return s;
  }

  // Enumerate only public legal choices. Each shop values a different part of the same forecast.
  function suggest(s,style=actor(s)?s.bots[actor(s)-1]:-1,lot=-1) {
    requireRule(s.phase==='play');
    requireRule(lot===-1||(number(lot,4)&&s.taken[lot]===-1));
    const a=actor(s),p=s.players[a], future=5-s.round, seasons=s.long?2-s.season:0;
    let best=null, max=-Infinity;
    const old=seat(s,a);
    const gains=range(8,n=>seat(s,a,n)-old);
    const otherVotes=Math.max(...s.players.filter((_,i)=>i!==a).map(x=>x.votes));
    const legacy=s.version===1;
    const potential=legacy?[.7,.68,.57,.38,.44,.56]:[.69,.65,.60,.57,.70,.67];
    const layouts=[];
    function cached(id) {
      if(layouts[id+1]) return layouts[id+1];
      const d=design(s,id);
      d.variety=distinct(d.board);
      d.progress=0;
      if(future && !d.choices.length) s.orders.forEach((x,i)=>{
        if(s.owners[i]===-1) d.progress+=Math.min(1,orders[x][3](d.board)/orders[x][1])*(style===1?2.7:1.1);
      });
      layouts[id+1]=d;
      return d;
    }
    function value(q,d) {
      const [,k,u,id,o]=q.move;
      let v=q.score;
      if(style===-1) v+=.1*d.variety;
      v+=gains[q.votes]*(future ? .28 : 1);
      if(future) {
        v+=q.votes*(p.votes<=otherVotes ? .62 : .14);
        v+=q.silk.reduce((t,n)=>t+Math.min(n,2),0)*.14;
        v+=d.progress;
      }
      if(k===3) v+=Math.min(4.2,(future+seasons*3)*potential[u]);
      if(style===0 && k===3 && u===5 && future) v+=legacy?1.6:1.7;
      if(p.vow===2 && p.votes<5) v+=Math.min(5-p.votes,q.votes)*(future?1:0);
      if(!future) v+=vowScore({...p,board:q.board,votes:p.votes+q.votes});
      if(style===0 && k===2 && p.votes<=otherVotes+Number(legacy)) v+=legacy?2.2:1.55;
      if(style===1) v+=(o!==-1?2:0)+(k===3&&u===4&&future?1.6:0);
      if(style===2) v+=q.edges.length*.9+(k===3&&u===0&&future?1.5:0);
      if(style===3) {
        const [left,right]=s.lots[q.move[0]];
        if(left===right) v+=legacy?1.1:.55;
        if(k===3 && u===2 && future) v+=1.7;
      }
      if(id===-1 && future) v-=2;
      return v;
    }
    for(let l=0;l<4;l++) if(s.taken[l]===-1 && (lot===-1 || lot===l)) {
      for(let k=0;k<5;k++) for(const u of options(s,k)) {
        const stock=acquire(s,l,k,u);
        for(let id=-1;id<9;id++) {
          if(id>=0 && !fits(stock.silk,id)) continue;
          const d=cached(id);
          for(const idx of d.choices.length?d.choices:[-1]) {
            const pick=project(s,l,k,u,id,idx,stock,d);
            const v=value(pick,d);
            if(v>max) {best=pick;max=v;}
          }
        }
      }
    }
    return best.move.slice();
  }
  function advance(s) {
    while(s.phase==='play'&&actor(s)!==0) play(s,suggest(s));
    return s;
  }
  return {colors,motifs,techs,techBook,stations,rivals,vows,festivals,orders,parts,face,byColor,byMotif,who,actor,turnOrder,event,levels,
    create,chooseVow,open,options,cost,acquire,fits,links,rainbow,availableOrders,threats,sum,project,preview,seat,vowScore,
    play,winners,encode,decode,suggest,advance};
});
