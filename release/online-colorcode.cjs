'use strict';
const {randomInt,randomUUID}=require('node:crypto');
function score(secret,balls){
  const left=Array(6).fill(0);
  let exact=0,other=0;
  secret.forEach((c,i)=>{if(c===balls[i])exact++;else left[c]++});
  balls.forEach((c,i)=>{if(c!==secret[i]&&left[c]>0){other++;left[c]--}});
  return [exact,other];
}
module.exports={score};
function puzzle({limit,repeat},solution){
  const pool=[0,1,2,3,4,5];
  const secret=solution??Array.from({length:4},()=>repeat?randomInt(6):pool.splice(randomInt(pool.length),1)[0]);
  const history=[];
  let revision=randomUUID(),finish='';
  function guess(balls,key,player){
    if(finish||key!==revision)throw Error('本次猜测已失效');
    if(!Array.isArray(balls)||balls.length!==4||!balls.every(c=>Number.isInteger(c)&&c>=0&&c<6)
      ||(!repeat&&new Set(balls).size!==4))throw Error('请检查四颗球的颜色');
    const [exact,other]=score(secret,balls);
    history.push({balls,exact,other,player});
    revision=randomUUID();
    if(exact===4)finish=(player==null?'你':(player+1)+' 号')+'猜中了！';
    else if(history.length===limit)finish='次数用完';
    return exact===4;
  }
  return {history,guess,archiveAnswer:()=>secret.slice(),state:()=>({history,revision,finish,limit,repeat,solution:finish?secret:undefined})};
}
function localGame(opts,n,solution){
  if(!Number.isInteger(n)||n<1||n>4)throw Error('仅支持 1 至 4 人');
  const points=Array(n).fill(0);
  let round=1,game=puzzle(opts,solution);
  const current=()=> (round-1+game.history.length)%n;
  return {
    archiveAnswer:()=>game.archiveAnswer(),
    state:()=>({...game.state(),round,points,player:current()}),
    guess(balls,key){
      const seat=current();
      if(game.guess(balls,key,n===1?undefined:seat))points[seat]++;
    },
    again(){
      if(!game.state().finish)throw Error('本局未结束');
      round++;game=puzzle(opts);
    }
  };
}
module.exports={
  guide:true,score,localGame,max:4,kind:'turnGuess',seats:(_,n)=>n,scripts:['board.js','online.js'],
  help:'轮流抢答：全桌共用一个答案和猜测次数，按座位轮流提交。所有人都能看见每次猜测和反馈。点彩球填入，点两个球位交换，点历史行复制。同位表示颜色和位置都对，异位表示颜色对但位置错，每颗只算一次。猜中得 1 分，用完次数无人得分。再来一局保留积分并轮换先手，返回房间清零。断线时暂停。',
  options:{limit:['全桌次数',[8,6,10,12].map(n=>[n,n+' 次'])],repeat:['颜色',[[true,'允许重复'],[false,'不可重复']]]},
  create(opts,n,humans,solution){
    if(!Number.isInteger(n)||n<2||n>4)throw Error('需要 2 至 4 人');
    const match=localGame(opts,n,solution);
    return {
      archiveAnswer:match.archiveAnswer,
      nextRound(){match.again();return this},
      frame(){
        const {history,revision,solution,finish,round,player,points}=match.state();
        const last=history.at(-1);
        const winner=last?.exact===4?last.player:undefined;
        return {
          turn:finish?-1:player,round,winner,scores:points.slice(),
          status:'第 '+round+' 局 · 轮流抢答 · 共 '+opts.limit+' 次',
          finish:finish?(winner==null?'次数用完，本局平局':(winner+1)+' 号猜中，获得 1 分'):'',
          view:()=>({history,revision,solution,...opts}),
          answer(data,seat){
            if(seat!==player)throw Error('还没轮到你');
            match.guess(data?.balls,data?.revision);
          }
        };
      }
    };
  }
};
