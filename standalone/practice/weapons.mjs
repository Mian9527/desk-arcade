// 表中序号只用于选取模型和动作，不进入战斗状态与存档。
const catalog = [
  // 握持模型、飞行模型（空串为近战）、武器名、招式名、高光色、出手说明
  ['basketball','basketball','橙皮篮球','掌心直投','#ff923e','手掌向前一送，篮球直接离手飞向对手。'],
  ['scepter','egg','鸡冠权杖','御赐金蛋','#ffc940','抛出杖顶的金蛋，金蛋划弧飞向对手，命中后碎开。'],
  ['mic','wave','赛博话筒','高音破场','#59edff','面罩音谱跳动，麦头亮起，三圈声波迎面展开。'],
  ['thunderFists','','紫电双拳','左右开弓','#7135ac','双拳蓄起深紫电光，左右交替挥出两道电弧。'],
  ['phone','phone','小米手机','飞来一机','#ff6900','把手里的小米手机旋转掷出，砸中一名对手。'],
  ['bottle','note','传声瓶','跟我学一句','#42deff','耳机亮起，歌瓶对着话筒喊出「啊！」，音浪击中对手，对手也跟着喊一声。'],
  ['melon','pip','西瓜籽','噗！吐瓜籽','#ffe584','手里留着瓜，鼓起腮帮，噗地吐出一颗黑瓜籽，直击一名对手。'],
  ['ram','roar','金角歌喉','草原怒音','#ffca32','挺胸吸气，双角亮起，胡须震动，从口中吼出一枚金色音符。'],
  ['duang','','特技拳','DUANG！','#ffbf24','收拳蓄力，猛地挥出一拳，命中时金色「DUANG」弹出，两侧鬃毛跟着一抖。'],
  ['card','','罚下红牌','指名罚下','#ff424a','指尖亮起红光，朝对手一指，红牌在对手身前拍下。'],
  ['eggshell','','护身蛋壳','破壳头槌','#fff4ab','低头蓄力，猛冲上前用头顶的蛋壳撞击对手，随后回弹归位。'],
  ['rake','','禁区铁肘','横肘卡位','#ff9936','压低重心，挺肩横肘扫开身前的对手。'],
  ['bamboo','','太极拳','借力推掌','#84f4d2','前掌亮出黑白太极图，一掌推出，太极图在对手身前展开消散。'],
  ['horn','mail','延期信','明天再拍','#eac481','后仰蓄力，甩出手里的延期信。信纸逐折展开，啪地糊住对手的脸，停一瞬再歪着滑落。'],
  ['ladle','droplet','温泉水珠','温水送客','#59dfff','双掌合十，掌间凝出一滴温泉水，弹向对手。'],
  ['claw','','电音大钳','左右连夹','#ff5b5f','左钳张开，探出去咔嚓一夹，收钳转身，右钳紧跟着再夹一下。'],
  ['comb','','中分假发','甩头反击','#ffbd6c','柴犬甩出整顶中分假发，露出金棕色短毛。假发扣在对手额头上，转一圈飞回头顶。'],
  ['drill','','浮游羽炮','双翼锁定','#48eeff','胸口核心点亮，两枚红金羽炮从翼侧升空，锁定同一名对手，齐射后归翼。'],
  ['sword','sword','御球飞剑','御剑出鞘','#84f2ff','剑仙脚踏剑鞘，飞剑从鞘中抽出，绕身一周后直刺对手。'],
  ['silk','petal','袖口牡丹','凤舞长袖','#ff86be','凤冠亮起，主舞旋身甩开双袖。袖口的红金牡丹飞向对手，在脸前绽成花瓣与金粉。'],
  ['halberd','','虎牢重拳','双拳封门','#ffc151','沉肩蓄力，两拳同时推出，左右两道金光在对手胸前合拢。'],
  ['bow','pinkNote','舞台话筒','甜心高音','#ff6acc','踮脚举麦，粉色音符拖着爱心飞出，命中时爱心绽开。'],
  ['talisman','sand','流金沙漏','弹指流年','#ffd362','侧身轻摇沙漏，金砂沿弧线飞出，在对手身边围成一圈刻度。'],
  ['scissors','','剪影手里剑','星刃切镜','#baa6ff','压低身形，手中星刃闪光，贴身切出一记紫色十字斩。'],
  ['hoop','streetball','街头篮球','双手胸传','#ff773d','屈膝收球，双手从胸前推传，篮球旋转离手，带起两道白色风痕。'],
  ['glove','','红皮拳套','节拍勾拳','#ff4657','压低重心，转肩上勾，红色拳风从下方挑向对手下巴。'],
  ['orbit','orbit','星环核心','星环投射','#94e8ff','身体浮起，胸前双环交错，光球带着两道星轨飞向对手。'],
  ['pump','','漏气球头','泄压冲撞','#ff8741','低头蓄力，球头带着泄出的气流撞向对手。'],
  ['antenna','static','雪花屏','杂波插播','#9fdefe','电视机左右抖动，屏幕打出彩色杂波，命中时横向错开。'],
  ['gramophone','vinyl','金嗓唱片','点歌飞盘','#ffce42','张嘴高唱，从麦口弹出一张旋转唱片。'],
  ['buckle','','背带铁拳','机甲冲拳','#7fd6ff','肩甲一沉，拳头带着蓝色尾焰直冲对手。'],
  ['pan','friedEgg','盒饭煎蛋','加个煎蛋','#ffb03c','筷子从饭盒里夹起煎蛋，向前一甩，煎蛋打着旋贴到对手脸上。'],
  ['slate','film','金边场记板','开拍甩片','#ffd975','场记板一合，甩出一截胶片。'],
  ['clock','hand','分秒指针','指针离盘','#8ae5ff','闹钟急颤，分针加速旋转后飞出，命中时刻度向外散开。'],
  ['keyboard','','弹幕气泡','贴脸刷屏','#ad86ff','拳边的弹幕接连弹出，三行气泡一起刷到对手脸上。'],
  ['rocket','comet','行星光环','彗尾发射','#84faff','行星环闪亮，彗星拖着蓝光飞出。'],
  ['scoop','grain','黄金玉米','粒粒开花','#ffe353','蹲低再弹起，一粒玉米从头顶蹦出，命中时炸成爆米花。'],
  ['sickle','','影流猫爪','猫爪回勾','#de8bff','肉垫亮起，跃向对手，回身一勾留下三道紫色爪痕。'],
  ['battery','bolt','蓄电拳套','拳端放电','#58edff','拳套充电，向前一挥甩出闪电。'],
  ['skewer','flame','炭烤面筋串','辣火上头','#ff9f37','面筋串滋滋冒火，一团辣焰旋向对手。'],
  ['teapot','','沸腾茶壶','壶嘴喷气','#6bf0d3','壶身前倾，壶嘴喷出一串翻滚的白汽，扑向对手。'],
  ['pear','','大力拳套','全梨以赴','#d5f959','梨身后仰，红拳套从高处砸下，震出三圈青色波纹。'],
  // 首领按 boss 排列，头像表里的 42–44 号首领排在最前。
  ['whistle','penalty','裁判黑哨','吹哨判罚','#ff5651','张嘴吹哨，一张罚牌直飞对手。'],
  ['net','rim','吞噬篮圈','套圈出手','#ff9855','低头一甩，橙色篮圈拖着白网飞出，落到对手身上。'],
  ['shield','shell','护巢蛋壳','碎壳警告','#fbda72','蛋壳帽一抖，弹出一片碎蛋壳。'],
  ['mixer','pulse','失控调音台','爆音推杆','#fb7cfa','跟着节拍压下调音台，彩色音量柱一路跳到对手身前。'],
  ['film','','导演喇叭','咔！停机','#ff776b','喇叭口打出红色切线，两条胶片从上下合拢。'],
  ['bell','roman','金色钟面','十二点整','#ffcf53','座钟蓄力一震，钟面敲响，金色罗马数字 XII 飞出，命中时散开一圈刻度。'],
  ['key','key','琴键巨齿','键帽发射','#ae92ff','琴键巨齿一咬，回车键飞出，在对手身上敲出折箭头。'],
  ['weight','','百吨战靴','重压禁区','#a9cced','腾空后双脚重踏，裂纹和震波一路冲到对手脚下。'],
  ['mirror','star','平行星轨','轨道摘星','#86f2ff','头顶星轨闪亮，一颗星脱轨飞出。'],
  ['bulldozer','brick','拆迁风镐','震地飞砖','#ffb433','风镐猛击地面，震飞一块砖头。'],
  ['barbell','','训练哑铃','借力横抡','#c7fc72','双臂带动哑铃，横扫身前。'],
  ['stamp','paper','返工胶卷','退稿重来','#ff7258','胶卷旋转，一页退稿飞出，命中时盖上红叉。'],
  ['tuningFork','staffNote','金边乐谱','音符跳格','#70ffe3','摊开的乐谱亮起，一枚音符沿着谱线跳向对手。'],
  ['beak','','雏鸡尖喙','探头轻啄','#ffb32f','向前探头，用尖喙快啄。'],
  ['piston','','机甲鸡拳','活塞猛冲','#71eaff','拳甲蓄力，像活塞一样直线推出。'],
  ['feather','','绒羽翅尖','飞羽突刺','#fff096','振翅跃起，双翼扫出两排金白羽光。'],
]

// 原画已有出手部位。坐标相对于立牌高度，从底座中心向右、向上量，红蓝双方不镜像印刷稿。
export function sleeveDance(q){
  const rise=(a,b)=>{const t=Math.max(0,Math.min(1,(q-a)/(b-a)));return t*t*(3-2*t)}
  const turn=rise(.12,.54)
  const open=rise(.24,.56)*(1-rise(.74,1))
  return {turn,angle:open*1.05-(q<.19?.09*Math.sin(Math.PI*rise(0,.19)):0)}
}
export function wingFlight(q,rest){
  const ease=x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}
  const lift=ease((q-.08)/.5)*(1-ease((rest-.31)/.66))
  const recoil=ease((q-.78)/.21)*(1-ease(rest/.36))
  return {lift,recoil}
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
export function punchReach(index,t){
  const start=index?.365:.135,peak=index?.6:.333
  const x=Math.max(0,Math.min(1,(t-start)/(peak-start)))
  const fade=Math.max(0,Math.min(1,(t-peak)/.104))
  return x*x*(3-2*x)*(1-fade*fade*(3-2*fade))
}
const origins={
  thunderFists:fists[0],duang:[-.19,.412],phone:[-.219,.584],
  basketball:[-.274,.28],scepter:[.287,.766],mic:[-.036,.575],bottle:[-.127,.509],
  ram:[-.041,.706],melon:[-.004,.676],
  card:[.28,.68],eggshell:[0,.88],rake:[.23,.4],
  bamboo:[-.23,.54],horn:[.245,.72],ladle:[0,.49],
  claw:[.2,.46],comb:[0,.906],drill:[0,.62],
  sword:[.431,.114],silk:[.15,.46],halberd:[.19,.44],
  bow:[-.12,.63],talisman:[-.207,.71],scissors:[-.23,.67],
  hoop:[0,.483],glove:[.15,.55],orbit:[0,.56],
  pump:[0,.665],antenna:[0,.64],gramophone:[0,.65],
  buckle:[-.244,.43],pan:[-.027,.845],slate:[-.05,.84],
  clock:[0,.71],keyboard:[.2,.52],rocket:[.09,.83],
  scoop:[0,.8],sickle:[-.13,.52],battery:[-.14,.4],
  skewer:[-.245,.743],teapot:[-.256,.759],pear:[-.236,.51],
  whistle:[0,.617],net:[0,.85],shield:[0,.82],
  mixer:[0,.315],film:[-.265,.583],bell:[0,.71],
  key:[0,.656],weight:[.19,.17],mirror:[.195,.84],
  bulldozer:[-.265,.155],barbell:[.233,.435],stamp:[.117,.856],
  tuningFork:[0,.34],beak:[0,.59],piston:[.175,.403],
  feather:[.275,.51]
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

export function letterPose(q,r=0){
  const step=x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}
  const load=step(q/.23),snap=step((q-.23)/(23/60-.23))
  const toss=snap*(1-step((q-.46)/.54))
  const fall=Math.max(0,(r-.32)/.36)
  return {lean:.115*(load-snap)-.15*toss,wrist:.35*(load-snap)-.18*toss,
    drop:Math.min(1,fall*fall),stamp:Math.sin(Math.PI*step(r/.22))}
}
