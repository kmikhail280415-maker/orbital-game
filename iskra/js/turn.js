// A phone held upright gets the whole game turned on its side. The game runs in a frame,
// so its sizes, media queries and touches are already in the turned coordinates.
const frame = document.getElementById('game'), safe = document.getElementById('safe');
const phone = matchMedia('(pointer: coarse)');

function fit() {
  const v = visualViewport, w = v?.width || innerWidth, h = v?.height || innerHeight, x = v?.offsetLeft || 0, y = v?.offsetTop || 0;
  const turned = phone.matches && h > w, s = getComputedStyle(safe);
  frame.style.width = (turned ? h : w) + 'px'; frame.style.height = (turned ? w : h) + 'px';
  frame.style.transform = turned ? `translate(${x + w}px,${y}px) rotate(90deg)` : `translate(${x}px,${y}px)`;
  const root = frame.contentDocument?.documentElement; if (!root) return;
  root.classList.toggle('turned', turned);
  // Notch and home bar: the game's left side is the top of an upright phone.
  const from = turned ? { l: 'Top', t: 'Right', r: 'Bottom', b: 'Left' } : { l: 'Left', t: 'Top', r: 'Right', b: 'Bottom' };
  for (const k in from) root.style.setProperty('--s' + k, s['padding' + from[k]]);
}
// Safari can report the old size for a moment after a real turn.
const turn = () => { fit(); requestAnimationFrame(fit); setTimeout(fit, 250); };

fit();
frame.addEventListener('load', () => { fit(); frame.contentWindow.focus(); });
addEventListener('resize', fit); addEventListener('orientationchange', turn); addEventListener('pageshow', turn);
visualViewport?.addEventListener('resize', fit); visualViewport?.addEventListener('scroll', fit); phone.addEventListener?.('change', fit);
// Works only in full screen or from the home screen; elsewhere the turn above is enough.
if (phone.matches) screen.orientation?.lock?.('landscape').catch(() => {});
