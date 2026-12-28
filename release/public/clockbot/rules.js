'use strict';
const Clockbot = (() => {
  // Lowercase r/c are switches. Uppercase R/C carry a beacon as well.
  const levels=[
    ['初次上弦','S.*',3,0,'依次按 前进、前进、点灯，再运行。金色箭头指向前方。'],
    ['拐角车站','S./#./#*',5,0,'走一格后向右转，再走两格。转向时原地不动。'],
    ['北风','##*/S..',5,0,'想象自己站在机器人背后。左转后朝画面右上方走。'],
    ['双子港','S*./##*',6,0,'经过灯塔时就点灯，最后一盏亮起即过关。'],
    ['复制齿轮','S.*.*',2,3,'点 A 行，写入前进、前进、点灯。主行放两次调用。'],
    ['折尺','S.*/##./##*',3,3,'把相同的路段写进 A，在两次调用之间转向。'],
    ['上坡汽笛','##*/S**',4,2,'把走一步再点灯做成一枚齿轮。'],
    ['三面钟','S.*/.#./*.*',3,4,'每走两格转身一次。点灯和转身可以交换顺序。'],
    ['长臂吊机','S..*/###./###./*..*',5,4,'三段等长的桥，用两次右转连接。'],
    ['潮汐栈桥','#***/S*##',6,2,'每次转弯前后都要调用同一组指令。'],
    ['永动轴','S*****',3,0,'末尾放循环，回到主行第一槽。点亮全部灯塔会自动停机。'],
    ['长夜邮车','S.*.*.*',4,0,'灯塔的间距就是循环的步长。'],
    ['方形船坞','@.*/.#./*.*',5,0,'每段都要转弯。起点也有灯，绕一圈回来点亮。'],
    ['攀云梯','######*/####*../##*..##/S..####',7,0,'每轮向前两步，左转走一步，再恢复朝向并点灯。'],
    ['朱漆弯道','S.r/##./##./##*',4,0,'前进后用红色条件右转。空地点灯只会空转。'],
    ['青瓷水道','###*/###./###./S..c',4,0,'先选青色，再按左转。每个条件只绑定一条指令。'],
    ['双色接力','S.r##/##.##/##c.*',5,0,'红砖右转，青砖左转。每走一步就检查两种颜色。'],
    ['海风回旋','##c.c/S.r#./#*..c',5,0,'这次红青弯道互换了。单步时观察跳过的槽。'],
    ['信号群岛','S.R###/##*###/##C.R#/####*#/####C*',5,0,'带灯的彩砖也能触发转向。别漏掉弯道上的灯。'],
    ['极光巡航','S.R##/##.##/##C.R/####./##*.R',4,3,'齿轮负责走固定距离和点灯，主行根据落点转向。']
  ].map(([name,map,m,a,hint],n)=>{
    const rows=map.split('/');
    return {name,rows,caps:[m,a],hint,loop:n>=10,color:n>=14,
      total:map.match(/[*RC@]/g).length};
  });
  function start(n,p=[[],[]]){
    const l=levels[n];
    if(!Number.isInteger(n)||!l||!Array.isArray(p)||p.length!==2)throw Error('无效关卡或程序');
    for(let r=0;r<2;r++){
      const row=p[r];
      if(!Array.isArray(row)||row.length>l.caps[r])throw Error('指令槽已满');
      for(const code of row){
        if(typeof code!=='string'|| !/^[rc]?[FLRBAX]$/.test(code)||
          (code.length===2&&!l.color)||(code.endsWith('A')&&(r||!l.caps[1]))||
          (code.endsWith('X')&&(r||!l.loop)))throw Error('此处不能使用这条指令');
      }
    }
    const y=l.rows.findIndex(line=>/[S@]/.test(line));
    return {n,p:p.map(row=>row.slice()),x:l.rows[y].search(/[S@]/),y,d:0,row:0,i:0,back:0,
      steps:0,lit:[],skip:false,end:null};
  }
  function edit(n,p,r,i,code){
    const q=start(n,p).p;
    if(![0,1].includes(r)||!Number.isInteger(i)||i<0||i>q[r].length)throw Error('无效槽位');
    if(code===null)q[r].splice(i,1);
    else q[r][i]=code;
    return start(n,q).p;
  }
  function step(s){
    if(s.end)return false;
    const l=levels[s.n],code=s.p[s.row][s.i];
    if(!code){s.end='short';return false}
    const tile=l.rows[s.y][s.x],op=code.at(-1),key=s.x+','+s.y;
    s.skip=code.length===2 && code[0]!==tile.toLowerCase();
    s.steps++;
    let next=s.i+1;
    if(!s.skip)switch(op){
      case 'F': {
        const x=s.x+[1,0,-1,0][s.d],y=s.y+[0,1,0,-1][s.d];
        if(!l.rows[y]?.[x]||l.rows[y][x]==='#')s.end='edge';
        else Object.assign(s,{x,y});
        break;
      }
      case 'L': s.d=(s.d+3)%4; break;
      case 'R': s.d=(s.d+1)%4; break;
      case 'B':
        if('*RC@'.includes(tile)&&!s.lit.includes(key))s.lit.push(key);
        if(s.lit.length===l.total)s.end='win';
        break;
      case 'A':
        if(!s.p[1].length)s.end='empty';
        else {s.back=next;s.row=1;next=0}
        break;
      case 'X': next=0;break;
    }
    if(!s.end && s.steps>=128)s.end='limit';
    if(!s.end){
      if(s.row && next===s.p[1].length){s.row=0;next=s.back}
      s.i=next;
      if(!s.p[s.row][next])s.end='short';
    }
    return true;
  }
  function record(s,best){
    const size=s.p[0].length+s.p[1].length;
    return s.end==='win'?Math.min(best||size,size):best;
  }
  return {levels,start,edit,step,record};
})();
if(typeof module!=='undefined')module.exports=Clockbot;
