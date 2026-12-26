'use strict';
const {button,seat}=require('./online-utils.cjs');
const {cardGame,seed,handTable,publicTable,topPlay,indexes,selection,tips,result,teamScores,teams}=require('./online-card-utils.cjs');
const games={};
games.fiftyone=cardGame('fiftyone',4,
  '三至四人凑五张同花。首家从六张中选一张弃掉。轮到你，摸一张再弃一张，或用手牌换桌牌。桌面满五张才可单换，选一张手牌，再点要拿的桌牌选项。整换只需选与桌牌等量的手牌，换走全部桌牌。连续换牌满两圈，下一家须摸牌或敲牌。'+
  '【敲牌】A 算 11 点，J、Q、K 各 10 点，其余按牌点。五张同花才计手分。南平常规凑成同花即可敲牌，四二起敲须至少 42 点。敲牌后其余玩家依次选「顶牌」或「不顶」。'+
  '参与者比手分，最高者收取全部参与者的分，其他参与者记零。同点时最后顶牌者胜。不顶保留手分。双王同花中，每张王抵任意花色 10 点，同点先比是否无王，无王优先。'+
  '【结算】同花 51 点立即得 102 分。四条明算凑到四张同点立即得 204 分。牌库摸空并弃牌后也结算。最终得分最高者胜，同分可并列。',{
  plain:'南平常规',high:'四二起敲',wild:'双王同花',bomb:'四条明算'
},(e,{mode},n)=>{
  const s=e.start({players:n,mode,goal:0});
  return {frame(){
    const face=e.label,f=handTable(s.hands,s.turn,face,`牌库余 ${s.stock.length} 张`,{
      center:[{label:'桌牌',cards:s.table.map(face)}]});
    publicTable(f,s.hands);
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
  redten:[4,
    '持 ♥10、♦10 的人同队，其余人一队。两张红十都在一手就是独家，独战三人。按提示亮十、揪牌或略过。点选手牌后点「出牌」，同型同张数比大小，跟牌可点「不出」。'+
    '三张同点叫炮，可压单、对和单龙。四张叫轰，能压炮和双龙。双红十可压轰。'+
    '【胜负】一方全出完就结算。两人一队时，头游搭档获二游或三游，每人分别赢两份或一份。头游和末游同队则和局。'+
    '【吉林快十】首手须带 ♥6，有至少三张 6 可免。揪出的牌不能拆。起手四张 10 直接胜。吉林慢十由持 ♥2 者先出，3 最大，每份 3 分，其他桌每份 1 分。吉林两桌独家只要没落末就赢，亮或揪的发起方赢算两倍、输算四倍。'+
    '【延边红十】同点对子可叉单张，剩下的同点单张可勾。双黑十能压双红十。明打翻倍，顶牌再翻倍。嘉兴红十须两张红十都同意才亮，明打翻倍。延边和嘉兴独家头游胜、居中和局、落末负。',
    {fast:'吉林快十',slow:'吉林慢十',yan:'延边红十',jia:'嘉兴红十'},(e,m)=>e.start(m)],
  wakeng:[3,
    '三人轮叫 1 到 3 分或不叫，加叫要更高。最高叫分者是坑主，收下四张坑牌独战两家。全不叫由首家以 1 分接坑。西安桌由持最小红桃者先叫、先出，首手不必带红桃。'+
    '【出牌】点选手牌后点「出牌」。4 最小，K 之后是 A、2、3。可出单张、对子、三张、四条，或从 4 到 K 连续至少三组的顺子、连对、连三、连四。跟牌要同型同长度且更大，也可点「不出」。另外两家都过后重新领出。'+
    '【桌规】黑挖可在看牌前抢当坑主，直接定 4 分，无人抢按西安桌打。带花桌每张坑中 J、Q、K 加 1 分。炸弹桌四条可压普通牌，每出一炸翻倍。带花和炸弹两桌由坑主先领，其余桌四条只能压四条。'+
    '【胜负】坑主先出完独胜，联手方任一人先出完则两人同胜。按叫分和桌规加成算分，坑主计两份，联手方各反向计一份。',
    {xian:'西安',blind:'黑挖',flower:'带花',bomb:'炸弹'},(e,m)=>e.start(m)],
  daban:[5,
    '五人打两副牌。单亮 A 定主，别人可用同花双 A 反主。双亮直接明独打。无人亮则默认红桃。分别持两张大 A 的人同队，若都在一手就独打。亮明另一张大 A 可先出，否则主家先出。'+
    '【压牌】点选手牌后点「出牌」，普通牌同型同长度比大小，跟牌可点「不出」。单龙、双龙至少三组。三张同点叫蛋子，可压普通单张、对子和单龙。三至六张的蛋可用少一张的 4 取回，如对 4 取三个 2。双大 A 最大。'+
    '【胜负】一方全部出完就结算。先全走的一方还要拿到头游才赢，否则和局。独打拿头游赢，垫底输，居中和局。明独打输赢翻倍。'+
    '【桌规】暗搭档局主家和搭档按二比一分担。亮明后总分翻倍，内蒙古大 A 由主家与搭档平分。加倍桌仍按二比一分担，另能出四连蛋、五连蛋等组合。',
    {normal:'内蒙古大 A',extra:'加倍桌'},(e,m)=>e.deal(seed(),m==='extra')],
  dgg:[5,
    '五人中地主先叫腿。拿到指定身份牌的是地主同伴，另三人为平民。地主摸到身份牌时，红心八桌可改叫符合条件的同花同点对子所缺的第三张，或明独打。方块八桌可明独打或暗独打。随后各家依次决定是否明牌。'+
    '【出牌】地主先领，点选手牌后点「出牌」。普通牌同型同张数比主点，跟牌可点「不出」。其余四人都过后重新领出。四张同点起炸，先比张数再比点数。独打地主把带星的 8 单出可压任何牌。'+
    '【胜负】任意一人先出完，所在一方就胜。组队局地主和同伴各计 3 份，平民各计 2 份。独打局地主计 4 份，其余各计 1 份。明独打翻倍，暗独打只在地主赢时翻倍。'+
    '每个有玩家明牌的阵营使全局翻倍一次。暗腿轮到时主动「亮腿」再翻倍。方块八桌五张起的炸弹或王炸每次翻倍，最多两次。',
    {heart:'红心八',diamond:'方块八'},(e,m)=>e.deal({seed:seed(),table:m,bonus:true})],
  baohuang:[5,
    '五人中皇帝与侍卫对抗革命党，两种身份在一手为独保。青岛保皇由带印小王定侍卫。潍坊憋三由皇帝选同花同点至少三张的牌叫保，持第四张者为侍卫，也可按提示让位。'+
    '【明暗】侍卫选明保或暗保。暗保时革命党可投票响应，两票即改为明保。明保输赢翻倍。'+
    '【压牌】皇帝先出。点选同点普通牌，可挂王，点「出牌」确认。跟牌须同张数，排序后逐张压过，也可点「不出」。潍坊桌最后只剩一张 3 才能单独领出它。三张 2 能打单大王，五张 2 能打单老花。只剩 3 时上一手被压就被闷，先被闷的垫底。'+
    '【计分】按出完名次结算。皇帝和侍卫名次之和小于 6 则保皇方胜，等于 6 是和局，大于 6 则革命党胜。与 6 的差为每份分值，皇帝计两份，其他人各一份。独保前两名胜，第三名和，后两名负。',
    {qd:'青岛保皇',wf:'潍坊憋三'},(e,m)=>e.create({table:m})],
  gouji:[6,
    '六人隔位结盟，1、3、5 号位对 2、4、6 号位，正对面是对头。选同点牌，可贴 2 或挂王，点「出牌」确认。跟牌须同张数且主点更大，有多少小王就要用至少同样多的大王压。含大王不能再压。可点「不出」。'+
    '【够级】五张 10、四张 J、三张 Q、两张 K、两张 A、单 2 或带王就够级。通常只有对头能接够级牌。两人定名次后其余四人自由接牌。'+
    '【开点与烧牌】新手快桌不能烧。青岛民间桌须先开点才能烧。对头在场且未乱缠时，不挂王、不贴 2 的够级牌无人压，紧接着单独出完所有 4 即开点。3 留到最后单独出。青岛积分桌无需开点。'+
    '烧牌是在对头前抢压别人的够级牌。要有足够的王一路出完，中间每手至少挂一王，末手除外。被压即解烧。'+
    '【计分】六个名次依次计 4、2、0、0、−2、−4 分。队员合计为正的一方胜，得该分，两队均为零则平。包揽前三叫串三户，民间桌改得 12 分，另两桌得 8 分。',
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
  const label=cardName[id](e),votes=[];
  const face=c=>id==='baohuang'&&c===18&&s.called>=0?e.face(s.called):label(c);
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
      f.center.push(topPlay(f.front,lead,top.name||top.kind||top.combo?.type,top.cards.map(face)));
    }
    if(id==='wakeng'){
      // A provisional high bidder has not yet taken the pit.
      const open=phase==='play'||phase==='end';
      f.status+=open?` · ${seat(s.owner)} 坑主 · ${e.unit(s)} 分`:` · 当前 ${s.bid} 分`;
      if(s.pit.length)f.center.unshift({label:'坑牌',cards:open?s.pit.map(face):s.pit.map(()=>'背')});
      if(open)f.details[s.owner]='坑主 · '+f.details[s.owner];
    }
    if(id==='gouji')f.details=f.details.map((d,i)=>(i%2?'蓝队':'红队')+' · '+d);
    if(id==='dgg'){
      if(phase==='bid')f.status='地主定局';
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
      let marks;
      if(id==='baohuang'){
        // Plays are by rank. The engine consumes unmarked jokers first.
        marks=v.hand.map(n=>n===18?'保':'');
        if(s.hands[me].includes(212))marks[v.hand.lastIndexOf(17)]='皇';
        if(!s.wf&&s.hands[me].includes(208))marks[v.hand.lastIndexOf(16)]='侍';
      }
      return {hand:hands[me].map(face),caption,details,marks};
    };
    publicTable(f,hands);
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
      if(id==='baohuang'&&phase==='play'){
        const reason=e.error(v,a);
        if(reason)throw Error(reason);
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
      if(id==='baohuang')f.prompt='普通牌限同点，可挂王。同类王先出无印牌。';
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
