'use strict';

// Original embroidery charts. Dots are bare cloth, all other stitches
// share one clue color until the last stitch reveals the dyed threads.
const Sampler = (() => {
  const engine = typeof module !== 'undefined' ? require('./engine.js') : Loom;
  const chapters = ['口袋徽章','晴日小镇','潮汐来信','草木物语','月下奇想'];
  const colors = {a:'#ffc54b',r:'#ff693e',e:'#503459',m:'#41dbca',p:'#ff779b',b:'#4080cb',w:'#fff4cf',l:'#b596ff',g:'#58ab67'};
  const charts = [
    ['怦然','.p.p./pwprr/prrrr/.rrr./..r..'],
    ['纸飞机','...mm/.mmmm/mmmbb/..bm./..b..'],
    ['小皇冠','a.a.a/aaaaa/.rrr./.aaa./.....'],
    ['冰棒','.ppp./.wpp./.rrr./.rrr./..a..'],
    ['雷光','..aa./.aa../aaaaa/..ar./.ar..'],
    ['双叶','gg.../ggg.m/.g.mm/..gg./..g..'],
    ['小伞','..e../.prp./prprp/..e../.ee..'],
    ['蒸汽杯','..w../.w.../aaaam/awama/.aaa.'],

    ['风铃屋','...rr.e./..rarre./.rraaarr/rrrrrrrr/.wwwwww./.wbbeew./.wbbeew./.aaaeear'],
    ['信封','......../rrrrrrrr/r.rrrr.r/rr.rr.rr/rwr..rwr/rwwrrwwr/rrrrrrrr/........'],
    ['云朵','...www../..wwwww./.wwwwww./wwwwwwww/mmwwwwmm/.mmmmmm./..b..b../.b..b...'],
    ['城墙','a.a..a.a/r.r..r.r/rrr..rrr/r.rrrr.r/rrrrrrrr/rrr..rrr/rrr..rrr/rrr..rrr'],
    ['风车','....rrr./....arr./.mmm.ar./.bmmr.../...rbmm./.ra.mmm./.rra..../.rrr....'],
    ['面包车','......../.aaaaa../.awwwaa./.awwwawa/raaaaaaa/rrrrrrrr/.ee..ee./.ee..ee.'],
    ['唱片','..eeee../.ebbbee./eb..eebe/ebe..ree/eee..ebe/ebeee..e/.eebbbe./..eeee..'],
    ['夜灯','...aa.../..arra../.a.rr.a./.aawwaa./.aawwaa./.aaaaaa./...ee.../.ee..ee.'],

    ['远航','....e...../...wea..../..wweaa.../.wwweaaa../wwwweaaaa./....e...../rrrrrrrrrr/.raaaaaar./..rrrrrr../mmm..mmm..'],
    ['泡泡鱼','.......mm./..aaa..mm./.aarra..../aaerrra..r/awerrraarr/aaarrraarr/.aarrra..r/..aaa...../...rr...../..........'],
    ['鲸歌','....m.m.../.....m..../...bbbbb../..mbbbbbb./.mbb..bbbb/b.bb..bewb/bbbbbbbbbb/.bbwwwwww./...wwwww../.....bb...'],
    ['水母','...llll.../..lwwlll../.lwwlllll./.lllellel./pllllllllp/pppppppppp/.p.pp.p.p./.p.p..p.p./..p.p..p../....p.....'],
    ['贝壳','..p.aa.p../.ppaappap./ppapappapp/pwapappapp/pwapappapp/.ppapaapp./..pppppp../...prrp.../..rrrrrr../..........'],
    ['深海锚','....aa..../...a..a.../...a..a.../....aa..../..aaaaaa../....aa..../bb..aa..bb/bbb.aa.bbb/.bbbbbbbb./...bbbb...'],
    ['灯塔','....rr..../...rrrr.../..eeeeee../...waaw.../...eeee.../...rrrw.../....ww..../..rrrrrr../..wwweew../.ggggeegg.'],
    ['海蟹','.rr....rr./r.r....r.r/rrr.rr.rrr/.r.e..e.r./..rrrrrr../.rraaaarr./r.rrrrrr.r/.rr....rr./r..r..r..r/..........'],

    ['雨后','.....rr...../...rrwwrr.../..rrrwwrrr../.r..rrrr..r./.r..rrrr..r./rrrrrwwrrrrr/rrrrrrrrrrrr/....wwww..../....wewe..../...wwwwww.../..gwwwwwwg../.gggggggggg.'],
    ['盆栽','......ggg.../.....gmmgg../..gg.gmmgg../.gmmggggg.../.gmmggg..gg./..ggggg.gmmg/.....gggggg./.....gg...../..rrrrrrrr../...aaaaaa.../...rraarr.../....rrrr....'],
    ['郁金香','..pp.pp.pp../..pppppppp../..ppwppprr../..ppwppprr../..ppppprrr../...rrrrrr.../.....gg...../.gg..gg..gg./..gg.ggmgg../...gggggg.../....gggg..../.....gg.....'],
    ['蝴蝶','ll........ll/lpl..ee..lpl/.wpl.ee.lpw./llppleelppll/.llpleelpll./..llleelll../.mmmeeeemmm./mmwmmeemmmwm/mwmmb..bmmwm/.mmm....mmm./.bb......bb./............'],
    ['西瓜','.....rr...../....rrrr..../...r.r.rr.../..rrrrrrrr../..r.rrrr.r../.rrrr.rrrrr./.rrrrrrrrrr./gwwrrrrrrwwg/ggwwwwwwwwgg/.gggggggggg./...gggggg.../............'],
    ['小蜗牛','..........e./........e.e./...aaaa..ee./..arrrra.ee./.arraara.pp./.araarra.pp./.ararrra.pp./.arraaaappp./..aaaaapppp./.ppppppppp../ppppppppp.../............'],
    ['莓果','.....gg...../...gggggg.../..gggggggg../.rrggggggrr./rr.rrrr.rrrr/rrrrarrrrrar/rr.rrrr.rrrr/.rrrrarrrrr./..rr.rr.rr../...rrrrrr.../....rrrr..../.....rr.....'],
    ['蜜蜂','..www..www../.w..w..w..w./..wwweewww../..wwweewww../...aaeeaa.../..eeeeeeee../..aawaaawa../..eeeeeeee../...aaaaaa.../.....ee...../.....ee...../............'],

    ['望月','......aaaa...../....aaaa......./...aaaa......a./..aaaa......aaa/..aaa........a./.aaaa........../.aaaa........../.aaaa........../.waaaa......aa./..waaaa....aaa./..wwaaaaaaaaa../...wwaaaaaaa.../....wwwaaaa..../......www....../...............'],
    ['守夜猫','..e.........e../..ee.......ee../..epe.....epe../..eeeeeeeeeee../..eee.eee.eee../..eee.eee.eee../..ee.eepee.ee../....eeeeeee..../....ellllle..../....eeeeeee..../...eeeeeeeee..e/...eeeewweeee.e/...eeeewweeeee./..eee...e.eee../...............'],
    ['星际邮差','.......r......./......rrr....../.....rrrrr...../.....wwwww...../....wwwwwww..../....ww...ww..../....ww.m.ww..../....ww...ww..../...rwwwwwwwr.../..rrwwwwwwwrr../..rreeeeeeerr../.rr..aaaaa..rr./.....arara...../......rrr....../.......r.......'],
    ['小幽灵','.....wwwww...../...wwwwwwwww.../..wwwwwwwwwww../..ww..www..ww../.www..www..www./.wwwwwwwwwwwww./w.wppwwwwwppw.w/wwwwww...wwwwww/.wwwwwwwwwwwww./..wwwwwwwwwww../..wwwwwwwwwww../..wwwwwwwwwww../..www.wwwww.w../..ww...www...../.......w.......'],
    ['天文镜','...........bb../..........bwbb./........bbbwbbb/......bbbbbwbb./....aaabbbbbb../...baaaaaabb.../.bbbaaaaaa...../bbbbbeee......./.bbbeeeee....../.....eee......./....eeeee....../...ee.e.ee...../..ee..e..ee..../.ee...e...ee.../eeeeeeeeeeeee..'],
    ['冬夜松','.......a......./......aaa....../.......g......./......ggg....../.....ggwgg...../....g.ggg.g..../.....ggggg...../....g.ggggg..../...ggggg.ggg.../..ggggggggggg../...ggggggggg.../..ggg.ggg.ggg../.ggggggggggggg./......eee....../......eee......'],
    ['铃铛','......aaa....../.....a...a...../.....a...a...../.....rrrrr...../....raaaaar..../...ra..aaaar.../...ra..aaaar.../...raaaaaaar.../...raaaaaaar.../..ra.a.aa.a.r../.raaaaaaaaaaar./rrrrrrrrrrrrrrr/aaaaaaeeeaaaaaa/......aaa....../.......a.......'],
    ['赤狐','..r.........r../..rr.......rr../..rpr.....rpr../..rpprrrrrppr../..rrrrrrrrrrr../.rrrrrrrrrrrrr./.rr..rrrrr..rr./.wwrrrrrrrrrww./..wwrrrerrrww../...wwwwwwwww.../....rrrrrr..ww./...rrwwrrrr.wwr/...rrwwrrrrrrrr/..rrrwwrrrrrrr./..eee..eee.....']
  ];
  const catalog = charts.map(([name,art]) => engine.puzzle(name,art));
  return {catalog,chapters,colors};
})();
if (typeof module !== 'undefined') module.exports = Sampler;
