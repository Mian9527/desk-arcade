'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

/**
 * 读取发布目录中的文本资源。
 * @param {string} name 相对 `release/public/` 的文件路径，不可为空。
 * @returns {string} 文件原文。
 * @throws {Error} 文件不存在或无法读取时抛出。
 */
function readPublic(name) {
  return fs.readFileSync('release/public/' + name, 'utf8');
}

/**
 * 从入口图标库中取出指定 id 的独立 path。
 * @param {string} svg 入口图标 SVG 原文。
 * @param {string} id 游戏 ID，取值范围为 xiangqi、weiqi、chess、shogi。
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

const games = ['xiangqi', 'weiqi', 'chess', 'shogi'];
const soundGames = ['weiqi', 'chess', 'shogi'];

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
    const html = readPublic(id + '/index.html');
    assert.ok(html.includes('/hall-return.css'), id + ' 缺少返回样式');
    assert.match(html, /<a[^>]*class="[^"]*\bhallReturn\b[^"]*"[^>]*>[^<]*(?:返回|回)街机厅/);
    assert.match(html, /<a[^>]*href="\/"[^>]*class="[^"]*\bhallReturn\b|<a[^>]*class="[^"]*\bhallReturn\b[^"]*"[^>]*href="\/"/);
  }
});

test('三款音效按钮初始和切换后同步 aria-pressed，有标签时保留图标', () => {
  for (const id of soundGames) {
    const source = readPublic(id + '/game.js');
    assert.match(source, /setAttribute\('aria-pressed',\s*String\(sound\)\)|ariaPressed\s*=\s*String\(sound\)/, id + ' 未同步 aria-pressed');
    assert.match(source, /if\s*\(\s*!\$\('sound'\)\.ariaLabel\s*\)/, id + ' 有 ariaLabel 时应保留入口图标');
    assert.match(source, /(?:write|put)\('sound',\s*sound\?'on':'off'\)/, id + ' 应保留原存储逻辑');
    const pressed = source.match(/String\(sound\)/g) || [];
    assert.ok(pressed.length >= 1, id + ' 初始或切换后需写入 String(sound)');
  }
});

test('围棋行棋提示不占用聊天组件识别随手记的 ID', () => {
  const html = readPublic('weiqi/index.html');
  assert.match(html, /id="turnNote"/);
  assert.doesNotMatch(html, /id="(?:note|notes|pad)"/);
});
