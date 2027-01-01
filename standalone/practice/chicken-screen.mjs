const tau=Math.PI*2,ink='#4a176e',white='#fffef8',gold='#f6c43a',wing='#f0c33a',hair='#161218',bib='#1a1a22',foot='#ff8a2a'

function unit(n){return Math.max(0,Math.min(1,n))}

function oval(c,x,y,rx,ry){c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.closePath()}

function sticker(c){c.fillStyle=white;c.strokeStyle=white;c.lineWidth=.12;c.fill();c.stroke()}

function fillInk(c,color){c.fillStyle=color;c.fill();c.strokeStyle=ink;c.lineWidth=.034;c.stroke()}

function wig(c,y,thick){
  oval(c,-.19,y,.15,.126);if(thick)sticker(c);else fillInk(c,hair)
  oval(c,.19,y,.15,.126);if(thick)sticker(c);else fillInk(c,hair)
  oval(c,-.133,y-.061,.125,.088);if(thick)sticker(c);else fillInk(c,hair)
  oval(c,.133,y-.061,.125,.088);if(thick)sticker(c);else fillInk(c,hair)
}

function wingAt(c,side,open,thick){
  c.save();c.translate(side*.22,.05);c.rotate(-side*open*.87)
  oval(c,side*.14,0,.16,.09);if(thick)sticker(c);else fillInk(c,wing)
  c.restore()
}

function face(c,y,beak){
  oval(c,-.1,y,.046,.051);c.fillStyle='#241830';c.fill()
  oval(c,.1,y,.046,.051);c.fill()
  oval(c,-.075,y-.03,.017,.019);c.fillStyle=white;c.fill()
  oval(c,.125,y-.03,.017,.019);c.fill()
  if(beak){c.beginPath();c.moveTo(-.07,y+.09);c.lineTo(.07,y+.09);c.lineTo(0,y+.17);c.closePath();fillInk(c,foot)}
  else{c.beginPath();c.arc(0,y+.11,.08,.25,Math.PI-.25);c.strokeStyle=ink;c.lineWidth=.032;c.stroke()}
}

export function fringeEgg(c,x,y,z,angle=0){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(z,z);c.lineJoin=c.lineCap='round'
  oval(c,0,.04,.3,.42);sticker(c);wig(c,-.22,true)
  oval(c,0,.04,.3,.42);fillInk(c,white)
  oval(c,-.1,-.1,.07,.12);c.fillStyle='#ffffff';c.fill()
  wig(c,-.22,false)
  oval(c,-.16,-.32,.07,.04);c.fillStyle='#6a6280';c.fill()
  oval(c,.16,-.32,.07,.04);c.fill()
  face(c,.08,false);c.restore()
}

export function bibChick(c,x,y,z,hop=0){
  const open=unit(hop||0)
  c.save();c.translate(x,y);c.scale(z,z);c.lineJoin=c.lineCap='round'
  oval(c,-.11,.43,.09,.05);sticker(c);oval(c,.11,.43,.09,.05);sticker(c)
  wingAt(c,-1,open,true);wingAt(c,1,open,true)
  oval(c,0,.08,.26,.28);sticker(c);oval(c,0,-.115,.3,.253);sticker(c);wig(c,-.3,true)
  oval(c,-.11,.43,.09,.05);fillInk(c,foot);oval(c,.11,.43,.09,.05);fillInk(c,foot)
  wingAt(c,-1,open,false);wingAt(c,1,open,false)
  oval(c,0,.08,.26,.28);fillInk(c,gold);oval(c,0,-.115,.3,.253);fillInk(c,gold)
  oval(c,-.08,-.18,.07,.1);c.fillStyle='#ffe9a0';c.fill()
  c.beginPath();c.moveTo(-.18,.06);c.lineTo(.18,.06);c.lineTo(.16,.32);c.lineTo(-.16,.32);c.closePath();fillInk(c,bib)
  oval(c,-.14,.045,.038,.08);fillInk(c,bib);oval(c,.14,.045,.038,.08);fillInk(c,bib)
  oval(c,-.07,.11,.04,.04);c.fillStyle='#ffd24a';c.fill()
  oval(c,.07,.11,.04,.04);c.fill()
  wig(c,-.3,false)
  oval(c,-.16,-.4,.065,.035);c.fillStyle='#6a6280';c.fill()
  oval(c,.16,-.4,.065,.035);c.fill()
  face(c,-.085,true);c.restore()
}
