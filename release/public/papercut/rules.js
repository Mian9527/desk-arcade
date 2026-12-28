'use strict';
const PaperRules=(()=>{
  // Each ring has 16 rays offset half a sector from the axes.
  function stack(folds,id){
    const ring=id-id%16;
    let rays=[id%16];
    for(const f of [...folds].reverse()){
      rays.push(...rays.map(i=>((f==='x'?7:f==='y'?15:3)-i+16)%16));
    }
    return rays.map(i=>ring+i);
  }
  const shapes={p:'柳叶',k:'菱角',m:'梅花',s:'星芒'};
  const folds={x:'向右折',y:'向下折',d:'斜折',b:'退一折'};
  const sites=Array.from({length:48},(_,i)=>i);
  function visible(f,id){
    const i=id%16;
    return !(f.includes('x')&&i>=4&&i<12||f.includes('y')&&i>=8||f.includes('d')&&i>=2);
  }
  const levels=[
    ['双叶','x p33'],
    ['两枝春','x p17 p46'],
    ['水中月','y k36 p19'],
    ['对影','y p16 k34 p38'],
    ['四方锦','x y k17 p32'],
    ['雨打莲','y x p2 k16 p35'],
    ['梅开四角','x y m33 p19 k0'],
    ['落英','x y m16 k34 p1 b p47'],
    ['疏枝','y x p0 m18 b k37 p33'],
    ['同心结','x y d p1 k32'],
    ['团花','x y d k0 p17 m32'],
    ['灯市','x y d p0 p1 m16 k33'],
    ['星河','x y d s0 k17 b p32 m34'],
    ['花灯','x y d m1 s16 p33 b k3'],
    ['迎燕','y x d k0 p17 b m32 b s38'],
    ['霜叶','x y d p0 s33 b k18 b m44 p19'],
    ['鹊踏枝','x y d m16 p1 b k33 b s47 b p42'],
    ['金玉满堂','x y d s0 k1 m16 p17 b k35 b m33 s46'],
    ['花间雪','y x d k16 s32 b m2 p17 b k3 p37 b s11'],
    ['万家春','x y d p0 m1 s16 k32 b p18 m33 b k17 s30 b m37']
  ].map(([name,str],i)=>{
    const recipe=str.split(' '),target={};
    let f='',limit=0;
    for(const a of recipe){
      if(a==='b')f=f.slice(0,-1);
      else if(a.length===1)f+=a;
      else{
        limit++;
        for(const id of stack(f,+a.slice(1)))target[id]=a[0];
      }
    }
    return {name,recipe,target,limit,tools:i<2?'p':i<6?'pk':i<12?'pkm':'pkms',axes:i<2?'x':i<9?'xy':'xyd'};
  });
  const free={name:'自由剪纸',tools:'pkms',axes:'xyd',target:null,limit:48};
  function start(level){
    if(!Number.isInteger(level)||level< -1||level>=levels.length)throw RangeError('没有这张样花');
    return {level,phase:'play',folds:'',holes:{},cuts:0,history:[]};
  }
  function can(s,a){
    if(s.phase!=='play'||typeof a!=='string'||!a)return false;
    const spec=levels[s.level]||free;
    if(a==='show')return s.cuts>0;
    if(a==='b')return !!s.folds;
    if(a.length===1)return spec.axes.includes(a)&&!s.folds.includes(a)&&(a!=='d'||s.folds.length===2);
    if(!/^[pkms](0|[1-9][0-9]?)$/.test(a)||!spec.tools.includes(a[0])||s.cuts>=spec.limit)return false;
    const id=Number(a.slice(1));
    return id<48&&visible(s.folds,id)&&stack(s.folds,id).every(n=>!s.holes[n]);
  }
  function act(s,a){
    if(!can(s,a))return false;
    if(a==='show'){
      s.folds='';
      const t=levels[s.level]?.target;
      s.phase=!t?'art':sites.every(i=>s.holes[i]===t[i])?'won':'lost';
    }else if(a==='b')s.folds=s.folds.slice(0,-1);
    else if(a.length===1)s.folds+=a;
    else{
      for(const n of stack(s.folds,+a.slice(1)))s.holes[n]=a[0];
      s.cuts++;
    }
    s.history.push(a);
    return true;
  }
  function undo(s){
    if(s.phase==='won'||!s.history.length)return false;
    const next=start(s.level);
    for(const a of s.history.slice(0,-1))act(next,a);
    Object.assign(s,next);
    return true;
  }
  function record(book,s){
    const next={...book};
    if(s.phase==='won')next[s.level]=Math.min(next[s.level]||Infinity,s.cuts);
    return next;
  }
  return {undo,record,start,act,stack,can,levels,free,sites,visible,folds,shapes};
})();
if(typeof module!=='undefined')module.exports=PaperRules;
