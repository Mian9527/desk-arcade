'use strict';
(function (host) {
const materials = {
  i:'铁坯', c:'铜坯', s:'晶砂', g:'齿轮', w:'线圈', l:'透镜',
  f:'飞轮', e:'电芯', p:'棱镜', m:'马达', d:'表盘', a:'灯泡',
  k:'相机', n:'引擎', t:'光塔', r:'探星仪', h:'探照灯'
};
const press = {i:'g',c:'w',s:'l'}, kiln = {g:'f',w:'e',l:'p'};
const pairs = {gw:'m',gl:'d',wl:'a',ml:'k',fe:'n',ep:'t',np:'r',fa:'h'};
const machines = {
 b:['带',1,'传送带','可从任意方向进料，按箭头输出。拖动铺设，拐弯自动转向。'],
 q:['压',5,'冲压机','铁坯制齿轮，铜坯制线圈，晶砂制透镜。'],
 u:['装',8,'装配台','从不同方向送入两种匹配零件，自动选择配方。'],
 v:['筛',4,'分拣机','铜坯、线圈、电芯走箭头右侧的支路，其余直行。'],
 x:['分',4,'分流器','直行和箭头右侧轮流输出，一边堵住就走另一边。'],
 j:['合',3,'合流仓','轮流接收各方向来料，能暂存三件，按箭头送出。'],
 z:['炉',6,'精炼炉','齿轮制飞轮，线圈制电芯，透镜制棱镜。'],
 o:['桥',6,'立交桥','两条独立轨道，水平和竖直来料分别原向直行。'],
 d:['铸',15,'联铸台','两种原料直接合成马达、表盘或灯泡，不用冲压。精工四级可总装高阶产品。'],
 f:['炼',12,'直炼炉','铁坯、铜坯、晶砂直接变飞轮、电芯、棱镜，一台顶两台。'],
 t:['跃',3,'飞轨','跨过前方一格，送到第 2 格。能越过立柱、断沟和其他设备。'],
 a:['闸',5,'定量闸','先按配额向箭头右侧送货，再全部直行。堵住不会改道。联运四级可反过来排。'],
 y:['越',4,'长轨','一次跨过前方两格，送到第 3 格。可越过两排立柱。']
};
const cast={ic:'m',is:'d',cs:'a'},masterCast={...cast,ms:'k',ai:'h',ns:'r'};
const smelt={i:'f',c:'e',s:'p'};
const processing='qzudf';
const schools=[
 ['精工','联铸台 · 两种原料直接装配','直炼炉 · 原料一步精炼','热接 · 相邻加工设备直接供料，下道加工减 1 拍','总装模 · 联铸台可用半成品与原料直接总装'],
 ['联运','飞轨 · 越过一格障碍','定量闸 · 定量侧送，余货直行','长轨 · 越过两格障碍','反向排程 · 定量闸也可先直送、再侧送']
];
const divisions={regular:'常规',forge:'精工',cargo:'联运',hybrid:'协作'};
// Every shortcut recipe is material-equivalent to its multi-step counterpart.
// A waiting part and a finished article can both be returned to stock exactly.
const ingredients={i:'i',c:'c',s:'s'};
for(const table of [press,kiln,pairs]){
 for(const [input,output] of Object.entries(table))ingredients[output]=[...input].map(t=>ingredients[t]).join('')
}
function countParts(stock,t,n){
 for(const raw of ingredients[t])stock[raw]+=n
}
function parts(g){
 const used={i:0,c:0,s:0};
 for(const [k,d] of Object.entries(spec(g).goals))countParts(used,d.type,g.sent[k]||0);
 for(const bin of Object.values(g.bins))for(const it of bin)countParts(used,it.t,1);
 return used
}
const dx=[1,0,-1,0],dy=[0,1,0,-1],steps='rdlu';
const research = [
 ['快模','冲压用时减 1 拍','轻轨','每 5 格带减 1 元'],
 ['齿轮箱','装配用时减 1 拍','联运','分拣、合流、分流各减 2 元'],
 ['热回收','精炼用时减 1 拍','铸造','每台冲压机减 2 元'],
 ['双工位','冲压用时减 1 拍','悬索','立交桥减 4 元'],
 ['预热','精炼用时减 1 拍','陶瓷','每台精炼炉减 3 元'],
 ['快接','装配用时减 1 拍','标准件','每台装配台减 4 元'],
 ['直采','原料间隔减 1 拍','回购','总成本打八折']
];
// A route describes the machine and output at each cell. Docks are never part of a route.
function line(y,types,x=1){return [x,y,...[...types].map(t=>t+'r')]}
function path(x,y,dirs,special={}){
 return [x,y,...[...dirs].map((d,k)=>(special[k]||'b')+d)];
}
function order(name,hint,feed,dock,plan,options={}){
 const {long=false,period=3,walls=[],limit=86,tools='bq',initial=[],cap=0,par=0}=options;
 const W=long?13:11,H=long?9:7,fixed={},goals={},sources={};
 for(const [y,type,rate=period] of feed){fixed[y*W]='S';sources[y*W]={type,rate}}
 for(const [y,type,num,first,by] of dock){
  fixed[y*W+W-1]='D';goals[y*W+W-1]=first?{type,num,first,by}:{type,num}
 }
 for(const [x,y] of walls) fixed[y*W+x]='#';
 const blueprint={};
 for(const [sx,sy,...route] of plan){
  let x=sx,y=sy;
  for(const [m,d] of route){
   const i=y*W+x,dir=steps.indexOf(d);
   if(x<0||y<0||x>=W||y>=H||fixed[i]||!tools.includes(m)||dir<0||blueprint[i])throw Error(name+' 路径冲突 '+x+','+y);
   blueprint[i]=m+dir;x+=dx[dir]*reach(m);y+=dy[dir]*reach(m);
  }
 }
 const start={};
 for(const [x,y] of initial) start[y*W+x]=blueprint[y*W+x];
 const cells=Object.keys(blueprint).length;
 const cost=Object.values(blueprint).reduce((a,c)=>a+machines[c[0]][1],0);
 return {name,hint,W,H,sources,goals,fixed,tools,blueprint,start,limit,cap:cap||cost+Math.ceil(cost*.45),par:par||limit-15,cost,cells,
  maxMachines:options.maxMachines||0,quota:options.quota||0,reverse:!!options.reverse};
}
const short=[
 order('第一枚齿轮','选中向右的传送带，点亮两处缺口，再按「开机」。',[[3,'i']],[[3,'g',5]],
 [line(3,'bbbqbbbbb')],{initial:[1,2,4,5,6,8,9].map(x=>[x,3]),limit:48,par:26}),
 order('绕过立柱','拖动铺带绕开立柱，在直道上换一台冲压机。',[[4,'c']],[[2,'w',9]],
 [path(1,4,'rrruurrrrrr',{1:'q'})],{walls:[[5,4],[5,3],[6,3],[7,4],[3,2]],limit:61,par:40}),
 order('铜铁分家','分拣机向右时，铜坯转向下方。两条线各放一台冲压机。',[[1,'ic',2]],[[1,'g',7],[5,'w',7]],
 [line(1,'bvbbqbbbb'),path(2,2,'dddrrrrrrrr',{1:'q'})],{tools:'bqv',walls:[[5,3],[6,3]],limit:68,par:45}),
 order('电机试作','两条线路各冲压一次，送入同一座装配台。',[[1,'i'],[5,'c']],[[3,'m',8]],
 [path(1,1,'rrrrrdd',{2:'q'}),path(1,5,'rrrrruu',{2:'q'}),line(3,'ubbb',6)],{tools:'bqu',limit:72,par:55}),
 order('双班倒','单台每 3 拍一件，赶不上交期。分流给两台并联冲压机，再合流。',[[2,'i',1]],[[2,'g',24]],
 [line(2,'bxbbqbbjb'),path(2,3,'ddrrrrrruuu',{4:'q'})],{tools:'bqxj',limit:58,par:52,walls:[[5,3],[5,4]]}),
 order('一线两用','先分出铜坯，分别冲压，在线路交汇处装成灯泡。',[[1,'sc',2]],[[1,'a',10]],
 [line(1,'bvbbqbbub'),path(2,2,'ddrrrrrruuu',{3:'q'})],{tools:'bqvujx',limit:86,par:70,walls:[[5,2],[5,3]]}),
 order('十字栈桥','晶砂线从上方跨过铁线，再将透镜精炼成棱镜。',[[1,'s'],[4,'i']],[[4,'g',10],[6,'p',9]],
 [line(4,'bqbbobbbb'),path(1,1,'rrrrddd',{1:'q'}),path(5,5,'drrrrr',{2:'z'})],
 {tools:'bqoz',walls:[[3,3],[4,3],[6,3],[7,3],[8,5],[3,5]],limit:72,par:55}),
 order('黄铜快门','先装马达，再同透镜装成相机。装配台可以接收另一台的成品。',[[1,'i'],[3,'c'],[5,'s']],[[3,'k',9]],
 [path(1,1,'rrrdd',{1:'q'}),line(3,'bqbubbubb'),path(1,5,'rrrrrruu',{2:'q'})],
 {tools:'bquzovxj',limit:81,par:62,walls:[[5,4],[6,2],[7,2]]}),
 order('星夜远航','三条线都要先冲压、再精炼。先装引擎，再装探星仪。',[[1,'i'],[3,'c'],[5,'s']],[[3,'r',12]],
 [path(1,1,'rrrdd',{1:'q',2:'z'}),line(3,'bqzubbbub'),path(1,5,'rrrrrrruu',{2:'q',4:'z'})],
 {tools:'bquzovxj',limit:98,par:80,walls:[[6,4],[6,2],[5,4],[8,1]]})
];
function factory(level,side){
 const alt=side===1,all=[[1,'i'],[4,'c'],[7,'s']];
 const orderFor=(name,hint,dock,plan,extra={})=>order(name,hint,all,dock,plan,
 {long:true,tools:['bq','bqu','bquvxj','bquvxjz','bquvxjzo'][Math.min(4,level)],limit:102+level*9, ...extra});
 const rail=(y,t='q')=>line(y,('bb'+t).padEnd(11,'b'));
 const bend=(y,dirs,hot=false)=>path(1,y,dirs,hot?{1:'q',3:'z'}:{1:'q'});
 const motor=[bend(1,'rrrrrddd'),line(4,'bqbbbu'+'bbbbb')];
 const bulb=[bend(7,'rrrrruuu'),line(4,'bqbbbubbbbb')];
 const tower=[bend(7,'rrrrruuu',true),line(4,'bqbzbubbbbb')];
 const motorTop=[bend(4,'rrrrruuu'),line(1,'bqbbbubbbbb')];
 const core=[bend(1,'rrrrrddd',true),line(4,'bqbzbubbbbb')];
 switch(level){
 case 0:return orderFor('老厂复工','上、中两行各铺一条向右的传送带，途中各换一台冲压机。下路留待后用。',[[1,'g',14],[4,'w',14]],[rail(1),rail(4)],{par:58});
 case 1:return alt?orderFor('夜校灯火','把透镜接入线圈线，顶线可以拆掉回收。',[[4,'a',14]],bulb):
 orderFor('风扇作坊','将上路齿轮折向中路，与线圈装成马达。',[[4,'m',14]],motor);
 case 2:return alt?orderFor('灯具套装','铜坯一分为二，一路直接交线圈，另一路装灯泡。',[[4,'w',10],[7,'a',10]],
 [line(4,'bxbbqbbbbbb'),path(2,5,'drrrrd',{2:'q'}),line(7,'bqbbbubbbbb')]):
 orderFor('电车备件','同时供应齿轮和马达。分流器能让堵塞的一侧自动让行。',[[1,'g',10],[4,'m',10]],
 [line(1,'bxbbqbbbbbb'),path(2,2,'drrrrd',{2:'q'}),line(4,'bqbbbubbbbb')]);
 case 3:return alt?orderFor('储能电网','线圈和透镜分别精炼，再装成光塔。',[[4,'t',18]],tower):
 orderFor('动力革新','把两道精炼工序加进原有的马达生产线。',[[4,'n',18]],core);
 case 4:return alt?orderFor('海岸信号','顶线另交飞轮，另两路装成光塔。',[[1,'f',20],[4,'t',20]],[rail(1,'qz'),...tower]):
 orderFor('新闻列车','马达送顶线。底部独立生产透镜，两路同时交货。',[[1,'m',20],[7,'l',24]],[...motorTop,rail(7)]);
 case 5:return alt?orderFor('港口探照灯','灯泡从下路并入中线，再与上方的飞轮装配。',[[4,'h',20]],
 [bend(7,'rrrrruuu'),line(4,'bqbbbubbubb'),bend(1,'rrrrrrrrddd',true)]):
 orderFor('测绘相机','先在中路汇成马达，再送入透镜。',[[4,'k',20]],
 [bend(1,'rrrrrddd'),line(4,'bqbbbubbubb'),bend(7,'rrrrrrrruuu')]);
 case 6:return alt?orderFor('镜厂联营','将透镜分往表盘线和灯泡线。分流器向上时，右支朝东。',[[1,'d',14],[4,'a',14]],
 [line(1,'bqbbbubbbbb'),line(4,'bqbbobbbubb'),path(1,7,'rrrruuu',{1:'q',5:'x'}),path(5,3,'uru'),path(6,6,'rrruu')]):
 orderFor('双路电网','冲压后分流线圈，一路装马达，一路精炼装光塔。',[[4,'m',14],[7,'t',14]],
 [bend(1,'rrrrrddd'),line(4,'bqxbbubbbbb'),path(3,5,'drrrrrd',{2:'z'}),line(7,'bqbzbbbubbb')]);
 default:return alt?orderFor('群星灯塔','精炼后的棱镜既要交货也要总装。向上的分流器可以向右出货。',[[4,'r',23],[7,'p',9]],[bend(1,'rrrrrddd',true),line(4,'bqbzbubbubb'),path(1,7,'rrrrrrrruuu',{1:'q',3:'z',8:'x'}),line(7,'bb',10)],{limit:220,par:205}):orderFor('星空计划','总装需要引擎与棱镜。三条精炼线和两级装配缺一不可。',[[4,'r',27]],
 [bend(1,'rrrrrddd',true),line(4,'bqbzbubbubb'),bend(7,'rrrrrrrruuu',true)],{limit:178,par:160});
 }
}
const routes=Array.from({length:8},(_,i)=>[factory(i,0),factory(i,1)]);
function reach(m){return m==='t'?2:m==='y'?3:1}

// Commissioned projects replace the even-numbered regular jobs by default.
// Each route is also a playable reference layout used by the drawing overlay.
function commission(name,hint,goals,plan,limit,par,options={}){
 const walls=[];
 for(const x of options.gaps||[])for(let y=0;y<9;y++)walls.push([x,y]);
 return order(name,hint,[[1,'i'],[4,'c'],[7,'s']],goals,plan,
  {long:true,tools:'bquvxjzodftay',walls,limit,par,...options});
}
const projects={
 1:{
  forge:commission('一模成型','只有 1 个机位。把铁坯、铜坯直接送进联铸台，省去两台冲压机。',[[4,'m',12]],
   [path(1,1,'rrrrrddd'),line(4,'bbbbbdbbbbb')],106,90,{maxMachines:1}),
  cargo:commission('越沟夜灯','用飞轨从沟边越过一格，把冲压好的线圈和透镜送进装配台。',[[4,'a',13]],
   [line(4,'bqbbtbubbb'),path(1,7,'rrrrrruuu',{1:'q',4:'t'})],108,91,{gaps:[6]})
 },
 3:{
  forge:commission('机舱试车','四个机位分给三台直炼炉和一座装配台。晶砂线要先交一批棱镜。',
   [[4,'n',16],[7,'p',13,6,52]],[path(1,1,'rrrrrddd',{2:'f'}),line(4,'bbfbbubbbbb'),line(7,'bbfbbbbbbbb')],136,117,{maxMachines:4}),
  cargo:commission('电车首班','中路的定量闸先将线圈侧送到底线。首班发走后，线圈直行参与马达装配。',
   [[4,'m',14],[7,'w',7,7,41]],
   [path(1,1,'rrrrrrddd',{1:'q',4:'t'}),line(4,'bqabtbubbb'),path(3,5,'ddrrrrrrrr',{4:'t'})],136,119,{quota:7,gaps:[6]}),
  hybrid:commission('空中钟楼','联铸台用铁坯和晶砂做表盘。飞轨既能跨沟，也能跨过中间的线圈线。',
   [[1,'d',13],[4,'w',18,8,44]],
   [line(1,'bbbbtbdbbb'),line(4,'bqbbtbbbbb'),path(1,7,'rrrrrruuuuu',{4:'t',8:'t'})],128,107,{maxMachines:2,gaps:[6]})
 },
 5:{
  forge:commission('快门连拍','铁坯分给齿轮和马达。联铸台紧挨装配台供料可触发热接，省去一拍。',
   [[1,'g',15,5,48],[4,'k',17,6,62]],
   [line(1,'bbxbqbbbbbb'),path(3,2,'dd'),line(4,'bbdubbbbbbb'),path(1,7,'rrruuu',{4:'q'})],151,137,{maxMachines:4}),
  cargo:commission('两岸动力','长轨能越过两排立柱。电芯优先送到下路，之后配合飞轮生产引擎；透镜另走底边。',
   [[4,'n',16],[7,'e',8,8,58],[8,'l',17,8,55]],
   [path(1,1,'rrrrrrddd',{1:'q',2:'z',4:'y'}),line(4,'bqzaybubb'),path(4,5,'ddrrrrrr',{3:'y'}),path(1,7,'drrrrrrrrr',{2:'q',5:'y'})],174,157,{quota:8,gaps:[6,7]}),
  hybrid:commission('灯塔检修','飞轮先经定量闸下送，与联铸的灯泡装成探照灯。给上路留够末班飞轮。',
   [[1,'f',9],[4,'h',12,9,87]],
   [line(1,'bbfbtbabbb'),line(4,'bbbdtbubbb'),path(1,7,'rrruuu'),path(8,2,'dd')],157,141,{quota:12,maxMachines:3,gaps:[6]})
 },
 7:{
  forge:commission('深空船坞','分出铁坯和晶砂交付备件，主线直炼后装成引擎。联铸台装上总装模，可用引擎和晶砂直接做探星仪。',
   [[1,'g',13,6,54],[4,'r',18,6,78],[7,'p',13,6,60]],
   [line(1,'bbxbqbbbbbb'),path(3,2,'drrrd',{2:'f'}),line(4,'bbfbbubdbbb'),path(1,7,'rru',{2:'x'}),line(7,'bfbbbbbb',4),path(3,6,'rrrrruu')],184,158,{maxMachines:6}),
  cargo:commission('三港联调','两道闸都选先直送。上路备齐齿轮才送装配，中路备齐马达再向下送，底线总装相机。',
   [[1,'g',9,9,45],[4,'m',9,9,101],[7,'k',16]],
   [line(1,'bqbaybbbb'),path(4,2,'dd'),line(4,'bqbuybabb'),path(9,5,'dd'),line(7,'bqbbybubb')],204,179,{quota:9,reverse:true,gaps:[6,7]}),
  hybrid:commission('极昼列车','上路先侧送飞轮给探照灯，下路朝上的闸先侧送晶砂去直炼。两闸共用配额，先保棱镜专列。',
   [[1,'f',10],[4,'h',12,5,111],[7,'p',12,10,72]],
   [line(1,'bbfbybabb'),path(9,2,'dd'),line(4,'bbbdybubb'),path(1,7,'rrruuu',{3:'a'}),line(7,'yfbbb',5)],198,171,{quota:12,maxMachines:4,gaps:[6,7]})
 }
};


const keys=Object.keys;
function ranks(g){
 const cargo=g.tech.filter(n=>n===1).length;
 return [g.tech.length-cargo,cargo];
}
function prospect(g,level,project){
 if(!Object.hasOwn(projects,level)||!Object.hasOwn(projects[level],project))return null;
 const major=(level+1)/2,need=project==='hybrid'?[major-1,major-1]:project==='forge'?[major,0]:[0,major];
 const rank=ranks(g),deficit=need.map((n,i)=>Math.max(0,n-rank[i])),choices=level-g.level;
 return {need,deficit,choices,possible:choices>=deficit[0]+deficit[1]}
}
function permits(g){
 if(g.mode!=='long'||!projects[g.level])return ['regular'];
 const [forge,cargo]=ranks(g),need=(g.level+1)/2,base=forge>cargo?'forge':'cargo';
 const list=[base];
 if(need>1&&Math.min(forge,cargo)>=need-1){
  if(g.tech.at(-1)===(base==='forge'?1:0))list.unshift('hybrid');
  else list.push('hybrid')
 }
 return [...list,'regular']
}
function toolsFor(g){
 const base=routes[g.level][g.tech.at(-1)||0].tools,[forge,cargo]=ranks(g);
 return base+(forge?'d':'')+(cargo?'t':'')+(forge>=2?'f':'')+(cargo>=2?'a':'')+(cargo>=3?'y':'')
}
const specs=new Map();
function spec(g){
 if(g.mode==='short')return short[g.level];
 const tag=g.level+':'+g.tech.join('')+':'+g.project+':'+Number(g.limited);
 if(!specs.has(tag)){
  const a=g.project==='regular'?routes[g.level][g.tech.at(-1)||0]:projects[g.level][g.project];
  const s={...a,tools:toolsFor(g)};
  if(g.limited){
   s.goals=Object.fromEntries(Object.entries(a.goals).map(([k,d])=>[k,{...d}]));
   if(g.level===7&&g.project==='cargo'){
    Object.assign(s.goals[64],{num:7,first:7});
    s.hint='齿轮和马达的直送量不同。中路闸换成分流器，先只直送 7 件，再扳到侧路。'
   }else if(g.level===7&&g.project==='hybrid'){
    s.goals[103].num=10;
    s.hint='棱镜只需 10 件，探照灯仍要 12 件。下路闸换成分流器，先侧送 10 件，余料直行。'
   }else if(g.level===7){
    s.hint='顶线直送和底线侧送各限 13 件。看调度台计数，及时把余料拨往总装。'
   }else if(g.level===5&&g.project==='forge'){
    s.hint='铁坯只有 32 件。分流器直送满 15 件，就扳到只侧送，留够 17 台相机用料。'
   }
   s.stock={i:0,c:0,s:0};
   for(const d of Object.values(s.goals))countParts(s.stock,d.type,d.num);
   s.blueprint={...a.blueprint};
   if(g.level===7&&g.project==='cargo')s.blueprint[61]='x0';
   if(g.level===7&&g.project==='hybrid')s.blueprint[95]='x3';
   s.tools+=s.tools.includes('x')?'':'x';
  }
  specs.set(tag,s)
 }
 return specs.get(tag)
}
function recipes(g,m){
 return m==='d'?(ranks(g)[0]>=4?masterCast:cast):m==='f'?smelt:m==='q'?press:m==='z'?kiln:pairs;
}
function price(g,m){
 const cut={q:[2,2],x:[1,2],j:[1,2],v:[1,2],o:[3,4],z:[4,3],u:[5,4]}[m];
 return machines[m][1]-(cut&&g.tech[cut[0]]===1?cut[1]:0);
}
function delay(g,m){
 if(m==='d'||m==='f')return 1+delay(g,m==='d'?'u':'z');
 return ({q:3,z:4,u:4})[m]-({q:[0,3],z:[2,4],u:[1,5]})[m].filter(i=>g.tech[i]===0).length;
}
function measure(g,layout=g.layout){
 let cost=0,belts=0,machines=0;
 for(const c of Object.values(layout)){
  cost+=price(g,c[0]);if(c[0]==='b')belts++;
  if(processing.includes(c[0]))machines++
 }
 if(g.tech[0]===1)cost-=Math.floor(belts/5);
 if(g.tech[6]===1)cost=Math.ceil(cost*.8);
 return {cost,cells:keys(layout).length,machines};
}
function problem(g){
 const {cost,machines}=measure(g),a=spec(g);
 if(cost>a.cap)return '超出预算，请先拆除闲置线路。';
 if(a.maxMachines&&machines>a.maxMachines)return '机位不足，最多可运行 '+a.maxMachines+' 台加工设备。可改用联铸台或直炼炉。';
 return ''
}
function flush(g){
 // Clearing cargo returns its ingredients, but does not restart a dispatch batch.
 const flags={};
 for(const [k,f] of Object.entries(g.flags||{})){
  if(f.served)flags[k]={served:f.served};
  if(g.layout[k]?.[0]==='x')flags[k]={...f};
 }
 g.bins={};g.flags=flags;g.jams={};g.arrivals={};g.stops=[];
 if(g.limited)g.issued=parts(g)
}
function track(g){
 const {cost,cells}=measure(g);
 g.peak=Math.max(cost,g.peak);g.space=Math.max(cells,g.space);
}
function reset(g,clean=false){
 if(clean)g.layout={...spec(g).start};
 g.tick=0;g.peak=0;g.space=0;g.sent={};g.status='play';g.history=[];g.flags={};
 flush(g);return g;
}
function enter(g,project=permits(g)[0]){
 g.project=project;g.quota=5;g.reverse=false;g.limited=false;delete g.issued;
 const a=spec(g);
 // Keep the original plan wherever a new dock or a trench did not claim a cell.
 g.layout=Object.fromEntries(Object.entries(g.layout).filter(([k,c])=>!a.fixed[k]&&a.tools.includes(c[0])));
 return reset(g)
}
function switchProject(g,project){
 if(g.mode!=='long'||project===g.project||!permits(g).includes(project))return false;
 enter(g,project);return true
}
function schedule(g,qty,reverse=false){
 if(g.status!=='play'||g.tick||!Number.isInteger(qty)||qty<1||qty>30||typeof reverse!=='boolean'||ranks(g)[1]<(reverse?4:2))return false;
 g.quota=qty;g.reverse=reverse;return true
}
function limitedTrial(g){
 if(g.mode!=='long'||g.project==='regular'||g.tick||g.limited)return false;
 g.limited=true;g.issued={i:0,c:0,s:0};return true
}
function divert(g,k,position){
 if(g.mode!=='long'||g.status!=='play'||g.layout[k]?.[0]!=='x'||![0,1,2].includes(position))return false;
 (g.flags[k]??={}).lever=position;return true
}
function watch(g,k,side,qty){
 if(g.mode!=='long'||g.status!=='play'||g.layout[k]?.[0]!=='x'||!['straight','side'].includes(side))return false;
 if(!Number.isInteger(qty)||qty<0||qty>99||(qty&&qty<=(g.flags[k]?.[side]||0)))return false;
 const f=g.flags[k]??={};
 if(qty)f.bell={side,qty};else delete f.bell;
 return true
}
function create(mode='short',level=0,tech=[]){
 if(!['short','long'].includes(mode)||!Number.isInteger(level)||level<0||level>=(mode==='long'?8:short.length)||!Array.isArray(tech)||tech.length!==(mode==='long'?level:0)||tech.some(n=>n!==0&&n!==1))throw Error('无效订单');
 const g={mode,level,tech:tech.slice(),stars:tech.map(()=>1),layout:{},project:'regular',quota:5,reverse:false,limited:false};
 return mode==='long'?enter(g):reset(g,true);
}
function next(g,choice){
 if(g.status!=='win'||g.mode!=='long'||g.limited||g.level>=7||![0,1].includes(choice))return false;
 g.stars.push(stars(g));g.tech.push(choice);g.level++;enter(g);return true;
}
function valid(g,k,c){
 const a=spec(g);
 return Number.isInteger(+k)&&String(+k)===String(k)&&+k>=0&&+k<a.W*a.H&&!a.fixed[k]&&
 (c===null||(typeof c==='string'&&/^[a-z][0-3]$/.test(c)&&a.tools.includes(c[0])));
}
function build(g,changes){
 if(g.status!=='play')return false;
 const layout={...g.layout},changed=[];
 for(const [k,c] of Object.entries(changes)){
  if(!valid(g,k,c))return false;
  if((layout[k]||null)===c)continue;
  changed.push(k);if(c)layout[k]=c;else delete layout[k];
 }
 if(!changed.length)return false;
 const {cost}=measure(g,layout);
 if(cost>spec(g).cap&&cost>=measure(g).cost)return false;
 g.history.push(g.layout);if(g.history.length>60)g.history.shift();
 g.layout=layout;
 for(const k of changed){delete g.bins[k];delete g.flags[k];delete g.jams[k]}
 if(g.limited)g.issued=parts(g);
 return true;
}
function undo(g){
 if(g.status!=='play'||!g.history.length)return false;
 const old=g.history.pop();
 for(const k of new Set([...keys(old),...keys(g.layout)]))if(old[k]!==g.layout[k]){
  delete g.bins[k];delete g.flags[k];delete g.jams[k];
 }
 g.layout=old;if(g.limited)g.issued=parts(g);return true;
}
function combine(table,a,b){return table[a+b]||table[b+a]}
function accepts(g,m,bin,t,d){
 if(m==='o')return !bin.some(it=>(it.d%2)===(d%2));
 if(m==='j')return bin.length<3;
 if(m==='u'||m==='d'){
  const table=recipes(g,m);
  return bin.length?bin[0].wait&&!!combine(table,bin[0].t,t):keys(table).some(p=>p.includes(t))
 }
 return !bin.length&&(!processing.includes(m)||!!recipes(g,m)[t]);
}
function insert(g,k,m,t,d,from){
 const bin=g.bins[k]||=[],it={t,d,at:g.tick,ready:g.tick+1};
 if(reach(from)>1)it.flight=reach(from);
 if(processing.includes(m)){
  const pair=m==='u'||m==='d',table=recipes(g,m);
  if(processing.includes(from)&&ranks(g)[0]>=3)it.hot=true;
  if(pair&&!bin.length)it.wait=true;
  else{
   it.input=t;
   if(pair){
    const mate=bin.pop();it.mate=mate.t;
    if(mate.hot)it.hot=true;
   }
   it.t=pair?combine(table,it.mate,t):table[t];
   it.ready=g.tick+Math.max(1,delay(g,m)-(it.hot?1:0));
  }
 }
 bin.push(it);g.bins[k]=bin;
}
function neighbor(a,k,d,n=1){
 const x=k%a.W+dx[d]*n,y=Math.floor(k/a.W)+dy[d]*n;
 return x<0||y<0||x>=a.W||y>=a.H?-1:y*a.W+x;
}
function stars(g){
 const a=spec(g);
 return g.status==='win'?1+Number(g.tick<=a.par)+Number(g.peak<=a.cost&&g.space<=a.cells):0;
}
function missed(g){
 return Object.entries(spec(g).goals).filter(([k,d])=>d.first&&g.tick>=d.by&&(g.sent[k]||0)<d.first)
}
function exits(g,k,it){
 const code=g.layout[k]||'S0',m=code[0],front=+code[1],side=(front+1)%4,f=g.flags[k];
 if(m==='o')return [it.d];
 if(m==='x'){
  if(f?.lever)return [f.lever===1?front:side];
  return f?.branch?[side,front]:[front,side]
 }
 if(m==='a')return [(((f?.served||0)<g.quota)!==g.reverse)?side:front];
 if(m==='v'&&'cwe'.includes(it.t))return [side];
 return [front]
}
// Only identify a hard obstruction when no offered exit can take the part.
// Ordinary backpressure at a busy machine is expected and needs no repair.
function fault(g,k){
 const a=spec(g),m=g.layout[k]?.[0]||'S';
 if(!g.jams[k]||!g.bins[k])return '';
 for(const it of g.bins[k]){
  if(it.wait||it.ready>g.tick)continue;
  const reasons=exits(g,k,it).map(d=>{
   const to=neighbor(a,+k,d,reach(m)),dest=g.layout[to]?.[0]||a.fixed[to],name=materials[it.t];
   if(to<0)return '出口朝向厂外，旋转设备';
   if(!dest)return (reach(m)>1?'轨道落点':'出口')+'缺少接货设备';
   if(dest==='#')return a.W===13?'出口落在断沟内，调整轨道长度或起点':'前方有立柱，请绕行';
   if(dest==='S')return '出口朝向进料口';
   if(dest==='D'){
    const goal=a.goals[to];
    if(goal.type!==it.t)return '这里收'+materials[goal.type]+'，送来的是'+name;
    if(g.limited&&g.sent[to]===goal.num)return '此货口已满单。清货返库，再将余料分到其他线路';
    return ''
   }
   if(!processing.includes(dest))return '';
   const empty=accepts(g,dest,[],it.t,d);
   if(!empty)return machines[dest][2]+'无法加工'+name+'，检查配方';
   const held=g.bins[to]?.[0];
   if(held?.wait&&!combine(recipes(g,dest),held.t,it.t))return name+'不能与台内的'+materials[held.t]+'配对';
   return ''
  });
  if(reasons.length&&reasons.every(Boolean))return reasons[0]
 }
 return ''
}
function diagnose(g){
 const a=spec(g),issues=[];
 const required=new Set(Object.entries(a.goals).flatMap(([k,d])=>g.sent[k]===d.num?[]:[...ingredients[d.type]]));
 const add=(k,msg)=>issues.push({k:+k,msg:(Math.floor(k/a.W)+1)+' 行 '+(k%a.W+1)+' 列 · '+msg});
 for(const [k,code] of Object.entries(g.layout)){
  if(code[0]==='a'&&a.quota&&a.blueprint[k]===code&&(g.quota!==a.quota||g.reverse!==a.reverse)){
   add(k,'当前定量闸先'+(g.reverse?'直送':'侧送')+g.quota+' 件，图纸建议先'+(a.reverse?'直送':'侧送')+a.quota+' 件');
  }
 }
 for(const k of keys(g.jams)){
  if(!g.bins[k]?.some(it=>[...ingredients[it.t]].some(t=>required.has(t))))continue;
  const reason=fault(g,k);
  if(reason)add(k,reason)
 }
 if(!issues.length&&g.limited){
  for(const [k,code] of Object.entries(g.layout)){
   if(code[0]!=='x')continue;
   const f=g.flags[k];
   add(k,'已直送 '+(f?.straight||0)+'、侧送 '+(f?.side||0)+' 件。检查余料分配，可设到数暂停')
  }
 }
 return issues
}
function outcome(g){
 const a=spec(g);
 if(missed(g).length)return 'lose';
 return keys(a.goals).every(k=>g.sent[k]===a.goals[k].num)?'win':g.tick>=a.limit?'lose':'play';
}
function step(g){
 const a=spec(g);
 if(g.status!=='play'||problem(g))return false;
 track(g);g.tick++;g.arrivals={};g.stops=[];
 const taken=new Set(),pending=[];
 for(const [k,list] of Object.entries(g.bins)){
  const m=g.layout[k]?.[0]||'S';
  for(const it of m==='o'?list:list.slice(0,1)){
   if(it.wait||it.ready>g.tick)continue;
   pending.push({k:+k,it,dirs:exits(g,k,it),m});
  }
 }
 // Drain from the downstream end. A vacated cell can receive once in this beat.
 // Fair arbitration at junctions prevents a busy input starving its neighbors.
 function drain(fallback){
  let progress;
  do {
   progress=false;
   const bids=new Map();
   for(const p of pending){
    if(p.moved)continue;
    for(const d of fallback?p.dirs:p.dirs.slice(0,1)){
     const k=neighbor(a,p.k,d,reach(p.m)),m=g.layout[k]?.[0]||a.fixed[k];
     if(!m||m==='#'||m==='S')continue;
     const lane=2*k+(m==='o'?d%2:0);
     if(taken.has(lane))continue;
     if(m==='D'?a.goals[k].type!==p.it.t||(g.limited&&g.sent[k]===a.goals[k].num):!accepts(g,m,g.bins[k]||[],p.it.t,d))continue;
     const priority=(d-(g.flags[k]?.turn||0)+4)%4;
     if(!bids.has(lane)||priority<bids.get(lane).priority)bids.set(lane,{p,k,m,d,priority});
     break;
    }
   }
   for(const [lane,{p,k,m,d}] of bids){
    const bin=g.bins[p.k];
    bin.splice(bin.indexOf(p.it),1);
    if(!bin.length)delete g.bins[p.k];
    if(m==='D'){
     g.sent[k]=Math.min(a.goals[k].num,(g.sent[k]||0)+1);
     g.arrivals[k]=d;
    }
    else insert(g,k,m,p.it.t,d,p.m);
    taken.add(lane);p.moved=true;progress=true;
    (g.flags[k]??={}).turn=(d+1)%4;
    if(p.m==='x'){
     const f=g.flags[p.k]??={};f.branch=d===+g.layout[p.k][1];
     if(g.mode==='long'){
      const out=f.branch?'straight':'side';f[out]=(f[out]||0)+1;
      if(f.bell?.side===out&&f[out]>=f.bell.qty){
       g.stops.push(p.k);delete f.bell
      }
     }
    }
    if(p.m==='a'){
     const f=g.flags[p.k]??={};f.served=(f.served||0)+1
    }
   }
  }while(progress);
 }
 drain(false);
 if(pending.some(p=>!p.moved&&p.m==='x'))drain(true);
 g.jams={};
 for(const p of pending)if(!p.moved)g.jams[p.k]=true;
 for(const [k,{type,rate}] of Object.entries(a.sources)){
  const f=g.flags[k]??={};
  if(!g.bins[k]&&g.tick>=(f.due||0)){
   const t=type[(f.count||0)%type.length];
   if(g.limited){
    if(g.issued[t]>=a.stock[t])continue;
    g.issued[t]++
   }
   g.bins[k]=[{t,d:0,at:g.tick,ready:g.tick+1}];
   f.count=(f.count||0)+1;f.due=g.tick+Math.max(1,rate-Number(g.tech[6]===0));
  }
 }
 g.status=outcome(g);
 return true;
}
function save(g){return JSON.stringify({...g,v:2,history:undefined,arrivals:undefined,stops:undefined})}
function restore(raw){
 try{
  if(typeof raw!=='string'||raw.length>80000)return null;
  const s=JSON.parse(raw),g=create(s.mode,s.level,s.tech);
  if(s.v===1){
   // Earlier campaigns keep the exact job and factory already in progress.
   g.project='regular';
  }else if(s.v===2){
   if(!permits(g).includes(s.project))return null;
   g.project=s.project;
   if(typeof s.reverse!=='boolean'||((s.quota!==5||s.reverse!==false)&&!schedule(g,s.quota,s.reverse)))return null;
   if(s.limited!==undefined&&s.limited!==false&&(s.limited!==true||!limitedTrial(g)))return null;
  }else return null;
  const a=spec(g);
  const int=(i,n)=>Number.isInteger(i)&&i>=0&&i<=n;
  const dict=o=>o&&typeof o==='object'&&!Array.isArray(o);
  if(s.mode!==g.mode||s.level!==g.level||!int(s.tick,a.limit)||!int(s.peak,a.cap)||!int(s.space,a.W*a.H)
   ||!Array.isArray(s.stars)||s.stars.length!==g.tech.length||s.stars.some(i=>!int(i,3)||!i))return null;
  if(![s.layout,s.bins,s.flags,s.sent,s.jams].every(dict))return null;
  for(const [k,c] of Object.entries(s.layout))if(!c||!valid(g,k,c))return null;
  g.layout=s.layout;
  if(measure(g).cost>Math.max(...routes.flat().map(r=>r.cap),...Object.values(projects).flatMap(group=>Object.values(group).map(r=>r.cap))))return null;
  const onGrid=k=>int(+k,a.W*a.H-1)&&String(+k)===k&&(g.layout[k]||a.sources[k]||a.goals[k]);
  for(const [k,n] of Object.entries(s.sent))if(!onGrid(k)||!a.goals[k]||!int(n,Math.min(s.tick,a.goals[k].num)))return null;
  for(const [k,bin] of Object.entries(s.bins)){
   const m=g.layout[k]?.[0];
   if(!onGrid(k)||a.goals[k]||!Array.isArray(bin)||!bin.length||bin.length>(m==='j'?3:m==='o'?2:1))return null;
   for(const it of bin){
    if(!dict(it)||!keys(materials).includes(it.t)||!int(it.d,3)||!int(it.at,s.tick)||!int(it.ready,s.tick+5)||it.ready<=it.at||(it.wait!==undefined&&(!['u','d'].includes(m)||it.wait!==true)))return null;
    if(it.flight!==undefined&&(![2,3].includes(it.flight)||!a.tools.includes(it.flight===2?'t':'y')))return null;
    if(it.hot!==undefined&&(it.hot!==true||ranks(g)[0]<3||!m||!processing.includes(m)))return null;
    if(it.input!==undefined){
     if(!keys(materials).includes(it.input)||!m||!processing.includes(m))return null;
     const table=recipes(g,m),paired=m==='u'||m==='d';
     if(paired?!keys(materials).includes(it.mate):it.mate!==undefined)return null;
     if((paired?combine(table,it.mate,it.input):table[it.input])!==it.t)return null;
    }else if(it.mate!==undefined)return null;
   }
  }
  for(const [k,f] of Object.entries(s.flags)){
   if(!onGrid(k)||!dict(f))return null;
   for(const [t,v] of Object.entries(f)){
    if(t==='served'){
     if(g.layout[k]?.[0]!=='a'||!int(v,s.tick))return null;
    }else if(t==='bell'){
     if(g.mode!=='long'||g.layout[k]?.[0]!=='x'||!dict(v)||!['straight','side'].includes(v.side)||!int(v.qty,99)||v.qty<=(f[v.side]||0))return null;
    }else if(['lever','straight','side'].includes(t)){
     if(g.mode!=='long'||g.layout[k]?.[0]!=='x'||!int(v,t==='lever'?2:s.tick))return null
    }else if(t==='branch'?typeof v!=='boolean':!['turn','count','due'].includes(t)||!int(v,t==='turn'?3:s.tick+3))return null
   }
  }
  for(const [k,v] of Object.entries(s.jams))if(!onGrid(k)||v!==true||!s.bins[k])return null;
  for(const k of ['stars','bins','flags','sent','jams','tick','peak','space'])g[k]=s[k];
  if(g.limited){
   g.issued=parts(g);
   if(!dict(s.issued)||keys(a.stock).some(t=>g.issued[t]!==s.issued[t]||g.issued[t]>a.stock[t]))return null;
  }
  g.status=outcome(g);
  if(g.status!==s.status)return null;
  return g;
 }catch{return null}
}
const api={short,routes,research,materials,machines,press,kiln,pairs,create,spec,measure,price,delay,build,undo,flush,step,stars,reset,next,save,restore,dx,dy,neighbor,
 projects,schools,divisions,ranks,prospect,permits,switchProject,schedule,recipes,reach,problem,missed,limitedTrial,divert,watch,parts,ingredients,fault,diagnose};
if(typeof module!=='undefined')module.exports=api;
else host.Mill=api;
})(globalThis);
