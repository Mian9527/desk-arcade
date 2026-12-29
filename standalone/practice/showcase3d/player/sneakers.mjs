import { interpolate,spow } from './tailor.mjs'

// The insole, quarter panels, laces and toe piping follow the same section profile.
const upper=[
  [-.246,.019,.10,.247],[-.23,.097,.094,.302],[-.178,.154,.09,.348],
  [-.081,.185,.089,.364],[.016,.194,.085,.354],[.11,.204,.086,.315],
  [.191,.211,.093,.255],[.275,.208,.092,.225],[.343,.187,.092,.211],
  [.400,.128,.092,.192],[.424,.058,.096,.168],[.430,.01,.113,.136]
]
function shoeSurface(a,v,offset=0){
  const [z,w,bottom,top]=interpolate(upper,v)
  const y=(bottom+top)*.5
  return [(w+offset)*spow(Math.cos(a),.74),y+((top-bottom)*.5+offset)*spow(Math.sin(a),.74),z]
}

export function sneaker(kit,player,side,ink,trim,orange,gold){
  const {group,material,loft,skin,cord,oval,block,stitch,batch}=kit
  const g=group(player,side<0?'left-sneaker':'right-sneaker',.296*side,0,side<0?.062:-.064)
  g.rotation.y=side*(side<0?.26:.33)
  const upperInk=material(0x2c3144,.63),black=material(0x171824,.68)
  const midsole=material(0xf4ebd7,.67),rubber=material(0x625763,.65)
  function sole(material,rows){
    loft(g,material,rows.map(([y,w,d,z,k=1])=>[y,w,d,0,z,.72,k]),{
      warp:([x,y,z,k],a)=>[x*(1+.098*Math.cos(a)),y+.027*Math.pow(Math.max(0,(z-.28)/.18),2),z,k]
    })
  }
  sole(black,[[0,.188,.337,.09],[.007,.208,.354,.09],[.022,.213,.357,.09],[.039,.214,.356,.09]])
  sole(midsole,[[.026,.211,.354,.09,.73],[.04,.218,.36,.09],[.07,.218,.356,.09],
    [.089,.215,.351,.09,.89],[.101,.207,.349,.09,.78],[.109,.190,.334,.09,.67]])
  sole(ink,[[.067,.218,.356,.09],[.073,.219,.356,.09],[.079,.218,.355,.09]])
  skin(g,upperInk,48,55,(u,v)=>shoeSurface(u*Math.PI*2,v),true,true)
  // Turned leather toe overlay, inset stitching and a soft edge.
  const capAt=u=>.637+.087*Math.sin(u*Math.PI)
  skin(g,ink,32,14,(u,v)=>{
    const a=u*Math.PI,t=capAt(u)
    return shoeSurface(a,t+(1-t)*v,.006)
  })
  const capCurve=t=>Array.from({length:17},(_,i)=>shoeSurface(i*Math.PI/16,capAt(i/16)+t,.008))
  cord(g,black,.005,capCurve(0))
  stitch(g,0x858899,capCurve(.019),.00165,.018)
  // Black high tongue and one gold keeper.
  skin(g,black,14,17,(u,v)=>shoeSurface(Math.PI*(.37+.26*u),.227+v*.47,.009))
  block(g,orange,0,.375,.018,.106,.042,.039,.009,[-.36,0,0])
  block(g,gold,0,.358,.062,.074,.034,.02,.006,[-.5,0,0])
  for(const sign of [-1,1]){
    const sidePanel=(u,v,h)=>{
      const a=sign>0?u*Math.PI*.42:Math.PI-u*Math.PI*.42
      return shoeSurface(a,.063+.073*u+v*(.422-.045*u),h)
    }
    // Heel and quarter, with three layered inset tabs along the outside.
    skin(g,ink,12,24,(u,v)=>sidePanel(sign>0?u:1-u,v,.004))
    const points=Array.from({length:11},(_,i)=>sidePanel(i/10,.974,.006))
    stitch(g,0x77798b,points,.0015,.018)
    for(const [v,mat] of [[.13,orange],[.27,trim]]){
      const slant=(u,t)=>sidePanel(.045+t*.63,v+.148*u+.264*t,.009)
      skin(g,mat,8,6,(u,t)=>slant(sign>0?t:1-t,u))
    }
    const laceAnchor=(i,raise=.01)=>shoeSurface(Math.PI*(sign>0?.34:.66),.398+.087*i,raise)
    const eyeRows=[-.25,0,1,2,3,3.25].map(i=>laceAnchor(i,.006))
    cord(g,black,.023,eyeRows,{sides:12})
    for(let i=0;i<4;i++){
      const [x,y,z]=laceAnchor(i,.021)
      oval(g,i===0?gold:rubber,x,y,z,.022,.01,.021,[.33,0,-sign*.45],14)
    }

  }
  for(let i=0;i<4;i++){
    const path=[]
    for(let j=0;j<=6;j++){
      const a=j/6
      const v=.398+.087*i+.018*(a-.5)*(i%2?1:-1)
      path.push(shoeSurface(Math.PI*(.334+.332*a),v,.027-.006*Math.sin(Math.PI*a)))
    }
    cord(g,trim,.0158,path,{sides:10})
  }
  const rim=Array.from({length:20},(_,i)=>{
    const a=Math.PI*2*i/20
    return [.154*Math.sin(a),.346+.01*Math.cos(a),-.046+.163*Math.cos(a)]
  })
  cord(g,black,.029,rim,{closed:true,sides:12})
  block(g,orange,0,.314,-.228,.066,.122,.038,.012,[.14,0,0])
  block(g,trim,0,.321,-.249,.034,.059,.008,.004,[.14,0,0])
  return batch(g)
}
