'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const dir=path.join(__dirname,'../release/public/xiangqi');
const X=require(path.join(dir,'engine.js'));
const R=require(path.join(dir,'records.js'));
function position(str){
  const g=X.create('pair');
  g.board=X.layout(str);
  g.log[0]={key:X.key(g.board,1),quiet:0,board:g.board.slice(),check:X.checked(g.board,1)};
  assert(!X.checked(g.board,-1));
  return g;
}
const move=(g,m)=>assert.equal(X.play(g,m),true,'move '+m);
const can=(b,i,j)=>X.legal(b,Math.sign(b[i]),i).includes(100*i+j);
function perft(b,s,n){
  const a=X.legal(b,s);
  if(n===1)return a.length;
  let total=0;
  for(const m of a){
    const p=X.apply(b,m);
    total+=perft(b,-s,n-1);
    X.revert(b,m,p);
  }
  return total;
}
test('开局深度 1 至 3 的分支数和可逆性',()=>{
  const b=X.layout();
  assert.deepEqual([1,2,3].map(n=>perft(b,1,n)),[44,1920,79666]);
  assert.deepEqual(b,X.layout());
  assert.equal(X.notation(b,7067),'炮二平五');
  assert.equal(X.notation(b,724),'马8进7');
});
test('马腿与反向将军检测，象眼与河界',()=>{
  const b=X.layout();
  assert(can(b,82,65));b[73]=7;assert(!can(b,82,65));
  assert(can(b,83,67));b[75]=7;assert(!can(b,83,67));
  b[47]=3;assert(!can(b,47,31));
  const c=X.layout('4k4/9/9/9/9/4P4/9/3h5/9/4K4');
  assert(X.checked(c,1));c[75]=7;assert(!X.checked(c,1));
});
test('炮不穿屏走空，隔一子才能吃；车遇子止步',()=>{
  const b=X.layout();
  assert(can(b,64,1));assert(!can(b,64,10));assert(!can(b,64,19));
  b[37]=7;assert(!can(b,64,1));assert(can(b,64,19));
  assert(can(b,81,63));assert(!can(b,81,45));
});
test('士将限于九宫，将帅不能相对，兵卒过河不回头',()=>{
  const b=X.layout('4k4/9/9/9/9/4R4/9/9/9/3AK4');
  assert(!can(b,49,48));assert(can(b,49,40));assert(can(b,84,76));assert(!can(b,84,74));
  b[84]=1;b[85]=0;assert(!can(b,84,83));assert(can(b,84,75));
  b[49]=7;assert(!can(b,49,50));b[49]=0;b[40]=7;
  assert(can(b,40,39));assert(can(b,40,31));assert(!can(b,40,49));
  b[42]=-7;assert(!can(b,42,43));b[51]=-7;assert(can(b,51,52));assert(!can(b,51,42));
});
test('被将时不能忽视将军，也不能直接吃将',()=>{
  const g=position('4k4/9/9/9/9/4r4/9/9/R8/4K4');
  assert(X.checked(g.board,1));assert(!X.play(g,7263));move(g,7276);
  assert(!X.checked(g.board,1));
  assert(!can(g.board,76,4));
});
test('未被将但无处可走为困毙，终局不可续走',()=>{
  const g=position('4k4/3R5/5R3/9/9/4P4/9/9/9/4K4');
  move(g,2314);
  assert.deepEqual(g.result,{win:1,why:'困毙'});
  assert(!X.play(g,413));
});
test('连续照将方负，普通重复判和，无吃子计数可回退',()=>{
  const g=position('4k4/9/3R5/9/9/9/9/9/9/5K3');
  for(const m of [2122,403,2221,304,2122,403,2221,304])move(g,m);
  assert.deepEqual(g.result,{win:-1,why:'单方长将判负'});
  const pair=X.create('pair');
  for(const m of [8265,120,6582,2001,8265,120,6582,2001])move(pair,m);
  assert.equal(pair.result.win,0);assert(X.undo(pair));assert.equal(pair.quiet,7);assert.equal(pair.result,null);
  pair.quiet=119;move(pair,2001);assert.equal(pair.result.why,'三次重复');
  const q=X.create('pair');q.quiet=119;move(q,7067);assert.equal(q.result.win,0);
  const hit=X.create('pair');hit.quiet=119;move(hit,6401);assert.equal(hit.quiet,0);
});
test('仅余守子判和；双人模式不启动电脑',()=>{
  const g=position('4k4/9/9/9/9/9/9/9/4p4/3AK4');
  move(g,8476);assert.equal(g.result.win,0);assert.equal(X.respond(g),null);
  const p=X.create('pair');move(p,7067);assert.equal(X.respond(p),null);
});
const answers=[
  [2608],[2122],[3124],[2322,403,3430],[3802,313,1001],
  [2615,405,3741,1823,4123],[2522,313,1413,403,2221]
];
test('七题参考解通过真实电脑防守并能逐手还原',()=>{
  const data=R.fresh();
  for(const [i,line] of answers.entries()){
    let g=X.create('puzzle',i);
    assert(!X.checked(g.board,1)&&!X.checked(g.board,-1));
    for(const m of line){
      if(g.side===-1)assert.equal(X.respond(g),m);
      move(g,m);
      g=X.restore(JSON.parse(JSON.stringify(X.save(g))));
    }
    assert.deepEqual(g.result,{win:1,why:'将死'});
    assert.equal(line.length,2*X.puzzles[i].limit-1);
    R.record(data,g);
  }
  assert.equal(data.solved.length,7);
});
test('分支应将同样有解，错着超步判负并能重开',()=>{
  for(const [i,line] of [[3,[2322,513,3407]],[4,[3802,413,2811]],[5,[2615,413,3710]]]){
    const g=X.create('puzzle',i);
    for(const m of line)move(g,m);
    assert.equal(g.result.win,1);
  }
  const g=X.create('puzzle',0);move(g,4940);
  assert.equal(g.result.win,-1);
  const newG=X.create('puzzle',0);assert.equal(newG.result,null);assert.equal(newG.log.length,1);
});
test('三档搜索遵守预算，能发现一步杀，不改输入',()=>{
  for(const level of [0,1,2]){
    const g=X.create('puzzle',0);g.level=level;
    const b=g.board.slice(),result=X.choose(g);
    assert.equal(result.move,2608);assert.deepEqual(g.board,b);
    const p=X.create('solo',0,level);move(p,7067);
    const r=X.choose(p,{nodes:1500});
    assert(X.legal(p.board,-1).includes(r.move));assert(r.nodes<=1501);
  }
});
test('执黑悔棋不会撤掉唯一的电脑先手，思考前后均能回退',()=>{
  const g=X.create('solo',0,0,-1);move(g,7067);
  assert(!X.undo(g));move(g,724);assert(X.undo(g));assert.equal(g.side,-1);
  move(g,724);move(g,8869);assert(X.undo(g));assert.equal(g.log.length,2);
  const a=X.create('solo');move(a,7067);assert(X.undo(a));assert.deepEqual(a.board,X.layout());
});
// Actual games against X.respond. Each integer is 100 * from + to.
// XIANGQI_VERIFY_AI=1 regenerates both sides. Red follows the built-in hint
// through stage four, then uses the opening lesson and the same AI as Black.
const trailWins=[
  [ // 溪口 · 双车 · 车一进五 · 33 手
    7126,626,5849,2938,4940,3342,4031,313,6300,1303,2,4251,6051,3847,5647,513,4738,1305,
    220,2606,2024,313,5142,1303,4241,313,2406,1303,3122,313,2213,403,605,
  ],
  [ // 柳渡 · 兵林 · 兵七进一 · 43 手
    4738,2441,5142,4160,3829,2013,6548,3140,4841,6041,4241,218,4140,1332,6950,622,4031,3215,
    5849,313,4940,1303,2930,313,5039,1838,3958,1303,3021,313,2112,1534,5839,3451,4041,5168,
    8576,6887,3122,3822,3922,8768,2215,
  ],
  [ // 石桥 · 炮台 · 炮八平七 · 71 手
    6465,1920,6529,2056,6253,5660,5344,3342,7065,222,6567,4251,6731,313,5849,5150,4940,2570,
    5445,7066,4536,6042,3627,5059,4443,4251,4342,5147,4241,5968,8476,6657,7668,626,2728,2606,
    2819,626,2920,2606,8367,4750,1910,5775,1011,5059,1112,5950,2002,626,220,2606,2002,626,
    247,2606,4132,626,3223,2606,2314,626,4702,2606,205,5049,3149,1305,4922,7557,1413,
  ],
  [ // 汀洲 · 纵马 · 兵三进一 · 87 手
    6051,2413,6950,1332,8771,1920,6576,2022,7669,2220,8367,2018,5033,1854,5142,3140,4241,5481,
    6783,3239,3340,3956,4021,413,2102,1304,221,413,2138,2736,5849,3645,4940,4546,6958,1304,
    3821,413,4031,5649,4140,4655,2132,1312,3249,8184,5875,8486,7586,1213,8667,1304,3122,5564,
    4031,6465,7151,313,5171,1303,7151,313,8363,1303,5171,313,6347,1303,4763,313,6347,1303,
    7151,313,4763,1303,6756,313,5639,6574,3956,1303,5167,313,4930,1303,3011,
  ],
  [ // 松岭 · 争先 · 车一进二 · 55 手
    7153,2013,5350,2938,6576,222,5049,3140,4946,1827,7657,4049,5849,2730,5738,3066,4601,2202,
    4940,622,3827,6657,8367,5758,2710,5856,1021,403,4031,1320,100,513,3122,1321,2,312,
    211,1203,4536,3342,6051,4251,2221,2039,1113,5611,1311,304,2112,405,1213,3920,1102,2003,
    203,
  ],
  [ // 云坞 · 横江 · 炮八进七 · 89 手
    6401,222,7168,513,128,1845,6870,2523,8771,3140,2833,2359,6253,5956,5344,2938,4443,4548,
    5142,4049,5849,3847,4940,4849,7067,5658,6766,5840,8476,4948,6667,4037,3332,4756,7684,3738,
    8363,5657,6776,4846,3214,4650,1416,405,1607,626,7622,5086,8576,8677,7685,7786,8576,8668,
    2213,6863,1322,6372,7685,7277,2204,514,8476,7750,440,5047,7684,3820,4241,2024,4022,4702,
    2213,1405,702,2420,1304,514,211,2083,8476,8365,1147,6567,467,5758,6758,1405,4750,
  ],
  [ // 山门 · 中炮 · 车一平二 · 105 手
    8988,2526,8816,807,1607,2407,6465,2624,6529,2460,8771,6056,2933,1964,8263,5657,6950,5762,
    6731,2031,5031,6254,8182,1,3114,726,1421,413,2132,1322,3327,155,3239,2223,5849,5436,
    8273,5559,2732,2615,3205,5968,568,6471,7319,1522,3950,3641,6841,7144,6356,2314,1910,1405,
    4139,4489,8676,3544,1012,504,4940,4453,4031,2229,1211,2940,1102,8962,211,6258,8367,5352,
    5649,5251,5069,5859,1114,5955,6958,4033,1432,5582,6783,3352,5851,8246,5158,4648,3943,313,
    3268,626,3122,2606,6814,1323,4340,403,1405,312,4039,2313,4930,1321,3019,
  ],
  [ // 栈道 · 飞相 · 车九进一 · 61 手
    8172,2561,8265,9,8980,120,7275,910,6482,817,8077,1064,6747,2938,7521,2413,6253,2736,
    2112,3140,6051,4049,6976,6446,5849,3847,5647,4647,6548,6152,7741,5249,7067,4953,5142,3342,
    4142,4783,1210,8347,1012,4783,1210,2249,4251,4958,5153,2039,4841,8338,5348,5822,1012,3920,
    8201,3839,4839,626,1203,2003,3903,
  ],
  [ // 绝顶 · 先手 · 炮八平五 · 55 手
    6467,724,6765,1920,8263,118,8172,1,6569,2561,7276,2938,6933,3847,7065,6158,7658,2022,
    8869,4748,3327,2441,5867,2267,8767,4160,8988,222,8861,6049,6179,164,6574,817,6950,4966,
    7975,1712,2735,6649,7579,1837,7934,3756,3531,2242,3140,4968,8576,5663,7402,413,5031,4222,
    3416,
  ],
  [ // 天池 · 对炮 · 车九平八 · 171 手
    8182,120,7069,9,8228,2938,6933,807,2829,2413,2938,761,3315,1910,3842,6179,1510,910,
    6768,1037,4237,2037,5647,218,6814,2225,4738,1838,6548,3754,8363,2543,6253,4388,1459,8886,
    8586,7975,4831,7584,8677,8430,3142,3032,8971,626,7168,2642,5954,3268,7768,2736,5455,3645,
    5501,1302,5849,4554,6347,5455,4940,513,4031,5556,6051,4226,6877,5657,7786,5758,8685,405,
    4767,504,128,221,2835,2114,3130,5867,8767,1433,3534,3350,6747,5057,5142,5740,4767,4023,
    4233,2342,5344,4261,4435,6178,8576,7859,7685,5978,8576,7859,7685,2606,3332,5978,8576,7859,
    7685,5966,8586,6655,3461,622,6157,5574,5775,7457,3231,5750,3122,5067,8685,3818,7573,6774,
    8584,7455,7376,5538,7673,1802,7301,3819,3021,1321,2221,405,3526,1938,2112,514,103,3831,
    1211,222,375,1405,8485,3142,1112,2206,2617,4231,1211,3138,1716,3849,1112,622,1615,4932,
    8586,504,7576,2238,1506,3818,7679,3249,605,
  ],
];
test('五关十路实战胜谱，逐手验证、局中续弈和两次完整通关',()=>{
  assert.equal(X.routes.length,10);
  const keys=new Set(),paths=[R.fresh(),R.fresh()],wins=[];
  const verifyAll=process.env.XIANGQI_VERIFY_AI==='1';
  for(const [i,line] of trailWins.entries()){
    let g=X.create('trail',i);
    const title=X.routes[i].title,side=i%2;
    assert.equal(X.suggest(g),line[0],title+' 首手教学');
    assert.equal(X.trailNote(g),X.routes[i].tip);
    assert(!X.checked(g.board,1)&&!X.checked(g.board,-1),title);
    keys.add(g.log[0].key);
    for(const [step,m] of line.entries()){
      if(verifyAll&&g.side===1){
        const red=i<8||step===0?X.suggest(g):X.choose(g).move;
        assert.equal(red,m,title+' 红方第 '+(step+1)+' 手');
      }
      if(g.side===-1&&(verifyAll||i<4||i<6&&step===1)){
        assert.equal(X.respond(g),m,title+' 电脑第 '+(step+1)+' 手');
      }
      move(g,m);R.record(paths[side],g);
      if(step===Math.floor(line.length/2)){
        const json=JSON.stringify(paths[side]);
        const {warning,data}=R.read({getItem:()=>json});
        assert.equal(warning,'');paths[side]=data;
        const restored=X.restore(data.slots.trail);
        assert.deepEqual(restored,g);g=restored;
      }
    }
    assert.deepEqual(g.result,{win:1,why:'将死'},title);
    wins.push(g);
    assert.equal(paths[side].slots.trail,undefined);
    assert.equal(paths[side].path.at(-1),i);
  }
  assert.equal(keys.size,10);
  assert.deepEqual(paths[0].path,[0,2,4,6,8]);
  assert.deepEqual(paths[1].path,[1,3,5,7,9]);
  for(const p of paths)assert.equal(p.tours,1);
  // Replay the verified results through the progress tracker in every order
  // allowed by the five choices. No artificial victories or edited paths.
  for(let mask=0;mask<32;mask++){
    const data=R.fresh(),expected=[];
    for(let round=0;round<5;round++){
      const index=2*round+((mask>>round)&1);
      expected.push(index);
      R.record(data,wins[index]);
      assert.deepEqual(data.path,expected);
      assert.equal(data.tours,round===4?1:0);
    }
    assert.deepEqual(R.read({getItem:()=>JSON.stringify(data)}).data,data);
  }
});
test('第三关旧谱保留双士、原电脑与已过关卡，重开按新图',()=>{
  for(const [index,first,reply] of [[4,7153,2013],[5,7168,2561]]){
    const data=R.fresh();data.path=[0,3];data.last='trail';
    const slot={v:1,mode:'trail',index,human:1,level:1,moves:[first,313]};
    data.slots.trail=slot;
    const result=R.read({getItem:()=>JSON.stringify(data)});
    assert.equal(result.warning,'');assert.deepEqual(result.data,data);
    const old=X.restore(result.data.slots.trail);
    assert.equal(old.board[13],-2);assert.deepEqual(X.save(old),slot);
    assert.doesNotMatch(X.trailNote(X.restore({...slot,moves:[]})),/缺一士/);
    assert.equal(X.respond(X.restore({...slot,moves:[first]})),reply);
    const reset=X.create('trail',index);
    assert.equal(reset.board[3],0);assert.equal(X.save(reset).v,2);
    assert.throws(()=>X.restore({...slot,v:2}));
    assert.equal(reset.board.filter(p=>p===-2).length,1);
    assert.equal(reset.board.filter(p=>p===-3).length,2);
  }
});
test('闯关遇到重复局面提前提示，和棋不会晋级或抹掉已过关卡',()=>{
  const p=R.fresh(),g=X.create('trail',8);
  p.path=[0,3,5,6];
  const cycle=[8265,120,6582,2001];
  for(const m of cycle)move(g,m);
  assert.match(X.trailNote(g),/第二次/);
  assert.equal(X.trailNote(X.restore(X.save(g))),X.trailNote(g));
  assert(X.undo(g));assert.equal(X.trailNote(g),'');
  for(const m of [...cycle.slice(2),...cycle])move(g,m);
  assert.equal(g.result.win,0);
  assert.equal(X.trailNote(g),'');assert.equal(X.suggest(g),null);
  R.record(p,g);
  assert.deepEqual(p.path,[0,3,5,6]);assert.equal(p.tours,0);
  assert.throws(()=>X.restore({...X.save(g),v:2}));
});
test('分槽保存、损坏隔离和禁写回退',()=>{
  const data=R.fresh(),p=X.create('pair');move(p,7067);
  R.record(data,p);R.record(data,X.create('puzzle',3));R.record(data,X.create('trail',1));
  let str;const storage={getItem:()=>str,setItem:(k,s)=>{assert.match(k,/^xiangqi\./);str=s}};
  assert(R.write(storage,data));assert.deepEqual(R.read(storage).data,data);
  const bad=JSON.parse(str);bad.slots.pair.moves=[999999];str=JSON.stringify(bad);
  const res=R.read(storage);assert(res.warning);assert(!res.data.slots.pair);assert(res.data.slots.trail);
  str='{';assert.deepEqual(R.read(storage).data,R.fresh());
  assert(!R.write({setItem(){throw Error()}},data));assert(R.read(null).warning);
  for(const moves of [[-1],[12.4],['7067'],[null],Array(481).fill(0)])assert.throws(()=>X.restore({...X.save(p),moves}));
  for(const n of [-1,7,Infinity,'0',1.5])assert.throws(()=>X.create('puzzle',n));
});
test('页面接入、文件名、脚本与元素引用',()=>{
  const read=name=>fs.readFileSync(path.join(dir,name),'utf8');
  const html=read('index.html'),app=read('app.js');
  assert.match(html,/<title>中国象棋<\/title>/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script>\s*<script defer src="\/solo.js"><\/script>/);
  assert.doesNotMatch(html,/\son\w+=|<script(?! defer src=)|https?:/);
  for(const [,id] of app.matchAll(/\$\('([a-z]+)'\)/g))assert(html.includes('id="'+id+'"'),id);
  for(const file of fs.readdirSync(dir))assert.match(file,/^[a-z]+\.(html|svg|css|js)$/);
  for(const [,file] of html.matchAll(/(?:src|href)="([^/"]+)"/g))assert(fs.existsSync(path.join(dir,file)));
  assert.doesNotMatch(read('cover.svg'),/<text|[\u4e00-\u9fff]/);
});

test('错误走法有具体教学反馈，不修改盘面',()=>{
  const b=X.layout();
  b[73]=7;b[75]=7;
  const old=b.slice();
  assert.match(X.explain(b,82,65),/蹩马腿/);
  assert.match(X.explain(b,83,67),/象眼/);
  assert.match(X.explain(b,64,19),/隔了 0/);
  assert.match(X.explain(b,54,55),/过河/);
  assert.deepEqual(b,old);
  const c=X.layout('4k4/9/9/9/9/4R4/9/9/9/4K4');
  assert.match(X.explain(c,49,48),/照面/);
  assert.match(X.explain(c,49,NaN),/重新/);
});
