'use strict';
const Glyph = (() => {
  // 每组依次为整字、首件、次件。相同部件仍由各自的来源编号区分。
  const horizontal='休亻木 村木寸 林木木 明日月 晴日青 朋月月 清氵青 情忄青 请讠青 睛目青 河氵可 湖氵胡 胡古月 叶口十 听口斤 吹口欠 鸣口鸟 吗口马 妈女马 好女子 姐女且 她女也 们亻门 信亻言 住亻主 体亻本 他亻也 伴亻半 伙亻火 红纟工 江氵工 灯火丁 打扌丁 扛扌工 拍扌白 柏木白 松木公 杯木不 枝木支 相木目 板木反 桥木乔 秋禾火 和禾口 科禾斗 种禾中 秒禾少 沙氵少 砂石少 泊氵白 海氵每 枫木风 吓口下 味口未 时日寸 阳阝日 阴阝月 话讠舌 语讠吾 诗讠寺 持扌寺 扫扌彐 让讠上 浪氵良 娘女良 狼犭良 猫犭苗 描扌苗 错钅昔 钟钅中 钉钅丁 铃钅令 冷冫令 冰冫水 张弓长 强弓虽 坏土不 坡土皮 地土也 均土匀 吐口土 鸡又鸟 姓女生 论讠仑 偏亻扁 洋氵羊 讲讠井 计讠十 烟火因 肌月几 糊米胡 双又又 鸭甲鸟 仔亻子 鹅我鸟 快忄夬 灿火山';
  const stacked='泉白水 字宀子 苗艹田 花艹化 草艹早 节艹卩 芽艹牙 杏木口 呆口木 香禾日 音立日 章立早 想相心 思田心 念今心 忘亡心 志士心 安宀女 宋宀木 室宀至 宝宀玉 家宀豕 雪雨彐 雷雨田 雾雨务 霜雨相 星日生 早日十 景日京 晃日光 尖小大 尘小土 坐从土 炎火火 岩山石 岁山夕 梦林夕 森木林 货化贝';
  const codes=s=>s.split(' ');
  const parts=Object.fromEntries(codes(horizontal+' '+stacked).map(x=>[x[0],x.slice(1)]));
  const vertical=codes(stacked).map(x=>x[0]).join('');
  const levels=[
    ['竹□','林','休村','两棵树并肩站。','成片生长的竹子，风吹过时叶声如雨。'],
    ['□月','明','晴朋','日月一同照。','明亮的月亮，常用来寄托思念。'],
    ['□花','杏','叶村','树梢上张着一张口。','杏树开的花，初开带粉，渐渐转白。'],
    ['□水','泉','冰柏','白在上，水在下。','地下涌到地面的水。'],
    ['鸟□','鸣','听鸡','张口唱歌的鸟。','鸟儿的叫声。'],
    ['书□','香','和晴','稻谷在太阳下晒。','原指书中的香气，也指读书的风气。'],
    ['流□','星','晴姓村','太阳下面有生命。','小天体进入大气时留下的亮线。'],
    ['□火','灯','打秋朋','火旁站着一个丁。','点亮的灯，也可以指灯发出的光。'],
    ['春□秋□','花叶','苗货听计','春天赏花，秋天看红。','春天的花与秋天的叶，点出两季景色。'],
    ['□风□月','清明','湖晴朋时','微风拂面，月色皎洁。','清凉的风，明亮的月，形容闲适的自然风光。'],
    ['□心□意','好好','妈安字仔','出于善意，两个空填同一个字。','真诚善良的心意。'],
    ['□日□风','和清','秋鸣河晴','暖阳和煦，微风清凉。','和暖的阳光，清爽的风。'],
    ['□犬相□','鸡鸣','双鸭听鹅','村庄相距很近，家禽报晓。','鸡叫狗吠彼此都能听见，形容人烟稠密。'],
    ['原始□□','森林','休村宋梦','三木成群，两木并排。','自然生长、很少受人类活动影响的森林。'],
    ['□□月圆','花好','草货妈字','繁花盛开，月亮正圆。','比喻美满团聚，常用来祝福新人。'],
    ['□上加□','雪霜','雷扫雾想','寒天又添一层白。','比喻接连遭遇困难，处境更加艰难。'],
    ['□河□海','江湖','红河糊泊','从奔流到静水，两字都带水。','江、河、湖、海，泛指各类水域。'],
    ['□有独□','情钟','快清钉种','心里偏爱某一样。','对某人或某事特别喜爱。'],
    ['鸟语□□','花香','苗货和明胡','百鸟歌唱，花朵芬芳。','形容春天生机勃勃的景象。'],
    ['□光□烂','星灿','时姓伙岩灯','夜空里一闪一闪。','星星闪耀，夜色明亮绚丽。'],
    ['天□月□，□水清','晴明湖','时清早朋江糊','月亮照亮夜空，湖面清澈。','天色明亮，湖水清澈见底。'],
    ['□风吹，□花□','清杏香','江晴村鸣和时','风送来果树的花香。','微风吹过，杏花的香气随风飘来。'],
    ['□火□，□光亮','灯明星','秋打晴朋早姓','屋里一盏，天上无数盏。','屋里的灯火与夜空的星光相映。'],
    ['□中鸟□，□下花香','林鸣星','杏村听鸡晴姓','两木成荫，枝头有歌，夜里闻香。','林中传来鸟声，星空下飘来花香，写出夜晚的静美。'],
  ].map(([line,answer,source,clue,gloss])=>({line,answer,source,clue,gloss}));
  const valid=(a,i)=>Number.isInteger(i)&&i>=0&&i<a.length;
  function start(id){
    const l=levels[id];
    return {id,open:Array(l.source.length).fill(false),pool:[...l.source].flatMap(c=>[...parts[c]]),
      slots:Array(l.answer.length*2).fill(null),help:Array(l.answer.length).fill(0),hints:0,errors:0,won:false};
  }
  function split(s,i){
    if(s.won||!valid(s.open,i)||s.open[i])return false;
    return s.open[i]=true;
  }
  function put(s,id,pos){
    if(s.won||!valid(s.pool,id)||!valid(s.slots,pos)||!s.open[id>>1]||s.slots.includes(id)||s.slots[pos]!=null)return false;
    s.slots[pos]=id;
    return true;
  }
  function pair(s,i){
    return s.slots.slice(i*2,i*2+2).map(k=>s.pool[k]||'·').join('');
  }
  function word(s,i){
    const v=vertical.includes(levels[s.id].answer[i]);
    return Object.keys(parts).find(c=>vertical.includes(c)===v&&parts[c]===pair(s,i));
  }
  function take(s,i){
    if(s.won||!valid(s.slots,i)||s.slots[i]==null)return false;
    s.slots[i]=null;
    return true;
  }
  function mismatch(s){
    return [...levels[s.id].answer].findIndex((c,i)=>word(s,i)!==c);
  }
  function check(s){
    if(s.won||s.slots.includes(null))return false;
    if(mismatch(s)<0)return s.won=true;
    s.errors++;
    return false;
  }
  function hint(s){
    const i=mismatch(s);
    if(i<0)return '排字无误，点「盖印」吧。';
    const c=levels[s.id].answer[i], [a,b]=parts[c];
    const [first,last]=vertical.includes(c)?'上下':'左右';
    s.hints++;
    return '第'+(i+1)+'空 · '+(++s.help[i]===1?first+'边放「'+a+'」':first+a+' '+last+b+' 合成「'+c+'」');
  }
  const score=s=>s.won?Math.max(1,3-s.hints-s.errors):0;
  function record(best,s){
    const copy=best.slice();
    if(s.won)copy[s.id]=Math.max(best[s.id]||0,score(s));
    return copy;
  }
  const next=id=>id+1<levels.length?id+1:null;
  return {start,split,put,take,word,check,hint,score,record,next,mismatch,levels,parts,vertical};
})();
if(typeof module!=='undefined')module.exports=Glyph;