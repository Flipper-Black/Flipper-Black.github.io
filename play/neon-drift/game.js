// Portfolio edition of Neon Drift, using the original Endless presets and artwork.
const game = document.querySelector('#game');
const canvas = document.querySelector('#field');
const ctx = canvas.getContext('2d');
const hud = document.querySelector('#hud');
const menu = document.querySelector('#menu');
const paused = document.querySelector('#paused');
const results = document.querySelector('#results');
const pad = document.querySelector('#thumb-pad');
const chronoButton = document.querySelector('#chrono');
const distanceLabel = document.querySelector('#distance');
const coinLabel = document.querySelector('#coins');
const shieldMeter = document.querySelector('#shield-meter');
const shieldLabel = document.querySelector('#shield-text');
const difficultyLabel = document.querySelector('#active-difficulty');
const resultLabel = document.querySelector('#run-result');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const difficulties = {
  easy: { label: 'Easy', base: 1.2, ramp: 70, speed: 1.1, gap: .92, spacing: .93, shields: 3, reward: .7 },
  medium: { label: 'Medium', base: 1.8, ramp: 60, speed: 1.2, gap: .85, spacing: .86, shields: 2, reward: 1 },
  hard: { label: 'Hard', base: 4, ramp: 40, speed: 1.55, gap: .70, spacing: .72, shields: 1, reward: 2.5 },
  impossible: { label: 'Impossible', base: 6, ramp: 28, speed: 1.85, gap: .60, spacing: .60, shields: 1, reward: 5 }
};
const sovereign = {
  color: '#f0edff',
  shape: [[0,-24],[9,-7],[20,-12],[15,17],[5,10],[0,18],[-5,10],[-15,17],[-20,-12],[-9,-7]],
  steeringSpeed: .9 + .18 + 8 * .09,
  response: 12 + 5 + 8 * 3,
  chronoDuration: 5,
  chronoCooldown: 12,
  income: 1 + 1 + .15 + 8 * .25
};
const stardustShields = 2;
const bestKey = 'neon-drift-portfolio-bests';
const shipLine = .78;
const metersPerScreen = 375;
const held = new Set();

let width = 960;
let height = 600;
let scene = 'menu';
let run;
let audio;
let touch;
let frameId;
let previousTime;
let maxDistance = {};

try {
  const values = JSON.parse(localStorage.getItem(bestKey));
  for (const key of Object.keys(difficulties)) {
    if (Number.isFinite(values?.[key]) && values[key] > 0) maxDistance[key] = values[key];
  }
} catch {
  // A run can still be played without saved scores.
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function show(next) {
  scene = next;
  hud.hidden = next !== 'playing';
  menu.hidden = next !== 'menu';
  paused.hidden = next !== 'paused';
  results.hidden = next !== 'results';
  const focus = { menu: menu.querySelector('h1'), paused: paused.querySelector('h2'),
    results: results.querySelector('h2'), playing: canvas }[next];
  focus.focus({ preventScroll: true });
}

function resize() {
  width = game.clientWidth;
  height = game.clientHeight;
  const scale = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  draw(performance.now());
}

function sound(frequency, length = .1) {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audio ??= new Audio();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const oscillator = audio.createOscillator();
    const volume = audio.createGain();
    const time = audio.currentTime;
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(frequency, time);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * .5, time + length);
    volume.gain.setValueAtTime(.047, time);
    volume.gain.exponentialRampToValueAtTime(.001, time + length);
    oscillator.connect(volume);
    volume.connect(audio.destination);
    oscillator.start();
    oscillator.stop(time + length);
  } catch {
    // Sound is optional gameplay feedback.
  }
}

function syncHud() {
  const distance = `${Math.floor(run.distance)} m`;
  const coins = `${Math.floor(run.coins * sovereign.income * run.preset.reward)} coins`;
  const shields = `${run.shields} / ${run.maxShields} shields`;
  const ready = run.cooldown <= 0;
  if (distanceLabel.textContent !== distance) distanceLabel.textContent = distance;
  if (coinLabel.textContent !== coins) coinLabel.textContent = coins;
  if (shieldLabel.textContent !== shields) shieldLabel.textContent = shields;
  shieldMeter.max = run.maxShields;
  shieldMeter.value = run.shields;
  chronoButton.disabled = !ready;
  const label = run.slow > 0 ? 'Time slowed' : `Chrono ${Math.ceil(run.cooldown)}s`;
  if (!ready && chronoButton.textContent !== label) chronoButton.textContent = label;
  if (ready && !chronoButton.querySelector('kbd')) {
    const shortcut = document.createElement('kbd');
    shortcut.textContent = 'E';
    chronoButton.replaceChildren('Slow time ', shortcut);
  }
}

function start(key) {
  const preset = difficulties[key];
  if (!preset) return;
  const maxShields = preset.shields + stardustShields;
  run = {
    key, preset, maxShields, shields: maxShields, time: 0, distance: 0, coins: 0,
    x: .5, target: .5, velocity: 0, invincible: 0, nextGate: .6, gateCount: 0,
    slow: 0, cooldown: 0, gates: [], trail: [], particles: [],
    message: 'Find the gap', messageTime: 2, combo: 0
  };
  held.clear();
  difficultyLabel.textContent = preset.label;
  syncHud();
  show('playing');
  sound(620);
  wake();
}

function endTouch() {
  if (!touch) return;
  const { id } = touch;
  touch = undefined;
  run.target = run.x;
  run.velocity = 0;
  pad.classList.remove('dragging');
  pad.style.removeProperty('--thumb');
  if (pad.hasPointerCapture(id)) pad.releasePointerCapture(id);
}

function pause() {
  if (scene !== 'playing') return;
  held.clear();
  endTouch();
  cancelAnimationFrame(frameId);
  frameId = undefined;
  show('paused');
}

function resume() {
  if (scene !== 'paused') return;
  run.target = run.x;
  show('playing');
  wake();
}

function goToMenu() {
  run = undefined;
  show('menu');
  draw(performance.now());
}

function finish() {
  endTouch();
  const distance = Math.floor(run.distance);
  const oldBest = maxDistance[run.key] || 0;
  maxDistance[run.key] = Math.max(oldBest, distance);
  try {
    localStorage.setItem(bestKey, JSON.stringify(maxDistance));
  } catch {
    // Keep an in-memory best when browser storage is unavailable.
  }
  resultLabel.textContent = `${distance} m · ${run.preset.label} · Best ${maxDistance[run.key]} m`;
  show('results');
}

function chrono() {
  if (scene !== 'playing' || run.cooldown > 0) return;
  run.slow = sovereign.chronoDuration;
  run.cooldown = sovereign.chronoCooldown;
  notice('Chrono · Time slowed');
  sound(260, .25);
  syncHud();
}

function wake() {
  previousTime = undefined;
  frameId = requestAnimationFrame(frame);
}

function frame(now) {
  frameId = undefined;
  if (scene !== 'playing') return;
  const dt = previousTime === undefined ? 0 : Math.min(.035, (now - previousTime) / 1000);
  previousTime = now;
  update(dt);
  draw(now);
  if (scene === 'playing') frameId = requestAnimationFrame(frame);
}

function barrierSettings() {
  const preset = run.preset;
  const difficulty = preset.base + run.time / preset.ramp;
  const speed = (.24 + .20 * Math.log1p(difficulty)) * preset.speed;
  const separation = (.13 + .19 / (1 + difficulty * .9)) * preset.spacing;
  return {
    speed,
    interval: separation / speed,
    gap: (.12 + .24 / (1 + difficulty * .9)) * preset.gap,
    motion: Math.min(.11 * difficulty / (1 + difficulty), separation * .22),
    frequency: .8 + .5 * Math.log1p(difficulty)
  };
}

function spawnGate(settings, distance) {
  const previous = run.gates.at(-1)?.base ?? .5;
  const shift = Math.min(.38, settings.interval * .9 * .52);
  const base = clamp(previous + (Math.random() - .5) * shift * 2, .22, .78);
  const fork = run.gateCount++ % 7 === 4;
  run.gates.push({
    base, y: -.05, crossing: distance + .83 * metersPerScreen, passed: false,
    gap: fork ? Math.max(settings.gap, .15) : settings.gap,
    amplitude: fork ? 0 : settings.motion * (.55 + Math.random() * .45),
    frequency: settings.frequency, phase: Math.random() * Math.PI * 2,
    forkSide: fork ? (base <= .5 ? 1 : -1) : 0, energy: Math.random() < .8
  });
}

function openings(gate, time) {
  const center = gate.base + Math.sin(time * gate.frequency + gate.phase) * gate.amplitude;
  const width = gate.gap;
  const lanes = [{ center, width, bonus: 0 }];
  if (gate.forkSide) {
    const narrow = Math.min(width * .76, Math.max(.12, width * .52));
    lanes.push({ center: center + gate.forkSide * ((width + narrow) / 2 + .045), width: narrow, bonus: 5 });
  }
  return lanes;
}

function burst(color, count) {
  if (reducedMotion.matches) return;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 160;
    run.particles.push({ x: run.x * width, y: shipLine * height,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: .6, color });
  }
}

function notice(message) {
  run.message = message;
  run.messageTime = 1.3;
}

function crossGate(gate, time, shipX) {
  gate.passed = true;
  const clearanceAt = lane => lane.width / 2 - Math.abs(shipX - lane.center);
  const lane = openings(gate, time).reduce((best, candidate) =>
    clearanceAt(candidate) > clearanceAt(best) ? candidate : best);
  const half = lane.width / 2;
  const delta = Math.abs(shipX - lane.center);
  const clearance = half - delta - Math.max(.012, 12 / width);
  if (clearance <= 0) {
    run.combo = 0;
    if (run.invincible > 0) return;
    run.shields--;
    run.invincible = 1.1;
    burst('#ff668c', 32);
    sound(100, .25);
    if (run.shields > 0) notice('Shield hit');
    else finish();
    return;
  }
  if (delta < half * .28) {
    run.combo++;
    run.coins += gate.energy ? 3 : 1;
    burst(sovereign.color, 12);
    sound(500 + run.combo * 25);
    notice(run.combo > 1 ? `Perfect ×${run.combo}` : 'Perfect');
  } else {
    run.combo = 0;
    if (gate.energy && delta < half * .65) run.coins++;
    if (clearance <= Math.min(.018, half * .18)) {
      run.coins += 2;
      burst('#ffd36b', 22);
      sound(850, .08);
      notice('Near miss');
    }
  }
  if (lane.bonus) {
    run.coins += lane.bonus;
    notice('Bonus line');
  }
}

function update(realDt) {
  const dt = realDt * (run.slow > 0 ? .38 : 1);
  const previousDistance = run.distance;
  const previousX = run.x;
  run.time += dt;
  run.slow = Math.max(0, run.slow - realDt);
  run.cooldown = Math.max(0, run.cooldown - realDt);
  run.invincible = Math.max(0, run.invincible - dt);
  run.messageTime = Math.max(0, run.messageTime - dt);
  const settings = barrierSettings();
  run.distance += dt * settings.speed * metersPerScreen;
  const left = held.has('ArrowLeft') || held.has('a');
  const right = held.has('ArrowRight') || held.has('d');
  const direction = held.size ? Number(right) - Number(left) : clamp((run.target - run.x) * 10, -1, 1);
  run.velocity += (direction * sovereign.steeringSpeed - run.velocity) * (1 - Math.exp(-realDt * sovereign.response));
  run.x = clamp(run.x + run.velocity * realDt, .04, .96);
  if (held.size) run.target = run.x;
  run.nextGate -= dt;
  if (run.nextGate <= 0) {
    spawnGate(settings, previousDistance);
    run.nextGate += settings.interval;
  }
  for (const gate of run.gates) {
    gate.y = shipLine + (run.distance - gate.crossing) / metersPerScreen;
    if (gate.passed || gate.crossing > run.distance) continue;
    const fraction = clamp((gate.crossing - previousDistance) / (run.distance - previousDistance || 1), 0, 1);
    crossGate(gate, run.time - dt + dt * fraction, previousX + (run.x - previousX) * fraction);
    if (scene !== 'playing') return;
  }
  run.gates = run.gates.filter(gate => gate.y < 1.1);
  run.trail.unshift({ x: run.x * width, y: shipLine * height, life: .28 });
  if (run.trail.length > 30) run.trail.pop();
  for (const point of run.trail) {
    point.y += settings.speed * height * dt;
    point.life -= dt;
  }
  for (const point of run.particles) {
    point.x += point.vx * dt;
    point.y += point.vy * dt;
    point.life -= dt;
  }
  run.particles = run.particles.filter(point => point.life > 0);
  syncHud();
}

function drawBarrier(left, right, y, color, metal) {
  const width = right - left;
  ctx.fillStyle = '#070a10';
  ctx.fillRect(left, y - 8, width, 17);
  ctx.fillStyle = metal;
  ctx.fillRect(left, y - 7, width, 14);
  ctx.fillStyle = '#7891a8';
  ctx.fillRect(left, y - 6, width, 1);
  ctx.fillStyle = color;
  ctx.fillRect(left, y - 1, width, 2);
}

function drawGateCap(edge, y, offset, color) {
  const left = edge + offset;
  ctx.fillStyle = '#182534';
  ctx.fillRect(left, y - 12, 5, 24);
  ctx.fillStyle = color;
  ctx.fillRect(left + 1, y - 10, 3, 20);
}

function drawShip(now) {
  const color = sovereign.color;
  ctx.save();
  ctx.translate(run.x * width, height * shipLine);
  ctx.rotate(run.velocity * .22);
  ctx.globalAlpha = run.invincible > 0 && !reducedMotion.matches ? .65 + Math.sin(now * .03) * .25 : 1;

  const shadow = ctx.createRadialGradient(2, 5, 2, 2, 5, 25);
  shadow.addColorStop(0, '#0009');
  shadow.addColorStop(1, '#0000');
  ctx.fillStyle = shadow;
  ctx.fillRect(-23, -20, 50, 50);

  const hull = ctx.createLinearGradient(-17, -14, 16, 12);
  hull.addColorStop(0, '#e4f0fb');
  hull.addColorStop(.30, '#8394a8');
  hull.addColorStop(.53, '#3d4e63');
  hull.addColorStop(1, '#192430');
  ctx.beginPath();
  for (const [index, [px, py]] of sovereign.shape.entries()) {
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = hull;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#edf7ff33';
  ctx.fillRect(-23, -12, 46, 2);
  ctx.fillStyle = '#0e1724';
  ctx.fillRect(-23, 3, 46, 2);
  ctx.fillStyle = color;
  ctx.fillRect(-23, 8, 46, 2);

  const glass = ctx.createLinearGradient(-3, -12, 5, 4);
  glass.addColorStop(0, '#bcecff');
  glass.addColorStop(.35, '#426d89');
  glass.addColorStop(.66, '#142b44');
  glass.addColorStop(1, '#0a111e');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -4, 4, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

// Keep the scenery fixed while gates and ships move over it.
const skyline = [
  [.00,.09,.14], [.065,.055,.20], [.125,.082,.12], [.19,.046,.29],
  [.224,.08,.21], [.316,.07,.16], [.405,.09,.10], [.49,.062,.13],
  [.542,.095,.16], [.631,.057,.24], [.687,.092,.13], [.766,.053,.31],
  [.814,.083,.20], [.903,.061,.235], [.952,.048,.15]
];
function drawSkyline() {
  const horizon = height * .37;
  const heightScale = Math.min(height, width);
  for (const [left, width, height] of skyline) {
    const x = left * width, w = width * width, h = height * heightScale, y = horizon - h;
    ctx.fillStyle = '#101b2a';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#27374a';
    ctx.fillRect(x, y, w * .25, h);
    ctx.fillStyle = '#3b4f64';
    ctx.fillRect(x, y, w, 1);
    ctx.fillStyle = '#a19a7444';
    ctx.fillRect(x + w * .39, y + h * .21, w * .4, 1);
    ctx.fillRect(x + w * .44, y + h * .48, w * .24, 1);
  }
}

function drawGate(gate, accent) {
  const y = gate.y * height;
  const lanes = openings(gate, run.time).sort((a, b) => a.center - b.center);
  const color = gate.amplitude > .002 ? '#ff91de' : accent;
  const metal = ctx.createLinearGradient(0, y - 7, 0, y + 7);
  metal.addColorStop(0, '#54697b');
  metal.addColorStop(.26, '#263748');
  metal.addColorStop(.6, '#202f41');
  metal.addColorStop(1, '#0d1420');
  const caps = [];
  let left = 0;
  for (const lane of lanes) {
    const start = (lane.center - lane.width / 2) * width;
    const end = (lane.center + lane.width / 2) * width;
    const capColor = lane.bonus ? '#ffd678' : color;
    drawBarrier(left, start, y, color, metal);
    caps.push([start, -5, capColor], [end, 0, capColor]);
    if (!gate.passed && (lane.bonus || gate.energy)) {
      ctx.save();
      ctx.translate(lane.center * width, y);
      ctx.fillStyle = '#ffd678';
      if (lane.bonus) {
        ctx.textAlign = 'center';
        ctx.font = 'bold 14px system-ui';
        ctx.fillText('+5', 0, 4);
      } else {
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-4, -4, 8, 8);
      }
      ctx.restore();
    }
    left = end;
  }
  drawBarrier(left, width, y, color, metal);
  // Caps go last so the next barrier cannot cover them.
  for (const [edge, offset, capColor] of caps) drawGateCap(edge, y, offset, capColor);
}

function draw(now) {
  ctx.clearRect(0, 0, width, height);
  drawSkyline();
  if (!run) return;
  const accent = `hsl(${175 + Math.floor(run.time / 25) * 25} 85% 72%)`;
  const fog = ctx.createLinearGradient(0, 0, 0, height);
  fog.addColorStop(0, '#0b132328');
  fog.addColorStop(1, '#060a149c');
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, width, height);
  for (const gate of run.gates) drawGate(gate, accent);
  for (let i = 0; i < run.trail.length; i += 3) {
    const { x, y, life } = run.trail[i];
    const drift = Math.sin(i * 2) * 9;
    ctx.globalAlpha = Math.max(0, life) * 2;
    ctx.fillStyle = '#ffe69a';
    ctx.fillRect(x + drift - 1, y - 4, 2, 8);
    ctx.fillRect(x + drift - 4, y - 1, 8, 2);
  }
  for (const point of run.particles) {
    ctx.globalAlpha = point.life / .6;
    ctx.fillStyle = point.color;
    ctx.fillRect(point.x, point.y, 3, 3);
  }
  ctx.globalAlpha = 1;
  drawShip(now);
  if (scene !== 'playing' || run.messageTime <= 0) return;
  ctx.textAlign = 'center';
  ctx.font = '600 16px system-ui';
  ctx.fillStyle = accent;
  ctx.fillText(run.message, width / 2, height * .44, width * .9);
}

if (ctx) {
  new ResizeObserver(resize).observe(game);
  document.querySelector('#difficulties').hidden = false;
  document.querySelectorAll('[data-level]').forEach(button => {
    button.addEventListener('click', () => start(button.dataset.level));
  });
  document.querySelectorAll('[data-menu]').forEach(button => button.addEventListener('click', goToMenu));
  document.querySelector('#pause').addEventListener('click', pause);
  document.querySelector('#resume').addEventListener('click', resume);
  document.querySelector('#retry').addEventListener('click', () => start(run.key));
  chronoButton.addEventListener('click', chrono);

  canvas.addEventListener('pointermove', event => {
    if (scene !== 'playing' || event.pointerType !== 'mouse') return;
    const rect = canvas.getBoundingClientRect();
    run.target = clamp((event.clientX - rect.left) / rect.width, .04, .96);
  });
  pad.addEventListener('pointerdown', event => {
    if (scene !== 'playing' || touch || event.pointerType === 'mouse') return;
    event.preventDefault();
    touch = { id: event.pointerId, lastX: event.clientX };
    run.target = run.x;
    pad.setPointerCapture(touch.id);
    pad.classList.add('dragging');
  });
  pad.addEventListener('pointermove', event => {
    if (touch?.id !== event.pointerId || scene !== 'playing') return;
    const rect = pad.getBoundingClientRect();
    run.target = clamp(run.target + (event.clientX - touch.lastX) / (rect.width * .65), .04, .96);
    touch.lastX = event.clientX;
    pad.style.setProperty('--thumb', `${clamp(event.clientX - rect.left, 10, rect.width - 10)}px`);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    pad.addEventListener(type, event => {
      if (touch?.id === event.pointerId) endTouch();
    });
  }

  window.addEventListener('keydown', event => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (scene === 'playing' && ['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(key)) {
      event.preventDefault();
      held.add(key);
    }
    if (event.repeat) return;
    if (key === 'e') chrono();
    if (key === 'Escape' || key === 'p') {
      if (scene === 'playing') pause();
      else if (scene === 'paused') resume();
    }
  });
  window.addEventListener('keyup', event => {
    held.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  });
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
} else {
  menu.querySelector('p').textContent = 'A browser with Canvas support is needed to play.';
}
