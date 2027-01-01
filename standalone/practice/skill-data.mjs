import { cueSheet, cueSlot } from './icon-atlas.mjs'
import {
  heroes as H,
  leaders as L,
  cues as C,
  buddies as B,
  traits as T,
  eightText as E,
  traitText as TT,
  sheets,
} from './roster.mjs'
import { duets as D } from './duets.mjs'
import { gear as G } from './gear.mjs'
import { perks as P } from './perks.mjs'
import { bosses as R, stages, twists } from './rivals.mjs'
import { weapons as W } from './weapons.mjs'
import { owners as O } from './attack-preview.mjs'
import { printPath } from './live/prints.mjs'
import { fusionPreview } from './growth.mjs'
import { challenges } from './challenge.mjs'

// 按需建立只读索引。角色、招式和物品使用游戏编号，特殊效果对应 fight.mjs 的结算分支。
export function skillData() {
  const nodes = {},
    assets = new Set()
  const relations = new Map()
  function img(path) {
    assets.add(path)
    return path
  }
  function add(id, c, n, d, i = '', m = '') {
    if (nodes[id]) throw Error(id)
    nodes[id] = { id, c, n, d, i, m }
  }
  function link(a, b, t) {
    const key = a + '|' + b
    if (!relations.has(key)) relations.set(key, { a, b, labels: new Set() })
    relations.get(key).labels.add(t)
  }
  function face(i) {
    return [1, 3, 7, 17, 18, 37, 38, 39, 40, 41, 54].includes(i)
      ? [img(printPath(i)), 1, 0]
      : [img('art/' + sheets[Math.floor(i / 9)] + '.webp'), 3, i % 9]
  }
  function icon(k, i) {
    return [img('art/book-' + k + '-' + Math.floor(i / 16) + '.webp'), 4, i % 16]
  }
  const trait = (i) =>
    i < 3 ? [img('art/trait-' + ['court', 'flock', 'stage'][i] + '.webp'), 1, 0] : icon('trait', i - 3)
  const cats = [
    '队员',
    '绝招',
    '救场',
    '合拍',
    '羁绊',
    '八人高阶',
    '专属普攻',
    '首领',
    '召唤物',
    '装备',
    '强化',
    '成长与继承',
    '战斗机制',
    '场地',
    '变奏',
    '读谱',
    '挑战',
  ]
  const star = '满能、目标在射程内且可行动时施放当前招式。'
  for (let h of H) {
    let { id: j, name: n, skill, desc, tags } = h,
      a = 'h' + j
    add(a, 0, n, desc, face(j), h.role + '  /  ' + tags.join(' · '))
    add('s' + j, 1, skill, desc, icon('skill', j), n + ' · ' + star)
    link(a, 's' + j, '原生绝招')
    if (C[j]) {
      let [q, d] = C[j]
      add('q' + j, 2, q, d, [img(cueSheet), 3, cueSlot(j)], n + '担任队长 · 第 3 拍起按 Q')
      link(a, 'q' + j, '队长救场')
      link('cue', 'q' + j, '救场规则')
    }
    for (let t of tags) link('t' + T.indexOf(t), a, '原生羁绊')
    link('pstar' + j, a, '专属强化')
    link('train', a, '上场训练')
    link('s' + j, 'cast', '施法结算')
    if (j !== 26) link('s' + j, 'fusion', '可作供招')
    if (j !== 20 && j !== 30) link('spell', 's' + j, '技能系数')
  }
  for (let { id: j, a, b, name: n, text } of D) {
    add('d' + j, 3, n, text, icon('duet', j), H[a].name + ' × ' + H[b].name)
    for (let k of [a, b]) link('h' + k, 'd' + j, '合拍搭档')
    link('pair', 'd' + j, '配对规则')
  }
  for (let [j, t] of T.entries()) {
    add('t' + j, 4, t, TT[t], trait(j), '2 / 4 / 6 人 · 同名上场队员只计一次，理发者优先')
    if (E[t]) {
      let [n, d] = E[t].split(' · ')
      add(
        'e' + j,
        5,
        n,
        d,
        trait(j),
        t +
          ' · 至少 8 名不同的非首领主力，标签含特招达到 8 人。' +
          [
            '第 3 拍需 3 名清醒主力。',
            '仅绑定开场机甲鸡。',
            '施法完成后接力，每拍至多一次。',
            '首次受伤降至半血或以下时触发。',
          ][j],
      )
      link('t' + j, 'e' + j, '8 人解锁')
    }
  }
  for (let { id: j, name, skill, desc } of R) {
    add(
      'b' + j,
      7,
      name + ' · ' + skill,
      [
        '打击当前目标，并眩晕攻击最高的对手。',
        desc,
        '套盾并孵鸡，退场时再孵鸡群。',
        '震伤全体，目标附近对手越密集伤害越高。',
        desc,
        desc,
        desc + '，没有正式队员时转向召唤物。',
        desc,
        desc + '，打击全体。',
        desc,
        '开场嘲讽。施法套盾、嘲讽并反弹普攻。',
        desc,
        desc,
      ][j],
      // 前六位首领紧接队员绝招，后六位使用普攻图集末尾空格，读谱人单图。
      j < 6 ? icon('skill', 42 + j) : j < 12 ? icon('weapon', 58 + j - 6) : [img('art/book-skill-3.webp'), 1, 0],
      star,
    )
    link('b' + j, 'cast', '满能施法')
  }
  ;['小鸡', '机甲鸡', '分裂鸡', '分身'].forEach((n, j) =>
    add(
      'u' + j,
      8,
      n,
      [
        '只普攻，不能施放蛋壳仔的绝招。',
        '满能施放全自动下蛋，给自己套盾并攻击附近敌人。',
        '只普攻，退场不能继续分裂。',
        '保留本体当前招式和普攻，清空装备及附加属性。不能通过影流三连再次制造分身。',
      ][j],
      face([10, 17, 10, 37][j]),
      '需空格和召唤名额 · 不计羁绊人数',
    ),
  )
  for (let { id: j, name, action, desc } of W) {
    add('w' + j, 6, name, desc, icon('weapon', j), O[j].name + ' · ' + action)
    link(j < 42 ? 'h' + j : j < 55 ? 'b' + (j - 42) : 'u' + (j - 55), 'w' + j, '专属普攻')
    link('w' + j, 'hit', '普攻结算')
  }
  let mods = {
    attack: '攻击',
    life: '体力上限',
    spell: '技能强度',
    regen: '每拍回复',
    dodge: '闪避',
    speed: '攻速',
    mana: '初始能量',
    armor: '护甲',
    crit: '暴击率',
    drain: '吸血',
    bounce: '弹射',
    thorns: '反伤',
    splash: '普攻溅射',
    egg: '开场孵鸡',
    range: '射程',
    execute: '斩杀',
    pierce: '破甲',
    critDmg: '暴击伤害',
    barrier: '开场护盾',
    revive: '退场复活',
    stun: '普攻眩晕',
    taunt: '开场嘲讽',
    hatch: '施法孵鸡',
    echo: '复读',
    charge: '普攻回能',
    medic: '普攻治疗',
    copy: '开场分身',
    feast: '击倒回血',
    leap: '跳后排',
    freeze: '开场冻结',
    immune: '免疫眩晕',
  }
  let effect = [
    '影响普攻、按攻击计算的绝招和以两人平均攻击计算的合拍。',
    '提高生存能力，也影响以体力上限计算的护盾与治疗。',
    '只放大绝招中使用施法攻击系数的部分。固定控制、按体力计算的部分、合拍和救场不套用。',
    '每拍行动前为自身回血。',
    '只闪避普攻直击。中分成员闪避成功额外回能。',
    '更快积累行动进度，距离不足仍先走位。',
    '开战时获得能量。',
    '降低经伤害结算的来袭伤害。',
    '提高普攻直击暴击概率。',
    '按实际扣血回复攻击者体力。',
    '普攻可追加弹射。只因引力和两年半降临也读取同一属性。',
    '仅在普攻直击时反弹。',
    '普攻波及目标周围其他敌人。',
    '开战时在身边孵小鸡。',
    '决定能否停步普攻或施法。',
    '伤害穿盾后，低体力非首领可能直接退场。',
    '结算伤害时忽略部分护甲。',
    '提高普攻暴击时的伤害。',
    '依体力上限套盾。',
    '尚未复活过时可免于一次退场。',
    '普攻后有机会让目标停手。',
    '开战时吸引对手优先攻击。',
    '主招完成后孵鸡，复读不会额外再孵一次。',
    '施法完成且仍有对手时，可追加一次较弱施法。强制复读、鬼畜与概率复读共用一次判定。',
    '普攻时补充施法能量。',
    '普攻后为体力比例最低的队友回血。',
    '开场复制自身。',
    '击倒对手时回复自身体力。',
    '开战时跳到对手底线空格。',
    '开局使目标眩晕。',
    '抵挡眩晕。',
  ]
  Object.keys(mods).forEach((k, j) => add(k, 12, mods[k], effect[j]))
  for (let { id: j, name, text, parts, mods: v } of G) {
    add('g' + j, 9, name, text, icon('gear', j), j < 10 ? '基础散件' : parts.map((x) => G[x].name).join(' ＋ '))
    if (j >= 10) for (let p of parts) link('g' + p, 'g' + j, parts[0] === parts[1] ? '两件合成' : '合成材料')
    for (let k in v) link('g' + j, k, '穿戴生效')
  }
  for (let [j, { key: k, name, text, tag, selector: s, mods: v }] of Object.values(P).entries()) {
    let a = 'p' + k,
      who = H[s]?.name || (s && s + '成员') || tag || '全队'
    add(
      a,
      10,
      name,
      v
        ? who +
            '获得' +
            Object.keys(v)
              .map((x) => mods[x])
              .join('、') +
            '。'
        : text,
      icon('perk', j),
      j >= 98 ? '经营收益 · 无直接战斗加成' : who,
    )
    if (tag) link(a, 't' + T.indexOf(tag), '人数 +1')
    if (typeof s === 'string') link('t' + T.indexOf(s), a, '标签强化')
    for (let m in v) link(a, m, '强化效果')
    if (j >= 98) link(a, 'economy', '局外收益')
  }
  for (let [id, n, d] of [
    [
      'train',
      '上场训练',
      '上场累积练习月数，提高开场能量。极速每次累积 3 个月，排练模式直接满月但无训练回能。队长满 30 个月可切换终招。',
    ],
    [
      'fusion',
      '战前融合',
      '消耗不同角色的非队长队员，装备退回。继承位须为空。随机学到供招者原招，或与供招者同职业、费用最接近的其他角色招式。两年半降临排除在外。',
    ],
    [
      'teach',
      '武馆拜师',
      '继承位为空时学招并自动装备。奇数月先选赛博主唱，本人改学藤歌儿。偶数月先选藤歌儿，本人改学雷菌。',
    ],
    [
      'switch',
      '切换招式',
      '战前从原招、一个继承位、满足月数的队长终招中选择。只施放当前一招，职业、羁绊、普攻和合拍身份不变。',
    ],
    [
      'merge',
      '同星升星',
      '同名同星三合一，提高攻击和体力。保留者继承位空时接收被合并者的已学招式，未指定当前招式时可一并接收其选择。',
    ],
    [
      'hair',
      '理发换标签',
      '替换最后一个羁绊，依次挑选未拥有且不同于当前发型的唱跳、功夫、后援、快攻、机甲。同步影响标签强化。',
    ],
    ['gym', '拳击馆', '硬核加练使下一场全员攻击提高。'],
    ['repair', '修理厂', '回炉重造使下一场每位队员可复活一次。'],
    ['elite', '精英擂台', '精英战提高敌方体力与攻击。'],
    ['economy', '经营收益', '改变金币、经验、装备来源或人气。没有直接修改战斗招式。'],
    [
      'cast',
      '满能施法',
      '进入射程、行动进度就绪且未眩晕时，满能取代普攻。施法者退场会中断尚未生效的部分，已命中效果保留。',
    ],
    [
      'hit',
      '普攻结算',
      '进入射程且行动就绪时，未满能便普攻回能。直击可暴击、被闪避或反伤。专属武器决定动作表现。',
    ],
    [
      'pair',
      '合拍排期',
      '布阵时相邻，含斜对角。队长组合优先，每枚棋子只配一次，每种组合至多一组。第 4 拍开始，每隔两拍一组，双方都须在场。',
    ],
    [
      'cue',
      '按 Q 救场',
      '从第 3 拍起消耗救场次数，依队长身份发动。预警期间同时打断读谱人的点名。队长离场后仍可由在场队友代为发动。',
    ],
    ['energy', '能量循环', '普攻与受到命中可回能。满能后等下一次可行动且目标在射程内时放招。'],
    ['control', '眩晕', '受控者跳过行动。首领受控时长受限，免疫或首次抵挡可阻止眩晕。'],
    ['damage', '伤害结算', '先判普攻闪避，再计护甲与减伤、护盾、实际体力损失及相关回复。'],
    ['nest', '召唤名额', '根据空格与本方存活召唤物数量限制生成。分身占用名额，孵鸡翻倍不复制分身或继承机甲。'],
    ['rev', '复活队友', '优先选择体力上限最高、未曾复活的退场队友。排除召唤物。'],
  ])
    add(
      id,
      ['train', 'fusion', 'teach', 'switch', 'merge', 'hair', 'gym', 'repair', 'elite'].includes(id) ? 11 : 12,
      n,
      d,
    )
  function many(a, bs, t) {
    for (let b of bs.split(' ')) link(a, b, t)
  }
  function from(as, b, t) {
    for (let a of as.split(' ')) link(a, b, t)
  }
  many('train', 'mana', '训练回能')
  link('train', 's26', '队长满 30 月')
  many('teach', 's2 s7 s4', '按月择师')
  from('fusion teach merge', 'switch', '继承位')
  link('switch', 'cast', '当前招式')
  many('merge', 'attack life', '升星成长')
  many('hair', 't2 t4 t11 t10 t6', '可换入')
  link('gym', 'attack', '下场提升')
  link('repair', 'revive', '下场获得')
  many('elite', 'attack life', '敌方提升')
  many('t0', 'bounce', '成员增加')
  link('t1', 'u0', '2 人起')
  link('t1', 'u2', '4 人退场分裂')
  link('t1', 'u1', '6 人开场')
  link('t2', 'charge', '全队')
  link('t3', 'damage', '全队减伤')
  link('t3', 'thorns', '成员反弹')
  many('t4', 'drain life', '成员获得')
  link('t5', 'echo', '周期复读')
  link('t6', 'barrier', '全队')
  link('t7', 'dodge', '成员获得')
  link('t8', 'attack', '存金加成')
  link('t9', 'control', '定期定格')
  many('t10', 'leap crit', '成员获得')
  link('life', 't11', '按上限治疗')
  link('e0', 'damage', '分头投篮')
  many('e1', 'u0 u1', '继承链')
  link('e2', 'energy', '接力充满')
  many('e3', 'haste drain', '狂暴期间')
  many('bounce', 's0 s26', '追加弹射')
  from('d13 d23 q5 x10', 'echo', '下次强制复读')
  link('echo', 'cast', '追加施法')
  from('s1 s10 s35 s36 d1 d9 d24 d25 b2 b9 q1 q36 egg hatch x0', 'u0', '孵鸡')
  from('q1 d14', 'u1', '召来机甲')
  from('s37 d26 q37 copy pghost', 'u3', '制造分身')
  link('u3', 'switch', '沿用当前招式')
  link('u1', 's17', '固定绝招')
  many('nest', 'u0 u1 u2 u3', '占用名额')
  many('peggBomb', 'u0 u1 u2', '退场爆炸')
  link('pbrood', 'nest', '扩容与孵鸡')
  link('pencore', 'cue', '增加次数')
  many('psuper', 'attack life', '队长少上人')
  link('pprime', 'revive', '队长获得')
  link('pfrenzy', 'attack', '随人气损失提高')
  link('pbench', 'barrier', '按候场人数')
  for (let a of ['pwide', 'ptight']) many(a, 'attack life', '按相邻状态')
  from('pearly plate', 'damage', '分时增伤')
  from('crit critDmg stun bounce splash medic charge dodge thorns', 'hit', '普攻相关')
  from('mana charge dodge e2', 'energy', '回能途径')
  link('energy', 'cast', '满能')
  link('cast', 'hatch', '完成后判定')
  from('speed range control', 'cast', '行动条件')
  from('speed range', 'hit', '行动条件')
  from('armor drain execute pierce feast barrier life attack hit', 'damage', '伤害相关')
  link('attack', 'pair', '合拍攻击基数')
  many('attack', 'spell hit', '攻击基数')
  from('freeze stun', 'control', '施加')
  link('immune', 'control', '抵挡')
  from('s22 b11 q7 x8', 'rev', '尝试复活')
  from('regen revive', 'life', '体力回复')
  from('leap taunt', 'range', '改变接敌位置或目标')
  many('s31', 'u0 u1 u2', '附近增攻')
  for (let [j, [n, d]] of stages.entries()) {
    add(
      'z' + j,
      13,
      n,
      ['开场获得能量', '开场获得护盾', '提升技能强度', '提高攻速', '增加弹射', '每拍回复体力'][j],
      null,
      '我方站在橙色格',
    )
    link('z' + j, ['mana', 'barrier', 'spell', 'speed', 'bounce', 'regen'][j], '橙色格')
  }
  for (let [j, [n, d]] of twists.entries()) {
    add(
      'x' + j,
      14,
      n,
      d
        .replace(/提高 60%/, '提高')
        .replace(' 60 能量', '能量')
        .replace(' 12% 最大体力的盾', '一份护盾')
        .replace('回血 15%', '回血'),
      null,
      '第 5 拍 · 双方生效',
    )
    many(
      'x' + j,
      [
        'u0',
        'attack shield',
        'energy control',
        'energy',
        'energy',
        'control',
        'control',
        'shield',
        'rev',
        'haste control',
        'echo energy',
      ][j],
      '临时赛制',
    )
  }
  for (let [j, [n, d]] of [
    ['鸡群谱', '身边一格内存在召唤物（包括自身）的单位受到伤害。'],
    ['快攻谱', '越过中线的单位眩晕。'],
    ['唱跳谱', '能量达到判定线的单位被扣能。'],
    ['远射谱', '己方底线两列的单位受到伤害。'],
    ['防守谱', '周围至少有两名相邻队友的单位受到伤害。'],
  ].entries()) {
    add('r' + j, 15, n, d, null, '第 3 拍锁定，第 6 拍追击原目标，不补选。')
    link('b12', 'r' + j, '按阵容点名')
    link('cue', 'r' + j, '预警期打断')
    link('r' + j, ['damage', 'control', 'energy', 'damage', 'damage'][j], '命中结果')
  }

  for (let { name, rule, level: j } of challenges) {
    let dst = {
      2: 'energy',
      4: 'barrier',
      5: 'merge',
      6: 'energy',
      8: 'attack',
      10: 'cast',
      12: 'control',
      14: 'haste',
      16: 'control',
      18: 'energy',
      19: 'energy shield',
      20: 'attack',
    }[j]
    add('c' + j, 16, name, rule, null, '巡演挑战 · 第 ' + j + ' 层起')
    many('c' + j, dst || 'economy', dst ? '挑战规则' : '经营影响')
  }
  for (let [id, n, d] of [
    ['heal', '治疗', '回复体力，只有注明溢出的招式可将多余治疗转盾。'],
    ['shield', '护盾', '先抵挡伤害，耗尽后才扣体力。熊猫教头有独立护盾上限。'],
    ['push', '击退', '推动目标，遇到阻挡会追加碰撞伤害和眩晕。'],
    ['haste', '加速', '加快行动进度。'],
    ['call', '嘲讽', '使对手优先选择嘲讽者。'],
    ['clean', '解除眩晕', '清除已有的眩晕。'],
  ])
    add(id, 12, n, d)
  from(
    's7 s11 s14 s19 s22 s31 s36 d7 d16 d21 d30 d31 d37 q6 q7 q36 q41 b1 x8 regen drain feast medic t11',
    'heal',
    '回复体力',
  )
  from(
    's1 s7 s9 s12 s14 s17 s20 s22 s30 s34 s41 d5 d8 d16 d19 d25 d27 d31 d34 d37 q3 q37 b2 b5 b10 barrier e1 x1 x7',
    'shield',
    '提供护盾',
  )
  from('s8 s27 s40 b4 b7 d4 d12 d22 d29 d33 q8', 'push', '击退目标')
  from('s3 s4 s13 s20 s26 s33 b0 b5 d0 d1 d5 d6 d15 d33 d35 d36 q4 q40', 'control', '眩晕判定')
  from('s14 d16 q41', 'clean', '解控')
  from('s9 s30 d11 b10 taunt', 'call', '吸引攻击')
  from('s19 q1 q2 q4 q41 d29 d34 x9 e3', 'haste', '加快行动')
  from('s2 s28 b1 d15', 'energy', '削减敌方')
  from('s5 s16 s32 d6 d10 d13 d23 d25 d32 q2 q5', 'energy', '恢复能量')
  from('s23 s38 d27 q38', 'energy', '抽能或转移')
  from('d8 d11 q3 b10', 'thorns', '反弹普攻')
  link('push', 'control', '碰撞眩晕')
  link('d21', 'rev', '尝试复活')
  link('shield', 'damage', '抵挡伤害')
  for (let [prefix, ids] of [
    [
      's',
      [
        0, 2, 3, 4, 5, 6, 8, 10, 11, 13, 15, 16, 17, 18, 21, 23, 24, 25, 26, 27, 28, 29, 32, 33, 34, 35, 37, 38,
        39, 40, 41,
      ],
    ],
    ['q', [0, 6, 8, 39]],
    ['d', [0, 2, 3, 4, 6, 7, 9, 10, 11, 12, 17, 18, 20, 22, 24, 26, 27, 28, 29, 30, 31, 32, 33, 35, 36]],
    ['b', [0, 1, 3, 4, 6, 7, 8, 9, 11, 12]],
  ])
    for (let i of ids) link(prefix + i, 'damage', '造成伤害')
  for (let j of L) link('q' + j, 'h' + B[j], '开局搭档')
  nodes.q37.d = '优先选攻击最高的两名正式队员制造分身，没有正式队员时改选在场单位。召唤失败则给本体套盾。'
  nodes.d14.d = '孵出召唤物机甲鸡，使用机甲战鸡的绝招。'
  nodes.d31.d = '攻击最密集的敌群，为最多三名伤势最重的队友回血，溢出转盾。'
  nodes.pbrood.d = '提高召唤上限并翻倍孵鸡，分身和机甲继承产生的幼体除外。'
  nodes.peggBomb.d = '己方鸡类召唤物退场时对周围敌人造成伤害。'

  nodes.d0.d = '大鹅传球，搭档依次打击体力比例最低的对手并使其眩晕。'
  nodes.d9.d = '依次攻击最近的对手，在每个命中点孵鸡。这组合拍不读取普攻弹射加成。'
  nodes.d16.d = '为伤势最重的队友解除眩晕并回血，溢出转盾。'
  nodes.d36.d = '攻击最近的两名对手，命中后使仍在场的目标眩晕。'
  nodes.d37.d = '按各自体力上限为体力比例最低的两名队友回血并套盾。'
  nodes.d5.d = '震晕最近的两名对手，为己方前排套盾。'
  nodes.pair.d += ' 合拍任一方在命中结算时退场或触发原地复活，未命中的部分中断。'
  nodes.cast.d += ' 原地复活也会打断当前招式。'
  nodes.u1.d += ' 普通机甲鸡满足鸡群分裂条件时可分裂。八人开场机甲退场只触发再孵化。'
  nodes.s30.d += ' 破盾反击按攻击计算，不读取技能强度。'
  nodes.s38.d += ' 排除鸡类和自己，无合适队友时转给自己。'
  nodes.s5.d += ' 优先选自己以外的非鸡类，找不到时为自己充能。'
  nodes.s32.d += ' 充能目标排除自身和鸡类。'
  nodes.s12.d = '给自己及己方底线两列以外的队友套盾，自身获得更厚的护盾。低叠盾上限只属于熊猫教头本人。'
  nodes.s1.d += ' 同时保护机甲鸡和分裂鸡。'
  for (let h of H) nodes['h' + h.id].d = nodes['s' + h.id].d
  for (let a of ['s1', 'q1', 'q36', 'd25'])
    many(a, 'u0 u1 u2', a === 'q1' ? '鸡类加速' : a === 'q36' ? '回血增攻' : a === 'd25' ? '套盾回能' : '鸡类套盾')
  link('d27', 't6', '机甲成员额外套盾')
  link('h12', 'shield', '独立上限')
  link('s30', 'damage', '破盾反击')
  link('s26', 'cast', '首次施法定格')
  link('s37', 'cast', '首次施法分身')
  link('s25', 'cast', '按施法次数增伤')
  link('s39', 'energy', '同列多目标回能')
  link('hit', 'energy', '普攻时回能')
  link('damage', 'energy', '受击回能')
  link('x6', 'damage', '碰撞伤害')
  link('c19', 'shield', '幸存首领获盾')
  link('b8', 'switch', '镜像保留当前招式')
  for (let b of R) link('spell', 'b' + b.id, '技能系数')
  for (let k of [
    's20',
    's30',
    's29',
    's41',
    'q0',
    'q3',
    'q6',
    'q7',
    'q8',
    'q39',
    'q41',
    'd8',
    'd16',
    'd19',
    'd21',
    'd25',
    'd30',
    'd34',
    'd37',
  ])
    link('life', k, '体力相关')
  for (let key of ['s0', 's26']) link('t0', key, '球场成员弹射加成')

  nodes.merge.d += ' 优先保留队长、场上成员，取三人最高练习月数，装备超限退回。'
  link('merge', 'train', '保留最长月数')
  nodes.r2.d = '点名时能量至少 60 的单位被扣能。'
  nodes.r0.d = '身边一格内有己方召唤物的单位受到伤害，召唤物自身也算。'
  nodes.e1.d += ' 首只非机甲小鸡退场时，开场机甲仍存活才会获得护盾。'
  nodes.b12.d += ' 点名与满能施法分开结算。读谱人退场取消未结算的追击。'
  nodes.d17.d += ' 无后排时攻击最远目标。'

  nodes.train.d =
    '上场累积练习月数，提高开场能量。十月赛制每次累积 3 个月，排练模式直接满月但无训练回能。队长满 30 个月可切换终招。'
  nodes.fusion.d += ' 融合后要在战前手动换招。'
  nodes.t1.d += ' 分裂鸡和再孵化的机甲鸡不能继续分裂。'
  nodes.hair.d =
    '替换最后一个羁绊，按唱跳、功夫、后援、快攻、机甲的顺序，取不属于原始标签且不同于当前发型的首项。同步影响标签强化。'
  nodes.pair.d += ' 不消耗绝招能量。'
  nodes.pghost.d = '为己方攻击最高的成员制造分身。'
  nodes.u3.i = null
  nodes.u3.d += ' 头像和武器随本体变化。'
  nodes.u3.m = '需空格和召唤名额 · 不计羁绊人数'
  nodes.s26.m += ' 队长满月也可装备，无法通过融合获得。'
  nodes.c19.d = '双首领只剩一位时，幸存者获得一次护盾和能量。'
  for (let [k, d] of Object.entries({
    super: '每少上一人，队长的攻击和体力提高。',
    prime: '队长可在首次退场时复活。',
    frenzy: '人气损失越多，全队攻击越高。',
    bench: '每名候场队员为全队增加开场护盾。',
    wide: '没有相邻队友时提高自身攻击和体力。',
    tight: '相邻队友越多，自身攻击和体力越高。',
    early: '开场前几拍提高我方伤害。',
    late: '进入后半程后提高我方伤害。',
  }))
    nodes['p' + k].d = d
  for (let [k, d] of Object.entries({
    2: '第 3 月起，非镜像对手获得额外初始能量。',
    4: '非镜像敌人靠中线两列获得开场护盾。',
    6: '我方最左列开场损失能量。',
    8: '我方没有相邻队友的成员开场攻击降低。',
    18: '第 4 拍开始时扣减我方能量最高者的能量。',
    20: '第 12 拍起敌方攻击逐拍提高。',
  }))
    nodes['c' + k].d = d
  for (let v of Object.values(nodes))
    if (!v.i && v.c === 12)
      v.i = {
        bounce: icon('gear', 10),
        attack: icon('gear', 0),
        echo: trait(5),
        nest: trait(1),
        charge: trait(2),
        pair: icon('duet', 0),
        cast: icon('weapon', 0),
      }[v.id]
  const edges = Array.from(relations.values(), ({ a, b, labels }) => [a, b, [...labels].join(' · ')])
  const combos = H.map((h) =>
    H.map(
      (d) =>
        fusionPreview(
          {
            phase: 'plan',
            gold: 100,
            squad: [
              { id: h.id, pos: 0 },
              { id: d.id, pos: 1 },
            ],
          },
          0,
          1,
        ).options,
    ),
  )
  let counts = cats.map((c, j) => Object.values(nodes).filter((v) => v.c === j).length)
  for (let [a, b] of edges) if (!nodes[a] || !nodes[b]) throw Error(a + ' ' + b)
  for (let k in nodes) if (!edges.some(([a, b]) => a === k || b === k)) throw Error(k)

  return { nodes, edges, counts, cats, B, combos, paths: [...assets] }
}
