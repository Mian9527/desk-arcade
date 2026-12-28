'use strict';
// The lesson never advances a turn. It checks a real plan and points to the
// next relevant control, so undo, detours and a replay use the same rules.
const FloodLesson=(()=>{
 const E=typeof module!=='undefined'?require('./engine.js'):window.FloodEngine;
 const rounds=[
  {title:'水陆并行',target:{bus:'school',boat:'dock',gate:0,work:''},
   jobs:{
    bus:'巴士能坐 8 人。点「小学」，一趟接走全部学生。',
    boat:'码头没有公路。选「冲锋舟」，再点「老码头」接走 4 人。',
    gate:'这轮河位安全，点东闸选「关闭」，把蓄洪空间留给下一轮。',
    work:'先保留建材。选工程队，再点已选的工程取消。'
   },go:'两条路线都已亮起，预计救出 12 人。点「执行本轮」。'},
  {title:'开闸保电',target:{gate:1,work:'',bus:'farm',boat:'dock'},
   jobs:{
    gate:'河位到 6 格，医院会停电。点「东闸」开 1 格，观察河位降到 5 格。',
    work:'开一格闸就能保住供电。选工程队，点已选工程取消。',
    bus:'东圩只蓄了 1 格水，公路还通。选「巴士」去「东圩村」。',
    boat:'码头还有 8 人。派「冲锋舟」再去「老码头」接 4 人。'
   },go:'河位 5 格，医院有电。点「执行本轮」，这轮又能救 12 人。'},
  {title:'公路变航道',target:{gate:2,boat:'farm',work:'road',bus:'hospital'},
   jobs:{
    gate:'试着给村子开一条水路。选「东闸」开 2 格，看看东圩的公路。',
    boat:'蓄水达到 2 格，巴士进不去。派「冲锋舟」去「东圩村」接最后 4 人。',
    work:'医院门前发生塌方。让「工程队」消耗 1 份建材「修山路」。',
    bus:'山路已通，选「巴士」去「医院」。工程在本轮就能生效。'
   },go:'车走山路，船进村子。点「执行本轮」，再接回 12 人。'}
 ];
 function next(round,plan,unit,advice){
  const lesson=rounds[round-1];
  if(!lesson)return null;
  const {title,jobs,go}=lesson;
  const target=advice||lesson.target;
  if(Object.keys(target).every(k=>target[k]===lesson.target[k]))return standard(lesson.target);
  const job=['gate','work','bus','boat'].find(k=>plan[k]!==target[k]);
  if(!job)return {title,job:'',text:'观察地图上的通行路线，确认后执行。',focus:'#commit'};
  const names={gate:'东闸',work:'工程队',bus:'巴士',boat:'冲锋舟'};
  const value=job==='gate'?target.gate:target[job]||plan[job];
  const text=job==='gate'?'东闸分走 '+value+' 格水。留意圩区蓄水，满 4 格也会断电。':
   !target[job]?'先让'+names[job]+'待命，再点一次已选指令就能取消。':
   job==='work'?'可让工程队'+E.works[value]+'。每轮只能施工一次，消耗 1 份建材。':
   '建议派'+names[job]+'去'+E.places[value]+'。金框表示当前可达，你也可以试试其他路线。';
  return {title,job,text,focus:unit===job?'[data-option="'+value+'"]':'[data-unit='+job+']'};
  function standard(target){
  const job=Object.keys(target).find(k=>plan[k]!==target[k]);
  if(!job)return {title,job:'',text:go,focus:'#commit'};
  const value=job==='work'&&!target.work?plan.work:target[job];
  const focus=unit!==job?'[data-unit='+job+']':'[data-option="'+value+'"]';
  const site=(job==='bus'||job==='boat')&&unit===job?value:'';
  return {title,job,text:jobs[job],focus,site};
  }
 }
 function whyLost(h){
  return Object.entries(h.missing||{}).map(([id,n])=>E.places[id]+(id==='hospital'?'停电':id==='farm'?'蓄满':'水位过高')+'，'+n+' 人失联').join('。');
 }
 function recap(s){
  const h=s.history.at(-1);
  if(!h)return '6 轮内救出 32 人就达标。救出 40 人且医院从未停电，才能获得完美评价。';
  const record='上轮救出 '+h.saved+' 人，累计 '+s.saved+'/40 人。';
  const effect=h.lost?whyLost(h)+'。':!h.power?'医院停电，但院内已无人滞留。':
   h.plan.work==='road'?'山路修好后，巴士本轮就能进医院，以后也能走。':
   h.plan.work==='wall'?'堤坝会一直有效，医院的断电河位提高到了 8 格。':
   h.plan.work==='pump'?'水泵降了 2 格河位，下次抽水要再花一份建材。':
   h.plan.work==='power'?'抢修只保一轮供电，水位仍高就可能再次停电。':
   h.basin>=2?'积水让东圩村改走水路，医院仍有电。':
   h.plan.gate?'分洪保住了供电和东圩公路。':'医院有电，没有居民失联。';
  return record+effect;
 }
 function risk(s,plan){
  const h=E.step(s,plan).history.at(-1),left=40-s.saved-h.saved-s.lost-h.lost;
  if(h.lost)return whyLost(h)+'。每个危险地点在撤离后最多有 2 人失联，之后无法接回。';
  if(!h.power)return '本轮医院会停电，下一轮水泵也不能启动。分洪、筑堤或抢修都可能保住供电。';
  if(!h.saved&&left)return '还有 '+left+' 人等待救援。这轮没有接走居民，未用的运输次数不会累积到下一轮。';
  return '';
 }
 // The three examples are small, legal, one-turn comparisons. All numbers
 // and consequences are computed from the current game, including detours.
 function build(s){
  const cases=[],r=s.round,[inflow,following]=E.forecast(s);
  const river=Math.max(0,s.water+inflow-2),pool=Math.max(0,s.basin-1);
  const maxGate=Math.min(2,river,4-pool);
  const threshold=s.wall?8:6;
  const title=r===1?'先去小学，还是东圩村？':r===2?'开几格闸，才能保住公路？':r===3?'唯一的工程队派去哪里？':
   r===4?'第二次洪峰前，先做什么？':r===5?'洪峰来了，怎么保住供电？':'最后一轮，还能救谁？';
  const principle=r===1?'巴士一次接 8 人，冲锋舟接 4 人。两队每轮各跑一趟。先看下轮预报，再决定这轮把巴士派去哪。':
   r===2?'河位 '+s.water+' ＋ 来水 '+inflow+' − 自然下泄 2 ＝ '+river+' 格。每开 1 格就把 1 格河水送入东圩。河位达 '+threshold+' 或蓄水达 4，医院会停电。':
   r===3?'还剩 '+s.stock+' 份建材，每项工程耗 1 份，每轮只能做一项。工程先完成，再接人，最后结算险情。'+(s.power?'比较眼前救人和提前防洪。':'轮初没电，水泵无法启动。'):
   r===4?'下轮来水 +'+following+'，自然下泄只有 2 格。提前筑堤能提高停电水位，但无法保护码头和小学。':
   r===5?'蓄水每轮先排 1 格，蓄满 4 格也会停电。抽水可以降低河位，但轮初没电就无法启动水泵。':
   '先接走仍在险区的人。每处险情在撤离后最多让 2 名居民失联。全员撤离后依然要守住医院供电。';
  function sample(label,gate,work='',preset){
   const base={...E.blank(),gate,work};
   const v=E.preview(s,base);
   if(Object.keys(v.errors).length)return;
   // Compare transport after the gate and engineering choice. Give scarce
   // boat access priority at the pier, and use the farm route in lesson 3.
   let best=null;
   const routes=k=>['',...Object.keys(E.places).filter(id=>!v.routes[k][id])];
   for(const bus of preset?[preset.bus]:routes('bus'))for(const boat of preset?[preset.boat]:routes('boat')){
    const plan={...base,bus,boat},h=E.step(s,plan).history.at(-1);
    const score=h.saved*10-h.lost*25+(h.power?20:0)+(boat===(r===3?'farm':'dock')?2:0)+(bus==='hospital'?1:0);
    if(!best||score>best.score)best={plan,h,score};
   }
   const {plan,h}=best;
   const orders=['东闸 '+gate+' 格',E.works[work],plan.bus&&'巴士去'+E.places[plan.bus],plan.boat&&'船去'+E.places[plan.boat]].filter(Boolean).join(' · ');
   let why;
   if(r===1)why=plan.bus==='school'?'下轮来水 +5。不抽水的话，开足两格河位也有 4，校门口只能走船。现在一车接完，后面能省出两趟船。':
    plan.bus==='farm'?'这轮同样接回 12 人，但下轮校门可能被淹。届时要用两趟船接学生，或拿建材抽水。':
    '老码头只能走船，12 人需要 3 趟。船可以先出发，让巴士同时接人，空着的座位不会留到下轮。';
   else if(r===2)why='东圩先排 '+Math.min(s.basin,1)+' 格，再分入 '+gate+' 格。'+(h.basin>=2?'蓄水达到 2 格，巴士进不了村，船却能驶进。':'蓄水不到 2 格，巴士还能进村。')+
    (h.lost?whyLost(h)+'。':h.power?'医院有电。':'医院失去供电。');
   else{
    const effect={road:'山路永久打通，巴士立刻能接医院的居民。',wall:'筑堤把医院的断电河位提高到 8 格，码头与小学仍怕 6 格水。',pump:'抽水额外降 2 格河位，水太浅时船也无法靠近学校或医院。',power:'抢修保障本轮供电，不降低水位。'};
    why=effect[work]||(h.basin>=2?'东圩改走水路，省下一份建材。':'保留建材，东圩可以走巴士。');
    if(h.lost)why+=whyLost(h)+'。';
    else if(!h.power)why+='医院没电，下轮不能抽水。';
    else if(r===3&&h.basin>=2)why+='蓄水达到 2 格，东圩村只能走船。';
   }
   cases.push({label,plan,h,orders,why,score:best.score-(work?1:0)});
  }
  if(r===1){
   sample('巴士去小学',0,'',{bus:'school',boat:'dock'});
   sample('巴士去东圩',0,'',{bus:'farm',boat:'dock'});
   sample('只派船',0,'',{bus:'',boat:'dock'});
  }else if(r===2){
   for(let g=0;g<=maxGate;g++)sample(g?'开 '+g+' 格':'不开闸',g);
  }else{
   if(r>3)sample('不开闸',0);
   const g=Math.max(0,Math.min(maxGate,3-pool));
   if(r>3&&g)sample('分洪 '+g+' 格',g);
   for(const job of r===3?['road','wall','pump','power']:['pump','wall','power','road']){
    if(cases.length>=3)break;
    sample(E.works[job],g,job);
   }
   if(cases.length<3&&!cases.some(c=>c.plan.gate===g&&!c.plan.work))sample('暂不施工',g);
   if(cases.length<3&&g!==1&&maxGate>=1)sample('分洪 1 格',1);
  }
  const recommended=cases.reduce((a,b)=>a.score>=b.score?a:b);
  return {title,principle,recap:recap(s),cases,recommended};
 }
 return {rounds,next,build,recap,risk,whyLost};
})();
if(typeof module!=='undefined')module.exports=FloodLesson;
else window.FloodLesson=FloodLesson;
