'use strict';
const Fireworks = (() => {
  // One tick is one tenth of a second. Editor, renderer and scoring share this clock.
  const flight = h => [5,10,15][h];
  const bloom = s => s.at + flight(s.h);
    // Cues: bloom tick, lane, tier, palette, motif.
  const levels = [
    ['双灯同开',[[20,1,0,0,0],[20,3,1,1,1]]],
    ['金色追逐',[[15,0,0,0,0],[25,2,1,0,0],[35,4,2,0,0]]],
    ['潮汐回声',[[20,4,2,1,1],[30,2,1,2,2],[40,0,0,1,1]]],
    ['双翼镜像',[[20,1,0,2,2],[20,3,0,2,2],[35,0,2,1,1],[35,4,2,1,1]]],
    ['升起的星',[[10,2,0,3,3],[25,2,1,2,3],[40,2,2,0,3],[50,0,1,0,0],[50,4,1,0,0]]],
    ['拱桥流光',[[15,0,0,1,1],[22,1,1,1,2],[29,2,2,0,3],[36,3,1,1,2],[43,4,0,1,1]]],
    ['紫藤垂落',[[20,2,2,3,0],[28,1,1,2,0],[28,3,1,2,0],[36,0,0,3,0],[36,4,0,3,0],[48,2,1,0,1]]],
    ['交错航线',[[16,0,0,0,3],[16,4,2,1,1],[29,2,1,2,2],[42,4,2,0,3],[42,0,0,1,1],[55,2,2,3,0]]],
    ['星环接力',[[15,2,2,0,1],[21,3,1,2,1],[27,4,0,3,1],[39,0,0,3,3],[45,1,1,2,3],[51,2,2,0,3],[65,2,0,1,0]]],
    ['倒映成双',[[18,1,0,1,1],[18,3,2,2,1],[32,1,2,2,1],[32,3,0,1,1],[46,0,1,3,2],[46,4,1,3,2],[60,2,2,0,0]]],
    ['七彩风车',[[15,0,1,2,2],[23,1,2,0,3],[31,3,2,1,1],[39,4,1,3,0],[47,3,0,2,2],[55,1,0,0,3],[63,0,1,1,1],[71,2,1,3,0]]],
    ['满港繁花',[[15,2,0,0,1],[24,1,1,1,2],[24,3,1,1,2],[33,0,2,2,3],[33,4,2,2,3],[49,2,2,3,0],[65,0,0,1,1],[65,4,0,1,1],[73,1,1,0,0],[73,3,1,0,0],[80,2,2,2,3]]]
  ];
  const targets = i => levels[i][1].map(([time,x,h,c,f])=>({time,x,h,c,f}));
  function open(i){
    if(i===-1)return open(0);
    return targets(i).map(({time,x,h,c,f},j)=>({
      at:i===0?15:Math.max(0,time-10+(j%2?5:0)),
      x:i>=6&&j%3===2?4-x:x, h:i>=3&&j%2?(h+1)%3:h,
      c:i>=2&&j%3===1?(c+1)%4:c, f:i>=4&&j%2===0?(f+1)%4:f
    }));
  }
  function valid(shots){
    return Array.isArray(shots)&&shots.length>0&&shots.length<=12&&Array.from(shots).every(s=>
      !!s&&Object.entries({at:80,x:4,h:2,c:3,f:3}).every(([k,max])=>Number.isInteger(s[k])&&s[k]>=0&&s[k]<=max));
  }
  function restore(shots){
    return valid(shots)?shots.map(({at,x,h,c,f})=>({at,x,h,c,f})):open(-1);
  }
  function grade(i,shots){
    const left=valid(shots)?shots.slice():[];
    const hits=targets(i).map(t=>{
      const k=left.findIndex(s=>bloom(s)===t.time && s.x===t.x && s.h===t.h && s.c===t.c && s.f===t.f);
      if(k<0)return false;
      left.splice(k,1);
      return true;
    });
    return {hits,score:Math.round(hits.filter(Boolean).length*100/hits.length),win:hits.every(Boolean)&&!left.length};
  }
  return {flight,bloom,levels,targets,open,grade,valid,restore};
})();
if(typeof module!=='undefined')module.exports=Fireworks;

