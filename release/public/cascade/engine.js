'use strict';
const Cascade = (() => {
  // Flat-top axial coordinates. After a turn the board is expressed in
  // screen coordinates again, so settling is always towards increasing r.
  const cells = [], columns = [], index = new Map();
  for (let q=-3; q<=3; q++) {
    const col = [];
    for (let r=Math.max(-3,-3-q); r<=Math.min(3,3-q); r++) {
      col.push(cells.length);
      index.set(q+','+r, cells.length);
      cells.push({q,r,x:q*1.5,y:(r+q/2)*Math.sqrt(3)});
    }
    columns.push(col);
  }
  const at = (q,r) => index.get(q+','+r);
  const rotations = [0,1,2,3,4,5].map(n=>cells.map(({q,r})=>{
    for(let k=0;k<n;k++) [q,r]=[-r,q+r];
    return at(q,r);
  }));
  const patterns = [];
  for (const {q,r} of cells) {
    const add=(type,j,k)=>{
      if(j!=null && k!=null) patterns.push({type,ids:[at(q,r),j,k]});
    };
    for(const [u,v] of [[0,1],[1,0],[1,-1]])
      add('line',at(q+u,r+v),at(q+2*u,r+2*v));
    add('tri',at(q+1,r),at(q+1,r-1));
    add('tri',at(q,r+1),at(q+1,r));
  }
  function matches(board,recipe) {
    const ids=new Set(), shapes=new Set();
    for(const {ids:[a,b,c],type} of patterns){
      if(recipe!=='both' && type!==recipe) continue;
      if(board[a] && board[a]===board[b] && board[a]===board[c]){
        ids.add(a);ids.add(b);ids.add(c);shapes.add(type);
      }
    }
    return {ids:[...ids],shapes:[...shapes]};
  }
  function settle(board,turn) {
    const dest=rotations[(turn+6)%6], result=Array(37).fill(0), moves=[];
    const from=[];
    dest.forEach((to,i)=>{from[to]=i});
    for(const col of columns){
      let k=col.length;
      for(let j=k-1;j>=0;j--){
        const start=from[col[j]];
        if(board[start]){
          const end=col[--k];
          result[end]=board[start];
          moves.push({start,mid:col[j],end});
        }
      }
    }
    return {board:result,moves};
  }
  const zones=['溪口初窑','莲池窑','松风窑','回澜窑','星火御窑'];
  const names=['初','花','纹','锦','焰','印'];
  const colors=['','朱莲','碧叶','金轮','蓝浪','紫星'];
  const recipes={both:'直线或三角',line:'仅直线',tri:'仅三角'};
  function config(level) {
    if(level===-1) return {title:'街坊快单',limit:10,target:12,chain:1,recipe:'both',count:3,turn:1,swaps:3,fill:15};
    if(level===-2) return {title:'连火挑战',limit:15,target:24,chain:2,recipe:'both',count:4,turn:1,swaps:3,fill:18};
    if(!Number.isInteger(level)||level<0||level>=30) throw RangeError('窑号');
    const z=Math.floor(level/6), i=level%6;
    const recipe=['both','tri','line',['both','line','tri'][i%3],['line','both','tri'][i%3]][z];
    const limit=[9,12,13,15,16][z]+i;
    const target=[[6,9,12,15,15,18],[9,12,15,15,18,18],[12,15,15,18,18,21],
      [18,15,15,24,18,18],[18,24,15,21,27,21]][z][i];
    const chain= i===5 || (z>=3 && i===3) || (z===4 && i===4) ? 2 : 1;
    return {title:zones[z]+' · '+names[i],limit,target,chain,recipe,
      count:z===4?(recipe==='both'?5:4):z===3||z===2&&i>=3?4:3,
      turn:z>=3?2:1,swaps:z<3?3:2,fill:14+z+(i%2)};
  }
  const seeds=[30,139,216,335,415,505,606,717,805,914,1005,1105,
    1222,1305,1417,1506,1606,1709,1806,1905,2008,2105,2205,2306,
    2405,2505,2609,2705,2805,2905];
  function make(level,seed=seeds[level]||1) {
    const cfg=config(level);
    let x=seed;
    function random(n) {
      x=(Math.imul(x,1664525)+1013904223)>>>0;
      return Math.floor(x/4294967296*n);
    }
    const board=Array(37).fill(0);
    // Build a settled, unlit kiln with at least one immediate opening.
    for(let attempt=0;attempt<100;attempt++){
      board.fill(0);
      for(let i=0;i<cfg.fill;i++){
        for(let t=0;t<60;t++){
          const col=columns[random(7)], pos=col.findLast(j=>!board[j]);
          if(pos==null) continue;
          board[pos]=1+random(cfg.count);
          if(!matches(board,cfg.recipe).ids.length)break;
          board[pos]=0;
        }
      }
      const openings=[];
      for(const col of columns){
        const pos=col.findLast(j=>!board[j]);
        if(pos==null)continue;
        for(let c=1;c<=cfg.count;c++){
          board[pos]=c;
          if(matches(board,cfg.recipe).ids.length) openings.push(c);
        }
        board[pos]=0;
      }
      if(!openings.length)continue;
      const queue=[openings[random(openings.length)]];
      while(queue.length<cfg.limit+4){
        const bag=Array.from({length:cfg.count*2},(_,i)=>1+i%cfg.count);
        while(bag.length)queue.push(bag.splice(random(bag.length),1)[0]);
      }
      return {level,seed,cfg,queue,board,history:[],fired:0,best:0,score:0,swaps:cfg.swaps,status:'playing'};
    }
    throw Error('开窑失败');
  }
  function preview(state,lane,swap=false){
    if(state.status!=='playing'||!Number.isInteger(lane)||!columns[lane]||
       (swap&&state.swaps<=0))return null;
    const pos=columns[lane].findLast(i=>!state.board[i]);
    if(pos==null)return null;
    const board=state.board.slice();
    board[pos]=state.queue[swap?1:0];
    return {pos,board,...matches(board,state.cfg.recipe)};
  }
  function play(state,lane,dir=1,swap=false){
    if((dir!==1 && dir!==-1)||typeof swap!=='boolean')return null;
    const drop=preview(state,lane,swap);
    if(!drop)return null;
    const {cfg}=state, queue=state.queue.slice();
    queue.splice(swap?1:0,1);
    const history=state.history.concat([[lane,dir,swap]]);
    const frames=[];
    let {board,ids,shapes}=drop, {score,fired}=state;
    while(ids.length){
      const turn=dir*cfg.turn;
      const next=settle(board.map((c,i)=>ids.includes(i)?0:c),turn);
      frames.push({before:board,ids,shapes,turn,...next});
      fired+=ids.length;
      score+=ids.length*100*frames.length + (shapes.length-1)*150;
      board=next.board;
      ({ids,shapes}=matches(board,cfg.recipe));
    }
    const best=Math.max(state.best,frames.length);
    const won=fired>=cfg.target&&best>=cfg.chain;
    const status=won?'won':history.length>=cfg.limit||!board.includes(0)?'lost':'playing';
    if(won)score+=(cfg.limit-history.length)*150;
    const result={...state,queue,history,board,score,fired,best,swaps:state.swaps-Number(swap),status};
    return {drop,frames,state:result};
  }
  function stars(s){
    if(s.status!=='won')return 0;
    return 1+Number(s.cfg.limit>s.history.length)+Number(s.cfg.limit-s.history.length>=3||s.best>=3);
  }
  function replay(level,seed,history){
    let s=make(level,seed);
    if(!Array.isArray(history)||history.length>s.cfg.limit)throw Error('步数');
    for(const row of history){
      if(!Array.isArray(row)||row.length!==3||typeof row[2]!=='boolean'||![1,-1].includes(row[1]))throw Error('手顺');
      const next=play(s,...row);
      if(!next)throw Error('落点');
      s=next.state;
    }
    return s;
  }
  function undo(s){
    return replay(s.level,s.seed,s.history.slice(0,-1));
  }
  // A deterministic greedy player filters random orders. Only the seed is saved.
  function solve(s,first=-1){
    while(s.status==='playing'){
      let top=-Infinity,pick=null;
      for(let lane=0;lane<7;lane++){
        if(!s.history.length&&first>=0&&lane!==first)continue;
        for(const swap of [false,true]){
          for(const dir of [1,-1]){
            const res=play(s,lane,dir,swap);
            if(!res)continue;
            const n=res.state;
            const rank=(n.status==='won'?10000:0)+(n.fired-s.fired)*10+
              (s.best<s.cfg.chain&&n.best>=s.cfg.chain?45:0)+res.frames.length*2-
              (swap?2:0)+columns[lane].filter(j=>!s.board[j]).length*0.2;
            if(rank>top){top=rank;pick=n}
            if(!res.frames.length)break;
          }
        }
      }
      if(!pick) return null;
      s=pick;
    }
    return s.status==='won'?s:null;
  }
  function order(level,seed,attempts=12){
    if(level>=0)return make(level);
    for(let i=0;i<attempts;i++){
      const s=make(level,((seed+i)>>>0)||1);
      const win=solve(s);
      if(!win || win.history.length<3)continue;
      if(columns.some((_,j)=>j!==win.history[0][0]&&solve(s,j)))return s;
    }
    return make(level,level===-1?42:43);
  }
  const key='cascade.kiln.v1';
  function blank(){return {stars:Array(30).fill(0),records:[0,0],sound:true,run:null}}
  function read(storage){
    try{
      const raw=storage.getItem(key);
      if(raw===null)return blank();
      const data=JSON.parse(raw);
      if(!Array.isArray(data.stars)||data.stars.length!==30||
        data.stars.some((v,i)=>!Number.isInteger(v)||v<0||v>3||(v&&i&&!data.stars[i-1]))||
        !Array.isArray(data.records)||data.records.length!==2||
        data.records.some(v=>!Number.isSafeInteger(v)||v<0)||typeof data.sound!=='boolean')throw Error();
      if(data.run!==null){
        try{
          const {level,history}=data.run;
          if(!Number.isInteger(level)||level<0||level>=30||(level&&!data.stars[level-1])||
            replay(level,seeds[level],history).status!=='playing')throw Error();
        }catch{return {...data,run:null,warning:true}}
      }
      return data;
    }catch{return {...blank(),warning:true}}
  }
  function write(storage,{stars,records,sound,run}){
    try{storage.setItem(key,JSON.stringify({stars,records,sound,run}));return true}
    catch{return false}
  }
  return {cells,columns,patterns,zones,colors,recipes,config,seeds,make,matches,settle,preview,
    play,stars,replay,undo,solve,order,key,blank,read,write};
})();
if(typeof module!=='undefined')module.exports=Cascade;
