'use strict';
const Match = (C => {
  const timers={0:0,60:1,180:2,600:5};
  class Match {
    constructor({mode='classic',side=1,level=1,time=0,id=0}={}){
      if(!['classic','quick','puzzle'].includes(mode)||![-1,1].includes(side)||![0,1,2,3].includes(level)||
         ![0,60,180,600].includes(time)||!Number.isInteger(id)||!C.puzzles[id])throw Error('模式无效');
      this.mode=mode;
      this.problem=mode==='puzzle'?C.puzzles[id]:null;
      const g=C.position(this.problem?.fen);
      this.options={mode,side:this.problem?g.side:side,level:this.problem?1:level,time:this.problem?0:mode==='quick'?60:time,id};
      this.start=g;
      this.frames=[this.frame(g,null,'',[this.options.time*1000,this.options.time*1000])];
      this.clocks=this.last.clocks.slice();
      this.over=null;
    }
    frame(g,move,san,clocks,legal=C.moves(g)){
      return {g,move,san,clocks,legal,key:C.key(g,legal)};
    }
    get last(){return this.frames.at(-1)}
    get ply(){return this.frames.length-1}
    get auto(){return !this.over&&this.options.level>0&&this.last.g.side!==this.options.side}
    get index(){return this.last.g.side===1?0:1}
    get left(){return this.problem?.limit-Math.ceil(this.ply/2)}
    hint(){
      if(!this.problem||this.over)return null;
      return C.force(this.last.g,this.options.side,this.left)?.[0];
    }
    tick(ms){
      if(this.over||!this.options.time||!Number.isFinite(ms)||ms<=0)return;
      const i=this.index;
      this.clocks[i]=Math.max(0,this.clocks[i]-Math.floor(ms));
      if(this.clocks[i]===0){
        const other=-this.last.g.side;
        const bare=!this.last.g.board.some(x=>x*other>0&&x*other<6);
        this.over={winner:bare?0:other,reason:bare?'超时 · 对方仅剩王':'超时'};
      }
    }
    resign(){
      if(!this.problem&&!this.over)this.over={winner:this.options.level?-this.options.side:-this.last.g.side,reason:'认输'};
    }
    play(code){
      if(this.over)return false;
      const {g,legal}=this.last;
      const m=legal.find(v=>C.coord(v)===code);
      if(!m)return false;
      if(this.problem&&this.auto&&code!==this.hint())return false;
      const n=C.apply(g,m),replies=C.moves(n);
      this.clocks[this.index]+=1000*timers[this.options.time];
      const next=this.frame(n,m,C.notation(g,m,legal,n,replies),this.clocks.slice(),replies);
      this.frames.push(next);
      let repeat=0;
      for(let i=this.ply;i>=Math.max(0,this.ply-n.quiet);i-=2)if(this.frames[i].key===next.key)repeat++;
      this.over=C.result(n,replies,repeat);
      if(this.problem&&g.side===this.options.side&&!this.over&&!this.hint())
        this.over={winner:-g.side,reason:'已无法在限定步数内强制将死'};
      return true;
    }
    get undoCount(){
      return this.options.level&&!this.auto&&this.last.g.side===this.options.side?2:1;
    }
    undo(){
      const count=this.undoCount;
      if(this.ply<count)return false;
      this.frames.splice(-count);
      this.clocks=this.last.clocks.slice();
      this.over=null;
      return true;
    }
    save(){
      return JSON.stringify({v:1,options:this.options,moves:this.frames.slice(1).map(f=>[C.coord(f.move),...f.clocks]),
        clocks:this.clocks,resigned:this.over?.reason==='认输'});
    }
    static load(raw){
      if(typeof raw!=='string'||raw.length>600000)throw Error('存档尺寸异常');
      const data=JSON.parse(raw);
      if(data.v!==1||!data.options||!Array.isArray(data.moves)||data.moves.length>18000)throw Error('存档版本异常');
      const game=new Match(data.options),{time,mode}=game.options;
      if(!Object.keys(game.options).every(k=>game.options[k]===data.options[k])||
         (mode==='puzzle'&&data.moves.length>game.problem.limit*2))throw Error('存档选项异常');
      function setClock(pair,inc){
        const i=game.index;
        if(!Array.isArray(pair)||pair.length!==2||!pair.every(v=>Number.isSafeInteger(v)&&v>=0)||
           pair[1-i]!==game.clocks[1-i]||pair[i]>game.clocks[i]+inc||pair[i]<inc||
           (game.over&&pair[i]!==game.clocks[i]))throw Error('计时异常');
        game.tick(game.clocks[i]+inc-pair[i]);
      }
      for(const [code,...clocks] of data.moves){
        setClock(clocks,1000*timers[time]);
        if(!game.play(code))throw Error('棋谱异常');
      }
      setClock(data.clocks,0);
      if(data.resigned)game.resign();
      return game;
    }
  }
  Match.timers=timers;
  return Match;
})(typeof module==='undefined'?Chess:require('./engine.js'));
if(typeof module!=='undefined')module.exports=Match;
