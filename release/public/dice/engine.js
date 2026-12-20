'use strict';
const DiceTower = (() => {
 const classes = [
  ['誓卫','架盾时反击 2 点','朱砂堡的守门人，擅长正面迎战。'],
  ['夜猎','施毒时额外加 1 层','以小点连击，毒素可以穿透护甲。'],
  ['星术师','每回合首个奇数回 1 能','让奇偶交替，连续发动高耗能法术。']
 ];
 const gear = [
  ['焰锋','任意',0,v=>({hit:2*v+2}),'攻击 ×2 + 2'],
  ['城垣','偶数',0,v=>({guard:2*v+1}),'格挡 ×2 + 1'],
  ['焚星','奇数',2,v=>({hit:v*3,guard:4}),'攻击 ×3 · 挡 4'],
  ['蛇吻','≤4',0,v=>({hit:v+4,venom:3}),'攻击 +4 · 毒 3'],
  ['影步','任意',0,v=>({guard:v+5,hit:2}),'格挡 +5 · 攻 2'],
  ['追魂','≥4',2,v=>({hit:v*2,venom:4}),'攻击 ×2 · 毒 4'],
  ['星杖','奇数',0,v=>({hit:v*2+4}),'攻击 ×2 + 4'],
  ['星环','≤4',0,v=>({guard:3*v+2}),'格挡 ×3 + 2'],
  ['落雷','偶数',2,v=>({hit:v*3+3}),'攻击 ×3 + 3'],
  ['破城锤','≥4',0,v=>({hit:v*3+1}),'攻击 ×3 + 1'],
  ['刺甲','奇数',0,v=>({guard:2*v+3,venom:2}),'格挡 ×2 + 3 · 毒 2'],
  ['冰川','≤4',1,v=>({hit:v*2+2,guard:7}),'攻击 ×2 + 2 · 挡 7'],
  ['双月','偶数',0,v=>({hit:v*2+6}),'攻击 ×2 + 6'],
  ['圣杯','≤3',0,v=>({guard:2*v+6,energy:1}),'格挡 ×2 + 6 · 回 1 能'],
  ['日蚀','≥5',3,v=>({hit:4*v+4}),'攻击 ×4 + 4'],
  ['蓄力','任意',0,v=>({energy:v>=4?2:1,power:v,guard:2}),'下轮加攻 · 挡 2 · 回 1~2 能'],
  ['血甲','≤3',0,v=>({guard:11-v}),'格挡 11 − 点数'],
  ['流火','奇数',1,v=>({hit:v*2+3,guard:3}),'攻击 ×2 + 3 · 挡 3'],
  ['锻锤','任意',0,v=>({hit:v+7}),'攻击 +7'],
  ['风衣','任意',0,v=>({guard:v+6}),'格挡 +6'],
  ['掠影','≥3',2,v=>({hit:v*2+3,power:3}),'攻击 ×2 + 3 · 蓄 3'],
  ['袖刃','≤3',0,v=>({hit:v+7}),'攻击 +7'],
  ['沙幕','奇数',0,v=>({guard:v+6}),'格挡 +6'],
  ['棱光','≤4',2,v=>({hit:8+v*2}),'攻击 ×2 + 8'],
  ['长弓','≤4',0,v=>({hit:2*v+5}),'攻击 ×2 + 5'],
  ['光盾','偶数',0,v=>({guard:v+7,energy:1}),'格挡 +7 · 回 1 能'],
  ['彗雨','≥4',2,v=>({hit:v*3+1}),'攻击 ×3 + 1'],
  ['水镜','任意',0,v=>({hit:v*2+1}),'攻击 ×2 + 1'],
  ['星纱','≤4',0,v=>({guard:v*2+3}),'格挡 ×2 + 3']
 ];
 const runes = [
  ['素骨','普通六面骰',[1,2,3,4,5,6]],
  ['炎印','点数 ≥5 时追加 4 攻',[2,3,4,5,5,6]],
  ['潮印','点数 ≤3 时追加 5 挡',[1,2,2,3,4,6]],
  ['星印','奇数回 1 能并追加 2 攻',[1,3,3,4,5,5]],
  ['玉印','偶数追加 2 攻和 2 挡',[2,2,4,4,6,6]],
  ['蛇印','点数 ≤4 时施毒 2',[1,2,3,4,4,5]]
 ];
 const relics = [
  ['铸星钳','每轮可拆合两次'],
  ['赤金冠','每次使用 6 点追加 4 攻'],
  ['荆棘环','每次获得格挡时追加 2 攻'],
  ['沙漏','每轮重掷次数 +1'],
  ['月泉','进入战斗时恢复 6 生命'],
  ['蜂针','每次施毒额外加 2 层'],
  ['琥珀心','蓄力额外回 1 能，下轮多加 5 攻'],
  ['龙骨','每轮开始获得 3 挡'],
  ['秘银笔','每轮首次调点免费'],
  ['夜明灯','法术少耗 1 能'],
  ['双生铃','每轮多掷一颗素骨骰'],
  ['藏锋鞘','重掷时锁住的骰，打出时追加 4 攻'],
  ['七曜灯','达成破招时追加 4 攻，回 1 能'],
  ['砂金砧','每轮首次拆合获得 4 挡'],
  ['回响铃','每次发动职业技，给下轮首次攻击加 3'],
  ['天青尺','每战第一轮额外免费调点两次']
 ];
 const origins=[['守塔人','标准起行 · 20 金'],['淘金者','生命上限 −8 · 68 金'],['刻印师','首骰带炎印 · 0 金'],['巡夜人','携带蜂针 · 生命上限 −5']];
 const vows=[['无誓','标准远征'],['血月','所有敌人伤害 +3'],['铁律','每轮没有免费重掷'],['荒芜','战后不再自动回血']];

 // Slots are Q/W/E/R. Each school has its own loadout, one active art and
 // two mutually exclusive specializations learned after the first fight.
 const schools=[
  {name:'铁壁',skill:'盾掷',gear:[0,1,2],tag:'格挡反击',
   rule:'留足格挡再出手。消耗 4～8 挡，每点换 2 攻。溢出的格挡最多留 4 到下轮。',
   choices:[['回旋盾','盾掷后收回一半消耗的格挡，向上取整。'],['碎城','盾掷先清空敌甲，额外造成 4 点伤害。']]},
  {name:'血契',skill:'燃血',gear:[9,16,2],tag:'以血换六',
   rule:'花 3 生命将一颗小于 6 的骰定为 6，立即打 7。每轮首个打出的 1 点治疗 3。',
   choices:[['赤月','燃血再打 4；施术前生命不超过一半时改为再打 10。'],['回春','打出 1 点时的治疗增至 5，并回 1 能。']]},
  {name:'熔铸',skill:'回炉',gear:[18,1,17],tag:'拆合连锤',
   rule:'开战有 1 火。拆骰得 1 火，合骰得 2 火，最多存 4 火。花 2 火重开武器槽，并加一次拆合。',
   choices:[['重锻','回炉也重开防御槽，再得 1 能。'],['烙铁','每颗拆合出的骰投入插槽时额外打 4。']]},
  {name:'毒牙',skill:'蚀心',gear:[3,4,5],tag:'叠毒引爆',
   rule:'可留毒等每轮自然发作，也可清空毒层，立即造成层数 ×2 的穿甲伤害。',
   choices:[['毒种','引爆后保留一半的毒层，向上取整。'],['麻痹','每引爆一层毒获得 1 挡，最多 7 挡。']]},
  {name:'影舞',skill:'追刃',gear:[21,4,20],tag:'相邻连斩',
   rule:'连续打出相差 1 的骰，每次追加 4 攻与 2 挡。追刃单独打出一颗 ≤3 的骰，攻击为点数 +3。',
   choices:[['折返','相同的点数也能连斩。'],['疾步','每轮能用两次追刃，且拆合次数 +1。']]},
  {name:'鹰弦',skill:'齐射',gear:[24,19,5],tag:'集箭齐射',
   rule:'打出 1～2、3～4、5～6 各装一支箭，跨轮保留。射两支打 6 挡 10，三支打 20 穿甲、挡 5。',
   choices:[['回羽','齐射后保留已装填的最高一支箭。'],['逆风','齐射每消耗一支箭，下轮首次攻击额外加 3。']]},
  {name:'星轨',skill:'星落',gear:[6,28,8],tag:'奇偶转相',
   rule:'本轮相邻两骰奇偶交替时得 1 星，跨轮存 4 星。花 2 星发动，末骰为奇打 15，偶挡 10。',
   choices:[['双曜','奇数星落再挡 5，偶数星落再打 8。'],['星雨','每轮可发动两次星落，第二次只需 1 星。']]},
  {name:'双镜',skill:'复写',gear:[27,28,23],tag:'对子施法',
   rule:'花 1 能，打出与上次同点的骰，再触发刚用过的槽。试试把 6 均拆成一对 3。',
   choices:[['万象','两骰点数之和为 7 也能复写，按上次点数结算。'],['碎镜','复写免费。用拆合骰复写还可获得 5 挡。']]},
  {name:'时砂',skill:'封时',gear:[6,22,26],tag:'跨轮蓄爆',
   rule:'花 1 能寄存一骰，获得半数格挡（向下取整）。下轮它作为额外时骰归来，投入时装备的基础效果翻倍。时骰归来当轮不能再封时。',
   choices:[['回溯','用时骰发动装备后，该槽仍可再用一次。'],['余晖','封时再回 1 能，且下轮首次攻击加上封存点数。']]}
 ];
 const legacies=[
  [['护手','首次在防御槽空闲时使用武器，获得 4 挡。'],['冲锋','防御槽已用时，首次发动武器额外打 7。'],['磨砺','本轮首次使用拆合骰时，回 1 能并获得 6 挡。']],
  [['寒芒','本轮首颗 ≤2 的骰额外施毒 3。'],['伏击','小点后紧接 ≥5 的骰时，追加 8 攻。'],['烟幕','每轮首次连续打出相同或相差 1 的骰时获得 7 挡。']],
  [['星盘','每轮首次连续打出同点或合计为 7 的两骰时，回 2 能、挡 5。'],['涌流','发动法术前有至少 4 能时，额外打 8。'],['月食','每轮首个奇偶交替再挡 6。']]
 ];

 const trials=[
  ['不动如山','两轮中分别以 8 挡发动盾掷，且在该轮无伤接下敌人攻击。',2],
  ['血色轮回','两轮中分别先燃血，再打出 1 点回血。',2],
  ['千锤百炼','两轮中分别在回炉后再次使用武器。',2],
  ['见血封喉','一次引爆至少 12 层毒。',12],
  ['月下连舞','连续打出四颗相邻点数的骰，其中包含追刃。折返也能延续连斩。',4],
  ['百步穿杨','同一战内，分别施放一次双箭和三箭齐射。',2],
  ['日月同辉','同一战内，用奇数和偶数各发动一次星落。',2],
  ['万花镜','同一战内，复写三个不同的插槽。',3],
  ['逆转时光','同一战内，将两颗时骰投入不同的插槽。',2]
 ];
 const elites=[
  ['巡夜灯王','wisp',[[11,5,'魂焰'],[17,0,'焚灯'],[13,4,'夜袭']],'本轮用职业技，敌攻 −6'],
  ['千刃岩卫','rock',[[9,5,'列阵'],[16,4,'挥锤'],[13,3,'尖刺']],'额外护甲 5，打出 ≥5 先破甲'],
  ['流火翼龙','dragon',[[16,0,'俯冲'],[9,6,'蜷尾'],[19,0,'烈息']],'本轮出三骰，敌攻 −6']
 ];
 function foe(s){
  const e=s.enemy;
  return e.variant===undefined?foes[e.id]:elites[e.variant];
 }
 // Progress in the last four trials belongs to a single encounter. A completed
 // trial is latched until the end of the run, including its one-off score bonus.
 function track(s,total){
  const t=s.trial;
  if(t.done)return;
  const limit=trials[s.school][2];
  t.value=Math.min(limit,total);
  if(t.value===limit){t.done=true;s.score+=250}
 }
 function onTechnique(s,a){
  const f=s.flow;
  if(s.school===0)f.fullThrow=s.guard>=8;
  if(s.school===3)track(s,Math.max(s.trial.value,s.enemy.poison));
  if(s.school===5)f.signs|=1<<(a.volley-2);
  if(s.school===6)f.signs|=1<<(f.values.at(-1)%2);
  if(s.school===7)f.signs|=1<<a.slot;
 }
 function onDice(s,d,a,art){
  const f=s.flow;
  if(s.school===1&&a.heal&&f.uses)track(s,s.trial.value+1);
  if(s.school===2&&f.uses&&a.slot===0)track(s,s.trial.value+1);
  if(s.school===4){
   if(!a.combo){f.links=0;f.cut=false}
   f.links++;if(art)f.cut=true;
   track(s,Math.max(s.trial.value,Math.min(f.links,f.cut?4:3)));
  }
  if(s.school===8&&d.time)f.signs|=1<<a.slot;
 }
 function eliteGift(s){
  const seed=s.plan[s.wins].seed;
  const options=relics.map((_,i)=>i).filter(i=>!flag(s,i));
  return options.length?{kind:'relic',id:options[(seed>>>8)%options.length],price:0}:{kind:'heart',id:0,price:0};
 }

 const motifs=[
  ['双生','打出两个相同点数'],
  ['七曜','相邻两骰合计 7'],
  ['交错','连出三骰，奇偶交替'],
  ['阶梯','相邻两骰相差 1'],
  ['两极','本轮打出 ≤2 和 ≥5'],
  ['天秤','本轮打出三种不同点数']
 ];
 const bands=v=>1<<Math.floor((v-1)/2);
 const arrows=n=>(n&1)+((n>>1)&1)+((n>>2)&1);
 const legacy=(s,i)=>s.arts?.includes(i);
 const evolved=(s,style,side)=>s.school===style&&s.spec===side;
 function opened(values,id){
  const n=values.length,tail=values[n-1],prev=values[n-2];
  if(n<2)return false;
  switch(id){
   case 0:return new Set(values).size<n;
   case 1:return tail+prev===7;
   case 2:return n>=3&&tail%2!==prev%2&&prev%2!==values[n-3]%2;
   case 3:return Math.abs(tail-prev)===1;
   case 4:return values.some(v=>v<=2)&&values.some(v=>v>=5);
   case 5:return new Set(values).size>=3;
   default:return false;
  }
 }
 // A tower's map and room challenges never depend on how many dice are rerolled.
 function floorPlan(mode,seed){
  const r={seed:(seed^0x51a6f937)>>>0},plan=[],length=mode==='short'?3:4;
  const seals=[0,1,2,3,4,5];
  for(let step=0;step<(mode==='short'?3:12);step++){
   const room=step%length,boss=room===length-1,act=Math.floor(step/length);
   const tile=room===1?'forge':pick(r,['altar','spring','shop']);
   let paths=boss?['camp','shop','altar']:room===0?['camp','shop','forge']:['road','elite',tile];
   if(step===0)paths=[];
   if(step%6===0)for(let i=5;i>0;i--){
    const j=rand(r,i+1);[seals[i],seals[j]]=[seals[j],seals[i]];
   }
   plan.push({paths,event:rand(r,3),target:boss?4+act:room===0?0:1+rand(r,2),
    seal:seals[step%6],second:(seals[step%6]+1+rand(r,5))%6,seed:rand(r,4294967296),variant:rand(r,3)});
  }
  return plan;
 }
 function engrave(faces,value){
  const next=faces.slice();
  for(let step=0;step<2;step++){
   let far=0;
   for(let i=1;i<next.length;i++)if(Math.abs(next[i]-value)>Math.abs(next[far]-value))far=i;
   next[far]=value;
  }
  return next.sort((a,b)=>a-b);
 }

 const acts=['雾松尖塔','寒潮圣殿','赤月王庭'];
 // Intent tuples are [strike, new armour, title].
 const foes=[
  ['烛火灵', 'wisp',40,[[7,0,'冷焰'],[4,6,'凝壳'],[14,0,'爆燃']]],
  ['断碑卫','rock',69,[[4,7,'石壁'],[14,0,'震荡'],[10,0,'横扫']]],
  ['幼棘龙','dragon',70,[[12,0,'撕咬'],[6,6,'盘踞'],[15,0,'吐息']]],
  ['巡夜灯王','wisp',82,[[9,6,'缠身'],[16,0,'魂火'],[13,3,'夜袭']]],
  ['苍岩巨像','rock',150,[[9,5,'封门'],[16,0,'山崩'],[10,5,'筑墙']],[[19,0,'裂地'],[11,8,'铁骨']]],
  ['极光女妖','wisp',172,[[14,5,'潮涌'],[17,0,'冬夜'],[9,9,'冰宫']],[[14,7,'极寒'],[23,0,'雪崩']]],
  ['圣焰古龙','dragon',254,[[15,5,'灼烧'],[19,0,'撕裂'],[12,9,'鳞甲']],[[24,0,'终焉'],[17,7,'赤月']]]
 ];
 const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
 const flag=(s,i)=>Number(s.relics.includes(i));
 function rand(s,n){
  s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;
  return Math.floor(s.seed/4294967296*n);
 }
 const pick=(s,a)=>a[rand(s,a.length)];
 const heal=(s,x)=>s.hp=clamp(s.hp+x,0,s.max);
 const charge=(s,x)=>s.energy=clamp(s.energy+x,0,7);

 function create(mode='short',job=0,seed=1,origin=0,vow=0,style=0){
  return begin(2,mode,job,seed,origin,vow,style);
 }
 function begin(version,mode,job,seed,origin,vow,style=0){
  if(!['short','long'].includes(mode)||![job,origin,vow,seed,style].every(Number.isInteger)||
    !classes[job]||!origins[origin]||!vows[vow]||seed<0||seed>4294967295||style<0||style>2)throw Error('无效远征');
  const max=[35,38,38][job]-(origin===1?8:origin===3?5:0);
  const s={version,start:[mode,job,seed,origin,vow],log:[],mode,job,seed,origin,vow,max,hp:max,
   energy:3,gold:[20,68,0,20][origin],gear:[3*job,3*job+1,3*job+2,15],
   runes:[origin===2?1:0,0,0,0],relics:origin===3?[5]:[],act:0,step:0,wins:0,rounds:0,score:0};
  if(version===2){
   s.start.push(style);s.school=job*3+style;s.gear=[...schools[s.school].gear,15];
   s.spec=-1;s.arts=[];s.plan=floorPlan(mode,seed);
   s.faces=s.runes.map(r=>runes[r][2].slice());
   s.trial={value:0,done:false};
   s.record={casts:0,breaks:0,elites:0,peak:0,crafted:0};
  }
  fight(s,0);return s;
 }
 function roll(s,d){
  d.value=pick(s,s.faces?s.faces[d.parts[0]]:runes[d.rune][2]);
 }
 function intent(s){
  let e=s.enemy,f=foes[e.id],pattern=e.phase===2?f[4]:f[3];
  if(e.variant!==undefined)pattern=elites[e.variant][2];
  let [hit,armor,name]=pattern[e.index%pattern.length];
  hit+=(e.id===0?0:e.id>=4?5:3)+s.act*4+(s.vow===1?3:0)+Math.max(0,s.turn-7)*2;
  armor+=s.act===1?6:0;
  if(s.version===2){
   if(e.id!==0||s.act)hit+=s.act+(e.id>=3?2:1)+Number(s.act===2&&e.id>=4);
   if(e.variant===0&&s.flow.uses||e.variant===2&&s.flow.values.length>=3)hit=Math.max(0,hit-6);
   if(e.variant===1)armor+=5;
   if(e.broken){hit=Math.max(0,hit-5);armor=0}
  }
  return {hit,armor,name};
 }
 function forecast(s){
  const a=intent(s);
  const kill=s.enemy.hp<=s.enemy.poison;
  return {...a,kill,harm:kill?0:Math.max(0,a.hit-s.guard)};
 }
 function round(s,carry=0){
  s.turn++;s.rounds++;s.guard=3*flag(s,7)+carry;s.power=s.next;s.next=0;
  s.used=[false,false,false,false];s.odd=false;s.parity=null;
  s.tongs=1+flag(s,0)+Number(evolved(s,4,1));s.free=flag(s,8);s.rolls=Number(s.vow!==2)+flag(s,3);
  s.dice=s.runes.map((rune,i)=>({rune,locked:false,parts:[i]}));
  for(let d of s.dice)roll(s,d);
  if(s.version===2){
   const f=s.flow;
   f.values=[];f.slot=-1;f.uses=0;f.triggers=[];
   f.fullThrow=false;f.links=0;f.cut=false;f.smith=false;
   if(s.turn===1)s.free+=2*flag(s,15);
   f.returning=!!f.pocket;
   if(f.pocket){s.dice.push(f.pocket);f.pocket=null}
   const e=s.enemy,room=s.plan[s.wins];
   e.broken=false;
   // The first fight teaches the class. From the second fight onward
   // alternating tells reward changing the order of play.
   e.seal=!s.wins?-1:(s.turn+e.phase)%2===0?room.seal:room.second;
  }
 }
 function fight(s,id){
  let hp=foes[id][2]+(id<4?s.act*38+(s.step===2?8:0):0);
  if(s.version===2){
   if(s.wins)hp=Math.round(hp*(1.14+s.act*.07+(id>=3?.06:0)));
   s.flow={heat:s.school===2?1:0,stars:0,quiver:0,pocket:null,signs:0};
   s.seed=s.wins?s.plan[s.wins].seed:s.start[2];
  }
  s.enemy={id,hp,max:hp,armor:s.act===1?6:0,poison:0,phase:1,index:0};
  if(s.version===2){
   if(s.school>=5&&!s.trial.done)s.trial.value=0;
   if(id===3){
    s.enemy.variant=s.plan[s.wins].variant;
    if(s.enemy.variant===1)s.enemy.armor+=5;
   }
  }
  s.turn=0;s.next=0;s.page='battle';
  heal(s,6*flag(s,4));s.energy=Math.max(3,s.energy);round(s);
 }

 function matches(rule,v){
  return rule==='任意'||rule==='奇数'&&v%2===1||rule==='偶数'&&v%2===0||
   rule[0]==='≤'&&v<=+rule[1]||rule[0]==='≥'&&v>=+rule[1];
 }

 function effect(){
  return {hit:0,guard:0,venom:0,power:0,energy:0,cost:0,heal:0};
 }
 function preview(s,i,k){
  const d=s.dice[i],g=gear[s.gear[k]];
  if(s.page!=='battle'||!d||!g||s.used[k])return {error:'本轮已用'};
  return cast(s,d,k,d.value,Math.max(0,g[2]-flag(s,9)));
 }
 // Equipment, mirror copies and the dancer's fifth attack all pass through
 // this pure preview. The resolver below applies exactly the returned effects.
 function cast(s,d,k,v,cost){
  const g=gear[s.gear[k]];
  if(g&&!matches(g[1],v))return {error:'需要'+g[1]};
  if(s.energy<cost)return {error:'需要 '+cost+' 能'};
  const a={...effect(),slot:k,value:v,cost,...(g?g[3](v):{hit:v+3})};
  if(d.time)for(const x of ['hit','guard','venom','energy','power'])a[x]*=2;
  if(k===1&&s.job===0)a.hit+=2;
  if(k===3&&flag(s,6)){a.energy++;a.power+=5}
  if(s.job===2&&!s.odd&&v%2)a.energy++;
  if(d.rune===1&&v>=5)a.hit+=4;
  if(d.rune===2&&v<=3)a.guard+=5;
  if(d.rune===3&&v%2){a.energy++;a.hit+=2}
  if(d.rune===4&&v%2===0){a.hit+=2;a.guard+=2}
  if(d.rune===5&&v<=4)a.venom+=2;
  if(s.act===1&&v<=3||s.enemy.variant===1&&v>=5)a.shatter=true;
  const swap=s.parity!==null&&s.parity!==v%2;
  if(s.version===2){
   const f=s.flow,prev=f.values.at(-1),diff=Math.abs(v-prev);
   if(s.school===1&&v===1&&!f.values.includes(1)){
    a.heal=s.spec===1?5:3;
    if(s.spec===1)a.energy++;
   }
   if(evolved(s,2,1)&&d.forged)a.hit+=4;
   if(s.school===4&&(diff===1||(!diff&&prev&&s.spec===0))){
    a.hit+=4;a.guard+=2;a.combo=true;
   }
   if(s.school===5)a.arrow=bands(v);
   if(s.school===6&&swap&&f.stars<4)a.star=1;
   if(s.school===8&&d.time&&s.spec===0)a.reopen=true;
   // A lineage can trigger at most once a round, even on refreshed slots.
   for(const perk of s.arts){
    if(f.triggers.includes(perk))continue;
    switch(s.job*3+perk){
     case 0:if(k!==0||s.used[1])continue;a.guard+=4;break;
     case 1:if(k!==0||!s.used[1])continue;a.hit+=7;break;
     case 2:if(!d.forged)continue;a.energy++;a.guard+=6;break;
     case 3:if(v>2)continue;a.venom+=3;break;
     case 4:if(!(prev<=3&&v>=5))continue;a.hit+=8;break;
     case 5:if(!(diff<=1))continue;a.guard+=7;break;
     case 6:if(!(v===prev||v+prev===7))continue;a.energy+=2;a.guard+=5;break;
     case 7:if(k!==2||s.energy<4)continue;a.hit+=8;break;
     case 8:if(!swap)continue;a.guard+=6;break;
    }
    (a.triggers??=[]).push(perk);
   }
   a.breakSeal=!s.enemy.broken&&opened([...f.values,v],s.enemy.seal);
   if(d.saved)a.hit+=4*flag(s,11);
   if(a.breakSeal&&flag(s,12)){a.hit+=4;a.energy++}
  }
  if(a.venom)a.venom+=(s.job===1?1:0)+flag(s,5)*2;
  if(v===6)a.hit+=4*flag(s,1);
  if(a.guard)a.hit+=2*flag(s,2);
  if(s.act===2&&swap)a.hit+=5;
  if(a.hit)a.hit+=s.power;
  return a;
 }
 function technique(s,i){
  const a=artEffect(s,i);
  if(!a.error&&flag(s,14))a.power+=3;
  return a;
 }
 function artEffect(s,i){
  if(s.page!=='battle'||s.version!==2)return {error:'无法发动'};
  const d=s.dice[i],f=s.flow,a=effect(),prev=f.values.at(-1);
  if(f.uses>=(evolved(s,4,1)||evolved(s,6,1)?2:1))return {error:'本轮已用'};
  switch(s.school){
   case 0:{
    if(s.guard<4)return {error:'先获得 4 挡'};
    const n=Math.min(s.guard,8);
    a.spend=s.spec===0?Math.floor(n/2):n;
    a.hit=n*2;
    if(s.spec===1){a.shatter=true;a.hit+=4}
    break;
   }
   case 1:
    if(s.hp<=3)return {error:'生命需高于 3'};
    if(!d||d.value===6)return {error:'选择 1～5 点'};
    a.blood=3;a.hit=7+(s.spec===0?(s.hp*2<=s.max?10:4):0);a.six=true;
    break;
   case 2:
    if(f.heat<2)return {error:'需要 2 炉火'};
    if(!s.used[0])return {error:'先使用武器'};
    a.refresh=true;
    if(s.spec===0){a.rearm=true;a.energy=1}
    break;
   case 3:
    if(!s.enemy.poison)return {error:'先给敌人施毒'};
    a.pierce=true;a.hit=2*s.enemy.poison;
    a.clear=s.enemy.poison-(s.spec===0?Math.ceil(s.enemy.poison/2):0);
    if(s.spec===1)a.guard=Math.min(s.enemy.poison,7);
    break;
   case 4:
    if(!d||d.value>3)return {error:'选择 ≤3 的骰'};
    return cast(s,d,4,d.value,0);
   case 5:{
    const n=arrows(f.quiver);
    if(n<2)return {error:'至少装 2 支箭'};
    a.volley=n;a.hit=n===3?20:6;a.pierce=n===3;
    a.guard=n===2?10:5;
    if(s.spec===1)a.power=n*3;
    break;
   }
   case 6:
    if(!prev)return {error:'先打出一骰'};
    a.spendStars=f.uses?1:2;
    if(f.stars<a.spendStars)return {error:'需要 '+a.spendStars+' 星'};
    if(prev%2){a.hit=15;if(s.spec===0)a.guard=5}
    else{a.guard=10;if(s.spec===0)a.hit=8}
    break;
   case 7:{
    if(!prev)return {error:'先使用插槽'};
    if(!d||(d.value!==prev&&!(s.spec===0&&d.value+prev===7)))return {error:'选择 '+prev+(s.spec===0?' 或 '+(7-prev):'')+' 点'};
    const echo=cast(s,d,f.slot,prev,s.spec===1?0:1);
    if(!echo.error&&s.spec===1&&d.forged)echo.guard+=5;
    return echo;
   }
   case 8:
    if(f.returning)return {error:'时骰归来，下轮可用'};
    if(!d||d.time)return {error:'选择普通骰'};
    if(!s.energy)return {error:'需要 1 能'};
    a.stash=d.value;a.cost=1;a.guard=Math.floor(d.value/2);
    if(s.spec===1){a.power=d.value;a.energy++}
    break;
  }
  if(a.hit)a.hit+=s.power;
  return a;
 }
 function damage(s,a){
  return Math.min(s.enemy.hp,Math.max(0,a.hit-((a.pierce||a.shatter)?0:s.enemy.armor)));
 }
 function resolve(s,i,a,art){
  const e=s.enemy,f=s.flow,d=s.dice[i];
  if(art){f.uses++;s.record.casts++;onTechnique(s,a)}
  if(a.refresh){
   f.heat-=2;s.used[0]=false;s.tongs++;
   if(a.rearm)s.used[1]=false;
  }
  if(a.stash){
   f.pocket={value:d.value,rune:d.rune,parts:d.parts.slice(),fixed:true,time:true,locked:false};
   s.dice.splice(i,1);
  }
  if(a.six){s.hp-=a.blood;d.value=6;d.fixed=true;d.locked=false}
  if(a.spend)s.guard-=a.spend;
  if(a.clear)e.poison-=a.clear;
  if(a.volley)f.quiver=s.spec===0?(f.quiver&4?4:2):0;
  if(a.spendStars)f.stars-=a.spendStars;
  if(a.slot!==undefined){
   if(f){
    onDice(s,d,a,art);
    f.values.push(a.value);f.slot=a.slot;
    if(a.triggers)f.triggers.push(...a.triggers);
    if(a.arrow)f.quiver|=a.arrow;
    if(a.star)f.stars++;
    if(a.breakSeal){e.broken=true;s.record.breaks++}
   }
   s.parity=a.value%2;if(s.parity)s.odd=true;
   if(!art&&!a.reopen)s.used[a.slot]=true;
   s.dice.splice(i,1);
  }
  if(f&&s.school>=5)track(s,arrows(f.signs)+Number(!!(f.signs&8)));
  if(a.hit)s.power=0;
  if(a.shatter)e.armor=0;
  const dealt=damage(s,a);
  if(!a.pierce)e.armor=Math.max(0,e.armor-a.hit);
  e.hp-=dealt;
  if(s.record)s.record.peak=Math.max(s.record.peak,dealt);
  e.poison+=a.venom;s.guard+=a.guard;s.next+=a.power;
  charge(s,a.energy-a.cost);heal(s,a.heal);
  if(!e.hp)victory(s);
 }

 function bossStep(s){return s.mode==='long'?3:2}
 function last(s){return s.step===bossStep(s)&&(s.mode==='short'||s.act===2)}
 function reward(s,kind,price=0){
  let id=0;
  if(kind==='relic'){
   const pool=relics.map((_,i)=>i).filter(i=>(s.version===2||i<11)&&!flag(s,i));
   if(!pool.length)kind='heart';else id=pick(s,pool);
  }
  if(kind==='gear'){
   const pool=[9,10,11,12,13,14];
   if(s.version===2)pool.push(...[[16,17,18],[19,20,21,24],[22,23,25,26,27]][s.job]);
   id=pick(s,pool.filter(i=>!s.gear.includes(i)));
  }
  if(kind==='rune')id=1+rand(s,5);
  return {kind,id,price};
 }

 function addDie(s){
  s.runes.push(0);
  if(s.faces)s.faces.push(runes[0][2].slice());
 }
 function grant(s,bonus){
  if(bonus.kind==='relic'){
   s.relics.push(bonus.id);if(bonus.id===10)addDie(s);
  }else{s.max+=5;heal(s,9)}
 }
 function victory(s){
  s.wins++;const elite=s.enemy.id===3,boss=s.enemy.id>=4;
  if(elite&&s.record)s.record.elites++;
  s.score+=(boss?350:elite?200:100)+Math.max(0,8-s.turn)*10;
  s.income=boss?42:elite?36:19;s.gold+=s.income;
  if(last(s)){s.page='won';s.score+=s.hp*3+(s.vow?500:0);return}
  s.recovery=Math.min(s.max-s.hp,s.vow===3?0:boss?12:elite?5:3);heal(s,s.recovery);
  s.offers=[reward(s,'rune'),reward(s,'gear'),reward(s,elite||boss?'relic':pick(s,['relic','heart','relic']))];
  if(elite){
   s.bonus=s.version===2?s.gift:reward(s,'relic');grant(s,s.bonus);
   s.offers[2]=reward(s,'relic');
  }else s.bonus=null;
  s.page=s.version===2&&(s.wins===1||boss)?'study':'loot';
 }
 function study(s,i){
  if(s.wins===1){
   if(!schools[s.school].choices[i]||s.spec!==-1)return false;
   s.spec=i;
  }else{
   if(!legacies[s.job][i]||legacy(s,i))return false;
   s.arts.push(i);
  }
  s.page='loot';return true;
 }
 function map(s){
  s.page='map';s.offers=[];s.bonus=null;
  if(s.step===bossStep(s)){s.step=0;s.act++}else s.step++;
  if(s.version===2){
   const room=s.plan[s.wins];
   s.event=room.event;s.paths=room.paths.slice();s.target=room.target;
   s.gift=eliteGift(s);
   return;
  }
  s.event=rand(s,3);
  if(s.step===bossStep(s))s.paths=['camp','shop','altar'];
  else if(s.step===0)s.paths=['camp','shop','spring'];
  else s.paths=['road','elite',pick(s,['altar','spring','shop'])];
  s.target=s.step===bossStep(s)?4+s.act:s.step===0?0:1+rand(s,2);
 }
 function craft(s,i,v){
  if(!s.faces[i]||v<1||v>6||s.faces[i].every(x=>x===v))return false;
  s.faces[i]=engrave(s.faces[i],v);s.record.crafted++;
  fight(s,s.target);return true;
 }

 const events=[
  ['余烬祭坛','献 7 生命，换一件随机遗物'],
  ['失落宝库','献 5 生命，得 45 金和 3 能'],
  ['血玉像','献 4 生命，上限 +7，并带满能量']
 ];
 function path(s,i){
  const p=s.paths[i];
  if(!p)return false;
  if(p==='forge'){s.page='forge'}else if(p==='shop'){
   s.page='shop';s.offers=[reward(s,'relic',52),reward(s,'rune',22),reward(s,'gear',24),reward(s,'heal',16)];
  }else if(p==='altar'){
   s.page='altar';
   s.offers=[reward(s,['relic','money','blood'][s.event]),reward(s,'rest')];
  }else{
   if(p==='road')s.gold+=12;
   if(p==='camp'){heal(s,12);charge(s,2)}
   if(p==='spring'){s.max+=3;heal(s,9)}
   fight(s,p==='elite'?3:s.target);
  }
  return true;
 }
 function take(s,i,j){
  if(s.page==='shop'&&i===-1){fight(s,s.target);return true}
  const o=s.offers[i];if(!o||s.gold<o.price)return false;
  if(s.page==='altar'&&i===0){
   const cost=[7,5,4][s.event];if(s.hp<=cost)return false;s.hp-=cost;
  }
  switch(o.kind){
   case 'rune':if(s.runes[j]===undefined||s.runes[j]===o.id)return false;s.runes[j]=o.id;
    if(s.faces)s.faces[j]=runes[o.id][2].slice();
    break;
   case 'relic':grant(s,o);break;
   case 'gear':s.gear[o.id%3]=o.id;break;
   case 'heart':grant(s,o);break;
   case 'heal':if(s.hp===s.max)return false;heal(s,15);break;
   case 'rest':heal(s,5);break;
   case 'money':s.gold+=45;charge(s,3);break;
   case 'blood':s.max+=7;charge(s,7);break;
  }
  s.gold-=o.price;
  if(s.page==='shop')s.offers[i]=null;
  else if(s.page==='loot')map(s);
  else fight(s,s.target);
  return true;
 }
 function act(s,action,i,j){
  if(action==='study'&&s.page==='study')return study(s,i);
  if(action==='craft'&&s.page==='forge')return craft(s,i,j);
  if(action==='take'&&['loot','shop','altar'].includes(s.page))return take(s,i,j);
  if(action==='path'&&s.page==='map')return path(s,i);
  if(s.page!=='battle')return false;
  const d=s.dice[i],e=s.enemy;
  if(action==='end'){
   const a=forecast(s);
   e.hp=Math.max(0,e.hp-e.poison);e.poison=Math.max(0,e.poison-1);
   if(!e.hp){victory(s);return true}
   if(s.school===0&&s.flow.fullThrow&&!a.harm)track(s,s.trial.value+1);
   heal(s,-a.harm);
   if(!s.hp){s.page='lost';return true}
   e.index++;e.armor=a.armor;
   if(e.id>=4&&e.phase===1&&e.hp*2<=e.max){e.phase=2;e.index=0}
   const carry=s.school===0?clamp(s.guard-a.hit,0,4):0;
   charge(s,1);round(s,carry);return true;
  }
  if(action==='roll'){
   if(!s.rolls||!s.dice.some(x=>!x.locked&&!x.fixed))return false;
   for(const x of s.dice){
    if(!x.locked&&!x.fixed){roll(s,x);if(x.saved)x.saved=false}
    else if(x.locked&&flag(s,11))x.saved=true;
   }
   s.rolls--;return true;
  }
  if(action==='art'){
   const a=technique(s,i);if(a.error||i<0||i>Math.max(0,s.dice.length-1))return false;
   resolve(s,i,a,true);return true;
  }
  if(!d)return false;
  if(action==='lock'&&!d.fixed)d.locked=!d.locked;
  else if(action==='tune'&&Math.abs(j)===1&&(s.free||s.energy)&&d.value+j>=1&&d.value+j<=6){
   if(s.free)s.free--;else charge(s,-1);
   d.value+=j;
  }else if(action==='split'&&!d.time&&d.value>=2&&s.tongs){
   s.tongs--;const half=Math.floor(d.value/2);
   d.fixed=true;d.value-=half;d.locked=false;
   s.dice.push({value:half,parts:[],rune:0,fixed:true});
   if(s.version===2)d.forged=s.dice.at(-1).forged=true;
   if(s.school===2)s.flow.heat=Math.min(4,s.flow.heat+1);
  }else if(action==='merge'&&!d.time&&s.tongs&&s.dice[j]&&!s.dice[j].time&&i!==j&&d.value+s.dice[j].value<=6){
   s.tongs--;d.fixed=true;d.locked=false;d.value+=s.dice[j].value;
   d.parts.push(...s.dice[j].parts);s.dice.splice(j,1);
   if(s.version===2)d.forged=true;
   if(s.school===2)s.flow.heat=Math.min(4,s.flow.heat+2);
  }else if(action==='use'&&s.used[j]===false){
   const a=preview(s,i,j);if(a.error)return false;
   resolve(s,i,a,false);
  }else return false;
  if((action==='split'||action==='merge')&&flag(s,13)&&!s.flow.smith){
   s.guard+=4;s.flow.smith=true;
  }
  return true;
 }
 const arity={use:2,lock:1,tune:2,split:1,merge:2,end:0,roll:0,path:1,take:2,study:1,craft:2,art:1};
 function play(s,...args){
  const [a,...rest]=args;
  if(typeof a!=='string'||!Object.hasOwn(arity,a)||arity[a]!==rest.length||
     !rest.every(n=>Number.isInteger(n)&&n>=-1&&n<=7))return false;
  if(!act(s,...args))return false;
  // Cancelling a lock or toggling repeatedly must not inflate saves.
  const prev=s.log.at(-1);
  if(a==='lock'&&prev?.[0]==='lock'&&prev[1]===args[1])s.log.pop();
  else s.log.push(args);
  return true;
 }
 function save(s){return JSON.stringify([s.version,s.start,s.log])}
 function load(raw){
  try{
   if(typeof raw!=='string'||raw.length>200000)return null;
   const a=JSON.parse(raw);
   if(!Array.isArray(a)||a.length!==3||![1,2].includes(a[0])||!Array.isArray(a[1])||a[1].length!==4+a[0]||!Array.isArray(a[2])||a[2].length>10000)return null;
   const s=begin(a[0],...a[1]);
   for(const command of a[2])if(!Array.isArray(command)||command.length>3||!play(s,...command))return null;
   return s;
  }catch{return null}
 }
 return {trials,elites,foe,schools,legacies,motifs,floorPlan,engrave,technique,damage,classes,gear,runes,relics,origins,vows,acts,foes,events,create,preview,intent,forecast,play,save,load,bossStep};
})();
if(typeof module!=='undefined')module.exports=DiceTower;
