'use strict';
(function (root) {
  // Row zero is Black's home rank. A move is 100 * origin + destination.
  const K=1,A=2,E=3,H=4,R=5,C=6,P=7;
  const x=i=>i%9, y=i=>Math.floor(i/9);
  const square=(a,b)=>a<0||b<0||a>8||b>9?-1:b*9+a;
  const cross=(i,s)=>s===1?i<45:i>=45;
  const palace=(i,s)=>i>=0&&x(i)>=3&&x(i)<=5&&(s===1?i>=63:i<27);
  const from=m=>Math.floor(m/100), to=m=>m%100;
  const units=' KAEHRCP';
  const name=p=>(p>0?' 帅仕相马车炮兵':' 将士象马车炮卒')[Math.abs(p)];
  const initial='rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR';
  function layout(str=initial) {
    const b=[];
    for(const row of str.split('/')){
      const n=b.length;
      for(const c of row){
        if(/[1-9]/.test(c)) b.push(...Array(+c).fill(0));
        else {
          const p=units.indexOf(c.toUpperCase());
          if(p<=0)throw Error('棋子');
          b.push(c===c.toUpperCase()?p:-p);
        }
      }
      if(b.length-n!==9)throw Error('横线');
    }
    if(b.length!==90||!palace(b.indexOf(K),1)||!palace(b.indexOf(-K),-1))throw Error('九宫');
    return b;
  }
  const orth=[[0,-1],[-1,0],[1,0],[0,1]], diag=[[-1,-1],[1,-1],[-1,1],[1,1]];
  const rays=[], steps=[], horses=[], riders=[], elephants=[], guards=[];
  for(let i=0;i<90;i++){
    const at=(a,b)=>square(x(i)+a,y(i)+b);
    rays[i]=orth.map(([a,b])=>{
      const list=[];
      for(let j=1;at(a*j,b*j)>=0;j++) list.push(at(a*j,b*j));
      return list;
    });
    steps[i]=orth.map(d=>at(...d)).filter(j=>j>=0);
    guards[i]=diag.map(d=>at(...d)).filter(j=>j>=0);
    horses[i]=[]; riders[i]=[]; elephants[i]=[];
    for(const [a,b] of diag){
      for(const [u,v] of [[2*a,b],[a,2*b]]){
        const j=at(u,v);
        if(j>=0){
          horses[i].push([j,at(Math.trunc(u/2),Math.trunc(v/2))]);
          riders[i].push([j,at(a,b)]);
        }
      }
      if(at(2*a,2*b)>=0)elephants[i].push([at(2*a,2*b),at(a,b)]);
    }
  }
  // Only these attacks can reach the opposing palace in a legal game.
  function checked(b,s) {
    const k=b.indexOf(s*K), enemy=-s;
    if(k<0)return true;
    if(b[k-s*9]===enemy*P||b[k-1]===enemy*P||b[k+1]===enemy*P)return true;
    for(const [j,leg] of riders[k])if(b[j]===enemy*H&&!b[leg])return true;
    for(const ray of rays[k]){
      let screen=false;
      for(const j of ray){
        const p=b[j]; if(!p)continue;
        if(screen){if(p===enemy*C)return true; break}
        if(p===enemy*R||p===enemy*K)return true;
        screen=true;
      }
    }
    return false;
  }
  function apply(b,m){
    const i=from(m),j=to(m), victim=b[j];
    b[j]=b[i]; b[i]=0; return victim;
  }
  function revert(b,m,p){
    b[from(m)]=b[to(m)]; b[to(m)]=p;
  }
  function legal(b,s,only=-1,cap=false){
    const moves=[];
    for(let i=only>=0?only:0;i<(only>=0?only+1:90);i++){
      const p=b[i]; if(!(p*s>0))continue;
      function add(j){
        const d=b[j];
        if(j<0||d*s>0||d===-s*K||(cap&&!d))return;
        b[j]=p; b[i]=0;
        if(!checked(b,s))moves.push(i*100+j);
        b[i]=p; b[j]=d;
      }
      switch(Math.abs(p)){
        case K: for(const j of steps[i])if(palace(j,s))add(j); break;
        case A: for(const j of guards[i])if(palace(j,s))add(j); break;
        case E: for(const [j,eye] of elephants[i])if(!cross(j,s)&&!b[eye])add(j); break;
        case H: for(const [j,leg] of horses[i])if(!b[leg])add(j); break;
        case R:
        case C:
          for(const ray of rays[i]){
            let screen=false;
            for(const j of ray){
              if(!b[j]){if(!screen&&!cap)add(j);continue}
              if(screen||p===s*R){add(j);break}
              screen=true;
            }
          }
          break;
        case P:
          if(y(i)!==(s===1?0:9))add(i-9*s);
          if(cross(i,s)){if(x(i)>0)add(i-1); if(x(i)<8)add(i+1)}
          break;
      }
    }
    return moves;
  }
  // Let the normal move generator remain the only authority on legality.
  function explain(b,i,j){
    if(![i,j].every(q=>Number.isInteger(q)&&q>=0&&q<90)||!b[i]||i===j)return '请重新选择棋子和落点。';
    const p=b[i],s=Math.sign(p),a=x(j)-x(i),d=y(j)-y(i),u=Math.abs(a),v=Math.abs(d);
    switch(Math.abs(p)){
      case K:if(!palace(j,s)||u+v!==1)return '将帅只在九宫内横走或直走一步。';break;
      case A:if(!palace(j,s)||u!==1||v!==1)return '士只能在九宫内斜走一格。';break;
      case E:
        if(cross(j,s))return '象不能过河。';
        if(u!==2||v!==2)return '象沿斜线走两格。';
        if(b[(i+j)/2])return '象眼被塞住了，斜线中点必须空着。';
        break;
      case H:
        if(u*v!==2)return '马走日字，一边两格，另一边一格。';
        if(b[i+Math.trunc(a/2)+9*Math.trunc(d/2)])return '蹩马腿了，先走的那一格有子。';
        break;
      case R:case C:{
        if(u&&v)return '车和炮都要沿横线或竖线走。';
        const delta=Math.sign(j-i)*(u?1:9);
        let screens=0;
        for(let q=i+delta;q!==j;q+=delta)if(b[q])screens++;
        if(Math.abs(p)===C&&b[j]&&screens!==1)return '炮吃子要隔一枚棋子，当前隔了 '+screens+' 枚。';
        if(screens&&!(Math.abs(p)===C&&b[j]))return '路上有子挡住，不能直接穿过。';
        break;
      }
      case P:
        if(d*s>0)return '兵卒不能后退。';
        if(a&&!cross(i,s))return '兵卒要过河后才能横走。';
        if(u+v!==1)return '兵卒每次只能走一步。';
        break;
    }
    const copy=b.slice();apply(copy,100*i+j);
    const k=copy.indexOf(K),l=copy.indexOf(-K);
    if(x(k)===x(l)&&rays[k][0].every(q=>q<=l||!copy[q]))return '这一步会让将帅直接照面。';
    return '这一步会让己方将帅受攻，请改走别处。';
  }
  const digit=(n,s)=>s===1?'〇一二三四五六七八九'[n]:String(n);
  function notation(b,m){
    const i=from(m),j=to(m),p=b[i],s=Math.sign(p),dy=(y(i)-y(j))*s;
    const file=k=>digit(s===1?9-x(k):x(k)+1,s);
    let head=name(p)+file(i);
    if(Math.abs(p)>=H){
      const line=[];
      for(let k=x(i);k<90;k+=9)if(b[k]===p)line.push(k);
      if(s<0)line.reverse();
      if(line.length>1){
        const a=line.indexOf(i);
        head=(a===0?'前':a===line.length-1?'后':line.length===3?'中':digit(a+1,s))+name(p);
        if(Math.abs(p)===P)head+=file(i);
      }
    }
    return head+(dy===0?'平':dy>0?'进':'退')+(x(i)===x(j)?digit(Math.abs(dy),s):file(j));
  }
  function key(b,s){return String.fromCharCode(s+9,...b.map(v=>v+9))}
  function cycle(history){
    const end=history.length-1, k=history[end].key;
    let times=1;
    for(let i=end-2;i>=0;i-=2){
      if(history[i].key!==k||++times<3)continue;
      const always=[true,true];
      for(let j=i+1;j<=end;j++)if(!history[j].check)always[j%2]=false;
      return always[0]===always[1]?{win:0,why:'三次重复'}:{win:always[1]?-1:1,why:'单方长将判负'};
    }
    return null;
  }
  function outcome(g){
    const {board:b,side:s,log,quiet}=g;
    if(!legal(b,s).length)return {win:-s,why:checked(b,s)?'将死':'困毙'};
    const rep=cycle(log);
    if(rep)return rep;
    if(!b.some(p=>Math.abs(p)>=H))return {win:0,why:'双方仅余守子'};
    if(quiet>=120||log.length>480)return {win:0,why:quiet>=120?'连续 120 手未吃子':'达到 480 手'};
    if(g.mode==='puzzle'&&log.length>=puzzles[g.index].limit*2)return {win:-1,why:'超过杀棋步数'};
    return null;
  }
  function create(mode='solo',index=0,level=1,human=1,version=2){
    if(!['solo','pair','puzzle','trail'].includes(mode)||![0,1,2].includes(level)||![1,-1].includes(human)||!Number.isInteger(index))throw Error('棋局参数');
    const item=mode==='trail'?routes[index]:mode==='puzzle'?puzzles[index]:null;
    if(!item&&(mode==='trail'||mode==='puzzle'||index!==0))throw Error('未找到棋局');
    // An unfinished v1 pass must replay from its original diagram, including
    // the second black advisor. New games and restarts use the revised setup.
    const oldSetup=version===1&&item?.previousFen;
    const board=layout(oldSetup||item?.fen);
    if(item?.line){
      let s=1;
      for(const m of item.line){if(!legal(board,s).includes(m))throw Error('开局 '+m);apply(board,m);s=-s}
    }
    return {mode,index,version:item?.previousFen&&!oldSetup?2:1,
      level:item?item.level??2:level,human:item||mode==='pair'?1:human,
      board,side:1,quiet:0,log:[{key:key(board,1),check:checked(board,1),board:board.slice(),quiet:0}],result:null};
  }
  function play(g,m){
    const {board:b,side:s}=g;
    if(g.result||!Number.isInteger(m)||m<0||m>=9000||!legal(b,s,from(m)).includes(m))return false;
    const label=notation(b,m), captured=apply(b,m);
    g.side=-s; g.quiet=captured?0:g.quiet+1;
    g.log.push({m,label,captured,quiet:g.quiet,board:b.slice(),key:key(b,-s),check:checked(b,-s)});
    g.result=outcome(g);
    return true;
  }
  function undo(g){
    const n=g.log.length-1;
    let count=g.mode==='pair'||g.side!==g.human?1:2;
    if(n<count)return false;
    g.log.length-=count;
    const last=g.log.at(-1);
    g.board=last.board.slice();g.quiet=last.quiet;g.side=g.log.length%2?1:-1;g.result=null;
    return true;
  }
  function save(g){
    return {v:g.version,mode:g.mode,index:g.index,human:g.human,level:g.level,moves:g.log.slice(1).map(t=>t.m)};
  }
  function restore(obj){
    if(!obj||![1,2].includes(obj.v)||!Array.isArray(obj.moves)||obj.moves.length>480||typeof obj.mode!=='string')throw Error('棋谱异常');
    const g=create(obj.mode,obj.index,obj.level,obj.human,obj.v);
    if(g.version!==obj.v)throw Error('棋局版本不符');
    for(const m of obj.moves)if(!play(g,m))throw Error('非法着法');
    return g;
  }

  const worth=[0,20000,210,215,425,925,455,100];
  function evaluate(b){
    let score=0;
    for(let i=0;i<90;i++){
      const p=b[i];if(!p)continue;
      const s=Math.sign(p), kind=Math.abs(p), rank=s===1?9-y(i):y(i), center=4-Math.abs(x(i)-4);
      let v=worth[kind];
      switch(kind){
        case H: v+=center*9+Math.min(rank,9-rank)*6;
          for(const [j,leg] of horses[i])if(!b[leg]&&b[j]*s<=0)v+=5;
          break;
        case P: v+=rank>=5?80+center*14+(rank===9?-75:rank*5):center*3+(rank===4?10:0); break;
        case C: case R:
          v+=center*3+(rank>0&&kind===R?15:0);
          for(const ray of rays[i])for(const j of ray){
            if(b[j]){if(b[j]*s<0)v+=4;break}
            v+=kind===R?4:1;
          }
          break;
        case K:v-=rank*18+(center===4?0:12);break;
        case E: if(center===4)v+=9;break;
      }
      score+=s*v;
    }
    return score;
  }
  // Iterative deepening. Extend unstable leaves through captures and check evasions.
  function choose(g,options={}){
    if(g.result)return null;
    const b=g.board.slice(), tier=g.level, budget=options.nodes??[550,14000,53000][tier];
    const depthMax=options.depth??[1,4,6][tier];
    const memo=new Map(), history=g.log.slice(), killers=[], M=50000;
    let nodes=0,best=legal(b,g.side)[0],completed=0,score=0;
    const stop={};
    function search(s,depth,alpha,beta,ply,quiet){
      if(++nodes>budget)throw stop;
      const last=history.at(-1), check=last.check;
      const hash=last.key, orig=alpha;
      if(ply){
        const rep=cycle(history);
        if(rep)return rep.win*s*(M-ply);
        if(quiet>=120||history.length>480)return 0;
      }
      const old=memo.get(hash);
      if(old&&old.depth>=depth&&ply>0&&depth>0&&old.quiet===quiet){
        if(old.type===0||old.type===1&&old.val>=beta||old.type===-1&&old.val<=alpha)return old.val;
      }
      const tactical=depth<=0&&!check;
      const moves=legal(b,s,-1,tactical);
      if(!moves.length&&(!tactical||!legal(b,s).length))return ply-M;
      if(depth<=-4)return s*evaluate(b);
      let value=-Infinity,pick;
      if(tactical){
        value=s*evaluate(b);
        if(value>=beta)return value;
        alpha=Math.max(alpha,value);
      }
      function priority(m){
        if(m===(ply?old?.move:best))return 1e6;
        const v=worth[Math.abs(b[to(m)])];
        return v?20*v-worth[Math.abs(b[from(m)])]:killers[ply]===m?500:0;
      }
      moves.sort((a,b)=>priority(b)-priority(a));
      for(const m of moves){
        const victim=apply(b,m);
        history.push({key:key(b,-s),check:checked(b,-s)});
        const val=-search(-s,depth-1,-beta,-alpha,ply+1,victim?0:quiet+1);
        history.pop(); revert(b,m,victim);
        if(val>value){value=val;pick=m}
        if(val>alpha)alpha=val;
        if(alpha>=beta){if(!victim)killers[ply]=m;break}
      }
      if(depth>0)memo.set(hash,{depth,val:value,move:pick,quiet,type:value<=orig?-1:value>=beta?1:0});
      return value;
    }
    for(let d=1;d<=depthMax;d++){
      try{
        const v=search(g.side,d,-Infinity,Infinity,0,g.quiet);
        best=memo.get(g.log.at(-1).key)?.move??best;completed=d;score=v;
        if(Math.abs(v)>M-500)break;
      }catch(e){if(e!==stop)throw e;break}
    }
    return {move:best,nodes,depth:completed,score};
  }
  const puzzles=[
    {title:'并舟',limit:1,fen:'4k4/3R5/8R/p7p/9/4P4/9/9/9/4K4',clue:'一车封住退路，另一车沉底。'},
    {title:'隔岸',limit:1,fen:'3aka3/9/3C5/9/4C4/9/9/9/9/4K4',clue:'双炮对准黑将，前炮为后炮搭架。'},
    {title:'落蹄',limit:1,fen:'3a1k3/4R4/9/p3H3p/9/4P4/9/9/9/4K4',clue:'车已封住将门，马从中路向右跃。'},
    {title:'叩关',limit:2,fen:'4ka2h/9/5R3/p6Rp/9/4P4/9/9/9/4K4',clue:'靠近中路的车先将军，再看是黑将还是士应战。'},
    {title:'听潮',limit:2,fen:'3ak1e2/1C7/9/pH6p/2C6/4P4/9/9/9/4K4',clue:'底线黑士是炮架，另一炮与马分别接应。'},
    {title:'归雁',limit:3,fen:'2eak4/9/c7H/p7p/1R7/4P4/9/9/9/4K4',clue:'边马跳进将军，若黑将平移，诱炮拦车。'},
    {title:'破浪',limit:3,fen:'3akr3/5P3/7R1/pC6p/9/4P4/9/9/9/4K4',clue:'中路车先发难，兵借势拔士，迫将让路。'}
  ];
  // These two endgames introduce a three-ply opponent between the beginner
  // stages and the full intermediate search on the fourth pass.
  const thirdStageSearch={nodes:4200,depth:3};
  const routes=[
    {title:'溪口 · 双车',level:0,fen:'2eakae2/9/8r/2p3p2/9/9/2P1P1P2/R7R/9/2EAKAE2',tip:'双车对单车。先抢肋道，留一车守住底线。'},
    {title:'柳渡 · 兵林',level:0,fen:'2eakae2/9/2h3h2/4p4/9/2P3P2/4P4/2H3H2/9/2EAKAE2',tip:'双马护送过河兵。中央兵过河后能左右控线。'},
    {title:'石桥 · 炮台',level:0,fen:'2eakae2/9/1c5c1/2p1p1p2/9/9/P1P1P1P1P/1C5C1/9/2EAKAE2',tip:'双炮争先。留好炮架，别急着把兵兑光。'},
    {title:'汀洲 · 纵马',level:0,fen:'2eaka3/9/1c4h2/p3p1p2/9/9/P1P1P1P2/2H3H2/9/2EAKAE2',tip:'双马对马炮。避开炮的长线，从两翼接近。'},
    {title:'松岭 · 争先',level:1,search:thirdStageSearch,
      previousFen:'2eakae2/9/r1h6/2p1p1p2/9/P8/2P1P1P2/2H5R/9/2EAKAE2',
      fen:'2e1kae2/9/r1h6/2p1p1p2/9/P8/2P1P1P2/2H5R/9/2EAKAE2',
      tip:'车马残局。车一进二抢河沿，再调马攻入九宫。'},
    {title:'云坞 · 横江',level:1,search:thirdStageSearch,
      previousFen:'2eakae2/9/r6c1/2p1p1p2/9/6P2/2P1P3P/1C6R/9/2EAKAE2',
      previousTip:'车炮残局。车抢开线，炮遥控对岸。',
      fen:'2e1kae2/9/r6c1/2p1p1p2/9/6P2/2P1P3P/1C6R/9/2EAKAE2',
      tip:'车炮残局。黑方缺一士，可沉炮借象将军，趁机出车。'},
    {title:'山门 · 中炮',level:1,line:[7067,724,8869,120],example:8988,tip:'中炮已就位。试试车一平二，抢先占住右侧直线。'},
    {title:'栈道 · 飞相',level:1,line:[8367,1922,8869,724],example:8172,tip:'飞相稳住中路。车九进一，准备横车支援另一翼。'},
    {title:'绝顶 · 先手',level:2,line:[],example:6467,tip:'全阵先手。可用炮八平五试探，再看对手如何出马。'},
    {title:'天池 · 对炮',level:2,line:[6467,2522,8265,724],example:8182,tip:'双方中炮相对。试试车九平八，为过河压马做准备。'}
  ];
  function suggest(g){
    if(g.result||g.mode==='puzzle')return null;
    // The first hint demonstrates the opening lesson. Later hints search
    // the live position, independent of the line chosen by the player.
    if(g.mode==='trail'&&g.log.length===1&&routes[g.index].example)return routes[g.index].example;
    return choose(g,{nodes:4200,depth:3}).move;
  }
  function trailNote(g){
    if(g.mode!=='trail'||g.result||g.side!==g.human)return '';
    const route=routes[g.index];
    if(g.log.length===1)return g.version===1&&route.previousTip?route.previousTip:route.tip;
    const last=g.log.at(-1);
    for(let j=g.log.length-5;j>=g.log.length-1-g.quiet;j-=2){
      if(g.log[j].key===last.key)return '局面已第二次出现。和棋不能过关，试试换路进攻。';
    }
    if(g.quiet>=90)return '已连续 '+g.quiet+' 手没有吃子，满 120 手判和。';
    return '';
  }
  // Exact short-problem defence. Refute a wrong move whenever a defence exists.
  function defend(g){
    const left=puzzles[g.index].limit-Math.ceil((g.log.length-1)/2);
    const b=g.board.slice();
    function forced(n){
      for(const m of legal(b,1)){
        const v=apply(b,m);
        const answers=legal(b,-1);
        const wins=!answers.length||n>1&&answers.every(t=>{
          const u=apply(b,t),yes=forced(n-1); revert(b,t,u); return yes;
        });
        revert(b,m,v);
        if(wins)return true;
      }
      return false;
    }
    const list=legal(b,-1);
    for(let n=left;n>=1;n--){
      for(const m of list){
        const p=apply(b,m),win=forced(n);revert(b,m,p);
        if(!win)return m;
      }
    }
    return list[0];
  }
  function respond(g){
    if(g.result||g.mode==='pair'||g.side===g.human)return null;
    if(g.mode==='puzzle')return defend(g);
    const route=g.mode==='trail'?routes[g.index]:null;
    return choose(g,g.version===1&&route?.previousFen?undefined:route?.search).move;
  }
  const api={explain,respond,suggest,trailNote,layout,initial,legal,apply,revert,checked,from,to,key,cycle,notation,name,create,play,undo,restore,save,choose,puzzles,routes};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.Xiangqi=api;
})(globalThis);
