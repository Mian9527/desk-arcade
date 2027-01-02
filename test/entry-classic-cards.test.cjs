'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const {OnlineRooms} = require('../release/online-room.cjs');
const games = require('../release/online-games.cjs');
const protocol = require('../release/public/room-protocol.js');

const cards = ['klondike', 'hearts', 'cribbage', 'gin'];
const publicRoot = path.join(__dirname, '../release/public');

/**
 * 读取发布目录中的文本资源。
 * @param {string} name 相对 `release/public/` 的文件路径，不可为空。
 * @returns {string} 文件原文。
 * @throws {Error} 文件不存在或无法读取时抛出。
 */
function readPublic(name) {
  return fs.readFileSync(path.join(publicRoot, name), 'utf8');
}

/**
 * 从入口图标库中取出指定游戏的独立路径。
 * @param {string} svg 入口图标 SVG 原文。
 * @param {string} id 游戏 ID，取值范围为 klondike、hearts、cribbage、gin。
 * @returns {{id: string, d: string}} 匹配到的图标节点。
 * @throws {AssertionError} 该 ID 缺失、重复或路径无效时断言失败。
 */
function iconPath(svg, id) {
  const matches = [...svg.matchAll(new RegExp('<path id="' + id + '" d="([^"]+)"', 'g'))];
  assert.equal(matches.length, 1, id + ' 图标必须唯一');
  const d = matches[0][1];
  assert.match(d, /^[Mm][-+0-9.,\sA-Za-z]+$/, id + ' 图标路径无效');
  assert.ok(d.length >= 8, id + ' 图标路径过短');
  return {id, d};
}

/**
 * 核对返回链接使用统一大厅返回样式。
 * @param {string} html 页面 HTML 原文。
 * @param {string} name 用于失败提示的页面名称。
 * @returns {void}
 * @throws {AssertionError} 缺少返回样式、返回链接或回厅文案时断言失败。
 */
function assertHallReturn(html, name) {
  assert.ok(html.includes('hall-return.css'), name + ' 缺少返回样式');
  const links = [...html.matchAll(/<a\b[^>]*>/g)].map(item => item[0]);
  const back = links.find(tag => /\bhallReturn\b/.test(tag) && /\bhref="\/"/.test(tag));
  assert.ok(back, name + ' 缺少指向大厅的统一返回链接');
  assert.match(html, /(?:返回|回)?街机厅/, name + ' 缺少回厅文案');
}

/**
 * 创建可在 Node 中运行入口脚本的最小文档节点。
 * @param {string} tag 标签名，空字符串表示文本或片段。
 * @param {object|null} owner 所属文档。
 * @returns {object} 文档节点。
 */
function makeNode(tag, owner) {
  const node = {
    tagName: tag ? tag.toUpperCase() : '',
    nodeType: tag ? 1 : 3,
    ownerDocument: owner,
    parentNode: null,
    childNodes: [],
    attrs: Object.create(null),
    listeners: Object.create(null),
    hidden: false,
    open: false,
    inert: false,
    value: '',
    checked: false,
    disabled: false,
    style: {setProperty() {}, cssText: ''},
    onclick: null,
    onsubmit: null,
    onclose: null,
    onkeydown: null,
    oninput: null
  };
  node.classList = {
    /**
     * 判断节点是否包含指定 class。
     * @param {string} name class 名。
     * @returns {boolean} 包含时为 true。
     */
    contains(name) {
      return node.className.split(/\s+/).includes(name);
    },
    /**
     * 添加一个或多个 class。
     * @param {...string} names class 名。
     * @returns {void}
     */
    add(...names) {
      const set = new Set(node.className.split(/\s+/).filter(Boolean));
      names.forEach(name => set.add(name));
      node.className = [...set].join(' ');
    },
    /**
     * 删除一个或多个 class。
     * @param {...string} names class 名。
     * @returns {void}
     */
    remove(...names) {
      const drop = new Set(names);
      node.className = node.className.split(/\s+/).filter(name => name && !drop.has(name)).join(' ');
    },
    /**
     * 按开关切换 class。
     * @param {string} name class 名。
     * @param {boolean} [force] 指定后强制添加或删除。
     * @returns {boolean} 切换后是否包含该类。
     */
    toggle(name, force) {
      const on = force === undefined ? !node.classList.contains(name) : !!force;
      node.classList[on ? 'add' : 'remove'](name);
      return on;
    }
  };
  Object.defineProperty(node, 'className', {
    get() { return node.attrs.class || ''; },
    set(value) { node.attrs.class = String(value); }
  });
  Object.defineProperty(node, 'id', {
    get() { return node.attrs.id || ''; },
    set(value) { node.attrs.id = String(value); }
  });
  Object.defineProperty(node, 'dataset', {
    get() {
      return new Proxy({}, {
        get(_, key) {
          if (typeof key !== 'string') return undefined;
          const attr = 'data-' + key.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase());
          return Object.hasOwn(node.attrs, attr) ? node.attrs[attr] : undefined;
        },
        set(_, key, value) {
          const attr = 'data-' + key.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase());
          node.attrs[attr] = String(value);
          return true;
        },
        deleteProperty(_, key) {
          const attr = 'data-' + key.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase());
          delete node.attrs[attr];
          return true;
        }
      });
    }
  });
  Object.defineProperty(node, 'children', {
    get() { return node.childNodes.filter(child => child.nodeType === 1); }
  });
  Object.defineProperty(node, 'firstChild', {get() { return node.childNodes[0] || null; }});
  Object.defineProperty(node, 'lastChild', {get() { return node.childNodes.at(-1) || null; }});
  Object.defineProperty(node, 'firstElementChild', {get() { return node.children[0] || null; }});
  Object.defineProperty(node, 'lastElementChild', {get() { return node.children.at(-1) || null; }});
  Object.defineProperty(node, 'childElementCount', {get() { return node.children.length; }});
  Object.defineProperty(node, 'parentElement', {get() { return node.parentNode && node.parentNode.nodeType === 1 ? node.parentNode : null; }});
  Object.defineProperty(node, 'previousElementSibling', {
    get() {
      if (!node.parentNode) return null;
      const list = node.parentNode.children;
      return list[list.indexOf(node) - 1] || null;
    }
  });
  Object.defineProperty(node, 'nextElementSibling', {
    get() {
      if (!node.parentNode) return null;
      const list = node.parentNode.children;
      return list[list.indexOf(node) + 1] || null;
    }
  });
  Object.defineProperty(node, 'isConnected', {
    get() {
      let current = node;
      while (current) {
        if (current === owner || current === owner?.documentElement) return true;
        current = current.parentNode;
      }
      return false;
    }
  });
  Object.defineProperty(node, 'textContent', {
    get() {
      if (node.nodeType === 3) return node.data;
      return node.childNodes.map(child => child.textContent).join('');
    },
    set(value) {
      node.childNodes.forEach(child => { child.parentNode = null; });
      node.childNodes = [];
      if (value) node.append(owner.createTextNode(String(value)));
    }
  });
  Object.defineProperty(node, 'innerHTML', {
    get() { return node.childNodes.map(child => child.outerHTML).join(''); },
    set(html) {
      node.childNodes.forEach(child => { child.parentNode = null; });
      node.childNodes = [];
      parseFragment(String(html), node, owner);
    }
  });
  Object.defineProperty(node, 'outerHTML', {
    get() {
      if (node.nodeType === 3) return escapeText(node.data);
      if (!node.tagName) return node.innerHTML;
      const attrs = Object.entries(node.attrs).map(([key, value]) => ' ' + key + '="' + String(value).replace(/"/g, '&quot;') + '"').join('');
      if (voidTags.has(node.tagName.toLowerCase())) return '<' + node.tagName.toLowerCase() + attrs + '>';
      return '<' + node.tagName.toLowerCase() + attrs + '>' + node.innerHTML + '</' + node.tagName.toLowerCase() + '>';
    }
  });
  node.getAttribute = name => Object.hasOwn(node.attrs, name) ? node.attrs[name] : null;
  node.setAttribute = (name, value) => {
    node.attrs[name] = String(value);
    if (name === 'hidden') node.hidden = true;
    if (name === 'id') node.attrs.id = String(value);
  };
  node.removeAttribute = name => {
    delete node.attrs[name];
    if (name === 'hidden') node.hidden = false;
  };
  node.toggleAttribute = (name, force) => {
    const on = force === undefined ? !Object.hasOwn(node.attrs, name) : !!force;
    if (on) node.setAttribute(name, '');
    else node.removeAttribute(name);
    return on;
  };
  node.append = (...items) => items.forEach(item => insertNode(node, item, null));
  node.prepend = (...items) => items.reverse().forEach(item => insertNode(node, item, node.firstChild));
  node.before = (...items) => items.forEach(item => insertNode(node.parentNode, item, node));
  node.after = (...items) => {
    const next = node.nextSibling;
    items.forEach(item => insertNode(node.parentNode, item, next));
  };
  node.remove = () => {
    if (!node.parentNode) return;
    node.parentNode.childNodes = node.parentNode.childNodes.filter(child => child !== node);
    node.parentNode = null;
  };
  node.replaceChildren = (...items) => {
    node.childNodes.forEach(child => { child.parentNode = null; });
    node.childNodes = [];
    node.append(...items);
  };
  node.contains = other => {
    let current = other;
    while (current) {
      if (current === node) return true;
      current = current.parentNode;
    }
    return false;
  };
  node.closest = selector => {
    let current = node;
    while (current && current.nodeType === 1) {
      if (matchesSelector(current, selector)) return current;
      current = current.parentElement;
    }
    return null;
  };
  node.querySelector = selector => node.querySelectorAll(selector)[0] || null;
  node.querySelectorAll = selector => queryAll(node.tagName === 'TEMPLATE' ? node.content : node, selector);
  node.addEventListener = (type, fn) => {
    (node.listeners[type] ||= []).push(fn);
  };
  node.dispatchEvent = event => {
    event.target ||= node;
    (node.listeners[event.type] || []).forEach(fn => fn(event));
    const handler = node['on' + event.type];
    if (typeof handler === 'function') handler(event);
    return true;
  };
  node.click = () => {
    if (node.disabled) return;
    node.dispatchEvent({type: 'click', preventDefault() {}, target: node});
  };
  node.focus = () => {};
  node.showModal = () => { node.open = true; };
  node.close = () => {
    node.open = false;
    if (typeof node.onclose === 'function') node.onclose();
  };
  node.insertAdjacentHTML = (position, html) => {
    const wrap = owner.createElement('div');
    wrap.innerHTML = html;
    const items = [...wrap.childNodes];
    if (position === 'afterbegin') node.prepend(...items);
    else if (position === 'beforeend') node.append(...items);
    else if (position === 'beforebegin') node.before(...items);
    else node.after(...items);
  };
  node.reportValidity = () => true;
  Object.defineProperty(node, 'nextSibling', {
    get() {
      if (!node.parentNode) return null;
      const list = node.parentNode.childNodes;
      return list[list.indexOf(node) + 1] || null;
    }
  });
  if (tag === 'template') node.content = makeFragment(owner);
  if (tag === 'a') {
    Object.defineProperty(node, 'href', {
      get() { return node.attrs.href || ''; },
      set(value) { node.attrs.href = String(value); }
    });
  }
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button') {
    Object.defineProperty(node, 'value', {
      get() { return node._value ?? node.attrs.value ?? ''; },
      set(value) { node._value = String(value); }
    });
  }
  return node;
}

const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

/**
 * 转义文本节点。
 * @param {string} text 原文。
 * @returns {string} 转义后的文本。
 */
function escapeText(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * 解码常见 HTML 实体。
 * @param {string} text 原文。
 * @returns {string} 解码后的文本。
 */
function decodeText(text) {
  return String(text).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

/**
 * 创建文档片段。
 * @param {object} owner 所属文档。
 * @returns {object} 片段节点。
 */
function makeFragment(owner) {
  const fragment = makeNode('', owner);
  fragment.nodeType = 11;
  fragment.tagName = '';
  return fragment;
}

/**
 * 把节点插入父节点。
 * @param {object} parent 父节点。
 * @param {object|string} item 子节点或文本。
 * @param {object|null} before 插入位置，空则追加。
 * @returns {void}
 */
function insertNode(parent, item, before) {
  if (!parent) return;
  const node = typeof item === 'string' ? parent.ownerDocument.createTextNode(item) : item;
  if (node.parentNode) node.remove();
  node.parentNode = parent;
  const index = before ? parent.childNodes.indexOf(before) : -1;
  if (index < 0) parent.childNodes.push(node);
  else parent.childNodes.splice(index, 0, node);
}

/**
 * 解析 HTML 片段并挂到指定父节点。
 * @param {string} html HTML 原文。
 * @param {object} parent 父节点。
 * @param {object} owner 所属文档。
 * @returns {void}
 */
function parseFragment(html, parent, owner) {
  const source = String(html);
  let index = 0, steps = 0;
  const stack = [parent];
  while (index < source.length) {
    if (++steps > 500000) throw Error('HTML 解析未前进');
    const current = stack.at(-1);
    if (source[index] !== '<') {
      const next = source.indexOf('<', index);
      const text = decodeText(source.slice(index, next < 0 ? source.length : next));
      if (text) current.append(owner.createTextNode(text));
      index = next < 0 ? source.length : next;
      continue;
    }
    if (source.startsWith('<!--', index)) {
      const end = source.indexOf('-->', index + 4);
      index = end < 0 ? source.length : end + 3;
      continue;
    }
    if (source.startsWith('<!', index) || source.startsWith('<?', index)) {
      const end = source.indexOf('>', index);
      index = end < 0 ? source.length : end + 1;
      continue;
    }
    if (source[index + 1] === '/') {
      const end = source.indexOf('>', index);
      const name = source.slice(index + 2, end).trim().toLowerCase();
      while (stack.length > 1 && stack.at(-1).tagName.toLowerCase() !== name) stack.pop();
      if (stack.length > 1) stack.pop();
      index = end < 0 ? source.length : end + 1;
      continue;
    }
    const end = source.indexOf('>', index);
    const raw = source.slice(index + 1, end);
    const selfClose = raw.endsWith('/');
    const body = selfClose ? raw.slice(0, -1) : raw;
    const name = body.trim().split(/\s+/, 1)[0].toLowerCase();
    const element = owner.createElement(name);
    for (const match of body.matchAll(/([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
      if (match[1].toLowerCase() === name) continue;
      const value = match[2] ?? match[3] ?? match[4] ?? '';
      element.setAttribute(match[1], decodeText(value));
      if (match[1] === 'hidden') element.hidden = true;
    }
    current.append(element);
    index = end < 0 ? source.length : end + 1;
    if (!voidTags.has(name) && !selfClose) {
      if (name === 'template') stack.push(element.content);
      else if (name === 'script' || name === 'style') {
        const close = source.toLowerCase().indexOf('</' + name + '>', index);
        element.textContent = source.slice(index, close < 0 ? source.length : close);
        index = close < 0 ? source.length : close + name.length + 3;
      } else stack.push(element);
    }
  }
}

/**
 * 判断元素是否匹配单个复合选择器。
 * @param {object} element 元素节点。
 * @param {string} compound 不含组合器的选择器。
 * @returns {boolean} 匹配时为 true。
 */
function matchCompound(element, compound) {
  if (!element || element.nodeType !== 1) return false;
  const parts = compound.match(/^[a-zA-Z][\w-]*|#[\w-]+|\.[\w-]+|\[[^\]]+\]/g) || [];
  return parts.every(part => {
    if (part[0] === '#') return element.id === part.slice(1);
    if (part[0] === '.') return element.classList.contains(part.slice(1));
    if (part[0] === '[') {
      const matched = part.slice(1, -1).match(/^([^\s=\]]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\]]+)))?$/);
      if (!matched) return false;
      const actual = element.getAttribute(matched[1]);
      if (matched[2] === undefined && matched[3] === undefined && matched[4] === undefined) return actual !== null;
      return actual === (matched[2] ?? matched[3] ?? matched[4]);
    }
    return element.tagName.toLowerCase() === part.toLowerCase();
  });
}

/**
 * 判断元素是否匹配完整选择器，支持逗号、后代和子代。
 * @param {object} element 元素节点。
 * @param {string} selector CSS 选择器。
 * @returns {boolean} 匹配时为 true。
 */
function matchesSelector(element, selector) {
  return selector.split(',').some(group => {
    const tokens = group.trim().split(/\s*(>)\s*|\s+/).filter(Boolean);
    let current = element;
    for (let i = tokens.length - 1; i >= 0; i--) {
      if (tokens[i] === '>') continue;
      if (!matchCompound(current, tokens[i])) return false;
      if (i === 0) return true;
      if (tokens[i - 1] === '>') {
        current = current.parentElement;
        i--;
      } else {
        let found = null;
        let parent = current.parentElement;
        while (parent) {
          if (matchCompound(parent, tokens[i - 1])) { found = parent; break; }
          parent = parent.parentElement;
        }
        if (!found) return false;
        current = found;
        i--;
      }
    }
    return true;
  });
}

/**
 * 在子树中收集匹配选择器的元素。
 * @param {object} root 起始节点。
 * @param {string} selector CSS 选择器。
 * @returns {object[]} 匹配到的元素。
 */
function queryAll(root, selector) {
  const found = [];
  const visit = node => {
    for (const child of node.childNodes || []) {
      if (child.nodeType === 1 && matchesSelector(child, selector)) found.push(child);
      if (child.nodeType === 1 && child.tagName !== 'TEMPLATE') visit(child);
      if (child.nodeType === 11) visit(child);
    }
  };
  visit(root);
  return found;
}

/**
 * 创建内存 localStorage。
 * @returns {{getItem: Function, setItem: Function, removeItem: Function}} 存储接口。
 */
function memoryStore() {
  const data = new Map();
  return {
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => { data.set(String(key), String(value)); },
    removeItem: key => { data.delete(key); }
  };
}

/**
 * 创建可加载入口脚本的浏览上下文。
 * @param {string} html 页面 HTML。
 * @param {string} pathname 页面路径，例如 `/hearts/`。
 * @returns {{window: object, document: object, load: Function}} 上下文。
 */
function createPage(html, pathname) {
  const document = makeNode('#document', null);
  document.nodeType = 9;
  document.ownerDocument = document;
  document.createElement = tag => makeNode(String(tag).toLowerCase(), document);
  document.createTextNode = text => {
    const node = makeNode('', document);
    node.nodeType = 3;
    node.data = String(text);
    return node;
  };
  document.createComment = text => {
    const node = makeNode('', document);
    node.nodeType = 8;
    node.data = String(text);
    return node;
  };
  document.getElementById = id => queryAll(document, '#' + id)[0] || null;
  document.querySelector = selector => queryAll(document, selector)[0] || null;
  document.querySelectorAll = selector => queryAll(document, selector);
  parseFragment(html, document, document);
  document.documentElement = document.querySelector('html');
  document.head = document.querySelector('head');
  document.body = document.querySelector('body');
  document.currentScript = null;
  document.hidden = false;
  const listeners = Object.create(null);
  document.addEventListener = (type, fn) => { (listeners[type] ||= []).push(fn); };
  const localStorage = memoryStore();
  const sessionStorage = memoryStore();
  const timers = [];
  const window = {
    document,
    localStorage,
    sessionStorage,
    location: {pathname, search: '', href: 'http://127.0.0.1' + pathname, origin: 'http://127.0.0.1', hash: ''},
    history: {state: null, replaceState() {}},
    matchMedia: query => ({
      matches: /min-width:\s*768px/.test(query) && /min-height:\s*600px/.test(query),
      addEventListener() {},
      addListener() {}
    }),
    addEventListener: (type, fn) => { (listeners[type] ||= []).push(fn); },
    dispatchEvent: event => { (listeners[event.type] || []).forEach(fn => fn(event)); },
    crypto: webcrypto,
    AudioContext: class {
      constructor() { this.state = 'suspended'; this.currentTime = 0; this.destination = {}; }
      resume() { this.state = 'running'; return Promise.resolve(); }
      createOscillator() {
        return {type: '', frequency: {value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}}, connect() { return this; }, start() {}, stop() {}};
      }
      createGain() {
        return {gain: {value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}}, connect() { return this; }};
      }
    },
    Event: class { constructor(type) { this.type = type; } },
    MutationObserver: class { observe() {} disconnect() {} },
    getComputedStyle: () => ({}),
    innerWidth: 1280,
    innerHeight: 800
  };
  window.window = window;
  window.globalThis = window;
  window.self = window;
  const sandbox = window;
  vm.createContext(sandbox);
  /**
   * 在当前页面执行浏览器脚本。
   * @param {string} name 相对 `release/public/` 的脚本路径。
   * @param {object} [dataset] currentScript.dataset。
   * @returns {void}
   * @throws {Error} 脚本执行失败时抛出。
   */
  function load(name, dataset) {
    document.currentScript = {dataset: dataset || {}, src: '/' + name};
    vm.runInContext(readPublic(name), sandbox, {filename: name});
  }
  /**
   * 按页面顺序在同一词法环境中执行多份脚本，保留 const/let 闭包。
   * @param {string[]} names 相对 `release/public/` 的脚本路径。
   * @param {object} [dataset] 最后一份脚本的 currentScript.dataset。
   * @returns {void}
   * @throws {Error} 脚本执行失败时抛出。
   */
  function loadAll(names, dataset) {
    document.currentScript = {dataset: dataset || {}, src: '/' + names.at(-1)};
    vm.runInContext(names.map(readPublic).join('\n;\n'), sandbox, {filename: names.join(',')});
  }
  sandbox.setTimeout = (fn, ms) => {
    const id = setTimeout(fn, ms);
    id.unref?.();
    timers.push(id);
    return id;
  };
  sandbox.clearTimeout = clearTimeout;
  sandbox.setInterval = (fn, ms) => {
    const id = setInterval(fn, ms);
    id.unref?.();
    timers.push(id);
    return id;
  };
  sandbox.clearInterval = clearInterval;
  sandbox.queueMicrotask = queueMicrotask;
  sandbox.URL = URL;
  sandbox.URLSearchParams = URLSearchParams;
  sandbox.console = console;
  return {window, document, load, loadAll, localStorage, timers};
}

/**
 * 打开指定游戏的单人页并挂载入口选择。
 * @param {string} id 游戏 ID。
 * @param {(values: object) => void} [onStart] 若提供，拦截单人开局而不进入牌桌。
 * @returns {object} 已渲染的页面上下文。
 * @throws {Error} 页面脚本执行失败时抛出。
 */
function openSolo(id, onStart) {
  const page = createPage(readPublic(id + '/index.html'), '/' + id + '/');
  page.window.SeatCard = () => '';
  const boot = [];
  if (id === 'klondike') {
    page.window.KlondikeDeals = require('../release/public/klondike/deals.js');
    boot.push('klondike/engine.js', 'gdy/rules.js', 'gdy/cards.js', 'klondike/faces.js');
  } else boot.push('gdy/rules.js', 'gdy/cards.js', id + '/engine.js');
  boot.push(id + '/game.js');
  page.loadAll(boot);
  if (onStart) {
    const solo = page.window.BoardSolo;
    page.window.BoardSolo = {
      pending: values => solo.pending(values),
      resume: values => solo.resume(values),
      start: values => onStart(values),
      learn: values => solo.learn?.(values),
      daily: values => solo.daily?.(values),
      book: values => solo.book?.(values),
      free: values => solo.free?.(values),
      setSound: on => solo.setSound?.(on)
    };
  }
  page.loadAll(['gdy/choice.js', 'gdy/board-entry.js'], {game: id});
  page.window.BoardEntry.render();
  return page;
}

/**
 * 打开指定游戏的联机入口页并挂载入口选择。
 * @param {string} id 游戏 ID。
 * @returns {object} 已渲染的页面上下文。
 * @throws {Error} 页面脚本执行失败时抛出。
 */
function openOnline(id) {
  const html = readPublic('online.html').replaceAll('{{title}}', id).replaceAll('{{cover}}', '/art/' + id + '-cover.webp');
  const page = createPage(html, '/' + id + '/');
  if (id === 'klondike') {
    page.window.KlondikeDeals = require('../release/public/klondike/deals.js');
    page.window.Klondike = require('../release/public/klondike/engine.js');
  } else {
    page.window[id === 'hearts' ? 'Hearts' : id === 'cribbage' ? 'Cribbage' : 'Gin'] =
      require('../release/public/' + id + '/engine.js');
  }
  page.loadAll(['gdy/choice.js', 'gdy/board-entry.js'], {game: id});
  page.window.BoardEntry.render();
  return page;
}

/**
 * 读取入口上当前可见的直选项。
 * @param {object} document 页面文档。
 * @returns {Record<string, string[]>} 以分组名为键的选项文本。
 */
function choiceMap(document) {
  return Object.fromEntries([...document.querySelectorAll('.cabinetChoice')].map(group => [
    group.querySelector('.choiceCaption span').textContent,
    [...group.querySelectorAll('button')].map(button => button.textContent)
  ]));
}

/**
 * 点击指定分组中的选项。
 * @param {object} document 页面文档。
 * @param {string} label 分组名。
 * @param {string} text 选项文本。
 * @returns {void}
 * @throws {AssertionError} 找不到分组或选项时断言失败。
 */
function pickChoice(document, label, text) {
  const group = [...document.querySelectorAll('.cabinetChoice')].find(item => item.querySelector('.choiceCaption span').textContent === label);
  assert.ok(group, '缺少直选分组 ' + label);
  const button = [...group.querySelectorAll('button')].find(item => item.textContent === text);
  assert.ok(button, label + ' 缺少选项 ' + text);
  button.click();
  const selected = [...document.querySelectorAll('.cabinetChoice')]
    .find(item => item.querySelector('.choiceCaption span').textContent === label)
    ?.querySelector('[aria-pressed="true"]');
  assert.equal(selected && selected.textContent, text, label + ' 未选中 ' + text);
}

/**
 * 创建只记录消息的联机座位。
 * @returns {{readyState: number, send: Function, last: object|undefined}} 模拟连接。
 */
function peer() {
  return {
    readyState: 1,
    send(raw) { this.last = JSON.parse(raw); }
  };
}

test('四款开局图标各自唯一且路径有效', () => {
  const svg = readPublic('gdy/entry-icons.svg');
  assert.match(svg, /viewBox="0 0 24 24"/);
  const ids = [...svg.matchAll(/<path id="([^"]+)"/g)].map(item => item[1]);
  assert.equal(new Set(ids).size, ids.length, '入口图标 ID 不得重复');
  const paths = cards.map(id => iconPath(svg, id).d);
  assert.equal(new Set(paths).size, paths.length, '四款图标路径不得重复');
  for (const id of cards) assert.doesNotMatch(iconPath(svg, id).d, /\sfill=/);
});

test('四款页面返回链接使用统一大厅返回样式', () => {
  for (const id of cards) assertHallReturn(readPublic(id + '/index.html'), id);
  assertHallReturn(readPublic('online.html'), 'online');
});

test('四款提供教学或独立练习，点选后不直接开局', () => {
  const klondike = openSolo('klondike');
  const extras = [...klondike.document.querySelectorAll('[data-board-action]')].map(item => item.textContent);
  assert.ok(extras.includes('每日挑战'));
  assert.ok(extras.includes('精选题册'));
  assert.ok(extras.includes('随机洗牌'));
  klondike.document.querySelector('[data-board-action="book"]').click();
  assert.equal(klondike.document.getElementById('heading').textContent, '精选题册');
  assert.equal(klondike.document.getElementById('play').hidden, true);
  klondike.document.getElementById('sheet').close();

  const hearts = openSolo('hearts');
  const heartsLesson = hearts.document.querySelector('[data-board-action="learn"]');
  assert.equal(heartsLesson.textContent, '教学');
  assert.equal(heartsLesson.title, '试一墩');
  heartsLesson.click();
  assert.match(hearts.document.getElementById('sheet').textContent, /试一墩|黑桃/);
  assert.ok(hearts.document.querySelector('.menu'));

  const cribbage = openSolo('cribbage');
  const cribLesson = cribbage.document.querySelector('[data-board-action="learn"]');
  assert.equal(cribLesson.title, '数牌例题');
  cribLesson.click();
  assert.match(cribbage.document.getElementById('panel').textContent, /试做例题/);
  assert.ok(cribbage.document.querySelector('.home'));

  const gin = openSolo('gin');
  const ginLesson = gin.document.querySelector('[data-board-action="learn"]');
  assert.equal(ginLesson.title, '新手教学');
  ginLesson.click();
  assert.match(gin.document.getElementById('panel').textContent, /试着组牌|同花色连续/);
  assert.ok(gin.document.querySelector('.poster'));
});

test('平板首页直选，选择不启动，单人开局才启动', () => {
  const expected = {
    klondike: {'牌局': ['短局残局', '完整接龙'], '翻牌方式': ['翻一张', '翻三张']},
    hearts: {'单人赛制': ['快速一副', '百分整场'], '电脑难度': ['悠闲', '认真', '老练']},
    cribbage: {'目标分': ['短局 31 分', '标准 121 分'], '电脑难度': ['学徒', '熟手', '领航员']},
    gin: {'单人赛制': ['单手局', '百分赛']}
  };
  const picks = {
    klondike: [['牌局', '完整接龙'], ['翻牌方式', '翻三张']],
    hearts: [['单人赛制', '百分整场'], ['电脑难度', '老练']],
    cribbage: [['目标分', '标准 121 分'], ['电脑难度', '领航员']],
    gin: [['单人赛制', '百分赛']]
  };
  for (const id of cards) {
    const seen = [];
    const live = openSolo(id, values => seen.push({...values}));
    assert.deepEqual(choiceMap(live.document), expected[id]);
    for (const [label, text] of picks[id]) pickChoice(live.document, label, text);
    assert.equal(seen.length, 0, id + ' 直选后不应立即开局');
    const start = live.document.getElementById('start');
    assert.equal(start.textContent.replace(/\s+/g, ''), '单人开局');
    start.click();
    assert.equal(seen.length, 1, id + ' 应在单人开局后启动');
    if (id === 'klondike') {
      assert.equal(seen[0].mode, 'full');
      assert.equal(seen[0].draw, '3');
    } else if (id === 'hearts') {
      assert.equal(seen[0].mode, 'match');
      assert.equal(seen[0].level, '2');
    } else if (id === 'cribbage') {
      assert.equal(seen[0].mode, '121');
      assert.equal(seen[0].level, '2');
    } else {
      assert.equal(seen[0].mode, 'match');
    }
  }
});

test('仅克里比奇目标分和纸牌接龙牌局翻牌共用建房，访客遵循房主设置', () => {
  assert.deepEqual(Object.keys(games.klondike.options).sort(), ['draw', 'mode']);
  assert.deepEqual(Object.keys(games.cribbage.options), ['mode']);
  assert.deepEqual(games.hearts.options, {});
  assert.deepEqual(games.gin.options, {});

  const klondike = openOnline('klondike');
  pickChoice(klondike.document, '牌局', '完整接龙');
  pickChoice(klondike.document, '翻牌方式', '翻三张');
  assert.equal(klondike.document.getElementById('entry').dataset.mode, 'full');
  assert.equal(klondike.document.getElementById('entry').dataset.draw, '3');

  const cribbage = openOnline('cribbage');
  pickChoice(cribbage.document, '目标分', '标准 121 分');
  assert.equal(cribbage.document.getElementById('entry').dataset.mode, '121');

  for (const id of ['hearts', 'gin']) {
    const page = openOnline(id);
    assert.equal(page.document.getElementById('entry').dataset.mode, undefined);
    pickChoice(page.document, '单人赛制', id === 'hearts' ? '百分整场' : '百分赛');
    assert.equal(page.document.getElementById('entry').dataset.mode, undefined);
  }

  const sent = [];
  function bootOnline(id, page) {
    page.window.ArcadeRoom = {
      open() {
        return {readyState: 1, send() {}, close() {}, onopen: null, onmessage: null, onclose: null};
      },
      send(_, message) { sent.push({id, op: message.op, opts: message.opts ? {...message.opts} : message.opts}); },
      read(event) { return JSON.parse(event.data); }
    };
    page.loadAll(['room-entry.js', 'online.js']);
    page.document.getElementById('nick').value = '甲';
    page.document.getElementById('entry').onsubmit({preventDefault() {}});
  }
  bootOnline('klondike', klondike);
  bootOnline('cribbage', cribbage);
  const heartsOnline = openOnline('hearts');
  pickChoice(heartsOnline.document, '单人赛制', '百分整场');
  bootOnline('hearts', heartsOnline);
  const ginOnline = openOnline('gin');
  pickChoice(ginOnline.document, '单人赛制', '百分赛');
  bootOnline('gin', ginOnline);

  const created = Object.fromEntries(sent.filter(item => item.op === 'create').map(item => [item.id, item.opts]));
  assert.deepEqual(created.klondike, {mode: 'full', draw: 3});
  assert.deepEqual(created.cribbage, {mode: '121'});
  assert.equal(created.hearts?.mode, undefined);
  assert.equal(created.gin?.mode, undefined);
  assert.ok(Object.hasOwn(created, 'hearts'));
  assert.ok(Object.hasOwn(created, 'gin'));

  const joinCmd = protocol.command('klondike', {op: 'join', name: '乙', code: '1234', opts: {mode: 'full', draw: 3}});
  assert.equal(joinCmd.opts, undefined);

  const cases = [
    ['klondike', {mode: 'full', draw: 3}, {mode: 'short', draw: 1}],
    ['cribbage', {mode: '121'}, {mode: '31'}],
    ['hearts', {}, {mode: 'match'}],
    ['gin', {}, {mode: 'match'}]
  ];
  for (const [id, hostOpts, guestOpts] of cases) {
    const service = new OnlineRooms(id, games[id]);
    const host = peer(), guest = peer();
    service.message(host, {op: 'create', name: '甲', opts: hostOpts});
    service.message(guest, {op: 'join', name: '乙', code: host.cabinet.code, opts: guestOpts});
    assert.deepEqual(host.cabinet.opts, id === 'klondike' || id === 'cribbage' ? hostOpts : {});
    assert.deepEqual(guest.last.opts, host.cabinet.opts);
    if (id === 'klondike' || id === 'cribbage') {
      service.message(host, {op: 'settings', opts: guestOpts});
      assert.deepEqual(host.cabinet.opts, guestOpts);
      assert.deepEqual(guest.last.opts, guestOpts);
    }
    service.message(host, {op: 'start'});
    assert.equal(host.cabinet.game.phase, 'play');
    if (id === 'cribbage') assert.match(host.cabinet.game.frame.status, /目标 31 分/);
    if (id === 'klondike') {
      assert.equal(host.cabinet.opts.mode, 'short');
      assert.equal(host.cabinet.opts.draw, 1);
    }
    service.close();
  }

  const crib = new OnlineRooms('cribbage', games.cribbage);
  const a = peer(), b = peer();
  crib.message(a, {op: 'create', name: '甲', opts: {mode: '121'}});
  crib.message(b, {op: 'join', name: '乙', code: a.cabinet.code, opts: {mode: '31'}});
  crib.message(a, {op: 'start'});
  assert.match(a.cabinet.game.frame.status, /目标 121 分/);
  crib.close();

  const deal = new OnlineRooms('klondike', games.klondike);
  const c = peer(), d = peer();
  deal.message(c, {op: 'create', name: '甲', opts: {mode: 'full', draw: 3}});
  deal.message(d, {op: 'join', name: '乙', code: c.cabinet.code, opts: {mode: 'short', draw: 1}});
  deal.message(c, {op: 'start'});
  assert.equal(c.cabinet.game.phase, 'play');
  assert.equal(c.cabinet.opts.draw, 3);
  assert.equal(c.cabinet.opts.mode, 'full');
  deal.close();
});
