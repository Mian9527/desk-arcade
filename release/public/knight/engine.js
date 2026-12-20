'use strict';
(function (root) {
  function jumps(w, a, b) {
    return Math.abs(a % w - b % w) * Math.abs(Math.floor(a / w) - Math.floor(b / w)) === 2;
  }

  function grid(w, h, closed, blocks) {
    const squares = Array.from({length:w*h}, (_,i)=>i);
    const free = squares.filter(i=>!blocks.includes(i));
    const links = squares.map(i=>blocks.includes(i) ? [] : free.filter(j=>jumps(w,i,j)));
    return {w,h,closed,blocks,links,total:free.length};
  }

  // Bounded DFS. Every remaining cell must be connected without revisiting
  // the current square. At most one can have just one edge including entry.
  function search(map, prefix, limit) {
    const {links,total,closed} = map, path = prefix.slice();
    const available = links.map((_,i)=>!map.blocks.includes(i) && !path.includes(i));
    const endpoint = links.map((_,i)=>links[path[0]].includes(i) === closed);
    const degree = i=>links[i].reduce((n,j)=>n+available[j],0);
    const seen = new Uint32Array(links.length);
    let visits = 0;
    function solve(at) {
      if (++visits > limit) return false;
      const left = total-path.length;
      if (!left) return endpoint[at];
      const choices = links[at].filter(i=>available[i]);
      if (!choices.length) return false;
      let ends = 0, leaves = 0;
      const queue = [choices[0]];
      seen[choices[0]] = visits;
      for (let k=0; k<queue.length; k++) {
        const i = queue[k];
        if (endpoint[i]) ends++;
        let edges = 0;
        for (const j of links[i]) {
          if (available[j] || j===at) edges++;
          if (available[j] && seen[j]!==visits) {
            seen[j]=visits;
            queue.push(j);
          }
        }
        if (edges===1 && (!endpoint[i] || ++leaves>1)) return false;
      }
      if (queue.length!==left || ends===0) return false;
      choices.sort((a,b)=>degree(a)-degree(b));
      for (const next of choices) {
        if (left>1 && ends===1 && endpoint[next]) continue;
        available[next]=false;
        path.push(next);
        if (solve(next)) return true;
        path.pop();
        available[next]=true;
        if (visits>limit) break;
      }
      return false;
    }
    const solved = solve(path.at(-1));
    return {route:solved ? path : null, limited:visits>limit, visits};
  }

  // One certified route per board. Blocked cells are specified independently.
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-';
  const atlas = [
    ['晨桥',4,3,0,[], 'AGIBHJCEKDFL'],
    ['风车庭',4,4,0,[0,3,12,15], 'BKECJHOIGNLF'],
    ['回音庭',4,4,1,[0,3,12,15], 'BKECJHOFLNGI'],
    ['铜铃街',5,4,0,[0,4,15,19], 'BILSJCFMDGNQHKRO'],
    ['琥珀长廊',5,4,0,[], 'ALSJCFQNEHKBITMPGDOR'],
    ['穹顶广场',5,5,0,[], 'MBITWPGDOXQFCJSVKHALURYNE'],
    ['断塔',6,5,0,[7,22], 'AIERcUYNaSODLPCGTbXKVZMBJFQd'],
    ['潮汐城',6,5,1,[], 'AIERcPXbTGCKVdQFJBMZODLWaSHUYN'],
    ['灯塔湾',6,6,0,[], 'OBMZhdQFJREIANYUcgVKCGTeaSfbjWLDHPXi'],
    ['四方哨站',6,6,1,[7,10,25,28], 'AIERVdhUMBJFQDLWjbfSOGCPXiaeTgYN'],
    ['月蚀',6,6,1,[], 'ViXKCGODHSfbjWLPTeaNAIERcgYUMBJFQdhZ'],
    ['双子井',7,6,0,[16,18,23,25], 'AJOBKFUhmdYLGTinaNERIDMbofkVejWHCPclgp'],
    ['海市',7,6,1,[], 'TGLQBOdYlcXSFUhmZKPAJENapgbofkVIDMRCHWjeni'],
    ['镜湖',7,7,0,[], 'YJAPCHWjsdqlcrmvinwhupaNETGLUFKBOXIDSbMRgteVkfQZo'],
    ['孤星',7,7,1,[24], 'KFULGTgXIDSbMRCHWjsfQVktoZePAJENapuhwnivmrclqdOB'],
    ['折翼岭',8,7,0,[1,6,24,31,49,54], 'bMCISDJTEOdXNHWnt3msyoZKARgqwhQapj0ukzicLVPFUevlr1'],
    ['落日关',8,7,1,[18,21,34,37], 'ARCIZoyhwqgxr1vePFLBQaJYpzkTEOfu0jUDNHWct3mXGMdn2sbK'],
    ['无垠之野',8,8,0,[], 'bKARCIZo5qgx71-ufOETJDNHWFPVGMdXm39siYSBLcr6whQakzp4y82nteUj0lv+'],
    ['群岛王座',8,8,1,[9,14,49,54,27,28,35,36], 'MSDUeNHWndXm3tz9s71-uflv+06whr8y4pYiRAKETCIZo5qgaQBLFPVG'],
    ['永夜巡游',8,8,1,[], 'AKEOfu-1v+06whQBLFPVGXm39z5oZICMSDJYp4yjUagqkeNHWctndTix7s28rlbR']
  ].map(([name,w,h,c,blocks,code],i)=>({
    ...grid(w,h,!!c,blocks),name,id:'a'+i,route:[...code].map(x=>alphabet.indexOf(x)),fixed:1
  }));
  const quick = [
    ['第一跃',0,5],['岔路',4,6],['绕塔',3,7],['叩门',2,8],
    ['弦月',7,9],['灯阵',9,10],['海风',11,11],['北辰',19,12]
  ].map(([name,index,left],i)=>{
    const m=atlas[index];
    return {...m,id:'q'+i,name,fixed:m.total-left};
  });
  const all=[...quick,...atlas];
  const byId = id=>all.find(m=>m.id===id);
  const label = (map,i)=>String.fromCharCode(65+i%map.w)+(1+Math.floor(i/map.w));
  const matches = (path,route)=>path.every((x,i)=>route[i]===x);
  const count = n=>Number.isSafeInteger(n) && n>=0 && n<=1000000;
  const stepCount = n=>Math.min(1000000,n+1);

  class Run {
    constructor(map, save) {
      this.map=map;
      this.reset();
      if (save) {
        const {path,tips,undos}=save;
        if (!Array.isArray(path) || path.length<map.fixed || path.length>map.total ||
            !matches(this.path,path) || !count(tips) || !count(undos)) throw Error('存档异常');
        for (const i of path.slice(map.fixed)) if (!this.move(i)) throw Error('非法路线');
        this.tips=tips;
        this.undos=undos;
      }
    }
    reset() {
      this.path=this.map.route.slice(0,this.map.fixed);
      this.tips=this.undos=0;
      this.witness=this.map.route;
    }
    snapshot() {return {path:this.path.slice(),tips:this.tips,undos:this.undos}}
    get current() {return this.path.at(-1)}
    get remaining() {return this.map.total-this.path.length}
    get moves() {return this.map.links[this.current].filter(i=>!this.path.includes(i))}
    get canUndo() {return this.path.length>this.map.fixed}
    get status() {
      if (this.remaining) return this.moves.length ? 'play' : 'stuck';
      const loop=this.map.links[this.current].includes(this.path[0]);
      return loop===this.map.closed ? 'won' : 'wrong';
    }
    get stars() {return this.status!=='won' ? 0 : this.tips ? 1 : this.undos ? 2 : 3}
    move(i) {
      if (!this.moves.includes(i)) return false;
      this.path.push(i);
      return true;
    }
    undo(n=1) {
      if (!Number.isInteger(n) || n<1 || n>this.path.length-this.map.fixed) return false;
      this.path.length-=n;
      this.undos=stepCount(this.undos);
      return true;
    }
    hint(limit=12000) {
      if (this.status!=='play') return null;
      this.tips=stepCount(this.tips);
      let limited=false;
      if (!matches(this.path,this.witness)) {
        const result=search(this.map,this.path,limit);
        if (result.route) this.witness=result.route;
        else {
          limited=result.limited;
          // Prefer the nearest proven alternative. Never call a cutoff a dead end.
          let budget=Math.min(limit,3500);
          for (let n=this.path.length-1; n>=this.map.fixed; n--) {
            const prefix=this.path.slice(0,n);
            if (matches(prefix,this.witness)) return {back:this.path.length-n,limited};
            if (matches(prefix,this.map.route)) {
              this.witness=this.map.route;
              return {back:this.path.length-n,limited};
            }
            if (budget>0) {
              const retry=search(this.map,prefix,budget);
              budget-=retry.visits;
              if (retry.route) {
                this.witness=retry.route;
                return {back:this.path.length-n,limited};
              }
            }
          }
        }
      }
      const next=this.witness[this.path.length];
      const exits=this.map.links[next].filter(i=>!this.path.includes(i)).length;
      return {next,exits};
    }
  }

  function restore(raw) {
    const state={sound:true,stars:{},runs:{},last:null,quick:0};
    if (!raw) return state;
    try {
      if (typeof raw!=='string' || raw.length>60000) throw Error();
      const data=JSON.parse(raw);
      if (!data || typeof data!=='object' || Array.isArray(data)) throw Error();
      if (data.sound===false) state.sound=false;
      if (count(data.quick) && data.quick<quick.length) state.quick=data.quick;
      for (const m of all) {
        const score=data.stars?.[m.id];
        if ([1,2,3].includes(score)) state.stars[m.id]=score;
        const save=data.runs?.[m.id];
        if (save!==undefined) {
          try {
            const run=new Run(m,save);
            if (!save || run.status==='won') throw Error();
            state.runs[m.id]=run.snapshot();
          } catch {state.damaged=true}
        }
      }
      if (byId(data.last) && state.runs[data.last]) state.last=data.last;
    } catch {state.damaged=true}
    return state;
  }
  function openBook(getStorage) {
    const key='knight.v1';
    let state,warning='';
    try {state=restore(getStorage().getItem(key))}
    catch {state=restore();warning='无法读取本机进度，本页仍可游玩'}
    if (state.damaged) {
      warning='存档有损坏，已跳过异常记录';
      delete state.damaged;
    }
    function record(run) {
      const m=run.map;
      if (run.status==='won') {
        state.stars[m.id]=Math.max(run.stars,state.stars[m.id]||0);
        delete state.runs[m.id];
        state.last=Object.keys(state.runs).at(-1)||null;
        if (quick.includes(m)) state.quick=(quick.indexOf(m)+1)%quick.length;
      } else {
        state.runs[m.id]=run.snapshot();
        state.last=m.id;
        if (quick.includes(m)) state.quick=quick.indexOf(m);
      }
    }
    function save(run) {
      if (run) record(run);
      try {getStorage().setItem(key,JSON.stringify(state))}
      catch {warning='写入失败，新进度仅在当前页面保留'}
    }
    return {state,save,get warning(){return warning}};
  }
  const api={atlas,quick,byId,label,Run,restore,search,openBook};
  if (typeof module!=='undefined' && module.exports) module.exports=api;
  else root.Knight=api;
})(globalThis);
