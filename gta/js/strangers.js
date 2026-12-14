// Strangers with a favour to ask. Six people round the mainland, each where
// you can find them — a ? over their head, and on the radar once you are
// near — with one odd job apiece: a salesman late for a plane, a wife who
// wants a car followed, a kid whose bike has been taken, an old lady's lost
// dog, a crew whose driver never showed, and a nervous man with a date.
// And six more on Isla Verde, once the bridges are open — a photographer, an
// astronomer, the ice cream factory, a fisherman's lost brother, a film star
// with a photographer on her tail, and a man owed money down at the port.
//
// Walk up (or pull up) and they ask — face to face, the way Lola's jobs
// open (scenes.js). A favour runs like a job: a title, an objective, a route
// on the map; X twice walks away from it. Done is done — they thank you,
// face to face again, and go about their business: out of your car and off
// up the street, through the door they were making for, or away on what you
// brought back. Nobody blinks out of the street in front of you. Lola keeps
// the tally.
GAME.strangers = (function () {
  var NEAR_R = 120, KEEP_R = 170, TALK_R = 4.5, CAR_TALK_R = 8;
  var people = null;        // { def, at, ped, mark, asked }
  var job = null;           // the favour under way
  var routeT = 0, route = null, ring = null, abandonAsk = 0;
  var leavers = [];         // a dog at its owner's heel, or running off
  // (the regression suite stands them down, the way it pins the CITY knob)
  var enabled = true;

  function P() { return GAME.player; }
  function prefs() { GAME.prefs = GAME.prefs || {}; return GAME.prefs; }
  function done(id) { var s = prefs().strangers || {}; return !!s[id]; }
  function doneCount() { var n = 0; for (var i = 0; i < DEFS.length; i++) if (done(DEFS[i].id)) n++; return n; }
  // the island's six are there once the bridges are
  function avail(d) { return !d.isla || !!(GAME.isla && GAME.isla.isOpen()); }
  function reachable() { var n = 0; for (var i = 0; i < DEFS.length; i++) if (avail(DEFS[i])) n++; return n; }
  function onIsla(x, z) { return !!(GAME.isla && GAME.isla.contains(x, z)); }
  function say(t, s) { GAME.hud.message(t, s || 3.5); }
  function dist(a, x, z) { return Math.sqrt(U.dist2(a.x, a.z, x, z)); }
  function land(car) { return !!car && !car.dead && !car.spec.boat && !car.spec.heli && !car.spec.plane; }
  function inLand() { var p = P(); return p.inCar && land(p.car) ? p.car : null; }

  // ---------- places ----------
  // A pavement spot near (x, z): off the nearest road, clear of anything solid.
  function pavement(x, z) {
    var C = GAME.city, rp = C.nearestRoadPoint(x, z);
    // a corner first: if this stretch is a crossing, step along the road
    // until it is not
    for (var w = 0; w < 6; w++) {
      var tryAt = pavementAt(rp);
      if (tryAt) return tryAt;
      var hh = roadHeading(rp);
      rp = C.nearestRoadPoint(rp.x + Math.sin(hh) * 14, rp.z + Math.cos(hh) * 14);
    }
    var h0 = roadHeading(rp);
    return { x: rp.x + Math.cos(h0) * 7.8, z: rp.z - Math.sin(h0) * 7.8 };
  }
  function pavementAt(rp) {
    var C = GAME.city;
    var h = rp.axis === 'z' ? 0 : rp.axis === 'x' ? Math.PI / 2 : rp.heading || 0;
    var sx = Math.cos(h), sz = -Math.sin(h);
    var sides = [1, -1], offs = [7.8, 8.6, 7];
    for (var i = 0; i < 2; i++) for (var k = 0; k < offs.length; k++) {
      var px = rp.x + sx * offs[k] * sides[i], pz = rp.z + sz * offs[k] * sides[i];
      if (C.isInWater(px, pz) || C.inAirport(px, pz)) continue;
      // (off every road, not only this one: a corner has a cross street)
      var rq = C.nearestRoadPoint(px, pz);
      if (U.dist2(rq.x, rq.z, px, pz) < 6.6 * 6.6) continue;
      var r = GAME.resolveCircle(px, pz, 0.5);
      if (Math.abs(r.x - px) + Math.abs(r.z - pz) < 0.05) return { x: px, z: pz };
    }
    return null;
  }
  // a road point some way off, on the mainland, for a job to send you to
  function roadAway(from, r0, r1) {
    var C = GAME.city;
    for (var t = 0; t < 30; t++) {
      var a = Math.random() * Math.PI * 2, r = U.randRange(Math.random, r0, r1);
      var rp = C.nearestRoadPoint(from.x + Math.cos(a) * r, from.z + Math.sin(a) * r);
      if (!rp || rp.kind === 'local' || C.isInWater(rp.x, rp.z) || C.inAirport(rp.x, rp.z)) continue;
      // (on the same island as wherever it is from)
      if (onIsla(rp.x, rp.z) !== onIsla(from.x, from.z)) continue;
      var d = dist(from, rp.x, rp.z);
      if (d < r0 * 0.75 || d > r1 * 1.25) continue;
      return rp;
    }
    return null;
  }
  function roadHeading(rp) { return rp.axis === 'net' ? rp.heading : rp.axis === 'z' ? 0 : Math.PI / 2; }

  // ---------- the six ----------
  var LOOK = {
    ray: { shirt: 0xf0f0e8, pants: 0x2a2a34, skin: 0xeac8a8, hair: 'crew', hairCol: 0x5a3c22 },
    dani: { shirt: 0xf7a8c4, pants: 0xd8d0c0, skin: 0xc89878, hair: 'ponytail', hairCol: 0x1c1a18 },
    tito: { shirt: 0x9fe8d8, pants: 0x3a4a68, skin: 0x8a6848, hair: 'afro', hairCol: 0x1c1a18 },
    rosa: { shirt: 0x8a6ae8, pants: 0x684a3a, skin: 0xf0d8c0, hair: 'pompadour', hairCol: 0x8a8a90 },
    vince: { shirt: 0x2a2a34, pants: 0x2a2a34, skin: 0xeac8a8, hair: 'flattop', hairCol: 0x2e2018 },
    marco: { shirt: 0xf9d99a, pants: 0x3a4a68, skin: 0x6a4c34, hair: 'pompadour', hairCol: 0x1c1a18 },
    nina: { shirt: 0x60c890, pants: 0xd8d0c0, skin: 0xeac8a8, hair: 'ponytail', hairCol: 0xd8b86a },
    sal: { shirt: 0xf0f0e8, pants: 0x684a3a, skin: 0xc89878, hair: 'crew', hairCol: 0x8a8a90 },
    cookie: { shirt: 0xf7a8c4, pants: 0xf0f0e8, skin: 0x8a6848, hair: 'afro', hairCol: 0x2e2018 },
    gus: { shirt: 0x8fd0f0, pants: 0x3a4a68, skin: 0x6a4c34, hair: 'crew', hairCol: 0x1c1a18 },
    lupe: { shirt: 0xe86a8a, pants: 0x2a2a34, skin: 0xc89878, hair: 'ponytail', hairCol: 0x1c1a18 },
    walt: { shirt: 0x9fe8d8, pants: 0x684a3a, skin: 0xf0d8c0, hair: 'flattop', hairCol: 0x8a8a90 }
  };
  // The body is the portrait. Each stranger was drawn twice — a portrait for
  // the talking-head card (cast.js) and a body for the street and the scenes
  // (above) — and the two had drifted: Marco and Nina, Cookie and Gus wore
  // each other's skin, and a stranger asked you a favour in one tone and
  // thanked you on the phone in another. Skin, hair colour and shirt now come
  // from the portrait; the style is the nearest the street has.
  var HAIR3D = { short: 'crew', slick: 'crew', pomp: 'pompadour', bob: 'ponytail', cap: 'afro', bun: 'pompadour',
    mullet: 'mullet', curly: 'afro', bald: 'buzz', paper: 'crew', beanie: 'crew', long: 'ponytail', big: 'afro' };
  function hexOf(c) { return typeof c === 'string' ? parseInt(c.replace('#', ''), 16) : c; }
  (function matchPortraits() {
    if (!GAME.cast || !GAME.cast.face) return;
    for (var id in LOOK) {
      var f = GAME.cast.face(id), L = LOOK[id];
      if (!f) continue;
      L.skin = hexOf(f.skin);
      if (f.hairCol) L.hairCol = hexOf(f.hairCol);
      if (f.col) L.shirt = hexOf(f.col);
      if (HAIR3D[f.hair]) L.hair = HAIR3D[f.hair];
    }
  })();
  var DEFS = [
    { id: 'ray', who: 'RAY', title: 'KEJAR PESAWAT', pay: 400, where: [262, -40],
      ask: 'Penerbanganku berangkat beberapa menit lagi dan taksi tak kunjung datang. Tolong antar ke bandara! Ada imbalan pantas untukmu.',
      begin: rayBegin, step: rayStep },
    { id: 'dani', who: 'DANI', title: 'IKUTI MOBIL ITU', pay: 350, where: [60, -205],
      ask: 'Suamiku bilang lembur kerja. Itu mobilnya — yang warna putih. Ikuti dia dari belakang, dan demi Tuhan jangan sampai dia melihatmu!',
      begin: daniBegin, step: daniStep },
    { id: 'tito', who: 'TITO', title: 'SEPEDA DICURI', pay: 300, where: [-250, 150],
      ask: 'Ada maling baru saja bawa kabur sepedaku — yang warna merah itu! Kejar dan rebut kembali, tolong!',
      begin: titoBegin, step: titoStep },
    { id: 'rosa', who: 'NENEK ALBESCU', title: 'CARI BISCUIT', pay: 200, where: [-150, -300],
      ask: 'Pernah lihat anjingku si Biscuit? Anjing cokelat kecil segini. Dia lepas dari tali dan kabur. Tolong carikan, dia ramah pada siapa saja.',
      begin: rosaBegin, step: rosaStep },
    { id: 'vince', who: 'VINCE', title: 'SOPIR KABUR', pay: 1200, where: [150, 250],
      ask: 'Sopir kami tidak muncul, padahal rencana rampok jalan terus. Bank ada di tikungan depan. Tunggu di luar dengan mesin menyala, lalu bawa kami kabur!',
      begin: vinceBegin, step: vinceStep },
    { id: 'marco', who: 'MARCO', title: 'KENCAN MEWAH', pay: 500, where: [340, 160],
      ask: 'Aku ada kencan dengan wanita impianku tapi mobilku masuk bengkel. Tolong jemput dia dengan mobil berkelas — limosin atau mobil sport — lalu antar ke kasino. Setirlah dengan mulus.',
      begin: marcoBegin, step: marcoStep },
    // Isla Verde, once the bridges are open: placed off its own landmarks
    { id: 'nina', who: 'NINA', title: 'FOTO MERCUSUAR', pay: 450, isla: true, near: function (I) { return [I.lighthouse.x - 70, I.lighthouse.z - 40]; },
      ask: 'Aku dapat tugas majalah wisata dan kameraku mendadak rusak. Kamu bawa kamera? Tolong potret mercusuar utuh. Aku beli fotomu dengan harga pantas.',
      begin: ninaBegin, step: ninaStep },
    { id: 'sal', who: 'SAL', title: 'PENELITI BINTANG', pay: 500, isla: true, near: function (I) { return [I.police.x + 30, I.police.z + 40]; },
      ask: 'Empat puluh tahun aku menunggu komet ini dan busku malah mogok. Antar aku ke observatorium di bukit — kometnya mulai terbenam. Tolong!',
      begin: salBegin, step: salStep },
    { id: 'cookie', who: 'COOKIE', title: 'ES MELELEH', pay: 400, isla: true, near: function (I) { return [I.factory.x - 40, I.factory.z - 30]; },
      ask: 'Mobil pendinginku mogok dan ada pantai penuh anak-anak menunggu es krim ini. Antar ke teluk sebelum meleleh — dan bawa pelan-pelan, esnya rapuh.',
      begin: cookieBegin, step: cookieStep },
    { id: 'gus', who: 'GUS', title: 'ORANG TEROMBANG-AMBING', pay: 550, isla: true, near: function (I) { return [I.marina.x + 10, I.marina.z - 45]; },
      ask: 'Adikku bawa perahu kecil ke laut tapi mesinnya mati — dia terombang-ambing di selat. Tolong ambil kapal di dermaga dan jemput dia kemari!',
      begin: gusBegin, step: gusStep },
    { id: 'lupe', who: 'LUPE', title: 'JANGAN DIFOTO', pay: 600, isla: true, near: function (I) { return [I.hospital.x - 40, I.hospital.z + 30]; },
      ask: 'Jangan menoleh — orang dengan kamera itu membuntutiku sejak dari marina. Antar aku kabur dan hilangkan jejak fotografer paparazzi itu.',
      begin: lupeBegin, step: lupeStep },
    { id: 'walt', who: 'WALT', title: 'TAGIH UTANG', pay: 450, isla: true, near: function (I) { return [I.container.x - 20, I.container.z + 55]; },
      ask: 'Orang di depo kontainer berutang padaku sejak musim semi. Dia bakal kabur kalau melihatmu datang. Bawa kembali uang tagihanku.',
      begin: waltBegin, step: waltStep }
  ];
  function def(id) { for (var i = 0; i < DEFS.length; i++) if (DEFS[i].id === id) return DEFS[i]; return null; }

  // Marco's date, and the two Vince brought along
  var GINA = { shirt: 0xe86a8a, pants: 0x2a2a34, skin: 0xc89878, hair: 'ponytail', hairCol: 0xa8482a };
  var CREW = [{ shirt: 0x3a3a46, pants: 0x2a2a34, skin: 0xc89878, hair: 'crew', hairCol: 0x1c1a18 },
    { shirt: 0x4a3a2a, pants: 0x2a2a34, skin: 0x8a6848, hair: 'mullet', hairCol: 0x2e2018 }];
  // the two who are nowhere near you when it is done: they ring
  var PHONE = { dani: true, nina: true };
  // what they say when it is done
  var THANKS = {
    ray: function () { return [['ray', 'Sampai di bandara tepat waktu! Luar biasa!'], ['you', 'Cepat lari ke gerbang boarding.'], ['ray', 'Terima kasih tumpangannya. Dan gaya menyetirmu — jangan pernah berubah!']]; },
    dani: function (j, line) {
      return /motel/i.test(line || '')
        ? [['dani', 'Jadi? Ke mana dia pergi?'], ['you', 'Ke motel di pinggir jalan raya.'], ['dani', 'Sudah kuduga pasti ke motel. ... Terima kasih banyak. Kutransfer uangmu sekarang.']]
        : [['dani', 'Jadi? Ke mana dia pergi?'], ['you', 'Cuma muter-muter keliling kota. Nggak ke mana-mana.'], ['dani', 'Nggak ke mana-mana? Fiuh — syukurlah. Kutransfer uangmu sekarang.']];
    },
    tito: function () { return [['tito', 'Sepedaku! Tanpa lecet sama sekali.'], ['you', 'Maling itu kapok nggak bakal mencuri lagi.'], ['tito', 'Kamu penyelamatku, kawan. Ini imbalanmu — dan aku mau beli gembok yang lebih tebal.']]; },
    rosa: function () { return [['rosa', 'Biscuit! Ya ampun anak nakal, kamu bikin cemas saja.'], ['rosa', 'Terima kasih banyak, nak. Tanpa bantuanmu dia mungkin sudah hilang sampai ke pelabuhan. Ini hadiahnya.']]; },
    vince: function () { return [['vince', 'Bersih tanpa jejak. Cara menyetirmu mantap seperti terlahir di balik kemudi.'], ['you', 'Yang penting jangan ajak aku merampok lagi.'], ['vince', 'Ini bagianmu. Jumpa lagi tahun depan?']]; },
    marco: function () { return [['marco', 'Itu dia! Gina, kamu kelihatan sangat memukau.'], ['marco', 'Dan buatmu: tepat waktu dan mobil mulus. Aku berutang budi padamu, kawan.']]; },
    nina: function () { return [['nina', 'Bagus sekali fotonya — mercusuar utuh dengan pencahayaan sempurna.'], ['nina', 'Ini pasti jadi sampul majalah! Ini bayaranmu. Kapan-kapan mampir ke kantorku.']]; },
    sal: function () { return [['sal', 'Lihat — kometnya tepat di atas bukit! 40 tahun penantian.'], ['you', 'Komet yang indah.'], ['sal', 'Terima kasih banyak sahabatku. Terima kasih!']]; },
    cookie: function () { return [['cookie', 'Masih beku sempurna! Dengar anak-anak bersorak gembira.'], ['cookie', 'Kamu pahlawan mereka hari ini. Ini bayaranmu — plus es krim gratis dariku!']]; },
    gus: function () { return [['gus', 'Kamu berhasil membawanya kembali! Basah kuyup dan tersenyum konyol.'], ['gus', 'Terima kasih banyak. Mulai sekarang kunci perahu kupegang sendiri!']]; },
    lupe: function () { return [['lupe', 'Paparazzi hilang tanpa dapat satu foto pun. Kamu hebat sekali.'], ['lupe', 'Ini uang lelah untukmu. Dan kalau ada yang tanya — kamu tidak pernah melihatku.']]; },
    walt: function () { return [['walt', 'Uangnya utuh? Coba kuhitung... ya utuh semua!'], ['walt', 'Sudah lama kuincar orang itu. Ini bagianmu plus bonus!']]; }
  };
  // and then they go about their business
  var AFTER = {
    ray: function (j) {
      var car = inLand() || j.car, r = car && outOf(car, LOOK.ray, 1, 0);
      if (r) goIn(r, GATE.x, GATE.z + 12, 8);
    },
    sal: function (j) {
      var car = inLand() || j.car, r = car && outOf(car, LOOK.sal, 1, 0), O = GAME.city.islaPois.observatory;
      if (r) goIn(r, O.x, O.z, 14);
    },
    cookie: function (j) {
      var car = inLand() || j.car, r = car && outOf(car, LOOK.cookie, 1, 0), V = GAME.city.islaPois.cove;
      if (r) goIn(r, V.x, V.z, 12);
    },
    lupe: function (j) { var car = inLand() || j.car; if (car) walkOff(outOf(car, LOOK.lupe, 1, 0)); },
    vince: function (j) {
      var car = inLand() || j.car;
      if (car) [LOOK.vince, CREW[0], CREW[1]].forEach(function (lk, i) { walkOff(outOf(car, lk, i % 2 ? -1 : 1, i)); });
    },
    // Gina out of the car, Marco waiting for her at the foot of the pier,
    // and up it to the casino together
    marco: function (j) {
      var car = inLand() || j.car, g = car && outOf(car, GINA, 1, 0);
      var spot = pavement(CASINO.x, CASINO.z + 4), m = GAME.peds.spawnPed(spot.x, spot.z, { look: LOOK.marco });
      var door = { x: 452, z: 255.3 };
      if (g) goIn(g, door.x, door.z, 40);
      if (m) goIn(m, door.x, door.z + 1.2, 40);
      // (the Marco back on his corner, if nobody can see him go)
      var w = j.who;
      if (w.ped && !GAME.inPlainView(w.ped.pos.x, w.ped.pos.y + 1, w.ped.pos.z)) takeIn(w);
    },
    // Tito takes his bike back and rides off on it; you are on your feet
    tito: function (j) {
      var b = j.bike, P0 = P();
      if (!b || b.gone || b.dead) return;
      if (P0.inCar && P0.car === b) GAME.exitCar();
      j.bits = j.bits.filter(function (x) { return x.o !== b; });
      takeIn(j.who);
      b.mission = false; b.outlaw = false; b.speed = 0;
      GAME.vehicles.seatOccupant(b, LOOK.tito);
      b.ai = { mode: 'traffic', desired: 12, laneX: 0, laneZ: 0 };
    },
    // Mrs. Albescu walks off with Biscuit at her heel
    rosa: function (j) {
      if (!j.dog) return;
      j.bits = j.bits.filter(function (x) { return x.o !== j.dog; });
      var w = j.who, owner = w.ped;
      if (owner) { release(w); leavers.push({ mesh: j.dog, follow: owner }); }
      else leavers.push({ mesh: j.dog, flee: true });
    },
    // his brother out of your boat and onto the quay beside him
    gus: function (j) {
      var at = j.who.at, s = pavement(at.x + 1.5, at.z + 1.5);
      var bro = GAME.peds.spawnPed(s.x, s.z, { look: { shirt: 0xf0f0e8, pants: 0x3a4a68, skin: 0x6a4c34, hair: 'crew', hairCol: 0x1c1a18 } });
      walkOff(bro);
    }
  };

  // ---------- the people on the pavement ----------
  function setup() {
    var I = GAME.city.islaPois;
    people = DEFS.filter(function (d) { return !d.isla || I; }).map(function (d) {
      var w = d.isla ? d.near(I) : d.where;
      return { def: d, at: pavement(w[0], w[1]), ped: null, mark: null, asked: false };
    });
  }
  var markGeo = null, markMat = null;
  function markMesh() {
    if (!markGeo) {
      markGeo = new THREE.OctahedronGeometry(0.32, 0); markGeo.userData.shared = true;
      markMat = new THREE.MeshBasicMaterial({ color: 0xc86bff }); markMat.userData.shared = true;
    }
    var m = new THREE.Mesh(markGeo, markMat);
    GAME.scene.add(m);
    return m;
  }
  function putOut(p) {
    var ped = GAME.peds.spawnPed(p.at.x, p.at.z, { look: LOOK[p.def.id] });
    if (!ped) return;
    ped.jobPed = true; ped.state = 'wait'; ped.speed = 0; ped.stranger = p.def.id;
    p.ped = ped; p.mark = markMesh();
  }
  function takeIn(p) {
    if (p.ped && !p.ped.gone && !p.ped.dead) GAME.peds.removePed(p.ped);
    p.ped = null;
    if (p.mark) { GAME.scene.remove(p.mark); p.mark = null; }
  }
  function tend(dt) {
    var f = GAME.focus();
    for (var i = 0; i < people.length; i++) {
      var p = people[i], d2 = U.dist2(p.at.x, p.at.z, f.x, f.z);
      var gone = done(p.def.id) || !avail(p.def) || (job && job.def === p.def && job.away);
      // killed (or cleared away): the spot stays empty until you have left
      // it, not refilled the next frame beside the body — a copy of somebody
      // you just shot getting up off the pavement
      if (p.ped && (p.ped.dead || p.ped.gone)) { if (p.mark) { GAME.scene.remove(p.mark); p.mark = null; } p.ped = null; p.hold = true; }
      // (someone who got out of your car on a favour that went wrong is
      // walking off up the street: not back on their spot until you have gone)
      if (p.hold && d2 > KEEP_R * KEEP_R) p.hold = false;
      if (!p.ped && !gone && !p.hold && d2 < NEAR_R * NEAR_R) putOut(p);
      else if (p.ped && (gone || d2 > KEEP_R * KEEP_R)) {
        // done, and stood there in front of you: off about their business on
        // foot, not out of the world
        if (done(p.def.id) && d2 < KEEP_R * KEEP_R) release(p); else takeIn(p);
      }
      if (p.ped && p.mark) {
        p.mark.visible = !job && !GAME.onJob();
        p.mark.position.set(p.ped.pos.x, p.ped.pos.y + 2.5 + Math.sin(GAME.time * 3 + i) * 0.12, p.ped.pos.z);
        p.mark.rotation.y += dt * 1.6;
        // and they face whoever is coming up to them
        if (d2 < 30 * 30) {
          p.ped.heading = Math.atan2(f.x - p.ped.pos.x, f.z - p.ped.pos.z);
          p.ped.mesh.rotation.y = p.ped.heading;
        }
      }
      if (p.asked && d2 > 14 * 14) p.asked = false;
    }
  }
  // close enough, at the right pace, with nothing else going on: they ask
  function canAsk() {
    var p = P(), M = GAME.missions;
    if (job || p.state !== 'alive' || p.interior || p.swimming || GAME.lolaOpen || GAME.shopOpen || GAME.mapOpen) return false;
    if (M && M.active) return false;
    if (GAME.heist && GAME.heist.busy) return false;
    if (GAME.police.wanted > 0) return false;
    if (GAME.guide && GAME.guide.step) return false;
    if (p.inCar && (!land(p.car) || Math.abs(p.car.speed) > 2.5)) return false;
    return true;
  }
  function listen() {
    if (!canAsk()) return;
    var p = P(), at = p.inCar ? p.car.pos : p.pos, r = p.inCar ? CAR_TALK_R : TALK_R;
    for (var i = 0; i < people.length; i++) {
      var q = people[i];
      if (!q.ped || q.asked || done(q.def.id) || !avail(q.def)) continue;
      if (dist(q.ped.pos, at.x, at.z) > r) continue;
      q.asked = true;
      ask(q);
      return;
    }
  }
  function ask(q) {
    var d = q.def;
    face(d.id, q.ped ? spotSet(q.ped.pos.x, q.ped.pos.z) : 'here', pitch(d), function () { offer(q); }, [q.ped, q.mark]);
  }
  function offer(q) {
    var d = q.def;
    if (job || !canAsk()) return;
    GAME.lola.offer({
      from: '🗣 ' + d.who,
      face: d.id,
      say: d.ask,
      top: true,
      escSays: 'untuk lewat',
      list: [
        { label: '✓ SAYA BANTU', fn: function () { GAME.lola.close(); begin(q); } },
        { label: '✗ JANGAN SEKARANG', fn: function () { GAME.lola.close(); } }
      ]
    });
  }

  // ---------- a favour under way ----------
  function begin(q) {
    var d = q.def;
    job = { def: d, who: q, t: 0, phase: '', target: null, timer: null, away: false, bits: [] };
    GAME.hud.missionStart(d.title, '', false, 'WARGA WAGIR');
    GAME.audio.pickup();
    if (GAME.track) GAME.track('stranger-started');
    d.begin(job);
  }
  function objective(t) { if (job) { job.obj = t; GAME.hud.missionObjective(t); } }
  function target(x, z) {
    if (!job) return;
    if (x === null) { job.target = null; route = null; if (ring) ring.visible = false; return; }
    job.target = [x, z]; routeT = 0;
  }
  function tidy() {
    if (!job) return;
    for (var i = 0; i < job.bits.length; i++) {
      var b = job.bits[i];
      if (b.kind === 'car' && !b.o.gone) {
        // back to being nobody's business: traffic, or towed away
        b.o.mission = false; b.o.outlaw = false;
        if (b.o.ai && b.o.occupied === 'ai') { b.o.ai = { mode: 'traffic', desired: 11, laneX: 0, laneZ: 0 }; }
      } else if (b.kind === 'mesh') leavers.push({ mesh: b.o, flee: true });
      else if (b.kind === 'ped') walkOff(b.o);
    }
    GAME.hud.missionEnd();
    target(null);
    job = null;
  }
  function win(line) {
    var j = job, d = j.def;
    if (j.ending) return;
    j.ending = true;
    target(null);
    GAME.hud.missionTimer && GAME.hud.missionTimer(null);
    var set = PHONE[d.id] ? null : d.id === 'gus' ? spotSet(j.who.at.x, j.who.at.z) : 'here';
    var ls = THANKS[d.id] ? THANKS[d.id](j, line) : [[d.id, 'Thank you.']];
    face(d.id, set, ls, function () { paid(j, line); }, PHONE[d.id] ? [] : [j.who.ped, j.who.mark]);
  }
  function paid(j, line) {
    if (job !== j) return;
    if (AFTER[j.def.id]) AFTER[j.def.id](j);
    var d = job.def, s = prefs();
    s.strangers = s.strangers || {};
    s.strangers[d.id] = true;
    GAME.addCash(d.pay);
    GAME.audio.sting('win');
    if (GAME.haptics && GAME.haptics.win) GAME.haptics.win();
    say('BANTUAN SELESAI — ' + d.title + '  +Rp ' + d.pay + (line ? '  ·  ' + line : '') + '  ·  warga ' + doneCount() + ' dari ' + reachable(), 5);
    if (GAME.track) GAME.track('stranger-done');
    GAME.save();
    tidy();
    // every one of them, both islands: the papers have heard about you
    if (doneCount() === DEFS.length && GAME.herald) GAME.herald.front('samaritan');
  }
  function fail(reason) {
    var j = job, car = (P().inCar && P().car) || (j.car && !j.car.gone ? j.car : null);
    // anyone sat in your car is out of it and off up the street, and not
    // back on their spot until you have gone
    if (car && !car.dead && dist(car.pos, GAME.focus().x, GAME.focus().z) < 30) {
      if (j.away) (j.def.id === 'vince' ? [LOOK.vince, CREW[0], CREW[1]] : [LOOK[j.def.id]]).forEach(function (lk, i) { walkOff(outOf(car, lk, i % 2 ? -1 : 1, i)); });
      if (j.def.id === 'marco' && j.phase === 'drive') walkOff(outOf(car, GINA, 1, 0));
    }
    if (j.away) j.who.hold = true;
    GAME.audio.sting('wasted');
    say('BANTUAN WARGA GAGAL — ' + reason + '  ·  kamu bisa mengulanginya nanti', 4);
    var q = job.who;
    tidy();
    if (q) q.asked = true;   // (not again until you have walked off and come back)
  }
  function abandon() {
    if (!job) return false;
    abandonAsk = 0;
    fail('kamu membatalkan bantuan ini');
    return true;
  }

  // what the way there looks like on the map, along the streets
  function stepRoute(dt) {
    if (!job || !job.target) return;
    routeT -= dt;
    if (routeT > 0) return;
    routeT = 1;
    var f = GAME.focus(), t = job.target;
    var nodes = GAME.nav.roadPath(f.x, f.z, t[0], t[1]), pts = [];
    for (var i = 0; i < nodes.length; i++) pts.push([nodes[i].x, nodes[i].z]);
    pts.push([t[0], t[1]]);
    route = pts;
    if (!ring) {
      ring = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 6, 20, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xc86bff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
      GAME.scene.add(ring);
    }
    ring.visible = true;
    ring.position.set(t[0], GAME.city.groundY(t[0], t[1]) + 3, t[1]);
  }

  // ---------- a ride against the clock (RAY, SAL, COOKIE) ----------
  // Into a car near them; then wherever it is, before time runs out. A clock
  // fitted to the drive (the route, at a fair lick, and some to spare), and
  // — for anything fragile — a limit on what the car can take on the way.
  function ferryBegin(j, o) {
    j.ferry = o;
    j.phase = 'car';
    objective(inLand() ? o.needCar.replace(/^(Cari mobil — |Get a car — )/, '') : o.needCar);
  }
  function ferryAboard(j) {
    var o = j.ferry, to = o.to();
    takeIn(j.who); j.away = true;
    say(o.aboard, 3);
    var f = GAME.focus(), nodes = GAME.nav.roadPath(f.x, f.z, to.x, to.z), len = 0;
    for (var i = 1; i < nodes.length; i++) len += Math.sqrt(U.dist2(nodes[i].x, nodes[i].z, nodes[i - 1].x, nodes[i - 1].z));
    j.timer = Math.max(70, Math.round(len / (o.pace || 13) + 30));
    j.to = to; j.phase = 'drive'; j.car = inLand(); j.hp0 = j.car.hp;
    objective(o.go);
    target(to.x, to.z);
  }
  function ferryStep(j, dt) {
    var car = inLand(), o = j.ferry;
    if (j.phase === 'car') {
      if (boardNear(car, j.who.ped)) boardStart(j, [j.who.ped], car, o.walk || 3.6, ferryAboard);
      else if (car && !j.who.ped && dist(car.pos, j.who.at.x, j.who.at.z) < 30) ferryAboard(j);   // (nobody there to walk)
      else target(j.who.at.x, j.who.at.z);
      return;
    }
    j.timer -= dt;
    GAME.hud.missionTimer(j.timer, true);
    if (!car) { j.outT = (j.outT || 0) + dt; if (j.outT > 6) return fail(o.left); }
    else j.outT = 0;
    if (P().car && P().car.dead) return fail(o.wreck);
    if (o.fragile && j.car && j.car.hp < j.hp0 - j.car.spec.hp * o.fragile) return fail(o.broke);
    if (j.timer <= 0) return fail(o.late);
    if (car && dist(car.pos, j.to.x, j.to.z) < 14) win(o.there);
  }

  // RAY: the airport
  var GATE = { x: -160, z: 396 };
  function rayBegin(j) {
    ferryBegin(j, { to: function () { return GATE; },
      needCar: 'Cari mobil — Ray akan ikut denganmu.',
      aboard: 'Ray masuk sambil membawa koper sampelnya. "Ke bandara — tancap gas!"',
      go: 'Antar Ray ke gerbang bandara sebelum pesawatnya lepas landas.',
      left: 'Ray naik taksi lain.', wreck: 'Ray menolak naik mobil rusak bersamamu lagi.',
      late: 'Dia ketinggalan pesawat.', there: 'Ray berlari kencang menuju gerbang boarding!' });
  }
  function rayStep(j, dt) { ferryStep(j, dt); }

  // SAL: the observatory, up the hill, before the comet sets
  function obsGate() { var O = GAME.city.islaPois.observatory, rp = GAME.city.nearestRoadPoint(O.x, O.z); return { x: rp.x, z: rp.z }; }
  function salBegin(j) {
    ferryBegin(j, { to: obsGate, pace: 11,
      needCar: 'Cari mobil — Sal akan ikut naik ke bukit bersamamu.',
      aboard: 'Sal masuk membawa tas teleskopnya. "Naik! Cepat naik ke bukit!"',
      go: 'Bawa Sal ke observatorium sebelum kometnya terbenam.',
      left: 'Sal menumpang truk petani.', wreck: 'Sal berjalan kaki. "Empat puluh tahun. Aku bisa tunggu yang berikutnya."',
      late: 'Komet telah terbenam di balik ufuk.', there: 'Sal langsung melesat masuk ke observatorium. "Terima kasih, terima kasih!"' });
  }
  function salStep(j, dt) { ferryStep(j, dt); }

  // COOKIE: a cooler of ice cream to the cove, against the melt, and gently
  function coveKiosk() { var V = GAME.city.islaPois.cove, rp = GAME.city.nearestRoadPoint(V.x, V.z); return { x: rp.x, z: rp.z }; }
  function cookieBegin(j) {
    ferryBegin(j, { to: coveKiosk, pace: 12, fragile: 0.2,
      needCar: 'Cari mobil — Cookie akan memuat boks es pendingin.',
      aboard: 'Cookie menata boks pendingin di mobil. "Setir dengan tenang. Esnya perlahan meleleh."',
      go: 'Antar es krim ke teluk pantai sebelum mencair — jangan sampai terbentur keras.',
      left: 'Cookie menumpang truk buah.', wreck: 'Boks es hancur berantakan di jalan.',
      broke: 'Kamu menabrak terlalu keras. Es krimnya sudah jadi sup.', late: 'Terlambat. Es krimnya sudah meleleh.',
      there: 'Pantai penuh anak-anak bersorak gembira menyambut es krim!' });
  }
  function cookieStep(j, dt) { ferryStep(j, dt); }

  // ---------- DANI: follow that car ----------
  function daniBegin(j) {
    var at = j.who.at, rp = roadAway(at, 35, 70);
    // (a junction, not mid-block: making for a node, a driver gets there)
    var far = roadAway(at, 520, 720), to = far ? GAME.city.nearestNode(far.x, far.z) : null;
    if (!rp || !to) return fail('Dia tidak terlihat di mana pun.');
    var car = GAME.vehicles.spawnCar('sedan', rp.x, rp.z, roadHeading(rp), { occupied: 'ai', mission: true, color: 0xf0f0f4,
      ai: { mode: 'traffic', desired: 0.01, laneX: 0, laneZ: 0, toward: { x: to.x, z: to.z } } });
    if (!car) return fail('Dia tidak terlihat di mana pun.');
    j.husband = car; j.dest = to; j.bits.push({ kind: 'car', o: car });
    j.phase = 'car';
    objective(inLand() ? 'Ikuti mobil putih dari belakang — jangan terlalu dekat.' : 'Cari mobil — dia akan segera melaju.');
  }
  function daniStep(j, dt) {
    var h = j.husband, car = P().inCar ? P().car : null;
    if (!h || h.gone || h.dead) return fail('Sesuatu terjadi pada mobilnya. Dani tidak akan membayarmu.');
    if (j.phase === 'car') {
      target(h.pos.x, h.pos.z);
      if (car && !car.dead) { j.phase = 'tail'; h.ai.desired = 11; objective('Ikuti mobil putih dari belakang — jangan terlalu dekat.'); }
      return;
    }
    j.t += dt;
    target(null);
    if (!car || car.dead) { j.outT = (j.outT || 0) + dt; if (j.outT > 8) return fail('Kamu kehilangan jejaknya.'); }
    else j.outT = 0;
    var at = car ? car.pos : P().pos, d = dist(at, h.pos.x, h.pos.z);
    if (d < 14) { j.closeT = (j.closeT || 0) + dt; if (j.closeT > 3) return fail('Dia melihatmu! Pengintaian ketahuan.'); }
    else j.closeT = Math.max(0, (j.closeT || 0) - dt);
    if (d > 110) { j.farT = (j.farT || 0) + dt; if (j.farT > 5) return fail('Kamu kehilangan jejaknya.'); }
    else j.farT = 0;
    if (GAME.frame % 20 === 0) objective(d < 18 ? 'Terlalu dekat — kurangi kecepatan!' : d > 80 ? 'Kamu mulai kehilangan jejak…' : 'Ikuti mobil putih dari belakang — jangan terlalu dekat.');
    // he gets where he is going, or goes nowhere in particular for long enough
    if (dist(h.pos, j.dest.x, j.dest.z) < 25) {
      h.ai.desired = 0.01;
      j.parkedT = (j.parkedT || 0) + dt;
      if (j.parkedT > 2) win('Ternyata ke motel. Sudah kuduga pasti ke motel.');
    } else if (j.t > 150) win('Dia hanya berputar-putar tanpa tujuan. Dani merasa lega.');
  }

  // ---------- TITO: the stolen bike ----------
  function titoBegin(j) {
    var at = j.who.at, rp = roadAway(at, 45, 80), to = roadAway(at, 500, 700);
    if (!rp || !to) return fail('Pencuri sudah kabur terlalu jauh.');
    var bike = GAME.vehicles.spawnCar('motorcycle', rp.x, rp.z, roadHeading(rp), { occupied: 'ai', mission: true, color: 0xe83838,
      ai: { mode: 'traffic', desired: 14, laneX: 0, laneZ: 0, reckless: true, toward: { x: to.x, z: to.z } } });
    if (!bike) return fail('Pencuri sudah kabur terlalu jauh.');
    bike.outlaw = true;
    j.bike = bike; j.bits.push({ kind: 'car', o: bike });
    j.phase = 'chase';
    objective('Rebut kembali sepeda merah milik Tito dari pencuri!');
  }
  function titoStep(j) {
    var b = j.bike, p = P();
    if (!b || b.gone) return fail('Pencuri berhasil meloloskan diri.');
    if (b.dead) return fail('Sepedanya hancur berantakan.');
    if (j.phase === 'chase') {
      target(b.pos.x, b.pos.z);
      if (b.occupied !== 'ai') { j.phase = 'back'; objective('Kendarai sepeda kembali ke tempat Tito.'); say('Pencuri jatuh dari sepeda! Segera bawa sepedanya ke Tito.', 2.5); }
      else if (U.dist2(b.pos.x, b.pos.z, GAME.focus().x, GAME.focus().z) > 320 * 320) return fail('Pencuri berhasil meloloskan diri.');
      return;
    }
    var at = j.who.at;
    if (p.inCar && p.car === b) {
      target(at.x, at.z);
      if (dist(b.pos, at.x, at.z) < 9) win('Tito tersenyum lebar menyambut sepedanya!');
    } else target(b.pos.x, b.pos.z);
  }

  // ---------- MRS. ALBESCU: Biscuit ----------
  // a little brown dog: a body, a head with ears, four legs that trot, a tail
  function dogMesh() {
    var g = new THREE.Group(), fur = sharedLambert(0x8a5a32), dark = sharedLambert(0x3a2414);
    function box(w, h, d, x, y, z, m) { var b = new THREE.Mesh(sharedBoxGeo(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; }
    box(0.3, 0.26, 0.62, 0, 0.36, 0, fur);
    box(0.24, 0.22, 0.24, 0, 0.56, 0.38, fur);
    box(0.12, 0.1, 0.14, 0, 0.5, 0.54, dark);                 // nose
    box(0.06, 0.12, 0.06, 0.09, 0.7, 0.36, dark);              // ears
    box(0.06, 0.12, 0.06, -0.09, 0.7, 0.36, dark);
    var tail = box(0.06, 0.06, 0.24, 0, 0.48, -0.38, fur);
    tail.rotation.x = -0.6;
    var legs = [];
    [[0.1, 0.22], [-0.1, 0.22], [0.1, -0.22], [-0.1, -0.22]].forEach(function (q) {
      var pv = new THREE.Group(); pv.position.set(q[0], 0.26, q[1]);
      var l = new THREE.Mesh(sharedBoxGeo(0.07, 0.26, 0.07), fur); l.position.y = -0.13; pv.add(l);
      g.add(pv); legs.push(pv);
    });
    g.userData.legs = legs; g.userData.tail = tail;
    GAME.scene.add(g);
    return g;
  }
  function rosaBegin(j) {
    var at = j.who.at, rp = roadAway(at, 110, 180);
    if (!rp) return fail('Biscuit tidak ditemukan di mana pun.');
    var spot = pavement(rp.x, rp.z);
    var dog = dogMesh();
    dog.position.set(spot.x, GAME.city.groundY(spot.x, spot.z), spot.z);
    j.dog = dog; j.home = { x: spot.x, z: spot.z }; j.bits.push({ kind: 'mesh', o: dog });
    var a = Math.random() * Math.PI * 2, r = U.randRange(Math.random, 8, 26);
    j.area = [spot.x + Math.cos(a) * r, spot.z + Math.sin(a) * r];
    j.phase = 'find'; j.wagT = 0;
    objective('Cari anjing Biscuit di area bertanda. Dekati dia jalan kaki.');
    target(j.area[0], j.area[1]);
  }
  function rosaStep(j, dt) {
    var dog = j.dog, p = P(), dp = dog.position, at = j.who.at;
    var tx = dp.x, tz = dp.z, run = 0;
    if (j.phase === 'find') {
      // pottering about where he got to
      j.wagT -= dt;
      if (j.wagT <= 0) { j.wagT = U.randRange(Math.random, 1.5, 3.5); var a = Math.random() * Math.PI * 2; j.sniff = [j.home.x + Math.cos(a) * 4, j.home.z + Math.sin(a) * 4]; }
      if (j.sniff) { tx = j.sniff[0]; tz = j.sniff[1]; run = 1.4; }
      if (!p.inCar && dist(p.pos, dp.x, dp.z) < 5) {
        j.phase = 'home'; say('Biscuit menggoyangkan ekornya dengan riang dan mengikutimu.', 3);
        objective('Bimbing anjing Biscuit pulang ke rumah Nenek Albescu.');
        target(at.x, at.z);
      }
    } else {
      if (p.inCar) {
        if (!j.toldCar) { j.toldCar = true; say('Biscuit takut naik kendaraan — ajak dia jalan kaki.', 3); }
      } else {
        // at your heel, a couple of metres back
        var bx = p.pos.x - Math.sin(p.heading) * 1.6, bz = p.pos.z - Math.cos(p.heading) * 1.6;
        var gap = dist(p.pos, dp.x, dp.z);
        if (gap < 80) { tx = bx; tz = bz; run = Math.min(8, dist(dp, bx, bz) * 2.2); }
        // A dog finds his own way round a corner: hung up on a wall with you
        // getting away, he turns up at your heel rather than sitting there.
        if (gap > 12 && run > 0) {
          j.lastGap = j.lastGap === undefined ? gap : j.lastGap;
          if (gap >= j.lastGap - 0.05) j.stuckT = (j.stuckT || 0) + dt; else j.stuckT = 0;
          j.lastGap = gap;
          if (j.stuckT > 1.5) {
            j.stuckT = 0; j.lastGap = undefined;
            var r0 = GAME.resolveCircle(bx - Math.sin(p.heading) * 1.5, bz - Math.cos(p.heading) * 1.5, 0.3);
            dp.x = r0.x; dp.z = r0.z;
          }
        } else j.stuckT = 0;
      }
      if (dist(dp, at.x, at.z) < 6) return win('"Biscuit anak pintar!" Dia melompat gembira menjilati Nenek Albescu.');
    }
    var dx = tx - dp.x, dz = tz - dp.z, dd = Math.sqrt(dx * dx + dz * dz);
    var legs = dog.userData.legs;
    if (dd > 0.3 && run > 0) {
      var step = Math.min(dd, run * dt);
      var nx = dp.x + dx / dd * step, nz = dp.z + dz / dd * step;
      var r = GAME.resolveCircle(nx, nz, 0.3);
      dp.x = r.x; dp.z = r.z;
      dp.y = GAME.city.groundY(dp.x, dp.z);
      dog.rotation.y = Math.atan2(dx, dz);
      var sw = Math.sin(GAME.time * 16) * 0.6;
      legs[0].rotation.x = legs[3].rotation.x = sw; legs[1].rotation.x = legs[2].rotation.x = -sw;
    } else for (var i = 0; i < 4; i++) legs[i].rotation.x = 0;
    dog.userData.tail.rotation.y = Math.sin(GAME.time * 12) * 0.5;
  }

  // ---------- VINCE: the no-show ----------
  function vinceBegin(j) {
    var at = j.who.at, bank = roadAway(at, 150, 240), lock = roadAway(at, 420, 620);
    if (!bank || !lock) return fail('Rencana perampokan batal.');
    j.bank = bank; j.lock = lock;
    j.phase = 'car';
    objective(vinceCar() ? 'Berhenti di dekat Vince dan biarkan mereka masuk.' : 'Cari mobil roda empat — jangan sepeda motor.');
  }
  // his two friends were only ever words — "Vince and two friends climb in"
  // — with nobody there: they step out from behind him to get in
  function vinceCrew(j) {
    var w = j.who.ped, out = [w];
    if (!w) return out;
    // (pull up a second time and it is the same two, not two more)
    if (j.crew) return out.concat(j.crew.filter(function (q) { return !q.gone; }));
    j.crew = [];
    for (var i = 0; i < 2; i++) {
      var a = w.heading + Math.PI + (i ? 0.6 : -0.6);
      var r = GAME.resolveCircle(w.pos.x + Math.sin(a) * 1.3, w.pos.z + Math.cos(a) * 1.3, 0.35);
      var m = GAME.peds.spawnPed(r.x, r.z, { look: CREW[i] });
      if (m) { m.jobPed = true; m.state = 'wait'; j.bits.push({ kind: 'ped', o: m }); j.crew.push(m); out.push(m); }
    }
    return out;
  }
  function vinceCar() { var c = inLand(); return c && !c.spec.bike ? c : null; }
  function vinceGo(j) {
    takeIn(j.who); j.away = true;
    say('Mereka masuk membawa tas besar. "Menuju ke bank, pelan dan tenang."', 3);
    j.phase = 'bank';
    objective('Kendarai ke bank dan berhenti di depan.');
    target(j.bank.x, j.bank.z);
  }
  function vinceStep(j, dt) {
    var car = vinceCar();
    if (j.phase === 'car') {
      if (boardNear(car, j.who.ped)) boardStart(j, vinceCrew(j), car, 3.4, vinceGo, 'Rencana perampokan batal — seseorang tumbang.');
      else if (car && !j.who.ped && dist(car.pos, j.who.at.x, j.who.at.z) < 30) vinceGo(j);
      else target(j.who.at.x, j.who.at.z);
      return;
    }
    if (!car) { j.outT = (j.outT || 0) + dt; if (j.outT > 4) return fail('Komplotan lari jalan kaki. Tanpa sopir, tak ada bagian rampokan.'); }
    else j.outT = 0;
    if (!car) return;
    if (j.phase === 'bank') {
      if (dist(car.pos, j.bank.x, j.bank.z) < 10 && Math.abs(car.speed) < 2) {
        j.phase = 'wait'; j.waitT = 8;
        target(null);
        objective('Tunggu di luar dengan mesin mobil tetap menyala…');
        say('Mereka sudah masuk ke bank. Biarkan mesin mobil tetap menyala!', 2.5);
      }
      return;
    }
    if (j.phase === 'wait') {
      j.waitT -= dt;
      GAME.hud.missionTimer(j.waitT, false);
      if (dist(car.pos, j.bank.x, j.bank.z) > 25) return fail('Kamu meninggalkan mereka di bank! Mereka akan mengingat pengkhianatan ini.');
      if (j.waitT <= 0) {
        j.phase = 'run';
        GAME.police.setWanted(Math.max(GAME.police.wanted, 3));
        say('"GASPOL! CEPAT JALAN!" — alarm bank berdering keras di belakang!', 3);
        objective('Loloskan diri dari polisi, lalu bawa mereka ke garasi.');
        target(j.lock.x, j.lock.z);
      }
      return;
    }
    // the getaway
    var hot = GAME.police.wanted > 0;
    if (GAME.frame % 20 === 0) objective(hot ? 'Loloskan diri dari kejaran polisi, lalu bawa mereka ke garasi.' : 'Aman. Sekarang menuju markas garasi.');
    if (dist(car.pos, j.lock.x, j.lock.z) < 12) {
      if (hot) { if (!j.toldHot) { j.toldHot = true; say('Jangan bawa kami saat polisi mengejar! Hilangkan jejak dulu.', 2.5); } }
      else win('Vince menghitung bagian uangmu. "Jumpa lagi tahun depan?"');
    }
  }

  // ---------- MARCO: a date in style ----------
  var CLASSY = { limo: 1, sports: 1 };
  var CASINO = { x: 346, z: 250 };   // the kerb at the foot of the casino pier
  function marcoCar() { var c = inLand(); return c && CLASSY[c.type] ? c : null; }
  function marcoBegin(j) {
    // a drive worth the name: she is picked from round the CASINO, not round
    // Marco — he stands ninety metres from it, and a spot a couple of hundred
    // metres from him could be a minute's walk from the door
    var her = roadAway(CASINO, 520, 700);
    if (!her) return fail('Kencan dibatalkan.');
    j.her = pavement(her.x, her.z);
    var gina = GAME.peds.spawnPed(j.her.x, j.her.z, { look: GINA });
    if (gina) { gina.jobPed = true; gina.state = 'wait'; gina.speed = 0; j.gina = gina; j.bits.push({ kind: 'ped', o: gina }); }
    j.phase = 'car';
    marcoNext(j);
  }
  function marcoNext(j) {
    if (j.phase === 'car' && marcoCar()) j.phase = 'pick';
    if (j.phase === 'car') { objective('Cari kendaraan mewah — limosin atau mobil sport.'); target(null); }
    else if (j.phase === 'pick') { objective('Jemput Gina di lokasi penjemputan.'); target(j.her.x, j.her.z); }
  }
  function marcoStep(j, dt) {
    var car = marcoCar();
    if (j.phase === 'car' || j.phase === 'pick') {
      // shot where she waited: there is no date, and no body sliding in
      if (j.gina && (j.gina.dead || j.gina.gone)) { j.gina = null; return fail('Gina tidak akan pernah datang.'); }
      var was = j.phase;
      j.phase = car ? 'pick' : 'car';
      if (j.phase !== was) marcoNext(j);
      var aboard = function () {
        j.gina = null;
        j.phase = 'drive'; j.hp0 = car.hp; j.car = car; j.heat0 = GAME.police.wanted;
        say('Gina masuk ke mobil. "Marco yang kirim mobil jemputan ini? Mewah juga."', 3);
        objective('Antar Gina ke kasino — menyetirlah dengan mulus.');
        target(CASINO.x, CASINO.z);
      };
      // she walks over, in those heels, and gets in
      if (j.gina && boardNear(car, j.gina)) {
        if (j.phase === 'pick') { boardStart(j, [j.gina], car, 2.6, aboard, 'Gina tidak akan pernah datang.'); objective('Gina sedang berjalan menuju mobilmu.'); }
      } else if (!j.gina && car && dist(car.pos, j.her.x, j.her.z) < 9 && Math.abs(car.speed) < 2) aboard();
      return;
    }
    var c = P().inCar ? P().car : null;
    if (c !== j.car) return fail('Gina menolak jalan kaki dengan sepatu hak tingginya.');
    if (c.dead || c.hp < j.hp0 - c.spec.hp * 0.15) return fail('Gina muak dengan cara menyetirmu yang ugal-ugalan dan memilih keluar.');
    if (GAME.police.wanted > j.heat0) return fail('Dikejar polisi saat kencan pertama? Gina langsung kabur di lampu merah.');
    if (dist(c.pos, CASINO.x, CASINO.z) < 12 && Math.abs(c.speed) < 3) win('Gina tersenyum puas. Marco berutang budi padamu!');
  }

  // ---------- NINA: the lighthouse, in the frame ----------
  // Your camera (photo.js): a picture taken from near enough, with the tower
  // in the view, is the one she wants.
  function ninaBegin(j) {
    var L = GAME.city.islaPois.lighthouse;
    j.tower = { x: L.x, z: L.z, y: GAME.city.groundY(L.x, L.z) + 8 };
    j.snap0 = GAME.photo ? GAME.photo.lastSnap : 0;
    j.phase = 'shoot';
    objective('Potret menara mercusuar dengan kamera (' + (GAME.isTouch ? '📷' : GAME.controls ? GAME.controls.label('KeyC') : 'C') + ') — dari jarak yang cukup dekat.');
    target(L.x, L.z);
  }
  function ninaStep(j) {
    var snap = GAME.photo ? GAME.photo.lastSnap : 0;
    if (snap === j.snap0) return;
    j.snap0 = snap;
    var t = j.tower, f = GAME.focus(), d = dist(f, t.x, t.z);
    if (d > 170) { say('Terlalu jauh — dia butuh foto menara mercusuar utuh dan jelas.', 2.5); return; }
    // (looked at a few metres in front of it: a line to its middle runs
    // into the tower itself, which hides nothing)
    var cam = GAME.cameraObj.position, cd = Math.max(1, dist(cam, t.x, t.z));
    var ax = t.x + (cam.x - t.x) / cd * 7, az = t.z + (cam.z - t.z) / cd * 7;
    if (!GAME.inPlainView(ax, t.y, az)) { say('Mercusuar tidak kelihatan di foto itu. Coba potret lagi!', 2.5); return; }
    win('"Ini dia calon sampul majalah kita!" seru Nina gembira.');
  }

  // ---------- GUS: his brother, adrift ----------
  // A boat off the jetty (the marina keeps one), out to the dinghy, and back.
  function gusBegin(j) {
    var M = GAME.city.islaPois.marina, SL = GAME.sealife, spot = null;
    for (var t = 0; t < 60 && !spot; t++) {
      var a = Math.random() * Math.PI * 2, r = U.randRange(Math.random, 150, 260);
      var x = M.x + Math.cos(a) * r, z = M.z + Math.sin(a) * r;
      if (SL && SL.roomy(x, z, 14)) spot = { x: x, z: z };
    }
    if (!spot) return fail('Petugas penjaga pantai sudah menjemputnya duluan.');
    var dinghy = GAME.vehicles.spawnCar('boat', spot.x, spot.z, Math.random() * 6.28, { occupied: 'ai', mission: true, color: 0x2a2e3a, ai: { mode: 'parked' } });
    if (!dinghy) return fail('Petugas penjaga pantai sudah menjemputnya duluan.');
    dinghy.pos.y = GAME.city.seaY(spot.x, spot.z);
    j.dinghy = dinghy; j.bits.push({ kind: 'car', o: dinghy });
    j.home = { x: M.x, z: M.z };
    j.phase = 'out';
    objective('Ambil kapal di dermaga dan hampiri perahu kecil di laut.');
    target(spot.x, spot.z);
  }
  function gusStep(j) {
    var p = P(), boat = p.inCar && p.car && p.car.spec.boat ? p.car : null, dg = j.dinghy;
    if (!dg || dg.gone) return fail('Perahu kecil telah tenggelam di laut.');
    if (j.phase === 'out') {
      target(dg.pos.x, dg.pos.z);
      if (boat && dist(boat.pos, dg.pos.x, dg.pos.z) < 12) {
        // over the side and into yours
        if (dg.riderMesh) { dg.mesh.remove(dg.riderMesh); disposeTree(dg.riderMesh); dg.riderMesh = null; }
        dg.occupied = null; dg.ai = null;
        j.phase = 'back';
        say('Dia naik ke perahu basah kuyup. "Kukira aku bakal tenggelam di laut."', 3);
        objective('Bawa dia kembali dengan selamat ke dermaga marina.');
        target(j.home.x, j.home.z);
      }
      return;
    }
    if (boat && dist(boat.pos, j.home.x, j.home.z) < 45) win('Gus memeluk adiknya erat-erat, lalu menjewer telinganya gemas.');
  }

  // ---------- LUPE: no pictures ----------
  // A photographer on a moped, on your bumper. Get far enough away for long
  // enough and he has lost you; let him sit beside you and he has his shot.
  function lupeBegin(j) {
    j.phase = 'car';
    objective(inLand() ? 'Lupe akan ikut denganmu.' : 'Cari mobil — Lupe akan ikut denganmu.');
  }
  function lupeGo(j) {
    var car = inLand(), C = GAME.city;
    takeIn(j.who); j.away = true;
    var fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    var rp = C.nearestRoadPoint(car.pos.x - fx * 45, car.pos.z - fz * 45);
    var pap = GAME.vehicles.spawnCar('motorcycle', rp.x, rp.z, car.heading, { occupied: 'ai', mission: true, color: 0xf0f0f4,
      ai: { mode: 'traffic', desired: 21, laneX: 0, laneZ: 0, reckless: true, follow: car } });
    if (!pap) return fail('Fotografer sudah pergi. Lupe sedikit kecewa.');
    j.pap = pap; j.bits.push({ kind: 'car', o: pap });
    j.phase = 'lose'; j.timer = 120; j.awayT = 0; j.closeT = 0;
    say('Lupe menunduk di balik kacamata hitamnya. "Orang naik motor itu membuntutiku. Cepat kabur!"', 3);
    objective('Hilangkan jejak fotografer yang membuntuti.');
    target(null);
  }
  function lupeStep(j, dt) {
    var car = inLand();
    if (j.phase === 'car') {
      if (boardNear(car, j.who.ped)) boardStart(j, [j.who.ped], car, 3.2, lupeGo, 'Lupe tumbang. Fotonya bakal masuk semua koran.');
      else if (car && !j.who.ped && dist(car.pos, j.who.at.x, j.who.at.z) < 30) lupeGo(j);
      else target(j.who.at.x, j.who.at.z);
      return;
    }
    var pap = j.pap;
    if (!pap || pap.gone || pap.dead || pap.occupied !== 'ai') return win('Tak ada satu pun foto bocor. Lupe tersenyum manis.');
    if (!car) { j.outT = (j.outT || 0) + dt; if (j.outT > 5) return fail('Kamu meninggalkan Lupe di mobil — fotografer berhasil memotretnya.'); }
    else j.outT = 0;
    j.timer -= dt;
    GAME.hud.missionTimer(j.timer, true);
    var at = car ? car.pos : P().pos, d = dist(at, pap.pos.x, pap.pos.z);
    // Further back he rides the streets after you; close up he rides at your
    // shoulder, matching your pace — the streets' own driving would carry
    // him straight past a car that had stopped, never to come back round.
    var tgt = car || P();
    if (d < 30) {
      if (pap.ai.mode !== 'race') pap.ai = { mode: 'race' };
      alongside(pap, tgt.pos || tgt.pos, car ? car.heading : P().heading, car ? car.speed : 0);
    } else if (pap.ai.mode !== 'traffic') {
      pap.ai = { mode: 'traffic', desired: 21, laneX: 0, laneZ: 0, reckless: true, follow: car };
    } else if (car) pap.ai.follow = car;
    if (d < 12 && Math.abs((car ? car.speed : 0)) < 6) { j.closeT += dt; if (j.closeT > 4) return fail('Fotografer berhasil mengambil foto!'); }
    else j.closeT = Math.max(0, j.closeT - dt);
    if (d > 160) { j.awayT += dt; if (j.awayT > 4 || d > 240) return win('Tak ada satu pun foto bocor. Lupe tersenyum manis.'); }
    else j.awayT = 0;
    if (GAME.frame % 20 === 0) objective(d < 40 ? 'Fotografer tepat di belakangmu — cepat gaspol!' : 'Hilangkan jejak fotografer — terus melaju…');
    if (j.timer <= 0) return fail('Fotografer membuntutimu terlalu lama. Fotonya terbit di koran besok.');
  }

  // ride at somebody's left shoulder: steer for the spot, at their pace
  function alongside(rider, at, heading, speed) {
    var c = rider.controls, fx = Math.sin(heading), fz = Math.cos(heading);
    var tx = at.x + fz * 3 + fx * 0.5, tz = at.z - fx * 3 + fz * 0.5;
    var dx = tx - rider.pos.x, dz = tz - rider.pos.z, d = Math.sqrt(dx * dx + dz * dz);
    var dh = U.wrapPI((d > 2 ? Math.atan2(dx, dz) : heading) - rider.heading);
    var vd = Math.min(24, Math.max(0, speed) + d * 0.8);
    c.steer = U.clamp(dh * 2.2, -1, 1);
    c.throttle = U.clamp((vd - rider.speed) * 0.35, -1, 1);
    c.handbrake = false;
  }

  // ---------- WALT: what he owes ----------
  // The man at the container yard runs when you come for him. Put him down —
  // he is fair game — and the money is yours to take back.
  function waltBegin(j) {
    var K = GAME.city.islaPois.container, spot = pavement(K.x + 20, K.z - 20);
    var man = GAME.peds.spawnPed(spot.x, spot.z, { look: { shirt: 0x684a3a, pants: 0x2a2a34, skin: 0xc89878, hair: 'mullet', hairCol: 0x5a3c22 } });
    if (!man) return fail('Orang itu sudah kabur menyeberang pulau.');
    man.jobPed = true; man.state = 'wait'; man.speed = 0; man.outlaw = true; man.hp0 = man.hp;
    j.man = man; j.bits.push({ kind: 'ped', o: man });
    j.phase = 'find';
    objective('Temukan orang berutang di depo kontainer. Dia akan lari.');
    target(spot.x, spot.z);
  }
  function waltStep(j) {
    var m = j.man, f = GAME.focus();
    if (j.phase === 'find') {
      if (!m || m.gone) return fail('Orang itu sudah kabur menyeberang pulau.');
      target(m.pos.x, m.pos.z);
      if (dist(m.pos, f.x, f.z) < 25 && m.state === 'wait') {
        m.jobPed = false;
        GAME.peds.startFlee(m, f.x, f.z, 40);
        say('Dia melihatmu datang dan langsung kabur terbirit-birit!', 2);
        objective('Kejar dan tangkap dia!');
      }
      if (m.dead || (m.knockT || 0) > 0 || m.hp < (m.hp0 || 30) * 0.6) {
        j.phase = 'back';
        say('Dia menyerah dan melempar gulungan uang kertas!', 3);
        objective('Bawa kembali uang tagihan ke Walt.');
        target(j.who.at.x, j.who.at.z);
        return;
      }
      if (m.state !== 'wait' && dist(m.pos, f.x, f.z) > 150) return fail('Dia berhasil kabur di balik tumpukan kontainer.');
      return;
    }
    if (dist(f, j.who.at.x, j.who.at.z) < 8) win('Walt menghitung uangnya dua kali. "Lunas sampai rupiah terakhir!"');
  }

  // ---------- face to face ----------
  // A cut to the two of you (scenes.js), the stranger as they stand in the
  // street; the real one is hidden while their double talks. With scenes
  // off, or nothing to say, it goes straight on.
  function face(id, set, ls, then, hide) {
    hide = hide || [];
    // (a ped, or a bare mesh like their marker)
    hide.forEach(function (h) { if (h) (h.mesh || h).visible = false; });
    var back = function () {
      hide.forEach(function (h) { if (h && !h.gone) (h.mesh || h).visible = true; });
      then();
    };
    var ok = GAME.scenes && GAME.scenes.play({ id: 'stranger-' + id, shots: [{ set: set, cast: [id, 'you'], lines: ls }] }, back);
    if (!ok) back();
  }
  // a set where somebody stands, the camera out toward the road
  function spotSet(x, z) {
    return function () {
      var rp = GAME.city.nearestRoadPoint(x, z), nx = rp.x - x, nz = rp.z - z, nl = Math.hypot(nx, nz);
      if (nl < 1) { nx = 1; nz = 0; nl = 1; }
      return { x: x, z: z, nx: nx / nl, nz: nz / nl };
    };
  }
  // what they want, a sentence or two at a time
  function pitch(d) {
    var parts = d.ask.match(/[^.!?—]+[.!?—]+["”']?\s*/g) || [d.ask], out = [], cur = '';
    parts.forEach(function (t) {
      if (cur && (cur + t).length > 110) { out.push([d.id, cur.trim()]); cur = ''; }
      cur += t;
    });
    if (cur.trim()) out.push([d.id, cur.trim()]);
    return out;
  }
  // Out of your car, at the kerb side — n spaces a party along it
  function outOf(car, look, side, n) {
    var h = car.heading + (side || 1) * Math.PI / 2, off = (car.spec.w || 1.8) / 2 + 0.9, back = (n || 0) * 1.1;
    var x = car.pos.x + Math.sin(h) * off - Math.sin(car.heading) * back, z = car.pos.z + Math.cos(h) * off - Math.cos(car.heading) * back;
    var r = GAME.resolveCircle ? GAME.resolveCircle(x, z, 0.35) : { x: x, z: z };
    var ped = GAME.peds.spawnPed(r.x, r.z, { look: look });
    if (ped) { ped.heading = car.heading; ped.mesh.rotation.y = ped.heading; }
    return ped;
  }
  // ---------- getting in ----------
  // Whoever you pick up walks to the car and gets in at a door on your side,
  // rather than being lifted out of the street the moment you pull up within
  // thirty metres (and the instant they asked, if you were sat in a car).
  // Stop near enough, and stay stopped: drive off and they wait where they
  // are. A second and third take the back doors.
  var BOARD_R = 24;
  function doorOf(car, from, n) {
    var h = car.heading, fx = Math.sin(h), fz = Math.cos(h), px = Math.cos(h), pz = -Math.sin(h);
    var side = ((from.x - car.pos.x) * px + (from.z - car.pos.z) * pz) >= 0 ? 1 : -1;
    if (n === 2) side = -side;                       // the third goes round
    var off = (car.spec.w || 1.8) / 2 + 0.45, back = n ? -0.9 : 0.5;
    return { x: car.pos.x + px * side * off + fx * back, z: car.pos.z + pz * side * off + fz * back };
  }
  function boardNear(car, ped) {
    return !!car && !!ped && !ped.gone && !ped.dead && dist(car.pos, ped.pos.x, ped.pos.z) < BOARD_R && Math.abs(car.speed) < 2;
  }
  function boardStart(j, peds, car, pace, then, dead) {
    var on = peds.filter(function (q) { return q && !q.gone && !q.dead; });
    if (!on.length) { then(j); return; }
    on.forEach(function (q) { q.jobPed = true; q.state = 'wait'; q.speed = 0; q.roundT = 0; });
    j.boarding = { peds: on, car: car, pace: pace || 3.4, then: then, dead: dead || 'Nobody is getting in now.', t: 0, back: j.obj };
  }
  // one step toward the door, or 70 degrees off it to one side (side 1 or
  // -1), pushed out of anything solid on the way. At the ped loop's own
  // 0.4 m (peds.js): at 0.35 the step went 4 cm into a post that the ped
  // loop then pushed them back out of, every frame, so here it looked like
  // a full stride and nobody was ever in the way.
  function boardMove(q, ux, uz, side, step, dd) {
    var c = side ? 0.34 : 1, s = side ? 0.94 * side : 0;
    var vx = ux * c + uz * s, vz = uz * c - ux * s;
    var x = q.pos.x + vx * step, z = q.pos.z + vz * step;
    // (the car itself is solid: right at the door they may brush it)
    if (dd > 1.2) { var rp = GAME.resolveCircle(x, z, 0.4); x = rp.x; z = rp.z; }
    return { x: x, z: z, got: Math.sqrt((x - q.pos.x) * (x - q.pos.x) + (z - q.pos.z) * (z - q.pos.z)) };
  }
  function boardStep(j, dt) {
    var b = j.boarding, car = inLand();
    for (var k = 0; k < b.peds.length; k++) if (b.peds[k].dead) { j.boarding = null; fail(b.dead); return; }
    // drove off before they were in: they stop and wait where they are
    if (car !== b.car || Math.abs(car.speed) > 3 || dist(car.pos, b.peds[0].pos.x, b.peds[0].pos.z) > BOARD_R * 1.6) {
      b.peds.forEach(function (q) { if (!q.gone) { q.speed = 0; var jt = q.mesh.userData.joints; jt.legL.rotation.x = jt.legR.rotation.x = 0; } });
      j.boarding = null;
      if (b.back) objective(b.back);
      return;
    }
    b.t += dt;
    var waiting = 0;
    for (var i = 0; i < b.peds.length; i++) {
      var q = b.peds[i];
      if (q.gone) continue;
      var d = doorOf(car, q.pos, i), dx = d.x - q.pos.x, dz = d.z - q.pos.z, dd = Math.sqrt(dx * dx + dz * dz);
      // at the door (or stuck short of it for longer than any walk takes)
      if (dd < 0.55 || b.t > 14) { GAME.peds.removePed(q); continue; }
      waiting++;
      var step = Math.min(dd, b.pace * dt), ux = dx / dd, uz = dz / dd, mv;
      if ((q.roundT || 0) > 0) {
        q.roundT -= dt;
        mv = boardMove(q, ux, uz, q.roundS, step, dd);
      } else {
        mv = boardMove(q, ux, uz, 0, step, dd);
        // Something in the way: a street lamp square on the line to the
        // door held her against it, nose to the post, until the fallback
        // above. Round it, to whichever side is open, for a stride or two.
        if (dd > 1.2 && mv.got < step * 0.3) {
          var mL = boardMove(q, ux, uz, 1, step, dd), mR = boardMove(q, ux, uz, -1, step, dd);
          q.roundS = mL.got >= mR.got ? 1 : -1; q.roundT = 0.5;
          mv = q.roundS > 0 ? mL : mR;
        }
      }
      q.heading = mv.got > 0.001 ? Math.atan2(mv.x - q.pos.x, mv.z - q.pos.z) : Math.atan2(dx, dz);
      q.pos.x = mv.x; q.pos.z = mv.z;
      q.pos.y = GAME.city.groundY(q.pos.x, q.pos.z);
      q.mesh.rotation.y = q.heading;
      q.walkPhase = (q.walkPhase || 0) + b.pace * dt * 2.4;
      var jn = q.mesh.userData.joints, sw = Math.sin(q.walkPhase) * 0.7;
      jn.legL.rotation.x = sw; jn.legR.rotation.x = -sw;
      jn.armL.rotation.x = -sw * 0.8; jn.armR.rotation.set(sw * 0.8, 0, 0);
    }
    if (!waiting) { var then = b.then; j.boarding = null; GAME.audio.pickup(); then(j); }
  }
  // back to being somebody in the street: walking, and gone by the usual
  // way of things once you are well off
  function walkOff(ped) {
    if (!ped || ped.gone || ped.dead) return;
    ped.jobPed = false; ped.stranger = null; ped.outlaw = false;
    ped.state = 'walk'; ped.wpT = 0; ped.mesh.visible = true;
  }
  // through a door: the airport gate, the observatory, the casino
  function goIn(ped, x, z, t) {
    if (!ped || ped.gone || ped.dead) return;
    ped.stranger = null; ped.jobPed = true; ped.mesh.visible = true;
    GAME.peds.walkInto(ped, x, z, t || 20);
  }
  function release(p) {
    walkOff(p.ped);
    p.ped = null;
    if (p.mark) { GAME.scene.remove(p.mark); p.mark = null; }
  }
  // the dog: at his owner's heel until they are well off, or off and away
  // from you until he is out of sight
  function stepLeavers(dt) {
    var f = GAME.focus();
    for (var i = leavers.length - 1; i >= 0; i--) {
      var L = leavers[i], m = L.mesh, dp = m.position, tx, tz, run;
      var far = dist(dp, f.x, f.z);
      var owner = L.follow && !L.follow.gone && !L.follow.dead ? L.follow : null;
      if ((L.follow && !owner) || far > 90 || (L.flee && far > 25 && !GAME.inPlainView(dp.x, dp.y + 0.4, dp.z))) {
        GAME.scene.remove(m); disposeTree(m); leavers.splice(i, 1); continue;
      }
      if (owner) {
        tx = owner.pos.x - Math.sin(owner.heading) * 1.2; tz = owner.pos.z - Math.cos(owner.heading) * 1.2;
        run = Math.min(7, dist(dp, tx, tz) * 2.4);
      } else {
        var ax = dp.x - f.x, az = dp.z - f.z, al = Math.hypot(ax, az) || 1;
        tx = dp.x + ax / al * 5; tz = dp.z + az / al * 5; run = 6;
      }
      var dx = tx - dp.x, dz = tz - dp.z, dd = Math.hypot(dx, dz), legs = m.userData.legs;
      if (dd > 0.3 && run > 0.2) {
        var st = Math.min(dd, run * dt), r = GAME.resolveCircle(dp.x + dx / dd * st, dp.z + dz / dd * st, 0.3);
        dp.x = r.x; dp.z = r.z; dp.y = GAME.city.groundY(dp.x, dp.z);
        m.rotation.y = Math.atan2(dx, dz);
        var sw = Math.sin(GAME.time * 16) * 0.6;
        if (legs) { legs[0].rotation.x = legs[3].rotation.x = sw; legs[1].rotation.x = legs[2].rotation.x = -sw; }
      } else if (legs) for (var k = 0; k < 4; k++) legs[k].rotation.x = 0;
      if (m.userData.tail) m.userData.tail.rotation.y = Math.sin(GAME.time * 12) * 0.5;
    }
  }

  // ---------- each tick ----------
  function update(dt) {
    if (!GAME.started) return;
    if (!enabled) { if (people) { if (job) tidy(); people.forEach(takeIn); } return; }
    if (!people) setup();
    tend(dt);
    stepLeavers(dt);
    if (!job) { listen(); return; }
    if (job.ending) return;
    var p = P();
    job.t0 = (job.t0 || 0) + dt;
    if (p.state !== 'alive') return fail(p.state === 'busted' ? 'kamu ditangkap polisi' : 'kamu tewas');
    // X twice walks away from it, as from any job
    if (GAME.keyPressed('KeyX')) {
      if (GAME.time < abandonAsk) { abandon(); return; }
      abandonAsk = GAME.time + 3;
      say('Tekan ' + (GAME.controls ? GAME.controls.label('KeyX') : 'X') + ' sekali lagi untuk membatalkan ' + job.def.title, 3);
    }
    // somebody walking over to get in: the favour waits for them
    if (job.boarding) boardStep(job, dt);
    else job.def.step(job, dt);
    if (!job) return;
    stepRoute(dt);
    if (ring && ring.visible) ring.material.opacity = 0.25 + 0.12 * Math.sin(GAME.time * 4);
  }

  // the radar: the strangers waiting, and the white car / the bike / the dog
  var blipBuf = [];
  function blips() {
    var n = 0, f = GAME.focus();
    function put(x, z, color, size) {
      var b = blipBuf[n] || (blipBuf[n] = { x: 0, z: 0, color: '', size: 0 });
      b.x = x; b.z = z; b.color = color; b.size = size; n++;
    }
    if (people && !job && !GAME.onJob()) {
      for (var i = 0; i < people.length; i++) {
        var q = people[i];
        if (done(q.def.id) || !avail(q.def)) continue;
        if (U.dist2(q.at.x, q.at.z, f.x, f.z) < 220 * 220) put(q.at.x, q.at.z, '#c86bff', 3.5);
      }
    }
    if (job && job.husband && !job.husband.gone) put(job.husband.pos.x, job.husband.pos.z, '#f0f0f4', 3.5);
    blipBuf.length = n;
    return blipBuf;
  }

  return {
    update: update,
    blips: blips,
    abandon: abandon,
    get busy() { return !!job; },
    get enabled() { return enabled; },
    set enabled(v) { enabled = !!v; },
    get job() { return job; },
    // the pause screen's ABANDON button, and the map's route and marker
    get activeJob() { return job ? { def: { job: false, name: job.def.title } } : null; },
    route: function () { return job && job.target ? route : null; },
    target: function () { return job ? job.target : null; },
    get done() { return doneCount(); },
    // how each of them looks in the street, for the scenes (cast.js)
    look: function (id) { return LOOK[id] || null; },
    get leavers() { return leavers.length; },
    // as many as can be reached: the mainland's, and the island's once it is open
    get total() { return reachable(); },
    // headless: who is where, and asking one of them straight away
    people: function () { if (!people) setup(); return people; },
    ask: function (id) { if (!people) setup(); for (var i = 0; i < people.length; i++) if (people[i].def.id === id) { begin(people[i]); return true; } return false; },
    // headless: the favour under way, done (its thanks and its going)
    finish: function (line) { if (job && !job.ending) { win(line || ''); return true; } return false; },
    reset: function () {
      if (job) tidy(); if (people) people.forEach(takeIn); people = null;
      leavers.forEach(function (L) { GAME.scene.remove(L.mesh); disposeTree(L.mesh); }); leavers = [];
    }
  };
})();
