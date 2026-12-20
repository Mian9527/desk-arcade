'use strict';
const Tiaoqi = (() => {
  const tables = {
    bay: {name:'香港波子棋', long:true, bonus:10, info:'等距跳 · 侧营可停 · 满营换位'},
    near: {name:'传统一子跳', long:false, bonus:10, info:'只跳邻子 · 侧营可停 · 满营换位'},
    school: {name:'仰恩校赛', long:true, duel:true, bonus:12, info:'等距跳 · 第 20 / 25 / 30 手至少出营 5 / 8 / 10 子'},
    reply: {name:'双人应手', long:false, duel:true, bonus:12, info:'只跳邻子 · 侧营只过不停 · 30 手清营 · 后手可追和'}
  };
  const layouts = {2:[0,3],3:[0,2,4],4:[0,1,3,4],6:[0,1,2,3,4,5]};
  const dirs = [[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]];
  const holes = [], camps = dirs.map(()=>[]), quick = dirs.map(()=>[]);
  const index = new Map();
  const at = (q,r)=>index.get(q+','+r);
  const goal = c=>(c+3)%6;
  function add(q,r,c=-1) {
    const id = holes.length;
    index.set(q+','+r,id);
    holes.push({q,r,c,x:q+r/2,y:r*Math.sqrt(3)/2});
    if(c>=0)camps[c].push(id);
    return id;
  }
  for(let r=-4;r<=4;r++)for(let q=-4;q<=4;q++){
    if(Math.abs(q+r)<=4)add(q,r);
  }
  // Rotate the southern arm five times in axial coordinates.
  for(let y=8;y>=5;y--)for(let x=-4;x<=4-y;x++){
    let q=x,r=y;
    for(let c=0;c<6;c++){
      const id=add(q,r,c);
      if((y===5&&(x===-3||x===-2))||(y===6&&x===-3))quick[c].push(id);
      [q,r]=[-r,q+r];
    }
  }
  const rays=holes.map(({q,r})=>dirs.map(([a,b])=>{
    const line=[];
    for(let d=1;at(q+a*d,r+b*d)!==undefined;d++)line.push(at(q+a*d,r+b*d));
    return line;
  }));
  const dist=holes.map(a=>holes.map(b=>Math.max(Math.abs(a.q-b.q),Math.abs(a.r-b.r),Math.abs(a.q+a.r-b.q-b.r))));
  const code=id=>String.fromCharCode(73+holes[id].r)+(holes[id].q+9);
  const validColor=(s,c)=>s.seats.includes(c);
  function check(ok){if(!ok)throw Error('棋局数据无效')}
  function create(options={},leg=0){
    const {count=2,table='bay',mode='single',humans=1,level=1}=options;
    check([2,3,4,6].includes(count)&&typeof table==='string'&&Object.hasOwn(tables,table));
    check(['quick','single','cup'].includes(mode)&&(!tables[table].duel||(count===2&&mode!=='quick')));
    check(Number.isInteger(humans)&&humans>0&&humans<=count&&[0,1,2].includes(level));
    check(Number.isInteger(leg)&&leg>=0&&leg<(mode==='cup'?3:1));
    const seats=layouts[count].slice(),board=Array(121).fill(-1);
    const small=mode==='quick';
    for(const c of seats)for(const id of (small?quick:camps)[c])board[id]=c;
    return {config:{count,table,mode,humans,level},seats,leg,board,size:small?3:10,
      turn:seats[leg%count],history:[],steps:dirs.map(()=>0),best:dirs.map(()=>0),end:null,waiting:null};
  }
  function inside(s,c,arm=goal(c)){
    return camps[arm].filter(i=>s.board[i]===c).length;
  }
  function mayStop(s,c,id){
    const arm=holes[id].c;
    return s.config.table!=='reply'||arm===-1||arm===c||arm===goal(c);
  }
  // In a chain only the moving marble changes position. The origin stays vacant.
  function edges(s,c,from,pos){
    const g=goal(c), b=s.board, locked=holes[pos].c===g;
    const long=tables[s.config.table].long, result=[];
    const exchange=!tables[s.config.table].duel&&holes[from].c!==g&&camps[g].every(i=>b[i]!==-1);
    function land(id){
      if(id===undefined||id===from||(locked&&holes[id].c!==g))return;
      if(b[id]===-1||(exchange&&holes[id].c===g&&b[id]!==c))result.push(id);
    }
    for(const ray of rays[pos]){
      if(pos===from)land(ray[0]);
      const mid=ray.findIndex(i=>i!==from&&b[i]!==-1);
      if(mid<0||(!long&&mid>0)||2*mid+1>=ray.length)continue;
      let clear=true;
      for(let k=mid+1;k<=2*mid;k++)if(ray[k]!==from&&b[ray[k]]!==-1)clear=false;
      if(clear)land(ray[2*mid+1]);
    }
    return result;
  }
  const walking=p=>p.length>1&&dist[p[0]][p[1]]===1;
  const hops=p=>walking(p)?0:p.length-1;
  function extend(s,c,path){
    const from=path[0],last=path.at(-1);
    if(walking(path)||(path.length>1&&s.board[last]!==-1))return [];
    return edges(s,c,from,last).filter(id=>!path.includes(id));
  }
  // One shortest route per destination. A walk must never seed a chain.
  function routes(s,from,c=s.turn,prefix=[from]){
    if(s.end||s.board[from]!==c||!validColor(s,c))return [];
    const queue=[prefix],seen=new Set(prefix),ends=new Set(),out=[];
    for(let i=0;i<queue.length;i++){
      const path=queue[i];
      for(const id of extend(s,c,path)){
        if(seen.has(id))continue;
        const p=path.concat(id);
        if(mayStop(s,c,id)&&!ends.has(id)){out.push(p);ends.add(id)}
        if(!walking(p)&&s.board[id]===-1){seen.add(id);queue.push(p)}
      }
    }
    return out;
  }
  function next(s,p){
    if(s.end||s.board[p[0]]!==s.turn)return [];
    return extend(s,s.turn,p).filter(id=>mayStop(s,s.turn,id)||routes(s,p[0],s.turn,p.concat(id)).length);
  }
  function legal(s,p){
    if(s.end||!Array.isArray(p)||p.length<2||p.length>121||!p.every(Number.isInteger)||s.board[p[0]]!==s.turn)return false;
    for(let i=1;i<p.length;i++)if(!extend(s,s.turn,p.slice(0,i)).includes(p[i]))return false;
    return mayStop(s,s.turn,p.at(-1));
  }
  function moves(s,c=s.turn){
    const out=[];
    s.board.forEach((v,i)=>{if(v===c)out.push(...routes(s,i,c))});
    return out;
  }
  function deadline(s,n){
    if(s.config.table==='school')return n>=30?10:n===25?8:n===20?5:0;
    return s.config.table==='reply'&&n>=30?10:0;
  }
  function settle(s,c){
    const other=goal(c), need=deadline(s,s.steps[c]);
    const finish=(winner,reason)=>{s.end={winner,reason}};
    if(need&&s.size-inside(s,c,c)<need)return finish(other,'出营未达标');
    const done=inside(s,c)===s.size;
    if(s.waiting!==null)return finish(done?null:s.waiting,done?'后手追和':'应手未追平');
    if(done){
      if(s.config.table==='reply'&&c===s.seats[s.leg%2])s.waiting=c;
      else return finish(c,'率先入营');
    }
    if(s.seats.every(k=>s.steps[k]>=150))return finish(null,'满 150 轮和棋');
    s.turn=s.seats[(s.seats.indexOf(c)+1)%s.seats.length];
  }
  function play(s,p){
    check(legal(s,p));
    const c=s.turn,from=p[0],to=p.at(-1);
    s.board[from]=s.board[to];s.board[to]=c;
    s.best[c]=Math.max(s.best[c],hops(p));s.steps[c]++;
    s.history.push({c,path:p.slice(),swap:s.board[from]!==-1});
    settle(s,c);
    let passed=0;
    while(!s.end&&!s.board.some((v,i)=>v===s.turn&&routes(s,i).length)){
      const idle=s.turn;
      s.steps[idle]++;s.history.push({c:idle,path:[]});settle(s,idle);
      if(++passed===s.seats.length&&!s.end)s.end={winner:null,reason:'全桌无路'};
    }
    return s;
  }
  function score(s){
    check(s.end);
    return s.seats.map(c=>{
      const arrived=inside(s,c),chain=Math.min(3,s.best[c]);
      const award=s.end.winner===null?3:s.end.winner===c?tables[s.config.table].bonus:0;
      return {c,arrived,chain,award,total:arrived+chain+award};
    });
  }
  // Distances to the goal tip, with a lateral penalty for straying off the ladder.
  const progress=dirs.map((_,c)=>holes.map((h,i)=>{
    const tip=holes[camps[goal(c)][0]];
    const axis=(h.x*tip.x+h.y*tip.y)/48;
    const lateral=Math.abs(h.x*tip.y-h.y*tip.x)/7;
    return 8*axis-0.26*lateral-0.14*dist[i][camps[goal(c)][0]];
  }));
  function value(s,c,p){
    const from=p[0],to=p.at(-1),g=goal(c),a=holes[from].c,b=holes[to].c;
    const gain=progress[c][to]-progress[c][from];
    let v=gain*5+Math.min(3,hops(p))*.32;
    const missing=s.size-inside(s,c);
    if(a!==g&&b===g)v+=missing===1?5000:10;
    if(a===g)v+=gain>0?1:-3;
    if(a!==g&&b!==g){
      const open=camps[g].filter(k=>s.board[k]!==c);
      const nearest=id=>Math.min(...open.map(k=>dist[id][k]));
      v+=(nearest(from)-nearest(to))*(missing<=3?7:1);
      v-=progress[c][from]*0.45;
    }
    if(a===c&&b!==c)v+=10;
    if(b===c&&a!==c)v-=10;
    // Open an exit even when a trapped rear piece must first shift sideways.
    if(a===c&&s.steps[c]>=14)v+=12;
    if(tables[s.config.table].duel){
      const home=inside(s,c,c)+Number(b===c)-Number(a===c);
      const n=s.steps[c]+1;
      if(10-home<deadline(s,n))v-=10000;
      if(a===c&&b!==c&&n+home>=26)v+=60;
      if(a===c&&n+home>=27)v+=15;
    }
    for(const h of s.history.slice(-s.seats.length*5)){
      if(h.c===c&&h.path[0]===to)v-=8;
    }
    return v;
  }
  function choose(s,random=Math.random,level=s.config.level){
    const c=s.turn, list=moves(s).map(p=>({p,v:value(s,c,p)+random()*[13,4,1][level]}));
    list.sort((a,b)=>b.v-a.v);
    if(level===2&&list.length){
      // Compare the strongest next ladder for both colors on the actual open board.
      for(const item of list.slice(0,6)){
        const t={...s,board:s.board.slice()},f=item.p[0],z=item.p.at(-1);
        t.board[f]=t.board[z];t.board[z]=c;
        function reach(k){
          let best=0;
          for(const p of moves(t,k)){
            if(holes[p[0]].c===goal(k))continue;
            const win=holes[p.at(-1)].c===goal(k)&&inside(t,k)===s.size-1;
            best=Math.max(best,win?36:progress[k][p.at(-1)]-progress[k][p[0]]);
          }
          return best;
        }
        const rival=s.seats[(s.seats.indexOf(c)+1)%s.seats.length];
        item.v+=1.8*reach(c)-1.2*reach(rival);
      }
      return list.slice(0,6).sort((a,b)=>b.v-a.v)[0].p;
    }
    return list[0]?.p;
  }
  // Store only checked actions. Rebuild positions, turn, results and cup totals on load.
  function pack(games){
    return JSON.stringify({version:1,config:games[0].config,
      rounds:games.map(s=>s.history.filter(h=>h.path.length).map(h=>h.path))});
  }
  function restore(raw){
    check(typeof raw==='string'&&raw.length<=650000);
    const data=JSON.parse(raw);
    check(data.version===1&&data.config&&['count','table','mode','level','humans'].every(k=>Object.hasOwn(data.config,k))
      &&Array.isArray(data.rounds)&&data.rounds.length>0&&data.rounds.length<=3);
    const games=[];
    for(const paths of data.rounds){
      check(Array.isArray(paths)&&paths.length<=900&&(!games.length||games.at(-1).end));
      const s=create(data.config,games.length);
      for(const p of paths)play(s,p);
      games.push(s);
    }
    return games;
  }
  return {tables,layouts,holes,camps,rays,at,goal,code,create,inside,mayStop,routes,next,legal,moves,
    deadline,hops,play,score,choose,pack,restore};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Tiaoqi;
