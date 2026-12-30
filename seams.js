'use strict';
/* Kintsugi seams: branching gold joins, drawn from a fixed seed so they look the same on every visit. */
const Kintsugi = (() => {
  const random = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const f = n => n.toFixed(1);
  const gold = 'url(#kin-gold)';

  // One crack from (x, y) heading at `angle`; thinner branches split off along the way.
  const crack = (rnd, x, y, angle, length, width, depth = 0) => {
    let d = `M${f(x)} ${f(y)}`, a = angle, out = '';
    for (let gone = 0; gone < length;) {
      const step = 16 + rnd() * 46;
      a = angle + (rnd() - .5) * 1.15;
      x += Math.cos(a) * step; y += Math.sin(a) * step; gone += step;
      d += `L${f(x)} ${f(y)}`;
      if (depth < 2 && gone < length * .85 && rnd() < .3) {
        const side = rnd() < .5 ? -1 : 1;
        out += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(width * .85)}" fill="${gold}"/>`
          + crack(rnd, x, y, angle + side * (.55 + rnd() * .6), (length - gone) * (.35 + rnd() * .4), width * .58, depth + 1);
      }
    }
    return out + `<path class="vein" pathLength="1" d="${d}" stroke-width="${f(width)}"/>`;
  };
  // cracks: [x, y, angle in degrees, length, width]
  const veins = (seed, cracks) => {
    const rnd = random(seed);
    return `<g fill="none" stroke="${gold}" stroke-linejoin="round" stroke-linecap="round">${cracks.map(([x, y, a, l, w]) => crack(rnd, x, y, a * Math.PI / 180, l, w)).join('')}</g>`;
  };

  // The broken edge where one section meets the next: its own colour below, a gold join on top.
  const edge = seed => {
    const rnd = random(seed), pts = [[0, 24]];
    let extra = '';
    while (pts[pts.length - 1][0] < 2000) {
      const [x] = pts[pts.length - 1], y = 7 + rnd() * 33;
      pts.push([Math.min(2000, x + 22 + rnd() * 74), y]);
      if (rnd() < .16) extra += `<path d="M${f(pts[pts.length - 1][0])} ${f(y)}l${f((rnd() - .5) * 34)} ${f(12 + rnd() * 12)}l${f((rnd() - .5) * 26)} ${f(10 + rnd() * 14)}" stroke-width="1.6"/>`;
    }
    const line = pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L');
    return `<svg class="edge" viewBox="0 0 2000 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path class="piece" d="M${line}V49H0z"/>
      <g fill="none" stroke="${gold}" stroke-linejoin="round" stroke-linecap="round"><path d="M${line}" stroke-width="4"/>${extra}</g></svg>`;
  };

  document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="kin-gold" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="190" y2="120" spreadMethod="reflect">
      <stop offset="0" stop-color="#b07d1c"/><stop offset=".45" stop-color="#e0b040"/><stop offset=".6" stop-color="#f7e2a0"/><stop offset=".75" stop-color="#d9a634"/><stop offset="1" stop-color="#a87414"/>
    </linearGradient></defs></svg>`);
  document.querySelectorAll('main>.band, body>footer').forEach((s, i) => s.insertAdjacentHTML('afterbegin', edge(31 + i * 7)));
  document.querySelectorAll('.cracked').forEach((s, i) => s.insertAdjacentHTML('afterbegin',
    `<svg class="cracks" viewBox="0 0 1440 420" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">${veins(5 + i * 4, [[1440, 46, 174, 640, 5.5]])}</svg>`));
  return {veins, gold};
})();
