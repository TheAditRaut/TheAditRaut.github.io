'use strict';
{
const $ = id => document.getElementById(id);
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--${fill})" ${extra}/>`;

/* ---------- Hero: pick and place cell ----------
   The arm is solved in its own (reach, height) plane with two-link inverse
   kinematics, then turned about the base (yaw) and projected onto the screen. */
const BASE = {x: 1050, y: 470}, L1 = 195, L2 = 185, TOOL = 62;
const W = 62, H = 54, GAP = 112, PICK_X = 815, BELT = 560, DECK = 588;
const SLOTS = [1196, 1272, 1348], CARRY = 300;
const COLORS = ['prime', 'second', 'pale'];

const box = c => rect(-W / 2, 0, W, H, COLORS[c], 'rx="3"')
  + rect(W / 2 - 14, 0, 14, H, COLORS[c] + '-d', 'rx="3"')
  + rect(-9, 0, 13, 17, c === 2 ? 'pale-d' : 'pale', 'opacity=".75"');

let rollers = '';
for (let x = 14; x < 880; x += 34) rollers += `<circle cx="${x}" cy="574" r="9" fill="var(--pale-d)"/>`;

// The wall behind the robot: a repaired break running out from one point.
$('scene').innerHTML = Kintsugi.veins(11, [[1190, 190, 176, 400, 5], [1190, 190, 122, 520, 6], [1190, 190, 48, 460, 6.5], [1190, 190, 4, 300, 5], [1190, 190, 82, 420, 4]])
  + rect(0, 640, 1440, 80, 'floor')
  + `<rect y="638" width="1440" height="5" fill="${Kintsugi.gold}"/>`
  + [90, 330, 570, 810].map(x => rect(x, 588, 14, 56, 'steel')).join('')
  + rect(0, BELT, 884, 28, 'steel', 'rx="14"') + rollers
  + `<g id="queue"></g>
  <g id="cart">${rect(1152, 604, 240, 28, 'pale', 'rx="8"')}${rect(1152, 620, 240, 12, 'pale-d', 'rx="6"')}
    ${rect(1158, DECK, 228, 10, 'steel', 'rx="2"')}${rect(1190, 598, 164, 6, 'steel')}${rect(1164, 611, 30, 5, 'second', 'rx="2"')}
    <circle cx="1190" cy="632" r="12" fill="var(--steel)"/><circle cx="1354" cy="632" r="12" fill="var(--steel)"/><g id="stack"></g></g>
  <path d="M990 642l16-64h88l16 64z" fill="var(--steel)"/>
  ${rect(1012, 500, 76, 80, 'arm', 'rx="8"')}${rect(1062, 500, 26, 80, 'arm-d', 'rx="8"')}
  <path d="M1012 556l16-9 9 12 17-14 8 9 26-13M1037 559l-4 21" fill="none" stroke="${Kintsugi.gold}" stroke-width="3" stroke-linejoin="round"/>
  <g id="arm" stroke-linecap="round"></g><g id="held"></g>
  <circle id="grip" r="62" fill="transparent"/>`;

const queueEl = $('queue'), stackEl = $('stack'), cartEl = $('cart'), armEl = $('arm'), heldEl = $('held'), gripEl = $('grip');
const joints = $('joints'), toggle = $('toggle');

let bag = [];
const draw = () => {
  if (!bag.length) {
    bag = [0, 0, 0, 1, 1, 1, 2, 2, 2];
    for (let i = 8; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  }
  return bag.pop();
};
const queue = Array.from({length: 9}, draw);
let stacks = [0, 0, 0], held = null, shift = 0, cartX = 0, cartState = 'ready';
let pose = {yaw: Math.PI, r: 235, y: CARRY}, from = pose, step = 0, t = 0;
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, drag = null, visible = true, moved = false;

const paintQueue = () => { queueEl.innerHTML = queue.map((c, i) => `<g transform="translate(${PICK_X - i * GAP} ${BELT - H})">${box(c)}</g>`).join(''); };
const paintStack = () => {
  stackEl.innerHTML = stacks.map((n, c) => Array.from({length: n}, (_, k) =>
    `<g transform="translate(${SLOTS[c]} ${DECK - H * (k + 1)})">${box(c)}</g>`).join('')).join('');
};
const paintHeld = () => { heldEl.innerHTML = held === null ? '' : box(held); };

const pickR = BASE.x - PICK_X;
const place = () => ({yaw: 0, r: SLOTS[held] - BASE.x, y: DECK - H * (stacks[held] + 1) - TOOL});
const steps = [
  {d: 1.1, to: () => ({yaw: Math.PI, r: pickR, y: CARRY}), wait: () => shift > 0},
  {d: .55, to: () => ({yaw: Math.PI, r: pickR, y: BELT - H - TOOL}), end() {
    held = queue.shift(); queue.push(draw()); shift = GAP; paintQueue(); paintHeld(); }},
  {d: .5, to: () => ({yaw: pose.yaw, r: Math.max(pose.r, 120), y: CARRY})},
  {d: 1.3, to: () => ({...place(), y: CARRY}), wait: () => cartState !== 'ready'},
  {d: .55, to: place, end() {
    stacks[held]++; held = null; paintStack(); paintHeld();
    if (stacks.every(n => n === 3)) cartState = 'leaving'; }},
  {d: .45, to: () => ({yaw: 0, r: pose.r, y: CARRY})}
];
let goal = steps[0].to();
const enter = i => { step = i; t = 0; from = {...pose}; goal = steps[i].to(); };

const solve = p => {
  const h = BASE.y - p.y, d = Math.max(30, Math.min(L1 + L2 - 1, Math.hypot(p.r, h)));
  const a = Math.atan2(h, p.r);
  const shoulder = a + Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
  const elbow = Math.PI - Math.acos((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2));
  return {shoulder, elbow, er: L1 * Math.cos(shoulder), eh: L1 * Math.sin(shoulder), wr: d * Math.cos(a), wh: d * Math.sin(a)};
};
const project = (r, h, yaw) => [BASE.x + r * Math.cos(yaw), BASE.y - h + Math.max(0, r) * Math.sin(yaw) * .22];

const paint = () => {
  const s = solve(pose), f = n => n.toFixed(1);
  const [ex, ey] = project(s.er, s.eh, pose.yaw), [wx, wy] = project(s.wr, s.wh, pose.yaw);
  // Repaired cracks that travel with each arm link: [distance along, offset across].
  const mend = (x1, y1, x2, y2, w) => {
    const at = ([u, v]) => `${f(x1 + (x2 - x1) * u - (y2 - y1) / 190 * v * w)} ${f(y1 + (y2 - y1) * u + (x2 - x1) / 190 * v * w)}`;
    const line = pts => 'M' + pts.map(at).join('L');
    return `<path d="${line([[.3, -.46], [.36, -.18], [.33, .02], [.42, .2], [.4, .42]])}${line([[.36, -.18], [.5, -.08], [.58, -.24], [.7, -.12]])}" fill="none" stroke="${Kintsugi.gold}" stroke-width="3" stroke-linejoin="round"/>`;
  };
  const link = (x1, y1, x2, y2, w) => {
    const l = `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"`;
    return `${l} stroke="var(--arm-d)" stroke-width="${w}"/>`
      + `<line x1="${f(x1 - 4)}" y1="${f(y1 - 4)}" x2="${f(x2 - 4)}" y2="${f(y2 - 4)}" stroke="var(--arm)" stroke-width="${w - 9}"/>` + mend(x1, y1, x2, y2, w);
  };
  const joint = (x, y, r) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="var(--joint)"/><circle cx="${f(x)}" cy="${f(y)}" r="${r * .45}" fill="var(--arm)"/>`;
  armEl.innerHTML = rect(BASE.x - 30, 462, 60, 44, 'arm-d')
    + link(BASE.x, BASE.y, ex, ey, 52) + joint(BASE.x, BASE.y, 33)
    + link(ex, ey, wx, wy, 40) + joint(ex, ey, 27)
    + `<g transform="translate(${f(wx)} ${f(wy)})">${rect(-11, 0, 22, TOOL - 16, 'steel')}${rect(-25, TOOL - 20, 50, 11, 'steel', 'rx="3"')}`
    + `${rect(-21, TOOL - 9, 13, 9, 'second', 'rx="2"')}${rect(8, TOOL - 9, 13, 9, 'second', 'rx="2"')}</g>` + joint(wx, wy, 20);
  heldEl.setAttribute('transform', `translate(${f(wx)} ${f(wy + TOOL)})`);
  gripEl.setAttribute('cx', f(wx)); gripEl.setAttribute('cy', f(wy + 40));
  queueEl.setAttribute('transform', `translate(${f(-shift)} 0)`);
  cartEl.setAttribute('transform', `translate(${f(cartX)} 0)`);
  if (moved) {
    const deg = a => Math.round(a * 180 / Math.PI) + '°';
    joints.textContent = `Base ${deg(pose.yaw)}  Shoulder ${deg(s.shoulder)}  Elbow ${deg(s.elbow)}`;
  }
};

const ease = u => u * u * (3 - 2 * u);
const advance = dt => {
  shift = Math.max(0, shift - dt * 95);
  if (cartState === 'leaving') { cartX += dt * 330; if (cartX > 340) { stacks = [0, 0, 0]; paintStack(); cartState = 'coming'; } }
  else if (cartState === 'coming') { cartX = Math.max(0, cartX - dt * 330); if (!cartX) cartState = 'ready'; }
  if (drag) {
    const k = 1 - Math.exp(-dt * 11), dx = drag.x - BASE.x;
    // Turn the base only once the pointer is clearly on the other side.
    if (Math.abs(dx) > 30) drag.yaw = dx < 0 ? Math.PI : 0;
    pose.yaw += (drag.yaw - pose.yaw) * k;
    pose.r += (Math.max(70, Math.min(330, Math.abs(dx))) - pose.r) * k;
    pose.y += (Math.max(130, Math.min(500, drag.y - 40)) - pose.y) * k;
    return;
  }
  const s = steps[step];
  if (t === 0 && s.wait && s.wait() && step === 3) return;
  t += dt;
  const u = ease(Math.min(1, t / s.d));
  for (const k of ['yaw', 'r', 'y']) pose[k] = from[k] + (goal[k] - from[k]) * u;
  if (t >= s.d && !(s.wait && s.wait())) { if (s.end) s.end(); enter((step + 1) % steps.length); }
};

let last = 0, running = false;
const frame = now => {
  if (!visible || (!playing && !drag)) { running = false; return; }
  advance(Math.min(.05, (now - last) / 1000)); last = now;
  paint(); requestAnimationFrame(frame);
};
const start = () => { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
const label = () => { toggle.textContent = playing ? 'Pause' : 'Play'; };
toggle.onclick = () => { playing = !playing; label(); start(); };

const point = e => new DOMPoint(e.clientX, e.clientY).matrixTransform($('scene').getScreenCTM().inverse());
gripEl.onpointerdown = e => {
  gripEl.setPointerCapture(e.pointerId);
  const p = point(e); drag = {x: p.x, y: p.y, yaw: pose.yaw > Math.PI / 2 ? Math.PI : 0}; moved = true; start();
};
gripEl.onpointermove = e => { if (drag) { const p = point(e); drag.x = p.x; drag.y = p.y; } };
gripEl.onpointerup = gripEl.onpointercancel = () => { if (drag) { drag = null; enter(held === null ? 0 : 2); } };

const seen = new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) start(); });
seen.observe($('scene'));

// Open mid-shift, with part of the first load already stacked.
for (let i = 0; i < 4; i++) { stacks[queue.shift()]++; queue.push(draw()); }
paintQueue(); paintStack(); label(); enter(0); paint();

/* ---------- Project 3: relay swarm ---------- */
const bot = (x, y, a, c, load) => `<g transform="translate(${x} ${y}) rotate(${a})"><circle r="19" fill="var(--${c})"/><path d="M9-8L18 0 9 8z" fill="var(--tint)"/>${load ? '<rect x="-11" y="-10" width="20" height="20" rx="2" fill="var(--pkg)" stroke="var(--tint)" stroke-width="2"/>' : ''}</g>`;
const crates = (x, y, n) => Array.from({length: n}, (_, i) => `<rect x="${x + i % 3 * 23}" y="${y - Math.floor(i / 3) * 23}" width="20" height="20" rx="2" fill="var(--pkg)"/>`).join('');
$('swarm').innerHTML = `<rect width="560" height="400" fill="var(--tint)"/>
  <g fill="var(--zone)"><rect x="24" y="52" width="132" height="150" rx="10"/><rect x="206" y="52" width="172" height="150" rx="10"/><rect x="404" y="218" width="132" height="150" rx="10"/></g>
  <g fill="none" stroke-width="4" stroke-dasharray="3 11" stroke-linecap="round"><path d="M104 92C160 62 190 66 258 92" stroke="var(--stage-a)"/><path d="M330 150C392 156 440 190 462 268" stroke="var(--stage-b)"/></g>
  <g font-size="21" font-weight="600" fill="var(--ink)"><text x="24" y="38">Pickup</text><text x="206" y="38">Relay hub</text><text x="536" y="204" text-anchor="end">Depot</text></g>
  ${crates(40, 168, 5)}${crates(222, 168, 4)}${crates(448, 334, 8)}
  ${bot(66, 92, 0, 'stage-a', 0)}${bot(120, 86, -20, 'stage-a', 1)}${bot(186, 72, 4, 'stage-a', 1)}${bot(258, 92, 24, 'stage-a', 1)}${bot(180, 236, 200, 'stage-a', 0)}
  ${bot(330, 150, 4, 'stage-b', 1)}${bot(340, 96, 90, 'stage-b', 0)}${bot(404, 170, 32, 'stage-b', 1)}${bot(462, 262, 76, 'stage-b', 1)}${bot(368, 268, 205, 'stage-b', 0)}
  ${bot(120, 328, -90, 'rest', 0)}${bot(186, 328, -90, 'rest', 0)}`;
}
