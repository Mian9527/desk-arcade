'use strict';
const Junqi = (() => {
  const ranks = ['军旗','工兵','排长','连长','营长','团长','旅长','师长','军长','司令','炸弹','地雷'];
  const counts = [1,3,3,3,2,2,2,2,1,1,2,3];
  const colors = ['赤','青','金','紫'];
  const modes = {dark:'两国暗棋', open:'两国明棋', flip:'两国翻棋', four:'四国军棋'};
  const tables = {
    classic:['常规阵地','弹簧雷，入本营锁定。夺旗即灭该军。'],
    double:['对家双明','盟友互见军阶，敌方仍为暗子。其余同常规。'],
    flight:['飞炸桌','炸弹也能像工兵沿铁路任意转弯。其余同常规。'],
    blast:['炸弹雷','所有子碰雷同归于尽，含工兵。其余同常规。'],
    loose:['活本营','除雷、旗外可出入大本营。其余同常规。'],
    same:['平顶山赛例 · 节选','自己连续两翻同色定阵营，清光敌雷即可夺旗。'],
    all:['全翻桌','自己连续两翻同色定阵营，清光敌雷且翻完全部棋子才可夺旗。'],
    engineer:['工兵定色 · 自定','首翻工兵者执该色，清光敌雷即可夺旗。']
  };
  const presets = mode => mode==='flip'?['same','all','engineer']:
    ['classic',...(mode==='four'?['double']:[]),'flight','blast','loose'];
  const limit = s => s.fast ? (s.mode==='four'?96:s.mode==='flip'?80:48) : (s.mode==='four'?800:400);
  const requireValid = ok => {if(!ok) throw Error('军棋记录无效')};
  function random(seed) {
    return () => {
      seed = (Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    };
  }
  function shuffle(a,rng) {
    for(let i=a.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }

  // Every rail line is a complete through route. Arcs join the two adjoining flanks.
  function build(four) {
    const n=four?4:2, nodes=[], road=[], rail=[], routes=[], edges=[], fields=[];
    function station(x,y,side=-1,row=-1,col=-1) {
      const id=nodes.length;
      const camp=([1,3].includes(row)&&[1,3].includes(col))||(row===2&&col===2);
      const hq=row===5&&[1,3].includes(col);
      nodes.push({id,x,y,side,row,col,camp,hq,label:String.fromCharCode(65+x)+(y+1)});
      road.push([]);rail.push([]);routes.push([]);
      return id;
    }
    function connect(a,b,track=false,arc=false) {
      const adj=track?rail:road;
      if(adj[a].includes(b))return;
      adj[a].push(b);adj[b].push(a);
      edges.push({a,b,track,arc});
    }
    function line(ids,arc=-1) {
      ids.forEach((id,i)=>{
        if(i)connect(ids[i-1],id,true,i===arc);
        if(i)routes[id].push(ids.slice(0,i).reverse());
        if(i+1<ids.length)routes[id].push(ids.slice(i+1));
      });
    }
    for(let side=0;side<n;side++){
      const field=Array.from({length:6},(_,r)=>Array.from({length:5},(_,c)=>{
        let x=four?6+c:c,y=four?11+r:7+r;
        if(four)for(let t=0;t<side;t++) [x,y]=[16-y,x];
        else if(side===1)[x,y]=[4-x,12-y];
        return station(x,y,side,r,c);
      }));
      fields.push(field);
      for(let r=0;r<6;r++)for(let c=0;c<5;c++){
        const i=field[r][c];
        for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]){
          const j=field[r+dr]?.[c+dc];
          if(j===undefined)continue;
          if(dr&&dc&&!nodes[i].camp&&!nodes[j].camp)continue;
          if(!dr&&(r===0||r===4)||!dc&&r<4&&(c===0||c===4))continue;
          connect(i,j);
        }
      }
      line(field[0]);line(field[4]);
    }
    const flank=(s,c)=>fields[s].slice(0,c===2?1:5).map(row=>row[c]);
    const mid=[];
    if(four) {
      for(const y of [6,8,10])mid.push([6,8,10].map(x=>station(x,y)));
      for(let s=0;s<4;s++)line([...flank(s,0).reverse(),...flank((s+1)%4,4)],5);
    }
    for(const c of [0,2,4]){
      line([...flank(0,c).reverse(),...mid.map(row=>row[c/2]).reverse(),...flank(four?2:1,4-c)]);
      if(four)line([...flank(1,c).reverse(),...mid[c/2],...flank(3,4-c)]);
    }
    return {nodes,fields,road,rail,routes,edges,w:four?17:5,h:four?17:13};
  }
  const two=build(false), cross=build(true);
  const map=s=>s.mode==='four'?cross:two;
  function fits(node,r) {
    return !node.camp&&node.side>=0&&(r===0?node.hq:r===11?node.row>=4:r!==10||node.row>0);
  }
  function create({mode='dark',table=presets(mode)[0],fast=false,local=false,start=0,seed=Math.floor(Math.random()*4294967296)}={}) {
    requireValid(Object.hasOwn(modes,mode)&&presets(mode).includes(table)&&
      typeof fast==='boolean'&&typeof local==='boolean'&&(!local||['open','flip'].includes(mode))&&
      Number.isInteger(seed)&&seed>=0&&seed<=4294967295&&[0,1].includes(start));
    const {nodes,fields}=map({mode}),n=fields.length,rng=random(seed),flip=mode==='flip';
    const board=nodes.map(()=>null);
    const pool=[];
    for(let side=0;side<n;side++){
      const slots=nodes.filter(p=>p.side===side&&!p.camp);
      for(const rank of [0,11,10,9,8,7,6,5,4,3,2,1]){
        for(let k=0;k<counts[rank];k++){
          const piece={side,rank,down:flip,moved:false,wins:0};
          if(flip){pool.push(piece);continue}
          const choices=slots.filter(p=>!board[p.id]&&fits(p,rank));
          const point=choices[Math.floor(rng()*choices.length)];
          board[point.id]=piece;
        }
      }
    }
    if(flip){
      shuffle(pool,rng);
      for(const p of nodes)if(!p.camp)board[p.id]=pool.pop();
    }
    return {mode,table,fast,local,start,seed,board,turn:start,ply:0,quiet:0,
      active:fields.map(()=>true),show:fields.map(()=>false),mines:fields.map(()=>3),
      seats:fields.map((_,i)=>flip?-1:i),prev:[-1,-1],last:null,log:[],result:null,
      history:[],setup:!flip};
  }
  const ally=(a,b)=>a%2===b%2;
  const locked=(s,node)=>node.hq&&s.mode!=='flip'&&s.table!=='loose';
  function canSwap(s,a,b) {
    const x=s.board[a],y=s.board[b],{nodes}=map(s);
    return !!(s.setup&&a!==b&&x?.side===0&&y?.side===0&&fits(nodes[b],x.rank)&&fits(nodes[a],y.rank));
  }
  function deploy(s,list) {
    requireValid(s.setup);
    const ids=map(s).nodes.filter(p=>p.side===0&&!p.camp).map(p=>p.id);
    requireValid(Array.isArray(list)&&list.length===25&&counts.every((count,r)=>list.filter(x=>x===r).length===count)
      &&ids.every((id,i)=>fits(map(s).nodes[id],list[i])));
    ids.forEach((id,i)=>s.board[id].rank=list[i]);
  }
  function layout(s) {
    return map(s).nodes.filter(p=>p.side===0&&!p.camp).map(p=>s.board[p.id].rank);
  }
  function ready(s) {
    requireValid(s.setup);
    s.formation=layout(s);s.setup=false;
  }

  // This is the only position passed to the player interface and computer.
  // Omit seed, formation, replay and all information on the reverse of a tile.
  function view(s,seat=s.turn) {
    const {mode,table,seats,turn,ply,quiet,fast,local,setup,result}=s;
    const side=seats[seat];
    return {mode,table,seats:[...seats],turn,ply,quiet,fast,local,setup,result,
      active:[...s.active],mines:[...s.mines],prev:[...s.prev],last:s.last&&{...s.last},
      board:s.board.map(p=>{
        if(!p)return null;
        if(p.down)return {side:-1,rank:-1,down:true};
        const known=p.side===side||(!setup&&(mode==='open'||mode==='flip'||
          (table==='double'&&ally(p.side,side))||(p.rank===0&&s.show[p.side])));
        return {...p,rank:known?p.rank:-1};
      })};
  }
  function targets(s,from) {
    const p=s.board[from],{nodes,road,rail,routes}=map(s);
    if(!p||p.down||p.rank<1||p.rank===11||locked(s,nodes[from]))return [];
    const out=new Set();
    function tryPoint(to) {
      const q=s.board[to];
      if(!q){out.add(to);return true}
      if(q.down||ally(p.side,q.side)||nodes[to].camp)return false;
      if(s.mode==='flip'&&q.rank===0&&(s.mines[q.side]>0||s.table==='all'&&s.board.some(t=>t?.down)))return false;
      out.add(to);return false;
    }
    road[from].forEach(tryPoint);
    if(p.rank===1||p.rank===10&&s.table==='flight'){
      const queue=[from],seen=new Set(queue);
      for(const i of queue)for(const j of rail[i])if(!seen.has(j)){
        seen.add(j);if(tryPoint(j))queue.push(j);
      }
    }else for(const route of routes[from])for(const j of route)if(!tryPoint(j))break;
    return [...out];
  }
  function actions(s) {
    if(s.setup||s.result)return [];
    const all=[],side=s.seats[s.turn];
    s.board.forEach((p,i)=>{
      if(p?.down)all.push([-1,i]);
      else if(side>=0&&p?.side===side)for(const j of targets(s,i))all.push([i,j]);
    });
    return all;
  }
  function fight(a,b,table) {
    if(a===10||b===10||a===b||b===11&&table==='blast')return 0;
    if(b===11)return a===1?1:-1;
    return a>b?1:-1;
  }
  function strength(s) {
    const total=[0,0];
    for(const p of s.board)if(p)total[p.side%2]+=p.rank===0?10:1;
    return total;
  }
  function finish(s,winner,reason,flag=false) {
    const score=[0,1].map(t=>winner<0?1:t!==winner?0:2+(flag?(['classic','same'].includes(s.table)?1:2):0));
    s.result={winner,reason,score,strength:strength(s)};
  }
  function eliminate(s,side,reason) {
    s.active[side]=false;
    s.board.forEach((p,i)=>{if(p?.side===side)s.board[i]=null});
    const flag=reason==='失旗';
    if(!s.active.some((v,i)=>v&&ally(i,side)))finish(s,1-side%2,colors[side]+'军'+reason,flag);
    return ' · '+colors[side]+'军'+reason+'出局';
  }
  function play(s,move) {
    if(s.result||s.setup||!Array.isArray(move)||move.length!==2||!move.every(Number.isInteger))return false;
    const [from,to]=move,side=s.seats[s.turn],p=s.board[from],q=s.board[to],{nodes}=map(s);
    let msg='',contact=false;
    if(from===-1){
      if(!q?.down)return false;
      q.down=false;
      msg=(s.turn?'乙':'甲')+'翻开 '+nodes[to].label+' '+colors[q.side]+ranks[q.rank];
      if(side===-1&&(s.table==='engineer'?q.rank===1:s.prev[s.turn]===q.side||!s.board.some(x=>x?.down))){
        s.seats[s.turn]=q.side;s.seats[1-s.turn]=1-q.side;
        msg+=' · 定色';
      }
      s.prev[s.turn]=q.side;
    }else{
      if(side<0||p?.side!==side||!targets(s,from).includes(to))return false;
      p.moved=true;
      msg=colors[side]+' '+nodes[from].label+' → '+nodes[to].label;
      s.board[from]=null;
      if(!q)s.board[to]=p;
      else {
        contact=true;
        const outcome=fight(p.rank,q.rank,s.table);
        s.board[to]=outcome>0?p:outcome<0?q:null;
        if(s.board[to])s.board[to].wins++;
        msg+=' '+(outcome>0?'攻胜':outcome<0?'守胜':'同尽');
        for(const dead of [p,q])if(s.board[to]!==dead){
          if(dead.rank===11&&s.mode==='flip')s.mines[dead.side]--;
          if(dead.rank===9&&s.mode!=='flip'){
            s.show[dead.side]=true;msg+=' · '+colors[dead.side]+'亮旗';
          }
          if(dead.rank===0)msg+=eliminate(s,dead.side,'失旗');
        }
      }
    }
    s.last={from,to,contact};s.history.push([from,to]);s.ply++;
    s.quiet=contact?0:s.quiet+1;
    while(!s.result){
      s.turn=(s.turn+1)%s.active.length;
      const next=s.seats[s.turn];
      if(next<0)break;
      if(!s.active[next])continue;
      if(actions(s).length)break;
      msg+=eliminate(s,next,'无棋可走');
    }
    if(!s.result&&s.quiet>=70)finish(s,-1,'连续 70 手未交战');
    if(!s.result&&s.ply>=limit(s)){
      const [a,b]=strength(s);
      if(!s.fast)finish(s,-1,'到达安全手限');
      else finish(s,a===b?-1:a>b?0:1,'快局到限 · 比存军');
    }
    s.log.unshift(s.ply+'　'+msg);
    s.log.length=Math.min(8,s.log.length);
    return true;
  }

  // Replay checked moves from the original deal; never trust a stored board or result.
  function encode(s) {
    const {mode,table,fast,local,start,seed,setup,history}=s;
    return {mode,table,fast,local,start,seed,setup,history,formation:setup?layout(s):s.formation};
  }
  function restore(data) {
    const s=create(data);
    requireValid(typeof data.setup==='boolean'&&Array.isArray(data.history)&&data.history.length<=limit(s));
    if(s.setup){
      deploy(s,data.formation);
      if(!data.setup)ready(s);
    }else requireValid(!data.setup);
    for(const m of data.history)requireValid(play(s,m));
    return s;
  }
  return {ranks,counts,colors,modes,tables,presets,limit,map,random,create,layout,deploy,canSwap,ready,
    ally,locked,view,targets,actions,fight,play,strength,encode,restore};
})();
if(typeof module!=='undefined')module.exports=Junqi;
