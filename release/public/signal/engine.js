'use strict';
(function (root) {
  const parts = [
    ['-', '直通', 0, '把整串灯光原样送往右边。'],
    ['ud', '斜接', 1, '送到下一列相邻行，转动切换上斜或下斜。'],
    ['pq', '分叉', 2, '复制两束，直行一束，另一束可转向上斜或下斜。'],
    ['123', '延迟', 1, '整串向右推 1、2 或 3 拍。末尾绕回开头。'],
    ['n', '翻转', 1, '每一拍亮灭互换，必须接上输入。'],
    ['abcef', '定时', 2, '只放行指定拍。转动依次选奇拍、偶拍或三拍一组的第 1、2、3 拍。'],
    ['&', '与门', 2, '需要两束同时输入，同一拍都亮才亮。'],
    ['|', '或门', 2, '需要两束输入，当拍任一亮就亮。'],
    ['x', '异或', 2, '需要两束输入，当拍只有一束亮才亮。'],
    ['gh', '捕闪', 2, '起亮只取由灭转亮的那拍，熄灭只取由亮转灭的那拍。首拍回看末拍。'],
    ['jk', '余辉', 2, '延光让每次亮多留一拍，连亮只留连续亮的第二拍及以后。首拍回看末拍。'],
    ['ml', '轮值', 2, '接两束光，奇偶拍轮流取用。上先为奇拍取上路、偶拍取下路。下先对调。']
  ];
  const variants = {u:'上', d:'下', p:'上', q:'下', 1:'+1', 2:'+2', 3:'+3', a:'奇', b:'偶', c:'三取一', e:'三取二', f:'三取三',
    g:'起亮',h:'熄灭',j:'延光',k:'连亮',m:'上先',l:'下先'};
  const dual = c => '&|xml'.includes(c);
  const special = c => 'ghjkml'.includes(c);
  const winds = {1:'晚一拍', n:'亮灭互换', a:'只过奇拍', b:'只过偶拍'};
  const part = Object.create(null);
  for (const item of parts) for (const code of item[0]) part[code] = item;
  const label = code => part[code] ? part[code][1] + (variants[code] || '') : code === '#' ? '树结' : '空槽';
  function rotate(code) {
    const group = part[code]?.[0];
    return group ? group[(group.indexOf(code)+1)%group.length] : code;
  }
  const cost = board => [...board].reduce((sum, code) => sum + (part[code]?.[2] || 0), 0);
  const address = i => 'ABCDE'[i%5] + (1+Math.floor(i/5));
  const replace = (board,i,c) => board.slice(0,i)+c+board.slice(i+1);
  const bit = (value, i) => (value >>> i) & 1;
  const rhythm = str => parseInt([...str].reverse().join(''), 2);
  // Least significant bit is beat one. An unplugged pin is null, including on a NOT.
  function apply(code, pins, beats) {
    const group = part[code];
    if (!group || pins.length !== (dual(code) ? 2 : 1)) return null;
    const [v,w] = pins, mask = (1<<beats)-1;
    if (code === '&') return v&w;
    if (code === '|') return v|w;
    if (code === 'x') return v^w;
    if (code === 'm') return (v & 0x5555) | (w & 0xaaaa);
    if (code === 'l') return (w & 0x5555) | (v & 0xaaaa);
    const prev=((v<<1)|(v>>>(beats-1)))&mask;
    if (code === 'g') return v & ~prev;
    if (code === 'h') return prev & ~v;
    if (code === 'j') return prev | v;
    if (code === 'k') return prev & v;
    if (code === 'n') return mask^v;
    if ('123'.includes(code)) return ((v<<Number(code)) | (v>>>(beats-Number(code)))) & mask;
    if ('abcef'.includes(code)) {
      const period = 'ab'.includes(code) ? 2 : 3;
      let result = 0;
      const offset=(period===2?'ab':'cef').indexOf(code);
      for(let i=offset; i<beats; i+=period) result |= v & (1<<i);
      return result;
    }
    return v;
  }
  function trace(board, source, beats, wind={}) {
    const wires=[], values=Array(25).fill(null), raw=Array(25).fill(null), faults=[], pins=Array.from({length:30},()=>[]);
    function send(col,row,dy,value) {
      if (row+dy<0 || row+dy>=5) return;
      const dest = col===4 ? 25+row+dy : (row+dy)*5+col+1;
      pins[dest].push(value);
      wires.push({col,row,dy,value});
    }
    source.forEach((v,r)=>{if (v!=null) send(-1,r,0,v)});
    for (let x=0;x<5;x++) for (let y=0;y<5;y++) {
      const i=y*5+x, c=board[i];
      const signal=raw[i]=apply(c,pins[i],beats);
      // The wind acts on a socket's output, before a splitter duplicates it.
      const v=values[i]=signal===null||!wind[i]?signal:apply(wind[i],[signal],beats);
      if (v===null) {
        if (part[c] && (pins[i].length || dual(c))) faults.push(i);
        continue;
      }
      if (c!=='u' && c!=='d') send(x,y,0,v);
      if ('up'.includes(c)) send(x,y,-1,v);
      if ('dq'.includes(c)) send(x,y,1,v);
    }
    const outputs=pins.slice(25).map(p=>p.length===1?p[0]:null);
    return {values,raw,wires,faults,pins,outputs};
  }
  const empty = '.....';
  // Row strings encode one tested wiring. Only the designated pins are scored.
  // All tasks in one station share exactly one circuit.
  const plans = [
    ['初次呼叫','让每次闪光都晚一拍。试试在 C3 插入延迟 +1。', [,, '--1--'], [2],[2],0, 'ABDE', '10010100'],
    ['两盏松灯','把第三行的光分一束给上排。分叉一头直走，另一头斜走。', [, '...--','--p--'], [2],[1,2],0,'ABDE','10100010'],
    ['水中倒影','下坡后换掉亮灭，再推迟两拍。斜接每次只能跨一行。', [,'-d...', '..n2-'],[1],[2],1,'AE','11001000'],
    ['露珠','两股光在同一格相遇。接收器只要重叠的部分。',[,'-d...', '..&--','-u...'],[1,3],[2],0,'AE','10111000 01101010','11000110 00010111'],
    ['雀群','同一束光分成两路，一路保持原样，一路在空拍发光并晚一拍。',[,'..n1-','-p---'],[2],[1,2],1,'','11001010','01100011'],
    ['隔岸和声','保留两路独唱的拍子，让同时发声的部分消失。',[,'1-d..', '...x-','--u..'],[1,3],[2],1,'','10010110 11000010','01110000 00101100'],
    ['林间摆钟','试试先延迟，再用定时器筛出偶数拍。',[,, '-2b--'],[2],[2],1,'','111001011010','010101111100','000111100110'],
    ['晚班车','两路有光就放行。三拍一组，只有第二拍可以上车。',[,'-d...', '..|e-', '-u...'],[1,3],[2],1,'','110001101000 000010000011','000101010000 001011000010'],
    ['冷暖双星','上灯要奇拍，下灯要偶拍。留意先翻转和后翻转的区别。',[,'..na-', '-p-b-'],[2],[1,2],1,'','110010011000','001110101100','001101010010'],
    ['回声廊','将光与它晚一拍的副本作比较，只让变化穿过。',[,'..1d.', '-p--x'],[2],[2],1,'','111000110010','011110100000','001001100110'],
    ['守夜人','让上路先借出一束，再晚一拍到站。借出的光和反转后的下路一起控制中灯。',[,'-q--1','..&n-', 'nu...'],[1,3],[1,2],1,'','111001101110 100101011100','110010001011 100010011100','101010001111 000011111100'],
    ['渡口','两路互换高度。线路交叉不会混光，只有同槽才合流。',[,'d..1-','.du..','-un--'],[1,3],[1,3],2,'','101011000001 001111000101','000111001011 011110000101'],
    ['月食','以中间的灯为基准，比较两侧错开的节拍，再同时驱动两盏灯。', [,'1d...', '..xq-', 'nu..c'],[1,3],[2,3],1,'','000111101011 001010001111','011001110000 111100110001','100010010111 010001111011'],
    ['星图','一分为三。三路的定时器各偏一拍，别忘了下路的暗号。',[,'..-c-', '-pq-e', '...nf'],[2],[1,2,3],1,'','111000111100','101110111011','111100011010'],
    ['苔原之歌','中间电台既要借光给下路，又要与上路汇合。先安排两个合流口。',[,'-1d..','-q-|a','..x2-', '-u...'],[1,2,4],[2,3],1,'','101000010101 001101000101 110010010101','110000110110 100001111010 101111000100','010111100010 111000111100 000110000101'],
    ['天亮以前','上、下两路都要分光给中灯。上路的副本晚一拍，中灯只在两束一致时亮。',[,'q-1a-', '.1-xn','--p-2'],[1,3],[1,2,3],1,'','111100011110 101011010001','011001011000 110100100100','110110101101 100101000010']
  ];



  function build(id,plan,blocks=[],random=false,options={}) {
    const [title,tip,rows,inputs,outputs,allowance,fixed,...samples]=plan;
    let solution=Array.from({length:5},(_,i)=>rows[i]||empty).join('');
    for(const i of blocks) if(solution[i]==='.') solution=replace(solution,i,'#');
    const initial=[...solution].map((c,i)=> c==='#'||fixed.includes(address(i)[0]) ? c : '.').join('');
    const beats=samples[0].split(' ')[0].length;
    const phases=samples.map((pattern,k)=>{
      const source=Array(5).fill(null);
      pattern.split(' ').forEach((s,i)=>{source[inputs[i]]=rhythm(s)});
      const wind=options.weather?.[k]||{};
      const out=trace(solution,source,beats,wind).outputs;
      if(outputs.some(r=>out[r]==null)) throw Error('断路 '+title);
      return {source,wind,goal:out.map((v,i)=>outputs.includes(i)?v:null)};
    });
    const par=cost(solution);
    return {id,title,tip,solution,initial,beats,phases,par,budget:par+allowance,random,
      advanced:!!options.advanced,brief:options.brief||''};
  }
  const stations=plans.map((plan,i)=>build(i, plan, i===0 ? Array.from({length:25},(_,j)=>j).filter(j=>j<10||j>=15) :
    i===1 ? [0,1,2,3,4,5,6,7,15,16,17,18,19,20,21,22,23,24] :
    [[],[],[],[0,7,9,22],[6,10,23],[8,14,12,17],[7,16,13],[11,13,22],[9,1,16,24],[6,17,22],[4,7,18,20],[0,8,23],[7,10,22],[9,17,24,1],[7,20,21],[3,23,8]][i]));
  const chapter=stations.length;
  function changes(base,board) {
    const cells=[];
    for(let i=0;i<25;i++)if(base[i]!==board[i])cells.push(i);
    return cells;
  }
  function repair(s,base,extra=0) {
    const target=changes(base,s.solution).length;
    return {...s,base,target,limit:target+extra};
  }
  // Each exercise introduces one new signal shape, then one physical hazard.
  // Repair limits count the final differences from the installed wiring.
  function night(title,brief,tip,rows,inputs,outputs,samples,options={}) {
    const {blocks=[],fixed='',weather,damaged,extra=0}=options;
    const s=build(stations.length,[title,tip,rows,inputs,outputs,1,fixed,...samples],
      blocks,false,{weather,advanced:true,brief});
    if(!damaged)return stations.push(s);
    let base=s.solution;
    for(const [i,code] of Object.entries(damaged))base=replace(base,+i,code);
    stations.push(repair(s,base,extra));
  }
  const solo=['110010111000','011101001011','100011100011'];
  const duo=['101110001101 111001011100','001110101001 101111001100','110001101100 100111000010'];
  const trio=['101110001101 111001011100 011010101110','001110101001 101111001100 110110010100','110001101100 100111000010 101001011010'];
  night('草尖初醒','萤群刚亮时敲一下上铃，刚熄时敲一下下铃。首拍的前一拍是末拍。',
    'B3 已经分光。上面用捕闪起亮，下面用捕闪熄灭。',[,'..g--','-ph--'],[2],[1,2],solo,
    {fixed:'ABE',blocks:[0,3,9,10,15,17,19,23]});
  night('余温灯罩','上灯要多亮一拍，下路只认连续亮。中灯监听两束光的差异。',
    '两只余辉元件调到不同档，之后用异或比对。',[,'jq1--','..x--','ku...'],[1,3],[1,2],duo,
    {fixed:'BE',blocks:[2,11,18,21]});
  night('上下半夜','两名报时员轮流值守。奇拍读上路，偶拍读下路。留心两边的延迟和翻转。',
    '在 C3 装轮值上先，之后延迟两拍。上灯用捕闪监听起亮。',[,'1q--g','..m2-','nu...'],[1,3],[1,2],duo,
    {blocks:[1,4,10,11,17,23]});
  night('逆风口','光源没变，两期目标却不同。蓝色风口作用在元件输出之后，分叉之前。',
    '让上行副本从 C2 的风口通过。下行用余辉延光。',[,'..g--','-p-j-'],[2],[1,2],[solo[0],solo[0],solo[2]],
    {weather:[{},{7:'1'},{7:'n'}],blocks:[2,5,6,15,17,19,21]});
  night('双栈道','风会吹过分叉口。借一束光给中灯时，上灯也会跟着受影响。',
    'B2 下分叉，C3 轮值下先，最后只留连亮部分。',[,'-q-1-','..l-k','nu...'],[1,3],[1,2],[duo[0],duo[0],duo[1]],
    {weather:[{},{6:'n'},{12:'1'}],blocks:[2,4,10,11,18,20]});
  night('风向标','三盏风灯共用中间的光源。先辨认哪盏灯察觉了两次风向变化。',
    '中行连续上分叉、下分叉。上灯用轮值与余辉，下灯比较差异。',['1d...','..mj-','-pq1-','...x-','--u..'],[0,2,4],[1,2,3],[trio[0],trio[0],trio[0]],
    {weather:[{},{11:'n'},{12:'1'}],blocks:[2,3,5,6,16,24]});
  night('熄灯检修','旧台只给三枚备件。改同一格任意次都算一枚，恢复原件就归还。',
    'D2 要监听熄灭，C3 应该交替取用，E3 需要延光。',[,'1q-h-','..m-j','-u...'],[1,3],[1,2],duo,
    {damaged:{8:'g',12:'x',14:'-'},blocks:[0,4,10,11,18,22]});
  night('锈桥','修复失向的分叉和错档的灯。比对风前风后的变化，找出共享的路径。',
    'A2 下分叉，B3 捕闪起亮，D2 连亮。中灯合流口用异或。',[,'q-2k-','.g-x-','1-pn-'],[1,3],[1,2,3],[duo[1],duo[1],duo[2]],
    {damaged:{5:'p',8:'j',11:'h',13:'|'},extra:1,weather:[{},{11:'1'},{13:'n'}],blocks:[2,4,10,20,24]});
  night('薄雾回流','一个合流口的输出还要参与第二次合流。风吹过上游时，两灯一起改变。',
    'C2 异或后往下分一束。D4 向上斜接，在 E3 安装轮值上先。',['1d...','..xq-','-u..m','nj-u.'],[0,2,3],[1,2],[trio[0],trio[1],trio[2]],
    {damaged:{7:'&',8:'-',14:'l',16:'k',18:'-'},weather:[{},{7:'n'},{16:'1'}],blocks:[2,4,5,6,13,22]});
  night('晨风合唱','五盏灯同唱最后一曲。只有五枚备件，先用三期灯谱确定共用分叉在哪一段。',
    'B1 下分叉、B3 上分叉，在 C2 轮值下先。中路 C3 下分叉，D4 异或接余辉延光。',['1q-g-','..l-n','-pq1k','...xj','--pa-'],[0,2,4],[0,1,2,3,4],[trio[0],trio[0],trio[2]],
    {damaged:{1:'-',7:'m',12:'p',18:'&',23:'b'},weather:[{},{11:'1'},{1:'n',22:'n'}],blocks:[5,6,16]});
  function generator(seed) {
    let v = seed>>>0;
    return n=>{
      v=(Math.imul(v,1664525)+1013904223)>>>0;
      return Math.floor(n*v/4294967296);
    };
  }
  // Keep the previous dial algorithm for unfinished v1 games.
  function legacyStation(seed,tier) {
    if(!Number.isInteger(seed)||seed<0||seed>4294967295||![0,1,2].includes(tier)) throw Error('频段无效');
    const rand=generator(seed), pick=s=>s[rand(s.length)];
    const flip=rand(2), middle=1+rand(3), upper=middle+(flip?1:-1), lower=middle+(flip?-1:1);
    const up=flip?'d':'u',down=flip?'u':'d',fork=flip?'q':'p';
    const id='r'+seed+'-'+tier, title=['溪谷','雾湾','星野'][tier]+' · '+seed.toString(36).toUpperCase();
    for(let attempt=0;attempt<32;attempt++) {
      let rows=[], inputs=[middle], outputs=[middle], beats=tier?12:8, tip;
      const joint=1+rand(3);
      const stem=()=>pick('-123n')+'-'.repeat(joint-1);
      const tail=part=>part+'-'.repeat(3-joint);
      if (tier===0) {
        rows[middle]=stem()+fork+tail('-');
        rows[upper]='.'.repeat(joint+1)+tail(pick('123n'));
        outputs.push(upper);
        tip='先用分叉复制光，找出哪盏灯需要额外变换。';
      } else if (tier===1) {
        inputs=[upper,lower];
        const at=1+rand(2);
        rows[upper]=pick('-123n')+'-'.repeat(at-1)+down+'.'.repeat(4-at);
        rows[lower]=pick('-123n')+'-'.repeat(at-1)+up+'.'.repeat(4-at);
        rows[middle]='.'.repeat(at+1)+pick('&x|')+pick('123nabcef')+'-'.repeat(2-at);
        tip='先把上下两路引到中行，比较重合拍和不重合拍，再试不同的门。';
      } else if (rand(2)) {
        inputs=[upper,lower]; outputs=[upper,middle,lower];
        rows[upper]=pick('-123n')+(flip?'p':'q')+pick('abcef123')+'--';
        rows[lower]=pick('123n')+fork+pick('123abcef')+'--';
        rows[middle]='..'+pick('x|&')+pick('n123')+'-';
        tip='在两条线上各分一束给中间。分叉前的元件会同时改变两盏灯。';
      } else {
        // A delayed copy traverses the middle before meeting the second split.
        inputs=[upper,lower]; outputs=[upper,middle,lower];
        rows[upper]=(flip?'p':'q')+pick('123n')+pick('abcef')+'--';
        rows[lower]=pick('123n')+'-'+fork+pick('123n')+'-';
        rows[middle]='.'+pick('123n')+'-'+pick('x|&')+pick('123n');
        tip='一条线要提前分叉，副本经过单独的变换，再与另一条线的副本汇合。';
      }
      const samples=Array.from({length:tier+1},()=>inputs.map(()=>Array.from({length:beats},()=>rand(2)).join('')).join(' '));
      const blocks=Array.from({length:5+tier},()=>rand(25));
      const scene=build(id,[title,tip,rows,inputs,outputs,1,'',...samples],blocks,true);
      if(scene.phases.every(p=>[...p.source,...p.goal].every(v=>v===null||v!==0&&v!==((1<<beats)-1))) &&
        new Set(outputs.map(r=>scene.phases.map(p=>p.goal[r]).join())).size===outputs.length) return scene;
    }
    const backup=[title,...plans[[4,7,15][tier]].slice(1,8+tier)];
    return build(id,backup,[],true);
  }
  // Letters in capitals describe families of interchangeable parts. Inputs
  // and receivers are the exposed left and right ends of each route.
  const shapes=[
    [
      ['双铃','找出先要变换的那一路，再决定从哪里分光。','..P--','Tp---'],
      ['山涧','斜接前后都可以调节节拍。比较先后次序。','Td...','..P--'],
      ['渡桥','上路先下坡，下路再上坡，交叉处不用门。','d..T-','.du..','-uP--'],
      ['回音','拿同一束光和它的延迟副本做比较。','.Pd..','p--x-'],
      ['合唱','两路向中间靠拢，同格时才装门。','Td...','..H--','-u...'],
      ['两岸','两条独立线路，各自找到与光源的时差。','-PT--','.....','--T--']
    ],[
      ['双声','两边先各自变换，再在中间合流。','TPd..','...HU','P-u..'],
      ['轮唱','将一束光借给中间，试着让两路交替值守。','PqW--','..M--','Tu...'],
      ['三枝','同一束光分两次，先确定中间的共同节奏。','..W--','TpqP-','...U-'],
      ['合流再分','把两束光合成一股，再分给两盏灯。','Td...','..HqU','Pu..P'],
      ['折返','分光后让其中一条绕回，轮流取用两个版本。','..Wd.','Pp--M'],
      ['双桥','两路在中间交叉，先找到每盏灯的源头。','d..W-','.du..','PuT--'],
      ['偏振','两侧都需要提供一份副本给中灯。','-qP--','..H--','Tp---']
    ],[
      ['三部和声','上下两路各借一束给中间。分光前的改动同时影响两灯。','TqW--','..HP-','PpU--'],
      ['迟到的客人','先分一束单独变换，等另一束到达再合流。','qTP--','.W-MT','P-pU-'],
      ['双重轮班','中间一路先向两侧分光，分别接入不同的门。','Td...','..MU-','-pqP-','...HW','P-u..'],
      ['林间五线谱','先看最中间的灯，找两次分叉的位置，再调外侧。','TqP--','..MT-','-pqW-','...H-','P-pT-'],
      ['两次汇合','第一个门的输出分一路给第二个门。','Pd...','..HqU','Tu..M','WP-u.'],
      ['双环回声','两路各自折返。一路交替取样，另一路比较错拍。','..Pd.','Tp--M','Uq--x','..Pu.'],
      ['半夜来信','先合成共同节奏，再分两次。最晚的分叉在倒数第二列。','d..TU','.HpqP','u...W'],
      ['交错栈桥','跨行互换后借一束给中间，与邻路的副本会合。','d..qT','.du.M','Pu-pP'],
      ['两面钟','中间收到的光由两次合流决定。','Pq---','..Hd.','Tu..M','P--u.']
    ]
  ];
  const pools={P:'123',T:'123n',H:'x&|',W:'ghjk',M:'ml',U:'123nghjkabc'};
  const usable=(v,beats)=>v!==null&&v!==0&&v!==((1<<beats)-1);
  const positions=(array,filter)=>Array.from(array,(v,i)=>filter(v,i)?i:-1).filter(i=>i>=0);
  function shuffle(values,rand) {
    const a=[...values];
    for(let n=a.length-1;n>0;n--){
      const j=rand(n+1);
      [a[n],a[j]]=[a[j],a[n]];
    }
    return a;
  }
  function arrange(shape,rand) {
    const rows=shape.slice(2);
    const top=rand(6-rows.length),mirror=rand(2);
    const list=mirror?rows.reverse():rows;
    const board=Array.from({length:5},(_,i)=>list[i-top]||empty).join('');
    return [...board].map(c=>{
      if(pools[c])return pools[c][rand(pools[c].length)];
      return mirror?({u:'d',d:'u',p:'q',q:'p'}[c]||c):c;
    }).join('');
  }
  function samples(board,inputs,outputs,beats,count,windy,rand) {
    const phases=[];
    const candidates=positions(board,c=>!!part[c]);
    const nodes=shuffle(candidates,rand);
    const weather=windy?nodes.slice(0,3):[];
    const gusts=windy?shuffle(['1','n','a','b'],rand):[];
    const mask=(1<<beats)-1;
    for(let k=0;k<count;k++){
      const wind={};
      if(k>0&&windy)wind[weather[k-1]]=gusts[k-1];
      if(k===2&&windy&&rand(3)===0)wind[weather[2]]=gusts[2];
      const echo=k===1&&windy;
      let phase=null;
      for(let trial=0;trial<(echo?1:10);trial++){
        const source=echo?[...phases[0].source]:Array(5).fill(null);
        if(!echo)for(const row of inputs)source[row]=rand(mask-1)+1;
        if(new Set(source.filter(v=>v!==null)).size!==inputs.length)continue;
        const stream=trace(board,source,beats,wind).outputs;
        if(!outputs.every(r=>usable(stream[r],beats)))continue;
        const goal=stream.map((v,i)=>outputs.includes(i)?v:null);
        if(phases.some(p=>outputs.every(i=>p.goal[i]===goal[i])))continue;
        if(k>0&&windy&&Object.keys(wind).some(i=>{
          const partial={...wind};
          delete partial[i];
          const calmer=trace(board,source,beats,partial).outputs;
          return outputs.every(r=>calmer[r]===goal[r]);
        }))continue;
        if(!k&&outputs.every(r=>source.includes(goal[r])))continue;
        phase={source,goal,wind};
        break;
      }
      if(!phase)return null;
      phases.push(phase);
    }
    if(new Set(outputs.map(r=>phases.map(p=>p.goal[r]).join())).size!==outputs.length)return null;
    // If removing the contribution of an input is inaudible, reject this draw.
    if(inputs.some(r=>!phases.some(p=>[0,mask,1].some(v=>{
      const alt=[...p.source];alt[r]=v;
      const other=trace(board,alt,beats,p.wind).outputs;
      return outputs.some(i=>other[i]!==p.goal[i]);
    }))))return null;
    return phases;
  }
  function sceneFrom(board,phases,options) {
    const initial=board.replace(/[^#]/g,'.'),par=cost(board);
    return {...options,initial,solution:board,phases,par,budget:par+1,random:true};
  }
  function alternatives(c,advanced) {
    if('pqdu'.includes(c))return ({p:'q',q:'p',u:'d',d:'u'})[c];
    const group=dual(c)?(advanced?'&|xml':'&|x'):(advanced?'-123nabcefghjk':'-123nab');
    return group.replace(c,'');
  }
  function damage(s,rand,tier) {
    const cells=positions(s.solution,c=>!!part[c]);
    let base=s.solution,n=0;
    // Prioritise a mix of misdirected routes and wrong waveforms.
    const order=shuffle(cells,rand).sort((i,j)=>Number(s.solution[i]==='-')-Number(s.solution[j]==='-'));
    for(const i of order){
      const choices=alternatives(s.solution[i],s.advanced);
      const candidate=replace(s.solution,i,choices[rand(choices.length)]);
      if(evaluate(s,candidate).failed<0)continue;
      const next=replace(base,i,candidate[i]);
      if(evaluate(s,next).failed<0)continue;
      base=next;
      if(++n>=tier+2)break;
    }
    return n>=2?repair(s,base,tier===2?0:1):null;
  }
  const tiers=['溪谷','雾湾','星野'];
  const styles=['free','fix','wind','relay'];
  function randomStation(seed,tier,style='free',edition=2) {
    if(!cleanInt(seed,4294967295)||!cleanInt(tier,2)||!styles.includes(style)||![1,2].includes(edition))throw Error('频段无效');
    if(edition===1)return legacyStation(seed,tier);
    const rand=generator(seed),beats=tier?12:8,windy=style==='wind';
    const count=Math.max(tier+1,windy?2:1);
    const recipes=shapes[tier],first=(seed+rand(recipes.length))%recipes.length;
    const id='v'+tier+'-'+style+'-'+seed;
    for(let pass=0;pass<36;pass++){
      const shape=recipes[(first+Math.floor(pass/4))%recipes.length];
      let board=arrange(shape,rand);
      const inputs=positions(board,(c,i)=>i%5===0&&!!part[c]).map(i=>i/5);
      const outputs=positions(board,(c,i)=>i%5===4&&!!part[c]).map(i=>Math.floor(i/5));
      const phases=samples(board,inputs,outputs,beats,count,windy,rand);
      if(!phases)continue;
      const gaps=shuffle(positions(board,c=>c==='.'),rand);
      for(const i of gaps.slice(0,3+rand(4)))board=replace(board,i,'#');
      const model=sceneFrom(board,phases,{id,seed,tier,style,beats,advanced:tier>0,
        title:tiers[tier]+' · '+shape[0],family:shape[0],tip:shape[1]});
      const scene=style==='fix'?damage(model,rand,tier):model;
      if(scene)return scene;
    }
    return reserveStation(seed,tier,style);
  }
  // A hand-authored route per band guarantees bounded generation even on
  // unusually unlucky draws. They have no fixed components, like all dials.
  function reserveStation(seed,tier,style) {
    const windy=style==='wind';
    const recipes=[
      [['..1--','-p-n-'],[1],[0,1],['10110010','10110010'],6],
      [['-q-1-','..l-k','nu...'],[0,2],[0,1],[duo[0],duo[1]],1],
      [['1d...','..mj-','-pq1-','...x-','--u..'],[0,2,4],[1,2,3],trio,11]
    ];
    const [rows,inputs,outputs,patterns,at]=recipes[tier];
    const lines=patterns.slice(0,Math.max(tier+1,windy?2:1));
    if(windy)lines[1]=lines[0];
    const title=tiers[tier]+' · 老松坡';
    const s=build('v'+tier+'-'+style+'-'+seed,[title,'在 '+address(at)+' 分一束光给邻行。',rows,inputs,outputs,1,'',...lines],
      [],true,{advanced:tier>0,weather:windy?[{},{[at]:'n'},{[at]:'1'}]:[]});
    const model={...s,seed,tier,style,family:'老松坡'};
    if(style!=='fix')return model;
    let base=s.solution;
    for(const i of positions(base,c=>!!part[c]).slice(0,2+tier))base=replace(base,i,'.');
    return repair(model,base,1);
  }
  const stages=3;
  function nextStation(previous,board,route) {
    const {tier,seed,beats,advanced}=previous;
    const round=(previous.round||0)+1,windy=route==='wind';
    if(!['wind','calm'].includes(route)||round>=stages||previous.style!=='relay'||
       !validBoard(previous,board)||!evaluate(previous,board).won)throw Error('上一班尚未完成');
    const rand=generator((seed^Math.imul(0x9e3779b9,round)^(windy?0xa4527fc1:0))>>>0);
    const inputs=positions(previous.phases[0].source,v=>v!=null);
    const outputs=positions(previous.phases[0].goal,v=>v!=null);
    const active=trace(board,previous.phases[0].source,beats);
    const sockets=positions(board,(c,i)=>part[c]&&!('udqp'.includes(c))&&active.values[i]!=null);
    const count=Math.max(2,tier+1);
    const target=Math.min(sockets.length,(tier?2:1)+Number(windy));
    const title=(windy?'风脊':'溪岸')+' · 第 '+(round+1)+' 班';
    const opts={id:'relay-'+seed+'-'+round+'-'+route,seed,tier,style:'relay',round,route,title,advanced,beats,
      tip:'继承的接线里，分叉和斜接都可以原样保留。先比较各灯受哪条支路影响。'};
    for(let draw=0;target&&draw<18;draw++){
      const selected=shuffle(sockets,rand).slice(0,Math.max(1,target-Math.floor(draw/6)));
      let next=board;
      for(const i of selected){
        const options=alternatives(board[i],advanced);
        next=replace(next,i,options[rand(options.length)]);
      }
      const phases=samples(next,inputs,outputs,beats,count,windy,rand);
      if(!phases)continue;
      const s=sceneFrom(next,phases,opts);
      // Don't reward a broken route or charge a spare for an inaudible change.
      if(evaluate(s,board).failed<0||selected.some(i=>evaluate(s,replace(next,i,board[i])).failed<0))continue;
      return repair(s,board,windy?0:1);
    }
    // A player can deliberately use almost entirely diagonal/fork parts. If
    // the topology has no retunable path, ask them to restore a blown fuse.
    const broken=active.wires.find(w=>w.col===4&&outputs.includes(w.row+w.dy));
    const at=broken.row*5+4;
    const phases=previous.phases.map(p=>({...p,wind:{...p.wind},goal:[...p.goal]}));
    if(windy){
      const phase=phases[0];
      phase.wind[at]='n';
      const out=trace(board,phase.source,beats,phase.wind).outputs;
      phase.goal=out.map((v,i)=>outputs.includes(i)?v:null);
    }
    const s=sceneFrom(board,phases,{...opts,brief:'末级保险丝熔断，找回失落的元件。',
      tip:'检查 '+address(at)+' 的空槽。其他元件无需改动。'});
    return repair(s,replace(board,at,'.'),windy?0:1);
  }
  function grade(s,board,blind) {
    const result=evaluate(s,board);
    const frugal=result.spent<=s.par&&(!s.base||result.changed.length<=s.target);
    return {board,blind:blind===true,frugal,stars:result.won?1+Number(frugal)+Number(blind===true):0};
  }
  function journey(radio) {
    let station=randomStation(radio.seed,radio.tier,radio.style,radio.edition);
    let points=0;
    const history=[];
    for(const leg of radio.legs||[]){
      if(!leg||!validBoard(station,leg.board)||!['calm','wind'].includes(leg.route))throw Error('接力记录无效');
      const result=grade(station,leg.board,leg.blind);
      if(!result.stars)throw Error('接力线路无效');
      const score=result.stars+(station.route==='wind'?2:0);
      history.push({title:station.title,score,spent:cost(leg.board),changed:station.base?changes(station.base,leg.board).length:0});
      points+=score;
      station=nextStation(station,leg.board,leg.route);
    }
    return {station,points,history};
  }
  const dialCode=r=>(r.edition===1?'A':'F')+(r.tier+1)+styles.indexOf(r.style)+'-'+r.seed.toString(36).toUpperCase();
  function parseCode(value) {
    if(typeof value!=='string'||value.length>32)return null;
    const match=/^([AF])([1-3])([0-3])-([0-9A-Z]{1,7})$/.exec(value.trim().toUpperCase());
    if(!match)return null;
    const [,prefix,tier,style,body]=match,seed=parseInt(body,36);
    if(!cleanInt(seed,4294967295)||prefix==='A'&&style!=='0')return null;
    return {edition:prefix==='A'?1:2,tier:+tier-1,style:styles[+style],seed};
  }
  function archive(data,radio,score,spent,changed){
    const code=dialCode(radio);
    const old=data.recent.find(item=>item.code===code);
    const better=!old||score>old.score||score===old.score&&(spent<old.spent||spent===old.spent&&changed<old.changed);
    const best=better?{code,score,spent,changed}:old;
    data.recent=[best,...data.recent.filter(item=>item.code!==code)].slice(0,6);
    return {best,improved:!!old&&better};
  }
  function evaluate(scene,board) {
    const spent=cost(board);
    const changed=scene.base?changes(scene.base,board):[];
    const results=scene.phases.map(({source,goal,wind})=>{
      const path=trace(board,source,scene.beats,wind);
      const wrong=goal.flatMap((v,i)=>v!==null&&path.outputs[i]!==v?[i]:[]);
      return {...path,wrong};
    });
    const failed=results.findIndex(s=>s.wrong.length);
    const targets=scene.phases.reduce((sum,p)=>sum+p.goal.filter(v=>v!==null).length,0);
    const matched=targets-results.reduce((sum,r)=>sum+r.wrong.length,0);
    return {spent,results,failed,changed,matched,targets,won:failed===-1&&spent<=scene.budget&&
      (!scene.base||changed.length<=scene.limit)&&validBoard(scene,board)};
  }
  const validBoard=(s,b)=>typeof b==='string'&&b.length===25&&
    [...b].every((c,i)=>s.initial[i]==='.' ? c==='.'||!!part[c]&&(s.advanced||!special(c)) : s.initial[i]===c);
  const cleanInt=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
  function resume(scene,obj) {
    if(!obj || !validBoard(scene,obj.board)) return {board:scene.base||scene.initial,undo:[],tips:0,phase:0};
    return {board:obj.board,undo:Array.isArray(obj.undo)?obj.undo.slice(-60).filter(b=>validBoard(scene,b)):[],
      ...(validBoard(scene,obj.snapshot)?{snapshot:obj.snapshot}:{}),
      tips:cleanInt(obj.tips,30)?obj.tips:0,phase:cleanInt(obj.phase,scene.phases.length-1)?obj.phase:0};
  }
  function place(scene,state,index,code) {
    if(!cleanInt(index,24)||scene.initial[index]!=='.'||typeof code!=='string'||code.length!==1||!(code==='.'||part[code])||state.board[index]===code||(!scene.advanced&&special(code))) return false;
    return commit(state,replace(state.board,index,code));
  }
  function commit(state,board) {
    state.undo.push(state.board);
    if(state.undo.length>60) state.undo.shift();
    state.board=board;
    return true;
  }
  function recall(scene,state) {
    return state.snapshot!==state.board&&validBoard(scene,state.snapshot)&&commit(state,state.snapshot);
  }
  function undo(state) {
    if(!state.undo.length) return false;
    state.board=state.undo.pop();
    return true;
  }
  function hint(scene,state) {
    state.tips=Math.min(30,state.tips+1);
    if(state.tips===1) return {text:scene.tip};
    for(let x=0;x<5;x++) for(let i=x;i<25;i+=5) {
      const c=scene.solution[i];
      if(c===state.board[i])continue;
      const where=address(i);
      return {index:i,text:state.tips===2?'一种解法从 '+where+' 这里调整。再按一次查看元件。':
        '参考接法 · '+(c==='.'?'清空 '+where:where+' 装「'+label(c)+'」')+'。调整后再提示下一格。'};
    }
    return {text:'所有接线已和参考图相同，点击发报吧。'};
  }
  function unlocked(records,i) {
    if(!cleanInt(i,stations.length-1))return false;
    const start=i<chapter?0:chapter;
    for(let n=start;n+3<=i;n+=3)if(records.slice(n,n+3).filter(Boolean).length<2)return false;
    return true;
  }
  function following(records,id){
    const open=stations.filter(s=>!records[s.id]&&unlocked(records,s.id));
    const local=open.filter(s=>(s.id<chapter)===(id<chapter));
    return local.find(s=>s.id>id)||local[0]||open[0];
  }
  function restore(raw) {
    let data;
    try{data=JSON.parse(raw)}catch{}
    if(data?.v!==1)data={};
    const records=stations.map((s,i)=>{
      const rec=data.records?.[i];
      if(!rec||!validBoard(s,rec.board))return null;
      const result=grade(s,rec.board,rec.blind);
      return result.stars?result:null;
    });
    const drafts=stations.map((s,i)=>data.drafts?.[i]?resume(s,data.drafts[i]):null);
    const radio=data.radio;
    let random=null;
    if(radio&&cleanInt(radio.tier,2)&&cleanInt(radio.seed,4294967295)){
      const edition=radio.edition??1,style=radio.style??'free';
      if((edition===1&&style==='free')||(edition===2&&styles.includes(style))){
        const r={seed:radio.seed,tier:radio.tier,edition,style,replay:radio.replay===true,legs:[]};
        try{
          if(style==='relay'&&Array.isArray(radio.legs))r.legs=radio.legs.slice(0,stages-1).map(({board,blind,route})=>({board,blind:blind===true,route}));
          const {station}=journey(r);
          r.state=resume(station,radio.state);
          r.waiting=style==='relay'&&r.legs.length<stages-1&&radio.waiting===true&&evaluate(station,r.state.board).won;
          random=r;
        }catch{ /* An invalid relay must not invalidate the campaign. */ }
      }
    }
    const recent=[];
    if(Array.isArray(data.recent))for(const item of data.recent.slice(0,6)){
      const spec=parseCode(item?.code);
      if(!spec||!cleanInt(item.score,spec.style==='relay'?13:3)||!item.score||
        !cleanInt(item.spent,150)||!cleanInt(item.changed,75))continue;
      const code=dialCode(spec);
      if(!recent.some(entry=>entry.code===code))recent.push({code,score:item.score,spent:item.spent,changed:item.changed});
    }
    return {v:1,mute:data.mute===true,records,drafts,radio:random,recent,
      mapPage:data.mapPage===1?1:0,
      series:[0,1,2].map(i=>{
        const r=data.series?.[i];
        return {wins:cleanInt(r?.wins,999999)?r.wins:0,best:cleanInt(r?.best,13)?r.best:0};
      }),
      counts:[0,1,2].map(i=>cleanInt(data.counts?.[i],999999)?data.counts[i]:0)};
  }
  const api={part,parts,label,rotate,apply,cost,address,bit,trace,stations,randomStation,evaluate,resume,place,undo,hint,unlocked,restore,validBoard,
    chapter,winds,dual,special,changes,styles,tiers,grade,journey,nextStation,stages,dialCode,parseCode,reserveStation,archive,recall,following};
  if(typeof module==='object'&&module.exports) module.exports=api;
  else root.Signal=api;
})(globalThis);
