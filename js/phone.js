// Phones and tablets: full screen, and a screen that does not go dark in the middle of a flight.
const root = document.documentElement, button = document.querySelector('#full'), help = document.querySelector('#fullHelp');
const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;
const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;      // opened from the home screen: already full
const now = () => document.fullscreenElement ?? document.webkitFullscreenElement ?? null;
const ask = root.requestFullscreen ?? root.webkitRequestFullscreen, leave = document.exitFullscreen ?? document.webkitExitFullscreen;
const paint = () => { button.hidden = !touch || installed() || !!now(); };

async function enter() {
  if (now()) return true;
  try { if (!ask) return false; await ask.call(root, { navigationUI: 'hide' }); screen.orientation?.lock?.('landscape').catch(() => {}); return true; } catch { return false; }
}
let lock = null;
async function stayAwake() { try { if (!document.hidden && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen'); } catch { /* low battery, or not allowed */ } }

let playing = false;
export const phone = {
  start() { playing = true; stayAwake(); if (touch && !installed()) enter(); },
  toggle() { if (now()) leave?.call(document); else enter(); },
};
button.onclick = async () => { if (!(await enter())) help.hidden = false; };      // Safari on iPhone may not allow it: show the way that always works
help.onclick = (e) => { if (e.target === help || e.target.closest('button')) help.hidden = true; };
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => { paint(); dispatchEvent(new Event('resize')); });
document.addEventListener('visibilitychange', () => { if (playing) stayAwake(); });
paint();
