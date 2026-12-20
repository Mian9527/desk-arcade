'use strict';
(function(root) {
  // Every incident has a safe passage plus two offers. Costs are paid before
  // dealing, rewards only on arrival. A sequel occupies one port on the next map.
  const relics={
    lens:['灯塔透镜','每段首回合多抽 1 张','lens'],
    compass:['潮汐罗盘','每段换牌免燃料','compass'],
    keel:['鲸骨舵','破防时免疫灾害附加效果','whale'],
    bell:['领航铜钟','每回合首张零费牌额外加 2 护盾','bell'],
    valve:['恒压阀','每段第二回合蒸汽 +2','valve'],
    seal:['商会金印','带 4 箱以上出航，首回合护盾 +4','seal'],
    plume:['长风尾羽','每回合第 3 张牌额外前进 3 海里','feather'],
    drum:['回声鼓','每回合首次打出 2 费牌，返还 1 蒸汽','drum']
  };
  const stories={};
  function story(key,art,name,text,order,deal,kind='open') {
    stories[key]={key,art,name,text,kind,choices:[
      {name:'沿航标前行',icon:'sail'},order,deal
    ]};
  }
  story('calf','whale','缠网的幼鲸','一尾幼鲸拖着断网游向礁岸。母鲸的歌声越来越近，船底也跟着发颤。',
    {name:'护住幼鲸',extra:4,goal:'clean',prize:{rep:2,relic:'keel',next:'choir'}},
    {name:'放出引航艇',oil:1,extra:-3,prize:{gold:6}});
  story('lamp','tower','失明的灯塔','雾塔熄了三夜。守灯人挥着煤油灯，指向海面一串随时会灭的浮标。',
    {name:'逐盏点亮',extra:3,goal:'combo',prize:{gold:22,next:'beacon'}},
    {name:'借出燃料',oil:2,shield:4,prize:{relic:'lens'}});
  story('mail','mail','蓝封急信','一只信鸥落上栏杆。信封上只有三个字，赶潮前。远处的吊桥正在升起。',
    {name:'赶在闭桥前',goal:'rush',prize:{gold:16,rep:1,next:'wedding'}},
    {name:'买下飞邮图',cost:8,extra:-4,draw:1});
  story('wreck','wreck','沉船里的钟声','船钟从水下敲了三响。潜水员说，最后一间气室里一定还有人。',
    {name:'搭救潜水队',extra:4,goal:'wall',prize:{rep:2,next:'diver'}},
    {name:'网起铜件',extra:2,prize:{gold:16}});
  story('fox','kite','白狐滑翔艇','一架缀着白尾的滑翔艇正被追赶。飞行员打出旗语，借你们的烟幕一用！',
    {name:'藏住航迹',extra:2,threat:1,prize:{rep:1,relic:'plume',next:'race'}},
    {name:'买一枚风标',cost:6,steam:1,extra:-1});
  story('brass','market','黄铜夜市','货船围成一座漂浮的市集。戴铜面具的商人想找一艘能装下巡演团的船。',
    {name:'捎上剧团',space:2,extra:3,prize:{gold:24,next:'show'}},
    {name:'请商贩领航',cost:6,extra:-3,shield:2});

  story('forge','tower','火山铸造厂','海水在船壳上结成白盐。锻工说，只有顶住热浪的铆钉才值得打上钢印。',
    {name:'试验新钢板',goal:'wall',threat:1,prize:{gold:12,relic:'drum'}},
    {name:'趁热补船',cost:6,repair:4,extra:1});
  story('relay','kite','空中接力','小艇接二连三掠过甲板。水手们打赌，你能不能一次接完所有信标。',
    {name:'接力夺旗',goal:'combo',extra:2,prize:{rep:1,relic:'bell'}},
    {name:'搭一程尾风',extra:-5,threat:1});
  story('porcelain','market','薄如蝉翼','商人端出一盏近乎透明的茶杯。哪怕只是浪头拍过甲板，都可能让它开裂。',
    {name:'承运薄胎瓷',goal:'clean',space:1,prize:{gold:32,rep:1}},
    {name:'雇一队护卫',cost:9,shield:6});
  story('thermal','whale','赤潮温泉','暖水涌起，红鳍鱼群在船尾跳跃。趁水汽足，还能让锅炉再转快几圈。',
    {name:'压过喷泉带',goal:'burst',extra:2,prize:{gold:15,relic:'valve'}},
    {name:'灌满汽缸',extra:2,steam:2,draw:1});
  story('vault','wreck','开裂的金库','一艘运金船搁浅在退潮的浅滩上。金库的门一开，警报也会响彻整片海湾。',
    {name:'撬开金库',extra:5,threat:2,prize:{gold:46}},
    {name:'交还船主',extra:3,prize:{rep:1}});
  story('press','mail','头版招募','报社的摄影师想站在船首，拍下你劈开白浪的一刻。冲得越远，稿费越高。',
    {name:'一镜到底',goal:'burst',prize:{gold:18,rep:1}},
    {name:'换取海况简报',cost:5,draw:2});
  story('convoy','market','失散的商船','商船队被浓雾冲散。领队认得市集的气味，只跟着货色丰富的船走。',
    {name:'升起商会旗',variety:3,extra:3,prize:{gold:14,relic:'seal'}},
    {name:'靠近借火',extra:1,prize:{fuel:2}});
  story('echo','tower','回音峡谷','汽笛一响，峭壁把声音送回船舱。领航员用回声标出一条窄得惊人的水道。',
    {name:'穿过回音门',goal:'rush',extra:-2,threat:2,prize:{relic:'compass',rep:1}},
    {name:'绕行旧水道',extra:4,threat:-1});
  story('net','whale','发光的渔网','蓝光像星星一样绕着船游动。老渔人请你把夜光鱼赶进他刚补好的网。',
    {name:'合拢鱼群',goal:'combo',extra:3,prize:{gold:20,fuel:3}},
    {name:'顺着蓝光走',oil:1,extra:-5});
  story('barrel','wreck','漂流油桶','浮标外飘来一排油桶。轮机长敲了敲桶壁，里面还有不少好煤油。',
    {name:'逐桶拖回',extra:4,prize:{fuel:4,gold:12}},
    {name:'接入副油路',threat:1,steam:2});
  story('toll','market','浮桥过路费','浮桥横在海峡中央。桥头的税吏瞥了一眼货舱，指了指水下的旧闸门。',
    {name:'闯过旧闸',goal:'wall',extra:-2,threat:2,prize:{gold:26}},
    {name:'付费开桥',cost:12,extra:-6});
  story('ferry','mail','岛校的最后一课','毕业生想看一次真正的远洋航行。校长拜托你把孩子们平安带到下一港。',
    {name:'让孩子们登船',space:1,goal:'clean',prize:{rep:2,relic:'lens'}},
    {name:'赠送练习图',cost:8,prize:{rep:1}});
  story('ring','kite','风筝擂台','两艘竞速船拉起一串彩旗。只要擦过最远的那只风筝，就算赢。',
    {name:'压上赌注',cost:10,goal:'burst',prize:{gold:40,relic:'plume'}},
    {name:'跟船试跑',extra:-3,draw:1,threat:1});
  story('pilot','tower','老舵手的赌约','白胡子舵手放下茶杯。若赶得上潮头，他就把从不离身的罗盘送你。',
    {name:'接受挑战',goal:'rush',extra:1,prize:{gold:10,relic:'compass'}},
    {name:'买一张私图',cost:7,threat:-1});
  story('garden','market','海上花圃','空中花园正往海面坠落。园丁急着给名贵的夜兰找个能避风的角落。',
    {name:'腾出花房',space:2,goal:'clean',prize:{gold:28,relic:'seal'}},
    {name:'借来防风网',cost:5,shield:4});
  story('ice','whale','流冰上的歌者','一群歌者坐在冰山上，敲着鲸骨唱歌。冰面上有一道裂缝正在变宽。',
    {name:'冲开冰面',goal:'wall',extra:3,prize:{fuel:2,relic:'keel'}},
    {name:'趁裂缝穿行',oil:1,extra:-4,shield:1});
  story('auction','wreck','海床拍卖会','打捞行要拍卖一只密封铜箱。为了证明货真价实，卖家愿意陪你下潜。',
    {name:'潜入货舱',extra:4,goal:'combo',prize:{gold:14,relic:'valve'}},
    {name:'整箱买下',cost:16,prize:{relic:'bell',fuel:2}});
  story('parcel','mail','午夜的订单','信封里夹着半枚硬币。另一半在目的港的货主手中，他正在急收整船货。',
    {name:'签下大单',load:5,extra:2,prize:{gold:25,rep:1}},
    {name:'寄送一封回电',cost:4,extra:-2});

  story('choir','whale','鲸群的回礼','你剪断的那截渔网挂在幼鲸背上。它朝远处喷起一道水柱，整群鲸开始向你列队。',
    {name:'跟着鲸群远游',extra:4,prize:{gold:24,rep:2}},
    {name:'借鲸背的浪',extra:-5,shield:3},'echo');
  story('beacon','tower','第七盏灯','你点过的浮标今夜全亮了。海上多出一盏灯，正好照着图上没有画出的岛。',
    {name:'循光登岛',extra:3,prize:{relic:'lens',rep:2}},
    {name:'让灯塔领航',threat:-2,draw:1},'echo');
  story('wedding','mail','一封喜帖','原来那封赶潮的信是求婚信。新人让信鸥捎来两张请帖，想请你为他们鸣笛。',
    {name:'列队鸣笛',extra:3,prize:{rep:1,gold:26,relic:'bell'}},
    {name:'带走喜宴礼盒',repair:4,prize:{fuel:2}},'echo');
  story('diver','wreck','潜水员的钥匙','获救的潜水员交出一把发绿的钥匙。海底的黄铜仓库里，蒸汽竟然还没有散。',
    {name:'打开仓库',extra:3,prize:{gold:32,relic:'valve'}},
    {name:'紧急排水',steam:2,draw:1},'echo');
  story('race','kite','白狐的挑战书','那条在烟幕中消失的白尾又出现了。这一次，白狐邀请你和她并肩冲线。',
    {name:'双船竞速',goal:'rush',prize:{rep:2,gold:35}},
    {name:'请白狐带路',extra:-4,draw:2},'echo');
  story('show','market','甲板首演','搭过你便船的剧团把舞台搭在了码头。压轴戏名叫《蒸汽商队》，船长的位置还空着。',
    {name:'上台演自己',extra:3,prize:{rep:2,relic:'drum'}},
    {name:'只收票钱',prize:{gold:24}},'echo');

  const data={stories,relics};
  if(typeof module==='object'&&module.exports) module.exports=data;
  else root.ConvoyStories=data;
})(globalThis);
