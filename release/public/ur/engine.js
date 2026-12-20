'use strict';
// Each piece follows a private numbering. Only 5..12 have the same physical address.
const Ur = (() => {
  const weights = [1,4,6,4,1];
  const names = ['贝母','青金'];
  const styles = ['行商','猎手','星官'];
  const modes = {quick:'三子快局',full:'七子正局',duo:'同屏双人',tour:'双河远征'};
  const routes = {
    plain:['古道','四骰竞走，花格连掷，中央花格安全。'],
    wind:['季风渡','双方各有一枚风印，可放弃一次点数，重掷四骰。'],
    fort:['守望塔','共道第 11 格加设庇护，敌子不能进入有守子的庇护格。'],
    bloom:['棕榈园','共道第 6 格增设花格，落脚连掷，仍可被吃。'],
    tide:['潮汐湾','共道第 10 格增设花格，落脚连掷，仍可被吃。']
  };
  const legs = [
    ['芦苇港',0,'bloom','wind'],['驼铃市',1,'fort','tide'],
    ['月神台',2,'wind','fort'],['狮门',1,'bloom','tide'],['群星宫',2,'tide','wind']
  ];
  const bitCount = mask => (mask&1)+((mask>>1)&1)+((mask>>2)&1)+((mask>>3)&1);
  const flower = (g,p) => p===4||p===8||p===14||(g.route==='bloom'&&p===6)||(g.route==='tide'&&p===10);
  const safe = (g,p) => p===8||(g.route==='fort'&&p===11);
  const shared = p => p>=5&&p<=12;
  const count = (g,s,p) => g.board[s].filter(i=>i===p).length;
  const score = g => names.map((_,s)=>g.results.filter(r=>r.win===s).length);
  function game(mode='quick',level=2,first=0,n=3) {
    if(!Object.hasOwn(modes,mode)||![0,1,2].includes(level)||![0,1].includes(first)||![3,7].includes(n)) throw Error('配置无效');
    const g={mode,level,first,n,results:[],history:[]};
    if(mode==='tour')g.phase='camp';
    else start(g,'plain');
    return g;
  }
  function start(g,route){
    const leg=g.results.length;
    const size=g.mode==='tour'?3+leg:g.mode==='duo'?g.n:g.mode==='full'?7:3;
    Object.assign(g,{
      size,route,side:(g.first+leg)%2,ai:g.mode==='tour'?legs[leg][1]:g.level,
      board:names.map(()=>Array(size).fill(0)),wind:[route==='wind',route==='wind'],
      stats:names.map(()=>({rolls:0,hits:0,bonus:0,pass:0,dice:[0,0,0,0,0]})),
      mask:null,phase:'roll',log:[],last:null
    });
  }
  function moves(g,d=bitCount(g.mask),s=g.side){
    if(!Number.isInteger(d)||d<1||d>4)return [];
    const mine=g.board[s],opp=g.board[1-s],out=[];
    for(const from of new Set(mine)){
      const to=from+d;
      if(to>15||(to<15&&mine.includes(to)))continue;
      const hit=shared(to)&&opp.includes(to);
      if(hit&&safe(g,to))continue;
      out.push({from,to,hit,again:flower(g,to)});
    }
    return out.sort((a,b)=>b.from-a.from);
  }
  function slide(board,s,m){
    const row=board[s];
    row[row.indexOf(m.from)]=m.to;
    if(m.hit){
      const opp=board[1-s];
      opp[opp.indexOf(m.to)]=0;
    }
  }
  const describe = m => (m.from||'营')+' → '+(m.to===15?'出场':m.to)+(m.hit?' · 吃子':'')+(m.again?' · 连掷':'');
  function record(g,line){
    g.log.unshift(names[g.side]+'　'+line);
    g.log.length=Math.min(g.log.length,30);
  }
  // The single transition function also validates the action journal on resume.
  function act(g,code){
    if(!Number.isInteger(code))return false;
    if(g.phase==='camp'&&(code===33||code===34)){
      start(g,legs[g.results.length][code-31]);
    }else if(g.phase==='roll'&&code>=0&&code<16){
      g.mask=code;g.phase='move';
      g.stats[g.side].rolls++;
      g.stats[g.side].dice[bitCount(code)]++;
    }else if(g.phase==='move'){
      const s=g.side,stat=g.stats[s],d=bitCount(g.mask);
      const legal=moves(g),m=legal.find(x=>x.from+16===code);
      if(code===32&&g.wind[s]){
        g.wind[s]=false;
        record(g,'用风印舍弃 '+d+' 点');
      }else if(code===31&&!legal.length){
        stat.pass++;record(g,d+' 点 · 停步');g.side=1-s;g.last=null;
      }else if(m){
        slide(g.board,s,m);g.last={...m,s};
        stat.hits+=Number(m.hit);stat.bonus+=Number(m.again);
        record(g,d+' 点　'+describe(m));
        if(count(g,s,15)===g.size){
          g.results.push({win:s,size:g.size,route:g.route,stats:g.stats,out:[count(g,0,15),count(g,1,15)]});
          g.phase=g.mode==='tour'&&score(g)[s]<3?'break':'done';
        }else if(!m.again)g.side=1-s;
      }else return false;
      if(g.phase==='move')g.phase='roll';
      g.mask=null;
    }else if(g.phase==='break'&&code===35){
      g.phase='camp';
    }else return false;
    g.history.push(code);
    return true;
  }
  function save(g){
    return JSON.stringify([1,g.mode,g.level,g.first,g.n,g.history]);
  }
  function load(raw){
    try{
      if(typeof raw!=='string'||raw.length>125000)return null;
      const data=JSON.parse(raw);
      if(!Array.isArray(data)||data.length!==6)return null;
      const [v,mode,level,first,n,h]=data;
      if(v!==1||typeof mode!=='string'||!Array.isArray(h)||h.length>40000)return null;
      const g=game(mode,level,first,n);
      for(const code of h)if(!act(g,code))return null;
      return g;
    }catch{return null}
  }
  // Risk in progress squares, weighted by the four independent dice.
  function exposure(g,s,p){
    if(!shared(p)||safe(g,p))return 0;
    return g.board[1-s].reduce((sum,q)=>sum+(p>q&&p-q<=4?weights[p-q]/16:0),0);
  }
  function value(g,s,m,style){
    const {from,to,again,hit}=m;
    if(to===15&&count(g,s,15)===g.size-1)return 1000;
    const exit=to===15?1:0;
    if(style===0)return 0.63*to+exit*5+(again?4:0)+(hit?2:0);
    if(style===1)return (hit?15+to:0)+(again?6:0)+exit*3+(shared(to)?2:0)+to*0.16;
    const risk=exposure(g,s,from)*from-exposure(g,s,to)*to;
    const cover=Number(safe(g,to))-Number(safe(g,from));
    return (hit?to:0)+(again?3.25:0)+risk*0.83+cover*1.35+exit*1.6+to*0.035;
  }
  function rank(g,style=g.ai){
    const s=g.side;
    return moves(g).map(m=>{
      let points=value(g,s,m,style);
      if(style===2&&points<900){
        const next={...g,board:g.board.map(row=>row.slice())};
        slide(next.board,s,m);
        const who=m.again?s:1-s;
        for(let d=1;d<=4;d++){
          const responses=moves(next,d,who);
          const best=Math.max(0,...responses.map(x=>Math.min(40,value(next,who,x,2))+d));
          points+=(m.again?0.27:-0.48)*weights[d]/16*best;
        }
      }
      return {...m,points};
    }).sort((a,b)=>b.points-a.points);
  }
  function choose(g,style=g.ai){
    if(g.phase!=='move')return null;
    const m=rank(g,style)[0];
    if(g.wind[g.side]&&(!m||(bitCount(g.mask)===1&&!m.again&&!m.hit&&m.to!==15)))return 32;
    return m?16+m.from:31;
  }
  return {weights,names,styles,modes,routes,legs,bitCount,flower,safe,shared,count,score,game,moves,describe,act,save,load,rank,choose,exposure};
})();
if(typeof module!=='undefined')module.exports=Ur;
