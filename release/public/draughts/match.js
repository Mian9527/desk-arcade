'use strict';
(function(root,build){
  if(typeof module==='object' && module.exports) module.exports=build(require('./engine.js'));
  else root.DraughtsMatch=build(root.Draughts);
})(globalThis,E=>{
  const levels=['初学','熟手','棋士','大师'];
  const strengths=['着眼下一跳，有时会漏掉后续反吃。','会预判反吃，寻找升王和交换机会。','能算多手组合，擅长围堵与追击。','看得更远，会用弃子引出连跳。'];
  const modes={solo:'人机对弈',duo:'同屏双人',rush:'短局挑战',problem:'残局棋谱',league:'樱木联赛'};
  const problems=[
    ['穿林',1,'ra1 wb2 wd4 wf6','连续跳过三颗白子，整条路线只花一手。','练习连跳，逐个点亮起的落点。'],
    ['收网',2,'re5 wd8','占住白兵正前方的斜线，它无论走哪边都会被跳吃。','一对一，怎样同时管住两个出口？'],
    ['折返',2,'Ra5 rg7 wh8','红兵抢先升王，就能转身跳过走出角落的白兵。','白兵下一步就会离开角落。'],
    ['引渡',2,'Wb4 rc5 wf6 Rh6','白王必须吃掉诱饵，反而落入红王的双跳路线。','观察白王必须走的那一步。'],
    ['守门',3,'rc1 rc3 wb4 wd4','前兵清出通路，后兵守住白兵过来的斜线。','跳向哪边，才能让同伴接手？'],
    ['双翼',3,'Rc3 re3 wa5 wf6','先布置右侧伏兵，红王就能照应左翼。','两侧都有威胁，怎样兼顾？'],
    ['换岗',3,'Rf2 rc3 wd4 rg5 wd6 wf6','前兵跳出升王通路，后方红王截住折向边线的白兵。','算好交换之后还剩谁能守住边线。'],
    ['绕月',1,'Rc3 wd4 wf4 wf2 wd2 wb4','绕中心一圈再跳向边线，顺逆两个方向都能赢。','走过的格子还能再次落脚。'],
    ['闭门',2,'ra1 rc3 wa3 Rf4 we3','底线两侧封住后，白兵既不能走，也跳不过后面的红兵。','不吃最后一子也能取胜。'],
    ['舍冠',4,'rc1 Rf2 wf4 ra7 we7','把王送上白兵必吃的格子，底线红兵就能反吃并抢占中路。','值钱的棋子也能做诱饵。'],
    ['双星',4,'re3 ra7 rg7 Wd8','先升左翼的兵。白王若向右逃，再从另一边升王合围。','两颗兵都快升王了，先后有别。'],
    ['追光',4,'ra1 Rc3 Wh8','沿长斜线追近，给白王留出的退路也要在下一跳的范围里。','角落的白王即将冲出包围。']
  ];
  const rushes=[
    ['岔路',2,'rc3 wd4 Rf4 wd6 wf6','把右侧白兵留给红王，它无论走哪边都躲不开。','第二跳有两个方向，先看红王能接应哪边。'],
    ['封岸',3,'Rd2 rc3 wd4 wd6 wf6','红王在后排，这次留住左翼的白兵，再向它靠近。','相似的岔路，红王却换了位置。'],
    ['抢渡',3,'rd2 wa5 rh6 Wh8','先布置左翼，右翼的兵留在原地等白王走近。','怎样同时盯住白兵与白王？']
  ];
  // Each round mirrors the material and development of the two seats.
  const rounds=[
    ['初见','快帆','race',0,null,'十二子标准阵，抢先冲底。'],
    ['回廊','石桥','guard',0,'ra1 rc1 re1 rb2 rf2 ra3 rc3 rg3','八子缺角阵，擅守底线。'],
    ['对峙','弈秋','center',1,'rc1 rg1 rd2 rh2 rc3 re3','六子对开阵，偏爱中腹。'],
    ['过隙','流火','race',1,'rb2 rf2 ra3 re3 Rh4','各带一王，边线突袭。'],
    ['加冕','松影','guard',2,'Rd2 Rf2 ra3 rg3','双王护双兵，步步为营。']
  ];
  const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  function requireValid(ok){if(!ok) throw Error('存档不完整');}
  function setup(mode,id=0) {
    requireValid(Object.hasOwn(modes,mode)&&typeof mode==='string'&&int(id,0,99));
    let board=E.start, seat='r',level=1,limit=0,style='balanced',title=modes[mode],tip='',theme='';
    if(mode==='problem'||mode==='rush'){
      const entry=(mode==='rush'?rushes:problems)[id];
      requireValid(entry);
      const [name,n,spec,help,prompt]=entry;
      title=name;limit=n;board=E.layout(spec);tip=help;theme=prompt;
    } else if(mode==='league'){
      const entry=rounds[id>>1];
      requireValid(entry);
      const [name,rival,approach,difficulty,spec,help]=entry;
      style=approach;level=difficulty+(id%2);seat=id%2?'w':'r';
      title=name+' · '+rival;tip=help;
      if(spec){
        const half=E.layout(spec);
        board=half.split('').map((p,i)=>p==='.'?half[31-i].replace('r','w').replace('R','W'):p).join('');
      }
    } else if(mode==='solo') {
      requireValid(id<8);level=id%4;seat=id>=4?'w':'r';title=levels[level]+'对弈';
    } else {requireValid(id===0);seat='both';}
    return {mode,id,board,seat,level,limit,style,title,tip,theme};
  }
  function create(mode,id=0) {
    const cfg=setup(mode,id);
    return {cfg,states:[E.state(cfg.board)],log:[],part:[],assisted:false};
  }
  const current=g=>g.states.at(-1);
  function result(g) {
    const t=current(g);
    if(t.winner) return t.winner;
    return g.cfg.limit && g.log.length>=2*g.cfg.limit-1?'limit':null;
  }
  const human=g=>!result(g)&&(g.cfg.seat==='both'||g.cfg.seat===current(g).side);
  function options(g){
    if(result(g)) return [];
    return current(g).legal.filter(m=>E.prefix(m.path,g.part));
  }
  function commit(g,m){
    requireValid(!result(g)&&options(g).includes(m));
    g.states.push(E.next(current(g),m));g.log.push(m);g.part=[];
  }
  function tap(g,i){
    if(!human(g)||!int(i,0,31)) return false;
    const routes=options(g), n=g.part.length, move=routes.find(m=>m.path[n]===i);
    if(!move){
      if(n>1) return false;
      if(n===1&&current(g).legal.some(m=>m.path[0]===i)){g.part=g.part[0]===i?[]:[i];return true;}
      g.part=[];return false;
    }
    g.part.push(i);
    if(move.path.length===g.part.length) commit(g,move);
    return true;
  }
  function undo(g){
    if(result(g)) return false;
    if(g.part.length>1) {g.part.pop();g.assisted=true;return true;}
    const n=g.cfg.seat==='both'||!human(g)?1:2;
    if(g.log.length<n) return false;
    g.part=[];
    g.log.length-=n;g.states.length-=n;g.assisted=true;
    return true;
  }
  function searchRequest(g,hint=false){
    const s={...current(g),legal:options(g)};
    return {s,level:hint?Math.max(2,g.cfg.level):g.cfg.level,style:g.cfg.style};
  }
  function recommend(g,hint=false,random=Math.random) {
    if(result(g)) return null;
    const {s,level,style}=searchRequest(g,hint);
    if(g.cfg.limit) {
      const left=2*g.cfg.limit-1-g.log.length;
      const line=E.force(s,left);
      // Change up equally stubborn defences on replay. Keep the first guided
      // challenge deterministic so that the worked example always matches.
      if(s.side==='w'&&line.win&&s.legal.length>1&&!(g.cfg.mode==='rush'&&g.cfg.id===0)){
        const replies=s.legal.filter(m=>E.force(E.next(s,m),left-1).n===line.n-1);
        return replies[Math.floor(random()*replies.length)]||line.m;
      }
      if(!line.win&&hint&&s.side==='r'&&g.part.length===1){
        const alternate=E.force(current(g),left);
        if(alternate.win)return alternate.m;
      }
      if(line.win||s.side==='w') return line.m;
      return null;
    }
    return E.choose(s,level,style,random);
  }
  // The last red turn with a guaranteed win. Retrying it always counts as help.
  function turningPoint(g){
    if(!g.cfg.limit||result(g)==='r')return null;
    for(let i=g.log.length-g.log.length%2;i>=0;i-=2){
      const s=g.states[i],left=2*g.cfg.limit-1-i;
      if(!s.winner&&E.force(s,left).win)return i;
    }
    return null;
  }
  function retryTurn(g){
    const i=turningPoint(g);
    if(i===null||(i===g.log.length&&g.part.length<2))return false;
    g.log.length=i;g.states.length=i+1;g.assisted=true;g.part=[];
    return true;
  }
  function pack(g){
    return {mode:g.cfg.mode,id:g.cfg.id,paths:g.log.map(m=>m.path),part:g.part.slice(),assisted:g.assisted};
  }
  const validPath=p=>Array.isArray(p)&&p.length<=13&&p.every(i=>int(i,0,31));
  function restore(saved,mode){
    requireValid(saved&&saved.mode===mode&&int(saved.id,0,99)&&Array.isArray(saved.paths)&&saved.paths.length<=2600&&typeof saved.assisted==='boolean');
    const g=create(mode,saved.id);
    for(const path of saved.paths){
      requireValid(validPath(path));
      const move=current(g).legal.find(m=>E.same(m.path,path));
      requireValid(move);commit(g,move);
    }
    requireValid(validPath(saved.part));
    if(saved.part.length) {
      requireValid(human(g)&&current(g).legal.some(m=>m.path.length>saved.part.length&&E.prefix(m.path,saved.part)));
      g.part=saved.part.slice();
    }
    g.assisted=saved.assisted;
    return g;
  }
  function points(g){
    requireValid(g.cfg.mode==='league'&&result(g));
    return result(g)==='draw'?1:result(g)===g.cfg.seat?(g.cfg.id%2?5:3):0;
  }
  const medals=[[6,'铜冠'],[10,'银冠'],[15,'金冠']];
  function standings(score,stage){
    const earned=medals.filter(([min])=>score>=min).at(-1)?.[1]||'';
    const next=medals.find(([min])=>score<min);
    const left=rounds.length-stage;
    if(!next||!left)return {earned,goal:''};
    const [min,medal]=next,need=min-score;
    const risks=Math.max(0,Math.ceil((need-left*3)/2));
    const goal=need>5*left?'本季最高可得 '+(score+5*left)+' 分。':
      '距'+medal+'还差 '+need+' 分'+(risks?'，至少要赢 '+risks+' 场后手。':'。');
    return {earned,goal};
  }
  function season(entries){
    requireValid(Array.isArray(entries)&&entries.length<=rounds.length);
    const games=entries.map((save,i)=>{
      const g=restore(save,'league');
      requireValid((g.cfg.id>>1)===i&&(result(g)||i===entries.length-1));
      return g;
    });
    const finished=games.filter(result);
    return {games,score:finished.reduce((a,g)=>a+points(g),0),stage:finished.length};
  }
  const key='draughts.v1.';
  function read(storage,slot,decode){
    try{
      const raw=storage.getItem(key+slot);
      if(raw===null) return null;
      requireValid(typeof raw==='string'&&raw.length<700000);
      return decode(JSON.parse(raw));
    }catch{return false;}
  }
  function write(storage,slot,data){
    try{storage.setItem(key+slot,JSON.stringify(data));return true;}catch{return false;}
  }
  function records(data={}){
    const num=(n,max)=>int(n,0,max)?n:0;
    const rush=num(data.rush,7);
    return {chain:num(data.chain,12),league:num(data.league,25),problem:num(data.problem,(1<<problems.length)-1),rush,clean:num(data.clean,7)&rush,muted:data.muted===true};
  }
  return {levels,strengths,modes,problems,rushes,rounds,setup,create,current,result,human,options,commit,tap,undo,searchRequest,recommend,turningPoint,retryTurn,pack,restore,points,standings,medals,season,records,read,write};
});
