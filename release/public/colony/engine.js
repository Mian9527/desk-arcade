'use strict';
const Colony = (() => {
  const modes = {
    short: ['暴雪守夜',7,'守住最后两夜的暴雪，等到破冰船抵达。'],
    long: ['完整极夜',24,'守过 24 夜。第 9 夜起接应至少三队，必须包括末队「曙光号」。'],
    hard: ['孤频求救',14,'电网受损。守过 14 夜，并在最后交班前修完三级信标。']
  };
  const people = [
    ['林烁','炉工','供热 +3','#ff9259'],['沈青','植培师','口粮 +2','#6bdabe'],
    ['白砚','学者','科研 +2','#ab9aef'],['唐野','领航员','回收 +2，远征快一夜','#f9cb68'],
    ['苏弥','医师','休整时额外 +3 士气','#78bbff']
  ];
  const jobs = ['供热','培育','研究','回收','休整','远征'];
  const keys = ['heat','food','hope','mat','rp'];
  const labels = ['热量','口粮','士气','材料','科研'];
  const caps = [100,60,100,99,99];
  const weather = [
    ['星晴',16,0,-24],['冰雾',20,0,-33],['极光',19,0,-30],
    ['烈风',24,1,-42],['暴雪',30,1,-54],['白蚀',34,2,-61]
  ];
  const roads = [
    ['坠落货舱','冻住的补给匣埋在斜坡下。',2],
    ['冰下荒井','探测器收到暖流的脉冲。',3],
    ['潮汐天线','退潮后露出了天线阵。',3],
    ['北冕遗迹','回声在水晶里循环了千年。',4]
  ];
  const tech = [
    ['相变盐',6,'每格热电额外 +2 热量'],['地热泵',12,'每夜 +7 热量'],['永燃芯',19,'供热员各 +5，冷罚减半'],
    ['藻菌床',6,'培育有人且通电时 +2 粮'],['共生舱',12,'每夜 +2 粮'],['暖冬节',19,'每夜有 12 粮时 +5 士气'],
    ['宽频谱',6,'实验室通电时 +2 科研'],['冰镐阵',12,'每位回收员 +2 材料'],['航迹仪',19,'新远征缩短一夜，返航 +6 材料']
  ];
  const builds = [
    ['风电塔',10,'永久增加 1 格电力'],['隔热舱',12,'每夜少损失 5 热量'],['公共厨房',12,'每夜 +2 士气，休整清空疲劳']
  ];
  // The four convoys are independent. Taking a detour changes how the station
  // runs on subsequent nights. The last convoy brings the sunrise landing crew.
  const waves = [
    {name:'蓝湾医院',start:9,radio:'担架全绑在雪橇上了。绕过温泉，可以带走井口那三个人。',paths:[
      ['冷杉隧道',4,'医护随队，外勤只加 1 疲劳',[0,4,3]],
      ['温泉营地',7,'接入暖泉，每夜热量 +5',[4,1,0,3]]
    ]},
    {name:'南岭工场',start:13,radio:'我们带着两组继电器。走东面的风场，能拖回整座发电机。',paths:[
      ['悬索栈桥',5,'塔台免冷却，耗研 −3',[2,3,0]],
      ['离岸风场',8,'接通备用电网，永久多 1 格电',[3,0,2,4]]
    ]},
    {name:'白鲸码头',start:17,radio:'浮冰把船坞一分为二。北边是维修班，南面还有一船渔获。',paths:[
      ['破冰船坞',6,'破冰车每次少耗 10 热、5 材',[0,2,4,3]],
      ['浮冰渔场',9,'开通捕捞，每位回收员兼得 2 粮',[1,0,3,4,2]]
    ]},
    {name:'曙光号',start:21,radio:'白蚀后再无着陆窗口。西岬灯塔还有四名守灯人等着回家。',paths:[
      ['主降落场',8,'接回领航组，完成末队目标',[3,2,0,1]],
      ['西岬灯塔',12,'带上守灯人，争取全员归港',[2,4,0,1,3]]
    ]}
  ];
  // Terrain index also identifies the specialist who can cross it unassisted.
  const terrain=['冰墙','雪林','磁雾','裂谷','伤员营'];
  const partners=[3,2,0,4,1];
  const journals=[
    ['旧暖炉','林烁刨开冰墙，点着了埋在里面的铸铜炉。铜牌上刻着第一届越冬队的名字。',{heat:8}],
    ['白色浆果','沈青在雪林认出了可食的白果，留下一小捧种子，装进随身的玻璃瓶。',{food:5}],
    ['回声坐标','白砚从磁雾里分离出远古脉冲，第一次在星球背面听到了规律的心跳。',{rp:8}],
    ['最后一座桥','唐野卸下裂谷旧桥上的挂索。回头时，峡谷在他身后合拢了。',{mat:6}],
    ['平安电报','苏弥替伤员逐一报了平安，餐厅的短波机响了一整夜。',{hope:9}]
  ];
  function newConvoy(){
    return {legs:waves.map(()=>({path:-1,step:0,arrived:0,drilled:false})),lastRadio:0,order:null,journal:[]};
  }
  function hasTeam(s,n,path){
    const leg=s.convoy?.legs[n];
    return !!leg?.arrived&&leg.path===path;
  }
  function rescueStats(s){
    let teams=0,people=0,mouths=0;
    s.convoy?.legs.forEach((leg,n)=>{
      if(!leg.arrived)return;
      teams++;
      people+=waves[n].paths[leg.path][1];
      if(n<3&&leg.path===1)mouths++;
    });
    if(s.convoy&&s.city.includes(0))mouths=Math.max(0,mouths-1);
    return {teams,people,mouths};
  }
  function sector(s){
    if(!s.convoy||s.night<9)return -1;
    return Math.min(3,Math.floor((s.night-9)/4));
  }
  function track(s,n,path){
    const pool=waves[n].paths[path][3].slice();
    // Keep one terrain in reserve so the shortest path is not always identical.
    let x=(s.seed^Math.imul(1+n*2+path,0x9e3779b9))>>>0;
    for(let i=pool.length-1;i>0;i--){
      x=(Math.imul(x,1664525)+1013904223)>>>0;
      const j=Math.floor((x/4294967296)*(i+1));
      [pool[i],pool[j]]=[pool[j],pool[i]];
    }
    return pool.slice(0,-1);
  }
  // The icebreaker can cover an extra tile only during an actual shift.
  function capacity(nights,drilled){
    return nights>0?nights+(drilled?0:1):0;
  }
  function legView(s,n=sector(s),path=0){
    if(!s.convoy||!valid(n,4)||!valid(path,2))return null;
    const wave=waves[n],leg=s.convoy.legs[n];
    const way=leg.path===-1?path:leg.path;
    const tiles=track(s,n,way),end=wave.start+3;
    const remaining=tiles.length-leg.step;
    const left=Math.max(0,end-Math.max(wave.start,s.night)+1);
    return {n,wave,leg,way,tiles,end,left,remaining,scouted:s.found.includes(n),
      reachable:remaining<=capacity(left,leg.drilled),tile:tiles[leg.step]};
  }
  const signed = n => (n>0?'+':'')+n;
  const clamp = (x,max) => Math.max(0,Math.min(max,x));
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  const summary = delta => keys.map((k,i)=>delta[k]?labels[i]+signed(delta[k]):'').filter(Boolean).join(' · ') || '无变化';
  function start(mode='short',seed=1){
    if (!own(modes,mode)) throw new Error('未知任务');
    const easy=mode==='short';
    return {mode,seed:seed>>>0,night:1,heat:easy?38:54,food:easy?18:14,hope:easy?74:62,mat:easy?6:4,rp:0,
      charter:[],closing:false,city:[],convoy:mode==='long'?newConvoy():null,
      crew:[0,1,2,3,4],fat:[0,0,0,0,0],power:mode==='hard'?[2,1,1]:[2,2,1],
      tech:[],built:[],trip:null,found:[],signal:0,used:false,queue:[],history:[],report:[],result:null};
  }
  function forecast(s,n=s.night){
    const len=modes[s.mode][1],hard=s.mode==='hard';
    const code = n===1?0:n===len?5:n===len-1?4:s.mode==='short'&&n===5?3:n%8===0?4:n%8===7?3:
      (s.seed+Math.imul(n,2654435761)>>>0)%101% (hard || n>8?5:4);
    const extra = (hard?3:0)+(n>=9?(hard?5:8):0)+(n>=17?11:0)+(s.mode==='short'&&n>=5?5:0);
    const [name,base,cut,temp] = weather[code];
    return {code,name,loss:base+extra,temp:temp-extra,grid:5+(+s.built.includes(0))+(+hasTeam(s,1,1))-cut-(+hard)};
  }
  function trim(s){
    const grid=forecast(s).grid;
    while(s.power.reduce((a,b)=>a+b,0)>grid){
      const i=s.power[2]?2:s.power[1]?1:0;
      s.power[i]--;
    }
  }
  // Dispatch is a reversible order, settled together with the ordinary shift.
  // Tools use stock on hand, so a future night's output cannot fund today's move.
  function orderInfo(s,code,who){
    if(!valid(code,6)||!valid(who,5)||s.result||s.queue.length)return null;
    const path=Math.floor(code/3),method=code%3;
    const v=legView(s,sector(s),path);
    if(!v||v.leg.arrived||v.way!==path)return null;
    const {tile,leg,scouted,remaining}=v;
    const w=forecast(s),storm=w.code>=4;
    const specialist=tile===who;
    let name,detail,reason='',delta={},tire=0,steps=1,find=null;
    if(method===0){
      name=people[who][0]+'开路';
      const backup=who===partners[tile],guided=!specialist&&!backup;
      tire=guided?3:hasTeam(s,0,0)?1:2;
      delta={food:s.city.includes(1)?0:specialist?-1:-2,mat:specialist?0:scouted?-1:-4,heat:storm&&!specialist?-6:0};
      // If food runs out the crew may still travel, at a morale cost.
      if(s.food+delta.food<0){
        delta.hope=(s.food+delta.food)*5;
        delta.food=-s.food;
      }
      if(specialist&&!s.convoy.journal.includes(who))find=journals[who];
      detail=(specialist?'擅长'+terrain[tile]:backup?'替补':'按图开路')+' · 疲劳 +'+tire;
      if(guided&&!scouted)reason='需要侦察';
      else if(s.crew[who]===5)reason='远征中';
      else if(s.fat[who]+tire>4)reason='疲劳过高';
    }else if(method===1){
      name='塔台引航';
      const relay=hasTeam(s,1,0);
      const antenna=s.city.includes(2);
      const cells=tile===2&&!scouted&&!antenna?2:1;
      const cost=11+(storm&&!antenna?4:w.code===2?-5:0)+(tile===3?3:0)-(relay?3:0)-(scouted?3:0);
      delta={rp:-Math.max(2,cost)};
      detail='占用实验室 · 需 '+cells+' 研电'+(relay?'':' · 冷却一夜');
      if(!relay&&s.convoy.lastRadio===s.night-1)reason='塔台冷却中';
      else if(s.power[2]<cells)reason='需 '+cells+' 格科研电';
    }else{
      name='履带破冰';
      steps=Math.min(remaining,2);
      const dock=hasTeam(s,2,0);
      delta={heat:-(22+(storm?6:0)-(dock?10:0)),mat:-(14-(dock?5:0)-(scouted?3:0)),rp:-6};
      detail='每队限一次 · 需 2 热电';
      if(leg.drilled)reason='本队已用';
      else if(s.power[0]<2)reason='需 2 格供热电';
    }
    if(!reason){
      const lack=keys.findIndex(k=>delta[k]<0&&s[k]+delta[k]<(k==='heat'||k==='hope'?1:0));
      if(lack>=0)reason=labels[lack]+'不足';
      else if(remaining-steps>capacity(v.left-1,leg.drilled||method===2))reason='赶不上期限';
    }
    return {code,who,path,method,steps,name,detail,reason,delta,tire,find};
  }
  function planned(s){
    const o=s.convoy?.order;
    return o?orderInfo(s,o.code,o.who):null;
  }
  const outside=(s,i)=>s.convoy?.order?.code%3===0&&s.convoy.order.who===i;
  const offline = (s,j)=>j<3&&(!s.power[j]||(j===2&&s.convoy?.order?.code%3===1));
  function yieldOf(s,i,j){
    if(j===5)return 0;
    if(offline(s,j))j=4;
    let gain=[6,3,2,2,3][j]+(i===j?[3,2,2,2,3][j]:0);
    if(j===0&&s.tech.includes(2))gain+=5;
    if(j===3&&s.tech.includes(7))gain+=2;
    return j<4&&s.fat[i]===3?Math.ceil(gain/2):gain;
  }
  function estimate(s){
    const w=forecast(s),has=i=>s.tech.includes(i),order=planned(s);
    const [h,f]=s.power,l=order?.method===1?0:s.power[2];
    let heat=h*(has(0)?8:6)+(has(1)?7:0)+(s.built.includes(1)?5:0)-w.loss;
    let food=f+(has(4)?2:0)-6, rp=l+(l?(has(6)?2:0)+(w.code===2?2:0):0), mat=0;
    let hope=-3+(s.built.includes(2)?2:0)-(s.night>=17?3:s.night>=9?1:0);
    if(hasTeam(s,0,1))heat+=5;
    food-=rescueStats(s).mouths;
    if(order){
      for(const change of [order.delta,order.find?.[2]||{}]){
        heat+=change.heat||0;
        food+=change.food||0;
        hope+=change.hope||0;
        mat+=change.mat||0;
        rp+=change.rp||0;
      }
    }
    let tending=false;
    const fatigue=s.crew.map((j,i)=>{
      if(j===5)return s.fat[i];
      if(outside(s,i))return s.fat[i]+order.tire;
      const gain=yieldOf(s,i,j);
      if(j===4||offline(s,j)){
        hope+=gain;
        return Math.max(0,s.fat[i]-(s.built.includes(2)?4:2));
      }
      if(j===0)heat+=gain;
      if(j===1){food+=gain;tending=true}
      if(j===2)rp+=gain;
      if(j===3){mat+=gain;if(hasTeam(s,2,1))food+=2}
      return s.fat[i]+1;
    });
    if(tending&&has(3))food+=2;
    if(s.mode==='long'&&s.night>=9)food-=s.night>=17?2:1;
    if(s.charter[0]===0){heat+=5;food-=2}
    if(s.charter[0]===1){rp+=3;hope-=3}
    if(s.charter[1]===0){heat+=8;hope-=5}
    if(s.charter[1]===1){hope+=5;heat-=3}
    if(s.food+food>=12&&has(5))hope+=5;
    const cold=s.heat+heat<20?(has(2)?4:8):0;
    const hunger=s.food+food<0?12:0;
    hope-=cold+hunger;
    const net={heat,food,hope,mat,rp};
    const delta={};
    for(const [i,k] of keys.entries())delta[k]=clamp(s[k]+net[k],caps[i])-s[k];
    return {delta,net,fatigue,cold,hunger,order,lethal:s.heat+heat<=0||s.hope+hope<=0};
  }
  function duration(s,id,who){
    return Math.max(1,roads[id][2]-(who===3?1:0)-(s.tech.includes(8)?1:0));
  }
  function routeCost(s,id,who){
    const nights=duration(s,id,who);
    let storm=0;
    for(let d=0;d<nights;d++)if(forecast(s,s.night+d).code>=4)storm++;
    return {nights,food:2+nights,heat:storm*5};
  }
  // Each transmission is resolved before the next roster can be changed.
  function dilemma(s){
    const id=s.queue[0];
    const event=(name,text,...choices)=>{
      if(!choices.some(c=>allowed(s,c)))choices.push({name:'全员抢险 · 留守队员下夜强休',delta:{},rescue:true});
      return {name,text,choices};
    };
    const option=(name,delta,need)=>({name,delta,need});
    switch(id){
      case 0:return event('货舱里的种子','种子瓶和电芯只能保全一箱。',option('撬出电芯',{mat:8,heat:8}),option('带回种子',{food:14,hope:4}),option('分株培养',{food:18,rp:6},3));
      case 1:return event('蓝色泉眼','井下涌出的暖水正在吞没采样器。',option('接通热管',{heat:27}),option('抢救样本',{rp:13,hope:-4}),option('热交换采样',{heat:22,rp:10},0));
      case 2:return event('无主电台','海冰开裂前，还来得及发一段信号。',option('向家人报平安',{hope:22}),option('下载海图',{rp:10,mat:7}),option('双频广播',{hope:18,rp:12},6));
      case 3:return event('雪下星图','星图指向比极夜更古老的另一座城。',option('公开影像',{hope:25,rp:8}),option('拆走镜组',{mat:17,heat:15}));
      case 4:return event('冷凝管破裂','蒸汽冲开二号闸。值班员等你下令。',option('焊接旁路',{mat:-3,hope:4}),option('关闭支路',{heat:-9}),option('封闭盐阀',{heat:4},0));
      case 5:return event('深空家书','接收窗只有十分钟，母星发来家书和技术图纸。',option('播放家书',{hope:13}),option('解码图纸',{rp:7}),option('分流接收',{hope:9,rp:6},6));
      case 6:return event('冰藻病变','红斑向根系蔓延。今晚必须处理。',option('销毁病株',{food:-5}),option('消毒一整夜',{hope:-7}),option('分离抗体',{rp:5},3));
      case 7:return event('陌生的雪橇','流浪的勘探队请求交换补给。',option('送饭换工具',{food:-6,mat:9}),option('借出零件',{mat:-6,food:12}),option('交换故事',{hope:4}));
      case 8:return event('磁暴压顶','浮空电缆被电弧点燃，警报响彻营地。',option('弹射线圈',{mat:-6}),option('用热井接地',{heat:-14}),option('人力断闸',{hope:-9}),option('泵站分压',{heat:2},1));
      case 9:return event('漫长的黑暗','餐厅鸦雀无声。医师提议举行一场没有太阳的日出。',option('点亮天幕',{heat:-12,hope:20}),option('保留电力',{hope:-5}),option('加餐庆祝',{food:-7,hope:15}));
      case 10:return event('白蚀前线','一组探空仪在裂谷留下了风暴的剖面。',option('搭建挡风墙',{mat:-9,heat:22}),option('抽取同位素',{rp:-9,heat:19}),option('就地避风',{hope:-6}));
      case 11:return event('极夜中段 · 公约','气温再降 8 度，每夜消耗 7 粮。选定一项持续到黎明的值守公约。'+
        (s.convoy?'蓝湾医院正在呼救。稍后前往「接应」安排开路，四夜后冰面封闭。':''),
        option(charters[0][0],{}),option(charters[0][1],{}),option(charters[0][2],{mat:4}));
      case 12:return event('最后八夜 · 长明灯','气温再降 11 度，每夜基础消耗 8 粮。扩建页已开放新城工程。决定剩下八夜如何照明。'+
        (s.convoy?'请给白鲸码头和末队「曙光号」留出人手。':''),
        option(charters[1][0],{}),option(charters[1][1],{}),option(charters[1][2],{food:5}));
      default:return null;
    }
  }
  function allowed(s,c){
    return (c.need==null||s.tech.includes(c.need)) && Object.entries(c.delta).every(([k,v])=>v>=0||s[k]+v>=(k==='heat'||k==='hope'?1:0));
  }
  const missions=s=>[s.built.length===3,s.found.length>=3,[2,5,8].some(i=>s.tech.includes(i))];
  function finish(s,why){
    const m=missions(s);
    const saved=rescueStats(s);
    if(!why&&s.mode==='hard'&&s.signal<3)why='求救信标仅完成 '+s.signal+' / 3 级，救援船错过了定位窗口。';
    if(!why&&s.convoy&&(!s.convoy.legs[3].arrived||saved.teams<3))why='曙光号未能在白蚀前进站，错过了最后的着陆窗口。末队必须接回，破冰车可一次越过两处障碍。';
    const full=saved.people===36;
    const title=why?'长夜失联':s.mode==='short'?'破冰船的灯火':s.mode==='hard'?'穿透白蚀':
      full&&s.city.length===3?'万家灯火':full?'全员归港':
      s.city.length===3?'极地新城':m[1]?'星图领航者':m[2]?'晨曦实验室':m[0]?'冰原家园':'黎明幸存者';
    const notes={
      '万家灯火':'最后一名守灯人进了气闸。三项新城工程全部落成，三十六名旅客和你们一起点亮了整片海湾。',
      '全员归港':'四支队伍，三十六人，一个都没落下。守灯人升起了西岬灯塔的第一面旗。',
      '破冰船的灯火':'冰层裂开，船首的暖光第一次照亮了舷窗。','穿透白蚀':'第三束脉冲穿过风暴，轨道船收到了坐标。',
      '极地新城':'远征的星图、完整的基地与突破性的研究，让这座营地成为永久定居点。',
      '星图领航者':'踏过三处未知地标，你们为下一批探险者画出了航线。',
      '晨曦实验室':'一整个冬季的研究成果，将改写下一代极地站的设计。',
      '冰原家园':'三座扩建舱接入电网，队员决定留在这里。','黎明幸存者':'太阳从冰盖下升起，五名队员一同走出气闸。'
    };
    const survived=s.night-(why&&(!s.heat||!s.hope)?1:0);
    const rescueScore=saved.people*25+(full?200:0)+(s.convoy?.journal.length||0)*40;
    const score=survived*100+s.heat+s.food*2+s.hope+s.tech.length*30+s.built.length*50+s.found.length*70+s.signal*80+s.city.length*200+rescueScore+(why?0:500);
    s.result={title,reason:why||notes[title],score,won:!why,survived,rescueScore};
    s.queue=[];
  }
  function note(s,text){
    s.history.unshift('第 '+s.night+' 夜　'+text);
    s.history.length=Math.min(60,s.history.length);
  }
  function moveConvoy(s,order){
    const n=sector(s);
    if(n<0)return;
    const v=legView(s,n,order?.path),{wave,leg}=v;
    if(leg.arrived)return;
    if(order){
      leg.path=order.path;
      leg.step+=order.steps;
      if(order.method===1)s.convoy.lastRadio=s.night;
      if(order.method===2)leg.drilled=true;
      s.convoy.order=null;
      const [name,count,benefit]=wave.paths[order.path];
      note(s,wave.name+' · '+name+'　'+order.name+' +'+order.steps+'　'+summary(order.delta));
      if(order.find){
        const [title,story,bonus]=order.find;
        s.convoy.journal.push(order.who);
        note(s,'手记《'+title+'》 '+story+' '+summary(bonus));
        s.report.push('手记《'+title+'》');
      }
      if(leg.step===v.tiles.length){
        leg.arrived=s.night;
        note(s,wave.name+'进站 · '+count+' 人。'+benefit+(n<3&&order.path?'，每夜多耗 1 粮':''));
        s.report.push(wave.name+'进站 +'+count+' 人');
      }else s.report.push(wave.name+' '+leg.step+'/'+v.tiles.length);
    }
    if(s.night===v.end&&!leg.arrived)s.report.push(wave.name+'错过窗口');
  }
  // Forecast the consequences of waiting without consuming a move.
  function closingRisk(s){
    const n=sector(s);
    if(n<0||s.result||s.queue.length)return '';
    const v=legView(s,n),order=planned(s);
    if(v.leg.arrived||order)return '';
    if(v.remaining>capacity(v.left-1,v.leg.drilled)){
      const fail=n===3||rescueStats(s).teams<n;
      return v.wave.name+'将错过窗口。'+(fail?'这会导致任务失败。':'之后所有车队都必须接回。');
    }
    return '';
  }
  function advance(s){
    const x=estimate(s),w=forecast(s);
    for(const k of keys)s[k]+=x.delta[k];
    s.report=[w.name+'　'+summary(x.delta)];
    if(x.cold)s.report.push('低温扣除 '+x.cold+' 士气');
    if(x.hunger)s.report.push('缺粮扣除 12 士气');
    s.fat=x.fatigue;
    s.fat.forEach((f,i)=>{if(f===4&&s.crew[i]!==5){s.crew[i]=4;s.report.push(people[i][0]+' 转休整')}});
    if(s.trip&&!--s.trip.left){
      const {id,who}=s.trip;
      s.queue.push(id);s.found.push(id);
      s.crew[who]=4;s.fat[who]=4;s.trip=null;
      if(s.tech.includes(8))s.mat=clamp(s.mat+6,99);
      s.report.push(roads[id][0]+' 返航'+(s.tech.includes(8)?'，材料 +6':''));
    }
    if(s.heat&&s.hope)moveConvoy(s,x.order);
    else if(s.convoy)s.convoy.order=null;
    note(s,s.report.join('，'));
    if(!s.heat||!s.hope){
      finish(s,!s.heat?'炉心冻结。'+w.name+' 散热 '+w.loss+'，供热不足，热量降至零。下次保留热电或提前加固。':
        '士气归零。'+(x.hunger?'缺粮使队伍失去信心。':x.cold?'持续低温压垮了队伍。':'值班压力过大。')+'安排医师休整或加餐。');
      return;
    }
    const last=s.night===modes[s.mode][1];
    if(s.convoy&&[16,20].includes(s.night)&&rescueStats(s).teams<sector(s)){
      finish(s,'已有两队错过接应窗口，无法再接回三队。每四夜切换一次车队，提前留出开路时间。');
      return;
    }
    const event=s.convoy&&s.night>8?({10:7,14:9})[s.night]:({2:4,4:5,6:10,8:6,10:7,12:8,14:9,16:10,18:6,20:8,21:7,22:10})[s.night];
    if(!last&&event!=null)s.queue.push(event);
    if(s.mode==='long'&&[8,16].includes(s.night))s.queue.push(s.night===8?11:12);
    if(last){if(!s.queue.length)finish(s);return}
    s.night++;
    const before=s.power.join();
    trim(s);
    if(before!==s.power.join())s.report.push('电网收缩，已自动减载');
    s.used=false;
  }


  const charters=[['锅炉轮班 · 每夜热量 +5 粮 −2','深空监听 · 每夜科研 +3 士气 −3','照旧值守'],['熄灯守炉 · 每夜热量 +8 士气 −5','人造日出 · 每夜士气 +5 热量 −3','维持原样']];
  const supplies=[['燃烧备件',{mat:-4,heat:12}],['合成营养剂',{rp:-5,food:7}],['热汤聚餐',{food:-5,hope:10}]];
  const signalCosts=[{mat:-8,rp:-4},{mat:-12,rp:-9},{mat:-15,rp:-12}];
  const city=[['定居穹顶',{mat:-22,heat:-18},'每夜抵消 1 粮的来客消耗'],['移民航道',{food:-16,hope:-12},'外勤不再消耗口粮'],['气候阵列',{rp:-32,mat:-10},'塔台免风雪加价，磁雾仅需 1 研电']];
  function apply(s,delta){
    keys.forEach((k,i)=>{s[k]=clamp(s[k]+(delta[k]||0),caps[i])});
  }
  function valid(n,len){return Number.isInteger(n)&&n>=0&&n<len}
  // All public commands check the current phase and costs before any mutation.
  function act(s,cmd,i,j){
    if(s.result)return false;
    if(s.queue.length){
      if(cmd!=='choose')return false;
      const e=dilemma(s);
      if(!valid(i,e.choices.length))return false;
      const c=e.choices[i];
      if(!allowed(s,c))return false;
      apply(s,c.delta);
      if(c.rescue)s.crew.forEach((v,n)=>{if(v!==5){s.fat[n]=4;s.crew[n]=4}});
      if(s.queue[0]>=11)s.charter.push(i);
      s.queue.shift();
      note(s,e.name+' · '+c.name+'　'+summary(c.delta));
      if(s.closing&&!s.queue.length)finish(s);
      return true;
    }
    switch(cmd){
      case 'escort':{
        const order=orderInfo(s,i,j);
        if(!order||order.reason)return false;
        s.convoy.order={code:i,who:j};break;
      }
      case 'hold':
        if(!s.convoy?.order)return false;
        s.convoy.order=null;break;
      case 'job':
        if(!valid(i,5)||!valid(j,5)||s.crew[i]===5||(s.fat[i]===4&&j!==4))return false;
        s.crew[i]=j;break;
      case 'power':
        if(!valid(i,3)||![1,-1].includes(j)||!valid(s.power[i]+j,4)||s.power.reduce((a,b)=>a+b,0)+j>forecast(s).grid)return false;
        s.power[i]+=j;break;
      case 'build':
        if(!valid(i,3)||s.built.includes(i)||s.mat<builds[i][1])return false;
        s.mat-=builds[i][1];s.built.push(i);note(s,'扩建 · '+builds[i][0]);break;
      case 'tech':
        if(!valid(i,9)||s.tech.includes(i)||s.rp<tech[i][1]||(i%3&&!s.tech.includes(i-1)))return false;
        s.rp-=tech[i][1];s.tech.push(i);note(s,'突破 · '+tech[i][0]);break;
      case 'trip':{
        if(!valid(i,4)||!valid(j,5)||s.trip||outside(s,j)||s.fat[j]>=3||s.found.includes(i)||(i===3&&s.found.length<2))return false;
        const {food,heat,nights}=routeCost(s,i,j);
        if(s.food<food||s.heat<=heat||s.night+nights-1>modes[s.mode][1])return false;
        s.food-=food;s.heat-=heat;s.crew[j]=5;
        s.trip={id:i,who:j,left:nights};
        note(s,people[j][0]+' 出征 · '+roads[i][0]+'　'+summary({heat:-heat,food:-food}));break;
      }
      case 'supply':{
        if(!valid(i,3)||s.used)return false;
        const [name,delta]=supplies[i];
        if(!allowed(s,{delta}))return false;
        apply(s,delta);s.used=true;note(s,name+'　'+summary(delta));break;
      }
      case 'signal':{
        if(s.mode!=='hard'||s.signal===3)return false;
        const delta=signalCosts[s.signal];
        if(!allowed(s,{delta}))return false;
        apply(s,delta);s.signal++;note(s,'修复信标 '+s.signal+' 级');break;
      }
      case 'city':{
        if(!valid(i,3)||s.mode!=='long'||s.night<17||s.city.includes(i)||!missions(s)[i])return false;
        const [name,delta]=city[i];
        if(!allowed(s,{delta}))return false;
        apply(s,delta);s.city.push(i);note(s,'新城 · '+name+'　'+summary(delta));break;
      }
      case 'next':
        s.closing=s.night===modes[s.mode][1];advance(s);break;
      default:return false;
    }
    if(s.convoy?.order&&planned(s)?.reason)s.convoy.order=null;
    return true;
  }
  // Persist only numeric decisions. Replaying the journal rebuilds canonical data,
  // including pending events, even if the stored object contains extra fields.
  function game(mode='short',seed=1,version=2){
    const state=start(mode,seed),log=[];
    // Replay in-progress v1 journeys under their original victory conditions.
    if(version===1)state.convoy=null;
    let checkpoint=0;
    function run(cmd,i,j){
      if(!act(state,cmd,i,j))return false;
      if(['job','power','escort','hold'].includes(cmd)){
        log.length=checkpoint;
        const plan=['plan',...state.crew,...state.power],order=state.convoy?.order;
        if(order)plan.push(order.code,order.who);
        log.push(plan);
      }else{
        log.push([cmd,i??null,j??null]);checkpoint=log.length;
      }
      return true;
    }
    function save(){return JSON.stringify([version,mode,state.seed,log])}
    return {state,run,save};
  }
  function restore(raw){
    try{
      if(typeof raw!=='string'||raw.length>20000)return null;
      const [v,mode,seed,log]=JSON.parse(raw);
      if(![1,2].includes(v)||typeof mode!=='string'||!own(modes,mode)||seed!==(seed>>>0)||!Array.isArray(log)||log.length>300)return null;
      const g=game(mode,seed,v);
      for(const item of log){
        if(!Array.isArray(item)||typeof item[0]!=='string')return null;
        const [cmd,i,j]=item;
        if(cmd==='plan'){
          if(![9,11].includes(item.length)||g.state.result||g.state.queue.length)return null;
          if(g.state.convoy?.order)g.run('hold');
          for(let n=0;n<5;n++)if(g.state.crew[n]!==item[n+1]&&!g.run('job',n,item[n+1]))return null;
          for(const dir of [-1,1])for(let n=0;n<3;n++){
            if(!valid(item[n+6],4))return null;
            while((item[n+6]-g.state.power[n])*dir>0)if(!g.run('power',n,dir))return null;
          }
          if(item.length===11&&!g.run('escort',item[9],item[10]))return null;
        }else if(item.length!==3||!['next','choose','build','tech','supply','trip','signal','city'].includes(cmd)||
          ![i,j].every(n=>n===null||valid(n,10))||!g.run(cmd,i,j))return null;
      }
      return g;
    }catch{return null}
  }
  return {start,act,game,restore,estimate,forecast,routeCost,dilemma,allowed,summary,signed,charters,yieldOf,
    waves,terrain,partners,journals,sector,track,legView,rescueStats,hasTeam,orderInfo,planned,outside,closingRisk,
    missions,modes,people,jobs,keys,labels,caps,roads,tech,builds,supplies,signalCosts,city,offline};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Colony;
