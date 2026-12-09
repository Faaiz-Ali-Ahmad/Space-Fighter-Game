/* Space Fighter — neon pixel arcade shooter
 * Controls: ←/→ or A/D to move, Space / W / ↑ to fire, P or Esc to pause, M to mute.
 */
(() => {
'use strict';
const W = 480, H = 640;
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;

// ------------------------------------------------------------------ scaling
function fit() {
  const touch = matchMedia('(hover:none) and (pointer:coarse)').matches;
  const availH = innerHeight - (touch ? 90 : 24), availW = innerWidth - 16;
  const s = Math.max(.5, Math.min(availW / W, availH / H));
  cv.style.width = Math.floor(W * s) + 'px';
  cv.style.height = Math.floor(H * s) + 'px';
}
addEventListener('resize', fit); fit();

// ------------------------------------------------------------------ sprites
const PAL = { c: '#67e8f9', C: '#22d3ee', p: '#f472b6', P: '#db2777', v: '#a78bfa', V: '#7c3aed', l: '#a3e635', L: '#65a30d',
  a: '#fbbf24', A: '#d97706', w: '#ffffff', g: '#94a3b8', G: '#475569', r: '#fb7185', o: '#fb923c', k: '#0f172a' };
function sprite(rows, scale = 2) {
  const h = rows.length, w = rows[0].length;
  const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale;
  const x = c.getContext('2d');
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (PAL[ch]) { x.fillStyle = PAL[ch]; x.fillRect(i * scale, j * scale, scale, scale); } }));
  return c;
}
function tint(src, color) {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const x = c.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  return c;
}
const SPR = {
  ship: sprite([
    '.......c.......',
    '......cwc......',
    '......cwc......',
    '.....cCwCc.....',
    '.....CCvCC.....',
    '..p..CvvvC..p..',
    '..p.CCvwvCC.p..',
    '.pPcCCvvvCCcPp.',
    'pPPCCCCCCCCCPPp',
    'pP.CCC.C.CCC.Pp',
    '...aa.....aa...',
    '...o.......o...',
  ], 2),
  a1: [sprite(['..v.....v..', '...v...v...', '..vvvvvvv..', '.vvwvvvwvv.', 'vvvvvvvvvvv', 'v.vvvvvvv.v', 'v.v.....v.v', '...vv.vv...'], 2),
       sprite(['..v.....v..', 'v..v...v..v', 'v.vvvvvvv.v', 'vvvwvvvwvvv', 'vvvvvvvvvvv', '.vvvvvvvvv.', '..v.....v..', '.v.......v.'], 2)],
  a2: [sprite(['....pppp....', '.pppppppppp.', 'pppppppppppp', 'ppwwppppwwpp', 'pppppppppppp', '...pp..pp...', '..pp.pp.pp..', 'pp........pp'], 2),
       sprite(['....pppp....', '.pppppppppp.', 'pppppppppppp', 'ppwwppppwwpp', 'pppppppppppp', '..ppp..ppp..', '.pp..pp..pp.', '..pp....pp..'], 2)],
  a3: [sprite(['...ll...', '..llll..', '.llllll.', 'll.ll.ll', 'llllllll', '..l..l..', '.l.ll.l.', 'l.l..l.l'], 2),
       sprite(['...ll...', '..llll..', '.llllll.', 'll.ll.ll', 'llllllll', '.l.ll.l.', 'l......l', '.l....l.'], 2)],
  ufo: sprite(['.....rrrrrr.....', '...rrrrrrrrrr...', '..rrrrrrrrrrrr..', '.rr.rr.rr.rr.rr.', 'rrrrrrrrrrrrrrrr', '..rrr..rr..rrr..', '...r........r...'], 2),
  pw: { double: sprite(['.cc.cc.', 'cwccwcc', 'cwccwcc', 'cwccwcc', '.cc.cc.'], 2),
        rapid: sprite(['..aa...', '.aaa...', 'aaaaaa.', '...aaa.', '..aaa..', '.aa....'], 2),
        shield: sprite(['.lllll.', 'llwwwll', 'llwllll', 'lllwwll', '.lllll.', '..lll..'], 2),
        life: sprite(['.p...p.', 'ppp.ppp', 'pwppppp', 'ppppppp', '.ppppp.', '..ppp..', '...p...'], 2) },
};
SPR.shipFlash = tint(SPR.ship, '#ffffff');
['a1', 'a2', 'a3'].forEach(k => SPR[k + 'f'] = tint(SPR[k][0], '#ffffff'));

// ------------------------------------------------------------------ audio
const Audio = (() => {
  let ac = null, master = null, muted = localStorage.getItem('sf_mute') === '1';
  function init() {
    if (ac) return;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = muted ? 0 : .35; master.connect(ac.destination); } catch (e) { ac = null; }
  }
  function tone(type, f0, f1, dur, vol = .3, delay = 0) {
    if (!ac) return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .02);
  }
  function noise(dur, vol = .3, hp = 400) {
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'highpass'; f.frequency.value = hp; g.gain.value = vol;
    s.buffer = b; s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  return {
    init, get muted() { return muted; },
    toggle() { muted = !muted; localStorage.setItem('sf_mute', muted ? '1' : '0'); if (master) master.gain.value = muted ? 0 : .35; },
    shoot: () => tone('square', 880, 220, .09, .12),
    hit: () => { noise(.18, .35, 900); tone('square', 300, 60, .15, .15); },
    boom: () => { noise(.5, .5, 120); tone('sawtooth', 160, 30, .45, .2); },
    zap: () => tone('sawtooth', 220, 110, .12, .1),
    power: () => { [523, 659, 784, 1046].forEach((f, i) => tone('square', f, f, .08, .12, i * .06)); },
    hurt: () => { noise(.35, .5, 200); tone('square', 200, 40, .4, .2); },
    wave: () => { [392, 523, 659, 784].forEach((f, i) => tone('triangle', f, f, .14, .2, i * .1)); },
    ufo: () => tone('sine', 700, 900, .2, .05),
    step: (i) => tone('square', [110, 98, 87, 82][i % 4], [110, 98, 87, 82][i % 4] * .9, .07, .1),
  };
})();

// ------------------------------------------------------------------ input
const keys = {};
const pressed = new Set();
addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey) return; // leave browser shortcuts (Alt+← back, etc.) alone
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
  if (!keys[e.code]) pressed.add(e.code);
  keys[e.code] = true; Audio.init();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (state === 'play') state = 'pause'; });
const touch = { left: false, right: false, fire: false };
document.querySelectorAll('#touch button').forEach(b => {
  const k = b.dataset.k;
  const on = e => { e.preventDefault(); touch[k] = true; b.classList.add('on'); Audio.init(); if (state !== 'play') pressed.add('Enter'); };
  const off = e => { e.preventDefault(); touch[k] = false; b.classList.remove('on'); };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
});
cv.addEventListener('pointerdown', () => { Audio.init(); if (state !== 'play') pressed.add('Enter'); });
const left = () => keys.ArrowLeft || keys.KeyA || touch.left;
const right = () => keys.ArrowRight || keys.KeyD || touch.right;
const fire = () => keys.Space || keys.KeyW || keys.ArrowUp || touch.fire;
const took = (...codes) => codes.some(c => pressed.has(c));

// ------------------------------------------------------------------ game state
let state = 'title', t = 0;
let player, bullets, ebullets, aliens, parts, pows, floaters, ufo;
let score, hi = +localStorage.getItem('sf_hi') || 0, wave, lives, waveTime, totalTime, stepTimer, stepIdx, dir, shake, flash, banner;
const stars = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: Math.random() * 3 + .5 }));

function reset() {
  score = 0; wave = 0; lives = 3; totalTime = 0; shake = 0; flash = 0;
  player = { x: W / 2, y: H - 70, w: 30, h: 24, cd: 0, inv: 0, double: 0, rapid: 0, shield: 0 };
  nextWave();
}
function nextWave() {
  wave++; waveTime = 0;
  bullets = []; ebullets = []; parts = parts || []; pows = []; floaters = []; ufo = null;
  aliens = [];
  const rows = Math.min(5 + Math.floor(wave / 3), 6), cols = 8;
  const top = 80 + Math.min(wave - 1, 6) * 10;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const type = r === 0 ? 'a3' : r < 3 ? 'a2' : 'a1';
    const hp = type === 'a3' && wave >= 3 ? 2 : 1;
    aliens.push({ type, x: 52 + c * 48, y: top + r * 38, w: type === 'a2' ? 24 : 22, h: 16, hp, pts: { a1: 10, a2: 20, a3: 30 }[type] * wave, hit: 0 });
  }
  dir = 1; stepTimer = 0; stepIdx = 0;
  banner = { text: `WAVE ${wave}`, t: 2 };
  if (wave > 1) Audio.wave();
}

// ------------------------------------------------------------------ helpers
const rnd = (a, b) => a + Math.random() * (b - a);
const hitBox = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
function burst(x, y, color, n = 16, speed = 160) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = rnd(.3, 1) * speed;
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(.3, .8), max: .8, color, size: Math.random() < .3 ? 3 : 2 });
  }
}
function floater(x, y, text, color = '#fde68a') { floaters.push({ x, y, text, color, t: 1 }); }
function addScore(n) { score += n; if (score > hi) { hi = score; localStorage.setItem('sf_hi', hi); } }

// ------------------------------------------------------------------ update
function update(dt) {
  t += dt;
  for (const s of stars) { s.y += s.z * 20 * dt * (state === 'play' ? 1.5 : 1); if (s.y > H) { s.y = 0; s.x = Math.random() * W; } }
  updateParts(dt);
  if (state === 'title') { if (took('Enter', 'Space', 'KeyW', 'ArrowUp')) { Audio.init(); reset(); state = 'play'; Audio.wave(); } }
  else if (state === 'over') { if (t > .6 && took('Enter', 'Space', 'KeyR')) { reset(); state = 'play'; Audio.wave(); } }
  else if (state === 'pause') { if (took('KeyP', 'Escape', 'Enter')) state = 'play'; }
  else if (state === 'play') play(dt);
  if (took('KeyM')) Audio.toggle();
  pressed.clear();
}

function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .96; p.vy *= .96; p.life -= dt; if (p.life <= 0) parts.splice(i, 1); }
  for (let i = floaters.length - 1; i >= 0; i--) { const f = floaters[i]; f.y -= 30 * dt; f.t -= dt; if (f.t <= 0) floaters.splice(i, 1); }
  shake = Math.max(0, shake - dt * 30); flash = Math.max(0, flash - dt * 3);
  if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
}

function play(dt) {
  if (took('KeyP', 'Escape')) { state = 'pause'; return; }
  waveTime += dt; totalTime += dt;
  const P = player;
  // player
  const sp = 260;
  if (left()) P.x -= sp * dt;
  if (right()) P.x += sp * dt;
  P.x = Math.max(P.w / 2 + 4, Math.min(W - P.w / 2 - 4, P.x));
  P.cd -= dt; P.inv -= dt; P.double -= dt; P.rapid -= dt; P.shield -= dt;
  if (fire() && P.cd <= 0) {
    P.cd = P.rapid > 0 ? .1 : .24;
    if (P.double > 0) { bullets.push({ x: P.x - 9, y: P.y - 12, w: 3, h: 10, vy: -560 }, { x: P.x + 9, y: P.y - 12, w: 3, h: 10, vy: -560 }); }
    else bullets.push({ x: P.x, y: P.y - 14, w: 3, h: 10, vy: -560 });
    Audio.shoot();
  }
  // bullets
  for (let i = bullets.length - 1; i >= 0; i--) { const b = bullets[i]; b.y += b.vy * dt; if (b.y < -20) bullets.splice(i, 1); }
  for (let i = ebullets.length - 1; i >= 0; i--) { const b = ebullets[i]; b.y += b.vy * dt; b.x += (b.vx || 0) * dt; if (b.y > H + 20) ebullets.splice(i, 1); }

  // alien march: classic step movement, faster as fewer remain
  const total = Math.min(5 + Math.floor(wave / 3), 6) * 8;
  const frac = aliens.length / total;
  const interval = Math.max(.06, (.55 - Math.min(wave - 1, 8) * .035) * (.25 + .75 * frac));
  stepTimer -= dt;
  if (stepTimer <= 0 && aliens.length) {
    stepTimer = interval;
    let minX = Infinity, maxX = -Infinity;
    for (const a of aliens) { minX = Math.min(minX, a.x - a.w / 2); maxX = Math.max(maxX, a.x + a.w / 2); }
    const stepX = 10;
    if ((dir > 0 && maxX + stepX > W - 12) || (dir < 0 && minX - stepX < 12)) { dir *= -1; for (const a of aliens) a.y += 16; }
    else for (const a of aliens) a.x += stepX * dir;
    stepIdx++; Audio.step(stepIdx);
  }
  // alien fire: bottom alien of a random column
  const fireRate = .7 + wave * .25;
  if (aliens.length && Math.random() < fireRate * dt) {
    const shooter = aliens[Math.floor(Math.random() * aliens.length)];
    const below = aliens.filter(a => Math.abs(a.x - shooter.x) < 10 && a.y > shooter.y);
    const s = below.length ? below.reduce((m, a) => a.y > m.y ? a : m) : shooter;
    const aim = wave >= 4 && Math.random() < .35 ? (P.x - s.x) * .6 : 0;
    ebullets.push({ x: s.x, y: s.y + 10, w: 4, h: 8, vy: 220 + wave * 15, vx: aim, kind: s.type });
    Audio.zap();
  }
  // ufo
  if (!ufo && waveTime > 6 && Math.random() < .12 * dt) { const d = Math.random() < .5 ? 1 : -1; ufo = { x: d > 0 ? -30 : W + 30, y: 52, w: 32, h: 14, vx: 110 * d, pts: [50, 100, 150, 300][Math.floor(Math.random() * 4)] }; }
  if (ufo) { ufo.x += ufo.vx * dt; if (Math.floor(t * 6) % 2) Audio.ufo(); if (ufo.x < -50 || ufo.x > W + 50) ufo = null; }

  // collisions: player bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i]; let used = false;
    for (let j = aliens.length - 1; j >= 0; j--) {
      const a = aliens[j];
      if (hitBox(b, a)) {
        used = true; a.hp--; a.hit = .08;
        if (a.hp <= 0) {
          aliens.splice(j, 1); addScore(a.pts); floater(a.x, a.y, '+' + a.pts);
          burst(a.x, a.y, { a1: '#a78bfa', a2: '#f472b6', a3: '#a3e635' }[a.type], 18);
          shake = Math.max(shake, 3); Audio.hit();
          if (Math.random() < .07) dropPow(a.x, a.y);
        } else { burst(a.x, a.y, '#fff', 5, 80); Audio.zap(); }
        break;
      }
    }
    if (!used && ufo && hitBox(b, ufo)) {
      used = true; addScore(ufo.pts * wave); floater(ufo.x, ufo.y, '+' + ufo.pts * wave, '#fb7185');
      burst(ufo.x, ufo.y, '#fb7185', 40, 220); dropPow(ufo.x, ufo.y, true); ufo = null; shake = 8; Audio.boom();
    }
    if (used) bullets.splice(i, 1);
  }
  // bullets cancel each other
  for (let i = bullets.length - 1; i >= 0; i--) for (let j = ebullets.length - 1; j >= 0; j--) {
    if (bullets[i] && hitBox(bullets[i], ebullets[j])) { burst(ebullets[j].x, ebullets[j].y, '#fde68a', 6, 60); bullets.splice(i, 1); ebullets.splice(j, 1); addScore(5); break; }
  }
  // enemy bullets / aliens vs player
  const pBox = { x: P.x, y: P.y, w: P.w - 8, h: P.h - 6 };
  for (let j = ebullets.length - 1; j >= 0; j--) if (hitBox(ebullets[j], pBox)) { ebullets.splice(j, 1); hurt(); }
  for (const a of aliens) if (a.y + a.h / 2 >= P.y - P.h / 2) { lives = 0; hurt(true); break; }
  // powerups
  for (let i = pows.length - 1; i >= 0; i--) {
    const p = pows[i]; p.y += 90 * dt; p.t += dt;
    if (hitBox(p, { x: P.x, y: P.y, w: P.w, h: P.h })) {
      Audio.power(); burst(p.x, p.y, '#fff', 14, 120);
      if (p.kind === 'life') { lives = Math.min(5, lives + 1); floater(p.x, p.y, '+1 LIFE', '#f472b6'); }
      else { P[p.kind] = 10; floater(p.x, p.y, p.kind.toUpperCase() + '!', '#67e8f9'); }
      pows.splice(i, 1);
    } else if (p.y > H + 20) pows.splice(i, 1);
  }
  for (const a of aliens) a.hit = Math.max(0, a.hit - dt);
  // wave clear
  if (!aliens.length) {
    const bonus = Math.max(0, Math.round((60 - waveTime) * 10 * wave));
    if (bonus) { addScore(bonus); floater(W / 2, H / 2 + 40, `SPEED BONUS +${bonus}`, '#a3e635'); }
    nextWave();
  }
}
function dropPow(x, y, rare = false) {
  const kinds = rare || Math.random() < .15 ? ['life', 'shield', 'double'] : ['double', 'rapid', 'shield'];
  pows.push({ x, y, w: 16, h: 14, t: 0, kind: kinds[Math.floor(Math.random() * kinds.length)] });
}
function hurt(fatal = false) {
  const P = player;
  if (!fatal && (P.inv > 0)) return;
  if (!fatal && P.shield > 0) { P.shield = 0; P.inv = .8; burst(P.x, P.y, '#a3e635', 24, 180); Audio.zap(); return; }
  lives = fatal ? 0 : lives - 1; P.inv = 2; shake = 14; flash = 1;
  burst(P.x, P.y, '#67e8f9', 40, 240); burst(P.x, P.y, '#fb923c', 30, 160); Audio.hurt();
  if (lives <= 0) { state = 'over'; t = 0; Audio.boom(); }
}

// ------------------------------------------------------------------ render
function txt(s, x, y, size = 10, color = '#e6edf3', align = 'center', glow = 0) {
  ctx.font = `${size}px 'Press Start 2P', monospace`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (glow) { ctx.shadowColor = color; ctx.shadowBlur = glow; }
  ctx.fillStyle = color; ctx.fillText(s, x, y); ctx.shadowBlur = 0;
}
function drawSpr(img, x, y) { ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2)); }

function render() {
  ctx.save();
  if (shake > 0) ctx.translate(rnd(-shake, shake) * .5, rnd(-shake, shake) * .5);
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#05060f'); g.addColorStop(1, '#140b2b');
  ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
  for (const s of stars) { ctx.globalAlpha = .25 + s.z * .22; ctx.fillStyle = s.z > 2.6 ? '#c4f1ff' : '#fff'; ctx.fillRect(s.x | 0, s.y | 0, s.z > 2 ? 2 : 1, s.z > 2 ? 2 : 1); }
  ctx.globalAlpha = 1;
  // grid floor
  ctx.strokeStyle = 'rgba(167,139,250,.12)'; ctx.lineWidth = 1;
  for (let i = 0; i < 8; i++) { const y = H - 40 + i * i * 1.5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  if (state === 'title') renderTitle();
  else {
    renderGame();
    if (state === 'pause') overlay('PAUSED', 'P / ESC TO RESUME', '#67e8f9');
    if (state === 'over') renderOver();
  }
  // particles + floaters on top
  for (const p of parts) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; ctx.fillRect(p.x | 0, p.y | 0, p.size, p.size); }
  ctx.globalAlpha = 1;
  for (const f of floaters) { ctx.globalAlpha = Math.min(1, f.t * 2); txt(f.text, f.x, f.y, 8, f.color, 'center', 6); }
  ctx.globalAlpha = 1;
  ctx.restore();
  if (flash > 0) { ctx.fillStyle = `rgba(251,113,133,${flash * .35})`; ctx.fillRect(0, 0, W, H); }
  // scanlines
  ctx.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
}

function renderGame() {
  const P = player;
  // HUD
  txt('SCORE', 16, 18, 8, '#7d8aa5', 'left'); txt(String(score).padStart(6, '0'), 16, 32, 10, '#67e8f9', 'left', 8);
  txt('HI', W / 2, 18, 8, '#7d8aa5'); txt(String(hi).padStart(6, '0'), W / 2, 32, 10, '#f472b6', 'center', 8);
  txt('WAVE ' + wave, W - 16, 18, 8, '#7d8aa5', 'right'); txt(fmtTime(totalTime), W - 16, 32, 10, '#a3e635', 'right', 8);
  for (let i = 0; i < lives; i++) ctx.drawImage(SPR.pw.life, 16 + i * 18, H - 22);
  let px = W - 16;
  for (const k of ['shield', 'rapid', 'double']) if (P[k] > 0) { const img = SPR.pw[k]; px -= img.width + 6; if (P[k] > 2 || Math.floor(t * 8) % 2) ctx.drawImage(img, px, H - 22); }
  ctx.fillStyle = '#1f2a44'; ctx.fillRect(0, H - 32, W, 1);
  // ufo
  if (ufo) { ctx.shadowColor = '#fb7185'; ctx.shadowBlur = 12; drawSpr(SPR.ufo, ufo.x, ufo.y); ctx.shadowBlur = 0; }
  // aliens
  const frame = stepIdx % 2;
  for (const a of aliens) {
    const img = a.hit > 0 ? SPR[a.type + 'f'] : SPR[a.type][frame];
    ctx.shadowColor = { a1: '#7c3aed', a2: '#db2777', a3: '#65a30d' }[a.type]; ctx.shadowBlur = 8;
    drawSpr(img, a.x, a.y);
  }
  ctx.shadowBlur = 0;
  // powerups
  for (const p of pows) { ctx.shadowColor = '#fff'; ctx.shadowBlur = 6 + Math.sin(p.t * 10) * 4; drawSpr(SPR.pw[p.kind], p.x, p.y); }
  ctx.shadowBlur = 0;
  // bullets
  ctx.shadowBlur = 10;
  for (const b of bullets) { ctx.shadowColor = '#67e8f9'; ctx.fillStyle = '#e0faff'; ctx.fillRect(b.x - 1.5, b.y - 5, 3, 10); }
  for (const b of ebullets) { const c = { a1: '#a78bfa', a2: '#f472b6', a3: '#a3e635' }[b.kind] || '#fb7185'; ctx.shadowColor = c; ctx.fillStyle = c;
    const z = Math.floor(t * 12) % 2; ctx.fillRect(b.x - 2 + (z ? 1 : -1), b.y - 4, 2, 4); ctx.fillRect(b.x - 2 + (z ? -1 : 1), b.y, 2, 4); }
  ctx.shadowBlur = 0;
  // player
  if (state !== 'over' && (P.inv <= 0 || Math.floor(t * 14) % 2)) {
    // engine flame
    ctx.fillStyle = Math.floor(t * 20) % 2 ? '#fb923c' : '#fbbf24';
    ctx.fillRect(P.x - 9, P.y + 12, 3, 4 + Math.random() * 4); ctx.fillRect(P.x + 6, P.y + 12, 3, 4 + Math.random() * 4);
    ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 14; drawSpr(SPR.ship, P.x, P.y); ctx.shadowBlur = 0;
    if (P.shield > 0) { ctx.strokeStyle = `rgba(163,230,53,${.5 + Math.sin(t * 8) * .3})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(P.x, P.y, 22, 0, Math.PI * 2); ctx.stroke(); }
  }
  if (banner) { const a = Math.min(1, banner.t * 2); ctx.globalAlpha = a; txt(banner.text, W / 2, H / 2 - 20, 22, '#fde68a', 'center', 16); txt('GET READY', W / 2, H / 2 + 14, 8, '#e6edf3'); ctx.globalAlpha = 1; }
}

function overlay(title, sub, color) {
  ctx.fillStyle = 'rgba(5,6,15,.7)'; ctx.fillRect(0, 0, W, H);
  txt(title, W / 2, H / 2 - 16, 22, color, 'center', 16);
  if (Math.floor(t * 2) % 2 === 0) txt(sub, W / 2, H / 2 + 20, 8, '#e6edf3');
}
function renderOver() {
  ctx.fillStyle = 'rgba(5,6,15,.78)'; ctx.fillRect(0, 0, W, H);
  txt('GAME OVER', W / 2, 200, 26, '#fb7185', 'center', 18);
  txt('SCORE', W / 2 - 90, 270, 8, '#7d8aa5'); txt(String(score), W / 2 - 90, 290, 14, '#67e8f9', 'center', 8);
  txt('BEST', W / 2 + 90, 270, 8, '#7d8aa5'); txt(String(hi), W / 2 + 90, 290, 14, '#f472b6', 'center', 8);
  txt(`WAVE ${wave}  ·  ${fmtTime(totalTime)}`, W / 2, 340, 9, '#a3e635');
  if (score >= hi && score > 0) txt('NEW HIGH SCORE!', W / 2, 380, 10, '#fde68a', 'center', 12);
  if (t > .6 && Math.floor(t * 2) % 2 === 0) txt('PRESS SPACE / TAP TO RETRY', W / 2, 450, 8, '#e6edf3');
}
function renderTitle() {
  const bob = Math.sin(t * 2) * 6;
  txt('SPACE', W / 2, 150 + bob, 40, '#67e8f9', 'center', 22);
  txt('FIGHTER', W / 2, 200 + bob, 40, '#f472b6', 'center', 22);
  txt('NEON ARCADE EDITION', W / 2, 245, 8, '#a78bfa');
  const f = Math.floor(t * 2) % 2;
  [['a3', 30], ['a2', 20], ['a1', 10]].forEach(([k, p], i) => {
    drawSpr(SPR[k][f], W / 2 - 60, 300 + i * 36); txt(`= ${p} PTS`, W / 2 + 30, 300 + i * 36, 9, '#e6edf3');
  });
  drawSpr(SPR.ufo, W / 2 - 60, 408); txt('= ???', W / 2 + 30, 408, 9, '#fb7185');
  if (f === 0) txt('PRESS SPACE OR TAP TO START', W / 2, 480, 9, '#fde68a', 'center', 10);
  txt('MOVE ← → / A D   FIRE SPACE', W / 2, 530, 7, '#7d8aa5');
  txt('P PAUSE   M MUTE' + (Audio.muted ? ' (OFF)' : ''), W / 2, 550, 7, '#7d8aa5');
  if (hi) txt('HI ' + hi, W / 2, 590, 8, '#f472b6');
  drawSpr(SPR.ship, W / 2 + Math.sin(t) * 80, 620);
}
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ------------------------------------------------------------------ loop (fixed step)
parts = []; floaters = [];
let last = performance.now(), acc = 0;
const STEP = 1 / 120;
function frame(now) {
  acc += Math.min(.1, (now - last) / 1000); last = now;
  while (acc >= STEP) { update(STEP); acc -= STEP; }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__sf = { get state() { return state; }, get score() { return score; }, get wave() { return wave; }, get aliens() { return aliens ? aliens.length : 0; } };
})();
