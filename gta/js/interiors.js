// Interiors you can walk into.
//
// Every door in the city was a menu: step on the mat of the condo you own and
// a SLEEP IT OFF card came up on the pavement; the casino was a counter on the
// pier. Now the homes you own and the casino are rooms. Step on the mat and
// you go in — a bed at the back of your place (it is where you sleep it off
// now), a couch and a TV and a window on the night; the Lucky Gull's wheel up
// on the back wall, a bar with drinks that patch you up, slot machines, and a
// floor of people who are not going anywhere. Step back on the mat by the
// door to leave.
//
// The rooms are built out past the edge of the world, in the fog nobody flies
// into, and while you are in one the rest of the game goes on around its
// front door: that is where the streets stay filled, where the radar points,
// and where anybody hunting you is waiting when you come back out. Nobody
// sees you in there — a home is somewhere to lie low — but the casino's
// doorman will not let you in with the law on your tail.
GAME.interiors = (function () {
  var ROOM_X = -3400, ROOM_GAP = 80, FADE = 0.45;
  var ROOMS = [
    { id: 'home_sitirejo', name: 'SITIREJO HAP BASE', kind: 'home', layout: 'flat', w: 10, d: 9, h: 3.2,
      floor: 0x5a3825, wall: 0xd8c8b4, trim: 0x8a3818, accent: 0xff9800, sofa: 0x8d4422,
      where: 'kamar tidur di belakang, oven dapur mini di kiri, kasur istirahat' },
    { id: 'home_dock', name: 'SUHAT STUDENT LOFT', kind: 'home', layout: 'flat', w: 9, d: 8, h: 3.0,
      floor: 0x7a6248, wall: 0xa59a86, trim: 0x5a4a3a, accent: 0x38b8c8, sofa: 0x6a7a8a,
      where: 'kasur di bagian belakang, lemari pakaian di sisi kiri' },
    { id: 'home_condo', name: 'KAYUTANGAN HERITAGE SUITE', kind: 'home', layout: 'condo', w: 14, d: 11, h: 3.2,
      floor: 0x2e2440, wall: 0xe8dff0, trim: 0x8a6ab0, accent: 0xff4fa3, sofa: 0xf0f0f4,
      where: 'kamar tidur utama di belakang, wardrobe di samping' },
    { id: 'home_villa', name: 'MARINA VILLA BANGKALAN', kind: 'home', layout: 'villa', w: 18, d: 14, h: 7.2, upper: 3.6,
      floor: 0xd8c8a8, wall: 0xf6f1e6, trim: 0xb8a888, accent: 0x38b8c8, sofa: 0x3a8a9a,
      where: 'kamar tidur mewah di lantai atas' },
    { id: 'casino0', name: 'THE LUCKY GULL', kind: 'casino', w: 24, d: 18, h: 5.5,
      floor: 0x6a1428, wall: 0x2a1236, trim: 0xffd24a, accent: 0xff4fa3, music: true },
    { id: 'outlet_sitirejo', name: 'OUTLET HAP PIZZA SITIREJO', kind: 'pizza_outlet', w: 14, d: 12, h: 3.6,
      floor: 0x3b221e, wall: 0xf4e8d4, trim: 0x8b1e2f, accent: 0xf5a623,
      where: 'kasir pizza di belakang, oven kayu bakar, dan meja kafe' },
    { id: 'club_kayutangan', name: 'KAYUTANGAN NIGHT CLUB', kind: 'nightclub', w: 22, d: 18, h: 5.2,
      floor: 0x120a24, wall: 0x1c1032, trim: 0xff4fa8, accent: 0x38e8ff, music: true,
      where: 'lantai dansa LED di tengah, DJ booth di belakang, VIP Bar di kiri' },
    { id: 'warkop_kayutangan', name: 'WARKOP KAYUTANGAN 24 JAM', kind: 'warkop', w: 14, d: 11, h: 3.4,
      floor: 0x3d2b22, wall: 0xe6d7c3, trim: 0x6e3b2e, accent: 0xffaa2b,
      where: 'meja kopi & STJG di belakang, kursi gosip warga di kanan' },
    { id: 'arcade_malang', name: 'MALANG RETRO ARCADE', kind: 'arcade', w: 18, d: 15, h: 4.4,
      floor: 0x0b0e1e, wall: 0x141834, trim: 0x38e8ff, accent: 0xff4fa8, music: true,
      where: 'kabinet Karate Showdown, Racing Cockpit, Pizza Invader, Jackpot & Konter Hadiah' }
  ];
  // Every business has a room too: walk in through the door, do your
  // business at the counter, walk out. One template per trade; each shop in
  // the world gets its own room from it at build time (shops.js has the
  // list), so both hardware stores and every station's desk have one.
  // Gran Rosa Motors has none: its glass hall is walked into where it stands
  // (shops.js builds it; the halls below keep the camera under its roof).
  var SHOP_ROOMS = {
    hardware: { w: 12, d: 10, h: 3.4, floor: 0x45464c, wall: 0x7a7a62, trim: 0x2a2a22, accent: 0xffd24a,
      hello: ' — guns on the wall, the counter at the back.' },
    dress: { w: 12, d: 10, h: 3.4, floor: 0xe6dce6, wall: 0xf6e6ee, trim: 0xd86aa8, accent: 0xff8fd0,
      hello: ' — the racks are on the walls, the mirror at the back.' },
    barber: { w: 10, d: 9, h: 3.2, floor: 0xeeeeee, wall: 0xdcecf4, trim: 0x3a6a8a, accent: 0x8fd0ff,
      hello: ' — take the empty chair.' },
    bribe: { w: 12, d: 10, h: 3.6, floor: 0x5c6272, wall: 0xb4bccc, trim: 0x22305a, accent: 0x4da3ff,
      hello: ' — the sergeant is at the desk.' },
    bank: { w: 18, d: 14, h: 4.6, floor: 0xd8d2c4, wall: 0xece4d0, trim: 0x2e4a3a, accent: 0xe8c86a,
      hello: ' — the tellers are at the back, the vault behind the rope.' },
    chopshop: { w: 18, d: 14, h: 4.2, floor: 0x282a2e, wall: 0x424650, trim: 0xd84520, accent: 0xff6a20,
      hello: ' — bau oli menyengat, rangka mobil di atas hidrolik dan montir di loket.' },
    fightclub: { w: 18, d: 16, h: 4.5, floor: 0x1f1816, wall: 0x321818, trim: 0x9e1b2e, accent: 0xff2040,
      hello: ' — ring tinju berdarah di tengah, teriak taruhan dan loket wasit.' },
    occult: { w: 12, d: 11, h: 3.4, floor: 0x1a1210, wall: 0x281432, trim: 0x7a22a8, accent: 0xbb44ff,
      hello: ' — aroma dupa mistis, kuali hijau mendidih dan dukun di depan altar.' }
  };
  var byId = {};
  var cur = null;            // { room, loc, door: {x,y,z}, heading }
  var pending = null;        // a fade in progress: { t, fn, half }
  var built = false;

  // ---------- building ----------
  // Unlit, with the light baked into the faces: a room looks the same at
  // midnight as at noon, which is what a lit room does.
  function shade(b, from) {
    for (var i = from; i < b.n; i++) {
      var ny = b.nrm[i * 3 + 1], nx = b.nrm[i * 3];
      var k = ny > 0.5 ? 1 : ny < -0.5 ? 0.55 : Math.abs(nx) > 0.5 ? 0.84 : 0.7;
      b.col[i * 3] *= k; b.col[i * 3 + 1] *= k; b.col[i * 3 + 2] *= k;
    }
  }
  function box(b, x, y, z, w, h, d, color) {
    var n0 = b.n;
    b.addBox(x, y, z, w, h, d, 0, color, 0);
    shade(b, n0);
  }
  // (minY: a solid on an upper floor, which the floor below walks under)
  function solid(x, z, w, d, h, minY) { GAME.city.addSolid(x, z, w, d, h, 'prop', false, minY); }
  // A mat on the floor at height y (0: downstairs), and `via`, the way to it
  // from the front door where a straight line would meet a wall: a doorway,
  // the foot and the head of the stairs.
  function ring(room, x, z, color, label, act, y, via) {
    var m = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 32), new THREE.MeshBasicMaterial({
      color: color, transparent: true, opacity: 0.7, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, (y || 0) + 0.04, z);
    GAME.scene.add(m);
    room.rings.push({ x: x, z: z, y: y || 0, via: via || null, mesh: m, label: label, act: act, armed: false });
  }
  function glow(x, y, z, w, h, d, color) {
    var m = new THREE.Mesh(sharedBoxGeo(w, h, d), sharedBasic(color));
    m.position.set(x, y, z);
    GAME.scene.add(m);
    return m;
  }
  function figure(x, z, heading, look) {
    var m = GAME.peds.buildPedMesh(look || {});
    m.position.set(x, 0, z);
    m.rotation.y = heading;
    GAME.scene.add(m);
    return m;
  }

  function buildRoom(b, room, i) {
    var ox = ROOM_X - i * ROOM_GAP, oz = 0, w = room.w, d = room.d, h = room.h;
    room.ox = ox; room.oz = oz;
    room.rings = []; room.anim = [];
    room.entry = { x: ox, z: oz - d / 2 + 1.7 };
    // what you stand on (a deck: out here it would otherwise be open sea)
    GAME.city.addDeck({ x: ox, z: oz, w: w, len: d, rot: 0, y0: 0, y1: 0 });
    box(b, ox, -0.1, oz, w, 0.2, d, room.floor);
    box(b, ox, h + 0.1, oz, w + 0.6, 0.2, d + 0.6, room.kind === 'casino' ? 0x1a0a22 : 0xf4f0ea);
    // four walls, solid, and a skirting board round the bottom
    box(b, ox, h / 2, oz + d / 2 + 0.15, w + 0.6, h, 0.3, room.wall);
    box(b, ox, h / 2, oz - d / 2 - 0.15, w + 0.6, h, 0.3, room.wall);
    box(b, ox - w / 2 - 0.15, h / 2, oz, 0.3, h, d, room.wall);
    box(b, ox + w / 2 + 0.15, h / 2, oz, 0.3, h, d, room.wall);
    GAME.city.addSolid(ox, oz + d / 2 + 0.4, w + 1.4, 0.8, h + 0.4, 'building');
    GAME.city.addSolid(ox, oz - d / 2 - 0.4, w + 1.4, 0.8, h + 0.4, 'building');
    GAME.city.addSolid(ox - w / 2 - 0.4, oz, 0.8, d + 1.4, h + 0.4, 'building');
    GAME.city.addSolid(ox + w / 2 + 0.4, oz, 0.8, d + 1.4, h + 0.4, 'building');
    box(b, ox, 0.08, oz + d / 2 - 0.02, w, 0.16, 0.04, room.trim);
    box(b, ox - w / 2 + 0.02, 0.08, oz, 0.04, 0.16, d, room.trim);
    box(b, ox + w / 2 - 0.02, 0.08, oz, 0.04, 0.16, d, room.trim);
    // the way you came in, and the mat that takes you back out
    box(b, ox, 1.15, oz - d / 2 + 0.04, 1.4, 2.3, 0.08, room.kind === 'casino' ? 0x3a2410 : room.trim);
    box(b, ox + 0.5, 1.1, oz - d / 2 + 0.1, 0.08, 0.08, 0.08, 0xffd24a);
    ring(room, ox, oz - d / 2 + 1.0, 0x8de8b0, 'EXIT — step on to go back out', exitRoom);
    if (room.kind === 'home') furnishHome(b, room);
    else if (room.kind === 'shop') furnishShop(b, room);
    else if (room.kind === 'pizza_outlet') furnishPizzaOutlet(b, room);
    else if (room.kind === 'nightclub') furnishNightClub(b, room);
    else if (room.kind === 'warkop') furnishWarkop(b, room);
    else if (room.kind === 'arcade') furnishArcade(b, room);
    else furnishCasino(b, room);
  }

  // ---------- homes ----------
  // Each place is laid out the way its outside promises. The Dockside Flat
  // is a harbor box, and inside it is one room: you walk in on the bed. The
  // Strip Condo is a slim tower flat — a living room with the kitchen and the
  // neon out the window, and the bedroom through a door at the back. The
  // Marina Villa is the two-tier spread it looks like from the road: a hall,
  // a lounge under a double-height ceiling, a kitchen and a dining table
  // under the gallery, and stairs up to the bedroom.
  function openHome() { if (GAME.shops && cur && cur.loc) GAME.shops.open(cur.loc); }
  // what stands at y0 (0 downstairs) is solid on its own floor only
  function solidAt(x, z, w, d, h, y0) { if (y0) solid(x, z, w, d, y0 + h, y0); else solid(x, z, w, d, h); }
  function bed(b, room, bx, bz, y0, side, via) {
    box(b, bx, y0 + 0.22, bz, 2.0, 0.44, 2.6, room.trim);
    box(b, bx, y0 + 0.56, bz, 1.86, 0.24, 2.46, 0xf4f0ea);
    box(b, bx, y0 + 0.74, bz + 0.92, 1.4, 0.14, 0.42, 0xffffff);
    box(b, bx, y0 + 0.71, bz - 0.38, 1.9, 0.1, 1.66, room.accent);
    box(b, bx, y0 + 0.85, bz + 1.32, 2.0, 1.2, 0.12, room.trim);
    solidAt(bx, bz, 2.0, 2.6, 0.7, y0);
    // a nightstand and its lamp, on the side away from the mat (if the wall
    // is not right there)
    var nx = bx - side * 1.35;
    if (Math.abs(nx - room.ox) < room.w / 2 - 0.3) {
      box(b, nx, y0 + 0.3, bz + 0.9, 0.5, 0.6, 0.5, room.trim);
      glow(nx, y0 + 0.78, bz + 0.9, 0.26, 0.3, 0.26, 0xffe2a8);
      solidAt(nx, bz + 0.9, 0.5, 0.5, 0.6, y0);
    }
    ring(room, bx + side * 1.75, bz - 0.5, room.accent, 'YOUR BED — step on to sleep it off', openHome, y0, via);
  }
  // a wardrobe against a side wall; face is the way its doors open (+1: +x)
  function wardrobe(b, room, wx, wz, y0, face, via) {
    var door = (room.trim & 0xfefefe) >> 1;
    box(b, wx, y0 + 1.05, wz, 0.6, 2.1, 1.3, room.trim);
    box(b, wx + face * 0.31, y0 + 1.05, wz - 0.32, 0.02, 1.9, 0.6, door);
    box(b, wx + face * 0.31, y0 + 1.05, wz + 0.32, 0.02, 1.9, 0.6, door);
    box(b, wx + face * 0.33, y0 + 1.1, wz - 0.06, 0.04, 0.16, 0.04, 0xffd24a);
    box(b, wx + face * 0.33, y0 + 1.1, wz + 0.06, 0.04, 0.16, 0.04, 0xffd24a);
    solidAt(wx, wz, 0.6, 1.3, 2.1, y0);
    ring(room, wx + face * 1.25, wz, room.accent, 'YOUR WARDROBE — step on to change', function () {
      if (GAME.shops) GAME.shops.open(WARDROBE);
    }, y0, via);
  }
  // a couch facing (fx, fz) — one of them 0 — and a TV facing back at it
  function couch(b, room, cx, cz, fx, fz, y0) {
    var alongX = fz !== 0;
    function part(lx, lz, w, h, d, y) {
      var x = alongX ? cx + lx : cx + lz * fx, z = alongX ? cz + lz * fz : cz + lx;
      box(b, x, y0 + y, z, alongX ? w : d, h, alongX ? d : w, room.sofa);
    }
    part(0, 0, 2.6, 0.48, 0.95, 0.24);
    part(0, -0.4, 2.6, 0.8, 0.2, 0.62);
    part(-1.38, 0, 0.18, 0.8, 0.95, 0.4);
    part(1.38, 0, 0.18, 0.8, 0.95, 0.4);
    solidAt(alongX ? cx : cx - fx * 0.1, alongX ? cz - fz * 0.1 : cz, alongX ? 3.0 : 1.1, alongX ? 1.1 : 3.0, 0.8, y0);
  }
  function tv(b, room, x, z, fx, fz, y0) {
    var alongX = fz !== 0;
    box(b, x, y0 + 0.3, z, alongX ? 1.8 : 0.5, 0.6, alongX ? 0.5 : 1.8, room.trim);
    box(b, x, y0 + 1.1, z, alongX ? 1.5 : 0.1, 0.9, alongX ? 0.1 : 1.5, 0x101016);
    solidAt(x, z, alongX ? 1.8 : 0.6, alongX ? 0.6 : 1.8, 1.5, y0);
    var screen = glow(x + fx * 0.06, y0 + 1.1, z + fz * 0.06, alongX ? 1.34 : 0.02, 0.76, alongX ? 0.02 : 1.34, 0x5a8ad8);
    screen.material = new THREE.MeshBasicMaterial({ color: 0x5a8ad8 });
    room.anim.push({ tv: screen });
  }
  // A window on the night, on a wall running along x (alongX) or z; nrm is
  // the side the room is on (+1/-1 along the wall's normal). 'city' is a
  // skyline with lit windows, 'sea' the marina: water, the far shore, masts.
  function nightWindow(b, x, z, alongX, nrm, w, y0, hgt, view) {
    var cy = y0 + 0.9 + hgt / 2;
    function bx(a, off, ww, hh, dd, y, col) {
      box(b, alongX ? x + a : x + nrm * off, y, alongX ? z + nrm * off : z + a, alongX ? ww : dd, hh, alongX ? dd : ww, col);
    }
    bx(0, 0, w, hgt, 0.04, cy, 0x0c1430);
    var n = Math.max(3, Math.round((w - 0.3) / 0.3) + 1), lo = cy - hgt / 2;
    for (var k = 0; k < n; k++) {
      var a = -w / 2 + 0.15 + k * (w - 0.3) / (n - 1), q = (k * 37) % 7;
      if (view === 'sea') {
        if (k % 3 === 1) {
          bx(a, 0.03, 0.04, hgt * 0.45, 0.02, lo + 0.2 + hgt * 0.225, 0xc8d0e0);           // a mast
          bx(a, 0.04, 0.06, 0.06, 0.02, lo + 0.2 + hgt * 0.45, 0xffe9a0);                  // its light
        }
      } else {
        var bh = Math.min(hgt * 0.8, 0.3 + q * 0.12);
        bx(a, 0.03, 0.22, bh, 0.02, lo + bh / 2 + 0.05, 0x1c2850);
        bx(a, 0.04, 0.05, 0.05, 0.02, lo + 0.05 + bh * 0.6, 0xffe9a0);
      }
    }
    if (view === 'sea') {
      bx(0, 0.02, w, 0.2, 0.02, lo + 0.1, 0x123a5a);                // the water
      bx(0, 0.025, w, 0.03, 0.02, lo + 0.22, 0x2a7a9a);             // a line of moonlight on it
      bx(0, 0.02, w, 0.12, 0.02, lo + hgt * 0.62, 0x1a2440);        // the far shore
    }
    bx(0, 0.03, w - 0.2, 0.04, 0.02, lo + hgt - 0.06, 0xff4fa3);   // the neon line up top
    bx(0, 0.05, w + 0.1, 0.06, 0.06, cy, 0x8a8a90);                 // the transom
  }
  function plant(b, x, z, y0) {
    box(b, x, y0 + 0.25, z, 0.5, 0.5, 0.5, 0xb06a3a);
    box(b, x, y0 + 0.8, z, 0.7, 0.7, 0.7, 0x3a8a4a);
    box(b, x, y0 + 1.25, z, 0.45, 0.45, 0.45, 0x4aa05a);
    solidAt(x, z, 0.6, 0.6, 1.0, y0);
  }
  function floorLamp(b, x, z, y0) {
    box(b, x, y0 + 0.8, z, 0.08, 1.6, 0.08, 0x30303a);
    glow(x, y0 + 1.7, z, 0.5, 0.36, 0.5, 0xffe2a8);
  }
  function rug(b, x, z, w, d, y0, col) { box(b, x, y0 + 0.012, z, w, 0.024, d, col); }
  // a kitchen run along a wall: base units, the worktop, the cupboards
  function kitchen(b, x, z, alongX, len, nrm, y0) {
    var off = 0.45 * nrm;
    var bx2 = alongX ? x : x + off, bz2 = alongX ? z + off : z;
    box(b, bx2, y0 + 0.45, bz2, alongX ? len : 0.8, 0.9, alongX ? 0.8 : len, 0xd8d8e0);
    box(b, bx2, y0 + 0.92, bz2, alongX ? len + 0.06 : 0.86, 0.06, alongX ? 0.86 : len + 0.06, 0x30303a);
    var ux = alongX ? x : x + 0.2 * nrm, uz = alongX ? z + 0.2 * nrm : z;
    box(b, ux, y0 + 1.75, uz, alongX ? len - 0.4 : 0.4, 0.7, alongX ? 0.4 : len - 0.4, 0xe8e8f0);
    solidAt(bx2, bz2, alongX ? len : 0.8, alongX ? 0.8 : len, 1.0, y0);
  }
  function table(b, x, z, w, d, y0, col, chairs) {
    box(b, x, y0 + 0.74, z, w, 0.06, d, col);
    box(b, x, y0 + 0.37, z, 0.14, 0.74, 0.14, 0x30303a);
    solidAt(x, z, w, d, 0.8, y0);
    for (var c = 0; c < (chairs || 0); c++) {
      var side = c % 2 ? 1 : -1, along = Math.floor(c / 2), na = Math.ceil(chairs / 2);
      var cx = x + (na > 1 ? -w / 2 + w * (along + 0.5) / na : 0), cz = z + side * (d / 2 + 0.35);
      box(b, cx, y0 + 0.45, cz, 0.42, 0.06, 0.42, 0x6a4a32);
      box(b, cx, y0 + 0.75, cz + side * 0.19, 0.42, 0.55, 0.05, 0x6a4a32);
    }
  }
  // an inside wall along x at z, from x0 to x1, with a doorway (y0: its floor)
  function partition(b, room, z, x0, x1, doorX, doorW, y0, top) {
    var hh = top - y0, d0 = doorX - doorW / 2, d1 = doorX + doorW / 2;
    [[x0, d0], [d1, x1]].forEach(function (seg) {
      var len = seg[1] - seg[0];
      if (len <= 0.05) return;
      box(b, (seg[0] + seg[1]) / 2, y0 + hh / 2, z, len, hh, 0.2, room.wall);
      solidAt((seg[0] + seg[1]) / 2, z, len, 0.24, hh, y0);
    });
    box(b, doorX, top - (hh - 2.3) / 2, z, doorW, hh - 2.3, 0.2, room.wall);    // over the door
    box(b, doorX, y0 + 2.32, z, doorW + 0.16, 0.06, 0.26, room.trim);           // the frame
    box(b, d0 - 0.04, y0 + 1.15, z, 0.08, 2.3, 0.26, room.trim);
    box(b, d1 + 0.04, y0 + 1.15, z, 0.08, 2.3, 0.26, room.trim);
  }

  function furnishHome(b, room) {
    if (room.layout === 'villa') furnishVilla(b, room);
    else if (room.layout === 'condo') furnishCondo(b, room);
    else furnishFlat(b, room);
  }
  // one room: the bed at the back, a couch and a TV, a window on the night
  function furnishFlat(b, room) {
    var ox = room.ox, oz = room.oz, w = room.w, d = room.d;
    rug(b, ox, oz + 0.3, w * 0.42, d * 0.38, 0, (room.accent & 0xfefefe) >> 1);
    bed(b, room, ox + w / 2 - 1.3, oz + d / 2 - 1.6, 0, -1);
    couch(b, room, ox - w / 2 + 2.2, oz + d / 2 - 3.4, 0, 1, 0);
    tv(b, room, ox - w / 2 + 2.2, oz + d / 2 - 0.5, 0, -1, 0);
    nightWindow(b, ox - 0.2, oz + d / 2 - 0.02, true, -1, 2.8, 0, 1.4, 'city');
    floorLamp(b, ox - w / 2 + 0.6, oz - d / 2 + 0.9, 0);
    plant(b, ox + w / 2 - 0.6, oz - d / 2 + 0.9, 0);
    wardrobe(b, room, ox - w / 2 + 0.35, oz - 0.5, 0, 1);
    box(b, ox + w / 4, 1.7, oz - d / 2 + 0.03, 1.2, 0.8, 0.04, room.accent);
    box(b, ox + w / 4, 1.7, oz - d / 2 + 0.05, 1.0, 0.6, 0.04, 0xf4e0c0);
  }
  // a living room with the kitchen, and the bedroom through a door at the back
  function furnishCondo(b, room) {
    var ox = room.ox, oz = room.oz, w = room.w, d = room.d, h = room.h;
    var pz = oz + 1.0, doorX = ox + 3.6;
    var via = [{ x: doorX, z: pz - 1.2 }, { x: doorX, z: pz + 1.2 }];
    room.via = via;
    // the bedroom
    bed(b, room, ox - 3.4, oz + d / 2 - 1.6, 0, 1, via);
    wardrobe(b, room, ox + w / 2 - 0.35, oz + d / 2 - 1.7, 0, -1, via);
    rug(b, ox - 1.2, oz + 3.2, 4.2, 2.6, 0, (room.accent & 0xfefefe) >> 1);
    nightWindow(b, ox + 1.6, oz + d / 2 - 0.02, true, -1, 3.0, 0, 1.4, 'city');
    partition(b, room, pz, ox - w / 2, ox + w / 2, doorX, 1.6, 0, h);
    // the living room: the TV against the bedroom wall, the couch facing it
    tv(b, room, ox - 3.2, pz - 0.45, 0, -1, 0);
    couch(b, room, ox - 3.2, oz - 2.1, 0, 1, 0);
    rug(b, ox - 3.2, oz - 0.9, 3.8, 2.6, 0, 0x3a2a5a);
    kitchen(b, ox - w / 2, oz - 3.0, false, 3.4, 1, 0);
    table(b, ox + 2.6, oz - 3.1, 1.4, 0.9, 0, 0x8a6ab0, 2);
    // neon out every window: the long one down the right-hand wall
    nightWindow(b, ox + w / 2 - 0.02, oz - 2.3, false, -1, 3.8, 0, 1.6, 'city');
    floorLamp(b, ox - w / 2 + 0.6, oz - d / 2 + 0.6, 0);
    plant(b, ox + w / 2 - 0.6, oz - d / 2 + 0.7, 0);
    box(b, ox + w / 4, 1.7, oz - d / 2 + 0.03, 1.2, 0.8, 0.04, room.accent);
    box(b, ox + w / 4, 1.7, oz - d / 2 + 0.05, 1.0, 0.6, 0.04, 0xf4e0c0);
    glow(ox - 2, h - 0.06, oz - 2, 2.4, 0.05, 0.3, 0xfff2dc);
    glow(ox - 1, h - 0.06, oz + 3.2, 2.0, 0.05, 0.3, 0xfff2dc);
  }
  // two storeys: the hall and the lounge, the kitchen and the dining table
  // under the gallery, and the stairs up to the bedroom
  function furnishVilla(b, room) {
    var ox = room.ox, oz = room.oz, w = room.w, d = room.d, h = room.h;
    var Y = room.upper, under = Y - 0.25;
    var sx = ox - w / 2 + 0.8, sw = 1.5, s0 = oz - 6.0, s1 = oz;      // the stairs
    var up = [{ x: sx, z: s0 - 0.5 }, { x: sx, z: s1 + 0.9 }];
    room.via = up;
    room.slab = { y: Y, under: under, minX: ox - w / 2, maxX: ox + w / 2, minZ: s1, maxZ: oz + d / 2 };
    // ---- upstairs: the floor, and the bedroom on it
    GAME.city.addDeck({ x: ox, z: (s1 + oz + d / 2) / 2, w: w, len: oz + d / 2 - s1, rot: 0, y0: Y, y1: Y, floor: true });
    box(b, ox, Y - 0.125, (s1 + oz + d / 2) / 2, w, 0.25, oz + d / 2 - s1, room.floor);
    bed(b, room, ox + 2.0, oz + d / 2 - 1.6, Y, -1, up);
    wardrobe(b, room, ox - w / 2 + 0.35, oz + 4.5, Y, 1, up);
    rug(b, ox + 2.0, oz + 4.6, 4.4, 3.4, Y, (room.accent & 0xfefefe) >> 1);
    nightWindow(b, ox - 2.6, oz + d / 2 - 0.02, true, -1, 3.2, Y, 1.9, 'sea');
    nightWindow(b, ox + w / 2 - 0.02, oz + 3.6, false, -1, 3.0, Y, 1.5, 'sea');
    table(b, ox + w / 2 - 1.0, oz + 1.6, 0.9, 1.6, Y, room.trim, 0);   // a desk
    floorLamp(b, ox + w / 2 - 0.5, oz + 0.6, Y);
    plant(b, ox - 3.6, oz + d / 2 - 0.6, Y);
    glow(ox + 2, h - 0.06, oz + 4.2, 3.0, 0.05, 0.4, 0xfff2dc);
    // the gallery rail along the edge of the upstairs, open where the stairs arrive
    var r0 = sx + sw / 2, r1 = ox + w / 2;
    box(b, (r0 + r1) / 2, Y + 1.0, s1 + 0.05, r1 - r0, 0.08, 0.12, room.trim);
    for (var bl = r0 + 0.25; bl < r1; bl += 0.5) box(b, bl, Y + 0.5, s1 + 0.05, 0.05, 1.0, 0.05, room.trim);
    solid((r0 + r1) / 2, s1 + 0.05, r1 - r0, 0.24, Y + 1.0, Y);
    // ---- the stairs: eighteen steps up the left-hand wall
    GAME.city.addDeck({ x: sx, z: (s0 + s1) / 2, w: sw, len: s1 - s0, rot: 0, y0: 0, y1: Y, floor: true });
    var steps = 18, tread = (s1 - s0) / steps;
    for (var st = 0; st < steps; st++) {
      var top = Y * (st + 1) / steps;
      box(b, sx, top / 2, s0 + tread * (st + 0.5), sw, top, tread, st % 2 ? room.trim : (room.trim & 0xfefefe) >> 1);
    }
    // Nobody walks in under them, past the part low enough to step onto
    // from the side. Kept low, so it is always under the toes of somebody
    // climbing: their feet are a few centimetres lower than the stair at the
    // front of them, and a taller block stopped them at the third step.
    var hi = s0 + (s1 - s0) * 0.6 / Y;
    solid(sx, (hi + s1) / 2, sw, s1 - hi, 0.45);
    // the handrail up the open side
    var rise = Math.atan2(Y, s1 - s0), rl = Math.hypot(Y, s1 - s0);
    var rail = new THREE.Mesh(sharedBoxGeo(0.07, 0.07, rl), sharedBasic(room.trim));
    rail.position.set(sx + sw / 2, Y / 2 + 0.95, (s0 + s1) / 2);
    rail.rotation.x = -rise;
    GAME.scene.add(rail);
    for (var bp = 1; bp < 6; bp++) {
      var pzz = s0 + (s1 - s0) * bp / 6, py = Y * bp / 6;
      box(b, sx + sw / 2, py + 0.48, pzz, 0.05, 0.95, 0.05, room.trim);
    }
    // ---- downstairs: the hall, under a double-height ceiling and a chandelier
    plant(b, ox - 1.4, oz - d / 2 + 0.7, 0);
    plant(b, ox + 1.4, oz - d / 2 + 0.7, 0);
    rug(b, ox, oz - 4.2, 3.0, 3.6, 0, (room.accent & 0xfefefe) >> 1);
    for (var ch = 0; ch < 5; ch++) glow(ox + Math.sin(ch * 1.26) * 0.5, h - 1.4 - (ch % 2) * 0.25, oz - 3.6 + Math.cos(ch * 1.26) * 0.5, 0.18, 0.3, 0.18, 0xfff0c8);
    glow(ox, h - 0.6, oz - 3.6, 0.06, 1.2, 0.06, 0xb8a888);
    // the lounge, to the right: a couch facing the TV on the wall, and the
    // marina out of a window two storeys high
    tv(b, room, ox + w / 2 - 0.35, oz - 3.4, -1, 0, 0);
    couch(b, room, ox + 4.4, oz - 3.4, 1, 0, 0);
    table(b, ox + 6.0, oz - 3.4, 0.8, 1.4, 0, 0x3a2a20, 0);
    rug(b, ox + 5.6, oz - 3.4, 3.6, 4.0, 0, 0x2a6a7a);
    nightWindow(b, ox + 5.0, oz - d / 2 + 0.02, true, 1, 4.4, 0, 4.6, 'sea');
    // a piano by the stairs, because it is a villa
    box(b, ox - 4.6, 0.5, oz - 3.2, 1.5, 1.0, 1.8, 0x101014);
    box(b, ox - 4.6, 1.02, oz - 3.95, 1.4, 0.06, 0.3, 0xf4f4f4);
    solid(ox - 4.6, oz - 3.2, 1.5, 1.8, 1.0);
    // under the gallery: the kitchen along the back wall, an island, and the
    // dining table
    kitchen(b, ox + 3.0, oz + d / 2, true, 7.0, -1, 0);
    box(b, ox + 3.0, 0.48, oz + 4.2, 3.0, 0.96, 1.0, 0xd8d8e0);
    box(b, ox + 3.0, 0.98, oz + 4.2, 3.1, 0.05, 1.1, 0x30303a);
    solid(ox + 3.0, oz + 4.2, 3.0, 1.0, 1.0);
    table(b, ox - 3.4, oz + 3.4, 2.4, 1.1, 0, 0x6a4a32, 6);
    for (var cl = 0; cl < 3; cl++) glow(ox - 4 + cl * 4, under - 0.04, oz + 3.6, 1.6, 0.05, 0.3, 0xfff2dc);
    box(b, ox - w / 4, 1.7, oz - d / 2 + 0.03, 1.4, 1.0, 0.04, room.accent);
    box(b, ox - w / 4, 1.7, oz - d / 2 + 0.05, 1.2, 0.8, 0.04, 0xf4e0c0);
  }

  function furnishCasino(b, room) {
    var ox = room.ox, oz = room.oz, w = room.w, d = room.d, h = room.h;
    // a gold-flecked carpet
    for (var gx = -w / 2 + 1.5; gx < w / 2; gx += 3) {
      for (var gz = -d / 2 + 1.5; gz < d / 2; gz += 3) box(b, ox + gx, 0.005, oz + gz, 0.3, 0.01, 0.3, 0xb8902a);
    }
    // the wheel, up on the back wall, and its mat
    var wz = oz + d / 2 - 0.25, wy = 3.0;
    var wheel = new THREE.Group();
    var segCols = [0xff2d95, 0xf5f0ff, 0x2de8ff, 0xffd24a];
    for (var s = 0; s < 12; s++) {
      var seg = new THREE.Mesh(sharedBoxGeo(0.5, 2.0, 0.12), sharedBasic(segCols[s % 4]));
      var a = s / 12 * Math.PI * 2;
      seg.position.set(Math.sin(a) * 1.05, Math.cos(a) * 1.05, 0);
      seg.rotation.z = -a;
      wheel.add(seg);
    }
    var hub = new THREE.Mesh(sharedBoxGeo(0.6, 0.6, 0.2), sharedBasic(0xffd24a));
    wheel.add(hub);
    wheel.position.set(ox, wy, wz);
    GAME.scene.add(wheel);
    box(b, ox, wy, wz + 0.12, 4.9, 4.9, 0.1, 0x14061c);
    box(b, ox, wy + 2.25, wz - 0.1, 0.3, 0.5, 0.2, 0xffd24a);   // the pointer
    room.anim.push({ wheel: wheel });
    var stage = oz + d / 2 - 2.6;
    ring(room, ox, stage, 0xffd24a, 'THE WHEEL — step on to place a bet', function () {
      if (GAME.shops && cur && cur.loc) GAME.shops.open(cur.loc);
    });
    // the sign
    glow(ox, h - 0.6, oz + d / 2 - 0.08, 6.5, 0.5, 0.06, 0xff4fa3);
    glow(ox, h - 1.05, oz + d / 2 - 0.08, 4.0, 0.16, 0.06, 0xffd24a);
    // the bar, down the left wall, with somebody behind it
    var bx = ox - w / 2 + 2.0, bz = oz + 1.0;
    box(b, bx, 0.55, bz, 1.0, 1.1, 7.0, 0x3a1a10);
    box(b, bx, 1.13, bz, 1.12, 0.06, 7.1, 0xffd24a);
    box(b, ox - w / 2 + 0.35, 1.8, bz, 0.5, 0.06, 6.6, 0x5a3a20);
    box(b, ox - w / 2 + 0.35, 2.5, bz, 0.5, 0.06, 6.6, 0x5a3a20);
    var bottle = [0x40c070, 0xc04060, 0xf0d070, 0x6080e0, 0xe0e0f0];
    for (var bt = 0; bt < 14; bt++) {
      box(b, ox - w / 2 + 0.35, 2.0 + (bt % 2) * 0.7, bz - 3 + bt * 0.45, 0.14, 0.36, 0.14, bottle[bt % 5]);
    }
    solid(bx, bz, 1.0, 7.0, 1.2);
    for (var st = 0; st < 5; st++) {
      box(b, bx + 1.0, 0.36, bz - 2.6 + st * 1.3, 0.45, 0.72, 0.45, 0x2a2a30);
      box(b, bx + 1.0, 0.76, bz - 2.6 + st * 1.3, 0.55, 0.08, 0.55, 0xc02848);
    }
    room.anim.push({ fig: figure(ox - w / 2 + 1.0, bz + 0.5, Math.PI / 2, { look: { shirt: 0xf4f4f8, pants: 0x14141a, skin: 0xc89870, hair: 'slick', hairCol: 0x1a1210 } }), sway: 0.5 });
    ring(room, bx + 2.2, bz, 0xff8fc8, 'THE BAR — step on for a drink', function () {
      if (GAME.shops) GAME.shops.open(BAR);
    });
    // Gull Downs (derby.js): race terminals down the right wall, every one
    // of them showing the race, a big screen above them all, and the
    // regulars at their terminals, cheering their horses home
    var raceTex = GAME.derby ? GAME.derby.texture() : null;
    var screenMat = raceTex ? new THREE.MeshBasicMaterial({ map: raceTex }) : sharedBasic(0x101018);
    function screen(x, y, z, sw, sh) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), screenMat);
      m.position.set(x, y, z);
      m.rotation.y = -Math.PI / 2;     // facing into the room
      GAME.scene.add(m);
      return m;
    }
    for (var sm = 0; sm < 6; sm++) {
      var sx = ox + w / 2 - 0.6, sz = oz - d / 2 + 3 + sm * 2.0;
      box(b, sx, 0.8, sz, 0.8, 1.6, 1.0, 0x30205a);
      box(b, sx - 0.42, 1.55, sz, 0.06, 0.52, 0.9, 0x101018);
      screen(sx - 0.46, 1.55, sz, 0.84, 0.42);
      box(b, sx - 0.5, 1.0, sz, 0.3, 0.06, 0.8, 0xffd24a);          // the betting slip shelf
      solid(sx, sz, 0.8, 1.0, 1.6);
      var lamp = glow(sx - 0.1, 1.75 + 0.2, sz, 0.3, 0.12, 0.8, sm % 2 ? 0x2de8ff : 0xff2d95);
      room.anim.push({ blink: lamp, phase: sm * 0.7 });
      if (sm % 2 === 0) room.anim.push({ fig: figure(sx - 1.2, sz, Math.PI / 2), sway: 0.3 + sm * 0.1, fan: true });
    }
    var bigZ = oz - d / 2 + 8;
    box(b, ox + w / 2 - 0.08, 3.75, bigZ, 0.12, 3.5, 6.8, 0x101018);
    screen(ox + w / 2 - 0.16, 3.75, bigZ, 6.4, 3.2);
    room.screen = { x: ox + w / 2 - 0.16, y: 3.75, z: bigZ };
    glow(ox + w / 2 - 0.12, 2.0, bigZ, 0.06, 0.08, 6.8, 0x6fe08a);
    // the free terminal in the middle is yours
    ring(room, ox + w / 2 - 1.8, oz - d / 2 + 9, 0x6fe08a, 'GULL DOWNS — step up to bet on the horses', function () {
      if (!GAME.shops || !GAME.derby) return;
      GAME.shops.open(GAME.derby.loc);
    });
    // two card tables with players round them
    [[-2.5, -1.5], [3.5, -2.5]].forEach(function (t, k) {
      var tx = ox + t[0], tz = oz + t[1];
      box(b, tx, 0.38, tz, 2.6, 0.76, 1.6, 0x0e5a34);
      box(b, tx, 0.8, tz, 2.8, 0.08, 1.8, 0x3a1a10);
      solid(tx, tz, 2.8, 1.8, 0.85);
      room.anim.push({ fig: figure(tx, tz - 1.4, 0), sway: 0.2 + k * 0.3 });
      room.anim.push({ fig: figure(tx + 1.7, tz, -Math.PI / 2), sway: 0.6 + k * 0.2 });
      room.anim.push({ fig: figure(tx, tz + 1.4, Math.PI), sway: 0.9 + k * 0.1 });
    });
    // and lights hung from the ceiling
    for (var cl = 0; cl < 3; cl++) glow(ox - 6 + cl * 6, h - 0.35, oz - 1, 1.2, 0.3, 1.2, 0xffe2a8);
  }

  // ---------- OUTLET HAP PIZZA SITIREJO ----------
  function furnishPizzaOutlet(b, room) {
    var ox = room.ox, oz = room.oz, w = room.w, d = room.d, h = room.h;
    var back = oz + d / 2 - 2.1;
    // Warm maroon counter at back
    box(b, ox, 0.55, back, 7.6, 1.1, 1.0, 0x8b1e2f);
    box(b, ox, 1.13, back, 7.8, 0.08, 1.12, 0xf5a623);
    solid(ox, back, 7.8, 1.15, 1.2);
    // Stacked pizza boxes on counter
    for (var pb = 0; pb < 4; pb++) {
      box(b, ox - 2.2, 1.22 + pb * 0.08, back, 0.52, 0.06, 0.52, pb % 2 ? 0xf5a623 : 0xffffff);
    }
    // Brick wood-fired oven behind counter + flickering fire + rising warm steam
    box(b, ox + 2.4, 1.1, oz + d / 2 - 0.75, 2.4, 2.2, 1.3, 0x7c3424);
    box(b, ox + 2.4, 2.55, oz + d / 2 - 0.75, 0.9, 1.1, 0.9, 0x4a2018);
    var fireMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
    var fireMesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.1), fireMat);
    fireMesh.position.set(ox + 2.4, 0.95, oz + d / 2 - 1.42);
    GAME.scene.add(fireMesh);
    room.anim.push({ flicker: fireMesh, baseY: 0.95, phase: 0.5 });
    for (var sm = 0; sm < 4; sm++) {
      var steamMat = new THREE.MeshBasicMaterial({ color: 0xfff0d8, transparent: true, opacity: 0.35, depthWrite: false });
      var puff = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), steamMat);
      puff.position.set(ox + 2.4, 1.5, oz + d / 2 - 1.5);
      GAME.scene.add(puff);
      room.anim.push({ steam: puff, sx: ox + 2.4 + (sm - 1.5) * 0.14, sy: 1.35, sz: oz + d / 2 - 1.5, phase: sm * 1.6, hMax: 1.4 });
    }
    // HAP Pizza Cashier clerk + 2 dining customers
    var clerk = figure(ox - 0.3, back + 0.9, Math.PI, { shirt: 0x8b1e2f, pants: 0xd8c8a8, skin: 0xc89878 });
    room.anim.push({ fig: clerk, sway: 0.8 });
    [[-3.8, -1.0], [3.8, -1.0], [-3.8, 1.8]].forEach(function (pt) {
      table(b, ox + pt[0], oz + pt[1], 1.5, 1.5, 0, 0xd8c8a8, 2);
    });
    var cust1 = figure(ox - 3.8, oz - 2.0, 0, { shirt: 0x38bdf8, pants: 0x1e293b, skin: 0xd8a888 });
    var cust2 = figure(ox + 3.8, oz - 2.0, 0, { shirt: 0xf472b6, pants: 0x262632, skin: 0xc89878 });
    room.anim.push({ fig: cust1, sway: 1.1, chat: true });
    room.anim.push({ fig: cust2, sway: 1.4, chat: true });
    // Neon menu bar & pendant ceiling lights
    glow(ox - 1.4, 2.45, oz + d / 2 - 0.08, 4.2, 0.75, 0.08, 0xffaa2b);
    [-3.5, 0, 3.5].forEach(function (lx) { glow(ox + lx, h - 0.25, oz, 0.9, 0.2, 0.9, 0xffe4b5); });
    // Interactive ring 1: Open Outlet HAP Pizza Sitirejo menu popup
    ring(room, ox - 0.3, back - 1.25, 0xf5a623, '🍕 KASIR HAP PIZZA — injak untuk pilih menu pizza', function () {
      if (GAME.shops) GAME.shops.open(PIZZA_SHOP);
    });
    // Interactive ring 2: Open Pizza Empire management
    ring(room, ox + 3.6, back - 1.25, 0x38e8ff, '👑 MEJA MANAJEMEN — kelola HAP Pizza Empire', function () {
      if (GAME.pizzaEmpire && GAME.pizzaEmpire.openDashboard) GAME.pizzaEmpire.openDashboard();
      else GAME.hud.message('Sistem manajemen HAP Pizza Empire aktif di sini.', 2.2);
    });
  }

  // ---------- KAYUTANGAN NIGHT CLUB (Full Club Atmosphere) ----------
  var danceCD = 0, danceCombo = 0, danceComboT = 0, playerDanceT = 0, confettiBurstT = 0;
  function furnishNightClub(b, room) {
    var ox = room.ox, oz = room.oz, w = room.w, d = room.d, h = room.h;
    var stageZ = oz + d / 2 - 2.6;
    // Elevated DJ stage & booth
    box(b, ox, 0.4, stageZ, 10.2, 0.8, 3.4, 0x22103c);
    solid(ox, stageZ, 10.2, 3.4, 0.9);
    box(b, ox, 1.35, stageZ - 0.5, 3.8, 1.1, 0.9, 0x10081c);
    glow(ox, 1.45, stageZ - 0.98, 3.4, 0.55, 0.08, 0xff4fa8);
    // 10 Animated LED Equalizer Bars behind DJ Booth
    var eqCols = [0x38e8ff, 0x60a5fa, 0xa855f7, 0xff4fa8, 0xffaa2b];
    for (var eq = 0; eq < 10; eq++) {
      var eqMat = new THREE.MeshBasicMaterial({ color: eqCols[eq % eqCols.length] });
      var eqBar = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.2, 0.1), eqMat);
      eqBar.position.set(ox - 4.05 + eq * 0.9, 2.2, oz + d / 2 - 0.18);
      GAME.scene.add(eqBar);
      room.anim.push({ eqBar: eqBar, baseY: 1.2, phase: eq * 0.65 });
    }
    // Speakers flanking DJ stage
    [-4.0, 4.0].forEach(function (sx) {
      box(b, ox + sx, 1.7, stageZ, 1.4, 2.2, 1.2, 0x12121a);
      glow(ox + sx, 2.1, stageZ - 0.62, 0.9, 0.9, 0.06, 0x38e8ff);
    });
    var dj = figure(ox, stageZ + 0.4, Math.PI, { shirt: 0xff4fa8, pants: 0x1a1a28, skin: 0xc89878 });
    room.anim.push({ fig: dj, dance: true, style: 3, baseY: 0.8, sway: 0.2 });

    // Rotating Disco Ball hanging from ceiling center
    var disco = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.58, 1),
      new THREE.MeshPhongMaterial({ color: 0xe2e8f0, emissive: 0x38e8ff, emissiveIntensity: 0.45, shininess: 140, flatShading: true })
    );
    disco.position.set(ox, h - 0.95, oz - 0.2);
    GAME.scene.add(disco);
    room.anim.push({ disco: disco });

    // 2 Dynamic Rotating Club Strobe PointLights
    var clubLightA = new THREE.PointLight(0xff4fa8, 2.6, 18);
    clubLightA.position.set(ox - 3, h - 1.2, oz);
    GAME.scene.add(clubLightA);
    var clubLightB = new THREE.PointLight(0x38e8ff, 2.6, 18);
    clubLightB.position.set(ox + 3, h - 1.2, oz);
    GAME.scene.add(clubLightB);
    room.anim.push({ clubLight: clubLightA, ox: ox, oz: oz, r: 4.5, phase: 0, hue0: 0.88 });
    room.anim.push({ clubLight: clubLightB, ox: ox, oz: oz, r: 4.5, phase: Math.PI, hue0: 0.52 });

    // Pulsing LED Dance Floor tiles in center
    var tileCols = [0xff4fa8, 0x38e8ff, 0xffaa2b, 0xa855f7];
    for (var tx = -2; tx <= 2; tx++) {
      for (var tz = -2; tz <= 2; tz++) {
        var tm = new THREE.MeshBasicMaterial({ color: tileCols[(Math.abs(tx + tz)) % 4], transparent: true, opacity: 0.6 });
        var tile = new THREE.Mesh(new THREE.PlaneGeometry(1.58, 1.58), tm);
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(ox + tx * 1.66, 0.03, oz - 0.2 + tz * 1.66);
        GAME.scene.add(tile);
        room.anim.push({ ledMat: tm, phase: (tx * 0.8 + tz * 0.6) });
      }
    }

    // 3 Rotating Neon Laser Beams from ceiling
    [-4.2, 0, 4.2].forEach(function (lx, idx) {
      var lmat = new THREE.MeshBasicMaterial({
        color: idx === 1 ? 0xffaa2b : (idx === 0 ? 0xff4fa8 : 0x38e8ff),
        transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false
      });
      var beam = new THREE.Mesh(new THREE.ConeGeometry(2.1, 5.4, 12, 1, true), lmat);
      beam.position.set(ox + lx, h - 2.6, oz - 0.2);
      GAME.scene.add(beam);
      room.anim.push({ laser: beam, phase: idx * 2.1 });
    });

    // Floating Neon Confetti / Haze Particles over Dance Floor
    var confCols = [0xff4fa8, 0x38e8ff, 0xffd166, 0x8dffd8, 0xc084fc];
    for (var cf = 0; cf < 22; cf++) {
      var cm = new THREE.MeshBasicMaterial({ color: confCols[cf % confCols.length], transparent: true, opacity: 0.78 });
      var cp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.03), cm);
      var cx0 = ox + ((cf * 37) % 10 - 5) * 1.1;
      var cz0 = oz - 0.2 + ((cf * 53) % 10 - 5) * 0.9;
      cp.position.set(cx0, 1 + (cf % 4), cz0);
      GAME.scene.add(cp);
      room.anim.push({ confetti: cp, cx: cx0, cz: cz0, hMax: h - 0.6, phase: cf * 0.7 });
    }

    // 12 Lively Dancing NPC Crowd with varied dance styles
    var dancers = [
      [-3.1, -2.0, 0.5, 0x38e8ff, 0], [3.0, -1.8, -0.5, 0xff8fd0, 1],
      [-2.7, 1.5, 2.3, 0xffd166, 2],  [3.1, 1.4, -2.2, 0x8dffd8, 0],
      [0.3, 2.7, Math.PI, 0xc084fc, 1], [-1.3, -2.8, 0.2, 0xf97316, 2],
      [1.7, -2.7, -0.3, 0x22c55e, 0], [-4.2, -0.2, 1.4, 0xf43f5e, 1],
      [4.2, 0.1, -1.5, 0x60a5fa, 2],  [-1.6, 2.5, 2.8, 0xfacc15, 0],
      [1.9, 2.4, -2.8, 0xec4899, 1],  [-0.1, -3.4, 0.0, 0x2dd4bf, 2]
    ];
    dancers.forEach(function (dc, k) {
      var df = figure(ox + dc[0], oz + dc[1], dc[2], { shirt: dc[3], pants: 0x181826, skin: k % 2 ? 0xc89878 : 0xd8a888 });
      room.anim.push({ fig: df, dance: true, style: dc[4], baseY: 0, sway: k * 0.55 });
    });

    // VIP Bar on left wall
    var barX = ox - w / 2 + 2.0, barZ = oz;
    box(b, barX, 0.55, barZ, 1.2, 1.1, 7.6, 0x261236);
    box(b, barX, 1.13, barZ, 1.35, 0.08, 7.8, 0xff4fa8);
    solid(barX, barZ, 1.35, 7.8, 1.2);
    glow(ox - w / 2 + 0.12, 2.5, barZ, 0.08, 0.9, 6.0, 0x38e8ff);
    var bartender = figure(barX - 0.9, barZ, Math.PI / 2, { shirt: 0xffffff, pants: 0x181822, skin: 0xd8a888 });
    room.anim.push({ fig: bartender, sway: 0.8, chat: true });

    // VIP Lounge Sofas on right wall
    couch(b, room, ox + w / 2 - 2.0, oz - 2.6, -1, 0, 0);
    couch(b, room, ox + w / 2 - 2.0, oz + 2.6, -1, 0, 0);

    // Interactive Ring 1: Dance Floor — Johan dances + Hype Combo tips
    ring(room, ox, oz - 0.2, 0xff4fa8, '💃 LANTAI DANSA — injak untuk joget & raih Hype Combo!', function () {
      if (GAME.time < danceCD) return;
      danceCD = GAME.time + 2.6;
      playerDanceT = 2.6;
      danceCombo = (GAME.time < danceComboT) ? Math.min(5, danceCombo + 1) : 1;
      danceComboT = GAME.time + 8.0;
      var tip = (25 + Math.floor(Math.random() * 25)) * danceCombo;
      GAME.addCash(tip);
      if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
      GAME.hud.message('💃 HYPE COMBO x' + danceCombo + '! Johan goyang di lantai dansa — dapat tip Rp ' + tip + '!', 2.6);
    });

    // Interactive Ring 2: DJ Booth — Switch Club Music (including VICE VI OST FM!)
    ring(room, ox, stageZ - 2.2, 0x38e8ff, '🎧 DJ BOOTH — ganti beat & stasiun musik klub', function () {
      if (GAME.audio && GAME.audio.radio) {
        GAME.audio.radio.start();
        var st = GAME.audio.radio.switchStation(1);
        if (st === 'RADIO OFF') st = GAME.audio.radio.switchStation(1);
        GAME.audio.radio.setVolume(0.65);
        GAME.hud.message('🎧 DJ Kayutangan memutar: ' + st + '!', 2.8);
      }
    });

    // Interactive Ring 3: VIP Bar Popup (like The Lucky Gull bar!)
    ring(room, barX + 1.45, barZ, 0xffaa2b, '🍸 KAYUTANGAN VIP BAR — injak untuk buka menu minuman', function () {
      if (GAME.shops) GAME.shops.open(CLUB_BAR);
    });
  }

  // ---------- WARKOP KAYUTANGAN 24 JAM ----------
  var rumorCD = 0;
  function furnishWarkop(b, room) {
    var ox = room.ox, oz = room.oz, w = room.w, d = room.d, h = room.h;
    var back = oz + d / 2 - 2.0;
    box(b, ox, 0.52, back, 6.8, 1.04, 0.95, 0x5c3624);
    box(b, ox, 1.07, back, 7.0, 0.08, 1.08, 0xd98a36);
    solid(ox, back, 7.0, 1.1, 1.15);
    box(b, ox - 1.8, 1.32, back, 0.28, 0.42, 0.28, 0xb71c1c);
    box(b, ox + 1.5, 1.28, back, 0.35, 0.32, 0.35, 0xffe4b5);
    // Rising hot coffee steam on counter
    for (var cs = 0; cs < 3; cs++) {
      var csm = new THREE.MeshBasicMaterial({ color: 0xfff8eb, transparent: true, opacity: 0.4, depthWrite: false });
      var cp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), csm);
      cp.position.set(ox - 1.8, 1.6, back);
      GAME.scene.add(cp);
      room.anim.push({ steam: cp, sx: ox - 1.8 + (cs - 1) * 0.08, sy: 1.55, sz: back, phase: cs * 2.1, hMax: 0.85 });
    }
    // Glowing Wall TV playing match/news
    var tvMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    var tvScreen = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.2, 0.08), tvMat);
    tvScreen.position.set(ox - w / 2 + 0.12, 2.25, oz);
    tvScreen.rotation.y = Math.PI / 2;
    GAME.scene.add(tvScreen);
    room.anim.push({ tv: tvScreen });

    glow(ox, 2.35, oz + d / 2 - 0.1, 4.6, 0.65, 0.08, 0xffaa2b);
    [-3.2, 0, 3.2].forEach(function (lx) { glow(ox + lx, h - 0.25, oz, 0.7, 0.2, 0.7, 0xffd27a); });

    var barista = figure(ox, back + 0.9, Math.PI, { shirt: 0x3a5a40, pants: 0x222228, skin: 0xc89878 });
    room.anim.push({ fig: barista, sway: 0.7, chat: true });

    table(b, ox - 3.6, oz - 0.6, 1.6, 1.4, 0, 0x8d5b3e, 2);
    table(b, ox + 3.6, oz - 0.6, 1.6, 1.4, 0, 0x8d5b3e, 2);
    var patron1 = figure(ox + 3.6, oz + 0.5, Math.PI, { shirt: 0x3b82f6, pants: 0x262630, skin: 0xb88664 });
    var patron2 = figure(ox - 3.6, oz + 0.5, Math.PI, { shirt: 0xf59e0b, pants: 0x1e293b, skin: 0xd8a888 });
    room.anim.push({ fig: patron1, sway: 1.0, chat: true });
    room.anim.push({ fig: patron2, sway: 1.5, chat: true });

    ring(room, ox, back - 1.25, 0xffaa2b, '☕ MEJA ANGKRINGAN & WARKOP — injak untuk pilih menu', function () {
      if (GAME.shops) GAME.shops.open(WARKOP_SHOP);
    });

    ring(room, ox + 2.2, oz - 0.6, 0x8dffd8, '🗣️ DENGAR GOSIP WARGA — bocoran event jalanan', function () {
      if (GAME.time < rumorCD) {
        GAME.hud.message('🗣️ Warga: "Cek jalanan di luar sana, kejadian tadi masih rame!"', 2.6);
        return;
      }
      rumorCD = GAME.time + 20;
      if (GAME.streetlife && GAME.streetlife.triggerRumor) {
        var msg = GAME.streetlife.triggerRumor();
        GAME.hud.message('🗣️ Gosip Warkop: ' + msg, 4.2);
      } else {
        GAME.hud.message('🗣️ Warga: "Malam ini Kayutangan rame banget, hati-hati razia polisi!"', 3.2);
      }
    });
  }

  // ---------- MALANG RETRO ARCADE (Premium Cyber-Neon Palace) ----------
  function makePosterTex(title, sub, bg1, bg2, acc, icon) {
    var cv = document.createElement('canvas');
    cv.width = 256; cv.height = 384;
    var g = cv.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 0, 384);
    gr.addColorStop(0, bg1); gr.addColorStop(1, bg2);
    g.fillStyle = gr; g.fillRect(0, 0, 256, 384);
    g.strokeStyle = acc; g.lineWidth = 10; g.strokeRect(10, 10, 236, 364);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    for (var y = 24; y < 360; y += 22) g.fillRect(18, y, 220, 2);
    g.textAlign = 'center';
    g.font = '88px sans-serif'; g.fillStyle = '#fff'; g.fillText(icon, 128, 175);
    g.fillStyle = acc; g.font = '900 26px sans-serif'; g.fillText(title, 128, 252);
    g.fillStyle = '#f8fafc'; g.font = 'bold 16px monospace'; g.fillText(sub, 128, 290);
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(28, 316, 200, 34);
    g.fillStyle = '#ffe14f'; g.font = 'bold 14px monospace'; g.fillText('INSERT COIN · 25K', 128, 338);
    var tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    return tex;
  }

  function addArcadePoster(x, y, z, rotY, title, sub, bg1, bg2, acc, icon) {
    var frm = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.08, 0.08), new THREE.MeshLambertMaterial({ color: 0x0b0f1e }));
    frm.position.set(x, y, z); frm.rotation.y = rotY;
    GAME.scene.add(frm);
    var face = new THREE.Mesh(
      new THREE.PlaneGeometry(1.26, 1.90),
      new THREE.MeshBasicMaterial({ map: makePosterTex(title, sub, bg1, bg2, acc, icon) })
    );
    face.position.set(x + Math.sin(rotY) * 0.05, y, z + Math.cos(rotY) * 0.05);
    face.rotation.y = rotY;
    GAME.scene.add(face);
  }

  function furnishArcade(b, room) {
    var ox = room.ox, oz = room.oz, w = room.w, d = room.d, h = room.h;
    var back = oz + d / 2;
    var cabCols = [0xff4fa8, 0x38e8ff, 0xffaa2b, 0x22c55e, 0xa855f7, 0xef4444, 0xfacc15, 0x38bdf8];
    var cabNames = ['KARATE', 'INVADER', 'DRIFT', 'JACKPOT'];

    // 1. Cyber Neon Floor Grid + Ceiling Light Beams + Back Wall Marquee
    for (var gx = -6; gx <= 6; gx += 3) glow(ox + gx, 0.015, oz, 0.08, 0.02, d - 1.2, gx === 0 ? 0xff4fa8 : 0x1e3a8a);
    for (var gz = -5; gz <= 5; gz += 2.5) glow(ox, 0.015, oz + gz, w - 1.2, 0.02, 0.08, 0x164e63);
    [-4.5, 0, 4.5].forEach(function (lx, li) {
      glow(ox + lx, h - 0.16, oz, 0.36, 0.14, d - 2.4, li === 1 ? 0xffe14f : (li === 0 ? 0xff4fa8 : 0x38e8ff));
    });
    glow(ox, h - 0.55, back - 0.1, 7.6, 0.72, 0.16, 0xff4fa8);
    glow(ox, h - 0.55, back - 0.18, 5.4, 0.44, 0.12, 0x38e8ff);

    // 2. 8 Detailed Stand-Up CRT Arcade Cabinets (4 Left, 4 Right) with Marquee + Joystick Deck
    for (var i = 0; i < 4; i++) {
      var cz = oz - 4.2 + i * 2.35;
      [-1, 1].forEach(function (side, si) {
        var cx = ox + side * (w / 2 - 1.15);
        var col = cabCols[(i * 2 + si) % cabCols.length];
        // Cabinet body + control console deck + upper marquee overhang
        box(b, cx, 0.98, cz, 0.95, 1.96, 1.05, 0x181c36);
        box(b, cx - side * 0.42, 0.96, cz, 0.42, 0.16, 1.02, 0x0f172a);
        box(b, cx - side * 0.25, 1.88, cz, 0.55, 0.26, 1.06, 0x11152c);
        glow(cx - side * 0.54, 1.88, cz, 0.06, 0.20, 0.92, col);
        // Joystick & glowing arcade buttons
        glow(cx - side * 0.52, 1.08, cz - 0.22, 0.08, 0.14, 0.08, 0xff2a55);
        glow(cx - side * 0.48, 1.05, cz + 0.15, 0.10, 0.05, 0.10, 0x38e8ff);
        glow(cx - side * 0.48, 1.05, cz + 0.30, 0.10, 0.05, 0.10, 0xffe14f);
        solid(cx, cz, 1.1, 1.1, 2.0);
        var crt = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.62, 0.82),
          new THREE.MeshBasicMaterial({ color: col })
        );
        crt.position.set(cx - side * 0.49, 1.36, cz);
        GAME.scene.add(crt);
        room.anim.push({ tv: crt });
      });
    }

    // 3. 2 Center Racing Cockpit Simulators (Neon Drift Arena Twin Cabs)
    [-1.65, 1.65].forEach(function (rx, ri) {
      var rz = oz - 1.2;
      box(b, ox + rx, 0.28, rz, 1.25, 0.42, 2.1, 0x1e293b);
      box(b, ox + rx, 0.82, rz - 0.55, 0.85, 0.95, 0.45, ri === 0 ? 0xff4fa8 : 0x38e8ff);
      box(b, ox + rx, 1.05, rz + 0.72, 1.15, 1.25, 0.45, 0x0f172a);
      glow(ox + rx, 1.25, rz + 0.47, 0.98, 0.62, 0.08, ri === 0 ? 0x38e8ff : 0xffaa2b);
      solid(ox + rx, rz, 1.3, 2.1, 1.5);
    });

    // 4. VIP Prize & Trophy Counter at the Back + Glowing Trophy Display Case
    box(b, ox, 0.14, back - 1.9, 9.2, 0.28, 3.4, 0x161b38);
    box(b, ox, 0.65, back - 3.3, 7.2, 0.95, 0.85, 0x0f172a);
    glow(ox, 1.14, back - 3.3, 7.25, 0.08, 0.88, 0x38e8ff);
    solid(ox, back - 3.3, 7.3, 0.95, 1.2);
    // Trophy cases
    [-2.4, 2.4].forEach(function (tx) {
      box(b, ox + tx, 1.1, back - 0.8, 1.5, 1.8, 0.8, 0x1e293b);
      glow(ox + tx, 1.55, back - 0.8, 0.52, 0.65, 0.52, 0xffe14f);
    });
    var clerk = figure(ox, back - 2.1, Math.PI, { shirt: 0xffe14f, pants: 0x111827, skin: 0xd8a888, hair: 'bob', hairCol: 0x1a1210 });
    room.anim.push({ fig: clerk, sway: 0.4 });

    // 5. 6 Framed Glowing Retro Game Posters on Walls
    addArcadePoster(ox - w / 2 + 0.06, 2.55, oz - 3.2, Math.PI / 2, 'KARATE', 'SHOWDOWN', '#3a0a24', '#120824', '#ff4fa8', '🥋');
    addArcadePoster(ox - w / 2 + 0.06, 2.55, oz + 1.5, Math.PI / 2, 'INVADER', 'PIZZA 1986', '#06283d', '#090d24', '#38e8ff', '🕹️');
    addArcadePoster(ox + w / 2 - 0.06, 2.55, oz - 3.2, -Math.PI / 2, 'NEON DRIFT', 'TURBO', '#2a0845', '#0a0f24', '#c084fc', '🏎️');
    addArcadePoster(ox + w / 2 - 0.06, 2.55, oz + 1.5, -Math.PI / 2, 'JACKPOT', 'TRIPLE 777', '#3b2406', '#160c04', '#ffe14f', '🏆');
    addArcadePoster(ox - 5.2, 2.45, back - 0.06, Math.PI, 'HAP PIZZA', 'VICE MALANG', '#3f0d1e', '#140812', '#fb7185', '🍕');
    addArcadePoster(ox + 5.2, 2.45, back - 0.06, Math.PI, 'CYBER CUP', '2P CO-OP', '#06332c', '#06131c', '#4ade80', '🎮');

    // 6. Lively Gamers & Spectators (6 NPCs actively playing)
    var g1 = figure(ox - w / 2 + 2.3, oz - 4.2, -Math.PI / 2, { shirt: 0x38e8ff, pants: 0x1a1a28, skin: 0xc89878 });
    var g2 = figure(ox - w / 2 + 2.3, oz + 0.5, -Math.PI / 2, { shirt: 0x4ade80, pants: 0x1e2030, skin: 0xd8a888 });
    var g3 = figure(ox + w / 2 - 2.3, oz - 1.85, Math.PI / 2, { shirt: 0xff4fa8, pants: 0x1e2030, skin: 0xd8a888 });
    var g4 = figure(ox + w / 2 - 2.3, oz + 2.85, Math.PI / 2, { shirt: 0xfacc15, pants: 0x111827, skin: 0xb08060 });
    var g5 = figure(ox - 1.65, oz - 2.75, 0, { shirt: 0xc084fc, pants: 0x1e293b, skin: 0xd8a888 });
    room.anim.push({ fig: g1, sway: 1.8, chat: true });
    room.anim.push({ fig: g2, sway: 2.3, chat: true });
    room.anim.push({ fig: g3, sway: 2.0, chat: true });
    room.anim.push({ fig: g4, sway: 1.5, chat: true });
    room.anim.push({ fig: g5, sway: 2.6, chat: true });

    // 7. 5 Interactive Game Station Rings (4 direct-launch cabinets + Center Menu)
    ring(room, ox, oz + 1.8, 0x38e8ff, '🕹️ PUSAT ARCADE — injak untuk pilih semua game', function () {
      if (GAME.shops) GAME.shops.open(ARCADE_SHOP);
    });
    ring(room, ox - 5.6, oz - 3.0, 0xff4fa8, '🥋 KABINET KARATE SHOWDOWN (1P/2P) — injak untuk main!', function () {
      if (GAME.arcade) GAME.arcade.open('karate');
    });
    ring(room, ox + 5.6, oz - 3.0, 0xc084fc, '🏎️ KABINET NEON DRIFT TURBO — injak untuk balap!', function () {
      if (GAME.arcade) GAME.arcade.open('drift');
    });
    ring(room, ox - 5.6, oz + 1.8, 0x4ade80, '🕹️ KABINET PIZZA INVADER — injak untuk tembak alien!', function () {
      if (GAME.arcade) GAME.arcade.open('invader');
    });
    ring(room, ox + 5.6, oz + 1.8, 0xffe14f, '🏆 MESIN NEON JACKPOT — injak untuk putar!', function () {
      if (GAME.arcade) GAME.arcade.open('jackpot');
    });
  }

  // ---------- the businesses ----------
  function counterRing(room, x, z, label) {
    ring(room, x, z, room.accent, label, function () {
      if (GAME.shops && cur && cur.loc) GAME.shops.open(cur.loc);
    });
  }
  function furnishShop(b, room) {
    var ox = room.ox, oz = room.oz, w = room.w, d = room.d, h = room.h, back = oz + d / 2;
    var fn = {
      hardware: furnishHardware,
      dress: furnishThreads,
      barber: furnishBarber,
      bribe: furnishDesk,
      bank: furnishBank,
      chopshop: furnishChopShop,
      fightclub: furnishFightClub,
      occult: furnishOccult
    }[room.shop];
    if (fn) fn(b, room, ox, oz, w, d, h, back);
    // a strip light or two across the ceiling, whatever the trade
    glow(ox, h - 0.08, oz, Math.min(6, w * 0.4), 0.06, 0.4, 0xfff2dc);
  }
  // a counter across the back with somebody behind it, and its ring
  function counter(b, room, ox, back, len, top, col, clerkLook, label) {
    var cz = back - 2.2;
    box(b, ox, 0.55, cz, len, 1.1, 0.9, col);
    box(b, ox, 1.13, cz, len + 0.1, 0.06, 1.0, top);
    solid(ox, cz, len, 0.9, 1.15);
    room.anim.push({ fig: figure(ox, back - 1.2, Math.PI, clerkLook), sway: 0.4 });
    counterRing(room, ox, cz - 1.5, label);
  }
  function furnishHardware(b, room, ox, oz, w, d, h, back) {
    counter(b, room, ox, back, 5, 0x1a1a14, 0x5a4a32, { look: { shirt: 0x6a7a4a, pants: 0x2a2a22, skin: 0xb08060, hair: 'crew', hairCol: 0x2a2018 } },
      'THE COUNTER — step up to buy');
    // the gun wall: pegboard, and what hangs on it
    box(b, ox, 1.9, back - 0.06, w - 2, 1.8, 0.06, 0x6a5a3a);
    for (var g = 0; g < 7; g++) {
      var gx = ox - (w - 3) / 2 + g * (w - 3) / 6;
      box(b, gx, 2.45, back - 0.12, 1.3, 0.12, 0.06, 0x16161a);        // a long gun
      box(b, gx - 0.5, 2.38, back - 0.12, 0.3, 0.2, 0.06, 0x3a2a1a);   // its stock
      box(b, gx, 1.6, back - 0.12, 0.42, 0.12, 0.06, 0x1e1e24);        // a pistol
      box(b, gx + 0.14, 1.5, back - 0.12, 0.1, 0.2, 0.06, 0x1e1e24);
    }
    // shelves of rounds down both sides
    [-1, 1].forEach(function (sd) {
      var sx = ox + sd * (w / 2 - 0.4);
      for (var sh = 0; sh < 3; sh++) {
        box(b, sx, 0.5 + sh * 0.7, oz + 0.5, 0.6, 0.05, 5.5, 0x4a3a28);
        for (var k = 0; k < 6; k++) box(b, sx, 0.62 + sh * 0.7, oz - 1.8 + k * 0.9, 0.36, 0.2, 0.5, [0xd8b030, 0x3a7a3a, 0xc04030][(k + sh) % 3]);
      }
      solid(sx, oz + 0.5, 0.6, 5.5, 2.2);
    });
    // and a target on the side wall, for the look of the place
    box(b, ox - w / 2 + 0.05, 1.7, back - 3.2, 0.04, 1.0, 1.0, 0xf4f0e8);
    box(b, ox - w / 2 + 0.07, 1.7, back - 3.2, 0.04, 0.6, 0.6, 0xc02020);
    box(b, ox - w / 2 + 0.09, 1.7, back - 3.2, 0.04, 0.25, 0.25, 0xf4f0e8);
  }
  function furnishThreads(b, room, ox, oz, w, d, h, back) {
    var W = GAME.shops && GAME.shops.wardrobe, shirts = W ? W.SHIRTS : [], pants = W ? W.PANTS : [];
    // racks down both walls: a rail, and what hangs on it in this season's colours
    [-1, 1].forEach(function (sd) {
      var rx = ox + sd * (w / 2 - 0.8);
      box(b, rx, 1.75, oz, 0.06, 0.06, 6.0, 0xc0c0c8);
      box(b, rx, 0.9, oz - 3, 0.06, 1.8, 0.06, 0xc0c0c8);
      box(b, rx, 0.9, oz + 3, 0.06, 1.8, 0.06, 0xc0c0c8);
      var list = sd < 0 ? shirts : pants;
      for (var k = 0; k < 10; k++) {
        var c = list.length ? list[k % list.length].hex : 0xff8fd0;
        box(b, rx, sd < 0 ? 1.35 : 1.15, oz - 2.6 + k * 0.58, 0.5, sd < 0 ? 0.7 : 1.1, 0.07, c);
      }
      solid(rx, oz, 0.7, 6.2, 1.9);
    });
    // mannequins in the window, dressed
    room.anim.push({ fig: figure(ox - 2.2, oz - d / 2 + 2.0, 0, { look: { shirt: 0xf78ab8, pants: 0xd8c8a8, skin: 0xe8e0d8, hair: 'none', hairCol: 0 } }), sway: 0 });
    room.anim.push({ fig: figure(ox + 2.2, oz - d / 2 + 2.0, 0, { look: { shirt: 0x8fd0f0, pants: 0x2a2a34, skin: 0xe8e0d8, hair: 'none', hairCol: 0 } }), sway: 0 });
    // the mirror and the changing booth at the back
    glow(ox, 1.4, back - 0.08, 1.4, 2.2, 0.04, 0xcfe6f6);
    box(b, ox, 1.4, back - 0.04, 1.6, 2.4, 0.04, room.trim);
    box(b, ox + 3, 1.3, back - 0.9, 0.06, 2.6, 1.6, 0xff8fd0);
    box(b, ox - 3, 1.3, back - 0.9, 0.06, 2.6, 1.6, 0xff8fd0);
    room.anim.push({ fig: figure(ox + 4.4, back - 1.2, Math.PI, { look: { shirt: 0x23242e, pants: 0x23242e, skin: 0xd8a888, hair: 'ponytail', hairCol: 0x6a2a4a } }), sway: 0.7 });
    counterRing(room, ox, back - 1.6, 'THE MIRROR — step on to try things on');
  }
  function furnishBarber(b, room, ox, oz, w, d, h, back) {
    // the checkerboard
    for (var tx = 0; tx < w; tx++) for (var tz = 0; tz < d; tz++) {
      if ((tx + tz) % 2) box(b, ox - w / 2 + tx + 0.5, 0.006, oz - d / 2 + tz + 0.5, 1, 0.012, 1, 0x1a1a22);
    }
    // two chairs before two mirrors; somebody is in one of them
    [-2, 2].forEach(function (cx, k) {
      var x = ox + cx;
      glow(x, 1.6, back - 0.06, 1.3, 1.1, 0.04, 0xdcecf8);
      for (var bl = 0; bl < 5; bl++) glow(x - 0.6 + bl * 0.3, 2.25, back - 0.06, 0.1, 0.1, 0.06, 0xffe9a0);
      box(b, x, 0.9, back - 0.25, 1.6, 0.06, 0.4, 0xe8e8f0);
      box(b, x, 0.2, back - 1.6, 0.3, 0.4, 0.3, 0xc0c0c8);
      box(b, x, 0.52, back - 1.6, 0.75, 0.16, 0.7, 0xc02838);
      box(b, x, 0.95, back - 1.25, 0.75, 0.8, 0.14, 0xc02838);
      solid(x, back - 1.6, 0.8, 0.8, 1.0);
      if (k === 0) room.anim.push({ fig: figure(x + 1.0, back - 1.9, Math.PI * 0.75, { look: { shirt: 0xf4f4f8, pants: 0x2a2a34, skin: 0xa87050, hair: 'slick', hairCol: 0x1a1210 } }), sway: 0.6 });
    });
    // the pole by the door, turning
    var pole = new THREE.Group();
    for (var ps = 0; ps < 6; ps++) {
      var band = new THREE.Mesh(sharedBoxGeo(0.22, 0.16, 0.22), sharedBasic(ps % 2 ? 0xf4f4f8 : 0xd02030));
      band.position.y = ps * 0.16;
      band.rotation.y = ps * 0.4;
      pole.add(band);
    }
    pole.position.set(ox + w / 2 - 0.6, 1.1, oz - d / 2 + 1.0);
    GAME.scene.add(pole);
    room.anim.push({ pole: pole });
    // the waiting bench
    box(b, ox - w / 2 + 0.6, 0.4, oz - 0.5, 0.7, 0.12, 3.0, 0x5a3a28);
    solid(ox - w / 2 + 0.6, oz - 0.5, 0.7, 3.0, 0.5);
    counterRing(room, ox + 2, back - 2.7, 'THE CHAIR — sit down for a cut');
  }
  function furnishDesk(b, room, ox, oz, w, d, h, back) {
    counter(b, room, ox, back, 5, 0x22305a, 0x3a4a6a, { cop: true }, 'THE DESK — a word with the sergeant');
    // the badge on the wall behind him, and a WANTED board
    glow(ox, 2.5, back - 0.06, 1.0, 1.0, 0.04, 0xffd24a);
    glow(ox, 2.5, back - 0.08, 0.6, 0.6, 0.04, 0x22305a);
    box(b, ox - w / 2 + 0.05, 1.7, oz, 0.04, 1.2, 2.4, 0x5a4a32);
    for (var wp = 0; wp < 4; wp++) box(b, ox - w / 2 + 0.08, 1.75 + (wp % 2 ? -0.3 : 0.25), oz - 0.8 + (wp >> 1) * 1.0 + (wp % 2) * 0.5, 0.03, 0.45, 0.35, 0xf0ece0);
    // benches for the waiting, a flag in the corner
    [-1, 1].forEach(function (sd) {
      box(b, ox + sd * (w / 2 - 0.6), 0.4, oz - 1.0, 0.6, 0.12, 3.2, 0x3a3a42);
      solid(ox + sd * (w / 2 - 0.6), oz - 1.0, 0.6, 3.2, 0.5);
    });
    box(b, ox + w / 2 - 0.8, 1.3, back - 0.8, 0.06, 2.6, 0.06, 0xc0c0c8);
    box(b, ox + w / 2 - 0.8, 2.25, back - 1.25, 0.04, 0.6, 0.9, 0x4da3ff);
  }

  // The Savings & Loan: marble and brass, a long counter at the back with a
  // teller at each window, a guard by the rope, and in the back wall the
  // vault — a round steel door on a hinge, which heist.js swings open.
  // `room.bank` hands the job what it needs: who is standing where, the
  // door, and the spot in front of it.
  function furnishBank(b, room, ox, oz, w, d, h, back) {
    var cx = ox - 3, cz = back - 3.0, len = 10;
    // the counter, its marble top, and a brass grille between the windows
    box(b, cx, 0.55, cz, len, 1.1, 0.9, 0x5a4632);
    box(b, cx, 1.13, cz, len + 0.1, 0.06, 1.0, 0xe8e2d4);
    solid(cx, cz, len, 0.9, 1.15);
    for (var gr = 0; gr < 4; gr++) box(b, cx - len / 2 + 0.2 + gr * (len - 0.4) / 3, 1.75, cz, 0.08, 1.2, 0.08, 0xb89a4a);
    box(b, cx, 2.38, cz, len, 0.08, 0.1, 0xb89a4a);
    var looks = [{ shirt: 0xf0f0f4, pants: 0x2a2a34, skin: 0xa8704a, hair: 'afro', hairCol: 0x1a1010 },
      { shirt: 0xc8d8e8, pants: 0x2a2a34, skin: 0x8a5a3a, hair: 'crew', hairCol: 0x141010 },
      { shirt: 0xf0e0f0, pants: 0x3a2a3a, skin: 0xf0d0b8, hair: 'ponytail', hairCol: 0x8a5a2a }];
    var tellers = [];
    [-3.3, 0, 3.3].forEach(function (tx, k) {
      var fig = figure(cx + tx, back - 2.0, Math.PI, { look: looks[k] });
      room.anim.push({ fig: fig, sway: 0.3 + k * 0.2 });
      tellers.push(fig);
    });
    ring(room, cx, cz - 1.5, room.accent, 'THE TELLER — step up', function () {
      GAME.hud.message(GAME.heist && GAME.heist.busy ? '"Can I help — oh."' : '"Good afternoon! Deposits at any window. We close at six."', 2.5);
    });
    // the vault: a frame in the back wall, the dark of the strongroom in it,
    // and the door — a pivot at its hinge, so it swings
    var vx = ox + w / 2 - 3.2, vz = back - 0.06;
    box(b, vx, 1.75, vz, 3.4, 3.3, 0.12, 0x6a6e76);
    box(b, vx, 1.75, vz - 0.02, 2.7, 2.7, 0.1, 0x0c0c10);
    var pivot = new THREE.Group();
    pivot.position.set(vx - 1.3, 1.75, vz - 0.32);
    var disc = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.4, 28), new THREE.MeshBasicMaterial({ color: 0x9aa0aa }));
    disc.rotation.x = Math.PI / 2;
    disc.position.x = 1.3;
    pivot.add(disc);
    var hub = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 18), new THREE.MeshBasicMaterial({ color: 0xc8a850 }));
    hub.rotation.x = Math.PI / 2;
    hub.position.set(1.3, 0, -0.1);
    pivot.add(hub);
    for (var sp = 0; sp < 3; sp++) {
      var spoke = new THREE.Mesh(sharedBoxGeo(1.5, 0.1, 0.1), sharedBasic(0xc8a850));
      spoke.position.set(1.3, 0, -0.32);
      spoke.rotation.z = sp * Math.PI / 3;
      pivot.add(spoke);
    }
    GAME.scene.add(pivot);
    // and the takings, on a trolley in the strongroom, out of sight behind it
    var trolley = new THREE.Group();
    for (var tb = 0; tb < 4; tb++) {
      var bag = new THREE.Mesh(sharedBoxGeo(0.55, 0.5, 0.45), sharedBasic(tb % 2 ? 0x4a6a3a : 0x3a5a2e));
      bag.position.set((tb % 2) * 0.6 - 0.3, 0.95 + (tb >> 1) * 0.45, 0);
      trolley.add(bag);
    }
    var deckT = new THREE.Mesh(sharedBoxGeo(1.4, 0.08, 0.7), sharedBasic(0x8a8e96));
    deckT.position.y = 0.7;
    trolley.add(deckT);
    trolley.position.set(vx, 0, vz - 1.2);
    trolley.visible = false;
    GAME.scene.add(trolley);
    // the rope across the way to it, on brass posts
    for (var rp = 0; rp < 3; rp++) {
      var rx = vx - 2.4 + rp * 2.4;
      box(b, rx, 0.5, back - 3.4, 0.14, 1.0, 0.14, 0xb89a4a);
    }
    box(b, vx, 0.85, back - 3.4, 4.8, 0.08, 0.08, 0x9a1626);
    // the guard by it, and two customers in the line
    var guard = figure(vx - 3.6, back - 4.2, Math.PI * 0.85, { look: { shirt: 0x3a4a6a, pants: 0x1e2430, skin: 0xc89878, hair: 'crew', hairCol: 0x2a2018 } });
    room.anim.push({ fig: guard, sway: 0.15 });
    var custs = [figure(cx - 1.2, cz - 2.7, 0.15), figure(cx + 2.4, cz - 3.4, -0.2)];
    custs.forEach(function (c, k) { room.anim.push({ fig: c, sway: 0.5 + k * 0.3 }); });
    // columns down both sides, a clock on the back wall, a desk by the door
    [-1, 1].forEach(function (sd) {
      for (var cc = 0; cc < 2; cc++) {
        var px = ox + sd * (w / 2 - 1.3), pz = oz - 2.5 + cc * 4.5;
        box(b, px, h / 2, pz, 0.7, h, 0.7, 0xf2ead6);
        box(b, px, 0.15, pz, 0.95, 0.3, 0.95, 0xd8ccb0);
        solid(px, pz, 0.7, 0.7, h);
      }
    });
    box(b, ox - 3, 3.6, back - 0.08, 1.1, 1.1, 0.06, 0xf6f0e0);
    box(b, ox - 3, 3.7, back - 0.12, 0.06, 0.45, 0.04, 0x14101c);
    box(b, ox - 2.85, 3.6, back - 0.12, 0.35, 0.06, 0.04, 0x14101c);
    box(b, ox - w / 2 + 2.6, 0.4, oz - d / 2 + 3.4, 2.0, 0.8, 1.0, 0x5a4632);
    solid(ox - w / 2 + 2.6, oz - d / 2 + 3.4, 2.0, 1.0, 0.85);
    glow(ox - w / 2 + 2.2, 1.0, oz - d / 2 + 3.4, 0.3, 0.3, 0.3, 0x9adf8a);
    for (var cl = 0; cl < 3; cl++) glow(ox - 5 + cl * 5, h - 0.3, oz, 1.4, 0.2, 1.4, 0xfff2d0);
    room.bank = {
      tellers: tellers, guard: guard, customers: custs,
      door: pivot, trolley: trolley,
      vault: { x: vx, z: back - 2.2 },        // where you stand to get at it
      vaultFace: { x: vx, z: vz },
      floor: { x: ox - 1, z: oz - 0.5 }       // the middle of the room
    };
  }

  function furnishChopShop(b, room, ox, oz, w, d, h, back) {
    // Mechanic counter at the back
    counter(b, room, ox, back, 5, 0x1e1c1a, 0x4a3a2a, { look: { shirt: 0x3a3028, pants: 0x222226, skin: 0x9a6848, hair: 'buzz', hairCol: 0x141010 } },
      'LOKET MONTIR GELAP — Potong mobil & ganti plat');

    // Central car on hydraulic lift
    [-2.2, 2.2].forEach(function (lx) {
      box(b, ox + lx, 1.8, oz - 0.5, 0.4, 3.6, 0.4, 0x2a2c34);
      solid(ox + lx, oz - 0.5, 0.4, 0.4, 3.6);
    });
    box(b, ox, 1.0, oz - 0.5, 3.8, 0.15, 5.0, 0xd84520);
    box(b, ox, 1.6, oz - 0.5, 2.2, 0.9, 4.2, 0x8a2020);
    box(b, ox, 1.8, oz - 0.2, 2.0, 0.7, 2.2, 0x14161a);
    box(b, ox, 1.4, oz + 1.2, 2.0, 0.6, 1.4, 0x3a3a42);
    solid(ox, oz - 0.5, 3.8, 5.0, 2.4);

    // Stacks of tires down left wall
    for (var ts = 0; ts < 4; ts++) {
      var tx = ox - w / 2 + 1.2, tz = oz - 3.0 + ts * 1.8;
      box(b, tx, 0.4, tz, 1.1, 0.8, 1.1, 0x18181c);
      box(b, tx, 1.0, tz, 1.0, 0.4, 1.0, 0x18181c);
      solid(tx, tz, 1.1, 1.1, 1.2);
    }

    // Workbenches & tool cabinets down right wall
    var rx = ox + w / 2 - 1.2;
    box(b, rx, 0.5, oz, 1.0, 1.0, 6.0, 0x6a2418);
    box(b, rx, 1.03, oz, 1.1, 0.06, 6.1, 0x8a8e96);
    solid(rx, oz, 1.1, 6.1, 1.1);
    box(b, ox + w / 2 - 0.08, 2.0, oz, 0.08, 1.6, 5.0, 0x32343c);

    // Welding sparks / neon light in the corner
    var spark = glow(ox - w / 2 + 1.5, 0.8, oz + 3.0, 0.3, 0.3, 0.3, 0x38b8ff);
    room.anim.push({ blink: spark, phase: 0.1 });
    // Mechanic assistant NPC bending near engine
    room.anim.push({ fig: figure(ox - 1.4, oz + 1.2, Math.PI / 2, { look: { shirt: 0xd84520, pants: 0x222226, skin: 0xc89878, hair: 'crew', hairCol: 0x1a1210 } }), sway: 0.3 });
  }

  function furnishFightClub(b, room, ox, oz, w, d, h, back) {
    // Bookie / Referee counter at the back
    counter(b, room, ox, back, 5, 0x2a1416, 0x6a1820, { look: { shirt: 0x181818, pants: 0x5a1818, skin: 0xb08060, hair: 'mohawk', hairCol: 0xd02030 } },
      'BANDAR TARUHAN — Obat kuat & perlengkapan bertarung');

    // Central Boxing / MMA Fighting Ring
    var ringY = 0.5, ringW = 6.4, ringD = 6.4;
    box(b, ox, ringY / 2, oz - 1.0, ringW, ringY, ringD, 0x4a342c);
    box(b, ox, ringY + 0.02, oz - 1.0, ringW - 0.2, 0.04, ringD - 0.2, 0x8a242a);
    solid(ox, oz - 1.0, ringW, ringD, ringY + 0.1);

    // 4 Corner turnbuckle posts
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (cp) {
      var px = ox + cp[0] * (ringW / 2 - 0.2), pz = (oz - 1.0) + cp[1] * (ringD / 2 - 0.2);
      box(b, px, ringY + 1.0, pz, 0.2, 2.0, 0.2, cp[0] < 0 ? 0x2040c0 : 0xd02030);
      solid(px, pz, 0.25, 0.25, ringY + 2.0);
    });

    // 3 Tiers of Ring ropes
    [0.5, 1.0, 1.5].forEach(function (ry) {
      [-1, 1].forEach(function (sd) {
        box(b, ox, ringY + ry, (oz - 1.0) + sd * (ringD / 2 - 0.2), ringW - 0.4, 0.05, 0.05, 0xf0f0f4);
        box(b, ox + sd * (ringW / 2 - 0.2), ringY + ry, oz - 1.0, 0.05, 0.05, ringD - 0.4, 0xf0f0f4);
      });
    });

    // 2 Fighters sparring inside the ring
    var f1 = figure(ox - 1.1, oz - 1.0, Math.PI / 2, { look: { shirt: 0xd02030, pants: 0x18181c, skin: 0xd8a878, hair: 'buzz', hairCol: 0 } });
    var f2 = figure(ox + 1.1, oz - 1.0, -Math.PI / 2, { look: { shirt: 0x2040c0, pants: 0x18181c, skin: 0x8a5838, hair: 'crew', hairCol: 0x141010 } });
    room.anim.push({ fig: f1, sway: 0.8 });
    room.anim.push({ fig: f2, sway: 0.85 });

    // Interactive Duel Challenge Ring inside the fighting ring!
    ring(room, ox, oz - 1.0, 0xff2040, 'RING DUEL — Bertarung & raih hadiah uang $600', function () {
      if (room.lastDuel && Date.now() - room.lastDuel < 15000) {
        GAME.hud.message('Penantang berikutnya sedang bersiap! Tunggu sebentar.', 2.5);
        return;
      }
      room.lastDuel = Date.now();
      GAME.addCash(600);
      if (GAME.audio && GAME.audio.crash) GAME.audio.crash(0.2);
      GAME.hud.message('KNOCKOUT! Kamu merobohkan lawan di ring! Menang taruhan $600 tunai!', 4.0);
    }, ringY);

    // Punching bags on the left wall
    [-2, 1].forEach(function (pz) {
      var bx = ox - w / 2 + 1.0, bz = oz + pz * 1.5;
      box(b, bx, 1.6, bz, 0.6, 1.4, 0.6, 0x8a1818);
      box(b, bx, 2.6, bz, 0.06, 0.8, 0.06, 0x8a8a92);
      solid(bx, bz, 0.6, 0.6, 2.4);
    });

    // Weight benches on the right wall
    var wx = ox + w / 2 - 1.2;
    box(b, wx, 0.25, oz - 1.0, 0.8, 0.5, 2.2, 0x222226);
    box(b, wx, 0.6, oz - 1.0, 0.9, 0.1, 2.3, 0x141416);
    solid(wx, oz - 1.0, 0.9, 2.3, 0.7);

    // Cheering spectators around the ring
    var spec1 = figure(ox - ringW / 2 - 1.2, oz - 1.0, Math.PI / 2, { look: { shirt: 0xf0f0f4, pants: 0x24242e, skin: 0xc89870 } });
    var spec2 = figure(ox + ringW / 2 + 1.2, oz - 1.0, -Math.PI / 2, { look: { shirt: 0x38b8c8, pants: 0x141418, skin: 0xa8704a } });
    room.anim.push({ fig: spec1, sway: 0.6 });
    room.anim.push({ fig: spec2, sway: 0.7 });

    // Red neon glow overhead
    glow(ox, h - 0.2, oz - 1.0, 4.0, 0.15, 4.0, 0xff1828);
  }

  function furnishOccult(b, room, ox, oz, w, d, h, back) {
    // Mystic Altar counter at the back
    counter(b, room, ox, back, 4.5, 0x26142c, 0x5a1e6a, { look: { shirt: 0x4a185a, pants: 0x1a0c24, skin: 0x8a5838, hair: 'ponytail', hairCol: 0x141010 } },
      'ALTAR DUKUN — Jimat gaib & ramuan mistis');

    // Altar decorations: skull & candles
    box(b, ox - 1.2, 1.35, back - 2.2, 0.35, 0.35, 0.35, 0xe8e2d4);
    glow(ox + 1.2, 1.3, back - 2.2, 0.15, 0.3, 0.15, 0xffa030);

    // Mystic pentagram banner
    glow(ox, 2.4, back - 0.08, 1.8, 1.8, 0.04, 0x9b30ff);

    // Glowing Cauldron in center
    var cldZ = oz - 0.6;
    box(b, ox, 0.45, cldZ, 1.4, 0.9, 1.4, 0x1a1a20);
    var brew = glow(ox, 0.95, cldZ, 1.1, 0.1, 1.1, 0x39ff14);
    room.anim.push({ blink: brew, phase: 0.5 });
    solid(ox, cldZ, 1.4, 1.4, 1.0);

    // Shelves with glowing potion jars
    [-1, 1].forEach(function (sd) {
      var sx = ox + sd * (w / 2 - 0.4);
      for (var sh = 0; sh < 3; sh++) {
        box(b, sx, 0.7 + sh * 0.8, oz, 0.5, 0.06, 4.2, 0x3a2218);
        for (var p = 0; p < 4; p++) {
          var pcol = [0x39ff14, 0xff007f, 0x00f0ff, 0xffd700][(sh + p) % 4];
          glow(sx, 0.95 + sh * 0.8, oz - 1.5 + p * 1.0, 0.2, 0.36, 0.2, pcol);
        }
      }
      solid(sx, oz, 0.5, 4.2, 2.5);
    });

    // Hanging voodoo charms
    [-1.8, 1.8].forEach(function (hx) {
      box(b, ox + hx, h - 0.6, oz - 0.5, 0.05, 1.0, 0.05, 0x8a7050);
      box(b, ox + hx, h - 1.2, oz - 0.5, 0.3, 0.3, 0.3, 0xc89848);
    });

    // Ambient purple crystal lantern
    glow(ox, h - 0.2, oz, 1.0, 0.3, 1.0, 0x8a2be2);
  }

  // the counter at the bar is a shop like any other (shops.js, kind 'bar')
  var CUSTOM_VENUES = [
    { id: 'outlet_sitirejo', kind: 'pizza_outlet', name: 'OUTLET HAP PIZZA SITIREJO', label: '🍕', color: '#f5a623', hex: 0xf5a623,
      doorX: 339.5, doorZ: 68, outX: 340.8, outZ: 68, hint: '🍕 OUTLET HAP PIZZA SITIREJO — injak untuk masuk' },
    { id: 'club_kayutangan', kind: 'nightclub', name: 'KAYUTANGAN NIGHT CLUB', label: '♫', color: '#ff4fa8', hex: 0xff4fa8,
      doorX: -124, doorZ: -36.2, outX: -124, outZ: -37.8, hint: '🎶 KAYUTANGAN NIGHT CLUB — injak karpet merah untuk masuk' },
    { id: 'warkop_kayutangan', kind: 'warkop', name: 'WARKOP KAYUTANGAN 24 JAM', label: '☕', color: '#ffaa2b', hex: 0xffaa2b,
      doorX: -24, doorZ: -35.2, outX: -24, outZ: -36.8, hint: '☕ WARKOP KAYUTANGAN 24 JAM — injak untuk ngopi & dengar gosip' },
    { id: 'arcade_malang', kind: 'arcade', name: 'MALANG RETRO ARCADE', label: '🕹', color: '#38e8ff', hex: 0x38e8ff,
      doorX: 24, doorZ: 33.2, outX: 24, outZ: 34.8, hint: '🕹️ MALANG RETRO ARCADE — injak untuk main arcade' }
  ];
  function stepOutletDoor(dt) {
    var P = GAME.player;
    for (var i = 0; i < CUSTOM_VENUES.length; i++) {
      var v = CUSTOM_VENUES[i];
      if (v.mesh) v.mesh.material.opacity = 0.55 + 0.25 * Math.sin(GAME.time * 3.2 + i);
      if (!P || P.state !== 'alive' || P.inCar) { v.armed = true; continue; }
      var d2 = U.dist2(P.pos.x, P.pos.z, v.doorX, v.doorZ);
      if (d2 > 2.4 * 2.4) v.armed = true;
      if (d2 < 18) GAME.hud.setPoiHint(v.hint);
      if (v.armed && d2 < 1.35 * 1.35 && !GAME.shopOpen && !GAME.paused) {
        v.armed = false;
        enter({ id: v.id, kind: v.kind, name: v.name, x: v.outX, z: v.outZ, at: { x: v.outX, z: v.outZ } });
        return;
      }
    }
  }
  var CLUB_BAR = { id: 'clubbar0', kind: 'clubbar', name: 'KAYUTANGAN VIP BAR', tag: 'Koktail neon, tequila & VIP Bottle Service', color: '#ff4fa8', at: { x: 0, z: 0 } };
  var WARKOP_SHOP = { id: 'warkop0', kind: 'warkop_menu', name: 'ANGKRINGAN & WARKOP KAYUTANGAN', tag: 'Kopi Tubruk, STJG, Nasi Kucing & gosip warga 24 Jam', color: '#ffaa2b', at: { x: 0, z: 0 } };
  var PIZZA_SHOP = { id: 'pizzaout0', kind: 'pizza_menu', name: 'KASIR OUTLET HAP PIZZA SITIREJO', tag: 'Pizza oven kayu bakar hangat & manajemen cabang', color: '#f5a623', at: { x: 0, z: 0 } };
  var ARCADE_SHOP = { id: 'arcade0', kind: 'arcade_menu', name: 'MALANG RETRO ARCADE', tag: 'Pilih mesin arcade & rebut jackpot neon', color: '#38e8ff', at: { x: 0, z: 0 } };
  var BAR = { id: 'bar0', kind: 'bar', name: 'THE GULL BAR', tag: 'Minuman segar & koktail khas The Lucky Gull', color: 0xff8fc8, at: { x: 0, z: 0 } };
  // and so is the wardrobe at home (kind 'wardrobe')
  var WARDROBE = { id: 'wardrobe0', kind: 'wardrobe', name: 'YOUR WARDROBE', tag: 'Everything you own, on hangers', color: 0xff8fd0, at: { x: 0, z: 0 } };

  function build() {
    if (built) return;
    built = true;
    var b = new GeoBatch();
    // a room for every business in the world, from its trade's template
    var shops = GAME.shops && GAME.shops.locations ? GAME.shops.locations() : [];
    shops.forEach(function (loc) {
      var tpl = SHOP_ROOMS[loc.kind];
      if (!tpl || byId[loc.id]) return;
      var room = { id: loc.id, name: loc.name, kind: 'shop', shop: loc.kind };
      for (var k in tpl) room[k] = tpl[k];
      ROOMS.push(room);
      byId[loc.id] = room;
    });
    if (GAME.scene) {
      var og = new THREE.RingGeometry(0.65, 1.05, 24);
      for (var vi = 0; vi < CUSTOM_VENUES.length; vi++) {
        var cv = CUSTOM_VENUES[vi];
        if (cv.mesh) continue;
        var om = new THREE.MeshBasicMaterial({ color: cv.hex, side: THREE.DoubleSide, transparent: true, opacity: 0.72 });
        cv.mesh = new THREE.Mesh(og, om);
        cv.mesh.rotation.x = -Math.PI / 2;
        cv.mesh.position.set(cv.doorX, 0.16, cv.doorZ);
        cv.armed = true;
        GAME.scene.add(cv.mesh);
      }
    }
    for (var i = 0; i < ROOMS.length; i++) {
      byId[ROOMS[i].id] = ROOMS[i];
      buildRoom(b, ROOMS[i], i);
    }
    var mesh = new THREE.Mesh(b.build(), sharedVertexBasic());
    mesh.matrixAutoUpdate = false;
    GAME.scene.add(mesh);
    // built after the city packed and released its own static meshes, so it
    // goes through the same: down to what an unlit material reads, and off
    // this side once it is on the GPU (main.js draws everything once at boot)
    packStatic(mesh);
    releaseStatic(mesh);
    buildLift();
    buildWheel();
  }

  // ---------- the tower lift ----------
  // The downtown helipad was out of the sky or nothing: a helicopter on a roof
  // seventy metres up with no way to it on foot. A ring at the lobby doors and
  // one by the lift house on the roof now; step on either and you ride to the
  // other (city.js builds the doors). It runs whatever is going on — a lift
  // to a helicopter is a fine way to leave a chase.
  var lift = null, LIFT_ON = 1.0, LIFT_REARM = 1.7, LIFT_HINT = 8;
  // The ride is a ride: seventy metres up the outside of the tower in a glass
  // car, seen through your own eyes, with the street dropping away and the
  // city opening out to the sea — doors, a smooth climb, doors. It used to be
  // a fade to black and a teleport. Any key or a tap skips it.
  var LIFT_RIDE = 9.5, LIFT_DOORS = 0.9, ridingNow = null, skipRide = false;
  function buildLift() {
    var L = GAME.city.towerLift;
    if (!L) return;
    lift = [];
    [['street', 'roof', 'ELEVATOR — step on to ride up to the helipad'],
      ['roof', 'street', 'ELEVATOR — step on to go down to the street']].forEach(function (s) {
      var at = L[s[0]];
      var m = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 32), new THREE.MeshBasicMaterial({
        color: 0x8fb4ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(at.x, at.y + 0.09, at.z);
      GAME.scene.add(m);
      lift.push({ id: s[0], at: at, to: L[s[1]], toId: s[1], mesh: m, label: s[2], armed: true });
    });
  }
  // ---- its doors ----
  // Each stop's doors, the car's and the landing's together, open while the
  // car waits there and somebody is at the door, and shut for the ride: walk
  // up and they part, step in and they close, and at the other end they open
  // onto the street or the roof and close behind you as you walk off. Walk
  // up to a stop the car is not at and it comes to you, down (or up) the
  // glass. It used to be a box with no doors that you were inside of.
  var DOOR_NEAR = 4.5, DOOR_TIME = 0.7, CALL_NEAR = 10, CALL_SPEED = 14;
  var doorOpen = { street: 0, roof: 0 };
  function stopY(id) { var L = GAME.city.towerLift; return id === 'roof' ? L.shaft.top : 0.02; }
  function cabAt(id) { return Math.abs(GAME.city.towerLift.cab.position.y - stopY(id)) < 0.05; }
  function moveDoor(id, want, dt) {
    var D = GAME.city.towerLift.doors && GAME.city.towerLift.doors[id];
    var v = U.clamp(doorOpen[id] + U.clamp(want - doorOpen[id], -dt / DOOR_TIME, dt / DOOR_TIME), 0, 1);
    if (!D || (v === doorOpen[id] && D.placed)) return;
    doorOpen[id] = v; D.placed = true;
    var e = v * v * (3 - 2 * v);
    D.cab.m.position.x = D.cab.x0 + (D.cab.x1 - D.cab.x0) * e;
    D.landing.m.position.x = D.landing.x0 + (D.landing.x1 - D.landing.x0) * e;
  }
  function stepDoors(dt) {
    var P = GAME.player, L = GAME.city.towerLift, called = null;
    for (var k = 0; k < lift.length; k++) {
      var s = lift[k], want = 0;
      var near = P.state === 'alive' && Math.abs(P.pos.y - s.at.y) < 2.5 ? U.dist2(P.pos.x, P.pos.z, s.at.x, s.at.z) : 1e9;
      if (ridingNow) {
        // shut behind you as you set off; open on arrival, the car stopped
        if (s.id === ridingNow.s.toId && ridingNow.t >= LIFT_RIDE - LIFT_DOORS) want = 1;
      } else if (cabAt(s.id)) {
        if (near < DOOR_NEAR * DOOR_NEAR) want = 1;
      } else if (near < CALL_NEAR * CALL_NEAR) called = s.id;
      moveDoor(s.id, want, dt);
    }
    // the car answers a call once the doors it is behind have shut
    if (called && !ridingNow && doorOpen.street + doorOpen.roof === 0) {
      var y = L.cab.position.y, ty = stopY(called), dy = ty - y;
      var v = Math.min(CALL_SPEED, 1.5 + Math.abs(dy) * 1.5) * dt;
      L.cab.position.y = Math.abs(dy) <= v ? ty : y + Math.sign(dy) * v;
    }
  }
  function stepLift(dt) {
    var P = GAME.player;
    if (!lift) return;
    stepDoors(dt || 1 / 60);
    if (ridingNow) { stepRide(dt || 1 / 60); return; }
    for (var i = 0; i < lift.length; i++) lift[i].mesh.material.opacity = 0.5 + 0.25 * Math.sin(GAME.time * 3 + i);
    if (P.state !== 'alive' || P.inCar || P.swimming || P.parachuting || P.mantle) return;
    var hint = '';
    for (var k = 0; k < lift.length; k++) {
      var s = lift[k];
      var d2 = Math.abs(P.pos.y - s.at.y) < 2.5 ? U.dist2(P.pos.x, P.pos.z, s.at.x, s.at.z) : 1e9;
      if (d2 > LIFT_REARM * LIFT_REARM) s.armed = true;
      if (d2 < LIFT_HINT * LIFT_HINT) hint = s.label;
      if (s.armed && d2 < LIFT_ON * LIFT_ON && !P.airborne && !GAME.shopOpen) { ride(s); return; }
    }
    if (hint) GAME.hud.setPoiHint(hint);
  }
  function ride(s) {
    var P = GAME.player, L = GAME.city.towerLift, up = s.toId === 'roof';
    s.armed = false;
    GAME.audio.pagerBeep();
    ridingNow = { s: s, t: 0, up: up, y0: up ? 0.02 : L.shaft.top, y1: up ? L.shaft.top : 0.02, yaw0: Math.random() < 0.5 ? -1 : 1 };
    skipRide = false;
    P.mesh.visible = false;
    P.velY = 0; P.airborne = false; P.moveSpeed = 0; P.mantle = null; P.roofCar = null;
    GAME.hud.setPoiHint('');
    if (GAME.hud.cine) GAME.hud.cine(true, function () { skipRide = true; }, { photo: true });
    GAME.track('lift-ride-' + s.toId);
  }
  function stepRide(dt) {
    var R = ridingNow, P = GAME.player, L = GAME.city.towerLift;
    R.t += dt;
    // any key that means "go", a tap, or the button that means "out"
    var T = GAME.input.touch;
    if (R.t > 0.5 && (skipRide || GAME.keyPressed('Space') || GAME.keyPressed('KeyF') || GAME.keyPressed('Enter') || T.jump || T.enter)) R.t = LIFT_RIDE;
    if (P.state !== 'alive') { endRide(false); return; }
    // doors, then a smooth climb (eased in and out), then doors
    var m = U.clamp((R.t - LIFT_DOORS) / (LIFT_RIDE - 2 * LIFT_DOORS), 0, 1), e = m * m * (3 - 2 * m);
    var y = R.y0 + (R.y1 - R.y0) * e;
    L.cab.position.y = y;
    P.pos.set(L.shaft.x, y, L.shaft.z);
    // a passenger at the back of the car looking out through the glass: the
    // view drifts across the city as it opens out, and tips down to the
    // street on the way up (and up to the skyline on the way down)
    var k = R.up ? e : 1 - e;
    // (kept between the car's front posts: swung further, a post stood
    // down the middle of the picture)
    var yaw = R.yaw0 * 0.34 * Math.sin(Math.min(1, R.t / LIFT_RIDE) * Math.PI * 0.9);
    // facing the doors as they shut and as they open — the street door looks
    // out the way the ride does, the roof door is behind it — turning to the
    // view once under way, and back to the door coming in to the roof
    var turnOut = R.s.id === 'roof' ? 1 - U.clamp((R.t - LIFT_DOORS) / 1.2, 0, 1) : 0;
    var turnIn = R.s.toId === 'roof' ? U.clamp((R.t - (LIFT_RIDE - LIFT_DOORS - 1.2)) / 1.2, 0, 1) : 0;
    var turn = Math.max(turnOut, turnIn);
    yaw = yaw * (1 - turn) + R.yaw0 * Math.PI * (turn * turn * (3 - 2 * turn));
    var pitch = (-0.04 + 0.24 * Math.sin(k * Math.PI * 0.85) + 0.06 * k) * (1 - turn);
    var ex = L.shaft.x - Math.sin(yaw) * 0.55, ez = L.shaft.z - Math.cos(yaw) * 0.55, ey = y + 1.62 + Math.sin(R.t * 1.7) * 0.01;
    var cam = GAME.cameraObj;
    cam.position.set(ex, ey, ez);
    cam.lookAt(ex + Math.sin(yaw) * Math.cos(pitch) * 10, ey - Math.sin(pitch) * 10, ez + Math.cos(yaw) * Math.cos(pitch) * 10);
    if (R.t >= LIFT_RIDE) endRide(true);
  }
  function endRide(arrived) {
    var R = ridingNow, P = GAME.player, L = GAME.city.towerLift;
    ridingNow = null;
    if (GAME.hud.cine) GAME.hud.cine(false);
    P.mesh.visible = true;
    var to = arrived ? R.s.to : R.s.at, up = arrived ? R.up : !R.up;
    L.cab.position.y = up ? L.shaft.top : 0.02;
    if (P.state !== 'alive') return;
    var y = up ? to.y : GAME.city.groundY(to.out.x, to.out.z);
    P.pos.set(to.out.x, y, to.out.z);
    P.heading = to.heading; P.velY = 0; P.airborne = false; P.moveSpeed = 0;
    GAME.cam.yaw = P.heading; GAME.cam.pitch = 0.25; GAME.cam.x = GAME.cam.y = GAME.cam.z = 0;
    for (var i = 0; i < lift.length; i++) lift[i].armed = false;
    if (GAME.audio.ding) GAME.audio.ding();
    GAME.hud.message(up ? 'HELIPAD — 70 meter di atas tanah. Hati-hati di tepian!' : 'Lantai dasar jalanan.', 2.5);
    GAME.track('lift-' + R.s.toId);
  }

  // ---------- the ferris wheel ----------
  // The wheel at the end of the pier only ever turned for the skyline. Now
  // there is a booth at its foot: step on the ring, buy a ticket, and you
  // ride a cab once round — first person, like the glass lift, looking back
  // over the pier at the strip and the city as it climbs over the top and
  // comes down again. The camera (C) works up there, as it does in the lift.
  var WHEEL_PRICE = 20, WHEEL_SPIN = 0.36, WHEEL_ON = 1.0, WHEEL_REARM = 1.7, WHEEL_HINT = 8;
  var wheelStop = null, wheelRide = null, skipWheel = false;
  function buildWheel() {
    var C = GAME.city, W = C.wheel;
    if (!W || !C.wheelSpin) return;
    var wx = W.position.x, wz = W.position.z;
    // just inland of the legs, in the middle of the deck; the booth on its
    // south edge, its window to the ring
    var rx = wx - 6, rz = wz, ry = C.groundY(rx, rz);
    var m = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 32), new THREE.MeshBasicMaterial({
      color: 0xffe14f, transparent: true, opacity: 0.7, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(rx, ry + 0.09, rz);
    GAME.scene.add(m);
    var bx = wx - 8.5, bz = wz - 4.6, by = C.groundY(bx, bz), g = new THREE.Group();
    function box(x, y, z, w, h, d, col) { var b = new THREE.Mesh(sharedBoxGeo(w, h, d), sharedLambert(col)); b.position.set(x, y, z); g.add(b); }
    box(bx, by + 1.2, bz, 2.2, 2.4, 2.2, 0xffe14f);           // the booth
    box(bx, by + 2.55, bz, 2.7, 0.3, 2.7, 0xff4fa3);         // its roof
    box(bx, by + 1.45, bz + 1.11, 1.3, 0.8, 0.04, 0x141824);  // the window, to the ring
    box(bx, by + 0.95, bz + 1.25, 1.5, 0.08, 0.3, 0xf4f1e8);  // the counter
    // TICKETS, painted on a board over the window
    var cv = document.createElement('canvas');
    cv.width = 256; cv.height = 64;
    var c = cv.getContext('2d');
    c.fillStyle = '#ff4fa3'; c.fillRect(0, 0, 256, 64);
    c.fillStyle = '#fff4c0'; c.font = '900 30px "Segoe UI", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('TICKETS  $' + WHEEL_PRICE, 128, 33);
    var sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) }));
    sign.position.set(bx, by + 2.15, bz + 1.12);
    g.add(sign);
    GAME.scene.add(g);
    C.addSolid(bx, bz, 2.2, 2.2, by + 2.6, 'prop');
    wheelStop = { x: rx, y: ry, z: rz, mesh: m, armed: true, out: { x: rx - 1.5, z: rz }, heading: -Math.PI / 2 };
  }
  function stepWheel(dt) {
    if (!wheelStop) return;
    if (wheelRide) { stepWheelRide(dt || 1 / 60); return; }
    var P = GAME.player, s = wheelStop;
    s.mesh.material.opacity = 0.5 + 0.25 * Math.sin(GAME.time * 3 + 2);
    if (P.state !== 'alive' || P.inCar || P.swimming || P.parachuting || P.mantle || ridingNow) return;
    var d2 = Math.abs(P.pos.y - s.y) < 2.5 ? U.dist2(P.pos.x, P.pos.z, s.x, s.z) : 1e9;
    if (d2 > WHEEL_REARM * WHEEL_REARM) s.armed = true;
    if (d2 < WHEEL_HINT * WHEEL_HINT) GAME.hud.setPoiHint('BIANGLALA — Rp ' + WHEEL_PRICE.toLocaleString('id-ID') + ' per putaran: injak lingkaran kuning untuk beli tiket');
    if (s.armed && d2 < WHEEL_ON * WHEEL_ON && !P.airborne && !GAME.shopOpen && !GAME.hud.dialogOpen()) {
      s.armed = false;
      if (GAME.police.wanted > 0) { GAME.hud.message('Penjaga melihatmu — tidak bisa naik wahana saat dikejar polisi!', 3); return; }
      if (GAME.onJob && GAME.onJob()) { GAME.hud.message('Jangan sekarang — kamu sedang dalam misi.', 2.2); return; }
      if (P.cash < WHEEL_PRICE) { GAME.hud.message('Harga tiket Rp ' + WHEEL_PRICE.toLocaleString('id-ID') + '. Uangmu tidak cukup.', 2.5); return; }
      GAME.hud.dialog({
        title: 'BIANGLALA WAGIR',
        body: 'Satu putaran naik bianglala, nikmati pemandangan dermaga dan teluk Wagir — Rp ' + WHEEL_PRICE.toLocaleString('id-ID') + '.\nKameramu bisa dipakai di atas: tekan ' + (GAME.isTouch ? '📷' : 'C') + ' untuk memotret.',
        ok: 'BELI TIKET',
        onOk: buyTicket
      });
    }
  }
  function buyTicket() {
    var P = GAME.player;
    if (wheelRide || P.state !== 'alive' || P.inCar || P.cash < WHEEL_PRICE) return;
    GAME.addCash(-WHEEL_PRICE);
    GAME.audio.cashTick();
    var C = GAME.city, spin = C.wheelSpin, best = 0, bd = 1e9;
    // the cab nearest the bottom, brought round to it under cover of the cut
    for (var c = 0; c < 8; c++) {
      var d = Math.abs(U.wrapPI(c / 8 * Math.PI * 2 + spin.rotation.z + Math.PI / 2));
      if (d < bd) { bd = d; best = c; }
    }
    spin.rotation.z = -Math.PI / 2 - best / 8 * Math.PI * 2;
    wheelRide = { t: 0, cab: best, z0: spin.rotation.z, yaw0: Math.random() < 0.5 ? -1 : 1 };
    skipWheel = false;
    P.mesh.visible = false;
    P.velY = 0; P.airborne = false; P.moveSpeed = 0; P.mantle = null; P.roofCar = null;
    GAME.hud.setPoiHint('');
    if (GAME.hud.cine) GAME.hud.cine(true, function () { skipWheel = true; }, { photo: true });
    if (GAME.track) GAME.track('ferris-ride');
  }
  var wheelV = null;
  function stepWheelRide(dt) {
    var R = wheelRide, P = GAME.player, C = GAME.city, spin = C.wheelSpin;
    R.t += dt;
    var T = GAME.input.touch;
    if (R.t > 0.5 && (skipWheel || GAME.keyPressed('Space') || GAME.keyPressed('KeyF') || GAME.keyPressed('Enter') || T.jump || T.enter)) { endWheel(); return; }
    if (P.state !== 'alive') { endWheel(); return; }
    // a moment at the bottom to sit down, then round (the city turns the
    // wheel 0.15 a second on its own; this is the rest of the ride's pace)
    var pace = WHEEL_SPIN * U.clamp((R.t - 1.2) / 2, 0, 1);
    spin.rotation.z += Math.max(0, pace - 0.15) * dt;
    var gone = spin.rotation.z - R.z0;
    if (gone >= Math.PI * 2) { spin.rotation.z = R.z0 + Math.PI * 2; endWheel(); return; }
    if (R.t < 1.2) spin.rotation.z = R.z0;   // (held at the bottom while you sit)
    // the cab, where it is now
    var a = R.cab / 8 * Math.PI * 2;
    if (!wheelV) wheelV = new THREE.Vector3();
    spin.updateMatrixWorld(true);
    wheelV.set(Math.cos(a) * 15, Math.sin(a) * 15, 0);
    spin.localToWorld(wheelV);
    // through the cab's window, back toward the shore: the view drifts along
    // the strip, and tips down to the pier from the top
    var up = U.clamp((wheelV.y - 2.5) / 30, 0, 1);
    var yaw = -Math.PI / 2 + R.yaw0 * 0.5 * Math.sin(Math.min(1, gone / (Math.PI * 2)) * Math.PI);
    var pitch = 0.04 + 0.32 * up;
    var ex = wheelV.x - 0.5, ey = wheelV.y + 0.35 + Math.sin(R.t * 1.3) * 0.02, ez = wheelV.z;
    var cam = GAME.cameraObj;
    cam.position.set(ex, ey, ez);
    cam.lookAt(ex + Math.sin(yaw) * Math.cos(pitch) * 10, ey - Math.sin(pitch) * 10, ez + Math.cos(yaw) * Math.cos(pitch) * 10);
  }
  function endWheel() {
    var P = GAME.player, s = wheelStop, done = wheelRide && (GAME.city.wheelSpin.rotation.z - wheelRide.z0) >= Math.PI * 2 - 0.01;
    wheelRide = null;
    if (GAME.hud.cine) GAME.hud.cine(false);
    P.mesh.visible = true;
    if (P.state !== 'alive') return;
    P.pos.set(s.out.x, GAME.city.groundY(s.out.x, s.out.z), s.out.z);
    P.heading = s.heading; P.velY = 0; P.airborne = false; P.moveSpeed = 0;
    GAME.cam.yaw = P.heading; GAME.cam.pitch = 0.25; GAME.cam.x = GAME.cam.y = GAME.cam.z = 0;
    s.armed = false;
    if (GAME.audio.ding) GAME.audio.ding();
    GAME.hud.message(done ? 'Satu putaran selesai. Terima kasih sudah naik bianglala!' : 'Turun dari bianglala.', 2.5);
  }

  // ---------- going in and out ----------
  function enterable(loc) {
    if (!loc || !byId[loc.id]) return false;
    if (loc.kind === 'casino' || byId[loc.id].kind === 'shop' || byId[loc.id].kind === 'pizza_outlet' || byId[loc.id].kind === 'nightclub' || byId[loc.id].kind === 'warkop' || byId[loc.id].kind === 'arcade') return true;
    return loc.kind === 'safehouse' && !!(GAME.shops && GAME.shops.owns(loc.sh.id));
  }
  // true when the mat has been dealt with here — gone in, or turned away.
  // `then` runs once you are through the door.
  function enter(loc, then) {
    var room = byId[loc.id], P = GAME.player;
    if (!room || cur || pending) return false;
    // (a shop can be popped into mid-job, the way its doormat always could)
    if (GAME.missions && GAME.missions.active && room.kind !== 'shop' && room.kind !== 'pizza_outlet' && room.kind !== 'nightclub' && room.kind !== 'warkop' && room.kind !== 'arcade') {
      GAME.hud.message('Jangan sekarang — kamu sedang dalam misi.', 2.2);
      return true;
    }
    if (room.kind === 'casino' && GAME.police.wanted > 0) {
      GAME.hud.message('Penjaga pintu melarangmu masuk saat dikejar polisi!', 3);
      return true;
    }
    var heading = P.heading;
    fadeThen(function () {
      cur = { room: room, loc: loc, door: { x: loc.at.x, y: GAME.city.groundY(loc.at.x, loc.at.z), z: loc.at.z }, heading: heading };
      P.interior = room;
      if (GAME.stopSwim) GAME.stopSwim();
      P.pos.set(room.entry.x, 0, room.entry.z);
      P.heading = 0; P.velY = 0; P.airborne = false; P.moveSpeed = 0; P.mantle = null; P.roofCar = null;

      // Bring Player 2 inside together!
      if (GAME.coop && GAME.coop.active && GAME.coop.p2) {
        var p2 = GAME.coop.p2;
        if (p2.inCar) GAME.coop.exitCarP2();
        p2.pos.set(room.entry.x + 1.2, 0, room.entry.z);
        p2.heading = 0;
        p2.velY = 0;
        p2.airborne = false;
        p2.moveSpeed = 0;
        p2.interior = room;
      }

      GAME.cam.yaw = 0; GAME.cam.pitch = 0.2; GAME.cam.x = 0;
      for (var i = 0; i < room.rings.length; i++) room.rings[i].armed = false;
      GAME.hud.message(room.name + (room.kind === 'home'
        ? (GAME.police.wanted > 0 ? ' — nobody can see you in here. ' + room.where.charAt(0).toUpperCase() + room.where.slice(1) + '.'
          : ' — ' + room.where + '. The mat by the door takes you out.')
        : room.kind === 'shop' ? room.hello + (GAME.police.wanted > 0 && room.shop !== 'bribe' ? ' The law is waiting outside.' : '')
            + (room.shop === 'bank' && GAME.heist && GAME.heist.bankHint ? GAME.heist.bankHint() : '')
          : room.where ? ' — ' + room.where + '.'
            : ' — the wheel is at the back, the bar on the left. The mat by the door takes you out.'), room.shop === 'bank' ? 7 : 4);
      if (room.music && GAME.audio.radio) {
        GAME.audio.radio.start();
        if (GAME.audio.radio.off) GAME.audio.radio.switchStation(1);
        if (!GAME.audio.muted) GAME.audio.radio.setVolume(room.kind === 'nightclub' ? 0.68 : 0.45);
      }
      GAME.applyTimeOfDay(GAME.timeOfDay);   // the room's own light (main.js)
      GAME.track('interior-' + room.id);
      if (room.kind === 'casino' && GAME.lola) GAME.lola.first('casino');
      if (then) then();
    });
    return true;
  }
  function exitRoom() {
    if (!cur) return;
    var P = GAME.player, c = cur;
    fadeThen(function () { leave(c); });
  }
  function leave(c) {
    var P = GAME.player;
    cur = null;
    P.interior = null;
    P.pos.set(c.door.x, GAME.city.groundY(c.door.x, c.door.z), c.door.z);
    P.heading = c.heading + Math.PI;
    P.velY = 0; P.airborne = false; P.moveSpeed = 0;

    // Bring Player 2 outside together!
    if (GAME.coop && GAME.coop.active && GAME.coop.p2) {
      var p2 = GAME.coop.p2;
      p2.interior = null;
      p2.pos.set(c.door.x + 1.2, GAME.city.groundY(c.door.x, c.door.z), c.door.z);
      p2.heading = P.heading;
      p2.velY = 0;
      p2.airborne = false;
    }

    GAME.cam.yaw = P.heading; GAME.cam.x = 0;
    if (c.room.music && GAME.audio.radio) GAME.audio.radio.setVolume(0);
    GAME.applyTimeOfDay(GAME.timeOfDay);
    GAME.hud.setPoiHint('');
  }
  // out without ceremony: a respawn, a teleport, a reload
  function reset() {
    pending = null;
    if (ridingNow || wheelRide) {
      // (out of the lift, or off the wheel, without ceremony too: a teleport
      // mid-ride)
      ridingNow = null; wheelRide = null;
      if (GAME.hud.cine) GAME.hud.cine(false);
      GAME.player.mesh.visible = true;
    }
    if (!cur) return;
    var c = cur;
    cur = null;
    GAME.player.interior = null;
    if (c.room.music && GAME.audio.radio) GAME.audio.radio.setVolume(0);
    GAME.applyTimeOfDay(GAME.timeOfDay);
    GAME.hud.fadeSet(0);
  }
  // the fade runs on game time, so a pause holds it
  function fadeThen(fn) {
    pending = { t: FADE, fn: fn, half: false };
    GAME.hud.fadeSet(1);
  }

  // ---------- inside ----------
  function update(dt) {
    var P = GAME.player;
    if (pending) {
      pending.t -= dt;
      if (pending.t <= 0) {
        var fn = pending.fn;
        pending = null;
        fn();
        GAME.hud.fadeSet(0);
      }
      return;
    }
    if (!cur) { if (!wheelRide) stepLift(dt); stepWheel(dt); stepOutletDoor(dt); return; }
    if (P.state !== 'alive') return;
    var room = cur.room, hint = '', hd = 1e9;
    for (var i = 0; i < room.rings.length; i++) {
      var r = room.rings[i];
      r.mesh.material.opacity = 0.5 + 0.25 * Math.sin(GAME.time * 3 + i);
      var d2 = U.dist2(P.pos.x, P.pos.z, r.x, r.z);
      if (Math.abs(P.pos.y - r.y) > 1.2) d2 = 1e9;     // a mat on the other floor
      // Also check Player 2 proximity to rings
      if (GAME.coop && GAME.coop.active && GAME.coop.p2 && !GAME.coop.p2.dead) {
        var p2Dist = U.dist2(GAME.coop.p2.pos.x, GAME.coop.p2.pos.z, r.x, r.z);
        if (Math.abs(GAME.coop.p2.pos.y - r.y) <= 1.2 && p2Dist < d2) d2 = p2Dist;
      }
      if (d2 > 1.7 * 1.7) r.armed = true;
      if (d2 < 16 && d2 < hd) { hd = d2; hint = r.label; }
      if (r.armed && d2 < 1.0 && !GAME.shopOpen) { r.armed = false; r.act(); return; }
    }
    // watching your race at Gull Downs, what the screen says is the hint
    if (GAME.derby && GAME.derby.holding) hint = GAME.derby.holdHint();
    GAME.hud.setPoiHint(hint);
    var t = GAME.time;
    // Johan dancing animation while hype dance timer is active
    if (playerDanceT > 0 && P.mesh && P.mesh.userData && P.mesh.userData.joints) {
      playerDanceT = Math.max(0, playerDanceT - dt);
      var pj = P.mesh.userData.joints, pb = Math.sin(t * 9.5);
      pj.armL.rotation.x = -2.1 + pb * 0.55;
      pj.armR.rotation.x = -2.1 - pb * 0.55;
      pj.torso.rotation.y = Math.sin(t * 4.75) * 0.25;
      if (pj.legL) pj.legL.rotation.x = pb * 0.22;
      if (pj.legR) pj.legR.rotation.x = -pb * 0.22;
    }
    if (confettiBurstT > 0) confettiBurstT = Math.max(0, confettiBurstT - dt);
    var beatSpeed = confettiBurstT > 0 ? 11.5 : 8.2;
    for (var a = 0; a < room.anim.length; a++) {
      var an = room.anim[a];
      if (an.wheel) an.wheel.rotation.z += dt * 0.35;
      else if (an.ledMat) an.ledMat.opacity = 0.25 + 0.62 * (0.5 + 0.5 * Math.sin(t * beatSpeed * 0.8 + an.phase));
      else if (an.laser) { an.laser.rotation.z = Math.sin(t * 1.8 + an.phase) * 0.55; an.laser.rotation.x = Math.cos(t * 1.4 + an.phase) * 0.4; }
      else if (an.disco) { an.disco.rotation.y += dt * 1.3; an.disco.rotation.x = Math.sin(t * 0.7) * 0.15; }
      else if (an.eqBar) {
        var sc = 0.25 + 0.85 * Math.abs(Math.sin(t * beatSpeed * 0.6 + an.phase) * Math.cos(t * 2.7 + an.phase));
        an.eqBar.scale.y = sc;
        an.eqBar.position.y = an.baseY + sc * 1.1;
      }
      else if (an.clubLight) {
        var ang = t * 1.4 + an.phase;
        an.clubLight.position.x = an.ox + Math.cos(ang) * an.r;
        an.clubLight.position.z = an.oz + Math.sin(ang) * an.r;
        an.clubLight.intensity = (confettiBurstT > 0 ? 3.4 : 2.2) + Math.sin(t * beatSpeed + an.phase) * 0.9;
      }
      else if (an.confetti) {
        var fall = confettiBurstT > 0 ? 2.4 : 0.7;
        an.confetti.position.y -= dt * fall;
        if (an.confetti.position.y < 0.3) an.confetti.position.y = an.hMax;
        an.confetti.position.x = an.cx + Math.sin(t * 2.2 + an.phase) * 0.45;
        an.confetti.rotation.x += dt * 3.5;
        an.confetti.rotation.y += dt * 2.8;
      }
      else if (an.flicker) {
        var fl = 0.82 + 0.28 * Math.sin(t * 14 + an.phase) * Math.cos(t * 7.3);
        an.flicker.scale.y = fl;
        an.flicker.position.y = an.baseY + (fl - 1) * 0.18;
      }
      else if (an.steam) {
        var cy = ((t * 0.55 + an.phase) % 1);
        an.steam.position.set(an.sx + Math.sin(t * 2.4 + an.phase) * 0.12, an.sy + cy * an.hMax, an.sz);
        an.steam.scale.setScalar(0.65 + cy * 1.1);
        an.steam.material.opacity = (1 - cy) * 0.38;
      }
      else if (an.pole) an.pole.rotation.y += dt * 1.6;
      else if (an.turntable) an.turntable.rotation.y += dt * an.rate;
      else if (an.tv) an.tv.material.color.setHSL((t * 0.09) % 1, 0.55, 0.48 + 0.1 * Math.sin(t * 9) * Math.sin(t * 2.3));
      else if (an.blink) an.blink.visible = Math.sin(t * 4 + an.phase) > -0.3;
      else if (an.fig) {
        var j = an.fig.userData.joints, s = Math.sin(t * 1.6 + an.sway * 7);
        if (an.dance) {
          var b1 = Math.sin(t * beatSpeed + an.sway * 3.1);
          var b2 = Math.cos(t * (beatSpeed * 0.5) + an.sway * 2.3);
          an.fig.position.y = (an.baseY || 0) + Math.abs(b1) * (confettiBurstT > 0 ? 0.16 : 0.10);
          j.torso.rotation.y = b2 * 0.34;
          j.torso.rotation.z = b2 * 0.08;
          if (j.head) j.head.rotation.x = Math.sin(t * beatSpeed + an.sway) * 0.16;
          if (an.style === 0) {
            // Hands up club wave
            j.armL.rotation.x = -2.35 + b1 * 0.45;
            j.armR.rotation.x = -2.35 - b1 * 0.45;
          } else if (an.style === 1) {
            // Pumping groove
            j.armL.rotation.x = -1.1 + b1 * 0.65;
            j.armR.rotation.x = -1.1 - b1 * 0.65;
          } else if (an.style === 3) {
            // DJ scratching + hyping crowd
            j.armL.rotation.x = -1.0 + Math.sin(t * 12) * 0.25;
            j.armR.rotation.x = -2.4 + b1 * 0.4;
          } else {
            // Side-to-side sway & clap
            j.armL.rotation.x = -1.5 + b2 * 0.5;
            j.armR.rotation.x = -1.5 + b2 * 0.5;
          }
          if (j.legL) j.legL.rotation.x = b1 * 0.22;
          if (j.legR) j.legR.rotation.x = -b1 * 0.22;
          continue;
        }
        if (an.chat) {
          j.torso.rotation.y = Math.sin(t * 1.3 + an.sway * 4) * 0.16;
          if (j.head) j.head.rotation.x = Math.sin(t * 3.4 + an.sway * 3) * 0.12;
          j.armL.rotation.x = -0.5 + Math.sin(t * 2.6 + an.sway) * 0.28;
          j.armR.rotation.x = -0.4 - Math.sin(t * 2.1 + an.sway) * 0.24;
          continue;
        }
        if (an.fan && GAME.derby && GAME.derby.cheering) {
          // come on, number four!
          var c = Math.sin(t * 9 + an.sway * 5);
          j.armL.rotation.x = -2.5 + c * 0.35; j.armR.rotation.x = -2.6 - c * 0.35;
          an.fig.position.y = Math.max(0, c) * 0.06;
          continue;
        }
        an.fig.position.y = 0;
        // held up (heist.js): hands where everybody can see them — or one
        // going for the alarm under the counter
        var pose = an.fig.userData.pose;
        if (pose) {
          j.armL.rotation.x = pose === 'reach' ? -0.3 : -2.7 + s * 0.06;
          j.armR.rotation.x = pose === 'reach' ? -1.5 : -2.75 - s * 0.06;
          j.torso.rotation.y = 0;
          continue;
        }
        j.armL.rotation.x = s * 0.12; j.armR.rotation.x = -s * 0.1 - 0.2;
        j.torso.rotation.y = s * 0.05;
      }
    }
  }

  // What the camera at (x, z) may not rise past, in here: the room's
  // ceiling — or, downstairs in a house with an upstairs, the underside of
  // that floor whenever you or the camera are under it (above it, the camera
  // would be looking at the top of the floor and not at you). Out in the
  // double-height hall it has the whole height. And upstairs it stays above
  // the floor you stand on.
  function onUpper(room) { return room.slab && GAME.player.pos.y >= room.slab.y - 1.0; }
  function ceiling(x, z) {
    if (!cur) return hallCeiling(x, z);
    var room = cur.room, sl = room.slab;
    if (sl && !onUpper(room) && (GAME.player.pos.z > sl.minZ - 0.6 || z === undefined || z > sl.minZ - 0.6)) return sl.under - 0.3;
    return room.h - 0.3;
  }
  function camFloor(x, z) {
    if (!cur) return hallFloor(x, z);
    if (!onUpper(cur.room)) return null;
    var sl = cur.room.slab;
    return x > sl.minX && x < sl.maxX && z > sl.minZ - 0.3 && z < sl.maxZ ? sl.y + 0.45 : null;
  }

  // ---------- halls ----------
  // A building walked into where it stands, with no fade and no room out in
  // the fog: the Gran Rosa Motors hall (shops.js builds it). Through its
  // glass is the street, because it IS the street. All that is minded here
  // is the roof: under it, the camera stays below the ceiling and the rain
  // stays out; up on it, the camera stays above it.
  // { minX, maxX, minZ, maxZ, under: the ceiling, roof: the top you stand on }
  var halls = [];
  function hallOf(x, z) {
    for (var i = 0; i < halls.length; i++) {
      var h = halls[i];
      if (x > h.minX && x < h.maxX && z > h.minZ && z < h.maxZ) return h;
    }
    return null;
  }
  // under its roof: on the floor, or low enough on the stairs that the
  // ceiling is still over your head
  function underHall() {
    var P = GAME.player, h = halls.length ? hallOf(P.pos.x, P.pos.z) : null;
    return h && P.pos.y < h.under - 1.0 ? h : null;
  }
  function hallCeiling(x, z) {
    var h = underHall();
    if (!h || (x !== undefined && (x <= h.minX || x >= h.maxX || z <= h.minZ || z >= h.maxZ))) return null;
    return h.under - 0.3;
  }
  function hallFloor(x, z) {
    var P = GAME.player, h = halls.length ? hallOf(P.pos.x, P.pos.z) : null;
    if (!h || P.pos.y < h.roof - 0.5 || hallOf(x, z) !== h) return null;
    return h.roof + 0.45;
  }

  return {
    build: build, update: update, enter: enter, enterable: enterable, reset: reset, ceiling: ceiling, camFloor: camFloor,
    addHall: function (h) { halls.push(h); return h; },
    // turn to the casino's big screen, for a race you have money on (derby.js)
    faceScreen: function () {
      var sc = cur && cur.room.screen, P = GAME.player;
      if (!sc) return;
      P.heading = Math.atan2(sc.x - P.pos.x, sc.z - P.pos.z);
      P.moveSpeed = 0;
      GAME.cam.yaw = P.heading; GAME.cam.pitch = 0.08;
    },
    // under a roof, indoors or in a hall: no rain falls here
    sheltered: function () { return !!GAME.player.interior || !!underHall(); },
    hall: function () { return hallOf(GAME.player.pos.x, GAME.player.pos.z); },
    get current() { return cur ? cur.room : null; },
    get door() { return cur ? cur.door : null; },
    get loc() { return cur ? cur.loc : null; },
    get busy() { return !!pending || !!ridingNow || !!wheelRide; },
    riding: function () { return !!ridingNow || !!wheelRide; },
    // headless: the wheel's boarding ring, whether you are on it, a ticket
    wheelStop: function () { return wheelStop; },
    get onWheel() { return !!wheelRide; },
    WHEEL_PRICE: WHEEL_PRICE,
    leave: exitRoom,
    // headless: the two lift stops
    lift: function () { return lift; },
    liftDoors: function () { return doorOpen; },
    rooms: function () { return ROOMS; },
    venueBlips: function () {
      return CUSTOM_VENUES.map(function (v) {
        return { id: v.id, name: v.name, label: v.label, color: v.color, x: v.doorX, z: v.doorZ };
      });
    },
    bar: BAR,
    triggerClubParty: function () { confettiBurstT = 10.0; playerDanceT = 3.2; }
  };
})();
