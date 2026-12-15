// Controls: key rebinding, mouse sensitivity, invert-Y, field of view, and a
// gamepad. There were none of these — the keys were what they were, the mouse
// turned at one fixed rate, and a controller did nothing at all.
//
// Rebinding is one translation step where keys come in (utils.js): the game
// still asks for 'KeyF' or 'Space' everywhere, and this decides which
// physical key that means. A key whose action has moved elsewhere stops
// meaning anything until something is bound to it.
GAME.controls = (function () {
  // the actions you can rebind, by the key the game asks for, in screen order
  var ACTIONS = [
    ['KeyW', 'Forward / throttle'], ['KeyS', 'Back / brake'], ['KeyA', 'Left'], ['KeyD', 'Right'],
    ['Space', 'Jump · climb · handbrake'], ['ShiftLeft', 'Sprint · descend'], ['KeyF', 'Enter / exit vehicle'],
    ['KeyQ', 'Target left · drive-by left'], ['KeyE', 'Target right · drive-by right'], ['Tab', 'Aim lock (toggle)'],
    ['KeyJ', 'Start a job'], ['KeyX', 'Abandon the mission (twice)'], ['KeyZ', 'Weapon wheel (hold) · next weapon (tap)'], ['KeyC', 'Take a photo'], ['KeyV', 'View your last photo'], ['KeyL', 'Call Lola'], ['Backquote', 'Cheats'], ['KeyG', 'Horn · siren'], ['Comma', 'Radio back'], ['Period', 'Radio next'],
    ['KeyY', 'Retry a failed run'], ['KeyP', 'Map'], ['KeyM', 'Mute'], ['KeyH', 'Hide the hints'], ['KeyT', 'CRT filter'],
    ['KeyR', 'Continue after WASTED / BUSTED']
  ];
  var IS_ACTION = {};
  ACTIONS.forEach(function (a) { IS_ACTION[a[0]] = true; });
  var bound = {};     // action code -> physical code, only where it differs
  var rev = {};       // physical code -> action code
  function rebuild() {
    rev = {};
    for (var k in bound) rev[bound[k]] = k;
  }
  function physicalFor(action) { return bound[action] || action; }
  // a physical key, as the game should hear it: what it is bound to; itself,
  // unless it is an action that now lives on another key; or nothing
  function map(code) {
    if (code === 'Escape') return code;   // never rebindable: it is the way out
    if (rev[code]) return rev[code];
    if (IS_ACTION[code] && bound[code] && bound[code] !== code) return null;
    return code;
  }
  function bind(action, code) {
    if (!IS_ACTION[action] || !code || code === 'Escape') return false;
    // whatever had this key gets this action's old one: a swap, never a hole
    var old = physicalFor(action);
    for (var i = 0; i < ACTIONS.length; i++) {
      var a = ACTIONS[i][0];
      if (a !== action && physicalFor(a) === code) setBound(a, old);
    }
    setBound(action, code);
    rebuild();
    save();
    return true;
  }
  function setBound(action, code) {
    if (code === action) delete bound[action]; else bound[action] = code;
  }
  function reset() { bound = {}; rebuild(); save(); }
  // the key an action is on, for the keyboard's own screens
  function keyLabel(code) {
    var c = physicalFor(code);
    var NAMES = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'R-Shift', ControlLeft: 'Ctrl', ControlRight: 'R-Ctrl',
      AltLeft: 'Alt', Tab: 'Tab', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[',
      BracketRight: ']', Backquote: '`', Minus: '-', Equal: '=', Enter: 'Enter', Backspace: 'Bksp',
      ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', CapsLock: 'Caps' };
    if (NAMES[c]) return NAMES[c];
    if (/^Key[A-Z]$/.test(c)) return c.slice(3);
    if (/^Digit\d$/.test(c)) return c.slice(5);
    if (/^Numpad/.test(c)) return 'Num' + c.slice(6);
    return c;
  }
  // The pad's button for an action, by the key it stands for (see BUTTONS),
  // or null where the pad reaches it some other way (Lola, abandon, mute and
  // the rest are on the pause screen).
  var PAD_NAME = { Space: 'X', ShiftLeft: 'A', KeyJ: 'X', KeyF: 'Y', KeyQ: 'LB', KeyE: 'RB', KeyP: 'BACK',
    Escape: 'START', KeyC: 'L3', KeyG: 'R3', KeyY: 'D-PAD ↑', KeyZ: 'D-PAD ↓', Comma: 'D-PAD ←', Period: 'D-PAD →',
    KeyR: 'A', Tab: 'LT', Enter: 'A' };
  function padName(code) {
    if (code === 'Space') {
      var P = GAME.player;
      return (P && P.inCar) ? 'A' : 'X';
    }
    return PAD_NAME[code] || null;
  }
  function label(code) {
    if (usingPad()) {
      var P = GAME.player;
      if (code === 'Space') return (P && P.inCar) ? 'A' : 'X';
      if (code === 'ShiftLeft') return 'A';
      if (code === 'KeyJ') return 'X';
      if (PAD_NAME[code]) return PAD_NAME[code];
    }
    return keyLabel(code);
  }

  // ---------- look ----------
  var sens = 1, invertY = false, fov = 62;
  var SENS_STEPS = [0.5, 0.7, 0.85, 1, 1.25, 1.5, 2], FOV_STEPS = [55, 62, 70, 80, 90];
  function applyFov() {
    var cam = GAME.cameraObj;
    if (cam && cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }

  function save() {
    if (!GAME.prefs) return;
    GAME.prefs.controls = { bound: bound, sens: sens, invertY: invertY, fov: fov };
    if (GAME.save) GAME.save();
    if (GAME.hud && GAME.hud.keysChanged) GAME.hud.keysChanged();
  }
  function load() {
    var c = GAME.prefs && GAME.prefs.controls;
    if (!c) return;
    bound = c.bound || {};
    for (var k in bound) if (!IS_ACTION[k]) delete bound[k];
    rebuild();
    if (GAME.hud && GAME.hud.keysChanged) GAME.hud.keysChanged();
    if (c.sens) sens = c.sens;
    invertY = !!c.invertY;
    if (c.fov) fov = c.fov;
    applyFov();
  }

  // ---------- the gamepad ----------
  // Standard mapping. Sticks and triggers are analog and read where the touch
  // stick is (GAME.pad); the buttons become the keys they stand for, pressed
  // and released like a keyboard would, so everything that answers a key
  // answers the pad without knowing it exists.
  var pad = {
    on: false, id: '',
    lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0,
    btnA: false, btnB: false, btnX: false, btnY: false,
    btnLB: false, btnRB: false, btnLT: false, btnRT: false,
    btnL3: false, btnR3: false, r3: false,
    dpadUp: false, dpadDown: false, dpadLeft: false, dpadRight: false
  };
  var DEAD = 0.15;
  // D-pad is handled separately for weapon cycle (Left/Right) and radio tune (Up/Down)
  var BUTTONS = {
    0: 'Space', 1: 'ShiftLeft', 2: 'KeyJ', 3: 'KeyF', 4: 'KeyQ', 5: 'KeyE',
    8: 'KeyP', 9: 'Escape', 10: 'KeyC', 11: 'KeyG'
  };
  // what the buttons mean on a menu (pause screen arrows and Enter)
  var MENU = { 0: 'Enter', 1: 'Escape', 9: 'Escape', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };
  // and on the full map, where the left stick moves a cursor (hud.mapPad)
  var MAP = { 0: 'Enter', 1: 'Escape', 9: 'Escape', 8: 'KeyP', 2: 'KeyC', 3: 'KeyL', 4: 'Minus', 5: 'Equal', 10: 'KeyV', 11: 'KeyV', 12: 'KeyK', 13: 'KeyK', 14: 'ArrowLeft', 15: 'ArrowRight' };

  var held = {}, sent = {}, fireHeld = false, aimHeld = false, meleeHeld = false, toldPad = false;
  var lastPad = false;
  var padBadge = null;
  var lastDpadLeft = false, lastDpadRight = false, lastDpadUp = false, lastDpadDown = false;

  function ensurePadBadge() {
    var el = document.getElementById('pad-status-badge');
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function updatePadHUD(g) {
    var el = document.getElementById('pad-status-badge');
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function usingPad() { return pad.on && lastPad; }
  function noteDevice(isPad) {
    if (isPad === lastPad) return;
    lastPad = isPad;
    if (GAME.hud && GAME.hud.keysChanged) GAME.hud.keysChanged();
    if (open) render();
  }
  function axis(v) { return Math.abs(v) < DEAD ? 0 : (v - (v > 0 ? DEAD : -DEAD)) / (1 - DEAD); }
  function keyDown(code) {
    if (open) { key(code); return; }
    var inp = GAME.input;
    if (!inp.keys[code]) { inp.keys[code] = true; inp.pressed[code] = true; }
    if (GAME.onKeyDown) GAME.onKeyDown(code);
  }
  function keyUp(code) { GAME.input.keys[code] = false; }

  // what button b means right now
  function codeFor(b, menu) {
    var dialog = GAME.hud && GAME.hud.dialogOpen && GAME.hud.dialogOpen();
    if (dialog || open) return MENU[b] || null;
    if (GAME.mapOpen) return MAP[b] || null;
    if (menu) return MENU[b] || null;
    var P = GAME.player;
    // WASTED / BUSTED: A carries on, as R does (player.js)
    if (b === 0 && P && P.state !== 'alive') return 'KeyR';
    var inCar = !!(P && P.inCar);
    // GTA Style Mapping:
    // A (0): Accelerate in car (KeyW) if RT not held / Sprint on foot (ShiftLeft)
    if (b === 0) return inCar ? 'KeyW' : 'ShiftLeft';
    // X (2): Reverse/Brake in car (KeyS) / Jump on foot (Space)
    if (b === 2) return inCar ? 'KeyS' : 'Space';
    // B (1): Handbrake in car (Space) / Melee on foot
    if (b === 1) return inCar ? 'Space' : null;
    return BUTTONS[b] || null;
  }

  function getActiveGamepads() {
    var pads = [];
    try {
      var fn = navigator.getGamepads || navigator.webkitGetGamepads;
      var raw = fn ? fn.call(navigator) : null;
      if (raw) {
        for (var i = 0; i < raw.length; i++) {
          var gp = raw[i];
          // Only pads the browser says are connected. A disconnected slot can
          // keep reporting its last buttons/axes, which left the player
          // driving on a ghost controller after unplugging.
          var live = gp && (gp.connected === true || (gp.connected === undefined && ((gp.buttons && gp.buttons.length > 0) || (gp.axes && gp.axes.length > 0))));
          if (live) pads.push(gp);
        }
      }
    } catch (e) {
      console.warn('[GAMEPAD POLL ERR]', e);
    }
    return pads;
  }

  function poll(dt) {
    var pads = getActiveGamepads();
    // Player 1 (Johan) unconditionally gets the first connected gamepad!
    var g = pads.length > 0 ? pads[0] : null;

    if (!g) {
      if (pad.on) release();
      updatePadHUD(null);
      return;
    }

    if (!pad.on) {
      pad.on = true;
      pad.id = g.id || 'Controller';
      console.log('🎮 [GAMEPAD P1 CONNECTED]:', pad.id, 'Mapping:', g.mapping, 'Buttons:', g.buttons ? g.buttons.length : 0);

      // Haptic Vibration Rumble for Xbox controller
      try {
        if (g.vibrationActuator && typeof g.vibrationActuator.playEffect === 'function') {
          g.vibrationActuator.playEffect('dual-rumble', {
            startDelay: 0,
            duration: 250,
            weakMagnitude: 0.5,
            strongMagnitude: 0.5
          });
        }
      } catch (ve) {}

      if (!toldPad) {
        toldPad = true;
        if (GAME.hud && GAME.hud.message) {
          GAME.hud.message('🎮 Gamepad Xbox Terhubung (Player 1) — Stik/D-Pad gerak, RT/LT gas & rem, A sprint/gas!', 5);
        }
      }
      updatePadHUD(g);
    }

    var ax = g.axes || [], bt = g.buttons || [];
    var inp = GAME.input, P = GAME.player;
    var dialog = !!(GAME.hud && GAME.hud.dialogOpen && GAME.hud.dialogOpen());
    var empire = !!(GAME.pizzaEmpire && GAME.pizzaEmpire.isOpen);
    var vbActive = !!(GAME.volleyball && GAME.volleyball.active) || !!(GAME.arcade && GAME.arcade.isOpen);
    var menu = dialog || open || empire || GAME.paused || GAME.mapOpen || GAME.shopOpen || GAME.shareOpen || GAME.lolaOpen || GAME.sceneOpen || !GAME.started || (GAME.royale && typeof GAME.royale.isActive === 'function' && GAME.royale.isActive() && GAME.royale.state === 'lobby');

    // Left stick (Movement)
    var rawLx = ax[0] !== undefined ? ax[0] : 0;
    var rawLy = ax[1] !== undefined ? ax[1] : 0;
    pad.lx = axis(rawLx);
    pad.ly = axis(rawLy);

    // D-Pad Actions: Weapon Switch (Left/Right) & Radio Switch (Up/Down).
    // Only while playing: in a menu the D-pad belongs to menu navigation,
    // which reaches the game through the key bridge below (MENU maps 12-15
    // to the arrow keys). Doing both at once cycled weapons behind an open
    // pause screen and retuned the radio while you were picking a menu row.
    var dUp = !!(bt[12] && (bt[12].pressed || bt[12].value > 0.5));
    var dDown = !!(bt[13] && (bt[13].pressed || bt[13].value > 0.5));
    var dLeft = !!(bt[14] && (bt[14].pressed || bt[14].value > 0.5));
    var dRight = !!(bt[15] && (bt[15].pressed || bt[15].value > 0.5));

    if (!menu) {
      if (dLeft && !lastDpadLeft) {
        if (GAME.combat && GAME.combat.cycle) {
          GAME.combat.cycle(-1);
          if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
        }
      }
      if (dRight && !lastDpadRight) {
        if (GAME.combat && GAME.combat.cycle) {
          GAME.combat.cycle(1);
          if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
        }
      }
      if (dUp && !lastDpadUp) {
        if (GAME.player && GAME.player.inCar) {
          if (GAME.switchRadio) GAME.switchRadio(1);
        }
      }
      if (dDown && !lastDpadDown) {
        if (GAME.player && GAME.player.inCar) {
          if (GAME.switchRadio) GAME.switchRadio(-1);
        }
      }
    }
    lastDpadLeft = dLeft;
    lastDpadRight = dRight;
    lastDpadUp = dUp;
    lastDpadDown = dDown;

    // Right stick (Camera Look)
    var rawRx = ax[2] !== undefined ? ax[2] : (ax[3] !== undefined && ax[4] !== undefined ? ax[3] : 0);
    var rawRy = ax[3] !== undefined && ax[2] !== undefined ? ax[3] : (ax[4] !== undefined ? ax[4] : 0);
    pad.rx = axis(rawRx);
    pad.ry = axis(rawRy);

    // Triggers (Gas / Brake / Aim / Shoot)
    var valLT = bt[6] ? (typeof bt[6].value === 'number' && bt[6].value > 0 ? bt[6].value : (bt[6].pressed ? 1 : 0)) : 0;
    var valRT = bt[7] ? (typeof bt[7].value === 'number' && bt[7].value > 0 ? bt[7].value : (bt[7].pressed ? 1 : 0)) : 0;
    if (valRT < 0.1 && bt[5] && bt[5].pressed) valRT = 1.0; // RB fallback
    if (valLT < 0.1 && bt[4] && bt[4].pressed) valLT = 1.0; // LB fallback
    pad.lt = valLT;
    pad.rt = valRT;

    // Helper button booleans for other modules
    pad.btnA = !!(bt[0] && bt[0].pressed);
    pad.btnB = !!(bt[1] && bt[1].pressed);
    pad.btnX = !!(bt[2] && bt[2].pressed);
    pad.btnY = !!(bt[3] && bt[3].pressed);
    pad.btnLB = !!(bt[4] && bt[4].pressed);
    pad.btnRB = !!(bt[5] && bt[5].pressed);
    pad.btnLT = valLT > 0.25;
    pad.btnRT = valRT > 0.25;
    pad.btnL3 = !!(bt[10] && bt[10].pressed);
    pad.btnR3 = !!(bt[11] && bt[11].pressed);
    pad.r3 = pad.btnR3;
    pad.dpadUp = !!dUp;
    pad.dpadDown = !!dDown;
    pad.dpadLeft = !!dLeft;
    pad.dpadRight = !!dRight;

    var touched = pad.lx || pad.ly || pad.rx || pad.ry || pad.lt > 0.2 || pad.rt > 0.2;
    for (var bi = 0; bi < bt.length && !touched; bi++) if (bt[bi] && bt[bi].pressed) touched = true;
    if (touched) {
      noteDevice(true);
      if (padBadge) {
        padBadge.style.opacity = '1';
        padBadge.style.transform = 'translateX(-50%) scale(1)';
      }
    }

    // Right stick turns camera
    if (!menu) {
      inp.mouseDX += pad.rx * 900 * dt;
      inp.mouseDY += pad.ry * 600 * dt;
    }
    // Map cursor
    if (GAME.mapOpen && !dialog && !open && GAME.hud.mapPad) GAME.hud.mapPad(dt, pad.lx, pad.ly);
    // Title menu navigation
    if (!GAME.started && !dialog && !open && GAME.hud && GAME.hud.titleMenuKey) {
      if (Math.abs(pad.ly) > 0.5) {
        if (!pad.stickMenuHeld) {
          pad.stickMenuHeld = true;
          GAME.hud.titleMenuKey(pad.ly < 0 ? 'ArrowUp' : 'ArrowDown');
        }
      } else {
        pad.stickMenuHeld = false;
      }
    }

    var onFoot = !(P && P.inCar);
    var gunship = !onFoot && !menu && P.car && P.car.spec.gunship;
    var fire = !menu && !vbActive && (onFoot ? pad.rt > 0.5 : !!(gunship && bt[5] && bt[5].pressed));
    var aim = !menu && !vbActive && (onFoot ? pad.lt > 0.5 : !!(gunship && bt[4] && bt[4].pressed));
    var melee = !menu && !vbActive && onFoot && !!(bt[1] && bt[1].pressed);

    var wantLmb = fire || melee;
    var wasLmb = fireHeld || meleeHeld;
    if (wantLmb && !wasLmb) { inp.lmb = true; inp.lmbPressed = true; }
    if (!wantLmb && wasLmb) inp.lmb = false;
    if (aim !== aimHeld) inp.rmb = aim;
    fireHeld = fire; aimHeld = aim; meleeHeld = melee;

    var padSuppressed = vbActive || (performance.now() < (GAME.suppressPadUntil || 0));
    for (var b = 0; b < bt.length; b++) {
      if (padSuppressed) {
        held[b] = !!(bt[b] && bt[b].pressed);
        if (sent[b]) { keyUp(sent[b]); sent[b] = null; }
        continue;
      }
      // In gameplay the D-pad (12-15) was already consumed above for weapon
      // cycling and radio tuning; only menus send it through the key bridge
      // as arrow keys. (`dpadMoving` used to sit here, was never declared,
      // and threw on every frame a pad was connected — freezing the loop.)
      if (!menu && b >= 12 && b <= 15) continue;
      var down = !!(bt[b] && bt[b].pressed), was = !!held[b];
      if (down === was) continue;
      held[b] = down;
      if (!down) {
        if (sent[b]) keyUp(sent[b]);
        sent[b] = null;
        continue;
      }
      if (!menu && GAME.cheats && GAME.cheats.padPress) GAME.cheats.padPress(b);
      var code = codeFor(b, menu);
      sent[b] = code;
      if (code) keyDown(code);
    }
  }

  function release() {
    pad.on = false;
    pad.lx = pad.ly = pad.rx = pad.ry = pad.lt = pad.rt = 0;
    pad.btnA = pad.btnB = pad.btnX = pad.btnY = false;
    pad.btnLB = pad.btnRB = pad.btnLT = pad.btnRT = false;
    for (var b in sent) if (sent[b]) keyUp(sent[b]);
    held = {}; sent = {};
    noteDevice(false);
    if (fireHeld || meleeHeld) GAME.input.lmb = false;
    if (aimHeld) GAME.input.rmb = false;
    fireHeld = aimHeld = meleeHeld = false;
  }

  // ---------- the CONTROLS screen ----------
  var waiting = null;   // the action waiting for its new key
  function $(id) { return document.getElementById(id); }
  function render() {
    var box = $('controls-list');
    if (!box) return;
    box.innerHTML = ACTIONS.map(function (a) {
      var w = waiting === a[0];
      return '<div class="crow"><span>' + a[1] + '</span><span class="mbtn ckey' + (w ? ' wait' : '') + '" data-a="' + a[0] + '">' +
        (w ? 'press a key…' : keyLabel(a[0])) + '</span></div>';
    }).join('');
    Array.prototype.forEach.call(box.querySelectorAll('.ckey'), function (el) {
      el.addEventListener('click', function (e) { e.stopPropagation(); waiting = el.getAttribute('data-a'); render(); });
    });
    $('ctl-sens').textContent = 'MOUSE: ' + sens.toFixed(2) + '×';
    $('ctl-invert').textContent = 'INVERT Y: ' + (invertY ? 'ON' : 'OFF');
    $('ctl-fov').textContent = 'FIELD OF VIEW: ' + fov + '°';
    $('ctl-pad').textContent = pad.on ? '🎮 Controller connected — ' + PAD_LAYOUT
      : '🎮 Plug in a controller and press a button — it works straight away';
    paintSel();
  }
  // the whole pad, said once where the keys are listed (it is not rebindable)
  var PAD_LAYOUT = 'left stick move · right stick look · RT fire / throttle · LT aim / brake · A sprint, handbrake · ' +
    'X jump / job · B melee attack · Y get in / out · LB / RB target, drive-by · L3 photo · R3 horn · D-pad ↑ retry, ↓ weapon (hold for the wheel), ← → radio · ' +
    'BACK map · START pause (Lola, abandon, full screen and the rest are there).';
  // The screen's own buttons, for the arrows and a pad's D-pad: a pad could
  // open this screen and not change a thing on it — invert-Y and the look
  // speed (the right stick turns at it too) were out of reach.
  var OPTS = ['ctl-sens', 'ctl-invert', 'ctl-fov', 'ctl-reset', 'ctl-close'], optSel = -1, ACT = {};
  function paintSel() {
    OPTS.forEach(function (id, i) { var el = $(id); if (el) el.classList.toggle('kfocus', i === optSel); });
  }
  function step(list, v, dir) {
    var i = list.indexOf(v);
    if (i < 0) i = 0;
    return list[(i + dir + list.length) % list.length];
  }
  var open = false;
  function show(on) {
    open = on;
    waiting = null;
    optSel = on && usingPad() ? 0 : -1;
    var el = $('controls-screen');
    if (el) el.style.display = on ? 'flex' : 'none';
    if (on) render();
  }
  // a key pressed while the screen is open: the one being rebound takes it
  function key(code) {
    if (!open) return false;
    if (waiting) {
      if (code !== 'Escape') bind(waiting, code);
      waiting = null;
      render();
      return true;
    }
    if (code === 'Escape') { show(false); return true; }
    if (code === 'ArrowDown' || code === 'ArrowRight') { optSel = (optSel + 1) % OPTS.length; paintSel(); }
    else if (code === 'ArrowUp' || code === 'ArrowLeft') { optSel = optSel <= 0 ? OPTS.length - 1 : optSel - 1; paintSel(); }
    else if ((code === 'Enter' || code === 'Space') && optSel >= 0) {
      var id = OPTS[optSel];
      ACT[id]();
      if (open) render();
    }
    return true;   // the screen owns the keyboard while it is up
  }
  function init() {
    load();
    var wire = function (id, fn) {
      ACT[id] = fn;
      var el = $(id);
      if (!el) return;
      ['click', 'touchend'].forEach(function (ev) {
        el.addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); fn(); render(); });
      });
    };
    wire('ctl-sens', function () { sens = step(SENS_STEPS, sens, 1); save(); });
    wire('ctl-invert', function () { invertY = !invertY; save(); });
    wire('ctl-fov', function () { fov = step(FOV_STEPS, fov, 1); applyFov(); save(); });
    wire('ctl-reset', function () { reset(); sens = 1; invertY = false; fov = 62; applyFov(); save(); });
    wire('ctl-close', function () { show(false); });
    ensurePadBadge();
  }

  // Global listeners immediately active on script load
  window.addEventListener('gamepadconnected', function (e) {
    console.log('🎮 [BROWSER EVENT: gamepadconnected]', e.gamepad ? e.gamepad.id : 'unknown');
    toldPad = false;
    setTimeout(function () { poll(0.016); }, 50);
  });
  window.addEventListener('gamepaddisconnected', function (e) {
    console.log('🎮 [BROWSER EVENT: gamepaddisconnected]', e.gamepad ? e.gamepad.id : 'unknown');
    release();
    updatePadHUD(null);
  });

  return {
    ACTIONS: ACTIONS,
    map: map, bind: bind, reset: reset, label: label, keyLabel: keyLabel, padName: padName, init: init,
    show: show, key: key, poll: poll,
    usingPad: usingPad, noteDevice: noteDevice,
    ensurePadBadge: ensurePadBadge,
    get open() { return open; },
    get sens() { return sens; },
    get invertY() { return invertY; },
    get fov() { return fov; },
    setSens: function (v) { sens = v; save(); },
    setInvertY: function (v) { invertY = !!v; save(); },
    setFov: function (v) { fov = v; applyFov(); save(); },
    pad: pad
  };
})();
GAME.pad = GAME.controls.pad;
