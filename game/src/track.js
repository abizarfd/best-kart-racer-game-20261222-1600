'use strict';
/* Senja Kart GP — circuit geometry: two hand-shaped closed loops sampled
   from Catmull-Rom control points, with arc-length checkpoints. */
const SenjaTrack = (() => {
  const CIRCUITS = [
    {
      id: 'pantai', name: 'Pantai Senja', sub: 'sunset beach loop',
      ground: '#e8c98a', ground2: '#dfba76', water: '#2e8fb8', grass: '#5da75d',
      road: '#4a4a55', roadEdge: '#f4ead2', accent: '#ff7a45',
      points: [[420,1180],[360,760],[560,430],[980,330],[1420,400],[1780,300],
               [2050,560],[1980,940],[2140,1240],[1760,1420],[1280,1320],
               [920,1460],[560,1400]]
    },
    {
      id: 'pasar', name: 'Pasar Malam', sub: 'night-market lantern loop',
      ground: '#2c3a5e', ground2: '#263355', water: '#1d2c52', grass: '#33503f',
      road: '#3d3d4d', roadEdge: '#ffd97a', accent: '#ffcf4d',
      points: [[430,1240],[330,820],[620,520],[620,250],[1080,300],[1360,520],
               [1760,430],[2080,700],[1900,1050],[2050,1360],[1560,1460],
               [1150,1240],[760,1440]]
    }
  ];

  function mulberry(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function catmull(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    return [0, 1].map(i => 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t +
      (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 +
      (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
  }

  function buildCircuit(def, seed) {
    const pts = def.points, n = pts.length, per = 60, samples = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < per; j++) {
        const [x, y] = catmull(pts[(i + n - 1) % n], pts[i], pts[(i + 1) % n],
                               pts[(i + 2) % n], j / per);
        samples.push({ x, y });
      }
    }
    const N = samples.length;
    for (let i = 0; i < N; i++) {
      const a = samples[(i + N - 4) % N], b = samples[(i + 4) % N];
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      samples[i].tx = dx / len; samples[i].ty = dy / len;
      samples[i].nx = -dy / len; samples[i].ny = dx / len;
      samples[i].ang = Math.atan2(dy, dx);
    }
    let length = 0;
    for (let i = 0; i < N; i++) {
      const a = samples[i], b = samples[(i + 1) % N];
      length += Math.hypot(b.x - a.x, b.y - a.y);
    }
    const rng = mulberry(seed);
    const decor = [];
    let guard = 0;
    while (decor.length < 240 && guard++ < 6000) {
      const x = 60 + rng() * 2280, y = 60 + rng() * 1560;
      let near = 1e9;
      for (let i = 0; i < N; i += 6) {
        const d = Math.hypot(samples[i].x - x, samples[i].y - y);
        if (d < near) near = d;
      }
      if (near < 165) continue;
      decor.push({ x, y, kind: Math.floor(rng() * 5), s: 0.7 + rng() * 0.9,
                   rot: rng() * Math.PI * 2, hue: Math.floor(rng() * 6) });
    }
    const itemRows = [0.10, 0.30, 0.50, 0.70, 0.88].map(f => Math.floor(f * N));
    return { def, samples, N, length, decor, itemRows, halfRoad: 96 };
  }

  function pointAt(track, idxFloat, lane) {
    const N = track.N;
    const i = ((Math.floor(idxFloat) % N) + N) % N;
    const f = idxFloat - Math.floor(idxFloat);
    const a = track.samples[i], b = track.samples[(i + 1) % N];
    return {
      x: a.x + (b.x - a.x) * f + a.nx * lane,
      y: a.y + (b.y - a.y) * f + a.ny * lane,
      ang: a.ang, nx: a.nx, ny: a.ny
    };
  }

  function nearestIndex(track, x, y, hint) {
    const N = track.N;
    let best = hint, bestD = 1e18;
    for (let k = -70; k <= 70; k++) {
      const i = (((hint + k) % N) + N) % N;
      const s = track.samples[i];
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return { idx: best, dist: Math.sqrt(bestD) };
  }

  return { CIRCUITS, buildCircuit, pointAt, nearestIndex, mulberry };
})();
