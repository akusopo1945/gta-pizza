// The papers. After the big moments — a manhunt you slipped, an armoured van
// hit, a getaway stopped by somebody passing, Rico Salazar's last ride — the
// next morning's front page slides in for a few seconds: the masthead, the
// date, the headline, and the scene in newsprint grey (photo.js takes it).
//
// It never stops the game: it hangs at the top of the screen, waits out any
// menu or map, goes when it has been read, and a click sends it away sooner.
// The same kind of story twice reads differently, and a big one comes once.
GAME.herald = (function () {
  var SHOW = 9, COOLDOWN = 150;   // seconds on screen, and between front pages
  var lastT = -1e9, queue = [], showing = null, showT = 0, el = null, printed = [], total = 0;
  var MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  // what each kind of story says, by how many times it has run before
  var STORIES = {
    manhunt: [
      function (o) { return { head: 'PENCARIAN BURONAN NIHIL HASIL', sub: 'Pengejaran ' + o.stars + ' bintang di seluruh kota resmi dihentikan. "Kami sempat mengepungnya, lalu dia lenyap tanpa jejak," ungkap kapten polisi yang enggan disebut namanya.' }; },
      function (o) { return { head: 'POLISI KEHILANGAN JEJAK BURONAN LAGI', sub: 'Mobil patroli, barikade jalan, hingga helikopter dikerahkan, namun nihil tangkapan. Kepolisian menyatakan sedang "mengevaluasi prosedur operasi."' }; },
      function (o) { return { head: 'SIAPAKAH SOSOK HANTU DI WAGIR VICE CITY?', sub: 'Satu lagi pengejaran ' + o.stars + ' bintang berakhir dengan jalanan kosong. Petugas secara anonim mengakui tak memiliki nama maupun wajah pelaku.' }; }
    ],
    van: [
      function () { return { head: 'MOBIL LAPIS BAJA DIRAMPOK DI SIANG BOLONG', sub: 'Petugas keamanan syok namun selamat saat kantong uang kas raib. Pihak perusahaan sekuriti mengaku "sangat malu atas insiden ini."' }; },
      function () { return { head: 'PERAMPOKAN MOBIL KEAMANAN KEMBALI TERJADI', sub: 'Perusahaan keamanan menggandakan personel kawal di tiap rute patroli. Pihak asuransi mempertanyakan efektivitas pengamanan kota.' }; }
    ],
    hero: [
      function (o) { return o.what === 'thief'
        ? { head: 'WARGA PEMBERANI GAGALKAN PERAMPOKAN', sub: 'Seorang warga melumpuhkan pelaku yang kabur dari ' + (o.shop || 'pertokoan') + ' membawa uang kas. "Aksi spontan luar biasa," tutur saksi mata.' }
        : { head: 'PELARIAN PELAKU BERAKHIR MENABRAK BARIKADE', sub: 'Mobil buronan diserempet dan disudutkan warga di tengah pengejaran polisi. Kepolisian menyampaikan terima kasih resmi.' }; },
      function (o) { return { head: 'SOSOK MISTERIUS PEMBASMI KEJAHATAN BERAKSI LAGI', sub: 'Satu lagi penjahat tertangkap berkat orang asing yang enggan meninggalkan nama. Pihak kepolisian sangat bersyukur.' }; }
    ],
    samaritan: [
      function () { return { head: 'SOSOK ASING PENOLONG WARGA', sub: 'Ketinggalan angkot, motor dicuri, anjing hilang, sampai kencan darurat — Wagir Vice City penuh cerita sosok baik hati misterius beraroma pizza segar.' }; }
    ],
    rico: [
      function () { return { head: 'PELARIAN RICO SALAZAR BERAKHIR DI MARINA', sub: 'Rico Salazar, penguasa pelabuhan lama, akhirnya tumbang di dermaga saat air pasang. Pesisir kota kini resmi dikuasai oleh Lola Reyes.' }; }
    ],
    heist: [
      function (o) { return { head: 'BRANKAS BAJA BANK WAGIR BERSIH DIKOCOK', sub: o.alarm
        ? 'Alarm berdering kencang, jalanan dipenuhi polisi, namun brankas tetap bersih dibobol. "Pelakunya sangat profesional," puji detektif dengan rasa kagum.'
        : 'Tak ada yang mendengar suara mencurigakan. Pintu brankas baja tebal terbuka mulus layaknya kaleng sarden, dan saksi tak ada yang bisa mengenali mobil kaburnya.' }; }
    ]
  };
  var ONCE = { rico: true, samaritan: true, heist: true };

  function prefs() { GAME.prefs = GAME.prefs || {}; return GAME.prefs; }
  function runs(kind) { var h = prefs().herald || {}; return h[kind] || 0; }
  function counted(kind) {
    var p = prefs(); p.herald = p.herald || {};
    p.herald[kind] = (p.herald[kind] || 0) + 1;
    if (GAME.save) GAME.save();
  }
  // the camera's way with the date: today's, in 1986
  function dateline() {
    var now = new Date(), d = new Date(1986, now.getMonth(), now.getDate());
    return DAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate() + ', 1986';
  }

  function build() {
    el = document.getElementById('herald');
    if (!el) return;
    el.addEventListener('click', function () { if (showing) showT = Math.min(showT, 0.35); });
  }
  function busy() {
    return GAME.paused || GAME.mapOpen || GAME.shopOpen || GAME.shareOpen || GAME.lolaOpen ||
      (GAME.photo && (GAME.photo.albumOpen || GAME.photo.viewing));
  }

  // Run a story. Returns whether it made the paper — a once-only story that
  // already ran, or anything inside the cooldown of the last one, does not
  // (unless it is `big`).
  function front(kind, o) {
    var list = STORIES[kind];
    if (!list) return false;
    var n = runs(kind);
    if (ONCE[kind] && n > 0) return false;
    if (!ONCE[kind] && GAME.time - lastT < COOLDOWN) return false;
    lastT = GAME.time;
    var story = list[Math.min(n, list.length - 1)](o || {});
    counted(kind);
    var page = { kind: kind, head: story.head, sub: story.sub, date: dateline(), photo: null };
    printed.push(page); total++;
    if (printed.length > 3) printed.shift();   // (a photograph each: keep only the last few)
    // the scene, as it is right now
    if (GAME.photo && GAME.photo.grab) GAME.photo.grab(function (c) { page.photo = c; if (showing === page) fill(page); });
    queue.push(page);
    if (GAME.track) GAME.track('front-page');
    return true;
  }

  function fill(page) {
    if (!el) return;
    el.querySelector('.hd-date').textContent = page.date + '  ·  Edisi Terakhir  ·  Rp 500';
    el.querySelector('.hd-head').textContent = page.head;
    el.querySelector('.hd-sub').textContent = page.sub;
    var ph = el.querySelector('.hd-photo');
    ph.innerHTML = '';
    if (page.photo) ph.appendChild(page.photo);
    ph.style.display = page.photo ? '' : 'none';
  }
  function update(dt) {
    if (!el) return;
    if (showing) {
      // a menu over it puts it away until the game is back
      if (busy()) { el.classList.remove('on'); return; }
      el.classList.add('on');
      showT -= dt;
      if (showT <= 0) { showing = null; el.classList.remove('on'); }
      return;
    }
    if (!queue.length || busy()) return;
    showing = queue.shift();
    showT = SHOW;
    fill(showing);
    el.classList.add('on');
  }

  return {
    init: build,
    front: front,
    update: update,
    get showing() { return showing; },
    get printed() { return printed; },
    get total() { return total; },   // pages run this session (printed keeps the last few)
    // headless hook: let the next story run whatever ran last
    resetCooldown: function () { lastT = -1e9; }
  };
})();
