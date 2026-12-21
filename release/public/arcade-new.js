'use strict';
// 新批次游戏共用的小工具：本地存储、提示音、浮动提示，以及复用《纸牌接龙》的牌面绘制。
window.ArcadeKit = (() => {
  function store(prefix) {
    return {
      get(k, d) { try { const v = localStorage.getItem('arcade.' + prefix + '.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
      set(k, v) { try { localStorage.setItem('arcade.' + prefix + '.' + k, JSON.stringify(v)); } catch {} }
    };
  }
  let ac;
  function beep(freq = 440, dur = 0.05, type = 'sine', vol = 0.04, on = true) {
    if (!on) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = freq; g.gain.value = vol;
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
    } catch {}
  }
  function toast(msg, ms = 2000) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg; el.classList.add('on');
    clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), ms);
  }
  // 复用《纸牌接龙》的 53 张 SVG 牌面（id 0-51 为明牌，52 为牌背）。
  function deck(el) {
    if (!el || !window.KlondikeArt) return;
    el.innerHTML = '<defs>' + Array.from({ length: 53 }, (_, i) => '<g id="card' + i + '">' + window.KlondikeArt.face(i) + '</g>').join('') + '</defs>';
  }
  function cardSvg(id) {
    return '<svg class="svgcard" viewBox="0 0 120 170" aria-hidden="true"><use href="#card' + id + '"/></svg>';
  }
  return { store, beep, toast, deck, cardSvg };
})();
