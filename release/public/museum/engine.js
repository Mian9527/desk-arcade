'use strict';
// Times are whole minutes relative to 20:00. Keep unrevealed records out of the UI and saved game.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.MuseumEngine=factory();
})(globalThis,()=>{
  const names=['顾遥','唐昊','陆川','沈宁'];
  const jobs=['文物修复师','展览助理','签约摄影师','安防主管'];
  const bios=['32 岁。负责保养展品，正与馆方协商修复事故赔偿。','27 岁。负责布展和印刷，最近多次向同事借钱。','36 岁。曾因私售未公开的展品照片受到警告。','41 岁。持有维护权限，已经递交辞呈。'];
  const methods=['电子授权','机械钥匙','检修开启'];
  const rooms=['银厅','北大厅','东修复室','西摄影棚','地下设备室'];
  const distances=[0,2,4,3,5];
  const time=n=>n<0?'19:'+String(60+n).padStart(2,'0'):'20:'+String(n).padStart(2,'0');
  const groups={
    A:['银厅展柜监控','北大厅监控','东修复室监控','西摄影棚影像','地下设备室监控','监控设备校时'],
    B:['工作卡门禁','展柜电子授权','重量感应器','机械钥匙领用','银厅通道计数器'],
    C:['机械锁芯','检修封条','鞋印与残留物','展柜指纹','东修复室工作台'],
    D:names.map(n=>'询问'+n),E:names.map(n=>'追问'+n)
  };
  const sites={A:[0,1,2,3,4,4],B:[1,0,0,1,0],C:[0,0,0,0,2]};
  const gates={E1:['B4'],E2:['B1','A3','C5'],E3:['A4','D3'],E4:['B3']};
  function catalogue(){
    return Object.entries(groups).flatMap(([g,labels])=>labels.map((label,i)=>{
      const id=g+(i+1);
      return {id,label,room:sites[g]?.[i]??-1,cost:['B5','C1','C3'].includes(id)?2:1,needs:gates[id]||[]};
    }));
  }
  function create(){
    const statements=['20:08 到 20:16 我都在东修复室，没去过银厅。','闭馆后我在北大厅整理宣传册，没去过东修复室。','我在西摄影棚调试设备，有人能证明。','我去地下设备室检查故障，起初以为又是误报。'];
    const people=names.map((name,i)=>({name,job:jobs[i],bio:bios[i],say:statements[i]}));
    const s={title:'消失的银潮',people,items:catalogue(),points:12,log:[],result:null};
    silver(s);
    return s;
  }
  function view(s){
    const {title,people,points,log,result}=s;
    const items=s.items.map(({id,label,room,cost,needs})=>({id,label,room,cost,needs,locked:!!needs.length&&!needs.some(k=>log.some(l=>l.id===k))}));
    return {title,people,points,items,log,result,brief:s.brief,object:s.object,number:s.number,alarm:s.alarm};
  }

  function inspect(s,id,extra){
    if(s.result)throw Error('本案已经结案');
    const item=s.items.find(x=>x.id===id);
    if(!item||s.log.some(x=>x.id===id))throw Error('请勿重复调查，已有资料可免费查看');
    if(item.needs.length&&!item.needs.some(k=>s.log.some(x=>x.id===k)))throw Error('请先取得追问依据');
    if(extra!==Math.max(0,item.cost-Math.max(0,s.points)))throw Error('请核对追加费用');
    s.points-=item.cost;
    s.log.push({id,text:item.text,stamps:item.stamps});
  }
  // Facts are separate from the human-readable source. A sighting spans a
  // closed interval. Equality with minimum travel time is a feasible route.
  const at=(who,room,start,end=start)=>({at:[who,room,start,end]});
  function writer(s){
    return (id,text,stamps=[],...facts)=>Object.assign(s.items.find(i=>i.id===id),{text,stamps,facts});
  }
  function silver(s){
    const add=writer(s);
    s.paths=[
      [[-5,1],[0,1],[2,0],[6,2],[8,2],[12,0],[16,2]],
      [[-5,1],[0,1],[2,0],[6,2]],
      [[-5,3]],
      [[-5,1],[6,1],[8,0],[13,4]]
    ];
    s.events=[
      [-4,1,'顾遥领出公用钥匙，没有归还。她打算变卖银币填补赔偿缺口。'],
      [6,2,'唐昊在东门外借工作卡，准备替顾遥私印材料。两人均已从北大厅抵达东门。'],
      [8,2,'顾遥离开工作台，走东廊前往银厅。陆川在西摄影棚准备连线。'],
      [11,2,'唐昊拿顾遥的卡进门打印。说自己始终在北大厅，是为了隐瞒违规私印。'],
      [12,0,'顾遥抵达银厅，用机械钥匙开柜取走银币，立刻原路返回。银厅画面显示 20:09。'],
      [13,4,'警报传输一分钟后抵达中央系统。沈宁刷卡进入地下设备室。'],
      [16,2,'顾遥回到东修复室。沈宁在地下设备室签到，陆川已结束连线。'],
      [18,0,'馆外保安透过观察窗确认展柜已空，封锁出口。']
    ];
    s.explain='银厅录像慢 3 分钟，20:09 对应 20:12。北大厅第三次报时是 20:15，倒推 3 分钟与此相符。唐昊在东修复室打印，陆川在西摄影棚直播，沈宁最迟 20:15 已在地下，3 分钟走不完 5 分钟的路。顾遥从东修复室出发，往返恰好各 4 分钟。仅有的一次开启令机械计数增加，电子记录为空，检修封条完整。';
    Object.assign(s,{object:'银潮',number:'M-001',alarm:13,truth:{who:0,when:12,how:1},
      brief:'明早特展的主角，价值 380 万元的古银币「银潮」失踪了。20:13 中央系统收到重量警报，20:18 保安从观察窗望进去，只看到红绒上的圆形凹槽。玻璃完整，展柜没有被撬过。'});
    add('A1','角标 20:09，一只戴灰手套的手取走银币。柜门挡住锁，镜面只映出衣袖。画面连续，角标为银厅本地时间。',['20:09*'],{film:9});
    add('A2','值班台的一块屏幕正实时转播银厅展柜，画面太小，认不出人。银币被取走整整 3 分钟后，响起闭馆后的第三次报时。第一次是标准时间 20:05，此后每隔 5 分钟响一次。',[5],{when:5+2*5-3});
    add('A3','20:08 顾遥离开工作台，20:16 再次出现在桌前。20:11 唐昊刷卡进门，直到 20:14 一直在打印机旁。标准时间，人脸清晰。',[8,11,14,16],at(0,2,8),at(0,2,16),at(1,2,11,14));
    add('A4','导播保存的实时连线中，陆川从 20:10 至 20:15 连续出镜，回应现场指令。服务器采用标准时间。',[10,15],at(2,3,10,15));
    add('A5','20:15 至 20:18，沈宁在配电柜旁。20:16 正脸对着镜头完成设备签到。标准时间。',[15,16,18],at(3,4,15,18));
    add('A6','闭馆铃标准时间 20:00，银厅角标 19:57。报时音标准时间 20:15，银厅角标 20:12。偏差固定，其他镜头均已同步。',[0,15],{offset:-3});
    add('B1','20:06 唐昊卡在东门读取失败。20:11 顾遥卡在东门开门成功。20:13 沈宁卡在地下室开门成功。只记卡号，出门免刷。',[6,11,13]);
    add('B2','19:55 至 20:18 授权模块全程在线，电子开锁记录为零。此模块独立于房间门禁。',[-5,18],{exclude:0});
    add('B3','本地时钟停摆。唯一一次重量骤降对应银币离柜，立即上传。中央接收时间 20:13，传输耗时 0 至 2 分钟。',[13],{window:[11,13]});
    add('B4','共两把。备用钥匙仍封存在保险箱。顾遥 19:56 领走公用钥匙，归还栏空白。钥匙架未上锁，无法查明此后谁拿过钥匙。',[-4]);
    add('B5','按标准时间，20:10 银厅无人，至 20:14仅两次过线，均在 20:12，先由东廊入厅，再从东廊离厅。四条通道计数正常，无面部识别。',[10,12,14],{only:[10,14,12]});
    add('C1','19:55 封柜时机械计数为 381，20:18 为 382。仅实体钥匙完成开锁才会递增。独立开合计数显示期间展柜总共只开过一次。',[-5,18],{how:1});
    add('C2','编号与 19:55 的照片完全相符。显微检查确认封条完整，未撕开或替换。',[-5],{exclude:2});
    add('C3','柜前的鞋印沾有修复室青色地蜡。花纹与顾遥、唐昊的工作鞋相符，无法确定留下时间。');
    add('C4','顾遥和陆川的指纹与白天保养、拍摄的位置吻合。把手只有织物压痕，无法给指纹定时。');
    add('C5','持续按住活体指纹键才能打印。20:11 至 20:14，唐昊在东修复室完成私人印刷。签名有效。',[11,14],at(1,2,11,14));
    add('D1','“公用钥匙我确实领过，应该放回去了。我在工作台和材料柜之间走动，镜头可拍不全。”');
    add('D2','“我的卡今天不太好用。整理宣传册的时候没人看见我。借钱是因为家里有急用。”');
    add('D3','“你可以问导播。” 导播提供了标准时间签名的即时抓拍。20:14，陆川本人正在西摄影棚举起色板。',[14],at(2,3,14));
    add('D4','“你去查维修工单。” 工单附 20:16 地下设备室固定终端的本人活体签到，验证通过。',[16],at(3,4,16));
    add('E1','“我记不清放回去的时间。唐昊借走过我的工作卡，但我没把钥匙给他。”');
    add('E2','“20:06 我在东门外向顾遥借了卡。后来替她印了些私人材料，违反馆规，所以没敢说。”',[6]);
    add('E3','“那次警告是真的。” 导播核实陆川在西摄影棚 20:10 至 20:15 连续出镜。',[10,15],at(2,3,10,15));
    add('E4','中央队列回执与银币离柜时唯一一次重量骤降绑定。标准接收时间 20:13，传输恰好用了 1 分钟。',[13],{when:13-1});
  }

  function solve(s,ids){
    const facts=s.items.filter(i=>ids.includes(i.id)).flatMap(i=>i.facts);
    const answers=[], methodsLeft=[0,1,2].filter(h=>facts.every(f=>
      (f.how===undefined||f.how===h)&&f.exclude!==h));
    const observations=facts.filter(f=>f.at).map(f=>f.at);
    const clock=facts.find(f=>f.offset!==undefined);
    const film=facts.find(f=>f.film!==undefined);
    if(clock&&film)facts.push({when:film.film-clock.offset});
    for(let t=-5;t<=18;t++){
      if(facts.some(f=>f.when!==undefined&&f.when!==t||
          f.window&&(t<f.window[0]||t>f.window[1])||
          f.only&&t>=f.only[0]&&t<=f.only[1]&&t!==f.only[2]))continue;
      for(let who=0;who<4;who++){
        if(observations.some(([p,r,a,b])=>p===who&&t>a-distances[r]&&t<b+distances[r]))continue;
        for(const how of methodsLeft)answers.push({who,when:t,how});
      }
    }
    return answers;
  }

  function validate(s,r){
    const integer=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
    if(s.result||!r||typeof r!=='object'||Object.keys(r).length!==4||
       !integer(r.who,0,3)||!integer(r.when,-5,18)||!integer(r.how,0,2)||
       !Array.isArray(r.cite)||r.cite.length>s.log.length||new Set(r.cite).size!==r.cite.length||
       !r.cite.every(id=>s.log.some(x=>x.id===id)))throw Error('请核对指认内容和已归档的证据');
    return {who:r.who,when:r.when,how:r.how,cite:[...r.cite]};
  }
  function close(s,input){
    const report=validate(s,input);
    const possible=solve(s,report.cite);
    const matches=['who','when','how'].map(k=>s.truth[k]===report[k]);
    const proof=possible.length===1&&matches.every(Boolean);
    const parts=[matches[0]?30:0,matches[1]?20:0,matches[2]?20:0,proof?30:0];
    const cost=Math.max(0,-s.points)*5;
    const score=Math.max(0,parts.reduce((a,b)=>a+b)-cost);
    const rank=!matches[0]?'D':score===100&&s.points>=2?'S':score>=90?'A':score>=75?'B':score>=60?'C':'D';
    const gaps=['who','when','how'].map((k,i)=>possible.some(x=>x[k]!==s.truth[k])?['作案者','时间','手法'][i]:null).filter(Boolean);
    s.result={truth:s.truth,report,score,cost,rank,parts,gaps,events:s.events,explain:s.explain,
      paths:s.paths,all:s.items.map(({id,label,text})=>({id,label,text}))};
    return s.result;
  }


  function save(s){
    return {version:1,ids:s.log.map(x=>x.id),report:s.result?.report??null};
  }
  function restore(record){
    const s=create();
    if(record?.version!==1||!Array.isArray(record.ids)||record.ids.length>s.items.length)throw Error('案卷存档无效');
    for(const id of record.ids){
      const cost=s.items.find(i=>i.id===id)?.cost;
      inspect(s,id,Math.max(0,cost-Math.max(0,s.points)));
    }
    if(record.report!==null)close(s,record.report);
    return s;
  }


  function position(path,t){
    const i=path.findLastIndex(([n])=>n<=t);
    const [start,from]=path[i], [end,to]=path[i+1]||[18,from];
    if(start===t||from===to)return {room:from,from,to:from,progress:0};
    return {room:null,from,to,progress:(t-start)/(end-start)};
  }

  return {create,view,inspect,solve,close,time,methods,rooms,distances,save,restore,position};
});
