'use strict';
{
const $ = id => document.getElementById(id);
const X = x => (x + 1.6) * 300, Y = y => (1 - y) * 300;
const SEED = 3, COLOR = ['var(--stage-a)', 'var(--stage-b)'];
const zone = (x, y, w, h, extra) => `<rect x="${X(x)}" y="${Y(y + h)}" width="${w * 300}" height="${h * 300}" rx="10" ${extra}/>`;
const fill = 'fill="var(--zone)"';

$('arena').innerHTML = zone(-1.45, 0, .7, .85, fill) + zone(-.65, 0, 1.3, .85, fill) + zone(.85, -.85, .6, .8, fill)
  + zone(-1.2, -.85, 1.9, .6, 'fill="none" stroke="var(--rest)" stroke-width="2" stroke-dasharray="8 8"')
  + `<text x="${X(-1.1)}" y="34" text-anchor="middle">Pickup</text><text x="${X(0)}" y="34" text-anchor="middle">Relay hub</text>
  <text x="${X(1.15)}" y="${Y(-.05) - 12}" text-anchor="middle">Depot</text><text x="${X(-.25)}" y="593" text-anchor="middle">Resting area</text>
  <g id="stock" fill="var(--pkg)"></g><g id="bots"></g>`;
const LABELS = ['Baseline', 'Demand rises', 'Depot slows', 'Two robots fail'];
$('phases').innerHTML = LABELS.map(l => `<span>${l}</span>`).join('');
$('chart').innerHTML = [100, 200, 300].map(x => `<path d="M${x} 0V12.6" stroke="var(--rest)" style="stroke-width:1"/>`).join('')
  + '<path id="lineB" stroke="var(--stage-b)"/><path id="lineA" stroke="var(--stage-a)"/>';

let sim, bots, log, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, visible = true, running = false, last = 0, owed = 0;
const done = () => sim.t >= 400;

const step = () => {
  sim.step();
  if (sim.t >= log.length * 2) log.push([...sim.n]);
};
const line = k => log.map((n, i) => `${i ? 'H' + i * 2 + 'V' : 'M0 '}${(12.3 - n[k]).toFixed(1)}`).join('');
// Stacks of waiting packages, ten to a column.
const stack = (n, x, y, dir) => Array.from({length: n}, (_, i) =>
  `<rect x="${x + dir * 20 * Math.floor(i / 10)}" y="${y - 21 * (i % 10)}" width="17" height="17" rx="2"/>`).join('');

const paint = () => {
  sim.robots.forEach((r, i) => {
    const g = bots[i];
    g.setAttribute('transform', `translate(${X(r.x).toFixed(1)} ${Y(r.y).toFixed(1)}) rotate(${(-r.a * 180 / Math.PI).toFixed(1)})`);
    g.firstChild.setAttribute('fill', r.state === 'dead' ? 'none' : r.role < 0 ? 'var(--rest)' : COLOR[r.role]);
    if (r.state === 'dead') g.firstChild.setAttribute('style', 'stroke:var(--rest);stroke-width:4');
    g.lastChild.setAttribute('visibility', r.carry ? 'visible' : 'hidden');
  });
  $('stock').innerHTML = stack(sim.q[0], 16, Y(0) - 20, -20) + stack(sim.q[1], X(.65) - 26, Y(0) - 26, -1) + stack(sim.delivered, X(1.45) + 6, Y(-.85) - 20, 1);
  $('nA').textContent = sim.n[0]; $('nB').textContent = sim.n[1];
  $('nI').textContent = sim.robots.filter(r => r.state === 'idle').length;
  $('nD').textContent = sim.delivered;
  [...$('phases').children].forEach((e, i) => e.classList.toggle('on', i === sim.phase));
  $('lineA').setAttribute('d', line(0)); $('lineB').setAttribute('d', line(1));
  $('play').textContent = done() ? 'Run again' : playing ? 'Pause' : 'Play';
};
const reset = lead => {
  sim = new RelaySim($('mode').value, SEED); log = [[0, 0]]; owed = 0;
  $('bots').innerHTML = sim.robots.map(() => '<g><circle r="18"/><path d="M8-8L17 0 8 8z" fill="var(--ground)"/><rect x="-10" y="-9" width="18" height="18" rx="2" fill="var(--pkg)" stroke="var(--ground)" stroke-width="2"/></g>').join('');
  bots = [...$('bots').children];
  while (sim.t < lead) step();
  paint();
};
const frame = now => {
  if (!playing || !visible || done()) { running = false; paint(); return; }
  owed += Math.min(.05, (now - last) / 1000) * parseFloat($('speed').value); last = now;
  while (owed > sim.dt && !done()) { step(); owed -= sim.dt; }
  paint(); requestAnimationFrame(frame);
};
const start = () => { if (!running && playing) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
$('play').onclick = () => { if (done()) { reset(0); playing = true; } else playing = !playing; paint(); start(); };
$('again').onclick = $('mode').onchange = () => { reset(0); start(); };
const seen = new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) start(); });
seen.observe($('arena'));
reset(40); start();

/* Response threshold explorer */
const PX = x => 46 + x * 68, PY = p => 168 - p * 150;
const explore = () => {
  const q = +$('sq').value, n = +$('sn').value, th = +$('st').value, x = q / (n + 1), p = RelaySim.accept(q, n, th);
  $('vq').textContent = q; $('vn').textContent = n; $('vt').textContent = th.toFixed(1);
  $('prob').textContent = `${Math.round(p * 100)}% chance of joining`;
  const at = Math.min(6, x);
  let d = '';
  for (let i = 0; i <= 60; i++) d += `${i ? 'L' : 'M'}${PX(i / 10).toFixed(1)} ${PY(RelaySim.accept(i / 10, 0, th)).toFixed(1)}`;
  $('curve').innerHTML = `<path d="M46 18V168H454M46 93H454M46 18H454" fill="none" stroke="var(--soft)" opacity=".4"/>
    <text x="38" y="24" text-anchor="end">1</text><text x="38" y="173" text-anchor="end">0</text>
    <text x="454" y="196" text-anchor="end">Packages per robot, x${x > 6 ? ' (6 or more)' : ''}</text>
    <path d="${d}" fill="none" stroke="var(--stage-a)" stroke-width="5"/>
    <path d="M${PX(at)} 168V${PY(p)}" stroke="var(--stage-b)" stroke-width="3"/><circle cx="${PX(at)}" cy="${PY(p)}" r="10" fill="var(--stage-b)"/>`;
};
for (const id of ['sq', 'sn', 'st']) $(id).oninput = explore;
explore();
}
