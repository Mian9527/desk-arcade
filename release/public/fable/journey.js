'use strict';
// 远征的奇遇、故事分支与合技谱。编号也是本机图鉴的键，只在末尾追加。
(function(root){
  const duets=[
    [0,1,'春潮铃','全体存活伙伴回复 8',12,{heal:8}],
    [0,2,'流萤引','灼伤 2 轮，双方回复 5',11,{fire:2,pairHeal:5}],
    [0,3,'栖木长歌','唤醒倒下的第三只至 18 生命，否则全队回复 12',9,{revive:true}],
    [0,4,'镜泉结','抵挡 18 伤害，双方回复 6',11,{block:18,pairHeal:6}],
    [0,5,'青岚踏','两者每损失 5 生命，伤害 +1，最多 +16',15,{rage:true}],
    [1,2,'沸海障','雾幕使敌方本轮行动落空',10,{cancel:true}],
    [1,3,'裁风浪','无视护盾，全体存活伙伴蓄能 2',13,{pierce:true,energy:2}],
    [1,4,'凝霜潮','本轮及随后两轮，敌方正面伤害 −9',11,{frost:3}],
    [1,5,'破岸涌','无视护盾，敌方有盾时追加 14 伤害',17,{pierce:true,shatter:true}],
    [2,3,'飞灰翎','每层旧灼伤引爆 7 伤害，再施加 2 层',14,{ignite:true,fire:2}],
    [2,4,'蒸霞返','反弹本轮正面伤害，最多抵挡并反击 14 点',11,{reflect:true}],
    [2,5,'双炉坠','猛攻追加 12 伤害，留印者损失 5 生命，至少保留 1',17,{reckless:true}],
    [3,4,'雪夜巡','护住后排并免疫汲能，留印者回复 14',14,{ward:true,healSource:14}],
    [3,5,'裂谷鸣','敌方重击或结盾时，追加 14 伤害且格挡 14',15,{counter:true}],
    [4,5,'玄岩阵','本轮及随后两轮，抵挡横扫波及和汲能，正面减伤 5',13,{wall:3}],
    [null,null,'并影','同种伙伴合击，抵挡 8 伤害',14,{block:8}]
  ].map(([a,b,name,text,base,fx],id)=>({a,b,name,text,base,id,...fx}));
  const duetFor=(a,b)=>a===b?duets[15]:duets.find(d=>d.a===Math.min(a,b)&&d.b===Math.max(a,b));
  const omens=[
    ['千叶轮','每逢第 3、6、9 等回合多一层 22 点护盾，合技和接力可穿透这层盾'],
    ['万物生','首领每回合末回复 8，连携、合技或接力可中止本轮回复'],
    ['炽岩壳','普通攻击与未连携的绝技伤害 −9，接力可击穿岩壳'],
    ['裂地鼓','重击同时对后排造成 9 伤害，格挡或合技保护后排'],
    ['阴阳镜','单数回合绝技伤害减半，双数回合普攻伤害减半，合技和接力不受影响'],
    ['落星潮','每逢第 3、6、9 等回合结束时全队能量清零，格挡或合技可阻止']
  ].map(([name,text],id)=>({id,name,text}));
  function omenAt(s,side){
    if(s.mode!=='trek'||s.step%3!==2)return -1;
    const n=Math.imul(s.origin^Math.imul(s.step,0x9e3779b9),0x41c64e6d)>>>0;
    return side===(n>>>31)?Math.floor(s.step/3)*2+((n>>>19)&1):-1;
  }

  // 资源、时效与条件分开。旅记根据当时的选择还原，不在读档时重复发奖。
  const tales=[
    {
      title:'折桨的邮舟',art:'boat',guide:1,
      story:'一只小舟困在萤草里。船尾的信筒上刻着「丹霞渡口」，船夫只剩半截桨。',
      options:[
        {name:'接好木桨',cost:1,helper:1,power:'oar',effect:'有效格挡时，后排蓄能 1',follow:5},
        {name:'捞起漂果',fruit:2}
      ]
    },{
      title:'蜷叶里的幼灵',art:'nest',guide:0,
      story:'叶团里传来细细的鼾声。幼灵脚上沾着丹霞红泥，听到铃声便探出脑袋。',
      options:[
        {name:'护送回家',power:'trust',effect:'本境野兽初始信任 +1',follow:6},
        {name:'带它找林医',fruit:1,heal:12}
      ]
    },{
      title:'萤灯借火',art:'lamp',guide:2,
      story:'林间挂着数百盏空壳灯。要让它们重新亮起来，得先借一簇不会烫手的火。',
      options:[
        {name:'点亮灯阵',cost:1,helper:2,power:'light',effect:'合技的留印者少耗 1 能，合技伤害 +4'},
        {name:'放出萤群',energy:5,power:'swarm',effect:'敌人正面伤害 +3',once:true}
      ]
    },{
      title:'树洞擂台',art:'drum',guide:3,
      story:'芽冠鸮在树洞上敲了四下。一串挂在树梢的果子，等着身手快的旅人来拿。',
      options:[
        {name:'应下快战',quest:'swift',effect:'4 回合内胜利或结交，获 2 果，全队回复 14'},
        {name:'坐下听鼓',fruit:1,heal:6}
      ]
    },{
      title:'并蒂花房',art:'blossom',guide:4,
      story:'两朵共用一条根系的花。一朵只在陌生的脚步靠近时绽放，另一朵向着旧伤。',
      options:[
        {name:'留花迎新',power:'bud',effect:'本战结交的新伙伴以岩冠形态入队',once:true},
        {name:'摘下药瓣',heal:18,energy:1}
      ]
    },{
      title:'风断悬桥',art:'bridge',guide:1,
      story:'铁索在风里打着旋，下面是条通往月港的暗河。桥上只够一人侧身经过。',
      options:[
        {name:'结绳同行',power:'rope',effect:'每次主动换位，当前回合正面减伤 4'},
        {name:'从河滩绕路',fruit:2,heal:8},
        {name:'搭老船夫的船',needs:0,power:'sail',effect:'后排免受横扫，受到横扫时后排蓄能 1',follow:10}
      ]
    },{
      title:'岩穴回声',art:'nest',guide:5,
      story:'足印绕着一处低矮洞口，洞里响起一长两短的呼唤。山顶那边也有回应。',
      options:[
        {name:'敲出回声',power:'chime',effect:'每战首次合技伤害 +10'},
        {name:'靠着暖石休息',heal:18,fruit:1},
        {name:'让幼灵认亲',needs:1,power:'kin',effect:'合技后两名参与者各回复 6',follow:11}
      ]
    },{
      title:'双锤试炼',art:'drum',guide:5,
      story:'两把石锤悬在坑底。看台上的熔岩纹路，要两只灵兽一同发力才会点亮。',
      options:[
        {name:'合力敲响',quest:'duet',effect:'本战释放合技并获胜，获 1 果，全队回复 18'},
        {name:'先攻碎岩',power:'crack',effect:'敌人先失去 18 生命，正面伤害 +3',once:true}
      ]
    },{
      title:'余火锻坊',art:'forge',guide:2,
      story:'山火刚熄，石砧还红着。炉边刻着一行字，趁热可以重铸一次旧角。',
      options:[
        {name:'锻成锐角',cost:1,helper:5,form:1,effect:'首位变为锐角，伤害 +4',healLead:12},
        {name:'淬成岩冠',cost:1,helper:4,form:2,effect:'首位变为岩冠，生命上限 +20，格挡 +6',healLead:12},
        {name:'拾取炉边果实',fruit:2}
      ]
    },{
      title:'赤风裂隙',art:'wind',guide:3,
      story:'山谷像一管长笛，强风能把吼声送得很远，也会让山另一端的兽群警觉。',
      options:[
        {name:'顺风高歌',power:'gale',effect:'连携和合技伤害 +7，敌人正面伤害 +2'},
        {name:'逆风调息',power:'calm',effect:'每次普攻时，留印者额外蓄能 1'}
      ]
    },{
      title:'月港最后一封信',art:'boat',guide:1,
      story:'月港的石阶浸在星光里，空信箱上有一枚船桨印。守港人说，今夜就要封航了。',
      options:[
        {name:'借来港灯',power:'beacon',effect:'绝技与合技无视护盾'},
        {name:'分食月果',heal:20,fruit:1},
        {name:'替船夫送达家书',needs:5,power:'letter',effect:'每战第一次敌方攻击落空',ending:'月港归舟'}
      ]
    },{
      title:'星阶上的脚印',art:'stairs',guide:0,
      story:'一串小脚印排在月影旁，断在最后一级台阶。远方有细小的铃声传来。',
      options:[
        {name:'合步登阶',power:'step',effect:'接力普攻令全体存活伙伴回复 8'},
        {name:'就地祈愿',power:'wish',effect:'每战首位初始能量 +2'},
        {name:'呼唤山谷一家',needs:6,power:'family',effect:'每战首次有伙伴倒下时，将其唤醒至 20 生命',ending:'万家山灯'}
      ]
    },{
      title:'琉璃倒影',art:'mirror',guide:3,
      story:'镜中站着三只灵兽，第三只的脚下多出一道流光。翻转镜面，敌人的身影也亮了起来。',
      options:[
        {name:'接住流光',power:'prism',effect:'接力普攻再加 9 伤害，抵挡 9 点正面伤害'},
        {name:'翻转镜面',power:'glass',effect:'己方直接伤害 +5，敌人正面伤害 +3'}
      ]
    },{
      title:'悬月星盘',art:'moon',guide:4,
      story:'古星盘只缺一颗定位石。首位灵兽的足印恰好能填满凹槽，星盘便会认它为主。',
      options:[
        {name:'锁定天时',power:'sky',effect:'本境天气固定为当前首位属性，首领也无法改变'},
        {name:'引下星辉',power:'stars',effect:'每战全队初始能量 +1'}
      ]
    },{
      title:'无字守碑',art:'stone',guide:5,
      story:'碑面只有一枚凹下的果核。碑下的岩甲很重，若背上它，脚步便会慢下来。',
      options:[
        {name:'供奉灵果',cost:2,helper:0,power:'seal',effect:'每次释放合技后，留印者蓄能 2'},
        {name:'背起岩甲',power:'armor',effect:'正面减伤 5，普攻少蓄 1 能'}
      ]
    }
  ];
  const taleAt=v=>tales[v.id].options[v.pick];
  const linked=(s,need)=>s.visits.some(v=>v.pick>=0&&v.id===need&&taleAt(v).follow!==undefined);
  const has=(s,id)=>s.team.some(u=>u.id===id);
  function choices(s,id){
    return tales[id].options.map(o=>{
      const cost=has(s,o.helper)?0:o.cost||0;
      const locked=o.needs!==undefined&&!linked(s,o.needs);
      const reason=locked?'需要先完成「'+tales[o.needs].title+'」的委托':cost>s.fruit?'灵果不足':
        o.form&&s.team[0].evo===o.form?'已经是该形态':'';
      return {...o,cost,reason,free:!!o.cost&&!cost,locked};
    });
  }
  function powers(s){
    const result=new Set();
    for(const v of s.visits){
      if(v.pick<0||Math.floor(v.step/3)!==Math.floor(s.step/3))continue;
      const choice=taleAt(v);
      if(choice.power&&(!choice.once||s.step===v.step))result.add(choice.power);
    }
    return result;
  }
  // 单独洗牌。查看路线、暂停和续玩均不推进战斗随机序列。
  function paths(s,step=s.step){
    if(s.mode!=='trek'||step%3===2)return [];
    const z=Math.floor(step/3);
    // 连续开局时相近的种子也要有不同的第一张牌。
    let state=Math.imul(s.origin^Math.imul(z+1,0x9e3779b9),0x7feb352d)>>>0;
    state^=state>>>16;
    function roll(n){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      return Math.floor(state/4294967296*n);
    }
    const deck=[0,1,2,3,4].map(i=>i+z*5);
    for(let i=deck.length-1;i>0;i--){
      const j=roll(i+1);
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    // 曾经帮过的旅人一定会再出现。优先放在不同路口，玩家仍可另选一条路。
    const follow=s.visits.filter(v=>v.pick>=0&&Math.floor(v.step/3)===z-1)
      .map(v=>taleAt(v).follow).filter(id=>id!==undefined);
    if(!z)follow.push(roll(2));
    follow.forEach((id,i)=>{
      const from=deck.indexOf(id),to=2*i+roll(2);
      [deck[to],deck[from]]=[deck[from],deck[to]];
    });
    return deck.slice((step%3)*2,(step%3)*2+2);
  }
  const api={duets,duetFor,tales,taleAt,choices,powers,paths,omens,omenAt};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.FableJourney=api;
})(globalThis);
