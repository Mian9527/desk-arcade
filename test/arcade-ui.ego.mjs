// Run with ego-browser nodejs on an isolated development origin.
// Pass a task-owned page and the hall URL (including the trailing slash).
const games='minesweeper sokoban huarong merge matchthree jigsaw reversi fourline spider freecell zhajinhua douniu pingpong breakout snake'.split(' ');
export async function audit(page,url){
  const errors=[];
  for(const id of games){
    await page.goto(url+id+'/');
    for(const phase of ['home','play']){
      if(phase==='play')await page.evaluate(()=>document.querySelector('#home .primary').click());
      for(const [width,height] of [[1920,1080],[2560,1440],[390,844]]){
        await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width===390});
        const issues=await page.evaluate(phase=>{
          const root=document.getElementById(phase),issues=[];
          if(!root.getClientRects().length)issues.push('missing '+phase);
          if(document.documentElement.scrollWidth>innerWidth+1||root.scrollWidth>root.clientWidth+1)issues.push('overflow');
          for(const el of root.querySelectorAll('[hidden]')){
            if(el.getClientRects().length)issues.push('visible hidden '+(el.id||el.className));
          }
          if(phase==='play' && document.body.classList.contains('merge')){
            const tiles=Array.from(root.querySelectorAll('.tile'),el=>el.getBoundingClientRect());
            if(tiles.length!==16 || tiles.some(t=>Math.abs(t.width-t.height)>1))issues.push('non-square merge cells');
          }
          return issues;
        },phase);
        if(issues.length)errors.push([id,phase,width,issues]);
      }
    }
  }
  await page.cdp('Emulation.clearDeviceMetricsOverride');
  if(errors.length)throw Error(JSON.stringify(errors));
  console.log('15 games × 2 screens × 3 sizes passed');
}

export async function mergeResume(page,url){
  await page.goto(url+'merge/');
  const check=await page.evaluate(()=>{
    const click=id=>document.getElementById(id).click();
    const values=()=>Array.from(document.querySelectorAll('.tile'),el=>Number(el.textContent)).join(',');
    click('start');
    const initial=values();
    for(const key of ['ArrowLeft','ArrowRight']){
      document.body.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
      if(document.getElementById('moves').textContent==='1')break;
    }
    const moved=values();
    click('undo');
    if(values()!==initial)return 'undo';
    if(initial===moved)return 'no movement';
    click('restart');
    const fresh=values();
    click('backHome');
    click('resume');
    if(values()!==fresh)return 'restart restored previous board';
    return 'ok';
  });
  if(check!=='ok')throw Error(check);
  console.log('merge undo and restart resume passed');
}

export async function singleDrag(page,url){
  await page.goto(url+'huarong/');
  const [x,y,w]=await page.evaluate(()=>{
    document.querySelector('#layouts button').click();
    document.querySelector('#start').click();
    const r=document.querySelector('.piece[data-i="8"]').getBoundingClientRect();
    return [r.x+r.width/2,r.y+r.height/2,r.width];
  });
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+w*1.7,y);
  await page.mouse.up();
  const moves=await page.evaluate(()=>document.querySelector('#moves').textContent);
  if(moves!=='1')throw Error('one drag moved '+moves+' steps');
  console.log('one drag moved one step');
}

export async function guides(page,url){
  const failed=[];
  for(const id of games){
    await page.goto(url+id+'/');
    for(const [width,height] of [[1920,1080],[2560,1440],[390,844]]){
      await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,mobile:width===390,deviceScaleFactor:1});
      const issue=await page.evaluate(()=>{
        const btn=document.querySelector('#guideBtn');
        btn.focus();btn.click();
        const d=document.querySelector('dialog:modal');
        if(!d)return 'modal';
        const title=document.querySelector('#home h1').textContent.trim();
        const h=d.querySelector('h2');
        const close=h.querySelector('button[aria-label="关闭"]');
        if(!close||close.offsetWidth<44)return 'close target';
        if(d.scrollWidth>d.clientWidth+1||d.offsetHeight>innerHeight)return 'overflow';
        if(!h.textContent.includes(title))return 'missing game title';
        if(!d.querySelector('li strong'))return 'rule headings';
        return '';
      });
      if(issue)failed.push([id,width,issue]);
      if(width===390)await page.keyboard.press('Escape');
      else await page.evaluate(w=>document.querySelector(w===1920?'#guideClose':'#guideTitle button').click(),width);
      await page.waitForFunction(()=>!document.querySelector('dialog:modal'));
      if(!await page.evaluate(()=>document.activeElement.id==='guideBtn'))failed.push([id,width,'focus']);
    }
  }
  await page.cdp('Emulation.clearDeviceMetricsOverride');
  if(failed.length)throw Error(JSON.stringify(failed.slice(0,4))+' total '+failed.length);
  console.log('45 guide checks passed');
}

export async function warehouse(page,url){
  await page.goto(url+'sokoban/');
  for(const [width,height] of [[1920,1080],[390,844]]){
    await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,mobile:width===390,deviceScaleFactor:1});
    const bad=await page.evaluate(()=>{
      const failures=[];
      for(let i=0;i<40;i++){
        if(i%20===0)document.querySelector(i?'[data-pack="challenge"]':'[data-pack="classic"]').click();
        const b=document.querySelectorAll('#levels button')[i%20];
        b.click();
        if(innerWidth>=768&&innerHeight>=600){
          const chosen=document.querySelectorAll('#levels [aria-pressed=true]');
          if(!document.querySelector('#play').hidden||chosen.length!==1||chosen[0]!==b)
            throw Error('level selection '+i);
          document.querySelector('#start').click();
        }
        if(document.querySelector('#play').hidden||!document.querySelector('#levelName').textContent.startsWith((i+1)+'. '))
          throw Error('incorrect level '+i);
        const board=document.querySelector('#board'),wrap=board.parentElement;
        if(wrap.scrollWidth>wrap.clientWidth+1||board.getBoundingClientRect().bottom>innerHeight)failures.push(b.dataset.level);
        document.querySelector('#backHome').click();
      }
      return failures;
    });
    if(bad.length)throw Error('unreachable warehouse cells at '+width+': '+bad);
  }
  await page.cdp('Emulation.clearDeviceMetricsOverride');
  console.log('all 40 warehouse layouts fit');
}

export async function actions(page,url){
  const errors=[];
  await page.cdp('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
  for(const id of games){
    await page.goto(url);
    const href=await page.evaluate(id=>document.querySelector('a.game.'+id)?.href,id);
    if(href!==url+id+'/')throw Error('wrong lobby target '+id);
    await page.goto(href);
    if(id==='jigsaw'){
      await page.evaluate(()=>document.querySelector('#start').click());
      await page.waitForSelector('#board .piece');
    }
    const result=await page.evaluate(id=>{
      const q=s=>document.querySelector(s),click=s=>q(s).click(),key=key=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
      const assert=(v,msg)=>{if(!v)throw Error(msg)};
      try{
        if(id==='sokoban'){
          click('[data-pack="classic"]');click('#levels button');
          if(q('#start.gdyStart'))click('#start');
        }
        else if(id!=='jigsaw')click('#start');
        assert(!q('#play').hidden,'start');
        switch(id){
          case 'minesweeper':
            click('#board .cell');assert(q('.cell.open')&&!q('.boom'),'first reveal');break;
          case 'sokoban':
            key('ArrowRight');assert(!q('#overlay').hidden&&q('#pushes').textContent==='1','goal');
            click('#next');key('ArrowUp');click('#undo');assert(q('#moves').textContent==='0','undo');break;
          case 'huarong':
            assert(q('#board').querySelectorAll('.piece').length===10,'pieces');break;
          case 'merge':
            click('#guideBtn');key('ArrowLeft');key('ArrowRight');
            assert(q('#moves').textContent==='0','modal moved board');click('#guideClose');break;
          case 'matchthree':
            click('#hint');assert(document.querySelectorAll('.gem.hint').length===2,'valid hint');break;
          case 'jigsaw':
            click('#hintBtn');assert(q('#board.showGhost'),'reference');break;
          case 'reversi':
            click('.cell.legal');assert(document.querySelectorAll('.disc').length===5,'flip');break;
          case 'fourline':
            click('.cell');assert(q('#board .disc.p1'),'drop');break;
          case 'spider':
            click('#stock');assert(q('#deals').textContent==='4','deal');break;
          case 'freecell':
            click('#tableau .col .card:last-child');click('#free .slot');assert(q('#free .card'),'transfer');break;
          case 'zhajinhua':
            click('#actions button');assert(!q('#meSeat').textContent.includes('未看牌'),'reveal');break;
          case 'douniu':
            click('#actions button');assert(q('#actions').textContent.includes('下一局'),'settle');break;
          default:
            click('#again');click('#pause');assert(q('#pause').textContent==='继续','pause');click('#pause');
        }
        click('#restart,#reset');click('#backHome');assert(!q('#home').hidden,'return');
        return '';
      }catch(e){return e.message}
    },id);
    if(result)errors.push([id,result]);
    if(id==='jigsaw'){
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
      if(!await page.evaluate(()=>!document.querySelector('#home').hidden))errors.push([id,'late load reopened board']);
    }
  }
  await page.cdp('Emulation.clearDeviceMetricsOverride');
  if(errors.length)throw Error(JSON.stringify(errors));
  console.log('15 interaction checks passed');
}

export async function firstWin(page,url){
  await page.goto(url+'sokoban/');
  for(const [width,height] of [[390,844],[1920,1080]]){
    await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,mobile:width===390,deviceScaleFactor:1});
    await page.evaluate(()=>{
      document.querySelector('[data-pack="classic"]').click();
      document.querySelector('#levels button').click();
      document.querySelector('#start.gdyStart')?.click();
    });
    await page.keyboard.press('ArrowRight');
    const fits=await page.evaluate(()=>{
      const panel=document.querySelector('#overlay'),rect=panel.getBoundingClientRect();
      return rect.height>0 && [...panel.querySelectorAll('h2,p,button')].every(el=>{
        const r=el.getBoundingClientRect();
        return r.top>=rect.top && r.bottom<=rect.bottom && r.width>0;
      });
    });
    if(!fits)throw Error('win controls clipped at '+width);
    await page.evaluate(()=>document.querySelector('#toLevels').click());
  }
  await page.cdp('Emulation.clearDeviceMetricsOverride');
  console.log('first win fits');
}

export async function playArea(page,url){
  const errors=[];
  for(const id of ['sokoban','zhajinhua']){
    await page.goto(url+id+'/');
    await page.evaluate(id=>{
      if(id==='sokoban'){
        document.querySelector('#levels button').click();
        document.querySelector('#start.gdyStart')?.click();
      }else document.querySelector('#start').click();
    },id);
    for(const [width,height] of [[1920,1080],[2560,1440],[2080,1261],[1366,768],[390,844]]){
      await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width===390});
      const error=await page.evaluate(id=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect();
        if(id==='sokoban'){
          const b=rect('#board');
          if(b.width<Math.min(innerWidth*.8,innerHeight*.86)||b.bottom>innerHeight)return 'board size';
        }else{
          const [l,t,r]=[...document.querySelectorAll('#aiSeats .seat')].map(e=>e.getBoundingClientRect());
          const pot=rect('.potBox'),me=rect('#meSeat');
          for(const seat of document.querySelectorAll('.seat')){
            const box=seat.getBoundingClientRect(),cards=seat.querySelectorAll('.pcard');
            if(cards.length!==3)return 'missing cards';
            for(const card of cards){
              const c=card.getBoundingClientRect();
              if(!c.width||c.left<box.left+2||c.right>box.right-2||c.top<box.top||c.bottom>box.bottom)return 'cards outside seat';
              if(Math.abs(c.height-c.width*17/12)>1)return 'card aspect ratio';
            }
          }
          if(innerWidth>900 && (l.right>pot.left||r.left<pot.right||t.bottom>pot.top||me.top<pot.bottom))return 'pot obstructed';
          if(rect('#actions').bottom>innerHeight||rect('#actions').top<me.bottom-1)return 'actions';
        }
      },id);
      if(error)errors.push([id,width,error]);
    }
  }
  await page.cdp('Emulation.clearDeviceMetricsOverride');
  if(errors.length)throw Error(JSON.stringify(errors));
  console.log('board and seat geometry passed');
}

export async function density(page,url){
  const failures=[];
  for(const id of ['minesweeper','spider']){
    await page.goto(url+id+'/');
    for(const [width,height] of [[1920,1080],[2560,1440],[1366,768]]){
      await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,mobile:false,deviceScaleFactor:1});
      const ok=await page.evaluate(id=>{
        const q=s=>document.querySelector(s);
        if(id==='minesweeper'){
          for(const level of document.querySelectorAll('#levels button')){
            level.click();q('#start').click();
            const b=q('#board').getBoundingClientRect();
            if(b.height<innerHeight*.49||b.bottom>innerHeight||b.width>q('.boardWrap').clientWidth)return false;
            q('#backHome').click();
          }
          q('#levels button').click();
        }else{
          q('#start').click();
          const cards=q('.col').querySelectorAll('.card');
          if(cards[1].offsetTop-cards[0].offsetTop>=cards[0].offsetHeight)return false;
          q('#backHome').click();
        }
        return true;
      },id);
      if(!ok)failures.push([id,width]);
    }
  }
  await page.cdp('Emulation.clearDeviceMetricsOverride');
  if(failures.length)throw Error(JSON.stringify(failures));
  console.log('3 minefield sizes and spider piles passed');
}

const displaySizes = [[1920,1080],[2560,1440],[390,844],[1366,768]];
async function checkLayouts(page, url, games, inspect) {
  const errors = [];
  try {
    for (const id of games) {
      for (const [width,height] of displaySizes) {
        await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,mobile:width===390,deviceScaleFactor:1});
        await page.goto(url+id+'/');
        const problem = await page.evaluate(inspect,id);
        if (problem) errors.push([id,width,problem]);
      }
    }
  } finally {
    await page.cdp('Emulation.clearDeviceMetricsOverride');
  }
  if(errors.length) throw Error(JSON.stringify(errors));
  console.log(games.join(', ')+' layout passed');
}

export async function roundPieces(page,url) {
  await checkLayouts(page,url,['reversi','fourline'],id=>{
    document.querySelector('#start').click();
    document.querySelector(id==='reversi'?'#board .legal':'#board .cell').click();
    const discs = [...document.querySelectorAll('#board .disc')];
    if (!discs.length) return 'missing piece';
    for (const disc of discs) {
      for (const motion of disc.getAnimations()) motion.finish();
      const a=disc.getBoundingClientRect(), b=disc.parentElement.getBoundingClientRect();
      if (Math.abs(a.width-a.height)>1 || a.width<b.width*.75 ||
          Math.abs(a.left+a.right-b.left-b.right)>2 || Math.abs(a.top+a.bottom-b.top-b.bottom)>2)
        return [a.width,a.height];
    }
  });
}

export async function bullTable(page,url) {
  await checkLayouts(page,url,['douniu'],async ()=>{
    const q=s=>document.querySelector(s);
    q('#start').click();
    for(const stage of ['deal','reveal','next']){
      if(stage!=='deal') q('#actions .primary').click();
      const seats=[...document.querySelectorAll('#play .seat')];
      const portraits=new Set();
      for(const seat of seats){
        const avatar=getComputedStyle(seat.querySelector('.name'),'::before');
        if(avatar.backgroundImage==='none'||parseFloat(avatar.width)<24) return 'missing portrait';
        portraits.add(avatar.backgroundPosition);
        const cards=[...seat.querySelectorAll('.pcard')].map(c=>c.getBoundingClientRect());
        const box=seat.getBoundingClientRect();
        if(cards.length!==5||cards[0].left<box.left||cards[4].right>box.right||
           cards.some((c,i)=>c.width<24 || (i && c.left<cards[i-1].right-1))) return stage+' clipped hand';
      }
      if(portraits.size!==4) return 'indistinguishable seats';
      if(document.documentElement.scrollWidth>innerWidth||q('#actions .primary').getBoundingClientRect().bottom>innerHeight)
        return stage+' controls outside viewport';
    }
  });
}

export async function jigsawOverlap(page,url) {
  await page.goto(url+'jigsaw/');
  await page.evaluate(()=>document.querySelector('#start').click());
  await page.waitForSelector('#board .piece');
  // Find a visible patch underneath another canvas's transparent margin.
  const hit=await page.evaluate(()=>{
    const layers=[...document.querySelectorAll('.piece')].reverse().map(el=>{
      const c=el.querySelector('canvas');
      return {id:el.dataset.id,r:c.getBoundingClientRect(),w:c.width,h:c.height,
        pixels:c.getContext('2d').getImageData(0,0,c.width,c.height).data};
    });
    const board=document.querySelector('#board').getBoundingClientRect();
    for(let y=Math.ceil(board.top)+10;y<board.bottom-10;y+=5){
      for(let x=Math.ceil(board.left)+10;x<board.right-10;x+=5){
        let through=false;
        for(const {id,r,w,h,pixels} of layers){
          if(x<r.left||y<r.top||x>=r.right||y>=r.bottom)continue;
          const u=Math.floor((x-r.left)*w/r.width),v=Math.floor((y-r.top)*h/r.height);
          const a=pixels[(v*w+u)*4+3];
          if(!a){through=true;continue;}
          if(through&&a===255&&[3,-3,3*w,-3*w].every(d=>pixels[(v*w+u+d)*4+3]===255))
            return {x,y,id,left:r.left};
          break;
        }
      }
    }
  });
  if(!hit)throw Error('no overlap found');
  await page.mouse.move(hit.x,hit.y);
  await page.mouse.down();
  await page.mouse.move(hit.x+12,hit.y);
  const offset=await page.evaluate(id=>document.querySelector('.piece[data-id="'+id+'"]').getBoundingClientRect().left,hit.id);
  await page.mouse.up();
  if(Math.abs(offset-hit.left-12)>1)throw Error('visible piece '+hit.id+' moved '+(offset-hit.left)+'px instead of 12px');
  console.log('visible puzzle piece follows pointer through transparent margins');
}

export async function jigsawCancel(page,url){
  await page.goto(url+'jigsaw/');
  await page.evaluate(()=>document.querySelector('#start').click());
  await page.waitForSelector('#board .piece');
  const start=await page.evaluate(()=>{
    const b=document.querySelector('#board .piece:last-child').getBoundingClientRect();
    return {x:b.left+b.width/2,y:b.top+b.height/2,id:1};
  });
  const touch=(type,...touchPoints)=>page.cdp('Input.dispatchTouchEvent',{type,touchPoints});
  await touch('touchStart',start);
  await touch('touchMove',{...start,x:start.x-30});
  await touch('touchCancel');
  const result=await page.evaluate(()=>[document.querySelector('#moves').textContent,document.querySelectorAll('.locked,.drag').length]);
  if(result.join()!=='0,0')throw Error('interrupted touch counted or locked: '+result);
  console.log('interrupted touch cancelled');
}

export async function jigsawComplete(page,url) {
  try {
    for(const [width,height] of [[1920,1080],[2560,1440],[390,844]]){
      const mobile=width===390;
      await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,mobile,deviceScaleFactor:1});
      for(const n of [3,4,5]){
        await page.goto(url+'jigsaw/');
        await page.evaluate(n=>{
          document.querySelector('#sizes [data-n="'+n+'"]').click();
          document.querySelector('#start').click();
        },n);
        await page.waitForSelector('#board .piece');
        for(let step=0;step<n*n;step++){
          const {x,y,dx,dy}=await page.evaluate(n=>{
            const board=document.querySelector('#board'), box=board.getBoundingClientRect();
            const piece=[...board.querySelectorAll('.piece:not(.locked)')].at(-1);
            const r=piece.getBoundingClientRect(), id=Number(piece.dataset.id);
            return {x:r.left+r.width/2,y:r.top+r.height/2,
              dx:box.left+board.clientLeft+(id%n+.5)*board.clientWidth/n,
              dy:box.top+board.clientTop+(Math.floor(id/n)+.5)*board.clientHeight/n};
          },n);
          if(mobile){
            const touch=(type,touchPoints)=>page.cdp('Input.dispatchTouchEvent',{type,touchPoints});
            await touch('touchStart',[{x,y}]);
            await touch('touchMove',[{x:dx,y:dy}]);
            await touch('touchEnd',[]);
          }else{
            await page.mouse.move(x,y);
            await page.mouse.down();
            await page.mouse.move(dx,dy);
            await page.mouse.up();
          }
          const placed=await page.evaluate(()=>parseInt(document.querySelector('#placed').textContent,10));
          if(placed!==step+1)throw Error('jigsaw '+width+' '+n+'x'+n+' stuck at '+step);
        }
        if(!await page.evaluate(()=>!document.querySelector('#overlay').hidden))throw Error('missing win');
        console.log('jigsaw complete',width,n);
      }
    }
  }finally{
    await page.cdp('Emulation.clearDeviceMetricsOverride');
  }
}
