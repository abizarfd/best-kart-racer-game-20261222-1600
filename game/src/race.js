'use strict';
/* Senja Kart GP — race simulation: 8 karts, 3 laps, checkpoints by
   unwrapped track index, item boxes, projectiles, drift boost, AI rivals
   with names, lanes and mild rubber-banding. Pure state, no drawing. */
const SenjaRace = (() => {
  const DRIVERS = [
    { name: 'Sari',  color: '#ff4757', dark: '#c0392b', skill: 1.00, player: true },
    { name: 'Bimo',  color: '#ffa502', dark: '#cc7f02', skill: 0.985 },
    { name: 'Rani',  color: '#2ed573', dark: '#1ea85c', skill: 0.975 },
    { name: 'Dimas', color: '#1e90ff', dark: '#1570cc', skill: 0.965 },
    { name: 'Laras', color: '#eccc68', dark: '#c9a83e', skill: 0.955 },
    { name: 'Yoga',  color: '#a55eea', dark: '#8348c9', skill: 0.945 },
    { name: 'Tari',  color: '#ff6b81', dark: '#d94f63', skill: 0.935 },
    { name: 'Fajar', color: '#7bed9f', dark: '#4fc978', skill: 0.925 }
  ];
  const ITEMS = [
    { id: 'sambal', label: 'Sambal Boost', icon: '🌶', color: '#ff4757' },
    { id: 'esteh',  label: 'Es Teh Shield', icon: '🧋', color: '#54c8e8' },
    { id: 'petasan', label: 'Petasan', icon: '🧨', color: '#ffa502' },
    { id: 'pisang', label: 'Pisang Peel', icon: '🍌', color: '#f7d154' }
  ];
  const TOTAL_LAPS = 3;

  function wrapDelta(d, N) {
    while (d > N / 2) d -= N;
    while (d < -N / 2) d += N;
    return d;
  }
  function angDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function createRace(circuitIdx, seed) {
    const track = SenjaTrack.buildCircuit(SenjaTrack.CIRCUITS[circuitIdx], seed);
    const rng = SenjaTrack.mulberry(seed * 7 + 13);
    const karts = DRIVERS.map((d, i) => {
      const row = Math.floor(i / 2), col = i % 2;
      const startIdx = track.N - 14 - row * 11;
      const lane = col === 0 ? -42 : 42;
      const p = SenjaTrack.pointAt(track, startIdx, lane);
      return {
        ...d, x: p.x, y: p.y, ang: p.ang, vx: 0, vy: 0, speed: 0,
        idx: startIdx, progress: startIdx - track.N, lap: 1, lapStart: 0,
        bestLap: null, lastLap: null, finished: false, finishTime: null,
        item: null, boostT: 0, shieldT: 0, stunT: 0, driftCharge: 0,
        drifting: false, lanePref: (rng() - 0.5) * 90, wobble: rng() * 9,
        place: i + 1, offroad: false, skid: []
      };
    });
    const boxes = [];
    for (const rowIdx of track.itemRows)
      for (const lane of [-52, 0, 52]) {
        const p = SenjaTrack.pointAt(track, rowIdx, lane);
        boxes.push({ x: p.x, y: p.y, idx: rowIdx, lane, active: true, respawn: 0, spin: rng() * 6 });
      }
    return {
      track, circuitIdx, karts, boxes, projectiles: [], peels: [],
      particles: [], state: 'menu', countT: 0, time: 0, banner: '',
      bannerT: 0, message: '', messageT: 0, rng, seed,
      player: karts[0], standings: [...karts], difficulty: 1
    };
  }

  function resetToGrid(race) {
    const fresh = createRace(race.circuitIdx, race.seed);
    race.karts = fresh.karts; race.boxes = fresh.boxes;
    race.projectiles = []; race.peels = []; race.particles = [];
    race.player = race.karts[0]; race.standings = [...race.karts];
    race.time = 0; race.banner = ''; race.message = '';
  }

  function grantItem(race, kart) {
    const r = race.rng();
    const back = kart.place >= 6, front = kart.place <= 2;
    let item;
    if (back) item = r < 0.5 ? ITEMS[0] : r < 0.75 ? ITEMS[2] : ITEMS[1];
    else if (front) item = r < 0.4 ? ITEMS[3] : r < 0.7 ? ITEMS[1] : ITEMS[0];
    else item = ITEMS[Math.floor(r * ITEMS.length)];
    kart.item = item;
    if (kart.player) { race.message = 'Got ' + item.label + '!  SPACE / click to use'; race.messageT = 2.4; }
  }

  function useItem(race, kart) {
    if (!kart.item || kart.finished) return;
    const item = kart.item; kart.item = null;
    if (item.id === 'sambal') {
      kart.boostT = Math.max(kart.boostT, 2.3);
      if (kart.player) SenjaAudio.boost();
    } else if (item.id === 'esteh') {
      kart.shieldT = 7;
      if (kart.player) SenjaAudio.shield();
    } else if (item.id === 'petasan') {
      race.projectiles.push({
        x: kart.x + Math.cos(kart.ang) * 34, y: kart.y + Math.sin(kart.ang) * 34,
        ang: kart.ang, owner: kart, life: 2.6, speed: 620
      });
    } else if (item.id === 'pisang') {
      race.peels.push({
        x: kart.x - Math.cos(kart.ang) * 36, y: kart.y - Math.sin(kart.ang) * 36,
        owner: kart, life: 25
      });
    }
    burst(race, kart.x, kart.y, item.color, 10);
  }

  function burst(race, x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = race.rng() * Math.PI * 2, s = 40 + race.rng() * 150;
      race.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
                            life: 0.5 + race.rng() * 0.5, color, r: 2 + race.rng() * 3 });
    }
  }

  function stun(race, kart, secs) {
    if (kart.shieldT > 0) {
      kart.shieldT = 0;
      burst(race, kart.x, kart.y, '#54c8e8', 14);
      if (kart.player) { race.message = 'Es Teh Shield blocked it!'; race.messageT = 2; }
      return;
    }
    kart.stunT = Math.max(kart.stunT, secs);
    kart.speed *= 0.25;
    burst(race, kart.x, kart.y, '#ffd32a', 16);
    if (kart.player) { SenjaAudio.hit(); race.message = 'Spun out!'; race.messageT = 2; }
  }

  function aiInput(race, kart, dt) {
    const look = 26 + Math.abs(kart.speed) * 0.055;
    const lane = kart.lanePref + Math.sin(race.time * 0.35 + kart.wobble) * 26;
    const target = SenjaTrack.pointAt(race.track, kart.idx + look, lane);
    const want = Math.atan2(target.y - kart.y, target.x - kart.x);
    const diff = angDiff(want, kart.ang);
    const steer = Math.max(-1, Math.min(1, diff * 2.4));
    const sharp = Math.abs(diff) > 0.62;
    let throttle = sharp ? 0.35 : 1;
    if (kart.offroad) throttle = 1;
    if (!kart.item) { /* pickups happen by driving through boxes */ }
    else if (race.rng() < dt * 0.22) useItem(race, kart);
    return { steer, throttle, brake: sharp && kart.speed > 300, drift: Math.abs(diff) > 0.85 && kart.speed > 260 };
  }

  function stepKart(race, kart, input, dt) {
    const track = race.track;
    kart.boostT = Math.max(0, kart.boostT - dt);
    kart.shieldT = Math.max(0, kart.shieldT - dt);
    kart.stunT = Math.max(0, kart.stunT - dt);
    const near = SenjaTrack.nearestIndex(track, kart.x, kart.y, kart.idx);
    const delta = wrapDelta(near.idx - kart.idx, track.N);
    kart.idx = near.idx;
    kart.progress += delta;
    kart.offroad = near.dist > track.halfRoad;
    const lapNow = Math.floor(kart.progress / track.N) + 1;
    if (lapNow > kart.lap && !kart.finished) {
      const lapTime = race.time - kart.lapStart;
      if (kart.lap >= 1 && lapTime > 5) {
        kart.lastLap = lapTime;
        if (!kart.bestLap || lapTime < kart.bestLap) kart.bestLap = lapTime;
      }
      kart.lapStart = race.time;
      kart.lap = lapNow;
      if (lapNow > TOTAL_LAPS) {
        kart.finished = true; kart.finishTime = race.time;
        if (kart.player) {
          race.state = 'finish'; SenjaAudio.fanfare();
          race.banner = kart.place === 1 ? 'YOU WIN THE SENJA CUP!' : 'FINISH — P' + kart.place;
        } else if (race.player.finished === false && kart.place === 1) {
          race.message = kart.name + ' crossed first — keep pushing!'; race.messageT = 3;
        }
      } else if (kart.player) {
        race.banner = lapNow === TOTAL_LAPS ? 'FINAL LAP!' : 'LAP ' + lapNow + ' / ' + TOTAL_LAPS;
        race.bannerT = 2.2; SenjaAudio.lap();
      }
    }
    if (kart.stunT > 0) {
      kart.ang += dt * 9;
      kart.speed *= Math.pow(0.25, dt);
    } else {
      const rubber = kart.player ? 1 :
        Math.max(0.94, Math.min(1.07, 1 + (race.player.progress - kart.progress) / track.N * 0.05));
      const diffMul = kart.player ? 1 : (0.93 + race.difficulty * 0.045);
      let top = 395 * kart.skill * rubber * diffMul;
      if (kart.offroad) top *= 0.52;
      if (kart.boostT > 0) top *= 1.42;
      const accel = kart.boostT > 0 ? 430 : 300;
      if (input.throttle > 0) kart.speed += accel * input.throttle * dt;
      if (input.brake) kart.speed -= 460 * dt;
      kart.speed -= kart.speed * (kart.offroad ? 0.9 : 0.32) * dt;
      if (kart.speed > top) kart.speed = Math.max(top, kart.speed - 520 * dt);
      kart.speed = Math.max(-120, kart.speed);
      const grip = input.drift && Math.abs(kart.speed) > 170;
      const turnRate = (grip ? 3.1 : 2.25) * Math.min(1, Math.abs(kart.speed) / 190 + 0.25);
      kart.ang += input.steer * turnRate * dt * (kart.speed < 0 ? -1 : 1);
      if (grip && Math.abs(input.steer) > 0.25) {
        kart.driftCharge = Math.min(1.6, kart.driftCharge + dt);
        kart.drifting = true;
        kart.skid.push({ x: kart.x, y: kart.y, life: 2.5 });
        if (kart.skid.length > 90) kart.skid.shift();
      } else {
        if (kart.drifting && kart.driftCharge > 0.55) {
          kart.boostT = Math.max(kart.boostT, 0.7 + kart.driftCharge * 0.7);
          if (kart.player) { SenjaAudio.boost(); race.message = 'Drift boost!'; race.messageT = 1.4; }
          burst(race, kart.x, kart.y, '#ff9f43', 12);
        }
        kart.drifting = false; kart.driftCharge = 0;
      }
    }
    kart.x += Math.cos(kart.ang) * kart.speed * dt;
    kart.y += Math.sin(kart.ang) * kart.speed * dt;
    kart.x = Math.max(30, Math.min(2370, kart.x));
    kart.y = Math.max(30, Math.min(1650, kart.y));
    for (const s of kart.skid) s.life -= dt;
    kart.skid = kart.skid.filter(s => s.life > 0);
    if (kart.boostT > 0 && race.rng() < 0.75)
      race.particles.push({ x: kart.x - Math.cos(kart.ang) * 26, y: kart.y - Math.sin(kart.ang) * 26,
        vx: -Math.cos(kart.ang) * 90, vy: -Math.sin(kart.ang) * 90,
        life: 0.4, color: '#ff7a45', r: 4 + race.rng() * 4 });
  }

  function collideKarts(race) {
    const ks = race.karts;
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
      const a = ks[i], b = ks[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 40) {
        const push = (40 - d) / 2, ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed = avg * 0.96; b.speed = avg * 0.96;
      }
    }
  }

  function step(race, playerInput, dt) {
    if (race.state === 'count') {
      race.countT -= dt;
      const c = Math.ceil(race.countT);
      if (c !== race.lastCount && c >= 0) { race.lastCount = c; SenjaAudio.count(c === 0); }
      if (race.countT <= 0) { race.state = 'race'; race.banner = 'GO!'; race.bannerT = 1.1; }
      return;
    }
    if (race.state !== 'race' && race.state !== 'finish') return;
    race.time += dt;
    race.bannerT = Math.max(0, race.bannerT - dt);
    race.messageT = Math.max(0, race.messageT - dt);
    for (const kart of race.karts) {
      const input = kart.finished || !kart.player
        ? aiInput(race, kart, dt)
        : playerInput;
      stepKart(race, kart, input, dt);
    }
    collideKarts(race);
    for (const box of race.boxes) {
      if (!box.active) {
        box.respawn -= dt;
        if (box.respawn <= 0) box.active = true;
        continue;
      }
      for (const kart of race.karts) {
        if (kart.item || kart.finished) continue;
        if (Math.hypot(kart.x - box.x, kart.y - box.y) < 42) {
          box.active = false; box.respawn = 6;
          grantItem(race, kart);
          if (kart.player) SenjaAudio.pickup();
          burst(race, box.x, box.y, '#ffe66d', 12);
          break;
        }
      }
    }
    for (const p of race.projectiles) {
      p.life -= dt;
      p.x += Math.cos(p.ang) * p.speed * dt;
      p.y += Math.sin(p.ang) * p.speed * dt;
      for (const kart of race.karts) {
        if (kart === p.owner || kart.finished) continue;
        if (Math.hypot(kart.x - p.x, kart.y - p.y) < 34) {
          stun(race, kart, 1.5); p.life = 0; break;
        }
      }
    }
    race.projectiles = race.projectiles.filter(p => p.life > 0);
    for (const peel of race.peels) {
      peel.life -= dt;
      for (const kart of race.karts) {
        if (kart === peel.owner || kart.finished) continue;
        if (Math.hypot(kart.x - peel.x, kart.y - peel.y) < 30) {
          stun(race, kart, 1.25); peel.life = 0; break;
        }
      }
    }
    race.peels = race.peels.filter(p => p.life > 0);
    for (const pt of race.particles) {
      pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.vx *= 0.94; pt.vy *= 0.94;
    }
    race.particles = race.particles.filter(p => p.life > 0);
    race.standings = [...race.karts].sort((a, b) =>
      (b.finished - a.finished) ||
      (a.finished && b.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
    race.standings.forEach((k, i) => { k.place = i + 1; });
  }

  function fmtTime(t) {
    if (t === null || t === undefined) return '--:--.-';
    const m = Math.floor(t / 60), s = t - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
  }

  return { createRace, resetToGrid, step, useItem, aiInput, fmtTime,
           DRIVERS, ITEMS, TOTAL_LAPS };
})();
