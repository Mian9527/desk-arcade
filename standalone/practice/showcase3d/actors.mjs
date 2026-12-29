import { sculptor } from './sculpt.mjs'

const tau=2*Math.PI,flat=[Math.PI/2,0,0]
const ink=0x19132b,cream=0xfff3d8,white=0xffffff,gold=0xffbf28,lemon=0xffee63
const red=0xe63742,orange=0xff7722,lime=0xc2ed3b,navy=0x313764,silver=0xb3bfd9
const colors={0:ink,1:0xa61632,3:0xf8eff0,10:gold,37:0x285bc9,38:0x38345b,39:0xb92c27,40:red,41:0xb6274e}
const skin={0:cream,1:cream,3:0xc67542,10:gold,37:0x302644,38:lime,39:orange,40:red,41:lime}
const trim=[0x4ffcdf,0xff516f]
const dark=[0x0a5379,0x931637]
const signs=[-1,1]

function base({hoop,drum,box},side){
  hoop(dark[side],0,.012,0,.367,.027,flat)
  hoop(trim[side],0,.024,0,.367,.017,flat)
  for(const s of signs)box(white,s*.034,.033,.376,.093,.024,.026,0,[0,s*.61,0])
  if(side)drum(trim[side],0,.031,-.367,.045,.045,.014,[],4)
}

function body({oval,box,drum,hoop,cord},id,team){
  if(id===10){
    oval(cream,0,.08,0,.244,.22,.2)
    hoop(cream,0,.16,0,.19,.036,flat)
    for(let i=0;i<8;i++){
      const a=i*tau/8
      drum(white,Math.sin(a)*.17,.212,Math.cos(a)*.17,.008,.081,.137,[],4)
    }
    return
  }
  const jacket=colors[id]
  oval(jacket,0,.106,0,.222,.217,.176)
  drum(team,0,.008,0,.205,.178,.058)
  box(gold,0,.014,.172,.078,.055,.028,.01)
  if(id===0){
    for(const s of signs){
      cord(cream,.024,[[s*.088,-.002,.141],[s*.098,.129,.164],[s*.105,.222,.124],[s*.121,.249,-.103]])
      box(silver,.102*s,.113,.174,.052,.043,.025,.01)
    }
    oval(white,0,.223,.138,.047,.034,.013)
  }else if(id===1){
    for(const s of signs)for(let j=0;j<4;j++)
      oval(j%2?gold:lemon,s*(.044+.043*j),.139+.026*j,.167-j*.019,.041,.074,.025,[0,0,s*(.41+.082*j)])
    oval(gold,0,.137,.189,.055,.054,.026);oval(red,0,.137,.213,.031,.03,.012)
  }else if(id===3){
    for(const s of signs)box(0x385191,s*.116,.144,.119,.091,.205,.048,.014,[0,.46*s,-s*.28])
    box(0x1b4889,0,.133,.179,.052,.168,.025,.012)
    oval(silver,0,.206,.177,.051,.035,.026)
  }else if(id===38){
    box(gold,0,.135,.163,.058,.13,.042,.009,[0,0,-.5])
    box(lemon,.023,.096,.165,.043,.09,.034,.009,[0,0,-.64])
    for(const s of signs)box(navy,.174*s,.147,.081,.077,.161,.13,.022)
  }else if(id===41){
    drum(cream,0,-.016,0,.189,.154,.051)
    for(const s of signs)oval(lime,s*.075,.186,.103,.12,.107,.085)
    oval(orange,0,.014,.178,.053,.045,.027)
  }else{
    box(id===37?white:gold,0,.12,.169,.019,.197,.021)
    for(const s of signs){
      cord(id===37?white:gold,.013,[[s*.04,.138,.172],[s*.123,.19,.124],[s*.178,.23,.042]],5)
      if(id!==37)oval(cream,s*.077,.1,.164,.02)
    }
    if(id===39)box(ink,0,.084,.169,.21,.124,.026,.009)
  }
}

function limb({oval,box,cord},id,sign,team,leg){
  if(leg){
    const shoe=id===10?orange:[3,37].includes(id)?navy:id===41?red:colors[id]
    oval(navy,0,-.076,0,.074,.107,.073)
    oval(shoe,0,-.171,.037,.097,.065,.126)
    box(id===10?orange:team,0,-.213,.037,.186,.046,.245,.021)
    if(id!==10)box(cream,0,-.153,.135,.095,.032,.034,.012,[-.2,0,0])
    return
  }
  if(id===10){
    oval(gold,sign*.072,-.069,.034,.102,.163,.106,[0,0,sign*.84])
    return
  }
  const glove=id===41?red:id===38?navy:id===39?ink:skin[id]
  oval(colors[id],sign*.043,-.054,0,.084,.108,.084,[0,0,sign*.37])
  if(id===37)cord(white,.015,[[.046*sign,.03,.075],[.107*sign,-.084,.071],[.12*sign,-.105,.048]],5)
  oval(team,sign*.078,-.112,.028,.078,.052,.079,[0,0,sign*.4])
  const fist=id===41?.102:.076
  oval(glove,sign*.088,-.153,.06,fist,fist,fist)
  oval(glove,sign*.054,-.135,.112,.046)
  if(id===41)oval(red,sign*.046,-.069,.116,.04,.078,.039,[.1,0,-.43*sign])
}

function locks({oval,cord},id){
  const shade=id===1?0x965c51:0x696685
  oval(shade,0,.18,-.066,.34,.202,.29)
  for(const s of signs){
    const points=[[.016,.221,.216],[.105,.265,.214],[.237,.179,.179],[.308,.106,.081],[.355,.059,.081]]
    for(const p of points)p[0]*=s
    cord(shade,[.036,.123,.113,.081,.002],points,15)
    cord(id===1?0xffdfb1:0xdcdafa,[.021,.098,.093,.058,.002],points.map(([x,y,z])=>[x,y+.03,z+.025]),15)
    for(let i=0;i<2;i++)cord(i?white:shade,[.002,.014,.012,.001],points.map(([x,y,z],j)=>[x,y+.037-i*.043,z+.037+Math.sin(j*Math.PI/4)*.088]))
    oval(shade,s*.298,.02,.018,.061,.108,.092,[0,0,-s*.24])
  }
}
function sculptHead(t,id){
  const {oval,box,drum,hoop,cord}=t
  if(id===0||id===1||id===10){
    oval(skin[id],0,-.011,0,.306,.322,.28)
    if(id===10){
      for(let i=-1;i<=1;i++)oval(orange,i*.071,.305,0,.05,i?.097:.121,.076,[.21,0,-.25*i])
    }else locks(t,id)
    if(id===1){
      drum(0xf88a25,0,.345,0,.196,.167,.119)
      hoop(gold,0,.329,0,.18,.022,flat)
      for(let i=0;i<8;i++){
        const x=Math.sin(i*tau/8)*.171,z=Math.cos(i*tau/8)*.171
        drum(gold,x,.418,z,.019,.075,.123,[],5)
        oval(lemon,x,.485,z,.029)
      }
      oval(red,0,.376,.198,.049,.055,.023)
    }
    const w=id===10?.11:.073
    drum(orange,0,-.076,.285,.015,w,.105,flat,4)
    oval(0x9c3e18,0,-.115,.293,.045,.032,.033)
  }else if(id===3){
    oval(0xbb6837,0,.021,0,.269,.302,.25)
    oval(0xedb078,0,-.154,.168,.219,.162,.179)
    for(const s of signs){
      oval(0x793920,s*.078,-.159,.337,.02,.04,.016,[0,0,-s*.55])
      oval(0x914823,s*.189,.273,-.042,.071,.157,.076,[.06,0,-s*.36])
      oval(0xf89a68,s*.205,.29,.018,.042,.109,.035,[.06,0,-s*.36])
      for(let j=0;j<3;j++)oval(0x703a2d,s*(.207+j*.023),.089-j*.045,.013,.101,.068,.144,[0,0,s*.45])
    }
    cord(0x632318,.012,[[-.108,-.238,.287],[0,-.25,.31],[.108,-.238,.287]])
    drum(ink,0,.242,0,.217,.29,.121)
    hoop(silver,0,.184,0,.277,.025,flat)
    hoop(ink,0,.29,0,.069,.019,[0,0,0],Math.PI)
    box(ink,.299,.233,0,.234,.048,.073,.02,[0,0,.29])
    box(gold,.399,.261,0,.047,.06,.078,.012,[0,0,.29])
  }else if(id===37){
    oval(skin[id],0,-.008,0,.333,.286,.267)
    for(const s of signs){
      drum(ink,s*.221,.256,-.026,.012,.133,.282,[0,0,-s*.24],5)
      drum(0xe65592,s*.218,.253,.034,.009,.082,.197,[.27,0,-s*.23],5)
      for(let i=-1;i<=1;i++)cord(0xb6b4dd,[.009,.009,.001],
        [[s*.153,-.078,.234],[s*.264,-.074+i*.025,.211],[s*.357,-.067+i*.05,.156]],4)
      cord(0xf8bfcd,.01,[[0,-.095,.271],[s*.038,-.124,.26],[s*.08,-.103,.257]],5)
    }
    cord(0xcf217b,.049,[[-.292,.1,.103],[-.157,.12,.22],[0,.128,.244],[.157,.12,.22],[.292,.1,.103]])
    cord(0xff7ca5,.014,[[-.30,.124,.12],[-.154,.142,.248],[0,.156,.271],[.154,.142,.248],[.30,.124,.12]])
    oval(0xf491a8,0,-.079,.266,.042,.026,.028)
  }else if(id===38){
    box(ink,0,0,0,.647,.51,.487,.06)
    box(silver,0,-.016,.221,.587,.397,.084,.034)
    box(lime,0,-.014,.261,.513,.332,.043,.038)
    for(const s of signs){
      box(navy,.176*s,.256,0,.19,.077,.2,.019)
      drum(s===1?0x1a59ff:red,.176*s,.319,0,.07,.083,.095)
      hoop(silver,.176*s,.272,0,.068,.011,flat)
      for(const j of signs)oval(white,.271*s,.151*j-.011,.268,.014)
    }
    const coil=Array.from({length:25},(_,i)=>{
      const a=i/24
      return [(a-.5)*.34,.3+.088*Math.sin(Math.PI*a)+.054*Math.sin(a*tau*3),-.018+.054*Math.cos(a*tau*3)]
    })
    cord(0xff9335,.018,coil,39)
    cord(ink,.012,[[-.078,-.073,.284],[0,-.106,.285],[.084,-.073,.284]],6)
  }else if(id===39){
    drum(0x8c361e,0,.005,0,.25,.258,.504)
    drum(0xdb9b58,0,.286,-.057,.024,.03,.296)
    for(let j=-2;j<=2;j++){
      const a=j%2?.14:-.16
      hoop(j%2?0xef6225:0xff8b2b,0,j*.108,0,.231,.067,[1.57+a,0,.05])
      for(let i=0;i<4;i++){
        const b=j*.84+i*1.26
        oval(i%2?0x9a3817:0xffcc54,.29*Math.sin(b),j*.108,.29*Math.cos(b),.021,.016,.013)
      }
    }
    oval(0x6f1f29,0,-.133,.28,.096,.076,.039)
    oval(cream,0,-.111,.31,.069,.017,.015)
  }else if(id===40){
    oval(red,0,-.03,0,.301,.287,.264)
    drum(0xf23b33,0,.211,0,.104,.221,.087)
    hoop(gold,0,.194,0,.202,.018,flat)
    oval(gold,0,.287,0,.08,.049,.073)
    cord(gold,.034,[[.219,.095,.01],[.372,.145,.002],[.395,-.026,.009],[.246,-.174,.016]],13)
    cord(red,[.101,.095,.056,.076],[[-.188,-.123,0],[-.312,-.033,0],[-.372,.075,0],[-.446,.106,.015]])
    hoop(gold,-.443,.105,.015,.064,.018,[0,-1.17,-.23])
    oval(0x57102f,0,-.105,.258,.048,.057,.019)
    for(const s of signs)for(let j=0;j<5;j++){
      const a=j*tau/5
      oval(cream,s*.155+.039*Math.cos(a),-.121+.039*Math.sin(a),.211,.023,.022,.013)
    }
  }else{
    oval(lime,0,-.064,0,.303,.28,.281)
    oval(lime,0,.099,0,.234,.219,.219)
    cord(0x87512b,.024,[[0,.243,0],[-.01,.353,0],[.02,.427,0]],5)
    oval(0x43b74f,.109,.361,0,.149,.047,.075,[0,.15,-.133])
    drum(red,0,.149,0,.243,.261,.091)
    hoop(white,0,.151,0,.255,.013,flat)
    oval(ink,0,-.117,.273,.133,.096,.029)
    oval(white,0,-.115,.29,.112,.076,.017)
    for(const x of [-.047,.047])box(ink,x,-.119,.306,.008,.119,.007)
    cord(ink,.009,[[-.123,-.094,.299],[0,-.117,.312],[.123,-.094,.299]],5)
  }
}

function sculptEyes({oval,box,cord},id){
  if(id===39){
    box(ink,0,.024,.312,.39,.032,.038,.008)
    for(const s of signs){
      box(ink,.131*s,.018,.278,.239,.139,.084,.039,[0,s*.23,s*.04])
      box(silver,s*.141,.055,.318,.028,.077,.008,0,[0,s*.23,-.68])
    }
    return
  }
  for(const s of signs){
    const f=id===3?.09:id===10?.127:.113
    const z=({0:.259,1:.26,3:.235,10:.261,37:.259,38:.29,40:.247,41:.25})[id]
    const narrow=[0,1,3,37].includes(id)
    const r=id===10?.055:narrow?.071:.082
    const turn=[0,id===38?0:s*.25,.13*s]
    const eye=id===37?lemon:white
    if(id!==10){
      oval(ink,s*f,0,z,r+.011,narrow?.065:.081,.028,turn)
      oval(eye,s*f,0,z+.015,r,narrow?.055:.069,.022,turn)
      const lift=id===1?-.057:id===0?-.022:.053
      const brow=id===3?cream:ink
      cord(brow,[.016,.026,.02,.008],
        [[s*(f-r-.01),.051-lift*.63,z+.053],[s*f,.05,z+.051],[s*(f+r*.64),.053+lift*.48,z+.026],[s*(f+r+.041),.052+lift,z-.005]],7)
    }
    const pupil=id===10?.046:.032
    oval(ink,s*(f-.011),-.002,z+(id===10?.009:.037),pupil,pupil*1.21,.019)
    oval(white,s*(f-.011)-.008,.014,z+(id===10?.028:.055),.011)
    if(id===0||id===1||id===10)oval(0xf29a7e,s*.165,-.083,z-.035,.041,.018,.018,[0,s*.54,0])
  }
}

function equipment({oval,hoop,box,drum,cord},id){
  if(id===0){
    const x=.059,y=.064,z=.1
    oval(orange,x,y,z,.148)
    for(const a of [[0,0,0],flat,[0,1.57,.37]])hoop(ink,x,y,z,.146,.008,a)
    for(const s of signs)hoop(ink,x+s*.098,y,z,.111,.007,[0,1.57,0])
  }else if(id===1){
    drum(gold,.057,.104,.063,.017,.021,.39)
    oval(cream,.057,.313,.063,.087,.12,.09)
    hoop(gold,.057,.238,.063,.07,.013,flat)
    for(const s of signs)oval(lemon,.057+.092*s,.317,.061,.06,.026,.023,[0,0,s*.55])
  }else if(id===3){
    drum(ink,.071,.042,.053,.031,.036,.215)
    cord(lemon,.031,[[.07,.124,.064],[.134,.241,.049],[.04,.232,.057],[.125,.39,.031]],6)
    hoop(gold,.07,.138,.051,.046,.016,flat)
  }else if(id===37){
    for(let j=-1;j<=1;j++){
      cord(0xf9daff,[.026,.02,.004],
        [[.059*j,.008,.044],[.06*j+.032,.063,.121],[.065*j+.069,.071,.192]],5)
    }
  }else if(id===38){
    box(navy,.034,.026,.055,.155,.168,.169,.031)
    for(let j=0;j<2;j++)box(gold,.034,.043,.147+.078*j,.039,.074,.101,.009)
    for(const s of signs)box(s<0?red:0x18e7fc,.034+.054*s,.126,.057,.04,.071,.036,.008)
    hoop(silver,.034,.035,.14,.061,.014)
  }else if(id===39){
    drum(0x9a5832,.068,.144,.074,.013,.019,.527)
    for(let j=0;j<4;j++)box([orange,0x72ce3a,red,gold][j],.068,.111+j*.072,.074,.118,.069,.107,.022,[0,j*.86,0])
  }else if(id===40){
    for(let j=-3;j<=3;j++){
      const a=.305*j
      const x=Math.sin(a),y=Math.cos(a)
      cord(j%2?cream:gold,[.012,.029,.054],[[0,0,.066],[x*.109,y*.109,.086],[x*.224,y*.224,.1]],5)
      oval(j%2?red:gold,x*.18,y*.18,.149,.017)
    }
  }else if(id===41){
    oval(red,.01,.031,.032,.121,.113,.104)
    oval(red,-.076,.06,.043,.056,.086,.05,[0,0,.57])
    box(gold,0,.064,.129,.061,.061,.019,.01,[0,0,.78])
  }
}

export function createActors(THREE){
  const shop=sculptor(THREE)
  function make(id,side,options={}){
    if(!Object.hasOwn(colors,id))throw Error('样板战没有该棋子 '+id)
    side=side?1:0
    const root=new THREE.Group()
    root.name='actor-'+id
    const joint=(parent,name,x,y,z)=>{
      const g=new THREE.Group()
      g.name=name;g.position.set(x,y,z)
      parent.add(g)
      return g
    }
    const add=(parent,name,draw,team=false)=>{
      const key=id+'-'+name+(team?'-'+side:'')
      const m=shop.mesh(name,key,draw)
      parent.add(m)
      return m
    }
    const figure=joint(root,'figure',0,0,0)
    if(id===10)figure.scale.setScalar(.60)
    const marker=shop.mesh('side-ring','side-'+side,t=>base(t,side),false)
    figure.add(marker)
    const torso=joint(figure,'hips',0,.3,0)
    add(torso,'costume',t=>body(t,id,trim[side]),true)
    const face=joint(torso,'neck',0,.466,0)
    face.rotation.x=-.51
    add(face,'sculpt',t=>sculptHead(t,id))
    const eyes=add(face,'expression',t=>sculptEyes(t,id))
    const hands=[],feet=[]
    for(const s of signs){
      const arm=joint(torso,'arm'+s,s*.19,.172,0)
      const leg=joint(torso,'leg'+s,s*.107,-.056,0)
      add(arm,'sleeve'+s,t=>limb(t,id,s,trim[side],false),true)
      add(leg,'foot'+s,t=>limb(t,id,s,trim[side],true),true)
      hands.push(arm);feet.push(leg)
    }
    const prop=joint(hands[1],'grip',.095,-.148,.077)
    if(id!==10)add(prop,'accessory',t=>equipment(t,id))
    root.userData.muzzle=joint(prop,'muzzle',.04,.07,.135)
    const phase=Number(options.seed??id*1.71+side*3)
    const ranged=[0,1,38,39].includes(id)
    const pulse=t=>Math.sin(Math.PI*Math.min(1,Math.max(0,t)))
    // 每帧由播放时钟独立求姿势，倒带、拖动时间条和暂停都不会累积旋转或抖动。
    root.userData.pose=({time=0,walk=0,stride,attack=0,cast=0,hit=0,down=0,mode,reduced=false}={})=>{
      const t=reduced?phase:time+phase
      const moving=reduced?0:walk
      const run=Math.sin(stride==null?15*t:stride*tau)*moving
      const lead=mode?mode==='ranged':ranged
      const wind=pulse(attack/.37)+pulse(cast/.54)
      const swing=pulse((attack-.24)/.63)
      const launch=pulse((cast-.38)/.57)
      const recoil=pulse(hit)
      const kick=swing+launch
      const lean=.115*moving+.16*kick-.2*wind-.23*recoil
      const lift=.006*Math.sin(3.3*t)+.026*Math.abs(run)+.048*launch
      const scale=1-down**3*.999
      torso.scale.set(scale,scale*(1+.024*Math.sin(t*3.3)-.078*wind-.07*recoil),scale)
      torso.position.set(0,(.30+lift)*(1-down),.068*kick-.075*recoil)
      torso.rotation.set(lean,(lead?-.14:-.41)*kick+.22*wind+.094*run,.066*run+down*1.1+.11*recoil)
      face.rotation.set(-.51-.54*lean+.032*Math.sin(t*3.3),.044*Math.sin(1.68*t)+.15*kick,-.065*run-.144*recoil)
      eyes.scale.y=Math.max(.09,1-pulse((t%4.4-4.13)/.132)*.89-.25*recoil)
      for(let i=0;i<2;i++){
        const s=signs[i],step=run*s
        const raised=s>0?wind:.63*wind
        const extend=s>0?kick:launch*.8
        feet[i].rotation.x=step*.56+lift*.22
        feet[i].position.y=-.056+.033*Math.max(0,step)-lift*.48
        hands[i].rotation.set(-.21-step*.48-.75*raised-(lead?.91:1.44)*extend,
          s*(.15-.4*extend),s*(.085+.78*raised+.19*recoil+.14*extend))
      }
      prop.rotation.set(.12+.58*wind+.64*kick,0,id===0?(-attack-cast)*tau:wind*.35-.57*kick)
      marker.scale.setScalar(scale)
    }
    root.userData.pose()
    return root
  }
  return {make,dispose:shop.dispose}
}
