'use strict';
(() => {
  function stylesheet(href) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.append(link);
  }
  stylesheet('cards.css');

  // The server injects the common poker table only for games with public plays.
  let pending;
  if (!window.ArcadeTable) {
    stylesheet('/game-table.css');
    const script = document.createElement('script');
    Object.assign(script.dataset, {kind:'cards', game:'zhajinhua', online:'1'});
    script.src = '/game-table.js';
    script.onload = () => { pending?.(); pending = null; };
    document.head.append(script);
  }

  window.ArcadeRender = ({ $, g, name, room }) => {
    const field = $('field'), rack = $('rack');
    $('table').hidden = true;
    rack.replaceChildren();
    field.replaceChildren();
    pending = null;
    if (g.phase === 'end') {
      window.ArcadeTable?.stop();
      if (g.board?.kind === 'showdown') {
        field.hidden = false;
        field.className = 'showdown';
        ZjhCards.results(field, g.board.hands, g.board.winner, name);
      }
      return;
    }
    const hand = document.createElement('div');
    hand.className = 'hand resultCards';
    hand.innerHTML = ZjhCards.hand(g.privateCards);
    // The common sizing pass detects faces only. Mark the three blind
    // positions too, without exposing any private rank or suit.
    if (!g.privateCards) {
      for (const card of hand.children) card.dataset.tablePart = 'piece';
    }
    rack.append(hand);
    rack.hidden = false;
    field.hidden = true;
    const call = Array.from($('moves').children).find(b => /^跟 /.test(b.textContent));
    call?.classList.add('primary');
    const draw = () => window.ArcadeTable.network({room,g,name,$});
    if (window.ArcadeTable) draw();
    else pending = draw;
  };
  window.ArcadeRender.stop = () => { pending = null; window.ArcadeTable?.stop(); };
})();
