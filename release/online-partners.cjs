'use strict';
const {button,seat}=require('./online-utils.cjs');
const {cardGame,seed,handTable,indexes,selection,tips,result,teamScores,teams}=require('./online-card-utils.cjs');
const games={};
games.fiftyone=cardGame('fiftyone',4,'凑同花得分。选一张手牌与桌牌单换，或选与桌面等量的手牌整换。也可摸一张再弃一张。敲牌后其他人可顶牌。',{
  plain:'南平常规',high:'四二起敲',wild:'双王同花',bomb:'四条明算'
},(e,{mode},n)=>{
  const s=e.start({players:n,mode,goal:0});
  return {frame(){
    const face=e.label,f=handTable(s.hands,s.turn,face,`牌库余 ${s.stock.length} 张`,{
      center:[{label:'桌牌',cards:s.table.map(face)}]});
    f.front=s.front?.map(play=>play?.map(face));
    if(s.result)return {...f,...result(s.result.earned,s.result.top)};
    const v=e.view(s),best=e.suggest(v);
    f.actions=e.actions(v).map((m,i)=>{
      if(m.type===best.type&&String(m.give)===String(best.give)&&m.take===best.take)f.hint=i;
      const label=({draw:'摸牌',call:'敲牌',top:'顶牌',pass:'不顶',discard:'弃牌',all:'整换'})[m.type]||'单换 · 取 '+face(m.take);
      const cards=m.give==null?undefined:indexes(v.hand,[].concat(m.give));
      return button(label,()=>e.move(s,m),{cards});
    });
    return f;
  }};
},{seats:(_,n)=>Math.max(3,n)});
const specs={
  redten:[4,'红桃 10 和方块 10 为一方，其余人为另一方。亮十、揪牌和顶牌按所选桌规进行。叉、勾阶段选择对应点数或过牌。',
    {fast:'吉林快十',slow:'吉林慢十',yan:'延边红十',jia:'嘉兴红十'},(e,m)=>e.start(m)],
  wakeng:[3,'先叫分，叫分最高者收坑底牌，独战另外两位。可出单张、对子、连张等，先走完一方获胜。',
    {xian:'西安',blind:'黑挖',flower:'带花',bomb:'炸弹'},(e,m)=>e.start(m)],
  daban:[5,'亮 A、反主、决定是否亮明同伴。持同花大 A 的玩家同队，双 A 在一手可独打。先出完争头游。',
    {normal:'内蒙古大 A',extra:'加倍桌'},(e,m)=>e.deal(seed(),m==='extra')],
  dgg:[5,'地主先叫腿，再依次决定明暗牌。持指定身份牌的是地主同伴，其他三人联手阻击。单独一方先出完获胜。',
    {heart:'红心八',diamond:'方块八'},(e,m)=>e.deal({seed:seed(),table:m,bonus:true})],
  baohuang:[5,'皇帝与侍卫对抗革命党。侍卫可以选择暗保或明保。暗保时革命党可分别投票，两票即可迫使亮保。按点数选牌，先出完争头游。',
    {qd:'青岛保皇',wf:'潍坊憋三'},(e,m)=>e.create({table:m})],
  gouji:[6,'六人隔位结盟，1、3、5 号位对 2、4、6 号位。出够级牌时由对头接牌。点手牌选同点组合，按桌规开点、烧牌。',
    {quick:'新手快桌',coast:'青岛民间桌',cup:'青岛积分桌'},(e,m)=>e.start(m)]
};
const labels={
  team:'叫腿',solo:'明独打',hide:'暗独打',call:'改叫',show:'明牌',keep:'不明牌',reveal:'亮腿',
  pass:'不出',wait:'让牌',skip:'略过',fold:'扣牌',counter:'反主'
};
const phases={call:'亮牌',bid:'叫分',blind:'黑挖',protect:'暗选身份',vote:'暗选响应',counter:'反主',show:'决定明暗',open:'决定明暗',叉:'叉',勾:'勾'};
function settle(id,s){
  if(id==='wakeng'&&s.phase==='end')return result(s.delta,s.delta.flatMap((x,i)=>x>0?[i]:[]));
  if(id==='redten'&&s.phase==='end'){
    const r=s.history.at(-1);
    return result(r.delta,r.delta.flatMap((x,i)=>x>0?[i]:[]),r.reason);
  }
  if(id==='daban'&&s.result)return result(s.result.points,s.result.points.flatMap((x,i)=>x>0?[i]:[]));
  if(id==='dgg'&&s.result)return result(s.result.delta,s.result.delta.flatMap((x,i)=>x>0?[i]:[]));
  if(id==='baohuang'&&s.phase==='done')return result(s.delta,s.delta.flatMap((x,i)=>x>0?[i]:[]),s.delta.every(n=>!n)?'和局':'');
  if(id==='gouji'&&s.result){
    const scores=s.result.earned;
    return result(teamScores(6,scores),scores[0]===scores[1]?[0,1,2,3,4,5]:teams(6,Number(scores[0]<scores[1])));
  }
}
const cardName={
  wakeng:e=>e.label,dgg:e=>e.label,baohuang:e=>e.label,gouji:e=>e.label,
  redten:e=>c=>(c>=64?'':'♥♦♣♠'[c%4])+({11:'J',12:'Q',13:'K',14:'A',15:'2',16:'小王',17:'大王'}[e.rank(c)]||e.rank(c)),
  daban:e=>c=>e.labels[e.rank(c)]+(e.suits[e.suit(c)]||'王')
};
function driver(id,e,s){
  const face=cardName[id](e),votes=[];
  let last='';
  return {frame(){
    const end=settle(id,s),phase=s.phase,secret=id==='baohuang'&&['vote','protect'].includes(phase);
    const turn=phase==='vote'?s.hands.findIndex((_,i)=>e.role(s,i)==='革命党'&&votes[i]==null):end?0:s.turn;
    const hands=s.hands.map((h,i)=>id==='baohuang'?e.view(s,i).hand:h.slice().sort((a,b)=>e.rank?e.rank(a)-e.rank(b)||a-b:a-b));
    const hand=hands[turn],top=s.top||s.pile;
    const f=handTable(hands,turn,face,phases[phase]||(top?'跟牌':'自由领出'),{center:[],table:last,privateTurn:secret});
    f.front=s.front?.map(play=>play?.map(face));
    if(top){
      const lead=top.by??top.seat??s.owner;
      f.center.push({label:[seat(lead),top.name||top.kind||top.combo?.type].filter(Boolean).join(' · '),cards:top.cards.map(face)});
    }
    if(id==='wakeng')f.status+=s.owner>=0?` · ${seat(s.owner)} 坑主 · ${s.bid} 分`:` · 当前 ${s.bid} 分`;
    if(id==='gouji')f.details=f.details.map((d,i)=>(i%2?'蓝队':'红队')+' · '+d);
    if(id==='dgg'){
      f.status+=` · ${seat(s.lord)}地主 · 身份牌 ${face(s.called??s.mark)}`;
      s.hands.forEach((h,i)=>{if(s.open.includes(i))f.center.push({label:seat(i)+' 明牌',cards:h.map(face)})});
    }
    if(id==='daban'&&s.s>=0)f.status+=' · 大 A '+e.suits[s.s]+' · '+seat(s.host)+' 亮主';
    f.view=me=>{
      const v=e.view(s,me);
      let caption='';
      if(id==='baohuang')caption=v.roles[me];
      if(id==='dgg')caption=me===s.lord?'地主':v.secret>=0?'你是狗腿':'平民';
      if(id==='daban'&&s.phase==='play')caption=v.known[me]?'大 A 方':'闲方';
      if(id==='redten')caption=v.seen.includes(me)?'红十方':'非红十方';
      const details=f.details.map((text,i)=>{
        const role=id==='baohuang'?v.roles[i]:id==='redten'&&v.seen.includes(i)?'红十方':
          id==='daban'&&v.known[i]!=null?(v.known[i]?'大 A 方':'闲方'):id==='dgg'&&v.leg===i?'狗腿':'';
        return role?role+' · '+text:text;
      });
      return {hand:hands[me].map(face),caption,details};
    };
    if(end)return {...f,...end,status:'本局结算'};
    const v=e.view(s,turn);
    const best=({daban:()=>e.bot(v),dgg:()=>e.bot(v),gouji:()=>e.choose(v),wakeng:()=>e.robot(v),
      baohuang:()=>e.decide(v),redten:()=>e.advice(v)})[id]();
    function use(a,label){
      if(phase==='vote'){
        votes[turn]=a;
        if(s.hands.every((_,i)=>e.role(s,i)!=='革命党'||votes[i]!=null))e.step(s,!!votes[0],votes);
        return;
      }
      if((e.step||e.act)(s,a)===false)throw Error('当前不能这样出牌');
      if(!secret)last=seat(turn)+' · '+(label||(Array.isArray(a)?a.length?'出 '+a.length+' 张':'不出':labels[a]||String(a)));
    }
    function add(a,label=labels[a]||String(a)){
      if(a===best)f.hint=f.actions.length;
      f.actions.push(button(label,()=>use(a,label)));
    }
    if(id==='redten'&&['call','raise'].includes(phase)){
      for(const a of e.moves(v))add(a);
    }else if(id==='daban'&&phase!=='play'){
      for(const a of e.bids(v))add(a,/^[ad]\d$/.test(a)?(a[0]==='d'?'双亮 ':'亮 ')+e.suits[+a[1]]+'A':labels[a]);
    }else if(id==='dgg'&&phase!=='play'){
      for(const a of phase==='bid'?e.bids(s):['keep','show'])add(a);
    }else if(id==='wakeng'&&phase!=='play'){
      for(const a of phase==='blind'?[0,4]:[0,1,2,3].filter(x=>!x||x>s.bid))add(a,a?a+' 分':'不叫');
    }else if(id==='baohuang'&&phase!=='play'){
      if(phase==='call'){
        for(const a of v.calls)add(a,'叫保 '+e.face(a));
        if(!v.must)add(-1,'让位');
      }else{
        add(false,phase==='vote'?'静观':'暗保');add(true,phase==='vote'?'响应革命':'明保');
      }
    }else{
      if(top)add(id==='gouji'||id==='dgg'?'pass':[],'不出');
      if(id==='gouji'&&e.canWait(s))add('wait');
      if(id==='dgg'&&v.canReveal)add('reveal');
      if(id==='redten'&&v.must)f.prompt='首手须带 ♥6。';
      selection(f,hand,use);
      tips(f,hand,face,[best]);
      f.auto=()=>use(best);
    }
    return f;
  }};
}
for(const [id,[max,help,modes,start]] of Object.entries(specs))
  games[id]=cardGame(id,max,help,modes,(e,{mode})=>driver(id,e,start(e,mode)));
module.exports=games;
