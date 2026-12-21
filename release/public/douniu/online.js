'use strict';
// Keep the shared room controls and isolate the felt from the generic room CSS.
const BullRoom = (() => {
  const host = document.createElement('div');
  host.id = 'bull-table';
  document.getElementById('stage').append(host);
  const root = host.attachShadow({mode:'open'});
  const style = document.createElement('style');
  style.textContent = `
    #bull-table{width:100%;min-width:0}
    #match #stage{display:block;justify-items:stretch;padding:0;background:none;border:none;box-shadow:none;overflow:visible}
    #match #surface,#match #status,#match #console{display:none}
    #match{max-width:2000px;grid-template-columns:minmax(0,1fr) clamp(250px,20vw,345px);gap:14px}
    @media(max-width:980px){
      #match{grid-template-columns:1fr;max-width:none}
      #match #players{display:grid;grid-template-columns:1fr 1fr}
    }`;
  document.head.append(style);
  root.innerHTML = `
    <link rel="stylesheet" href="style.css">
    <style>
      :host{display:block;--cream:#fff1cd;--brass:#eac076;color:var(--cream);font:clamp(13px,1vw,19px)/1.5 "Microsoft YaHei",sans-serif}
      #play{padding:0 1vw}
      #felt{height:62dvh;min-height:440px}
      #hand .card{width:min(10vw,11.2dvh)}
      .fan>*{width:min(3.9vw,6.1dvh)}
      .seat{font-size:clamp(12px,1vw,18px)}
      .identity b{overflow:hidden;text-overflow:ellipsis;max-width:5em}
      #center{top:37%}
      #center svg{height:4.5dvh}
      #phase{font-size:clamp(18px,3dvh,42px)}
      #buttons button{min-width:0;padding:.55em 1.1em}
      #tools{display:flex;align-items:center;justify-content:end;gap:8px;margin:0 0 10px}
      #tools button{padding:.25em .8em;font-size:.9em}
      #progress{margin-right:auto;color:#ffdc98}
      @media(max-width:980px),(max-aspect-ratio:6/5){
        #felt{height:62dvh}
        #hand .card{width:min(15vw,10dvh)}
        .fan>*{width:min(8vw,6dvh)}
        .fan>*+*,.fan:has(.svgcard)>*+*{margin-left:max(-3.8vw,-2.6dvh)}
        #buttons button{padding:.6em 1.8vw}
      }
      @media(max-aspect-ratio:6/5){#center{top:47%}}
    </style>
    <div id="tools"><span id="progress"></span><button id="record">战绩</button><button id="soundBtn">音效开</button></div>
    <section id="play"></section>
    <dialog id="final"><h2>最终排名</h2><div id="ranking"></div><form method="dialog"><button>关闭</button></form></dialog>
    <dialog id="log"><h2>我的战绩</h2><div id="history"></div><form method="dialog"><button>回到牌桌</button></form></dialog>`;
  return root;
})();
