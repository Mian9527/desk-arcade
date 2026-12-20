'use strict';
// a1 = 0. 正数是白方，负数是黑方。记录局面时保留易位权及过路格。
const Chess = (() => {
  const P=1,N=2,B=3,R=4,Q=5,K=6, names=' PNBRQK', files='abcdefgh';
  const file=i=>i&7, rank=i=>i>>3, sq=i=>files[file(i)]+(rank(i)+1);
  const at=s=>files.indexOf(s[0])+8*(+s[1]-1);
  const coord=m=>sq(m.a)+sq(m.b)+(m.p?names[m.p].toLowerCase():'');
  const START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  function position(fen=START){
    const [layout,color,castle,ep,quiet='0',full='1']=fen.split(' ');
    const board=[];
    for(const row of layout.split('/').reverse()){
      const start=board.length;
      for(const c of row){
        if(/[1-8]/.test(c)) board.push(...Array(+c).fill(0));
        else if(names.includes(c.toUpperCase())) board.push((c===c.toUpperCase()?1:-1)*names.indexOf(c.toUpperCase()));
        else throw Error('棋子无效');
      }
      if(board.length!==start+8)throw Error('排布无效');
    }
    if(board.length!==64 || [K,-K].some(k=>board.filter(x=>x===k).length!==1)) throw Error('王缺失');
    return {board,side:color==='w'?1:-1,rights:[...'KQkq'].reduce((r,c,i)=>r|(castle.includes(c)?1<<i:0),0),
      ep:ep==='-'?-1:at(ep),quiet:+quiet,full:+full};
  }
  const rays=[],knights=[],kings=[];
  for(let i=0;i<64;i++){
    const trace=([x,y])=>{
      const a=[];
      for(let f=file(i)+x,r=rank(i)+y;f>=0&&f<8&&r>=0&&r<8;f+=x,r+=y)a.push(f+8*r);
      return a;
    };
    const first=a=>a[0];
    rays.push([[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]].map(trace));
    kings.push(rays[i].map(first).filter(Number.isInteger));
    knights.push([[1,2],[-1,2],[1,-2],[-1,-2],[2,1],[-2,1],[2,-1],[-2,-1]].map(trace).map(first).filter(Number.isInteger));
  }
  function attacked(board,i,s){
    const center=i-8*s;
    if((file(i)>0&&board[center-1]===s)||(file(i)<7&&board[center+1]===s))return true;
    for(const a of knights[i])if(board[a]===s*N)return true;
    for(const a of kings[i])if(board[a]===s*K)return true;
    for(let j=0;j<8;j++){
      for(const a of rays[i][j]){
        const p=board[a]*s;
        if(!p)continue;
        if(p===Q||p===(j<4?R:B))return true;
        break;
      }
    }
    return false;
  }
  const check=(g,s=g.side)=>attacked(g.board,g.board.indexOf(s*K),-s);
  const corners={0:2,7:1,56:8,63:4};
  // Only called for generated moves.
  function apply(g,m){
    const {a,b,p,pass,castle}=m,s=g.side,board=g.board.slice(),pawn=board[a]===s;
    let rights=g.rights&~(corners[a]|corners[b]);
    if(board[a]===s*K)rights&=s===1?12:3;
    const quiet=pawn||board[b]?0:g.quiet+1;
    board[b]=p?s*p:board[a]; board[a]=0;
    if(pass)board[b-8*s]=0;
    if(castle){
      board[a+(b>a?3:-4)]=0;
      board[(a+b)/2]=s*R;
    }
    return {board,side:-s,rights,ep:pawn&&Math.abs(a-b)===16?(a+b)/2:-1,quiet,full:g.full+(s<0?1:0)};
  }
  function moves(g){
    const {board:d,side:s}=g,king=d.indexOf(K*s),list=[];
    for(let a=0;a<64;a++){
      const t=d[a]*s;
      if(t<=0)continue;
      function add(b,pass=false,castle=false){
        if(d[b]*s>0||d[b]===-s*K)return;
        // 临时挪开过路兵，避免放过横向牵制。易位终点按车挪动后的棋盘检查。
        const take=d[b],rook=a+(b>a?3:-4);
        d[b]=d[a];d[a]=0;
        if(pass)d[b-s*8]=0;
        if(castle){d[rook]=0;d[(a+b)/2]=R*s}
        const bad=attacked(d,t===K?b:king,-s);
        if(castle){d[rook]=R*s;d[(a+b)/2]=0}
        if(pass)d[b-s*8]=-s;
        d[a]=d[b];d[b]=take;
        if(bad)return;
        const capture=pass?P:Math.abs(take);
        if(t===P&&(b<8||b>=56)){
          for(const p of [Q,R,B,N])list.push({a,b,p,capture});
        }else list.push({a,b,pass,castle,capture});
      }
      if(t===P){
        const b=a+8*s;
        if(d[b]===0){
          add(b);
          if(rank(a)===(s>0?1:6)&&!d[b+8*s])add(b+8*s);
        }
        for(const c of [b-1,b+1]){
          if(Math.abs(file(c)-file(a))!==1)continue;
          if(d[c]*s<0)add(c);
          else if(c===g.ep&&!d[c]&&d[c-8*s]===-s)add(c,true);
        }
      }else if(t===N||t===K){
        for(const b of (t===K?kings:knights)[a])add(b);
        if(t!==K||a!==(s>0?4:60)||!g.rights||attacked(d,a,-s))continue;
        for(const dir of [1,-1]){
          const mask=(s>0?1:4)*(dir===1?1:2);
          if((g.rights&mask)&&d[a+(dir===1?3:-4)]===s*R&&!d[a+dir]&&!d[a+2*dir]&&
             (dir===1||!d[a-3])&&!attacked(d,a+dir,-s))add(a+dir*2,false,true);
        }
      }else{
        for(let j=t===B?4:0;j<(t===R?4:8);j++){
          for(const b of rays[a][j]){
            add(b);
            if(d[b])break;
          }
        }
      }
    }
    return list;
  }
  function key(g,legal){
    const ep=g.ep>=0&&(legal||moves(g)).some(m=>m.pass)?g.ep:'-';
    return g.board.map(x=>String.fromCharCode(71+x)).join('')+':'+g.side+':'+g.rights+':'+ep;
  }
  function insufficient(g){
    const minor=[];
    for(let i=0;i<64;i++){
      const t=Math.abs(g.board[i]);
      if(t===0||t===K)continue;
      if(t!==B&&t!==N)return false;
      minor.push(t===N?2:(file(i)+rank(i))%2);
    }
    return minor.length<=1||minor.every(t=>t<2&&t===minor[0]);
  }
  function result(g,legal,repeat=1){
    if(!legal.length)return check(g)?{winner:-g.side,reason:'将死'}:{winner:0,reason:'逼和'};
    if(insufficient(g))return {winner:0,reason:'子力不足'};
    if(repeat>=3)return {winner:0,reason:'三次重复'};
    if(g.quiet>=100)return {winner:0,reason:'五十回合无吃子或动兵'};
    return null;
  }
  function notation(g,m,legal,next,replies){
    const t=Math.abs(g.board[m.a]);
    let name='';
    if(m.castle)name=m.b>m.a?'O-O':'O-O-O';
    else{
      if(t===P)name=m.capture?files[file(m.a)]:'';
      else{
        name=names[t];
        const others=legal.filter(v=>v.b===m.b&&v.a!==m.a&&g.board[v.a]===g.board[m.a]);
        if(others.length){
          if(!others.some(v=>file(v.a)===file(m.a)))name+=files[file(m.a)];
          else if(!others.some(v=>rank(v.a)===rank(m.a)))name+=rank(m.a)+1;
          else name+=sq(m.a);
        }
      }
      name+=(m.capture?'x':'')+sq(m.b)+(m.p?'='+names[m.p]:'');
    }
    return name+(check(next)?(replies.length?'+':'#'):'');
  }

  // 对攻方取最短路线，对守方要求每个合法答法都有后续。
  function force(g,attacker,left){
    const legal=moves(g);
    if(!legal.length)return g.side!==attacker&&check(g)?[]:null;
    if(left<=0||insufficient(g))return null;
    const attack=g.side===attacker;
    let best=null;
    for(const m of legal){
      const n=apply(g,m);
      if(attack&&left===1&&!check(n))continue;
      const rest=force(n,attacker,left-(attack?1:0));
      if(!rest){
        if(!attack)return null;
      }else if(!best||(attack?rest.length+1<best.length:rest.length+1>best.length)){
        best=[coord(m),...rest];
        if(attack&&best.length===1)break;
      }
    }
    return best;
  }
  const puzzles=[
    ['潮门','6k1/5ppp/8/8/3P4/6P1/5P1P/4R1K1 w - -',1,'对方的兵挡住了退路。用车封锁最后一排。'],
    ['斜阳','rnbqkbnr/ppp2ppp/3p4/4p3/6P1/P4P2/1PPPP2P/RNBQKBNR b KQkq -',1,'白王身边的兵已经离开。沿斜线切入。'],
    ['暗礁','6rk/6pp/8/4N3/8/8/6PP/6K1 w - -',1,'被自己人围住的王最怕马。'],
    ['逆流','7n/5P1k/5K1p/3B4/8/8/8/8 w - -',1,'升变后要能隔格将军。象的斜线也将随之打开。'],
    ['引航','8/8/8/8/8/3K1Q2/8/k7 w - -',2,'让白王靠近，留给对方一条窄路。'],
    ['双桅','8/4R3/7K/2R5/8/7k/8/8 w - -',2,'两车分工，一辆封线，一辆将军。'],
    ['回声','8/8/8/2Q5/2r5/8/5K1k/8 w - -',2,'迫使对方用车挡住将军，再取下它。'],
    ['风眼','8/3p4/8/7p/8/7k/3Q1K2/8 w - -',2,'瞄准边线的兵，留心它也能向前一步。'],
    ['归港','8/8/8/8/3K4/5Q2/8/k7 w - -',3,'缩小黑王的活动范围，再把白王送到前线。'],
  ].map(([title,fen,limit,tip])=>({title,fen,limit,tip}));
  return {position,START,apply,check,moves,key,result,insufficient,coord,notation,at,sq,force,puzzles};
})();
if(typeof module!=='undefined')module.exports=Chess;
