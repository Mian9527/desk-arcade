import { cueSheet, cueStyle } from './icon-atlas.mjs'
import { skillData } from './skill-data.mjs'
import { imageURL } from './ui.mjs'

// 隔离游戏和图谱的布局与按键。只在打开面板时加载图谱数据和图片。
export function openSkillMap() {
  if (document.getElementById('skillMap')) return
  const { nodes: N, edges: A, cats: C, counts: K, B, combos, paths } = skillData()
  const dialog = document.createElement('dialog')
  dialog.id = 'skillMap'
  dialog.setAttribute('aria-label', '技能图谱')
  const host = document.createElement('div')
  const root = host.attachShadow({ mode: 'open' })
  dialog.append(host)
  dialog.addEventListener('keydown', (event) => event.stopPropagation())
  dialog.addEventListener('click', (event) => event.stopPropagation())
  document.body.append(dialog)
  const art = paths.map((path, j) => '.i' + j + '{background-image:url("' + imageURL(path) + '")}').join('')
  root.innerHTML = '<style>' + art + styles + '</style><div class="frame">' + layout + '</div>'
  const $ = (id) => root.getElementById(id),
    V = $('view'),
    S = $('search'),
    F = $('category'),
    all = Object.values(N).sort((a, b) => a.c - b.c)
  let id = 'h0',
    stack = [],
    mode = 0,
    pg = [0, 0],
    learner = 0,
    donor = 1
  $('total').textContent = all.length + ' 个节点　/　' + A.length + ' 条直接关系'
  F.innerHTML =
    '<option value="">全部分类</option>' +
    C.map((c, j) => '<option value="' + j + '">' + c + '　' + K[j] + '</option>').join('')
  function icon(v) {
    let [p, s, k] = v.i || []
    return p
      ? '<i class="i' +
          paths.indexOf(p) +
          '" style="' +
          (p === cueSheet ? cueStyle(k) : s > 1
            ? 'background-size:' +
              s * 100 +
              '% ' +
              s * 100 +
              '%;background-position:' +
              ((k % s) * 100) / (s - 1) +
              '% ' +
              (Math.floor(k / s) * 100) / (s - 1) +
              '%'
            : '') +
          '"></i>'
      : '<i class="mono">' + C[v.c].slice(0, 2) + '</i>'
  }
  function card(key, label, name, cls = '') {
    let v = N[key]
    return (
      '<button class="card ' +
      cls +
      '" data-id="' +
      key +
      '" title="' +
      v.n +
      ' · ' +
      v.d +
      '">' +
      icon(v) +
      '<span><b>' +
      (name || v.n) +
      '</b><small>' +
      label +
      '</small></span></button>'
    )
  }
  function meta(v) {
    return v.c === 0 ? N['s' + v.id.slice(1)].n + ' · ' + v.m : C[v.c] + '　' + (v.m || v.d)
  }
  for (let v of all)
    v.keywords = A.filter(([a, b]) => a === v.id && N[b].c === 12)
      .map(
        ([a, b, t]) =>
          N[b].n +
          ' ' +
          t +
          ({
            energy: ' 回能 充能',
            heal: ' 回血',
            control: ' 击晕 罚站 定格',
            push: ' 推开',
            nest: ' 孵鸡',
            echo: ' 复读',
          }[b] || ''),
      )
      .join(' ')
  function results() {
    let q = S.value.trim().toLowerCase().split(/\s+/)
    return all.filter(
      (v) =>
        (!F.value || v.c == F.value) &&
        q.every((x) => [v.n, v.m, v.d, meta(v), C[v.c], v.keywords].join(' ').toLowerCase().includes(x)),
    )
  }
  function side() {
    let r = results()
    $('counter').textContent = r.length + ' / ' + all.length + ' 项'
    $('list').innerHTML =
      r.map((v) => card(v.id, meta(v), null, v.id === id ? 'active' : '')).join('') || '没有匹配项'
  }
  function show(k, save = true) {
    if (save && k !== id) stack.push(id)
    id = k
    pg = [0, 0]
    mode = 0
    render()
  }
  function tools() {
    return (
      '<div class="tools"><button id="back" ' +
      (stack.length ? '' : 'disabled') +
      '>← 返回</button><button data-id="h0">初始示例</button><button data-id="pair">合拍规则</button><button data-id="switch">换招规则</button><small>实线表示直接关系 · 点击节点展开</small></div>'
    )
  }
  function title(n, m = '') {
    return '<div class="section"><h2>' + n + '</h2><small>' + m + '</small></div>'
  }
  function edges(k) {
    return [
      A.filter((e) => e[1] === k).map((e) => [e[0], e[2]]),
      A.filter((e) => e[0] === k).map((e) => [e[1], e[2]]),
    ]
  }
  function column(arr, j) {
    let n = Math.ceil(arr.length / 5),
      start = pg[j] * 5
    return (
      '<div class="col"><h3>' +
      (j ? '关联去向' : '关联来源') +
      '　<small>' +
      arr.length +
      '</small></h3>' +
      arr
        .slice(start, start + 5)
        .map(([k, t]) =>
          card(k, (t === N[k].n ? '成长规则' : t) + (N[k].c === 0 ? ' · ' + N['s' + k.slice(1)].n : '')),
        )
        .join('') +
      (n > 1
        ? '<div class="pager"><button data-page="' +
          j +
          ',-1">‹</button><small>' +
          (pg[j] + 1) +
          ' / ' +
          n +
          '</small><button data-page="' +
          j +
          ',1">›</button></div>'
        : '') +
      (!n ? '<small>无其他直接关系</small>' : '') +
      '</div>'
    )
  }
  function draw() {
    let net = V.querySelector('.network')
    if (!net) return
    let hub = net.querySelector('.hub').getBoundingClientRect(),
      r = net.querySelector('svg').getBoundingClientRect(),
      paths = ''
    net.querySelectorAll('.col').forEach((col, j) =>
      col.querySelectorAll('.card').forEach((b) => {
        let v = b.getBoundingClientRect(),
          x = (j ? hub.right : v.right) - r.left,
          y = (j ? hub.top + hub.height / 2 : v.top + v.height / 2) - r.top,
          z = (j ? v.left : hub.left) - r.left - 5,
          w = (j ? v.top + v.height / 2 : hub.top + hub.height / 2) - r.top,
          m = (x + z) / 2,
          c = j ? '#d59139' : '#399887'
        paths +=
          '<path d="M' +
          x +
          ' ' +
          y +
          ' C' +
          m +
          ' ' +
          y +
          ' ' +
          m +
          ' ' +
          w +
          ' ' +
          z +
          ' ' +
          w +
          '" fill="none" stroke="' +
          c +
          '" stroke-width="2"/><path d="M' +
          z +
          ' ' +
          (w - 4) +
          'l6 4 -6 4Z" fill="' +
          c +
          '"/>'
      }),
    )
    net.querySelector('svg').innerHTML = paths
  }
  function graph() {
    let v = N[id],
      j = id.slice(1),
      hero = v.c === 0,
      [left, right] = edges(id),
      duos = hero ? right.filter(([k]) => N[k].c === 3) : []
    if (hero) {
      right = right.filter(([k]) => N[k].c !== 3)
      right = right.filter(([k, t]) => t !== '开局搭档')
    }
    let more = '',
      brief = v.m
    if (hero) {
      brief +=
        '　｜　' +
        (B[j] != null
          ? '队长 · 开局搭档 ' +
            '<button data-id="h' +
            B[j] +
            '" style="color:var(--teal);font-weight:bold">' +
            N['h' + B[j]].n +
            ' ↗</button>'
          : '普通队员')
      if (duos.length)
        more +=
          title('双人合拍　' + duos.length + ' 组', '斜角也算相邻 · 队长组合优先 · 每枚棋子限一组') +
          '<div class="grid">' +
          duos
            .map(([d]) => {
              let k = edges(d)[0].find(([x]) => x !== id && N[x].c === 0)[0]
              return (
                '<div class="duo">' +
                card(d, '搭档 · ' + N[k].n) +
                '<button title="查看' +
                N[k].n +
                '" data-id="' +
                k +
                '">' +
                icon(N[k]) +
                '</button></div>'
              )
            })
            .join('') +
          '</div>'
      more +=
        '<div class="more">' +
        [
          'fusion',
          'merge',
          'hair',
          'switch',
          ...left.filter(([k]) => N[k].c === 4 && N['e' + k.slice(1)]).map(([k]) => 'e' + k.slice(1)),
        ]
          .map(
            (k) =>
              '<button class="pill" data-id="' + k + '">' + (N[k].c === 5 ? '8 人 · ' : '') + N[k].n + '</button>',
          )
          .join('') +
        '</div>'
    }
    if (v.c === 3) brief += '　｜　布阵相邻，含斜角。排到本组时两人均须在场。'
    if (v.c === 1) brief += '　｜　' + (id === 's26' ? '不可融合继承' : '可融合继承')
    if (v.c === 6) brief += '　｜　动作表现，按通用普攻规则结算'
    let detail = hero ? '<b>' + N['s' + j].n + '</b>　' + v.d : v.d
    let panel =
      '<div class="panel"><div class="intro">' +
      (hero ? icon(N['s' + j]) : icon(v)) +
      '<div><div class="tag">' +
      C[v.c] +
      '</div><h1>' +
      v.n +
      '</h1><div class="meta">' +
      brief +
      '</div><p>' +
      detail +
      '</p></div></div></div>'
    V.innerHTML =
      tools() +
      panel +
      '<div class="network"><svg></svg>' +
      column(left, 0) +
      '<div class="hub">' +
      icon(v) +
      '<b>' +
      v.n +
      '</b><small>' +
      C[v.c] +
      '</small></div>' +
      column(right, 1) +
      '</div>' +
      more
    $('back').onclick = () => show(stack.pop(), false)
    V.querySelectorAll('[data-page]').forEach(
      (b) =>
        (b.onclick = () => {
          let [i, delta] = b.dataset.page.split(',').map(Number),
            n = Math.ceil([left, right][i].length / 5)
          pg[i] = (pg[i] + delta + n) % n
          graph()
        }),
    )
    draw()
  }
  function full() {
    let r = results()
    V.innerHTML =
      '<h1>全量清单　<small>' +
      r.length +
      ' 项</small></h1>' +
      C.map((c, j) => {
        let a = r.filter((v) => v.c === j)
        return a.length
          ? title(c + '　' + a.length) +
              '<div class="grid all">' +
              a.map((v) => card(v.id, (v.m ? v.m + '<br>' : '') + v.d)).join('') +
              '</div>'
          : ''
      }).join('')
  }
  function fusion() {
    let opts = all
      .filter((v) => !v.c)
      .map((v) => '<option value="' + v.id.slice(1) + '">' + v.n + '</option>')
      .join('')
    V.innerHTML =
      '<div class="panel"><h1>融合查询</h1><p>' +
      N.fusion.d +
      '</p><div class="pairpick"><label>学招者<select id="learner">' +
      opts +
      '</select></label><label>供招者<select id="donor">' +
      opts +
      '</select></label></div>' +
      title('候选招式', '假设战前金币足够，供招者未担任队长') +
      '<div class="grid">' +
      (combos[learner][donor].map((k) => card('s' + k, N['h' + k].n + ' · ' + N['s' + k].d)).join('') ||
        (learner === donor ? '请选择不同角色' : '两年半降临不能继承')) +
      '</div></div>' +
      title('相关规则') +
      '<div class="grid">' +
      ['train', 'teach', 'merge', 'switch'].map((k) => card(k, N[k].d)).join('') +
      '</div>'
    $('learner').value = learner
    $('donor').value = donor
    $('learner').onchange = (e) => {
      learner = +e.target.value
      fusion()
    }
    $('donor').onchange = (e) => {
      donor = +e.target.value
      fusion()
    }
  }
  function render() {
    side()
    ;['mapBtn', 'allBtn', 'fusionBtn'].forEach((k, j) => $(k).classList.toggle('active', j === mode))
    ;[graph, full, fusion][mode]()
    V.scrollTop = 0
  }
  root.addEventListener('click', (e) => {
    let b = e.target.closest('[data-id]')
    if (b) show(b.dataset.id)
  })
  $('reset').onclick = () => {
    S.value = F.value = ''
    render()
  }
  S.oninput = F.onchange = () => {
    mode = 1
    render()
    $('list').scrollTop = 0
  }
  S.onkeydown = (e) => {
    if (e.key === 'Enter' && results().length) show(results()[0].id)
  }
  $('mapBtn').onclick = () => show(id, false)
  $('allBtn').onclick = () => {
    mode = 1
    S.value = F.value = ''
    render()
  }
  $('fusionBtn').onclick = () => {
    if (!N[id].c) learner = +id.slice(1)
    if (!combos[learner][donor].length) donor = combos[learner].findIndex(options => options.length)
    mode = 2
    render()
  }
  const observer = new ResizeObserver(draw)
  observer.observe(V)
  dialog.onclose = () => {
    observer.disconnect()
    dialog.remove()
  }
  $('exit').onclick = () => dialog.close()
  dialog.showModal()
  render()
}

const layout = `<header><div class="brand"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#ffbd5d"/><path d="M1 20H39M20 1V39M6 7Q22 20 6 33M34 7Q18 20 34 33" transform="rotate(-28 20 20)" stroke="#143735" stroke-width="2" fill="none"/></svg>球出道</div><b>技能关系图谱</b><small id="total"></small><div class="row"><button id="exit">← 回到首页</button><button id="mapBtn">关系图</button><button id="allBtn">全量清单</button><button id="fusionBtn">融合查询</button></div></header>
<main><aside><div><input id="search" type="search" placeholder="搜索角色、技能或效果" aria-label="搜索"><select id="category" aria-label="分类"></select><div class="bar"><small id="counter"></small><button id="reset">重置</button></div></div><div id="list"></div></aside><article id="view"></article></main>
`
const styles = `*{box-sizing:border-box}
.frame{margin:0;background:#f4f5ef;color:#172f30;font:16px/1.55 "Microsoft YaHei",sans-serif;--teal:#006b61;--line:#d6e0dc;--ink:#143735}
button,input,select{font:inherit;color:inherit}
button{border:none;background:none;cursor:pointer;text-align:left;border-radius:12px}
button:hover{background:#e0f1e9}
button:disabled{opacity:.4;cursor:auto}
header,.row,.card,.bar,.brand,.tools,.tag{display:flex;align-items:center;gap:14px}
header{background:var(--ink);color:white;height:82px;padding:0 3vw;gap:28px}
header b{font-size:23px;letter-spacing:1px}
.brand{font-weight:900;font-style:italic;color:#ffcb72;font-size:25px}
.brand svg{width:38px}
header small{margin-left:auto;color:#c7e6df}
header button{padding:9px 18px;background:#ffffff12;font-weight:bold}
header button:hover,header button.active{background:#ffd083;color:#183834}
main{display:grid;grid-template-columns:320px 1fr;max-width:2060px;margin:auto;height:calc(100dvh - 82px)}
aside{background:#fff;border-right:1px solid var(--line);display:flex;flex-direction:column;min-height:0}
aside>div:first-child{padding:23px 20px 10px}
input,select{border:1px solid #d5dfda;width:100%;padding:11px 13px;border-radius:10px;background:#f7faf8;outline-color:var(--teal)}
select{background:white;margin-top:10px}
small,.meta{color:#58736f;font-size:14px;font-weight:400}
#list{overflow:auto;padding:0 12px 18px;scrollbar-width:thin}
.card{width:100%;padding:10px 13px;min-width:0;line-height:1.45}
.card span{min-width:0;flex:1}
.card b,.card small{display:block;overflow-wrap:anywhere}
.card small{margin-top:3px}
.card.active{background:#d9f0e9;color:#00594f;box-shadow:inset 4px 0 #078977}
.card i,i{flex-shrink:0;display:grid;place-items:center;width:var(--sz,46px);height:var(--sz,46px);background-repeat:no-repeat;background-position:center;background-size:contain;border-radius:11px;font-style:normal;font-weight:800;color:#20685e}
.mono{background:#e0f2ed}
.bar{justify-content:space-between;margin:14px 0 5px}
.bar button{color:var(--teal);padding:3px 9px}
article{overflow:auto;padding:22px clamp(20px,2.4vw,54px) 45px;min-width:0}
.tools{margin-bottom:18px;flex-wrap:wrap}
.tools button,.pill{background:white;border:1px solid var(--line);padding:7px 14px;border-radius:40px;font-size:15px}
.tools button:hover,.pill:hover{border-color:var(--teal)}
.tools small{margin-left:auto}
.panel{background:white;border:1px solid var(--line);border-radius:20px;padding:24px 28px;box-shadow:0 4px 10px #253e3510}
h1,h2,h3,p{margin:0}
h1{font-size:30px;line-height:1.4}
h2{font-size:21px}
h3{font-size:17px}
p{margin-top:9px;line-height:1.8}
.intro{display:flex;gap:22px;align-items:center;--sz:96px}
.intro .meta{margin-top:5px}
.intro>div{flex:1}
.tag{color:#006858;font-weight:bold;font-size:14px}
.tag:before{content:'';background:#e89b34;width:9px;height:9px;border-radius:50%}
.network{position:relative;display:grid;grid-template-columns:1fr .78fr 1fr;gap:6%;align-items:center;background:radial-gradient(#d4ded8 .95px,transparent 1px) 0 0/18px 18px;padding:24px 2%;border-radius:15px;margin-top:16px;border:1px solid #e1e9e5}
.network>div{position:relative;min-width:0}
.network svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.col{display:grid;gap:9px}
.col .card,.grid .card{background:white;border:1px solid #d6e1dd;box-shadow:0 2px 4px #13352e09;min-height:74px}
.col .card:hover,.grid .card:hover{border-color:#228e7e;transform:translateY(-1px)}
.col .card b,.grid b{font-size:17px}
.col .card small{color:#167667}
.col:last-child .card small{color:#995111}
.hub{display:grid;place-items:center;align-content:center;padding:18px 8px;background:var(--ink);color:white;text-align:center;border-radius:22px;min-height:190px;--sz:102px;box-shadow:0 7px 0 #bed9cf}
.hub b{font-size:21px;margin-top:8px}
.hub small{color:#ffd58c}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(245px,100%),1fr));gap:12px}
.grid .card{align-items:center;min-height:86px}
.section{margin:25px 0 14px;display:flex;align-items:center;gap:15px}
.section small{margin-left:auto}
.duo{display:flex;gap:14px;align-items:center;justify-content:space-between}
.duo button:first-child{flex:1}
.duo button:last-child{--sz:40px}
.duo button:last-child:hover{outline:1px solid #268470}
.duo{padding:8px;background:#fff8e9;border:1px solid #eedcb7;border-radius:15px}
.duo .card{background:transparent;border:none;box-shadow:none;padding:6px;min-height:68px}
.duo .card:hover{background:#f9e9c7}
.duo small{color:#88571a}
.pager{display:flex;justify-content:center;align-items:center;gap:8px}
.pager button{background:#e0ece7;padding:3px 12px}
.more{display:flex;gap:10px;flex-wrap:wrap;margin-top:20px}
.all{grid-template-columns:repeat(auto-fill,minmax(300px,1fr))}
.all .card{align-items:flex-start}
.all .card small{line-height:1.65}
.all .card b{font-size:18px}
.pairpick{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin:15px 0}
#counter{font-variant-numeric:tabular-nums}
.frame,article,#list{scrollbar-color:#b6cac4 transparent}
#list .card small{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
.hint{margin-top:12px;color:#526b65}
a{color:var(--teal)}

@media(min-width:2100px){.frame{font-size:18px}
main{grid-template-columns:360px 1fr}
.network{padding:34px 4%}
.col .card{min-height:90px}
.hub{--sz:145px;min-height:260px}
.intro{--sz:118px}
.card{--sz:56px}
small,.meta{font-size:16px}
}

@media(max-width:1350px){main{grid-template-columns:255px 1fr}
.panel{padding:18px}
.network{gap:4%}
.card{gap:8px;padding:8px;--sz:39px}
.hub{--sz:83px}
article{padding:16px}
.grid{grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))}
header{gap:12px}
}

@media(max-width:950px){main{display:block;height:auto}
header{height:auto;flex-wrap:wrap;padding:10px}
header small{display:none}
aside{height:225px}
aside>div:first-child{padding:10px}
aside input,aside select{width:49%;margin:0}
.bar{margin:3px}
#list{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr))}
.network{display:flex;flex-direction:column;gap:14px}
.network svg{display:none}
.hub{order:-1;width:100%}
.col{width:100%}
.intro{--sz:60px}
.intro>i{display:none}
.tools small{display:none}
.section{flex-wrap:wrap}
h1{font-size:24px}
}

`
