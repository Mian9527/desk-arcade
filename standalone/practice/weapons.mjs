// 表中序号只用于选取模型和动作，不进入战斗状态与存档。
const catalog = [
  // 握持模型、飞行模型（空串为近战）、武器名、招式名、高光色、出手说明
  ['basketball','basketball','橙皮篮球','掌心直投','#ff923e','手掌向前一送，篮球直接离手飞向对手。'],
  ['scepter','egg','鸡冠权杖','御赐金蛋','#ffc940','抛出杖顶的金蛋，金蛋划弧飞向对手，命中后碎开。'],
  ['mic','wave','赛博话筒','高音破场','#59edff','面罩音谱跳动，麦头亮起，三圈声波迎面展开。'],
  ['thunderFists','','紫电双拳','左右开弓','#7135ac','双拳蓄起深紫电光，左右交替挥出两道电弧。'],
  ['phone','phone','小米手机','飞来一机','#ff6900','把手里的小米手机旋转掷出，砸中一名对手。'],
  ['bottle','note','传声瓶','瓶口哼唱','#ff8fce','从瓶口吹出一枚音符。'],
  ['melon','melon','保熟瓜瓣','飞瓜问价','#ff5771','扬手把瓜瓣甩向对手。'],
  ['fiddle','string','草原马头琴','长调穿云','#f5bd60','拉响琴弦，弦音向外荡开。'],
  ['ladder','','片场折梯','横梯拦路','#ffad4d','横抡折梯，借梯身扫过身前。'],
  ['card','','罚下红牌','当面亮牌','#ff424a','竖起红牌，朝对手拍去。'],
  ['eggshell','','蛋壳锤','破壳重击','#fff4ab','抬起蛋锤，朝脚前砸下。'],
  ['rake','','长柄训练拍','禁区横扫','#ff9936','收紧长柄，用拍面扫向对手。'],
  ['bamboo','','青竹棍','竹节点穴','#9bd957','稳住棍尾，用竹尖向前点刺。'],
  ['horn','shout','片场喇叭','明天再拍','#eac481','对准喇叭口，喊出一记气浪。'],
  ['ladle','droplet','温泉水瓢','温水送客','#59dfff','舀水翻腕，泼出一滴温泉水。'],
  ['claw','','电音大钳','卡点合钳','#ff5b5f','大钳前探，踩准节拍夹击。'],
  ['comb','','尖齿分发梳','逆毛倒梳','#ffbd6c','从下向上挑起一排梳齿。'],
  ['drill','','机甲螺旋钻','钻头突进','#4ddafb','钻头旋转，朝正前方突刺。'],
  ['sword','sword','御球飞剑','剑指前场','#84f2ff','肩后剑光亮起，飞剑直奔目标。'],
  ['silk','petal','牡丹宫扇','落英起舞','#ff86be','翻开扇面，扇出花瓣。'],
  ['halberd','','虎牢长戟','横戟封门','#ffc151','长戟侧收，横扫身前。'],
  ['bow','arrow','缎带蝴蝶弓','双结穿心','#ff6acc','张弓放弦，射出缎带箭。'],
  ['talisman','talisman','流年黄符','掐时飞符','#ffd362','竖起黄符，朝对手掷出。'],
  ['scissors','','剪片大剪','拦腰剪断','#baa6ff','剪锋前送，贴身合刃。'],
  ['hoop','streetball','街头篮圈','街角抛投','#ff773d','双手向前送出街球。'],
  ['glove','','红皮拳套','节拍勾拳','#ff4657','压低拳套，向上勾起。'],
  ['orbit','orbit','双环时空球','星环投射','#94e8ff','胸前星环转动，时空球向外飞出。'],
  ['pump','','补气筒','一筒到底','#ff8741','抽回筒杆，再向前压到底。'],
  ['antenna','static','雪花天线','杂波插播','#9fdefe','天线一抖，杂波脱离顶端。'],
  ['gramophone','vinyl','点歌留声机','黑胶飞盘','#ffce42','从留声机里弹出旋转唱片。'],
  ['buckle','','背带扣盾','扣盾冲撞','#7fd6ff','贴身架盾，迎面顶撞。'],
  ['pan','drumstick','盒饭炒锅','颠锅加餐','#ffb03c','压锅再挑起，抛出鸡腿。'],
  ['slate','film','金边场记板','开拍甩片','#ffd975','合板开拍，甩出一截胶片。'],
  ['clock','hand','分秒指针','指针离盘','#8ae5ff','指针转向，从表盘飞出。'],
  ['keyboard','','弹幕键盘','全键拍下','#ad86ff','举高键盘，用整排按键拍下。'],
  ['rocket','comet','星际火箭','彗尾发射','#84faff','火箭对准目标，射出彗星。'],
  ['scoop','grain','丰收米铲','一铲开饭','#ffe353','米铲翻起，抛出金色谷粒。'],
  ['sickle','','影爪弯镰','猫爪回勾','#de8bff','探出镰尖，向内回勾。'],
  ['battery','bolt','外接电瓶','接线放电','#58edff','电极对准目标，甩出闪电。'],
  ['skewer','skewer','炭烤面筋串','趁热上串','#ff9f37','扬手送出一串烤面筋。'],
  ['teapot','','沸腾茶壶','壶嘴顶撞','#6bf0d3','壶嘴前探，贴身顶向对手。'],
  ['pear','','大力梨锤','全梨以赴','#d5f959','梨身蓄力，拳套借势重砸。'],
  // 首领按 boss 排列，头像表里的 42–44 号首领排在最前。
  ['whistle','penalty','裁判黑哨','吹哨判罚','#ff5651','一声哨响，罚牌飞向对手。'],
  ['net','rim','吞噬球网','套圈出手','#ff9855','甩开球网，掷出篮圈。'],
  ['shield','shell','护巢大盾','碎壳警告','#fbda72','晃动蛋壳，弹出碎蛋壳。'],
  ['mixer','pulse','失控调音台','爆音推杆','#fb7cfa','推高音量，发出脉冲。'],
  ['film','','胶片刀','裁掉镜头','#ff776b','用刀锋切过眼前的镜头。'],
  ['bell','bell','贪睡闹铃','闹铃离座','#ffb760','一晃闹钟，铃铛弹出。'],
  ['key','key','巨型回车键','键帽发射','#ae92ff','按下回车，弹飞键帽。'],
  ['weight','','百吨砝码','重压禁区','#a9cced','举起砝码，垂直砸下。'],
  ['mirror','star','平行星镜','镜中摘星','#86f2ff','旋转镜面，射出一颗星。'],
  ['bulldozer','brick','拆迁铲斗','扬铲飞砖','#ffb433','铲斗一翻，砖块腾空。'],
  ['barbell','','训练哑铃','借力横抡','#c7fc72','双臂带动哑铃，横扫身前。'],
  ['stamp','paper','返工印章','退稿重来','#ff7258','落印退稿，纸张飞向对手。'],
  ['tuningFork','staffNote','金边音叉','音符跳格','#70ffe3','音叉连点两下，一枚音符跳着谱线飞出。'],
  ['beak','','雏鸡尖喙','探头轻啄','#ffb32f','向前探头，用尖喙快啄。'],
  ['piston','','机甲活塞','活塞猛冲','#71eaff','压缩活塞，再直线推出。'],
  ['feather','','绒羽短剑','飞羽突刺','#fff096','羽尖一抬，朝前刺出。'],
]

// 原画已有出手部位。坐标相对于立牌高度，从底座中心向右、向上量，红蓝双方不镜像印刷稿。
export const fists=Object.freeze([Object.freeze([-.244,.527]),Object.freeze([.234,.42])])
// 两次挥击共用普攻时间轴，第二拳在正式命中帧到达。
export function punchReach(index,t){
  const start=index?.365:.135,peak=index?.6:.333
  const x=Math.max(0,Math.min(1,(t-start)/(peak-start)))
  const fade=Math.max(0,Math.min(1,(t-peak)/.104))
  return x*x*(3-2*x)*(1-fade*fade*(3-2*fade))
}
const origins={
  thunderFists:fists[0],phone:[-.219,.584],
  basketball:[-.274,.28],scepter:[.287,.766],mic:[-.036,.575],bottle:[0,.925],
  melon:[.215,.61],claw:[.244,.42],sword:[-.228,.807],hoop:[0,.4],glove:[.17,.5],
  orbit:[0,.468],antenna:[0,.81],slate:[-.05,.84],clock:[0,.71],
  battery:[-.29,.636],skewer:[-.287,.695],teapot:[-.305,.735],pear:[-.276,.492],
  whistle:[0,.487],net:[0,.79],shield:[0,.45],mixer:[0,.326],bell:[0,.882],
  barbell:[.233,.435],beak:[0,.59],piston:[.175,.403],feather:[.275,.51]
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
