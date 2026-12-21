'use strict';
const ZjhCards = (() => {
  const suits = ['黑桃', '红心', '梅花', '方块'];
  function hand(cards) {
    return (cards || [null, null, null]).map(c => {
      const id = c ? c.s * 13 + (c.r === 14 ? 0 : c.r - 1) : 52;
      const label = c ? suits[c.s] + Zhajinhua.rankText(c.r) : '牌背';
      return '<span class="pcard" role="img" aria-label="' + label + '">' + ArcadeKit.cardSvg(id) + '</span>';
    }).join('');
  }

  function results(box, players, winner, name) {
    box.replaceChildren(...players.map((p, i) => {
      const group = document.createElement('div');
      const title = document.createElement('strong');
      const row = document.createElement('div');
      const detail = document.createElement('span');
      group.className = i === winner ? 'winning' : '';
      title.textContent = name(i);
      row.className = 'resultCards';
      row.innerHTML = hand(p.cards);
      const status = i === winner ? '赢家' : p.folded ? (p.last === '比牌落败' ? p.last : '已弃牌') : '';
      detail.textContent = Zhajinhua.evaluate(p.cards).name + (status ? ' · ' + status : '');
      group.append(title, row, detail);
      return group;
    }));
  }
  return { hand, results };
})();
