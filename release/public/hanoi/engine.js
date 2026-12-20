'use strict';

// A position lists the peg of each ring, smallest first. Size order on a peg
// is forced, so every base-p number of n digits is exactly one legal position.
(function (root) {
  const quick = {title:'初登云阶', p:3, near:false, start:[0,0,0], goal:[2,2,2]};
  const chapters = ['松间初晓','双峰借道','栈桥回声','暮云分影','月下归途','天外天'];
  // Positions are written with the same 1-based peg numbers shown on the board.
  const levels = [
    ['试翼',3,0,'112','333'],
    ['重檐',3,0,'1111','3333'],
    ['分泉',3,0,'2311','1233'],
    ['松风',3,0,'11111','33333'],
    ['第四峰',4,0,'1111','4444'],
    ['双栖',4,0,'11111','11444'],
    ['挪云',4,0,'132421','421334'],
    ['千层翠',4,0,'1111111','4444444'],
    ['独木桥',3,1,'11','33'],
    ['曲径',3,1,'312','131'],
    ['隔岸',3,1,'111','333'],
    ['飞瀑',3,1,'3211','2133'],
    ['归雁',4,1,'111','444'],
    ['两地书',4,1,'3142','2413'],
    ['错落',4,1,'21131','34424'],
    ['落日长桥',4,1,'111111','444444'],
    ['回澜',3,0,'223131','132213'],
    ['月出东山',4,0,'11111111','44444444'],
    ['夜渡',3,1,'12311','32133'],
    ['鸣钟',3,0,'1111111','3333333'],
    ['孤舟',4,1,'13214231','42331414'],
    ['倒影',3,0,'11332211','33112233'],
    ['九曲',3,1,'123321','312213'],
    ['天门',3,0,'111111111','333333333']
  ].map(([title,p,near,a,b]) => ({title,p,near:!!near,start:[...a].map(x=>x-1),goal:[...b].map(x=>x-1)}));

  function valid(c) {
    return !!c && [3,4].includes(c.p) && typeof c.near==='boolean' &&
      Array.isArray(c.start) && Array.isArray(c.goal) && c.start.length===c.goal.length &&
      c.start.length>=2 && c.start.length<=(c.p===3?10:8) &&
      [...c.start,...c.goal].every(x=>Number.isInteger(x)&&x>=0&&x<c.p) &&
      c.start.some((x,i)=>x!==c.goal[i]);
  }
  function encode(a,p) {
    let s=0;
    for(let i=a.length-1;i>=0;i--) s=s*p+a[i];
    return s;
  }
  function decode(s,p,n) {
    return Array.from({length:n},()=>{const x=s%p; s=Math.floor(s/p); return x});
  }

  const cache = new Map();
  function solver(c) {
    if(!valid(c)) throw new RangeError('无效棋局');
    const {p,near,goal}=c, n=goal.length, count=p**n;
    const end=encode(goal,p), key=[p,near,n,end].join('/');
    if(cache.has(key))return cache.get(key);
    // One finite reverse BFS for each goal. Edges are reversible even on a line.
    // A shortest first move and a distance are stored for every state.
    const dist=new Int32Array(count).fill(-1), next=new Uint8Array(count);
    const queue=new Uint32Array(count), top=new Uint8Array(p);
    const pow=Array.from({length:n},(_,i)=>p**i);
    queue[0]=end;dist[end]=0;
    let head=0,tail=1;
    while(head<tail){
      const state=queue[head++];
      let s=state;
      top.fill(n);
      for(let i=0;i<n;i++){
        const peg=s%p;
        if(top[peg]===n) top[peg]=i;
        s=(s-peg)/p;
      }
      for(let a=0;a<p;a++){
        for(let b=0;b<p;b++){
          if(top[a]>=top[b] || (near && Math.abs(a-b)!==1))continue;
          const t=state+(b-a)*pow[top[a]];
          if(dist[t]!==-1) continue;
          dist[t]=dist[state]+1;
          next[t]=b*4+a;
          queue[tail++]=t;
        }
      }
    }
    const result={
      distance(a){return dist[encode(a,p)]},
      suggest(a){
        const s=encode(a,p), m=next[s];
        return s===end?null:[m>>2,m&3];
      }
    };
    if(cache.size>=3)cache.delete(cache.keys().next().value);
    cache.set(key,result);
    return result;
  }

  function error(c,pos,a,b) {
    if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||a>=c.p||b>=c.p||a===b)return '请选择另一根柱';
    const i=pos.indexOf(a), j=pos.indexOf(b);
    if(i<0)return '空柱上没有盘';
    if(c.near && Math.abs(a-b)!==1)return '栈桥只能通往相邻柱';
    if(j>=0 && j<i)return '大盘不能放在小盘上';
    return '';
  }
  function step(pos,a,b){pos[pos.indexOf(a)]=b}
  function same(a,b){return a.p===b.p && a.near===b.near && a.start.join()===b.start.join() && a.goal.join()===b.goal.join()}
  function rating(par,steps,hint){
    return !hint && steps===par ? 3 : steps<=Math.ceil(par*1.35)?2:1;
  }
  class Run {
    constructor(config) {
      if(!valid(config))throw new RangeError('无效棋局');
      const {p,near,start,goal}=config;
      this.config={p,near,start:start.slice(),goal:goal.slice()};
      this.route=solver(this.config);
      this.par=this.route.distance(start);
      this.reset();
    }
    reset(){
      this.pos=this.config.start.slice();
      this.path='';this.cursor=0;this.hinted=false;
    }
    get left(){return this.route.distance(this.pos)}
    get won(){return this.left===0}
    get stars(){return this.won?rating(this.par,this.cursor,this.hinted):0}
    hint(){
      if(this.won)return null;
      this.hinted=true;
      return this.route.suggest(this.pos);
    }
    move(a,b){
      if(this.won || error(this.config,this.pos,a,b))return false;
      step(this.pos,a,b);
      this.path=this.path.slice(0,this.cursor)+(a*4+b).toString(16);
      this.cursor++;
      return true;
    }
    undo(){
      if(!this.cursor)return false;
      const m=parseInt(this.path[--this.cursor],16);
      step(this.pos,m&3,m>>2);
      return true;
    }
    redo(){
      if(this.cursor>=this.path.length)return false;
      const m=parseInt(this.path[this.cursor++],16);
      step(this.pos,m>>2,m&3);
      return true;
    }
    snapshot(){
      return {config:this.config,path:this.path,cursor:this.cursor,hinted:this.hinted};
    }
    static restore(data,expected){
      if(!data || !valid(data.config) || (expected&&!same(data.config,expected)) ||
        typeof data.hinted!=='boolean'||typeof data.path!=='string'||data.path.length>250000||
        !/^[0-9a-f]*$/.test(data.path)||!Number.isInteger(data.cursor)||data.cursor<0||data.cursor>data.path.length)return null;
      const run=new Run(data.config);
      const probe=run.pos.slice();
      for(let i=0;i<data.path.length;i++){
        const m=parseInt(data.path[i],16),a=m>>2,b=m&3;
        if(!run.route.distance(probe)||error(run.config,probe,a,b))return null;
        step(probe,a,b);
        if(i+1===data.cursor)run.pos=probe.slice();
      }
      run.path=data.path;run.cursor=data.cursor;run.hinted=data.hinted;
      return run;
    }
  }
  function open(ch,stars){
    if(!Number.isInteger(ch)||ch<0||ch>=chapters.length)return false;
    if(ch===0)return true;
    if(ch===5)return stars.slice(0,20).reduce((sum,x)=>sum+x,0)>=44;
    return stars.slice((ch-1)*4,ch*4).filter(Boolean).length>=2;
  }
  const api={Run,quick,chapters,levels,open,solver,valid,decode,error,rating};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.Hanoi=api;
})(globalThis);
