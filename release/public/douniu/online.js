'use strict';
// Keep cards in the document so the shared face and back styles apply.
const BullRoom = (() => {
  const host = document.createElement('div');
  host.id = 'bull-table';
  document.getElementById('stage').append(host);
  const style = document.createElement('style');
  style.textContent = `
    #bull-table{width:100%;min-width:0}
    #match #stage{display:block;justify-items:stretch;padding:0;background:none;border:none;box-shadow:none;overflow:visible}
    #match #surface,#match #status,#match #console{display:none}
    #match{max-width:2000px;grid-template-columns:minmax(0,1fr) clamp(250px,20vw,345px);gap:26px}
    @media(max-width:980px){
      #match{grid-template-columns:1fr;max-width:none}
      #match #players{display:grid;grid-template-columns:1fr 1fr}
    }`;
  document.head.append(style);
  host.innerHTML = `
    <link rel="stylesheet" href="style.css">
    <style>
      #bull-table{--cream:#fff1cd;--brass:#eac076;color:var(--cream);font:clamp(13px,1vw,19px)/1.5 "Microsoft YaHei",sans-serif}
      #bull-table #play{padding:0 1vw}
      #bull-table #felt{height:clamp(420px,69dvh,900px)}
      #bull-table #round{display:none}
      #tools{display:flex;align-items:center;justify-content:end;gap:8px;margin:0 0 22px}
      #tools button{padding:.25em .8em;font-size:.9em}
      #progress{margin-right:auto;color:#ffdc98}
      @media(max-height:550px){#bull-table #felt{height:315px;min-height:0}}
    </style>
    <div id="tools"><span id="progress"></span><button id="record">战绩</button><button id="soundBtn">音效开</button></div>
    <section id="play"></section>
    <dialog id="final"><h2>最终排名</h2><div id="ranking"></div><form method="dialog"><button>关闭</button></form></dialog>
    <dialog id="log"><h2>我的战绩</h2><div id="history"></div><form method="dialog"><button>回到牌桌</button></form></dialog>`;
  return host;
})();
