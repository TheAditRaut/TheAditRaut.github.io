'use strict';
/* Interactive project pictures and the skills lookup on the homepage. */
{
const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

/* ---------- Synthetic image generator (domain randomization) ---------- */
const PAINT = [['yellow', '#ffc429'], ['white', '#fff'], ['pink', '#e8577f'], ['maroon', '#7a1538'], ['orange', '#f07f34']];
const ROOMS = [['bright', '#4a4345', '#2f2a2c', .24], ['dim', '#231f20', '#161314', .1], ['warm', '#5a4436', '#3a2b22', .22]];
const SHAPES = {
  Cube: (x, w, h, c) => `<rect x="${x}" y="${324 - h}" width="${w}" height="${h}" fill="${c}"/><rect x="${x + w * .76}" y="${324 - h}" width="${w * .24}" height="${h}" opacity=".2"/>`,
  Cylinder: (x, w, h, c) => {
    const r = w * .13, body = `M${x} ${324 - h + r}V${324 - r}A${w / 2} ${r} 0 0 0 ${x + w} ${324 - r}V${324 - h + r}z`;
    return `<path d="${body}" fill="${c}"/><path d="M${x + w * .7} ${324 - h + r}V${324 - r * .2}Q${x + w} ${324 - r * .4} ${x + w} ${324 - r}V${324 - h + r}z" opacity=".16"/>
      <ellipse cx="${x + w / 2}" cy="${324 - h + r}" rx="${w / 2}" ry="${r}" fill="${c}"/><ellipse cx="${x + w / 2}" cy="${324 - h + r}" rx="${w / 2}" ry="${r}" fill="#fff" opacity=".35"/>`;
  },
  Sphere: (x, w, h, c) => { const r = w / 2; return `<circle cx="${x + r}" cy="${324 - r}" r="${r}" fill="${c}"/><path d="M${x + r * 1.5} ${324 - r * 1.87}A${r} ${r} 0 0 1 ${x + r * .5} ${324 - r * .13}A${r * 1.15} ${r * 1.15} 0 0 0 ${x + r * 1.5} ${324 - r * 1.87}" opacity=".2"/>`; }
};
const phone = matchMedia('(max-width:759px)');
let image = 1, labels = true;
let scene = {room: ROOMS[0], tilt: [-32, 0, 32], items: [
  {kind: 'Cube', x: 136, w: 92, h: 92, paint: PAINT[0]}, {kind: 'Cylinder', x: 260, w: 76, h: 88, paint: PAINT[1]}, {kind: 'Sphere', x: 368, w: 70, h: 70, paint: PAINT[2]}]};

const randomScene = () => {
  // Fewer, wider objects on phones leave room for readable labels.
  const n = pick(phone.matches ? [2, 3, 3] : [2, 3, 3, 4]);
  const items = Array.from({length: n}, () => {
    const kind = pick(Object.keys(SHAPES)), w = Math.round(rand(phone.matches ? 92 : 70, n === 4 ? 71 : 98));
    return {kind, w, h: kind === 'Sphere' ? w : kind === 'Cube' ? w : Math.round(rand(74, 112)), paint: pick(PAINT)};
  });
  // Share out the spare pallet width as random gaps.
  const spare = 340 - items.reduce((s, o) => s + o.w + 14, 0), cuts = Array.from({length: n}, () => rand(0, spare)).sort((a, b) => a - b);
  let used = 0;
  items.forEach((o, i) => { o.x = Math.round(117 + cuts[i] + used); used += o.w + 14; });
  return {room: pick(ROOMS), tilt: [-32, 0, 32].map(a => a + rand(-9, 9)), items};
};
const camera = (x, y, a, glow) => `<g transform="translate(${x} ${y}) rotate(${a.toFixed(1)})"><path d="M0 14L-74 250H74z" fill="#fff" opacity="${glow}"/>
  <rect x="-24" y="-20" width="48" height="30" rx="5" fill="#fff"/><rect x="6" y="-20" width="18" height="30" rx="5" fill="#d9d5d8"/><rect x="-11" y="10" width="22" height="9" fill="#35101d"/></g>`;
const label = o => { const x = o.x - 6, y = 324 - o.h - 6, k = phone.matches ? 1.35 : 1; return `<rect x="${x}" y="${y}" width="${o.w + 12}" height="${o.h + 9}" fill="none" stroke="#fff" stroke-width="3"/>
  <rect x="${x - 1.5}" y="${y - 24 * k}" width="${o.kind.length * 8.4 * k + 13}" height="${24 * k}" fill="#fff"/><text x="${x + 5}" y="${y - 7 * k}" font-size="${17 * k}" font-weight="600" fill="#35101d">${o.kind}</text>`; };
const drawScene = () => {
  const [, wall, floor, glow] = scene.room;
  $('vision').innerHTML = `<rect width="560" height="400" fill="${wall}"/><rect y="336" width="560" height="64" fill="${floor}"/>`
    + [[96, 62], [280, 44], [464, 62]].map(([x, y], i) => camera(x, y, scene.tilt[i], glow)).join('')
    + '<g fill="#e2d8d0"><rect x="108" y="324" width="344" height="12"/><rect x="116" y="336" width="36" height="14"/><rect x="262" y="336" width="36" height="14"/><rect x="408" y="336" width="36" height="14"/></g>'
    + scene.items.map(o => SHAPES[o.kind](o.x, o.w, o.h, o.paint[1])).join('') + (labels ? scene.items.map(label).join('') : '');
};
phone.addEventListener('change', drawScene);
$('shoot').onclick = () => {
  scene = randomScene(); image++; drawScene();
  $('shot').textContent = `Image ${image}, ${scene.room[0]} light: ${scene.items.map(o => `${o.paint[0]} ${o.kind.toLowerCase()}`).join(', ')}.`;
};
$('tags').onclick = () => { labels = !labels; $('tags').textContent = labels ? 'Labels on' : 'Labels off'; $('tags').setAttribute('aria-pressed', labels); drawScene(); };
drawScene();

/* ---------- Mobile robot: click to navigate ----------
   A* on a 10-unit grid with shelves grown by the robot's clearance, then the
   path is shortened wherever there is a clear straight line. */
const SHELVES = [[40, 40, 150, 46], [250, 40, 150, 46], [460, 40, 100, 46], [40, 170, 110, 46], [420, 170, 140, 46], [40, 314, 190, 46], [330, 314, 150, 46]];
const CLEAR = 27, COLS = 56, ROWS = 40;
const blocked = (x, y) => x < CLEAR || y < CLEAR || x > 560 - CLEAR || y > 400 - CLEAR
  || SHELVES.some(([a, b, w, h]) => Math.hypot(Math.max(a - x, 0, x - a - w), Math.max(b - y, 0, y - b - h)) < CLEAR);
const at = i => [(i % COLS) * 10 + 5, Math.floor(i / COLS) * 10 + 5];
const FREE = Array.from({length: COLS * ROWS}, (_, i) => !blocked(...at(i)));
const nearest = (x, y) => { let best = -1, bd = Infinity; FREE.forEach((f, i) => { if (!f) return; const [a, b] = at(i), d = Math.hypot(a - x, b - y); if (d < bd) { bd = d; best = i; } }); return best; };
const clearLine = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3); for (let i = 1; i < n; i++) if (blocked(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n)) return false; return true; };
const plan = (x, y, gx, gy) => {
  const s = nearest(x, y), g = nearest(gx, gy), goal = at(g), cost = new Map([[s, 0]]), from = new Map(), open = new Set([s]), shut = new Set();
  const guess = i => { const [a, b] = at(i); return Math.hypot(a - goal[0], b - goal[1]); };
  while (open.size) {
    let c = -1, bf = Infinity;
    for (const i of open) { const f = cost.get(i) + guess(i); if (f < bf) { bf = f; c = i; } }
    if (c === g) break;
    open.delete(c); shut.add(c);
    const cx = c % COLS, cy = Math.floor(c / COLS);
    for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
      const nx = cx + dx, ny = cy + dy, n = ny * COLS + nx;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || !FREE[n] || shut.has(n) || !FREE[cy * COLS + nx] || !FREE[ny * COLS + cx]) continue;
      const k = cost.get(c) + 10 * Math.hypot(dx, dy);
      if (k < (cost.get(n) ?? Infinity)) { cost.set(n, k); from.set(n, c); open.add(n); }
    }
  }
  if (g !== s && !from.has(g)) return null;
  const pts = [goal];
  for (let c = g; c !== s;) { c = from.get(c); pts.unshift(at(c)); }
  pts[0] = [x, y];
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1;) { let j = pts.length - 1; while (j > i + 1 && !clearLine(pts[i], pts[j])) j--; out.push(pts[j]); i = j; }
  return out;
};

const amr = {x: 285, y: 205, a: 0, path: []}, seen = new Map();
const svg = $('lidar');
const mark = (x, y, w, h, fill, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
svg.innerHTML = `<rect width="560" height="400" fill="var(--hero)"/><path id="rays" stroke="var(--maroon)" stroke-width="1.2" opacity=".45"/>`
  + SHELVES.map(([x, y, w, h]) => mark(x, y, w, h, 'var(--steel)') + Array.from({length: Math.floor((w - 8) / 34)}, (_, i) => mark(x + 7 + i * 34, y + 8, 28, 30, (i + x / 10) % 3 ? 'var(--mid)' : 'var(--pale-d)')).join('')).join('')
  + `<path id="hits" stroke="var(--blue)" stroke-width="7" stroke-linecap="round"/><path id="route" fill="none" stroke="var(--maroon)" stroke-width="5" stroke-dasharray="1 11" stroke-linecap="round"/>
  <g id="goal" visibility="hidden" fill="none" stroke="var(--maroon)" stroke-width="5"><circle r="14"/><circle r="3"/></g>
  <g id="amr-bot">${mark(-27, -19, 54, 40, 'var(--pale-d)', 9)}${mark(-27, -20, 54, 36, 'var(--pale)', 9)}${mark(-18, -12, 27, 21, 'var(--maroon)', 3)}${mark(18, -9, 5, 15, 'var(--blue)', 2)}</g>`;

const scan = () => {
  let rays = '';
  for (let i = 0; i < 120; i++) {
    const t = i * Math.PI / 60 + .01, c = Math.cos(t), s = Math.sin(t);
    let d = 700, hit = false;
    for (const [x, y, w, h] of SHELVES) for (const e of [0, 1]) {
      const u = (x + e * w - amr.x) / c, v = (y + e * h - amr.y) / s, yu = amr.y + s * u, xv = amr.x + c * v;
      if (u > 0 && u < d && yu >= y && yu <= y + h) { d = u; hit = true; }
      if (v > 0 && v < d && xv >= x && xv <= x + w) { d = v; hit = true; }
    }
    const x = amr.x + c * d, y = amr.y + s * d;
    rays += `M${amr.x.toFixed(1)} ${amr.y.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`;
    if (hit && x < 560) { const k = Math.round(x / 8) + ',' + Math.round(y / 8); if (!seen.has(k)) seen.set(k, `M${x.toFixed(1)} ${y.toFixed(1)}h0`); }
  }
  $('rays').setAttribute('d', rays); $('hits').setAttribute('d', [...seen.values()].join(''));
};
const drawBot = () => {
  $('amr-bot').setAttribute('transform', `translate(${amr.x.toFixed(1)} ${amr.y.toFixed(1)}) rotate(${(amr.a * 180 / Math.PI).toFixed(1)})`);
  $('route').setAttribute('d', amr.path.length ? `M${amr.x} ${amr.y}` + amr.path.map(p => `L${p[0]} ${p[1]}`).join('') : '');
  $('goal').setAttribute('visibility', amr.path.length ? 'visible' : 'hidden');
  scan();
};
let last = 0, driving = false;
const drive = now => {
  let left = Math.min(.05, (now - last) / 1000); last = now;
  while (left > 0 && amr.path.length) {
    const [tx, ty] = amr.path[0], d = Math.hypot(tx - amr.x, ty - amr.y);
    if (d < .5) { amr.path.shift(); continue; }
    const want = Math.atan2(ty - amr.y, tx - amr.x), e = Math.atan2(Math.sin(want - amr.a), Math.cos(want - amr.a));
    if (Math.abs(e) > .02) { const t = Math.min(left, Math.abs(e) / 4.5); amr.a += Math.sign(e) * t * 4.5; left -= t; continue; }
    const t = Math.min(left, d / 130); amr.x += (tx - amr.x) * t * 130 / d; amr.y += (ty - amr.y) * t * 130 / d; left -= t;
    if (t === 0) break;
  }
  drawBot();
  if (amr.path.length) requestAnimationFrame(drive); else { driving = false; $('nav-status').textContent = 'Arrived. Pick another spot to send it on.'; }
};
const go = (x, y) => {
  const path = plan(amr.x, amr.y, x, y);
  if (!path) return;
  const length = path.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
  if (length < 3) return;
  amr.path = path.slice(1);
  const end = path[path.length - 1], turns = path.length - 2;
  $('goal').setAttribute('transform', `translate(${end[0]} ${end[1]})`);
  $('nav-status').textContent = `Route planned with ${turns ? turns + (turns > 1 ? ' turns' : ' turn') : 'no turns'}. Pick another spot to change it.`;
  if (!driving) { driving = true; last = performance.now(); requestAnimationFrame(drive); }
};
svg.onclick = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); go(p.x, p.y); };
$('send').onclick = () => { const far = FREE.map((f, i) => i).filter(i => FREE[i] && Math.hypot(at(i)[0] - amr.x, at(i)[1] - amr.y) > 180); go(...at(pick(far))); };
$('wipe').onclick = () => { seen.clear(); scan(); };
drawBot();

/* ---------- Robot swarm: the MAE 598 controller, running live ---------- */
{
  const X = x => (x + 1.6) * 300, Y = y => (1 - y) * 300, el = $('swarm');
  const zone = (x, y, w, h, a) => `<rect x="${X(x)}" y="${Y(y + h)}" width="${w * 300}" height="${h * 300}" rx="10" ${a}/>`;
  el.innerHTML = '<rect y="-8" width="960" height="616" fill="var(--ground)"/>' + zone(-1.45, 0, .7, .85, 'fill="var(--zone)"') + zone(-.65, 0, 1.3, .85, 'fill="var(--zone)"') + zone(.85, -.85, .6, .8, 'fill="var(--zone)"')
    + `<g font-weight="600" fill="#fff" text-anchor="middle"><text x="${X(-1.1)}" y="33">Pickup</text><text x="${X(0)}" y="33">Relay hub</text><text x="${X(1.15)}" y="302">Depot</text></g><g id="mini"></g>`;
  let sim, on = !matchMedia('(prefers-reduced-motion: reduce)').matches, inView = false, busy = false, then = 0, owed = 0;
  const begin = () => { sim = new RelaySim('threshold', 3); while (sim.t < 105) sim.step(); };
  const paint = () => {
    $('mini').innerHTML = sim.robots.map(r => `<g transform="translate(${X(r.x).toFixed(1)} ${Y(r.y).toFixed(1)}) rotate(${(-r.a * 180 / Math.PI).toFixed(1)})"><circle r="19" fill="${r.state === 'dead' ? '#000' : r.role < 0 ? 'var(--rest)' : r.role ? 'var(--blue)' : 'var(--maroon)'}"/><path d="M8-8L18 0 8 8z" fill="#fff"/>${r.carry ? '<rect x="-11" y="-10" width="20" height="20" rx="2" fill="#ffc627" stroke="#fff" stroke-width="2"/>' : ''}</g>`).join('');
  };
  const tick = now => {
    if (!on || !inView) { busy = false; return; }
    owed += Math.min(.05, (now - then) / 1000) * 5; then = now;
    while (owed > sim.dt) { sim.step(); owed -= sim.dt; }
    if (sim.t >= 400) begin();
    paint(); requestAnimationFrame(tick);
  };
  const run = () => { if (!busy && on && inView) { busy = true; then = performance.now(); requestAnimationFrame(tick); } };
  const name = () => { $('swarm-play').textContent = on ? 'Pause' : 'Play'; };
  $('swarm-play').onclick = () => { on = !on; name(); run(); };
  const watch = new IntersectionObserver(e => { inView = e[0].isIntersecting; run(); });
  watch.observe(el); begin(); paint(); name();
}

/* ---------- Project tabs ---------- */
const tabs = [...document.querySelectorAll('[role=tab]')];
const openTab = id => {
  const tab = $('tab-' + id); if (!tab) return;
  for (const t of tabs) {
    t.setAttribute('aria-selected', t === tab); t.tabIndex = t === tab ? 0 : -1;
    $(t.getAttribute('aria-controls')).classList.toggle('on', t === tab);
  }
};
tabs.forEach((t, i) => {
  t.onclick = () => openTab(t.getAttribute('aria-controls'));
  t.onkeydown = e => {
    const step = {ArrowRight: 1, ArrowLeft: -1}[e.key]; if (!step) return;
    const next = tabs[(i + step + tabs.length) % tabs.length]; next.focus(); next.click();
  };
});
openTab('palletizing'); openTab(location.hash.slice(1));

/* ---------- Skills: show the evidence ---------- */
const P = {
  pallet: ['palletizing', 'Palletizing digital twin'], amr: ['amr', 'Navigation for an unsupported AMR'], swarm: ['swarm-project', 'Robot swarm project'],
  paper: ['publication', 'IEEE paper'], quest: ['quest', 'Quest Global'], tcs: ['tcs', 'Tata Consultancy Services'], forbes: ['forbes', 'Forbes Marshall'], revels: ['revels', 'Revels 2024']
};
const PROOF = {
  isaac: [['pallet', 'built a 6-DOF robot and its warehouse from scratch'], ['amr', 'modeled a robot that Isaac Sim doesn’t support'], ['paper', 'trained and manipulated a MyCobot 280']],
  replicator: [['quest', 'created computer-vision datasets with three virtual cameras']],
  replicator2: [['pallet', 'trained the vision system on generated images'], ['paper', 'used it to train a robotic arm']],
  matlab: [['swarm', 'wrote the 12-robot controller in MATLAB']],
  ros: [['amr', 'integrated a ROS 2 bridge'], ['quest', 'evaluated ROS 2 MoveIt']],
  nav: [['amr', 'made an operable model of the Quicktron M5X'], ['swarm', 'guided 12 robots with a potential field']],
  planning: [['quest', 'evaluated RMPFlow, CuRobo and MoveIt'], ['paper', 'used RMPFlow on a 6-DOF arm']],
  sensors: [['amr', 'added sensors for analysis in RViz'], ['forbes', 'combined volumetric and pressure sensors']],
  vision: [['pallet', 'reached 97% identification accuracy with YOLOv4']],
  net: [['tcs', 'worked on full-stack development']],
  docs: [['quest', 'documented trade-offs between motion planners']],
  coord: [['revels', 'coordinated departments and led a 20-member team']]
};
const skills = [...document.querySelectorAll('[data-skill]')];
const narrow = matchMedia('(max-width:899px)');
const show = b => {
  skills.forEach(s => s.setAttribute('aria-pressed', s === b));
  // On small screens, open the answer under the group that was tapped.
  (narrow.matches ? b.closest('.groups>div') : document.querySelector('.lookup')).append($('proof'));
  $('proof').innerHTML = `<h3>${b.textContent}</h3><ul>${PROOF[b.dataset.skill].map(([p, t]) => `<li><a href="#${P[p][0]}">${P[p][1]}</a>: ${t}</li>`).join('')}</ul>`;
};
for (const b of skills) {
  b.setAttribute('aria-pressed', 'false');
  b.onclick = () => { show(b); $('proof').scrollIntoView({block: 'nearest'}); };
}
show(skills[0]);
$('proof').onclick = e => {
  const a = e.target.closest('a'); if (!a) return;
  const t = $(a.hash.slice(1)); openTab(t.id); if (t.id === 'publication') return;
  t.classList.remove('found'); void t.offsetWidth; t.classList.add('found');
};
}
