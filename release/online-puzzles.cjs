'use strict';
const {button,choice,seat}=require('./online-utils.cjs');
const {seed}=require('./online-card-utils.cjs');
const games={};
games.twentyfour={
  max:4,kind:'race',seats:(_,n)=>Math.max(2,n),scripts:['engine.js','/gdy/rules.js','/gdy/cards.js','cards.js','/online-puzzles.js'],
  options:{mode:choice('计算规则',['classic','经典四牌'],['court','人头牌'],['whole','正整数'],['ace','人头作一'],['color','红负黑正'])},
  help:'大家同时拿到相同的四张牌。依次点一个数、运算符、另一个数，每个数用一次。最先把四张牌算出 24 的玩家获胜。每人可独立撤销，服务器核对完整算式。',
  create({mode}){
    const e=require('./public/twentyfour/engine.js');
    let g;
    for(let i=0;i<20;i++){
      g=e.start({mode:'free',rule:mode,seed:seed()});
      if(e.solve(g.initial,mode))break;
      g=null;
    }
    if(!g)throw Error('没有抽到可解题目，请再开一次');
    let winner,expr;
    return {frame(){
      const f={turn:-1,status:e.rules[mode].detail,board:{kind:'twentyfour',initial:g.initial,mode},
        table:expr,finish:expr&&seat(winner)+' 率先算出答案',winner};
      f.answer=(data,i)=>{
        if(!Array.isArray(data)||data.length!==3)throw Error('请用完四张牌');
        let nodes=g.initial;
        for(const a of data){
          if(!Array.isArray(a)||a.length!==3||!Number.isInteger(a[0])||!e.ops.includes(a[1])||!Number.isInteger(a[2])||
            !(nodes=e.merge(nodes,a,mode)))throw Error('算式无效');
        }
        if(!e.target(nodes[0],mode))throw Error('还没有得到目标数');
        winner=i;expr=nodes[0].expr+' = '+e.fmt(nodes[0]);
      };
      return f;
    }};
  }
};
games.twins={
  max:2,kind:'coop',cooperative:true,scripts:['engine.js','art.js','/online-puzzles.js'],
  options:{level:choice('关卡',...Array.from({length:30},(_,i)=>[i,'第 '+(i+1)+' 关'])),
    hard:choice('模式',[false,'合作解谜'],[true,'宝石挑战'])},
  help:'1 号位控制光灵，2 号位控制影灵。各自点相邻格或用方向键移动，踩住机关为同伴开门，两人都到出口即通关。合拍关先各选一个方向，再一起移动。',
  create({level,hard}){
    const e=require('./public/twins/engine.js'),l=e.levels[level];
    let g=e.begin(level,hard);
    return {frame(){
      const result=e.result(g),actions=['向上','向右','向下','向左','原地等候'].slice(0,l.paired?5:4).map((label,d)=>button(label,i=>{
        const ok=l.paired?['moved','ready'].includes(e.pick(g,i,d)):e.act(g,4*i+d);
        if(!ok)throw Error('这里走不通，请调整方向或等同伴开门');
      }));
      if(l.swap)actions.push(button('换位',()=>{if(!e.act(g,8))throw Error('尚未满足换位条件')}));
      if(g.moves.length||g.draft)actions.push(button('撤销',()=>e.undo(g)));
      return {turn:-1,actions,details:['光灵 · 左图','影灵 · 右图'],
        board:{kind:'twins',id:level,state:g.states.at(-1),draft:g.draft},
        status:`${l.name} · ${g.moves.length} 步${hard?' / '+e.trial[level]+' 步':''}`,
        table:l.tip,prompt:g.draft?seat(g.draft.i)+' 已选方向，等待同伴。':'移动自己的精灵，协作到达出口。',
        finish:({won:'合作通关！',spent:'步数用尽',miss:'到达出口，尚未取得宝石'})[result]};
    }};
  }
};
module.exports=games;
