'use strict';
const {button,seat}=require('./online-utils.cjs');
const {cardGame,seed,indexes,selection,tips,handTable,result,teams,teamScores}=require('./online-card-utils.cjs');
const games={};
const suits='♠♥♣♦',zSuit={S:'♠',H:'♥',D:'♦',C:'♣',N:'无主'};
const zFace=c=>c[0]==='J'?c[1]==='B'?'大王':'小王':zSuit[c[0]]+(c[1]==='T'?'10':c[1]);
const specs={
  zhaojia:['三人抓分，一人守底。最低叫分坐庄，定主后按桌规埋底。跟牌优先同门、同张数和对子。末墩抠底按桌规翻倍。',
    {cs:'长沙八底',xt:'湘潭去六',home:'四底桌'},(e,m)=>e.start(m)],
  sandayi:['一人坐庄对抗三家。轮流叫分，庄家埋六张底牌并定主。大小王和 2 常主，每人出一张，有同门必须跟。',
    {anshan:'辽宁鞍山',river:'龙江四档',match:'龙江三档',home:'收底桌'},(e,m)=>e.create(m)],
  tractor:['对家一队，轮流亮主、反主。庄家埋底，闲家抢 5、10、K 分牌。跟牌优先同门及同型，末墩抠底另计。',
    {0:'单副四十分',1:'单副二十分一档',2:'双副连对加倍',3:'双副竞赛',4:'三副封顶抠',5:'三副竞赛',6:'华府选规'},(e,m)=>e.deal(+m)],
  chao:['对家一队。亮主后庄家打底，其他人可按亮牌强度炒底改主。出同门单张、对子或拖拉机，抓分抠底。',
    {river:'浙西江山',garden:'苏州双副'},(e,m)=>e.create({region:m})],
  pengyou:['亮主或叫分决定庄家。庄家埋底、叫朋友；打出指定副牌的玩家加入庄家队。也可以独打。闲家抓分并争取抠底。',
    {quick:'灯会短局',twin:'双副平局制',three:'三副升级',bid:'双副竞标',red:'奉贤红五星'},(e,mode,n)=>e.make({mode,n})]
};
const names={bid:'叫牌',call:'亮主',trump:'定主',bury:'埋底',fry:'炒底',play:'出牌'};
function settle(id,s,n){
  const r=s.result;
  if(!r)return;
  if(id==='pengyou')return result(r.levels,r.winners);
  if(['chao','tractor'].includes(id))return result(teamScores(n,r.levels),teams(n,r.team));
  return result(r.delta,r.delta.flatMap((p,i)=>p>0?[i]:[]));
}
function driver(id,e,s,n){
  const find=id==='pengyou',one=id==='sandayi',fry=id==='chao',z=id==='zhaojia';
  const face=z?zFace:fry||find?e.label:one?c=>(e.suits[e.suit(c)]||'')+e.face(c):e.name;
  const helper=find?require('./public/pengyou/player.js'):null;
  const command=e.act||e.move;
  let last='';
  return {frame(){
    const {phase,turn}=s,done=settle(id,s,n),cards=s.hands[turn];
    const dealer=one?s.bank:s.dealer,trump=z?zSuit[s.t]:(fry?'♦♣♥♠':suits)[s.trump]||(s.trump===4?'无主':'');
    const trick=s.trick||s.pile||s.table;
    const status=[find&&phase==='call'?'叫朋友':names[phase],dealer!=null&&dealer>=0&&seat(dealer)+'庄',
      trump&&'主 '+trump,typeof s.bid==='number'&&s.bid>0&&'叫 '+s.bid,
      s.bid?.text,phase==='play'&&'第 '+(s.history.length+1)+' 墩'].filter(Boolean).join(' · ');
    const f=handTable(s.hands,turn,face,status,{table:last,center:trick.map(p=>({
      label:seat(p.seat??p.p),cards:(p.cards||[p.card]).map(face)
    }))});
    f.front=s.front?.map(play=>play?.map(face));
    if(find&&s.calls.length)f.center.unshift({label:'找 '+s.calls.map(c=>`第 ${c.k} 张 ${face(c.f)}`+(c.p>=0?' · '+seat(c.p):'')).join('　')});
    if(find)f.scores=s.bank;
    else if(phase==='play'){
      const score=s.caught??s.farm??s.score??s.captured;
      f.status+=' · 闲家 '+score+' 分';
    }
    if(one&&s.bank>=0&&s.bid<=65)f.center.unshift({label:'亮底',cards:s.kitty.map(face)});
    if(done)return {...f,...done,status:'本副结算'+(s.result.total!=null?' · 闲家 '+s.result.total+' 分':'')};
    const v=find?s:e.view(s);
    const best=find?helper.hint(s):one?e.advice(v).a:id==='tractor'?e.suggest(v):e.recommend(v);
    const use=(a,label)=>{
      command(s,a);
      last=seat(turn)+' · '+(label||(phase==='bury'?'已埋底':phase==='call'&&find?'已叫朋友':'已出牌'));
    };
    const add=(a,label)=>{
      if(a===best)f.hint=f.actions.length;
      f.actions.push(button(label,()=>use(a,label)));
    };
    if(phase==='bid'){
      if(id==='tractor'){
        add(null,'不亮');
        for(const b of e.bids(s,cards))add(b.key,'亮 '+e.call(b));
      }else if(find){
        add(0,'过');
        for(const a of e.choices(s))add(a,s.rule.auction?'叫 '+a:'亮 '+suits[a%10]+' × '+Math.floor(a/10));
      }else for(const a of z?e.bids(v):e.choices(s))add(a,a?'叫 '+a+' 分':'过');
    }else if(phase==='trump'){
      for(const a of z?e.trumpOptions(v.r):[0,1,2,3])add(a,'定主 '+(z?zSuit[a]:suits[a]));
    }else if(fry&&['call','fry'].includes(phase)){
      add(0,'过');
      e.bids(s,cards).forEach((o,i)=>add(i+1,names[phase]+' '+o.text));
    }else if(find&&phase==='call'){
      const list=[];
      for(let rank=0;rank<52;rank++)if(e.callable(s,rank))
        for(let k=1;k<=s.rule.packs;k++)list.push({f:rank,k});
      f.view=me=>me===turn?{hand:list.map(c=>face(c.f)+' 第'+c.k+'张'),caption:'选 '+s.slots+' 张副牌及出现顺序'}:
        {hand:s.hands[me].map(face)};
      add([],'独打');
      selection(f,list,a=>use(a),{min:s.slots,max:s.slots,label:'确认朋友'});
      const recommended=best.map(a=>list.find(c=>c.f===a.f&&c.k===a.k));
      if(recommended.length)tips(f,list,c=>face(c.f)+' 第'+c.k+'张',[recommended]);
    }else if(one&&phase==='play'){
      for(const c of e.legal(cards,s.pile,s.trump)){
        if(c===best)f.hint=f.actions.length;
        f.actions.push(button('出 '+face(c),()=>use(c,'出 '+face(c)),{cards:[cards.indexOf(c)]}));
      }
    }else{
      const bury=phase==='bury';
      const need=bury?(find?s.count:one?6:fry?8:z?v.r.bottom:s.size):trick[0]?.cards.length;
      if(need)f.prompt=bury?'请选择 '+need+' 张埋底。':'请跟 '+need+' 张。';
      selection(f,cards,hand=>use(hand),{min:need||1,max:need||cards.length,label:bury?'确认埋底':'出牌'});
      tips(f,cards,face,[best]);
    }
    f.auto=()=>{
      const choice=f.actions[f.hint];
      if(choice)choice.run();
      else use(best);
    };
    return f;
  }};
}
for(const [id,[help,modes,start]] of Object.entries(specs))
  games[id]=cardGame(id,id==='pengyou'?6:4,help,modes,(e,{mode},n)=>driver(id,e,start(e,mode,n),n),
    id==='pengyou'?{seats:({mode},n)=>mode==='red'?5:Math.max(5,n)}:{});

games.gongzhu=cardGame('gongzhu',4,'先决定是否卖牌，再按领出的花色跟牌。躲开黑桃 Q 和红桃，争取方块 J，梅花 10 可翻倍。各桌按原有规则计分。',{
  home:'家常满圈',go:'棋友桌',pen:'猪羊同圈',swap:'猪羊变色',team:'对家双明',first:'头张亮',boulder:'明暗卖',sour:'倒羊二百',bitter:'倒羊四百'
},(e,{mode})=>{
  const s=e.start(mode),face=e.face;
  return {frame(){
    const {turn,phase}=s,play=phase==='play';
    const f=handTable(s.hands,turn,face,play?'第 '+(s.tricks.length+1)+' 墩':'卖牌阶段',{
      view(i){
        const v=e.view(s,i);
        return {hand:v.hand.map(face),center:[
          {label:v.sales.length?v.sales.map(x=>`${seat(x.i)} ${face(x.c)} ×${x.x}`).join('　'):'暂无明卖'},
          {label:s.trick.length?seat(s.trick[0].i)+' 领出':'',cards:s.trick.map(p=>face(p.c))},
          ...s.piles.flatMap((p,j)=>p.length?[{label:seat(j)+' 收取',cards:p.map(face)}]:[])
        ]};
      }
    });
    f.front=s.front?.map(play=>play?.map(face));
    if(phase==='end')return {...f,...result(s.total),status:'本副结算'};
    const v=e.view(s,turn),best=e.hint(v);
    if(play){
      for(const c of v.options){
        if(c===best)f.hint=f.actions.length;
        f.actions.push(button('出 '+face(c),()=>e.act(s,c),{cards:[v.hand.indexOf(c)]}));
      }
    }else{
      const sell=(i,a)=>{
        if(i===v.options.length){
          const cards=indexes(v.hand,a.map(([c])=>c));
          f.actions.push(button(a.length?a.map(([c,x])=>face(c)+' ×'+x).join('　'):'不卖',()=>e.act(s,a),{cards}));
          return;
        }
        sell(i+1,a);
        for(const x of phase==='first'?[4]:mode==='boulder'?[2,4]:[2])sell(i+1,[...a,[v.options[i],x]]);
      };
      sell(0,[]);
    }
    f.auto=()=>e.act(s,best);
    return f;
  }};
});
games.shisanzhang=cardGame('shisanzhang',4,'按顺序选满十三张，前 3 张为头墩，接着 5 张为中墩，最后 5 张为尾墩。尾墩不能弱于中墩，中墩不能弱于头墩。各家独立提交，收齐后同时亮牌。',{
  coast:'沿海十三水',hk:'港式庄家桌'
},(e,{mode})=>{
  const rule=e.presets[mode],g=e.start(rule,1,Math.random),players=[];
  const face=c=>e.suits[e.suit(c)]+e.face(c);
  return {frame(){
    const turn=players.length%4,cards=g.cards[turn];
    const f=handTable(g.cards,turn,face,'摆牌 · 头墩 3 张 / 中墩 5 张 / 尾墩 5 张',{
      table:`已有 ${players.length} / 4 家完成摆牌`,privateTurn:true});
    if(players.length===4){
      const r=e.settle(players,rule,0);
      f.center=players.flatMap((p,i)=>p.rows.map((row,k)=>({
        label:seat(i)+' · '+['头墩','中墩','尾墩'][k]+' · '+(p.report?.name||p.line[k].name),cards:row.map(face)
      })));
      return {...f,...result(r.delta),status:'比牌结算'};
    }
    selection(f,cards,ordered=>{
      const a=e.arrange([ordered.slice(0,3),ordered.slice(3,8),ordered.slice(8)]);
      if(a.foul)throw Error('出现倒水，请重新摆牌');
      players.push(a);
    },{min:13,max:13,label:'确认摆牌',ordered:true});
    const best=e.bot(cards,rule,0);
    if(best.report)f.actions.push(button('报到 · '+best.report.name,()=>players.push(best)));
    else tips(f,cards,face,[best.rows.flat()]);
    f.auto=()=>players.push(best);
    return f;
  }};
});
module.exports=games;
