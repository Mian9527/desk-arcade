'use strict';
(()=>{
const PUZZLE_SOUND_MUTE_PATH = 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6';

const PUZZLE_SOUND_ON_PATH = 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q6 7 0 14';

function paint(button,on){
  if (!button || typeof button.setAttribute !== 'function' || !button.classList) {
    throw new TypeError('音效按钮无效');
  }

  const enabled = Boolean(on);
  const svgNS = 'http://www.w3.org/2000/svg';

  button.classList.add('arcadeSoundTrigger');
  button.title = enabled ? '关闭音效' : '开启音效';
  button.setAttribute('aria-label', '音效');
  button.setAttribute('aria-pressed', enabled ? 'true' : 'false');

  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');

  const path = document.createElementNS(svgNS, 'path');
  path.setAttribute('d', enabled ? PUZZLE_SOUND_ON_PATH : PUZZLE_SOUND_MUTE_PATH);

  svg.appendChild(path);
  button.replaceChildren(svg);
};

// Each game remembers its own preference. Both Rummikub modes share one key.
window.bindPuzzleSound=(button,game)=>{
  const settings=ArcadeKit.store(game);
  let enabled=settings.get('sound',true)!==false;
  const beep=(hz=540,duration=.06,volume=.035)=>{
    if(enabled&&!document.hidden&&!window.seatScreen)ArcadeKit.beep(hz,duration,'sine',volume);
  };
  paint(button,enabled);
  button.onclick=()=>{
    enabled=!enabled;
    settings.set('sound',enabled);
    paint(button,enabled);
    beep();
  };
  return beep;
};
})();
