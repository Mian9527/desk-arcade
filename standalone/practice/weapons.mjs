// 表中序号只用于选取模型和动作，不进入战斗状态与存档。
const catalog = [
  // 握持模型、飞行模型（空串为近战）、武器名、招式名、高光色、出手说明
  ['basketball','basketball','橙皮篮球','双手后仰跳投','#ff923e','双手举球，后仰起跳，伸肘压腕投出。球砸中对手脑门弹回，双手迎球收住。'],
  ['scepter','egg','鸡冠权杖','御赐金蛋','#ffc940','抛出杖顶的金蛋，金蛋划弧飞向对手，命中后碎开。'],
  ['mic','wave','赛博话筒','高音破场','#59edff','后仰蓄气，前倾飙出高音。三圈蓝紫音浪裹着音符飞出，命中时炸开电子音谱。'],
  ['thunderFists','','紫电双拳','左右开弓','#7135ac','沉肩蓄起深紫电光，左拳虚晃，右拳轰出紫电，给对手留个紫眼圈。'],
  ['phone','phone','小米手机','飞来一机','#ff6900','把手里的小米手机旋转掷出，砸中一名对手。'],
  ['bottle','note','传声瓶','跟我学一句','#42deff','耳机依次亮起，歌瓶对着话筒喊出「啊！」。对手被音浪震得后仰，慢半拍也喊了一声「啊！」。'],
  ['melon','pip','西瓜籽','噗！吐瓜籽','#ffe584','手里留着瓜，鼓起腮帮，噗地吐出一颗黑瓜籽。命中一名对手后，瓜籽带着几滴瓜汁弹开。'],
  ['ram','roar','金角歌喉','草原怒音','#ffca32','挺胸吸气，双角亮起，胡须震动。探头吼出一枚金色八分音符，撞击时震开一圈金色声波。'],
  ['duang','','特技拳','DUANG！','#ffbf24','左拳护身，右拳收至腰间蓄力，猛地打出直拳。命中时金色「DUANG」弹出，两侧鬃毛跟着一抖。'],
  ['card','','罚下红牌','指名罚下','#ff424a','指尖蓄起红光，朝对手一指。红牌翻正拍下，震出一圈红光，碎成光片。'],
  ['eggshell','','护身蛋壳','破壳头槌','#fff4ab','低头蓄力，头顶蛋壳亮起金光。冲上前一头撞出金色星芒，弹回原位晃两下脑袋。'],
  ['rake','','禁区铁肘','横肘卡位','#ff9936','沉身收拳，侧身用肘顶向对手胸口，造成一次单体伤害。'],
  ['bamboo','','太极拳','借力推掌','#84f4d2','沉腰画圆，双掌间凝出黑白太极图。一掌推出，命中时震开一圈青色气浪。'],
  ['horn','mail','延期信','明天再拍','#eac481','后仰蓄力，甩出手里的延期信。信纸逐折展开，啪地糊住对手的脸，停一瞬再歪着滑落。'],
  ['ladle','droplet','温泉水珠','温水送客','#59dfff','头顶橘子轻晃，双掌拉开凝出温泉水球。轻轻一推，水球在对手脸上溅开水花，冒出热气。'],
  ['claw','','电音大钳','左右连夹','#ff5b5f','左钳张开，探出去咔嚓一夹，收钳转身，右钳紧跟着再夹一下。'],
  ['comb','','中分假发','甩头反击','#ffbd6c','中分柴后仰甩出银白假发，露出金棕色短毛。假发旋转扣上对手额头，弹回时中分柴点头接稳。只在命中时造成一次伤害。'],
  ['drill','','机械铁拳','机甲连拳','#48eeff','胸口核心亮起，左右拳交替快打三次，最后一记重拳轰出蓝色冲击波。四拳只结算一次普攻。'],
  ['sword','sword','御球飞剑','御剑出鞘','#84f2ff','剑仙脚踏剑鞘，指尖亮起青光。飞剑出鞘绕身一周，直刺一名对手，随后回旋归鞘。'],
  ['silk','petal','袖口牡丹','凤舞长袖','#ff86be','凤冠亮起，主舞展开双袖旋身一周，甩出一朵红金牡丹后收袖。牡丹命中时在对手脸前绽成花瓣与金粉。'],
  ['halberd','','虎牢重拳','双拳封门','#ffc151','沉肩收拳，双拳同时轰出。两道金色拳影在对手胸前合拢，震出一圈冲击波。'],
  ['bow','pinkNote','舞台话筒','甜心高音','#ff6acc','后仰举麦，双辫扬起，前倾唱出一枚粉色爱心音符。命中对手脸部时绽开一圈爱心。'],
  ['talisman','sand','流金沙漏','弹指流年','#ffd362','后仰聚砂，弹指送出一道弧形金砂。命中时金色表针倒转一圈，刻度碎成金光。'],
  ['scissors','','剪影手里剑','星刃切镜','#baa6ff','压低身形，手中四角飞镖亮起紫光。两道刃光交叉切开胶片，命中只造成一次普攻伤害。'],
  ['hoop','streetball','街头篮球','双手胸传','#ff773d','压低重心左右运球两下，双手从胸前推传。篮球旋转击中对手胸口，震出橙色冲击圈，弹回双手。'],
  ['glove','','红皮拳套','节拍冲拳','#ff4657','双拳护脸，左右垫步，收右拳转肩蓄力。踏步直拳轰出放大的红色拳影，命中时炸开「砰！」和红色音符。'],
  ['orbit','orbit','星环核心','星环投射','#94e8ff','神环加速，张臂聚起蓝金能量篮球。双掌轰出，篮球裹着蓝焰和金色星轨穿过三道金环，命中后十字星芒与冲击波一起爆开。悬空抱臂，缓缓落地。'],
  ['pump','','漏气球头','泄压冲撞','#ff8741','头顶突然漏气，整颗球左摇右窜，一头撞上对手。弹回原位时瘪一下，再鼓起来。'],
  ['antenna','static','雪花屏','杂波插播','#9fdefe','机身左右抖动两下，黑白雪花中射出一道彩色故障波。命中时对手画面横向错位，红蓝重影随即消散。'],
  ['gramophone','vinyl','金嗓唱片','点歌飞盘','#ffce42','后仰蓄力，挥棒高唱，从麦口飞出一张金边黑胶唱片。命中时绽开一圈金色音符。'],
  ['buckle','','背带铁拳','机甲冲拳','#7fd6ff','双手拉紧背带，红眼亮起。右拳弹射成巨拳，拖着蓝焰轰中对手的脸，再被背带拽回。只结算一次单体普攻。'],
  ['pan','friedEgg','盒饭煎蛋','加个煎蛋','#ffb03c','用筷子夹起煎蛋，后仰再甩出。煎蛋打着旋贴到对手脸上，蛋黄轻颤，随后滑落。'],
  ['slate','film','金边场记板','开拍甩片','#ffd975','后仰蓄力，头顶场记板啪地合上，甩出旋转的黑色胶片。击中对手脸部时闪出金光，胶片碎散。'],
  ['clock','hand','分秒指针','指针离盘','#8ae5ff','双铃急颤，分针旋出冰蓝光，飞向一名对手。命中时十二道刻度散开，分针回到钟面。只造成一次伤害。'],
  ['keyboard','','弹幕气泡','贴脸刷屏','#ad86ff','握拳蓄力，拳边依次亮起「666」「哈哈哈」「前方高能」。挥拳将三行弹幕刷到对手脸上，炸成紫色像素光点。只造成一次单体普攻伤害。'],
  ['rocket','comet','行星光环','彗尾发射','#84faff','抱胸悬浮，紫瞳亮起。三颗行星沿金环旋转，坍缩成陨石。点头轰出蓝紫彗尾，命中时碎石飞散，星环扩张。'],
  ['scoop','grain','黄金玉米','粒粒开花','#ffe353','蹲低蓄力，头顶亮起金光。弹起时一粒黄金玉米划弧飞出，命中后爆成一蓬爆米花，只造成一次单体伤害。'],
  ['sickle','','影流猫爪','猫爪回勾','#de8bff','压低身子，肉垫亮起紫光。扑上去侧身回勾，留下三道紫色爪痕，轻巧后跃归位。只造成一次单体伤害。'],
  ['battery','bolt','蓄电拳套','拳端放电','#58edff','侧身收拳，蓝白电流汇聚到拳峰。挥拳甩出一道闪电，命中时电火花飞散，只造成一次单体普攻伤害。'],
  ['skewer','flame','炭烤面筋串','辣火上头','#ff9f37','举起面筋串，辣火沿螺纹蹿起。挥串甩出一团旋转的辣焰，击中对手脸部，炸开火星和辣椒碎。只造成一次单体伤害。'],
  ['teapot','','沸腾茶壶','壶嘴喷气','#6bf0d3','壶身后仰，壶盖跳两下，随即前倾喷出裹着青绿气流的白汽。白汽在对手面前炸开，壶身回弹。只结算一次单体普攻。'],
  ['pear','','大力拳套','全梨以赴','#d5f959','收拳下蹲，向前跃起，双拳举过头顶一齐砸下。地面震出三圈青绿色波纹，借力弹回原位。只造成一次单体伤害。'],
  // 首领按 boss 排列，头像表里的 42–44 号首领排在最前。
  ['whistle','penalty','裁判黑哨','吹哨判罚','#ff5651','挺胸吸气，前倾吹哨。红牌旋转拍脸，炸出红叉，只造成一次单体伤害。'],
  ['net','rim','吞噬篮圈','套圈出手','#ff9855','后仰再低头甩出橙色篮圈，白网从上方套住对手，收紧一颤后弹回额前。只造成一次单体伤害。'],
  ['shield','shell','护巢蛋壳','碎壳警告','#fbda72','低头蓄力，帽上裂纹亮起金光。甩头弹出一片旋转的蛋壳，命中后碎成白色壳片。只造成一次单体普攻伤害。'],
  ['mixer','pulse','失控调音台','爆音推杆','#fb7cfa','跟着节拍点头，推杆拉满，电平灯从绿跳到黄再爆红。彩色音量柱沿地面冲向对手，命中时炸开一圈声波。'],
  ['film','','导演喇叭','咔！停机','#ff776b','导演后仰蓄力，前倾喊出「咔！」。红色声波击中对手，黑白胶片上下合拢，定格一瞬后碎开。只造成一次单体普攻伤害。'],
  ['bell','roman','金色钟面','十二点整','#ffcf53','闹钟后仰，双针合在十二点。钟面敲响，金色罗马数字 XII 拖着金光飞出，命中后散开十二道刻度。只造成一次单体普攻伤害。'],
  ['key','key','琴键巨齿','键帽发射','#ae92ff','琴键巨齿依次亮起，一口咬出带电的回车键。键帽砸下，迸出回车箭头和紫色电火花。'],
  ['weight','','百吨战靴','重压禁区','#ffca36','蓄力跃起，收拢双脚后猛踏地面。金环震开碎石，裂缝直冲对手脚下，金色冲击柱只命中一次。'],
  ['mirror','star','平行星轨','轨道摘星','#86f2ff','金环展开星盘，摘下星核甩出蓝金螺旋。命中时星空裂开，十字星芒迸发。'],
  ['bulldozer','brick','拆迁风镐','震地飞砖','#ffb433','双手压下风镐，震起一块翻滚的红砖，砸中对手额头。碎砖不追加伤害。'],
  ['barbell','','训练哑铃','借力横抡','#ff6a23','双臂弯举蓄力，甩出两只哑铃夹击对手。接回哑铃后亮出双臂，只结算一次单体伤害。'],
  ['stamp','paper','返工胶卷','退稿重来','#ff7258','摇头挥手，胶卷甩出一页剧本。命中时剧本贴脸盖上红叉，再揉成纸团掉落。只造成一次单体普攻伤害。'],
  ['tuningFork','staffNote','金边乐谱','音符跳格','#70ffe3','低头读谱，金边乐谱亮起。一枚青绿色音符沿五线谱跳格，击中对手胸口时震开一圈音浪，只造成一次普攻伤害。'],
  ['beak','','雏鸡尖喙','探头轻啄','#ffb32f','缩身微张双翅，探头快啄一名对手。命中时迸出三颗金星，缩回后轻轻一颤。'],
  ['piston','','机甲鸡拳','活塞猛冲','#71eaff','俯身架起双拳，双翼喷出蓝焰，整机向前猛撞。命中震开金环，借力弹回原位，只结算一次单体普攻。'],
  ['feather','','绒羽翅尖','飞羽突刺','#fff096','蹲身振翅跃起，两排金白飞羽交叉刺向一名相邻对手。命中时羽毛炸散，只造成一次普攻伤害。'],
]

// 原画已有出手部位。坐标相对于立牌高度，从底座中心向右、向上量，红蓝双方不镜像印刷稿。
// 回弹后两次摆动逐渐减弱，按命中后的进度计算，支持回拖。
export function shellSway(r){
  const u=Math.max(0,Math.min(1,(r-.34)/.66))
  return .17*(1-.68*u)*Math.sin(4*Math.PI*u)
}

// q 到命中，r 到收势。回程走高弧线，闪避时直接掠过。
export function wigPose(q,r,miss=false){
  const rise=(x,a,b)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
  const pulse=(x,a,b)=>Math.sin(Math.PI*rise(x,a,b))
  const out=rise(q,.29,1),back=rise(r,miss?0:.23,.88)
  const travel=out-back
  const press=miss?0:pulse(r,0,.23)
  const lean=-.23*pulse(q,0,.29)+.31*pulse(q,.14,.63)
    +.12*pulse(r,.6,.86)-.075*pulse(r,.82,1)
  const arc=(back>0?.34:.22)*Math.sin(Math.PI*travel)+(miss?.48*travel:0)-.036*press
  // 离开发梢再旋转，接近额头前先转正，避免两侧发梢扫过墨镜。
  return {travel,arc,lean,press,turn:rise(out,.12,.86)+rise(back,.12,.82)}
}

export function letterPose(q,r=0){
  const step=x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}
  const load=step(q/.23),snap=step((q-.23)/(23/60-.23))
  const toss=snap*(1-step((q-.46)/.54))
  const fall=Math.max(0,(r-.32)/.36)
  return {lean:.115*(load-snap)-.15*toss,wrist:.35*(load-snap)-.18*toss,
    drop:Math.min(1,fall*fall),stamp:Math.sin(Math.PI*step(r/.22))}
}

export function sleeveDance(q){
  const rise=(a,b)=>{const t=Math.max(0,Math.min(1,(q-a)/(b-a)));return t*t*(3-2*t)}
  const turn=rise(.2,.52)
  const open=rise(.07,.33)*(1-rise(.62,1))
  const angle=open*(.94+.11*rise(.4,.54))-.075*Math.sin(Math.PI*rise(0,.12))*(1-rise(.1,.12))
  return {turn,angle}
}
// 机甲鸡的双拳始终贴身。推进、碰撞和返程只读本次普攻的时钟。
export function rocketRam(q,r,miss=false){
  const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)}
  const guard=ease(q/.45)*(1-ease((r-.41)/.56))
  // 撞上前持续加速，命中后只停住自身姿势，不暂停整局时钟。
  const launch=Math.max(0,(q-.56)/.44)**2
  const hold=miss?0:.17
  const thrust=launch*(1-ease((r-hold)/.5))
  const load=ease(q/.42)*(1-launch)
  const spring=Math.sin(Math.PI*ease((r-hold)/(.94-hold)))
  const jet=ease((q-.33)/.31)*(1-ease((r-.05)/.31))
  const kick=miss?0:ease(r/.18)*(1-ease((r-.22)/.67))
  return {guard,jet,load,kick,lean:.04*guard+.33*thrust-.24*spring,
    travel:(miss?.21:.46)*thrust-.165*load-.102*spring,
    lift:.09*thrust+.19*spring,spread:.88*guard+.28*jet}
}

// q 从起手到命中，rest 从命中到归位。前三拳只做演出。
export function mechCombo(q,rest){
  const ease=x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}
  const quick=t=>ease((q-t+.13)/.13)*(1-ease((q-t)/.13))
  const load=ease(q/.14)*(1-ease((rest-.22)/.58))
  const heavy=ease((q-.8)/.2)*(1-ease((rest-.09)/.53))
  const left=quick(.28)+quick(.68),right=quick(.48)+heavy
  const flutter=Math.sin(rest*16)*(1-ease(rest/.72))
  return {load,heavy,reach:[left,right],lean:.07*(left+right+heavy)-.045*load*(1-left-right),flutter}
}
export const fists=Object.freeze([Object.freeze([-.244,.527]),Object.freeze([.234,.42])])
// 以命中时刻为 1，回弹结束为 1.5。左钳先咬合，右钳咬合时结算本次普攻。
export function pinch(index,t){
  const ease=x=>{const v=Math.max(0,Math.min(1,x));return v*v*(3-2*v)}
  const peak=index?1:.49,d=t-peak
  const reach=ease((d+.36)/.32)*(1-ease((d-.04)/.27))
  const open=ease((d+.46)/.21)*(1-ease((d+.13)/.13))
  const snap=ease((d+.055)/.055)*(1-ease((d-.035)/.13))
  return {reach,open,snap}
}
// 两次挥击共用普攻时间轴，第二拳在正式命中帧到达。
// q 在接触时为 1，r 从接触到归位。蓄力停半拍，出拳与收势共用同一条轨迹。
export function stuntPose(q,r,hit){
  const step=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
  const drive=step((q-.59)/.41)
  const load=step(q/.42)*(1-drive)
  const reach=drive*(1-step((r-.13)/.72))
  const shake=hit?Math.sin(12*r)*Math.exp(-3*r)*(1-r)*1.65:0
  return {load,reach,lean:.185*reach-.123*load,mane:shake-.28*load}
}

export function punchReach(index,t){
  const start=index?.365:.135,peak=index?.6:.333
  const x=Math.max(0,Math.min(1,(t-start)/(peak-start)))
  const fade=Math.max(0,Math.min(1,(t-peak)/.104))
  return x*x*(3-2*x)*(1-fade*fade*(3-2*fade))
}
const origins={
  thunderFists:fists[0],duang:[-.192,.382],phone:[-.219,.584],
  basketball:[-.274,.28],scepter:[.287,.766],mic:[-.036,.575],bottle:[-.127,.509],
  ram:[-.041,.706],melon:[-.004,.676],
  card:[.28,.68],eggshell:[0,.88],rake:[.23,.4],
  bamboo:[-.23,.54],horn:[.245,.72],ladle:[0,.49],
  claw:[.2,.46],comb:[0,.906],drill:[0,.55],
  sword:[.431,.114],silk:[.15,.46],halberd:[.19,.44],
  bow:[-.14,.675],talisman:[-.256,.66],scissors:[-.23,.67],
  hoop:[0,.483],glove:[.15,.55],orbit:[0,.56],
  pump:[0,.977],antenna:[-.03,.67],gramophone:[0,.65],
  buckle:[-.244,.43],pan:[-.027,.845],slate:[-.05,.84],
  clock:[.012,.68],keyboard:[.2,.52],rocket:[0,.796],
  scoop:[0,.974],sickle:[-.13,.52],battery:[-.14,.4],
  skewer:[-.245,.743],teapot:[-.288,.809],pear:[-.236,.51],
  whistle:[0,.617],net:[0,.85],shield:[0,.90],
  mixer:[0,.315],film:[-.265,.583],bell:[0,.71],
  key:[0,.656],weight:[0,.08],mirror:[.195,.84],
  bulldozer:[-.265,.155],barbell:[.233,.435],stamp:[.117,.856],
  tuningFork:[0,.34],beak:[0,.59],piston:[.175,.403],
  feather:[0,.51]
}

export const weapons = Object.freeze(catalog.map(([shape,shot,name,action,color,desc],id)=>
  Object.freeze({id,shape,shot,name,action,color,desc,origin:origins[shape]&&Object.freeze(origins[shape]),melee:!shot})))
// 新首领会插在召唤物前。动作、模型和战斗都按轮廓名定位召唤物。
export const armId=Object.freeze(Object.fromEntries(weapons.map(w=>[w.shape,w.id])))

export function weapon(unit) {
  if(unit?.boss!=null) return weapons[armId.whistle+unit.boss]
  // 继承后的机甲鸡也有 child 标记，分身和援军则沿用原角色。
  if(unit?.chick) return weapons[unit.id===17?armId.piston:unit.child?armId.feather:armId.beak]
  return weapons[unit?.id]
}
