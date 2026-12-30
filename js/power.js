// How strong this computer is, so an older laptop starts out light instead of struggling first.
export function judge({ gpu = '', cores = 8 } = {}) {
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return 'none';            // no graphics chip in use at all
  if (/apple/i.test(gpu)) return 'strong';
  if (/intel|iris|\bu?hd graphics|radeon (pro )?[45]\d\d\b|geforce (gt|mx)? ?\d{3}m?\b|mali|adreno|powervr/i.test(gpu)) return 'weak';
  return cores <= 4 ? 'weak' : 'strong';
}
function look() {
  const say = new URLSearchParams(location.search).get('power'); if (/^(weak|strong|none)$/.test(say)) return { power: say, gpu: 'chosen in the address' };        // ?power=weak, for testing
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' }); if (!gl) return { power: 'none', gpu: '' };
    const e = gl.getExtension('WEBGL_debug_renderer_info'), gpu = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { power: judge({ gpu, cores: navigator.hardwareConcurrency }), gpu };
  } catch { return { power: 'weak', gpu: '' }; }
}
export const { power, gpu } = typeof document === 'undefined' ? { power: 'strong', gpu: '' } : look();
// Shapes and materials ask this while they are being made. `on` means simple surfaces and fewer corners.
export const plain = { on: false };

// Finds the quickest way to track bodies on this computer. It times the one in use, and if that is slow it tries the next.
// If the next turns out no better, it goes back and stays there.
export const WAYS = { strong: [['full', 'GPU'], ['lite', 'GPU'], ['lite', 'CPU']], weak: [['lite', 'CPU'], ['lite', 'GPU']] };      // an older graphics chip has its hands full drawing the game
export class Tuner {
  constructor(ways, { slow = 40, warm = 10, need = 30 } = {}) { Object.assign(this, { ways, slow, warm, need, at: 0, ms: [], seen: 0, best: null, done: ways.length < 2 }); }
  get way() { return this.ways[this.at]; }
  restart() { this.ms = []; this.seen = 0; }
  // Nothing is coming back at all: move on without waiting for times.
  stuck() { if (this.done || this.at + 1 >= this.ways.length) return null; this.restart(); this.at++; return this.way; }
  // Give it each frame's time. It answers with a way to switch to, or null to carry on.
  time(ms) {
    if (this.done || ++this.seen <= this.warm) return null;          // the first frames are always slow
    this.ms.push(ms); if (this.ms.length < this.need) return null;
    const typical = [...this.ms].sort((a, b) => a - b)[this.need >> 1]; this.restart();
    if (this.best && typical > this.best.typical * 0.9) { this.done = true; this.at = this.best.at; return this.way; }
    this.best = { at: this.at, typical };
    if (typical <= this.slow) return null;
    if (this.at + 1 >= this.ways.length) { this.done = true; return null; }
    this.at++; return this.way;
  }
}
