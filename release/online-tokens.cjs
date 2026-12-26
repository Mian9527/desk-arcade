'use strict';
const {button,seat}=require('./online-utils.cjs');
const {cardGame,indexes,handTable,result,seed}=require('./online-card-utils.cjs');
const games={};
games.tianjiu=cardGame('tianjiu',4,'首家可打一至四张组合，跟牌须等张。选中手牌可明打或暗垫，暗垫只公开张数。最后一栋的赢家收结。',{
  port:'港式基础',streak:'港式连胜',south:'粤式单尊',double:'粤式双尊'
},(e,{mode})=>{
  const s=e.start({rule:mode}),face=id=>e.tiles[id].name+' '+e.tiles[id].dots;
  return {frame(){
    const hand=s.hands[s.turn],f=handTable(s.hands,s.turn,face,`${seat(s.dealer)}坐庄 · 已收 ${s.history.length} 墩`,{
      reveal:undefined,
      scores:s.columns,center:s.table.map(m=>({label:seat(m.seat)+(m.down?' 暗垫 '+m.count+' 张':' '+m.face.name),cards:m.ids.map(face)}))
    });
    if(s.winner!=null)return {...f,...result(s.delta,s.winner)};
    const v=e.view(s),best=e.choose(v);
    for(const m of e.moves(v)){
      if(best.down===m.down&&best.ids.join()===m.ids.join())f.hint=f.actions.length;
      f.actions.push(button(m.down?'暗垫 '+m.ids.length+' 张':'明打 · '+m.face.name,()=>e.play(s,m.ids,m.down),
        {cards:indexes(hand,m.ids)}));
    }
    return f;
  }};
});
const controls='轮到自己时点手牌，再确认打出，按提示选择接牌动作。';
const guides={
  sihuse:'将帅不能打，单张算 1 胡。同色将士象、车马炮或异色三兵等能成组。先胡、杠、碰，再吃，接完须再打，能胡必胡。台湾十胡要全成组且至少 10 胡，明杠必接，吃对须其余牌满 10 胡，每家付超出 10 胡的部分加 1 分。金门单胡要全成组且胡数为奇数，可过杠，每家付胡数加 3 分。',
  dazi:'上家亮的字或自己明摸的字可吃成顺子、二七十或大小绞，起手三同锁坎。通常凑七列，有招或垅须留一对将。泸州、长宁 10 胡起，有碰必碰，长宁另可零胡。内江 10 胡起或零胡，重庆 15 胡起，两桌可弃碰。胡息除以十向上取整，底分至少 2，再乘名堂倍数，重庆点炮独付两份。',
  zipai:'可吃上家或自翻牌，凑顺子、二七十或同点大小搭。手里剩的同字必须一同比出。先扫、扫穿，再判胡、开舵、碰、吃。通常凑七比，有四张组须留一对将。桂林大字牌 10 胡起，桂林十五胡 15 胡起，都可碰打牌，每多 5 胡进一子。柳州八一只碰翻牌，10 胡起，每多 3 胡进一舵。',
  paohuzi:'吃上家或自翻牌可凑顺子、二七十或同点大小搭，剩余同字须比出。对子自翻第三张要偎，坎偎遇第四张自翻提、他人亮牌跑。凑七门，有跑提须留一对将，能胡必胡。郴州字牌 9 息起，零息毛胡按 15 息。衡阳十胡卡 10 息起，正好 10 息三囤。常德跑胡子 15 息起，天胡外只胡墩牌，自摸加一囤。',
};
const rules={
  sihuse:{max:4,modes:{tw:'台湾十胡',km:'金门单胡'},start:(e,m,n)=>e.start(m,n),face:(e,c)=>e.name(c)},
  dazi:{max:3,modes:{lu:'泸州',cn:'长宁',nei:'内江',yu:'重庆'},start:(e,m)=>e.deal(m,seed()),face:(e,c)=>e.str([c])},
  zipai:{max:3,modes:{gui:'桂林大字牌',liu:'柳州八一',high:'桂林十五胡'},start:(e,m)=>e.start(m),face:(e,c)=>e.show([c])},
  paohuzi:{max:3,modes:{chen:'郴州字牌',heng:'衡阳十胡卡',chang:'常德跑胡子'},start:(e,m)=>e.deal(m,seed()),face:(e,c)=>e.text([c])}
};
function play(id,e,s,face){
  const four=id==='sihuse',da=id==='dazi',pao=id==='paohuzi';
  return {frame(){
    let task;
    if(four){
      task=e.turn(s);
      while(task?.seat<0){e.play(s,task.moves[0].id);task=e.turn(s)}
    }else if(da)while(!s.result&&s.turn<0)e.move(s,0);
    const turn=s.result?0:task?.seat??s.actor??s.turn;
    const players=s.players||s.ps,hands=players.map(p=>da?e.cards(p.c):(p.hand||p.h).slice().sort((a,b)=>a-b));
    const offered=s.offer?.card??s.offer?.c??s.face?.x;
    const row=(s.river||[]).map(x=>x.x??x.c);
    const center=[];
    if(offered!=null)center.push({label:'待接牌',cards:[face(offered)]});
    if(row.length)center.push({label:'最近入河',cards:row.slice(-10).map(face)});
    const f=handTable(hands,turn,face,`${seat(s.dealer)}坐庄 · 余 ${(s.deck||s.stock).length} 张`,{
      reveal:undefined,
      view(me){
        const piles=players.flatMap((p,i)=>{
          const sets=p.melds||p.ms||p.gs||p.groups;
          const names=sets.map(m=>{
            const k=m.kind||m.k;
            if(i!==me&&(/坎|扫|偎|暗|提|垅/.test(k)||m.open===false))return '暗组';
            return (m.label||k)+' '+(m.cards||m.a).map(face).join('');
          });
          const river=p.river?.slice(-8).map(face);
          return names.length||river?.length?[{label:seat(i)+' · '+names.join('　'),cards:river}]:[];
        });
        return {hand:hands[me].map(face),center:[...center,...piles]};
      }
    });
    if(s.result){
      const i=s.result.winner??s.result.who;
      return {...f,...result(s.result.delta,i,i<0?'流局':seat(i)+' 胡牌')};
    }
    const list=four?task.moves:da?s.options:pao?e.legal(s):e.actions(s);
    const v=e.view(s,turn);
    f.hint=four?list.indexOf(e.recommend(v,list)):pao?e.advisor(v,list):e.choose(v);
    f.actions=list.map((m,k)=>{
      const t=m.card??m.x??m.c;
      const verb=four?e.verbs[m.kind]:m.type;
      const play=verb==='打出'||verb==='打';
      const sets=m.group?[m.group]:m.g?[m.g]:m.groups||m.ms||[];
      const label=play?'打出 '+face(t):verb+(sets.length?' · '+sets.map(g=>(g.cards||g.a).map(face).join('')).join(' / '):'');
      return button(label,()=>four?e.play(s,m.id):(e.move||e.play||e.step)(s,k),{
        kind:play?'discard':verb==='胡'?'primary':'',cards:play?[hands[turn].indexOf(t)]:undefined});
    });
    return f;
  }};
}
for(const [id,r] of Object.entries(rules)){
  games[id]=cardGame(id,r.max,controls+guides[id],
    r.modes,(e,{mode},n)=>play(id,e,r.start(e,mode,n),c=>r.face(e,c)),id==='sihuse'?{seats:({mode},n)=>mode==='km'?4:Math.max(2,n)}:{});
}
module.exports=games;
