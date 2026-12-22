'use strict';
const meldFaces=require('./public/meld-faces.js');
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
function parse(id,m,face){
  const match=typeof m==='string'?m.match(/^([^:\d]+):?(\d+)?/):null;
  const k=match?match[1]:m.type||m.kind||m.k;
  const t=match?Number(match[2]):m.t??m.tile;
  if(id==='ximah'&&k==='p')return {name:'下炮',label:`下 ${t} 炮`};
  const name=id==='beima'&&k==='k'?'暗杠':verbs[k]||k;
  let tag=Number.isInteger(t)&&t>=0?face(t):'';
  if(name==='吃'){
    const list=m.pair||m.take||m.need||m.tiles;
    const start=m.start>=0?m.start:t;
    tag=id==='ganma'?m.slice(1).split(',').map(x=>face(+x)).join(' '):
      Array.isArray(list)&&list.length?list.map(face).join(' '):
      Number.isInteger(start)?[start,start+1,start+2].map(face).join(' '):'';
  }
  return {name,t,label:name+(tag&&name!=='过'?' '+tag:'')};
}
function players(s){
  if(s.hands)return s.hands.map((hand,i)=>({hand,river:(s.rivers||s.pond)[i],melds:s.melds[i]}));
  return s.players||s.ps||s.p||s.seats;
}
function tileName(e,id,mode){
  if(id==='hefei')return t=>e.label(mode,t);
  if(['ganma','nanjing','hkmah'].includes(id))return t=>e.names[t];
  if(id==='shangma')return t=>e.tiles[t];
  return e.label||e.tile||e.name||e.face;
}
function publicSets(p,face,own){
  return (p.melds||p.sets||p.ms||p.meld||p.m||[]).map(m=>{
    const k=m.type||m.k||m.kind;
    const tag=verbs[k]||k||'副露';
    if(!own&&(/暗|闷/.test(tag)||m.hidden||m.concealed))return '暗杠';
    const list=m.tiles||m.a,t=m.t??m.tile;
    if(Array.isArray(list)&&list.length)return tag+' '+list.map(face).join('');
    return tag+(Number.isInteger(t)?' '+face(t):'');
  });
}
function result(s){
  const r=s.result||s.end||{};
  const scores=r.delta||r.diff||s.delta||s.scores||s.totals||s.points||s.score||s.total;
  const wins=r.wins||r.awards||s.wins||r.hands||r.details||[r.winner??r.win??r.id??r.i??r.w];
  const ids=Array.isArray(wins)?wins.map(w=>typeof w==='object'?w?.i??w?.p??w?.id??w?.seat:w).filter(i=>seats.includes(i)):[];
  const label=({self:'自摸',ron:'接炮',rob:'抢杠胡'})[r.kind]||r.how||r.special||r.kind||r.mode||'胡牌';
  const text=ids.length?ids.map(seat).join('、')+' '+label:
    scores?.some?.(x=>x)?'本局结算':'流局';
  return {finish:text,winner:ids.length===1?ids[0]:-1,scores:Array.isArray(scores)?scores:[0,0,0,0]};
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
function engineTurn(id,e,s){
  if(id==='hainan'||id==='shangma')return e.actor(s);
  if(id==='guima')return e.turn(s);
  return s.actor??s.turn;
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
        turn=engineTurn(id,e,s);list=legal(id,e,s,turn);
        if(list.length===1&&['过','摸牌'].includes(parse(id,list[0],face).name)){
          play(id,e,game,list[0],0);continue;
        }
      }
      break;
    }
    const ps=players(s),ended=!!done();
    const hands=ps.map(p=>[...(p.hand||p.h)].sort((a,b)=>a-b).concat(id==='jinma'?p.lock:[]));
    const special=s.wild??s.gold??s.j??s.w??s.face;
    const wilds=[].concat(special).filter(t=>Number.isInteger(t)&&t>=0&&t<34).map(face);
    const f={turn:ended?0:turn,delay:620,
      status:'余 '+(s.wall||s.deck).length+' 张'+(wilds.length?' · 特殊牌 '+wilds.join('、'):'')+(s.phase==='pao'?' · 选择炮数':''),
      details:ps.map((p,i)=>[i===s.dealer?'庄家':'',hands[i].length+' 张',p.ready||p.locked?'听牌':'',
        p.flowers?.length?'花 '+p.flowers.length:'',id==='ximah'&&s.phase!=='pao'?p.pao+' 炮':''].filter(Boolean).join(' · ')),
      view(me){
        const shown=id==='dongma'?e.shown(s,me).map(face):[];
        const caption=shown.length?'宝牌 '+shown.join('、'):id==='jinma'&&ps[me].lock.length?'末尾 '+ps[me].lock.length+' 张为立牌':'';
        return {hand:hands[me].map(face),wilds:wilds.concat(shown),caption,
          discards:ps.map((p,i)=>(s.lastOut?.[i]||p.lastOut||[]).map(t=>t===-1?'背':face(t))),
          rivers:ps.map((p,i)=>(p.river||p.d||[]).map((t,k)=>i!==me&&k===p.cover?'背':face(t))),
          openMelds:ended?ps.map(p=>meldFaces(p.melds||p.sets||p.ms||p.meld||p.m||[],face)):undefined,
          sets:ps.map((p,i)=>publicSets(p,face,ended||i===me))};
      },table:last};
    if(ended)return {...f,...result(s),reveal:()=>hands.map(hand=>hand.map(face))};
    if(!list?.length||!seats.includes(turn))throw Error('当前牌桌无可用操作');
    f.actions=list.map((m,k)=>{
      const {name,t,label}=parse(id,m,face);
      const discard=['打出','飘','报听','敲听','明楼','扣听'].includes(name);
      return button(label,()=>{
        if(answers){
          answers.put(turn,k);answers.waiting.shift();
          if(answers.waiting.length)return;
          answers.resolve();answers=null;
        }else play(id,e,game,m,k);
        if(name!=='过'&&name!=='下炮'){
          const hidden=/暗|闷|扣听/.test(name)||id==='jinma'&&name==='报听'||m.kind==='dark'||id==='zhongyuan'&&name==='杠';
          last=seat(turn)+' · '+(hidden?name:label);
        }
      },{kind:discard?'discard':/胡|和/.test(name)?'primary':'',cards:discard?[hands[turn].indexOf(t)]:undefined});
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
    help:'两至四人联机，空位由电脑补齐。选中手牌后再点一次或点「打出」。能吃、碰、杠、胡时会出现对应按钮，点「过」放弃。按所选地方桌规结算单局积分。',
    create:opts=>create(id,opts)};
}
module.exports=games;
