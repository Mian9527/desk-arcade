import { createHead } from './previous-head.mjs'
import { tailor,interpolate,spow } from './tailor.mjs'
import { sneaker } from './sneakers.mjs'
import { ball } from './ball.mjs'

const radius=.425,center=[1.005,1.436,.347]
const shirtProfile=[
  [1.004,.383,.294,0,0,.89,.58],
  [1.078,.414,.314,0,0,.87,.75],
  [1.108,.409,.313,0,0,.87,.8],
  [1.15,.432,.329,0,0,.87,.97],
  [1.195,.425,.324,0,0,.87,.89],
  [1.279,.42,.316,0,0,.87,1],
  [1.421,.441,.326,0,0,.87,1],
  [1.51,.445,.32,0,0,.87,.93],
  [1.571,.394,.304,0,0,.87,.78],
  [1.612,.309,.265,0,0,.87,.7],
  [1.671,.234,.214,0,0,.9,.5]
]
function shirtZ(x,y){
  let i=1
  while(i<shirtProfile.length-1&&shirtProfile[i][0]<y)i++
  const t=(i-1+(y-shirtProfile[i-1][0])/(shirtProfile[i][0]-shirtProfile[i-1][0]))/(shirtProfile.length-1)
  const [_,rx,rz,,,p]=interpolate(shirtProfile,t)
  return rz*Math.pow(Math.max(0,1-Math.pow(Math.abs(x)/rx,2/p)),p/2)
}

function outfit(kit,player,p){
  const {group,material,loft,cord,stitch,block,oval,skin,batch}=kit
  const torso=group(player,'shirt',-.035,.001,.002)
  torso.rotation.y=-.061
  torso.rotation.z=.036
  torso.position.x=.033
  loft(torso,p.black,shirtProfile,{sides:72})
  // Short placket with two sew-through buttons, tucked under the collar.
  block(torso,p.black,0,1.325,.323,.085,.37,.022,.009)
  for(const side of [-1,1]){
    const path=[[.033*side,1.116,.338],[.033*side,1.243,.336],[.033*side,1.466,.338]]
    stitch(torso,p.thread,path,.0017,.017)
  }
  for(const y of [1.205,1.346,1.485]){
    oval(torso,p.gold,0,y,.34,.022,.022,.008)
    oval(torso,p.trim,0,y,.346,.016,.016,.005)
    for(const x of [-.006,.006])oval(torso,p.black,x,y,.351,.0029,.003,.002,[],10)
  }
  for(const side of [-1,1]){
    // The collar lobes fold down around the neck. Their tips point at the placket.
    const collar=(u,v)=>{
      const x=side*(.01+.248*u+.035*v)
      const y=1.494+.102*Math.sin(u*2.29)+.054*u-v*(.01+.222*Math.sin(u*Math.PI)**1.8)
      const z=shirtZ(x,y)+.025+.035*(1-v)*Math.sin(Math.PI*u)
      return [x,y,z,1-.3*(1-v)]
    }
    skin(torso,p.ink,22,9,(u,v)=>collar(side>0?1-u:u,v))
    const collarRim=Array.from({length:21},(_,i)=>collar(i/20,1))
    cord(torso,p.thread,.007,collarRim)
    const strap=(u,v,back,offset=0)=>{
      const bend=back?(1-2*v*1.08):1
      const x=side*(.234*bend+.035*Math.sin(v*1.65)*(back?-1:1))+(u-.5)*.113
      const y=1.044+.542*v
      const layer=back&&side>0?.013*Math.max(0,1-Math.abs(v-.436)*3.6):0
      const z=(back?-1:1)*(shirtZ(x,y)+.017+layer+offset+.002*Math.cos(Math.PI*(u-.5)))
      return [x,y,z,.76+.24*Math.sin(Math.PI*v)]
    }
    for(const back of [false,true]){
      const path=u=>Array.from({length:18},(_,i)=>strap(u,i/17,back,.001))
      skin(torso,p.trim,9,36,(u,v)=>strap(back?1-u:u,v,back))
      for(const u of [0,1]){
        cord(torso,p.ivory,.006,path(u))
        stitch(torso,p.stitch,path(u===0?.086:.914),.0018)
      }
    }
    const shoulder=(u,t)=>{
      const [x1,y,z1]=strap(u,1,false)
      const [x2,,z2]=strap(1-u,1,true)
      return [x1*(1-t)-x2*t,y+.058*Math.sin(Math.PI*t),z1*(1-t)+z2*t,.78]
    }
    skin(torso,p.trim,10,20,shoulder)
    for(const u of [0,1])cord(torso,p.ivory,.006,Array.from({length:15},(_,i)=>shoulder(u,i/14)))
    const rear=group(torso,'rear-clip',side*.204,1.089,-.319)
    rear.rotation.y=-side*.45
    rear.rotation.z=side*.385
    block(rear,p.tab,0,0,0,.128,.15,.043,.016)
    block(rear,p.gold,0,.038,-.022,.102,.012,.008,.004)
    oval(rear,p.gold,0,-.027,-.025,.027,.027,.011)
    const buckle=group(torso,'clip',side*.251,1.278,shirtZ(.251,1.278)+.036)
    buckle.rotation.y=side*.43
    block(buckle,p.gold,0,0,0,.154,.081,.025,.012)
    block(buckle,p.trim,0,0,.013,.113,.049,.01,.004)
    block(buckle,p.gold,0,.005,.019,.13,.015,.012,.005)
    const x=side*.238
    block(torso,p.tab,x,1.098,shirtZ(x,1.098)+.024,.122,.143,.035,.018,[0,side*.36,-side*.08])
    oval(torso,p.gold,x,1.074,shirtZ(x,1.074)+.044,.028,.028,.011,[0,side*.36,0])
  }
  block(torso,p.tab,0,1.279,-.355,.172,.165,.034,.015,[0,0,Math.PI/4])
  block(torso,p.gold,0,1.279,-.373,.089,.084,.009,.004,[0,0,Math.PI/4])
  batch(torso)

  const shorts=group(player,'overalls')
  const twill=material(0x34354a,.71)
  const denim=[loft(shorts,p.ink,[
    [.675,.233,.21],[.726,.382,.253],[.812,.455,.302],
    [.934,.454,.324],[1.047,.419,.308]
  ])]
  loft(shorts,twill,[
    [.967,.45,.33,0,0,.87,.71],[.99,.456,.342,0,0,.87],
    [1.035,.441,.336,0,0,.87],[1.08,.434,.331,0,0,.87],[1.091,.415,.315,0,0,.87,.71]
  ])
  for(const y of [.987,1.071]){
    const w=y>1?.437:.457,d=y>1?.334:.343
    const edge=Array.from({length:49},(_,i)=>{
      const a=(i/48)*Math.PI*2
      return [w*spow(Math.sin(a),.87),y,d*spow(Math.cos(a),.87)]
    })
    cord(shorts,p.thread,.0025,edge)
  }
  block(shorts,p.tab,0,1.035,.339,.214,.097,.026,.013)
  block(shorts,p.gold,0,1.035,.358,.162,.076,.024,.012)
  block(shorts,p.ink,0,1.035,.372,.114,.044,.008,.004)
  block(shorts,p.gold,-.035,1.035,.378,.073,.018,.012,.006)
  for(const side of [-1,1]){
    const x=.293*side,z=side<0?.053:-.077
    loft(shorts,p.trim,[[.303,.127,.13,x,z],[.42,.134,.142,x,z]])
    loft(shorts,p.black,[[.363,.144,.15,x,z],[.377,.149,.158,x,z],[.471,.145,.159,x,z]])
    denim.push(loft(shorts,p.ink,[
      [.406,.149,.16,x,z,.9,.66],[.428,.189,.193,x,z,.87,.91],
      [.458,.19,.195,x,z,.88],[.487,.178,.181,x,z,.9,.54],
      [.504,.188,.189,x,z,.89,.68],[.533,.216,.221,x,z,.85],
      [.582,.213,.224,x,z,.87,.95],[.665,.224,.25,side*.271,z*.81,.9],
      [.748,.246,.272,side*.238,z*.64,.92,1],
      [.87,.246,.28,side*.212,z*.32,.88],[.951,.198,.249,side*.219,z*.13,.9]
    ],{warp:([x,y,z,k],a,v)=>{
      const fold=Math.sin(6*a+v)*.009*Math.max(0,1-v)
      return [x+fold*Math.sin(a),y+.016*Math.cos(a+.7)*Math.sin(v*Math.PI),z+fold*Math.cos(a),k]
    }}))
  }
  sewPockets(kit,shorts,denim,p)
  batch(shorts)
}

// Follow the actual fabric, including the asymmetric folds of both pant legs.
function sewPockets({T,cord,stitch,oval,curve},shorts,denim,p){
  const ray=new T.Raycaster()
  for(const piece of denim)piece.updateWorldMatrix(true,false)
  function drape(side,dir,path,offset=0){
    const c=curve(path.map(([x,y])=>[x*side,y,0]))
    return Array.from({length:23},(_,i)=>{
      const {x,y}=c.getPointAt(i/22)
      ray.set(new T.Vector3(x,y,dir),new T.Vector3(0,0,-dir))
      const [hit]=ray.intersectObjects(denim,false)
      if(!hit)throw Error('裤袋超出衣物轮廓')
      return [x,y,hit.point.z+dir*offset]
    })
  }
  for(const side of [-1,1]){
    const front=[[.269,.969],[.315,.897],[.395,.824],[.433,.762],[.453,.696]]
    const seam=drape(side,1,front)
    cord(shorts,p.black,.0078,seam)
    const stitching=drape(side,1,front.map(([x,y])=>[x-.015,y-.007]),.002)
    stitch(shorts,p.thread,stitching,.002,.019)
    const [x,y,z]=seam[7]
    oval(shorts,p.gold,x,y,z,.015,.015,.01,[0,side*.59,0])
    const back=[[.104,.933],[.116,.833],[.221,.775],[.339,.825],[.343,.925]]
    const opening=drape(side,-1,[[.104,.933],[.224,.933],[.343,.925]],.001)
    cord(shorts,p.thread,.0054,opening)
    const rear=drape(side,-1,back,.001)
    cord(shorts,p.black,.007,rear)
    stitch(shorts,p.thread,drape(side,-1,[[.12,.925],[.134,.839],[.222,.789],[.325,.832],[.327,.923]],.003),.0027,.018)
    for(const v of [0,22])oval(shorts,p.gold,...opening[v],.01,.01,.009)
  }
}

function arms(kit,player,p){
  const {group,material,oval,cord,sweep,batch}=kit
  const g=group(player,'arms')
  const porcelain=material(0xf0d8ac,.53)
  // The ball arm starts at the shoulder, turns at the elbow and supports the ball from below.
  sweep(g,porcelain,[
    [.495,1.337,.038,.128],[.552,1.185,.045,.124],[.619,1.028,.06,.117],
    [.685,.953,.095,.114],[.777,.931,.158,.109],[.865,.95,.235,.098]
  ])
  sweep(g,porcelain,[
    [-.501,1.333,.009,.131],[-.631,1.229,.006,.122],[-.747,1.095,.011,.115],
    [-.753,1.048,.062,.116],[-.699,1.012,.147,.11],[-.619,.989,.23,.097]
  ])
  for(const side of [-1,1]){
    const start=side<0?[-.34,1.442,-.024]:[.354,1.471,.02]
    const end=side<0?[-.621,1.227,.011]:[.562,1.207,.048]
    const at=(t,r,k=1)=>[...start.map((q,i)=>q+(end[i]-q)*t),r,r*.91,k]
    sweep(g,p.black,[at(-.33,.034),at(-.18,.123),at(.13,.189),at(.39,.197),
      at(.6,.196,.9),at(.79,.203),at(.89,.191,.75),at(1,.196),at(1.033,.176,.66)])
    sweep(g,p.ink,[at(.815,.206),at(.85,.21),at(1,.201),at(1.042,.192)])
    sweep(g,p.trim,[at(.883,.21),at(.925,.207)])
    sweep(g,p.orange,[at(.947,.205),at(.969,.204)])
  }
  // Left hand at the hip. Three curled fingers plus the index and thumb.
  const hand=group(g,'hip-glove',-.55,.975,.302)
  hand.rotation.z=-.23
  oval(hand,p.glove,0,0,0,.154,.141,.113)
  for(let i=0;i<4;i++){
    const y=.093-i*.059
    const l=[.115,.125,.118,.088][i]
    sweep(hand,p.glove,[[-.068,y,.018,.031],[-.008,y,.068,.048],[l*.69,y-.014,.082,.045],
      [l,y-.033,.061,.041],[l+.012,y-.049,.02,.024],[l+.007,y-.057,.008,.004]],{sides:18})
  }
  sweep(hand,p.glove,[[-.09,.056,.038,.047],[-.077,.106,.081,.057],[-.018,.114,.119,.052],
    [.031,.085,.136,.042],[.043,.067,.136,.017],[.046,.061,.132,.003]])
  // Rolled glove cuffs contrast with the pale eggshell arms.
  for(const [start,end] of [[[.766,.925,.146],[.876,.962,.239]],[[-.694,1.019,.141],[-.611,.985,.227]]]){
    const at=(t,r)=>[...start.map((x,i)=>x+(end[i]-x)*t),r]
    sweep(g,p.ink,[at(-.13,.105),at(0,.129),at(.29,.127),at(.38,.117)])
    sweep(g,p.orange,[at(.03,.133),at(.17,.132)])
    sweep(g,p.glove,[at(.31,.121),at(.42,.14),at(.62,.14),at(.72,.13),at(.81,.136),at(.96,.129),at(1,.113)])
  }
  const [bx,by,bz]=center
  oval(g,p.glove,bx-.031,by-radius-.033,bz-.023,.202,.112,.181,[0,-.3,.023],32)
  // Each fingertip is tangent to the sphere. The thumb wraps around its near cheek.
  for(let i=0;i<4;i++){
    const finger=(t,r)=>{
      const x=(i-1.5)*(.086+.006*t)-.028+.042*t
      const a=.097+[.87,1.03,.99,.83][i]*t
      const d=Math.sqrt((radius+.034)**2-x*x)
      return [bx+x,by-Math.cos(a)*d,bz+Math.sin(a)*d,r]
    }
    sweep(g,p.glove,[finger(0,.047),finger(.22,.054),finger(.47,.049),finger(.69,.049),
      finger(.86,.047),finger(1,.045),finger(1.067,.032),finger(1.099,.019),finger(1.11,.002)],{axis:[1,0,0],sides:20})
    const [x,y,z]=finger(1,.045)
    group(player,'grip-'+i,x,y,z)
  }
  sweep(g,p.glove,[
    [.822,.989,.292,.073],[.77,1.044,.307,.068],[.711,1.087,.348,.061],
    [.67,1.134,.382,.055],[.653,1.162,.389,.041],[.643,1.182,.392,.011],[.644,1.184,.392,.003]
  ],{axis:[0,0,1]})
  cord(hand,p.ivory,.005,[[-.11,-.044,.083],[-.104,.011,.102],[-.09,.055,.079]])
  batch(g)
}

export function createPlayer(T){
  const kit=tailor(T),{material,group}=kit
  const p={
    black:material(0x171824,.73),ink:material(0x282b3d,.62),
    tab:material(0x483746,.54),thread:material(0x676779,.71),
    trim:material(0xfff4da,.6),ivory:material(0xe5d6b5,.58),stitch:material(0xc1a982,.78),
    gold:material(0xfcc275,.32,.65),orange:material(0xff6b24,.46),glove:material(0xfff9e9,.42)
  }
  const player=group(null,'中分篮球手')
  for(const side of [-1,1])sneaker(kit,player,side,p.ink,p.trim,p.orange,p.gold)
  outfit(kit,player,p)
  arms(kit,player,p)
  ball(T,player,center,radius)
  const head=createHead(T)
  head.scale.setScalar(.8)
  head.position.set(-.061,1.542,.03)
  head.rotation.set(-.034,.011,-.056)
  player.add(head)
  return player
}
