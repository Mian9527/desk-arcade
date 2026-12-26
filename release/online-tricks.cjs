'use strict';
const {button,seat}=require('./online-utils.cjs');
const {cardGame,seed,indexes,selection,tips,handTable,publicTable,result,teams,teamScores}=require('./online-card-utils.cjs');
const games={};
const suits='♠♥♣♦',zSuit={S:'♠',H:'♥',D:'♦',C:'♣',N:'无主'};
const zFace=c=>c[0]==='J'?c[1]==='B'?'大王':'小王':zSuit[c[0]]+(c[1]==='T'?'10':c[1]);
const specs={
  zhaojia:[
    '四人轮叫，首家必叫，之后至少降 5 分或过。最低叫分者坐庄，独守三家。庄家拿底定主，选足张数点「确认埋底」。长沙八底、湘潭去六埋八张，四底桌埋四张。湘潭不选无主，持至少六张常主且当前叫分高于 60 时须叫到 60 或更低。'+
    '【出牌】王、7、2 是常主。庄家先出单张、对子或拖拉机。点选手牌后点「出牌」，跟足同门同张数，有连对先跟连对，再尽量跟对子。首门不足要跟尽。能压过的主牌优先，赢墩者领下一墩。'+
    '【守庄】5 值 5 分，10 和 K 各值 10 分。闲家收取赢墩的分，只有闲家用主牌赢末墩才加底分。按单张、对子、拖拉机，长沙都加一倍底分，湘潭分别加 1、2、2 倍，四底桌加 1、2、4 倍。'+
    '闲家总分低于叫分则庄家胜，达到叫分则闲家胜。闲家零分为清光，不足 30 分守庄为小光。超过叫分至少 40、70 分分别为小倒、大倒。',
    {cs:'长沙八底',xt:'湘潭去六',home:'四底桌'},(e,m)=>e.start(m)],
  sandayi:[
    '四人轮叫，最高叫分者坐庄，一人对三家。庄家拿底，选牌埋六张，按提示定主。辽宁鞍山先埋后定，另三桌先定后埋。'+
    '【跟牌】庄家先出，每人点选一张确认。有同门须跟同门，缺门可垫牌或出主。大小王、2 和所定花色为主。主牌最大者收墩，无主则首门最大者收墩。同大先出者赢，赢墩者再领出。'+
    '【胜负】5 值 5 分，10 和 K 各值 10 分。闲家破牌线为 105 减叫分，抓分达到此线即胜。鞍山、龙江四档、龙江三档只要闲家赢末墩也判闲家胜，底分不另加。收底桌把底分归末墩赢家，再按破牌线判胜负。'+
    '【桌规】鞍山最高叫 80，闲分加叫分满 120 翻牌。龙江四档最高叫 75，龙江三档最高叫 70。龙江翻牌线是 190 减两倍叫分。翻牌加大输赢。全过时收底桌首家 60 坐庄，其余桌直接比常主定输家。',
    {anshan:'辽宁鞍山',river:'龙江四档',match:'龙江三档',home:'收底桌'},(e,m)=>e.create(m)],
  tractor:[
    '四人对家组队，轮流亮主或不亮。单副只亮级牌，双副和三副可反主。本副最后亮主者坐庄，无人亮则翻底定主。庄家选底牌点「确认埋底」。双副埋八张，其余埋六张。'+
    '【收墩】王和级牌归主。选牌点「出牌」，同门领出，同张数跟牌。有同门先跟足，能跟同型、对子或连组须优先跟。主牌压副牌，赢墩者再领出。5 值 5 分，10 和 K 各值 10 分。闲家赢末墩抠底，底分乘倍数再加到抓分里。'+
    '【上台】闲家在单、双、三副分别满 40、80、120 分就胜出上台。一般每超过一档升一级，每档分别 20、40、60 分。未上台时庄家胜，闲家零分、不足一档、其余分别让庄升 3、2、1 级。联机只算本副。'+
    '【桌规】单副二十分一档和单副四十分均双倍抠底。后者闲家满 80、100 才升 1、2 级，庄胜平时升 1 级，零封升 2 级。'+
    '双副连对加倍对抠四倍，连对为对数乘四，闲家最多升六级。双副竞赛与三副竞赛按组合计倍数，甩牌至少三倍。三副封顶抠最高 64 倍。华府选规抠底最高八倍，闲家最多升三级。',
    {0:'单副四十分',1:'单副二十分一档',2:'双副连对加倍',3:'双副竞赛',4:'三副封顶抠',5:'三副竞赛',6:'华府选规'},(e,m)=>e.deal(+m)],
  chao:[
    '四人对家组队。轮流亮主、反主或过，本副最后亮主者坐庄。庄家选八张点「确认埋底」。其他人可用更强亮牌炒底，改主并重埋八张，不换庄。无人亮主时照底定主，不能炒底。'+
    '【出牌】庄家先领。选同门的单张、对子或拖拉机点「出牌」。跟足同门同张数，优先跟同型，再尽量跟对子。王和级牌归主。赢墩者再领出。闲家收取所赢的分牌，5 值 5 分，10 和 K 各值 10 分。'+
    '【计分】浙西江山闲家满 80 分上台，每档 40 分。♥5 最大，可领同花五十K。苏州双副闲家满 120 分上台，每档 60 分。闲家赢末墩，再加底分乘首出张数的两倍，五十K 乘八倍。'+
    '上台即闲家胜，刚上台不升级，每多满一档升一级。否则庄家胜，闲家零分、非零但低于一档、其余分别让庄升 3、2、1 级。联机只算本副。',
    {river:'浙西江山',garden:'苏州双副'},(e,m)=>e.create({region:m})],
  pengyou:[
    '五人或六人，按提示亮主或叫分。庄家选牌埋底，指定副牌和第几次出现，点「确认朋友」，也可选「独打」。五人叫一个朋友，六人叫两个。打出指定次序那张牌的人加入庄家队。'+
    '【出牌】点选后点「出牌」。同张数跟牌，有同门先跟足，有同型必须跟，否则尽量跟足三张和对子。主牌可压同型副牌，赢墩者再领。5 值 5 分，10 和 K 各值 10 分。结算合计闲家收分，闲家赢末墩另加双倍底分，三副的对子等另算。'+
    '【胜负】灯会短局闲家满 80 分胜。双副平局制满 80 分平局，满 120 分胜。三副升级满 120 分换庄获胜，180 分起升级，末墩对子或三张抠底四倍，每多连一组再翻倍。双副竞标从 120 起叫，闲家达到 200 减去叫分即胜。低于上述平局或获胜线则庄家队胜。'+
    '【奉贤红五星】限五人，♥5 最大，闲家满 80 分胜。此桌算积分，庄家按 4 份、独打按 8 份，其余每人 2 份，再看亮主次数和得分档。其他桌按级数结算。',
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
  const tractor=id==='tractor',levels=fry||tractor;
  const face=z?zFace:fry||find?e.label:one?c=>(e.suits[e.suit(c)]||'')+e.face(c):e.name;
  const helper=find?require('./public/pengyou/player.js'):null;
  const command=e.act||e.move;
  let last='';
  return {frame(){
    const {phase,turn}=s,done=settle(id,s,n),cards=s.hands[turn];
    const auction=tractor&&phase==='bid';
    const undecided=s.round===1&&(auction||fry&&!s.bid&&!s.lit);
    const dealer=undecided?undefined:one?s.bank:s.dealer;
    const trump=z?zSuit[s.t]:(fry?'♦♣♥♠':suits)[s.trump]||(s.trump===4?'无主':'');
    const trick=s.trick||s.pile||s.table;
    const status=[auction?'亮主':find&&phase==='call'?'叫朋友':names[phase],dealer!=null&&dealer>=0&&seat(dealer)+'庄',
      auction&&!s.bid?'主花色待定':tractor&&s.trump===4?'无主':trump&&'主 '+trump,typeof s.bid==='number'&&s.bid>0&&'叫 '+s.bid,
      s.bid?.text,phase==='play'&&'第 '+(s.history.length+1)+' 墩'].filter(Boolean).join(' · ');
    const center=one?trick.filter(p=>s.front?.[p.seat]?.[0]!==p.card):trick;
    const f=handTable(s.hands,turn,face,status,{table:last,center:center.map(p=>({
      label:seat(p.seat??p.p),cards:(p.cards||[p.card]).map(face)
    }))});
    f.front=s.front?.map(play=>play?.map(face));
    if(find&&s.calls.length)f.center.unshift({label:'找 '+s.calls.map(c=>`第 ${c.k} 张 ${face(c.f)}`+(c.p>=0?' · '+seat(c.p):'')).join('　')});
    if(find)f.scores=s.bank;
    else if(phase==='play'){
      const score=s.caught??s.farm??s.score??s.captured;
      f.status+=' · 闲家 '+score+' 分';
    }
    if(one)f.view=me=>{
      const {hand,kitty}=e.view(s,me);
      const row={label:kitty.length?(s.bid<=65||done?'亮底':'原底 · 仅庄家可见'):'暗底 6 张',
        cards:kitty.length?kitty.map(face):Array(6).fill('背')};
      if(trick.length){
        const lead=trick[0],group=e.group(lead.card,s.trump);
        row.label+=' · '+seat(lead.seat)+'领'+(group===4?'主牌':e.flowers[group]);
      }
      return {hand:hand.map(face),center:[row,...f.center]};
    };
    if(levels)f.scores=teamScores(n,s.levels);
    const scoreUnit=find?(done&&!s.rule.red?'级':'分'):levels?'级':undefined;
    publicTable(f,s.hands,{dealer:phase==='bid'&&one?undefined:dealer,scoreUnit});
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
      const original=f.view;
      f.view=me=>me===turn?{...original(me),hand:list.map(c=>face(c.f)+' 第'+c.k+'张'),caption:'选 '+s.slots+' 张副牌及出现顺序'}:
        original(me);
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

games.gongzhu=cardGame('gongzhu',4,
  '四人打完 13 墩，得分最高者胜。卖牌时选分牌及倍率确认，或点「不卖」。轮到出牌，选一张再确认。有同花色必须跟，缺门可垫任意牌。首引花色最大者收墩并领下一墩。'+
  '【分牌】♠Q 是猪，扣 100 分。♦J 是羊，加 100 分。♥A、K、Q、J 依次扣 50、40、30、20 分，♥5 到 10 各扣 10 分，其余红桃零分。♣10 让得分翻倍，若只收这一张分牌则得 50 分。收齐 13 张红桃叫全红，红桃分转正。'+
  '【卖牌】卖猪、羊、♣10 会放大各自分值或倍率，卖 ♥A 影响全部红桃。该花色首次领出时不能领或跟已卖牌，手中只剩这一张同花色时例外。通常卖牌翻倍，头张亮可先亮四倍，明暗卖可暗卖两倍或明卖四倍。倒羊二百、倒羊四百卖出的羊分别改扣 200、400 分。'+
  '【全红与猪】棋友桌等全红者收猪改加分。猪羊同圈还须收羊。家常满圈首出 ♣2，对家双明按对家合分，这两桌要集齐 16 张分牌才让猪转正。猪羊变色不卖牌，♥2 到 10 按点扣，唯独 ♥4 扣 10。有人全红则全桌猪羊变号，收齐 16 张固定得 1000 分。',{
  home:'家常满圈',go:'棋友桌',pen:'猪羊同圈',swap:'猪羊变色',team:'对家双明',first:'头张亮',boulder:'明暗卖',sour:'倒羊二百',bitter:'倒羊四百'
},(e,{mode})=>{
  const s=e.start(mode),face=e.face;
  return {frame(){
    const {turn,phase}=s,play=phase==='play';
    const f=handTable(s.hands,turn,face,play?'第 '+(s.tricks.length+1)+' 墩':phase==='first'?'头张亮 · 只看首张':'卖牌阶段',{
      view(i){
        const v=e.view(s,i);
        const sales=v.sales.map(x=>seat(x.i)+' '+(x.dark?'暗卖 ':'')+face(x.c)+' ×'+x.x);
        v.hidden.forEach((count,j)=>{if(count)sales.push(seat(j)+' 暗卖 '+count+' 张')});
        return {hand:v.hand.map(face),center:[
          {label:sales.join('　')||'暂无明卖'},
          ...s.trick.length?[{label:seat(s.trick[0].i)+' 领出',cards:s.trick.map(p=>face(p.c))}]:[],
          ...s.piles.flatMap((p,j)=>p.length?[{label:seat(j)+' 收取',cards:p.map(face)}]:[])
        ]};
      }
    });
    f.front=s.front?.map(play=>play?.map(face));
    publicTable(f,s.hands);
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
games.shisanzhang=cardGame('shisanzhang',4,
  '选手牌后点目标墩。头墩 3 张，中墩和尾墩各 5 张。点已摆的牌可收回，先选手牌再点已摆的牌可交换。尾墩不能弱于中墩，中墩不能弱于头墩。可提前摆牌，轮到自己点「确认摆牌」。四家提交后同时亮牌。'+
  '【比牌】同墩先比牌型，再比点数，完全相同不计分。五张从小到大为散牌、对子、两对、三条、顺子、同花、葫芦、四条、同花顺。头墩只认散牌、对子、三条。'+
  '【计分】每赢一墩通常得 1 分，对手等额扣分。头墩三条得 3 分，中墩葫芦得 2 分。四条和同花顺在尾墩得 4、5 分，中墩得 8、10 分。合计净分最高者胜。'+
  '沿海十三水四家两两比，三墩全胜算打枪，对这家翻倍，打枪三家则各算四倍。港式庄家桌只比 1 号位庄家与各闲家，不计打枪。'+
  '【报到】符合特殊牌型时可选「报到」，按特殊牌型单独计分。双方都报到时，沿海比特殊牌型等级，同级打平，港式判闲家胜。',{
  coast:'沿海十三水',hk:'港式庄家桌'
},(e,{mode})=>{
  const rule=e.presets[mode],g=e.start(rule,1,Math.random),players=[];
  const face=c=>e.suits[e.suit(c)]+e.face(c);
  return {frame(){
    const turn=players.length%4,cards=g.cards[turn];
    const f=handTable(g.cards,turn,face,'摆牌 · 头墩 3 张 / 中墩 5 张 / 尾墩 5 张',{
      table:`已有 ${players.length} / 4 家完成摆牌`,privateTurn:true,
      details:g.cards.map((_,i)=>players[i]?'已提交':'摆牌中'),
      view:me=>({hand:g.cards[me].map(face),myRows:players[me]?.rows.map(row=>row.map(face)),
        myReport:players[me]?.report?.name})});
    if(players.length===4){
      const r=e.settle(players,rule,0);
      // Publish the arranged rows only after every seat has committed.
      f.board={kind:'shisanzhang',pairs:r.pairs,seats:players.map(p=>({
        rows:p.rows.map(row=>row.map(face)),report:p.report?.name
      }))};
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
},{scripts:['/gdy/rules.js','/gdy/cards.js','engine.js','table.js','online.js']});
module.exports=games;
