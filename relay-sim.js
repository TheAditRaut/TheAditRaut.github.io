'use strict';
/* Browser port of transportDolRobotarium1.m (MAE 598 final project).
   Task allocation, timings, layout and demand follow the MATLAB source. Motion uses the same
   navigation field, but robots are point masses kept apart by a simple repulsion
   in place of the Robotarium's unicycle model and barrier certificates. */
class RelaySim {
  constructor(mode = 'threshold', seed = 7) {
    const grid = (xs, ys) => ys.flatMap(y => xs.map(x => [x, y]));
    this.load = [grid([-1.25, -.95], [.7, .4, .1]), [...grid([-.5, -.2, .1, .4], [.4]), ...grid([-.35, -.05, .25], [.1])]];
    this.drop = [grid([-.5, -.2, .1], [.7]), [...grid([1, 1.3], [-.1, -.4]), [1.15, -.7]]];
    this.maint = [[-1.35, -.7], [-1.35, -.4]];
    this.mode = mode;
    this.dt = 1 / 30;
    this.demand = RelaySim.random(seed);
    this.rand = RelaySim.random(seed + 1000);
    this.t = 0; this.q = [0, 0]; this.n = [0, 0]; this.delivered = 0; this.failed = false;
    this.used = {load: this.load.map(s => s.map(() => false)), drop: this.drop.map(s => s.map(() => false))};
    const park = grid([-1, -.7, -.4, -.1, .2, .5], [-.4, -.7]);
    this.robots = park.map((p, id) => ({id, x: p[0], y: p[1], a: Math.PI / 2, park: p, tgt: p, state: 'idle', role: -1,
      ls: -1, ds: -1, carry: false, timer: 0, since: 0, moved: 0, next: this.rand(), th: [1.5, 1.5]}));
  }
  static random(s) {
    return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  get phase() { return Math.min(3, Math.floor(this.t / 100)); }
  static accept(q, n, th) { const x = q / (n + 1); return x * x / (x * x + th * th); }

  release(r) {
    if (r.ls >= 0) this.used.load[r.role][r.ls] = false;
    if (r.ds >= 0) this.used.drop[r.role][r.ds] = false;
    if (r.role >= 0) this.n[r.role]--;
    Object.assign(r, {role: -1, ls: -1, ds: -1, carry: false, state: 'idle', next: this.t + 1});
  }
  choose(r) {
    const {q, n} = this;
    let k = -1;
    if (this.mode === 'static') k = r.id % 2;
    else if (this.mode === 'greedy') { const m = q[1] > q[0] ? 1 : 0; if (q[m] >= 1) k = m; }
    else for (const s of this.rand() < .5 ? [0, 1] : [1, 0]) if (this.rand() < RelaySim.accept(q[s], n[s], r.th[s])) { k = s; break; }
    const slot = k < 0 ? -1 : this.used.load[k].indexOf(false);
    if (slot < 0) { r.tgt = r.park; r.next = this.t + 1; return; }
    n[k]++; this.used.load[k][slot] = true;
    Object.assign(r, {role: k, ls: slot, state: 'goload', tgt: this.load[k][slot], moved: this.t});
  }
  step() {
    const {t, robots, q, used} = this, ph = this.phase;
    if (this.demand() < [.06, .1, .11, .07][ph] * this.dt) q[0] = Math.min(30, q[0] + 1);
    if (!this.failed && t >= 300) {
      this.failed = true;
      [2, 7].forEach((id, j) => { this.release(robots[id]); robots[id].state = 'dead'; robots[id].tgt = this.maint[j]; });
    }
    const decide = [];
    for (const r of robots) {
      const near = Math.hypot(r.x - r.tgt[0], r.y - r.tgt[1]) < .1;
      if (r.state === 'goload' && near) { r.state = 'wait'; r.since = t; }
      else if (r.state === 'godrop' && near) { r.state = 'unload'; r.timer = t + (r.role && ph >= 2 ? 15 : 1.5); }
    }
    for (const k of [0, 1]) for (const r of robots.filter(r => r.state === 'wait' && r.role === k).sort((a, b) => a.since - b.since)) {
      if (q[k] < 1) break;
      q[k]--; r.state = 'load'; r.timer = t + 1.5; r.carry = true;
    }
    for (const r of robots) {
      if (r.state === 'load' && t >= r.timer) {
        let best = -1, bd = 9;
        this.drop[r.role].forEach((p, j) => { const d = Math.hypot(p[0] - r.x, p[1] - r.y); if (!used.drop[r.role][j] && d < bd) { bd = d; best = j; } });
        if (best >= 0) {
          used.drop[r.role][best] = true; used.load[r.role][r.ls] = false;
          Object.assign(r, {ls: -1, ds: best, state: 'godrop', tgt: this.drop[r.role][best], moved: t});
        }
      } else if (r.state === 'unload' && t >= r.timer) {
        const k = r.role;
        if (k) this.delivered++; else q[1]++;
        if (this.mode === 'threshold') { r.th[k] = Math.max(.5, r.th[k] - .15); r.th[1 - k] = Math.min(3, r.th[1 - k] + .05); }
        this.release(r); decide.push(r);
      } else if (r.state === 'wait' && this.mode !== 'static' && t - r.since > 15) { this.release(r); r.tgt = r.park; }
      else if ((r.state === 'goload' || r.state === 'godrop') && t - r.moved > 40) {
        r.moved = t;
        const kind = r.state === 'goload' ? 'load' : 'drop', key = kind === 'load' ? 'ls' : 'ds';
        const free = used[kind][r.role].map((u, j) => u ? -1 : j).filter(j => j >= 0);
        if (free.length) {
          used[kind][r.role][r[key]] = false;
          r[key] = free[Math.floor(this.rand() * free.length)];
          used[kind][r.role][r[key]] = true; r.tgt = this[kind][r.role][r[key]];
        }
      } else if (r.state === 'idle' && t >= r.next) decide.push(r);
    }
    decide.forEach(r => this.choose(r));
    this.move();
    this.t += this.dt;
  }
  move() {
    const R = this.robots;
    const v = R.map(r => {
      const ex = r.tgt[0] - r.x, ey = r.tgt[1] - r.y, g = .4 / Math.sqrt(1 + (ex * ex + ey * ey) / .0625);
      let vx = g * ex, vy = g * ey;
      for (const o of R) {
        const dx = r.x - o.x, dy = r.y - o.y, d = Math.hypot(dx, dy);
        if (o === r || d > .27) continue;
        const f = .9 * (.27 - d) / d;                 // push apart, with a sidestep so robots pass
        vx += f * (dx - .8 * dy); vy += f * (dy + .8 * dx);
      }
      const s = Math.hypot(vx, vy), m = s > .13 ? .13 / s : 1;
      return [vx * m, vy * m];
    });
    R.forEach((r, i) => {
      r.x = Math.max(-1.5, Math.min(1.5, r.x + v[i][0] * this.dt));
      r.y = Math.max(-.9, Math.min(.9, r.y + v[i][1] * this.dt));
      if (Math.hypot(...v[i]) > .015) { const a = Math.atan2(v[i][1], v[i][0]) - r.a; r.a += Math.atan2(Math.sin(a), Math.cos(a)) * .12; }
    });
  }
}
if (typeof module !== 'undefined') module.exports = RelaySim;
