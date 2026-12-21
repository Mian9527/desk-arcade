'use strict';
(() => {
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = 'cards.css';
  document.head.append(style);
  const deck = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  deck.setAttribute('width', '0');
  deck.setAttribute('height', '0');
  deck.setAttribute('aria-hidden', 'true');
  document.body.append(deck);
  ArcadeKit.deck(deck);

  window.ArcadeRender = ({ $, g, name }) => {
    const field = $('field');
    field.hidden = false;
    $('table').hidden = true;
    if (g.board?.kind === 'showdown') {
      field.className = 'showdown';
      ZjhCards.results(field, g.board.hands, g.board.winner, name);
    } else {
      field.className = 'resultCards';
      field.innerHTML = ZjhCards.hand(g.privateCards);
    }
  };
})();
