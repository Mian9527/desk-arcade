'use strict';
const {cardGame,handTable,result,seed}=require('./online-card-utils.cjs');
const {button,seat}=require('./online-utils.cjs');
const {label,colors}=require('./public/rainbow/cards.js');
module.exports=cardGame('rainbow',4,
  '2–4 人。跟颜色、数字或行动图案出牌，虹牌任选颜色。无牌能出时摸牌。普通牌点击即出，虹牌选色后出。最后一张追二或虹雨也先罚摸再计分。剩一张时有 4 秒喊彩；超时或放弃后，其他玩家下次出牌或摸牌时罚摸两张。先出完获胜，百积分赛先到 100 分获胜。',
  {0:'一手快局',100:'百积分赛'},(R,{mode},n)=>{
    const s=R.start({n,goal:Number(mode),seed:seed()});
    let offered=false, deadline=0;
    return {frame(){
      const turn=offered?s.alert:s.turn, hand=s.hands[turn];
      const last=s.log.at(-1);
      const event=last?.type==='shuffle'?s.log.at(-2):last;
      const missed = R.lastPenalty(s);
      const penalty=missed?.type==='penalty'?seat(missed.seat)+' 未喊彩，罚摸 '+missed.taken+' 张':'';
      const effect=event?.type==='play' ? event.taken ? seat(event.target)+' 摸 '+event.taken+' 张' :
        R.kind(event.card)===1?'方向反转':R.kind(event.card)===2?'截停下家':'' : '';
      const f=handTable(s.hands,turn,label,
        '第 '+s.round+' 轮 · '+(s.dir===1?'顺时针':'逆时针')+' · 牌堆 '+s.stock.length+' 张',
        {round:s.round,scores:s.scores,view:me=>({
          quickPlay:true, effect:[penalty,effect].filter(Boolean).join(' · '), shoutMs:offered?Math.max(0,deadline-Date.now()):undefined,
          hand:s.hands[me].map(label),caption:'余 '+R.total(s.hands[me])+' 分',
          center:[{label:'当前颜色 · '+colors[s.color],cards:[label(R.top(s))]}]
        })});
    f.front=s.front?.map(play=>play?.map(label));
      if(s.result){
        const {winners,bonus,final,left}=s.result;
        f.details=left.map((x,i)=>'余 '+x+' 分 · 本轮 +'+(winners.includes(i)?bonus:0));
        if(final)return {...f,...result(s.scores,winners)};
        f.status=winners.length===1?seat(winners[0])+' 本轮 +'+bonus+' 分':'本轮平手';
        f.turn=winners[0];
        f.actions.push(button('下一轮',()=>R.next(s)));
        return f;
      }
      if(offered){
        f.status=seat(turn)+' 只剩一张牌';
        f.prompt='只剩一张，记得喊彩！';
        f.expiresAt=deadline;
        f.onTimeout=()=>{offered=false};
        f.actions.push(button('喊彩',()=>{R.shout(s);offered=false},{kind:'primary'}),
          button('不喊',()=>{offered=false}));
        return f;
      }
      const pick=R.choose(s);
      for(const c of R.legal(s)){
        for(const color of R.wild(c)?[0,1,2,3]:[R.suit(c)]){
          if(pick?.card===c&&pick.color===color)f.hint=f.actions.length;
          f.actions.push(button(R.wild(c)?'改为'+colors[color]:'出 '+label(c),()=>{
            if(!R.play(s,c,color))throw Error('这张牌不能出');
            offered=s.alert===turn;
            if(offered)deadline=Date.now()+R.SHOUT_MS;
          },{cards:[hand.indexOf(c)]}));
        }
      }
      if(s.drawn!==null)f.actions.push(button('留下不出',()=>R.keep(s)));
      else if(!f.actions.length)f.actions.push(button(!s.stock.length&&s.pile.length===1?'跳过':'摸一张',()=>R.draw(s),{kind:'primary'}));
      return f;
    }};
  },{seats:(_,n)=>Math.max(2,n),scripts:['engine.js','cards.js','/online-table.js']});
