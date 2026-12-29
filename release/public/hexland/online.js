'use strict';
const IslandRoom = (() => {
  const learn = document.createElement('a');
  learn.href = './?solo=1&tutorial=1';
  learn.textContent = '新手教学 · 跟着建营地';
  learn.id = 'learnHexland';
  document.querySelector('#entry a.gold').after(learn);
  const host = document.createElement('div');
  document.getElementById('stage').append(host);
  const style = document.createElement('style');
  style.textContent = `
    #entry #learnHexland{display:grid;place-items:center;min-height:44px;background:#124757;color:#fff2c8;border:1px solid #79b9bc;border-radius:12px;font-weight:700;text-decoration:none}
    #entry #learnHexland:hover{background:#226875}
    #match{max-width:2000px;grid-template-columns:minmax(0,1fr) 240px}
    #match #stage{display:block;background:none;border:0;padding:0;min-width:0}
    #match #surface,#match #console,#match #status{display:none}
    @media(max-width:1250px){#match{grid-template-columns:1fr}}
  `;
  document.head.append(style);
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `
    <link rel="stylesheet" href="/arcade-new.css">
    <link rel="stylesheet" href="style.css">
    <style>
      :host{display:block;color:#f5efdf;--panel:#0f2a37eb;--ink:#f5efdf;--muted:#a9c0c9;
        --gold:#ffc963;--gold2:#e09b3d;--line:#ffffff22;--good:#67d6a3;--bad:#ff7b7b;--radius:18px}
      .hexland #play .desk{grid-template-columns:minmax(0,1fr) clamp(335px,30vw,470px)}
      .hexland .board>svg{height:min(69dvh,45vw)}
      .hexland .seat b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      @media(max-width:930px){.hexland #play .desk{grid-template-columns:1fr}.hexland .board>svg{height:58vw}}
    </style>
    <div class="hexland boardgame">
      <button id="sound" data-act="sound">音效开</button>
      <div id="app"></div><aside id="warning" hidden></aside>
      <dialog id="sheet" aria-labelledby="heading"></dialog>
    </div>`;
  return root;
})();
