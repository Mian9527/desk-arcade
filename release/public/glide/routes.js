'use strict';

// Long-distance charts. The first circuit still uses the introductory course.
// Everything after it is indexed by seed, valley and the chosen pass. No RNG
// cursor, previous route or elapsed time is needed to resume or look ahead.
(function (root) {
  function routeBook({noise, clamp, gates, spacing}) {
    // Each figure starts and ends on the centreline. The bends between its
    // waypoints can be flown in either direction and stretched in z.
    const figures = [
      ['大回转', [31,60,79,65,31,0], [-8,-22,-33,-16,9,0]],
      ['蛇形弯', [37,51,9,-39,-35,0], [11,6,-10,-11,8,0]],
      ['双峰线', [23,36,13,-14,-15,0], [25,41,4,-19,14,0]],
      ['俯冲谷', [13,29,36,7,-16,0], [15,27,-8,-39,-30,0]],
      ['云梯线', [-9,-31,-26,5,23,0], [-29,-33,-12,17,41,0]],
      ['回旋湾', [33,56,53,27,-8,0], [23,23,-2,-31,-27,0]],
      ['折返坡', [38,16,-25,-45,-2,0], [-8,-20,-4,24,31,0]],
      ['掠海线', [-26,-12,25,58,39,0], [-18,-35,-39,-36,-20,0]],
      ['高台线', [14,48,26,-16,-34,0], [22,37,39,34,27,0]],
      ['剪刀弯', [-35,-2,41,5,-38,0], [18,13,-18,-13,10,0]]
    ];
    const weathers = ['轻风','阵风','波流','尾风'];
    function mix(a,b) {
      return (Math.imul(a,0x5851f42d) ^ Math.imul(b,0x9e3779b1)) >>> 0;
    }
    const pick = (k,n) => Math.floor(noise(k)*n);
    function shuffle(list,key) {
      for(let i=list.length-1;i>0;i--) {
        const j=pick(key+i,i+1);
        [list[i],list[j]]=[list[j],list[i]];
      }
      return list;
    }
    // A shuffled bag with a preselected first entry and a different last
    // entry from the next bag's first. This also works with random access.
    function deal(key,index,count,first=0) {
      const group=Math.floor(index/count), place=index%count;
      const begin=n=>n ? pick(mix(key,n),count) : first;
      const head=begin(group);
      if(!place) return head;
      const deck=shuffle(Array.from({length:count},(_,i)=>i).filter(i=>i!==head),
        mix(key^0x45d9f3b,group));
      if(deck.at(-1)===begin(group+1)) {
        [deck[0],deck[count-2]]=[deck[count-2],deck[0]];
      }
      return deck[place-1];
    }
    function schedule(seed,n) {
      // Successive summits are four to eight valleys apart. Always give the
      // pilot a recovery valley, even after flying for many circuits.
      const summit=k=>7+6*k+pick(mix(seed^67,k),3);
      let k=Math.floor((n-7)/6);
      if(k<0 || n>summit(k)) k++;
      const start=k ? summit(k-1)+1 : 4, end=summit(k);
      const crest=n===end, rest=k>0 && n===start;
      const ramp=(n-start)/(end-start);
      const stage=rest?'休整':crest?'冲顶':ramp>=.55?'爬坡':'巡航';
      const base=1-Math.exp(-(n-4)/17);
      const pressure=rest?.065+.29*base:.2+.39*base+.41*ramp;
      return {stage,pressure,rest,crest,toSummit:end-n};
    }
    function design(seed,n,route) {
      const ridge=route==='ridge', index=n-4;
      const {stage,pressure:p,rest,crest,toSummit}=schedule(seed,n);
      const shared=mix(seed,n), key=mix(shared,ridge?31:71);
      const region=deal(seed^0x68c1,index,4);
      const weather=rest?0:deal(seed^(ridge?548:362),index,4,ridge?1:3);
      // Pair neighbouring cards in a ten-figure bag. Even a pilot alternating
      // between lines sees a new lead figure at every pass within a bag.
      const lead=deal(seed^0x52c8,2*index+Number(ridge),figures.length,pick(seed+74,figures.length));
      const other=shuffle(figures.map((_,i)=>i).filter(i=>i!==lead),key+22);
      const order=[lead,other[0],other[1]];
      const spans=shuffle(noise(key+9)<.2?[6,6,6]:[5,6,7],key+10);
      // Enter on the same side as the pass just crossed. Shift the junctions
      // of the three figures so the route does not recenter every six gates.
      const offset=n>=7?(ridge?1:-1)*(5+noise(key+35)*21):0;
      const entrance=n>=7?(ridge?62:75)+noise(key+36)*17:78;
      const delayed=n>=8 && !rest && noise(key+37)<.36;
      const points=[{x:offset,y:entrance,type:delayed?'blue':'lift'}];
      let lastY=entrance, lastX=offset;
      for(let part=0;part<3;part++) {
        const [,xs,ys]=figures[order[part]];
        const size=spans[part], k=key+part*71;
        const scale=(ridge?.94:.82)+p*.19+noise(k+7)*.13;
        const sign=noise(k+14)<.5?-1:1;
        const endX=(noise(k+18)*2-1)*(part===2?6:28);
        const endY=part===2?65+noise(k+15)*16:60+noise(k+15)*33;
        const reverse=noise(k+16)<.5;
        for(let u=1;u<=size;u++) {
          const t=u/size, q=(reverse?1-t:t)*6;
          const a=Math.floor(q), f=q-a;
          const sample=arr=>(arr[a-1]||0)*(1-f)+(arr[a]||0)*f;
          points.push({
            x:lastX+(endX-lastX)*t+sign*scale*sample(xs),
            y:lastY+(endY-lastY)*t+scale*sample(ys),
            type:'blue'
          });
        }
        lastY=endY;lastX=endX;
      }
      points.push({x:0,y:72,type:'pass'});
      // Later mountain passes can offer a half-roll on one of the two
      // routes. Each coloured lane stays continuous as the pair swaps sides.
      const offer=n>=10 && !rest && (crest || noise(shared+46)<.44);
      const braid=offer && (noise(shared+47)<.66)===ridge ? pick(key+48,2) : -1;
      const priority=braid>=0 ? braid : pick(key+96,2);
      const splits=[3+pick(key+90,4),11+pick(key+91,5)];
      for(const [side,at] of splits.entries()) {
        const k=key+side*47;
        const turn=side===braid;
        const long=turn && n>=17 && at<15 && noise(k+92)<.5;
        const size=turn?(long?4:3):rest?2:1+pick(k+94,n<7?2:3);
        const sign=noise(k+95)<.5?-1:1;
        // Diagonal and vertical pairs become available after the first lap.
        // In a stacked pair, the lower green gate lifts towards the rejoin.
        const tilt=rest?0:pick(k+97,n<6?2:n<10?3:4);
        const fixed=[[24,5],[22,-12],[16,-19],[3,-25]][tilt];
        const arc=long?[[24,3],[12,21],[-12,21],[-24,3]]:[[25,3],[0,25],[-25,3]];
        const flip=n>=20 && noise(k+93)<.5?1:-1;
        for(let j=at;j<at+size;j++) {
          const [dx,dy]=turn?arc[j-at]:fixed;
          Object.assign(points[j],{type:'split',dx:sign*dx,dy:turn?flip*dy:dy,turn});
        }
        if(!rest && (side===priority || crest || (n>=16 && noise(key+88)<p*.48))) {
          const begin=at-(size>=3?0:1);
          const gold=noise(k+99)<(ridge?.72:.42);
          for(let j=0;j<3;j++) {
            points[begin+j].link=j+1;
            points[begin+j].gold=gold;
          }
        }
      }
      // Choose supplies at the foot of climbs. No more than five crossings
      // between green opportunities, even when both splits are very short.
      const open=()=>points.map((v,j)=>v.type==='blue'?j:0).filter(Boolean);
      const up=j=>points[j+1].y-points[j].y+34*noise(key+j+132);
      const byClimb=(a,b)=>up(b)-up(a);
      let supply=delayed ? 1+pick(key+125,2) : 0;
      points[supply].type='lift';
      for(let j=1;j<gates;j++) {
        if(points[j].type==='split'||j===gates-1) supply=j;
        else if(j-supply>=5) {
          supply=[j-2,j-1,j].sort(byClimb)[0];
          points[supply].type='lift';
        }
      }
      const need=(rest?5:ridge?3:4)-points.filter(v=>v.type==='lift').length;
      for(const j of open().sort(byClimb).slice(0,Math.max(0,need))) points[j].type='lift';
      for(const j of shuffle(open(),key+164).slice(0,ridge?3:2)) points[j].type='gold';
      if(ridge) {
        const count=rest?1:2+Math.round(2*p);
        for(const j of shuffle(open(),key+223).slice(0,count)) {
          const steep=[j-1,j+1].some(i=>Math.abs(points[i].dy||0)>=19);
          const track=n<7||steep?0:pick(key+230+j,n<11?2:3);
          const amp=5.5+p*3;
          points[j].type='kite';
          points[j].motion={amp:track===1?0:amp,vertical:track?amp*.74:0,
            phase:noise(key+j+250)*6.28, rate:.72+noise(key+j+270)*.34+p*.19};
        }
      }
      // Reserve room for both lanes on entry and exit, and for a kite at
      // either end of its travel. Bound both directions to protect the join.
      function margin(a,b,axis) {
        const vertical=axis==='y';
        const drift=q=>vertical?q.motion?.vertical||0:q.motion?.amp||0;
        return Math.abs(((vertical?a.dy:a.dx)||0)-((vertical?b.dy:b.dx)||0))+drift(a)+drift(b);
      }
      function constrain(axis,limit) {
        const ranges=[[points[0][axis],points[0][axis]]];
        function reach(prev,q) {
          const up=limit-margin(q,prev,axis);
          let down=up;
          if(axis==='y' && (prev.type==='lift'||prev.type==='split')) {
            // A thermal adds 1.1 seconds of upward velocity. Keep the next
            // target within diving reach even on the green side of a split.
            const shift=prev.type==='lift'?-Math.abs(q.dy||0):(q.dy||0)-(prev.dy||0);
            const afterLift=18+3*p+shift-(q.motion?.vertical||0);
            down=Math.max(-up,Math.min(down,afterLift));
          }
          return {up,down};
        }
        for(let j=1;j<gates-1;j++) {
          const q=points[j], {up,down}=reach(points[j-1],q);
          const d=Math.abs(q.dy||0)+(q.motion?.vertical||0);
          const [lo,hi]=axis==='y'?[30+d,131-d]:[-100,100];
          const [prevLo,prevHi]=ranges[j-1];
          ranges.push([Math.max(lo,prevLo-down),Math.min(hi,prevHi+up)]);
        }
        for(let j=gates-2;j>0;j--) {
          const q=points[j], next=points[j+1], {up,down}=reach(q,next);
          const [lo,hi]=ranges[j];
          q[axis]=clamp(q[axis],Math.max(lo,next[axis]-up),Math.min(hi,next[axis]+down)) || 0;
        }
      }
      constrain('x',(ridge?41:36)+p*5);
      constrain('y',(ridge?29:26)+p*4);

      // Longer approaches at sharp turns, shorter ones on straights. Round
      // cumulative distance so the final gate stays exactly on the pass.
      const beats=points.map((q,j)=>{
        if(!j) return .55;
        const prev=points[j-1];
        const bend=Math.max((Math.abs(q.x-prev.x)+margin(q,prev,'x'))/46,
          (Math.abs(q.y-prev.y)+margin(q,prev,'y'))/33);
        return bend*.8+noise(key+300+j)*.35;
      });
      const mean=beats.reduce((a,b)=>a+b)/gates;
      const extent=Math.max(.53,...beats.map(v=>Math.abs(v-mean)));
      const radius=(ridge?14.65:18.15)-p*(ridge?3.5:3.7)+(rest?1:0);
      let z=40+n*gates*spacing;
      const layout=points.map((q,j)=>{
        z+=spacing+22*(beats[j]-mean)/extent;
        const g={i:n*gates+j,z:Math.round(z),holes:[]};
        const add=(x,y,type,r)=>{
          const h={x,y,type,r};
          if(q.link && (q.type!=='split'||q.gold===(type==='gold'))) h.mark=true;
          g.holes.push(h);
        };
        if(q.link)g.link=q.link;
        if(q.type==='pass') {
          g.choice=true;
          add(-30,78,'lift',21);add(30,66,'gold',18);
        } else if(q.type==='split') {
          if(q.turn)g.turn=true;
          add(q.x-q.dx,q.y+q.dy,'lift',radius+2);
          add(q.x+q.dx,q.y-q.dy,'gold',radius-2);
        } else {
          if(q.motion)g.drift={x:q.x,y:q.y,...q.motion};
          add(q.x,q.y,q.type,radius);
        }
        return g;
      });
      const kinds=rest?[1,3,4,5]:ridge?[1,2,3,4,5,6,7,8,9]:[1,2,3,4,5,6,7,9];
      const kind=kinds[deal(seed^0x9462,index,kinds.length,pick(seed+134,kinds.length))];
      // Preview the actual post-constraint centreline, including the unequal
      // distances between gates. Windborne openings use their resting height.
      const profile=layout.map((g,j)=>[(g.z-40-n*gates*spacing)/(gates*spacing),points[j].y]);
      return {seed,n,route,layout,kind,info:{name:figures[lead][0],stage,region,pressure:p,toSummit,
        weather:weathers[weather], braid:braid>=0, links:points.filter(q=>q.link===1).length,profile},
        weather, phase:noise(key+328)*6.28};
    }
    // Rendering, flight prediction and the save validator ask for the same
    // chart repeatedly. Only keep a few neighbours and forecasts in memory.
    const recent=[];
    let last;
    return function get(seed,n,route) {
      if(last && last.seed===seed && last.n===n && last.route===route) return last;
      last=recent.find(c=>c.seed===seed && c.n===n && c.route===route);
      if(!last) {
        last=design(seed,n,route);
        if(recent.length===6) recent.shift();
        recent.push(last);
      }
      return last;
    };
  }
  if(typeof module==='object' && module.exports)module.exports=routeBook;
  else root.GlideRoutes=routeBook;
})(globalThis);
