'use strict';
(function(root){
  const E=typeof module==='object'?require('./engine.js'):root.Shogi;
  // Reduced-material problems. Unlisted pieces stay off the board.
  const lessons=[
    ['银护金',1,'金将可攻前方三格。试着让银将保护刚打入的金将。',[[4,-8],[3,-2],[5,-2],[22,4]],[5]],
    ['跃过墙',1,'桂马能跳过两排之间的障碍，留意另一匹桂马的攻击方向。',[[4,-8],[3,-2],[5,-2],[12,-3],[13,-1],[14,-3],[21,2]],[3]],
    ['步登顶',1,'走到尽头的步兵必须升变。挪开它，香车的视线也会打开。',[[0,-8],[10,1],[18,5],[28,2]],[]],
    ['侧翼',1,'银将能斜退。找一处桂马能守住、又能斜攻王将的落点。',[[0,-8],[9,-2],[20,4],[18,3]],[4]],
    ['龙追月',3,'飞车升变为龙王后，可以额外斜行一格。',[[2,-8],[30,7],[29,3]],[]],
    ['借金',3,'先拿下守将，再从持驹架请它回来。',[[1,-8],[0,-1],[19,-5],[9,-3],[28,15]],[]],
    ['叩门',3,'打步将军时，要给对方留一条路。再用成步堵门。',[[0,-8],[18,-3],[29,9],[21,9],[19,5]],[1]],
    ['回香',3,'一边升变一边取子。新到手的持驹可以沿直线追王。',[[3,-8],[13,-2],[5,14],[9,6],[22,7]],[]],
    ['折扇',5,'打入飞车不能立刻升变。先逼王偏移，再让飞车横行。',[[3,-8],[2,-1],[37,9],[22,6],[30,1]],[7]],
    ['归巢',5,'先把王逼到下一排，再赶回来。桂马一直等着最后一击。',[[0,-8],[18,-3],[38,7],[36,4]],[3]],
    ['舍金',5,'金将也能当诱饵。引出王将，给两匹龙马腾出位置。',[[3,-8],[21,-3],[2,-2],[41,6],[31,14],[5,14]],[5]],
    ['两手打',5,'取金后留着它。先让角行加入战斗，再封死最后的退路。',[[2,-8],[20,-5],[21,-4],[30,15]],[6]]
  ].map(([name,limit,hint,pieces,hand])=>({name,limit,hint,start:()=>E.position([...pieces,[76,8]],hand)}));
  const modes=['easy','normal','hard','local'];
  class Match{
    constructor(mode='normal',player=1,index=0){
      this.lesson=mode==='lesson'?lessons[index]:null;
      if(!this.lesson&&!modes.includes(mode)||![1,-1].includes(player))throw Error('模式错误');
      this.mode=mode;
      this.index=index;
      this.player=this.lesson||mode==='local'?1:player;
      this.history=[this.lesson?this.lesson.start():E.initial()];
      this.moves=[];
      this.end=null;
    }
    get p(){return this.history.at(-1)}
    get computer(){return this.mode!=='local'&&this.p.turn!==this.player&&!this.end}
    get remain(){return this.lesson.limit-this.moves.length}
    play(id){
      if(this.end)return false;
      const m=E.legal(this.p).find(m=>E.code(m)===id);
      if(!m)return false;
      const next=E.advance(this.p,m);
      if(this.lesson&&this.p.turn===1&&!E.checked(next))return false;
      this.moves.push(m);this.history.push(next);
      this.end=E.result(this.history);
      if(this.lesson&&!this.end){
        if(!this.remain)this.end={winner:-1,reason:'已到限手，对方仍有应手'};
        else if(next.turn===1&&!E.checks(next,true).length)this.end={winner:-1,reason:'已无法继续将军'};
      }
      return true;
    }
    undo(){
      const n=this.moves.length;
      if(!n||this.mode!=='local'&&n===1&&this.player===-1)return false;
      this.end=null;
      do{this.moves.pop();this.history.pop()}while(this.moves.length&&this.computer);
      return true;
    }
    save(archive=false){
      if(this.lesson||Boolean(this.end)!==archive)return null;
      const record={v:1,mode:this.mode,player:this.player,log:this.moves.map(E.code)};
      if(archive)record.outcome=this.end;
      return JSON.stringify(record);
    }
    static restore(raw,archive=false){
      try{
        if(typeof raw!=='string'||raw.length>5000)return null;
        const o=JSON.parse(raw);
        if(o.v!==1||!modes.includes(o.mode)||![1,-1].includes(o.player)||o.mode==='local'&&o.player!==1||
           !Array.isArray(o.log)||o.log.length>(archive?E.maxMoves:E.maxMoves-1)||Object.hasOwn(o,'outcome')!==archive)return null;
        const g=new Match(o.mode,o.player);
        for(const id of o.log)if(!Number.isInteger(id)||!g.play(id))return null;
        if(!archive)return g.end?null:g;
        if(!g.end){
          const resign=(g.p.turn===1?'先手':'后手')+'认输';
          g.end=o.outcome.reason===resign?{winner:-g.p.turn,reason:resign}:E.impasse(g.p);
        }
        if(!g.end||o.outcome.winner!==g.end.winner||o.outcome.reason!==g.end.reason)return null;
        return g;
      }catch{return null}
    }
  }
  const api={lessons,modes,Match};
  if(typeof module==='object')module.exports=api;else Object.assign(E,api);
})(globalThis);
