// Lola, as the voice in your ear and not only the one with work for you.
//
// The first time something happens that the game never explains — a cassette
// picked up off the pavement, a ramp that pays, a star, a boat — nobody said
// what it was or why it mattered. Now Lola pages it, once: the first tape,
// the first jump, the first star, the first time in each kind of vehicle, the
// first shift on offer, the first night in hospital. Each line is said once
// for the life of the save, and TIPS on the pause screen turns them off for
// anybody who knows the town already.
GAME.lola = (function () {
  function K(code) { return GAME.controls ? GAME.controls.label(code) : code.replace(/^Key/, ''); }
  function onPad() { return !!(GAME.controls && GAME.controls.usingPad && GAME.controls.usingPad()); }
  function touch() { return !!GAME.isTouch; }
  // the lines, written as she talks; a function where it names a control
  var TIPS = {
    tape: "Itu Kotak Pizza Emas HAP! Tersebar 30 kotak rahasia di Malang dan Madura. Masing-masing beri bonus uang tunai. Radar akan berkedip saat kamu dekat dengannya. Kumpulkan semuanya!",
    stunt: "Lompatan Akrobatik Unik! Setiap tanjakan rintangan di kota memberi uang tunai saat berhasil kamu lewati pertama kali. Makin kencang makin tinggi nilainya!",
    islaJump: "Pulau Madura punya 10 titik lompatan akrobatik tersendiri — kumpulkan semuanya untuk hadiah bonus besar!",
    star: "Kamu dicari polisi! Sembunyi dari pandangan patroli agar bintang buronan mereda. Ganti cat di bengkel respray bisa kurangi 1-2 bintang, atau sogok petugas kantor polisi!",
    stars3: "Bintang 3: Wajahmu sudah masuk DPO, ganti cat takkan mempan! Putus kontak pandang dan bersembunyi, atau tidur di safehouse.",
    wasted: "Kamu selamat! Rumah sakit memungut biaya perawatan dan senjatamu disita. Kalau punya safehouse sendiri, kamu akan siuman di sana tanpa kehilangan apa pun.",
    busted: "Terciduk polisi! Mereka sita senjatamu dan denda uang. Lain kali kabur sebelum mereka mengepung mobilmu!",
    boat: "Speedboat air! Mobil polisi tak bisa mengejar di air — tapi hati-hati patroli laut. Di selat juga banyak misi kurir.",
    heli: function () { return touch() ? "Sekarang kamu terbang! Tombol ATAS dan BAWAH untuk kendalikan ketinggian. Awas helikopter patroli polisi!"
      : "Sekarang kamu terbang! Tombol " + K("Space") + " naik, " + K("ShiftLeft") + " turun. Batas ketinggian 200 meter. Awas helikopter patroli!"; },
    plane: function () { return "Landasan pacu di depan. Tambah kecepatan, angkat moncong pesawat. Jika darurat, tekan " + (touch() ? "KELUAR" : K("KeyF")) + " untuk terjun payung."; },
    swim: "Berenang di air? Kamu tak bisa pegang senjata di air. Segera naik ke pantai atau dermaga terdekat.",
    respray: "Cat baru, identitas baru! Kurangi hingga 2 bintang buronan. Di atas bintang 3 polisi hafal wajahmu.",
    job: function () { return "Kendaraan ini punya shift kerja! Tekan " + (touch() ? "JOB" : K("KeyJ")) + " untuk mulai shift — antar pizza, taksi, atau ambulans!"; },
    shop: "Toko jalanan: Berdiri di lingkaran cahaya depan pintu. Senjata, baju, mobil, atau beli properti.",
    home: "Safehouse tempat tinggalmu. Tidur untuk lewati 8 jam, hilangkan status buronan, dan simpan permainan.",
    casino: "Kasino Lucky Gull! Uji keberuntunganmu, tonton pacuan kuda, atau pulihkan energimu di bar.",
    derby: "Pacuan Kuda Gull Downs! Pilih kuda jagoan dan pasang taruhanmu.",
    wardrobe: "Lemari pakaianmu! Ganti baju gratis kapan saja sesuai koleksimu.",
    robbery: "Membobol kasir? Arahkan senjatamu dan jangan lengah. Alarm berbunyi, segera cari jalan kabur!",
    business: "Bisnis pribadi HAP! Kasir terisi uang omset tiap hari. Jangan lupa ambil sebelum dibobol maling.",
    photo: function () { return "Jepretan mantap! Foto tersimpan di album — " + (touch() ? "JEDA" : "Esc") + ", lalu FOTO — bisa kamu unduh langsung."; }
  };
  function prefs() { GAME.prefs = GAME.prefs || {}; return GAME.prefs; }
  function seen() { var p = prefs(); return p.lolaSeen || (p.lolaSeen = {}); }
  function tipsOn() { return !prefs().tipsOff; }

  // The first time `key` comes up: say it (if tips are on) and remember it
  // was said either way, so switching tips back on later does not bring a
  // backlog of everything that happened while they were off.
  function first(key) {
    var line = TIPS[key];
    if (!line) return false;
    var s = seen();
    if (s[key]) return false;
    s[key] = true;
    if (GAME.save) GAME.save();
    if (!tipsOn() || !GAME.hud || !GAME.hud.pager) return false;
    GAME.hud.pager('LOLA', typeof line === 'function' ? line() : line);
    if (GAME.track) GAME.track('tip-' + key);
    return true;
  }
  function setTips(on) {
    prefs().tipsOff = !on;
    if (GAME.save) GAME.save();
  }

  // ---------- call her ----------
  // Lola as an assistant you can ask, not only a pager that goes off: L (or
  // ASK LOLA on the pause screen, which is how a phone reaches her) and she
  // asks what she can do for you — what to do next, how to lose the law,
  // where the money is, the way to a shop or home, what a thing is, how you
  // are doing, the controls. Where an answer is a place, she marks it on
  // your map. The game holds still while you talk, as it does on the map.
  var view = null, sel = 0, opts = [];
  function $(id) { return document.getElementById(id); }
  function F() { return GAME.focus(); }
  function dist(x, z) { var f = F(); return Math.hypot(x - f.x, z - f.z); }
  function far(x, z) {
    var d = dist(x, z);
    return d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km';
  }
  // which way, as the map has it: north is up the map (-z), east is right (+x)
  function way(x, z) {
    var f = F(), a = Math.atan2(x - f.x, -(z - f.z)) * 180 / Math.PI;
    return ['utara', 'timur laut', 'timur', 'tenggara', 'selatan', 'barat daya', 'barat', 'barat laut'][Math.round(((a + 360) % 360) / 45) % 8];
  }
  function there(x, z) { return far(x, z) + ' ke arah ' + way(x, z); }
  function islaOpen() { return !GAME.isla || GAME.isla.isOpen(); }
  function onIsla(x, z) { return !!(GAME.isla && GAME.isla.contains && GAME.isla.contains(x, z)); }
  function reachable(x, z) { return islaOpen() || !onIsla(x, z); }
  function nearest(list, xz) {
    var best = null, bd = 1e18;
    list.forEach(function (it) {
      var p = xz(it);
      if (!p || !reachable(p.x, p.z)) return;
      var d = dist(p.x, p.z);
      if (d < bd) { bd = d; best = { it: it, x: p.x, z: p.z }; }
    });
    return best;
  }
  function locs(kind) { return GAME.shops && GAME.shops.locations ? GAME.shops.locations().filter(function (l) { return l.kind === kind && l.at; }) : []; }
  function mark(x, z, what) {
    return { label: '📍 TANDAI DI PETA SAYA', fn: function () {
      if (GAME.nav) GAME.nav.setDest(x, z);
      close();
      if (GAME.hud && GAME.hud.pager) GAME.hud.pager('LOLA', 'Ditandai di peta: ' + what + '. Ikuti garis hijau di radarmu.');
    } };
  }

  // -- the answers --
  function nextThing() {
    var M = GAME.missions, a = M && M.active;
    if (!a && GAME.guide && GAME.guide.step) return { say: GAME.guide.now() };
    if (a) {
      return { say: 'Kamu sedang menjalankan misi ' + a.def.name + ': ' + (M.objectiveText() || 'tuntaskan misi') +
        '. Selesaikan misi ini — atau ' + (touch() || onPad() ? 'BATALKAN di layar jeda' : K('KeyX') + ' dua kali') + ' jika ingin membatalkan.' };
    }
    var bests = GAME.bests || {};
    var fmt = function (v) { return GAME.fmtRp ? GAME.fmtRp(v) : ('Rp ' + v + 'K'); };
    var kindMap = { race: 'balapan liar', courier: 'pengantaran HAP Pizza', takedown: 'penumpasan sindikat', rampage: 'rusuh senjata' };
    // 1. Prioritize the exact sequential Main Story mission (M.nextMain())!
    if (M && M.storyProgress) {
      var sp = M.storyProgress();
      if (sp.next && sp.next.start) {
        var md = sp.next;
        var mKind = kindMap[md.type] || 'misi utama';
        var acts = [mark(md.start.x, md.start.z, '⭐ ' + md.name)];
        acts.push({ label: '📜 LIHAT ALUR CERITA (' + sp.done + '/' + sp.total + ')', fn: function () { answer(storyTrack()); } });
        return {
          say: '⭐ MISI UTAMA AKTIF (' + sp.actName + ' · ' + (sp.done + 1) + '/' + sp.total + '): ' + md.name +
            ' (' + mKind + ', hadiah ' + fmt(md.reward || 0) + ') berada ' + there(md.start.x, md.start.z) +
            '. Ikuti lingkaran emas berdenyut di peta — misi berikutnya baru terbuka setelah ini tuntas!',
          acts: acts
        };
      }
      if (sp.blocked && sp.blocked.isla && !islaOpen()) {
        var up = GAME.isla && GAME.isla.unlockProgress ? GAME.isla.unlockProgress() : { done: sp.done, need: 4 };
        var leftSide = M.DEFS.filter(function (d) { return !d.isMain && bests[d.id] === undefined && M.defAvailable(d); });
        var ns = nearest(leftSide, function (d) { return d.start; });
        var sActs = ns ? [mark(ns.x, ns.z, ns.it.name)] : [];
        return {
          say: 'Misi utama berikutnya (' + sp.blocked.name + ') berada di Pulau Madura, tapi Jembatan Suramadu masih ditutup polisi (' +
            up.done + '/' + up.need + ' misi). ' + (ns ? 'Selesaikan misi sampingan ' + ns.it.name + ' (' + there(ns.x, ns.z) + ') untuk mempercepat pembukaan jembatan!' : 'Taklukkan misi sampingan atau lompatan akrobatik dulu!'),
          acts: sActs
        };
      }
    }
    // 2. All 11 Main Story missions complete -> recommend nearest AVAILABLE side mission
    var left = M ? M.DEFS.filter(function (d) { return bests[d.id] === undefined && M.defAvailable && M.defAvailable(d); }) : [];
    var n = nearest(left, function (d) { return d.start; });
    if (n) {
      var d = n.it, kind = kindMap[d.type] || 'misi sampingan';
      return {
        say: 'Seluruh 11 Misi Utama sudah tamat! Misi sampingan terdekat: ' + d.name + ' (' + kind + ', hadiah ' + fmt(d.reward || 0) + '), ' + there(n.x, n.z) + '.',
        acts: [mark(n.x, n.z, d.name)]
      };
    }
    var ST = GAME.stunts, T = GAME.tapes;
    if (ST && ST.found < ST.total) return { say: 'Semua misi di daftarku sudah selesai — hebat! Masih ada lompatan akrobatik yang belum kamu taklukkan (' + ST.found + ' dari ' + ST.total + '), dan radarmu akan berkilau jika dekat kotak pizza rahasia.' };
    return { say: 'Jujur? Kamu sudah menamatkan semuanya. Nikmati uangmu — kasino di dermaga siap menyambutmu.' };
  }
  function storyTrack() {
    var M = GAME.missions;
    if (!M || !M.storyProgress) return { say: 'Data cerita belum siap.' };
    var sp = M.storyProgress();
    var fmt = function (v) { return GAME.fmtRp ? GAME.fmtRp(v) : ('Rp ' + v + 'K'); };
    var list = sp.mains.map(function (d, idx) {
      var done = M.isDone(d), isNext = sp.next && sp.next.id === d.id;
      var ico = done ? '✅' : isNext ? '⭐' : '🔒';
      var lbl = ico + ' [B' + d.act + '] ' + (idx + 1) + '. ' + d.name + ' (' + fmt(d.reward || 0) + ')';
      return {
        label: lbl,
        fn: function () {
          if (done) {
            answer({ say: '✅ ' + d.name + ' sudah kamu selesaikan! Kamu tetap bisa mampir ke lingkarannya jika ingin main ulang.', acts: d.start ? [mark(d.start.x, d.start.z, d.name)] : [] });
          } else if (isNext && d.start) {
            answer({ say: '⭐ Ini misi utamamu sekarang: ' + d.name + ' (' + there(d.start.x, d.start.z) + '). Hadiah ' + fmt(d.reward || 0) + '.', acts: [mark(d.start.x, d.start.z, '⭐ ' + d.name)] });
          } else {
            var pre = M.DEFS.filter(function (x) { return x.id === d.prereq; })[0];
            answer({ say: '🔒 ' + d.name + ' masih terkunci. Selesaikan dulu misi sebelumnya: ' + (pre ? pre.name : 'misi aktif sekarang') + '!' });
          }
        }
      };
    });
    return {
      say: 'Progres Cerita Utama: ' + sp.done + ' dari ' + sp.total + ' misi selesai (' + sp.actName + '). Pilih misi untuk lihat detail atau tandai GPS:',
      list: list
    };
  }

  function theLaw() {
    var w = GAME.police.wanted, acts = [];
    if (w <= 0) return { say: 'Kamu bersih dari buronan polisi. Pertahankan — ingat, kalau mobil patroli berhenti di sampingmu, mereka bisa langsung memborgolmu keluar mobil.' };
    var rs = nearest(GAME.city.pois.resprays || [], function (r) { return r.door; });
    var desk = nearest(locs('bribe'), function (l) { return l.at; });
    var home = nearest(locs('safehouse').filter(function (l) { return GAME.shops.owns(l.sh.id); }), function (l) { return l.at; });
    var say;
    if (w <= 2) {
      say = (w === 1 ? 'Bintang 1 buronan.' : 'Bintang 2 buronan.') + ' Hilangkan pandangan polisi dan sembunyi sampai buronan reda. Atau cat ulang kendaraanmu: ' +
        (rs ? 'bengkel cat terdekat ada ' + there(rs.x, rs.z) + '.' : 'semua bengkel cat bisa membantumu.');
      if (rs) acts.push(mark(rs.x, rs.z, 'bengkel cat'));
    } else {
      say = w + ' bintang buronan — polisi mengenali wajahmu, cat mobil saja tidak cukup. Sembunyi rapat-rapat, atau temui petugas piket' +
        (desk ? ' di kantor polisi ' + there(desk.x, desk.z) : '') + ' — dia bisa hilangkan berkas buronmu dengan uang pelicin.' +
        (home ? ' Atau pulang ke safehouse dan istirahat tidur: rumahmu ' + there(home.x, home.z) + '.' : '');
      if (desk) acts.push(mark(desk.x, desk.z, 'petugas piket polisi'));
    }
    if (home && w <= 2) say += ' Safehouse milikmu ada ' + there(home.x, home.z) + ' — tak ada yang bisa melihat ke dalam.';
    if (home) acts.push({ label: '🏠 TANDAI SAFEHOUSE', fn: mark(home.x, home.z, home.it.sh.name).fn });
    return { say: say, acts: acts };
  }
  function money() {
    var bests = GAME.bests || {}, M = GAME.missions, ST = GAME.stunts, T = GAME.tapes;
    var left = M ? M.DEFS.filter(function (d) { return bests[d.id] === undefined && (!d.isla || islaOpen()); }).length : 0;
    var lines = [];
    lines.push('Pekerjaan sampingan selalu menghasilkan cuan: naik taksi, ambulans, atau mobil polisi dan tekan ' + (touch() ? 'JOB' : K('KeyJ')) + '.' + (islaOpen() ? ' Truk es krim di pulau seberang juga punya rute keliling — bunyikan klakson untuk mainkan jingle.' : ''));
    if (left) lines.push(left + ' misiku masih menunggumu, dan kemenangan pertama tiap misi memberi bayaran tertinggi.');
    if (ST && ST.found < ST.total) lines.push((ST.total - ST.found) + ' lompatan akrobatik masih memberi bonus uang tunai.');
    if (T && T.found < T.total) lines.push((T.total - T.found) + ' kotak pizza emas tersembunyi di kota, masing-masing bernilai uang tunai.');
    var B = GAME.business;
    if (B && B.count < B.total) lines.push('Atau beli aset bisnis pasif: pangkas rambut, toko busana, toko kelontong, bar di Lucky Gull, atau TAKSI VERDE di pulau seberang — uang kasir terisi tiap hari.');
    else if (B && B.count) lines.push('Bisnismu sedang menghasilkan uang kas — datangi dan ambil uang di kasir toko.');
    lines.push('Kamu juga bisa dengar gosip warga di Warkop Kayutangan 24 Jam untuk memicu event jalanan berhadiah uang, main di Kasino Lucky Gull / Retro Arcade, atau koleksi Easter Egg Kaset OST GTA VI (Rp 5 Jt) di Toko Baju THREADS!');
    return { say: lines.join(' ') };
  }
  var PLACES = [
    ['outlet_sitirejo', '🍕 OUTLET HAP PIZZA SITIREJO', 'Outlet HAP Pizza Sitirejo'],
    ['club_kayutangan', '🎶 KAYUTANGAN NIGHT CLUB', 'Kayutangan Night Club'],
    ['warkop_kayutangan', '☕ ANGKRINGAN & WARKOP 24 JAM', 'Warkop Kayutangan 24 Jam'],
    ['arcade_malang', '🕹️ MALANG RETRO ARCADE', 'Malang Retro Arcade'],
    ['beach_shack', '🥥 PANTAI & GUBUK KELAPA MUDA', 'Gubuk Es Kelapa Muda Pantai'],
    ['dress', '👕 TOKO BAJU & KASET OST (THREADS)', 'toko pakaian'],
    ['hardware', '🔫 SENJATA & AMUNISI', 'toko senjata'],
    ['barber', '💈 POTONG RAMBUT', 'barbershop'],
    ['showroom', '🏎 KENDARAAN BARU', 'dealer mobil'],
    ['home', '🏠 SAFEHOUSE SAYA', 'safehouse'],
    ['casino', '🎰 KASINO LUCKY GULL', 'kasino'],
    ['hospital', '➕ RUMAH SAKIT', 'rumah sakit'],
    ['bribe', '🚔 KANTOR POLISI (SOGOK)', 'kantor polisi']
  ];
  function placeOf(kind) {
    if (kind === 'outlet_sitirejo') return { it: { name: 'OUTLET HAP PIZZA SITIREJO' }, x: 339.5, z: 68 };
    if (kind === 'club_kayutangan') return { it: { name: 'KAYUTANGAN NIGHT CLUB' }, x: -124, z: -36.2 };
    if (kind === 'warkop_kayutangan') return { it: { name: 'WARKOP KAYUTANGAN 24 JAM' }, x: -24, z: -35.2 };
    if (kind === 'arcade_malang') return { it: { name: 'MALANG RETRO ARCADE' }, x: 24, z: 33.2 };
    if (kind === 'beach_shack') return { it: { name: 'GUBUK ES KELAPA MUDA PANTAI' }, x: 376.4, z: 128 };
    if (kind === 'hospital') return nearest(GAME.city.pois.hospitals || [], function (h) { return h; });
    if (kind === 'home') {
      var owned = locs('safehouse').filter(function (l) { return GAME.shops.owns(l.sh.id); });
      return nearest(owned.length ? owned : locs('safehouse'), function (l) { return l.at; });
    }
    return nearest(locs(kind), function (l) { return l.at; });
  }
  function takeMe() {
    return { say: 'Mau ke mana? Aku tandai lokasinya di petamu.', list: PLACES.map(function (p) {
      return { label: p[1], fn: function () {
        var n = placeOf(p[0]);
        if (!n) { answer({ say: 'Belum ada lokasi seperti itu yang bisa kutunjukkan saat ini.' }); return; }
        var name = p[0] === 'home' && n.it.sh ? (GAME.shops.owns(n.it.sh.id) ? n.it.sh.name : n.it.sh.name + ' (dijual)') : n.it.name || p[2];
        answer({ say: (name || p[2]) + ' ada ' + there(n.x, n.z) + '.', acts: [mark(n.x, n.z, name || p[2])] });
      } };
    }) };
  }
  var TOPICS = [['tape', 'Kotak Pizza Emas'], ['stunt', 'Lompatan Akrobatik'], ['star', 'Polisi & Buronan'], ['job', 'Pekerjaan Kendaraan'],
    ['shop', 'Toko-toko'], ['home', 'Safehouse Properti'], ['wardrobe', 'Lemari Pakaian'], ['casino', 'Kasino & Judi'], ['derby', 'Taruhan Kuda'],
    ['boat', 'Perahu & Speedboat'], ['heli', 'Helikopter'], ['plane', 'Pesawat Terbang'], ['swim', 'Berenang di Air'], ['respray', 'Bengkel Cat Mobil'], ['photo', 'Kamera Foto']];
  function explain() {
    return { say: 'Tanyakan saja. Apa yang ingin kamu ketahui?', list: TOPICS.map(function (t) {
      return { label: t[1].toUpperCase(), fn: function () { answer({ say: lineOf(t[0]) }); } };
    }) };
  }
  function lineOf(k) { var l = TIPS[k]; return typeof l === 'function' ? l() : l; }

  // ---------- Costa Rosa, as she tells it ----------
  // Where and when you are, whose streets these are, who else is in town:
  // on a first run she tells it face to face before she offers to show you
  // around (introScene, guide.js), and TELL ME ABOUT COSTA ROSA has it to
  // read any time after. Each part says where the story has got to.
  function beat(id) { return !!(GAME.bests && GAME.bests[id] !== undefined); }
  var WORLD = [
    ['🙋 SIAPA KAMU, LOLA?', function () {
      return 'Lola. Aku datang ke kota ini bawa satu koper tahun 1979, dan sekarang Ocean Strip Wagir ini urusanku — kafe, tempat nongkrong, dan motor skuter kencang yang lalu lalang. ' +
        'Siapa pun yang butuh orderan lancar di Wagir pasti kontak aku. Lingkaran di petamu itu misi dari kita. Kru kita pakai warna pink!';
    }],
    ['🌴 WAGIR VICE CITY, 1986', function () {
      return 'Wagir Vice City, 1986. Gemerlap neon, pohon palem, dan aroma gurih HAP Pizza! Dua wilayah: Kota Wagir di pesisir ini — pantai, pusat kota, dan pelabuhan — ' +
        'dan Isla Madura di seberang selat. Siang terik, malam syahdu, radio Wagir gak pernah padam, dan semua orang cari cuan Rupiah!';
    }],
    ['🏙 WILAYAH KOTA WAGIR', function () {
      return 'Ada empat distrik utama di Wagir: OCEAN STRIP di pinggir pantai (ada kasino Lucky Gull, bianglala, klub malam, dan Bank Wagir). ' +
        'CENTRO ALTO di pusat kota (menara pencakar langit tertinggi berlogo HAP Pizza dan studio rekaman). PUERTO VIEJO di pelabuhan (kontainer, derek ekspor, dan bandara). ' +
        'Dan LAS COLINAS di perbukitan (rumah sakit, pangkas rambut, stadion, dan vila megah Salazar di puncak).';
    }],
    ['🌉 ISLA MADURA (PULAU SEBERANG)', function () {
      var dorado = beat('hit2') ? 'sudah wilayah kita' : 'sarang Rico';
      if (!islaOpen()) return 'Di seberang selat. Dua jembatan utama masih ditutup penjagaan polisi Wagir. ' +
        'Selesaikan empat misiku atau taklukkan lompatan akrobatik di kota ini, maka jembatan akan dibuka lebar!';
      return 'Jembatan sudah dibuka! PUERTO DORADO adalah dermaga pulau seberang. ALTA VERDE di perbukitan kelok sembilan, dan MIRADOR ada mercusuar serta observatorium bintang.';
    }],
    ['🎨 GENG & KELOMPOK', function () {
      if (beat('hit2')) return 'Dulu ada dua kubu di kota ini. Kelompok Rico Salazar serba hitam ungu, dan kru kita yang setia dengan HAP Pizza serba pink putih. Rico sudah tumbang, kota ini aman untuk kita semua!';
      var harbour = beat('hit1') ? 'Pelabuhan Puerto Viejo sudah jadi milik kita' : 'Dia masih kuasai dermaga pelabuhan';
      return 'Dua kubu di kota ini: Rico SALAZAR dan antek-anteknya di mobil sedan hitam. ' + harbour + '. Kru kita berjaket pink putih dan motor skuter kencang selalu membelamu. Waspada kalau masuk daerah Rico!';
    }],
    ['🚓 KEPOLISIAN WAGIR VICE CITY', function () {
      return 'Polres Wagir Vice City. Kalau kamu bikin onar di tempat umum, bintang buronanmu naik — makin tinggi bintang, makin beringas patroli yang dikerahkan: mobil patroli, barikade ranjau paku, helikopter pemburu, sampai panser militer! ' +
        'Hilangkan buronan dengan sembunyi, cat ulang kendaraan di bengkel, atau istirahat di Safehouse.';
    }]
  ];
  function costaRosa() {
    return { say: 'Santai sejenak. Apa yang ingin kamu ketahui tentang Wagir?', list: WORLD.map(function (w) {
      return { label: w[0], fn: function () { answer({ say: w[1](), list: [{ label: '↩ INFO LAINNYA', fn: function () { answer(costaRosa()); } }] }); } };
    }) };
  }
  // the first run: hers, face to face, where you stand — then `then` (her
  // offer to show you around). False when there is no scene to be had.
  function introScene(then) {
    if (!GAME.scenes) return false;
    var lines = [
      ['lola', 'Selamat datang di Sitirejo, Wagir! Saya Lola — koordinator pesanan HAP Pizza se-Malang Raya.'],
      ['you', 'Saya kurir baru HAP Pizza. Wilayah mana saja yang kita kuasai?'],
      ['lola', 'Kekuasaan kita mencakup Malang Raya: Sitirejo Wagir, SUHAT, Kayutangan Heritage, Balai Kota Malang, Sukun, Singosari, Lawang, sampai Kepanjen & Turen!'],
      ['lola', 'Dan di seberang selat ada Pulau Madura (Bangkalan) yang terhubung lewat Jembatan Suramadu megah.'],
      ['lola', 'Jembatan Suramadu sementara dijaga ketat sampai kamu buktikan reputasi delivery hebat di Malang Raya!'],
      ['you', 'Siap, langsung tancap gas motor HAP Delivery!'],
      ['lola', 'Pegang kunci motor HAP Delivery di luar Sitirejo HQ, antar pesanan selagi hangat, dan hindari razia polisi!']
    ];
    return GAME.scenes.play({ id: 'lola-intro', shots: [{ set: 'here', cast: ['lola', 'you'], lines: lines }] }, function () { if (then) then(); });
  }
  function howAmI() {
    var bests = GAME.bests || {}, M = GAME.missions, ST = GAME.stunts, T = GAME.tapes, P = GAME.player, done = 0;
    if (M) M.DEFS.forEach(function (d) { if (bests[d.id] !== undefined) done++; });
    var homes = GAME.shops ? locs('safehouse').filter(function (l) { return GAME.shops.owns(l.sh.id); }).length : 0;
    var g = GAME.shops && GAME.shops.garage ? GAME.shops.garage().length : 0;
    var pct = Math.round(100 * (done + (ST ? ST.found + (ST.islaFound || 0) : 0) + (T ? T.found : 0)) /
      Math.max(1, (M ? M.DEFS.length : 0) + (ST ? ST.total + (ST.islaTotal || 0) : 0) + (T ? T.total : 0)));
    return { say: 'Misi daftarku selesai: ' + done + ' dari ' + (M ? M.DEFS.length : 0) + '. Lompatan akrobatik: ' + (ST ? ST.found + ' dari ' + ST.total : '—') +
      (ST && ST.islaTotal && islaOpen() ? ', dan ' + ST.islaFound + ' dari ' + ST.islaTotal + ' di pulau seberang' : '') + '. Kotak pizza emas: ' + (T ? T.found + ' dari ' + T.total : '—') +
      (GAME.strangers ? '. Warga tertolong: ' + GAME.strangers.done + ' dari ' + GAME.strangers.total : '') +
      (GAME.heist && (GAME.heist.offered() || GAME.heist.step > 0) ? '. Bobol brankas: ' + Math.min(GAME.heist.step, 4) + ' dari 4 tahap' : '') +
      (GAME.business && GAME.business.count ? '. Bisnis dimiliki: ' + GAME.business.count + ' dari ' + GAME.business.total : '') +
      '. Kamu memegang uang Rp ' + P.cash.toLocaleString('id-ID') + ', memiliki ' + homes + ' dari 3 properti' + (g ? ' dan ' + g + ' kendaraan di garasi' : '') +
      '. Sekitar ' + pct + '% wilayah Wagir Vice City sudah kamu kuasai. ' + (pct < 25 ? 'Masih banyak petualangan menunggu!' : pct < 75 ? 'Perkembanganmu luar biasa!' : 'Hampir tamat sempurna, bos!') };
  }
  // the Savings & Loan: where it stands, and the next part to go and do
  function bigScore() {
    var H = GAME.heist, b = H.board();
    return { say: b.say, list: b.next ? [{ label: '▶ ' + b.next, fn: function () { close(); H.begin(); } }] : [] };
  }
  function controlsHelp() {
    if (onPad()) return { say: 'Analog kiri untuk gerak, analog kanan untuk kamera. RT serang/gas, LT bidik/rem. ' +
      'A sprint/rem tangan, X lompat/job, B pukul, Y naik/turun kendaraan. LB dan RB ganti target atau tembak samping, R3 klakson/sirine, L3 foto kamera, D-pad senjata & radio. ' +
      'BACK untuk peta. START layar jeda.' };
    if (touch()) return { say: 'Jempol kiri: di mana pun kamu sentuh adalah stik kemudi virtual. Kanan: TEMBAK, LOMPAT dan LARI di kaki, gas & rem di kendaraan. KELUAR untuk naik/turun mobil, JOB mulai shift kerja, 📢 klakson, 📷 potret kamera. PAUSE untuk peta, pengaturan, dan telepon aku.' };
    return { say: K('KeyW') + K('KeyA') + K('KeyS') + K('KeyD') + ' untuk bergerak/menyetir, mouse untuk kamera, klik kiri untuk serang/tembak, klik kanan (atau ' + K('Tab') + ') untuk bidik lock-on. ' +
      K('KeyF') + ' naik/turun kendaraan, ' + K('Space') + ' lompat/rem tangan, ' + K('ShiftLeft') + ' lari cepat sprint. ' + K('KeyJ') + ' mulai shift delivery pizza, ' + K('KeyG') + ' klakson, ' +
      K('KeyC') + ' foto kamera (' + K('KeyV') + ' lihat album), ' + K('KeyP') + ' buka peta, dan ' + K('KeyL') + ' telepon aku. Menu PENGATURAN KONTROL di layar jeda untuk atur tombol.' };
  }

  function topLevel() {
    var w = GAME.police && GAME.police.wanted > 0, law;
    var list = [
      { label: '🧭 APA YANG HARUS KULAKUKAN SEKARANG?', fn: function () { answer(nextThing()); } },
      { label: '📜 ALUR CERITA UTAMA (BABAK 1–3)', fn: function () { answer(storyTrack()); } },
      GAME.mysteries ? { label: '📓 JURNAL MISTERI & TEKA-TEKI (' + GAME.mysteries.found + '/' + GAME.mysteries.total + ')', fn: function () { close(); GAME.mysteries.openJournal(); } } : null,
      // her guided first day (guide.js), for anyone who turned it down or
      // walked off part way, until it has been seen through once
      GAME.guide && GAME.guide.canStart() ? { label: '🎓 PANDUAN KOTA (PANDUAN AWAL)', fn: function () { close(); GAME.guide.begin(); } } : null,
      // her big score, once the bridges are open (heist.js)
      GAME.heist && GAME.heist.offered() && !GAME.heist.busy ? { label: '💰 BOBOL BRANKAS AKBAR', fn: function () { answer(bigScore()); } } : null,
      law = { label: w ? '🚨 POLISI SEDANG MENGEJARKU!' : '🚨 BAGAIMANA CARA HILANGKAN BURONAN?', fn: function () { answer(theLaw()); } },
      { label: '💰 BAGAIMANA CARA DAPAT UANG?', fn: function () { answer(money()); } },
      { label: '📍 ANTAR SAYA KE SUATU TEMPAT', fn: function () { answer(takeMe()); } },
      { label: '📖 JELASKAN TENTANG…', fn: function () { answer(explain()); } },
      { label: '🌴 CERITAKAN TENTANG WAGIR VICE CITY', fn: function () { answer(costaRosa()); } },
      GAME.stats ? { label: '📊 STATISTIK & PENCAPAIAN KOTA (' + GAME.stats.gather().totalPct + '%)', fn: function () { close(); GAME.stats.open(); } } : null,
      { label: '📊 BAGAIMANA PROGRES SAYA?', fn: function () { answer(howAmI()); } },
      { label: '🎮 PETUNJUK KONTROL', fn: function () { answer(controlsHelp()); } },
      { label: '🍕 PESAN PIZZA SUNGGUHAN (WHATSAPP TOKO)', fn: function () {
        close();
        if (window.orderRealPizza) window.orderRealPizza();
      } },
      { label: '👋 TIDAK ADA, TERIMA KASIH', fn: close }
    ];
    list = list.filter(Boolean);
    // with the law on you, that comes first
    if (w) { list.splice(list.indexOf(law), 1); list.unshift(law); }
    var h = GAME.timeOfDay !== undefined && GAME.timeOfDay < 0.35 ? 'Begadang, kawan?' : 'Halo, kawan.';
    return { say: h + (w ? ' Kedengarannya situasimu sedang gawat.' : '') + ' Ada yang bisa kubantu?', list: list, top: true };
  }

  // -- the screen --
  function render() {
    var v = view;
    // (somebody else asking — a stranger on the pavement: strangers.js)
    $('lola-from').textContent = v.from || '📟 LOLA';
    $('lola-say').textContent = v.say;
    // whose face it is: hers, or the stranger asking (cast.js)
    var fc = $('lola-face'), id = v.face || (v.from ? GAME.cast && GAME.cast.idFor(v.from) : 'lola');
    if (fc && fc.getAttribute('data-who') !== String(id)) {
      fc.innerHTML = id && GAME.cast ? GAME.cast.portrait(id) : '';
      fc.setAttribute('data-who', String(id));
    }
    opts = (v.list || []).slice();
    (v.acts || []).forEach(function (a) { opts.push(a); });
    if (!v.top) {
      opts.push({ label: '↩ PERTANYAAN LAIN', fn: function () { show(topLevel()); }, back: true });
      opts.push({ label: '✓ TERIMA KASIH, LOLA', fn: close });
    }
    sel = Math.min(sel, opts.length - 1);
    var box = $('lola-opts');
    box.innerHTML = '';
    opts.forEach(function (o, i) {
      var b = document.createElement('div');
      b.className = 'lola-opt' + (i === sel ? ' sel' : '');
      b.textContent = o.label;
      b.addEventListener('click', function (e) { e.preventDefault(); sel = i; pick(); });
      box.appendChild(b);
    });
    var cur = box.children[sel];
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
    $('lola-hint').textContent = touch() ? 'Ketuk salah satu pilihan' : '↑↓ dan Enter, atau klik pilihan  ·  Esc ' + (v.escSays || 'untuk kembali');
  }
  function show(v) {
    view = v; sel = 0; render();
    // a word or two of it in their voice, as the card comes up
    var id = v.face || (v.from ? GAME.cast && GAME.cast.idFor(v.from) : 'lola');
    if (id && GAME.cast) GAME.cast.say(id, v.say, 1.4);
  }
  function answer(v) { if (GAME.audio) GAME.audio.cashTick(); show(v); }
  // a choice is an answer: whatever it does, closing after it is not a no
  function pick() { var o = opts[sel]; if (o) { onClose = null; o.fn(); } }
  function open() {
    if (GAME.lolaOpen || !GAME.started || GAME.mapOpen || GAME.shopOpen || GAME.shareOpen) return false;
    if (GAME.player.state !== 'alive') return false;
    if (GAME.paused) GAME.togglePause();
    GAME.lolaOpen = true;
    var scr = $('lola-screen');
    // a click or a tap off her card closes it, as Esc does at her top level
    if (!scr.__offCard) {
      scr.__offCard = true;
      scr.addEventListener('click', function (e) { if (e.target === scr) { e.preventDefault(); close(); } });
    }
    scr.style.display = 'flex';
    if (GAME.audio && GAME.audio.pagerBeep) GAME.audio.pagerBeep();
    if (GAME.releasePointer) GAME.releasePointer();
    if (GAME.syncOverlayMusic) GAME.syncOverlayMusic();
    show(topLevel());
    if (GAME.track) GAME.track('lola-called');
    return true;
  }
  // Open on a question of somebody else's (guide.js), rather than her menu.
  // Closing it without an answer — Esc, L, B — is an answer too: onClose.
  var onClose = null;
  function offer(v) {
    if (!open()) return false;
    onClose = v.onClose || null;
    show(v);
    return true;
  }
  function close() {
    if (!GAME.lolaOpen) return;
    var then = onClose;
    onClose = null;
    GAME.lolaOpen = false;
    $('lola-screen').style.display = 'none';
    if (GAME.cast) GAME.cast.hush();
    if (GAME.syncOverlayMusic) GAME.syncOverlayMusic();
    if (GAME.regainPointer) GAME.regainPointer();
    if (then) then();
  }
  function key(code) {
    if (code === 'ArrowDown' || code === 'KeyS') { sel = (sel + 1) % opts.length; render(); }
    else if (code === 'ArrowUp' || code === 'KeyW') { sel = (sel - 1 + opts.length) % opts.length; render(); }
    else if (code === 'Enter' || code === 'Space' || code === 'KeyE') pick();
    else if (code === 'Escape' || code === 'Backspace' || code === 'KeyL') { if (view && !view.top) show(topLevel()); else close(); }
    else if (/^Digit[1-9]$/.test(code)) { var n = +code.slice(5) - 1; if (n < opts.length) { sel = n; pick(); } }
  }

  return {
    first: first,
    setTips: setTips,
    introScene: introScene,
    // headless: the world as she tells it, part by part
    world: function () { return WORLD.map(function (w) { return { label: w[0], say: w[1]() }; }); },
    open: open,
    offer: offer,
    close: close,
    key: key,
    get isOpen() { return !!GAME.lolaOpen; },
    // headless: what is on offer, and choosing one by its label
    options: function () { return opts.map(function (o) { return o.label; }); },
    choose: function (re) { for (var i = 0; i < opts.length; i++) if (re.test(opts[i].label)) { sel = i; pick(); return true; } return false; },
    get says() { return view ? view.say : ''; },
    get tips() { return tipsOn(); },
    keys: function () { return Object.keys(TIPS); },
    // headless: what a tip says, as it would be said now
    line: function (key) { var l = TIPS[key]; return typeof l === 'function' ? l() : l; }
  };
})();
