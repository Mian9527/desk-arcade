'use strict';
const Tangram = (() => {
  // Unit length is a short leg of a small triangle. Positive angles turn clockwise on screen.
  const shapes = [
    [[0,0],[2,0],[0,2]], [[0,0],[2,0],[0,2]],
    [[0,0],[1,1],[2,0]], [[0,0],[1,0],[1,1],[0,1]],
    [[0,0],[1,0],[2,1],[1,1]], [[0,0],[1,0],[0,1]], [[0,0],[1,0],[0,1]]
  ];
  const names = ['朱砂大三角','海青大三角','蜜黄中三角','松石方片','紫藤斜片','橘红小三角','嫩绿小三角'];
  const area = [2,2,1,1,1,.5,.5];
  const chapters = ['初晴巷口','池畔来风','折光长廊','镜中庭院'];
  const gifts = [0,5,3,4];
  const rules = ['先铺一块底片','从空白起拼','轮廓转过 45°','左右镜像 · 章末再转 45°'];
  // Each line is a construction of the silhouette, in anchor x,y,quarter turns,reflection.
  const catalog = [
    ['晨光小屋','先找屋脊，再看檐角。','1,1 3,3,2 3,1,2 0,2 3,1,3,1 1,2,2 3,3,3'],
    ['吐泡泡','鱼尾只用一片，鱼鳍藏在身上。','2,2 2,2,3 5,1,1 1,1 0,2 1,2,2 2,2,1'],
    ['长耳朵','斜片竖起来，就是迎风的耳朵。','2,4,3 4,2,1 1,2,1 1,2 1,2,3 2,4,2 4,3,3'],
    ['双帆出港','两面大帆之间，留一道天光。','2,2,2 3,2,3 0,2 2,2 3,3,2,1 2,3,2 3,2'],
    ['望月猫','从两只耳尖向下拼，给尾巴留点地方。','2,4,3 2,4,2 1,1 4,3 4,3,3 1,1,3 3,1,2'],
    ['池边小鸭','小三角做嘴，尾羽向上翘。','2,4,2 0,2 2,4,3 0,1 2,2,2,1 0,1,1 3,2,1'],
    ['风车','小小的方形轴心，托住四片叶。','2,2,2 3,3 3,0,1 2,2 1,5,3 3,1,3 2,5,2'],
    ['山间杉','从树梢往下，三层枝叶逐渐展开。','2,4,2 2,4,3 3,2,2 2,4 2,5,2 2,1,2 2,1,3'],
    ['踏歌','方片是头，衣袖扬起。','2,3,2 2,3 2,3,1 2,0 2,2,2,1 2,5 1,3,1'],
    ['白鹤','折出细颈，慢慢舒展翅膀。','2,2,2 2,2 2,2,1 3,0 2,2,3 4,0 2,4,1'],
    ['路标','找出箭杆和箭头相接的直线。','1,2 3,4,2 3,1,2 1,1 2,1 1,2,2 2,2,3'],
    ['双阶','两个大三角可以合成一个方块。','0,0 2,2,2 2,1 2,2 3,3,3 2,2,3 4,3,2'],
    ['折带','两道内折角可以借用同一条长边。','2,0,1 2,4,2 3,3,3 2,1 2,4,3 2,1,3 2,2'],
    ['凸榫','把两个突起分别填进，再看剩下的边。','0,0 2,2,2 2,1 2,0 2,1,3,1 2,3,3 4,2,2'],
    ['菱窗','两片最大的纸，能占去一半窗格。','2,2 2,2,1 3,1,2 1,1 2,1 1,2,2 2,2,3'],
    ['护符','沿着尖角，试着藏进一片大三角。','1,0 2,1 2,1,1 0,0 2,1,2,1 1,1,1 4,1,2'],
    ['六棱石','中三角的一条边可以贴满短端。','1,0 3,2,2 1,0,1 3,0 3,2,2,1 3,1 4,1,3'],
    ['斜阳','让两片大三角共用一条短边。','2,0 2,0,1 5,1,2 3,1 4,1 3,2,2 4,2,3'],
    ['一封信','从一端开始，先拼出一张方纸。','0,0 2,2,2 2,0 2,1 3,2,3 2,1,3 4,2,2'],
    ['一座山','把两块大三角沿一条直角边对齐。','0,2 0,2,3 1,1 1,0 2,1,2,1 1,0,1 2,0']
  ];
  const EPS=1e-8, zero=[0,0];
  const add=([a,b],[x,y])=>[a+x,b+y], sub=([a,b],[x,y])=>[a-x,b-y];
  const mul=([x,y],k)=>[x*k,y*k], dist=(a,b)=>Math.hypot(...sub(a,b));
  const cross=([x,y],[u,v])=>x*v-y*u;
  const mean=p=>mul(p.reduce(add,zero),1/p.length);
  const centers=shapes.map(mean);
  const turns=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
  function rotate([x,y],r,flip=false){
    if(flip)x=-x;
    const [c,s]=turns[(r+8)%8];
    return [x*c-y*s,x*s+y*c];
  }
  function polygon(id,p){
    const pts=shapes[id].map(v=>add([p.x,p.y],rotate(sub(v,centers[id]),p.r,p.f)));
    if(signed(pts)<0)pts.reverse();
    return pts;
  }
  function bounds(pts){
    const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
    const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
    return {x,y,w,h,mid:[x+w/2,y+h/2]};
  }
  function centered(pieces){
    const [x,y]=bounds(pieces.flatMap((p,i)=>polygon(i,p))).mid;
    return pieces.map(p=>({...p,x:p.x-x,y:p.y-y}));
  }
  function plan(index,route=false){
    const mirror=route&&index>=15, tilt=route&&((index>=10&&index<15)||index===19)?1:0;
    return centered(catalog[index][2].split(' ').map((v,i)=>{
      const [u,w,t=0,m=0]=v.split(',').map(Number);
      const [x,y]=rotate(add([u,w],rotate(centers[i],t*2,m)),tilt,mirror);
      // Mirrors of isosceles triangles and of the square are ordinary rotations.
      const adjust=[2,2,0,0,0,2,2][i];
      return {x,y,r:(8+tilt+(mirror?adjust-2*t:2*t))%8,f:i===4&&(!!m!==mirror),on:true};
    }));
  }
  const edges=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]);
  const signed=p=>edges(p).reduce((s,[a,b])=>s+cross(a,b),0)/2;
  function clip(poly,a,b){
    const line=sub(b,a), out=[];
    for(const [v,w] of edges(poly)){
      const u=cross(line,sub(v,a)),z=cross(line,sub(w,a));
      const inside=u>=-EPS;
      if(inside)out.push(v);
      if(inside!==(z>=-EPS))out.push(add(v,mul(sub(w,v),u/(u-z))));
    }
    return out;
  }
  function intersect(p,q){
    for(const [a,b] of edges(q)){
      p=clip(p,a,b);
      if(p.length<3||signed(p)<EPS)return [];
    }
    return p;
  }
  function project(p,a,b){
    const [x,y]=sub(b,a),[u,v]=sub(p,a);
    const t=Math.max(0,Math.min(1,(u*x+v*y)/(x*x+y*y||1)));
    return add(a,[x*t,y*t]);
  }
  // Split partial joins at T junctions before cancelling shared edges.
  function outline(polys){
    const segments=new Map(),pts=polys.flat();
    for(const [a,b] of polys.flatMap(edges)){
      const end=pts.filter(p=>dist(p,project(p,a,b))<EPS).sort((p,q)=>dist(a,p)-dist(a,q));
      for(let i=1;i<end.length;i++){
        const pair=[end[i-1],end[i]];
        if(dist(...pair)<EPS)continue;
        const key=pair.map(v=>v.map(x=>Math.round(x*1e6)).join(',')).sort().join(':');
        if(segments.has(key))segments.delete(key);else segments.set(key,pair);
      }
    }
    return [...segments.values()];
  }
  function connected(polys){
    if(!polys.length)return false;
    const seen=new Set([polys[0]]);
    for(const p of seen)for(const q of polys){
      const touch=(a,b)=>a.some(v=>edges(b).some(e=>dist(v,project(v,...e))<EPS));
      if(!seen.has(q)&&(touch(p,q)||touch(q,p)))seen.add(q);
    }
    return seen.size===polys.length;
  }
  const polygons=pieces=>pieces.map((p,i)=>p.on?polygon(i,p):null);
  const tolerance=1e-6;
  function evaluate(pieces,target){
    const all=polygons(pieces),present=all.filter(Boolean);
    const outside=[],overlap=new Set();
    let cover=0;
    for(let i=0;i<7;i++){
      const p=all[i];
      if(!p)continue;
      for(let j=0;j<i;j++)if(all[j]&&signed(intersect(p,all[j]))>tolerance){
        overlap.add(i);overlap.add(j);
      }
      if(target){
        const total=target.reduce((s,q)=>s+signed(intersect(p,q)),0);
        if(area[i]-total>tolerance)outside.push(i);
        cover+=total;
      }
    }
    // Inclusion-exclusion on the actual union; triple overlaps must not count twice.
    if(target&&overlap.size){
      function union(p,start){
        let s=0;
        for(let i=start;i<present.length;i++){
          const cut=intersect(p,present[i]);
          if(cut.length)s+=signed(cut)-union(cut,i+1);
        }
        return s;
      }
      cover=target.reduce((n,p)=>n+union(p,0),0);
    }
    const count=present.length,joined=!target&&count===7&&connected(present);
    const done=count===7&&!overlap.size&&!outside.length&&(target?Math.abs(8-cover)<tolerance:joined);
    return {count,done,joined,outside,overlap:[...overlap].sort((a,b)=>a-b),cover:Math.min(1,Math.max(0,cover/8))};
  }

  function snap(pieces,id,p,target,radius=.20){
    const own=polygon(id,p);
    const others=polygons(pieces).filter((q,i)=>q&&i!==id);
    const border=target?outline(target):[];
    const joins=others.flatMap(edges).concat(border);
    const deltas=new Map();
    function offer(d,bias){
      const n=dist(d,zero);
      if(n>radius)return;
      const key=d.map(v=>Math.round(v*1e6)).join();
      if(!deltas.has(key)||deltas.get(key).cost>n+bias)deltas.set(key,{d,cost:n+bias});
    }
    for(const a of own){
      if(target)for(const v of target.flat())offer(sub(v,a),.015);
      if(!target)offer(sub(a.map(Math.round),a),.015);
      for(const [b,c] of joins){
        offer(sub(b,a),0);offer(sub(c,a),0);
        offer(sub(project(a,b,c),a),radius+.01);
      }
    }
    // A long edge may cover a shorter one without sharing either endpoint.
    for(const [a,b] of edges(own))for(const [c] of joins)offer(sub(c,project(c,a,b)),radius+.01);
    let best=Infinity,result=p;
    for(const {d,cost} of deltas.values()){
      const q=own.map(v=>add(v,d));
      let score=cost;
      if(others.some(v=>signed(intersect(q,v))>tolerance))score+=.30;
      if(target&&target.reduce((n,v)=>n+signed(intersect(q,v)),0)<area[id]-tolerance)score+=.22;
      if(score<best){best=score;result={...p,x:p.x+d[0],y:p.y+d[1]};}
    }
    return result;
  }
  const clone=p=>p.map(({x,y,r,f,on})=>({x,y,r,f,on}));
  const empty=()=>({x:0,y:0,r:0,f:false,on:false});
  const modes=['quick','single','route','studio','custom'];
  const fresh=()=>({slots:{},records:{},gallery:[],sound:true,last:null});
  const stamp=(mode,index)=>mode==='quick'?'quick':mode+'-'+index;
  function routeInfo(book,ch){
    const start=ch*5;
    const earned=Object.keys(book.records).filter(k=>k.startsWith('route-'))
      .map(k=>Number(k.slice(6))-start).filter(i=>i>=0&&i<4);
    return {earned,open:ch===0||!!book.records['route-'+(start-1)],done:!!book.records['route-'+(start+4)]};
  }
  function allowed(book,i){
    const info=routeInfo(book,Math.floor(i/5));
    return info.open&&(i%5!==4||info.earned.length>=2);
  }
  function create(mode,index=0,book=fresh()){
    if(!modes.includes(mode)||!Number.isInteger(index)||index<0||index>=catalog.length||
      ((mode==='quick'||mode==='studio')&&index!==0)||(mode==='custom'&&!book.gallery[index]))throw Error('题号无效');
    if(mode==='route'&&!allowed(book,index))throw Error('本页尚未解锁');
    const answer=mode==='studio'?null:mode==='custom'?clone(book.gallery[index]):plan(index,mode==='route');
    const pieces=shapes.map(empty);
    let seed=[];
    if(mode==='quick'){
      seed=[3,4,5,6];
      pieces.forEach((p,i)=>{p.r=answer[i].r;});
    }
    if(mode==='route'){
      if(index%5===4)seed=routeInfo(book,Math.floor(index/5)).earned.slice(0,2).map(n=>gifts[n]);
      else if(index<5)seed=[2];
    }
    for(const i of seed)pieces[i]={...answer[i]};
    return {mode,index,pieces,answer,moves:0,ms:0,hints:0,past:[],future:[]};
  }
  const target=g=>g.answer&&polygons(g.answer);
  const judge=g=>evaluate(g.pieces,target(g));
  const same=(p,q)=>p.x===q.x&&p.y===q.y&&p.r===q.r&&p.f===q.f&&p.on===q.on;
  function change(g,id,p){
    if(!validPiece(p,id)||same(p,g.pieces[id]))return false;
    g.past.push(clone(g.pieces));
    if(g.past.length>60)g.past.shift();
    g.future=[];
    g.pieces[id]={...p};
    g.moves++;
    return true;
  }
  function history(g,redo=false){
    const [from,to]=redo?[g.future,g.past]:[g.past,g.future];
    if(!from.length)return false;
    to.push(g.pieces);g.pieces=from.pop();g.moves++;
    return true;
  }
  function hint(g,selected){
    if(!g.answer)return null;
    const left=new Set([0,1,2,3,4,5,6]),matched=new Set();
    const equivalent=(i,j)=>i===j||(i<=1&&j<=1)||(i>=5&&j>=5);
    const ans=target(g);
    polygons(g.pieces).forEach((poly,i)=>{
      if(!poly)return;
      for(const j of left)if(equivalent(i,j)&&signed(intersect(poly,ans[j]))>=area[i]-tolerance){
        matched.add(i);left.delete(j);break;
      }
    });
    const order=[selected,0,1,2,3,4,5,6].filter(i=>Number.isInteger(i)&&i>=0&&i<7&&!matched.has(i));
    for(const i of order)for(const j of left)if(equivalent(i,j))return {id:i,p:{...g.answer[j]}};
    return null;
  }
  function finish(book,g){
    if(!judge(g).done)return false;
    if(g.mode==='studio'){
      if(book.gallery.length>=8)return false;
      book.gallery.push(centered(g.pieces));
    }else{
      const key=stamp(g.mode,g.index),old=book.records[key];
      book.records[key]={ms:Math.min(old?.ms??Infinity,Math.round(g.ms)),
        moves:Math.min(old?.moves??Infinity,g.moves),clean:!!old?.clean||g.hints===0};
    }
    delete book.slots[g.mode];
    if(book.last===g.mode)book.last=null;
    return true;
  }
  function validPiece(p,i){
    return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<=12&&Math.abs(p.y)<=12&&
      Number.isInteger(p.r)&&p.r>=0&&p.r<8&&typeof p.on==='boolean'&&
      (p.f===false||i===4&&p.f===true);
  }
  const validSet=ps=>Array.isArray(ps)&&ps.length===7&&ps.every(validPiece);
  const natural=n=>Number.isSafeInteger(n)&&n>=0&&n<1e12;
  function saveSlot(book,g){
    const {index,pieces,moves,hints,ms,past}=g;
    book.last=g.mode;
    book.slots[g.mode]={index,pieces:clone(pieces),moves,hints,ms:Math.round(ms),past:past.slice(-20).map(clone)};
  }
  function resume(book,mode){
    const s=book.slots[mode];
    if(!s)return null;
    const g=create(mode,s.index,book);
    return Object.assign(g,{pieces:clone(s.pieces),moves:s.moves,hints:s.hints,ms:s.ms,past:s.past.map(clone)});
  }
  function restore(raw){
    const book=fresh();
    try{
      if(typeof raw!=='string'||raw.length>500000)return book;
      const b=JSON.parse(raw);
      book.sound=b.sound!==false;
      if(Array.isArray(b.gallery))for(const ps of b.gallery.slice(0,8)){
        if(!validSet(ps)||!evaluate(ps,null).done)break;
        book.gallery.push(centered(ps));
      }
      for(const [key,v] of Object.entries(b.records||{})){
        if(!/^(quick|(?:single|route)-(?:[0-9]|1[0-9])|custom-[0-7])$/.test(key))continue;
        if(!natural(v?.ms)||!natural(v?.moves)||typeof v.clean!=='boolean')continue;
        book.records[key]={ms:v.ms,moves:v.moves,clean:v.clean};
      }
      for(const mode of modes){
        const s=b.slots?.[mode];
        if(!validSet(s?.pieces)||![s.index,s.moves,s.ms,s.hints].every(natural))continue;
        if(s.index>=20||(['quick','studio'].includes(mode)&&s.index)||
          (mode==='route'&&!allowed(book,s.index))||(mode==='custom'&&!book.gallery[s.index]))continue;
        book.slots[mode]={index:s.index,pieces:clone(s.pieces),ms:s.ms,moves:s.moves,hints:s.hints,
          past:Array.isArray(s.past)?s.past.slice(-20).filter(validSet).map(clone):[]};
      }
      if(modes.includes(b.last)&&book.slots[b.last])book.last=b.last;
    }catch{}
    return book;
  }
  return {catalog,names,chapters,gifts,rules,shapes,area,polygon,polygons,bounds,outline,plan,connected,
    intersect,signed,evaluate,snap,stamp,routeInfo,allowed,create,target,judge,change,history,hint,finish,
    fresh,saveSlot,resume,restore};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Tangram;
