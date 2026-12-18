'use strict';
// Definitions used by the loadout book, reward cards, combat and tests.
const VaultData = (() => {
  const arms = [
    ['sword','星芒剑','近战','扇面挥砍，第三击斩出剑气。','每击都迸发剑气。','#ffd05d',.43,36,157],
    ['pike','破阵长枪','近战','直线穿透，枪尖命中额外增伤。','枪尖引爆一圈星火。','#87ffdb',.56,41,238],
    ['hammer','雷霆重锤','近战','砸出环形冲击波，震退身边的怪物。','余震再造成六成伤害。','#ce99ff',.765,67,178],
    ['bow','风语长弓','远程','三箭齐发，近距离可以集中命中。','一次射出五箭。','#aafa83',.54,19,690],
    ['cross','赤羽双弩','远程','高速连射，每五发必定暴击。','每三发必定暴击并穿透。','#ff996b',.174,15,630],
    ['moon','回月飞刃','远程','穿透敌群，折返时可再次命中。','投出一对交错飞刃。','#94cdff',.61,30,590],
    ['fire','陨火法杖','法术','在目标脚下召唤陨石，爆裂灼烧。','额外落下一枚小陨石。','#ff8249',.78,49,660],
    ['frost','霜花法杖','法术','射出冰晶，破碎时冻结周围怪物。','冰晶迸发六枚碎片。','#79f5ff',.56,36,660],
    ['bolt','惊雷魔典','法术','闪电在四名敌人间跳跃。','终点回击首个目标。','#cfabff',.59,30,446],
    ['orbit','星环法轮','召唤','三枚星刃持续环绕，近身释放脉冲。','五枚星刃同时环绕。','#ffdf78',.59,35,165],
    ['lamp','流萤提灯','召唤','两只星灵分头追踪敌人发射光弹。','第三只星灵加入战斗。','#69ffdf',.53,24,695],
    ['vine','荆棘之种','召唤','在猎物身旁种下反复刺击的藤蔓。','藤蔓覆盖更广并缠住敌人。','#b8f575',.86,22,620],
    ['scythe','弦月镰','近战','整圈横扫，将外圈怪物拉向身边。','回旋镰刃再次扫过外圈。','#ca9cff',.61,55,204],
    ['aegis','狮心盾','近战','近身盾击，同时震碎身旁弹幕。','追加震击，每震碎一枚弹幕再反射一颗星弹。','#80cfff',.63,62,175],
    ['fan','朱羽扇','远程','三片羽毛扇形飞出，点燃击中的敌人。','两侧羽毛转向追踪其他敌人。','#ff9752',.69,32,612],
    ['shuriken','海星镖','远程','飞镖会在不同敌人之间弹跳两次。','最后一次命中时分裂出四道光刃。','#68e8c5',.36,26,602],
    ['tide','汐浪宝珠','法术','沿直线涌出三道海浪，将敌人向外推。','海浪会折返，再次造成伤害。','#63defb',.82,33,505],
    ['void','星渊权杖','法术','在敌群中打开引力漩涡，持续吸引并造成伤害。','漩涡消散时爆裂。','#d2a1ff',1.1,29,620],
    ['drake','雷龙蛋','召唤','召唤幼龙，从空中向目标吐出闪电。','闪电额外跳跃两次并点燃目标。','#8abbff',.68,53,655],
    ['hive','蜂后巢','召唤','放出三只追踪蜜蜂，优先围攻同一只怪物。','蜂群命中时散落蜂蜜，减缓敌人。','#ffcd55',.66,21,691],
    ['tesla','雷磁塔','机关','在大黄脚下架设线圈，向附近的敌人放电。','线圈同时攻击两个目标。','#7bdffa',2.3,43,780],
    ['squirrel','发条松鼠','机关','松鼠沿直线滚动，在墙边反弹。','多放出一只反向滚动的松鼠。','#ffce7b',.85,50,710],
    ['walker','银翼机兵','机关','随行机兵轮流从两侧发射穿透光束。','每三次齐射一次双重光束。','#a6edff',.63,50,734],
    ['hourglass','逆时沙漏','机关','在敌人脚下埋下延迟爆发的凝时陷阱。','爆发之前，先冻结陷阱内的敌人。','#dfb4ff',.89,75,599],
    ['kite','乘风纸鸢','机关','风筝在敌人上空掠过，沿途投下连续风刃。','风刃扫过两边更宽的区域。','#8ef6c1',.95,31,679],
    ['drum','醒狮鼓','音律','鼓点震击周围敌人，每第四拍重击。','重拍额外眩晕并产生余震。','#ffa273',.49,38,246],
    ['zither','鸣泉古琴','音律','三根琴弦平行扫过战场，贯穿敌人。','第三次弹奏交叉琴弦。','#75f0e1',.74,31,680],
    ['flute','听竹笛','音律','笛声化为音符，依次追向三个目标。','每个音符命中后会绽开竹叶。','#abf874',.53,16,682],
    ['pipa','飞花琵琶','音律','拨弦向前散射七瓣花雨。','每隔一次弹奏，花瓣会穿透并回旋。','#ff9ed0',.77,21,643],
    ['chime','伏魔铃','音律','在怪物脚下敲响双铃，两次钟声交叠。','末次钟声震散范围内的弹幕并冻结敌人。','#ffde83',.78,37,602]
  ].map(([id,name,group,desc,awaken,color,cd,damage,range],icon)=>({id,name,group,desc,awaken,color,cd,damage,range,icon}));
  const weapons=Object.fromEntries(arms.map(w=>[w.id,w]));
  const schools={
    '锋芒': ['force','swift','crit','reach','echo','opener','finish','cull','brawl','sniper'],
    '连击': ['nova','streak','combo','tempo','rend','volley','crossfire','wrath','precision','flurry'],
    '冰火': ['hail','meteor','ember','icicle','shatter','blaze','wildfire','winter','solstice','permafrost'],
    '雷光': ['lightning','surge','zapper','storm','fork','spark','pulse','gravity','aftershock','lookout'],
    '伙伴': ['spirit','wisp','pack','sunpet','icepet','fox','paw','willow','falcon','swarm'],
    '守护': ['shield','giant','plated','ward','rampart','thorns','bulwark','grit','safety','retaliate'],
    '疗愈': ['leech','dew','drops','tonic','magnet','thrive','sprout','mercy','snack','blossom'],
    '疾行': ['wave','step','longDash','ghoststep','dashfire','dashice','roll','cometDash','quiver','ram'],
    '星能': ['reservoir','focus','siphon','battery','overload','cascade','barrier','starburst','refill','channel'],
    '奇遇': ['scribe','scholar','forge','rest','rations','treasure','scout','lucky','artisan','apex']
  };
  const skillRanks={
    force:['巨力','sword','#ffbd6b','武器和技能伤害 +@%。',10,16,20],
    swift:['疾风','wing','#5bf4ce','武器攻速 +@%。',12,20,25],
    crit:['鹰眼','focus','#ffcf62','暴击率 +@%。',6,10,13],
    reach:['星轨延伸','ring','#99c8ff','攻击范围 +@%。',12,20,26],
    echo:['回响','repeat','#ffe183','每 4 次攻击追加一次 @% 威力的攻击。',48,63,75],
    opener:['破晓','sun','#ffbb66','对满血敌人增伤 @%。',30,43,52],
    finish:['收割','sword','#ffbb66','目标血量低于 30% 时增伤 @%。',26,36,43],
    cull:['狩王','crown','#ffbb66','对精英和首领增伤 @%。',15,22,26],
    brawl:['寸劲','burst','#ffbb66','155 范围内增伤 @%。',16,23,27],
    sniper:['远眺','focus','#ffbb66','距离超过 245 时增伤 @%。',18,25,30],
    nova:['余烬爆发','burst','#ffa565','击败敌人时爆炸，基础伤害 @。',15,23,28],
    streak:['追猎','wind','#ff9c78','连击持续 5 秒，期间移速 +@%。',8,13,16],
    combo:['乘胜','fire','#ff9c78','每次连击增伤 2%，最多 @%。',12,18,22],
    tempo:['快板','music','#ff9c78','每 8 击循环提速，每击攻速 +@%。',3,4,5],
    rend:['破甲','sword','#ff9c78','命中 3 次后，后续伤害提高 @%。',13,19,23],
    volley:['双星','star','#ff9c78','每 3 击追加两枚星弹，每枚 @ 点伤害。',16,21,25],
    crossfire:['交叉火力','focus','#ff9c78','每 5 击交叉射出两箭，每箭 @ 点伤害。',32,42,49],
    wrath:['怒意','fire','#ff9c78','每损失 10% 生命，攻速提高 @%。',3,4,5],
    precision:['致命一击','focus','#ff9c78','暴击伤害提高到 @%。',180,192,200],
    flurry:['连环斩','repeat','#ff9c78','每 6 击横扫近身敌人，造成 @ 点伤害。',65,81,92],
    hail:['冰霜新星','ice','#80eaff','每 4.5 秒冰封身边敌人，造成 @ 点伤害。',26,36,44],
    meteor:['天降星火','fire','#ff9865','每 4 秒降下火陨石，基础伤害 @。',54,70,81],
    ember:['火种','fire','#8edbff','每 4 击点燃目标，每次灼烧 @ 点伤害。',8,12,15],
    icicle:['冰棱','ice','#8edbff','每 @ 秒射出一枚冰棱，命中后范围冻结。',3.4,3,2.7],
    shatter:['碎冰','burst','#8edbff','对冰冻敌人增伤 @%，学习或升级时冰封全场。',25,36,43],
    blaze:['烈焰风暴','fire','#8edbff','每 @ 秒在最强敌人脚下燃起持续火海。',5.6,5,4.6],
    wildfire:['薪火','sun','#8edbff','每击败 4 个敌人留下火圈，每跳 @ 点伤害。',12,16,19],
    winter:['冬眠','ice','#8edbff','开场冻结首波敌人 @ 秒，对首领效果减弱。',1.4,1.9,2.2],
    solstice:['霜焰双生','star','#8edbff','每 @ 秒先烧灼再冰封附近敌人。',6.5,5.8,5.3],
    permafrost:['寒潮','ice','#8edbff','每 @ 秒发出五道穿透冰针。',5.8,5.1,4.6],
    lightning:['连锁电弧','bolt','#cea2ff','每 3 秒闪电弹跳 3 次，每次基础伤害 @。',30,39,46],
    surge:['流星雨','sun','#fbbd78','每 6 秒环射 14 枚穿透星弹，每枚伤害 @。',19,25,29],
    zapper:['霹雳','bolt','#c7afff','每 @ 秒雷击最远的敌人。',2.6,2.2,2],
    storm:['雷池','ring','#c7afff','每 @ 秒生成持续 2 秒的电场。',7,6.2,5.6],
    fork:['双生电弧','bolt','#c7afff','每 5 击分叉闪电，每道基础伤害 @。',24,31,36],
    spark:['静电','star','#c7afff','拾取经验时电击最近敌人，造成 @ 点伤害。',9,12,14],
    pulse:['强光脉冲','burst','#c7afff','每 @ 秒击退身边敌人并清除附近弹幕。',6,5.3,4.8],
    gravity:['引力井','void','#c7afff','每 @ 秒用引力井聚怪并持续造成伤害。',7,6.2,5.7],
    aftershock:['震荡','sun','#c7afff','每 3 次暴击触发余震，造成 @ 点伤害。',24,32,38],
    lookout:['天罚','bolt','#c7afff','每 @ 秒降下五道天雷，优先攻击不同目标。',8,7.1,6.4],
    spirit:['星灵同伴','star','#ffd967','召唤一只星灵，持续发射 @ 点伤害的追踪弹。',15,21,25],
    wisp:['磷火','fire','#fee07a','两团磷火环绕，接触伤害 @ 并点燃。',18,24,28],
    pack:['群星','star','#fee07a','每 @ 秒在三个敌人头顶落下星芒。',5,4.4,4],
    sunpet:['日耀','sun','#fee07a','光灵每 @ 秒发射一道贯穿光束。',6,5.3,4.8],
    icepet:['雪团','ice','#fee07a','雪灵每 @ 秒冰冻最近的敌人。',4.8,4.2,3.8],
    fox:['狐影','wing','#fee07a','每 @ 秒放出一个往返穿透的幻影。',6,5.3,4.8],
    paw:['爪印','paw','#fee07a','冲刺结束时撕出三道爪痕，每道伤害 @。',20,26,31],
    willow:['藤灵','thorn','#fee07a','每 @ 秒召唤荆棘缠住最强敌人。',6,5.3,4.8],
    falcon:['猎隼','wing','#fee07a','每 @ 秒扑击生命最低的敌人。',3.6,3.2,2.9],
    swarm:['蜂群','hive','#fee07a','每 @ 秒放出六只追踪蜜蜂。',6,5.3,4.8],
    shield:['水晶屏障','shield','#89eeff','护盾抵挡一次伤害，破裂后 @ 秒再生。',12,10,8.5],
    giant:['巨人之心','heart','#ff8d95','累计增加 @ 点生命上限，提升时恢复新增量。',15,25,32],
    plated:['铁皮','shield','#78d4ff','每次受伤减少 @ 点，至少受到 1 点伤害。',1,2,3],
    ward:['风墙','wind','#78d4ff','敌方飞行弹幕减速 @%。',14,21,25],
    rampart:['据守','shield','#78d4ff','站定 0.6 秒后减伤 @%。',18,26,31],
    thorns:['刺甲','thorn','#78d4ff','受伤时发射八枚尖刺，每枚伤害 @。',36,47,55],
    bulwark:['避险','shield','#78d4ff','每层前 2 次受伤减免 @%。',30,42,50],
    grit:['坚忍','heart','#78d4ff','受伤后无敌时间延长 @ 秒。',0.22,0.34,0.43],
    safety:['护命符','ring','#78d4ff','本局仅一次，致命伤后恢复 @% 生命。',27,36,42],
    retaliate:['逆鳞','ice','#78d4ff','受伤时清除附近弹幕并冰冻敌人 @ 秒。',1.1,1.5,1.8],
    leech:['生命汲取','heart','#ff899c','每击败 6 个敌人恢复 @ 点生命。',4,6,7],
    dew:['春雨','drop','#84eaa5','战斗中每 7 秒恢复 @ 点生命。',4,6,7],
    drops:['采药','drop','#84eaa5','普通怪药水掉落率增加 @%。',3,5,6],
    tonic:['浓缩药剂','heart','#84eaa5','药水恢复量提升到 @ 点。',21,25,28],
    magnet:['拾荒','ring','#84eaa5','吸取距离至少 @，再叠加拾取属性。',340,430,500],
    thrive:['茁壮','thorn','#84eaa5','升级增加 2 点上限，额外恢复 @ 点生命。',3,5,6],
    sprout:['生根','thorn','#84eaa5','站定每 2 秒恢复 @ 点生命。',2,3,4],
    mercy:['苦尽甘来','heart','#84eaa5','低于 30% 生命时恢复 @ 点，冷却 20 秒。',17,23,27],
    snack:['战地口粮','paw','#84eaa5','击败精英或首领后恢复 @ 点生命。',10,14,17],
    blossom:['药花','burst','#84eaa5','拾取药水时引爆治疗之花，伤害 @。',60,80,93],
    wave:['破风步','wind','#91ffdb','冲刺沿途留下裂隙，每道伤害 @。',12,17,21],
    step:['幻影步','boot','#99f4dd','移速增加 8%，冲刺冷却缩短 @%。',12,19,24],
    longDash:['凌波','wing','#79f1dc','冲刺距离增加 @%。',18,28,35],
    ghoststep:['踏影','boot','#79f1dc','冲刺无敌时间至少 @ 秒。',0.56,0.68,0.77],
    dashfire:['火径','fire','#79f1dc','冲刺起点留下火圈，每跳 @ 点伤害。',12,17,20],
    dashice:['冰履','ice','#79f1dc','冲刺落地冰封附近敌人，伤害 @。',34,46,54],
    roll:['翻滚','repeat','#79f1dc','每击败 @ 个敌人重置冲刺冷却。',6,5,4],
    cometDash:['流光','star','#79f1dc','冲刺时清除沿途 @ 范围内的弹幕。',65,81,92],
    quiver:['踏风','wind','#79f1dc','冲刺后 2 秒内攻速 +@%。',20,29,35],
    ram:['铁头功','burst','#79f1dc','冲刺撞伤并击退敌人，伤害 @。',55,73,85],
    reservoir:['蓄势','ring','#e4b3ff','每层入场额外获得 @ 点能量。',18,25,30],
    focus:['冥想','sun','#e4b3ff','每秒自然回能提升到 @ 点。',4.6,5.3,5.8],
    siphon:['汲能','bolt','#e4b3ff','每次击败敌人额外获得 @ 点能量。',1,1.5,1.8],
    battery:['回路','dash','#e4b3ff','每次冲刺获得 @ 点能量。',4,6,7],
    overload:['过载','bolt','#e4b3ff','释放绝技期间增伤 @%。',20,29,35],
    cascade:['星瀑','star','#e4b3ff','施放绝技时环射 16 枚星弹，伤害 @。',35,46,54],
    barrier:['星衣','shield','#e4b3ff','释放绝技后至少无敌 @ 秒。',1,1.4,1.7],
    starburst:['终曲','burst','#e4b3ff','绝技结束时造成大范围星爆，伤害 @。',92,121,142],
    refill:['余能','repeat','#e4b3ff','绝技结束后返还 @ 点能量。',13,19,23],
    channel:['星泉','drop','#e4b3ff','释放绝技时恢复 @ 点生命。',7,10,12],
    scribe:['抄写员','book','#ffd989','本次增加 @ 次换牌，持有上限 9 次。',2,3,4],
    scholar:['博学','book','#ffd989','每拾取 @ 颗经验结晶，额外获得 2 点经验。',7,6,5],
    forge:['锻造','sword','#ffd989','换武器时武器增幅 +@%，最多 6 次。',4,6,7],
    rest:['休养','heart','#ffd989','休整时补满能量，上限额外增加 @ 点。',3,5,6],
    rations:['整备','paw','#ffd989','清场后多恢复 @ 点生命。',5,7,9],
    treasure:['满载','ring','#ffd989','每个已装备的部位提供 @% 增伤。',4,6,7],
    scout:['探路者','focus','#ffd989','完成试炼再得 1 次换牌，恢复 @ 点生命。',10,15,19],
    lucky:['开门红','sun','#ffd989','每层前 @ 次武器出手必定暴击。',1,2,3],
    artisan:['匠心','gear','#ffd989','更换装备时攻速增幅 +@%，最多 8 次。',2,3,4],
    apex:['登峰','crown','#ffd989','每击败一位首领增伤 @%，最多计 5 位。',4,6,7]
  };
  const skills={};
  for(const [group,list] of Object.entries(schools))for(const key of list){
    const [name,sym,color,desc,v]=skillRanks[key];skills[key]=[name,desc.replace('@',v),sym,color,3,group];
  }
  const arts={
    '近战':{name:'星刃旋风',sym:'wind',color:'#ffd674',duration:2.2,desc:'带着旋风移动，连续斩击身边的敌人，扫除附近的弹幕。'},
    '远程':{name:'彗星连射',sym:'focus',color:'#9affbe',duration:1.9,desc:'锁定敌人，连续放出 12 枚自动追踪的彗星。'},
    '法术':{name:'极寒星落',sym:'ice',color:'#92ecff',duration:2.1,desc:'清除全场弹幕，冻结敌群，随后落下两波冰星。'},
    '召唤':{name:'星灵巡游',sym:'star',color:'#ffe798',duration:4.2,desc:'唤来四只星灵，环绕你发射七轮追踪光弹。'},
    '机关':{name:'千机阵',sym:'gear',color:'#7ee2ff',duration:3.2,desc:'部署三台雷磁塔，持续锁定敌人并释放电弧。'},
    '音律':{name:'万籁和鸣',sym:'music',color:'#ffabd9',duration:3.2,desc:'奏响四段音波，伤害全场，震散身旁弹幕，末拍冻结敌人。'}
  };
  const trials={
    lantern:{name:'点亮星灯',hint:'触碰三盏星灯',reward:'武器伤害 +15%',color:'#ffe182',sym:'sun'},
    chase:{name:'追逐宝箱',hint:'追上移动的金宝箱',reward:'攻击速度 +12%',color:'#ffc375',sym:'wing'},
    guard:{name:'守住法阵',hint:'在法阵内累计停留 3 秒',reward:'生命上限 +20，恢复 30 点',color:'#75f8eb',sym:'shield'}
  };
  const slots={body:'护甲',feet:'战靴',charm:'饰品'};
  const gear={
    rose:['荆棘甲','body','受到伤害时反击周围敌人。','thorn','#b5f483'],
    shell:['玄铁战甲','body','受到的伤害降低 25%。','shield','#b5cbff'],
    soul:['不死鸟斗篷','body','本局首次倒下时，以半血复生。','fire','#ff9a67'],
    dew:['晨露法袍','body','每 8 秒恢复 4 点生命。','drop','#82eee2'],
    flash:['跃迁靴','feet','冲刺冷却缩短 35%，无敌延长。','wind','#acbeff'],
    breeze:['风行长靴','feet','移动速度增加 24%，吸取距离翻倍。','wing','#75f0aa'],
    ember:['余烬短靴','feet','移动时在身后留下火焰。','fire','#ff916a'],
    snow:['冬夜之靴','feet','每次冲刺结束都释放一道冰环。','ice','#80eaff'],
    ruby:['赤星指环','charm','暴击率增加 12%。','ring','#ff889b'],
    sun:['日冕护符','charm','对精英和首领伤害增幅 +22%。','sun','#ffe57f'],
    fang:['狼牙项链','charm','攻速增幅 +16%。','bolt','#ffc074'],
    prism:['棱镜之心','charm','通用伤害增幅 +12%。','star','#d6a5ff']
  };
  const foes = {
    slime:['苔球',1,29,57,16,9,'#a2ef67'],
    bat:['紫翼蝠',2,21,100,13,8,'#bd86ef'],
    beetle:['撞角虫',3,65,58,20,13,'#8699ea'],
    imp:['焰术士',4,39,59,15,10,'#ff8648'],
    ghost:['霜灵',5,35,76,15,9,'#86eadd'],
    cap:['毒伞菇',12,45,47,17,10,'#ff9466'],
    sting:['砂钳蝎',13,56,67,18,12,'#ffcb7f'],
    eye:['洞察之眼',14,34,73,16,10,'#df92ff'],
    guard:['发条卫兵',15,73,47,19,13,'#e7b078'],
    snake:['青鳞蛇',16,32,84,13,9,'#a3ef6f'],
    crab:['礁盾蟹',18,72,47,21,13,'#60dde6','横移接近，合拢双钳时减伤。'],
    bee:['蜜针蜂',19,25,107,13,7,'#ffd769','盘旋后沿直线疾刺。'],
    hare:['星斑兔',20,31,86,15,8,'#ff9ecd','跃起后落向你刚才的位置。'],
    mimic:['贪财宝箱',21,75,51,20,14,'#ffc079','靠近后猛扑，击败必掉药水。'],
    skull:['飞颅',22,42,62,16,9,'#c1ffa0','绕到侧翼，打出两道交错的鬼火。'],
    hog:['针背团',23,50,57,17,10,'#dcdf69','每次停顿时朝四周射出尖刺。'],
    jelly:['泡泡水母',24,33,52,17,8,'#e294ff','留下逐渐苏醒的水泡，绕开它的轨迹。'],
    panda:['赤尾游侠',25,42,96,16,10,'#ffac81','贴身兜圈，向前方投出三道飞叶。'],
    giant:['搬山兽',26,100,38,24,15,'#8ac7ec','朝脚下投掷巨石，移动避开落点。'],
    sage:['雪羽学徒',27,42,51,16,8,'#b9deff','两侧扇形冰羽之间有空隙。'],
    bloom:['日轮花',28,48,35,18,7,'#fada63','为附近负伤的同伴回血，优先解决。'],
    wolf:['闪电狼',29,55,105,19,11,'#87adff','远处蓄力，冲锋时拖出雷痕。'],
    worm:['钻沙虫',30,61,54,18,12,'#fbba65','钻地后从沙圈破土而出。'],
    sprite:['星粉蝶',31,30,74,14,8,'#ff95dd','向同伴施加短暂的紫色护盾。'],
    mare:['夜骥',32,65,90,20,12,'#c7a0ff','沿斜线奔跑，身后留下暗焰。'],
    clock:['闹铃怪',33,44,65,16,9,'#ffcf77','敲响警报，加速附近同伴。'],
    pot:['涌泉壶',34,49,46,17,9,'#69e6d9','丢出减速水潭，中心有伤害。'],
    lantern:['赤灯妖',35,32,77,15,9,'#ff795c','被击败后会在原地延迟爆开。'],
    golem:['冰棱傀儡',36,89,42,22,14,'#83efff','砸出呈十字交叉的两道冰痕。'],
    drummer:['震鼓小鬼',37,52,67,18,11,'#ff9764','鼓点依次震击内圈和外圈。'],
    king:['黯星大王',6,3550,61,48,18,'#d392ff'],
    turtle:['熔岩巨甲',9,3620,48,49,19,'#ffa067'],
    owl:['极夜雪鸮',10,3080,78,43,16,'#99e5ff'],
    treant:['万年树王',38,3560,41,50,18,'#a5f784'],
    emperor:['金钳蟹皇',39,3520,58,50,19,'#ffac69'],
    oracle:['千面牌师',40,3250,64,43,16,'#e4adff'],
    dragon:['机关苍龙',41,3690,57,48,18,'#ffc26e'],
    phoenix:['燎原朱雀',42,3250,79,47,17,'#ff8462'],
    kraken:['深海潮主',43,3620,45,50,19,'#65f1e6'],
    lion:['星穹狮王',44,3690,66,49,19,'#a4bdff']
  };
  const areas = {
    garden:['苔光庭院','毒蕈喷发前，离开脚下的绿圈。','slime bat cap snake bloom','#82e493','ruins',0],
    forge:['熔火工坊','留意火星，躲开连落的熔岩。','imp slime beetle lantern giant','#ff9355','forge',0],
    lake:['碎冰回廊','横穿冰道，避开成排冰锥。','ghost bat sage golem hare','#92eaff','ice',0],
    bridge:['断月栈桥','落石封住两侧，穿过中间的窄道。','beetle panda sting ghost hog','#ffdb8e','bridge',0],
    dune:['流沙宝库','避开流沙中心，以免被拖入。','sting snake worm mimic bat','#e8bd6d','dune',0],
    gear:['钟摆密室','跟着旋转的光束移动，或冲刺穿过。','guard clock eye beetle drummer','#ffc566','gear',0],
    grove:['荆棘密林','荆棘成排生长，从缺口脱身。','snake cap hog bloom wolf','#c3f082','grove',0],
    storm:['鸣雷祭坛','雷电交叉落下，提前离开亮线。','eye ghost skull wolf bee','#c6a3ff','storm',0],
    reef:['珊瑚遗迹','浪潮从侧面扑来，穿过水泡之间的空档。','crab jelly pot sting slime','#74edff','reef',0],
    wax:['琥珀蜂巢','蜜蜡先在周围凝结，最后落向中心。','bee bloom hog golem cap','#ffcb69','wax',0],
    bamboo:['月下竹林','躲开轮流落下的两排斜向竹影。','hare panda snake wolf pot','#90ffbc','bamboo',0],
    archive:['禁书高阁','避开两端交错扫过的魔法书页。','skull eye bat mimic sprite','#da9aff','archive',0],
    astral:['星河观台','陨星沿星轨次第落下，向侧面避让。','mare eye sage skull hare','#a4bcff','astral',0],
    feast:['灯火长街','烟花点燃后向外炸开，留意两轮落点。','lantern panda imp drummer clock','#ff9c80','feast',0],
    marsh:['夜萤沼泽','沼气从池心扩散，穿过圈内可躲避。','jelly snake cap worm pot','#7ae8a4','marsh',0],
    chapel:['琉璃圣堂','光束组成网格，尽快移动到空格里。','sprite guard giant golem sage','#ffdf94','chapel',0],
    king:['暗星王座','避开扩散星环和王冠落击。','slime bat','#d494ff','king',0],
    turtle:['焦土之心','侧移避开冲锋，远离连环爆裂。','imp beetle','#ff9764','forge',-9],
    owl:['永冻之巅','穿过扇形冰羽间隙，小心寒霜锁定。','ghost bat','#92ecff','ice',12],
    treant:['古树之心','根系从周围向内合拢，先离开包围圈。','hog snake','#a5f784','grove',15],
    emperor:['沉船王庭','蟹钳夹击后会朝两侧突进。','crab jelly','#ffac69','reef',-12],
    oracle:['命运牌桌','预判扇形牌阵和交叉切线的间隙。','skull eye','#e4adff','archive',9],
    dragon:['齿轮天穹','追着龙翼的旋转光线跑，躲开俯冲。','clock guard','#ffc26e','gear',-16],
    phoenix:['落日祭台','远离连绵的火羽，在火环内部躲避。','lantern imp','#ff8462','feast',-15],
    kraken:['深渊潮眼','躲开牵引漩涡和浮出水面的触腕。','pot jelly','#65f1e6','reef',33],
    lion:['寂静星宫','沿着空档穿过星雨，避开狮王的彗星冲锋。','mare wolf','#a4bdff','astral',10]
  };
  const bosses=Object.keys(areas).filter(k=>Object.hasOwn(foes,k)),stages=Object.keys(areas).filter(k=>!bosses.includes(k));
  const monsters=Object.keys(foes).filter(k=>!bosses.includes(k));
  const clues={slime:'一跳一停地追赶，拉开距离。',bat:'左右摇摆着向前飞，提前换方向。',beetle:'红线亮起后直线冲锋。',imp:'绕到侧面，定期朝你发射火球。',ghost:'忽快忽慢地接近，注意它的加速。',cap:'靠近后朝四周放出毒雾。',sting:'短暂蓄力，然后沿直线突刺。',eye:'视线锁定后放出贯通场地的射线。',guard:'保持距离并向五个方向射击。',snake:'曲线追击，突然加速。'};
  for(const [id,tip] of Object.entries(clues))foes[id][7]=tip;
  for(const id of bosses)foes[id][7]=areas[id][1];
  const affixes={
    rush:['疾行','敌人移速提高 15%'], meteor:['星雨','天上会落下陨石'], guards:['铁壁','部分怪物自带短时护盾'],
    malice:['余烬','部分怪物倒下时留下火圈'], mist:['迷雾','敌人更快从雾中现身'], arrows:['飞星','场地边缘会射入星弹']
  };
  const groups=Object.keys(arts);
  function atlas(index,isWeapon=false){
    if(isWeapon&&index<12)return ['weapons',index,4];
    if(!isWeapon&&index===0)return ['dahuang',0,1];
    const i=isWeapon?index-12:index, sheets=isWeapon?['relics','music']:['cast','monsters','wilds','haunts','lords'];
    return [sheets[Math.floor(i/9)],i%9,3];
  }
  const goal=10;
  const difficulties=[
    {name:'普通',desc:'第 2 层起出现精英，每 5 层迎战首领。',color:'#78e9cd',hp:1,speed:1,hurt:1,tempo:1,shot:1,grace:.8},
    {name:'险境',desc:'首层就有精英，第 3 层起落石会预判你的走位。',color:'#ffd278',hp:1.19,speed:1.09,hurt:1.16,tempo:.94,shot:1.09,grace:.75},
    {name:'噩梦',desc:'双精英齐射、追踪光束，首领会加速召唤援军。',color:'#ff9276',hp:1.34,speed:1.16,hurt:1.3,tempo:.87,shot:1.16,grace:.71},
    {name:'炼狱',desc:'异变、交叉射线和冲击环，首领从第二阶段开战。',color:'#e7a3ff',hp:1.55,speed:1.25,hurt:1.52,tempo:.78,shot:1.26,grace:.64}
  ];
  const rewards={heart:'恢复 32 点生命',power:'武器伤害 +12%',life:'生命上限 +15',skill:'成长点 +1，立即选卡',speed:'攻击速度 +10%'};
  return {arms,weapons,skills,skillRanks,slots,gear,foes,areas,stages,bosses,rewards,arts,trials,groups,monsters,schools,atlas,goal,affixes,difficulties};
})();
if(typeof module!=='undefined') module.exports=VaultData;
