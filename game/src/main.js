'use strict';
/* Senja Kart GP — entrypoint: input (keyboard + mouse), camera,
   fixed-step loop, menu / countdown / race / finish flow, and the
   deterministic ?shot= states used for the entry screenshots. */
(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(location.search);
  const seed = parseInt(params.get('seed') || '7', 10) || 7;
  let race = SenjaRace.createRace(0, seed);
  race.difficulty = 1;
  const keys = {};
  const cam = { x: race.player.x, y: race.player.y, zoom: 0.72 };
  const ui = { best: '' };
  try {
    const saved = localStorage.getItem('senja-kart-best');
    if (saved) ui.best = 'Your best finish here: ' + saved;
  } catch (e) { /* storage optional */ }

  function startRace() {
    SenjaAudio.unlock();
    SenjaRace.resetToGrid(race);
    race.state = 'count';
    race.countT = 3.2;
    race.lastCount = 4;
    cam.x = race.player.x; cam.y = race.player.y;
  }
  function toMenu() {
    const diff = race.difficulty, idx = race.circuitIdx;
    race = SenjaRace.createRace(idx, seed);
    race.difficulty = diff;
    cam.x = race.player.x; cam.y = race.player.y;
  }
  function pickCircuit(i) {
    const diff = race.difficulty;
    race = SenjaRace.createRace(i, seed);
    race.difficulty = diff;
    cam.x = race.player.x; cam.y = race.player.y;
  }

  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k))
      e.preventDefault();
    SenjaAudio.unlock();
    if (race.state === 'menu') {
      if (k === '1') pickCircuit(0);
      if (k === '2') pickCircuit(1);
      if (k === 'enter' || k === ' ') startRace();
    } else if (race.state === 'race') {
      if (k === ' ') SenjaRace.useItem(race, race.player);
      if (k === 'p') race.state = 'paused';
      if (k === 'r') {
        const p = race.player;
        const pt = SenjaTrack.pointAt(race.track, p.idx, 0);
        p.x = pt.x; p.y = pt.y; p.ang = pt.ang; p.speed = 60; p.stunT = 0;
      }
      if (k === 'escape') toMenu();
    } else if (race.state === 'paused') {
      if (k === 'p') race.state = 'race';
      if (k === 'escape') toMenu();
    } else if (race.state === 'finish') {
      if (k === 'enter') startRace();
      if (k === 'escape') toMenu();
    }
    if (k === 'm') SenjaAudio.toggleMute();
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

  canvas.addEventListener('click', e => {
    SenjaAudio.unlock();
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * 1280;
    const y = (e.clientY - r.top) / r.height * 720;
    if (race.state === 'menu') {
      for (let i = 0; i < 2; i++) {
        const bx = 1280 / 2 - 330 + i * 340;
        if (x >= bx && x <= bx + 320 && y >= 186 && y <= 278) pickCircuit(i);
      }
      for (let i = 0; i < 3; i++) {
        const bx = 1280 / 2 - 300 + i * 205;
        if (x >= bx && x <= bx + 190 && y >= 304 && y <= 360) race.difficulty = i;
      }
      if (x >= 1280 / 2 - 170 && x <= 1280 / 2 + 170 && y >= 392 && y <= 468)
        startRace();
    } else if (race.state === 'race') {
      SenjaRace.useItem(race, race.player);
    } else if (race.state === 'finish') {
      startRace();
    }
  });

  function playerInput() {
    const steer = (keys['a'] || keys['arrowleft'] ? -1 : 0) +
                  (keys['d'] || keys['arrowright'] ? 1 : 0);
    return {
      steer,
      throttle: (keys['w'] || keys['arrowup']) ? 1 : 0,
      brake: !!(keys['s'] || keys['arrowdown']),
      drift: !!(keys['shift'])
    };
  }

  /* Deterministic screenshot states: real simulation, stepped headlessly
     in-page so the shots are genuine renders of this game's own code. */
  const shot = params.get('shot');
  if (shot) {
    if (shot === 'cover') {
      race.state = 'count';
      race.countT = 2.6;
      ui.coverTitle = true;
      cam.x = race.player.x + 40; cam.y = race.player.y - 130; cam.zoom = 0.72;
    } else if (shot === 'play' || shot === 'items' || shot === 'finish') {
      if (shot === 'items') pickCircuit(1);
      race.state = 'race';
      const steps = shot === 'play' ? 60 * 36 : shot === 'items' ? 60 * 26 : 60 * 150;
      for (let i = 0; i < steps; i++) {
        SenjaRace.step(race, SenjaRace.aiInput(race, race.player, 1 / 60), 1 / 60);
        if (race.state === 'finish') break;
      }
      if (shot !== 'finish') {
        race.state = 'race';
        race.player.item = SenjaRace.ITEMS[shot === 'items' ? 2 : 0];
        race.banner = shot === 'items' ? 'LAP 2 / 3' : 'FINAL LAP!';
        race.bannerT = 99;
        race.message = shot === 'items'
          ? 'Petasan ready — SPACE to fire at Rani!'
          : 'Sambal Boost ready — SPACE!';
        race.messageT = 99;
        cam.x = race.player.x; cam.y = race.player.y; cam.zoom = 0.92;
      } else {
        if (race.state !== 'finish') {
          race.player.finished = true;
          race.player.finishTime = race.time;
          race.state = 'finish';
          race.banner = race.player.place === 1
            ? 'YOU WIN THE SENJA CUP!' : 'FINISH — P' + race.player.place;
        }
        cam.x = race.player.x; cam.y = race.player.y; cam.zoom = 0.66;
      }
    }
    SenjaRender.draw(ctx, race, cam, ui);
    return;
  }

  let last = performance.now(), acc = 0, savedBest = false;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    const stepDt = 1 / 60;
    while (acc >= stepDt) {
      SenjaRace.step(race, playerInput(), stepDt);
      acc -= stepDt;
    }
    if (race.state === 'finish' && !savedBest) {
      savedBest = true;
      try {
        localStorage.setItem('senja-kart-best',
          'P' + race.player.place + ' in ' + SenjaRace.fmtTime(race.player.finishTime) +
          ' on ' + race.track.def.name);
      } catch (e) { /* optional */ }
    }
    if (race.state === 'menu') savedBest = false;
    const p = race.player;
    const lookX = p.x + Math.cos(p.ang) * 90, lookY = p.y + Math.sin(p.ang) * 90;
    cam.x += (lookX - cam.x) * Math.min(1, dt * 4.5);
    cam.y += (lookY - cam.y) * Math.min(1, dt * 4.5);
    cam.zoom += ((race.state === 'menu' ? 0.62 : 0.92) - cam.zoom) * Math.min(1, dt * 2);
    if (race.state === 'race')
      SenjaAudio.engine(Math.min(1, Math.abs(p.speed) / 520), p.boostT > 0);
    SenjaRender.draw(ctx, race, cam, ui);
  }
  requestAnimationFrame(frame);
})();
