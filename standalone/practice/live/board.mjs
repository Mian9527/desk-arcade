// 以地格投影中心对齐每个原生按钮。焦点与按键始终跟随格号，四角沿真实透视边缘绘制。
function place(button,cells,reserved){
  const cell=cells[button.dataset.pos]
  const {pos,x,y,points:[a,b,c,d],face}=cell
  const dx=Math.max(x-a[0],x-d[0],b[0]-x,c[0]-x)
  const dy=Math.max(y-a[1],d[1]-y)
  const left=x-dx,top=y-dy
  Object.assign(button.style,{left:left+'px',top:top+'px',width:2*dx+'px',height:2*dy+'px'})
  const tile=button.querySelector('.tile polygon')
  if(!tile)return
  tile.setAttribute('points',cell.points.map(([u,v])=>(u-left)+','+(v-top)).join(' '))
  if(!face)return
  // 密排时底座会被下一行的立牌遮住。两张脸之间留给名字，左右留给星级和装备。
  const front=cells[pos+8]?.face
  const shift=front?(face[1]+front[1])/2-y:dy*.52
  const captain=button.querySelector('.captag')
  const dense=front||cells[pos-8]?.face
  const side=dense&&!captain&&openSide(pos,cells,reserved)
  if(side)button.dataset.tagSide=side
  const letters=button.querySelector('.tokenName').textContent.length
  const width=b[0]-a[0]
  const size=(side?width*.79:width-6)/(letters+.65+(captain?1.35:0))
  button.style.setProperty('--tag-size',Math.min(dy*(dense?.43:.49),size)+'px')
  button.style.setProperty('--tag-shift',shift+'px')
  button.style.setProperty('--face-at',(face[1]-top)+'px')
}

// 同列挤在一起时，名签优先挂在外侧。不能跨过中线、压住橙格或相邻立牌。
function openSide(pos,cells,reserved){
  const preferred=pos%4<2?-1:1
  for(const direction of [preferred,-preferred]){
    const slot=pos+direction
    if(Math.floor(slot/4)!==Math.floor(pos/4)||reserved.has(slot))continue
    if(cells[slot].face||cells[slot-8]?.face||cells[slot+8]?.face)continue
    reserved.add(slot)
    return direction>0?'right':'left'
  }
}

// 同列立牌的合拍线从侧边绕开脸部。拖动中的试排与正式落子使用相同的投影。
function connect(group,cells){
  const a=cells[group.dataset.a],b=cells[group.dataset.b]
  const column=a.pos%8
  const vertical=column===b.pos%8
  const side=vertical?(column<2?-1:1):Math.sign(b.x-a.x)
  const width=a.points[1][0]-a.points[0][0]
  const shift=(a.points[2][1]-a.points[1][1])*.21
  const x1=a.x+side*.24*width,x2=b.x+(vertical?1:-1)*side*.24*width
  const cx=(a.x+b.x)/2+(vertical?side*.46*width:0),cy=(a.y+b.y)/2-shift
  const path='M'+x1+','+(a.y-shift)+' Q'+(2*cx-(x1+x2)/2)+','+cy+' '+x2+','+(b.y-shift)
  for(const line of group.querySelectorAll('path'))line.setAttribute('d',path)
  const dot=group.querySelector('circle')
  dot.setAttribute('cx',cx)
  dot.setAttribute('cy',cy)
  dot.setAttribute('r',Math.max(3,width*.06))
}

export function projectBoard(cells,host){
  const board=host.parentElement
  const reserved=new Set(Array.from(board.querySelectorAll('.lit'),b=>Number(b.dataset.pos)))
  for(const button of board.querySelectorAll('.cell[data-pos]'))
    place(button,cells,reserved)
  for(const svg of board.querySelectorAll('.links:not(.narrow)')){
    svg.removeAttribute('viewBox')
    for(const group of svg.querySelectorAll('g'))connect(group,cells)
  }
}
