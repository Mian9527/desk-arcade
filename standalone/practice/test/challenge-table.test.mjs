import test from 'node:test'
import assert from 'node:assert/strict'
import { start, step } from '../rules.mjs'
import { bosses, lineup } from '../rivals.mjs'
import { header, table, workshop, scouting, result, dropPreview } from '../table.mjs'

const enter=level=>step(start('challenge-table',25,'tour',0,level),'pick',0)
const ui={view:'3d',speed:1,earned:new Set()}

test('拖放预览和选中队员实时提示底线、落单、整排眩晕，未落子时不改变原局',()=>{
  const s=enter(12)
  const first=s.squad[0].pos
  const isolated=dropPreview(s,'move',[first,0])
  assert.match(isolated.text,/底线能量 −20.*落单攻击 −15%/)
  const adjacent=dropPreview(s,'move',[first,19])
  assert.doesNotMatch(adjacent.text,/底线|落单/)
  const lineup=step(s,'move',[first,26])
  assert.match(dropPreview(lineup,'deploy',[0,25]).text,/开场晕 1 拍/)
  const played=step(lineup,'deploy',[0,25])
  const inspect=table(played,{...ui,selected:25}).split('class="projected"')[1].split('</small>')[0]
  assert.match(inspect,/开场晕 1 拍/)
  assert.doesNotMatch(inspect,/开场可攻击/)
  assert.deepEqual(s,enter(12))
})

test('双首领备战并排亮相，侦察提示两套招式、反制和独挑大梁的临界条件',()=>{
  const s={...enter(19),month:30}
  s.rival=lineup(s)
  const partner=bosses[s.rival.partner]
  const board=table(s,ui),info=scouting(s)
  assert.ok(board.includes('平行宇宙的你 × '+partner.name))
  assert.ok(info.includes(bosses[8].desc)&&info.includes(partner.desc))
  assert.ok(info.includes(s.rival.tip))
  assert.match(info,/独挑大梁.*25%.*50 能量/)
  assert.doesNotMatch(scouting({...s,challenge:18}),/独挑大梁/)
})

test('挑战层只在本局出现，录像保留层数但不显示操作入口',()=>{
  const s=enter(1)
  assert.match(header(s,ui),/data-act="floorInfo"[^>]*>挑战 1 层/)
  assert.doesNotMatch(header(enter(0),ui),/floorInfo/)
  const replay=header(s,{...ui,watching:true})
  assert.match(replay,/挑战 1 层/)
  assert.doesNotMatch(replay,/floorInfo/)
})

test('挑战落败时解释加演、连败、大考的额外扣分与双首领反制',()=>{
  const exam={...enter(20),month:30,streak:-1}
  exam.rival=lineup(exam)
  let s=step(step(exam,'challenge'),'fight')
  while(s.phase==='battle')s=step(s,'tick')
  const html=result(s,ui)
  assert.match(html,/人气扣减含.*加演 10.*连败 3.*大考加压 5/)
  assert.ok(html.includes(s.rival.tip))
})

test('赶场和终场哨仅在生效前一拍预警，第 15 拍不重复提示终场哨',()=>{
  let s=step(step(start('clock',1,'tour',0,20),'pick',0),'fight')
  const preview=(s,view)=>table(s,{...ui,view}).split('class="bottom"').at(-1)
  for(let beat=1;beat<=15;beat++){
    s=step(s,'tick')
    for(const view of ['2d','3d']){
      const news=preview(s,view)
      if(beat===7)assert.match(news,/赶场.*第 8 拍/)
      else if(beat===11){
        assert.match(news,/终场哨.*第 12 拍/)
        assert.doesNotMatch(preview({...s,challenge:19},view),/终场哨/)
      }else assert.doesNotMatch(news,/赶场|终场哨/)
    }
  }
})

test('战报在危险拍前提示规则，录像和两种棋盘共用同一时点',()=>{
  let s=step(enter(20),'fight')
  while(s.fight.beat<3)s=step(s,'tick')
  for(const view of ['2d','3d']){
    for(const watching of [true,false]){
      assert.match(table(s,{...ui,view,watching}),/抽走话筒.*第 4 拍.*50 能量/)
    }
  }
  assert.doesNotMatch(table({...s,challenge:17},ui),/抽走话筒/)
})

test('结算和复盘都保留挑战层与原局的谢幕，主动退赛不播放',()=>{
  const retired=step(enter(10),'retire')
  assert.doesNotMatch(result(retired,ui),/隐藏结局/)
  const recorded={...retired,victory:true,reason:'双份录取通知',afterword:'原局结语'}
  for(const replay of [true,false]){
    const end=result(recorded,ui,replay)
    assert.match(end,/练习生涯.*挑战 10 层/)
    assert.match(end,/原局结语[\s\S]+隐藏结局 · 第 10 层起赢下全部 5 场双首领大考/)
  }
})

test('临时通告随局号种子落到训练、刷新与签约的实际标价',()=>{
  const open=seed=>step(start('notice',seed,'tour',0,9),'pick',0)
  const rent={...open(1),gold:5}
  assert.match(header(rent,ui),/挑战 9 层 · 场租上涨/)
  assert.match(table(rent,ui),/data-act="train"[^>]*disabled[^>]*>.*?训练 .*?<\/svg>6<\/button>/)
  assert.match(table(open(3),ui),/刷新 .*?<\/svg>4<\/button>/)
  assert.match(table(open(5),ui),/签约 篮球练习生 3 金/)
})

test('第七层利息提示随强化更新',()=>{
  const s=enter(7)
  assert.match(header(s,ui),/每存 10 金赚 1 金利息，最多 3 金/)
  assert.match(header({...s,perks:['saver']},ui),/每存 7 金赚 1 金利息，最多 8 金/)
})

test('轻装上阵选中第二件时只能换装，普通局仍可穿戴',()=>{
  const bag=level=>{
    const s=enter(level),wearer=s.squad[0].pos
    return workshop(step(s,'equip',[0,wearer]),{wearer,ingredients:[0]})
  }
  assert.match(workshop(enter(5),{ingredients:[]}),/每人一格/)
  assert.match(bag(5),/data-act="swapGear:0"/)
  assert.doesNotMatch(bag(5),/data-act="equip"/)
  assert.match(bag(4),/data-act="equip"/)
})

test('第三层付费刷新要 3 金，免费次数可继续用',()=>{
  const s={...enter(3),gold:2}
  assert.match(table(s,ui),/data-act="reroll"[^>]*disabled[^>]*>.*?刷新 .*?<\/svg>3<\/button>/)
  assert.match(table({...s,free:1},ui),/data-act="reroll"[^>]*>.*?免费 1<\/button>/)
})

test('签约按钮的可见标价、辅助名称和余额不足时的禁用状态跟随本局',()=>{
  const offer=s=>table({...s,gold:1},ui).match(/<button [^>]*data-act="buy:0".*?<\/button>/s)[0]
  const normal=offer(enter(0)),dear=offer(enter(1))
  assert.match(normal,/签约 篮球练习生 1 金/)
  assert.doesNotMatch(normal,/disabled/)
  assert.match(dear,/disabled.*aria-label="签约 篮球练习生 2 金/)
  assert.match(dear,/<\/svg>2 <em>/)
})
