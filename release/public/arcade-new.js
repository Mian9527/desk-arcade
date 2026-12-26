'use strict';
// 新批次游戏共用的小工具：本地存储、提示音、浮动提示。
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
  return { store, beep, toast };
})();
