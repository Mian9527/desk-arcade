'use strict';
window.FableArt=(()=>{
  let serial=0;
  const path=(d,c,s=3)=>`<path d="${d}" fill="${c}" stroke-width="${s}"/>`;
  const group=(c,body,t='')=>`<g class="${c}" transform="${t}">${body}</g>`;
  const oval=(x,y,rx,ry,color,s=0)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}" stroke-width="${s}"/>`;
  const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  const gold='#ffcc59', milk='#fff7cf', ink='#132f42';
  const colors=[['#137076','#58dab2'],['#1f4686','#67e2fa'],['#b93937','#ff9946'],
    ['#295841','#abd749'],['#234789','#68dae8'],['#6e3344','#eb6640'],
    ['#133843','#39b69d'],['#962241','#ff7132'],['#382e78','#7ee2f9']];
  function animal(id,evo=0){
    const [dark,light]=colors[id],prefix='fur'+(++serial),fur='url(#'+prefix+')';
    const p=(d,c=fur,s)=>path(d,c,s);
    const eye=(x,y,a=0,r=1)=>group('',oval(0,0,10,14,ink)+p('M-8 2Q1 15 9 -1Q4 19 -6 10Z',gold,0)+oval(3,-6,4,4,'white'),`translate(${x} ${y}) rotate(${a}) scale(${r})`);
    const gem=(x,y,r=1)=>group('',p('M0 -13L9 0 0 14 -9 0Z',gold,1.8)+p('M0 -8L4 0 0 6 -5 0Z',milk,0),`translate(${x} ${y}) scale(${r})`);
    const crest=p('M52 83L14 34 61 48 52 11 94 42 113 16 123 65Z',gold)+p('M64 61L42 48 71 56 66 33 96 58Z',evo===1?'#ed5541':'#47e4df',0);
    let behind='',body='',detail='',moving='';
    if(id===0){
      moving=p('M65 126Q9 118 23 42Q29 81 64 77L46 60Q106 69 81 118Z')+p('M65 121Q43 111 34 85L58 96 52 86 79 112',milk,0);
      behind=p('M60 125L57 167 71 167 98 117M118 116L110 168 124 168 147 123',dark);
      body=p('M137 78Q119 108 77 98Q32 107 68 145L79 177 95 177 91 143 133 146 144 177 161 177 154 139Q181 123 168 85Z',milk)+p('M60 128Q72 137 101 121L93 132Q147 127 141 90L85 98Q55 95 60 128Z',fur,0)
        +p('M133 69Q120 51 77 47Q89 88 137 86M165 62L192 38Q205 67 175 80Z')
        +p('M134 64Q132 45 110 39L91 16 114 25 122 8 125 33 143 44 156 18 148 63M167 53L165 11 179 33 201 19 173 59',gold)
        +p('M128 66Q151 38 184 66L205 91Q209 113 163 111L145 125 145 111 118 119 129 99 109 100Z',milk)
        +p('M108 93L138 73 134 95 120 106 128 95Z',dark,0)+eye(166,83,-16)+oval(200,93,6,4,ink)+gem(146,64,.7);
      detail=p('M130 120L164 110 167 119 131 129Z','#e35736',1)+gem(159,133,.9)+oval(85,113,5,5,milk)+oval(96,108,3,3,milk);
    }else if(id===1){
      behind=p('M115 112Q110 28 178 15L175 49 200 38 179 103');
      moving=p('M100 101Q35 166 21 92L8 106Q5 58 48 41Q21 115 100 88Z');
      body=p('M59 104Q128 47 169 79L200 65 196 84 221 90Q199 144 100 128Z')+p('M100 118Q159 127 211 103Q188 147 100 128',milk,1)+eye(176,99,25,.83)+gem(149,82,.65);
      detail=group('fin',p('M143 108Q80 79 44 173L80 150 67 177Q146 161 149 118')+p('M70 151L120 114 91 146 137 122Q128 145 95 158Z',light,0)+gem(100,127,.7));
    }else if(id===2){
      moving=p('M101 136Q10 167 16 67L32 90Q18 56 46 19Q41 39 78 59L75 32Q132 66 83 115Z')+p('M61 126Q29 120 31 92L53 104 44 63 82 86 82 73Q107 94 61 126',gold,0);
      body=p('M75 153Q46 109 112 113L142 88 173 112 160 154 178 168 143 170 130 141 103 151 118 170H63Z')+p('M135 65L103 24Q151 29 159 56L189 19 189 81 216 100Q191 139 137 123L110 138 118 119 90 115 116 92Z')
        +p('M108 112L146 110 138 98 168 109 210 98Q189 132 153 125L125 141 131 123Z',milk,1)+p('M99 49L143 70 129 76Z',gold,0)+eye(171,89,-23)+oval(212,100,6,5,ink);
      detail=gem(148,78,.62)+p('M74 153Q78 133 110 139L103 150',dark,0);
    }else if(id===3){
      behind=p('M85 141L62 174 105 170 122 154 158 173 182 167 157 136Z',gold);
      body=p('M76 61L47 23 111 49 143 45 191 16 180 70Q227 157 139 159Q41 161 76 61Z')
        +p('M80 65Q117 52 139 83Q151 60 183 61Q212 106 145 137Q87 123 80 65Z',milk)
        +eye(119,92,-14,1.22)+eye(167,90,9)+p('M133 109L144 101 155 107 146 122Z',gold)
        +p('M107 52Q94 34 66 31Q112 4 130 31L162 10Q163 45 123 65Z',light)+gem(130,47,.66);
      moving=p('M102 100Q75 73 32 109L60 113 28 137 55 137 38 156Q98 156 102 100Z')+p('M52 143L87 113Q84 134 52 143',gold,0);
    }else if(id===4){
      moving=p('M85 160Q21 181 11 116Q12 79 44 72Q15 133 88 117Z');
      body=p('M62 119Q86 90 156 114L177 140 192 169 155 165 139 144 99 149 80 172 53 168Z')
        +p('M53 128Q44 75 105 67L144 84 151 121Z',dark)
        +p('M44 119L46 79 72 92 72 54 97 76 119 41 129 104Z',light)
        +p('M137 85L110 36 141 61 156 20 171 59 209 39 193 95Z','#f7958b')
        +p('M114 112Q111 65 161 67Q207 68 214 105Q207 143 139 136Z')
        +p('M117 116Q166 126 213 106Q202 145 139 136Z',milk,1)+eye(154,99,5)+eye(195,96,4,.65)+gem(175,79,.6);
      detail=oval(134,105,9,4,'#ffae90')+oval(80,141,5,4,light);
    }else if(id===5){
      moving=p('M68 119L26 105 15 61 47 80 43 59Q75 75 68 119Z',gold);
      body=p('M51 112Q49 61 110 60L159 78 175 133 186 167H145L130 147 95 145 87 170 48 167Z',dark)
        +p('M48 114L27 74 53 77 55 38 84 59 104 31 121 63 144 53 133 105 89 132Z')
        +p('M132 73L110 46 155 58 182 83 219 107 203 137 158 147 125 130 108 91Z')
        +p('M171 98Q207 82 216 30L222 87 205 109Z',milk)+p('M140 89L171 95 149 111Z',ink)+oval(154,100,5,4,gold)+oval(197,122,5,4,ink)
        +p('M56 88L68 102 91 78 87 100 109 86 84 119Z',gold,0);
      detail=gem(122,75,.8);
    }else if(id===6){
      moving=p('M61 108Q35 98 16 130L43 122 22 149 74 140Z');
      body=p('M49 118L38 167 74 171 91 147 125 148 126 175 164 170 166 131',dark)
        +p('M28 127Q32 40 105 53Q168 55 173 115L130 137Z')
        +p('M79 87L75 51 52 33 88 40 108 12 104 47 142 21 130 65 159 64 115 99Z',gold)
        +p('M27 76Q3 49 41 46Q21 16 78 23Q84 1 123 15Q162 -2 174 27Q196 32 186 57L135 48 100 24 74 63Z')
        +p('M127 105L116 71 151 89 181 65 173 91Q224 92 225 125L201 144 176 139 156 157 158 130 124 140Z')
        +p('M148 94L173 113 191 98 167 125Z',ink)+oval(171,112,6,4,gold)+gem(102,114,1.1)+gem(69,107,.7);
    }else if(id===7){
      moving=p('M135 123Q19 119 14 12L55 44 54 19 96 49 99 21 152 90Z')
        +p('M24 34L104 96 72 58 130 103 88 98Z',gold,0);
      behind=p('M137 132L73 180 78 153 14 169 48 139 15 139 107 108Z');
      body=p('M89 137L122 97 115 73 139 87 142 52 104 14 166 39 188 21 182 55 205 89 171 123 172 167 149 155 140 179 113 134Z')
        +p('M154 85L190 72 223 91 209 111 201 97 176 105Z',gold)
        +p('M134 48L165 62 184 52 168 80Z',ink)+oval(164,66,6,6,gold)
        +p('M96 135L142 111 153 127 167 108 151 151 137 127Z',milk,0)+gem(150,98,1);
    }else{
      behind=oval(126,92,77,77,'none',2)+oval(126,92,70,70,'none',1);
      moving=p('M125 176Q5 186 25 72L8 85 19 29 54 61 32 63Q50 149 152 134Z')+p('M32 84Q60 135 106 136L119 154Q51 151 32 84',light,0);
      body=p('M69 163C157 152 92 132 101 84L72 51 106 54 88 17 133 45 156 7 165 55 201 29 186 73 224 97 175 120 150 103Q191 180 69 163Z')
        +p('M151 104Q194 184 84 163Q156 163 135 109Z',milk,1)
        +p('M116 61L159 86 196 60 176 95 149 96Z',ink)+oval(160,84,7,6,light)+gem(143,62,1.2)
        +p('M115 81L68 75 108 103 73 111 131 121Z',light)+p('M198 95Q250 138 183 169Q238 136 193 101',gold,0);
    }
    return `<svg class="beast b${id}" aria-hidden="true" viewBox="0 0 240 192"><defs><linearGradient id="${prefix}" x2=".35" y2="1"><stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
    <g stroke="${ink}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${behind}${evo?crest:''}${id!==3?group('tail',moving):''}${body}${id===3?group('fin',moving):''}${detail}${evo?gem(51,72,.83):''}</g></svg>`;
  }

  function scene(z){
    const [sky,horizon,fog,far,cliff,ink,grass]=[
      ['#379d9d','#fff5c9','#a0dbbc','#57ada1','#226667','#0b3742','#9ec966'],
      ['#e27b52','#ffe8ad','#f3b571','#c66e4e','#843f41','#3e2841','#f5b343'],
      ['#44447e','#e1d6fa','#b5a9e4','#786aba','#454784','#182b50','#48cec9']
    ][z];
    const ridge=(offset,c,k)=>path('M0 630V'+offset+repeat(19,i=>'L'+(i*90)+' '+(offset-25-((i*73+k)%133))+'l42 -24 23 64')+'V630Z',c,0);
    const leaf=(x,y,r,a,c)=>group('',path('M0 0Q32 -43 83 -11Q42 15 0 0',c,0),`translate(${x} ${y}) rotate(${a}) scale(${r})`);
    function grove(){
      const rock=path('M0 128L126 25 187 221 234 185 232 321 344 312 387 501 73 589 0 534Z',cliff,0)
       +path('M0 305L83 212 151 252 174 381 318 342 224 423 258 482 0 535Z',ink,0);
      if(!z)return rock+path('M0 0H604Q453 45 264 68Q119 89 139 291L274 313 80 344 88 216 0 258Z',ink,0)
        +path('M237 313L311 315 334 506 235 515Z',horizon,0)
        +path('M241 316L287 318 300 480 255 497Z',fog,0)
        +repeat(36,i=>leaf(i*16,45-(i%3)*21,1.5-i%5*.2,25+i*47%112,i%3?cliff:far))
        +repeat(10,i=>leaf(118+i*30,309+i%3*9,1,-35-i*59%130,i%2?far:grass));
      if(z===1)return rock+path('M0 0L294 0 304 99 231 162 151 134 56 314 0 329Z',ink,0)
        +path('M239 174L287 128 293 191 329 186 366 328 254 374Z',far,0)
        +path('M274 171L285 304 247 356 347 327 338 241 364 227 393 418 272 441Z',cliff,0)
        +path('M43 425L101 255 115 374 139 324 182 434Z',grass,0);
      return rock+repeat(3,i=>group('',path('M-36 487V117H-52V81H-73V62L0 10 73 62V81H52V117H36V487Z',i===2?far:cliff,0)
        +path('M-18 461V118H11V461M-52 96H52V104H-52Z',ink,0)
        +path('M0 37L17 64 0 87 -17 64Z',horizon,0),`translate(${110+177*i} ${-120+i*131}) scale(${1.45-i*.38})`));
    }
    return `<svg class="scape" viewBox="0 0 1600 620" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".6" stop-color="${horizon}"/><stop offset="1" stop-color="${far}"/></linearGradient></defs>
      <rect width="1600" height="620" fill="url(#sky)"/>${oval(800,255,132,132,horizon)}
      <g fill="none" stroke="${horizon}" stroke-width="2"><circle cx="800" cy="255" r="157"/><circle cx="800" cy="255" r="172" stroke-dasharray="4 12"/></g>
      ${ridge(382,fog,29)}${ridge(466,far,72)}
      ${path('M0 280Q351 241 663 307L329 287 521 316ZM975 237L1356 197 1587 278 1302 228Z',horizon,0)}
      ${grove()}${group('',grove(),'translate(1600 0) scale(-1 1)')}
      ${path('M0 455Q398 498 801 476T1600 455V620H0',cliff,0)}
      ${repeat(2,i=>group('',oval(0,15,286,59,ink)+oval(0,0,288,54,grass)+oval(0,-6,244,44,far)
        +`<ellipse cx="0" cy="-7" rx="219" ry="36" fill="none" stroke="${horizon}" stroke-width="3" stroke-dasharray="36 8 4 8"/>`,`translate(${i?1200:400} 482)`))}
      ${path('M0 480Q300 630 800 543Q1360 617 1600 483V620H0',ink,0)}
      ${repeat(42,i=>leaf(i*41,620-i%4*12,1+i%3*.4,-25-i*29%142,i%2?cliff:ink))}
    </svg>`;
  }
  const sparks=()=>'<div class="sparks">'+repeat(18,i=>'<i></i>')+'</div>';
  // 路口手绘小景，弧线与纹样在窄屏等比缩放。
  function landmark(kind,z){
    const wood='#b5613d',copper='#db8151',teal='#2a8986',leaf='#81d0a1',purple='#6b69a0';
    const star=(x,y,r)=>group('glint',path('M0 -16Q1 -2 12 0Q1 2 0 16Q-2 1 -12 0Q-2 -1 0 -16',milk,0),
      `translate(${x} ${y}) scale(${r})`);
    const ring=(x,y,r)=>oval(x,y,r,r,'none',3);
    const flare=path('M93 137Q49 109 88 68L85 91Q115 64 104 28Q144 51 133 85L152 66Q175 131 115 143Z','#f37442')
      +path('M105 139Q79 108 112 77L111 101L131 87Q147 120 105 139',gold,0);
    const step=path('M40 152L54 123 95 113 98 87 145 86 148 113 186 119 204 154 104 163Z',purple)
      +path('M41 149H196M55 130H186M94 110H151','none',2);
    let body='';
    if(kind==='boat'){
      body=path('M83 119V27L105 14 129 30V116Z',wood)
        +path('M74 35Q133 50 182 16L167 49 186 74Q139 109 74 83L85 64Z',z?purple:teal)
        +path('M108 53L129 44 149 59 126 77Z',gold,2)
        +path('M15 90Q95 142 223 92L179 149 58 149Z',wood)
        +path('M26 101Q122 138 210 104L204 118Q114 148 39 117Z',gold,1)
        +path('M52 139L163 95M83 146L35 164 69 138Z',copper,5)
        +path('M15 152Q66 161 125 150T231 143M99 165H180','none',3);
    }else if(kind==='nest'){
      body=path('M113 147Q25 144 19 58L76 88Q70 40 94 15L138 86 207 46Q215 121 113 147Z',leaf)
        +oval(122,94,54,42,z?copper:'#ffda86',3)
        +path('M72 84L65 46 101 66 126 55 169 32 165 85 134 72 109 75Z',z?wood:teal)
        +oval(104,94,5,9,ink)+oval(146,91,5,9,ink)
        +path('M117 100L126 104 132 99',gold,2)
        +path('M26 100Q156 161 220 94L177 149 69 156Z',teal)
        +path('M45 118Q134 165 204 114',leaf,2);
    }else if(kind==='lamp'){
      body=path('M114 15V52M104 32Q47 62 67 118L85 133H154L174 100 152 36Z',gold)
        +path('M111 31Q75 110 115 134Q162 83 111 31',milk,1)
        +path('M60 46L103 17H134L183 46ZM82 123H157L145 139H94ZM116 138L102 166H137Z',wood);
    }else if(kind==='drum'){
      body=path('M54 81L74 147 182 143 192 86Z',wood)
        +oval(124,140,55,15,copper,3)+oval(124,83,70,31,gold,4)+oval(124,82,58,24,milk,2)
        +path('M71 106L94 141 111 116 145 145 162 109',gold,2)
        +path('M32 26L86 64M211 27L159 64','none',9)+oval(86,64,14,14,copper,3)+oval(159,64,14,14,copper,3);
    }else if(kind==='blossom'){
      body=path('M115 154Q104 102 66 68M115 154Q120 96 165 50','none',7)
        +path('M116 146Q78 130 35 133Q58 174 116 146Q185 161 202 107Q144 89 116 146',leaf);
      for(const [x,y,c] of [[66,81,'#f9a0a2'],[170,56,teal]]){
        body+=group('',repeat(6,i=>group('',oval(0,-25,14,22,c,2),'rotate('+60*i+')'))+oval(0,0,18,18,gold,2),`translate(${x} ${y})`);
      }
    }else if(kind==='bridge'){
      body=path('M18 30L30 151 48 154 38 27ZM202 27L194 154H212L225 28Z',wood)
        +path('M30 38Q116 147 211 40M30 80Q123 179 211 80','none',6)
        +path('M67 71V116M94 83V128M142 85V124M172 72V110','none',3)
        +path('M73 95L92 132 86 158 52 126Z',copper);
    }else if(kind==='forge'){
      body=flare+path('M34 102H205L167 130 161 147 181 160H62L84 132Z',purple)
        +path('M46 110H192L150 123H81Z',gold,0);
    }else if(kind==='wind'){
      body=repeat(3,i=>group('',path('M6 86Q68 53 158 78Q226 95 217 48Q207 15 182 42Q173 61 200 54','none',8)
        +path('M34 73L62 43 99 41 76 72Z',leaf),`translate(${17*i} ${38*i-10}) scale(${1-i*.16})`));
    }else if(kind==='stairs'){
      body=step+repeat(4,i=>group('',oval(0,0,9,7,teal,2)+oval(-7,-10,4,4,teal,1)+oval(2,-12,4,4,teal,1)+oval(10,-7,4,4,teal,1),
        `translate(${96+14*i+(i%2?7:-7)} ${148-i*34}) rotate(23)`));
    }else if(kind==='stone'){
      body=step+path('M77 118L69 49 116 14 165 46 158 122Z',teal)
        +path('M116 14V115L157 121 165 46Z',ink,0)+path('M118 37L144 68 117 97 93 68Z',gold,2)
        +oval(117,66,10,13,teal);
    }else{
      body=step+oval(120,75,66,66,gold,4)+oval(120,75,56,56,kind==='moon'?purple:teal,3);
      if(kind==='moon')body+=ring(120,75,40)+path('M124 34Q62 97 156 90Q106 143 83 82Q77 42 124 34',milk,1);
      else body+=path('M85 91L129 31 149 37 90 104ZM106 111L152 49 163 61 125 117Z',milk,0);
    }
    return `<svg aria-hidden="true" class="landmark" viewBox="0 0 240 180"><g stroke="${ink}" stroke-linejoin="round" stroke-linecap="round">${body}</g>${star(37,48,.8)}${star(205,32,1)}${star(186,138,.65)}</svg>`;
  }
  return {animal,scene,sparks,landmark};
})();
