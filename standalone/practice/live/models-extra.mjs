// 握点 (0,0,0)，+X 朝攻击方向，+Z 朝镜头。仅在模型首次合批时执行。
const ink=0x191939,steel=0x62749a,ice=0xd4f3ff,white=0xfff8dd,
  gold=0xffb326,lemon=0xffec63,rust=0x983615,red=0xff3045,
  cyan=0x21f3ff,blue=0x2663ea,violet=0x713dd7,pink=0xff55aa,leaf=0x8de83e
const halfPi=Math.PI/2

function star({poly},x,y,z,r) {
  poly(lemon,Array.from({length:10},(_,i)=>{
    const a=i*Math.PI/5, d=i%2?r*.47:r
    return [x+Math.sin(a)*d,y+Math.cos(a)*d]
  }),.075,z)
}
function kebab({rod,box},x,r){
  rod(white,x-.58*r,0,0,x+.58*r,0,0,.025*r)
  for(const i of [-1,0,1]){
    const p=x+i*.21*r
    box(i===0?red:0xf77c16,p,0,0,.18*r,.31*r,.24*r,i*.25)
    box(rust,p,0,.125*r,.045*r,.25*r,.015*r,-.25)
  }
  box(leaf,x-.34*r,0,0,.058*r,.24*r,.21*r,-.2)
}
function bell({rod,oval},x,y,s){
  rod(gold,x,y+.22*s,0,x,y-.12*s,0,.12*s,.24*s)
  oval(lemon,x,y-.13*s,0,.3*s,.068*s,.3*s)
  oval(red,x,y-.18*s,0,.09*s)
  oval(rust,x,y+.24*s,0,.07*s)
}

export function extra(kit,w,shot){
  if(shot) return projectile(kit,w.shot)
  const {box,oval,rod,ring,poly}=kit
  const handle=(length,c=ink,r=.07)=>rod(c,-.12,0,0,length,0,0,r)
  switch(w.shape){
    case 'pump':
      rod(ink,0,-.21,0,0,.21,0,.064)
      for(const y of [-.211,.211])oval(gold,0,y,0,.067,.032,.067)
      rod(ice,0,0,0,.98,0,0,.042)
      rod(red,.22,0,0,.78,0,0,.14)
      for(const x of [.23,.75]) rod(ink,x,0,0,x+.056,0,0,.16)
      rod(gold,.79,0,0,.9,0,0,.13,.05)
      box(lemon,.51,.04,.13,.29,.052,.025)
      break
    case 'antenna':
      handle(.37,violet,.095)
      for(const i of [-1,1]){
        rod(ice,.24,0,0,.91,i*.27,0,.044,.028)
        oval(i>0?cyan:pink,.91,i*.27,0,.074)
      }
      oval(ink,.27,0,0,.17)
      oval(cyan,.27,0,.13,.09)
      ring(cyan,.62,0,0,.14,.027,0,0,-1,2)
      break
    case 'gramophone':
      box(rust,.24,-.07,0,.59,.26,.35)
      box(gold,.24,.06,0,.62,.06,.39)
      oval(ink,.25,.105,0,.26,.035,.17)
      rod(gold,.075,.05,0,.19,.28,0,.065)
      rod(gold,.19,.28,0,.52,.18,0,.066,.097)
      rod(gold,.5,.18,0,.91,.12,0,.09,.285)
      ring(lemon,.915,.12,0,.285,.043,0,halfPi)
      oval(rust,.92,.12,0,.025,.245,.245)
      break
    case 'buckle':
      handle(.86,ink,.135)
      for(const i of [-1,1]){
        box(blue,.42,i*.174,0,.73,.18,.15,-i*.37)
        box(gold,.55,i*.264,0,.64,.094,.24)
        box(lemon,.55+i*.29,0,0,.095,.55,.24)
      }
      box(gold,.68,0,.12,.45,.079,.063)
      break
    case 'pan':
      handle(.52,rust)
      rod(steel,.67,-.185,0,.67,.03,0,.19,.34)
      ring(ice,.67,.03,0,.34,.028,halfPi)
      oval(ink,.67,.03,0,.32,.03,.32)
      oval(white,.65,.064,0,.23,.045,.155)
      oval(gold,.66,.107,0,.107,.085,.104)
      break
    case 'slate':
      box(ink,.43,-.07,0,.91,.48,.14)
      box(white,.43,-.04,.073,.71,.056,.02)
      box(gold,.29,-.185,.073,.44,.055,.02)
      box(ink,.44,.26,0,.96,.145,.155,.23)
      for(let i=0;i<4;i++){
        box(white,.14+i*.206,.134,.079,.108,.084,.03,-.46)
        box(white,.11+i*.207,.184+i*.048,.086,.1,.128,.026,-.27)
      }
      oval(gold,.016,.146,.1,.07)
      break
    case 'clock':
      handle(.35,gold)
      ring(gold,.27,0,0,.195,.055)
      oval(ink,.27,0,0,.17,.17,.08)
      poly(red,[[.24,-.04],[.74,-.05],[.74,-.14],[1,0],[.74,.14],[.74,.05],[.24,.04]],.085,.108)
      rod(white,.27,0,.105,.39,.22,.105,.037)
      oval(lemon,.27,0,.15,.085)
      break
    case 'keyboard':
      box(violet,.44,0,0,1.05,.42,.17)
      for(let i=0;i<6;i++){
        box(i===5?pink:ice,.025+i*.165,.09,.101,.14,.13,.08)
        if(i<2||i>3) box(ink,.025+i*.165,-.085,.101,.14,.135,.08)
      }
      box(cyan,.438,-.085,.101,.303,.135,.08)
      break
    case 'rocket':
      handle(.51,steel,.115)
      for(const i of [-1,1]) poly(red,[[.08,.34*i],[.48,.14*i],[.23,0],[.11,.12*i]],.1)
      rod(ice,.21,0,0,.69,0,0,.175)
      rod(ink,.177,0,0,.27,0,0,.151,.19)
      rod(gold,.249,0,0,.297,0,0,.194)
      rod(steel,.646,0,0,.706,0,0,.18)
      rod(red,.69,0,0,1,0,0,.18,.008)
      ring(ink,.51,0,.153,.097,.027)
      oval(cyan,.51,0,.155,.08)
      oval(white,.49,.03,.226,.03,.019,.013)
      break
    case 'scoop':
      handle(.72,rust)
      rod(gold,.113,0,0,.168,0,0,.081)
      rod(ink,.315,0,0,.433,0,0,.077,.103)
      oval(gold,.7,0,0,.31,.237,.086)
      oval(white,.69,.02,.06,.249,.194,.127)
      for(const i of [-1,0,1]) oval(lemon,.68+i*.12,i*.042,.18,.049,.09,.04)
      break
    case 'sickle':
      handle(.75,violet)
      rod(gold,.55,0,0,.64,0,0,.1)
      poly(ice,[[.59,.07],[.78,.22],[.935,.17],[1,-.083],[.87,-.275],[.68,-.4],[.83,-.16],[.8,-.064],[.68,-.09]],.11)
      for(const i of [-1,1])poly(pink,[[.685,.075],[.75+i*.13,.27],[.82,.075]],.13,.02)
      oval(ink,.75,.033,.06,.133)
      oval(pink,.75,.013,.168,.075,.053,.038)
      break
    case 'battery':
      box(ink,.403,0,0,.89,.49,.34)
      box(steel,.435,0,.157,.708,.424,.046)
      box(cyan,.435,0,.168,.646,.38,.044)
      for(const i of [-1,1]){
        const y=i*.132
        rod(steel,.83,y,0,.901,y,0,.117)
        rod(i>0?red:ice,.866,y,0,.957,y,0,.115)
        rod(gold,.957,y,0,.995,y,0,.077)
        box(ice,.403,i*.205,.178,.47,.019,.016)
      }
      poly(ink,[[.25,-.219],[.387,-.029],[.25,-.03],[.453,.206],[.619,.206],[.481,.046],[.65,.046]],.043,.199)
      break
    case 'skewer': kebab(kit,.43,.99); break
    case 'teapot':
      ring(gold,.149,0,0,.156,.051)
      oval(0x23bd96,.473,-.02,0,.315,.255,.239)
      oval(gold,.473,.183,0,.204,.056,.2)
      oval(red,.473,.254,0,.074)
      rod(0x23bd96,.626,-.076,0,.937,.154,0,.142,.062)
      rod(gold,.917,.14,0,.972,.182,0,.087)
      oval(white,.403,.04,.216,.07,.044,.019)
      break
    case 'pear':
      handle(.655,red,.092)
      rod(gold,.302,0,0,.565,0,0,.13,.195)
      oval(0xc1ef32,.69,0,0,.311,.29,.26)
      rod(rust,.52,.109,0,.461,.288,0,.038)
      oval(0x22b653,.564,.27,0,.133,.056,.053)
      oval(white,.766,.1,.2,.085,.055,.044)
      break
    case 'whistle':
      ring(gold,.055,0,0,.107,.044)
      oval(red,.359,0,0,.238,.239,.18)
      box(red,.682,.108,0,.555,.219,.269)
      box(ink,.594,.174,0,.119,.103,.28)
      box(ink,.962,.109,0,.01,.09,.19)
      box(gold,.87,.108,0,.047,.227,.278)
      ring(lemon,.36,0,.166,.148,.025)
      oval(ink,.36,0,.175,.11,.11,.033)
      break
    case 'net':
      handle(.228,steel)
      ring(red,.877,0,0,.298,.051,0,halfPi)
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4
        rod(white,.218,.101*Math.sin(a+.7),.101*Math.cos(a+.7),.877,.287*Math.sin(a),.287*Math.cos(a),.019)
      }
      ring(gold,.21,0,0,.106,.044,0,halfPi)
      ring(white,.567,0,0,.19,.018,0,halfPi)
      break
    case 'shield':
      handle(.58,gold)
      oval(gold,.554,0,0,.394,.36,.19)
      oval(white,.542,0,.072,.364,.334,.191)
      poly(rust,[[.44,.326],[.655,.125],[.512,.04],[.7,-.193],[.416,.038],[.559,.138]],.055,.24)
      for(const i of [-1,1]) oval(red,.56+i*.208,-.056,.214,.049)
      break
    case 'mixer':
      box(ink,.435,0,0,.956,.507,.221)
      for(let i=0;i<4;i++){
        const x=.125+i*.2
        box(steel,x,0,.12,.068,.396,.024)
        box([cyan,pink,lemon,leaf][i],x,[.099,-.12,.017,.13][i],.151,.16,.099,.081)
      }
      for(const i of [-1,1]) oval(gold,.948,i*.146,0,.066)
      break
    case 'film':
      handle(.633,ink)
      ring(gold,.37,0,.085,.144,.045)
      poly(steel,[[.376,.114],[.743,.32],[1,.282],[.811,.075],[.475,-.146]],.099)
      poly(ice,[[.38,-.116],[.746,-.289],[1,-.241],[.811,-.067],[.474,.133]],.105,.058)
      for(let i=0;i<3;i++) box(ink,.532+i*.134,.061+i*.063,.06,.069,.06,.025,.436)
      oval(red,.383,0,.136,.067)
      break
    case 'bell':
      handle(.716,rust)
      bell(kit,.664,0,1.115)
      break
    case 'key':
      poly(violet,[[-.029,.255],[.919,.255],[.919,-.27],[.241,-.27],[.241,-.082],[-.029,-.082]],.261)
      poly(white,[[.706,.163],[.706,-.066],[.442,-.066],[.442,-.148],[.222,0],[.442,.146],[.442,.055],[.592,.055],[.592,.163]],.05,.142)
      box(pink,.293,.215,.137,.49,.035,.03)
      break
    case 'weight':
      handle(.466,rust)
      ring(gold,.351,0,0,.164,.059)
      rod(steel,.425,0,0,.873,0,0,.18,.33)
      rod(ink,.867,0,0,.974,0,0,.339,.356)
      ring(gold,.855,0,0,.33,.024,0,halfPi)
      box(lemon,.625,0,.249,.083,.289,.075)
      break
    case 'mirror':
      handle(.562,gold)
      oval(violet,.646,0,0,.316,.339,.102)
      ring(lemon,.644,0,.056,.31,.048)
      oval(cyan,.644,0,.091,.261,.262,.066)
      box(white,.58,.075,.151,.066,.32,.024,-.57)
      star(kit,.791,-.116,.157,.135)
      break
    case 'bulldozer':
      handle(.511,steel)
      poly(gold,[[.245,.074],[.456,.305],[.569,.279],[.654,-.121],[.933,-.156],[.976,-.293],[.389,-.27]],.401)
      for(let i=-1;i<=1;i++)box(ice,.932,-.207,i*.153,.171,.109,.078,.188)
      ring(ink,.427,0,.211,.11,.04)
      break
    case 'barbell':
      handle(1,ice,.059)
      for(const x of [.141,.783]){
        rod(ink,x-.083,0,0,x+.084,0,0,.305)
        rod(red,x-.059,0,0,x+.058,0,0,.316)
        rod(gold,x+.09,0,0,x+.14,0,0,.179)
      }
      break
    case 'stamp':
      oval(rust,.075,0,0,.179,.168,.165)
      rod(red,.101,0,0,.631,0,0,.087,.178)
      box(gold,.63,0,0,.127,.485,.397)
      box(rust,.773,0,0,.216,.638,.502)
      box(red,.911,0,0,.095,.56,.46)
      break
    default: throw new RangeError('未知武器 '+w.shape)
  }
}

function projectile(kit,type){
  const {box,oval,rod,ring,poly}=kit
  switch(type){
    case 'static':
      for(const i of [-1,0,1]){
        const x=i*.21
        rod([pink,white,cyan][i+1],x-.076,-.214,0,x+.075,0,0,.045)
        rod([pink,white,cyan][i+1],x+.075,0,0,x-.076,.214,0,.045)
      }
      break
    case 'vinyl':
      rod(0x171324,0,0,-.04,0,0,.04,.316)
      ring(gold,0,0,0,.294,.041)
      ring(0x544460,0,0,.042,.212,.009)
      rod(gold,0,0,-.05,0,0,.05,.132)
      rod(white,-.19,.13,.05,-.12,.19,.05,.021)
      rod(lemon,.19,-.13,.05,.12,-.19,.05,.021)
      oval(lemon,0,0,0,.058,.058,.069)
      break
    case 'friedEgg':
      oval(white,0,0,0,.31,.183,.04)
      oval(white,-.16,-.04,0,.17,.125,.041)
      oval(0xffad12,0,.023,.044,.131,.106,.067)
      oval(lemon,-.038,.05,.104,.033,.018,.012)
      break
    case 'film':
      box(ink,0,0,0,.82,.335,.045)
      for(const i of [-1,1]){
        box(gold,i*.143,0,.024,.012,.18,.008)
        for(let j=-3;j<=3;j++)box(gold,j*.112,i*.122,.024,.063,.038,.01)
      }
      break
    case 'hand':
      poly(cyan,[[-.312,-.044],[.113,-.048],[.113,-.133],[.364,0],[.113,.133],[.113,.048],[-.312,.044]],.09)
      rod(ice,-.215,0,.058,.24,0,.058,.018)
      ring(gold,-.215,0,0,.097,.038)
      break
    case 'comet':
      oval(blue,0,0,0,.22)
      oval(cyan,-.019,.024,.044,.19)
      star(kit,0,0,.21,.148)
      oval(white,-.1,.096,.18,.043)
      break
    case 'grain':
      oval(gold,0,-.025,0,.182,.216,.152)
      oval(lemon,0,.061,0,.212,.159,.16)
      oval(white,-.067,.107,.127,.079,.041,.027)
      break
    case 'bolt':
      poly(lemon,[[-.353,-.123],[-.032,.011],[-.144,.166],[.364,.093],[.103,-.031],[.169,-.162]],.106)
      box(white,0,0,.058,.25,.041,.021,.267)
      break
    case 'flame':
      poly(red,[[-.44,.17],[.04,.22],[.25,.14],[.33,0],[.21,-.2],[-.45,-.18],[-.19,-.055],[-.36,.035],[-.11,.051]],.084)
      oval(gold,.094,0,.04,.203,.157,.095)
      oval(lemon,.127,0,.094,.115,.087,.063)
      break
    case 'skewer': kebab(kit,0,.69); break
    case 'penalty':
      box(red,0,0,0,.392,.564,.069,.219)
      for(const a of [-.56,1.011]) box(white,0,0,.041,.281,.061,.021,a)
      break
    case 'rim':
      ring(0xff6414,0,0,0,.30,.029,halfPi)
      ring(0xffce62,0,.022,0,.30,.009,halfPi)
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6
        for(const side of [-1,1]){
          const b=a+side*Math.PI/6
          rod(white,.30*Math.cos(a),0,.30*Math.sin(a),.216*Math.cos(b),-.22,.216*Math.sin(b),.009)
        }
      }
      break
    case 'shell':
      poly(white,[[-.292,.196],[-.14,.037],[-.037,.137],[.117,-.009],[.271,.201],[.233,-.126],[.122,-.212],[-.102,-.233],[-.267,-.132]],.177)
      oval(gold,-.044,-.103,.086,.088,.069,.042)
      break
    case 'pulse':
      for(const i of [-2,-1,0,1,2]) {
        const h=[.181,.445,.625,.316,.202][i+2]
        box([cyan,leaf,lemon,pink,cyan][i+2],i*.122,h/2,0,.088,h,.127)
      }
      break
    case 'roman':
      for(const s of [-1,1])rod(gold,-.19+s*.112,-.21,0,-.19-s*.112,.21,0,.042)
      for(const x of [.065,.242]){
        box(gold,x,0,0,.073,.42,.08)
        for(const y of [-.195,.195])box(gold,x,y,0,.14,.044,.09)
      }
      break
    case 'key':
      box(ink,0,-.025,0,.58,.43,.16)
      box(violet,0,.004,.065,.555,.412,.115)
      box(ice,0,.038,.128,.493,.31,.062)
      poly(ink,[[-.188,.012],[-.047,.123],[-.047,.048],[.091,.048],[.091,.147],[.165,.147],[.165,-.027],[-.047,-.027],[-.047,-.1]],.018,.164)
      break
    case 'star':
      star(kit,0,0,0,.345)
      oval(white,0,0,0,.099)
      break
    case 'brick':
      box(0xf56126,0,0,0,.598,.323,.269)
      for(const i of [-1,0,1]) rod(rust,i*.163,0,-.14,i*.163,0,.14,.05)
      break
    case 'paper':
      box(white,0,0,0,.408,.556,.04)
      for(const i of [0,1])box(steel,-.032,.181-i*.079,.022,.274,.032,.01)
      ring(red,.067,-.109,.025,.104,.03)
      box(red,.067,-.109,.034,.132,.042,.02,-.68)
      break
    default: throw new RangeError('未知投射物 '+type)
  }
}
