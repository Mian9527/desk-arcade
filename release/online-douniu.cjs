'use strict';
const D = require('./public/douniu/engine.js');
const {button,seat,signed} = require('./online-utils.cjs');
const {randomInt} = require('node:crypto');
const rng = () => randomInt(0x100000000) / 0x100000000;

module.exports = {
  kind:'cards', max:4,
  scripts:['/klondike/art.js','/arcade-new.js','engine.js','online.js','game.js'],
  options:{rounds:['积分赛',[[8,'8 局快赛'],[16,'16 局长赛']]]},
  help:'2～4 人，电脑补至四家。看四张依次暗抢 0～4 倍，最高者坐庄，同倍随机，全不抢则随机 1 倍庄。闲家选 1～3 倍后发第五张。向右拖动咪牌，选三张凑整十或自动组牛，轮到你时亮牌。A 算 1，花牌算 10，余两张之和取个位，0 为牛牛。炸弹 ×5、五花牛 ×4、牛牛 ×3、牛七至牛九 ×2，其余 ×1。同型比最大牌，再依次比较其余牌和最大花色，平局庄赢。每家与庄家比较，输赢为庄倍 × 闲倍 × 赢家牌型倍数。每局由一号位继续，赛末按总积分排名。',
  create({rounds=8}={}) {
    const s = D.tournament(rounds,rng);
    const ids = [0,1,2,3], history = [];
    s.players.forEach((p,i) => p.name=seat(i));
    let turn=0;
    function bid(value) {
      s.players[turn].bid=value;
      if (++turn===4) {
        D.chooseBanker(s,rng);
        turn=s.banker===0 ? 1 : 0;
      }
    }
    function bet(value) {
      s.players[turn].stake=value;
      if (++turn===s.banker) turn++;
      if (turn===4) {
        D.dealFifth(s);
        D.flip(s);
        turn=0;
      }
    }
    function show(cards) {
      if (!D.validGroup(s.players[turn].cards,cards)) throw Error('请重新组牛，或选择自动组牛');
      if (++turn===4) {
        D.settleRound(s);
        history.push({banker:s.banker,rate:s.rate,results:s.players.map(p=>[p.hand.name,p.delta])});
        turn=0;
      }
    }
    function next() {
      D.openRound(s,rng);
      turn=0;
    }
    return {frame(){
      const phase=s.phase, done=phase==='over', publicHands=done||phase==='reveal';
      const p=s.players[turn], actions=[];
      let auto;
      if (phase==='bid') {
        for (let n=0;n<=4;n++) actions.push(button(n?'抢 '+n+' 倍':'不抢',()=>bid(n)));
        auto=()=>bid(D.choice(p.cards,turn,true,rng));
      } else if (phase==='stake') {
        for (let n=1;n<=3;n++) actions.push(button(n+' 倍',()=>bet(n)));
        auto=()=>bet(D.choice(p.cards,turn,false,rng));
      } else if (phase==='group') {
        auto=()=>show(D.evaluate(p.cards).triple||[]);
        actions.push(button('自动组牛并亮牌',auto));
      } else if (!done) {
        auto=next;
        actions.push(button('下一局',next));
      }
      const scores=s.players.map(v=>v.chips);
      const rank=i=>1+scores.filter(n=>n>scores[i]).length;
      const first=ids.filter(i=>rank(i)===1);
      const label={bid:'看四张 · 暗抢庄',stake:'闲家下注',group:'咪牌 · 组牛',reveal:'本局结算',over:'最终排名'}[phase];
      return {
        turn,actions,auto,round:s.hand,scores,
        delay:publicHands?3200:450,
        status:'第 '+s.hand+' / '+rounds+' 局 · '+label,
        submit:phase==='group'?show:undefined,
        details:s.players.map((v,i)=>publicHands?(done?'第 '+rank(i)+' 名 · ':'')+v.hand.name+' '+signed(v.delta):
          phase==='bid'?(i<turn?'已暗抢':'待抢庄'):i===s.banker?'庄家 ×'+s.rate:
          phase==='stake'?(v.stake?'已下注':'待下注'):i<turn?'已组好':'下注 ×'+v.stake),
        finish:done?'积分赛结束 · '+first.map(seat).join('、')+(first.length>1?' 并列第一':' 第一名'):'',
        winner:done?(first.length===1?first[0]:-1):undefined,
        view(me){
          const own=s.players[me];
          return {
            table:'手牌　'+own.cards.map(D.cardText).join(' '),
            bull:{phase,hand:s.hand,rounds,banker:s.banker,rate:s.rate,
              history:history.map(h=>({banker:h.banker,rate:h.rate,type:h.results[me][0],delta:h.results[me][1]})),
              players:s.players.map((v,i)=>({
                cards:publicHands||i===me?v.cards:Array(v.cards.length).fill(null),
                bid:phase==='bid'&&i!==me?null:v.bid,
                stake:phase==='stake'&&i!==me?0:v.stake,
                chips:v.chips,delta:v.delta,hand:publicHands?v.hand:null
              }))
            }
          };
        }
      };
    }};
  }
};
