// Run in a dedicated ego-browser task on the isolated development server.
// exercise(page, url, 'all', 1920) or pass space-separated game IDs.
export async function exercise(page,url,names='all',width=1920) {
  const height=({1920:1080,2560:1440,390:844})[width];
  const read=sel=>page.evaluate(s=>document.querySelector(s)?.textContent.trim(),sel);
  const count=sel=>page.evaluate(s=>document.querySelectorAll(s).length,sel);
  const point=sel=>page.evaluate(s=>{
    const el=document.querySelector(s);
    if(!el)throw Error('missing '+s);
    const b=el.getBoundingClientRect();
    return [b.x+b.width/2,b.y+b.height/2];
  },sel);
  const click=async sel=>{
    await page.evaluate(s=>{
      const el=document.querySelector(s);
      if(!el)throw Error('missing '+s);
      const r=el.getBoundingClientRect();
      if(r.bottom>innerHeight||r.top<0)el.scrollIntoView({block:'center',behavior:'instant'});
    },sel);
    const [x,y]=await point(sel);
    await tap(x,y);
  };
  const tap=async(x,y)=>{
    if(width===390){
      await page.cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      await page.cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
    }else await page.mouse.click(x,y);
  };
  const key=k=>page.keyboard.press(k);
  const check=(ok,message)=>{if(!ok)throw Error(message)};
  const wait=s=>page.waitForSelector(s,{timeout:25000});
  const drag=async ([x,y],[dx,dy])=>{
    if(width===390){
      await page.cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      // Decelerate like a finger lifting off, so Chromium doesn't treat this as a fling.
      for(let i=1;i<=10;i++){
        const k=(1-i/10)**2;
        await page.cdp('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:dx+(x-dx)*k,y:dy+(y-dy)*k}]});
      }
      await page.cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else{
      await page.mouse.move(x,y);await page.mouse.down();
      try{await page.mouse.move(dx,dy)}finally{await page.mouse.up()}
    }
  };
  const double=async sel=>{
    const [x,y]=await point(sel);
    for(const clickCount of [1,2])for(const type of ['mousePressed','mouseReleased'])
      await page.cdp('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount});
  };
  const tests={
    async minesweeper(){
      await click('#flagMode');await click('.cell');
      check(await count('.flag')===1&&await read('#mineCount')==='9','flag');
      await click('.cell');await click('#flagMode');
      check(!await count('.flag'),'unflag');
      await click('.cell');
      check(await count('.cell.open')>0&&!await count('.boom'),'first safe reveal');
      await click('#restart');
      check(!await count('.cell.open'),'reset');
    },
    async sokoban(){
      if(width===390)await click('[data-dir="right"]');else await key('ArrowRight');
      check(await count('#overlay:not([hidden])')&&await read('#pushes')==='1','first win');
      await click('#next');
      if(width===390)await click('[data-dir="up"]');else await key('ArrowUp');
      check(+await read('#moves')>0,'second level move');
      await click('#undo');
      check(await read('#moves')==='0','undo');
    },
    async huarong(){
      const [x,y]=await point('.piece[data-i="8"]');
      const distance=await page.evaluate(()=>document.querySelector('#board').clientWidth/4);
      await drag([x,y],[x+distance,y]);
      check(await read('#moves')==='1','slide');
      await click('#undo');
      check(await read('#moves')==='0','undo');
      await click('.piece[data-i="8"]');await key('ArrowRight');
      check(await read('#moves')==='1','keyboard');
    },
    async merge(){
      const grid=()=>page.evaluate(()=>Array.from(document.querySelectorAll('.tile'),el=>el.textContent).join(','));
      const initial=await grid();
      const [x,y]=await point('#board');
      for(const dx of [-90,90]){
        await drag([x,y],[x+dx,y]);
        if(+await read('#moves'))break;
      }
      check(await grid()!==initial&&await read('#moves')==='1','swipe');
      await click('#undo');check(await grid()===initial,'restore board');
      for(const k of ['ArrowDown','ArrowLeft','ArrowUp','ArrowRight'])await key(k);
      const played=await grid();
      await click('#backHome');await click('#resume');
      check(played===await grid()&&played!==initial,'resume');
    },
    async matchthree(){
      for(let i=1;i<=3;i++){
        if(await count('#overlay:not([hidden])'))await click('#restart');
        const before=+await read('#moves');
        await click('#hint');
        const [a,b]=await page.evaluate(()=>Array.from(document.querySelectorAll('.gem.hint'),g=>'.gem[data-i="'+g.dataset.i+'"]'));
        if(i===2){await click(a);await click(b)}
        else await drag(await point(a),await point(b));
        check(+await read('#score')>0&&+await read('#moves')===before-1,'swap '+i);
      }
    },
    async fourline(){
      const drop=c=>click('.cell[data-c="'+c+'"]');
      await drop(2);await click('#undo');
      check(!await count('.disc'),'undo');
      for(const c of [0,1,0,1,0,1,0])await drop(c);
      check(await count('.cell.win')===4&&await count('#overlay:not([hidden])'),'four connected');
      await click('#again');check(!await count('.disc'),'rematch');
    },
    async reversi(){
      await click('.cell.legal');
      check(await count('.disc.b')===4,'flip');
      await click('#undo');check(await count('.disc')===4,'undo');
      for(let i=0;i<60&&await count('.cell.legal');i++)await click('.cell.legal');
      check(await count('#overlay:not([hidden])'),'game end');
      await click('#again');check(await count('.disc')===4,'rematch');
    },
    async douniu(){
      for(let i=1;i<=4;i++){
        const before=await read('#bankerName');
        if(i>1)await click('#actions button:nth-of-type(3)');
        await click('#actions .primary');
        check(await count('.results span')===3&&await count('.seat .hand')===4,'settlement');
        await click('#actions .primary');
        check(+await read('#handNo')===i+1&&await read('#bankerName')!==before,'banker rotation');
      }
    },
    async zhajinhua(){
      await click('#actions button');
      check(!(await read('#meSeat')).includes('未看牌'),'look');
      await click('#actions button');
      check(+await read('#pot')>4,'call');
      await page.waitForFunction(()=>!document.querySelector('#overlay').hidden||document.querySelector('#actions').textContent.includes('弃牌'),undefined,{timeout:8000});
      if(await count('#overlay[hidden]'))await click('#actions button:last-child');
      await wait('#overlay:not([hidden])');await click('#nextHand');
      check(await read('#handNo')==='2','next hand');
    },
    async pingpong(){
      const [x,y]=await point('#canvas');
      await tap(x-110,y-70);
      check(await count('#overlay[hidden]'),'table click did not serve');
      await click('#pause');await click('#again');
      check(await count('#overlay[hidden]'),'resume');
      if(width===390)await drag([x,y],[x,y-84]);else await page.mouse.move(x,y-210);
      await wait('#overlay:not([hidden])');
      check(+await read('#score1') + +await read('#score2')===1,'point');
      await click('#again');
      check(await count('#overlay[hidden]'),'second serve');
    },
    async breakout(){
      const [x,y]=await point('#canvas');
      await tap(x-110,y-70);
      check(await count('#overlay[hidden]'),'table click did not launch');
      if(width===390)await drag([x,y],[x-80,y]);else await page.mouse.move(x-200,y);
      await page.waitForFunction(()=>+document.querySelector('#score').textContent>0,undefined,{timeout:6000});
      await click('#pause');const score=await read('#score');
      await click('#again');
      check(await count('#overlay[hidden]')&&await read('#score')===score,'resume');
    },
    async freecell(){
      const top='#tableau .col .card:last-child';
      await click(top);await click('#free .slot');
      check(await count('#free .card')===1,'free cell transfer');
      await click('#undo');
      check(!await count('#free .card'),'undo');
      if(width===390){
        await click(top);await click('#free .slot:nth-child(2)');
      }else await double(top);
      check(+await read('#moves')>0,'double click top card');
    },
    async spider(){
      await click('#stock');
      check(await read('#deals')==='4','stock');
      await click('#undo');
      check(await read('#deals')==='5','undo deal');
      for(let i=0;i<6;i++){
        await click('#hint');
        if(await count('.card.sel'))break;
        await click('#stock');
      }
      check(await count('.card.sel')>0,'no available move');
      const before=+await read('#moves');
      const source=await page.evaluate(()=>{
        const c=document.querySelector('.card.sel');
        return '.card[data-col="'+c.dataset.col+'"][data-idx="'+c.dataset.idx+'"]';
      });
      if(width===390)await click('.col.drop');
      else{
        await click(source);
        await double(source);
      }
      check(+await read('#moves')===before+1,'double click move');
    },
    async snake(){
      const headRow=()=>page.evaluate(()=>{
        const c=document.querySelector('#canvas'),g=c.getContext('2d');
        for(let y=0;y<20;y++)for(let x=0;x<20;x++){
          const [r,gold]=g.getImageData(x*24+12,y*24+12,1,1).data;
          if(r===255&&gold===201)return y;
        }
      });
      const start=await headRow();
      if(width===390)await click('[data-dir="up"]');else await key('ArrowUp');
      await page.waitForFunction(()=>{
        const ctx=document.querySelector('#canvas').getContext('2d');
        for(let y=12;y<228;y+=24)for(let x=12;x<480;x+=24){
          const [red,green]=ctx.getImageData(x,y,1,1).data;
          if(red===255&&green===201)return true;
        }
        return false;
      },undefined,{timeout:4000});
      await click('#pause');
      check(await read('#again')==='继续','pause');
      await click('#again');
      check(await count('#overlay[hidden]'),'continue returned to start');
      check(await headRow()<start,'continue reset the snake');
      if(width===390)await click('[data-dir="left"]');else await key('ArrowLeft');
      await wait('#overlay:not([hidden])');
      check(await read('#again')==='再来一局','collision');
      await click('#again');
    },
  };
  const failures=[];
  await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,mobile:width===390,deviceScaleFactor:1});
  await page.cdp('Emulation.setTouchEmulationEnabled',{enabled:width===390});
  try{
    for(const id of names==='all'?Object.keys(tests):names.split(' ')){
      try{
        await page.goto(url+id+'/');
        await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.animationName==='menu-arrive').map(a=>a.finished)));
        if(['reversi','fourline'].includes(id))await click('[data-mode="two"]');
        if(id==='freecell')await page.fill('#seedInput','1');
        if(id==='minesweeper')await click('#levels button');
        if(id==='huarong')await click('#layouts button');
        if(id==='sokoban'){
          if(await count('[data-choice="classic"]'))await click('[data-choice="classic"]');
          else await click('[data-pack="classic"]');
          await click('#levels button');
          if(await count('#start.gdyStart')){
            check(await count('#play[hidden]'),'selection must not start play');
            await click('#start');
          }
        }else await click('#start');
        check(await count('#play:not([hidden])'),'start');
        await tests[id]();
        await click('#restart,#reset');
        await click('#backHome');
        check(await count('#home:not([hidden])'),'return');
        console.log('PASS',id,width);
      }catch(e){failures.push([id,e.message.slice(0,110)])}
    }
  }finally{
    await page.cdp('Emulation.setTouchEmulationEnabled',{enabled:false});
    await page.cdp('Emulation.clearDeviceMetricsOverride');
  }
  if(failures.length)throw Error(JSON.stringify(failures));
}
