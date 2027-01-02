'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

/**
 * 读取仓库中的文本资源。
 * @param {string} name 相对仓库根目录的文件路径，不可为空。
 * @returns {string} 文件原文。
 * @throws {Error} 文件不存在或无法读取时抛出。
 */
function readRepo(name) {
  return fs.readFileSync(name, 'utf8');
}

/**
 * 读取发布目录中的文本资源。
 * @param {string} name 相对 `release/public/` 的文件路径，不可为空。
 * @returns {string} 文件原文。
 * @throws {Error} 文件不存在或无法读取时抛出。
 */
function readPublic(name) {
  return readRepo('release/public/' + name);
}

/**
 * 从入口图标库中取出指定 id 的独立 path。
 * @param {string} svg 入口图标 SVG 原文。
 * @param {string} id 游戏 ID，取值范围为 draughts、gomoku、morris、oware。
 * @returns {{id: string, d: string}} 匹配到的图标节点。
 * @throws {AssertionError} 该 ID 缺失、重复或路径无效时断言失败。
 */
function iconPath(svg, id) {
  const matches = [...svg.matchAll(new RegExp('<path id="' + id + '" d="([^"]+)"', 'g'))];
  assert.equal(matches.length, 1, id + ' 图标必须唯一');
  const d = matches[0][1];
  assert.match(d, /^[Mm][-+0-9.,\sA-Za-z]*[0-9]$/, id + ' 图标路径无效');
  assert.ok(d.length >= 8, id + ' 图标路径过短');
  return { id, d };
}

/**
 * 核对返回链接使用统一大厅返回样式，允许返回文案外包一层标记。
 * @param {string} html 页面 HTML 原文。
 * @param {string} name 用于失败提示的页面名称。
 * @returns {void}
 * @throws {AssertionError} 缺少返回样式、返回链接或回厅文案时断言失败。
 */
function assertHallReturn(html, name) {
  assert.ok(html.includes('hall-return.css'), name + ' 缺少返回样式');
  assert.match(html, /<a\b[^>]*\bhallReturn\b/, name + ' 缺少大厅返回链接');
  assert.match(html, /<a\b[^>]*\bhref="\/"[^>]*\bhallReturn\b|<a\b[^>]*\bhallReturn\b[^>]*\bhref="\/"/, name + ' 返回链接未指向大厅');
  assert.match(html, /(?:返回|回)街机厅/, name + ' 缺少回厅文案');
}

/**
 * 截取源码中第一次出现的片段，便于按语义核对而不绑定排版。
 * @param {string} source 源码原文。
 * @param {string} start 起始标记。
 * @param {string} end 结束标记，找不到时取到文末。
 * @returns {string} 截取到的源码片段。
 * @throws {AssertionError} 起始标记不存在时断言失败。
 */
function sliceBetween(source, start, end) {
  const from = source.indexOf(start);
  assert.ok(from >= 0, '缺少片段起点 ' + start);
  const to = source.indexOf(end, from + start.length);
  return source.slice(from, to < 0 ? source.length : to);
}

const games = ['draughts', 'gomoku', 'morris', 'oware'];

test('四款开局图标各自唯一且路径有效', () => {
  const svg = readPublic('gdy/entry-icons.svg');
  assert.match(svg, /viewBox="0 0 24 24"/);
  const ids = [...svg.matchAll(/<path id="([^"]+)"/g)].map(item => item[1]);
  assert.equal(new Set(ids).size, ids.length, '入口图标 ID 不得重复');
  for (const id of games) {
    const icon = iconPath(svg, id);
    assert.equal(icon.id, id);
    assert.doesNotMatch(icon.d, /\sfill=/);
  }
});

test('四款页面返回链接使用统一大厅返回样式', () => {
  for (const id of games) {
    assertHallReturn(readPublic(id + '/index.html'), id);
  }
  assertHallReturn(readPublic('online.html'), 'online');
});

test('平板首页单人设置直选，选择不启动，单人开局才启动', () => {
  const entry = readPublic('gdy/board-entry.js');
  const choice = readPublic('gdy/choice.js');
  assert.match(choice, /min-width:\s*768px/);
  assert.match(choice, /min-height:\s*600px/);
  assert.match(entry, /单人开局/);
  for (const id of games) assert.match(entry, new RegExp('\\b' + id + '\\s*:'));
  assert.match(entry, /执红先行/);
  assert.match(entry, /执白后行/);
  assert.match(entry, /我执黑/);
  assert.match(entry, /我执白/);
  assert.match(entry, /象牙先手/);
  assert.match(entry, /铸铜后手/);
  assert.match(entry, /新手/);
  assert.match(entry, /棋手/);
  assert.match(entry, /大师/);
  assert.match(entry, /15 路/);
  assert.match(entry, /9 路/);
  assert.match(entry, /五连及以上/);
  assert.match(entry, /正好五连/);
  assert.match(entry, /先落黑/);
  assert.match(entry, /后选色/);
  const choose = sliceBetween(entry, 'choose:', '});');
  assert.match(choose, /values\[key\]\s*=\s*v/);
  assert.match(choose, /render\s*\(/);
  assert.doesNotMatch(choose, /\.start\s*\(|solo\.start|entry=start/);
  assert.match(entry, /start\.onclick\s*=\s*\(\)\s*=>\s*solo\.start/);
  assert.match(entry, /solo:1/);
  assert.match(entry, /entry:\s*key|entry=start/);
  const launch = sliceBetween(entry, 'function launch()', 'if(!gate&&solo');
  assert.match(launch, /solo\[key\]/);
});

test('五子棋三项共用建房，加入按房主，单人选项不影响联机', () => {
  const entry = readPublic('gdy/board-entry.js');
  const online = readPublic('online.js');
  const boards = readRepo('release/online-boards.cjs');
  const room = readRepo('release/online-room.cjs');
  assert.match(entry, /boardSize:\s*values\.n/);
  assert.match(entry, /exact:\s*values\.exact/);
  assert.match(entry, /swap:\s*values\.swap/);
  const create = sliceBetween(online, "if(op==='create')", 'pending=send');
  assert.match(create, /boardSize/);
  assert.match(create, /exact/);
  assert.match(create, /swap/);
  assert.doesNotMatch(create, /values\.side|values\.level|dataset\.side|dataset\.level/);
  const joinCall = sliceBetween(online, 'function joinBox', "\$\('join'\)");
  assert.doesNotMatch(joinCall, /boardSize|dataset\.exact|dataset\.swap|opts/);
  assert.match(online, /enter\(code\?'join':'create'/);
  assert.match(boards, /register\('gomoku'/);
  assert.match(boards, /n:choice\('棋盘'/);
  assert.match(boards, /exact:choice\('获胜规则'/);
  assert.match(boards, /swap:choice\('首手交换'/);
  const joinRoom = sliceBetween(room, "if(m.op==='join')", '}else{');
  assert.doesNotMatch(joinRoom, /settings\(/);
  assert.match(room, /opts:settings\(this\.spec,m\.opts\)/);
});

test('人机续局与独立挑战续局分开', () => {
  const entry = readPublic('gdy/board-entry.js');
  const draughts = readPublic('draughts/table.js');
  const gomoku = readPublic('gomoku/game.js');
  const morris = readPublic('morris/game.js');
  const oware = readPublic('oware/game.js');
  assert.match(entry, /继续本局/);
  assert.match(entry, /短局挑战/);
  assert.match(entry, /短局选关/);
  assert.match(entry, /樱木联赛/);
  assert.match(entry, /残局棋谱/);
  assert.match(entry, /残局练习/);
  assert.match(entry, /登山问弈/);
  assert.match(entry, /破阵挑战/);
  assert.match(entry, /日轮杯/);
  assert.match(entry, /pending\(values\)/);
  assert.match(draughts, /pending:\(\)=>openSlot\('solo'\)/);
  assert.match(draughts, /rush:\(\)=>action\('rush'\)/);
  assert.match(draughts, /openSlot\('rush'\)/);
  assert.match(gomoku, /pending:\(\)=>data\.match\?\.kind==='solo'/);
  assert.match(gomoku, /training:lessons/);
  assert.match(gomoku, /challenge:routes/);
  assert.match(gomoku, /data\.lesson/);
  assert.match(gomoku, /data\.run/);
  assert.match(morris, /pending:\(\)=>slots\.get\(-1\)/);
  assert.match(morris, /list:\(\)=>change\('list'\)/);
  assert.match(oware, /pending:\(\)=>book\.quick\?\.index<3/);
  assert.match(oware, /lessons,cup:/);
  assert.match(oware, /book\.lesson/);
  assert.match(oware, /book\.cup/);
});
