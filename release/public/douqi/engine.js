'use strict';
// South is positive. Species identifiers never change with the strength table.
const Douqi = (() => {
  const names = '·鼠猫狗狼豹虎狮象';
  const {abs, sign} = Math;
  const den = side => side === 1 ? 59 : 3;
  const trap = i => [2,4,10].includes(i) ? -1 : [52,58,60].includes(i) ? 1 : 0;
  const river = i => i >= 21 && i <= 41 && i % 7 % 3 !== 0;
  const coord = i => 'ABCDEFG'[i%7] + (9 - Math.floor(i/7));
  const options = {
    dog:'狗强于狼', mutual:'象也能吃鼠', swim:'狗也能游泳', leap:'豹可横跳',
    limit:'狮只纵跳', equal:'狮虎同级', wild:'双方都怕陷阱', lock:'无路判负'
  };
  const presets = {
    taipei:{title:'台北教学', flags:[]},
    leiden:{title:'莱顿选例', flags:['dog','mutual']},
    delta:{title:'水乡自定', flags:['swim','leap','limit']},
    mix:{title:'自由桌规', flags:[]}
  };
  function rules(table, flags=[]) {
    if(!Object.hasOwn(presets,table)) throw Error('未知棋桌');
    const chosen = table === 'mix' ? flags : presets[table].flags;
    if(!Array.isArray(chosen) || chosen.length>8 || chosen.some(f=>!Object.hasOwn(options,f))) throw Error('桌规有误');
    return Object.fromEntries(Object.keys(options).map(k=>[k,chosen.includes(k)]));
  }
  function rank(p,r) {
    const a=abs(p);
    if(r.dog && (a===3 || a===4)) return 7-a;
    return r.equal && a===6 ? 7 : a;
  }
  function caught(p,i,r) {
    const t=trap(i);
    return !!(p && t && (r.wild || t===-sign(p)));
  }
  function eats(p,q,from,to,r) {
    if(sign(p)===sign(q) || river(from)!==river(to) || caught(p,from,r)) return false;
    if(caught(q,to,r)) return true;
    if(abs(p)===1 && abs(q)===8) return true;
    if(abs(p)===8 && abs(q)===1) return r.mutual;
    return rank(p,r)>=rank(q,r);
  }
  const paths=Array.from({length:63},(_,i)=>{
    const list=[];
    for(const d of [-7,-1,1,7]) {
      const j=i+d;
      if(j<0 || j>62 || abs(j%7-i%7)>1) continue;
      const over=[];
      let end=j;
      if(!river(i)) while(river(end)){over.push(end);end+=d}
      list.push({j,end,over,horizontal:abs(d)===1});
    }
    return list;
  });
  function moves(board,side,r) {
    const out=[];
    for(let i=0;i<63;i++) {
      const p=board[i], a=abs(p);
      if(p*side<=0) continue;
      for(const {j,end,over,horizontal} of paths[i]) {
        let to=j;
        if(river(j) && a!==1 && !(a===3 && r.swim)) {
          if(!(a===6 || a===7 && (!horizontal || !r.limit) || a===5 && horizontal && r.leap)) continue;
          if(over.some(n=>board[n])) continue;
          to=end;
        }
        const q=board[to];
        if(to===den(side) || q && !eats(p,q,i,to,r)) continue;
        out.push({from:i,to,p,q,jump:to!==j});
      }
    }
    return out;
  }
  function after(b,m) {
    const next=b.slice();
    next[m.from]=0; next[m.to]=m.p;
    return next;
  }
  function setup(){
    const b=Array(63).fill(0);
    for(const [i,a] of [[0,7],[6,6],[8,2],[12,3],[14,1],[16,5],[18,4],[20,8]]) {
      b[i]=-a; b[62-i]=a;
    }
    return b;
  }
  const key=(b,side)=>String.fromCharCode(side+9,...b.map(x=>x+9));
  const formats={quick:'三猎快局',classic:'完整一局',league:'五局联赛'};
  function start(format,r,side=1) {
    const board=setup();
    return {format,r,side,board,log:[],seen:{[key(board,side)]:1},result:null};
  }
  function tally(b,side,r) {
    let count=0,points=0;
    for(let a=1;a<=8;a++) if(!b.includes(-a*side)){count++;points+=rank(a,r)}
    return {count,points};
  }
  function finish(s,who,reason) {
    const line=side=>({...tally(s.board,side,s.r),score:who===side?3:who?0:1});
    return {who,reason,red:line(1),blue:line(-1)};
  }
  const cap = format=>format==='quick'?60:200;
  function outcome(s) {
    const {board:b,side,format,r}=s;
    if(b[den(side)]*(-side)>0) return finish(s,-side,'攻入兽穴');
    const a=tally(b,-side,r);
    if(a.count===8) return finish(s,-side,'吃光对手');
    if(format==='quick' && a.count>=3) return finish(s,-side,'先吃三兽');
    if(!moves(b,side,r).length) return finish(s,r.lock?-side:0,'无路可走');
    if(s.seen[key(b,side)]>=3) return finish(s,0,'三次同局面');
    if(s.log.length>=cap(format)){
      const diff=a.points-tally(b,side,r).points;
      return finish(s,format==='quick'?-side*sign(diff)||0:0,format==='quick'?'限手比猎分':'达到手数上限');
    }
    return null;
  }
  function legal(s){return s.result?[]:moves(s.board,s.side,s.r)}
  function play(s,from,to) {
    const m=legal(s).find(x=>x.from===from && x.to===to);
    if(!m) return false;
    s.board=after(s.board,m);
    s.side=-s.side;
    s.log.push(m);
    const k=key(s.board,s.side);
    s.seen[k]=(s.seen[k]||0)+1;
    s.result=outcome(s);
    return true;
  }
  function series(settings) {
    const {format,table,flags,mode,level}=settings;
    if(!Object.hasOwn(formats,format)||!['cpu','pair'].includes(mode)||![1,2,3].includes(level)) throw Error('设置有误');
    const r=rules(table,flags);
    const config={format,table,flags:Object.keys(options).filter(k=>r[k]),mode,level};
    return {config,games:[start(format,r)]};
  }
  const current=t=>t.games.at(-1);
  function advance(t) {
    if(!current(t).result || t.config.format!=='league'|| t.games.length>=5) return false;
    t.games.push(start('league',current(t).r,t.games.length%2?-1:1));
    return true;
  }
  function totals(t) {
    const sum=k=>t.games.reduce((a,g)=>({
      score:a.score+(g.result?.[k].score||0),points:a.points+(g.result?.[k].points||0)
    }),{score:0,points:0});
    const red=sum('red'),blue=sum('blue');
    return {red,blue,who:sign(red.score-blue.score || red.points-blue.points)};
  }
  function rewind(t,n=0) {
    const last=current(t), game=start(last.format,last.r,t.games.length%2?1:-1);
    for(const m of last.log.slice(0,n)) play(game,m.from,m.to);
    t.games[t.games.length-1]=game;
    return game;
  }
  function save(t) {
    return JSON.stringify({v:1,config:t.config,lines:t.games.map(g=>g.log.map(m=>[m.from,m.to]))});
  }
  // Validate by replay, including terminal positions. No trusted totals or boards.
  function load(str) {
    if(typeof str!=='string'||str.length>20000) throw Error('存档有误');
    const {v,config,lines}=JSON.parse(str);
    if(v!==1||!Array.isArray(lines)||!lines.length||lines.length>5) throw Error('存档有误');
    const t=series(config);
    lines.forEach((line,i)=>{
      if(i&&!advance(t) || !Array.isArray(line)||line.length>cap(config.format)) throw Error('局数有误');
      for(const pair of line) if(!Array.isArray(pair)||pair.length!==2||!play(current(t),...pair)) throw Error('棋谱有误');
    });
    return t;
  }
  return {options,presets,rules,names,den,trap,river,coord,rank,caught,moves,after,setup,key,formats,start,tally,cap,outcome,legal,play,series,current,advance,totals,rewind,save,load};
})();
if(typeof module!=='undefined') module.exports=Douqi;
