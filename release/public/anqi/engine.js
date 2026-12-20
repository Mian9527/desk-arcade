'use strict';
// The board is public. A covered half-board tile is 8. A covered Jieqi piece
// carries only its starting role, signed like all red (+) and black (-) men.
const Anqi = (() => {
  const tables = {
    folk: {name:'民间翻翻棋', quiet:50, win:3, draw:1},
    taiwan: {name:'台湾暗棋', quiet:60, win:4, draw:1},
    yue: {name:'粤式揭棋', quiet:120, win:6, draw:2}
  };
  const men = [1,2,2,3,3,4,4,5,5,6,6,7,7,7,7,7];
  const axes = [[1,0],[-1,0],[0,1],[0,-1]];
  const diagonal = [[1,1],[1,-1],[-1,1],[-1,-1]];
  const horse = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
  const dark = p => Math.abs(p)>=8;
  const role = p => Math.abs(p)%10;
  const face = p => (p>0?' 帅仕相车马炮兵':' 将士象车马炮卒')[role(p)];
  const side = p => p>0?'红':'黑';
  const width = s => s.mode==='yue'?9:8;
  const coord = (s,i) => String.fromCharCode(65+i%width(s))+(1+Math.floor(i/width(s)));
  const key = s => s.turn+'|'+s.board.join(',');
  const seat = (s,color=s.turn) => s.first ^ Number(color!==(s.firstColor||1));
  function shuffle(list,rng){
    for(let i=list.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1));
      [list[i],list[j]]=[list[j],list[i]];
    }
    return list;
  }
  function decks(mode){
    return mode==='yue'?[men.slice(1),men.slice(1).map(x=>-x)]:[men.concat(men.map(x=>-x))];
  }
  function init(mode,short,first,order){
    const full=mode==='yue', board=Array(full?90:32).fill(full?0:8);
    if(full){
      const formation=[14,15,13,12,1,12,13,15,14,0,0,0,0,0,0,0,0,0,0,16,0,0,0,0,0,16,0,17,0,17,0,17,0,17,0,17];
      formation.forEach((p,i)=>{board[i]=p?-p:0; board[89-i]=p;});
    }
    const s={mode,short,first,firstColor:full?1:0,board,turn:1,quiet:0,ply:0,
      lost:[[],[]],history:[],result:null,log:[]};
    s.history.push({key:key(s),check:0});
    return {s,order,stock:order.map(d=>d.slice()),actions:[]};
  }
  function newGame(mode='folk',short=false,first=0,rng=Math.random){
    if(!Object.hasOwn(tables,mode))throw Error('棋桌不存在');
    return init(mode,short,first,decks(mode).map(d=>shuffle(d,rng)));
  }
  function beats(a,b){
    const x=role(a),y=role(b);
    if(x===6 || (x===1 && y===7))return false;
    return x<=y || (x===7 && y===1);
  }
  // Generate destinations without consulting the stock. For a flip from == to.
  function targets(s,i){
    const b=s.board,p=b[i],w=width(s),x=i%w,y=Math.floor(i/w),c=Math.sign(p),r=role(p);
    const full=w===9, out=[];
    const at=(a,h)=>a<0||a>=w||h<0||h>=b.length/w?-1:h*w+a;
    function add(a,h){
      const j=at(a,h);
      if(j>=0 && b[j]*c<=0)out.push(j);
    }
    if(!full && r!==6){
      for(const [dx,dy] of axes){
        const j=at(x+dx,y+dy);
        if(j>=0 && (!b[j] || (!dark(b[j]) && b[j]*c<0 && beats(p,b[j]))))out.push(j);
      }
    }else if(r===4||r===6){
      for(const [dx,dy] of axes){
        let screen=false;
        for(let n=1;;n++){
          const j=at(x+dx*n,y+dy*n);
          if(j<0)break;
          if(!b[j]){
            if(!screen && (full || (s.mode==='taiwan' && n===1)))out.push(j);
          }else if(r===6&&!screen)screen=true;
          else{
            if(!full && dark(b[j]) ? s.mode==='folk' : b[j]*c<0)out.push(j);
            break;
          }
        }
      }
    }else if(r<=2){
      for(const [dx,dy] of r===1?axes:diagonal){
        const a=x+dx,h=y+dy;
        if((r===2&&!dark(p)) || (a>=3&&a<=5&&(c>0?h>=7:h<=2)))add(a,h);
      }
      if(r===1){
        for(let h=y-c;at(x,h)>=0;h-=c){
          const q=b[at(x,h)];
          if(q){if(q===-c)out.push(at(x,h));break;}
        }
      }
    }else if(r===3){
      for(const [dx,dy] of diagonal){
        const h=y+2*dy;
        if(dark(p)&&(c>0?h<5:h>=5))continue;
        if(!b[at(x+dx,y+dy)])add(x+dx*2,h);
      }
    }else if(r===5){
      for(const [dx,dy] of horse){
        if(!b[at(x+Math.trunc(dx/2),y+Math.trunc(dy/2))])add(x+dx,y+dy);
      }
    }else if(r===7){
      add(x,y-c);
      if(c>0?y<=4:y>=5){add(x-1,y);add(x+1,y);}
    }
    return out;
  }
  function hit(s,c,j){
    return s.board.some((p,i)=>p!==8 && p*c>0 && targets(s,i).includes(j));
  }
  function check(s,c=s.turn){
    return s.mode==='yue' && hit(s,-c,s.board.indexOf(c));
  }
  function shifted(s,from,to,p){
    const board=s.board.slice();
    board[from]=0;board[to]=p;
    return {...s,board};
  }
  function legal(s){
    if(s.result)return [];
    const out=[];
    s.board.forEach((p,from)=>{
      if(p===8)out.push({from,to:from});
      else if(p*s.turn>0){
        for(const to of targets(s,from)){
          // A reveal changes friendly attacks but cannot change king safety.
          if(s.mode==='yue' && (s.board[to]===-s.turn || check(shifted(s,from,to,p))))continue;
          out.push({from,to});
        }
      }
    });
    return out;
  }
  function adjudicate(s){
    const win=(winner,reason)=>({winner,reason});
    const [red,black]=s.lost.map(a=>a.length);
    if(Math.max(red,black)===16)return win(red>black?-1:1,'全军覆没');
    if(!legal(s).length)return win(-s.turn,check(s)?'将死':'困毙');
    if(s.short && Math.max(red,black)>=3)return win(red>black?-1:1,'先取三子');
    const repeats=[];
    const now=key(s);
    s.history.forEach((h,i)=>{if(h.key===now)repeats.push(i);});
    if(repeats.length>=3){
      if(s.mode==='yue'){
        const cycle=s.history.slice(repeats.at(-3)+1);
        const checking=[1,-1].filter(c=>cycle.every(h=>h.mover!==c||h.check===c));
        if(checking.length===1)return win(-checking[0],'单方长将判负');
      }
      return win(0,'同方同局面三现');
    }
    if(s.short && s.ply>=40)return win(Math.sign(black-red),'四十手比取子');
    if(s.quiet>=tables[s.mode].quiet)return win(0,'达到静手上限');
    return null;
  }
  function play(g,m){
    const {s,stock}=g;
    if(!m || !legal(s).some(a=>a.from===m.from && a.to===m.to))return false;
    const {from,to}=m,b=s.board,p=b[from],flip=from===to,full=s.mode==='yue';
    const draw=v=>stock[Number(full&&v<0)].pop();
    const taken=flip?0:b[to];
    const victim=taken===8?draw(taken):taken;
    // Retire captured covered material without exposing its identity.
    if(full && dark(taken))draw(taken);
    if(victim)s.lost[Number(victim<0)].push(dark(victim)?Math.sign(victim)*10:victim);
    b[from]=0;
    b[to]=dark(p)?draw(p):p;
    if(!s.firstColor)s.turn=s.firstColor=Math.sign(b[to]);
    const mover=s.turn;
    s.turn=-mover;
    s.ply++;
    const progress=taken||dark(p);
    if(progress)s.history=[];
    s.quiet=progress?0:s.quiet+1;
    const checking=check(s);
    s.history.push({key:key(s),mover,check:checking?mover:0});
    g.actions.push([from,to]);
    let text=flip?coord(s,to)+' 翻出'+side(b[to])+face(b[to]):
      (dark(p)?'暗':'')+face(p)+' '+coord(s,from)+'→'+coord(s,to);
    if(!flip&&dark(p))text+=' 揭'+face(b[to]);
    if(victim)text+=(victim*mover>0?' 误伤':' 取')+(dark(victim)?'暗子':face(victim));
    if(checking)text+=' 将军';
    s.log.unshift({text,mover,from,to,reveal:dark(p),capture:!!taken});
    s.log.length=Math.min(8,s.log.length);
    s.result=adjudicate(s);
    return true;
  }
  function resign(g){
    if(g.s.result)return false;
    g.s.result={winner:-g.s.turn,reason:'认输'};
    g.actions.push(null);
    return true;
  }
  function points(mode,winner){
    const t=tables[mode];
    return [0,1].map(i=>winner===-1?t.draw:i===winner?t.win:0);
  }
  function outcome(s){
    return s.result.winner===0?-1:seat(s,s.result.winner);
  }
  function series(mode,kind,opponent,rng=Math.random){
    return {kind,opponent,rounds:[],game:newGame(mode,kind==='quick',0,rng)};
  }
  function total(a){
    const s=a.game.s,wins=a.rounds.slice();
    if(s.result)wins.push(outcome(s));
    return wins.reduce((sum,w)=>points(s.mode,w).map((p,i)=>p+sum[i]),[0,0]);
  }
  function next(a,rng=Math.random){
    const s=a.game.s;
    if(!s.result||a.kind!=='cup'||a.rounds.length>=3)return false;
    a.rounds.push(outcome(s));
    a.game=newGame(s.mode,false,1-s.first,rng);
    return true;
  }
  function save(a){
    const {kind,opponent,rounds,game:{s:{mode},order,actions}}=a;
    return JSON.stringify({v:1,mode,kind,opponent,rounds,order,actions});
  }
  // Replay instead of trusting a serialized board, result, stock or turn.
  function restore(raw){
    try{
      const {v,mode,kind,opponent,rounds,order,actions}=JSON.parse(raw);
      if(v!==1||typeof mode!=='string'||!Object.hasOwn(tables,mode)||
        !['quick','single','cup'].includes(kind)||!['ai','local'].includes(opponent)||
        !Array.isArray(rounds)||rounds.length>(kind==='cup'?3:0)||rounds.some(w=>![-1,0,1].includes(w)))return null;
      const ref=decks(mode);
      if(!Array.isArray(order)||order.length!==ref.length||order.some((d,i)=>
        !Array.isArray(d)||d.length!==ref[i].length||d.some(x=>!Number.isInteger(x))||
        d.slice().sort().join()!==ref[i].sort().join()))return null;
      if(!Array.isArray(actions)||actions.length>7500)return null;
      const game=init(mode,kind==='quick',rounds.length%2,order);
      for(const m of actions){
        if(m===null? !resign(game) : !Array.isArray(m)||m.length!==2||!play(game,{from:m[0],to:m[1]}))return null;
      }
      return {kind,opponent,rounds,game};
    }catch{return null;}
  }
  return {tables,side,face,role,dark,width,coord,seat,newGame,check,legal,adjudicate,play,resign,
    outcome,points,series,next,total,save,restore,hit,shifted,targets,key};
})();
if(typeof module!=='undefined')module.exports=Anqi;
