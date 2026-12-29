'use strict';
const H = require('./public/hexland/engine.js');
const {seats, fill, winner} = require('./online-utils.cjs');
const commands = new Map([
  ['place',1], ['link',1], ['roll',0], ['rob',2], ['end',0],
  ['trade',2], ['build',2], ['play',3]
]);

function apply(s, data) {
  if (!Array.isArray(data)) return false;
  const [op,...args] = data;
  if (op === 'discard') return args.length === 1 && H.discard(s,args[0]);
  if (commands.get(op) !== args.length || !args.every(Number.isSafeInteger)) return false;
  return H[op](s,...args);
}

function snapshot(s, me, turn) {
  const {n,style,target,round,hexes,verts,edges,robber,builds,roads,longest,largest,dice,
    diceFaces,played,freeRoads,discard,lastCamp,result,setup,phase} = s;
  return {n,style,target,round,hexes,verts,edges,robber,builds,roads,longest,largest,dice,
    diceFaces,played,freeRoads,discard,lastCamp,result,setup,phase,turn,
    deck:{length:s.deck.length}, bought:me===turn?s.bought:[],
    hands:s.hands.map((h,i)=>i===me?h:[H.handTotal(s,i)]),
    dev:s.dev.map(({hand,knights},i)=>({knights,hand:i===me?hand:[0,0,0,0,0]})),
    log:s.log.slice(-60).map(({type,seat,dice,gains,victim,setup,give,get,got,res})=>
      ({type,seat,dice,gains,victim,setup,give,get,...(type==="monopoly"?{got,res}:{})}))};
}

module.exports = {
  kind:'strategy',max:4,seats,options:{fill,target:['获胜分数',[[10,'10 分'],[8,'8 分'],[12,'12 分']]]},
  scripts:['engine.js','store.js','online.js','game.js'],
  help:'第一次玩，先点「新手教学」。点亮圈放营地，再点旁边的虚线修路。每人免费放两套，第二轮从最后一人往回放。谁掷出 6，所有挨着 6 的营地都能收材料。轮到你就掷骰、建设，没材料就结束回合。营地 1 分，升成星港后共 2 分，先到房主设的分数就赢。掷出 7 时不收材料，超过 7 张的玩家依次弃掉一半，掷骰者移动盗匪。',
  create({target=10}={},n=2,humans=n) {
    const s=H.start({n,target,seed:require('node:crypto').randomInt(1,2**32)});
    s.humans=humans;
    return {frame(){
      const turn=s.queue?.[0]?.seat ?? s.turn;
      const status={setup:'开局放置',roll:'掷骰',discard:'选择弃牌',robber:'移动盗匪',main:'建设与兑换',over:'拓荒结束'};
      return {turn,round:s.round,status:status[s.phase],delay:600,
        winner:s.result?.winner,finish:s.result?winner(s.result.winner):'',
        scores:s.result?.points,actions:[],
        answer(data){if(!apply(s,data))throw Error('该操作不可用，请重新选择')},
        auto(){if(!H.step(s))throw Error('无法托管当前行动')},
        view(me){return {island:snapshot(s,me,turn)}}
      };
    }};
  }
};
