// Businesses that pay. The barber, the tailor, the two hardware stores, the
// bar in the Lucky Gull and the cab firm on Isla Verde (whose take grows with
// the fares you drive) can be bought outright at their own counters
// (BUY THE BUSINESS), and from then on they take money for you: the till
// fills through every day the city runs, up to three days of it, and
// waits for you to come by and empty it (THE TILL). A full till is money
// left on the counter — Lola says so, once. And a shop that is yours is
// the one a thief would rather hold up: he runs with what is in the till,
// so it is yours to get back (streetlife.js).
GAME.business = (function () {
  var DEFS = {
    barber0: { price: 12000, day: 600 },
    dress0: { price: 20000, day: 1000 },
    hardware0: { price: 30000, day: 1500 },
    hardware1: { price: 30000, day: 1500 },
    bar0: { price: 45000, day: 2200 },
    // VERDE CABS, over the channel: a cab firm starts small and grows with
    // the fares you drive while it is yours, every one of them more on the
    // board — sixty of them and it is the busiest firm on the island
    cabs0: { price: 40000, day: 1200, perFare: 40, fares: 60 }
  };
  var KEEP_DAYS = 3;

  function prefs() {
    GAME.prefs = GAME.prefs || {};
    var b = GAME.prefs.business;
    if (!b) b = GAME.prefs.business = { owned: {}, till: {}, told: {}, fares: 0 };
    if (!b.told) b.told = {};
    if (!b.fares) b.fares = 0;
    return b;
  }
  function owns(id) { return !!prefs().owned[id]; }
  function till(id) { return Math.floor(prefs().till[id] || 0); }
  // what a day's trade comes to (the cab firm's grows with the fares)
  function rate(id) {
    var d = DEFS[id];
    return d.day + (d.perFare ? Math.min(d.fares, prefs().fares) * d.perFare : 0);
  }
  function cap(id) { return rate(id) * KEEP_DAYS; }
  function dayLen() { return GAME.DAY_SECONDS || 720; }
  function nameOf(id) {
    if (id === 'bar0') return 'THE GULL BAR';
    var l = GAME.shops && GAME.shops.locations().filter(function (q) { return q.id === id; })[0];
    return l ? l.name : id;
  }

  // the counter rows (shops.js puts them under the trade's own)
  function fmt(n) { return GAME.fmtRp ? GAME.fmtRp(n) : ('Rp ' + Math.floor(n).toLocaleString('id-ID') + 'K'); }
  function rows(loc) {
    var d = loc && DEFS[loc.id];
    if (!d) return [];
    if (!owns(loc.id)) {
      return [{ id: 'biz_buy', name: 'BELI BISNIS INI', price: d.price,
        ds: d.perFare
          ? 'Milikmu sepenuhnya. Penghasilan awal ' + fmt(d.day) + '/hari, dan tiap penumpang menambah ' + fmt(d.perFare) +
            '/hari hingga ' + fmt(d.day + d.perFare * d.fares) + ' — mampir untuk ambil setoran (muat 3 hari).'
          : 'Milikmu sepenuhnya. Menghasilkan sekitar ' + fmt(d.day) + '/hari di laci kasir — mampir untuk mengambil setoran (muat 3 hari).' }];
    }
    var t = till(loc.id);
    var board = d.perFare ? '  Penumpang tercatat: ' + Math.min(d.fares, prefs().fares) + '/' + d.fares + ' — ' + fmt(rate(loc.id)) + '/hari.' : '';
    return [{ id: 'biz_till', name: 'LACI KASIR (SETORAN)', price: 0, noPrice: true, chip: 'AMBIL', off: t < 1,
      ds: (t < 1 ? 'Kosong. Laci kasir terisi otomatis sepanjang hari.' : fmt(t) + ' siap diambil' + (t >= cap(loc.id) ? ' — penuh!' : '.')) + board }];
  }
  // what a row does (shops.js has already taken the price)
  function act(loc, id) {
    var s = prefs();
    if (id === 'biz_buy') {
      s.owned[loc.id] = true;
      s.till[loc.id] = 0;
      GAME.hud.message(nameOf(loc.id) + ' resmi milikmu! Laci kasir terisi otomatis sepanjang hari.', 4);
      if (GAME.track) GAME.track('business-bought');
      if (GAME.lola) GAME.lola.first('business');
    } else if (id === 'biz_till') {
      var t = till(loc.id);
      if (t < 1) return false;
      GAME.addCash(t);
      s.till[loc.id] = 0;
      s.told[loc.id] = false;
      GAME.hud.message('Setoran bisnis diambil: +' + fmt(t), 3);
    }
    GAME.save();
    return true;
  }

  // the day's trade, while the city runs
  var saveT = 0;
  function update(dt) {
    if (!GAME.started) return;
    var s = prefs(), any = false;
    for (var id in s.owned) {
      if (!s.owned[id] || !DEFS[id]) continue;
      any = true;
      var c = cap(id), was = s.till[id] || 0;
      s.till[id] = Math.min(c, was + rate(id) * dt / dayLen());
      if (s.till[id] >= c && was < c && !s.told[id]) {
        s.told[id] = true;
        GAME.hud.pager('LOLA', 'Laci kasir di ' + nameOf(id) + ' sudah penuh! Segera mampir dan ambil setorannya sebelum diincar orang.', 7);
      }
    }
    // (kept, a few times a minute, rather than every tick)
    if (any && (saveT -= dt) <= 0) { saveT = 20; if (GAME.save) GAME.save(); }
  }

  // A fare driven to its stop, in any cab (missions.js), while the firm is
  // yours: one more on the board.
  function fare(n) {
    if (!owns('cabs0')) return;
    var s = prefs(), was = s.fares, top = DEFS.cabs0.fares;
    s.fares = was + (n || 1);
    if (was < top && s.fares >= top) GAME.hud.message('VERDE CABS is the busiest firm on the island — $' + rate('cabs0').toLocaleString() + ' a day.', 4);
  }

  // a thief at one of yours runs with the till (streetlife.js)
  function robbed(id) {
    if (!owns(id)) return 0;
    var t = till(id);
    prefs().till[id] = 0;
    return t;
  }

  return {
    DEFS: DEFS,
    rows: rows, act: act, update: update, robbed: robbed, fare: fare,
    owns: owns, till: till, cap: cap, rate: rate,
    get fares() { return prefs().fares; },
    get count() { var n = 0, o = prefs().owned; for (var k in o) if (o[k] && DEFS[k]) n++; return n; },
    get total() { return Object.keys(DEFS).length; },
    // headless: a stretch of trading without sitting through it
    accrue: function (secs) { update(secs); },
    reset: function () { GAME.prefs = GAME.prefs || {}; GAME.prefs.business = { owned: {}, till: {}, told: {}, fares: 0 }; }
  };
})();
