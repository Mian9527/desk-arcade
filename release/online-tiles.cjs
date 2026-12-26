'use strict';
const meldFaces=require('./public/meld-faces.js');
const regional=require('./public/regional-tiles.js');
// The regional engines use different tile numbers, action formats and claim
// orders. Convert only the presentation; all scoring stays in the local rules.
const {randomInt}=require('node:crypto');
const {button,choice,seat}=require('./online-utils.cjs');
const seats=[0,1,2,3];
const seed=()=>randomInt(1,2**32);
const tables={
  hebei:['shi 石家庄','tang 唐山','bao 保定'],
  qilu:['ji 济南','qing 青岛','yan 烟台'],
  jinma:['push 山西推倒胡','four 太原立四','jin 晋中榆次'],
  zhongyuan:['z 郑州','l 洛阳','x 信阳','k 开封'],
  hainan:['hai 海口有番','wen 文昌花台'],
  guangxi:['nn 南宁','lz 柳州','gl 桂林'],
  hefei:['hf 合肥八支','que 合肥必缺一门','bb 蚌埠推倒胡','wh 芜湖风牌八支'],
  northwest:['two 兰州两报','three 兰州三报','quiet 兰州悄悄胡','water 银川划水','wind 西宁圈风','flower 乌鲁木齐杠后花','battle 乌鲁木齐自定血战'],
  ximah:['0 关中炮子','1 长安带字','2 西安推倒胡','3 五墩留底'],
  yunma:['bird 曲靖飞小鸡','spring 昆明春城','snow 曲靖飞白板','mix 昆明飞小鸡'],
  guima:['gy 贵阳','zy 遵义'],
  ganma:['nc 南昌','gz 赣州'],
  fuma:['fu 福州金雀','old 福州老桌','xia 厦门游金','quan 泉州刺桐十三张','port 泉州海丝十六张'],
  dongma:['ice 哈尔滨单宝换宝','snow 哈尔滨四宝','pine 长春立胡对宝','red 沈阳边夹单','drum 沈阳碰开门','gap 沈阳只胡夹张'],
  tianma:['jin 津门老桌','light 小和练习','gale 刮大风','home 乘龙家桌'],
  beima:['0 素牌推倒胡','1 混儿桌','2 捉五魁'],
  nanjing:['south 跑二十','north 城北跑十','garden 进园子'],
  shangma:['knock 上海敲麻','pure 清混碰','wild 百搭自摸'],
  hangma:['0 白板自摸','1 翻财放冲','2 笃三老庄','3 萧山翻财'],
  wuhan:['0 开口番','1 七皮四赖','2 口口番','3 红中发财杠'],
  changma:['double 长沙双鸟','single 长沙单鸟'],
  twmah:['south 南部桌','north 北部桌','open 北部宽平桌'],
  hkmah:['old 旧章','clean 清净桌'],
  guangma:['1 广州鸡平胡','0 广州推倒胡','2 五番爆胡','3 四马抓马'],
  mcr:['mil 赛事补充','classic 81 番种','dry 无花自定']
};
const controls='两至四人联机单局，空位由电脑补齐。选牌后再点一次或点「打出」。按提示选择动作，点「过」放弃。';
const standard='常规胡牌凑四组顺子、刻子或杠，加一对将。';
const guides={
  tianma:standard+'可碰杠，不吃，只能自摸。津门老桌翻牌及下一种为混，2 番起和，捉五加一条龙为 7 番。小和练习只翻一种，1 番起。刮大风和乘龙家桌均 2 番起，前者素胡四倍且不能单独混吊，后者捉五须实摸五万，捉五龙 12 番。三家各付番分，杠另计。',
  beima:standard+'可吃上家，碰杠不限上家。素牌推倒胡不翻混，点炮者付双份，另两家各付一份。混儿桌和捉五魁用翻牌的下一张作百搭，不能打混或用混吃碰杠。混儿桌点炮包三家。捉五魁单听实五万可加倍，开门或持三混只能自摸。自摸均翻倍。',
  nanjing:standard+'可七对，可碰杠，不吃，一炮可多响。中发白和四季花草均为硬花。开门小胡至少 4 朵硬花，门清或大胡免限。软硬花每朵 2 分。跑二十底 20 分，城北跑十底 10 分，进园子底 10 分、每家起始 300 分，按余额支付。',
  shangma:standard+'只吃上家，可碰杠。上海敲麻须先敲听，锁手后能胡必胡，每份最多 128 分。清混碰主做清一色、混一色、碰碰胡，同两家间一方吃碰杠对方三次即互包。百搭自摸桌按指示牌定百搭，只收自摸，四百搭直接胡。每番翻倍。',
  hangma:standard+'门内七对也可胡。财可代牌，不能吃碰杠。留一财配新摸牌成将为爆头，翻倍。白板自摸、翻财放冲两桌有财须爆头，放冲仅限后者庄三起、庄闲之间且胡家无财。笃三老庄白板为财，庄闲八倍。萧山翻财摸到底，单家封顶 128 分。',
  wuhan:standard+'至少吃、碰或明杠一次才算开口。小胡须二五八将，手里最多一赖。固定牌须杠掉，赖子可替牌或单张杠。三家都达门槛才可胡，开口番、红中发财杠各需 16 分，七皮四赖需 32 分，口口番需 64 分。口口番每口翻倍，其余只计第一口。',
  changma:standard+'小胡须二五八将。碰碰胡、七巧对等大胡不限将，可一炮多响。补牌可换手牌，开杠须仍听牌并锁手。长沙双鸟补墙尾、杠开两张，单鸟补墙头、杠开一张。小胡 1 分，每项大胡 6 分，每只鸟中收分或付分者，该笔翻倍。',
  twmah:'十六张凑五组顺子、刻子或杠，加一对将。只吃上家，能碰杠。无台也能胡，放铳一家付，自摸三家各付底 3 加台数，涉及庄家另加。南部桌天胡 24 台，北部两桌 16 台。南部、北部严平胡无花无字，北部宽平桌可带花和字眼，正花不计台。',
  hkmah:standard+'只吃上家，能碰杠。三番起胡，混一色、对对胡各三番。旧章计花不计门前清，十番封顶。清净桌无花，计门前清，八番封顶。点胡由出牌者付两倍底分，自摸三家各付一份，包牌时由责任家代付。',
  guangma:standard+'另可胡十三幺。广州鸡平胡零番起、普通三番封顶，五番爆胡一番起、普通五番封顶，两桌可吃上家，每份按 2 的番数次方计。广州推倒胡不吃，只能自摸或抢补杠，普通每家 2 分，大胡 4 分。四马抓马不吃，鸡胡、平胡不能接炮，翻四马按命中数加算胡分。',
  mcr:standard+'七对、十三幺、组合龙等也能和。只能吃上家，可碰杠。八番起和，花不凑起和。明杠、暗杠各一组在赛事补充桌合计 5 番，81 番种桌分算 3 番，无花自定桌去花、合计 5 番。三家各付 8 分，自摸各另付总番，点和只由点出者另付总番。',
  guangxi:standard+'门内七对也能胡。南宁不吃，接炮须满 9 分，普通自摸每家 3 分，胡后最多翻两张马。柳州、桂林可吃，可胡七星烂。柳州平胡接炮底 5 分，另算庄闲差。桂林首巡追牌庄家各付 1 分，同一家供三副后两家间点炮翻倍，自摸包付。',
  hefei:standard+'各桌都不吃。合肥只用二至八，仅可暗杠，一门至少八张，七对也须够八支。底 15 分，必缺一门桌还须缺门。蚌埠推倒胡带字，可碰杠，无八支限制。芜湖风牌可互配，八支只数万筒条，只听一张且嵌中为压档，加分。',
  northwest:standard+'门前七对也能胡。兰州两报禁吃，三报可吃，两桌要报章（报听）后才可胡，悄悄胡可吃碰、免报章。银川划水不吃，接炮 3 分，流局保留杠分。西宁可吃，圈风刻杠翻倍。乌鲁木齐两桌不吃，杠后花须报听自摸或开杠取明牌胡，自定血战须缺门，胡家离场，三家胡或牌尽结束。',
  ximah:standard+'除西安推倒胡外，开局先选 0 至 4 炮，双方炮子相加计分。关中炮子无字禁吃，长安带字可吃上家，这两桌庄分翻倍。西安推倒胡可七对、一炮多响。五墩留底留十张，只有胡家计杠分。',
  yunma:standard+'可以一炮多响。曲靖飞小鸡用一条百搭、不吃，飞白板用白板百搭、可吃。杠后选明牌补摸，零番只能自摸，零至三番分别计 1、2、4、8 分。昆明春城可吃，平胡也可接炮，只取最高番。昆明飞小鸡另用一条百搭，杠后也可选明牌。',
  guima:standard+'也可胡七对。不吃，杠叫开豆。贵阳通常未开豆且牌型不足 5 分只能自摸，报听、抢杠等可免。遵义须缺一门，含碰杠至多两门。自摸三家各付牌型分加 1。胡后翻牌的下一张为翻鸡，通常仅胡牌或听牌者收鸡、豆。',
  ganma:standard+'另可七对、十三烂等。上精中正精和副精胡牌时可替牌，吃碰杠按原牌。南昌用精平胡能接炮，开局算下翻。赣州用精替牌的平胡只能自摸或抢杠，终局再算下、左、右三翻。每翻正精 2 分、副精 1 分，满 5 分冲关，逐家结差。',
  fuma:'泉州刺桐十三张凑四组一对，其余十六张桌凑五组一对。金牌和牌时百搭，不参与吃碰杠，三金可直接和。福州两桌不能打金，双金作将为金雀，老桌花较少。厦门、泉州可游金，厦门持金不接炮，泉州刺桐不抢金、三游即和，海丝可抢金。三家各付底、花、金、刻杠之和乘和法倍数。',
  dongma:standard+'须有幺九或字牌，至少一刻或一杠，中发白作将也算刻。哈尔滨须有两门以上、有顺子、开门报听，单宝明出三张换宝，四宝每多一家听多亮一宝。长春、沈阳须三门齐。长春可闭门立胡，报听正等宝牌可对宝。沈阳须开门，边夹单加番，碰开门桌先碰或明杠才能吃，只胡夹张桌须胡顺子中张。每份底分 1，每番翻倍，最多 8 番。',
  hebei:standard+'也可胡七对。石家庄至少缺一门，可吃碰杠，点炮一家付两倍。唐山翻牌的下一张为混，门清可代牌，开口后只作本牌，点炮包三家。保定须一门够八张，字牌合算一门，可碰杠、不吃。自摸和杠上开花各翻倍。',
  qilu:standard+'七对、十三幺不限将。只能吃上家，不报听也能胡。济南普通胡须二五八将，明楼亮手、自摸翻倍。青岛首打可扣听，手中有混只许自摸。烟台暗楼可接炮，明楼限自摸、得失翻倍。普通点炮在济南、青岛、烟台分别付三份、一份、两份。',
  jinma:standard+'可碰杠，不吃。山西推倒胡无须报听，可一炮多响，平胡接炮每家 1 分、自摸 2 分。太原立四先留首抓的四张立牌，须扣一张立牌报听，青龙加 20 分。晋中榆次须缺一门再扣牌报听，未听点炮包三家，可抢补杠。',
  zhongyuan:standard+'可碰杠，不吃、不抢杠。郑州开局自动定跑，1 号位固定 0 跑，其余各席随机 0～3 跑。翻牌下一张为混，只许自摸。每笔胡分和杠分以 1 加双方跑数为底，七对、四混或杠上花的胡分翻倍，重合只翻一次。洛阳不接炮，次牌不能代牌，暗手集齐三张次牌可胡皮次。信阳按门清、断门等加分，杠不计分。开封接炮收 5 分，自摸每家 10 分。',
  hainan:standard+'成牌可自摸，另可胡七对、十三幺。接炮通常至少一番，如门清、二五八眼或座花，抢补杠不限番。海口座花有番不加分。文昌任何杠都有番，赢家每朵花加一台。胡牌只取最高台数再加花台，每台 1 分。',
};
const open={
  qilu:(e,x)=>e.game(x,1,seed()),zhongyuan:(e,x)=>e.start({city:x}),
  hainan:(e,x)=>e.create(x),yunma:(e,x)=>e.fresh(x),guima:(e,x)=>e.start(e.rules(x==='zy')),
  ganma:(e,x)=>e.deal(seed(),x),dongma:(e,x)=>e.deal(x),nanjing:(e,x)=>e.newGame(x,1,seed()),
  shangma:(e,x)=>e.create(x),hangma:(e,x)=>e.deal(x),hkmah:(e,x)=>e.deal({rule:x}),
  mcr:(e,x)=>e.start(1,x)
};
const verbs={
  d:'打出',out:'打出',drop:'打出',打:'打出',pass:'过',x:'过','-':'过',skip:'过',draw:'摸牌',
  w:'胡牌',h:'胡牌',win:'胡牌',hu:'胡牌',peng:'碰',pong:'碰',p:'碰',c:'吃',chi:'吃',eat:'吃',
  a:'暗杠',an:'暗杠',hidden:'暗杠',closed:'暗杠',dark:'暗杠',g:'杠',gang:'明杠',kong:'明杠',k:'明杠',open:'明杠',
  direct:'明杠',jia:'加杠',u:'补杠',b:'补杠',add:'补杠',take:'摸海底',supply:'补张',ready:'报听',
  knock:'敲听',sea:'海底过',pick:'补摸',wind:'旋风杠',joy:'喜杠',ones:'幺蛋',nines:'九蛋'
};
function parse(id,m,face,s){
  const match=typeof m==='string'?m.match(/^([^:\d]+):?(\d+)?/):null;
  const k=match?match[1]:m.type||m.kind||m.k;
  const t=match?Number(match[2]):m.t??m.tile;
  if(id==='ximah'&&k==='p')return {name:'下炮',label:`下 ${t} 炮`};
  let name=id==='beima'&&k==='k'?'暗杠':verbs[k]||k;
  if(id==='zhongyuan'&&k==='g')name=s.players[s.turn].melds.some(x=>x.type==='碰'&&x.t===t)?'补杠':'暗杠';
  if(id==='changma'&&['supply','kong'].includes(k))name=({open:'明',add:'加',dark:'暗'})[m.kind]+(k==='supply'?'补':'杠');
  if(id==='guima')name=({dark:'闷豆',kong:'点豆',add:'转弯豆'})[k]||name;
  let tag=Number.isInteger(t)&&t>=0?face(t):'';
  if(name==='吃'){
    const list=m.pair||m.take||m.need||m.tiles;
    const start=m.start>=0?m.start:t;
    tag=id==='ganma'?m.slice(1).split(',').map(x=>face(+x)).join(' '):
      Array.isArray(list)&&list.length?list.map(face).join(' '):
      Number.isInteger(start)?[start,start+1,start+2].map(face).join(' '):'';
  }
  const publicLabel=name+(tag&&name!=='过'?' '+tag:'');
  const note=id==='yunma'&&m.j?' ＋'+m.j+'飞':
    id==='jinma'&&s.mode==='four'&&m.n!=null?' · 用立牌 '+m.n+' 张':'';
  return {name,t,publicLabel,label:publicLabel+note};
}
const {players}=regional;
function tileName(e,id,mode){
  if(id==='hefei')return t=>e.label(mode,t);
  if(['ganma','nanjing','hkmah'].includes(id))return t=>e.names[t];
  if(id==='shangma')return t=>e.tiles[t];
  return e.label||e.tile||e.name||e.face;
}
function publicSets(p,face,own){
  const groups=p.melds||p.sets||p.ms||p.meld||p.m||[];
  return groups.concat(p.bonus||[]).map(m=>{
    const k=m.type||m.k||m.kind;
    const tag=verbs[k]||k||'副露';
    if(!own&&regional.dark(m))return '暗杠';
    const list=m.tiles||m.a,t=m.t??m.tile;
    if(Array.isArray(list)&&list.length)return tag+' '+list.map(face).join('');
    return tag+(Number.isInteger(t)?' '+face(t):'');
  });
}
// This is a read-only projection of the finished deal. The engines use
// different ledgers, some with private replay data on the same object.
// Copy only the scoring fields that the corresponding local result shows.
function settlement(id,s,e,face,r,ids,scores){
  const lines=[],rows=[],won=ids.length>0;
  const add=(...parts)=>{const line=parts.filter(Boolean).join(' · ');if(line)lines.push(line)};
  const sum=(items,op='+')=>(items||[]).map(([k,n])=>k+' '+op+n).join('　');
  const row=(label,values)=>{if(values?.length===4)rows.push({label,values:values.slice()})};
  const pay=(from,to,amount,why)=>{
    const payers=[].concat(from).filter(i=>seats.includes(i));
    if(!payers.length||!seats.includes(to))return;
    add(why,payers.map(seat).join('、')+' → '+seat(to),(payers.length>1?'各 ':'')+amount+' 分');
  };
  // A few older ledgers store prose with the local game's fixed nicknames.
  const prose=list=>{
    for(const item of list||[])add(e.names?.length===4?e.names.reduce((t,n,i)=>t.replaceAll(n,seat(i)),item):item);
  };
  const t=r.tile??r.t??r.detail?.t??r.w?.t;
  const source=r.from??r.source??r.w?.from;
  if(won)add(Number.isInteger(t)&&t>=0?'和张 '+face(t):'',seats.includes(source)&&!ids.includes(source)?seat(source)+' 供牌':'');
  let summary='';
  switch(id){
    case 'hebei':
      summary=sum(r.bonus,'×');
      prose(r.lines);
      break;
    case 'qilu':
      if(!won)break;
      summary=sum(r.items);
      add(sum(r.times,'×'),'每份 '+r.unit+' 分');
      prose(r.reason);
      break;
    case 'jinma':
      for(const w of r.hands)add(seat(w.i),w.kind,face(w.t));
      prose(r.lines);
      break;
    case 'zhongyuan':
      summary=r.kind;
      for(const text of r.detail)add(text);
      for(const x of r.lines)pay(x.a,x.b,x.n,x.why);
      break;
    case 'hainan':
      if(r.info){
        summary=r.info.fan.join(' · ')||'无番';
        add('牌型 '+r.info.base+' 台','花 '+r.info.flower+' 台','每份 '+r.info.unit+' 分');
      }
      for(const x of r.ledger)row(x.reason,x.row);
      break;
    case 'guangxi':
      if(won){
        summary=r.labels.join(' · ');
        add('每份 '+r.unit+' 分',r.extra?'庄家另加 '+r.extra+' 分':'');
        if(s.horses)add('翻马',r.horses.map(t=>face(t)+' → '+seat(e.horseSeat(t,s.dealer))).join('　'),'中 '+r.hits+' 张');
      }
      break;
    case 'hefei':
      if(r.bill){
        summary=sum(r.bill.lines);
        add('每份 '+r.bill.sum+' 分',r.bill.dealer?'与庄家结算另加 '+r.bill.dealer+' 分':'');
      }
      if(s.raised)add('抬庄另计，庄家给其余三家各 1 分');
      break;
    case 'northwest':
      for(const w of s.wins)add(seat(w.i),w.how,face(w.t));
      for(const x of s.ledger)pay(x.payers,x.i,x.n,x.reason);
      break;
    case 'ximah':
      summary=r.details.map(w=>w.type+' '+w.base+' 底分').join(' · ');
      for(const x of s.ledger)pay(x.from,x.to,x.value,x.why);
      break;
    case 'yunma':
      for(const x of r.wins)add(seat(x.p),x.win.parts.join('　'),x.win.fan+' 番');
      prose(r.lines);
      break;
    case 'guima':
      summary=r.w?.name;
      if(r.flip!=null)add('翻牌 '+face(r.flip),'翻鸡 '+face(r.bird));
      if(r.w?.burn)add('杠后炮或抢杠，全桌鸡豆不计');
      for(const x of r.rows)pay(x.from,x.to,x.n,x.label);
      break;
    case 'ganma':
      summary=r.tags[0];
      add(...r.tags.slice(1));
      for(const x of r.rows){
        const label=x.name+(x.t!=null?' · '+face(x.t)+' / '+face(e.next(x.t)):'');
        if(x.points){
          const points=x.points.map((n,i)=>x.raw?x.raw[i]+'→'+n:String(n));
          row(label+(x.raw?' 原分→加成':' 原分'),points);
          x.raw?.forEach((raw,i)=>{
            if(raw>=5||x.solo&&raw)add(seat(i),x.name,raw>=5?'冲关':'',x.solo?'霸王':'');
          });
        }
        row(label+' 净分',x.delta);
      }
      break;
    case 'fuma':
      prose(r.lines);
      break;
    case 'dongma':
      if(won){
        summary=sum(r.fan)||'平胡';
        if(r.detail.t!==r.detail.as)add(face(r.detail.t)+' 当 '+face(r.detail.as));
      }
      for(const x of r.bills)pay(x.i,x.j,x.n,x.why);
      break;
    case 'tianma':
      if(r.handScore){
        summary=r.handScore.factors.join(' · ');
        add(r.handScore.points+' 番','每家 '+r.points+' 分','混儿 '+s.wild.map(face).join('、'));
      }
      if(r.cancel)add('黄庄黄杠，本盘杠分取消');
      row('和分',r.main);row('杠净分',r.side);
      break;
    case 'beima':
      if(won){
        summary=sum(r.bonus,'×')||'平胡';
        add('底 '+r.base,'杠分 +'+r.extra,r.pack?'点炮者包三家':'');
        row('庄家份翻倍后',r.parts);
      }
      break;
    case 'nanjing':
      for(const w of r.wins){
        add(seat(w.seat),face(w.t),sum(w.rows),w.factor>1?'杠开 ×'+w.factor:'');
        add(w.soft.length?'软花 '+w.soft.join('、'):'',w.unit?'每份 '+w.unit+' 分':'',w.owner>=0?seat(w.owner)+' 包牌':'');
      }
      for(const x of s.ledger)pay(x.from,x.to,x.amount,x.why+(x.want>x.amount?'，应付 '+x.want:''));
      break;
    case 'shangma':
      if(r.sc){
        const a=r.sc;
        summary=[...a.special,sum(a.fan)].filter(Boolean).join(' · ');
        add('底 '+a.base+' 分','牌型花 '+a.hard,a.n+' 番','每份 '+a.pay+' 分',a.raw>a.pay?'封顶':'');
      }
      break;
    case 'hangma':
      if(r.hand)summary=r.hand.parts.join(' · ');
      add(r.detail,'庄闲 ×'+2**s.level);
      break;
    case 'wuhan':
      if(won){
        summary=(r.soft?'软胡':'硬胡')+' · '+(r.big.join(' · ')||'小胡');
        add('基础 '+r.base+' 分','胡家 ×'+2**r.common);
        for(const x of r.lines)add(seat(x.i),'口杠 ×'+2**x.other,x.dealer?'庄 ×2':'',
          x.extra!==1?'另乘 '+x.extra:'','应付 '+x.raw+' 分',x.raw!==x.paid?'封顶 '+x.paid+' 分':'');
      }
      break;
    case 'changma':
      for(const a of r.awards)add(seat(a.i),face(a.t),a.tags.join('、'));
      if(r.hits.length)add('扎鸟',r.hits.map((i,j)=>face(r.birds[j])+' → '+seat(i)).join('　'));
      for(const x of r.rows)pay(x.by,x.to,x.amount,x.label+'（'+x.base+' + '+x.bonus+'）×'+x.factor);
      break;
    case 'twmah':
      if(won){
        summary=r.tai+' 台';
        add(sum(r.lines)||'无台');
        for(const b of r.bills)pay(b.i,r.winner,b.total,'底 3 ＋ 台 '+r.tai+' ＋ 庄连 '+b.bonus);
      }
      break;
    case 'hkmah':
      if(r.value){
        const v=r.value;
        summary=v.fan+' 番 · 底分 '+v.base;
        add(sum(v.lines),v.raw>=s.rule.cap?'爆棚封顶':'');
        if(r.bao)add(r.bao.why,seat(r.bao.payer)+' 承担三份');
      }
      break;
    case 'guangma':
      for(const h of r.hands){
        add(seat(h.i),h.method,face(h.tile),h.score.detail,'每份 '+h.score.points+' 分');
        if(h.horses.length)add('翻马',h.horses.map((i,n)=>face(s.horses[n])+' → '+seat(i)).join('　'));
      }
      for(const x of r.entries)pay(x.payer,x.to,x.amount,x.label);
      break;
    case 'mcr':
      if(r.s){
        summary=r.s.total+' 番';
        const {price}=require('./public/mcr/score.js');
        for(const [name,n] of Object.entries(r.s.fan))add(name+(n>1?' ×'+n:''),price[name]*n+' 番');
      }
      break;
  }
  row('本局合计',scores);
  return {summary:summary||'',lines,rows};
}
function result(id,s,e,face){
  const r=s.result||s.end||{};
  const scores=id==='mcr'?s.players.map(p=>r.delta[p.id]):r.delta||r.diff||s.delta||s.scores||s.totals||s.points||s.score||s.total;
  const wins=r.wins||r.awards||s.wins||r.hands||r.details||[r.winner??r.win??r.id??r.i??r.w];
  const ids=Array.isArray(wins)?wins.map(w=>typeof w==='object'?w?.i??w?.p??w?.id??w?.seat:w).filter(i=>seats.includes(i)):[];
  const kind=r.via||r.how||r.special||r.kind||r.mode||r.w?.how||r.info?.way||
    r.hands?.[0]?.method||r.hands?.[0]?.kind||r.wins?.[0]?.event||s.wins?.[0]?.how||r.reason;
  const source=r.from??r.source;
  const self=r.self||id==='tianma'||ids.includes(source)||
    (['ganma','dongma','yunma','beima','hangma','changma'].includes(id)&&(source==null||source<0));
  const label=({self:'自摸',ron:'接炮',rob:'抢杠胡',tail:'补尾开花',hit:'接炮',flower:'补花自摸',
    kong:'杠上开花',bloom:'花杠开',snap:'快照',sweep:'十四花整铲'})[kind]||
    (typeof kind==='string'?kind:r.rob?'抢杠胡':r.detail?.hit?'对宝':self?'自摸':seats.includes(source)?'接炮':'胡牌');
  const finish=ids.length?ids.map(seat).join('、')+' '+label:r.how||'流局';
  const delta=Array.isArray(scores)?scores:[0,0,0,0];
  return {finish,winner:ids.length===1?ids[0]:-1,scores:delta,settlement:settlement(id,s,e,face,r,ids,delta)};
}
// Five tables collect a whole batch of responses. Resolve once, in engine
// priority order. A seat which can only pass is filled in without a round trip.
function batch(id,e,s){
  const lists=seats.map(i=>id==='beima'?e.options(e.view(s,i)):id==='hangma'?e.moves(s,i):e.legal(s,i));
  const replies=seats.map(()=>null);
  const put=(i,k)=>{replies[i]=id==='hangma'?k:lists[i][k]??(id==='beima'?'-':null)};
  const waiting=seats.filter(i=>{
    const a=lists[i];
    if(a.length===0||a.length===1&&['-','过','skip','pass'].includes(a[0]?.kind||a[0])){
      put(i,a.length-1);return false;
    }
    return true;
  });
  return {waiting,lists,put,resolve(){
    if(id==='ximah')e.tableStep(s,replies);
    else if((id==='beima'||id==='dongma')&&s.phase==='play')e.step(s,replies[s.turn]);
    else e.step(s,replies);
  }};
}
// Keep a fresh draw separate without reordering the engine's own hand. A
// player's locked tiles remain a distinct, non-interchangeable region.
function rack(id,s,p,active){
  const source=p.hand||p.h,hand=source.slice().sort((a,b)=>a-b);
  let drawn;
  if(active&&!s.pending&&!s.offer&&(!s.phase||['play','turn'].includes(s.phase))){
    let t=s.drawn??s.draw;
    if(id==='mcr'||id==='hkmah')t=s.tile;
    if(id==='changma')t=s.draw==='claim'?null:s.last;
    if(id==='ximah')t=s.drawn?source.at(-1):null;
    if(id==='tianma')t=s.from==='draw'||s.from==='kong'?source.at(-1):null;
    if(id==='nanjing')t=s.draw?.t;
    const index=Number.isInteger(t)&&t>=0?hand.lastIndexOf(t):-1;
    if(index>=0){hand.push(...hand.splice(index,1));drawn=hand.length-1}
  }
  let lockStart;
  if(id==='jinma'&&p.lock.length){lockStart=hand.length;hand.push(...p.lock)}
  return {hand,drawn,lockStart};
}
function legal(id,e,s,i){
  if(id==='hainan')return e.choices(s);
  return (e.legal||e.actions||e.options||e.choices)(s,i);
}
function recommend(id,e,s,i,moves){
  if(moves.length===1)return 0;
  const v=e.view(s,i);
  const fn=id==='mcr'?e.policy:e.recommend||e.advice||e.choose||e.advise||e.suggest;
  const a=fn(v,moves);
  if(Number.isInteger(a))return a;
  if(Number.isInteger(a?.index))return a.index;
  const m=a?.action??a?.a??a;
  // MCR's suggested discard also has distance, waits and a heuristic value.
  // Match the command exactly as the engine's play() does.
  if(id==='mcr')return moves.findIndex(b=>b.k===m.k&&b.t===m.t);
  const j=moves.findIndex(b=>b===m||typeof b==='object'&&
    (b.key&&b.key===m.key||b.id&&b.id===m.id||JSON.stringify(b)===JSON.stringify(m)));
  return j<0?0:j;
}
function play(id,e,game,m,k){
  if(id==='hebei')return e.move(game,m.key);
  if(id==='guangxi')return e.step(game,m.id);
  const indexed=['qilu','jinma','yunma','fuma','wuhan','changma'].includes(id);
  (e.act||e.step||e.play)(game,indexed?k:m);
}
function create(id,{mode}){
  const file=['jinma','dongma','wuhan','changma'].includes(id)?'rules':'engine';
  const e=require(`./public/${id}/${file}.js`);
  const game=open[id]?open[id](e,mode):e.start(mode);
  const s=id==='hebei'?game.round:game;
  const face=tileName(e,id,mode);
  const grouped=['ximah','beima','dongma','hangma','hkmah'].includes(id);
  // Some engines take a batch, others poll seats and adjudicate after the
  // final reply. Neither a submitted bid nor a pass tells us who won it.
  const concurrent=grouped||['hainan','guangxi','yunma','changma','guangma','mcr'].includes(id);
  const bids=[];
  let answers,last='';
  const done=()=>s.result||s.end||s.phase==='end'||s.phase==='done';
  function frame(){
    // Some engines explicitly step through every discard reaction, including
    // seats that have no claim. Do not expose that queue or any pending replies.
    let turn,list;
    for(let n=0;n<32&&!done();n++){
      if(grouped){
        answers??=batch(id,e,s);
        if(!answers.waiting.length){answers.resolve();answers=null;continue}
        turn=answers.waiting[0];list=answers.lists[turn];
      }else{
        turn=regional.actor(id,s,e);list=legal(id,e,s,turn);
        if(list.length===1&&['过','摸牌'].includes(parse(id,list[0],face,s).name)){
          play(id,e,game,list[0],0);continue;
        }
      }
      break;
    }
    const ps=players(s),ended=!!done();
    const racks=ps.map((p,i)=>rack(id,s,p,!ended&&i===turn)),hands=racks.map(r=>r.hand);
    const common=regional.project(id,s,e,face,-1);
    const end=ended?result(id,s,e,face):null;
    const responding=concurrent&&['claim','reply','react','rob'].includes(s.phase);
    if(bids.length){
      // Read the engine's decision after automatic passes as well. A kong
      // can start another response window before the next turn is shown.
      const accepted=bids.find(b=>common.rows[b.i].sets.length>b.count)||bids.find(b=>b.i===end?.winner);
      if(accepted)last=accepted.text;
      if(accepted||ended||!responding)bids.length=0;
    }
    const f={turn:ended?0:turn,delay:620,
      status:['余 '+common.left+' 张',common.specialText,s.phase==='pao'?'选择炮数':''].filter(Boolean).join(' · '),
      scores:common.rows.map(row=>row.score),
      details:common.rows.map((p,i)=>[i===common.dealer?'庄家':'',p.count+' 张',p.ready?'听牌':'',
        p.flowers.length?'花 '+p.flowers.length:'',p.info].filter(Boolean).join(' · ')),
      view(me){
        const {rows,dealer,left,wilds,specials,specialText}=regional.project(id,s,e,face,me);
        const {drawn,lockStart}=racks[me];
        const caption=id==='dongma'&&wilds.length?'宝牌 '+wilds.join('、'):
          lockStart!=null?'末尾 '+ps[me].lock.length+' 张为立牌':'';
        return {hand:hands[me].map(face),drawn,lockStart,wilds,specials,specialText,caption,settlement:end?.settlement,
          compass:{dealer,left},benches:rows.map(({river,last,...visible})=>visible),
          discards:rows.map(row=>row.last),rivers:rows.map(row=>row.river),
          openMelds:ended?ps.map(p=>meldFaces(p.melds||p.sets||p.ms||p.meld||p.m||[],face)
            .concat((p.bonus||[]).map(m=>face(m.t)))):undefined,
          sets:ps.map((p,i)=>publicSets(p,face,ended||i===me))};
      },table:last};
    if(ended)return {...f,...end,keepSeatNames:true,reveal:()=>hands.map(hand=>hand.map(face))};
    if(!list?.length||!seats.includes(turn))throw Error('当前牌桌无可用操作');
    f.actions=list.map((m,k)=>{
      const {name,t,label,publicLabel}=parse(id,m,face,s);
      const discard=['打出','飘','报听','敲听','明楼','扣听'].includes(name);
      const start=id==='jinma'&&name==='报听'?racks[turn].lockStart??0:0;
      const index=discard?hands[turn].indexOf(t,start):-1;
      if(discard&&index<0)throw Error('手牌操作与牌面不匹配');
      return button(label,()=>{
        const pending=s.pending;
        const hidden=/暗|闷|扣听/.test(name)||id==='jinma'&&name==='报听';
        const text=seat(turn)+' · '+(hidden?name:publicLabel);
        if(responding&&name!=='过')bids.push({i:turn,count:common.rows[turn].sets.length,text});
        if(answers){
          answers.put(turn,k);answers.waiting.shift();
          if(answers.waiting.length)return;
          answers.resolve();answers=null;
        }else play(id,e,game,m,k);
        // A bid is not yet a public claim while the same response window is open.
        if(responding||pending&&s.pending===pending)return;
        if(name!=='过'&&name!=='下炮')last=text;
      },{kind:discard?'discard':/胡|和|自摸|接炮/.test(name)?'primary':'',cards:discard?[index]:undefined});
    });
    f.hint=recommend(id,e,s,turn,list);
    return f;
  }
  return {frame};
}
const games={};
for(const [id,variants] of Object.entries(tables)){
  const modes=variants.map(s=>{const [key,name]=s.split(' ');return [/^\d+$/.test(key)?+key:key,name]});
  games[id]={kind:'tiles',max:4,options:{mode:choice('地方桌规',...modes)},
    help:controls+guides[id],
    create:opts=>create(id,opts)};
}
module.exports=games;
