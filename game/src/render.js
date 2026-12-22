'use strict';
/* Senja Kart GP — all drawing: sunset beach / night-market circuits,
   karts with drivers, item boxes, HUD, minimap, menu and podium. */
const SenjaRender = (() => {
  const W = 1280, H = 720;
  const DECOR_COLORS = ['#ff6b81', '#f7d154', '#54c8e8', '#7bed9f', '#ffa502', '#eccc68'];

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function panel(ctx, x, y, w, h, alpha) {
    ctx.fillStyle = 'rgba(16,19,38,' + (alpha || 0.82) + ')';
    roundRect(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,122,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  }
  function text(ctx, str, x, y, size, color, align, weight) {
    ctx.font = (weight || 'bold') + ' ' + size + 'px Verdana, sans-serif';
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillText(str, x + 2, y + 2);
    ctx.fillStyle = color || '#fff';
    ctx.fillText(str, x, y);
  }

  function drawDecor(ctx, race, d) {
    const night = race.circuitIdx === 1;
    ctx.save(); ctx.translate(d.x, d.y); ctx.scale(d.s, d.s); ctx.rotate(d.rot);
    if (d.kind === 0) { /* palm / lantern tree */
      ctx.strokeStyle = night ? '#4a3a28' : '#8a6a42'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, 18); ctx.quadraticCurveTo(6, 0, 14, -16); ctx.stroke();
      ctx.strokeStyle = night ? '#2f6b4f' : '#3e9b4f'; ctx.lineWidth = 6;
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(14, -16);
        ctx.quadraticCurveTo(14 + Math.cos(a) * 26, -16 + Math.sin(a) * 26 - 8,
                             14 + Math.cos(a) * 42, -16 + Math.sin(a) * 42 + 8);
        ctx.stroke();
      }
    } else if (d.kind === 1) { /* market stall / beach umbrella */
      ctx.fillStyle = DECOR_COLORS[d.hue];
      ctx.beginPath(); ctx.moveTo(-34, 16); ctx.lineTo(0, -30); ctx.lineTo(34, 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.moveTo(-12, 16); ctx.lineTo(0, -30); ctx.lineTo(12, 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = night ? '#5a4632' : '#a87c50';
      ctx.fillRect(-26, 16, 52, 18);
      if (night) {
        ctx.fillStyle = '#ffd97a';
        ctx.beginPath(); ctx.arc(0, 6, 6, 0, 7); ctx.fill();
      }
    } else if (d.kind === 2) { /* lantern string post */
      ctx.strokeStyle = '#3a3a44'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(0, -30); ctx.stroke();
      for (let i = -1; i <= 1; i++) {
        ctx.fillStyle = DECOR_COLORS[(d.hue + i + 6) % 6];
        ctx.beginPath(); ctx.ellipse(i * 20, -30 + Math.abs(i) * 7, 9, 12, 0, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,240,180,0.8)';
        ctx.beginPath(); ctx.ellipse(i * 20, -30 + Math.abs(i) * 7, 4, 6, 0, 0, 7); ctx.fill();
      }
    } else if (d.kind === 3) { /* rock / crate */
      ctx.fillStyle = night ? '#4d5878' : '#b8a888';
      roundRect(ctx, -22, -16, 44, 34, 9); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      roundRect(ctx, -22, -16, 44, 12, 9); ctx.fill();
    } else { /* flower / star patch */
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        ctx.fillStyle = DECOR_COLORS[(d.hue + i) % 6];
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 16, Math.sin(a) * 12, 6, 0, 7); ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawTrack(ctx, race) {
    const t = race.track, def = t.def, night = race.circuitIdx === 1;
    ctx.fillStyle = def.ground; ctx.fillRect(-1100, -700, 4600, 3100);
    ctx.fillStyle = def.ground2;
    for (let x = -1080; x < 3480; x += 240)
      for (let y = -720; y < 2400; y += 240)
        if (((x + y) / 240) % 2 === 0) ctx.fillRect(x, y, 240, 240);
    /* sea / river band along the south edge */
    ctx.fillStyle = def.water;
    ctx.beginPath(); ctx.moveTo(-400, 1560);
    for (let x = -400; x <= 2800; x += 160)
      ctx.quadraticCurveTo(x + 80, 1500 + Math.sin(x * 0.01) * 26, x + 160, 1560);
    ctx.lineTo(2800, 2080); ctx.lineTo(-400, 2080); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-400, 1560);
    for (let x = -400; x <= 2800; x += 160)
      ctx.quadraticCurveTo(x + 80, 1500 + Math.sin(x * 0.01) * 26, x + 160, 1560);
    ctx.stroke();
    for (const d of t.decor) drawDecor(ctx, race, d);
    /* curbs: alternating segments under the asphalt */
    const path = (width, style, dash) => {
      ctx.strokeStyle = style; ctx.lineWidth = width;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.setLineDash(dash || []);
      ctx.beginPath();
      t.samples.forEach((s, i) => i === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y));
      ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
    };
    path(t.halfRoad * 2 + 34, night ? '#8a4a6b' : '#d64550', [46, 46]);
    path(t.halfRoad * 2 + 34, '#f7f3e8', [0, 46, 46, 0]);
    path(t.halfRoad * 2 + 10, def.roadEdge);
    path(t.halfRoad * 2, def.road);
    path(7, 'rgba(255,255,255,0.75)', [34, 40]);
    /* start / finish checker + gantry */
    const s0 = t.samples[0];
    ctx.save(); ctx.translate(s0.x, s0.y); ctx.rotate(s0.ang);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 12; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#16161c' : '#f7f3e8';
      ctx.fillRect(r * 16 - 16, -t.halfRoad + c * (t.halfRoad * 2 / 12),
                   16, t.halfRoad * 2 / 12);
    }
    ctx.fillStyle = def.accent;
    ctx.fillRect(-8, -t.halfRoad - 46, 16, 34);
    ctx.fillRect(-8, t.halfRoad + 12, 16, 34);
    ctx.restore();
    /* grandstand by the start */
    const g = SenjaTrack.pointAt(t, 30, -t.halfRoad - 105);
    ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.ang);
    ctx.fillStyle = night ? '#3d4a75' : '#c96f4a';
    roundRect(ctx, -150, -52, 300, 104, 12); ctx.fill();
    for (let r = 0; r < 4; r++) for (let c = 0; c < 26; c++) {
      ctx.fillStyle = DECOR_COLORS[(r * 7 + c * 3) % 6];
      ctx.beginPath(); ctx.arc(-138 + c * 11, -36 + r * 24, 4.4, 0, 7); ctx.fill();
    }
    ctx.fillStyle = def.accent; ctx.fillRect(-150, -66, 300, 16);
    ctx.restore();
  }

  function drawKart(ctx, kart, time) {
    for (const s of kart.skid) {
      ctx.fillStyle = 'rgba(20,20,26,' + Math.min(0.5, s.life * 0.25) + ')';
      ctx.beginPath(); ctx.arc(s.x, s.y, 6, 0, 7); ctx.fill();
    }
    ctx.save(); ctx.translate(kart.x, kart.y); ctx.scale(1.22, 1.22);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(3, 6, 30, 19, 0, 0, 7); ctx.fill();
    ctx.rotate(kart.ang);
    if (kart.shieldT > 0) {
      ctx.strokeStyle = 'rgba(84,200,232,0.9)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 40 + Math.sin(time * 6) * 3, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(84,200,232,0.16)';
      ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#1c1c22';
    for (const [wx, wy] of [[16, -19], [16, 13], [-18, -20], [-18, 14]]) {
      roundRect(ctx, wx, wy, 15, 8, 3); ctx.fill();
    }
    ctx.fillStyle = kart.dark;
    roundRect(ctx, -26, -17, 54, 34, 12); ctx.fill();
    ctx.fillStyle = kart.color;
    roundRect(ctx, -24, -15, 50, 30, 11); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    roundRect(ctx, 8, -15, 18, 30, 8); ctx.fill();
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(10, -11); ctx.lineTo(10, 11); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b2b36';
    roundRect(ctx, -16, -11, 20, 22, 7); ctx.fill();
    /* driver: helmet + visor + scarf */
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(-4, 0, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-4, 0, 11, -0.7, 0.7); ctx.lineTo(-4, 0); ctx.fill();
    ctx.fillStyle = '#22304a';
    roundRect(ctx, 1, -7, 7, 14, 3); ctx.fill();
    ctx.strokeStyle = kart.dark; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-14, 0);
    ctx.quadraticCurveTo(-26, Math.sin(time * 9 + kart.wobble) * 6, -36,
                         Math.sin(time * 9 + kart.wobble + 1) * 9);
    ctx.stroke();
    ctx.fillStyle = kart.dark;
    roundRect(ctx, -30, -16, 8, 32, 3); ctx.fill();
    ctx.restore();
    if (kart.stunT > 0) {
      ctx.font = '20px Verdana'; ctx.textAlign = 'center';
      ctx.fillText('💫', kart.x, kart.y - 34);
    }
    text(ctx, kart.name, kart.x, kart.y - 52, 16,
         kart.player ? '#ffe66d' : '#ffffff', 'center');
    if (kart.player) {
      ctx.fillStyle = '#ffe66d';
      ctx.beginPath();
      ctx.moveTo(kart.x, kart.y - 74 + Math.sin(time * 5) * 4);
      ctx.lineTo(kart.x - 10, kart.y - 90 + Math.sin(time * 5) * 4);
      ctx.lineTo(kart.x + 10, kart.y - 90 + Math.sin(time * 5) * 4);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawWorld(ctx, race, cam) {
    ctx.save();
    ctx.translate(W / 2, H / 2); ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);
    drawTrack(ctx, race);
    for (const peel of race.peels) {
      ctx.font = '30px Verdana'; ctx.textAlign = 'center';
      ctx.fillText('🍌', peel.x, peel.y + 10);
    }
    for (const box of race.boxes) {
      if (!box.active) continue;
      const bob = Math.sin(race.time * 3 + box.spin) * 4;
      ctx.save(); ctx.translate(box.x, box.y + bob);
      ctx.fillStyle = 'rgba(255,230,109,0.35)';
      ctx.beginPath(); ctx.arc(0, 0, 30 + Math.sin(race.time * 4 + box.spin) * 4, 0, 7); ctx.fill();
      ctx.rotate(Math.sin(race.time * 2 + box.spin) * 0.25);
      const grad = ctx.createLinearGradient(-20, -20, 20, 20);
      grad.addColorStop(0, '#ffe66d'); grad.addColorStop(1, '#ff9f43');
      ctx.fillStyle = grad; roundRect(ctx, -20, -20, 40, 40, 9); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
      text(ctx, '?', 0, 1, 30, '#7a3b00', 'center');
      ctx.restore();
    }
    for (const p of race.projectiles) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
      ctx.font = '28px Verdana'; ctx.textAlign = 'center';
      ctx.fillText('🧨', 0, 10);
      ctx.restore();
    }
    const sorted = [...race.karts].sort((a, b) => a.y - b.y);
    for (const kart of sorted) drawKart(ctx, kart, race.time);
    for (const pt of race.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life * 1.8));
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawMinimap(ctx, race) {
    const x = W - 252, y = H - 188, w = 232, h = 168;
    panel(ctx, x, y, w, h, 0.72);
    const sx = v => x + 12 + (v / 2400) * (w - 24);
    const sy = v => y + 12 + (v / 1680) * (h - 24);
    ctx.strokeStyle = '#f7f3e8'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
    ctx.beginPath();
    race.track.samples.forEach((s, i) =>
      i === 0 ? ctx.moveTo(sx(s.x), sy(s.y)) : ctx.lineTo(sx(s.x), sy(s.y)));
    ctx.closePath(); ctx.stroke();
    for (const kart of race.karts) {
      ctx.fillStyle = kart.color;
      ctx.strokeStyle = kart.player ? '#ffe66d' : '#10131f';
      ctx.lineWidth = kart.player ? 3 : 1.5;
      ctx.beginPath(); ctx.arc(sx(kart.x), sy(kart.y), kart.player ? 7 : 5, 0, 7);
      ctx.fill(); ctx.stroke();
    }
  }

  function drawHud(ctx, race) {
    const p = race.player;
    panel(ctx, 18, 16, 300, 104);
    text(ctx, 'P' + p.place, 40, 58, 54, p.place === 1 ? '#ffe66d' : '#fff');
    text(ctx, '/ 8', 128, 72, 24, '#cfd6ff');
    text(ctx, 'LAP ' + Math.min(p.lap, SenjaRace.TOTAL_LAPS) + ' / ' + SenjaRace.TOTAL_LAPS,
         40, 102, 22, '#ffd97a');
    panel(ctx, W - 318, 16, 300, 104);
    text(ctx, SenjaRace.fmtTime(race.time), W - 40, 46, 34, '#fff', 'right');
    text(ctx, 'BEST ' + SenjaRace.fmtTime(p.bestLap), W - 40, 82, 19, '#cfd6ff', 'right');
    text(ctx, race.track.def.name, W - 40, 106, 17, '#ffd97a', 'right');
    /* standings */
    panel(ctx, 18, 134, 196, 8 * 27 + 18, 0.72);
    race.standings.forEach((k, i) => {
      const y = 152 + i * 27;
      ctx.fillStyle = k.color;
      ctx.beginPath(); ctx.arc(42, y, 8, 0, 7); ctx.fill();
      text(ctx, (i + 1) + '  ' + k.name + (k.finished ? '  🏁' : ''),
           58, y, 18, k.player ? '#ffe66d' : '#fff');
    });
    /* item slot + speed */
    panel(ctx, 18, H - 128, 118, 110);
    text(ctx, 'ITEM', 77, H - 108, 15, '#cfd6ff', 'center');
    if (p.item) {
      ctx.font = '52px Verdana'; ctx.textAlign = 'center';
      ctx.fillText(p.item.icon, 77, H - 52);
      text(ctx, p.item.label, 77, H - 28, 13, '#ffd97a', 'center');
    } else text(ctx, '—', 77, H - 62, 40, '#5a6285', 'center');
    panel(ctx, 150, H - 128, 196, 110);
    text(ctx, Math.round(Math.abs(p.speed) * 0.62) + '', 248, H - 82, 46, '#fff', 'center');
    text(ctx, 'km/h', 248, H - 42, 17, '#cfd6ff', 'center');
    if (p.driftCharge > 0.1) {
      ctx.fillStyle = '#2b3355'; roundRect(ctx, 166, H - 34, 164, 10, 5); ctx.fill();
      ctx.fillStyle = p.driftCharge > 0.55 ? '#ff9f43' : '#54c8e8';
      roundRect(ctx, 166, H - 34, 164 * Math.min(1, p.driftCharge / 1.2), 10, 5); ctx.fill();
    }
    drawMinimap(ctx, race);
    if (race.bannerT > 0 || race.state === 'finish')
      text(ctx, race.banner, W / 2, 120, 52, '#ffe66d', 'center');
    if (race.messageT > 0)
      text(ctx, race.message, W / 2, H - 44, 24, '#fff', 'center');
    const near = SenjaTrack.nearestIndex(race.track, p.x, p.y, p.idx);
    const ahead = SenjaTrack.pointAt(race.track, p.idx + 30, 0);
    const dot = Math.cos(p.ang) * (ahead.x - p.x) + Math.sin(p.ang) * (ahead.y - p.y);
    if (race.state === 'race' && dot < -30 && Math.abs(p.speed) > 60)
      text(ctx, '⚠ WRONG WAY!', W / 2, 190, 36, '#ff4757', 'center');
    if (near.dist > race.track.halfRoad && race.state === 'race')
      text(ctx, 'off track — sand slows you!', W / 2, 226, 20, '#ffd97a', 'center');
  }

  function drawMenu(ctx, race, ui) {
    ctx.fillStyle = 'rgba(10,12,28,0.55)'; ctx.fillRect(0, 0, W, H);
    text(ctx, 'SENJA KART GP', W / 2, 92, 72, '#ffe66d', 'center');
    text(ctx, 'Sari vs 7 named rivals · 3 laps · drift-boost · sambal, es teh, petasan & pisang items',
         W / 2, 140, 21, '#fff', 'center');
    SenjaTrack.CIRCUITS.forEach((c, i) => {
      const x = W / 2 - 330 + i * 340, y = 186;
      const sel = race.circuitIdx === i;
      ctx.fillStyle = sel ? 'rgba(255,159,67,0.92)' : 'rgba(22,27,52,0.9)';
      roundRect(ctx, x, y, 320, 92, 16); ctx.fill();
      ctx.strokeStyle = sel ? '#ffe66d' : '#5a6285'; ctx.lineWidth = 3; ctx.stroke();
      text(ctx, (i + 1) + '. ' + c.name, x + 160, y + 34, 30, sel ? '#3a1c00' : '#fff', 'center');
      text(ctx, c.sub, x + 160, y + 66, 18, sel ? '#5a3200' : '#cfd6ff', 'center');
    });
    const diffs = ['Chill', 'Spicy', 'Sambal Hot'];
    diffs.forEach((d, i) => {
      const x = W / 2 - 300 + i * 205, y = 304;
      const sel = race.difficulty === i;
      ctx.fillStyle = sel ? 'rgba(84,200,232,0.92)' : 'rgba(22,27,52,0.9)';
      roundRect(ctx, x, y, 190, 56, 14); ctx.fill();
      text(ctx, d, x + 95, y + 29, 22, sel ? '#062a3a' : '#fff', 'center');
    });
    ctx.fillStyle = '#ff4757'; roundRect(ctx, W / 2 - 170, 392, 340, 76, 18); ctx.fill();
    ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, '🏁  START RACE', W / 2, 431, 34, '#fff', 'center');
    panel(ctx, W / 2 - 430, 492, 860, 132, 0.85);
    text(ctx, 'Drive: W A S D / arrows      Drift: SHIFT (release for boost)      Item: SPACE / click',
         W / 2, 526, 21, '#fff', 'center');
    text(ctx, 'Pause P · Reset to track R · Mute M · Pick circuit 1/2 or click · Cross the finish first!',
         W / 2, 560, 20, '#cfd6ff', 'center');
    text(ctx, 'Grab ? boxes: 🌶 Sambal Boost · 🧋 Es Teh Shield · 🧨 Petasan · 🍌 Pisang Peel',
         W / 2, 594, 20, '#ffd97a', 'center');
    if (ui && ui.best) text(ctx, ui.best, W / 2, 662, 19, '#7bed9f', 'center');
  }

  function drawFinish(ctx, race) {
    ctx.fillStyle = 'rgba(10,12,28,0.45)'; ctx.fillRect(0, 0, W, H);
    panel(ctx, W / 2 - 330, 150, 660, 430, 0.92);
    text(ctx, race.banner, W / 2, 198, 40, '#ffe66d', 'center');
    race.standings.forEach((k, i) => {
      const y = 248 + i * 36;
      ctx.fillStyle = k.color;
      ctx.beginPath(); ctx.arc(W / 2 - 250, y, 11, 0, 7); ctx.fill();
      text(ctx, (i + 1) + '.  ' + k.name, W / 2 - 225, y, 24,
           k.player ? '#ffe66d' : '#fff');
      text(ctx, k.finished ? SenjaRace.fmtTime(k.finishTime) : 'lap ' + Math.min(k.lap, 3),
           W / 2 + 250, y, 22, '#cfd6ff', 'right');
    });
    text(ctx, 'Your best lap ' + SenjaRace.fmtTime(race.player.bestLap) +
              '   ·   ENTER race again   ·   ESC menu',
         W / 2, 552, 20, '#ffd97a', 'center');
  }

  function drawCoverTitle(ctx) {
    panel(ctx, W / 2 - 470, 18, 940, 118, 0.88);
    text(ctx, 'SENJA KART GP', W / 2, 58, 56, '#ffe66d', 'center');
    text(ctx, '8-kart grid · 3 laps · item boxes · drift-boost · cross the finish first!',
         W / 2, 108, 21, '#ffffff', 'center');
  }

  function draw(ctx, race, cam, ui) {
    ctx.fillStyle = '#10131f'; ctx.fillRect(0, 0, W, H);
    drawWorld(ctx, race, cam);
    if (race.state === 'menu') drawMenu(ctx, race, ui);
    else {
      drawHud(ctx, race);
      if (race.state === 'count') {
        const c = Math.ceil(race.countT);
        text(ctx, c > 0 ? String(c) : 'GO!', W / 2, H / 2 - 60, 130, '#ffe66d', 'center');
        text(ctx, race.track.def.name + ' — 3 laps, cross first!', W / 2, H / 2 + 40, 26, '#fff', 'center');
      }
      if (race.state === 'paused') {
        ctx.fillStyle = 'rgba(10,12,28,0.55)'; ctx.fillRect(0, 0, W, H);
        text(ctx, 'PAUSED', W / 2, H / 2 - 30, 64, '#ffe66d', 'center');
        text(ctx, 'P resume · ESC menu', W / 2, H / 2 + 30, 24, '#fff', 'center');
      }
      if (race.state === 'finish') drawFinish(ctx, race);
      if (ui && ui.coverTitle) drawCoverTitle(ctx);
    }
  }

  return { draw, W, H };
})();
