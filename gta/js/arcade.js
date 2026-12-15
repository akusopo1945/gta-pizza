// arcade.js — Malang Retro Arcade Cabinet: Karate Showdown (1P/2P), Pizza Invader,
// Neon Drift Turbo, & Neon Jackpot Cabinet (all playable with PS Gamepad + Keyboard + Rupiah rewards).
// Plain ES5 module attached to GAME.arcade.
GAME.arcade = (function () {
  'use strict';

  var modalEl = null, frameEl = null, canvasEl = null, ctx = null, titleEl = null, statusEl = null, helpEl = null, fxLayerEl = null, fxTimer = null;
  var open = false, curGame = 'karate';
  var KARATE_URL = 'arcade/karate-showdown.html?v=20261215arc7';
  var karateHtmlCache = null, karatePreloading = false;

  function preloadKarate() {
    if (karateHtmlCache || karatePreloading || typeof fetch !== 'function') return;
    karatePreloading = true;
    fetch(KARATE_URL, { credentials: 'same-origin' })
      .then(function (r) { return r && r.ok ? r.text() : null; })
      .then(function (txt) {
        if (txt && txt.indexOf('Karate Showdown') >= 0) karateHtmlCache = txt;
        karatePreloading = false;
      })
      .catch(function () { karatePreloading = false; });
  }
  setTimeout(preloadKarate, 1200);
  var padRaf = 0, padGrace = 0, gameRaf = 0, lastFrame = 0;
  var prevP1 = {}, prevP2 = {}, prevExit = false;
  var prevBtn = { x: false, a: false, y: false, b: false };
  var keyDown = {}, keyEdge = {};
  var sfxCtx = null;

  function playRetroSfx(kind) {
    if (GAME.audio && GAME.audio.muted) return;
    if (!sfxCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) try { sfxCtx = new AC(); } catch (e) {}
    }
    if (!sfxCtx) return;
    if (sfxCtx.state === 'suspended') { try { sfxCtx.resume(); } catch (e) {} }
    var t = sfxCtx.currentTime;
    function osc(f0, f1, dur, vol, type, delay) {
      var o = sfxCtx.createOscillator(), g = sfxCtx.createGain();
      o.type = type || 'square';
      var st = t + (delay || 0);
      o.frequency.setValueAtTime(Math.max(20, f0), st);
      if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), st + dur);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(vol || 0.08, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
      o.connect(g); g.connect(sfxCtx.destination);
      o.start(st); o.stop(st + dur + 0.03);
    }
    if (kind === 'shoot') osc(780, 220, 0.09, 0.06, 'square', 0);
    else if (kind === 'hit') osc(260, 80, 0.12, 0.09, 'sawtooth', 0);
    else if (kind === 'coin') { osc(988, 988, 0.07, 0.07, 'square', 0); osc(1319, 1319, 0.16, 0.07, 'square', 0.07); }
    else if (kind === 'stop') osc(520, 320, 0.08, 0.08, 'triangle', 0);
    else if (kind === 'win') { [523, 659, 784, 1046].forEach(function (f, i) { osc(f, f, 0.14, 0.08, 'square', i * 0.09); }); }
    else if (kind === 'boom') osc(140, 34, 0.35, 0.13, 'sawtooth', 0);
  }

  function ensureUI() {
    if (modalEl) return;
    var el = document.createElement('div');
    el.id = 'retro-arcade-cabinet';
    el.style.cssText = 'position:fixed;inset:0;z-index:5400;display:none;background:rgba(3,5,12,0.94);backdrop-filter:blur(8px);flex-direction:column;align-items:center;justify-content:center;padding:10px;font-family:Inter,"Segoe UI",sans-serif;color:#f8fafc;';
    el.innerHTML =
      '<div style="width:min(1060px,96vw);display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:10px;">' +
      '  <div style="display:flex;align-items:center;gap:10px;">' +
      '    <span style="background:linear-gradient(90deg,#ff4fa8,#38e8ff);color:#040814;font-weight:900;font-size:11px;padding:4px 10px;border-radius:6px;letter-spacing:1.5px;">MALANG RETRO ARCADE</span>' +
      '    <span id="arc-title" style="font-weight:900;font-size:16px;color:#ffe14f;">🕹️ RETRO CABINET</span>' +
      '  </div>' +
      '  <div style="display:flex;align-items:center;gap:10px;">' +
      '    <span id="arc-status" style="font-size:12px;color:#4ade80;font-weight:800;"></span>' +
      '    <button id="arc-close" style="background:#ff4fa8;color:#fff;border:none;border-radius:8px;padding:7px 14px;font-weight:900;font-size:12px;cursor:pointer;">KELUAR KABINET [Share/Esc]</button>' +
      '  </div>' +
      '</div>' +
      '<div style="position:relative;width:min(1060px,96vw);height:min(660px,78vh);border:3px solid #38e8ff;border-radius:14px;overflow:hidden;box-shadow:0 0 36px rgba(56,232,255,0.35),0 24px 64px rgba(0,0,0,0.9);background:#050814;display:flex;align-items:center;justify-content:center;">' +
      '  <iframe id="arc-frame" src="about:blank" style="width:100%;height:100%;border:none;display:none;" allow="autoplay"></iframe>' +
      '  <canvas id="arc-canvas" width="760" height="500" style="width:100%;height:100%;object-fit:contain;display:none;background:#040610;"></canvas>' +
      '  <div id="arc-cash-fx" style="position:absolute;inset:0;pointer-events:none;display:none;overflow:hidden;z-index:20;"></div>' +
      '</div>' +
      '<div id="arc-help" style="margin-top:8px;font-size:11px;color:#cbd5e1;text-align:center;"></div>';
    document.body.appendChild(el);
    modalEl = el;
    frameEl = document.getElementById('arc-frame');
    canvasEl = document.getElementById('arc-canvas');
    ctx = canvasEl.getContext('2d');
    titleEl = document.getElementById('arc-title');
    statusEl = document.getElementById('arc-status');
    helpEl = document.getElementById('arc-help');
    fxLayerEl = document.getElementById('arc-cash-fx');
    if (!document.getElementById('arc-cash-css')) {
      var st = document.createElement('style');
      st.id = 'arc-cash-css';
      st.textContent = '@keyframes arcCashPop{0%{transform:translate(-50%,-50%) scale(0.4);opacity:0}18%{transform:translate(-50%,-50%) scale(1.12);opacity:1}82%{transform:translate(-50%,-58%) scale(1);opacity:1}100%{transform:translate(-50%,-78%) scale(0.95);opacity:0}}' +
        '@keyframes arcCoinFall{0%{transform:translateY(-30px) rotate(0deg);opacity:1}100%{transform:translateY(560px) rotate(540deg);opacity:0}}';
      document.head.appendChild(st);
    }
    document.getElementById('arc-close').onclick = closeCabinet;

    window.addEventListener('keydown', function (ev) {
      if (!open) return;
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeCabinet(); return; }
      if (curGame !== 'karate') {
        if (!keyDown[ev.code]) keyEdge[ev.code] = true;
        keyDown[ev.code] = true;
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].indexOf(ev.code) >= 0) ev.preventDefault();
      }
    }, true);
    window.addEventListener('keyup', function (ev) {
      keyDown[ev.code] = false;
    }, true);

    window.addEventListener('message', function (ev) {
      if (!open || !ev || !ev.data) return;
      if (ev.data.type === 'karate_exit') { closeCabinet(); return; }
      if (ev.data.type === 'karate_reward') {
        grantReward(Number(ev.data.amount) || 150, ev.data.label || 'MENANG KARATE SHOWDOWN');
      }
    });
  }

  function showCashAnim(fm, label) {
    if (!fxLayerEl) return;
    if (fxTimer) { clearTimeout(fxTimer); fxTimer = null; }
    var html = '<div style="position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);background:linear-gradient(135deg,rgba(6,24,18,0.95),rgba(12,18,40,0.95));border:3px solid #4ade80;border-radius:16px;padding:16px 28px;text-align:center;box-shadow:0 0 40px rgba(74,222,128,0.65);animation:arcCashPop 2.8s ease-out forwards;">' +
      '<div style="font-size:12px;font-weight:900;letter-spacing:2px;color:#38e8ff;">' + label + '</div>' +
      '<div style="font-size:38px;font-weight:900;color:#4ade80;text-shadow:0 3px 14px rgba(74,222,128,0.6);margin-top:2px;">💵 +' + fm + '</div>' +
      '<div style="font-size:11px;color:#ffe14f;font-weight:800;margin-top:2px;">MASUK KE SALDO JOHAN!</div>' +
      '</div>';
    for (var i = 0; i < 20; i++) {
      var left = 5 + (i * 4.7) % 90;
      var del = (i % 7) * 0.08;
      var dur = 1.6 + (i % 4) * 0.25;
      var ico = i % 2 === 0 ? '💵' : '🪙';
      html += '<div style="position:absolute;top:-20px;left:' + left + '%;font-size:' + (22 + (i % 3) * 6) + 'px;animation:arcCoinFall ' + dur + 's linear ' + del + 's forwards;">' + ico + '</div>';
    }
    fxLayerEl.innerHTML = html;
    fxLayerEl.style.display = 'block';
    fxTimer = setTimeout(function () { if (fxLayerEl) { fxLayerEl.style.display = 'none'; fxLayerEl.innerHTML = ''; } }, 2900);
  }

  function grantReward(amt, label) {
    if (amt > 0 && GAME.addCash) GAME.addCash(amt);
    if (GAME.save) GAME.save();
    var fm = GAME.fmtRp ? GAME.fmtRp(amt) : ('Rp ' + amt + 'K');
    if (statusEl) statusEl.textContent = amt > 0 ? ('🏆 ' + label + ' +' + fm + '!') : label;
    if (amt > 0) {
      showCashAnim(fm, label);
      playRetroSfx('coin');
      playRetroSfx('win');
      if (GAME.hud && GAME.hud.message) GAME.hud.message('🕹️ ' + label + ' · Hadiah +' + fm + '!', 4.5);
    }
  }

  // Unified input reader for built-in Canvas Arcade games (PS Gamepad + Keyboard)
  function readArcInput() {
    var raw = navigator.getGamepads ? navigator.getGamepads() : [];
    var gp = null;
    for (var i = 0; i < raw.length; i++) if (raw[i] && raw[i].connected) { gp = raw[i]; break; }
    var lx = 0, ly = 0, btnA = false, btnX = false, btnY = false, btnB = false, btnR2 = false;
    if (gp) {
      var ax = gp.axes || [], bt = gp.buttons || [];
      lx = Math.abs(ax[0] || 0) > 0.28 ? ax[0] : 0;
      ly = Math.abs(ax[1] || 0) > 0.28 ? ax[1] : 0;
      if (bt[14] && bt[14].pressed) lx = -1;
      if (bt[15] && bt[15].pressed) lx = 1;
      if (bt[12] && bt[12].pressed) ly = -1;
      if (bt[13] && bt[13].pressed) ly = 1;
      btnA = !!(bt[0] && bt[0].pressed);
      btnB = !!(bt[1] && bt[1].pressed);
      btnX = !!(bt[2] && bt[2].pressed);
      btnY = !!(bt[3] && bt[3].pressed);
      btnR2 = !!(bt[7] && (bt[7].pressed || bt[7].value > 0.35));
    }
    if (keyDown.ArrowLeft || keyDown.KeyA) lx = -1;
    if (keyDown.ArrowRight || keyDown.KeyD) lx = 1;
    if (keyDown.ArrowUp || keyDown.KeyW) ly = -1;
    if (keyDown.ArrowDown || keyDown.KeyS) ly = 1;
    if (keyDown.Space || keyDown.Enter || keyDown.KeyF) btnA = true;
    if (keyDown.ShiftLeft || keyDown.ShiftRight) btnR2 = true;

    var ja = btnA && !prevBtn.a, jx = btnX && !prevBtn.x, jy = btnY && !prevBtn.y, jb = btnB && !prevBtn.b;
    prevBtn.a = btnA; prevBtn.x = btnX; prevBtn.y = btnY; prevBtn.b = btnB;
    var okEdge = ja || jx || !!keyEdge.Space || !!keyEdge.Enter || !!keyEdge.KeyF;
    keyEdge = {};
    return { lx: lx, ly: ly, holdAct: btnA || btnX || btnR2, ok: okEdge, jb: jb };
  }

  // =========================================================================
  // GAME 1: PIZZA INVADER (60fps Space Invaders)
  // =========================================================================
  var inv = null;
  function initInvader() {
    var hi = 0;
    try { hi = Number(localStorage.getItem('hap_arcade_hi') || 0); } catch (e) {}
    inv = { px: 380, score: 0, hi: hi, wave: 1, lives: 3, bullets: [], eBullets: [], enemies: [], eDir: 1, eTimer: 0, shootCd: 0, over: false, paid: false };
    spawnInvWave(1);
  }
  function spawnInvWave(w) {
    inv.enemies = [];
    var rows = 4, cols = 8;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        inv.enemies.push({ x: 110 + c * 74, y: 68 + r * 44, alive: true, type: r });
      }
    }
  }
  function stepInvader(dt, inp) {
    if (inv.over) {
      if (inp.ok) initInvader();
      return;
    }
    inv.px = Math.max(36, Math.min(724, inv.px + inp.lx * 360 * dt));
    inv.shootCd = Math.max(0, inv.shootCd - dt);
    if ((inp.ok || inp.holdAct) && inv.shootCd <= 0) {
      inv.shootCd = 0.24;
      inv.bullets.push({ x: inv.px, y: 444 });
      playRetroSfx('shoot');
    }
    for (var i = inv.bullets.length - 1; i >= 0; i--) {
      inv.bullets[i].y -= 520 * dt;
      if (inv.bullets[i].y < 10) inv.bullets.splice(i, 1);
    }
    for (var j = inv.eBullets.length - 1; j >= 0; j--) {
      inv.eBullets[j].y += 235 * dt;
      if (Math.abs(inv.eBullets[j].x - inv.px) < 22 && Math.abs(inv.eBullets[j].y - 456) < 16) {
        inv.eBullets.splice(j, 1);
        inv.lives--;
        playRetroSfx('boom');
        if (inv.lives <= 0) finishInvader();
        continue;
      }
      if (inv.eBullets[j].y > 505) inv.eBullets.splice(j, 1);
    }
    var spd = 48 + inv.wave * 18, drop = false, aliveN = 0;
    for (var k = 0; k < inv.enemies.length; k++) {
      var e = inv.enemies[k];
      if (!e.alive) continue;
      aliveN++;
      e.x += inv.eDir * spd * dt;
      if (e.x > 720 || e.x < 40) drop = true;
      for (var b = inv.bullets.length - 1; b >= 0; b--) {
        if (Math.abs(inv.bullets[b].x - e.x) < 20 && Math.abs(inv.bullets[b].y - e.y) < 18) {
          e.alive = false;
          inv.bullets.splice(b, 1);
          inv.score += (4 - e.type) * 25;
          playRetroSfx('hit');
          break;
        }
      }
      if (e.alive && e.y > 425) { inv.lives = 0; finishInvader(); return; }
    }
    if (drop) {
      inv.eDir *= -1;
      for (var k2 = 0; k2 < inv.enemies.length; k2++) inv.enemies[k2].y += 18;
    }
    if (aliveN === 0) {
      inv.wave++;
      inv.score += 150;
      playRetroSfx('coin');
      spawnInvWave(inv.wave);
    }
    if (Math.random() < dt * (1.1 + inv.wave * 0.45)) {
      var live = inv.enemies.filter(function (x) { return x.alive; });
      if (live.length) {
        var s = live[Math.floor(Math.random() * live.length)];
        inv.eBullets.push({ x: s.x, y: s.y + 14 });
      }
    }
  }
  function finishInvader() {
    inv.over = true;
    if (inv.score > inv.hi) {
      inv.hi = inv.score;
      try { localStorage.setItem('hap_arcade_hi', String(inv.hi)); } catch (e) {}
    }
    var prize = inv.score >= 850 ? 140 : inv.score >= 550 ? 60 : inv.score >= 300 ? 25 : 0;
    grantReward(prize, 'PIZZA INVADER SKOR ' + inv.score);
  }
  function drawInvader() {
    ctx.fillStyle = '#050816';
    ctx.fillRect(0, 0, 760, 500);
    ctx.fillStyle = '#38e8ff';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('SKOR: ' + inv.score + '   REKOR: ' + inv.hi + '   GELOMBANG: ' + inv.wave, 20, 30);
    ctx.fillStyle = '#ff4fa8';
    ctx.fillText('NYAWA: ' + '♥ '.repeat(Math.max(0, inv.lives)), 590, 30);

    var cols = ['#ff4fa8', '#ffaa2b', '#4ade80', '#38e8ff'];
    for (var i = 0; i < inv.enemies.length; i++) {
      var e = inv.enemies[i];
      if (!e.alive) continue;
      ctx.fillStyle = cols[e.type];
      ctx.beginPath();
      ctx.moveTo(e.x, e.y - 13);
      ctx.lineTo(e.x - 16, e.y + 12);
      ctx.lineTo(e.x + 16, e.y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe14f';
      ctx.fillRect(e.x - 4, e.y, 4, 4);
      ctx.fillRect(e.x + 2, e.y + 3, 4, 4);
    }
    // Player ship
    ctx.fillStyle = '#38e8ff';
    ctx.fillRect(inv.px - 22, 452, 44, 14);
    ctx.fillRect(inv.px - 6, 440, 12, 12);
    // Bullets
    ctx.fillStyle = '#ffe14f';
    for (var b = 0; b < inv.bullets.length; b++) ctx.fillRect(inv.bullets[b].x - 2, inv.bullets[b].y - 10, 4, 12);
    ctx.fillStyle = '#ff2a55';
    for (var eb = 0; eb < inv.eBullets.length; eb++) ctx.fillRect(inv.eBullets[eb].x - 3, inv.eBullets[eb].y, 6, 12);

    if (inv.over) {
      ctx.fillStyle = 'rgba(4,6,14,0.82)';
      ctx.fillRect(150, 175, 460, 150);
      ctx.strokeStyle = '#38e8ff'; ctx.lineWidth = 2; ctx.strokeRect(150, 175, 460, 150);
      ctx.fillStyle = '#ffe14f'; ctx.font = 'bold 26px monospace'; ctx.textAlign = 'center';
      ctx.fillText('GAME OVER · SKOR ' + inv.score, 380, 232);
      ctx.fillStyle = '#cbd5e1'; ctx.font = 'bold 14px monospace';
      ctx.fillText('Tekan [✕] / [□] / [Space] untuk Main Lagi', 380, 278);
      ctx.textAlign = 'left';
    }
  }

  // =========================================================================
  // GAME 2: NEON DRIFT TURBO (60fps Neon Highway Reflex Racer)
  // =========================================================================
  var drf = null;
  function initDrift() {
    var hi = 0;
    try { hi = Number(localStorage.getItem('hap_drift_hi') || 0); } catch (e) {}
    drf = { px: 380, dist: 0, hi: hi, time: 45, cars: [], coins: [], spawnT: 0, stripeY: 0, over: false };
  }
  function stepDrift(dt, inp) {
    if (drf.over) {
      if (inp.ok) initDrift();
      return;
    }
    var boost = inp.holdAct ? 1.55 : 1.0;
    var spd = (260 + Math.min(260, drf.dist * 0.08)) * boost;
    drf.px = Math.max(210, Math.min(550, drf.px + inp.lx * 320 * dt));
    drf.stripeY = (drf.stripeY + spd * dt) % 60;
    drf.dist += spd * dt * 0.25;
    drf.time -= dt;
    drf.spawnT -= dt;
    if (drf.spawnT <= 0) {
      drf.spawnT = Math.max(0.42, 0.95 - drf.dist * 0.00025);
      var laneX = 235 + Math.floor(Math.random() * 4) * 96;
      if (Math.random() < 0.28) drf.coins.push({ x: laneX, y: -30 });
      else drf.cars.push({ x: laneX, y: -50, col: ['#ff4fa8', '#fbbf24', '#a855f7'][Math.floor(Math.random() * 3)] });
    }
    for (var i = drf.cars.length - 1; i >= 0; i--) {
      var c = drf.cars[i];
      c.y += (spd * 0.72) * dt;
      if (Math.abs(c.x - drf.px) < 34 && Math.abs(c.y - 415) < 52) {
        playRetroSfx('boom');
        finishDrift(false);
        return;
      }
      if (c.y > 540) drf.cars.splice(i, 1);
    }
    for (var j = drf.coins.length - 1; j >= 0; j--) {
      var cn = drf.coins[j];
      cn.y += spd * dt;
      if (Math.abs(cn.x - drf.px) < 34 && Math.abs(cn.y - 415) < 38) {
        drf.dist += 120;
        drf.coins.splice(j, 1);
        playRetroSfx('coin');
        continue;
      }
      if (cn.y > 540) drf.coins.splice(j, 1);
    }
    if (drf.time <= 0) finishDrift(true);
  }
  function finishDrift(survived) {
    drf.over = true;
    var sc = Math.round(drf.dist);
    if (sc > drf.hi) {
      drf.hi = sc;
      try { localStorage.setItem('hap_drift_hi', String(drf.hi)); } catch (e) {}
    }
    var prize = (survived && sc >= 2200) ? 180 : (survived || sc >= 1400) ? 75 : sc >= 700 ? 35 : 0;
    grantReward(prize, 'NEON DRIFT ' + sc + 'm');
  }
  function drawDrift() {
    ctx.fillStyle = '#090418';
    ctx.fillRect(0, 0, 760, 500);
    // Road
    ctx.fillStyle = '#14172b';
    ctx.fillRect(185, 0, 390, 500);
    ctx.fillStyle = '#ff4fa8';
    ctx.fillRect(181, 0, 6, 500);
    ctx.fillRect(573, 0, 6, 500);
    ctx.fillStyle = 'rgba(56,232,255,0.45)';
    for (var lx = 283; lx <= 475; lx += 96) {
      for (var y = -60 + drf.stripeY; y < 500; y += 60) ctx.fillRect(lx, y, 4, 34);
    }
    // Coins & Obstacles
    for (var j = 0; j < drf.coins.length; j++) {
      ctx.fillStyle = '#ffe14f';
      ctx.beginPath(); ctx.arc(drf.coins[j].x, drf.coins[j].y, 13, 0, Math.PI * 2); ctx.fill();
    }
    for (var i = 0; i < drf.cars.length; i++) {
      var c = drf.cars[i];
      ctx.fillStyle = c.col;
      ctx.fillRect(c.x - 19, c.y - 30, 38, 60);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(c.x - 14, c.y - 14, 28, 24);
    }
    // Player car
    ctx.fillStyle = '#38e8ff';
    ctx.fillRect(drf.px - 20, 385, 40, 64);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(drf.px - 14, 400, 28, 22);
    // HUD
    ctx.fillStyle = '#38e8ff'; ctx.font = 'bold 16px monospace';
    ctx.fillText('JARAK: ' + Math.round(drf.dist) + 'm', 18, 30);
    ctx.fillText('REKOR: ' + drf.hi + 'm', 18, 54);
    ctx.fillStyle = '#ffe14f';
    ctx.fillText('WAKTU: ' + Math.max(0, Math.ceil(drf.time)) + 's', 605, 30);

    if (drf.over) {
      ctx.fillStyle = 'rgba(4,6,14,0.84)';
      ctx.fillRect(150, 175, 460, 150);
      ctx.strokeStyle = '#ff4fa8'; ctx.lineWidth = 2; ctx.strokeRect(150, 175, 460, 150);
      ctx.fillStyle = '#ffe14f'; ctx.font = 'bold 26px monospace'; ctx.textAlign = 'center';
      ctx.fillText('FINIS · ' + Math.round(drf.dist) + 'm', 380, 232);
      ctx.fillStyle = '#cbd5e1'; ctx.font = 'bold 14px monospace';
      ctx.fillText('Tekan [✕] / [□] / [Space] untuk Balap Lagi', 380, 278);
      ctx.textAlign = 'left';
    }
  }

  // =========================================================================
  // GAME 3: NEON JACKPOT CABINET (Interactive 3-Reel Stop-Timing Machine)
  // =========================================================================
  var jkp = null;
  var SYMS = ['🍕', '7️⃣', '💎', '🍒', '⚡'];
  function initJackpot() {
    jkp = { reels: [0, 1, 2], spinning: [false, false, false], t: 0, msg: 'Tekan [✕] / [Space] untuk PUTAR & STOP 3 REEL!' };
  }
  function stepJackpot(dt, inp) {
    jkp.t += dt;
    for (var i = 0; i < 3; i++) {
      if (jkp.spinning[i]) jkp.reels[i] = Math.floor((jkp.t * (11 + i * 3)) % SYMS.length);
    }
    if (inp.ok) {
      var anySpin = jkp.spinning[0] || jkp.spinning[1] || jkp.spinning[2];
      if (!anySpin) {
        jkp.spinning = [true, true, true];
        jkp.msg = 'Tekan [✕] untuk STOP REEL 1, 2, 3!';
        playRetroSfx('shoot');
      } else {
        for (var k = 0; k < 3; k++) {
          if (jkp.spinning[k]) {
            jkp.spinning[k] = false;
            playRetroSfx('stop');
            if (k === 2) evalJackpot();
            break;
          }
        }
      }
    }
  }
  function evalJackpot() {
    var a = jkp.reels[0], b = jkp.reels[1], c = jkp.reels[2];
    if (a === b && b === c) {
      var amt = (a === 0 || a === 1) ? 250 : 150;
      jkp.msg = '🔥 JACKPOT ' + SYMS[a] + SYMS[b] + SYMS[c] + '!!';
      grantReward(amt, 'NEON JACKPOT');
    } else if (a === b || b === c || a === c) {
      jkp.msg = '✨ 2 SIMBOL COCOK! +Rp 60K';
      grantReward(60, 'ARCADE MINI JACKPOT');
    } else {
      jkp.msg = 'Belum cocok — tekan [✕] untuk coba lagi!';
      playRetroSfx('hit');
    }
  }
  function drawJackpot() {
    ctx.fillStyle = '#0b0518';
    ctx.fillRect(0, 0, 760, 500);
    ctx.fillStyle = '#ffe14f'; ctx.font = 'bold 26px monospace'; ctx.textAlign = 'center';
    ctx.fillText('🏆 NEON JACKPOT CABINET', 380, 75);
    for (var i = 0; i < 3; i++) {
      var rx = 140 + i * 170;
      ctx.fillStyle = '#161b33';
      ctx.fillRect(rx, 130, 140, 180);
      ctx.strokeStyle = jkp.spinning[i] ? '#ff4fa8' : '#38e8ff';
      ctx.lineWidth = 4;
      ctx.strokeRect(rx, 130, 140, 180);
      ctx.font = '68px sans-serif';
      ctx.fillText(SYMS[jkp.reels[i]], rx + 70, 244);
    }
    ctx.fillStyle = '#4ade80'; ctx.font = 'bold 16px monospace';
    ctx.fillText(jkp.msg, 380, 380);
    ctx.fillStyle = '#94a3b8'; ctx.font = 'bold 13px monospace';
    ctx.fillText('3x 🍕 / 7️⃣ = Rp 250K · 3x Sama = Rp 150K · 2x Sama = Rp 60K', 380, 425);
    ctx.textAlign = 'left';
  }

  // =========================================================================
  // KARATE PAD BRIDGE & MAIN LOOP
  // =========================================================================
  function sendKey(code, isDown) {
    if (!frameEl || !frameEl.contentWindow) return;
    try {
      var win = frameEl.contentWindow;
      var key = code === 'Enter' ? 'Enter' : code === 'Escape' ? 'Escape' : code;
      var ev = new win.KeyboardEvent(isDown ? 'keydown' : 'keyup', { code: code, key: key, bubbles: true, cancelable: true });
      win.dispatchEvent(ev);
    } catch (e) {}
  }

  function syncPadMap(gp, map, prev) {
    if (!gp || !gp.connected) return;
    var ax = gp.axes || [], bt = gp.buttons || [];
    var lx = Math.abs(ax[0] || 0) > 0.35 ? ax[0] : 0;
    var ly = Math.abs(ax[1] || 0) > 0.35 ? ax[1] : 0;
    var state = {};
    state[map.l] = lx < -0.35 || !!(bt[14] && bt[14].pressed);
    state[map.r] = lx > 0.35  || !!(bt[15] && bt[15].pressed);
    state[map.u] = ly < -0.35 || !!(bt[12] && bt[12].pressed);
    state[map.d] = ly > 0.35  || !!(bt[13] && bt[13].pressed);
    state[map.p] = !!(bt[2] && bt[2].pressed);
    state[map.k] = !!(bt[3] && bt[3].pressed);
    state[map.s] = !!(bt[0] && bt[0].pressed);
    if (map.ok) state[map.ok] = !!(bt[0] && bt[0].pressed);
    if (map.back) state[map.back] = !!(bt[1] && bt[1].pressed);
    for (var code in state) {
      var cur = !!state[code], was = !!prev[code];
      if (cur !== was) { prev[code] = cur; sendKey(code, cur); }
    }
  }

  function startLoop() {
    padGrace = 0.25;
    prevP1 = {}; prevP2 = {}; prevExit = false;
    prevBtn = { x: false, a: false, y: false, b: false };
    lastFrame = performance.now();
    if (padRaf) cancelAnimationFrame(padRaf);
    function step(now) {
      if (!open) { padRaf = 0; return; }
      padRaf = requestAnimationFrame(step);
      var dt = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;
      if (padGrace > 0) { padGrace -= dt; return; }

      var raw = navigator.getGamepads ? navigator.getGamepads() : [];
      var connected = [];
      for (var i = 0; i < raw.length; i++) if (raw[i] && raw[i].connected) connected.push(raw[i]);
      if (connected[0]) {
        var b0 = connected[0].buttons || [];
        var wantExit = !!((b0[8] && b0[8].pressed) || (b0[9] && b0[9].pressed));
        if (wantExit && !prevExit) { closeCabinet(); return; }
        prevExit = wantExit;
      }

      if (curGame === 'karate') {
        if (connected[0]) syncPadMap(connected[0], { l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS', p: 'KeyF', k: 'KeyG', s: 'KeyH', ok: 'Enter', back: 'Backspace' }, prevP1);
        if (connected[1]) syncPadMap(connected[1], { l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown', p: 'KeyJ', k: 'KeyK', s: 'KeyL' }, prevP2);
      } else {
        var inp = readArcInput();
        if (curGame === 'invader') { stepInvader(dt, inp); drawInvader(); }
        else if (curGame === 'drift') { stepDrift(dt, inp); drawDrift(); }
        else if (curGame === 'jackpot') { stepJackpot(dt, inp); drawJackpot(); }
      }
    }
    padRaf = requestAnimationFrame(step);
  }

  function openCabinet(gameId) {
    ensureUI();
    curGame = gameId || 'karate';
    open = true;
    GAME.shopOpen = true;
    keyDown = {}; keyEdge = {};

    if (curGame === 'karate') {
      titleEl.textContent = '🥋 KARATE SHOWDOWN (1P / 2P STIK PS)';
      statusEl.textContent = 'KOIN: Rp 25K · Menang Ronde +Rp 150K!';
      helpEl.innerHTML = '🎮 <b>Stik PS P1 &amp; P2:</b> D-Pad/Stick = Gerak · <b>[□]</b> = Punch/OK · <b>[△]</b> = Kick · <b>[✕]</b> = Special/Enter · <b>[○]</b> = Back · <b>[Share/Esc]</b> = Keluar';
      canvasEl.style.display = 'none';
      frameEl.style.display = 'block';
      if (karateHtmlCache) {
        frameEl.removeAttribute('src');
        frameEl.srcdoc = karateHtmlCache;
      } else {
        frameEl.removeAttribute('srcdoc');
        frameEl.src = KARATE_URL;
        preloadKarate();
      }
      setTimeout(function () { try { frameEl.focus(); if (frameEl.contentWindow) frameEl.contentWindow.focus(); } catch (e) {} }, 200);
    } else {
      frameEl.style.display = 'none';
      frameEl.removeAttribute('srcdoc');
      frameEl.src = 'about:blank';
      canvasEl.style.display = 'block';
      if (curGame === 'invader') {
        titleEl.textContent = '🕹️ PIZZA INVADER (ARCADE CRT)';
        statusEl.textContent = 'Hadiah s/d Rp 140K!';
        helpEl.innerHTML = '🎮 <b>Stik PS / Keyboard:</b> Stick/Panah = Geser Pesawat · <b>[✕] / [□] / [Space]</b> = Tembak · <b>[Share/Esc]</b> = Keluar';
        initInvader();
      } else if (curGame === 'drift') {
        titleEl.textContent = '🏎️ NEON DRIFT TURBO';
        statusEl.textContent = 'Bertahan 45s · Hadiah s/d Rp 180K!';
        helpEl.innerHTML = '🎮 <b>Stik PS / Keyboard:</b> Stick/Panah = Belok · Tahan <b>[✕] / [R2] / [Space]</b> = Turbo Boost · <b>[Share/Esc]</b> = Keluar';
        initDrift();
      } else if (curGame === 'jackpot') {
        titleEl.textContent = '🏆 NEON JACKPOT CABINET';
        statusEl.textContent = 'Jackpot Triple 🍕 / 7️⃣ = Rp 250K!';
        helpEl.innerHTML = '🎮 <b>Stik PS / Keyboard:</b> Tekan <b>[✕] / [□] / [Space]</b> untuk Putar &amp; Stop Reel · <b>[Share/Esc]</b> = Keluar';
        initJackpot();
      }
    }
    modalEl.style.display = 'flex';
    startLoop();
  }

  function closeCabinet() {
    if (!open) return;
    open = false;
    if (padRaf) { cancelAnimationFrame(padRaf); padRaf = 0; }
    if (modalEl) modalEl.style.display = 'none';
    if (frameEl) { frameEl.removeAttribute('srcdoc'); frameEl.src = 'about:blank'; }
    GAME.shopOpen = false;
    GAME.suppressPadUntil = performance.now() + 600;
    if (GAME.clearPressed) GAME.clearPressed();
    var cv = document.getElementById('game-canvas') || document.querySelector('canvas');
    if (cv && cv.focus) try { cv.focus(); } catch (e) {}
  }

  return {
    open: openCabinet,
    close: closeCabinet,
    preloadKarate: preloadKarate,
    get karateCached() { return !!karateHtmlCache; },
    get isOpen() { return open; },
    get current() { return curGame; }
  };
})();
