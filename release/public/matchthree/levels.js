'use strict';
// Shared by the room gate and the solo level picker.
window.renderGemLevels = function(grid, cleared, bests, onPick) {
  grid.innerHTML = '';
  const next = MatchThree.LEVELS.findIndex((_,i) => !cleared.includes(i + 1));
  const recommended = next < 0 ? 1 : next + 1;
  function select(level) {
    for (const b of grid.children) {
      const n = Number(b.dataset.level);
      b.ariaPressed = String(n === level);
      b.className = (cleared.includes(n) ? 'done ' : '') + (n === level ? 'sel' : '');
    }
  }
  MatchThree.LEVELS.forEach((conf, i) => {
    const n = i + 1;
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.level = n;
    b.onclick = () => { select(n); onPick(n); };
    const detail = document.createElement('small');
    detail.textContent = cleared.includes(n) ? '✓ ' + (bests[n] || conf.target) : '目标 ' + conf.target;
    b.append('第 ' + n + ' 关', detail);
    grid.append(b);
  });
  select(recommended);
  return recommended;
};
