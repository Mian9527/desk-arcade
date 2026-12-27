'use strict';
// Two authored investigations and three families of generated shifts.
// Build the routes and physical observations before encoding any evidence.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory;
  else root.MuseumCases=factory;
})(globalThis,function buildCase(s,{rooms,time,methods,names,at,add}){
  let state=s.seed;
  function random(n){
    state=(state+0x6D2B79F5)>>>0;
    let t=Math.imul(state^(state>>>15),1|state);
    t^=t+Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)%n;
  }
  const shuffle=list=>{
    for(let i=list.length-1;i>0;i--){
      const j=random(i+1);
      [list[i],list[j]]=[list[j],list[i]];
    }
    return list;
  };
  const pick=list=>list[random(list.length)];
  const badge=s.id==='badge',spare=s.id==='spare',night=s.id==='night';
  const kind=badge?1:spare?2:random(3);
  const [a,b,c,d]=badge?[2,1,0,3]:spare?[3,0,2,1]:shuffle([0,1,2,3]);
  const t=badge?8:spare?7:5+random(5);
  const unusedKey=night&&kind===2&&random(2)===0;
  const how=badge?2:kind!==2?random(3):unusedKey?pick([0,2]):1;
  const shift=badge?2:spare?-2:pick([-4,-3,-2,-1,1,2,3,4]);
  const delay=night?1+random(3):badge?1:3;
  const travel=night?[0,2,3+random(3),2+random(3),4+random(2),3]:[0,2,4,3,5,3];
  // A key may be witnessed in the vault or in the lobby on its route.
  // A different member of staff can also be seen on this branch.
  const sites=()=>{
    if(badge)return [3,2,5,4];
    if(spare)return [5,2,4,3];
    if(kind!==2)return shuffle([5,2,3,4]);
    const [first,last]=shuffle([1,5]);
    return [first,...shuffle([2,3,4]).slice(0,2),last];
  };
  const site=sites(),home=kind===2?5:site[0],who=[a,b,c,d],name=i=>names[who[i]];
  const object=badge?'雾蓝胸针':spare?'白鹭金印':pick(['织星怀表','螺钿香盒','月蚀玉环','海棠金梳','琉璃棋子','星图袖扣']);
  const motives=['想补上修复事故的赔偿款','想还清催得最紧的一笔借款','已向一名买家收取了私下交易的定金','想在离职前带走自己认为被馆方低价收购的家藏'];
  const secrets=['偷偷补拍有裂纹的藏品，怕被追查保养责任','私印展览票样，怕被发现违规接单','私录展品短片，怕被取消拍摄资格','私接旧设备查个人文件，怕被追究违规操作'];
  const serial=night?String(10+random(90)):'37';
  const other=String(10+(Number(serial)+39)%90);
  const owner=badge?b:pick([a,b]);
  const borrower=owner===a?b:a;
  const custody={[serial]:[a,b].sort(),[other]:[c,d].sort()};
  const pair=k=>custody[k].map(i=>names[i]).join('、');
  const registry=[serial,other].sort().map(n=>'卡 '+n+' 号 · '+pair(n)).join('。');
  const take=t-3-(night?random(2):1),back=t+3+(night?random(2):1);
  const leave=t-travel[home],arrive=t+travel[home];
  const reason=kind===0?'银厅的摄像机刚换过备用电池，画面上的角标还没有人核准。':
    kind===1?'夜场试行两人共用一张通行卡。内闸只放行过一个人，卡号能指认他吗？':
    '保管员在钥匙板上数了两遍。三把钥匙，一把也没少。';
  const titles=['钟声之后','无名借据','归位的钥匙'];
  const rule=kind===1?'银厅内闸与展柜是两套锁。封馆时银厅无人，之后只有作案者一人刷卡入厅，离开免刷。每张卡仅限定的两人能用，卡可在这两人间转借。':
    kind===2?'两把常用钥匙全程封存。若用机械钥匙，取走展品者必须亲自从典藏库取走唯一备用钥匙，开柜后亲自归还。钥匙离库后锁在同一人腕带上，不能转交。':
    '其他镜头均与标准时间同步，只有银厅镜头可能有固定偏差。要把展品离柜时刻与上传时刻区分开。';
  Object.assign(s,{title:badge?'雾蓝通行证':spare?'第三把钥匙':titles[kind]+' · '+object,
    number:badge?'M-002':spare?'M-003':'N-'+String(100+random(900)),
    object,span:[0,14],start:0,travel,opening:'夜场封馆',alarm:null,
    truth:{who:a,when:t,how},rule,
    brief:`20:00 封馆时「${object}」还在银厅，20:14 巡检图上只剩空托。${reason}${kind===2?' 取还备用钥匙必须本人往返典藏库。':''}`});
  const paths=s.paths=Array.from({length:4});
  // Choose an observation before or after removal. Some witnesses could
  // reach the case but could not also collect or return a wrist-bound key.
  const seen=[];
  for(let i=0;i<4;i++){
    const r=site[i],dist=travel[r],sign=night?(random(2)?1:-1):i%2?-1:1;
    const remote=kind===1?i>=2:kind===2&&!unusedKey&&i>0&&i<3;
    const gap=(!i||remote)?dist+(night?random(2):0):night?random(dist):dist-1;
    seen.push(Math.max(0,Math.min(14,t+gap*sign)));
    paths[who[i]]=[[0,r]];
  }
  if(kind===2)seen[0]=site[0]===5?take:t+pick([-2,2]);
  const passages=[];
  function leg(from,to,minute){
    const north=from===5||to===5;
    const route=[[minute,from]];
    if(north&&from!==1&&to!==1)route.push([minute+(from===5?1:travel[1]),1]);
    route.push([minute+(north&&(from===1||to===1)?1:travel[from]+travel[to]),to]);
    return route;
  }
  paths[a]=[...(leave>0?[[0,home]]:[]),...leg(home,0,leave),...leg(0,home,t).slice(1)];
  for(let i=1;i<4;i++){
    const room=site[i],person=who[i],m=seen[i];
    if(unusedKey&&person===d){
      paths[d]=room===5?[[0,5]]:[[0,5],[take,5],[take+1,1],[back-1,1],[back,5]];
      continue;
    }
    if(kind===1&&room!==5)continue;
    const end=kind===1?1:0,cost=end?1:travel[room];
    // Staff can cross the public hall before or after the theft. During an
    // inner-gate shift the only other movement is on the north branch.
    if(m<=t&&m<=14-cost&&t<14-cost){
      paths[person]=[[0,room],...leg(room,end,14-cost)];
      passages.push([14-cost,room,name(i)+'离开'+rooms[room]+'，前往'+rooms[end]+'交班。']);
    }else if(m>=cost&&cost<t){
      paths[person]=leg(end,room,0);
      passages.push([cost,room,name(i)+'从'+rooms[end]+'抵达'+rooms[room]+'。']);
    }
  }
  const episodes=[
    [0,0,`闭馆。巡检照片里，${object}还在托座上。`],
    [leave,home,`${names[a]}离开${rooms[home]}，${home===5?'经北大厅':''}前往银厅。${motives[a]}。`],
    [t,0,`${names[a]}以${methods[how]}方式开柜取走${object}，随后折返。银厅角标 ${time(t+shift)}。`],
    [t+delay,4,`称重系统收到离柜信号。队列传输用了 ${delay} 分钟。`],
    [arrive,home,`${names[a]}原路回到${rooms[home]}。`],
    [14,0,'巡检比对封馆前后的照片，确认失窃。']
  ];
  episodes.push(...passages);
  if(kind===1)episodes.push([0,0,`封馆前，${names[owner]}把 ${serial} 号卡借给${names[borrower]}。${owner===a?'闭馆前已取回。':'闭馆时尚未收回。'}内闸仅放行这张卡。`]);
  if(kind===2){
    s.keyKeeper=unusedKey?d:a;
    const keeper=names[s.keyKeeper];
    episodes.push([take,5,keeper+'扣上备用钥匙腕带。'+(unusedKey?'按交班清单检查腕带，未用它开柜。':'')],
      [back,5,keeper+'在典藏库解下腕带，归还备用钥匙。']);
  }
  for(let i=1;i<4;i++)episodes.push([seen[i],site[i],name(i)+'在'+rooms[site[i]]+'留下本人记录。'+(i===1?secrets[b]+'，所以没说实话。':'')]);
  if(site[0]===1)episodes.push([seen[0],1,names[a]+'途经北大厅，留下本人记录。']);
  s.events=[];
  for(const event of episodes.sort((x,y)=>x[0]-y[0]||Number(y[2].includes('扣上'))-Number(x[2].includes('扣上')))){
    const last=s.events.at(-1);
    if(last&&last[0]===event[0])last[2]+=' '+event[2];
    else s.events.push(event);
  }
  const keyConflict=i=>{
    const m=seen[i],anchor=m<t?take:back;
    return name(i)+'在'+time(m)+'位于'+rooms[site[i]]+'，距'+(m<t?'领钥匙':'还钥匙')+
      '仅 '+Math.abs(m-anchor)+' 分钟，往来库房单程至少 '+(travel[site[i]]+travel[5])+' 分钟。';
  };
  const proof=kind===1?`内闸放行 ${serial} 号卡，只有${pair(serial)}能用。${names[b]}在 ${time(seen[1])} 位于${rooms[site[1]]}，相差 ${Math.abs(t-seen[1])} 分钟，路程却要 ${travel[site[1]]} 分钟。`:
    kind===2&&!unusedKey?`备用钥匙 ${time(take)} 取出、${time(back)} 归还。${keyConflict(1)}${keyConflict(2)}${name(3)}的记录距案发差 ${Math.abs(seen[3]-t)} 分钟，到银厅至少 ${travel[site[3]]} 分钟。`:
    [1,2,3].map(i=>`${name(i)}的本人记录距案发差 ${Math.abs(seen[i]-t)} 分钟，单程需 ${travel[site[i]]} 分钟。`).join('');
  s.explain=`银厅角标${shift>0?'快':'慢'} ${Math.abs(shift)} 分钟。${time(t+shift)} 对应 ${time(t)}，也与 ${time(t+delay)} 的回执扣除 ${delay} 分钟一致。${proof}${['唯一一次电子授权成功。','机械计数只增了一次。','一次性检修封条被撕开。'][how]}`;
  s.after=names[a]+motives[a]+'。'+names[b]+secrets[b]+'，所以没说实话。'+
    (unusedKey?names[d]+'按交班要求检查备用腕带。借还簿属实，但钥匙没用来开柜。':'');
  const label=(id,title,r,needs=[])=>Object.assign(s.items.find(x=>x.id===id),{label:title,room:r,needs});
  label('A1','银厅展柜录像',0);
  label('A6','闭馆报时对照',4);
  label('B5','告警队列时延',4);
  add('A1',`角标 ${time(t+shift)}，银厅镜头记录到戴手套的人将展品从托座取出，柜门挡住了脸和开启部位。仅本镜头使用本地钟。`,[time(t+shift)+'*'],{film:t+shift});
  add('A6',`银厅画面中，标准时间 20:00 的闭馆铃响在 ${time(shift)}，20:10 的报时灯亮在 ${time(10+shift)}。期间走时速率正常，偏差恒定。`,[0,10],{offset:shift});
  add('B3',`唯一一次失重发生在展品被拿起的那一分钟。终端立刻发出信号，接收端记录 ${time(t+delay)}。传输需要 1 至 3 分钟。`,[t+delay],{window:[t+delay-3,t+delay-1]},{received:t+delay});
  add('B5',`队列按信号编号核验。称重端本次只有一条消息，从发出到接收整整 ${delay} 分钟。本地未保存收发时刻。`,[],{delay});
  add('B2',`展柜电子模块独立供电，全程在线。开柜成功记录共 ${Number(how===0)} 次，只有电子授权能留下该记录。`,[],how===0?{how:0}:{exclude:0});
  add('C1',`机械锁计数由 127 变为 ${127+Number(how===1)}。只有钥匙转动开锁才能计数，装置正常。`,[],how===1?{how:1}:{exclude:1});
  add('C2',how===2?'封馆时完好的一次性检修封条已裂开，断面吻合。只有通过检修口开启才会撕断它。':'检修封条与封馆照片一致，未破损或更换。',[],how===2?{how:2}:{exclude:2});
  if(kind===1){
    label('A2','内闸读卡器录像',0);
    label('B1','银厅内闸流水',0);
    label('C3','通行卡加密套签',5);
    label('C4','北大厅交接存根',1);
    add('A2',`内闸只开过一次。显示屏上能看清「${serial} 号 · 放行」，使用人被广告牌挡住。内闸独立于展柜。`,[],{pass:serial});
    add('B1',`闭馆至巡检仅一笔入厅记录，使用的是 ${serial} 号卡，登记人${names[owner]}。内闸只核验是否在卡的双人名单内，不记录具体是谁。`,[],{pass:serial});
    add('C3',`两只防拆套签都完好，名单不可改。${registry}。只有名单内的本人能使用相应通行卡。`,[],{custody});
    add('C4',`服务台复写联有两组双人签名。${registry}。内闸核准名单与存根一致。签名只证明有权使用。`,[],{custody});
    add('B4','白天的领钥匙栏有两处涂改。管理员承认把展柜和库门的钥匙混记，不能确定晚间的使用者。');
  }else{
    label('A2',kind===2?'典藏库钥匙架录像':'北大厅反光镜',kind===2?5:1);
    label('B1','外围员工门禁',1);
    label('B4',kind===2?'备用钥匙借还簿':'值班钥匙登记',5);
    label('C3','地面纤维',0);
    label('C4','柜门外侧指印',0);
    if(kind===2){
      add('A2',`唯一的备用钥匙腕带在 ${time(take)} 扣上、${time(back)} 解下，全程锁在同一人腕上，身份被货架挡住。另两把全程封存。`,[take,back],{key:[take,back]});
      add('B4',`典藏库活扣簿显示，唯一能取用的机械钥匙于 ${time(take)} 在库内领出，${time(back)} 在库内归还。同一人完成，中途未摘下腕带。登记字段只有腕带编号。`,[take,back],{key:[take,back]});
    }else{
      add('A2','北大厅反光镜只映出一侧柜门。有人穿着灰色防尘服经过，夜班四人都领过同样的衣服。');
      add('B4','公用钥匙随值班工具盒流转。当天的登记只能证明领用过工具盒，无法确定谁拿走过钥匙。');
    }
    const [left,right,holder]=night?shuffle([0,1,2,3]):[3,1,2];
    add('B1',`门禁仅记录卡号。闭馆前${name(holder)}的证件在北大厅有两次失败读取，实际持卡人未知。`);
    add('C3','柜前有蓝色短纤维。馆内统一发放的清洁布也含同样的纤维，无法判断留下的时间。');
    add('C4',`${name(left)}和${name(right)}都在白天参与过布展。柜门有两人的残缺指印，无法定时。`);
  }
  const statements=badge?
    ['我在典藏库整理借展物。','我留在北大厅，没有把通行卡借给别人。','我一直在摄影棚清点镜头，没用过别人的卡。','设备室的自动门出过故障，我下去看了看。']:
    spare?['我在北大厅贴封条，没去过修复室。','我去西摄影棚清点布展用的灯架。','我在地下设备室核对相机电源的报修单。','我一直在库里，三把钥匙都在，你们可以去数。']:null;
  const voices=night?shuffle([0,1,2,3]):[0,1,2,3];
  // Both members of the pair can conceal a stop. Neither their job nor
  // the wording of a denial should identify who used a shared card.
  const swapClaims=night&&random(2)===0;
  const order=['A3','A4','A5','C5'];
  // A sign-in need not be simultaneous with a photo. It must agree with
  // the simulated route and provide the same kind of alibi on its own.
  function logMinute(i){
    const room=site[i],m=seen[i],path=paths[who[i]];
    if(!night)return m;
    const alternatives=[m-1,m+1].filter(n=>{
      if(n<0||n>14)return false;
      const j=path.findLastIndex(([u])=>u<=n);
      if(path[j][1]!==room||path[j][0]!==n&&path[j+1]&&path[j+1][1]!==room)return false;
      const reaches=minute=>Math.abs(minute-t)>=travel[room];
      if(reaches(m)!==reaches(n))return false;
      if(kind===2&&!unusedKey&&i>0&&i<3){
        const viaVault=travel[room]+travel[5];
        if(Math.min(Math.abs(n-take),Math.abs(n-back))>=viaVault)return false;
      }
      return true;
    });
    return alternatives.length?pick(alternatives):m;
  }
  const post=['','服务台','修复台','冲印机','配电箱','库房温控台'];
  for(let i=0;i<4;i++){
    const person=who[i],room=site[i],n=names[person],m=seen[i];
    const k=order[[...site].sort((x,y)=>x-y).indexOf(room)],u='D'+(person+1),follow='E'+(person+1);
    const proof=at(person,room,m),signIn=logMinute(i);
    const p=s.people[person];
    const claim=rooms[swapClaims&&i<2?site[1-i]:room];
    p.say=statements?.[person]||[
      '我在'+claim+'值班，只做了例行检查。',
      '我在'+claim+'等交接，没做过工作以外的事。',
      '我在'+claim+'核对盘点单，没干别的。',
      '那晚我负责'+claim+'，按规程办事，没什么好瞒的。'
    ][voices[i]];
    label(k,rooms[room]+(k==='C5'?'签收纸带':'定时抓拍'),room);
    label(follow,'追问'+n,-1,[u,k]);
    const observed=k==='C5'?'固定终端当场打出的签收纸带，附本人指静脉核验。':'定时抓拍有本人正脸，未剪辑。';
    add(k,`${observed}标准时间 ${time(m)}，${n}在${rooms[room]}。只证明这一分钟的位置。`,[m],proof);
    add(u,`“${['我碰过那台终端。','那份表不是我填的。','可以去核对盘点单。','问问值班室吧。'][voices[i]]}” 值班室提供了${post[room]}的独立活体签到。${time(signIn)}，${n}本人位于${rooms[room]}。`,[signIn],at(person,room,signIn));
    let line=i===1?'“好吧，我'+secrets[b]+'，这才没说实话。”':
      voices[i]===0?'“我没说一直坐在镜头前。值班的时候总得走动。”':
      voices[i]===2?'“展台的指印也可能是白天留下的。今天布展时大家都来帮忙了。”':'“不能只看卡上的名字。馆内工具会交接，能查清是谁用的才算数。”';
    if(kind===1&&person===owner)line+=' “是，我在封馆前把 '+serial+' 号卡借给了'+names[borrower]+'。”';
    if(badge&&person===a)line='“我借来过那张卡，只是为了方便出入。你们不能靠卡号定案。”';
    if(spare&&person===a)line='“我只说钥匙全在，没说谁都没借过。”';
    add(follow,line);
  }
});
